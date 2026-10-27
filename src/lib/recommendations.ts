import { Advertisement } from '../types';
import { isSameDistrict } from './location';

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
  const isLocal = userDistrict ? isSameDistrict(listing.district, userDistrict) : false;
  const isFeatured = listing.packageId === 'featured';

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
  sortOverride?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'views'
): Advertisement[] {
  const list = [...listings];

  // If user selected an explicit metric like price or raw views, honor it
  if (sortOverride === 'price_asc') {
    return list.sort((a, b) => a.price - b.price);
  }
  if (sortOverride === 'price_desc') {
    return list.sort((a, b) => b.price - a.price);
  }
  if (sortOverride === 'views') {
    return list.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0));
  }
  if (sortOverride === 'newest') {
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Default 'relevance' / smart discovery recommendation:
  // Featured first -> Nearest products -> Other regions
  return list.sort((a, b) => {
    const scoreA = calculateListingScore(a, userDistrict);
    const scoreB = calculateListingScore(b, userDistrict);

    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // Tie-breaker: newest listing first
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Categorizes listings into visual discovery groups for the home feed
 */
export function segmentListingsForHomeFeed(listings: Advertisement[], userDistrict?: string) {
  // 1. Featured listings (stay first)
  const featured = sortListingsByRecommendation(
    listings.filter(a => a.packageId === 'featured'),
    userDistrict
  );

  // 2. Nearest products to user (appear right below featured)
  const nearest = userDistrict
    ? listings.filter(a => isSameDistrict(a.district, userDistrict) && a.packageId !== 'featured')
    : [];

  return {
    featured,
    nearest,
    allRecommended: sortListingsByRecommendation(listings, userDistrict, 'relevance')
  };
}
