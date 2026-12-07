import type { PlatformSettings, PromotionPackage, User } from '../types.ts';
import { UGANDA_REGIONS } from '../data/districts.ts';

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
    boostPriceUgx: 4000,
    featuredPriceUgx: 3000,
    features: [
      '1 active product listing',
      '30 days public visibility',
      'Direct phone & WhatsApp buyer contact',
      'Search & district placement across Uganda',
    ],
  },
  agent: {
    id: 'agent',
    name: 'Bronze',
    tagline: 'Cost-effective high-visibility tier with priority lead matching',
    feeUgx: 20000,
    renewalFeeUgx: 10000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Bronze',
    boostPriceUgx: 7000,
    featuredPriceUgx: 5000,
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
    renewalFeeUgx: 15000,
    durationDays: 45,
    listingQuantity: 5,
    allowedAccountTypes: 'business',
    isActive: true,
    badge: 'Business Pro',
    boostPriceUgx: 10000,
    featuredPriceUgx: 8000,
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
    boostPriceUgx: 15000,
    featuredPriceUgx: 12000,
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
    boostPriceUgx: 20000,
    featuredPriceUgx: 15000,
    features: [
      'Up to 30 listings or flagship single-product Diamond spotlight',
      '90 days nationwide top-banner priority',
      'Top placement in search & categories',
      'Dedicated VIP marketplace visibility',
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
      if (
        rawKey === 'urgent' ||
        rawKey === 'airtel' ||
        rawKey === 'mtn' ||
        rawKey === 'boosted' ||
        rawKey === 'featured' ||
        rawKey === 'renew' ||
        Boolean(rawVal.isRenewal)
      ) {
        // Exclude deprecated urgent default, boosted, featured, standalone renew, and accidental non-package keys
        continue;
      }
      const base = merged[key] || {
        id: key,
        name: key === 'agent' ? 'Bronze' : String(rawVal.name || key),
        tagline: String(rawVal.tagline || ''),
        feeUgx: typeof rawVal.feeUgx === 'number' ? Math.max(0, rawVal.feeUgx) : 5000,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === 'number' ? Math.max(0, rawVal.renewalFeeUgx) : 2000,
        durationDays: Number(rawVal.durationDays || 30),
        listingQuantity: Number(rawVal.listingQuantity || 1),
        allowedAccountTypes: (rawVal.allowedAccountTypes as PromotionPackage['allowedAccountTypes']) || 'all',
        isActive: rawVal.isActive !== false,
        isRenewal: false,
        badge: key === 'agent' ? 'Bronze' : rawVal.badge,
        boostPriceUgx: typeof rawVal.boostPriceUgx === 'number' ? Math.max(0, rawVal.boostPriceUgx) : 5000,
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === 'number' ? Math.max(0, rawVal.featuredPriceUgx) : 10000,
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
        feeUgx: typeof rawVal.feeUgx === 'number' ? Math.max(0, rawVal.feeUgx) : base.feeUgx,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === 'number' ? Math.max(0, rawVal.renewalFeeUgx) : (base.renewalFeeUgx ?? 2000),
        durationDays: typeof rawVal.durationDays === 'number' ? rawVal.durationDays : base.durationDays,
        listingQuantity:
          typeof rawVal.listingQuantity === 'number' && rawVal.listingQuantity > 0
            ? rawVal.listingQuantity
            : (base.listingQuantity || 1),
        allowedAccountTypes:
          rawVal.allowedAccountTypes ||
          (isBusinessOnlyDefault ? 'business' : base.allowedAccountTypes || 'all'),
        isActive: rawVal.isActive !== undefined ? Boolean(rawVal.isActive) : base.isActive !== false,
        isRenewal: false,
        boostPriceUgx: typeof rawVal.boostPriceUgx === 'number' ? Math.max(0, rawVal.boostPriceUgx) : (base.boostPriceUgx ?? 5000),
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === 'number' ? Math.max(0, rawVal.featuredPriceUgx) : (base.featuredPriceUgx ?? 10000),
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
    if (pkg.isRenewal || pkg.id === 'renew') return false;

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
