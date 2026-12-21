import { Advertisement } from '../types';
import { isSameDistrict } from './location';

const DAY_MS = 24 * 60 * 60 * 1000;
const getTime = (value: unknown): number => {
  if (!value) return 0;
  const time = new Date(value as string).getTime();
  return Number.isFinite(time) ? time : 0;
};

const safeCount = (value: unknown): number => {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? count : 0;
};

const normaliseId = (value: unknown): string => String(value ?? '').trim().toLowerCase();

/**
 * The feed has three non-negotiable tiers:
 * 1. Paid Featured listings (local Featured listings first).
 * 2. Standard listings in the selected district.
 * 3. Listings in other districts.
 *
 * Personalisation and quality signals only reorder listings inside their tier;
 * they never allow an unpaid listing to overtake a paid Featured listing or a
 * remote listing to overtake a local standard listing.
 */
export function calculateListingScore(listing: Advertisement, userDistrict?: string): number {
  if (!listing) return 0;
  const local = Boolean(userDistrict && listing.district && isSameDistrict(listing.district, userDistrict));
  const featured = listing.packageId === 'featured' || Boolean(listing.isFeatured);
  if (featured) return 1_000_000 + (local ? 10_000 : 0);
  return local ? 100_000 : 0;
}

export interface RecommendationSignals {
  /** Category IDs inferred from the user's favourites and saved interests. */
  preferredCategoryIds?: string[];
  /** Category IDs inferred from recent searches or listing interactions. */
  recentCategoryIds?: string[];
  /** Listing IDs the user has already dismissed or marked not relevant. */
  dismissedListingIds?: string[];
  /** Seller IDs the user has blocked. */
  blockedSellerIds?: string[];
  /** Optional user-selected budget bounds, in UGX. */
  minPrice?: number;
  maxPrice?: number;
}

/** A bounded quality score: engagement helps discovery but cannot dominate relevance. */
function engagementScore(listing: Advertisement): number {
  const views = safeCount(listing.viewsCount);
  const contacts = safeCount(listing.phoneClicksCount) +
    safeCount(listing.whatsappClicksCount) +
    safeCount(listing.inquiriesCount);
  const saves = safeCount(listing.favoritesCount);
  const shares = safeCount(listing.sharesCount);
  const rate = (contacts * 3 + saves * 2 + shares) / Math.max(views, 1);
  return Math.min(90, Math.log1p(views) * 3 + Math.min(60, rate * 100));
}

function freshnessScore(listing: Advertisement, now: number): number {
  const createdAt = getTime(listing.createdAt);
  if (!createdAt) return 0;
  const ageDays = Math.max(0, (now - createdAt) / DAY_MS);
  return Math.max(0, 45 - ageDays * 1.5);
}

/**
 * Sort listings by a user's location, interests, budget, listing quality,
 * freshness and genuine engagement. Explicit sort selections remain untouched.
 */
export function sortListingsByRecommendation(
  listings: Advertisement[],
  userDistrict?: string,
  sortOverride?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'views',
  preferredCategoryIds: string[] = [],
  signals: RecommendationSignals = {}
): Advertisement[] {
  if (!Array.isArray(listings)) return [];
  const list = listings.filter(Boolean);

  if (sortOverride === 'price_asc') {
    return list.sort((a, b) => safeCount(a.price) - safeCount(b.price));
  }
  if (sortOverride === 'price_desc') {
    return list.sort((a, b) => safeCount(b.price) - safeCount(a.price));
  }
  if (sortOverride === 'views') {
    return list.sort((a, b) => safeCount(b.viewsCount) - safeCount(a.viewsCount));
  }
  if (sortOverride === 'newest') {
    return list.sort((a, b) => getTime(b.createdAt) - getTime(a.createdAt));
  }

  const preferred = new Set([
    ...preferredCategoryIds,
    ...(signals.preferredCategoryIds ?? []),
    ...(signals.recentCategoryIds ?? [])
  ].map(normaliseId).filter(Boolean));
  const dismissed = new Set((signals.dismissedListingIds ?? []).map(normaliseId));
  const blockedSellers = new Set((signals.blockedSellerIds ?? []).map(normaliseId));
  const now = Date.now();
  const eligible = list.filter(listing =>
    !dismissed.has(normaliseId(listing.id)) && !blockedSellers.has(normaliseId(listing.sellerId))
  );

  const score = (listing: Advertisement): number => {
    if (dismissed.has(normaliseId(listing.id)) || blockedSellers.has(normaliseId(listing.sellerId))) {
      return Number.NEGATIVE_INFINITY;
    }

    const categoryMatch = preferred.has(normaliseId(listing.categoryId)) ? 120 : 0;
    const price = safeCount(listing.price);
    const hasBudget = Number.isFinite(signals.minPrice) || Number.isFinite(signals.maxPrice);
    const inBudget = (!Number.isFinite(signals.minPrice) || price >= Number(signals.minPrice)) &&
      (!Number.isFinite(signals.maxPrice) || price <= Number(signals.maxPrice));
    const budgetScore = hasBudget ? (inBudget ? 55 : -35) : 0;

    return calculateListingScore(listing, userDistrict) +
      categoryMatch +
      budgetScore +
      engagementScore(listing) +
      freshnessScore(listing, now);
  };

  return eligible.sort((a, b) => {
    const difference = score(b) - score(a);
    if (Number.isFinite(difference) && difference !== 0) return difference;
    return getTime(b.createdAt) - getTime(a.createdAt);
  });
}

/** Returns the paid Featured, local and complete recommendation feed groups. */
export function segmentListingsForHomeFeed(listings: Advertisement[], userDistrict?: string) {
  if (!Array.isArray(listings)) return { featured: [], nearest: [], allRecommended: [] };
  const valid = listings.filter(Boolean);
  const featured = sortListingsByRecommendation(
    valid.filter(ad => ad.packageId === 'featured' || Boolean(ad.isFeatured)),
    userDistrict
  );
  const nearest = userDistrict
    ? valid.filter(ad => isSameDistrict(ad.district, userDistrict) && ad.packageId !== 'featured' && !ad.isFeatured)
    : [];

  return {
    featured,
    nearest,
    allRecommended: sortListingsByRecommendation(valid, userDistrict, 'relevance')
  };
}
