import type { PlatformSettings, PromotionPackage, User } from '../types';
import { UGANDA_REGIONS } from '../data/districts';

export const DEFAULT_LISTING_PACKAGES: Record<string, PromotionPackage> = {
  standard: {
    id: 'standard',
    name: 'Standard',
    tagline: 'Single-product visibility in search & district listings',
    feeUgx: 5000,
    renewalFeeUgx: 2000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Standard',
    features: [
      '1 active product listing',
      '30 days public visibility',
      'Direct phone & WhatsApp buyer contact',
      'Search & district placement across Uganda',
    ],
  },
  featured: {
    id: 'featured',
    name: 'Featured',
    tagline: 'Priority homepage showcase and top of category search',
    feeUgx: 15000,
    renewalFeeUgx: 5000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Featured',
    features: [
      '1 featured product listing',
      'Homepage priority showcase',
      'Top of category search results',
      'Featured highlight badge for 30 days',
    ],
  },
  boosted: {
    id: 'boosted',
    name: 'Boosted',
    tagline: 'Accelerated discovery in location and related search matching',
    feeUgx: 10000,
    renewalFeeUgx: 4000,
    durationDays: 14,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Boosted',
    features: [
      '1 boosted product listing',
      'Accelerated local search ranking',
      'Recommended on similar product pages',
      '14 days high-speed buyer exposure',
    ],
  },
  agent: {
    id: 'agent',
    name: 'Bronze',
    tagline: 'Cost-effective high-visibility tier with priority lead matching',
    feeUgx: 20000,
    renewalFeeUgx: 7000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Bronze',
    features: [
      '1 Bronze-priority product listing',
      'Highlighted Bronze seller card',
      '30 days priority lead matching',
      'Zero sales commission',
    ],
  },
  business_pro: {
    id: 'business_pro',
    name: 'Business Pro',
    tagline: 'Multi-item or single-product promotion for verified Uganda shops',
    feeUgx: 35000,
    renewalFeeUgx: 12000,
    durationDays: 45,
    listingQuantity: 5,
    allowedAccountTypes: 'business',
    isActive: true,
    badge: 'Business Pro',
    features: [
      'Up to 5 product listings (or single-product boost)',
      '45 days extended marketplace duration',
      'Business storefront highlight',
      'Priority buyer inquiry routing',
    ],
  },
  business_golden: {
    id: 'business_golden',
    name: 'Business Golden',
    tagline: 'Premium high-volume business tier with homepage & district priority',
    feeUgx: 65000,
    renewalFeeUgx: 25000,
    durationDays: 60,
    listingQuantity: 15,
    allowedAccountTypes: 'business',
    isActive: true,
    badge: 'Business Golden',
    features: [
      'Up to 15 product listings (single-product eligible)',
      '60 days extended visibility',
      'Golden business placement across categories',
      'Priority WhatsApp & call lead alerts',
    ],
  },
  diamond: {
    id: 'diamond',
    name: 'Diamond',
    tagline: 'Maximum nationwide spotlight for flagship listings & enterprise brands',
    feeUgx: 100000,
    renewalFeeUgx: 40000,
    durationDays: 90,
    listingQuantity: 30,
    allowedAccountTypes: 'business',
    isActive: true,
    badge: 'Diamond',
    features: [
      'Up to 30 listings or flagship single-product Diamond spotlight',
      '90 days nationwide top-banner priority',
      'Top placement in search & categories',
      'Dedicated VIP marketplace visibility',
    ],
  },
  renew: {
    id: 'renew',
    name: 'Ad Re-subscription',
    tagline: 'Reactivate an expired advertisement for another 30 days',
    feeUgx: 2000,
    renewalFeeUgx: 2000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    isRenewal: true,
    badge: 'Renew',
    features: [
      '30 days renewed public visibility',
      'Keep all previous views & buyer inquiries',
      'Instant reactivation via Mobile Money',
    ],
  },
};

export function normalizePackagesMap(
  rawPackages?: Record<string, Partial<PromotionPackage>> | null,
  settings?: Partial<PlatformSettings> | null
): Record<string, PromotionPackage> {
  const merged: Record<string, PromotionPackage> = {};

  for (const [key, defPkg] of Object.entries(DEFAULT_LISTING_PACKAGES)) {
    merged[key] = { ...defPkg, features: [...defPkg.features] };
  }

  if (rawPackages && typeof rawPackages === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawPackages)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
      // Migrate legacy keys seamlessly without losing custom admin pricing
      const key = rawKey === 'business' ? 'business_pro' : rawKey;
      if (rawKey === 'urgent' || rawKey === 'airtel' || rawKey === 'mtn') {
        // Exclude deprecated urgent default and accidental non-package keys like airtel/mtn
        continue;
      }
      const base = merged[key] || {
        id: key,
        name: key === 'agent' ? 'Bronze' : String(rawVal.name || key),
        tagline: String(rawVal.tagline || ''),
        feeUgx: Number(rawVal.feeUgx || 5000),
        durationDays: Number(rawVal.durationDays || 30),
        listingQuantity: Number(rawVal.listingQuantity || 1),
        allowedAccountTypes: (rawVal.allowedAccountTypes as PromotionPackage['allowedAccountTypes']) || 'all',
        isActive: rawVal.isActive !== false,
        isRenewal: Boolean(rawVal.isRenewal || key === 'renew'),
        badge: key === 'agent' ? 'Bronze' : rawVal.badge,
        features: Array.isArray(rawVal.features) ? rawVal.features.map(String) : [],
      };

      const isBusinessOnlyDefault =
        key === 'business_pro' || key === 'business_golden' || key === 'diamond';

      let resolvedName = String(rawVal.name || base.name);
      let resolvedBadge = rawVal.badge || base.badge;
      if (key === 'agent' && (resolvedName === 'Agent' || resolvedBadge === 'Agent')) {
        resolvedName = 'Bronze';
        resolvedBadge = 'Bronze';
      }

      merged[key] = {
        ...base,
        ...rawVal,
        id: key,
        name: resolvedName,
        badge: resolvedBadge,
        tagline: String(rawVal.tagline ?? base.tagline),
        feeUgx: typeof rawVal.feeUgx === 'number' ? rawVal.feeUgx : base.feeUgx,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === 'number' ? rawVal.renewalFeeUgx : (base.renewalFeeUgx ?? 2000),
        durationDays: typeof rawVal.durationDays === 'number' ? rawVal.durationDays : base.durationDays,
        listingQuantity:
          typeof rawVal.listingQuantity === 'number' && rawVal.listingQuantity > 0
            ? rawVal.listingQuantity
            : (base.listingQuantity || 1),
        allowedAccountTypes:
          rawVal.allowedAccountTypes ||
          (isBusinessOnlyDefault ? 'business' : base.allowedAccountTypes || 'all'),
        isActive: rawVal.isActive !== undefined ? Boolean(rawVal.isActive) : base.isActive !== false,
        isRenewal: Boolean(rawVal.isRenewal ?? base.isRenewal ?? key === 'renew'),
        features:
          Array.isArray(rawVal.features) && rawVal.features.length > 0
            ? rawVal.features.map(String)
            : base.features,
      };
    }
  }

  if (settings && typeof settings.standardListingFeeUgx === 'number' && merged.standard) {
    if (!rawPackages?.standard?.feeUgx) {
      merged.standard.feeUgx = settings.standardListingFeeUgx;
    }
  }
  if (settings && typeof settings.renewalFeeUgx === 'number' && merged.renew) {
    if (!rawPackages?.renew?.feeUgx) {
      merged.renew.feeUgx = settings.renewalFeeUgx;
    }
    if (!rawPackages?.renew?.renewalFeeUgx) {
      merged.renew.renewalFeeUgx = settings.renewalFeeUgx;
    }
  }

  return merged;
}

export function getPackagesForAccount(
  settings: Partial<PlatformSettings> | null | undefined,
  user: Pick<User, 'accountType' | 'role'> | null | undefined,
  options: { includeRenewal?: boolean; includeInactive?: boolean } = {}
): PromotionPackage[] {
  const pkgMap = normalizePackagesMap(settings?.packages, settings);
  const isBusiness = user?.accountType === 'business' || user?.role === 'admin';

  return Object.values(pkgMap).filter((pkg) => {
    if (!options.includeInactive && pkg.isActive === false) return false;
    if (!options.includeRenewal && (pkg.isRenewal || pkg.id === 'renew')) return false;

    const scope = pkg.allowedAccountTypes || 'all';
    if (scope === 'business' && !isBusiness) return false;
    if (scope === 'regular' && isBusiness && user?.role !== 'admin') {
      // If a package is strictly regular-only, regular gets it; business still gets all regular unless explicitly excluded
      return true;
    }
    return true;
  });
}

export function inferRegionFromDistrict(district?: string): string {
  const target = (district || '').trim().toLowerCase();
  if (!target) return 'Cities';
  for (const grp of UGANDA_REGIONS) {
    if (grp.districts.some((d) => d.toLowerCase() === target)) {
      return grp.region;
    }
  }
  if (target.includes('kampala')) return 'Cities';
  return 'Central Region';
}
