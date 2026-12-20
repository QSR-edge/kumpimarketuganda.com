import { Advertisement } from '../types';
import { isSameDistrict } from './location';

const getTime = (d: any): number => {
  if (!d) return 0;
  const t = new Date(d).getTime();
  return isNaN(t) ? 0 : t;
};

/**
 * Calculates discovery score according to FindIt Market Uganda rules:
 *
 * 1. Featured products stay first at the very top ("futured product should stay first").
 *    Local featured products lead the featured tier.
 * 2. Nearest products to the user's selected location appear right below the featured products
 *    ("for the products nearest to them to appear appear right below the featured product").
 * 3. Urgent and boosted categories are removed ("remove the urgent and boosted").
 * 4. Standard listings from other regions appear after local products.
 */
export function calculateListingScore(listing: Advertisement, userDistrict?: string): number {
  if (!listing) return 0;
  const isLocal = userDistrict && listing.district ? isSameDistrict(listing.district, userDistrict) : false;
  const isFeatured = listing.packageId === 'featured' || Boolean(listing.isFeatured);

  // Tier 1: Featured (10,000+) - Stays first at the top
  if (isFeatured) {
    let score = 10000;
    if (isLocal) score += 2000; // Local featured appears first among featured
    return score;
  }

  // Tier 2: Nearest products in user's selected location (2,000+)
  // Appears right below featured products
  if (isLocal) {
    return 2000;
  }

  // Tier 3: Standard listings from other regions (100)
  return 100;
}

/**
 * Sorts an array of listings taking into account user's location and ad priority tiers
 */
export function sortListingsByRecommendation(
  listings: Advertisement[],
  userDistrict?: string,
  sortOverride?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'views',
  preferredCategoryIds: string[] = []
): Advertisement[] {
  if (!Array.isArray(listings)) return [];
  const list = listings.filter(Boolean);

  // If user selected an explicit metric like price or raw views, honor it
  if (sortOverride === 'price_asc') {
    return list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  }
  if (sortOverride === 'price_desc') {
    return list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  }
  if (sortOverride === 'views') {
    return list.sort((a, b) => (Number(b.viewsCount) || 0) - (Number(a.viewsCount) || 0));
  }
  if (sortOverride === 'newest') {
    return list.sort((a, b) => getTime(b.createdAt) - getTime(a.createdAt));
  }

  // Default 'relevance' / smart discovery recommendation:
  // Featured first -> Nearest products -> Other regions
  const preferred = new Set(preferredCategoryIds.map(id => String(id).toLowerCase()));
  return list.sort((a, b) => {
    const baseA = calculateListingScore(a, userDistrict);
    const baseB = calculateListingScore(b, userDistrict);
    // Keep paid Featured and nearby tiers intact; within a tier, gently favour
    // categories the user has already saved, then use engagement and recency.
    const interestA = preferred.has(String(a.categoryId || '').toLowerCase()) ? 120 : 0;
    const interestB = preferred.has(String(b.categoryId || '').toLowerCase()) ? 120 : 0;
    const scoreA = baseA + interestA;
    const scoreB = baseB + interestB;
    if (scoreA !== scoreB) return scoreB - scoreA;
    const viewsDiff = (Number(b.viewsCount) || 0) - (Number(a.viewsCount) || 0);
    if (viewsDiff !== 0) return viewsDiff;
    return getTime(b.createdAt) - getTime(a.createdAt);
  });
}

/**
 * Categorizes listings into visual discovery groups for the home feed
 */
export function segmentListingsForHomeFeed(listings: Advertisement[], userDistrict?: string) {
  if (!Array.isArray(listings)) return { featured: [], nearest: [], allRecommended: [] };
  const valid = listings.filter(Boolean);

  // 1. Featured listings (stay first)
  const featured = sortListingsByRecommendation(
    valid.filter(a => a.packageId === 'featured' || Boolean(a.isFeatured)),
    userDistrict
  );

  // 2. Nearest products to user (appear right below featured)
  const nearest = userDistrict
    ? valid.filter(a => isSameDistrict(a.district, userDistrict) && a.packageId !== 'featured' && !a.isFeatured)
    : [];

  return {
    featured,
    nearest,
    allRecommended: sortListingsByRecommendation(valid, userDistrict, 'relevance')
  };
}
