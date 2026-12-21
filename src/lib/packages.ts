import type {
  Advertisement,
  EligibleSubscriptionTier,
  PackagePrivileges,
  PlatformSettings,
  PromotionPackage,
  User
} from '../types.ts';
import { UGANDA_REGIONS } from '../data/districts.ts';

/** Accept boolean and D1/API representations of the campaign flag. */
export function isFreePostingEnabled(settings: Partial<PlatformSettings> | null | undefined): boolean {
  const value: unknown = settings?.freePostingEnabled;
  if (value === true || value === 1) return true;
  if (typeof value === 'string') return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase());
  return false;
}

export const ELIGIBLE_SUBSCRIPTION_TIER_ORDER: EligibleSubscriptionTier[] = [
  'bronze',
  'business_pro',
  'business_golden',
  'diamond',
];

export function getDefaultPrivilegesForTier(tierId: string): PackagePrivileges {
  switch (tierId) {
    case 'bronze':
    case 'agent':
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: false,
        storefrontHighlight: false,
        urgentLeadAlerts: false,
        maxImagesPerListing: 4,
      };
    case 'business_pro':
    case 'business':
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: false,
        maxImagesPerListing: 4,
      };
    case 'business_golden':
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: true,
        maxImagesPerListing: 4,
      };
    case 'diamond':
      return {
        freeReposting: true,
        freeEditingAndReplacement: true,
        priorityPlacement: true,
        featuredBadge: true,
        storefrontHighlight: true,
        urgentLeadAlerts: true,
        maxImagesPerListing: 4,
      };
    default:
      return {};
  }
}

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
    privileges: getDefaultPrivilegesForTier('bronze'),
    features: [
      '1 Bronze-priority product listing (free edit, replace & repost)',
      'Highlighted Bronze seller card',
      '30 days priority lead matching',
      'Zero sales commission',
    ],
  },
  business_pro: {
    id: 'business_pro',
    name: 'Business Pro Pack',
    tagline: 'Multi-item or single-product promotion for verified Uganda shops',
    feeUgx: 35000,
    renewalFeeUgx: 15000,
    durationDays: 45,
    listingQuantity: 5,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Business Pro Pack',
    boostPriceUgx: 10000,
    featuredPriceUgx: 8000,
    privileges: getDefaultPrivilegesForTier('business_pro'),
    features: [
      'Up to 5 active product listings (free edit, delete, replace & repost)',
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
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Business Golden',
    boostPriceUgx: 15000,
    featuredPriceUgx: 12000,
    privileges: getDefaultPrivilegesForTier('business_golden'),
    features: [
      'Up to 15 active product listings (free edit, delete, replace & repost)',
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
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Diamond',
    boostPriceUgx: 20000,
    featuredPriceUgx: 15000,
    privileges: getDefaultPrivilegesForTier('diamond'),
    features: [
      'Up to 30 active listings (free edit, delete, replace & repost)',
      '90 days nationwide priority placement',
      'Top placement in search & categories',
      'Dedicated VIP marketplace visibility',
    ],
  },
};

export function resolveSubscriptionTierId(
  rawPkgId?: string | null,
  pkg?: Partial<PromotionPackage> | null
): EligibleSubscriptionTier | null {
  const clean = String(rawPkgId || '').trim().toLowerCase();
  const cleanName = String(pkg?.name || '').trim().toLowerCase();

  if (clean === 'bronze') return 'bronze';
  if (clean === 'agent') {
    // Only exclude standalone 'agent' if explicitly configured with name === 'agent'
    if (cleanName === 'agent') return null;
    return 'bronze';
  }
  if (clean === 'business_pro' || clean === 'business' || clean === 'business_pro_pack') {
    return 'business_pro';
  }
  if (clean === 'business_golden') {
    return 'business_golden';
  }
  if (clean === 'diamond') {
    return 'diamond';
  }

  if (cleanName === 'bronze') return 'bronze';
  if (cleanName === 'business pro' || cleanName === 'business pro pack') return 'business_pro';
  if (cleanName === 'business golden') return 'business_golden';
  if (cleanName === 'diamond') return 'diamond';

  return null;
}

export function isEligibleSubscriptionPackage(
  rawPkgId?: string | null,
  pkg?: Partial<PromotionPackage> | null
): boolean {
  return resolveSubscriptionTierId(rawPkgId, pkg) !== null;
}

export function getCanonicalTierLabel(tierId: EligibleSubscriptionTier | string): string {
  switch (tierId) {
    case 'bronze':
    case 'agent':
      return 'Bronze';
    case 'business_pro':
    case 'business':
      return 'Business Pro Pack';
    case 'business_golden':
      return 'Business Golden';
    case 'diamond':
      return 'Diamond';
    default:
      return String(tierId || '');
  }
}

export function normalizePackagesMap(
  rawPackages?: Record<string, Partial<PromotionPackage>> | null,
  settings?: Partial<PlatformSettings> | null
): Record<string, PromotionPackage> {
  const merged: Record<string, PromotionPackage> = {};

  for (const [key, defPkg] of Object.entries(DEFAULT_LISTING_PACKAGES)) {
    merged[key] = {
      ...defPkg,
      features: [...defPkg.features],
      privileges: defPkg.privileges ? { ...defPkg.privileges } : undefined,
    };
  }

  if (rawPackages && typeof rawPackages === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawPackages)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
      // Migrate legacy keys seamlessly without losing custom admin pricing
      const key =
        rawKey === 'business' || rawKey === 'business_pro_pack'
          ? 'business_pro'
          : rawKey === 'bronze'
            ? 'agent'
            : rawKey;
      if (
        rawKey === 'urgent' ||
        rawKey === 'airtel' ||
        rawKey === 'mtn' ||
        rawKey === 'boosted' ||
        rawKey === 'featured' ||
        rawKey === 'renew' ||
        Boolean(rawVal.isRenewal)
      ) {
        continue;
      }
      const tier = resolveSubscriptionTierId(key, rawVal);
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
        privileges: tier ? getDefaultPrivilegesForTier(tier) : undefined,
      };

      let resolvedName = String(rawVal.name || base.name);
      let resolvedBadge = rawVal.badge || base.badge;
      if (key === 'agent' && (resolvedName === 'Agent' || resolvedBadge === 'Agent')) {
        resolvedName = 'Bronze';
        resolvedBadge = 'Bronze';
      }
      if (key === 'business_pro' && resolvedName === 'Business Pro') {
        resolvedName = 'Business Pro Pack';
        if (resolvedBadge === 'Business Pro') resolvedBadge = 'Business Pro Pack';
      }

      const defaultPriv = tier ? getDefaultPrivilegesForTier(tier) : undefined;
      const mergedPrivileges = defaultPriv || rawVal.privileges
        ? { ...(defaultPriv || {}), ...(base.privileges || {}), ...(rawVal.privileges || {}) }
        : undefined;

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
        allowedAccountTypes: rawVal.allowedAccountTypes || base.allowedAccountTypes || 'all',
        isActive: rawVal.isActive !== undefined ? Boolean(rawVal.isActive) : base.isActive !== false,
        isRenewal: false,
        boostPriceUgx: typeof rawVal.boostPriceUgx === 'number' ? Math.max(0, rawVal.boostPriceUgx) : (base.boostPriceUgx ?? 5000),
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === 'number' ? Math.max(0, rawVal.featuredPriceUgx) : (base.featuredPriceUgx ?? 10000),
        features:
          Array.isArray(rawVal.features) && rawVal.features.length > 0
            ? rawVal.features.map(String)
            : base.features,
        privileges: mergedPrivileges,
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
    // Free Posting is a platform-wide visibility rule: keep only Standard in every
    // package selector that uses this shared helper. Do not deactivate or delete
    // the other configured packages; they reappear when Free Posting is disabled.
    if (isFreePostingEnabled(settings) && pkg.id !== 'standard') return false;
    if (!options.includeInactive && pkg.isActive === false) return false;
    if (pkg.isRenewal || pkg.id === 'renew') return false;

    // Eligible subscription tiers (Bronze, Business Pro Pack, Business Golden, Diamond)
    // are accessible for purchase/upgrade unless Admin explicitly locked a custom non-default scope
    const scope = pkg.allowedAccountTypes || 'all';
    if (scope === 'business' && !isBusiness && !isEligibleSubscriptionPackage(pkg.id, pkg)) {
      return false;
    }
    return true;
  });
}

export function getEligibleSubscriptionPackages(
  settings: Partial<PlatformSettings> | null | undefined,
  options: { includeInactive?: boolean } = {}
): Array<PromotionPackage & { tierId: EligibleSubscriptionTier }> {
  // During Free Posting, hide all paid subscription tiers (Bronze, Business Pro,
  // Business Golden and Diamond). The Standard/free single-ad route remains separate.
  if (settings?.freePostingEnabled === true) return [];
  const pkgMap = normalizePackagesMap(settings?.packages, settings);
  const byTier = new Map<EligibleSubscriptionTier, PromotionPackage & { tierId: EligibleSubscriptionTier }>();

  for (const pkg of Object.values(pkgMap)) {
    const tierId = resolveSubscriptionTierId(pkg.id, pkg);
    if (!tierId) continue;
    if (!options.includeInactive && pkg.isActive === false) continue;
    if (!byTier.has(tierId)) {
      byTier.set(tierId, { ...pkg, tierId });
    }
  }

  return ELIGIBLE_SUBSCRIPTION_TIER_ORDER
    .map((t) => byTier.get(t))
    .filter((p): p is PromotionPackage & { tierId: EligibleSubscriptionTier } => Boolean(p));
}

export function isListingCountedAsActiveSlot(ad: Partial<Advertisement> | null | undefined, nowMs = Date.now()): boolean {
  if (!ad || !ad.id) return false;
  const st = String(ad.status || '').toLowerCase();
  if (st !== 'active' && st !== 'pending_moderation') return false;
  if (ad.expiresAt) {
    const expMs = new Date(ad.expiresAt).getTime();
    if (!isNaN(expMs) && expMs <= nowMs) return false;
  }
  return Boolean(ad.subscriptionId || ad.coveredBySubscription || isEligibleSubscriptionPackage(ad.packageId));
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
