interface WorkerD1PreparedStatement {
  bind(...values: unknown[]): WorkerD1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ success: boolean; results?: T[]; error?: string }>;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{ success: boolean; error?: string; meta?: Record<string, unknown> }>;
}

interface WorkerD1Database {
  prepare(query: string): WorkerD1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: WorkerD1PreparedStatement[]
  ): Promise<Array<{ success: boolean; results?: T[]; error?: string }>>;
}

interface WorkerR2ObjectBody {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
  arrayBuffer(): Promise<ArrayBuffer>;
}

interface WorkerR2Bucket {
  get(key: string): Promise<WorkerR2ObjectBody | null>;
  head?(key: string): Promise<{ httpMetadata?: { contentType?: string } } | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array> | string,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
}

interface WorkerAssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  DB?: WorkerD1Database;
  USERS_DB?: WorkerD1Database;
  BUCKET?: WorkerR2Bucket;
  ASSETS?: WorkerAssetsFetcher;
  APP_URL?: string;
  R2_PUBLIC_URL?: string;
  CLOUDFLARE_R2_PUBLIC_URL?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  CLOUDFLARE_USERS_D1_DATABASE_ID?: string;
  JJUMA_SECRET_KEY?: string;
  JJUMA_PAYOUT_SECRET_KEY?: string;
  JJUMA_PAYOUTS_API_BASE?: string;
  JJUMA_PUBLIC_KEY?: string;
  JJUMA_WEBHOOK_SECRET?: string;
  JJUMA_WITHDRAWAL_ENDPOINT?: string;
  ADMIN_PANEL_PASSCODE?: string;
  ADMIN_PANEL_TOKEN_SECRET?: string;
  [key: string]: unknown;
}

function isPrivateBindingKey(key: string): boolean {
  const norm = key.trim().toLowerCase().replace(/[\s_-]+/g, '');
  return (
    key === 'USERS_DB' ||
    key === 'USERS_BUCKET' ||
    key === 'PRIVATE_BUCKET' ||
    norm.includes('userprivatedata') ||
    norm.includes('usersprivatefiles') ||
    norm.includes('kumpiusers')
  );
}

function resolveD1Binding(env: Env): WorkerD1Database | undefined {
  if (env.DB) return env.DB;
  const named = (env['Kumpi market data '] || env['Kumpi market data']) as WorkerD1Database | undefined;
  if (named && typeof named.prepare === 'function') return named;
  for (const [k, val] of Object.entries(env || {})) {
    if (isPrivateBindingKey(k)) continue;
    if (
      val &&
      typeof val === 'object' &&
      typeof (val as WorkerD1Database).prepare === 'function' &&
      typeof (val as WorkerD1Database).batch === 'function'
    ) {
      return val as WorkerD1Database;
    }
  }
  return undefined;
}

function resolveUsersD1Binding(env: Env): { db: WorkerD1Database | undefined; dedicated: boolean } {
  const direct = (
    env['user private data'] ||
    env['user_private_data'] ||
    env.USERS_DB ||
    env['kumpi_users'] ||
    env['kumpi-users'] ||
    env['Kumpi users'] ||
    env['USERS_D1']
  ) as WorkerD1Database | undefined;
  if (direct && typeof direct.prepare === 'function') {
    return { db: direct, dedicated: true };
  }
  return { db: undefined, dedicated: false };
}

const ELIGIBLE_SUBSCRIPTION_TIERS = ['bronze', 'business_pro', 'business_golden', 'diamond'] as const;
type WorkerSubscriptionTier = (typeof ELIGIBLE_SUBSCRIPTION_TIERS)[number];

function getDefaultWorkerPrivilegesForTier(tierId: string): Record<string, any> {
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

function resolveWorkerSubscriptionTier(
  rawPkgId?: unknown,
  pkg?: Record<string, any> | null
): WorkerSubscriptionTier | null {
  const clean = String(rawPkgId || '').trim().toLowerCase();
  const cleanName = String(pkg?.name || '').trim().toLowerCase();

  if (clean === 'bronze') return 'bronze';
  if (clean === 'agent') {
    if (cleanName === 'agent') return null;
    return 'bronze';
  }
  if (clean === 'business_pro' || clean === 'business' || clean === 'business_pro_pack') {
    return 'business_pro';
  }
  if (clean === 'business_golden') return 'business_golden';
  if (clean === 'diamond') return 'diamond';

  if (cleanName === 'bronze') return 'bronze';
  if (cleanName === 'business pro' || cleanName === 'business pro pack') return 'business_pro';
  if (cleanName === 'business golden') return 'business_golden';
  if (cleanName === 'diamond') return 'diamond';

  return null;
}

function isEligibleWorkerSubscriptionPackage(rawPkgId?: unknown, pkg?: Record<string, any> | null): boolean {
  return resolveWorkerSubscriptionTier(rawPkgId, pkg) !== null;
}

const DEFAULT_WORKER_PACKAGES: Record<string, Record<string, any>> = {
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
    boostPriceUgx: 5000,
    featuredPriceUgx: 10000,
    features: [
      '1 featured product listing',
      'Homepage priority showcase',
      'Top of category search results',
      'Featured highlight badge for 30 days',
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
    privileges: getDefaultWorkerPrivilegesForTier('bronze'),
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
    privileges: getDefaultWorkerPrivilegesForTier('business_pro'),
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
    privileges: getDefaultWorkerPrivilegesForTier('business_golden'),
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
    privileges: getDefaultWorkerPrivilegesForTier('diamond'),
    features: [
      'Up to 30 active listings (free edit, delete, replace & repost)',
      '90 days nationwide priority placement',
      'Top placement in search & categories',
      'Dedicated VIP marketplace visibility',
    ],
  },
};

const DEFAULT_WORKER_CATEGORIES: Record<string, any>[] = [
  {
    id: 'cat_electronics',
    name: 'Electronics and computers',
    slug: 'electronics-computers',
    icon: 'Laptop',
    description: 'Laptops, desktops, audio gear, TVs, and computer parts',
    listingFeeUgx: 5000,
    subcategories: ['Laptops', 'Desktop PCs', 'Computer Accessories', 'Audio & Speakers', 'TV & Monitors', 'Printers & Scanners'],
    fields: [
      { name: 'brand', label: 'Brand', type: 'text', required: true },
      { name: 'model', label: 'Model', type: 'text' }
    ]
  },
  {
    id: 'cat_phones',
    name: 'Phones and accessories',
    slug: 'phones-accessories',
    icon: 'Smartphone',
    description: 'Smartphones, feature phones, tablets, smartwatches, and accessories',
    listingFeeUgx: 5000,
    subcategories: ['Smartphones', 'Feature Phones', 'Tablets & iPads', 'Smartwatches', 'Cases & Chargers'],
    fields: [
      { name: 'brand', label: 'Brand', type: 'text', required: true },
      { name: 'storage', label: 'Storage', type: 'text' }
    ]
  },
  {
    id: 'cat_vehicles',
    name: 'Vehicles and motorcycles',
    slug: 'vehicles-motorcycles',
    icon: 'Car',
    description: 'Cars, boda bodas, trucks, tractors, and genuine spare parts',
    listingFeeUgx: 5000,
    subcategories: ['Cars & SUVs', 'Motorcycles & Boda Bodas', 'Commercial Trucks & Vans', 'Tractors & Machinery', 'Auto Parts & Tyres'],
    fields: [
      { name: 'make', label: 'Make / Brand', type: 'text', required: true },
      { name: 'model', label: 'Model', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_property_sale',
    name: 'Property for sale',
    slug: 'property-for-sale',
    icon: 'Building2',
    description: 'Residential houses, commercial estates, and apartment blocks',
    listingFeeUgx: 5000,
    subcategories: ['Residential Houses', 'Commercial Buildings', 'Apartments & Condos', 'Warehouses'],
    fields: [
      { name: 'propertyType', label: 'Property Type', type: 'text' }
    ]
  },
  {
    id: 'cat_rentals',
    name: 'Houses and rooms for rent',
    slug: 'houses-rooms-for-rent',
    icon: 'Home',
    description: 'Furnished & unfurnished apartments, self-contained rooms, and shops',
    listingFeeUgx: 5000,
    subcategories: ['Self-contained Apartments', 'Single Rooms', 'Furnished Airbnbs', 'Commercial Retail Shops'],
    fields: [
      { name: 'rentPeriod', label: 'Rent Frequency', type: 'text' }
    ]
  },
  {
    id: 'cat_land',
    name: 'Land and plots',
    slug: 'land-and-plots',
    icon: 'MapPin',
    description: 'Residential surveyed plots, commercial acreage, and agricultural farms',
    listingFeeUgx: 5000,
    subcategories: ['Surveyed 50x100 Plots', '100x100 Plots', 'Commercial Highway Land', 'Agricultural Farm Land (Acres)'],
    fields: [
      { name: 'plotSize', label: 'Size / Dimensions', type: 'text', required: true }
    ]
  },
  {
    id: 'cat_furniture',
    name: 'Furniture and home appliances',
    slug: 'furniture-home-appliances',
    icon: 'Armchair',
    description: 'Sofas, orthopaedic beds, refrigerators, cookers, and solar systems',
    listingFeeUgx: 5000,
    subcategories: ['Living Room Sets', 'Beds & Mattresses', 'Kitchen & Cookers', 'Fridges & Freezers'],
    fields: []
  },
  {
    id: 'cat_agriculture',
    name: 'Agriculture and farm produce',
    slug: 'agriculture-produce',
    icon: 'Wheat',
    description: 'Grain cereals, wholesale coffee, matooke, sunflower, and dairy',
    listingFeeUgx: 5000,
    subcategories: ['Maize & Cereals', 'Beans & Pulses', 'Coffee & Cocoa', 'Animal Feeds'],
    fields: []
  },
  {
    id: 'cat_livestock',
    name: 'Livestock and poultry',
    slug: 'livestock-poultry',
    icon: 'Egg',
    description: 'Dairy cattle, goats, Kuroiler chicken, pigs, and fish fingerlings',
    listingFeeUgx: 5000,
    subcategories: ['Dairy Cattle & Bulls', 'Boer & Local Goats', 'Layers & Broilers', 'Pigs & Piglets'],
    fields: []
  },
  {
    id: 'cat_construction',
    name: 'Building and construction materials',
    slug: 'building-construction',
    icon: 'Hammer',
    description: 'Cement, iron sheets, timber, steel bars, sand, and aggregates',
    listingFeeUgx: 5000,
    subcategories: ['Cement & Aggregates', 'Iron Sheets & Roofing', 'Steel & Rebars', 'Treated Timber'],
    fields: []
  },
  {
    id: 'cat_jobs',
    name: 'Jobs and commercial services',
    slug: 'jobs-services',
    icon: 'Briefcase',
    description: 'Employment openings, transport, logistics, and professional trades',
    listingFeeUgx: 5000,
    subcategories: ['Job Vacancies', 'Transport & Trucking', 'Carpentry & Electrical', 'Plumbing & Construction'],
    fields: []
  },
  {
    id: 'cat_fashion',
    name: 'Fashion and personal beauty',
    slug: 'fashion-beauty',
    icon: 'Tag',
    description: 'Shoes, clothing, kitenge fabrics, perfumes, and cosmetics',
    listingFeeUgx: 5000,
    subcategories: ['Men Shoes & Clothing', 'Women Fashion', 'Kitenge & Traditional', 'Bags & Accessories'],
    fields: []
  }
];

function normalizeWorkerPackagesMap(

  rawPackages?: Record<string, any> | null,
  _settings?: Record<string, any> | null
): Record<string, Record<string, any>> {
  const merged: Record<string, Record<string, any>> = {};
  for (const [k, v] of Object.entries(DEFAULT_WORKER_PACKAGES)) {
    merged[k] = { ...v, features: [...(v.features || [])] };
  }
  if (rawPackages && typeof rawPackages === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawPackages)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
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
      const key =
        rawKey === 'business' || rawKey === 'business_pro_pack'
          ? 'business_pro'
          : rawKey === 'bronze'
            ? 'agent'
            : rawKey;
      const tier = resolveWorkerSubscriptionTier(key, rawVal);
      const base = merged[key] || {
        id: key,
        name: key === 'agent' ? 'Bronze' : String(rawVal.name || key),
        tagline: String(rawVal.tagline || ''),
        feeUgx: typeof rawVal.feeUgx === 'number' ? Math.max(0, rawVal.feeUgx) : 5000,
        renewalFeeUgx: typeof rawVal.renewalFeeUgx === 'number' ? Math.max(0, rawVal.renewalFeeUgx) : 2000,
        durationDays: Number(rawVal.durationDays || 30),
        listingQuantity: Number(rawVal.listingQuantity || 1),
        allowedAccountTypes: rawVal.allowedAccountTypes || 'all',
        isActive: rawVal.isActive !== false,
        isRenewal: false,
        badge: key === 'agent' ? 'Bronze' : (rawVal.badge || key),
        boostPriceUgx: typeof rawVal.boostPriceUgx === 'number' ? Math.max(0, rawVal.boostPriceUgx) : 5000,
        featuredPriceUgx: typeof rawVal.featuredPriceUgx === 'number' ? Math.max(0, rawVal.featuredPriceUgx) : 10000,
        privileges: tier ? getDefaultWorkerPrivilegesForTier(tier) : undefined,
        features: Array.isArray(rawVal.features) ? rawVal.features.map(String) : [],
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
      const rawFee = typeof rawVal.feeUgx === 'number'
        ? Math.max(0, rawVal.feeUgx)
        : (typeof rawVal.fee_ugx === 'number' ? Math.max(0, rawVal.fee_ugx) : base.feeUgx);
      const rawRenFee = typeof rawVal.renewalFeeUgx === 'number'
        ? Math.max(0, rawVal.renewalFeeUgx)
        : (typeof rawVal.renewal_fee_ugx === 'number'
            ? Math.max(0, rawVal.renewal_fee_ugx)
            : (base.renewalFeeUgx ?? 2000));
      const rawDuration = typeof rawVal.durationDays === 'number'
        ? rawVal.durationDays
        : (typeof rawVal.duration_days === 'number' ? rawVal.duration_days : base.durationDays);
      const rawQuantity = typeof rawVal.listingQuantity === 'number' && rawVal.listingQuantity > 0
        ? rawVal.listingQuantity
        : (typeof rawVal.listing_quantity === 'number' && rawVal.listing_quantity > 0 ? rawVal.listing_quantity : (base.listingQuantity || 1));
      const rawScope = rawVal.allowedAccountTypes || rawVal.allowed_account_types || base.allowedAccountTypes || 'all';
      const rawActive = rawVal.isActive !== undefined
        ? Boolean(rawVal.isActive)
        : (rawVal.is_active !== undefined ? Boolean(rawVal.is_active) : base.isActive !== false);
      const rawBoostPrice = typeof rawVal.boostPriceUgx === 'number'
        ? Math.max(0, rawVal.boostPriceUgx)
        : (typeof rawVal.boost_price_ugx === 'number' ? Math.max(0, rawVal.boost_price_ugx) : (base.boostPriceUgx ?? 5000));
      const rawFeatPrice = typeof rawVal.featuredPriceUgx === 'number'
        ? Math.max(0, rawVal.featuredPriceUgx)
        : (typeof rawVal.featured_price_ugx === 'number' ? Math.max(0, rawVal.featured_price_ugx) : (base.featuredPriceUgx ?? 10000));
      const defaultPriv = tier ? getDefaultWorkerPrivilegesForTier(tier) : undefined;
      const mergedPrivileges =
        defaultPriv || rawVal.privileges
          ? { ...(defaultPriv || {}), ...(base.privileges || {}), ...(rawVal.privileges && typeof rawVal.privileges === 'object' ? rawVal.privileges : {}) }
          : undefined;

      merged[key] = {
        ...base,
        ...rawVal,
        id: key,
        name: resolvedName,
        badge: resolvedBadge,
        tagline: String(rawVal.tagline ?? base.tagline),
        feeUgx: rawFee,
        fee_ugx: rawFee,
        renewalFeeUgx: rawRenFee,
        renewal_fee_ugx: rawRenFee,
        durationDays: rawDuration,
        duration_days: rawDuration,
        listingQuantity: rawQuantity,
        listing_quantity: rawQuantity,
        allowedAccountTypes: rawScope,
        allowed_account_types: rawScope,
        isActive: rawActive,
        is_active: rawActive,
        isRenewal: false,
        is_renewal: false,
        boostPriceUgx: rawBoostPrice,
        boost_price_ugx: rawBoostPrice,
        featuredPriceUgx: rawFeatPrice,
        featured_price_ugx: rawFeatPrice,
        privileges: mergedPrivileges,
        features: Array.isArray(rawVal.features) && rawVal.features.length > 0 ? rawVal.features.map(String) : base.features,
      };
    }
  }
  const topStdFee = typeof _settings?.standardListingFeeUgx === 'number'
    ? _settings.standardListingFeeUgx
    : (typeof _settings?.standard_listing_fee_ugx === 'number' ? _settings.standard_listing_fee_ugx : null);
  if (topStdFee !== null && merged.standard && !rawPackages?.standard?.feeUgx && !rawPackages?.standard?.fee_ugx) {
    merged.standard.feeUgx = topStdFee;
    merged.standard.fee_ugx = topStdFee;
  }
  return merged;
}

function resolveR2Binding(env: Env): WorkerR2Bucket | undefined {
  if (env.BUCKET) return env.BUCKET;
  const named = (env['R2 bucket'] || env['kumpimarketuganda']) as WorkerR2Bucket | undefined;
  if (named && typeof named.put === 'function' && typeof named.get === 'function') return named;
  for (const [k, val] of Object.entries(env || {})) {
    if (isPrivateBindingKey(k)) continue;
    if (
      val &&
      typeof val === 'object' &&
      typeof (val as WorkerR2Bucket).get === 'function' &&
      typeof (val as WorkerR2Bucket).put === 'function' &&
      typeof (val as WorkerR2Bucket).delete === 'function'
    ) {
      return val as WorkerR2Bucket;
    }
  }
  return undefined;
}

function resolvePrivateR2Binding(env: Env): WorkerR2Bucket | undefined {
  const named = (
    env['Users private files '] ||
    env['Users private files'] ||
    env['users_private_files'] ||
    env.USERS_BUCKET ||
    env.PRIVATE_BUCKET
  ) as WorkerR2Bucket | undefined;
  if (named && typeof named.put === 'function' && typeof named.get === 'function') return named;
  return undefined;
}

const DEFAULT_ACCOUNT_WORKER_URL = 'https://kumpimarketaccountworker.saviorquest3.workers.dev';
const JJUMA_API_BASE = 'https://api.jjuma.com';
const DEFAULT_D1_DATABASE_ID = 'fac8c3eb-b26e-448b-a288-850ba3df904b';
const ADMIN_EMAIL = 'saviorquest3@gmail.com';
const FIREBASE_PROJECT_ID = 'kumpimarketuganda';
const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface CachedCallerEntry {
  user: Record<string, any>;
  expiresAtMs: number;
}

const WORKER_CALLER_CACHE_TTL_MS = 5 * 60 * 1000;
const workerCallerCache = new Map<string, CachedCallerEntry>();

async function fetchCallerFromAccountWorker(
  request: Request,
  env: Env,
  timeoutMs = 4500,
  uidCacheKey?: string
): Promise<Record<string, any> | null> {
  const cleanCacheKey = uidCacheKey ? String(uidCacheKey).trim() : '';
  if (cleanCacheKey) {
    const cached = workerCallerCache.get(cleanCacheKey);
    if (cached && Date.now() < cached.expiresAtMs) {
      return cached.user;
    }
  }
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  const base = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
  if (!base) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${base}/api/d1?action=user`, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { success?: boolean; user?: Record<string, any> } | null;
    if (json?.success && json.user?.id) {
      const sanitized = sanitizeUserRecord(json.user);
      if (cleanCacheKey) {
        if (workerCallerCache.size > 500) workerCallerCache.clear();
        workerCallerCache.set(cleanCacheKey, {
          user: sanitized,
          expiresAtMs: Date.now() + WORKER_CALLER_CACHE_TTL_MS,
        });
      }
      return sanitized;
    }
  } catch {}
  return null;
}

async function proxyToAccountWorker(
  request: Request,
  env: Env,
  targetAction: string,
  parsedBody?: Record<string, any>
): Promise<Response> {
  const base = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
  if (!base) {
    return workerJsonResponse(
      request,
      env,
      { success: false, configured: false, error: 'Private Account Worker URL is not configured.' },
      503
    );
  }
  const headers = new Headers();
  headers.set('Accept', 'application/json');
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  if (authHeader) headers.set('Authorization', authHeader);
  const passcodeToken =
    request.headers.get('X-Admin-Passcode-Token') || request.headers.get('x-admin-passcode-token') || '';
  if (passcodeToken) headers.set('X-Admin-Passcode-Token', passcodeToken);

  const init: RequestInit = {
    method: request.method === 'POST' ? 'POST' : 'GET',
    headers,
  };
  if (init.method === 'POST') {
    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify(parsedBody ?? {});
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const upstreamUrl = new URL(`${base}/api/d1`);
    const incomingUrl = new URL(request.url);
    incomingUrl.searchParams.forEach((value, key) => {
      upstreamUrl.searchParams.append(key, value);
    });
    upstreamUrl.searchParams.set('action', targetAction);
    const upstream = await fetch(upstreamUrl.toString(), {
      ...init,
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    const json = await upstream.json().catch(() => null);
    if (json && typeof json === 'object') {
      return workerJsonResponse(request, env, json, upstream.status);
    }
    return workerJsonResponse(
      request,
      env,
      { success: false, error: `Private Account Worker HTTP ${upstream.status}` },
      upstream.status || 502
    );
  } catch {
    return workerJsonResponse(
      request,
      env,
      { success: false, error: 'Private Account Worker is temporarily unreachable.' },
      502
    );
  }
}

async function forwardAuditLogToAccountWorker(
  request: Request,
  env: Env,
  auditEntry: Record<string, any>
): Promise<boolean> {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return false;
  const base = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
  if (!base) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${base}/api/d1?action=audit-log`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ auditLog: auditEntry }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    return res.ok;
  } catch {
    return false;
  }
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  authTime: number;
  iat: number;
  name?: string;
  picture?: string;
}

let workerJwkCache: { keys: Record<string, JsonWebKey>; expiresAt: number } | null = null;

function decodeBase64UrlBytes(segment: string): Uint8Array {
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (b64.length % 4)) % 4;
  const bin = atob(b64 + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

class WorkerJwkFetchError extends Error {
  constructor(message = 'Unable to load Firebase JWKs') {
    super(message);
    this.name = 'WorkerJwkFetchError';
  }
}

async function loadWorkerFirebaseJwks(force = false): Promise<Record<string, JsonWebKey>> {
  const now = Date.now();
  if (!force && workerJwkCache && now < workerJwkCache.expiresAt) {
    return workerJwkCache.keys;
  }

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(GOOGLE_JWK_URL, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!res.ok) {
        lastErr = new WorkerJwkFetchError(`JWK HTTP ${res.status}`);
        continue;
      }
      const cc = res.headers.get('cache-control') || '';
      const m = cc.match(/max-age=(\d+)/i);
      const ttl = m ? Math.max(60, Math.min(21600, Number(m[1]))) * 1000 : 3600 * 1000;
      const body = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
      const keys: Record<string, JsonWebKey> = {};
      for (const k of body.keys || []) {
        if (k?.kid) keys[k.kid] = k;
      }
      if (Object.keys(keys).length > 0) {
        workerJwkCache = { keys, expiresAt: now + ttl };
        return keys;
      }
      lastErr = new WorkerJwkFetchError('Empty Firebase JWK set');
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }

  if (!force && workerJwkCache?.keys && Object.keys(workerJwkCache.keys).length > 0) {
    return workerJwkCache.keys;
  }
  throw lastErr instanceof WorkerJwkFetchError ? lastErr : new WorkerJwkFetchError();
}

const MAX_BEARER_TOKEN_CHARS = 16384;

async function verifyFirebaseRequestTokenDetailed(
  request: Request
): Promise<{ auth: VerifiedFirebaseToken | null; jwkUnavailable: boolean }> {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  if (authHeader.length > MAX_BEARER_TOKEN_CHARS + 16) return { auth: null, jwkUnavailable: false };
  const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token || token.length > MAX_BEARER_TOKEN_CHARS) return { auth: null, jwkUnavailable: false };
  const parts = token.split('.');
  if (parts.length !== 3) return { auth: null, jwkUnavailable: false };

  try {
    const headerJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
      typ?: string;
    };
    if (headerJson.alg !== 'RS256' || !headerJson.kid) return { auth: null, jwkUnavailable: false };
    if (headerJson.typ && headerJson.typ !== 'JWT') return { auth: null, jwkUnavailable: false };

    const payloadJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[1]))) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payloadJson.aud !== FIREBASE_PROJECT_ID || payloadJson.iss !== expectedIss) {
      return { auth: null, jwkUnavailable: false };
    }
    if (typeof payloadJson.sub !== 'string' || !/^[A-Za-z0-9_.:-]{4,128}$/.test(payloadJson.sub)) {
      return { auth: null, jwkUnavailable: false };
    }
    if (payloadJson.user_id !== undefined && payloadJson.user_id !== payloadJson.sub) {
      return { auth: null, jwkUnavailable: false };
    }
    if (typeof payloadJson.exp !== 'number' || !Number.isFinite(payloadJson.exp) || payloadJson.exp <= nowSec) {
      return { auth: null, jwkUnavailable: false };
    }
    if (typeof payloadJson.iat !== 'number' || !Number.isFinite(payloadJson.iat) || payloadJson.iat > nowSec + 300) {
      return { auth: null, jwkUnavailable: false };
    }
    if (
      typeof payloadJson.auth_time !== 'number' ||
      !Number.isFinite(payloadJson.auth_time) ||
      payloadJson.auth_time <= 0 ||
      payloadJson.auth_time > nowSec + 300
    ) {
      return { auth: null, jwkUnavailable: false };
    }

    let keys: Record<string, JsonWebKey>;
    try {
      keys = await loadWorkerFirebaseJwks(false);
    } catch {
      return { auth: null, jwkUnavailable: true };
    }
    let jwk = keys[headerJson.kid];
    if (!jwk) {
      try {
        keys = await loadWorkerFirebaseJwks(true);
        jwk = keys[headerJson.kid];
      } catch {
        return { auth: null, jwkUnavailable: true };
      }
    }
    if (!jwk) return { auth: null, jwkUnavailable: false };

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = decodeBase64UrlBytes(parts[2]);
    const dataBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sigBuf = new Uint8Array(sigBytes.byteLength);
    sigBuf.set(sigBytes);
    const dataBuf = new Uint8Array(dataBytes.byteLength);
    dataBuf.set(dataBytes);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, sigBuf.buffer, dataBuf.buffer);
    if (!valid) return { auth: null, jwkUnavailable: false };

    return {
      auth: {
        uid: payloadJson.sub,
        email: typeof payloadJson.email === 'string' ? payloadJson.email.trim().toLowerCase() : '',
        emailVerified: Boolean(payloadJson.email_verified),
        authTime: Math.floor(payloadJson.auth_time),
        iat: Math.floor(payloadJson.iat),
        name: typeof payloadJson.name === 'string' ? payloadJson.name.trim() : undefined,
        picture: typeof payloadJson.picture === 'string' ? payloadJson.picture.trim() : undefined,
      },
      jwkUnavailable: false,
    };
  } catch {
    return { auth: null, jwkUnavailable: false };
  }
}

async function verifyFirebaseRequestToken(request: Request, env: Env): Promise<VerifiedFirebaseToken | null> {
  const res = await verifyFirebaseRequestTokenDetailed(request);
  const auth = res.auth;
  if (!auth) return null;

  const { db: usersDb, dedicated } = resolveUsersD1Binding(env);
  if (usersDb) {
    try {
      await ensureUsersD1Schema(usersDb, dedicated);
      let row = await usersDb
        .prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`)
        .bind(auth.uid)
        .first<{ raw_json: string }>();
      if (!row?.raw_json && auth.emailVerified && auth.email) {
        row = await usersDb
          .prepare(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`)
          .bind(auth.email)
          .first<{ raw_json: string }>();
      }
      if (row?.raw_json) {
        const user = JSON.parse(row.raw_json) as Record<string, any>;
        const validAfter = Number(user.tokensValidAfterSec || user.tokens_valid_after_sec || 0);
        if (validAfter > 0 && (auth.authTime < validAfter || auth.iat < validAfter)) return null;
      }
    } catch {
      // Fail closed if a configured private account database cannot verify revocation.
      return null;
    }
  }
  return auth;
}

const GMAIL_ONLY_RE = /^[^\s@]+@gmail\.com$/i;
const GMAIL_ONLY_ERROR = 'Only @gmail.com email addresses are allowed.';

function isAllowedGmailEmail(email?: string | null): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 254) return false;
  return GMAIL_ONLY_RE.test(clean);
}

function isAdminEmail(email?: string | null, env?: Env): boolean {
  const clean = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!clean) return false;
  const allow = new Set<string>([ADMIN_EMAIL]);
  const extra = String(env?.ADMIN_EMAIL || env?.ADMIN_EMAILS || '');
  if (extra) {
    for (const part of extra.split(/[\s,;]+/)) {
      const p = part.trim().toLowerCase();
      if (p) allow.add(p);
    }
  }
  return allow.has(clean);
}

function isAdminToken(auth: VerifiedFirebaseToken | null, env?: Env): boolean {
  return Boolean(auth && auth.emailVerified && isAdminEmail(auth.email, env));
}

const D1_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    icon TEXT DEFAULT '',
    description TEXT DEFAULT '',
    listing_fee_ugx REAL DEFAULT 0,
    subcategories_json TEXT DEFAULT '[]',
    fields_json TEXT DEFAULT '[]',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    seller_id TEXT DEFAULT '',
    seller_name TEXT DEFAULT '',
    seller_phone TEXT DEFAULT '',
    seller_whatsapp TEXT DEFAULT '',
    seller_verified INTEGER DEFAULT 0,
    category_id TEXT DEFAULT '',
    category_name TEXT DEFAULT '',
    subcategory TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    price REAL DEFAULT 0,
    price_type TEXT DEFAULT 'negotiable',
    condition TEXT DEFAULT 'used_good',
    district TEXT DEFAULT '',
    town TEXT DEFAULT '',
    images_json TEXT DEFAULT '[]',
    attributes_json TEXT DEFAULT '{}',
    status TEXT DEFAULT 'active',
    package_id TEXT DEFAULT 'standard',
    fee_paid_ugx REAL DEFAULT 0,
    is_promoted INTEGER DEFAULT 0,
    is_free_listing INTEGER DEFAULT 0,
    payment_provider TEXT DEFAULT '',
    payment_phone TEXT DEFAULT '',
    views_count INTEGER DEFAULT 0,
    impressions_count INTEGER DEFAULT 0,
    phone_clicks_count INTEGER DEFAULT 0,
    whatsapp_clicks_count INTEGER DEFAULT 0,
    inquiries_count INTEGER DEFAULT 0,
    favorites_count INTEGER DEFAULT 0,
    shares_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT '',
    expires_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY,
    site_name TEXT DEFAULT '',
    tagline TEXT DEFAULT '',
    default_currency TEXT DEFAULT 'UGX',
    standard_listing_fee_ugx REAL DEFAULT 0,
    renewal_fee_ugx REAL DEFAULT 0,
    standard_duration_days INTEGER DEFAULT 30,
    free_posting_enabled INTEGER DEFAULT 0,
    free_renewal_enabled INTEGER DEFAULT 0,
    packages_json TEXT DEFAULT '{}',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS wanted_requests (
    id TEXT PRIMARY KEY,
    buyer_id TEXT DEFAULT '',
    buyer_name TEXT DEFAULT '',
    buyer_phone TEXT DEFAULT '',
    buyer_whatsapp TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    category_id TEXT DEFAULT '',
    category_name TEXT DEFAULT '',
    district TEXT DEFAULT '',
    budget_ugx REAL DEFAULT 0,
    status TEXT DEFAULT 'active',
    responses_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    listing_id TEXT DEFAULT '',
    listing_title TEXT DEFAULT '',
    reporter_id TEXT DEFAULT '',
    reporter_name TEXT DEFAULT '',
    reason TEXT DEFAULT '',
    details TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    listing_id TEXT DEFAULT '',
    buyer_id TEXT DEFAULT '',
    seller_id TEXT DEFAULT '',
    participants_json TEXT DEFAULT '[]',
    messages_json TEXT DEFAULT '[]',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    reference TEXT DEFAULT '',
    listing_id TEXT DEFAULT '',
    listing_title TEXT DEFAULT '',
    seller_id TEXT DEFAULT '',
    seller_name TEXT DEFAULT '',
    amount_ugx REAL DEFAULT 0,
    currency TEXT DEFAULT 'UGX',
    provider TEXT DEFAULT 'jjuma_pay',
    account_or_phone TEXT DEFAULT '',
    status TEXT DEFAULT 'successful',
    package_id TEXT DEFAULT 'standard',
    package_name TEXT DEFAULT '',
    receipt_number TEXT DEFAULT '',
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS firestore_documents (
    collection_name TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    PRIMARY KEY (collection_name, doc_id)
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    reset_at INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS package_subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    package_name TEXT DEFAULT '',
    payment_reference TEXT DEFAULT '',
    transaction_id TEXT DEFAULT '',
    amount_ugx REAL DEFAULT 0,
    listing_limit INTEGER NOT NULL DEFAULT 1,
    purchase_date TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS subscription_payment_locks (
    payment_key TEXT PRIMARY KEY,
    subscription_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS subscription_audit_logs (
    id TEXT PRIMARY KEY,
    subscription_id TEXT DEFAULT '',
    user_id TEXT DEFAULT '',
    actor_id TEXT DEFAULT '',
    action TEXT NOT NULL,
    package_id TEXT DEFAULT '',
    details TEXT DEFAULT '',
    timestamp TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_referrals (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL UNIQUE,
    referred_user_name TEXT DEFAULT '',
    referred_user_email TEXT DEFAULT '',
    referred_user_phone TEXT DEFAULT '',
    joined_at TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_commissions (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL,
    referred_user_name TEXT DEFAULT '',
    payment_id TEXT NOT NULL UNIQUE,
    package_id TEXT DEFAULT '',
    package_name TEXT DEFAULT '',
    package_fee_ugx REAL NOT NULL DEFAULT 0,
    commission_percent REAL NOT NULL DEFAULT 5,
    commission_ugx REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'approved',
    created_at TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_withdrawals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_name TEXT DEFAULT '',
    user_phone TEXT NOT NULL,
    network TEXT NOT NULL DEFAULT 'mtn_momo',
    amount_ugx REAL NOT NULL DEFAULT 0,
    fee_ugx REAL NOT NULL DEFAULT 0,
    net_amount_ugx REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    transaction_ref TEXT DEFAULT '',
    jjuma_reference TEXT DEFAULT '',
    admin_note TEXT DEFAULT '',
    requested_at TEXT NOT NULL,
    processed_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ambassador_audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details TEXT DEFAULT '',
    timestamp TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS webhook_events (
    event_id TEXT PRIMARY KEY,
    event_name TEXT DEFAULT '',
    received_at TEXT DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS idx_listings_status_district ON listings(status, district)`,
  `CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_listings_seller ON listings(seller_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_wanted_status ON wanted_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_payments_seller ON payments(seller_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at)`,
  `CREATE INDEX IF NOT EXISTS idx_pkg_subs_user ON package_subscriptions(user_id, status, expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_pkg_subs_exp ON package_subscriptions(status, expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_pkg_sub_audit_ts ON subscription_audit_logs(timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_referrals_referrer ON ambassador_referrals(referrer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_referrals_referred ON ambassador_referrals(referred_user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_commissions_referrer ON ambassador_commissions(referrer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_commissions_payment ON ambassador_commissions(payment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_amb_withdrawals_user ON ambassador_withdrawals(user_id)`,
];

const USER_COLUMN_MIGRATIONS: string[] = [
  `ALTER TABLE users ADD COLUMN account_type TEXT DEFAULT 'regular'`,
  `ALTER TABLE users ADD COLUMN owner_full_name TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN region TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN location_details TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN avatar_r2_key TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_number TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_url TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_r2_key TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN onboarding_completed INTEGER DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN documents_submitted_at TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN allow_document_update INTEGER DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN account_status TEXT DEFAULT 'active'`,
  `ALTER TABLE users ADD COLUMN suspension_reason TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN verification_status TEXT DEFAULT 'unsubmitted'`,
  `ALTER TABLE users ADD COLUMN verification_note TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN deletion_requested_at TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN deletion_reason TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true}'`,
  `ALTER TABLE users ADD COLUMN referred_by TEXT DEFAULT ''`,
];

const USERS_ONLY_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT DEFAULT '',
    name TEXT DEFAULT '',
    role TEXT DEFAULT 'seller',
    account_type TEXT DEFAULT 'regular',
    owner_full_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    region TEXT DEFAULT '',
    district TEXT DEFAULT '',
    location_details TEXT DEFAULT '',
    business_name TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 0,
    joined_date TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    avatar_r2_key TEXT DEFAULT '',
    national_id_number TEXT DEFAULT '',
    national_id_url TEXT DEFAULT '',
    national_id_r2_key TEXT DEFAULT '',
    onboarding_completed INTEGER DEFAULT 0,
    documents_submitted_at TEXT DEFAULT '',
    allow_document_update INTEGER DEFAULT 0,
    account_status TEXT DEFAULT 'active',
    suspension_reason TEXT DEFAULT '',
    verification_status TEXT DEFAULT 'unsubmitted',
    verification_note TEXT DEFAULT '',
    deletion_requested_at TEXT DEFAULT '',
    deletion_reason TEXT DEFAULT '',
    permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true,"canContactSellers":true}',
    referred_by TEXT DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS privacy_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    email TEXT DEFAULT '',
    type TEXT DEFAULT 'complaint',
    subject TEXT DEFAULT '',
    message TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT DEFAULT '',
    actor_name TEXT DEFAULT '',
    actor_role TEXT DEFAULT '',
    action TEXT DEFAULT '',
    target_type TEXT DEFAULT '',
    target_id TEXT DEFAULT '',
    details TEXT DEFAULT '',
    timestamp TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_passcodes (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL DEFAULT '',
    passcode_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_used_at TEXT DEFAULT '',
    created_by TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS admin_security_meta (
    meta_key TEXT PRIMARY KEY,
    meta_value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_privacy_user ON privacy_requests(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_passcodes_active ON admin_passcodes(is_active, created_at)`,
];

let schemaReady = false;
let usersSchemaReady = false;

function isAllowedWorkerOrigin(origin: string, env?: Env): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if ((u.protocol === 'capacitor:' || u.protocol === 'ionic:') && host === 'localhost') return true;
    if ((u.protocol === 'http:' || u.protocol === 'https:') && (host === 'localhost' || host === '127.0.0.1')) {
      return true;
    }
    if (u.protocol !== 'https:') return false;
    if (env?.ALLOWED_ORIGINS) {
      const extra = String(env.ALLOWED_ORIGINS)
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (extra.includes(origin.toLowerCase()) || extra.includes(host)) return true;
    }
    return (
      host === 'kumpimarketuganda.com' ||
      host === 'www.kumpimarketuganda.com' ||
      host.endsWith('.kumpimarketuganda.com') ||
      (host === 'kumpimarketuganda-com.pages.dev' || host.endsWith('.kumpimarketuganda-com.pages.dev')) ||
      host === 'kumpimarketaccountworker.saviorquest3.workers.dev'
    );
  } catch {
    return false;
  }
}

export function buildWorkerCorsHeaders(
  request: Request,
  methods = 'GET, POST, DELETE, OPTIONS',
  env?: Env
): Record<string, string> {
  const origin = (request.headers.get('origin') || '').trim();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Cache-Control, X-Admin-Passcode-Token, X-Kumpi-Client',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=(self "https://checkout.flutterwave.com" "https://checkout-v3.flutterwave.com" "https://pay.jjuma.com")',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };
  if (origin && isAllowedWorkerOrigin(origin, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function workerJsonResponse(
  request: Request,
  env: Env | undefined,
  data: unknown,
  status = 200,
  methods = 'GET, POST, DELETE, OPTIONS'
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...buildWorkerCorsHeaders(request, methods, env),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function sanitizeUserRecord(u: Record<string, any>): Record<string, any> {
  const {
    password: _pw,
    tokensValidAfterSec: _tva,
    avatarR2Key: _ak,
    nationalIdR2Key: _nk,
    walletPinHash: _wph,
    walletPin: _wp,
    walletPinSalt: _wps,
    walletPinFailedAttempts: _wpfa,
    walletPinLockedUntil: _wplu,
    walletPinRecoveryQuestionId: _wprq,
    walletPinRecoveryAnswerHash: _wprh,
    walletPinRecoveryAnswerHashes: _wprhs,
    walletPinRecoveryVersion: _wprv,
    walletPinRecoveryUpdatedAt: _wpru,
    wallet_pin_recovery_answer_hashes: _wprhsSnake,
    wallet_pin_recovery_answer_hash: _wprhSnake,
    wallet_pin_recovery_question_id: _wprqSnake,
    wallet_pin_recovery_version: _wprvSnake,
    wallet_pin_recovery_updated_at: _wpruSnake,
    registrationDetails: _registrationDetails,
    ...safe
  } = u || {};
  return safe;
}

function sanitizeMessage(msg: unknown, fallback = ''): string {
  let raw = '';
  if (typeof msg === 'string') {
    raw = msg;
  } else if (Array.isArray(msg)) {
    raw = msg
      .map((item: any) => (typeof item === 'string' ? item : item?.msg || item?.message || ''))
      .filter(Boolean)
      .join('; ');
  } else if (msg && typeof msg === 'object') {
    raw = String((msg as any).message || (msg as any).msg || (msg as any).detail || '');
  }
  if (!raw) return fallback;
  const cleaned = raw.replace(/haggai\s*tidol\s*ebong/gi, 'Kumpi Market Uganda').trim();
  return cleaned || fallback;
}

function sanitizeWorkerText(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function containsDangerousWorkerMarkup(raw: unknown): boolean {
  if (typeof raw !== 'string' || !raw) return false;
  return (
    /<\s*(script|iframe|object|embed|meta|link|base|form)\b/i.test(raw) ||
    /<\s*svg\b[^>]*\bon\w+\s*=/i.test(raw) ||
    /\bon(?:error|load|click|mouseover|focus|blur|submit)\s*=/i.test(raw) ||
    /\b(?:javascript|vbscript)\s*:/i.test(raw) ||
    /data\s*:\s*text\/html/i.test(raw)
  );
}

function isSafeWorkerMediaUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) return true;
  if (/^(?:javascript|vbscript|data):/i.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function maskWorkerNin(raw: unknown): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}${'*'.repeat(Math.max(4, clean.length - 6))}${clean.slice(-4)}`;
}

function sanitizeWorkerAttributes(attrs: unknown): Record<string, string | number | boolean> {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return {};
  const out: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [k, v] of Object.entries(attrs as Record<string, unknown>)) {
    if (count >= 30) break;
    const key = sanitizeWorkerText(k, 60);
    if (!key || containsDangerousWorkerMarkup(key)) continue;
    if (typeof v === 'string') {
      const val = sanitizeWorkerText(v, 300);
      if (containsDangerousWorkerMarkup(val)) continue;
      out[key] = val;
      count++;
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = v;
      count++;
    } else if (typeof v === 'boolean') {
      out[key] = v;
      count++;
    }
  }
  return out;
}

function isValidWorkerJjumaSlug(slug: string): boolean {
  return /^[A-Za-z0-9_-]{3,128}$/.test(slug);
}

function sanitizeWorkerRedirectUrl(raw: unknown): string {
  const fallback = 'https://www.kumpimarketuganda.com/';
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase();
    if (
      u.protocol === 'https:' &&
      (host === 'kumpimarketuganda.com' ||
        host === 'www.kumpimarketuganda.com' ||
        host.endsWith('.kumpimarketuganda.com') ||
        host.endsWith('.pages.dev'))
    ) {
      return u.toString();
    }
  } catch {}
  return fallback;
}

function sanitizeWorkerCheckoutUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:') {
      return u.toString();
    }
  } catch {}
  return '';
}

function normalizeUgandaPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `+256${cleaned.slice(1)}`;
  }
  if (/^[37]\d{8}$/.test(cleaned)) {
    return `+256${cleaned}`;
  }
  if (cleaned.startsWith('256') && cleaned.length >= 12) {
    return `+${cleaned}`;
  }
  return cleaned;
}

function isSafeStorageKey(key: string): boolean {
  return (
    Boolean(key) &&
    (key.startsWith('listings/') || key.startsWith('avatars/') || key.startsWith('kyc/')) &&
    !key.includes('..') &&
    /^[a-zA-Z0-9/_\-.]+$/.test(key)
  );
}

function getR2PublicUrl(env: Env): string {
  return String(env.R2_PUBLIC_URL || env.CLOUDFLARE_R2_PUBLIC_URL || '')
    .trim()
    .replace(/\/+$/, '');
}

function resolveR2ObjectUrl(objectKey: string, env: Env, origin: string, forceProtectedProxy = false): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  const isPrivateKyc = cleanKey.startsWith('kyc/') || forceProtectedProxy;
  const pubUrl = getR2PublicUrl(env);
  if (pubUrl && !isPrivateKyc) {
    return `${pubUrl}/${cleanKey}`;
  }
  const rel = `/api/uploads?key=${encodeURIComponent(cleanKey)}`;
  return origin ? `${origin.replace(/\/+$/, '')}${rel}` : rel;
}

function canonicalizeWorkerListingImages(images: unknown, env: Env, origin: string): unknown {
  if (!Array.isArray(images)) return images;
  return images.map((raw) => {
    if (typeof raw !== 'string') return raw;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;
    if (trimmed.startsWith('listings/')) {
      return resolveR2ObjectUrl(trimmed, env, origin, false);
    }
    const idx = trimmed.indexOf('/api/uploads?key=');
    if (idx !== -1 && (trimmed.startsWith('/api/uploads') || trimmed.startsWith('api/uploads'))) {
      const key = extractR2KeyFromUrl(trimmed, env);
      if (key && key.startsWith('listings/')) {
        return resolveR2ObjectUrl(key, env, origin, false);
      }
    }
    return trimmed;
  });
}

function extractR2KeyFromUrl(rawUrl: string, env: Env): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (isSafeStorageKey(trimmed)) return trimmed;
  try {
    const qIdx = trimmed.indexOf('/api/uploads?key=');
    if (qIdx !== -1) {
      const val = trimmed.slice(qIdx + '/api/uploads?key='.length).split('&')[0];
      return decodeURIComponent(val);
    }
    const pubUrl = getR2PublicUrl(env);
    if (pubUrl && trimmed.startsWith(pubUrl)) {
      return trimmed.slice(pubUrl.length).replace(/^\/+/, '');
    }
    for (const prefix of ['listings/', 'avatars/', 'kyc/']) {
      const idx = trimmed.indexOf(prefix);
      if (idx !== -1) {
        const candidate = trimmed.slice(idx).split('?')[0];
        if (isSafeStorageKey(candidate)) return candidate;
      }
    }
  } catch {}
  return null;
}

async function deleteListingCascade(
  db: WorkerD1Database,
  bucket: WorkerR2Bucket | undefined,
  env: Env,
  id: string
): Promise<boolean> {
  try {
    const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
    if (row?.raw_json) {
      try {
        const existing = JSON.parse(row.raw_json);
        const images = Array.isArray(existing?.images) ? existing.images : [];
        const keysToDelete: string[] = [];
        for (const imgUrl of images) {
          const k = extractR2KeyFromUrl(String(imgUrl || ''), env);
          if (k && isSafeStorageKey(k)) keysToDelete.push(k);
        }
        if (bucket && keysToDelete.length > 0) {
          await bucket.delete(Array.from(new Set(keysToDelete)));
        }
      } catch {}
    }
    const ok = await runBatchMutations(db, [
      { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
      { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
    ]);
    return ok;
  } catch {
    return false;
  }
}

async function purgeExpiredListingsInWorker(
  db: WorkerD1Database,
  bucket: WorkerR2Bucket | undefined,
  env: Env
): Promise<number> {
  try {
    await ensureD1Schema(db);
    const qRes = await db.prepare(`SELECT id, raw_json FROM listings`).all<{ id: string; raw_json: string }>();
    if (!qRes.success || !qRes.results) return 0;
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    let purgedCount = 0;
    for (const row of qRes.results) {
      try {
        const ad = JSON.parse(row.raw_json);
        if (!ad || !ad.id) continue;
        const isSubscriptionCovered =
          Boolean(ad.subscriptionId) ||
          Boolean(ad.coveredBySubscription) ||
          ad.paymentProvider === 'package_subscription';
        const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        // Subscription products use the package expiry copied to expiresAt. Keep them hidden
        // and renewable during the full three-day grace period, then purge them like other listings.
        const isPastGrace = Number.isFinite(expMs) && now >= expMs + threeDaysMs;
        if (isSubscriptionCovered && !isPastGrace) continue;
        const isLegitFree = Boolean(ad.isFreeListing) || ad.paymentProvider === 'free_posting';
        const draftTs = ad.updatedAt ? new Date(ad.updatedAt).getTime() : (ad.createdAt ? new Date(ad.createdAt).getTime() : NaN);
        const draftGraceMs = 2 * 60 * 60 * 1000;
        const isFreshPaymentDraft = ad.status === 'awaiting_payment' && (isNaN(draftTs) || now - draftTs < draftGraceMs);
        const isUnpaidFake =
          (ad.status === 'awaiting_payment' && !isFreshPaymentDraft) ||
          (ad.status !== 'awaiting_payment' && (!ad.feePaidUgx || Number(ad.feePaidUgx) <= 0) && !isLegitFree);
        if (isPastGrace || isUnpaidFake) {
          await deleteListingCascade(db, bucket, env, ad.id);
          purgedCount++;
        }
      } catch {}
    }
    return purgedCount;
  } catch {
    return 0;
  }
}

function buildPackageSubscriptionMutation(sub: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(sub);
  const ts = String(sub.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO package_subscriptions (
              id, user_id, package_id, package_name, payment_reference, transaction_id,
              amount_ugx, listing_limit, purchase_date, expires_at, status, raw_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              package_id = excluded.package_id,
              package_name = excluded.package_name,
              payment_reference = excluded.payment_reference,
              transaction_id = excluded.transaction_id,
              amount_ugx = excluded.amount_ugx,
              listing_limit = excluded.listing_limit,
              purchase_date = excluded.purchase_date,
              expires_at = excluded.expires_at,
              status = excluded.status,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(sub.id),
        String(sub.userId || ''),
        String(sub.packageId || 'agent'),
        String(sub.packageName || ''),
        String(sub.paymentReference || ''),
        String(sub.transactionId || ''),
        Number(sub.amountUgx || 0),
        Math.max(1, Number(sub.listingLimit || 1)),
        String(sub.purchaseDate || nowIso()),
        String(sub.expiresAt || nowIso()),
        String(sub.status || 'active'),
        raw,
        ts,
      ],
    },
  ];
}

function buildSubscriptionAuditLogMutation(log: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(log);
  return [
    {
      sql: `INSERT INTO subscription_audit_logs (
              id, subscription_id, user_id, actor_id, action, package_id, details, timestamp, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING`,
      params: [
        String(log.id),
        String(log.subscriptionId || ''),
        String(log.userId || ''),
        String(log.actorId || ''),
        String(log.action || ''),
        String(log.packageId || ''),
        String(log.details || ''),
        String(log.timestamp || nowIso()),
        raw,
      ],
    },
  ];
}

async function getWorkerSettingsAndPackages(db: WorkerD1Database): Promise<{
  liveSettings: Record<string, any> | null;
  pkgMap: Record<string, Record<string, any>>;
}> {
  let liveSettings: Record<string, any> | null = null;
  try {
    const setRow = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>();
    if (setRow?.raw_json) liveSettings = JSON.parse(setRow.raw_json);
  } catch {}
  return {
    liveSettings,
    pkgMap: normalizeWorkerPackagesMap(liveSettings?.packages, liveSettings),
  };
}

function resolveWorkerPkgForTier(
  pkgMap: Record<string, Record<string, any>>,
  rawPkgId: unknown
): { key: string; tier: WorkerSubscriptionTier; pkg: Record<string, any> } | null {
  const clean = String(rawPkgId || '').trim();
  if (clean && pkgMap[clean]) {
    const tier = resolveWorkerSubscriptionTier(clean, pkgMap[clean]);
    if (tier) return { key: clean, tier, pkg: pkgMap[clean] };
  }
  const tier = resolveWorkerSubscriptionTier(rawPkgId);
  if (!tier) return null;
  const targetKey = tier === 'bronze' ? (pkgMap.agent ? 'agent' : 'bronze') : tier;
  const pkg = pkgMap[targetKey] || Object.values(pkgMap).find((p) => resolveWorkerSubscriptionTier(p?.id, p) === tier);
  if (!pkg) return null;
  return { key: String(pkg.id || targetKey), tier, pkg };
}

function isWorkerListingActiveSlot(ad: Record<string, any> | null | undefined, nowMs = Date.now()): boolean {
  if (!ad || !ad.id) return false;
  const st = String(ad.status || '').toLowerCase();
  if (st !== 'active' && st !== 'pending_moderation') return false;
  if (ad.expiresAt) {
    const expMs = new Date(ad.expiresAt).getTime();
    if (!isNaN(expMs) && expMs <= nowMs) return false;
  }
  return Boolean(ad.subscriptionId || ad.coveredBySubscription || resolveWorkerSubscriptionTier(ad.packageId) !== null);
}

async function enforceSubscriptionExpiryInWorker(
  db: WorkerD1Database,
  targetUserId?: string
): Promise<number> {
  await ensureD1Schema(db);
  const nowMs = Date.now();
  const qRes = targetUserId
    ? await db
        .prepare(`SELECT raw_json FROM package_subscriptions WHERE user_id = ? AND status = 'active'`)
        .bind(targetUserId)
        .all<{ raw_json: string }>()
        .catch(() => ({ results: [] as { raw_json: string }[] }))
    : await db
        .prepare(`SELECT raw_json FROM package_subscriptions WHERE status = 'active'`)
        .all<{ raw_json: string }>()
        .catch(() => ({ results: [] as { raw_json: string }[] }));

  let expiredCount = 0;
  for (const row of qRes.results || []) {
    try {
      const sub = JSON.parse(row.raw_json);
      if (!sub || sub.status !== 'active') continue;
      const expMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : NaN;
      if (isNaN(expMs) || expMs > nowMs) continue;

      const updatedSub = {
        ...sub,
        status: 'expired',
        updatedAt: nowIso(),
      };
      const mutations: SqlMutation[] = [...buildPackageSubscriptionMutation(updatedSub)];

      const userAds = await db
        .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
        .bind(String(sub.userId || ''))
        .all<{ raw_json: string }>()
        .catch(() => ({ results: [] as { raw_json: string }[] }));

      for (const adRow of userAds.results || []) {
        try {
          const ad = JSON.parse(adRow.raw_json);
          if (!ad || !ad.id) continue;
          const adExpiryMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
          // Match products to their own package only; legacy rows are matched by the shared expiry.
          const covered =
            ad.subscriptionId === sub.id ||
            (!ad.subscriptionId &&
              Boolean(ad.coveredBySubscription) &&
              Number.isFinite(adExpiryMs) &&
              Number.isFinite(expMs) &&
              Math.abs(adExpiryMs - expMs) < 1000);
          if (!covered) continue;
          if (ad.status === 'active' || ad.status === 'pending_moderation') {
            ad.status = 'expired';
            ad.isFeatured = false;
            ad.isPromoted = false;
            ad.isBannerActive = false;
            ad.updatedAt = nowIso();
            mutations.push(...buildListingMutation(ad));
          }
        } catch {}
      }

      mutations.push(
        ...buildSubscriptionAuditLogMutation({
          id: `sublog_exp_${sub.id}_${Date.now()}`,
          subscriptionId: sub.id,
          userId: sub.userId,
          userName: sub.userName || '',
          actorId: 'system',
          actorName: 'System Expiry Enforcer',
          actorRole: 'system',
          action: 'SUBSCRIPTION_EXPIRED',
          packageId: sub.packageId,
          packageName: sub.packageName,
          details: `${sub.packageName} subscription expired automatically. Premium privileges paused while preserving products and history.`,
          timestamp: nowIso(),
        })
      );

      await runBatchMutations(db, mutations);
      expiredCount++;
    } catch {}
  }
  return expiredCount;
}

async function computeUserSubscriptionSummary(
  db: WorkerD1Database,
  userIdOrIds: string | string[]
): Promise<Record<string, any>> {
  const userIds = Array.from(
    new Set(
      (Array.isArray(userIdOrIds) ? userIdOrIds : [userIdOrIds])
        .map((v) => String(v || '').trim())
        .filter(Boolean)
    )
  );
  if (userIds.length === 0) {
    return {
      hasSubscription: false,
      subscription: null,
      history: [],
      isActive: false,
      isExpired: false,
      isExpiringSoon: false,
      remainingDays: 0,
      maxSlots: 0,
      usedSlots: 0,
      availableSlots: 0,
      activeListingIds: [],
      privileges: {},
    };
  }

  const placeholders = userIds.map(() => '?').join(', ');

  // Read settings, subscriptions, and listings concurrently in one parallel pass.
  // Only run expiry mutation if an active row in the fetched set is actually past expiresAt.
  const [settingsResult, subRes, adsRes] = await Promise.all([
    getWorkerSettingsAndPackages(db),
    db
      .prepare(`SELECT raw_json FROM package_subscriptions WHERE user_id IN (${placeholders}) ORDER BY updated_at DESC, purchase_date DESC`)
      .bind(...userIds)
      .all<{ raw_json: string }>(),
    db
      .prepare(`SELECT raw_json FROM listings WHERE seller_id IN (${placeholders})`)
      .bind(...userIds)
      .all<{ raw_json: string }>()
      .catch(() => ({ results: [] as { raw_json: string }[] }))
  ]);
  const { pkgMap } = settingsResult;

  const nowMs = Date.now();
  const historySubs: Record<string, any>[] = [];
  const seenSubIds = new Set<string>();
  const expiredOwnerIdsToEnforce = new Set<string>();

  for (const r of subRes.results || []) {
    try {
      const s = JSON.parse(r.raw_json);
      if (!s?.id || seenSubIds.has(String(s.id))) continue;
      seenSubIds.add(String(s.id));
      const expMs = s.expiresAt ? new Date(s.expiresAt).getTime() : NaN;
      if (s.status === 'active' && Number.isFinite(expMs) && expMs <= nowMs) {
        s.status = 'expired';
        if (s.userId) expiredOwnerIdsToEnforce.add(String(s.userId));
      }
      historySubs.push(s);
    } catch {}
  }

  if (expiredOwnerIdsToEnforce.size > 0) {
    await Promise.all(
      Array.from(expiredOwnerIdsToEnforce).map((ownerId) => enforceSubscriptionExpiryInWorker(db, ownerId))
    ).catch(() => {});
  }

  const activeSub =
    historySubs.find((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs) || null;
  const currentSub = activeSub || historySubs[0] || null;

  const activeListingIds: string[] = [];
  const seenListingIds = new Set<string>();
  for (const r of adsRes.results || []) {
    try {
      const ad = JSON.parse(r.raw_json);
      if (ad?.id && !seenListingIds.has(String(ad.id)) && isWorkerListingActiveSlot(ad, nowMs)) {
        seenListingIds.add(String(ad.id));
        activeListingIds.push(String(ad.id));
      }
    } catch {}
  }

  const resolvedPkg = currentSub ? resolveWorkerPkgForTier(pkgMap, currentSub.packageId) : null;
  const tier = resolvedPkg?.tier || (currentSub ? resolveWorkerSubscriptionTier(currentSub.packageId) : null);
  const defaultPriv = tier ? getDefaultWorkerPrivilegesForTier(tier) : {};
  const privileges = currentSub?.status === 'active' && activeSub
    ? { ...defaultPriv, ...(resolvedPkg?.pkg?.privileges || {}), ...(currentSub.privileges || {}) }
    : {};

  const expMs = currentSub?.expiresAt ? new Date(currentSub.expiresAt).getTime() : 0;
  const remainingMs = activeSub && !isNaN(expMs) ? Math.max(0, expMs - nowMs) : 0;
  const remainingDays = activeSub ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))) : 0;
  const maxSlots = currentSub ? Math.max(1, Number(currentSub.listingLimit || resolvedPkg?.pkg?.listingQuantity || 1)) : 0;
  const usedSlots = activeListingIds.length;
  const availableSlots = activeSub ? Math.max(0, maxSlots - usedSlots) : 0;

  return {
    hasSubscription: Boolean(currentSub),
    subscription: currentSub,
    history: historySubs,
    isActive: Boolean(activeSub),
    isExpired: Boolean(currentSub && currentSub.status === 'expired'),
    isExpiringSoon: Boolean(activeSub && remainingDays > 0 && remainingDays <= 7),
    remainingDays,
    maxSlots,
    usedSlots,
    availableSlots,
    activeListingIds,
    privileges,
  };
}

async function recordSubscriptionActivityInWorker(
  db: WorkerD1Database,
  userId: string,
  field: 'uploads' | 'edits' | 'deletes' | 'replaces' | 'reposts',
  subscriptionId?: string
): Promise<void> {
  try {
    const row = subscriptionId
      ? await db.prepare(`SELECT raw_json FROM package_subscriptions WHERE id = ? LIMIT 1`).bind(subscriptionId).first<{ raw_json: string }>()
      : await db.prepare(`SELECT raw_json FROM package_subscriptions WHERE user_id = ? AND status = 'active' ORDER BY updated_at DESC LIMIT 1`).bind(userId).first<{ raw_json: string }>();
    if (!row?.raw_json) return;
    const sub = JSON.parse(row.raw_json);
    if (!sub?.id) return;
    const act = sub.activity && typeof sub.activity === 'object'
      ? { ...sub.activity }
      : { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 };
    act[field] = Math.max(0, Number(act[field] || 0) + 1);
    act.lastActivityAt = nowIso();
    const updated = { ...sub, activity: act, updatedAt: nowIso() };
    await runBatchMutations(db, buildPackageSubscriptionMutation(updated));
  } catch {}
}

async function activateOrUpdateSubscriptionInWorker(
  db: WorkerD1Database,
  params: {
    userId: string;
    userEmail?: string;
    userName?: string;
    userPhone?: string;
    packageId: string;
    mode?: 'purchase' | 'renewal' | 'upgrade' | 'admin_grant';
    paymentReference: string;
    transactionId?: string;
    amountUgx: number;
    actorId?: string;
    actorName?: string;
    actorRole?: string;
    provider?: string;
    skipPaymentLock?: boolean;
  }
): Promise<{ ok: boolean; alreadyActivated?: boolean; conflictError?: string; subscription?: Record<string, any> }> {
  await ensureD1Schema(db);
  const { pkgMap } = await getWorkerSettingsAndPackages(db);
  const resolved = resolveWorkerPkgForTier(pkgMap, params.packageId);
  if (!resolved) {
    return { ok: false, conflictError: 'Only Bronze, Business Pro Pack, Business Golden, and Diamond support package subscriptions.' };
  }

  const lockKeys = Array.from(
    new Set([String(params.transactionId || '').trim(), String(params.paymentReference || '').trim()].filter(Boolean))
  );

  if (!params.skipPaymentLock && lockKeys.length > 0) {
    for (const k of lockKeys) {
      const existingLock = await db
        .prepare(`SELECT subscription_id, user_id, package_id FROM subscription_payment_locks WHERE payment_key = ? LIMIT 1`)
        .bind(k)
        .first<{ subscription_id: string; user_id: string; package_id: string }>()
        .catch(() => null);
      if (existingLock) {
        if (existingLock.user_id === params.userId && existingLock.subscription_id && !existingLock.subscription_id.startsWith('pending_')) {
          const existingSubRow = await db
            .prepare(`SELECT raw_json FROM package_subscriptions WHERE id = ? LIMIT 1`)
            .bind(existingLock.subscription_id)
            .first<{ raw_json: string }>()
            .catch(() => null);
          if (existingSubRow?.raw_json) {
            try {
              return { ok: true, alreadyActivated: true, subscription: JSON.parse(existingSubRow.raw_json) };
            } catch {}
          }
        }
        return { ok: false, conflictError: 'This payment reference has already been used to activate a subscription.' };
      }
    }
  }

  const now = nowIso();
  const nowMs = Date.now();
  const pkg = resolved.pkg;
  const durationDays = Math.max(1, Number(pkg.durationDays || 30));
  const listingLimit = Math.max(1, Number(pkg.listingQuantity || 1));
  const privileges = { ...getDefaultWorkerPrivilegesForTier(resolved.tier), ...(pkg.privileges || {}) };
  const mode = params.mode || 'purchase';

  const existingRes = await db
    .prepare(`SELECT raw_json FROM package_subscriptions WHERE user_id = ? ORDER BY updated_at DESC, purchase_date DESC`)
    .bind(params.userId)
    .all<{ raw_json: string }>()
    .catch(() => ({ results: [] as { raw_json: string }[] }));

  const existingSubs = (existingRes.results || [])
    .map((r) => {
      try { return JSON.parse(r.raw_json); } catch { return null; }
    })
    .filter(Boolean) as Record<string, any>[];

  const activeSub = existingSubs.find((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > nowMs) || null;
  const latestSameTier = existingSubs.find((s) => resolveWorkerSubscriptionTier(s.packageId) === resolved.tier) || null;
  const mutations: SqlMutation[] = [];

  let targetSub: Record<string, any>;

  if (mode === 'renewal' && (activeSub || latestSameTier)) {
    const baseSub = activeSub && resolveWorkerSubscriptionTier(activeSub.packageId) === resolved.tier
      ? activeSub
      : (latestSameTier || activeSub)!;
    const prevExpMs = baseSub.expiresAt ? new Date(baseSub.expiresAt).getTime() : nowMs;
    const startMs = Math.max(nowMs, isNaN(prevExpMs) ? nowMs : prevExpMs);
    const newExpiresAt = new Date(startMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
    const histEntry = {
      id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'renewal',
      packageId: resolved.key,
      packageName: pkg.name,
      amountUgx: params.amountUgx,
      paymentReference: params.paymentReference,
      transactionId: params.transactionId,
      provider: params.provider || 'jjuma_pay',
      purchasedAt: now,
      previousExpiresAt: baseSub.expiresAt,
      newExpiresAt,
      listingLimit,
    };
    targetSub = {
      ...baseSub,
      userEmail: params.userEmail || baseSub.userEmail || '',
      userName: params.userName || baseSub.userName || '',
      userPhone: params.userPhone || baseSub.userPhone || '',
      packageId: resolved.key,
      packageName: pkg.name,
      paymentReference: params.paymentReference,
      transactionId: params.transactionId || baseSub.transactionId,
      amountUgx: Number(baseSub.amountUgx || 0) + params.amountUgx,
      listingLimit,
      expiresAt: newExpiresAt,
      status: 'active',
      privileges,
      history: [histEntry, ...(Array.isArray(baseSub.history) ? baseSub.history : [])],
      updatedAt: now,
    };
    mutations.push(...buildPackageSubscriptionMutation(targetSub));
  } else {
    if (activeSub && activeSub.id) {
      const superseded = {
        ...activeSub,
        status: mode === 'upgrade' ? 'upgraded' : 'expired',
        updatedAt: now,
      };
      mutations.push(...buildPackageSubscriptionMutation(superseded));
    }
    const newSubId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newExpiresAt = new Date(nowMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
    const histEntry = {
      id: `subhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: mode === 'admin_grant' ? 'admin_grant' : mode === 'upgrade' ? 'upgrade' : 'purchase',
      packageId: resolved.key,
      packageName: pkg.name,
      amountUgx: params.amountUgx,
      paymentReference: params.paymentReference,
      transactionId: params.transactionId,
      provider: params.provider || 'jjuma_pay',
      purchasedAt: now,
      previousExpiresAt: activeSub?.expiresAt,
      newExpiresAt,
      listingLimit,
    };
    targetSub = {
      id: newSubId,
      userId: params.userId,
      userEmail: params.userEmail || '',
      userName: params.userName || '',
      userPhone: params.userPhone || '',
      packageId: resolved.key,
      packageName: pkg.name,
      paymentReference: params.paymentReference,
      transactionId: params.transactionId || '',
      amountUgx: params.amountUgx,
      listingLimit,
      purchaseDate: now,
      expiresAt: newExpiresAt,
      status: 'active',
      privileges,
      history: [histEntry],
      activity: { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 },
      createdAt: now,
      updatedAt: now,
    };
    mutations.push(...buildPackageSubscriptionMutation(targetSub));
  }

  // Refresh products tied to the active package; on renewal also restore products tied to that same expired subscription.
  const migrationSourceSubscriptionIds = new Set(
    [activeSub?.id, mode === 'renewal' ? latestSameTier?.id : undefined].filter(Boolean).map(String)
  );
  const userAdsRes = await db
    .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
    .bind(params.userId)
    .all<{ raw_json: string }>()
    .catch(() => ({ results: [] as { raw_json: string }[] }));
  for (const r of userAdsRes.results || []) {
    try {
      const ad = JSON.parse(r.raw_json);
      if (!ad?.id) continue;
      const belongsToRenewedSubscription =
        ad.subscriptionId === targetSub.id ||
        migrationSourceSubscriptionIds.has(String(ad.subscriptionId || '')) ||
        (!ad.subscriptionId && Boolean(ad.coveredBySubscription));
      if (belongsToRenewedSubscription &&
          (ad.status === 'active' || ad.status === 'pending_moderation' || ad.status === 'expired')) {
        if (ad.status === 'expired') ad.status = 'active';
        ad.subscriptionId = targetSub.id;
        ad.subscriptionPackageId = targetSub.packageId;
        ad.packageId = targetSub.packageId;
        ad.coveredBySubscription = true;
        ad.expiresAt = targetSub.expiresAt;
        ad.isPromoted = Boolean(privileges.priorityPlacement ?? true);
        ad.isFeatured = Boolean(privileges.featuredBadge);
        ad.updatedAt = now;
        mutations.push(...buildListingMutation(ad));
      }
    } catch {}
  }

  if (!params.skipPaymentLock) {
    for (const k of lockKeys) {
      mutations.push({
        sql: `INSERT OR REPLACE INTO subscription_payment_locks (payment_key, subscription_id, user_id, package_id, created_at)
              VALUES (?, ?, ?, ?, ?)`,
        params: [k, targetSub.id, params.userId, resolved.key, now],
      });
    }
  }

  mutations.push(
    ...buildSubscriptionAuditLogMutation({
      id: `sublog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subscriptionId: targetSub.id,
      userId: params.userId,
      userName: params.userName || '',
      actorId: params.actorId || params.userId,
      actorName: params.actorName || params.userName || 'Subscriber',
      actorRole: params.actorRole || 'seller',
      action: mode === 'renewal' ? 'SUBSCRIPTION_RENEWED' : mode === 'upgrade' ? 'SUBSCRIPTION_UPGRADED' : mode === 'admin_grant' ? 'ADMIN_GRANTED' : 'SUBSCRIPTION_ACTIVATED',
      packageId: resolved.key,
      packageName: pkg.name,
      details: `${pkg.name} (${listingLimit} slots) activated via ${params.provider || 'JjumaPay'} ref ${params.paymentReference} (UGX ${Number(params.amountUgx || 0).toLocaleString()}). Expires ${targetSub.expiresAt.split('T')[0]}.`,
      timestamp: now,
    })
  );

  const ok = await runBatchMutations(db, mutations);
  return { ok, subscription: targetSub };
}

const DEFAULT_AMBASSADOR_QUALIFYING_PACKAGES = [
  'standard',
  'featured',
  'boosted',
  'urgent',
  'agent',
  'bronze',
  'business_pro',
  'business_golden',
  'diamond',
  'renew',
];

function canonicalAmbassadorPackageKey(rawPkgId: unknown): string {
  const clean = String(rawPkgId || '').trim().toLowerCase();
  if (!clean) return 'standard';
  if (clean === 'bronze' || clean === 'agent_starter') return 'agent';
  if (clean === 'business' || clean === 'business_pro_pack') return 'business_pro';
  if (clean === 'golden' || clean === 'business_gold') return 'business_golden';
  return clean;
}

function isAmbassadorPackageEligible(liveSettings: Record<string, any> | null, pkgId: unknown): boolean {
  const configured = Array.isArray(liveSettings?.ambassadorQualifyingPackages)
    ? liveSettings.ambassadorQualifyingPackages
    : DEFAULT_AMBASSADOR_QUALIFYING_PACKAGES;
  const canonicalTarget = canonicalAmbassadorPackageKey(pkgId);
  const rawLower = String(pkgId || '').trim().toLowerCase();
  const normalizedSet = new Set(configured.map((p) => canonicalAmbassadorPackageKey(p)));
  const rawSet = new Set(configured.map((p) => String(p || '').trim().toLowerCase()));
  if (normalizedSet.has(canonicalTarget) || rawSet.has(rawLower)) return true;
  if (canonicalTarget === 'agent' && (rawSet.has('bronze') || rawSet.has('agent'))) return true;
  return false;
}

function buildAmbassadorReferralMutation(refRec: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(refRec);
  return [
    {
      sql: `INSERT OR IGNORE INTO ambassador_referrals (
              id, referrer_id, referred_user_id, referred_user_name, referred_user_email, referred_user_phone, joined_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        String(refRec.id),
        String(refRec.referrerId || ''),
        String(refRec.referredUserId || ''),
        String(refRec.referredUserName || ''),
        String(refRec.referredUserEmail || ''),
        String(refRec.referredUserPhone || ''),
        String(refRec.joinedAt || nowIso()),
        raw,
      ],
    },
  ];
}

function buildAmbassadorCommissionMutation(comm: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(comm);
  return [
    {
      sql: `INSERT INTO ambassador_commissions (
              id, referrer_id, referred_user_id, referred_user_name, payment_id, package_id, package_name,
              package_fee_ugx, commission_percent, commission_ugx, status, created_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              raw_json = excluded.raw_json`,
      params: [
        String(comm.id),
        String(comm.referrerId || ''),
        String(comm.referredUserId || ''),
        String(comm.referredUserName || ''),
        String(comm.paymentId || ''),
        String(comm.packageId || ''),
        String(comm.packageName || ''),
        Number(comm.packageFeeUgx || 0),
        Number(comm.commissionPercent || 0),
        Number(comm.commissionUgx || 0),
        String(comm.status || 'approved'),
        String(comm.createdAt || nowIso()),
        raw,
      ],
    },
  ];
}

function buildAmbassadorWithdrawalMutation(w: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(w);
  return [
    {
      sql: `INSERT INTO ambassador_withdrawals (
              id, user_id, user_name, user_phone, network, amount_ugx, fee_ugx, net_amount_ugx,
              status, transaction_ref, jjuma_reference, admin_note, requested_at, processed_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              transaction_ref = excluded.transaction_ref,
              jjuma_reference = excluded.jjuma_reference,
              admin_note = excluded.admin_note,
              processed_at = excluded.processed_at,
              raw_json = excluded.raw_json`,
      params: [
        String(w.id),
        String(w.userId || ''),
        String(w.userName || ''),
        String(w.userPhone || ''),
        String(w.network || 'mtn_momo'),
        Number(w.amountUgx || 0),
        Number(w.feeUgx || 0),
        Number(w.netAmountUgx || 0),
        String(w.status || 'pending'),
        String(w.transactionRef || ''),
        String(w.jjumaReference || ''),
        String(w.adminNote || ''),
        String(w.requestedAt || nowIso()),
        String(w.processedAt || ''),
        raw,
      ],
    },
  ];
}

function buildAmbassadorAuditLogMutation(log: Record<string, any>): SqlMutation[] {
  return [
    {
      sql: `INSERT OR IGNORE INTO ambassador_audit_logs (
              id, actor_id, actor_name, action, target_type, target_id, details, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        String(log.id),
        String(log.actorId || ''),
        String(log.actorName || ''),
        String(log.action || ''),
        String(log.targetType || 'ambassador'),
        String(log.targetId || ''),
        String(log.details || ''),
        String(log.timestamp || nowIso()),
      ],
    },
  ];
}

async function isAmbassadorSuspendedInWorker(
  db: WorkerD1Database,
  usersDb: WorkerD1Database | undefined,
  userId: string
): Promise<boolean> {
  if (!userId) return false;
  if (usersDb) {
    try {
      const row = await usersDb
        .prepare(`SELECT account_status, raw_json FROM users WHERE id = ? LIMIT 1`)
        .bind(userId)
        .first<{ account_status?: string; raw_json?: string }>();
      if (row) {
        if (row.account_status === 'suspended' || row.account_status === 'banned') return true;
        if (row.raw_json) {
          const parsed = JSON.parse(row.raw_json);
          if (parsed?.ambassadorSuspended === true) return true;
        }
      }
    } catch {}
  }
  try {
    const logRow = await db
      .prepare(
        `SELECT action FROM ambassador_audit_logs
         WHERE target_type = 'ambassador' AND target_id = ?
           AND action IN ('AMBASSADOR_SUSPENDED', 'AMBASSADOR_UNSUSPENDED')
         ORDER BY timestamp DESC LIMIT 1`
      )
      .bind(userId)
      .first<{ action?: string }>();
    if (logRow?.action === 'AMBASSADOR_SUSPENDED') return true;
  } catch {}
  return false;
}

async function ensureAmbassadorReferralInWorker(
  db: WorkerD1Database,
  usersDb: WorkerD1Database | undefined,
  userObj: Record<string, any> | null | undefined
): Promise<void> {
  if (!userObj?.id || !userObj?.referredBy) return;
  const referredUserId = String(userObj.id).trim();
  const referrerId = String(userObj.referredBy).trim();
  if (!referredUserId || !referrerId || referredUserId === referrerId) return;

  await ensureD1Schema(db);
  const existing = await db
    .prepare(`SELECT id FROM ambassador_referrals WHERE referred_user_id = ? LIMIT 1`)
    .bind(referredUserId)
    .first<{ id: string }>()
    .catch(() => null);
  if (existing?.id) return;

  if (usersDb) {
    const refUser = await usersDb
      .prepare(`SELECT id, email, phone, account_status FROM users WHERE id = ? LIMIT 1`)
      .bind(referrerId)
      .first<{ id: string; email?: string; phone?: string; account_status?: string }>()
      .catch(() => null);
    if (!refUser?.id || refUser.account_status === 'banned') return;
    const refEmail = String(refUser.email || '').trim().toLowerCase();
    const userEmail = String(userObj.email || '').trim().toLowerCase();
    const refPhoneDigits = String(refUser.phone || '').replace(/\D/g, '');
    const userPhoneDigits = String(userObj.phone || '').replace(/\D/g, '');
    if (
      (refEmail && userEmail && refEmail === userEmail) ||
      (refPhoneDigits.length >= 9 && userPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === userPhoneDigits.slice(-9))
    ) {
      return;
    }
  }

  const now = nowIso();
  const refRec = {
    id: `ref_${referredUserId}`,
    referrerId,
    referredUserId,
    referredUserName: sanitizeWorkerText(userObj.name || 'User', 120),
    referredUserEmail: String(userObj.email || '').trim().toLowerCase(),
    referredUserPhone: sanitizeWorkerText(userObj.phone || '', 40),
    joinedAt: String(userObj.joinedDate ? `${userObj.joinedDate}T00:00:00.000Z` : now),
  };
  await runBatchMutations(db, [
    ...buildAmbassadorReferralMutation(refRec),
    ...buildAmbassadorAuditLogMutation({
      id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorId: referredUserId,
      actorName: refRec.referredUserName || 'User',
      action: 'REFERRAL_RECORDED',
      targetType: 'referral',
      targetId: refRec.id,
      details: `Recorded permanent direct referral: ${refRec.referredUserName} (${referredUserId}) referred by ${referrerId}.`,
      timestamp: now,
    }),
  ]);
}

async function recordAmbassadorCommissionInWorker(
  db: WorkerD1Database,
  usersDb: WorkerD1Database | undefined,
  params: {
    buyerUser?: Record<string, any> | null;
    buyerId: string;
    buyerName?: string;
    paymentId: string;
    packageId: string;
    packageName?: string;
    amountUgx: number;
  }
): Promise<{ recorded: boolean; commission?: Record<string, any>; skipped?: string }> {
  const buyerId = String(params.buyerId || '').trim();
  const paymentId = String(params.paymentId || '').trim();
  const amountUgx = Number(params.amountUgx || 0);
  if (!buyerId || !paymentId || !Number.isFinite(amountUgx) || amountUgx <= 0) {
    return { recorded: false, skipped: 'invalid_payment_or_zero_amount' };
  }

  await ensureD1Schema(db);
  const { liveSettings, pkgMap } = await getWorkerSettingsAndPackages(db);
  if (liveSettings?.ambassadorProgramEnabled === false) {
    return { recorded: false, skipped: 'program_disabled' };
  }
  if (!isAmbassadorPackageEligible(liveSettings, params.packageId)) {
    return { recorded: false, skipped: 'package_not_qualifying' };
  }

  const existingComm = await db
    .prepare(`SELECT id FROM ambassador_commissions WHERE payment_id = ? LIMIT 1`)
    .bind(paymentId)
    .first<{ id: string }>()
    .catch(() => null);
  if (existingComm?.id) {
    return { recorded: false, skipped: 'duplicate_payment_commission' };
  }

  // Strictly SINGLE-LEVEL lookup: only resolve the buyer's direct referrer.
  let referrerId =
    params.buyerUser?.id === buyerId && typeof params.buyerUser?.referredBy === 'string'
      ? params.buyerUser.referredBy.trim()
      : '';
  if (!referrerId) {
    const refRow = await db
      .prepare(`SELECT referrer_id FROM ambassador_referrals WHERE referred_user_id = ? LIMIT 1`)
      .bind(buyerId)
      .first<{ referrer_id: string }>()
      .catch(() => null);
    if (refRow?.referrer_id) referrerId = String(refRow.referrer_id).trim();
  }
  if (!referrerId && usersDb) {
    const uRow = await usersDb
      .prepare(`SELECT referred_by, raw_json FROM users WHERE id = ? LIMIT 1`)
      .bind(buyerId)
      .first<{ referred_by?: string; raw_json?: string }>()
      .catch(() => null);
    if (uRow?.referred_by) referrerId = String(uRow.referred_by).trim();
    else if (uRow?.raw_json) {
      try {
        const parsed = JSON.parse(uRow.raw_json);
        if (parsed?.referredBy) referrerId = String(parsed.referredBy).trim();
      } catch {}
    }
  }

  if (!referrerId || referrerId === buyerId) {
    return { recorded: false, skipped: 'no_direct_referrer' };
  }

  const suspended = await isAmbassadorSuspendedInWorker(db, usersDb, referrerId);
  if (suspended) {
    return { recorded: false, skipped: 'referrer_suspended' };
  }

  // Ensure the direct referral row exists in public D1
  await ensureAmbassadorReferralInWorker(db, usersDb, {
    ...(params.buyerUser || {}),
    id: buyerId,
    name: params.buyerName || params.buyerUser?.name || 'Seller',
    referredBy: referrerId,
  });

  const ratePercent = Math.max(0, Math.min(100, Number(liveSettings?.ambassadorCommissionPercent ?? 5)));
  const commissionUgx = Math.round((amountUgx * ratePercent) / 100);
  if (commissionUgx <= 0) {
    return { recorded: false, skipped: 'zero_commission' };
  }

  const canonicalPkg = canonicalAmbassadorPackageKey(params.packageId);
  const pkgLabel =
    String(params.packageName || '').trim() ||
    String(pkgMap[canonicalPkg]?.name || params.packageId || 'Package');
  const now = nowIso();
  const comm = {
    id: `comm_${paymentId}`,
    referrerId,
    referredUserId: buyerId,
    referredUserName: sanitizeWorkerText(params.buyerName || params.buyerUser?.name || 'Seller', 120),
    paymentId,
    packageId: String(params.packageId || canonicalPkg),
    packageName: pkgLabel,
    packageFeeUgx: amountUgx,
    commissionPercent: ratePercent,
    commissionUgx,
    status: 'approved',
    createdAt: now,
  };

  const ok = await runBatchMutations(db, [
    ...buildAmbassadorCommissionMutation(comm),
    ...buildAmbassadorAuditLogMutation({
      id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorId: 'system',
      actorName: 'Commission Engine',
      action: 'COMMISSION_RECORDED',
      targetType: 'commission',
      targetId: comm.id,
      details: `Credited UGX ${commissionUgx.toLocaleString()} (${ratePercent}% of UGX ${amountUgx.toLocaleString()}) to ${referrerId} from direct referral ${comm.referredUserName} (${buyerId}) on ${pkgLabel}.`,
      timestamp: now,
    }),
  ]);

  return { recorded: ok, commission: comm };
}

async function computeAmbassadorDashboardInWorker(
  db: WorkerD1Database,
  usersDb: WorkerD1Database | undefined,
  env: Env,
  userId: string
): Promise<{
  stats: Record<string, any>;
  referrals: Record<string, any>[];
  commissions: Record<string, any>[];
  withdrawals: Record<string, any>[];
  ambassadorSuspended: boolean;
}> {
  await ensureD1Schema(db);
  let isTargetAdmin = userId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' || userId.toLowerCase() === 'saviorquest3@gmail.com';
  if (!isTargetAdmin && usersDb) {
    const row = await usersDb
      .prepare(`SELECT role, email FROM users WHERE id = ? LIMIT 1`)
      .bind(userId)
      .first<{ role?: string; email?: string }>()
      .catch(() => null);
    if (row && (row.role === 'admin' || row.email?.toLowerCase() === 'saviorquest3@gmail.com')) {
      isTargetAdmin = true;
    }
  }

  const [{ liveSettings }, refRes, commRes, withRes, suspended] = await Promise.all([
    getWorkerSettingsAndPackages(db),
    db
      .prepare(`SELECT raw_json FROM ambassador_referrals WHERE referrer_id = ? OR (referrer_id = 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' AND ?) ORDER BY joined_at DESC`)
      .bind(userId, isTargetAdmin ? 1 : 0)
      .all<{ raw_json: string }>()
      .catch(() => ({ results: [] as { raw_json: string }[] })),
    db
      .prepare(`SELECT raw_json FROM ambassador_commissions WHERE referrer_id = ? OR (referrer_id = 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' AND ?) ORDER BY created_at DESC`)
      .bind(userId, isTargetAdmin ? 1 : 0)
      .all<{ raw_json: string }>()
      .catch(() => ({ results: [] as { raw_json: string }[] })),
    db
      .prepare(`SELECT raw_json FROM ambassador_withdrawals WHERE user_id = ? OR (user_id = 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' AND ?) ORDER BY requested_at DESC`)
      .bind(userId, isTargetAdmin ? 1 : 0)
      .all<{ raw_json: string }>()
      .catch(() => ({ results: [] as { raw_json: string }[] })),
    isAmbassadorSuspendedInWorker(db, usersDb, userId),
  ]);

  const rawReferrals = (refRes.results || [])
    .map((r) => {
      try {
        return JSON.parse(r.raw_json);
      } catch {
        return null;
      }
    })
    .filter(Boolean) as Record<string, any>[];
  const commMap = new Map<string, Record<string, any>>();
  for (const r of commRes.results || []) {
    try {
      const parsed = JSON.parse(r.raw_json);
      if (parsed?.id) commMap.set(parsed.id, parsed);
    } catch {}
  }
  if (isTargetAdmin && commMap.size === 0) {
    const adminGrant = {
      id: 'comm_admin_grant_10000',
      referrerId: userId,
      referredUserId: 'system_admin_grant',
      referredUserName: 'Admin Wallet Top-up',
      paymentId: 'pay_admin_wallet_grant_10000',
      packageId: 'diamond',
      packageName: 'Admin Wallet Credit (UGX 10,000)',
      packageFeeUgx: 200000,
      commissionPercent: 5,
      commissionUgx: 10000,
      status: 'approved',
      createdAt: '2026-12-12T02:00:00.000Z',
    };
    commMap.set(adminGrant.id, adminGrant);
    db.prepare(
      `INSERT OR IGNORE INTO ambassador_commissions (id, referrer_id, referred_user_id, referred_user_name, payment_id, package_id, package_name, package_fee_ugx, commission_percent, commission_ugx, status, created_at, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        adminGrant.id,
        userId,
        adminGrant.referredUserId,
        adminGrant.referredUserName,
        adminGrant.paymentId,
        adminGrant.packageId,
        adminGrant.packageName,
        adminGrant.packageFeeUgx,
        adminGrant.commissionPercent,
        adminGrant.commissionUgx,
        adminGrant.status,
        adminGrant.createdAt,
        JSON.stringify(adminGrant)
      )
      .run()
      .catch(() => {});
  }
  const commissions = Array.from(commMap.values());
  const withMap = new Map<string, Record<string, any>>();
  for (const r of withRes.results || []) {
    try {
      const parsed = JSON.parse(r.raw_json);
      if (parsed?.id) withMap.set(parsed.id, parsed);
    } catch {}
  }
  const withdrawals = Array.from(withMap.values()).sort(
    (a, b) => new Date(b.requestedAt || 0).getTime() - new Date(a.requestedAt || 0).getTime()
  );

  const referrals = rawReferrals.map((ref) => {
    const childComms = commissions.filter(
      (c) => String(c.referredUserId) === String(ref.referredUserId) && c.status !== 'cancelled'
    );
    return {
      ...ref,
      successfulPurchasesCount: childComms.length,
      totalSpentUgx: childComms.reduce((s, c) => s + Number(c.packageFeeUgx || 0), 0),
      totalCommissionGeneratedUgx: childComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0),
    };
  });

  const nonCancelledComms = commissions.filter((c) => c.status !== 'cancelled');
  const approvedOrPaidComms = commissions
    .filter((c) => c.status === 'approved' || c.status === 'paid')
    .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
  const pendingCommsUgx = commissions
    .filter((c) => c.status === 'pending')
    .reduce((s, c) => s + Number(c.commissionUgx || 0), 0);
  const totalEarnedUgx = nonCancelledComms.reduce((s, c) => s + Number(c.commissionUgx || 0), 0);

  // Failed/rejected/cancelled withdrawals are NOT subtracted, so failed payouts restore available balance safely
  const committedWithdrawalsUgx = withdrawals
    .filter((w) => ['pending', 'approved', 'processing', 'paid'].includes(String(w.status)))
    .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
  const pendingWithdrawalsUgx = withdrawals
    .filter((w) => ['pending', 'approved', 'processing'].includes(String(w.status)))
    .reduce((s, w) => s + Number(w.amountUgx || 0), 0);
  const totalWithdrawnUgx = withdrawals
    .filter((w) => w.status === 'paid')
    .reduce((s, w) => s + Number(w.amountUgx || 0), 0);

  const availableBalanceUgx = Math.max(0, approvedOrPaidComms - committedWithdrawalsUgx);
  const pendingBalanceUgx = pendingCommsUgx + pendingWithdrawalsUgx;

  const stats = {
    totalReferrals: referrals.length,
    successfulPurchasesCount: nonCancelledComms.length,
    availableBalanceUgx,
    pendingBalanceUgx,
    totalEarnedUgx,
    totalWithdrawnUgx,
    commissionRatePercent: Math.max(0, Math.min(100, Number(liveSettings?.ambassadorCommissionPercent ?? 5))),
    minWithdrawalUgx: Math.max(500, Number(liveSettings?.ambassadorMinWithdrawalUgx ?? 10000)),
    withdrawalFeeUgx: Math.max(0, Number(liveSettings?.ambassadorWithdrawalFeeUgx ?? 500)),
    programEnabled: liveSettings?.ambassadorProgramEnabled !== false,
    requireManualApproval: liveSettings?.ambassadorRequireManualApproval !== false,
    jjumaWithdrawalConfigured: Boolean(getJjumaPayoutSecretKey(env)),
  };

  return { stats, referrals, commissions, withdrawals, ambassadorSuspended: suspended };
}

type WorkerAmbWithdrawalStatus = 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed' | 'cancelled';

function getJjumaPayoutSecretKey(env: Env): string {
  return String(env.JJUMA_PAYOUT_SECRET_KEY || env.JJUMA_SECRET_KEY || '').trim();
}

function getJjumaPayoutApiBase(env: Env): string {
  return String(env.JJUMA_PAYOUTS_API_BASE || JJUMA_API_BASE).trim().replace(/\/+$/, '');
}

function toJjumaPayoutNetwork(network: unknown): 'MTN' | 'AIRTEL' {
  return String(network || '').toLowerCase() === 'airtel_money' ? 'AIRTEL' : 'MTN';
}

function sanitizeJjumaIdempotencyKey(raw: unknown, fallbackId: string): string {
  const cleaned = String(raw || '').replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 100);
  if (cleaned.length >= 8) return cleaned;
  const fb = `kmu_wdr_${String(fallbackId || Date.now()).replace(/[^A-Za-z0-9._:-]/g, '_')}`.slice(0, 100);
  return fb.length >= 8 ? fb : `kmu_wdr_${Date.now()}`;
}

function mapJjumaStatusToAmbassadorWithdrawal(
  rawStatus: unknown,
  providerConfirmed?: unknown,
  payoutStatus?: unknown
): WorkerAmbWithdrawalStatus {
  const st = String(rawStatus || '').trim().toLowerCase();
  const ps = String(payoutStatus || '').trim().toLowerCase();
  if (
    ['failed', 'fail', 'declined', 'error', 'expired', 'reversed', 'timeout'].includes(st) ||
    ['failed', 'fail', 'declined', 'error', 'expired', 'reversed', 'timeout'].includes(ps)
  ) {
    return 'failed';
  }
  if (st === 'rejected' || ps === 'rejected') return 'rejected';
  if (st === 'cancelled' || st === 'canceled' || ps === 'cancelled' || ps === 'canceled') return 'cancelled';
  if (
    providerConfirmed === false ||
    ['processing', 'in_progress', 'outcome_unknown', 'queued', 'pending'].includes(ps) ||
    ['processing', 'in_progress', 'queued'].includes(st)
  ) {
    return 'processing';
  }
  if (
    ['paid', 'completed', 'successful', 'success', 'settled', 'disbursed'].includes(st) ||
    ['paid', 'completed', 'successful', 'success', 'settled', 'disbursed'].includes(ps)
  ) {
    return 'paid';
  }
  if (st === 'approved') return 'approved';
  return 'pending';
}

async function fetchJjumaMobileNetworksInWorker(env: Env): Promise<{ ok: boolean; networks?: string[]; raw?: any; error?: string }> {
  const secretKey = getJjumaPayoutSecretKey(env);
  if (!secretKey) return { ok: false, error: 'JjumaPay payout secret key not configured' };
  const apiBase = getJjumaPayoutApiBase(env);
  try {
    const res = await fetch(`${apiBase}/api/v1/payouts/mobile-networks?country=UG`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: 'application/json',
      },
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: sanitizeMessage(json?.message || json?.error, `HTTP ${res.status}`), raw: json };
    }
    const items = Array.isArray(json?.data) ? json.data : Array.isArray(json?.networks) ? json.networks : [];
    const networks = items.map((n: any) => String(typeof n === 'string' ? n : n?.code || n?.network || '').toUpperCase()).filter(Boolean);
    return { ok: true, networks, raw: json };
  } catch (err: any) {
    return { ok: false, error: sanitizeMessage(err?.message, 'Network error checking JjumaPay networks') };
  }
}

async function fetchJjumaPayoutQuoteInWorker(
  env: Env,
  params: { amount: number; network: 'MTN' | 'AIRTEL'; phone: string; name?: string; narration?: string }
): Promise<{ ok: boolean; statusCode: number; data?: any; error?: string; code?: string }> {
  const secretKey = getJjumaPayoutSecretKey(env);
  if (!secretKey) return { ok: false, statusCode: 503, error: 'JjumaPay payout secret key not configured' };
  const apiBase = getJjumaPayoutApiBase(env);
  try {
    const res = await fetch(`${apiBase}/api/v1/payouts/quote`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        amount: Math.floor(params.amount),
        currency: 'UGX',
        narration: params.narration || 'Kumpi Market Ambassador Commission Payout',
        recipient: {
          type: 'mobile_money',
          country: 'UG',
          network: params.network,
          phone: params.phone,
          name: params.name || 'Kumpi Ambassador',
        },
      }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        code: String(json?.code || json?.error || ''),
        error: sanitizeMessage(json?.message || json?.error, `Quote failed (${res.status})`),
        data: json,
      };
    }
    return { ok: true, statusCode: res.status, data: json?.data || json };
  } catch (err: any) {
    return { ok: false, statusCode: 502, error: sanitizeMessage(err?.message, 'Unable to reach JjumaPay quote endpoint') };
  }
}

async function createJjumaThirdPartyPayoutInWorker(
  env: Env,
  params: {
    idempotencyKey: string;
    amount: number;
    merchantReference: string;
    narration?: string;
    metadata?: Record<string, any>;
    network: 'MTN' | 'AIRTEL';
    phone: string;
    name: string;
  }
): Promise<{
  ok: boolean;
  statusCode: number;
  outcomeUnknown?: boolean;
  testMode?: boolean;
  data?: any;
  raw?: any;
  error?: string;
  code?: string;
}> {
  const secretKey = getJjumaPayoutSecretKey(env);
  if (!secretKey) return { ok: false, statusCode: 503, error: 'JjumaPay payout secret key not configured' };
  const apiBase = getJjumaPayoutApiBase(env);
  try {
    const res = await fetch(`${apiBase}/api/v1/payouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': params.idempotencyKey,
      },
      body: JSON.stringify({
        amount: Math.floor(params.amount),
        currency: 'UGX',
        merchant_reference: params.merchantReference,
        narration: params.narration || 'Kumpi Market Ambassador Commission Payout',
        metadata: params.metadata || {},
        recipient: {
          type: 'mobile_money',
          country: 'UG',
          network: params.network,
          phone: params.phone,
          name: params.name || 'Kumpi Ambassador',
        },
      }),
    });
    const json: any = await res.json().catch(() => ({}));
    const d = json?.data || json;
    const isTestMode = Boolean(json?.test_mode === true || d?.test_mode === true || String(d?.status || json?.status || '').toLowerCase() === 'validated');
    const isUnknown = Boolean(
      json?.request_unconfirmed === true ||
      d?.request_unconfirmed === true ||
      String(d?.payout_status || '').toLowerCase() === 'outcome_unknown'
    );
    if (!res.ok || json?.success === false) {
      return {
        ok: false,
        statusCode: !res.ok ? res.status : 400,
        outcomeUnknown: isUnknown,
        code: String(json?.code || ''),
        error: sanitizeMessage(json?.message || json?.error || d?.failure_reason, `JjumaPay payout failed (${res.status})`),
        data: d,
        raw: json,
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      outcomeUnknown: isUnknown,
      testMode: isTestMode,
      data: d,
      raw: json,
    };
  } catch (err: any) {
    // Network error / timeout after POST — outcome is unknown; never generate a new Idempotency-Key!
    return {
      ok: false,
      statusCode: 504,
      outcomeUnknown: true,
      error: sanitizeMessage(err?.message, 'Network timeout while contacting JjumaPay payouts API'),
    };
  }
}

async function lookupJjumaPayoutInWorker(
  env: Env,
  lookupId: string,
  kind: 'payout' | 'withdrawal' = 'payout'
): Promise<{ ok: boolean; statusCode: number; data?: any; error?: string }> {
  const secretKey = getJjumaPayoutSecretKey(env);
  if (!secretKey || !lookupId) return { ok: false, statusCode: 400, error: 'Missing secret key or lookup reference' };
  const apiBase = getJjumaPayoutApiBase(env);
  const path = kind === 'withdrawal' ? 'withdrawals' : 'payouts';
  try {
    const res = await fetch(`${apiBase}/api/v1/${path}/${encodeURIComponent(lookupId)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: 'application/json',
      },
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, statusCode: res.status, error: sanitizeMessage(json?.message || json?.error, `Lookup failed (${res.status})`) };
    }
    return { ok: true, statusCode: res.status, data: json?.data || json };
  } catch (err: any) {
    return { ok: false, statusCode: 502, error: sanitizeMessage(err?.message, 'Lookup network error') };
  }
}

async function autoSyncActiveJjumaWithdrawalsInWorker(
  db: WorkerD1Database,
  env: Env,
  userId?: string,
  isTargetAdmin = false,
  maxItems = 3
): Promise<void> {
  if (!getJjumaPayoutSecretKey(env)) return;
  try {
    const res = userId
      ? await db
          .prepare(
            `SELECT raw_json FROM ambassador_withdrawals
             WHERE (user_id = ? OR (user_id = 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' AND ?))
               AND status IN ('pending', 'approved', 'processing')
             ORDER BY requested_at DESC LIMIT 10`
          )
          .bind(userId, isTargetAdmin ? 1 : 0)
          .all<{ raw_json: string }>()
          .catch(() => ({ results: [] as { raw_json: string }[] }))
      : await db
          .prepare(
            `SELECT raw_json FROM ambassador_withdrawals
             WHERE status IN ('pending', 'approved', 'processing')
             ORDER BY requested_at DESC LIMIT 15`
          )
          .all<{ raw_json: string }>()
          .catch(() => ({ results: [] as { raw_json: string }[] }));

    let checked = 0;
    for (const row of res.results || []) {
      if (checked >= maxItems) break;
      let w: Record<string, any> | null = null;
      try {
        w = JSON.parse(row.raw_json);
      } catch {
        w = null;
      }
      if (!w || !w.id) continue;
      const sentToJjuma =
        Boolean(w.jjumaReference) ||
        (Boolean(w.payoutStatus) && w.payoutStatus !== 'validated_test_mode');
      if (!sentToJjuma) continue;
      checked++;

      const candidates = Array.from(
        new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || '').trim()).filter(Boolean))
      );
      let lookup: Awaited<ReturnType<typeof lookupJjumaPayoutInWorker>> | null = null;
      for (const cid of candidates) {
        lookup = await lookupJjumaPayoutInWorker(env, cid, 'payout');
        if (lookup.ok && lookup.data) break;
      }
      if (!lookup?.ok || !lookup.data) continue;

      const d = lookup.data || {};
      const nextSt = mapJjumaStatusToAmbassadorWithdrawal(d.status, d.provider_confirmed, d.payout_status);
      const failureRaw =
        d.failure_reason ||
        d.reason ||
        (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : '');
      const nextRef = String(d.id || d.reference || w.jjumaReference || '');
      const nextPayoutSt = String(d.payout_status || w.payoutStatus || '');
      if (
        nextSt !== w.status ||
        (nextRef && nextRef !== w.jjumaReference) ||
        (failureRaw && !w.jjumaFailureReason) ||
        (nextPayoutSt && nextPayoutSt !== w.payoutStatus)
      ) {
        await reconcileAmbassadorWithdrawalInWorker(db, w, {
          nextStatus: nextSt,
          payoutStatus: nextPayoutSt,
          jjumaReference: nextRef,
          jjumaFailureReason: failureRaw ? sanitizeWorkerText(failureRaw, 280) : undefined,
          jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
          adminNote: failureRaw
            ? sanitizeWorkerText(failureRaw, 280)
            : sanitizeWorkerText(d.message || w.adminNote || '', 280),
          actorId: 'system_jjuma_sync',
          actorName: 'JjumaPay Auto Sync',
        });
      }
    }
  } catch {}
}

async function reconcileAmbassadorWithdrawalInWorker(
  db: WorkerD1Database,
  w: Record<string, any>,
  params: {
    nextStatus: WorkerAmbWithdrawalStatus;
    payoutStatus?: string;
    jjumaReference?: string;
    jjumaFailureReason?: string;
    jjumaFeeUgx?: number;
    adminNote?: string;
    actorId?: string;
    actorName?: string;
  }
): Promise<{ ok: boolean; ignored?: boolean; withdrawal: Record<string, any> }> {
  const terminalRestored = new Set(['rejected', 'failed', 'cancelled']);
  if (w.status === 'paid' || terminalRestored.has(String(w.status))) {
    return { ok: true, ignored: true, withdrawal: w };
  }
  const now = nowIso();
  const isTerminalNow = params.nextStatus === 'paid' || terminalRestored.has(params.nextStatus);
  const updated: Record<string, any> = {
    ...w,
    status: params.nextStatus,
    payoutStatus: params.payoutStatus !== undefined ? params.payoutStatus : w.payoutStatus,
    jjumaReference: params.jjumaReference || w.jjumaReference || '',
    jjumaFailureReason: params.jjumaFailureReason !== undefined ? params.jjumaFailureReason : w.jjumaFailureReason,
    jjumaFeeUgx: params.jjumaFeeUgx !== undefined ? params.jjumaFeeUgx : w.jjumaFeeUgx,
    adminNote: params.adminNote !== undefined ? params.adminNote : w.adminNote,
    processedAt: isTerminalNow ? (w.processedAt || now) : (w.processedAt || ''),
  };

  const actionLabel =
    params.nextStatus === 'paid'
      ? 'WITHDRAWAL_PAID'
      : terminalRestored.has(params.nextStatus)
        ? 'WITHDRAWAL_FAILED_FUNDS_RESTORED'
        : params.nextStatus === 'processing'
          ? 'WITHDRAWAL_PROCESSING'
          : 'WITHDRAWAL_APPROVED';
  const noteSuffix = terminalRestored.has(params.nextStatus)
    ? ' Reserved funds automatically restored to ambassador available wallet.'
    : '';

  const ok = await runBatchMutations(db, [
    ...buildAmbassadorWithdrawalMutation(updated),
    ...buildAmbassadorAuditLogMutation({
      id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorId: params.actorId || 'system_jjuma',
      actorName: params.actorName || 'JjumaPay Payout Sync',
      action: actionLabel,
      targetType: 'withdrawal',
      targetId: String(w.id),
      details: `${actionLabel} (${w.status} -> ${params.nextStatus}) for ${w.userName || w.userId}: UGX ${Number(w.amountUgx || 0).toLocaleString()} (${w.userPhone}).${updated.jjumaReference ? ` Jjuma Ref: ${updated.jjumaReference}.` : ''}${params.jjumaFailureReason ? ` Reason: ${params.jjumaFailureReason}.` : ''}${noteSuffix}`,
      timestamp: now,
    }),
  ]);
  return { ok, withdrawal: updated };
}

function decodeBase64Bytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Hex(bytes: Uint8Array | string): Promise<string> {
  const input = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const MAX_UPLOAD_IMAGE_BYTES = 8 * 1024 * 1024;
const MIN_UPLOAD_IMAGE_BYTES = 100;
const MIN_DIMENSION_PX = 16;
const MAX_DIMENSION_PX = 8192;
const MAX_IMAGE_PIXELS = 32_000_000;

const SUSPICIOUS_MARKUP_RE =
  /<\s*(?:script|iframe|object|embed|svg|foreignobject|html|body|meta|link|style)\b|javascript:|vbscript:|onload\s*=|onerror\s*=|<\?php/i;

function containsSuspiciousMarkup(bytes: Uint8Array): boolean {
  let latin = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    latin += String.fromCharCode(...slice);
  }
  return SUSPICIOUS_MARKUP_RE.test(latin);
}

function readU16BE(b: Uint8Array, i: number): number {
  return (b[i] << 8) | b[i + 1];
}

function readU16LE(b: Uint8Array, i: number): number {
  return b[i] | (b[i + 1] << 8);
}

function readU32BE(b: Uint8Array, i: number): number {
  return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
}

function inspectPngDimensions(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 33) return { ok: false };
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (!isPng) return { ok: false };
  const chunkType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (chunkType !== 'IHDR') return { ok: false };
  const width = readU32BE(bytes, 16);
  const height = readU32BE(bytes, 20);
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  return { ok: true, width, height };
}

function isValidPngChunkCrc(bytes: Uint8Array, offset: number, dataLength: number): boolean {
  let crc = 0xffffffff;
  for (let i = offset + 4; i < offset + 8 + dataLength; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const actual = (crc ^ 0xffffffff) >>> 0;
  const crcOffset = offset + 8 + dataLength;
  const expected = (bytes[crcOffset] * 0x1000000 + (bytes[crcOffset + 1] << 16) + (bytes[crcOffset + 2] << 8) + bytes[crcOffset + 3]) >>> 0;
  return actual === expected;
}

function stripPngMetadataChunks(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 33) return null;
  const allowedCriticalAndColor = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB']);
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let pos = 8;
  let totalOut = 8;
  let sawIend = false;
  let sawIdat = false;

  while (pos + 12 <= bytes.length) {
    const length = readU32BE(bytes, pos);
    const totalChunkLen = 12 + length;
    if (length > bytes.length || pos + totalChunkLen > bytes.length) return null;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (!/^[A-Za-z]{4}$/.test(type) || !isValidPngChunkCrc(bytes, pos, length)) return null;
    if (type === 'IEND' && length !== 0) return null;
    if (type === 'IDAT') sawIdat = true;
    if (type[0] >= 'A' && type[0] <= 'Z' && !allowedCriticalAndColor.has(type)) return null;
    if (allowedCriticalAndColor.has(type)) {
      const part = bytes.subarray(pos, pos + totalChunkLen);
      chunks.push(part);
      totalOut += part.length;
    }
    pos += totalChunkLen;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend || !sawIdat || pos !== bytes.length) return null;
  const out = new Uint8Array(totalOut);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

function parseJpegAndStripMetadata(bytes: Uint8Array): { ok: boolean; stripped?: Uint8Array; width?: number; height?: number } {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { ok: false };
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let totalOut = 2;
  let pos = 2;
  let width: number | undefined;
  let height: number | undefined;
  let sawSos = false;
  let eoiIndex = -1;

  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) return { ok: false };
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) return { ok: false };
    const marker = bytes[pos++];

    if (marker === 0xd8 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9) {
      const eoi = new Uint8Array([0xff, 0xd9]);
      parts.push(eoi);
      totalOut += 2;
      eoiIndex = pos;
      break;
    }
    if (pos + 2 > bytes.length) return { ok: false };
    const segLen = readU16BE(bytes, pos);
    if (segLen < 2 || pos + segLen > bytes.length) return { ok: false };

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && segLen >= 7) {
      height = readU16BE(bytes, pos + 3);
      width = readU16BE(bytes, pos + 5);
    }

    const isMetadataMarker = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (marker === 0xda) {
      sawSos = true;
      const tail = bytes.subarray(pos - 2);
      parts.push(tail);
      totalOut += tail.length;
      for (let i = pos + segLen; i + 1 < bytes.length; i++) {
        if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
          eoiIndex = i + 2;
        }
      }
      break;
    }
    if (!isMetadataMarker) {
      const seg = bytes.subarray(pos - 2, pos + segLen);
      parts.push(seg);
      totalOut += seg.length;
    }
    pos += segLen;
  }

  if (!sawSos || eoiIndex !== bytes.length) return { ok: false };
  if (
    !width ||
    !height ||
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }

  const out = new Uint8Array(totalOut);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return { ok: true, stripped: out, width, height };
}

function inspectWebp(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 30) return { ok: false };
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || webp !== 'WEBP') return { ok: false };
  const riffSize = bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24);
  if (riffSize + 8 > bytes.length + 64 || riffSize < 20) return { ok: false };

  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  let width = 0;
  let height = 0;
  if (chunk === 'VP8 ' && bytes.length >= 30) {
    width = readU16LE(bytes, 26) & 0x3fff;
    height = readU16LE(bytes, 28) & 0x3fff;
  } else if (chunk === 'VP8L' && bytes.length >= 25) {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunk === 'VP8X' && bytes.length >= 30) {
    width = (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)) + 1;
    height = (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) + 1;
  }
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  return { ok: true, width, height };
}

function inspectGif(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 14) return { ok: false };
  const hdr = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  if (hdr !== 'GIF87a' && hdr !== 'GIF89a') return { ok: false };
  const width = readU16LE(bytes, 6);
  const height = readU16LE(bytes, 8);
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  if (bytes[bytes.length - 1] !== 0x3b) return { ok: false };
  return { ok: true, width, height };
}

function scanAndStripImageBytes(
  bytes: Uint8Array,
  declaredMime?: string
): { ok: true; ext: 'jpg' | 'png' | 'webp' | 'gif'; contentType: string; stripped: Uint8Array } | { ok: false; reason: string } {
  if (!bytes || bytes.length < MIN_UPLOAD_IMAGE_BYTES || bytes.length > MAX_UPLOAD_IMAGE_BYTES) {
    return { ok: false, reason: 'Image size must be between 100 bytes and 8 MB.' };
  }
  if (declaredMime && /svg|html|xml|script/i.test(declaredMime)) {
    return { ok: false, reason: 'SVG, HTML, and XML payloads are blocked.' };
  }
  if (containsSuspiciousMarkup(bytes)) {
    return { ok: false, reason: 'Image failed security scan: embedded markup or script detected.' };
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const jpg = parseJpegAndStripMetadata(bytes);
    if (!jpg.ok || !jpg.stripped) {
      return { ok: false, reason: 'Malformed JPEG file or invalid dimensions.' };
    }
    return { ok: true, ext: 'jpg', contentType: 'image/jpeg', stripped: jpg.stripped };
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const pngInfo = inspectPngDimensions(bytes);
    const stripped = pngInfo.ok ? stripPngMetadataChunks(bytes) : null;
    if (!pngInfo.ok || !stripped) {
      return { ok: false, reason: 'Malformed PNG file or invalid dimensions.' };
    }
    return { ok: true, ext: 'png', contentType: 'image/png', stripped };
  }
  return { ok: false, reason: 'Only JPG, JPEG, and PNG image files are allowed. WebP, GIF, and other formats are not accepted.' };
}

async function uploadImagesToR2Binding(
  images: string[],
  prefix: string,
  env: Env,
  origin: string,
  ownerUid = ''
): Promise<{ urls: string[]; provider: 'cloudflare_r2' | 'inline_fallback'; error?: string }> {
  if (!Array.isArray(images) || images.length === 0) {
    return { urls: [], provider: 'inline_fallback' };
  }

  const parsedImages: Array<{ raw: string; bytes?: Uint8Array; ext?: 'jpg' | 'png' | 'webp' | 'gif'; contentType?: string }> = [];
  for (const img of images) {
    if (!img || typeof img !== 'string') continue;
    if (img.startsWith('data:')) {
      const match = img.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match) {
        return { urls: [], provider: 'inline_fallback', error: 'Blocked unsupported data URI image.' };
      }
      const declaredMime = match[1].toLowerCase().trim();
      const b64Clean = match[2].replace(/\s+/g, '');
      const approxBytes = Math.floor((b64Clean.length * 3) / 4);
      if (approxBytes < MIN_UPLOAD_IMAGE_BYTES || approxBytes > MAX_UPLOAD_IMAGE_BYTES) {
        return { urls: [], provider: 'inline_fallback', error: 'Image size must be between 100 bytes and 8 MB.' };
      }
      const bytes = decodeBase64Bytes(b64Clean);
      const scan = scanAndStripImageBytes(bytes, declaredMime);
      if (!scan.ok) {
        return { urls: [], provider: 'inline_fallback', error: scan.reason };
      }
      const declaredByFormat: Record<string, string> = {
        'image/jpeg': 'image/jpeg',
        'image/jpg': 'image/jpeg',
        'image/png': 'image/png',
      };
      if (declaredByFormat[declaredMime] !== scan.contentType) {
        return { urls: [], provider: 'inline_fallback', error: 'Image security check failed: the declared file type does not match its actual contents. Please upload a genuine JPG or PNG photo.' };
      }
      parsedImages.push({ raw: img, bytes: scan.stripped, ext: scan.ext, contentType: scan.contentType });
    } else {
      // Marketplace ad uploads must be freshly scanned image bytes, never caller-supplied URLs.
      // Existing public image URLs are retained by the frontend and are not sent to this upload route.
      if (prefix === 'ad' || prefix.startsWith('ad_')) {
        return { urls: [], provider: 'inline_fallback', error: 'Blocked unverified image link. Please select the original JPG or PNG photo from your device so it can be security-checked.' };
      }
      parsedImages.push({ raw: img });
    }
  }

  const hasBinaryUploads = parsedImages.some((p) => Boolean(p.bytes));
  const bucket = resolveR2Binding(env);
  if (hasBinaryUploads && !bucket) {
    return { urls: [], provider: 'inline_fallback', error: 'Cloudflare R2 storage bucket binding is not configured.' };
  }

  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const cleanUid = ownerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'anonymous';
  const isKyc = safePrefix === 'kyc' || safePrefix.startsWith('kyc_');
  const isAvatar = safePrefix === 'avatar' || safePrefix.startsWith('avatar_');
  const dateFolder = new Date().toISOString().slice(0, 7);
  let usedR2 = false;
  const urls: string[] = [];

  for (const item of parsedImages) {
    if (!item.bytes || !item.ext || !item.contentType) {
      urls.push(item.raw);
      continue;
    }
    if (!bucket) {
      return { urls: [], provider: 'inline_fallback', error: 'Cloudflare R2 storage bucket binding is not configured.' };
    }
    try {
      const hash = (await sha256Hex(item.bytes)).slice(0, 20);
      const filename =
        isKyc || isAvatar
          ? `${safePrefix}_${hash}.${item.ext}`
          : `${cleanUid}_${safePrefix}_${hash}.${item.ext}`;
      const key = isKyc
        ? `kyc/${cleanUid}/${filename}`
        : isAvatar
        ? `avatars/${cleanUid}/${filename}`
        : `listings/${dateFolder}/${filename}`;

      await bucket.put(key, item.bytes, {
        httpMetadata: {
          contentType: item.contentType,
          cacheControl: isKyc ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable',
        },
      });
      usedR2 = true;
      urls.push(resolveR2ObjectUrl(key, env, origin, isKyc));
    } catch {
      return { urls: [], provider: 'inline_fallback', error: 'Failed to store uploaded image in Cloudflare R2.' };
    }
  }

  return {
    urls,
    provider: usedR2 ? 'cloudflare_r2' : 'inline_fallback',
  };
}

const LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1 = [
  'admin_passcodes',
  'admin_security_meta',
  'audit_logs',
  'privacy_requests',
  'users',
] as const;

async function cleanupEmptyPrivateTablesFromPublicDb(db: WorkerD1Database): Promise<void> {
  try {
    const existingRes = await db
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_passcodes','admin_security_meta','audit_logs','privacy_requests','users')`
      )
      .all<{ name: string }>();
    const existingNames = new Set((existingRes.results || []).map((r) => String(r.name || '')));
    if (existingNames.size === 0) return;

    let adminPasscodesCount = 0;
    if (existingNames.has('admin_passcodes')) {
      const cntRow = await db.prepare(`SELECT COUNT(*) AS cnt FROM admin_passcodes`).first<{ cnt: number }>().catch(() => null);
      adminPasscodesCount = Number(cntRow?.cnt || 0);
      if (adminPasscodesCount === 0) {
        await db.prepare(`DROP TABLE IF EXISTS admin_passcodes`).run().catch(() => {});
      }
    }
    if (existingNames.has('admin_security_meta') && adminPasscodesCount === 0) {
      await db.prepare(`DROP TABLE IF EXISTS admin_security_meta`).run().catch(() => {});
    }
    for (const tbl of ['audit_logs', 'privacy_requests', 'users'] as const) {
      if (!existingNames.has(tbl)) continue;
      const cntRow = await db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).first<{ cnt: number }>().catch(() => null);
      if (Number(cntRow?.cnt || 0) === 0) {
        await db.prepare(`DROP TABLE IF EXISTS ${tbl}`).run().catch(() => {});
      }
    }
    await db.prepare(`DROP INDEX IF EXISTS idx_users_email`).run().catch(() => {});
    await db.prepare(`DROP INDEX IF EXISTS idx_privacy_user`).run().catch(() => {});
    await db.prepare(`DROP INDEX IF EXISTS idx_audit_timestamp`).run().catch(() => {});
    await db.prepare(`DROP INDEX IF EXISTS idx_admin_passcodes_active`).run().catch(() => {});
  } catch {}
}

async function ensureD1Schema(db: WorkerD1Database, force = false): Promise<boolean> {
  if (!force && schemaReady) return true;
  try {
    const stmts = D1_SCHEMA_STATEMENTS.map((sql) => db.prepare(sql));
    const results = await db.batch(stmts);
    const ok = results.every((r) => r.success !== false);
    if (ok) {
      await cleanupEmptyPrivateTablesFromPublicDb(db);
      schemaReady = true;
    }
    return ok;
  } catch {
    return false;
  }
}

async function ensureUsersD1Schema(usersDb: WorkerD1Database, dedicated: boolean, force = false): Promise<boolean> {
  if (!dedicated) {
    return false;
  }
  if (!force && usersSchemaReady) return true;
  try {
    const stmts = USERS_ONLY_SCHEMA_STATEMENTS.map((sql) => usersDb.prepare(sql));
    const results = await usersDb.batch(stmts);
    const ok = results.every((r) => r.success !== false);
    if (ok) {
      let existingCols: Set<string> | null = null;
      try {
        const pragmaRes = await usersDb.prepare(`PRAGMA table_info(users)`).all<{ name: string }>();
        if (Array.isArray(pragmaRes.results) && pragmaRes.results.length > 0) {
          existingCols = new Set(pragmaRes.results.map((r) => String(r?.name || '').trim().toLowerCase()).filter(Boolean));
        }
      } catch {}
      for (const alterSql of USER_COLUMN_MIGRATIONS) {
        const colMatch = alterSql.match(/ADD\s+COLUMN\s+([a-zA-Z0-9_]+)/i);
        const colName = colMatch ? colMatch[1].toLowerCase() : '';
        if (existingCols && colName && existingCols.has(colName)) continue;
        try {
          await usersDb.prepare(alterSql).run();
        } catch {}
      }
      usersSchemaReady = true;
    }
    return ok;
  } catch {
    return false;
  }
}

interface SqlMutation {
  sql: string;
  params: unknown[];
}

function buildCategoryMutation(cat: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(cat);
  const ts = String(cat.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO categories (id, name, slug, icon, description, listing_fee_ugx, subcategories_json, fields_json, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              slug = excluded.slug,
              icon = excluded.icon,
              description = excluded.description,
              listing_fee_ugx = excluded.listing_fee_ugx,
              subcategories_json = excluded.subcategories_json,
              fields_json = excluded.fields_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(cat.id),
        String(cat.name || ''),
        String(cat.slug || cat.id),
        String(cat.icon || ''),
        String(cat.description || ''),
        Number(cat.listingFeeUgx || 0),
        JSON.stringify(Array.isArray(cat.subcategories) ? cat.subcategories : []),
        JSON.stringify(Array.isArray(cat.fields) ? cat.fields : []),
        raw,
        ts,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('categories', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(cat.id), raw, ts],
    },
  ];
}

function buildListingMutation(ad: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(ad);
  const ts = String(ad.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO listings (
              id, seller_id, seller_name, seller_phone, seller_whatsapp, seller_verified,
              category_id, category_name, subcategory, title, description, price, price_type,
              condition, district, town, images_json, attributes_json, status, package_id,
              fee_paid_ugx, is_promoted, is_free_listing, payment_provider, payment_phone,
              views_count, impressions_count, phone_clicks_count, whatsapp_clicks_count,
              inquiries_count, favorites_count, shares_count, created_at, expires_at, updated_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              seller_id = excluded.seller_id,
              seller_name = excluded.seller_name,
              seller_phone = excluded.seller_phone,
              seller_whatsapp = excluded.seller_whatsapp,
              seller_verified = excluded.seller_verified,
              category_id = excluded.category_id,
              category_name = excluded.category_name,
              subcategory = excluded.subcategory,
              title = excluded.title,
              description = excluded.description,
              price = excluded.price,
              price_type = excluded.price_type,
              condition = excluded.condition,
              district = excluded.district,
              town = excluded.town,
              images_json = excluded.images_json,
              attributes_json = excluded.attributes_json,
              status = excluded.status,
              package_id = excluded.package_id,
              fee_paid_ugx = excluded.fee_paid_ugx,
              is_promoted = excluded.is_promoted,
              is_free_listing = excluded.is_free_listing,
              payment_provider = excluded.payment_provider,
              payment_phone = excluded.payment_phone,
              views_count = excluded.views_count,
              impressions_count = excluded.impressions_count,
              phone_clicks_count = excluded.phone_clicks_count,
              whatsapp_clicks_count = excluded.whatsapp_clicks_count,
              inquiries_count = excluded.inquiries_count,
              favorites_count = excluded.favorites_count,
              shares_count = excluded.shares_count,
              created_at = excluded.created_at,
              expires_at = excluded.expires_at,
              updated_at = excluded.updated_at,
              raw_json = excluded.raw_json`,
      params: [
        String(ad.id),
        String(ad.sellerId || ''),
        String(ad.sellerName || ''),
        String(ad.sellerPhone || ''),
        String(ad.sellerWhatsapp || ''),
        ad.sellerVerified ? 1 : 0,
        String(ad.categoryId || ''),
        String(ad.categoryName || ''),
        String(ad.subcategory || ''),
        String(ad.title || ''),
        String(ad.description || ''),
        Number(ad.price || 0),
        String(ad.priceType || 'negotiable'),
        String(ad.condition || 'used_good'),
        String(ad.district || ''),
        String(ad.town || ''),
        JSON.stringify(Array.isArray(ad.images) ? ad.images : []),
        JSON.stringify(ad.attributes && typeof ad.attributes === 'object' ? ad.attributes : {}),
        String(ad.status || 'active'),
        String(ad.packageId || 'standard'),
        Number(ad.feePaidUgx || 0),
        ad.isPromoted ? 1 : 0,
        ad.isFreeListing ? 1 : 0,
        String(ad.paymentProvider || ''),
        String(ad.paymentPhone || ''),
        Number(ad.viewsCount || 0),
        Number(ad.impressionsCount || 0),
        Number(ad.phoneClicksCount || 0),
        Number(ad.whatsappClicksCount || 0),
        Number(ad.inquiriesCount || 0),
        Number(ad.favoritesCount || 0),
        Number(ad.sharesCount || 0),
        String(ad.createdAt || ''),
        String(ad.expiresAt || ''),
        ts,
        raw,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('listings', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(ad.id), raw, ts],
    },
  ];
}

function buildSettingsMutation(s: Record<string, any>, docId = 'platform'): SqlMutation[] {
  const normalizedPkgs = normalizeWorkerPackagesMap(s.packages, s);
  const stdFee = Number(s.standardListingFeeUgx ?? s.standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5000);
  const renFee = Number(s.renewalFeeUgx ?? s.renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2000);
  const featFee = Number(s.featuredListingFeeUgx ?? s.featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15000);
  const boostFee = Number(s.boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 10000);
  const agentFee = Number(s.agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 20000);
  const bizFee = Number(s.businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35000);
  const bizGoldFee = Number(s.businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65000);
  const diamFee = Number(s.diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 100000);
  const durationDays = Number(s.standardDurationDays ?? s.standard_duration_days ?? 30);
  const freePost = Boolean(s.freePostingEnabled ?? s.free_posting_enabled ?? false);
  const freeRen = Boolean(s.freeRenewalEnabled ?? s.free_renewal_enabled ?? false);
  const freeBoost = Boolean(s.freeBoostEnabled ?? s.free_boost_enabled ?? false);
  const hostedCheckout = Boolean(s.hostedCheckoutEnabled ?? s.hosted_checkout_enabled ?? true);
  const rawBoostPrice = s.boostPriceUgx ?? s.boost_price_ugx;
  const boostPriceUgx = typeof rawBoostPrice === 'number' && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : undefined;
  const heroNotice = String(s.heroNotice ?? s.hero_notice ?? '');

  const enriched = {
    ...s,
    siteName: String(s.siteName || s.site_name || 'Kumpi Market Uganda'),
    site_name: String(s.siteName || s.site_name || 'Kumpi Market Uganda'),
    tagline: String(s.tagline || ''),
    defaultCurrency: 'UGX',
    default_currency: 'UGX',
    standardListingFeeUgx: stdFee,
    standard_listing_fee_ugx: stdFee,
    renewalFeeUgx: renFee,
    renewal_fee_ugx: renFee,
    featuredListingFeeUgx: featFee,
    featured_listing_fee_ugx: featFee,
    boostedListingFeeUgx: boostFee,
    agentListingFeeUgx: agentFee,
    businessListingFeeUgx: bizFee,
    businessGoldenFeeUgx: bizGoldFee,
    diamondListingFeeUgx: diamFee,
    standardDurationDays: durationDays,
    standard_duration_days: durationDays,
    freePostingEnabled: freePost,
    free_posting_enabled: freePost,
    freeRenewalEnabled: freeRen,
    free_renewal_enabled: freeRen,
    freeBoostEnabled: freeBoost,
    free_boost_enabled: freeBoost,
    hostedCheckoutEnabled: hostedCheckout,
    hosted_checkout_enabled: hostedCheckout,
    ...(boostPriceUgx !== undefined ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {}),
    heroNotice: heroNotice,
    hero_notice: heroNotice,
    boostBannerDurationDays: Math.max(1, Number(s.boostBannerDurationDays ?? 14)),
    boostBannerRotationSeconds: Math.max(3, Number(s.boostBannerRotationSeconds ?? 5)),
    packages: normalizedPkgs,
    packages_json: JSON.stringify(normalizedPkgs),
    updatedAt: String(s.updatedAt || nowIso()),
  };

  const raw = JSON.stringify(enriched);
  const ts = enriched.updatedAt;
  return [
    {
      sql: `INSERT INTO settings (
              id, site_name, tagline, default_currency, standard_listing_fee_ugx, renewal_fee_ugx,
              standard_duration_days, free_posting_enabled, free_renewal_enabled, packages_json, raw_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              site_name = excluded.site_name,
              tagline = excluded.tagline,
              default_currency = excluded.default_currency,
              standard_listing_fee_ugx = excluded.standard_listing_fee_ugx,
              renewal_fee_ugx = excluded.renewal_fee_ugx,
              standard_duration_days = excluded.standard_duration_days,
              free_posting_enabled = excluded.free_posting_enabled,
              free_renewal_enabled = excluded.free_renewal_enabled,
              packages_json = excluded.packages_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        docId,
        enriched.siteName,
        enriched.tagline,
        'UGX',
        stdFee,
        renFee,
        durationDays,
        freePost ? 1 : 0,
        freeRen ? 1 : 0,
        enriched.packages_json,
        raw,
        ts,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('settings', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [docId, raw, ts],
    },
  ];
}

function buildUserMutation(user: Record<string, any>): SqlMutation[] {
  const safe = sanitizeUserRecord(user);
  const raw = JSON.stringify(safe);
  const ts = nowIso();
  const permsJson = JSON.stringify(
    safe.permissions && typeof safe.permissions === 'object'
      ? safe.permissions
      : { canPostAds: true, canMessage: true, canPostWanted: true }
  );
  return [
    {
      sql: `INSERT INTO users (
              id, email, name, role, account_type, owner_full_name,
              phone, whatsapp, region, district, location_details, business_name, is_verified,
              joined_date, avatar_url, avatar_r2_key, national_id_number, national_id_url, national_id_r2_key,
              onboarding_completed, documents_submitted_at, allow_document_update, account_status, suspension_reason,
              verification_status, verification_note, deletion_requested_at, deletion_reason, permissions_json, referred_by,
              raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              account_type = excluded.account_type,
              owner_full_name = excluded.owner_full_name,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              region = excluded.region,
              district = excluded.district,
              location_details = excluded.location_details,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              avatar_r2_key = excluded.avatar_r2_key,
              national_id_number = excluded.national_id_number,
              national_id_url = excluded.national_id_url,
              national_id_r2_key = excluded.national_id_r2_key,
              onboarding_completed = excluded.onboarding_completed,
              documents_submitted_at = excluded.documents_submitted_at,
              allow_document_update = excluded.allow_document_update,
              account_status = excluded.account_status,
              suspension_reason = excluded.suspension_reason,
              verification_status = excluded.verification_status,
              verification_note = excluded.verification_note,
              deletion_requested_at = excluded.deletion_requested_at,
              deletion_reason = excluded.deletion_reason,
              permissions_json = excluded.permissions_json,
              referred_by = CASE WHEN users.referred_by != '' THEN users.referred_by ELSE excluded.referred_by END,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(safe.id),
        String(safe.email || '').toLowerCase(),
        String(safe.name || ''),
        String(safe.role || 'seller'),
        String(safe.accountType || 'regular'),
        String(safe.ownerFullName || ''),
        String(safe.phone || ''),
        String(safe.whatsapp || ''),
        String(safe.region || ''),
        String(safe.district || ''),
        String(safe.locationDetails || ''),
        String(safe.businessName || ''),
        safe.isVerified ? 1 : 0,
        String(safe.joinedDate || ''),
        String(safe.avatarUrl || ''),
        String(safe.avatarR2Key || ''),
        String(safe.nationalIdNumber || ''),
        String(safe.nationalIdUrl || ''),
        String(safe.nationalIdR2Key || ''),
        safe.onboardingCompleted ? 1 : 0,
        String(safe.documentsSubmittedAt || ''),
        safe.allowDocumentUpdate ? 1 : 0,
        String(safe.accountStatus || 'active'),
        String(safe.suspensionReason || ''),
        String(safe.verificationStatus || (safe.isVerified ? 'approved' : 'unsubmitted')),
        String(safe.verificationNote || ''),
        String(safe.deletionRequestedAt || ''),
        String(safe.deletionReason || ''),
        permsJson,
        String(safe.referredBy || ''),
        raw,
        ts,
      ],
    },
  ];
}

function buildPrivacyRequestMutation(reqRec: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(reqRec);
  const ts = String(reqRec.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO privacy_requests (id, user_id, email, type, subject, message, status, created_at, updated_at, raw_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              updated_at = excluded.updated_at,
              raw_json = excluded.raw_json`,
      params: [
        String(reqRec.id),
        String(reqRec.userId || ''),
        String(reqRec.email || ''),
        String(reqRec.type || 'complaint'),
        String(reqRec.subject || ''),
        String(reqRec.message || ''),
        String(reqRec.status || 'pending'),
        String(reqRec.createdAt || nowIso()),
        ts,
        raw,
      ],
    },
  ];
}

function buildPaymentMutation(p: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(p);
  return [
    {
      sql: `INSERT INTO payments (
              id, reference, listing_id, listing_title, seller_id, seller_name, amount_ugx,
              currency, provider, account_or_phone, status, package_id, package_name,
              receipt_number, created_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status = excluded.status,
              listing_id = excluded.listing_id,
              listing_title = excluded.listing_title,
              raw_json = excluded.raw_json`,
      params: [
        String(p.id),
        String(p.reference || ''),
        String(p.listingId || ''),
        String(p.listingTitle || ''),
        String(p.sellerId || ''),
        String(p.sellerName || ''),
        Number(p.amountUgx || 0),
        String(p.currency || 'UGX'),
        String(p.provider || 'jjuma_pay'),
        String(p.accountOrPhone || ''),
        String(p.status || 'successful'),
        String(p.packageId || 'standard'),
        String(p.packageName || ''),
        String(p.receiptNumber || ''),
        String(p.createdAt || nowIso()),
        raw,
      ],
    },
  ];
}

function buildAuditLogMutation(log: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(log);
  return [
    {
      sql: `INSERT INTO audit_logs (
              id, actor_id, actor_name, actor_role, action, target_type, target_id, details, timestamp, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING`,
      params: [
        String(log.id),
        String(log.actorId || ''),
        String(log.actorName || ''),
        String(log.actorRole || ''),
        String(log.action || ''),
        String(log.targetType || 'user'),
        String(log.targetId || ''),
        String(log.details || ''),
        String(log.timestamp || nowIso()),
        raw,
      ],
    },
  ];
}

function buildWantedMutation(w: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(w);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO wanted_requests (id, buyer_id, buyer_name, buyer_phone, buyer_whatsapp, title, description, category_id, category_name, district, budget_ugx, status, responses_count, created_at, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              buyer_id = excluded.buyer_id,
              buyer_name = excluded.buyer_name,
              buyer_phone = excluded.buyer_phone,
              buyer_whatsapp = excluded.buyer_whatsapp,
              title = excluded.title,
              description = excluded.description,
              category_id = excluded.category_id,
              category_name = excluded.category_name,
              district = excluded.district,
              budget_ugx = excluded.budget_ugx,
              status = excluded.status,
              responses_count = excluded.responses_count,
              created_at = excluded.created_at,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(w.id),
        String(w.buyerId || ''),
        String(w.buyerName || ''),
        String(w.buyerPhone || ''),
        String(w.buyerWhatsapp || ''),
        String(w.title || ''),
        String(w.description || ''),
        String(w.categoryId || ''),
        String(w.categoryName || ''),
        String(w.district || ''),
        Number(w.budgetUgx || 0),
        String(w.status || 'active'),
        Number(w.responsesCount || 0),
        String(w.createdAt || ''),
        raw,
        ts,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('wanted_requests', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(w.id), raw, ts],
    },
  ];
}

function buildReportMutation(r: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(r);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO reports (id, listing_id, listing_title, reporter_id, reporter_name, reason, details, status, created_at, raw_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              listing_id = excluded.listing_id,
              listing_title = excluded.listing_title,
              reporter_id = excluded.reporter_id,
              reporter_name = excluded.reporter_name,
              reason = excluded.reason,
              details = excluded.details,
              status = excluded.status,
              created_at = excluded.created_at,
              raw_json = excluded.raw_json`,
      params: [
        String(r.id),
        String(r.listingId || ''),
        String(r.listingTitle || ''),
        String(r.reporterId || ''),
        String(r.reporterName || ''),
        String(r.reason || ''),
        String(r.details || ''),
        String(r.status || 'pending'),
        String(r.createdAt || ''),
        raw,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('reports', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(r.id), raw, ts],
    },
  ];
}

function mergeConversationMessages(
  existingMsgs: unknown,
  incomingMsgs: unknown
): Record<string, any>[] {
  const map = new Map<string, Record<string, any>>();
  const addList = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, any>;
      const text = String(m.text || '').trim();
      if (!text) continue;
      const id = String(m.id || `${m.senderId || ''}_${m.timestamp || ''}_${text.slice(0, 24)}`);
      if (!map.has(id)) {
        map.set(id, { ...m, id, text });
      }
    }
  };
  addList(existingMsgs);
  addList(incomingMsgs);
  return Array.from(map.values()).sort((a, b) => {
    const ta = Date.parse(String(a.timestamp || '')) || 0;
    const tb = Date.parse(String(b.timestamp || '')) || 0;
    return ta - tb;
  });
}

function buildConversationMutation(c: Record<string, any>): SqlMutation[] {
  const raw = JSON.stringify(c);
  const ts = String(c.updatedAt || nowIso());
  return [
    {
      sql: `INSERT INTO conversations (id, listing_id, buyer_id, seller_id, participants_json, messages_json, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              listing_id = excluded.listing_id,
              buyer_id = excluded.buyer_id,
              seller_id = excluded.seller_id,
              participants_json = excluded.participants_json,
              messages_json = excluded.messages_json,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(c.id),
        String(c.listingId || ''),
        String(c.buyerId || ''),
        String(c.sellerId || ''),
        JSON.stringify(Array.isArray(c.participants) ? c.participants : []),
        JSON.stringify(Array.isArray(c.messages) ? c.messages : []),
        raw,
        ts,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('conversations', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(c.id), raw, ts],
    },
  ];
}

async function runBatchMutations(db: WorkerD1Database, mutations: SqlMutation[]): Promise<boolean> {
  if (mutations.length === 0) return true;
  const ok = await ensureD1Schema(db);
  if (!ok) return false;
  try {
    const stmts = mutations.map((m) => db.prepare(m.sql).bind(...m.params));
    const res = await db.batch(stmts);
    return res.every((r) => r.success !== false);
  } catch {
    return false;
  }
}

async function runUserBatchMutations(
  usersDb: WorkerD1Database,
  dedicated: boolean,
  mutations: SqlMutation[]
): Promise<boolean> {
  if (!dedicated) return false;
  if (mutations.length === 0) return true;
  const ok = await ensureUsersD1Schema(usersDb, dedicated);
  if (!ok) return false;
  try {
    const stmts = mutations.map((m) => usersDb.prepare(m.sql).bind(...m.params));
    const res = await usersDb.batch(stmts);
    return res.every((r) => r.success !== false);
  } catch {
    return false;
  }
}

const workerMemoryRateLimits = new Map<string, { count: number; resetAt: number }>();

function getWorkerClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

async function enforceWorkerRateLimit(
  db: WorkerD1Database | undefined,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (db) {
    try {
      await ensureD1Schema(db);
      // Atomic increment prevents concurrent requests from racing past the shared limit.
      const row = await db
        .prepare(`INSERT INTO rate_limits (bucket_key, count, reset_at)
          VALUES (?, 1, ?)
          ON CONFLICT(bucket_key) DO UPDATE SET
            count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
            reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
          RETURNING count, reset_at`)
        .bind(bucketKey, nowSec + windowSeconds, nowSec, nowSec)
        .first<{ count: number; reset_at: number }>();
      if (!row) return { allowed: false, retryAfterSec: windowSeconds };
      const count = Number(row.count);
      const resetAt = Number(row.reset_at);
      if (!Number.isFinite(count) || !Number.isFinite(resetAt)) {
        return { allowed: false, retryAfterSec: windowSeconds };
      }
      if (count > maxRequests) {
        return { allowed: false, retryAfterSec: Math.max(1, resetAt - nowSec) };
      }
      return { allowed: true, retryAfterSec: 0 };
    } catch {
      // Fail closed: local isolate memory is not a safe replacement for shared D1 state.
      return { allowed: false, retryAfterSec: windowSeconds };
    }
  }

  // Memory limiting is only used when no D1 binding exists.
  const prev = workerMemoryRateLimits.get(bucketKey);
  if (prev && prev.resetAt > nowSec) {
    if (prev.count >= maxRequests) {
      return { allowed: false, retryAfterSec: Math.max(1, prev.resetAt - nowSec) };
    }
    prev.count += 1;
  } else {
    if (workerMemoryRateLimits.size > 5000) {
      for (const [k, v] of workerMemoryRateLimits.entries()) {
        if (v.resetAt <= nowSec) workerMemoryRateLimits.delete(k);
      }
    }
    workerMemoryRateLimits.set(bucketKey, { count: 1, resetAt: nowSec + windowSeconds });
  }
  return { allowed: true, retryAfterSec: 0 };
}

async function readTextBodyWithLimit(
  request: Request,
  maxBytes: number
): Promise<{ text: string; tooLarge?: boolean }> {
  const cl = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(cl) && cl > maxBytes) {
    return { text: '', tooLarge: true };
  }
  const reader = request.body?.getReader();
  if (!reader) {
    const t = await request.text();
    if (new TextEncoder().encode(t).byteLength > maxBytes) {
      return { text: '', tooLarge: true };
    }
    return { text: t };
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return { text: '', tooLarge: true };
        }
        chunks.push(value);
      }
    }
  } catch {
    return { text: '' };
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return { text: new TextDecoder().decode(combined) };
}

async function readJsonBodyWithLimit(
  request: Request,
  maxBytes = 256 * 1024
): Promise<{ body: Record<string, any>; tooLarge?: boolean; invalidJson?: boolean }> {
  const res = await readTextBodyWithLimit(request, maxBytes);
  if (res.tooLarge) return { body: {}, tooLarge: true };
  if (!res.text) return { body: {} };
  try {
    const parsed = JSON.parse(res.text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { body: {}, invalidJson: true };
    }
    return { body: parsed };
  } catch {
    return { body: {}, invalidJson: true };
  }
}

async function readJsonBody(request: Request, maxBytes = 6 * 1024 * 1024): Promise<Record<string, any>> {
  const { body } = await readJsonBodyWithLimit(request, maxBytes);
  return body;
}

function sqlLit(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function exportSnapshotAsSqliteDump(snapshot: Record<string, any>, dbId: string): string {
  const lines: string[] = [
    '-- Kumpi Market Uganda — Cloudflare D1 SQLite Export',
    `-- Target Database ID: ${dbId}`,
    `-- Generated At: ${nowIso()}`,
    '',
    ...D1_SCHEMA_STATEMENTS.map((s) => `${s};`),
    '',
  ];
  const allMutations: SqlMutation[] = [];
  if (snapshot.settings) allMutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
  for (const cat of snapshot.categories || []) if (cat?.id) allMutations.push(...buildCategoryMutation(cat));
  for (const ad of snapshot.listings || []) if (ad?.id) allMutations.push(...buildListingMutation(ad));
  for (const w of snapshot.wantedRequests || []) if (w?.id) allMutations.push(...buildWantedMutation(w));
  for (const rep of snapshot.reports || []) if (rep?.id) allMutations.push(...buildReportMutation(rep));
  for (const conv of snapshot.conversations || []) if (conv?.id) allMutations.push(...buildConversationMutation(conv));

  for (const m of allMutations) {
    let idx = 0;
    const formatted = m.sql.replace(/\?/g, () => sqlLit(m.params[idx++]));
    lines.push(`${formatted};`);
  }
  return `${lines.join('\n')}\n`;
}

async function findUserForAuth(
  db: WorkerD1Database,
  auth: VerifiedFirebaseToken | null,
  explicitId?: string,
  explicitEmail?: string,
  allowUnverifiedEmailLookup = false
): Promise<Record<string, any> | null> {
  const id = String(explicitId || auth?.uid || '').trim();
  const email = String(explicitEmail || auth?.email || '').trim().toLowerCase();
  if (id) {
    const row = await db.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
    if (row?.raw_json) {
      try {
        return sanitizeUserRecord(JSON.parse(row.raw_json));
      } catch {}
    }
  }
  const canLookupByEmail = allowUnverifiedEmailLookup || Boolean(auth?.emailVerified);
  if (email && canLookupByEmail) {
    const row = await db
      .prepare(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`)
      .bind(email)
      .first<{ raw_json: string }>();
    if (row?.raw_json) {
      try {
        return sanitizeUserRecord(JSON.parse(row.raw_json));
      } catch {}
    }
  }
  return null;
}

function isCallerAdmin(auth: VerifiedFirebaseToken | null, dbUser?: Record<string, any> | null, env?: Env): boolean {
  if (!isAdminToken(auth, env)) return false;
  if (dbUser && (dbUser.accountStatus === 'suspended' || dbUser.accountStatus === 'banned')) return false;
  return true;
}

function isOwnerOfRecord(auth: VerifiedFirebaseToken, dbUser: Record<string, any> | null, ownerId: string): boolean {
  if (!ownerId) return false;
  if (auth.uid === ownerId) return true;
  if (dbUser?.id && dbUser.id === ownerId) return true;
  return false;
}

async function verifyJjumaPaymentServerSide(
  db: WorkerD1Database,
  env: Env,
  params: {
    identifiers: string[];
    expectedMinAmountUgx: number;
    targetListingId?: string;
    sellerId?: string;
    authUid?: string;
    clientRequestId?: string;
    referenceCode?: string;
  }
): Promise<{
  verified: boolean;
  replayed?: boolean;
  amountUgx: number;
  transactionId: string;
  reference: string;
  error?: string;
}> {
  const cleanIds = Array.from(new Set(params.identifiers.map((v) => String(v || '').trim()).filter(Boolean)));
  const minFee = Math.max(0, Number(params.expectedMinAmountUgx || 0));

  if (cleanIds.length === 0) {
    return {
      verified: false,
      amountUgx: 0,
      transactionId: '',
      reference: '',
      error: `Verified payment receipt is required (minimum UGX ${minFee.toLocaleString()}).`,
    };
  }

  for (const cid of cleanIds) {
    let existingRow: { raw_json: string } | null;
    try {
      existingRow = await db
        .prepare(`SELECT raw_json FROM payments WHERE id = ? OR reference = ? LIMIT 1`)
        .bind(cid, cid)
        .first<{ raw_json: string }>();
    } catch {
      return {
        verified: false,
        amountUgx: 0,
        transactionId: cid,
        reference: cid,
        error: 'Unable to check payment reuse protection. Please retry shortly.',
      };
    }
    if (existingRow?.raw_json) {
      let rec: Record<string, any>;
      try {
        rec = JSON.parse(existingRow.raw_json) as Record<string, any>;
      } catch {
        return {
          verified: false,
          replayed: true,
          amountUgx: 0,
          transactionId: cid,
          reference: cid,
          error: 'An existing payment record could not be safely validated. Please contact support.',
        };
      }
      if (String(rec?.status || '').toLowerCase() === 'successful') {
        return {
          verified: false,
          replayed: true,
          amountUgx: 0,
          transactionId: cid,
          reference: String(rec?.reference || cid),
          error: 'This payment transaction has already been used. A new payment is required.',
        };
      }
    }
  }

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  if (!secretKey) {
    return {
      verified: false,
      amountUgx: 0,
      transactionId: cleanIds[0],
      reference: cleanIds[0],
      error: 'Payment verification secret is not configured on the server.',
    };
  }

  for (const vid of cleanIds) {
    try {
      const vRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${secretKey}` },
      });
      if (vRes.ok) {
        const vData: any = await vRes.json().catch(() => ({}));
        const d = vData?.data && typeof vData.data === 'object' ? vData.data : vData;
        const rawStatuses = [
          d?.status,
          d?.payment_status,
          d?.provider_status,
          d?.raw_gateway_status,
          d?.transaction?.status,
          d?.transaction?.payment_status,
          vData?.transaction?.status,
        ]
          .filter((v) => typeof v === 'string' && v.trim())
          .map((v) => String(v).trim().toLowerCase());
        const isPaid =
          rawStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) ||
          d?.paid === true ||
          d?.credited === true;
        const paidAmount = Number(
          d?.source_amount ??
            d?.amount ??
            d?.transaction?.source_amount ??
            d?.transaction?.amount ??
            vData?.source_amount ??
            vData?.amount ??
            0
        );
        const paidCurrency = String(
          d?.source_currency ??
            d?.currency ??
            d?.transaction?.source_currency ??
            d?.transaction?.currency ??
            vData?.source_currency ??
            vData?.currency ??
            ''
        ).trim().toUpperCase();
        // A successful status alone is insufficient: only accept a confirmed UGX payment.
        if (isPaid && paidCurrency === 'UGX' && Number.isFinite(paidAmount) && paidAmount >= minFee) {
          return {
            verified: true,
            amountUgx: paidAmount,
            transactionId: String(d?.transaction_id || vid),
            reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid),
          };
        }
        if (isPaid && paidAmount > 0 && paidAmount < minFee) {
          return {
            verified: false,
            amountUgx: paidAmount,
            transactionId: String(d?.transaction_id || vid),
            reference: String(d?.reference_code || d?.reference || vid),
            error: `Paid amount (UGX ${paidAmount.toLocaleString()}) is less than required UGX ${minFee.toLocaleString()}.`,
          };
        }
      }
    } catch {}
  }

  const primarySlug = cleanIds[0];
  const refCode = String(params.referenceCode || '').trim();
  const reqId = String(params.clientRequestId || '').trim();
  if (primarySlug && (refCode || reqId)) {
    try {
      const cbQs = new URLSearchParams();
      if (refCode) cbQs.set('ref', refCode);
      else if (reqId) {
        cbQs.set('recovery', 'attempt');
        cbQs.set('client_request_id', reqId);
      }
      const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(primarySlug)}/callback?${cbQs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (cbRes.ok) {
        const cbData: any = await cbRes.json().catch(() => ({}));
        const cbStatuses = [cbData?.status, cbData?.transaction?.status, cbData?.transaction?.payment_status]
          .filter((v) => typeof v === 'string' && v.trim())
          .map((v) => String(v).trim().toLowerCase());
        const cbPaid = cbStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s));
        const providerVerified = Boolean(cbData?.provider_verified);
        const completionVerified = Boolean(cbData?.completion_verified);
        const cbAmount = Number(
          cbData?.transaction?.source_amount ?? cbData?.transaction?.amount ?? cbData?.source_amount ?? cbData?.amount ?? 0
        );
        // Do not trust callback/recovery payloads as proof of payment. They are not
        // independently authenticated here and may be browser-reachable. Only the
        // authenticated JJuma verification endpoint above can authorize activation.
      }
    } catch {}
  }

  return {
    verified: false,
    amountUgx: 0,
    transactionId: primarySlug,
    reference: refCode || primarySlug,
    error: `Payment verification could not be confirmed for UGX ${minFee.toLocaleString()}. Please complete Mobile Money confirmation first.`,
  };
}

const AP_PBKDF2_ITERATIONS = 100_000;
const AP_TOKEN_TTL_SEC = 12 * 60 * 60;
let apEphemeralHmacSecret: string | null = null;

function apBytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function apHexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function apConstTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function apEncodeBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function apConstTimeEqualStrings(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return apConstTimeEqualBytes(new Uint8Array(da), new Uint8Array(db));
}

async function apHashPasscode(passcode: string): Promise<{ passcodeHash: string; salt: string }> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = apBytesToHex(saltBytes);
  const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: AP_PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMat,
    256
  );
  const hashHex = apBytesToHex(new Uint8Array(bits));
  return {
    salt: saltHex,
    passcodeHash: `pbkdf2_sha256$${AP_PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`,
  };
}

async function apVerifyPasscodeHash(passcode: string, storedHash: string): Promise<boolean> {
  if (!passcode || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  if (!/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;
  try {
    const saltBytes = apHexToBytes(saltHex);
    const expectedBytes = apHexToBytes(expectedHex);
    const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes as any, iterations, hash: 'SHA-256' },
      keyMat,
      256
    );
    return apConstTimeEqualBytes(new Uint8Array(bits), expectedBytes);
  } catch {
    return false;
  }
}

async function apResolveHmacSecret(targetDb: WorkerD1Database | undefined, env: Env): Promise<string> {
  const envSecret = String(env.ADMIN_PANEL_TOKEN_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  if (targetDb) {
    try {
      const row = await targetDb
        .prepare(`SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`)
        .first<{ meta_value: string }>();
      if (row?.meta_value && row.meta_value.length >= 32) {
        return row.meta_value;
      }
      const generated = apBytesToHex(crypto.getRandomValues(new Uint8Array(32)));
      await targetDb
        .prepare(`INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES ('panel_hmac_secret', ?, ?)`)
        .bind(generated, nowIso())
        .run();
      const reread = await targetDb
        .prepare(`SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`)
        .first<{ meta_value: string }>();
      if (reread?.meta_value && reread.meta_value.length >= 32) {
        return reread.meta_value;
      }
      return generated;
    } catch {}
  }
  if (!apEphemeralHmacSecret) {
    apEphemeralHmacSecret = apBytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  }
  return apEphemeralHmacSecret;
}

async function apSignUnlockToken(
  auth: { uid: string; email: string },
  hmacSecret: string
): Promise<{ unlockToken: string; expiresAt: string }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + AP_TOKEN_TTL_SEC;
  const payload = {
    uid: auth.uid,
    email: auth.email.toLowerCase(),
    scope: 'admin_panel',
    iat: nowSec,
    exp: expSec,
  };
  const encodedPayload = apEncodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encodedPayload));
  return {
    unlockToken: `${encodedPayload}.${apEncodeBase64Url(new Uint8Array(sigBuf))}`,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

async function apVerifyUnlockToken(
  request: Request,
  auth: { uid: string; email: string } | null,
  callerIsAdmin: boolean,
  hmacSecret: string
): Promise<boolean> {
  if (!auth || !callerIsAdmin || !hmacSecret) return false;
  const raw = (request.headers.get('X-Admin-Passcode-Token') || request.headers.get('x-admin-passcode-token') || '').trim();
  if (!raw || raw.length > 2048) return false;
  const parts = raw.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(hmacSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(parts[0])));
    const actualSig = decodeBase64UrlBytes(parts[1]);
    if (!apConstTimeEqualBytes(expectedSig, actualSig)) return false;
    const payloadJson = new TextDecoder().decode(decodeBase64UrlBytes(parts[0]));
    const payload = JSON.parse(payloadJson) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.scope !== 'admin_panel') return false;
    if (payload.uid !== auth.uid) return false;
    if (String(payload.email || '').toLowerCase() !== auth.email.toLowerCase()) return false;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return false;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return false;
    return true;
  } catch {
    return false;
  }
}

async function apReadPasscodesFromDb(targetDb: WorkerD1Database) {
  const qRes = await targetDb
    .prepare(
      `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by
       FROM admin_passcodes
       ORDER BY created_at DESC`
    )
    .all<{
      id: string;
      label: string;
      passcode_hash: string;
      salt: string;
      is_active: number;
      created_at: string;
      updated_at: string;
      last_used_at: string;
      created_by: string;
    }>();
  return (qRes.results || []).map((r) => ({
    id: String(r.id),
    label: String(r.label || ''),
    passcodeHash: String(r.passcode_hash || ''),
    salt: String(r.salt || ''),
    isActive: Number(r.is_active) === 1,
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
    lastUsedAt: r.last_used_at ? String(r.last_used_at) : undefined,
    createdBy: r.created_by ? String(r.created_by) : undefined,
  }));
}

async function handleD1(request: Request, url: URL, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, POST, DELETE, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const action = String(url.searchParams.get('action') || '').toLowerCase();

  const statusParam = String(url.searchParams.get('status') || '').trim().toLowerCase();
  const sellerParam = String(url.searchParams.get('sellerId') || '').trim();
  const hasFreshParam = url.searchParams.has('fresh');
  const hasAuthHeader = Boolean((request.headers.get('authorization') || '').trim());
  const isEdgeCacheablePublicGet =
    request.method === 'GET' &&
    !hasAuthHeader &&
    !hasFreshParam &&
    !sellerParam &&
    (!statusParam || statusParam === 'active') &&
    (action === 'listings' ||
      action === 'boosted-banner' ||
      action === 'categories' ||
      action === 'settings' ||
      action === 'wanted');

  const edgeCache: any = typeof caches !== 'undefined' ? (caches as any).default : null;
  const edgeCacheUrl = new URL(url.toString());
  edgeCacheUrl.searchParams.delete('fresh');
  const edgeCacheReq = isEdgeCacheablePublicGet ? new Request(edgeCacheUrl.toString(), { method: 'GET' }) : null;

  if (edgeCache && edgeCacheReq) {
    try {
      const cachedHit: Response | undefined = await edgeCache.match(edgeCacheReq);
      if (cachedHit) {
        const hitHeaders = new Headers(cachedHit.headers);
        for (const [hk, hv] of Object.entries(corsHeaders())) {
          hitHeaders.set(hk, hv);
        }
        hitHeaders.set('Cache-Control', 'public, max-age=60, s-maxage=60');
        hitHeaders.set('X-Kumpi-Edge-Cache', 'HIT');
        return new Response(cachedHit.body, {
          status: cachedHit.status,
          headers: hitHeaders,
        });
      }
    } catch {}
  }

  const jsonResponse = async (data: unknown, status = 200, methods = 'GET, POST, DELETE, OPTIONS'): Promise<Response> => {
    const res = workerJsonResponse(request, env, data, status, methods);
    if (edgeCache && edgeCacheReq && status === 200) {
      try {
        const resForCache = res.clone();
        const cacheHeaders = new Headers(resForCache.headers);
        cacheHeaders.delete('Access-Control-Allow-Origin');
        cacheHeaders.set('Cache-Control', 'public, max-age=60, s-maxage=60');
        await edgeCache.put(edgeCacheReq, new Response(resForCache.body, { status: 200, headers: cacheHeaders }));
      } catch {}
      const outHeaders = new Headers(res.headers);
      outHeaders.set('Cache-Control', 'public, max-age=60, s-maxage=60');
      outHeaders.set('X-Kumpi-Edge-Cache', 'MISS');
      return new Response(res.body, { status: res.status, headers: outHeaders });
    }
    if (action === 'user-subscription') {
      const privateHeaders = new Headers(res.headers);
      privateHeaders.set('Cache-Control', 'private, no-store, no-cache, max-age=0, must-revalidate');
      privateHeaders.set('Pragma', 'no-cache');
      privateHeaders.set('Expires', '0');
      privateHeaders.set('Vary', 'Authorization');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: privateHeaders });
    }
    return res;
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const db = resolveD1Binding(env);
  const { db: usersDb, dedicated: usersDbDedicated } = resolveUsersD1Binding(env);
  const dbId = String(env.CLOUDFLARE_D1_DATABASE_ID || DEFAULT_D1_DATABASE_ID);
  const usersDbId = String(env.CLOUDFLARE_USERS_D1_DATABASE_ID || '');
  const configured = Boolean(db);

  const authResult = await verifyFirebaseRequestTokenDetailed(request);
  const auth = authResult.auth;
  const authJwkUnavailable = authResult.jwkUnavailable;
  if (auth && !isAllowedGmailEmail(auth.email)) {
    return jsonResponse({ success: false, code: 'GMAIL_ONLY_REQUIRED', error: GMAIL_ONLY_ERROR }, 403);
  }
  const isFastUserSubGet = request.method === 'GET' && action === 'user-subscription';
  let callerUser: Record<string, any> | null = null;
  if (db) {
    await ensureD1Schema(db);
  }
  if (usersDb) {
    await ensureUsersD1Schema(usersDb, usersDbDedicated);
    if (auth) {
      callerUser = await findUserForAuth(usersDb, auth, undefined, undefined, false);
    }
  }
  if (auth && !callerUser && !isFastUserSubGet) {
    callerUser = await fetchCallerFromAccountWorker(request, env);
  }
  if (auth && usersDb) {
    const revocationOwnerId = String(callerUser?.id || auth.uid).trim();
    try {
      const revocationRow = await usersDb
        .prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`)
        .bind(revocationOwnerId)
        .first<{ raw_json: string }>();
      if (revocationRow?.raw_json) {
        const revocationUser = JSON.parse(revocationRow.raw_json) as Record<string, any>;
        const validAfter = Number(revocationUser.tokensValidAfterSec || revocationUser.tokens_valid_after_sec || 0);
        if (validAfter > 0 && (auth.authTime < validAfter || auth.iat < validAfter)) {
          return jsonResponse({ success: false, code: 'TOKEN_REVOKED', error: 'Your session was revoked. Please sign in again.' }, 401);
        }
      }
    } catch {
      return jsonResponse({ success: false, code: 'SESSION_CHECK_UNAVAILABLE', error: 'Unable to verify account session security. Please try again.' }, 503);
    }
  }

  const callerIsAdmin = isCallerAdmin(auth, callerUser, env);

  if (request.method === 'GET') {
    if (action === 'boosted-banner') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      await ensureD1Schema(db);
      const suspendedIds = new Set<string>();
      if (usersDb) {
        const suspRes = await usersDb
          .prepare(`SELECT id FROM users WHERE account_status IN ('suspended', 'banned')`)
          .all<{ id: string }>()
          .catch(() => ({ success: false, results: [] as { id: string }[] }));
        for (const r of suspRes.results || []) {
          if (r?.id) suspendedIds.add(r.id);
        }
      }
      const qRes = await db
        .prepare(`SELECT raw_json FROM listings WHERE status = 'active' ORDER BY created_at DESC`)
        .all<{ raw_json: string }>();
      const now = Date.now();
      const boosted: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const ad = JSON.parse(row.raw_json);
          if (!ad || !ad.id || String(ad.status || '').toLowerCase() !== 'active') continue;
          if (!ad.isBoosted || ad.isBannerActive === false) continue;
          if (ad.sellerSuspended === true || suspendedIds.has(String(ad.sellerId || ''))) continue;
          if (ad.boostExpiresAt) {
            const boostExpMs = new Date(ad.boostExpiresAt).getTime();
            if (!isNaN(boostExpMs) && boostExpMs <= now) continue;
          }
          if (ad.expiresAt) {
            const expMs = new Date(ad.expiresAt).getTime();
            if (!isNaN(expMs) && expMs <= now) continue;
          }
          boosted.push(ad);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, listings: boosted });
    }

    if (action === 'listings') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      await ensureD1Schema(db);

      const statusFilter = String(url.searchParams.get('status') || '').trim().toLowerCase();
      const categoryFilter = String(url.searchParams.get('categoryId') || url.searchParams.get('category') || '').trim();
      const districtFilter = String(url.searchParams.get('district') || '').trim();
      const searchFilter = String(url.searchParams.get('search') || url.searchParams.get('q') || '').trim();
      const conditionFilter = String(url.searchParams.get('condition') || '').trim();
      const sellerFilter = String(url.searchParams.get('sellerId') || '').trim();

      const requiresAuthScope =
        Boolean(sellerFilter) ||
        (Boolean(statusFilter) && statusFilter !== 'active');

      if (requiresAuthScope) {
        if (!auth) {
          return jsonResponse({ success: false, error: 'Authentication required.' }, 401);
        }
        if (sellerFilter && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, sellerFilter)) {
          return jsonResponse({ success: false, error: 'Access denied to another seller dashboard.' }, 403);
        }
        if (!sellerFilter && statusFilter && statusFilter !== 'active' && !callerIsAdmin) {
          return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
        }
      }

      // Collect suspended user IDs from Users D1 so suspended sellers' ads are hidden from public feeds
      const suspendedIds = new Set<string>();
      if (usersDb) {
        const suspRes = await usersDb
          .prepare(`SELECT id FROM users WHERE account_status IN ('suspended', 'banned')`)
          .all<{ id: string }>()
          .catch(() => ({ success: false, results: [] as { id: string }[] }));
        for (const r of suspRes.results || []) {
          if (r?.id) suspendedIds.add(r.id);
        }
      }

      const catFilterLower = categoryFilter.toLowerCase();
      const distFilterLower = districtFilter.toLowerCase();
      const condFilterLower = conditionFilter.toLowerCase();

      // Push common filters into indexed D1 columns so public feeds do not
      // deserialize every listing before filtering in JavaScript.
      const where: string[] = [];
      const bindings: unknown[] = [];
      if (!sellerFilter && !callerIsAdmin) {
        where.push(`status = 'active'`);
      } else if (statusFilter && statusFilter !== 'all') {
        where.push(`LOWER(status) = ?`);
        bindings.push(statusFilter);
      }
      if (sellerFilter) {
        where.push(`seller_id = ?`);
        bindings.push(sellerFilter);
      }
      if (categoryFilter && catFilterLower !== 'all') {
        where.push(`(category_id = ? OR LOWER(category_name) = ?)`);
        bindings.push(categoryFilter, catFilterLower);
      }
      if (districtFilter && distFilterLower !== 'all' && !distFilterLower.includes('all')) {
        where.push(`(LOWER(district) LIKE ? OR LOWER(?) LIKE '%' || LOWER(district) || '%' OR LOWER(town) LIKE ?)`);
        bindings.push(`%${distFilterLower}%`, distFilterLower, `%${distFilterLower}%`);
      }
      if (conditionFilter && condFilterLower !== 'all') {
        where.push(`LOWER(condition) = ?`);
        bindings.push(condFilterLower);
      }
      const listingsSql = `SELECT raw_json FROM listings${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY is_promoted DESC, created_at DESC`;
      const qRes = await db
        .prepare(listingsSql)
        .bind(...bindings)
        .all<{ raw_json: string }>();
      if (!qRes.success) {
        return jsonResponse({ success: false, configured: true, error: 'Cloudflare D1 query failed' }, 502);
      }
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const searchTokens = searchFilter ? searchFilter.toLowerCase().split(/\s+/).filter(Boolean) : [];
      const listings: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const ad = JSON.parse(row.raw_json);
          if (!ad || !ad.id) continue;
          const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
          if (!isNaN(expMs) && now >= expMs + threeDaysMs) continue;

           const subscriptionLinked =
             Boolean(ad.subscriptionId) ||
             Boolean(ad.coveredBySubscription) ||
             ad.paymentProvider === 'package_subscription';
           // Package-covered products disappear at the exact package expiry.
           if (subscriptionLinked && Number.isFinite(expMs) && expMs <= now && !sellerFilter && !callerIsAdmin) continue;

          if (!sellerFilter && !callerIsAdmin) {
            if (String(ad.status || '').toLowerCase() !== 'active') continue;
            if (ad.sellerSuspended === true || suspendedIds.has(String(ad.sellerId || ''))) continue;
          } else {
            if (statusFilter && statusFilter !== 'all' && String(ad.status || '').toLowerCase() !== statusFilter) continue;
          }
          if (categoryFilter && catFilterLower !== 'all') {
            if (String(ad.categoryId || '') !== categoryFilter && String(ad.categoryName || '').toLowerCase() !== catFilterLower) continue;
          }
          if (districtFilter && distFilterLower !== 'all' && !distFilterLower.includes('all')) {
            const adDist = String(ad.district || '').toLowerCase();
            const adTown = String(ad.town || '').toLowerCase();
            if (adDist !== distFilterLower && !adDist.includes(distFilterLower) && !distFilterLower.includes(adDist) && !adTown.includes(distFilterLower)) {
              continue;
            }
          }
          if (conditionFilter && condFilterLower !== 'all' && String(ad.condition || '').toLowerCase() !== condFilterLower) continue;
          if (searchTokens.length > 0) {
            const hay = `${ad.title || ''} ${ad.description || ''} ${ad.categoryName || ''} ${ad.subcategory || ''} ${ad.district || ''} ${ad.town || ''} ${ad.sellerName || ''} ${Object.values(ad.attributes || {}).join(' ')}`.toLowerCase();
            if (!searchTokens.every((tok) => hay.includes(tok))) continue;
          }
          if (sellerFilter && String(ad.sellerId || '') !== sellerFilter) continue;
          listings.push(ad);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, listings });
    }

    if (action === 'listing') {
      const id = String(url.searchParams.get('id') || '').trim();
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      if (!db) return jsonResponse({ success: false, configured: false, listing: null }, 503);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let listing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          listing = JSON.parse(row.raw_json);
        } catch {}
      }
      let listingRestricted = Boolean(listing && listing.sellerSuspended === true);
      if (listing && !listingRestricted && listing.sellerId && usersDb) {
        try {
          const sRow = await usersDb
            .prepare(`SELECT account_status FROM users WHERE id = ? LIMIT 1`)
            .bind(String(listing.sellerId))
            .first<{ account_status?: string }>();
          if (sRow?.account_status === 'suspended' || sRow?.account_status === 'banned') {
            listingRestricted = true;
          }
        } catch {}
      }
      const detailExpiryMs = listing?.expiresAt ? new Date(listing.expiresAt).getTime() : NaN;
      const detailIsSubscriptionLinked = Boolean(
        listing?.subscriptionId || listing?.coveredBySubscription || listing?.paymentProvider === 'package_subscription'
      );
      const detailPackageExpired = detailIsSubscriptionLinked && Number.isFinite(detailExpiryMs) && detailExpiryMs <= Date.now();
      if (listing && (listing.status !== 'active' || listingRestricted || detailPackageExpired)) {
        if (!auth || (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(listing.sellerId || '')))) {
          return jsonResponse({ success: false, error: 'Listing not publicly available' }, 404);
        }
      }
      return jsonResponse({ success: Boolean(listing), configured: true, listing }, listing ? 200 : 404);
    }

    if (action === 'categories') {
      const catMap = new Map<string, Record<string, any>>();
      (DEFAULT_WORKER_CATEGORIES || []).forEach(c => {
        if (c?.id) catMap.set(c.id, { ...c });
      });
      if (db) {
        try {
          await ensureD1Schema(db);
          const qRes = await db.prepare(`SELECT raw_json FROM categories ORDER BY name ASC`).all<{ raw_json: string }>();
          for (const row of qRes.results || []) {
            try {
              const c = JSON.parse(row.raw_json);
              if (c?.id) {
                const existing = catMap.get(c.id);
                const name = (typeof c.name === 'string' && c.name.trim().length > 0) ? c.name.trim() : (existing?.name || c.id);
                catMap.set(c.id, {
                  ...(existing || {}),
                  ...c,
                  id: c.id,
                  name,
                  subcategories: Array.isArray(c.subcategories) && c.subcategories.length > 0 ? c.subcategories : (existing?.subcategories || []),
                });
              }
            } catch {}
          }
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, categories: Array.from(catMap.values()) });
    }

    if (action === 'settings') {
      if (!db) return jsonResponse({ success: true, configured: false, settings: null });
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>();
      let settings: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          const parsed = JSON.parse(row.raw_json);
          const normalizedPkgs = normalizeWorkerPackagesMap(parsed?.packages, parsed);
          const stdFee = Number(parsed.standardListingFeeUgx ?? parsed.standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5000);
          const renFee = Number(parsed.renewalFeeUgx ?? parsed.renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2000);
          const featFee = Number(parsed.featuredListingFeeUgx ?? parsed.featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15000);
          const boostFee = Number(parsed.boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 10000);
          const agentFee = Number(parsed.agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 20000);
          const bizFee = Number(parsed.businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35000);
          const bizGoldFee = Number(parsed.businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65000);
          const diamFee = Number(parsed.diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 100000);
          const durationDays = Number(parsed.standardDurationDays ?? parsed.standard_duration_days ?? 30);
          const freePost = Boolean(parsed.freePostingEnabled ?? parsed.free_posting_enabled ?? false);
          const freeRen = Boolean(parsed.freeRenewalEnabled ?? parsed.free_renewal_enabled ?? false);
          const freeBoost = Boolean(parsed.freeBoostEnabled ?? parsed.free_boost_enabled ?? false);
          const hostedCheckout = Boolean(parsed.hostedCheckoutEnabled ?? parsed.hosted_checkout_enabled ?? true);
          const rawBoostPrice = parsed.boostPriceUgx ?? parsed.boost_price_ugx;
          const boostPriceUgx = typeof rawBoostPrice === 'number' && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : undefined;
          const heroNotice = String(parsed.heroNotice ?? parsed.hero_notice ?? '');

          settings = {
            ...parsed,
            siteName: String(parsed.siteName || parsed.site_name || 'Kumpi Market Uganda'),
            site_name: String(parsed.siteName || parsed.site_name || 'Kumpi Market Uganda'),
            tagline: String(parsed.tagline || ''),
            defaultCurrency: 'UGX',
            default_currency: 'UGX',
            standardListingFeeUgx: stdFee,
            standard_listing_fee_ugx: stdFee,
            renewalFeeUgx: renFee,
            renewal_fee_ugx: renFee,
            featuredListingFeeUgx: featFee,
            featured_listing_fee_ugx: featFee,
            boostedListingFeeUgx: boostFee,
            agentListingFeeUgx: agentFee,
            businessListingFeeUgx: bizFee,
            businessGoldenFeeUgx: bizGoldFee,
            diamondListingFeeUgx: diamFee,
            standardDurationDays: durationDays,
            standard_duration_days: durationDays,
            freePostingEnabled: freePost,
            free_posting_enabled: freePost,
            freeRenewalEnabled: freeRen,
            free_renewal_enabled: freeRen,
            freeBoostEnabled: freeBoost,
            free_boost_enabled: freeBoost,
            hostedCheckoutEnabled: hostedCheckout,
            hosted_checkout_enabled: hostedCheckout,
            ...(boostPriceUgx !== undefined ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {}),
            heroNotice: heroNotice,
            hero_notice: heroNotice,
            boostBannerDurationDays: Math.max(1, Number(parsed.boostBannerDurationDays ?? 14)),
            boostBannerRotationSeconds: Math.max(3, Number(parsed.boostBannerRotationSeconds ?? 5)),
            packages: normalizedPkgs,
            packages_json: JSON.stringify(normalizedPkgs),
          };
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, settings });
    }

    if (action === 'packages') {
      let settings: Record<string, any> | null = null;
      if (db) {
        await ensureD1Schema(db);
        const row = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>();
        if (row?.raw_json) {
          try {
            settings = JSON.parse(row.raw_json);
          } catch {}
        }
      }
      const packages = normalizeWorkerPackagesMap(settings?.packages, settings);
      const isBusiness = callerUser?.accountType === 'business' || callerIsAdmin;
      const eligiblePackages = Object.values(packages).filter((p: any) => {
        if (p.isActive === false) return false;
        if (p.isRenewal || p.id === 'renew') return false;
        if (p.allowedAccountTypes === 'business' && !isBusiness && !isEligibleWorkerSubscriptionPackage(p.id, p)) return false;
        return true;
      });
      return jsonResponse({ success: true, configured, packages, eligiblePackages });
    }

    if (action === 'wanted') {
      if (!db) return jsonResponse({ success: true, configured: false, wantedRequests: [] });
      await ensureD1Schema(db);
      const qRes = await db.prepare(`SELECT raw_json FROM wanted_requests ORDER BY created_at DESC`).all<{ raw_json: string }>();
      const wantedRequests: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const w = JSON.parse(row.raw_json);
          if (w?.id) wantedRequests.push(w);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, wantedRequests });
    }

    if (action === 'user') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'user');
      }
      await ensureUsersD1Schema(usersDb, usersDbDedicated);
      const reqId = String(url.searchParams.get('id') || '').trim();
      const reqEmail = String(url.searchParams.get('email') || '').trim().toLowerCase();

      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && (!callerUser || callerUser.id !== reqId)) {
          return jsonResponse({ success: false, error: 'Access denied to another user profile.' }, 403);
        }
        if (reqEmail && auth.email && reqEmail !== auth.email.toLowerCase()) {
          return jsonResponse({ success: false, error: 'Access denied to another user profile.' }, 403);
        }
      }

      const found = await findUserForAuth(
        usersDb,
        auth,
        callerIsAdmin ? reqId || auth.uid : reqId || auth.uid,
        callerIsAdmin ? reqEmail || undefined : auth.email,
        callerIsAdmin
      );
      if (found && isAdminToken(auth, env) && isAdminEmail(found.email, env)) {
        found.role = 'admin';
      }
      return jsonResponse({ success: Boolean(found), configured: true, user: found }, found ? 200 : 404);
    }

    if (action === 'users') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'users');
      }
      await ensureUsersD1Schema(usersDb, usersDbDedicated);
      const qRes = await usersDb.prepare(`SELECT raw_json FROM users ORDER BY updated_at DESC`).all<{ raw_json: string }>();
      const users: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const u = JSON.parse(row.raw_json);
          if (u?.id) users.push(sanitizeUserRecord(u));
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, users });
    }

    if (action === 'payments') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      await ensureD1Schema(db);
      const targetId = callerUser?.id || auth.uid;
      const qRes = callerIsAdmin
        ? await db.prepare(`SELECT raw_json FROM payments ORDER BY created_at DESC`).all<{ raw_json: string }>()
        : await db
            .prepare(`SELECT raw_json FROM payments WHERE seller_id = ? OR seller_id = ? ORDER BY created_at DESC`)
            .bind(targetId, auth.uid)
            .all<{ raw_json: string }>();
      const payments: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const p = JSON.parse(row.raw_json);
          if (p?.id) payments.push(p);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, payments });
    }

    if (action === 'reports') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      await ensureD1Schema(db);
      const qRes = await db.prepare(`SELECT raw_json FROM reports ORDER BY created_at DESC`).all<{ raw_json: string }>();
      const reports: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const r = JSON.parse(row.raw_json);
          if (r?.id) reports.push(r);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, reports });
    }

    if (action === 'audit-logs') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      if (usersDb && usersDbDedicated) {
        await ensureUsersD1Schema(usersDb, true);
        const qRes = await usersDb.prepare(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`).all<{ raw_json: string }>();
        const auditLogs: Record<string, any>[] = [];
        for (const row of qRes.results || []) {
          try {
            const log = JSON.parse(row.raw_json);
            if (log?.id) auditLogs.push(log);
          } catch {}
        }
        return jsonResponse({ success: true, configured: true, auditLogs });
      }
      return proxyToAccountWorker(request, env, 'audit-logs');
    }

    if (action === 'admin-stats') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      await ensureD1Schema(db);

      // Aggregate in D1 instead of downloading and parsing every raw record.
      // The grouped results are small and the independent queries run together.
      const usersCountPromise = usersDb
        ? usersDb
            .prepare(`SELECT COUNT(*) AS cnt FROM users`)
            .first<{ cnt: number }>()
            .then((r) => Number(r?.cnt || 0))
            .catch(() => 0)
        : (async () => {
            const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
            if (!authHeader) return 0;
            const base = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
            const r = await fetch(`${base}/api/d1?action=users`, {
              headers: { Authorization: authHeader, Accept: 'application/json' }
            }).catch(() => null);
            if (!r || !r.ok) return 0;
            const j = (await r.json().catch(() => null)) as { users?: unknown[] } | null;
            return Array.isArray(j?.users) ? j.users.length : 0;
          })();

      const [
        usersCount,
        listingStats,
        categoryRows,
        paymentStats,
        packageRows,
        reportsCount,
        wantedCount
      ] = await Promise.all([
        usersCountPromise,
        db.prepare(`
          SELECT
            COUNT(*) AS totalListings,
            COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS activeListingsCount,
            COALESCE(SUM(CASE WHEN fee_paid_ugx > 0 THEN 1 ELSE 0 END), 0) AS paidListingsCount,
            COALESCE(SUM(CASE WHEN status = 'pending_moderation' THEN 1 ELSE 0 END), 0) AS pendingReviewCount
          FROM listings
        `).first<Record<string, number>>(),
        db.prepare(`
          SELECT COALESCE(NULLIF(category_name, ''), 'General') AS categoryName, COUNT(*) AS count
          FROM listings
          GROUP BY COALESCE(NULLIF(category_name, ''), 'General')
        `).all<{ categoryName: string; count: number }>(),
        db.prepare(`
          SELECT COALESCE(SUM(CASE WHEN status = 'successful' THEN amount_ugx ELSE 0 END), 0) AS totalRevenueUgx
          FROM payments
        `).first<{ totalRevenueUgx: number }>(),
        db.prepare(`
          SELECT
            COALESCE(NULLIF(package_name, ''), NULLIF(package_id, ''), 'Standard Ad') AS packageName,
            COALESCE(SUM(amount_ugx), 0) AS amountUgx,
            COUNT(*) AS count
          FROM payments
          WHERE status = 'successful'
          GROUP BY COALESCE(NULLIF(package_name, ''), NULLIF(package_id, ''), 'Standard Ad')
        `).all<{ packageName: string; amountUgx: number; count: number }>(),
        db.prepare(`SELECT COUNT(*) AS cnt FROM reports WHERE status = 'pending'`).first<{ cnt: number }>(),
        db.prepare(`SELECT COUNT(*) AS cnt FROM wanted_requests`).first<{ cnt: number }>()
      ]);

      return jsonResponse({
        success: true,
        configured: true,
        stats: {
          totalUsers: usersCount,
          activeListingsCount: Number(listingStats?.activeListingsCount || 0),
          paidListingsCount: Number(listingStats?.paidListingsCount || 0),
          totalRevenueUgx: Number(paymentStats?.totalRevenueUgx || 0),
          pendingReviewCount: Number(listingStats?.pendingReviewCount || 0),
          reportedListingsCount: Number(reportsCount?.cnt || 0),
          totalWantedCount: Number(wantedCount?.cnt || 0),
          categoryDistribution: (categoryRows.results || []).map((row) => ({
            categoryName: String(row.categoryName || 'General'),
            count: Number(row.count || 0)
          })),
          revenueByPackage: (packageRows.results || []).map((row) => ({
            packageName: String(row.packageName || 'Standard Ad'),
            amountUgx: Number(row.amountUgx || 0),
            count: Number(row.count || 0)
          })),
          recentZeroResultSearches: []
        }
      });
    }

    if (action === 'privacy-requests') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (url.searchParams.get('all') === '1' && !callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      }
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'privacy-requests');
      }
      await ensureUsersD1Schema(usersDb, usersDbDedicated);
      const targetId = callerUser?.id || auth.uid;
      const qRes = callerIsAdmin && url.searchParams.get('all') === '1'
        ? await usersDb.prepare(`SELECT raw_json FROM privacy_requests ORDER BY created_at DESC`).all<{ raw_json: string }>()
        : await usersDb
            .prepare(`SELECT raw_json FROM privacy_requests WHERE user_id = ? OR user_id = ? ORDER BY created_at DESC`)
            .bind(targetId, auth.uid)
            .all<{ raw_json: string }>();
      const privacyRequests: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const item = JSON.parse(row.raw_json);
          if (item?.id) privacyRequests.push(item);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, privacyRequests, requests: privacyRequests });
    }

    if (action === 'export-my-data') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      await ensureD1Schema(db);
      if (usersDb) {
        await ensureUsersD1Schema(usersDb, usersDbDedicated);
      }
      const targetUid = callerUser?.id || auth.uid;
      const [userRec, listingsRes, wantedRes, paymentsRes, convRes, privRes] = await Promise.all([
        callerUser ? Promise.resolve(callerUser) : usersDb ? findUserForAuth(usersDb, auth) : Promise.resolve(null),
        db.prepare(`SELECT raw_json FROM listings WHERE seller_id = ? OR seller_id = ?`).bind(targetUid, auth.uid).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM wanted_requests WHERE buyer_id = ? OR buyer_id = ?`).bind(targetUid, auth.uid).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM payments WHERE seller_id = ? OR seller_id = ?`).bind(targetUid, auth.uid).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM conversations WHERE buyer_id = ? OR seller_id = ? OR buyer_id = ? OR seller_id = ?`).bind(targetUid, targetUid, auth.uid, auth.uid).all<{ raw_json: string }>(),
        usersDb
          ? usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE user_id = ? OR user_id = ?`).bind(targetUid, auth.uid).all<{ raw_json: string }>()
          : Promise.resolve({ results: [] as { raw_json: string }[] }),
      ]);
      const parseRows = (rows?: { raw_json: string }[]) =>
        (rows || []).map((r) => { try { return JSON.parse(r.raw_json); } catch { return null; } }).filter(Boolean);
      const maskedAccount = userRec
        ? sanitizeUserRecord({
            ...userRec,
            nationalIdNumber: maskWorkerNin(userRec.nationalIdNumber),
          })
        : null;
      const exportPayload = {
        exportedAt: nowIso(),
        account: maskedAccount,
        user: maskedAccount,
        listings: parseRows(listingsRes.results),
        wantedRequests: parseRows(wantedRes.results),
        payments: parseRows(paymentsRes.results),
        conversations: parseRows(convRes.results),
        privacyRequests: parseRows(privRes.results),
      };
      return jsonResponse({
        success: true,
        configured: true,
        ...exportPayload,
        data: exportPayload,
      });
    }

    if (action === 'conversation') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      const convId = String(url.searchParams.get('id') || url.searchParams.get('conversationId') || '').trim();
      if (!convId) return jsonResponse({ success: false, error: 'conversation id is required' }, 400);
      await ensureD1Schema(db);
      const row = await db
        .prepare(`SELECT raw_json FROM conversations WHERE id = ? LIMIT 1`)
        .bind(convId)
        .first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse({ success: false, configured: true, error: 'Conversation not found' }, 404);
      }
      let c: Record<string, any> | null = null;
      try { c = JSON.parse(row.raw_json); } catch {}
      if (!c?.id) return jsonResponse({ success: false, error: 'Invalid conversation record' }, 404);
      const isParticipant =
        callerIsAdmin ||
        isOwnerOfRecord(auth, callerUser, String(c.buyerId || '')) ||
        isOwnerOfRecord(auth, callerUser, String(c.sellerId || ''));
      if (!isParticipant) {
        return jsonResponse({ success: false, error: 'Access denied to this conversation.' }, 403);
      }
      return jsonResponse({ success: true, configured: true, conversation: c });
    }

    if (action === 'conversations') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      await ensureD1Schema(db);
      const targetId = callerUser?.id || auth.uid;
      const qRes = callerIsAdmin && url.searchParams.get('all') === '1'
        ? await db.prepare(`SELECT raw_json FROM conversations ORDER BY updated_at DESC`).all<{ raw_json: string }>()
        : await db
            .prepare(`SELECT raw_json FROM conversations WHERE buyer_id = ? OR seller_id = ? OR buyer_id = ? OR seller_id = ? ORDER BY updated_at DESC`)
            .bind(targetId, targetId, auth.uid, auth.uid)
            .all<{ raw_json: string }>();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const conversations: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const c = JSON.parse(row.raw_json);
          if (c?.id) {
            if (Array.isArray(c.messages)) {
              c.messages = c.messages.filter((m: any) => {
                const ts = m?.timestamp ? new Date(m.timestamp).getTime() : now;
                return isNaN(ts) || (now - ts <= sevenDaysMs);
              });
            }
            conversations.push(c);
          }
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, conversations });
    }

    if (action === 'admin-passcode-status') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcode-status');
      }
      await ensureUsersD1Schema(usersDb, true);
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const list = await apReadPasscodesFromDb(usersDb);
      const activeCount = list.filter((p) => p.isActive).length;
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      const unlocked = await apVerifyUnlockToken(request, auth, callerIsAdmin, hmacSecret);
      return jsonResponse({
        success: true,
        configured: true,
        hasPasscode: envPasscodeConfigured || list.length > 0,
        passcodeCount: list.length,
        activeCount,
        envPasscodeConfigured,
        unlocked,
      });
    }

    if (action === 'admin-passcodes') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcodes');
      }
      await ensureUsersD1Schema(usersDb, true);
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      const unlocked = await apVerifyUnlockToken(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel passcode verification required.' }, 403);
      }
      const list = await apReadPasscodesFromDb(usersDb);
      const safePasscodes = list.map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      return jsonResponse({
        success: true,
        configured: true,
        passcodes: safePasscodes,
        envPasscodeConfigured,
      });
    }

    if (action === 'user-subscription') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (authJwkUnavailable) {
        return jsonResponse({
          success: false,
          configured: true,
          error: 'Authentication verification service is temporarily unavailable. Please retry.',
          code: 'TOKEN_VERIFICATION_UNAVAILABLE',
        }, 503);
      }
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      const reqUserId = String(url.searchParams.get('userId') || '').trim();
      try {
        // Resolve the authenticated marketplace user ID and email-linked grants
        // concurrently so a slow/unreachable workers.dev round-trip cannot block
        // or cause a false "No active package" on mobile data.
        const [remoteCallerUser, emailSubRows] = await Promise.all([
          !callerUser ? fetchCallerFromAccountWorker(request, env, 4500, auth.uid) : Promise.resolve(callerUser),
          auth.emailVerified && auth.email
            ? db.prepare(
                `SELECT user_id FROM package_subscriptions
                 WHERE TRIM(LOWER(json_extract(raw_json, '$.userEmail'))) = LOWER(?)
                 ORDER BY updated_at DESC, purchase_date DESC LIMIT 20`
              ).bind(auth.email).all<{ user_id: string }>().catch(() => ({ results: [] as { user_id: string }[] }))
            : Promise.resolve({ results: [] as { user_id: string }[] }),
        ]);

        const effectiveCaller = callerUser || remoteCallerUser;
        const effectiveIsAdmin = isCallerAdmin(auth, effectiveCaller, env);

        let targetIds: string[];
        if (effectiveIsAdmin && reqUserId) {
          targetIds = [reqUserId];
        } else {
          const emailMatchedIds = (emailSubRows.results || [])
            .map((r) => String(r?.user_id || '').trim())
            .filter(Boolean);
          const callerEmail = String(effectiveCaller?.email || '').trim().toLowerCase();
          if (callerEmail && callerEmail !== String(auth.email || '').trim().toLowerCase()) {
            const extraEmailRows = await db.prepare(
              `SELECT user_id FROM package_subscriptions
               WHERE TRIM(LOWER(json_extract(raw_json, '$.userEmail'))) = LOWER(?)
               ORDER BY updated_at DESC, purchase_date DESC LIMIT 20`
            ).bind(callerEmail).all<{ user_id: string }>().catch(() => ({ results: [] as { user_id: string }[] }));
            for (const row of extraEmailRows.results || []) {
              const cid = String(row?.user_id || '').trim();
              if (cid) emailMatchedIds.push(cid);
            }
          }
          targetIds = Array.from(
            new Set([effectiveCaller?.id, auth.uid, ...emailMatchedIds].map((v) => String(v || '').trim()).filter(Boolean))
          );
        }

        const summary = await computeUserSubscriptionSummary(db, targetIds);
        if (!summary.hasSubscription && !effectiveCaller && !usersDbDedicated && !(effectiveIsAdmin && reqUserId)) {
          return jsonResponse({
            success: false,
            configured: true,
            error: 'Unable to verify your account identity right now. Please retry.',
            code: 'ACCOUNT_IDENTITY_UNAVAILABLE',
          }, 503);
        }
        return jsonResponse({ success: true, configured: true, summary });
      } catch (error) {
        console.error('[user-subscription] Failed to read subscription summary:', error);
        return jsonResponse({
          success: false,
          configured: true,
          error: 'Unable to verify your subscription right now. Please try again.',
          code: 'SUBSCRIPTION_LOOKUP_FAILED',
        }, 503);
      }
    }

    if (action === 'admin-subscriptions') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required' }, 403);
      await enforceSubscriptionExpiryInWorker(db);
      const { pkgMap } = await getWorkerSettingsAndPackages(db);

      const [subsRes, listingsRes, logsRes] = await Promise.all([
        db.prepare(`SELECT raw_json FROM package_subscriptions ORDER BY updated_at DESC, purchase_date DESC`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM listings`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM subscription_audit_logs ORDER BY timestamp DESC LIMIT 300`).all<{ raw_json: string }>(),
      ]);

      const usersById = new Map<string, Record<string, any>>();
      if (usersDb) {
        try {
          const uRes = await usersDb.prepare(`SELECT raw_json FROM users`).all<{ raw_json: string }>();
          for (const ur of uRes.results || []) {
            try {
              const u = JSON.parse(ur.raw_json);
              if (u?.id) usersById.set(String(u.id), sanitizeUserRecord(u));
            } catch {}
          }
        } catch {}
      }

      const subscriptionsRaw = (subsRes.results || [])
        .map((r) => { try { return JSON.parse(r.raw_json); } catch { return null; } })
        .filter(Boolean) as Record<string, any>[];
      const allListings = (listingsRes.results || [])
        .map((r) => { try { return JSON.parse(r.raw_json); } catch { return null; } })
        .filter(Boolean) as Record<string, any>[];
      const auditLogs = (logsRes.results || [])
        .map((r) => { try { return JSON.parse(r.raw_json); } catch { return null; } })
        .filter(Boolean) as Record<string, any>[];

      const nowMs = Date.now();
      const enrichedSubs: Array<Record<string, any>> = subscriptionsRaw.map((s: Record<string, any>) => {
        const u = usersById.get(String(s.userId || ''));
        const userListings = allListings.filter((ad) => String(ad.sellerId || '') === String(s.userId || ''));
        const activeUserSlots = userListings.filter((ad) => isWorkerListingActiveSlot(ad, nowMs));
        const matchingSubProducts = userListings.filter(
          (ad) => ad.subscriptionId === s.id || resolveWorkerSubscriptionTier(ad.packageId) === resolveWorkerSubscriptionTier(s.packageId)
        );
        const expMs = s.expiresAt ? new Date(s.expiresAt).getTime() : 0;
        const isAct = s.status === 'active' && !isNaN(expMs) && expMs > nowMs;
        const remDays = isAct ? Math.max(1, Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000))) : 0;
        const maxSlots = Math.max(1, Number(s.listingLimit || 1));
        const usedSlots = isAct ? activeUserSlots.length : 0;
        return {
          ...s,
          userName: s.userName || u?.name || u?.businessName || 'Subscriber',
          userEmail: s.userEmail || u?.email || '',
          userPhone: s.userPhone || u?.phone || '',
          remainingDays: remDays,
          isExpiringSoon: isAct && remDays > 0 && remDays <= 7,
          usedSlots,
          availableSlots: isAct ? Math.max(0, maxSlots - usedSlots) : 0,
          activeListingsCount: activeUserSlots.length,
          totalProductsCount: matchingSubProducts.length,
        };
      });

      const activeSubs = enrichedSubs.filter((s) => s.status === 'active');
      const expiredSubs = enrichedSubs.filter((s) => s.status === 'expired');
      const expiringSoon = activeSubs.filter((s) => s.isExpiringSoon);
      const uniqueUserIds = new Set(enrichedSubs.map((s) => String(s.userId || '')).filter(Boolean));
      const totalPackageRevenueUgx = enrichedSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0);
      const totalActiveSubscribedListings = allListings.filter((ad) => isWorkerListingActiveSlot(ad, nowMs)).length;

      const byPackage = ELIGIBLE_SUBSCRIPTION_TIERS.map((tierId) => {
        const resolved = resolveWorkerPkgForTier(pkgMap, tierId);
        const tierSubs = enrichedSubs.filter((s) => resolveWorkerSubscriptionTier(s.packageId) === tierId);
        const actCount = tierSubs.filter((s) => s.status === 'active').length;
        const expCount = tierSubs.filter((s) => s.status === 'expired').length;
        const soonCount = tierSubs.filter((s) => s.isExpiringSoon).length;
        const revenueUgx = tierSubs.reduce((sum, s) => sum + Math.max(0, Number(s.amountUgx || 0)), 0);
        const activeListingsCount = allListings.filter(
          (ad) => isWorkerListingActiveSlot(ad, nowMs) && resolveWorkerSubscriptionTier(ad.packageId) === tierId
        ).length;
        const activityCount = tierSubs.reduce((sum, s) => {
          const a = s.activity || {};
          return sum + Number(a.uploads || 0) + Number(a.edits || 0) + Number(a.deletes || 0) + Number(a.replaces || 0) + Number(a.reposts || 0);
        }, 0);
        return {
          packageId: resolved?.key || tierId,
          packageName: resolved?.pkg?.name || tierId,
          activeCount: actCount,
          expiredCount: expCount,
          expiringSoonCount: soonCount,
          revenueUgx,
          activeListingsCount,
          activityCount,
        };
      });

      return jsonResponse({
        success: true,
        configured: true,
        overview: {
          stats: {
            totalSubscribers: enrichedSubs.length,
            uniqueSubscribers: uniqueUserIds.size,
            activeSubscriptions: activeSubs.length,
            expiredSubscriptions: expiredSubs.length,
            expiringSoonCount: expiringSoon.length,
            totalPackageRevenueUgx,
            totalActiveSubscribedListings,
          },
          byPackage,
          subscriptions: enrichedSubs,
          auditLogs,
        },
      });
    }

    if (action === 'ambassador-dashboard') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      await ensureD1Schema(db);
      const targetUserId = callerIsAdmin && url.searchParams.get('userId')
        ? String(url.searchParams.get('userId')).trim()
        : (callerUser?.id || auth.uid);
      if (callerUser?.id === targetUserId && callerUser?.referredBy) {
        await ensureAmbassadorReferralInWorker(db, usersDb, callerUser);
      }
      const isTargetAdmin =
        (targetUserId === (callerUser?.id || auth.uid) && callerIsAdmin) ||
        targetUserId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' ||
        isAdminEmail(targetUserId, env);
      await autoSyncActiveJjumaWithdrawalsInWorker(db, env, targetUserId, isTargetAdmin, 3);
      const data = await computeAmbassadorDashboardInWorker(db, usersDb, env, targetUserId);
      if (targetUserId === (callerUser?.id || auth.uid)) {
        data.stats.hasWalletPin = Boolean(callerUser?.hasWalletPin);
      }
      return jsonResponse({
        success: true,
        configured: true,
        ...data,
      });
    }

    if (action === 'ambassador-payout-quote') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      const netParam = toJjumaPayoutNetwork(url.searchParams.get('network'));
      const amtParam = Math.floor(Number(url.searchParams.get('amountUgx') || 0));
      const phoneParam = normalizeUgandaPhone(String(callerUser?.phone || ''));
      const networksRes = await fetchJjumaMobileNetworksInWorker(env);
      let quoteRes: any = null;
      if (amtParam > 0 && phoneParam.replace(/\D/g, '').length >= 9) {
        quoteRes = await fetchJjumaPayoutQuoteInWorker(env, {
          amount: amtParam,
          network: netParam,
          phone: phoneParam,
          name: String(callerUser?.name || auth.name || 'Kumpi Ambassador'),
        });
      }
      return jsonResponse({
        success: true,
        configured: Boolean(getJjumaPayoutSecretKey(env)),
        supportedNetworks: networksRes.ok ? networksRes.networks : ['MTN', 'AIRTEL'],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : undefined,
      });
    }

    if (action === 'admin-ambassador-overview') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required' }, 403);
      await ensureD1Schema(db);
      await autoSyncActiveJjumaWithdrawalsInWorker(db, env, undefined, false, 5);

      let usersList: Record<string, any>[] = [];
      if (usersDb) {
        const uRes = await usersDb.prepare(`SELECT raw_json FROM users`).all<{ raw_json: string }>().catch(() => ({ results: [] as { raw_json: string }[] }));
        for (const r of uRes.results || []) {
          try {
            const u = JSON.parse(r.raw_json);
            if (u?.id) usersList.push(sanitizeUserRecord(u));
          } catch {}
        }
      } else {
        const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
        const base = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
        if (authHeader && base) {
          const uResp = await fetch(`${base}/api/d1?action=users`, {
            headers: { Authorization: authHeader, Accept: 'application/json' },
          }).catch(() => null);
          if (uResp?.ok) {
            const uJson = (await uResp.json().catch(() => null)) as { users?: Record<string, any>[] } | null;
            if (Array.isArray(uJson?.users)) usersList = uJson.users;
          }
        }
      }

      // Backfill any missing referral records from users with referredBy
      for (const u of usersList) {
        if (u?.id && u?.referredBy) {
          await ensureAmbassadorReferralInWorker(db, usersDb, u);
        }
      }

      const [refRes, commRes, withRes, logRes] = await Promise.all([
        db.prepare(`SELECT raw_json FROM ambassador_referrals ORDER BY joined_at DESC`).all<{ raw_json: string }>().catch(() => ({ results: [] })),
        db.prepare(`SELECT raw_json FROM ambassador_commissions ORDER BY created_at DESC`).all<{ raw_json: string }>().catch(() => ({ results: [] })),
        db.prepare(`SELECT raw_json FROM ambassador_withdrawals ORDER BY requested_at DESC`).all<{ raw_json: string }>().catch(() => ({ results: [] })),
        db.prepare(`SELECT id, actor_id, actor_name, action, target_type, target_id, details, timestamp FROM ambassador_audit_logs ORDER BY timestamp DESC LIMIT 250`).all<Record<string, any>>().catch(() => ({ results: [] })),
      ]);

      const rawReferrals = (refRes.results || []).map((r: any) => { try { return JSON.parse(r.raw_json); } catch { return null; } }).filter(Boolean);
      const commissions = (commRes.results || []).map((r: any) => { try { return JSON.parse(r.raw_json); } catch { return null; } }).filter(Boolean);
      const withdrawals = (withRes.results || []).map((r: any) => { try { return JSON.parse(r.raw_json); } catch { return null; } }).filter(Boolean);
      const auditLogs = (logRes.results || []).map((r: any) => ({
        id: String(r.id),
        actorId: String(r.actor_id || ''),
        actorName: String(r.actor_name || ''),
        action: String(r.action || ''),
        targetType: String(r.target_type || ''),
        targetId: String(r.target_id || ''),
        details: String(r.details || ''),
        timestamp: String(r.timestamp || ''),
      }));

      const suspendedStatusMap = new Map<string, boolean>();
      for (let i = auditLogs.length - 1; i >= 0; i--) {
        const l = auditLogs[i];
        if (l.targetType === 'ambassador' && l.action === 'AMBASSADOR_SUSPENDED') suspendedStatusMap.set(l.targetId, true);
        if (l.targetType === 'ambassador' && l.action === 'AMBASSADOR_UNSUSPENDED') suspendedStatusMap.set(l.targetId, false);
      }

      const referrals = rawReferrals.map((ref: any) => {
        const childComms = commissions.filter(
          (c: any) => String(c.referredUserId) === String(ref.referredUserId) && c.status !== 'cancelled'
        );
        return {
          ...ref,
          successfulPurchasesCount: childComms.length,
          totalSpentUgx: childComms.reduce((s: number, c: any) => s + Number(c.packageFeeUgx || 0), 0),
          totalCommissionGeneratedUgx: childComms.reduce((s: number, c: any) => s + Number(c.commissionUgx || 0), 0),
        };
      });

      const userById = new Map<string, Record<string, any>>();
      for (const u of usersList) {
        if (u?.id) userById.set(String(u.id), u);
      }
      const ambassadorIds = new Set<string>();
      for (const r of referrals) if (r.referrerId) ambassadorIds.add(String(r.referrerId));
      for (const c of commissions) if (c.referrerId) ambassadorIds.add(String(c.referrerId));
      for (const w of withdrawals) if (w.userId) ambassadorIds.add(String(w.userId));
      for (const u of usersList) if (u.id) ambassadorIds.add(String(u.id));

      const ambassadors = Array.from(ambassadorIds).map((uid) => {
        const u = userById.get(uid) || {
          id: uid,
          name: referrals.find((r: any) => r.referrerId === uid)?.referrerName || 'Member',
          email: '',
          phone: '',
          role: 'seller',
          district: '',
          isVerified: false,
          joinedDate: '',
        };
        const myRefs = referrals.filter((r: any) => String(r.referrerId) === uid);
        const myComms = commissions.filter((c: any) => String(c.referrerId) === uid);
        const myWithdrawals = withdrawals.filter((w: any) => String(w.userId) === uid);
        const approvedComms = myComms
          .filter((c: any) => c.status === 'approved' || c.status === 'paid')
          .reduce((s: number, c: any) => s + Number(c.commissionUgx || 0), 0);
        const pendingComms = myComms
          .filter((c: any) => c.status === 'pending')
          .reduce((s: number, c: any) => s + Number(c.commissionUgx || 0), 0);
        const nonCancelled = myComms.filter((c: any) => c.status !== 'cancelled');
        const totalEarnedUgx = nonCancelled.reduce((s: number, c: any) => s + Number(c.commissionUgx || 0), 0);
        const committedW = myWithdrawals
          .filter((w: any) => ['pending', 'approved', 'processing', 'paid'].includes(String(w.status)))
          .reduce((s: number, w: any) => s + Number(w.amountUgx || 0), 0);
        const pendingW = myWithdrawals
          .filter((w: any) => ['pending', 'approved', 'processing'].includes(String(w.status)))
          .reduce((s: number, w: any) => s + Number(w.amountUgx || 0), 0);
        const isSuspended =
          Boolean(u.ambassadorSuspended) ||
          suspendedStatusMap.get(uid) === true ||
          u.accountStatus === 'suspended' ||
          u.accountStatus === 'banned';

        return {
          user: { ...u, ambassadorSuspended: isSuspended },
          referralCount: myRefs.length,
          successfulPurchasesCount: nonCancelled.length,
          totalEarnedUgx,
          currentBalanceUgx: Math.max(0, approvedComms - committedW),
          pendingBalanceUgx: pendingComms + pendingW,
          withdrawalsCount: myWithdrawals.length,
          status: isSuspended ? 'suspended' : 'active',
        };
      }).sort((a, b) => b.referralCount - a.referralCount || b.totalEarnedUgx - a.totalEarnedUgx);

      const pendingWithdrawals = withdrawals.filter((w: any) => ['pending', 'approved', 'processing'].includes(String(w.status)));
      const totalCommissionsPaidUgx = commissions
        .filter((c: any) => c.status !== 'cancelled')
        .reduce((s: number, c: any) => s + Number(c.commissionUgx || 0), 0);

      return jsonResponse({
        success: true,
        configured: true,
        jjumaWithdrawalConfigured: Boolean(getJjumaPayoutSecretKey(env)),
        overview: {
          totalAmbassadors: ambassadors.filter((a) => a.referralCount > 0 || a.totalEarnedUgx > 0).length,
          totalReferrals: referrals.length,
          totalCommissionsPaidUgx,
          totalSuccessfulPurchases: commissions.filter((c: any) => c.status !== 'cancelled').length,
          pendingWithdrawalsCount: pendingWithdrawals.length,
          pendingWithdrawalsTotalUgx: pendingWithdrawals.reduce((s: number, w: any) => s + Number(w.amountUgx || 0), 0),
          ambassadors,
          referrals,
          commissions,
          withdrawals,
          auditLogs,
        },
      });
    }

    let tables: Record<string, number> | null = null;
    if (db) {
      await ensureD1Schema(db);
      const row = await db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM categories) AS categories,
             (SELECT COUNT(*) FROM listings) AS listings,
             (SELECT COUNT(*) FROM settings) AS settings,
             (SELECT COUNT(*) FROM wanted_requests) AS wanted_requests,
             (SELECT COUNT(*) FROM reports) AS reports,
             (SELECT COUNT(*) FROM conversations) AS conversations,
             (SELECT COUNT(*) FROM payments) AS payments`
        )
        .first<Record<string, number>>();
      let usersCount = 0;
      let auditLogsCount = 0;
      if (usersDb && usersDbDedicated) {
        await ensureUsersD1Schema(usersDb, true);
        const [uRow, aRow] = await Promise.all([
          usersDb.prepare(`SELECT COUNT(*) AS users FROM users`).first<{ users: number }>().catch(() => null),
          usersDb.prepare(`SELECT COUNT(*) AS audit_logs FROM audit_logs`).first<{ audit_logs: number }>().catch(() => null),
        ]);
        usersCount = Number(uRow?.users || 0);
        auditLogsCount = Number(aRow?.audit_logs || 0);
      }
      if (row) {
        tables = {
          categories: Number(row.categories || 0),
          listings: Number(row.listings || 0),
          settings: Number(row.settings || 0),
          users: usersCount,
          wanted_requests: Number(row.wanted_requests || 0),
          reports: Number(row.reports || 0),
          conversations: Number(row.conversations || 0),
          payments: Number(row.payments || 0),
          audit_logs: auditLogsCount,
        };
      }
    }
    return jsonResponse({
      success: true,
      configured,
      databaseId: dbId,
      usersDbConfigured: Boolean(usersDbDedicated && usersDb),
      usersDatabaseId: usersDbId || null,
      tables,
    });
  }

  if (request.method === 'DELETE') {
    const id = String(url.searchParams.get('id') || '').trim();
    const type = String(url.searchParams.get('type') || 'listing').toLowerCase();
    if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
    if (!db) return jsonResponse({ success: false, deleted: false, configured: false }, 503);
    if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);

    let deleted = false;
    const bucket = resolveR2Binding(env);
    if (!callerIsAdmin && (type === 'listing' || type === 'wanted_request') && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
      return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot delete content.' }, 403);
    }
    if (type === 'listing') {
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existingAd: Record<string, any> | null = null;
      if (row?.raw_json) {
        existingAd = JSON.parse(row.raw_json);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existingAd?.sellerId || ''))) {
          return jsonResponse({ success: false, error: 'You can only delete your own listings.' }, 403);
        }
      } else if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Listing not found' }, 404);
      }
      deleted = await deleteListingCascade(db, bucket, env, id);
      if (deleted && existingAd?.sellerId) {
        await recordSubscriptionActivityInWorker(db, String(existingAd.sellerId), 'deletes', existingAd.subscriptionId);
      }
    } else if (type === 'category') {
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      deleted = await runBatchMutations(db, [
        { sql: 'DELETE FROM categories WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'categories' AND doc_id = ?", params: [id] },
      ]);
    } else if (type === 'wanted_request') {
      const row = await db.prepare(`SELECT raw_json FROM wanted_requests WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (row?.raw_json) {
        const existing = JSON.parse(row.raw_json);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing?.buyerId || ''))) {
          return jsonResponse({ success: false, error: 'You can only delete your own wanted request.' }, 403);
        }
      }
      deleted = await runBatchMutations(db, [
        { sql: 'DELETE FROM wanted_requests WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'wanted_requests' AND doc_id = ?", params: [id] },
      ]);
    }
    return jsonResponse({ success: true, deleted, configured: true });
  }

  if (request.method === 'POST') {
    const queryAction = String(url.searchParams.get('action') || '').toLowerCase();
    const maxBodyBytes = queryAction === 'privacy-complaint'
      ? 16 * 1024
      : ['create-listing', 'update-listing', 'replace-subscription-listing', 'register-profile', 'submit-verification', 'update-profile', 'push-item', 'sync', ''].includes(queryAction)
      ? 6 * 1024 * 1024
      : 256 * 1024;
    const parsedReq = await readJsonBodyWithLimit(request, maxBodyBytes);
    if (parsedReq.tooLarge) {
      return jsonResponse({ success: false, error: 'Request payload too large.' }, 413);
    }
    if (parsedReq.invalidJson) {
      return jsonResponse({ success: false, error: 'Invalid JSON request payload.' }, 400);
    }
    const body = parsedReq.body;
    const postAction = String(queryAction || body.action || 'sync').toLowerCase();
    const origin = url.origin;
    const clientIp = getWorkerClientIp(request);

    if (postAction === 'set-wallet-pin') {
      return proxyToAccountWorker(request, env, 'set-wallet-pin', body);
    }

    if (postAction === 'verify-wallet-pin') {
      return proxyToAccountWorker(request, env, 'verify-wallet-pin', body);
    }

    if (postAction === 'get-wallet-pin-recovery-questions' || postAction === 'get-wallet-pin-recovery-question' || postAction === 'set-wallet-pin-recovery' || postAction === 'reset-wallet-pin') {
      return proxyToAccountWorker(request, env, postAction, body);
    }

    if (postAction === 'export-sql') {
      if (!auth || !callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      const sql = exportSnapshotAsSqliteDump(body.snapshot || body || {}, dbId);
      return new Response(sql, {
        status: 200,
        headers: {
          ...corsHeaders(),
          'Content-Type': 'application/sql; charset=utf-8',
        },
      });
    }

    if (!db) {
      return jsonResponse({ success: false, configured: false, databaseId: dbId, error: 'Cloudflare D1 binding not configured.' }, 503);
    }

    // Public metric tracking remains callable for views/clicks (rate-limited)
    if (postAction === 'increment-metric') {
      const rl = await enforceWorkerRateLimit(db, `metric:${clientIp}`, 60, 60);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many requests. Please slow down.' }, 429);
      }
      const id = String(body.id || '').trim();
      const field = String(body.field || '');
      const allowed = ['viewsCount', 'impressionsCount', 'phoneClicksCount', 'whatsappClicksCount', 'inquiriesCount', 'favoritesCount', 'sharesCount', 'bannerViewCount', 'bannerClickCount'];
      if (!id || !allowed.includes(field)) {
        return jsonResponse({ success: false, error: 'Valid id and metric field required' }, 400);
      }
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          existing = JSON.parse(row.raw_json);
        } catch {}
      }
      if (!existing) return jsonResponse({ success: false, configured: true, listing: null });
      const delta = Math.max(0, Math.min(5, Number(body.delta || 1)));
      const updated = {
        ...existing,
        [field]: Math.max(0, Number(existing[field] || 0) + delta),
      };
      const ok = await runBatchMutations(db, buildListingMutation(updated));
      return jsonResponse({ success: ok, configured: true, listing: updated });
    }

    if (postAction === 'privacy-complaint') {
      if (!usersDb) {
        return jsonResponse(
          {
            success: false,
            error: 'Private privacy complaints must be submitted via the Account Worker.',
          },
          403
        );
      }
      const rl = await enforceWorkerRateLimit(db, `priv:${auth?.uid || clientIp}`, 5, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many privacy requests submitted recently. Please wait.' }, 429);
      }
      const reqType = ['account_deletion', 'data_request', 'complaint', 'contact'].includes(String(body.type || ''))
        ? String(body.type)
        : 'complaint';
      const subject = sanitizeWorkerText(body.subject, 160);
      const message = sanitizeWorkerText(body.message, 2000);
      const contactEmail = sanitizeWorkerText(auth?.email || body.email || callerUser?.email || '', 150).toLowerCase();
      const contactName = sanitizeWorkerText(body.name || callerUser?.name || auth?.name || 'Member', 120) || 'Member';
      if (!subject || !message) {
        return jsonResponse({ success: false, error: 'Subject and message are required.' }, 400);
      }
      if (
        containsDangerousWorkerMarkup(subject) ||
        containsDangerousWorkerMarkup(message) ||
        containsDangerousWorkerMarkup(contactName)
      ) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in request.' }, 400);
      }
      if (contactEmail && !isAllowedGmailEmail(contactEmail)) {
        return jsonResponse({ success: false, error: GMAIL_ONLY_ERROR }, 400);
      }
      const now = nowIso();
      const rec = {
        id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: callerUser?.id || auth?.uid || '',
        name: contactName,
        email: contactEmail,
        type: reqType,
        subject,
        message,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildPrivacyRequestMutation(rec));
      return jsonResponse({ success: true, persisted: ok, configured: true, privacyRequest: rec }, ok ? 201 : 200);
    }

    // All remaining mutations require verified Firebase Auth Bearer JWT
    if (!auth) {
      return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
    }

    if (postAction === 'register-profile') {
      if (!usersDb || !usersDbDedicated) {
        const proxied = await proxyToAccountWorker(request, env, 'register-profile', body);
        if (proxied.ok) {
          try {
            const pJson = (await proxied.clone().json().catch(() => null)) as { user?: Record<string, any> } | null;
            if (pJson?.user?.id && pJson.user.referredBy) {
              await ensureAmbassadorReferralInWorker(db, usersDb, pJson.user);
            }
          } catch {}
        }
        return proxied;
      }
      const rl = await enforceWorkerRateLimit(db, `reg:${auth.uid}:${clientIp}`, 15, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many registration attempts. Please try again later.' }, 429);
      }
      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = sanitizeWorkerText(body.businessName, 150);
      const fullName = sanitizeWorkerText(body.name || body.ownerFullName || auth.name, 120);
      const ownerFullName = sanitizeWorkerText(body.ownerFullName || fullName, 120);
      const phone = sanitizeWorkerText(body.phone, 50);
      const whatsapp = sanitizeWorkerText(body.whatsapp, 50);
      const region = sanitizeWorkerText(body.region, 80);
      const district = sanitizeWorkerText(body.district, 100);
      const locationDetails = sanitizeWorkerText(body.locationDetails, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (
        containsDangerousWorkerMarkup(fullName) ||
        containsDangerousWorkerMarkup(ownerFullName) ||
        containsDangerousWorkerMarkup(businessName) ||
        containsDangerousWorkerMarkup(locationDetails)
      ) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in profile fields.' }, 400);
      }
      if (!email || !isAllowedGmailEmail(email)) {
        return jsonResponse({ success: false, error: GMAIL_ONLY_ERROR }, 400);
      }
      if (!fullName || fullName.length < 2) {
        return jsonResponse({ success: false, error: 'Full name is required.' }, 400);
      }
      if (phone.replace(/\D/g, '').length < 8) {
        return jsonResponse({ success: false, error: 'Valid phone number is required.' }, 400);
      }
      if (!region) {
        return jsonResponse({ success: false, error: 'Region is required.' }, 400);
      }
      if (!district) {
        return jsonResponse({ success: false, error: 'District is required.' }, 400);
      }

      const existingByUid = await findUserForAuth(usersDb, auth, auth.uid, undefined, false);
      const existingByEmail = auth.emailVerified
        ? await findUserForAuth(usersDb, auth, undefined, email, false)
        : null;

      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        return jsonResponse({
          success: false,
          code: 'DUPLICATE_EMAIL',
          error: 'An account with this registered email already exists.',
        }, 409);
      }
      const existing = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.phone && existing.district) {
        return jsonResponse({
          success: false,
          code: 'ALREADY_ONBOARDED',
          error: 'This account is already registered. Returning you to your existing account.',
          user: existing,
        }, 409);
      }

      let avatarUrl = rawAvatar;
      if (avatarUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([avatarUrl], 'avatar', env, origin, auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        avatarUrl = up.urls[0] || '';
      } else if (avatarUrl && !isSafeWorkerMediaUrl(avatarUrl)) {
        avatarUrl = '';
      }

      const now = nowIso();
      const targetNewId = existing?.id || auth.uid;
      let resolvedReferredBy =
        typeof existing?.referredBy === 'string' && existing.referredBy.trim() ? existing.referredBy.trim() : '';
      if (!resolvedReferredBy && typeof body.referredBy === 'string') {
        const candidateRef = sanitizeWorkerText(body.referredBy, 128).trim();
        if (
          candidateRef &&
          /^[A-Za-z0-9_-]{3,128}$/.test(candidateRef) &&
          candidateRef !== targetNewId &&
          candidateRef !== auth.uid
        ) {
          const refRow = await usersDb
            .prepare(`SELECT id, email, phone, account_status FROM users WHERE id = ? LIMIT 1`)
            .bind(candidateRef)
            .first<{ id: string; email?: string; phone?: string; account_status?: string }>()
            .catch(() => null);
          if (refRow?.id && refRow.account_status !== 'banned') {
            const refEmail = String(refRow.email || '').trim().toLowerCase();
            const refPhoneDigits = String(refRow.phone || '').replace(/\D/g, '');
            const newPhoneDigits = phone.replace(/\D/g, '');
            const sameIdentity =
              (refEmail && refEmail === email) ||
              (refPhoneDigits.length >= 9 && newPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === newPhoneDigits.slice(-9));
            if (!sameIdentity) {
              resolvedReferredBy = refRow.id;
            }
          }
        }
      }

      const adminFlag = Boolean(auth.emailVerified && isAdminEmail(email, env));
      const newProfile: Record<string, any> = {
        id: targetNewId,
        email,
        name: fullName,
        ownerFullName: ownerFullName || fullName,
        role: adminFlag ? 'admin' : 'seller',
        accountType,
        phone,
        whatsapp: whatsapp || phone.replace(/[^0-9]/g, ''),
        region,
        district,
        locationDetails,
        businessName: accountType === 'business' ? businessName : '',
        isVerified: adminFlag ? true : Boolean(existing?.isVerified),
        joinedDate: existing?.joinedDate || now.split('T')[0],
        avatarUrl,
        avatarR2Key: extractR2KeyFromUrl(avatarUrl, env) || existing?.avatarR2Key || '',
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus:
          existing?.accountStatus === 'suspended' || existing?.accountStatus === 'banned'
            ? existing.accountStatus
            : 'active',
        suspensionReason: existing?.suspensionReason || '',
        canAppeal: existing?.canAppeal !== false,
        appealStatus: existing?.appealStatus || 'none',
        appealMessage: existing?.appealMessage || '',
        appealSubmittedAt: existing?.appealSubmittedAt || '',
        appealDecisionNote: existing?.appealDecisionNote || '',
        appealReviewedAt: existing?.appealReviewedAt || '',
        verificationStatus: adminFlag ? 'approved' : (existing?.verificationStatus || 'unsubmitted'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
        referredBy: resolvedReferredBy || undefined,
      };

      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildUserMutation(newProfile));
      if (!ok) {
        return jsonResponse({ success: false, error: 'Failed to save account in Users database.' }, 502);
      }
      if (resolvedReferredBy) {
        await ensureAmbassadorReferralInWorker(db, usersDb, newProfile);
      }
      return jsonResponse({ success: true, configured: true, user: sanitizeUserRecord(newProfile) }, 201);
    }

    if (postAction === 'submit-verification') {
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'submit-verification', body);
      }
      const rl = await enforceWorkerRateLimit(db, `kyc:${auth.uid}`, 10, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many verification attempts. Please wait.' }, 429);
      }
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse({ success: false, error: 'Account not found. Complete registration first.' }, 404);
      }
      if ((existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot submit verification documents.' }, 403);
      }
      const canResubmit =
        !existing.nationalIdUrl ||
        existing.verificationStatus === 'rejected' ||
        existing.verificationStatus === 'unsubmitted' ||
        existing.allowDocumentUpdate === true;
      if (!canResubmit && !callerIsAdmin) {
        return jsonResponse({
          success: false,
          error: 'Your National ID verification was already submitted. Contact an administrator if you need to update it.',
        }, 409);
      }

      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const nationalIdNumber = sanitizeWorkerText(body.nationalIdNumber || existing.nationalIdNumber, 40);
      if (!rawNationalId) {
        return jsonResponse({ success: false, error: 'Please select a National ID photo to upload for seller verification.' }, 400);
      }
      if (containsDangerousWorkerMarkup(nationalIdNumber)) {
        return jsonResponse({ success: false, error: 'Invalid National ID format.' }, 400);
      }

      let nationalIdUrl = rawNationalId;
      if (nationalIdUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([nationalIdUrl], 'kyc', env, origin, existing.id || auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        nationalIdUrl = up.urls[0] || '';
      } else {
        const extractedKey = extractR2KeyFromUrl(nationalIdUrl, env);
        if (!extractedKey || !extractedKey.startsWith(`kyc/${existing.id || auth.uid}/`)) {
          return jsonResponse({ success: false, error: 'Invalid National ID upload reference.' }, 400);
        }
      }

      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key: extractR2KeyFromUrl(nationalIdUrl, env) || existing.nationalIdR2Key || '',
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: isAdminToken(auth, env) ? 'approved' : 'pending',
        verificationNote: '',
        allowDocumentUpdate: false,
      };
      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildUserMutation(updatedUser));
      return jsonResponse({ success: ok, configured: true, user: sanitizeUserRecord(updatedUser) }, ok ? 200 : 502);
    }

    if (postAction === 'update-profile') {
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'update-profile', body);
      }
      const rl = await enforceWorkerRateLimit(db, `prof:${auth.uid}`, 20, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many profile updates. Please slow down.' }, 429);
      }
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse({ success: false, error: 'Account not found. Complete registration first.' }, 404);
      }
      if ((existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot modify profile settings.' }, 403);
      }

      if (!callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')) {
        const currentType = existing.accountType === 'business' ? 'business' : 'regular';
        if (body.accountType !== currentType) {
          return jsonResponse({
            success: false,
            code: 'BUSINESS_APPROVAL_REQUIRED',
            error: 'Account type upgrades require administrator approval. Contact support to switch to a Business account.',
          }, 403);
        }
      }

      const candidateFields = [
        body.phone,
        body.name,
        body.ownerFullName,
        body.businessName,
        body.locationDetails,
        body.district,
        body.region,
      ];
      if (candidateFields.some((v) => containsDangerousWorkerMarkup(v))) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in profile fields.' }, 400);
      }

      let nextPhone = String(existing.phone || '');
      let nextPhoneChangedAt = existing.phoneChangedAt;
      if (typeof body.phone === 'string' && body.phone.trim()) {
        const candidatePhone = sanitizeWorkerText(body.phone, 50);
        const phoneDigits = candidatePhone.replace(/\D/g, '');
        if (phoneDigits.length < 9 || phoneDigits.length > 15) {
          return jsonResponse({ success: false, error: 'Please enter a valid phone number (at least 9 digits).' }, 400);
        }
        if (candidatePhone !== nextPhone) {
          nextPhone = candidatePhone;
          nextPhoneChangedAt = nowIso();
        }
      }

      let nextAvatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([nextAvatarUrl], 'avatar', env, origin, auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        nextAvatarUrl = up.urls[0] || existing.avatarUrl || '';
      } else if (nextAvatarUrl && !isSafeWorkerMediaUrl(nextAvatarUrl)) {
        return jsonResponse({ success: false, error: 'Invalid avatar image URL.' }, 400);
      }

      const nextAccountType =
        callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')
          ? body.accountType
          : existing.accountType || 'regular';

      const updatedUser: Record<string, any> = {
        ...existing,
        accountType: nextAccountType,
        phone: nextPhone,
        ...(nextPhoneChangedAt ? { phoneChangedAt: nextPhoneChangedAt } : {}),
        whatsapp: typeof body.whatsapp === 'string' ? sanitizeWorkerText(body.whatsapp, 50) : existing.whatsapp,
        region: typeof body.region === 'string' && body.region.trim() ? sanitizeWorkerText(body.region, 80) : (existing.region || ''),
        district: typeof body.district === 'string' && body.district.trim() ? sanitizeWorkerText(body.district, 100) : existing.district,
        locationDetails: typeof body.locationDetails === 'string' ? sanitizeWorkerText(body.locationDetails, 200) : (existing.locationDetails || ''),
        businessName:
          nextAccountType === 'business' && typeof body.businessName === 'string'
            ? sanitizeWorkerText(body.businessName, 150)
            : (nextAccountType === 'regular' ? '' : existing.businessName),
        name:
          typeof body.name === 'string' && body.name.trim()
            ? sanitizeWorkerText(body.name, 120)
            : existing.name,
        ownerFullName:
          typeof body.ownerFullName === 'string' && body.ownerFullName.trim()
            ? sanitizeWorkerText(body.ownerFullName, 120)
            : (existing.ownerFullName || existing.name),
        avatarUrl: nextAvatarUrl || existing.avatarUrl || '',
        avatarR2Key: extractR2KeyFromUrl(nextAvatarUrl || '', env) || existing.avatarR2Key || '',
      };

      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildUserMutation(updatedUser));
      return jsonResponse({ success: ok, configured: true, user: sanitizeUserRecord(updatedUser) }, ok ? 200 : 502);
    }

    if (postAction === 'request-account-deletion') {
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'request-account-deletion', body);
      }
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse({ success: false, error: 'Account not found.' }, 404);
      }
      const reason = String(body.reason || 'User requested account & personal data deletion').trim().slice(0, 600);
      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        deletionRequestedAt: now,
        deletionReason: reason,
      };
      const reqRec = {
        id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: existing.id,
        name: existing.name || '',
        email: existing.email || auth.email || '',
        type: 'account_deletion',
        subject: 'Account Deletion Request',
        message: reason,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, [
        ...buildUserMutation(updatedUser),
        ...buildPrivacyRequestMutation(reqRec),
      ]);
      return jsonResponse({
        success: ok,
        configured: true,
        user: sanitizeUserRecord(updatedUser),
        privacyRequest: reqRec,
      }, ok ? 200 : 502);
    }

    if (postAction === 'admin-update-privacy-request') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
      }
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-update-privacy-request', body);
      }
      await ensureUsersD1Schema(usersDb, usersDbDedicated);
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['pending', 'in_review', 'completed', 'dismissed'].includes(status)) {
        return jsonResponse({ success: false, error: 'Valid id and status required.' }, 400);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse({ success: false, error: 'Privacy request not found.' }, 404);
      }
      const existing = JSON.parse(row.raw_json);
      const updated = {
        ...existing,
        status,
        adminNote: typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 400) : existing.adminNote,
        updatedAt: nowIso(),
      };
      const ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildPrivacyRequestMutation(updated));
      return jsonResponse({ success: ok, configured: true, privacyRequest: updated }, ok ? 200 : 502);
    }

    if (postAction === 'admin-update-user') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
      }
      if (!usersDb || !usersDbDedicated) {
        const proxied = await proxyToAccountWorker(request, env, 'admin-update-user', body);
        if (proxied.ok) {
          try {
            const pJson = (await proxied.clone().json().catch(() => null)) as { user?: Record<string, any> } | null;
            const upd = pJson?.user;
            if (upd?.id && db) {
              const isUserHidden = upd.accountStatus === 'suspended' || upd.accountStatus === 'banned';
              const sellerListings = await db
                .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
                .bind(upd.id)
                .all<{ raw_json: string }>();
              const mainMutations: SqlMutation[] = [];
              for (const lr of sellerListings.results || []) {
                try {
                  const ad = JSON.parse(lr.raw_json);
                  if (ad?.id && (Boolean(ad.sellerVerified) !== Boolean(upd.isVerified) || Boolean(ad.sellerSuspended) !== isUserHidden)) {
                    ad.sellerVerified = Boolean(upd.isVerified);
                    ad.sellerSuspended = isUserHidden;
                    mainMutations.push(...buildListingMutation(ad));
                  }
                } catch {}
              }
              if (mainMutations.length > 0) {
                await runBatchMutations(db, mainMutations);
              }
            }
          } catch {}
        }
        return proxied;
      }
      await ensureUsersD1Schema(usersDb, usersDbDedicated);
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        return jsonResponse({ success: false, error: 'userId is required' }, 400);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(targetId).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse({ success: false, error: 'User not found' }, 404);
      }
      const target = sanitizeUserRecord(JSON.parse(row.raw_json));
      const updated = { ...target };

      if (typeof body.verificationStatus === 'string' && ['unsubmitted', 'pending', 'approved', 'rejected'].includes(body.verificationStatus)) {
        updated.verificationStatus = body.verificationStatus;
        if (body.verificationStatus === 'approved') updated.isVerified = true;
        if (body.verificationStatus === 'rejected') updated.isVerified = false;
      }
      if (typeof body.isVerified === 'boolean') {
        updated.isVerified = body.isVerified;
        if (body.isVerified && updated.verificationStatus !== 'approved') {
          updated.verificationStatus = 'approved';
        }
      }
      if (typeof body.allowDocumentUpdate === 'boolean') {
        updated.allowDocumentUpdate = body.allowDocumentUpdate;
      }
      if (typeof body.verificationNote === 'string') {
        updated.verificationNote = body.verificationNote.trim().slice(0, 400);
      }
      if (typeof body.accountStatus === 'string' && ['active', 'suspended', 'banned', 'pending_onboarding'].includes(body.accountStatus)) {
        if (isAdminEmail(updated.email, env) && (body.accountStatus === 'suspended' || body.accountStatus === 'banned')) {
          return jsonResponse({ success: false, error: 'Protected administrator account cannot be banned or suspended.' }, 403);
        }
        if (!isAdminEmail(updated.email, env)) {
          const prevStatus = updated.accountStatus;
          updated.accountStatus = body.accountStatus;
          if (body.accountStatus === 'active') {
            if (body.suspensionReason === undefined) updated.suspensionReason = '';
            if (!body.permissions && (prevStatus === 'banned' || prevStatus === 'suspended')) {
              updated.permissions = {
                canPostAds: true,
                canMessage: true,
                canPostWanted: true,
                canContactSellers: true,
              };
            }
            if (updated.appealStatus === 'pending' && body.appealStatus === undefined) {
              updated.appealStatus = 'approved';
              updated.appealReviewedAt = nowIso();
            }
          } else if (body.accountStatus === 'banned' || body.accountStatus === 'suspended') {
            if (typeof body.canAppeal !== 'boolean' && updated.canAppeal === undefined) {
              updated.canAppeal = true;
            }
          }
        }
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = sanitizeWorkerText(body.suspensionReason, 300);
      }
      if (typeof body.canAppeal === 'boolean' && !isAdminEmail(updated.email, env)) {
        updated.canAppeal = body.canAppeal;
      }
      if (typeof body.appealStatus === 'string' && ['none', 'pending', 'approved', 'rejected'].includes(body.appealStatus) && !isAdminEmail(updated.email, env)) {
        updated.appealStatus = body.appealStatus;
        if (body.appealStatus === 'approved' || body.appealStatus === 'rejected') {
          updated.appealReviewedAt = nowIso();
        }
        if (body.appealStatus === 'approved') {
          updated.accountStatus = 'active';
          if (body.suspensionReason === undefined) updated.suspensionReason = '';
          if (!body.permissions) {
            updated.permissions = {
              canPostAds: true,
              canMessage: true,
              canPostWanted: true,
              canContactSellers: true,
            };
          }
        }
      }
      if (typeof body.appealDecisionNote === 'string') {
        updated.appealDecisionNote = sanitizeWorkerText(body.appealDecisionNote, 500);
      }
      if (typeof body.ambassadorSuspended === 'boolean' && !isAdminEmail(updated.email, env)) {
        updated.ambassadorSuspended = body.ambassadorSuspended;
      }
      if (typeof body.role === 'string' && ['buyer', 'seller', 'admin'].includes(body.role)) {
        if (body.role === 'admin' && !isAdminEmail(updated.email, env)) {
          return jsonResponse({ success: false, error: 'Administrator role can only be assigned to allowlisted administrator emails.' }, 403);
        }
        if (!isAdminEmail(updated.email, env)) {
          updated.role = body.role;
        }
      }
      if (body.accountType === 'regular' || body.accountType === 'business') {
        updated.accountType = body.accountType;
      }
      if (body.permissions && typeof body.permissions === 'object') {
        updated.permissions = {
          canPostAds: body.permissions.canPostAds !== false,
          canMessage: body.permissions.canMessage !== false,
          canPostWanted: body.permissions.canPostWanted !== false,
          canContactSellers: body.permissions.canContactSellers !== false,
        };
      }

      const userOk = await runUserBatchMutations(usersDb, usersDbDedicated, buildUserMutation(updated));
      const mainMutations: SqlMutation[] = [];

      // Cascade verified badge & suspension flag onto all existing listings owned by this user
      const isUserHidden = updated.accountStatus === 'suspended' || updated.accountStatus === 'banned';
      const sellerListings = await db
        .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
        .bind(updated.id)
        .all<{ raw_json: string }>();
      for (const lr of sellerListings.results || []) {
        try {
          const ad = JSON.parse(lr.raw_json);
          if (ad?.id && (Boolean(ad.sellerVerified) !== Boolean(updated.isVerified) || Boolean(ad.sellerSuspended) !== isUserHidden)) {
            ad.sellerVerified = Boolean(updated.isVerified);
            ad.sellerSuspended = isUserHidden;
            mainMutations.push(...buildListingMutation(ad));
          }
        } catch {}
      }

      const auditEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        actorId: callerUser?.id || auth.uid,
        actorName: callerUser?.name || auth.email || 'Admin',
        actorRole: 'admin',
        action: String(body.auditAction || 'ADMIN_USER_UPDATE'),
        targetType: 'user',
        targetId: updated.id,
        details: String(
          body.auditDetails ||
            `Updated ${updated.email || updated.name}: verified=${updated.isVerified}, status=${updated.accountStatus}, verification=${updated.verificationStatus}`
        ),
        timestamp: nowIso(),
      };
      if (usersDb && usersDbDedicated) {
        await runUserBatchMutations(usersDb, true, buildAuditLogMutation(auditEntry));
      } else {
        await forwardAuditLogToAccountWorker(request, env, auditEntry);
      }

      if (mainMutations.length > 0) {
        await runBatchMutations(db, mainMutations);
      }
      return jsonResponse({ success: userOk, configured: true, user: updated }, userOk ? 200 : 502);
    }

    if (postAction === 'sync-seller-badge') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
      }
      const sellerId = String(body.sellerId || '').trim();
      const hasVerified = typeof body.isVerified === 'boolean';
      const verified = Boolean(body.isVerified);
      const hasStatus = typeof body.accountStatus === 'string';
      const sellerSuspended = body.accountStatus === 'suspended' || body.accountStatus === 'banned';
      if (!sellerId) {
        return jsonResponse({ success: false, error: 'sellerId is required.' }, 400);
      }
      const mainMutations: SqlMutation[] = [];
      const sellerListings = await db
        .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
        .bind(sellerId)
        .all<{ raw_json: string }>();
      let updatedCount = 0;
      for (const lr of sellerListings.results || []) {
        try {
          const ad = JSON.parse(lr.raw_json);
          if (!ad?.id) continue;
          let changed = false;
          if (hasVerified && Boolean(ad.sellerVerified) !== verified) {
            ad.sellerVerified = verified;
            changed = true;
          }
          if (hasStatus && Boolean(ad.sellerSuspended) !== sellerSuspended) {
            ad.sellerSuspended = sellerSuspended;
            changed = true;
          }
          if (changed) {
            mainMutations.push(...buildListingMutation(ad));
            updatedCount++;
          }
        } catch {}
      }
      const ok = mainMutations.length > 0 ? await runBatchMutations(db, mainMutations) : true;
      return jsonResponse({ success: ok, updatedCount, configured: true });
    }

    if (postAction === 'record-payment') {
      const p = body.payment || body;
      if (!p || (!p.id && !p.transactionId && !p.reference)) {
        return jsonResponse({ success: false, error: 'Payment record with id or reference is required' }, 400);
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : (callerUser?.id || auth.uid);
      let verifiedAmount = Number(p.amountUgx || 0);
      let verifiedTxnId = String(p.id || p.transactionId || '');
      let verifiedRef = String(p.reference || verifiedTxnId || '');
      if (!callerIsAdmin) {
        const paymentKind = String(p.type || p.paymentType || '').trim().toLowerCase();
        const packageId = String(p.packageId || '').trim();
        if (!packageId || !paymentKind) {
          return jsonResponse({ success: false, error: 'A valid package and payment type are required for server-side payment verification.' }, 400);
        }
        const authoritativeFee = await resolveAuthoritativeFeeUgx(
          db,
          packageId,
          paymentKind,
          verifiedAmount,
          false
        );
        if (!Number.isFinite(authoritativeFee) || authoritativeFee <= 0) {
          return jsonResponse({ success: false, error: 'Unable to determine the required package fee on the server.' }, 400);
        }
        const payCheck = await verifyJjumaPaymentServerSide(db, env, {
          identifiers: [String(p.transactionId || ''), String(p.id || ''), String(p.reference || '')],
          expectedMinAmountUgx: authoritativeFee,
          targetListingId: p.listingId ? String(p.listingId) : undefined,
          sellerId,
          authUid: auth.uid,
          clientRequestId: String(p.clientRequestId || ''),
          referenceCode: String(p.referenceCode || p.reference || ''),
        });
        if (!payCheck.verified) {
          return jsonResponse({ success: false, error: payCheck.error || 'Payment could not be verified.' }, payCheck.replayed ? 409 : 402);
        }
        verifiedAmount = payCheck.amountUgx;
        // Always persist the provider-verified transaction ID; never trust a client-supplied payment ID.
        verifiedTxnId = String(payCheck.transactionId || '').trim();
        verifiedRef = String(payCheck.reference || '').trim();
        if (!verifiedTxnId || !verifiedRef) {
          return jsonResponse({ success: false, error: 'JjumaPay verification did not return a usable transaction identity.' }, 502);
        }
        // Re-check the canonical provider identity, because it may differ from every client-supplied identifier.
        let canonicalExisting: { id: string } | null;
        try {
          canonicalExisting = await db
            .prepare(`SELECT id FROM payments WHERE (id = ? OR reference = ?) AND lower(status) = 'successful' LIMIT 1`)
            .bind(verifiedTxnId, verifiedRef)
            .first<{ id: string }>();
        } catch {
          return jsonResponse({ success: false, error: 'Unable to confirm that this payment is unused. Please retry.' }, 503);
        }
        if (canonicalExisting) {
          return jsonResponse({ success: false, error: 'This JjumaPay transaction has already been used.' }, 409);
        }
      }
      await ensureD1Schema(db);
      const existingPayRow = await db
        .prepare(`SELECT seller_id FROM payments WHERE id = ? LIMIT 1`)
        .bind(verifiedTxnId)
        .first<{ seller_id: string }>()
        .catch(() => null);
      if (existingPayRow?.seller_id && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, existingPayRow.seller_id)) {
        return jsonResponse({ success: false, error: 'Payment record belongs to another seller.' }, 403);
      }
      const record = {
        ...p,
        id: verifiedTxnId,
        reference: verifiedRef,
        amountUgx: verifiedAmount,
        status: callerIsAdmin ? String(p.status || 'successful') : 'successful',
        sellerId,
        sellerName: String(p.sellerName || callerUser?.name || auth.name || 'Seller'),
        createdAt: String(p.createdAt || nowIso()),
      };
      const ok = await runBatchMutations(db, buildPaymentMutation(record));
      if (ok && record.status === 'successful' && Number(record.amountUgx || 0) > 0) {
        await recordAmbassadorCommissionInWorker(db, usersDb, {
          buyerUser: sellerId === callerUser?.id ? callerUser : null,
          buyerId: sellerId,
          buyerName: record.sellerName,
          paymentId: String(record.id),
          packageId: String(record.packageId || 'standard'),
          packageName: String(record.packageName || record.packageId || 'Standard Ad'),
          amountUgx: Number(record.amountUgx),
        });
      }
      return jsonResponse({ success: ok, configured: true, payment: record }, ok ? 200 : 502);
    }

    if (postAction === 'create-listing' || (postAction === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const rl = await enforceWorkerRateLimit(db, `ad:${auth.uid}`, 25, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many listing submissions. Please wait a few minutes.' }, 429);
      }
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) return jsonResponse({ success: false, error: 'listing with id is required' }, 400);
      await ensureD1Schema(db);
      const existingListingRow = await db
        .prepare(`SELECT seller_id, raw_json FROM listings WHERE id = ? LIMIT 1`)
        .bind(String(raw.id))
        .first<{ seller_id: string; raw_json: string }>()
        .catch(() => null);
      if (existingListingRow && !callerIsAdmin) {
        let existingSellerId = String(existingListingRow.seller_id || '');
        if (existingListingRow.raw_json) {
          try {
            const parsed = JSON.parse(existingListingRow.raw_json);
            if (parsed?.sellerId) existingSellerId = String(parsed.sellerId);
          } catch {}
        }
        if (!isOwnerOfRecord(auth, callerUser, existingSellerId)) {
          return jsonResponse({ success: false, error: 'You cannot overwrite another seller advertisement.' }, 403);
        }
      }
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Your account is currently suspended or banned from posting ads.' }, 403);
      }
      if (!callerIsAdmin && callerUser?.permissions?.canPostAds === false) {
        return jsonResponse({ success: false, error: 'Posting permission is currently disabled for your account.' }, 403);
      }

      const cleanTitle = sanitizeWorkerText(raw.title, 180);
      const cleanDesc = sanitizeWorkerText(raw.description, 5000);
      const cleanDistrict = sanitizeWorkerText(raw.district, 100);
      const cleanTown = sanitizeWorkerText(raw.town, 120);
      const cleanSellerName = sanitizeWorkerText(raw.sellerName || callerUser?.name || auth.name, 120);
      const parsedPrice = Number(raw.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        return jsonResponse({ success: false, error: 'Valid title, non-negative price, and district are required.' }, 400);
      }
      if (
        containsDangerousWorkerMarkup(cleanTitle) ||
        containsDangerousWorkerMarkup(cleanDesc) ||
        containsDangerousWorkerMarkup(cleanDistrict) ||
        containsDangerousWorkerMarkup(cleanTown) ||
        containsDangerousWorkerMarkup(cleanSellerName)
      ) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in listing fields.' }, 400);
      }
      const rawImages = Array.isArray(raw.images) ? raw.images.slice(0, 15) : [];
      for (const img of rawImages) {
        if (typeof img !== 'string' || (!img.startsWith('data:') && !isSafeWorkerMediaUrl(img))) {
          return jsonResponse({ success: false, error: 'Invalid listing image reference.' }, 400);
        }
      }

      const rawReqPkgId = String(raw.packageId || 'standard').trim();
      const requestedPkgId =
        rawReqPkgId === 'business' || rawReqPkgId === 'business_pro_pack'
          ? 'business_pro'
          : rawReqPkgId === 'bronze'
            ? 'agent'
            : rawReqPkgId;
      const { liveSettings, pkgMap } = await getWorkerSettingsAndPackages(db);
      const chosenPkg = pkgMap[requestedPkgId];
      const requestedTier = resolveWorkerSubscriptionTier(requestedPkgId, chosenPkg);
      if (!callerIsAdmin) {
        if (!chosenPkg) {
          return jsonResponse({ success: false, error: 'Selected listing package is invalid.' }, 400);
        }
        if (chosenPkg.isActive === false) {
          return jsonResponse({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` }, 400);
        }
        if (chosenPkg.allowedAccountTypes === 'business' && callerUser?.accountType !== 'business' && !requestedTier) {
          return jsonResponse({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only. Please contact support or select Standard, Featured, Boosted, or an eligible subscription package.`,
          }, 403);
        }
      }

      const sellerId = callerIsAdmin ? String(raw.sellerId || auth.uid) : (callerUser?.id || auth.uid);
      const listing: Record<string, any> = {
        ...raw,
        title: cleanTitle,
        description: cleanDesc,
        district: cleanDistrict,
        town: cleanTown,
        sellerName: cleanSellerName,
        price: parsedPrice,
        images: rawImages,
        attributes: sanitizeWorkerAttributes(raw.attributes),
        packageId: requestedPkgId,
        sellerId,
      };
      const isPromotedTier = true;
      const isBusinessAccount = callerIsAdmin || String(callerUser?.accountType || '').toLowerCase() === 'business';
      const durationDays = Math.max(1, Number(chosenPkg?.durationDays || liveSettings?.standardDurationDays || 30));
      let verifiedPaymentRecord: Record<string, any> | null = null;
      let activatedSubRecord: Record<string, any> | null = null;
      let usedActiveSubscriptionSlot = false;

      if (!callerIsAdmin) {
        listing.sellerVerified = Boolean(callerUser?.isVerified);
        delete listing.sellerSuspended;
        delete listing.rejectionReason;
        const requestedStatus = String(raw.status || 'active').toLowerCase();

        const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
        const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled ?? liveSettings?.free_boost_enabled);
        const boostAddOnFee = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? liveSettings?.boostPriceUgx ?? 5000));
        const featuredAddOnFee = liveSettings?.freePostingEnabled ? 0 : Math.max(0, Number(chosenPkg?.featuredPriceUgx ?? 10000));
        const wantsBoost = Boolean(raw.isBoosted);
        const wantsFeat = isBusinessAccount && Boolean(raw.isFeatured);

        if (requestedStatus === 'awaiting_payment') {
          listing.status = 'awaiting_payment';
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.isPromoted = false;
          listing.isFeatured = requestedPkgId === 'featured' || wantsFeat;
          listing.isBoosted = false;
          listing.isBannerActive = false;
        } else {
          const hasPaymentIdentifier = Boolean(
            String(
              raw.jjumaTransactionId ||
                body.jjumaTransactionId ||
                raw.jjumaReference ||
                body.jjumaReference ||
                raw.paymentReference ||
                raw.transactionId ||
                ''
            ).trim()
          );

          const wantsSubscriptionCoverage =
            Boolean(raw.coveredBySubscription || body.useSubscription) ||
            raw.paymentProvider === 'package_subscription' ||
            (Boolean(requestedTier) && !hasPaymentIdentifier && Number(raw.feePaidUgx ?? 0) === 0 && !liveSettings?.freePostingEnabled);

          if (wantsSubscriptionCoverage) {
            const subSummary = await computeUserSubscriptionSummary(db, sellerId);
            if (!subSummary.isActive || !subSummary.subscription) {
              return jsonResponse(
                {
                  success: false,
                  code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
                  error: subSummary.isExpired
                    ? 'Your subscription package has expired. Please renew or upgrade your package before posting.'
                    : 'An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required.',
                },
                403
              );
            }
            if (subSummary.availableSlots <= 0) {
              return jsonResponse(
                {
                  success: false,
                  code: 'LISTING_LIMIT_REACHED',
                  error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for your ${subSummary.subscription.packageName} package. Delete or replace an existing product, or upgrade your plan.`,
                },
                403
              );
            }
            const activeSub = subSummary.subscription;
            const subPrivileges = subSummary.privileges || {};
            listing.packageId = String(activeSub.packageId || requestedPkgId);
            listing.subscriptionId = activeSub.id;
            listing.subscriptionPackageId = activeSub.packageId;
            listing.coveredBySubscription = true;
            listing.feePaidUgx = 0;
            listing.isFreeListing = false;
            listing.paymentProvider = 'package_subscription';
            listing.isPromoted = Boolean(subPrivileges.priorityPlacement ?? true);
            listing.isFeatured = Boolean(subPrivileges.featuredBadge);
            listing.isBoosted = false;
            listing.isBannerActive = false;
            listing.expiresAt = activeSub.expiresAt;
            listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            usedActiveSubscriptionSlot = true;
          } else {
            const wantsFree =
              raw.isFreeListing === true ||
              raw.paymentProvider === 'free_posting' ||
              (Number(raw.feePaidUgx ?? 0) === 0 && !hasPaymentIdentifier);
            if (wantsFree && (!wantsBoost || boostAddOnFee === 0)) {
              if (!liveSettings?.freePostingEnabled) {
                return jsonResponse({
                  success: false,
                  error: 'Free posting is currently disabled. Mobile Money payment is required to publish this advertisement.',
                }, 402);
              }
              listing.feePaidUgx = 0;
              listing.isFreeListing = true;
              listing.isPromoted = isPromotedTier;
              listing.isFeatured = requestedPkgId === 'featured' || wantsFeat;
              listing.isBoosted = wantsBoost;
              listing.isBannerActive = wantsBoost;
              if (wantsBoost) {
                listing.boostedAt = listing.boostedAt || nowIso();
                listing.boostDurationDays = boostDays;
                listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
              }
              listing.paymentProvider = 'free_posting';
              listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            } else {
              if (wantsFree && !liveSettings?.freePostingEnabled) {
                return jsonResponse({
                  success: false,
                  error: 'Free posting is currently disabled. Mobile Money payment is required to publish this advertisement.',
                }, 402);
              }
              const baseFee = liveSettings?.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
              const requiredFee = baseFee + (wantsBoost ? boostAddOnFee : 0) + (wantsFeat ? featuredAddOnFee : 0);
              const payCheck = await verifyJjumaPaymentServerSide(db, env, {
                identifiers: [
                  String(raw.jjumaTransactionId || body.jjumaTransactionId || ''),
                  String(raw.jjumaReference || body.jjumaReference || ''),
                  String(raw.paymentReference || raw.transactionId || ''),
                ],
                expectedMinAmountUgx: requiredFee,
                targetListingId: String(raw.id),
                sellerId,
                authUid: auth.uid,
                clientRequestId: String(raw.clientRequestId || body.clientRequestId || ''),
                referenceCode: String(raw.jjumaReference || body.jjumaReference || ''),
              });
              if (!payCheck.verified) {
                return jsonResponse(
                  { success: false, error: payCheck.error || `Verified payment of UGX ${requiredFee.toLocaleString()} is required.` },
                  payCheck.replayed ? 409 : 402
                );
              }
              const paidForFeaturedAddOn = wantsFeat && payCheck.amountUgx >= baseFee + featuredAddOnFee;
              const paidForBoostAddOn = wantsBoost && payCheck.amountUgx >= baseFee + boostAddOnFee;
              listing.feePaidUgx = payCheck.amountUgx;
              listing.isFreeListing = Boolean(liveSettings?.freePostingEnabled);
              listing.isPromoted = isPromotedTier;
              listing.isFeatured = requestedPkgId === 'featured' || paidForFeaturedAddOn;
              listing.isBoosted = paidForBoostAddOn;
              listing.isBannerActive = paidForBoostAddOn;
              if (paidForBoostAddOn) {
                listing.boostedAt = listing.boostedAt || nowIso();
                listing.boostDurationDays = boostDays;
                listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
              }
              listing.jjumaTransactionId = payCheck.transactionId;
              listing.jjumaReference = payCheck.reference;
              listing.paymentProvider = String(raw.paymentProvider || 'jjuma_pay');
              listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';

              if (requestedTier) {
                const actRes = await activateOrUpdateSubscriptionInWorker(db, {
                  userId: sellerId,
                  userEmail: callerUser?.email || auth.email,
                  userName: cleanSellerName,
                  userPhone: listing.paymentPhone || listing.sellerPhone || callerUser?.phone,
                  packageId: requestedPkgId,
                  mode: 'purchase',
                  paymentReference: payCheck.reference || payCheck.transactionId,
                  transactionId: payCheck.transactionId,
                  amountUgx: payCheck.amountUgx,
                  actorId: sellerId,
                  actorName: cleanSellerName,
                  actorRole: callerUser?.role || 'seller',
                  provider: listing.paymentProvider,
                });
                if (actRes.ok && actRes.subscription) {
                  activatedSubRecord = actRes.subscription;
                  listing.subscriptionId = actRes.subscription.id;
                  listing.subscriptionPackageId = actRes.subscription.packageId;
                  listing.coveredBySubscription = true;
                  listing.expiresAt = actRes.subscription.expiresAt;
                  if (actRes.subscription.privileges?.featuredBadge) {
                    listing.isFeatured = true;
                  }
                }
              }

              const payId = `pay_${payCheck.transactionId}_${payCheck.amountUgx}`;
              verifiedPaymentRecord = {
                id: payId,
                reference: payCheck.reference || payCheck.transactionId,
                listingId: listing.id,
                listingTitle: listing.title,
                sellerId: listing.sellerId,
                sellerName: listing.sellerName || callerUser?.name || 'Seller',
                amountUgx: payCheck.amountUgx,
                currency: 'UGX',
                provider: listing.paymentProvider || 'jjuma_pay',
                accountOrPhone: listing.paymentPhone || listing.sellerPhone || '',
                status: 'successful',
                packageId: listing.packageId || 'standard',
                packageName: chosenPkg?.name || listing.packageId || 'Standard Ad',
                idempotencyKey: payId,
                createdAt: listing.createdAt || nowIso(),
                completedAt: nowIso(),
                receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
              };
            }
            if (!listing.expiresAt) {
              listing.expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
            }
          }
        }
      }

      if (Array.isArray(listing.images) && listing.images.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
        const uploaded = await uploadImagesToR2Binding(listing.images, 'ad', env, origin, sellerId);
        if (uploaded.error) {
          return jsonResponse({ success: false, configured: true, error: uploaded.error }, 400);
        }
        listing.images = uploaded.urls;
      }
      listing.images = canonicalizeWorkerListingImages(listing.images, env, origin);

      const mutations: SqlMutation[] = [...buildListingMutation(listing)];
      if (verifiedPaymentRecord) {
        mutations.push(...buildPaymentMutation(verifiedPaymentRecord));
      } else if (callerIsAdmin && Number(listing.feePaidUgx || 0) > 0 && listing.status !== 'awaiting_payment') {
        const payId = `pay_${listing.jjumaTransactionId || listing.id}_${Number(listing.feePaidUgx)}`;
        mutations.push(
          ...buildPaymentMutation({
            id: payId,
            reference: String(listing.jjumaReference || listing.jjumaTransactionId || `KMU-${Date.now().toString().slice(-6)}`),
            listingId: listing.id,
            listingTitle: listing.title,
            sellerId: listing.sellerId,
            sellerName: listing.sellerName || callerUser?.name || 'Seller',
            amountUgx: Number(listing.feePaidUgx),
            currency: 'UGX',
            provider: listing.paymentProvider || 'jjuma_pay',
            accountOrPhone: listing.paymentPhone || listing.sellerPhone || '',
            status: 'successful',
            packageId: listing.packageId || 'standard',
            packageName: chosenPkg?.name || listing.packageId || 'Standard Ad',
            idempotencyKey: payId,
            createdAt: listing.createdAt || nowIso(),
            completedAt: nowIso(),
            receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
          })
        );
      }

      const ok = await runBatchMutations(db, mutations);
      if (ok && (usedActiveSubscriptionSlot || activatedSubRecord)) {
        await recordSubscriptionActivityInWorker(db, sellerId, 'uploads', activatedSubRecord?.id || listing.subscriptionId);
      }
      if (ok && verifiedPaymentRecord && Number(verifiedPaymentRecord.amountUgx || 0) > 0) {
        await recordAmbassadorCommissionInWorker(db, usersDb, {
          buyerUser: sellerId === callerUser?.id ? callerUser : null,
          buyerId: sellerId,
          buyerName: verifiedPaymentRecord.sellerName || listing.sellerName,
          paymentId: String(verifiedPaymentRecord.id),
          packageId: String(verifiedPaymentRecord.packageId || listing.packageId || 'standard'),
          packageName: String(verifiedPaymentRecord.packageName || chosenPkg?.name || 'Package'),
          amountUgx: Number(verifiedPaymentRecord.amountUgx),
        });
      }
      const subscriptionSummary = ok && listing.coveredBySubscription ? await computeUserSubscriptionSummary(db, sellerId) : undefined;
      return jsonResponse({ success: ok, configured: true, listing, subscriptionSummary }, ok ? 200 : 503);
    }

    if (postAction === 'update-listing') {
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      const patch = body.patch || body.data || body;
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          existing = JSON.parse(row.raw_json);
        } catch {}
      }
      if (!existing) return jsonResponse({ success: false, configured: true, error: 'Listing not found in D1' }, 404);
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        return jsonResponse({ success: false, error: 'You can only modify your own advertisements.' }, 403);
      }

      const nextPatch: Record<string, any> = { ...patch };
      if (typeof nextPatch.title === 'string') nextPatch.title = sanitizeWorkerText(nextPatch.title, 180);
      if (typeof nextPatch.description === 'string') nextPatch.description = sanitizeWorkerText(nextPatch.description, 5000);
      if (typeof nextPatch.district === 'string') nextPatch.district = sanitizeWorkerText(nextPatch.district, 100);
      if (typeof nextPatch.town === 'string') nextPatch.town = sanitizeWorkerText(nextPatch.town, 120);
      if (typeof nextPatch.sellerName === 'string') nextPatch.sellerName = sanitizeWorkerText(nextPatch.sellerName, 120);
      if (nextPatch.attributes !== undefined) nextPatch.attributes = sanitizeWorkerAttributes(nextPatch.attributes);
      if (nextPatch.price !== undefined) {
        const pNum = Number(nextPatch.price);
        if (!Number.isFinite(pNum) || pNum < 0) {
          return jsonResponse({ success: false, error: 'Valid non-negative price is required.' }, 400);
        }
        nextPatch.price = pNum;
      }
      if (
        containsDangerousWorkerMarkup(nextPatch.title) ||
        containsDangerousWorkerMarkup(nextPatch.description) ||
        containsDangerousWorkerMarkup(nextPatch.district) ||
        containsDangerousWorkerMarkup(nextPatch.town)
      ) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in listing fields.' }, 400);
      }
      if (Array.isArray(nextPatch.images)) {
        nextPatch.images = nextPatch.images.slice(0, 15);
        for (const img of nextPatch.images) {
          if (typeof img !== 'string' || (!img.startsWith('data:') && !isSafeWorkerMediaUrl(img))) {
            return jsonResponse({ success: false, error: 'Invalid listing image reference.' }, 400);
          }
        }
      }
      const extraMutations: SqlMutation[] = [];

      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
        delete nextPatch.sellerSuspended;
        delete nextPatch.rejectionReason;
        if (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned') {
          return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot modify advertisements.' }, 403);
        }
        if (callerUser?.permissions?.canPostAds === false) {
          return jsonResponse({ success: false, error: 'Ad posting permission is currently disabled for your account.' }, 403);
        }

        let liveSettings: Record<string, any> | null = null;
        const setRow = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>().catch(() => null);
        if (setRow?.raw_json) {
          try { liveSettings = JSON.parse(setRow.raw_json); } catch {}
        }
        const pkgMap = normalizeWorkerPackagesMap(liveSettings?.packages, liveSettings);
        const existingStatus = String(existing.status || '').toLowerCase();
        const nextStatus = nextPatch.status ? String(nextPatch.status).toLowerCase() : existingStatus;
        const activatingDraft = existingStatus === 'awaiting_payment' && ['active', 'pending_moderation'].includes(nextStatus);
        const existingExpMs = existing.expiresAt ? new Date(existing.expiresAt).getTime() : 0;
        const nextExpMs = nextPatch.expiresAt ? new Date(nextPatch.expiresAt).getTime() : existingExpMs;
        const extendingExpiry = Number.isFinite(nextExpMs) && nextExpMs > existingExpMs + 60 * 60 * 1000;
        const rawNextPkgId = String(nextPatch.packageId || existing.packageId || 'standard').trim();
        const targetPkgId =
          rawNextPkgId === 'business' || rawNextPkgId === 'business_pro_pack'
            ? 'business_pro'
            : rawNextPkgId === 'bronze'
              ? 'agent'
              : rawNextPkgId;
        const chosenPkg = pkgMap[targetPkgId];
        const targetTier = resolveWorkerSubscriptionTier(targetPkgId, chosenPkg);
        const changingPackage = Boolean(nextPatch.packageId && targetPkgId !== String(existing.packageId || 'standard'));

        if ((activatingDraft || changingPackage) && chosenPkg) {
          if (chosenPkg.isActive === false) {
            return jsonResponse({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` }, 400);
          }
          if (chosenPkg.allowedAccountTypes === 'business' && callerUser?.accountType !== 'business' && !targetTier) {
            return jsonResponse({ success: false, error: `Package "${chosenPkg.name}" is available for Business Accounts only.` }, 403);
          }
        }

        const ownerSellerId = String(existing.sellerId || callerUser?.id || auth.uid);
        let didSubscriptionActivation = false;
        let didSubscriptionEdit = false;

        if (activatingDraft || extendingExpiry || changingPackage) {
          const wantsSubCoverage =
            nextPatch.paymentProvider === 'package_subscription' ||
            nextPatch.coveredBySubscription === true ||
            (Boolean(existing.coveredBySubscription) && Number(nextPatch.feePaidUgx ?? 0) === 0 && !nextPatch.jjumaTransactionId && !nextPatch.jjumaReference);

          if (wantsSubCoverage) {
            const subSummary = await computeUserSubscriptionSummary(db, ownerSellerId);
            if (!subSummary.isActive || !subSummary.subscription) {
              return jsonResponse(
                {
                  success: false,
                  code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
                  error: 'Your subscription has expired. Please renew or upgrade your package to activate or repost products.',
                },
                403
              );
            }
            const alreadyActiveSlot = subSummary.activeListingIds.includes(existing.id);
            if (!alreadyActiveSlot && subSummary.availableSlots <= 0) {
              return jsonResponse(
                {
                  success: false,
                  code: 'LISTING_LIMIT_REACHED',
                  error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for ${subSummary.subscription.packageName}. Delete or replace an existing product or upgrade.`,
                },
                403
              );
            }
            const activeSub = subSummary.subscription;
            const subPriv = subSummary.privileges || {};
            nextPatch.packageId = String(activeSub.packageId);
            nextPatch.subscriptionId = activeSub.id;
            nextPatch.subscriptionPackageId = activeSub.packageId;
            nextPatch.coveredBySubscription = true;
            nextPatch.feePaidUgx = 0;
            nextPatch.isFreeListing = false;
            nextPatch.paymentProvider = 'package_subscription';
            nextPatch.isPromoted = Boolean(subPriv.priorityPlacement ?? true);
            nextPatch.isFeatured = Boolean(subPriv.featuredBadge);
            nextPatch.expiresAt = activeSub.expiresAt;
            nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            didSubscriptionActivation = true;
          } else {
            const wantsFree =
              nextPatch.isFreeListing === true ||
              nextPatch.paymentProvider === 'free_posting' ||
              nextPatch.paymentProvider === 'free_renewal' ||
              Number(nextPatch.feePaidUgx ?? 1) === 0;
            const isBizUpd = callerIsAdmin || String(callerUser?.accountType || '').toLowerCase() === 'business';
            const wantsBoost = Boolean(nextPatch.isBoosted ?? existing.isBoosted);
            const wantsFeat = isBizUpd && Boolean(nextPatch.isFeatured ?? existing.isFeatured);
            const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled ?? liveSettings?.free_boost_enabled);
            const boostAddOn = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? liveSettings?.boostPriceUgx ?? 5000));
            const featAddOn = liveSettings?.freePostingEnabled ? 0 : Number(chosenPkg?.featuredPriceUgx ?? 10000);
            const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));

            if (activatingDraft && wantsFree && (!wantsBoost || boostAddOn === 0)) {
              if (!liveSettings?.freePostingEnabled) {
                return jsonResponse({ success: false, error: 'Free posting is disabled. Payment verification is required to activate this listing.' }, 402);
              }
              nextPatch.feePaidUgx = 0;
              nextPatch.isFreeListing = true;
              nextPatch.isBoosted = wantsBoost;
              nextPatch.isBannerActive = wantsBoost;
              if (wantsBoost) {
                nextPatch.boostedAt = existing.boostedAt || new Date().toISOString();
                nextPatch.boostDurationDays = boostDays;
                nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
              }
              nextPatch.paymentProvider = 'free_posting';
              nextPatch.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            } else if (extendingExpiry && !activatingDraft && wantsFree) {
              if (!liveSettings?.freeRenewalEnabled) {
                return jsonResponse({ success: false, error: 'Free renewal is disabled. Mobile Money payment is required to renew.' }, 402);
              }
              const maxFreeRenewals = Math.max(0, Number(liveSettings?.freeRenewalMaxPerUser ?? 2));
              if (maxFreeRenewals > 0) {
                const allSellerRows = await db
                  .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
                  .bind(existing.sellerId)
                  .all<{ raw_json: string }>()
                  .catch(() => ({ results: [] as { raw_json: string }[] }));
                let usedFreeRenewals = 0;
                for (const r of allSellerRows.results || []) {
                  try {
                    const adObj = JSON.parse(r.raw_json);
                    usedFreeRenewals += Number(adObj?.freeRenewalCount || 0);
                  } catch {}
                }
                if (usedFreeRenewals >= maxFreeRenewals) {
                  return jsonResponse({ success: false, error: 'Free renewal quota reached for your account. Paid renewal is required.' }, 403);
                }
              }
              nextPatch.feePaidUgx = existing.feePaidUgx || 0;
              nextPatch.paymentProvider = 'free_renewal';
              nextPatch.status = 'active';
              nextPatch.freeRenewalCount = Number(existing.freeRenewalCount || 0) + 1;
            } else {
              const baseRenewalFee = Math.max(100, Number(liveSettings?.renewalFeeUgx ?? 2000));
              const pkgRenewalFee = Number(chosenPkg?.renewalFeeUgx || 0);
              const basePkgFee = (activatingDraft && liveSettings?.freePostingEnabled)
                ? 0
                : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
              const requiredFee = activatingDraft || changingPackage
                ? basePkgFee + (activatingDraft && wantsBoost ? boostAddOn : 0) + (activatingDraft && wantsFeat ? featAddOn : 0)
                : Math.min(pkgRenewalFee > 0 ? pkgRenewalFee : baseRenewalFee, baseRenewalFee);
              const payCheck = await verifyJjumaPaymentServerSide(db, env, {
                identifiers: [
                  String(nextPatch.jjumaTransactionId || body.jjumaTransactionId || ''),
                  String(nextPatch.jjumaReference || body.jjumaReference || ''),
                  String(nextPatch.transactionId || body.transactionId || ''),
                ],
                expectedMinAmountUgx: requiredFee,
                targetListingId: existing.id,
                sellerId: ownerSellerId,
                authUid: auth.uid,
                clientRequestId: String(nextPatch.clientRequestId || body.clientRequestId || ''),
                referenceCode: String(nextPatch.jjumaReference || body.jjumaReference || ''),
              });
              if (!payCheck.verified) {
                return jsonResponse(
                  { success: false, error: payCheck.error || `Verified payment of UGX ${requiredFee.toLocaleString()} is required.` },
                  payCheck.replayed ? 409 : 402
                );
              }
              nextPatch.feePaidUgx = activatingDraft ? payCheck.amountUgx : Number(existing.feePaidUgx || 0) + payCheck.amountUgx;
              nextPatch.isFreeListing = Boolean(activatingDraft && liveSettings?.freePostingEnabled);
              nextPatch.isPromoted = true;
              if (activatingDraft) {
                nextPatch.isFeatured = targetPkgId === 'featured' || (isBizUpd && wantsFeat && payCheck.amountUgx >= basePkgFee + featAddOn);
                nextPatch.isBoosted = wantsBoost && payCheck.amountUgx >= basePkgFee + boostAddOn;
                nextPatch.isBannerActive = nextPatch.isBoosted;
                if (nextPatch.isBoosted) {
                  nextPatch.boostedAt = existing.boostedAt || new Date().toISOString();
                  nextPatch.boostDurationDays = boostDays;
                  nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
                }
              }
              nextPatch.jjumaTransactionId = payCheck.transactionId;
              nextPatch.jjumaReference = payCheck.reference;
              nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';

              if ((activatingDraft || changingPackage) && targetTier) {
                const actRes = await activateOrUpdateSubscriptionInWorker(db, {
                  userId: ownerSellerId,
                  userEmail: callerUser?.email || auth.email,
                  userName: existing.sellerName || callerUser?.name || auth.name,
                  userPhone: nextPatch.paymentPhone || existing.sellerPhone || callerUser?.phone,
                  packageId: targetPkgId,
                  mode: activatingDraft ? 'purchase' : 'upgrade',
                  paymentReference: payCheck.reference || payCheck.transactionId,
                  transactionId: payCheck.transactionId,
                  amountUgx: payCheck.amountUgx,
                  actorId: ownerSellerId,
                  actorName: existing.sellerName || callerUser?.name || 'Seller',
                  actorRole: callerUser?.role || 'seller',
                  provider: String(nextPatch.paymentProvider || 'jjuma_pay'),
                });
                if (actRes.ok && actRes.subscription) {
                  nextPatch.subscriptionId = actRes.subscription.id;
                  nextPatch.subscriptionPackageId = actRes.subscription.packageId;
                  nextPatch.coveredBySubscription = true;
                  nextPatch.expiresAt = actRes.subscription.expiresAt;
                  if (actRes.subscription.privileges?.featuredBadge) nextPatch.isFeatured = true;
                  didSubscriptionActivation = true;
                }
              }

              const payId = `pay_${payCheck.transactionId}_${payCheck.amountUgx}`;
              const updPayRecord = {
                id: payId,
                reference: payCheck.reference || payCheck.transactionId,
                listingId: existing.id,
                listingTitle: nextPatch.title || existing.title,
                sellerId: ownerSellerId,
                sellerName: existing.sellerName || callerUser?.name || 'Seller',
                amountUgx: payCheck.amountUgx,
                currency: 'UGX',
                provider: nextPatch.paymentProvider || 'jjuma_pay',
                accountOrPhone: nextPatch.paymentPhone || existing.sellerPhone || '',
                status: 'successful',
                packageId: activatingDraft ? targetPkgId : 'renew',
                packageName: activatingDraft ? (chosenPkg?.name || targetPkgId) : 'Ad Renewal (30 Days)',
                idempotencyKey: payId,
                createdAt: nowIso(),
                completedAt: nowIso(),
                receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
              };
              extraMutations.push(...buildPaymentMutation(updPayRecord));
              nextPatch.__ambassadorPayRecord = updPayRecord;
            }
          }
        } else {
          // Non-payment edit: prevent privilege/fee tampering or self-approving rejected/moderated listings
          delete nextPatch.feePaidUgx;
          delete nextPatch.isFreeListing;
          delete nextPatch.isPromoted;
          delete nextPatch.isBoosted;
          delete nextPatch.boostedAt;
          delete nextPatch.boostExpiresAt;
          delete nextPatch.boostDurationDays;
          delete nextPatch.isBannerActive;
          delete nextPatch.bannerClickCount;
          delete nextPatch.bannerViewCount;
          delete nextPatch.packageId;
          delete nextPatch.expiresAt;
          delete nextPatch.paymentProvider;
          delete nextPatch.subscriptionId;
          delete nextPatch.coveredBySubscription;
          delete nextPatch.subscriptionPackageId;
          if ((existingStatus === 'rejected' || existingStatus === 'pending_moderation') && nextStatus === 'active') {
            nextPatch.status = existingStatus;
          }
          if (existing.subscriptionId || existing.coveredBySubscription) {
            didSubscriptionEdit = true;
          }
        }

        if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
          const uploaded = await uploadImagesToR2Binding(nextPatch.images, `ad_${id}`, env, origin, String(existing.sellerId || auth.uid));
          if (uploaded.error) {
            return jsonResponse({ success: false, configured: true, error: uploaded.error }, 400);
          }
          nextPatch.images = uploaded.urls;
        }
        if (Array.isArray(nextPatch.images)) {
          nextPatch.images = canonicalizeWorkerListingImages(nextPatch.images, env, origin);
        }
        const updPayRec = nextPatch.__ambassadorPayRecord;
        delete nextPatch.__ambassadorPayRecord;
        const merged: Record<string, any> = { ...existing, ...nextPatch, id: existing.id };
        const ok = await runBatchMutations(db, [...buildListingMutation(merged), ...extraMutations]);
        if (ok && (didSubscriptionEdit || didSubscriptionActivation)) {
          await recordSubscriptionActivityInWorker(
            db,
            ownerSellerId,
            didSubscriptionActivation && !activatingDraft ? 'reposts' : 'edits',
            merged.subscriptionId
          );
        }
        if (ok && updPayRec && Number(updPayRec.amountUgx || 0) > 0) {
          await recordAmbassadorCommissionInWorker(db, usersDb, {
            buyerUser: ownerSellerId === callerUser?.id ? callerUser : null,
            buyerId: ownerSellerId,
            buyerName: updPayRec.sellerName,
            paymentId: String(updPayRec.id),
            packageId: String(updPayRec.packageId || 'standard'),
            packageName: String(updPayRec.packageName || 'Package'),
            amountUgx: Number(updPayRec.amountUgx),
          });
        }
        return jsonResponse({ success: ok, configured: true, listing: merged }, ok ? 200 : 503);
      }

      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
        const uploaded = await uploadImagesToR2Binding(nextPatch.images, `ad_${id}`, env, origin, String(existing.sellerId || auth.uid));
        if (uploaded.error) {
          return jsonResponse({ success: false, configured: true, error: uploaded.error }, 400);
        }
        nextPatch.images = uploaded.urls;
      }
      if (Array.isArray(nextPatch.images)) {
        nextPatch.images = canonicalizeWorkerListingImages(nextPatch.images, env, origin);
      }
      const merged = { ...existing, ...nextPatch, id: existing.id };
      const ok = await runBatchMutations(db, [...buildListingMutation(merged), ...extraMutations]);
      return jsonResponse({ success: ok, configured: true, listing: merged }, ok ? 200 : 503);
    }

    if (postAction === 'boost-listing') {
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse({ success: false, error: 'Listing not found' }, 404);
      let existing: Record<string, any> | null = null;
      try { existing = JSON.parse(row.raw_json); } catch {}
      if (!existing) return jsonResponse({ success: false, error: 'Listing not found' }, 404);

      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        return jsonResponse({ success: false, error: 'Unauthorized to boost this listing' }, 403);
      }
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot boost advertisements.' }, 403);
      }
      if (!callerIsAdmin && callerUser?.permissions?.canPostAds === false) {
        return jsonResponse({ success: false, error: 'Ad posting and boosting permission is currently disabled for your account.' }, 403);
      }

      const setRow = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>().catch(() => null);
      let liveSettings: Record<string, any> = {};
      if (setRow?.raw_json) {
        try { liveSettings = JSON.parse(setRow.raw_json); } catch {}
      }
      const pkgMap = normalizeWorkerPackagesMap(liveSettings?.packages, liveSettings);
      const rawExistingPkg = String(existing.packageId || 'standard').trim();
      const normExistingPkg = rawExistingPkg === 'business' ? 'business_pro' : rawExistingPkg;
      const chosenPkg = pkgMap[normExistingPkg] || pkgMap.standard;
      const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled ?? liveSettings?.free_boost_enabled);
      const rawBoostPrice = typeof chosenPkg?.boostPriceUgx === 'number'
        ? chosenPkg.boostPriceUgx
        : (liveSettings?.boostPriceUgx ?? 4000);
      const boostPriceUgx = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));
      const durationDays = callerIsAdmin && Number(body.durationDays) > 0
        ? Number(body.durationDays)
        : Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));

      let verifiedFeeUgx = 0;
      const extraMutations: SqlMutation[] = [];
      let boostPayRecord: Record<string, any> | null = null;

      if (!callerIsAdmin && !isFreeBoost && boostPriceUgx > 0) {
        const payCheck = await verifyJjumaPaymentServerSide(db, env, {
          identifiers: [
            String(body.jjumaTransactionId || ''),
            String(body.jjumaReference || ''),
            String(body.transactionId || ''),
            String(body.reference || ''),
          ],
          expectedMinAmountUgx: boostPriceUgx,
          targetListingId: existing.id,
          sellerId: String(existing.sellerId || callerUser?.id || auth.uid),
          authUid: auth.uid,
          clientRequestId: String(body.clientRequestId || ''),
          referenceCode: String(body.jjumaReference || body.reference || ''),
        });
        if (!payCheck.verified) {
          return jsonResponse(
            { success: false, error: payCheck.error || `Verified payment of UGX ${boostPriceUgx.toLocaleString()} required.` },
            payCheck.replayed ? 409 : 402
          );
        }
        verifiedFeeUgx = payCheck.amountUgx;
        const payId = `pay_boost_${payCheck.transactionId}`;
        boostPayRecord = {
          id: payId,
          reference: payCheck.reference || payCheck.transactionId,
          listingId: existing.id,
          listingTitle: existing.title,
          sellerId: String(existing.sellerId || callerUser?.id || auth.uid),
          sellerName: existing.sellerName || callerUser?.name || 'Seller',
          amountUgx: verifiedFeeUgx,
          currency: 'UGX',
          provider: 'jjuma_pay',
          accountOrPhone: existing.paymentPhone || existing.sellerPhone || '',
          status: 'successful',
          packageId: existing.packageId || 'standard',
          packageName: `Banner Boost (${durationDays} Days)`,
          idempotencyKey: payId,
          createdAt: nowIso(),
          completedAt: nowIso(),
          receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
        };
        extraMutations.push(...buildPaymentMutation(boostPayRecord));
      } else if (callerIsAdmin) {
        verifiedFeeUgx = Number(body.feePaidUgx) || 0;
      }

      const nowMs = Date.now();
      const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > nowMs
        ? new Date(existing.boostExpiresAt).getTime()
        : nowMs;
      const boostExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();

      const merged = {
        ...existing,
        isBoosted: true,
        boostedAt: existing.boostedAt || nowIso(),
        boostDurationDays: durationDays,
        boostExpiresAt,
        isBannerActive: true,
        feePaidUgx: (Number(existing.feePaidUgx) || 0) + verifiedFeeUgx,
      };

      const ok = await runBatchMutations(db, [...buildListingMutation(merged), ...extraMutations]);
      if (ok && boostPayRecord && verifiedFeeUgx > 0) {
        const boostOwnerId = String(boostPayRecord.sellerId);
        await recordAmbassadorCommissionInWorker(db, usersDb, {
          buyerUser: boostOwnerId === callerUser?.id ? callerUser : null,
          buyerId: boostOwnerId,
          buyerName: boostPayRecord.sellerName,
          paymentId: String(boostPayRecord.id),
          packageId: 'boosted',
          packageName: String(boostPayRecord.packageName || 'Banner Boost'),
          amountUgx: verifiedFeeUgx,
        });
      }
      return jsonResponse({ success: ok, configured: true, listing: merged }, ok ? 200 : 503);
    }

    if (postAction === 'admin-banner-toggle') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Administrator access required' }, 403);
      }
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse({ success: false, error: 'Listing not found' }, 404);
      let existing: Record<string, any> | null = null;
      try { existing = JSON.parse(row.raw_json); } catch {}
      if (!existing) return jsonResponse({ success: false, error: 'Listing not found' }, 404);

      const nextPatch: Record<string, any> = {};
      if (body.removeBoost) {
        nextPatch.isBoosted = false;
        nextPatch.isBannerActive = false;
        nextPatch.boostExpiresAt = undefined;
      } else {
        nextPatch.isBannerActive = body.isBannerActive !== undefined ? Boolean(body.isBannerActive) : !existing.isBannerActive;
        if (Number(body.durationDays) > 0) {
          const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > Date.now()
            ? new Date(existing.boostExpiresAt).getTime()
            : Date.now();
          nextPatch.boostExpiresAt = new Date(baseMs + Number(body.durationDays) * 24 * 60 * 60 * 1000).toISOString();
          nextPatch.boostedAt = existing.boostedAt || nowIso();
          nextPatch.boostDurationDays = Number(body.durationDays);
          nextPatch.isBoosted = true;
        }
      }
      const merged = { ...existing, ...nextPatch, id: existing.id };
      const ok = await runBatchMutations(db, buildListingMutation(merged));
      return jsonResponse({ success: ok, configured: true, listing: merged }, ok ? 200 : 503);
    }

    if (postAction === 'delete-listing') {
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existingAd: Record<string, any> | null = null;
      if (row?.raw_json) {
        existingAd = JSON.parse(row.raw_json);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existingAd?.sellerId || ''))) {
          return jsonResponse({ success: false, error: 'You can only delete your own advertisements.' }, 403);
        }
      } else if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Listing not found.' }, 404);
      }
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot delete advertisements.' }, 403);
      }
      const bucket = resolveR2Binding(env);
      const ok = await deleteListingCascade(db, bucket, env, id);
      if (ok && existingAd?.sellerId) {
        await recordSubscriptionActivityInWorker(db, String(existingAd.sellerId), 'deletes', existingAd.subscriptionId);
      }
      return jsonResponse({ success: ok, configured: true });
    }

    if (postAction === 'activate-subscription') {
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot purchase subscriptions.' }, 403);
      }
      const { pkgMap } = await getWorkerSettingsAndPackages(db);
      const resolved = resolveWorkerPkgForTier(pkgMap, body.packageId);
      if (!resolved) {
        return jsonResponse({ success: false, error: 'Subscription is only available for Bronze, Business Pro Pack, Business Golden, and Diamond.' }, 400);
      }
      if (resolved.pkg.isActive === false && !callerIsAdmin) {
        return jsonResponse({ success: false, error: `The ${resolved.pkg.name} package is currently inactive.` }, 400);
      }

      const targetUserId = callerIsAdmin && body.userId ? String(body.userId) : (callerUser?.id || auth.uid);
      const mode: 'purchase' | 'renewal' | 'upgrade' = ['renewal', 'upgrade'].includes(String(body.mode || '').toLowerCase())
        ? (String(body.mode).toLowerCase() as 'renewal' | 'upgrade')
        : 'purchase';

      const requiredFee =
        mode === 'renewal' && typeof resolved.pkg.renewalFeeUgx === 'number' && resolved.pkg.renewalFeeUgx > 0
          ? Math.max(100, Number(resolved.pkg.renewalFeeUgx))
          : Math.max(100, Number(resolved.pkg.feeUgx || 20000));

      let verifiedAmount = requiredFee;
      let verifiedTxnId = String(body.jjumaTransactionId || body.transactionId || '').trim();
      let verifiedRef = String(body.jjumaReference || body.reference || body.paymentReference || '').trim();

      if (!callerIsAdmin || verifiedTxnId || verifiedRef) {
        const payCheck = await verifyJjumaPaymentServerSide(db, env, {
          identifiers: [verifiedTxnId, verifiedRef],
          expectedMinAmountUgx: requiredFee,
          sellerId: targetUserId,
          authUid: auth.uid,
          clientRequestId: String(body.clientRequestId || ''),
          referenceCode: verifiedRef,
        });
        if (!payCheck.verified) {
          return jsonResponse(
            { success: false, error: payCheck.error || `Verified payment of UGX ${requiredFee.toLocaleString()} is required.` },
            payCheck.replayed ? 409 : 402
          );
        }
        verifiedAmount = payCheck.amountUgx;
        verifiedTxnId = payCheck.transactionId;
        verifiedRef = payCheck.reference || payCheck.transactionId;
      } else {
        verifiedTxnId = verifiedTxnId || `adm_sub_${Date.now()}`;
        verifiedRef = verifiedRef || verifiedTxnId;
      }

      const actRes = await activateOrUpdateSubscriptionInWorker(db, {
        userId: targetUserId,
        userEmail: callerUser?.email || auth.email,
        userName: String(body.customerName || callerUser?.name || auth.name || 'Subscriber'),
        userPhone: String(body.paymentPhone || callerUser?.phone || ''),
        packageId: resolved.key,
        mode,
        paymentReference: verifiedRef,
        transactionId: verifiedTxnId,
        amountUgx: verifiedAmount,
        actorId: callerUser?.id || auth.uid,
        actorName: callerUser?.name || auth.name || 'Subscriber',
        actorRole: callerUser?.role || 'seller',
        provider: String(body.provider || 'jjuma_pay'),
      });

      if (!actRes.ok) {
        return jsonResponse(
          { success: false, error: actRes.conflictError || 'Failed to activate subscription package.' },
          actRes.conflictError ? 409 : 500
        );
      }

      if (!actRes.alreadyActivated && verifiedAmount > 0) {
        const payId = `pay_sub_${verifiedTxnId}_${verifiedAmount}`;
        await runBatchMutations(
          db,
          buildPaymentMutation({
            id: payId,
            reference: verifiedRef || verifiedTxnId,
            listingId: actRes.subscription?.id || `sub_${verifiedTxnId}`,
            listingTitle: `${resolved.pkg.name} Subscription (${mode})`,
            sellerId: targetUserId,
            sellerName: String(body.customerName || callerUser?.name || auth.name || 'Subscriber'),
            amountUgx: verifiedAmount,
            currency: 'UGX',
            provider: 'jjuma_pay',
            accountOrPhone: String(body.paymentPhone || callerUser?.phone || ''),
            status: 'successful',
            packageId: resolved.key,
            packageName: resolved.pkg.name,
            idempotencyKey: payId,
            createdAt: nowIso(),
            completedAt: nowIso(),
            receiptNumber: `SUB-${Date.now().toString().slice(-6)}`,
          })
        );
        await recordAmbassadorCommissionInWorker(db, usersDb, {
          buyerUser: targetUserId === callerUser?.id ? callerUser : null,
          buyerId: targetUserId,
          buyerName: String(body.customerName || callerUser?.name || auth.name || 'Subscriber'),
          paymentId: payId,
          packageId: resolved.key,
          packageName: resolved.pkg.name,
          amountUgx: verifiedAmount,
        });
      }

      const summary = await computeUserSubscriptionSummary(db, targetUserId);
      return jsonResponse({
        success: true,
        alreadyActivated: Boolean(actRes.alreadyActivated),
        subscription: actRes.subscription,
        summary,
      });
    }

    if (postAction === 'repost-subscription-listing') {
      const listingId = String(body.listingId || body.id || '').trim();
      if (!listingId) return jsonResponse({ success: false, error: 'listingId is required' }, 400);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(listingId).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse({ success: false, error: 'Listing not found.' }, 404);
      const existing = JSON.parse(row.raw_json);
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        return jsonResponse({ success: false, error: 'You can only repost your own products.' }, 403);
      }
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot repost products.' }, 403);
      }
      const ownerId = String(existing.sellerId || callerUser?.id || auth.uid);
      const subSummary = await computeUserSubscriptionSummary(db, ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        return jsonResponse(
          {
            success: false,
            code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
            error: 'Your package subscription is not active. Renew or upgrade to repost products for free.',
          },
          403
        );
      }
      const alreadyCounted = subSummary.activeListingIds.includes(existing.id);
      if (!alreadyCounted && subSummary.availableSlots <= 0) {
        return jsonResponse(
          {
            success: false,
            code: 'LISTING_LIMIT_REACHED',
            error: `All ${subSummary.maxSlots} active slots are in use (${subSummary.usedSlots}/${subSummary.maxSlots}). Delete or replace an active product first.`,
          },
          403
        );
      }

      const { liveSettings } = await getWorkerSettingsAndPackages(db);
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const now = nowIso();
      const updated = {
        ...existing,
        status: liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active',
        packageId: activeSub.packageId,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        coveredBySubscription: true,
        paymentProvider: 'package_subscription',
        isFreeListing: false,
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge),
        expiresAt: activeSub.expiresAt,
        createdAt: now,
        updatedAt: now,
      };
      const ok = await runBatchMutations(db, buildListingMutation(updated));
      if (ok) {
        await recordSubscriptionActivityInWorker(db, ownerId, 'reposts', activeSub.id);
      }
      const nextSummary = await computeUserSubscriptionSummary(db, ownerId);
      return jsonResponse({ success: ok, listing: updated, summary: nextSummary }, ok ? 200 : 500);
    }

    if (postAction === 'replace-subscription-listing') {
      const targetListingId = String(body.targetListingId || body.listingId || body.id || '').trim();
      const rawNew = body.listing || body.data || {};
      if (!targetListingId) return jsonResponse({ success: false, error: 'targetListingId is required' }, 400);
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(targetListingId).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse({ success: false, error: 'Original product listing not found.' }, 404);
      const existing = JSON.parse(row.raw_json);
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        return jsonResponse({ success: false, error: 'You can only replace your own products.' }, 403);
      }
      if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot replace products.' }, 403);
      }

      const ownerId = String(existing.sellerId || callerUser?.id || auth.uid);
      const subSummary = await computeUserSubscriptionSummary(db, ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        return jsonResponse(
          {
            success: false,
            code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
            error: 'An active subscription package is required for free product replacement.',
          },
          403
        );
      }
      const targetWasActive = subSummary.activeListingIds.includes(existing.id);
      if (!targetWasActive && subSummary.availableSlots <= 0) {
        return jsonResponse(
          {
            success: false,
            code: 'LISTING_LIMIT_REACHED',
            error: `All ${subSummary.maxSlots} active listing slots are currently occupied. Replace an active listing or delete one first.`,
          },
          403
        );
      }

      const cleanTitle = sanitizeWorkerText(rawNew.title, 180);
      const cleanDesc = sanitizeWorkerText(rawNew.description, 5000);
      const cleanDistrict = sanitizeWorkerText(rawNew.district || existing.district, 100);
      const cleanTown = sanitizeWorkerText(rawNew.town ?? existing.town, 120);
      const parsedPrice = Number(rawNew.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        return jsonResponse({ success: false, error: 'Valid replacement product title, price, and district are required.' }, 400);
      }
      if (
        containsDangerousWorkerMarkup(cleanTitle) ||
        containsDangerousWorkerMarkup(cleanDesc) ||
        containsDangerousWorkerMarkup(cleanDistrict) ||
        containsDangerousWorkerMarkup(cleanTown)
      ) {
        return jsonResponse({ success: false, error: 'Invalid characters detected in replacement product.' }, 400);
      }

      let nextImages = Array.isArray(rawNew.images) ? rawNew.images.slice(0, 15) : existing.images || [];
      for (const img of nextImages) {
        if (typeof img !== 'string' || (!img.startsWith('data:') && !isSafeWorkerMediaUrl(img))) {
          return jsonResponse({ success: false, error: 'Invalid replacement image reference.' }, 400);
        }
      }
      if (nextImages.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
        const uploaded = await uploadImagesToR2Binding(nextImages, `rep_${targetListingId}`, env, origin, ownerId);
        if (uploaded.error) return jsonResponse({ success: false, error: uploaded.error }, 400);
        nextImages = uploaded.urls;
      }
      nextImages = canonicalizeWorkerListingImages(nextImages, env, origin);

      // Clean up orphaned R2 images from replaced product
      try {
        const bucket = resolveR2Binding(env);
        const keptSet = new Set(Array.isArray(nextImages) ? nextImages.map(String) : []);
        const oldImgs = Array.isArray(existing.images) ? existing.images : [];
        const orphanKeys: string[] = [];
        for (const oldUrl of oldImgs) {
          if (!keptSet.has(String(oldUrl))) {
            const k = extractR2KeyFromUrl(String(oldUrl || ''), env);
            if (k && isSafeStorageKey(k)) orphanKeys.push(k);
          }
        }
        if (bucket && orphanKeys.length > 0) {
          await bucket.delete(Array.from(new Set(orphanKeys)));
        }
      } catch {}

      const { liveSettings } = await getWorkerSettingsAndPackages(db);
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const now = nowIso();
      const replaced = {
        ...existing,
        categoryId: String(rawNew.categoryId || existing.categoryId || ''),
        categoryName: sanitizeWorkerText(rawNew.categoryName || existing.categoryName, 100),
        subcategory: sanitizeWorkerText(rawNew.subcategory ?? existing.subcategory, 100),
        title: cleanTitle,
        description: cleanDesc,
        price: parsedPrice,
        quantityAvailable: rawNew.quantityAvailable !== undefined ? Number(rawNew.quantityAvailable) : existing.quantityAvailable,
        priceType: rawNew.priceType || existing.priceType || 'negotiable',
        condition: rawNew.condition || existing.condition || 'used_good',
        district: cleanDistrict,
        town: cleanTown,
        images: nextImages,
        attributes: sanitizeWorkerAttributes(rawNew.attributes ?? existing.attributes),
        sellerPhone: sanitizeWorkerText(rawNew.sellerPhone || existing.sellerPhone, 40),
        sellerWhatsapp: sanitizeWorkerText(rawNew.sellerWhatsapp || existing.sellerWhatsapp, 40),
        status: liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active',
        packageId: activeSub.packageId,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        coveredBySubscription: true,
        paymentProvider: 'package_subscription',
        feePaidUgx: 0,
        isFreeListing: false,
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge),
        viewsCount: 0,
        impressionsCount: 0,
        phoneClicksCount: 0,
        whatsappClicksCount: 0,
        inquiriesCount: 0,
        favoritesCount: 0,
        sharesCount: 0,
        createdAt: now,
        updatedAt: now,
        expiresAt: activeSub.expiresAt,
      };

      const ok = await runBatchMutations(db, buildListingMutation(replaced));
      if (ok) {
        await recordSubscriptionActivityInWorker(db, ownerId, 'replaces', activeSub.id);
      }
      const nextSummary = await computeUserSubscriptionSummary(db, ownerId);
      return jsonResponse({ success: ok, listing: replaced, summary: nextSummary }, ok ? 200 : 500);
    }

    if (postAction === 'admin-manage-subscription') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Administrator access required.' }, 403);
      }
      await ensureD1Schema(db);
      const operation = String(body.operation || body.actionType || '').trim().toLowerCase();
      const subscriptionId = String(body.subscriptionId || '').trim();
      const userId = String(body.userId || '').trim();
      const { pkgMap } = await getWorkerSettingsAndPackages(db);
      const now = nowIso();
      const nowMs = Date.now();
      const actorId = callerUser?.id || auth.uid;
      const actorName = callerUser?.name || auth.email || 'Admin';

      if (operation === 'grant') {
        if (!userId || !body.packageId) {
          return jsonResponse({ success: false, error: 'userId and packageId are required to grant a subscription.' }, 400);
        }
        const resolved = resolveWorkerPkgForTier(pkgMap, body.packageId);
        if (!resolved) return jsonResponse({ success: false, error: 'Package must be Bronze, Business Pro Pack, Business Golden, or Diamond.' }, 400);

        let resolvedEmail = String(body.userEmail || '').trim().toLowerCase();
        let resolvedName = String(body.userName || '').trim();
        let resolvedPhone = String(body.userPhone || '').trim();
        if (!resolvedEmail) {
          if (usersDb) {
            const targetUser = await findUserForAuth(usersDb, null, userId, undefined, true).catch(() => null);
            if (targetUser) {
              resolvedEmail = String(targetUser.email || '').trim().toLowerCase();
              resolvedName = resolvedName || String(targetUser.businessName || targetUser.name || '').trim();
              resolvedPhone = resolvedPhone || String(targetUser.phone || '').trim();
            }
          } else {
            const acctBase = String(env.ACCOUNT_WORKER_URL || DEFAULT_ACCOUNT_WORKER_URL).trim().replace(/\/+$/, '');
            const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
            if (acctBase && authHeader) {
              try {
                const uRes = await fetch(`${acctBase}/api/d1?action=user&id=${encodeURIComponent(userId)}`, {
                  headers: { Authorization: authHeader, Accept: 'application/json' },
                });
                const uJson = (await uRes.json().catch(() => null)) as { user?: Record<string, any> } | null;
                if (uJson?.user) {
                  resolvedEmail = String(uJson.user.email || '').trim().toLowerCase();
                  resolvedName = resolvedName || String(uJson.user.businessName || uJson.user.name || '').trim();
                  resolvedPhone = resolvedPhone || String(uJson.user.phone || '').trim();
                }
              } catch {}
            }
          }
        }

        const amountUgx = Math.max(0, Number(body.amountUgx ?? resolved.pkg.feeUgx ?? 0));
        const customDays = Number(body.extendDays ?? body.durationDays ?? body.days ?? 0);
        const customLimit = Number(body.listingLimit || 0);
        const grantRes = await activateOrUpdateSubscriptionInWorker(db, {
          userId,
          userEmail: resolvedEmail,
          userName: resolvedName,
          userPhone: resolvedPhone,
          packageId: resolved.key,
          mode: 'admin_grant',
          paymentReference: String(body.paymentReference || `ADMIN-${Date.now().toString().slice(-6)}`),
          amountUgx,
          actorId,
          actorName,
          actorRole: 'admin',
          provider: 'admin_manual',
          skipPaymentLock: true,
        });
        if (!grantRes.ok || !grantRes.subscription) {
          return jsonResponse({ success: false, error: grantRes.conflictError || 'Failed to grant subscription.' }, 500);
        }
        if (customDays > 0 || customLimit > 0) {
          const patchedExpiresAt = customDays > 0 ? new Date(nowMs + customDays * 86400000).toISOString() : grantRes.subscription.expiresAt;
          const patchedLimit = customLimit > 0 ? customLimit : grantRes.subscription.listingLimit;
          const patchedHistory = Array.isArray(grantRes.subscription.history)
            ? grantRes.subscription.history.map((h: any, idx: number) =>
                idx === 0 ? { ...h, newExpiresAt: patchedExpiresAt, listingLimit: patchedLimit } : h
              )
            : grantRes.subscription.history;
          const patched = {
            ...grantRes.subscription,
            expiresAt: patchedExpiresAt,
            listingLimit: patchedLimit,
            history: patchedHistory,
            updatedAt: nowIso(),
          };
          await runBatchMutations(db, buildPackageSubscriptionMutation(patched));
          return jsonResponse({ success: true, subscription: patched });
        }
        return jsonResponse({ success: true, subscription: grantRes.subscription });
      }

      if (!subscriptionId) {
        return jsonResponse({ success: false, error: 'subscriptionId is required.' }, 400);
      }
      const row = await db.prepare(`SELECT raw_json FROM package_subscriptions WHERE id = ? LIMIT 1`).bind(subscriptionId).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse({ success: false, error: 'Subscription not found.' }, 404);
      const sub = JSON.parse(row.raw_json);
      const mutations: SqlMutation[] = [];
      let auditAction = 'ADMIN_SUBSCRIPTION_UPDATE';
      let auditDetails = '';
      let updatedSub = { ...sub, updatedAt: now };

      if (operation === 'extend') {
        const addDays = Math.max(1, Number(body.extendDays ?? body.days ?? body.durationDays ?? 30));
        const baseMs = Math.max(nowMs, sub.expiresAt ? new Date(sub.expiresAt).getTime() : nowMs);
        const nextExpiresAt = new Date(baseMs + addDays * 86400000).toISOString();
        updatedSub.expiresAt = nextExpiresAt;
        updatedSub.status = 'active';
        updatedSub.history = [
          {
            id: `subhist_${Date.now()}_ext`,
            type: 'admin_extend',
            packageId: updatedSub.packageId,
            packageName: updatedSub.packageName,
            amountUgx: Math.max(0, Number(body.amountUgx || 0)),
            paymentReference: String(body.paymentReference || `ADMIN-EXT-${Date.now().toString().slice(-6)}`),
            provider: 'admin_manual',
            purchasedAt: now,
            previousExpiresAt: sub.expiresAt,
            newExpiresAt: nextExpiresAt,
            listingLimit: updatedSub.listingLimit,
            notes: sanitizeWorkerText(body.notes ?? body.note, 240),
          },
          ...(Array.isArray(sub.history) ? sub.history : []),
        ];
        auditAction = 'ADMIN_EXTENDED_SUBSCRIPTION';
        auditDetails = `Extended ${updatedSub.packageName} by ${addDays} days to ${nextExpiresAt.split('T')[0]}.`;
      } else if (operation === 'change_package') {
        const resolved = resolveWorkerPkgForTier(pkgMap, body.packageId);
        if (!resolved) return jsonResponse({ success: false, error: 'Target package must be one of the 4 eligible tiers.' }, 400);
        const newLimit = Math.max(1, Number(body.listingLimit || resolved.pkg.listingQuantity || 1));
        const priv = { ...getDefaultWorkerPrivilegesForTier(resolved.tier), ...(resolved.pkg.privileges || {}) };
        updatedSub.packageId = resolved.key;
        updatedSub.packageName = resolved.pkg.name;
        updatedSub.listingLimit = newLimit;
        updatedSub.privileges = priv;
        updatedSub.history = [
          {
            id: `subhist_${Date.now()}_chg`,
            type: 'admin_adjustment',
            packageId: resolved.key,
            packageName: resolved.pkg.name,
            amountUgx: 0,
            paymentReference: `ADMIN-PKG-${Date.now().toString().slice(-6)}`,
            provider: 'admin_manual',
            purchasedAt: now,
            previousExpiresAt: sub.expiresAt,
            newExpiresAt: updatedSub.expiresAt,
            listingLimit: newLimit,
            notes: `Switched package from ${sub.packageName} to ${resolved.pkg.name}`,
          },
          ...(Array.isArray(sub.history) ? sub.history : []),
        ];
        auditAction = 'ADMIN_CHANGED_PACKAGE';
        auditDetails = `Changed subscriber package from ${sub.packageName} to ${resolved.pkg.name} (${newLimit} slots).`;
      } else if (operation === 'set_limit' || operation === 'update_limit') {
        const newLimit = Math.max(1, Number(body.listingLimit || 1));
        updatedSub.listingLimit = newLimit;
        auditAction = 'ADMIN_UPDATED_LIMIT';
        auditDetails = `Updated listing slot limit for ${updatedSub.packageName} from ${sub.listingLimit} to ${newLimit}.`;
      } else if (operation === 'set_status') {
        const nextStatus = ['active', 'expired', 'cancelled'].includes(String(body.status || '').toLowerCase())
          ? String(body.status).toLowerCase()
          : 'expired';
        updatedSub.status = nextStatus;
        if (nextStatus === 'active' && new Date(updatedSub.expiresAt).getTime() <= nowMs) {
          updatedSub.expiresAt = new Date(nowMs + 30 * 86400000).toISOString();
        }
        auditAction = `ADMIN_SET_STATUS_${nextStatus.toUpperCase()}`;
        auditDetails = `Set ${updatedSub.packageName} subscription status to ${nextStatus}.`;
      } else {
        return jsonResponse({ success: false, error: 'Unsupported subscription management operation.' }, 400);
      }

      mutations.push(...buildPackageSubscriptionMutation(updatedSub));

      // Sync subscriber listings based on updated status/package/expiry
      const userAds = await db
        .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
        .bind(String(updatedSub.userId || ''))
        .all<{ raw_json: string }>()
        .catch(() => ({ results: [] as { raw_json: string }[] }));
      for (const lr of userAds.results || []) {
        try {
          const ad = JSON.parse(lr.raw_json);
          if (!ad?.id || (!ad.subscriptionId && !ad.coveredBySubscription)) continue;
          if (updatedSub.status !== 'active') {
            if (ad.status === 'active' || ad.status === 'pending_moderation') {
              ad.status = 'expired';
              ad.isFeatured = false;
              ad.isPromoted = false;
              ad.isBannerActive = false;
              ad.updatedAt = now;
              mutations.push(...buildListingMutation(ad));
            }
          } else {
            ad.packageId = updatedSub.packageId;
            ad.subscriptionId = updatedSub.id;
            ad.subscriptionPackageId = updatedSub.packageId;
            ad.expiresAt = updatedSub.expiresAt;
            if (ad.status === 'active' || ad.status === 'pending_moderation') {
              ad.isPromoted = Boolean(updatedSub.privileges?.priorityPlacement ?? true);
              ad.isFeatured = Boolean(updatedSub.privileges?.featuredBadge);
            }
            ad.updatedAt = now;
            mutations.push(...buildListingMutation(ad));
          }
        } catch {}
      }

      mutations.push(
        ...buildSubscriptionAuditLogMutation({
          id: `sublog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          subscriptionId: updatedSub.id,
          userId: updatedSub.userId,
          userName: updatedSub.userName || '',
          actorId,
          actorName,
          actorRole: 'admin',
          action: auditAction,
          packageId: updatedSub.packageId,
          packageName: updatedSub.packageName,
          details: auditDetails,
          timestamp: now,
        })
      );

      const ok = await runBatchMutations(db, mutations);
      return jsonResponse({ success: ok, subscription: updatedSub }, ok ? 200 : 500);
    }

    if (postAction === 'purge-expired' || postAction === 'purge') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
      }
      const bucket = resolveR2Binding(env);
      const purgedCount = await purgeExpiredListingsInWorker(db, bucket, env);
      return jsonResponse({ success: true, purgedCount, purgedDb: purgedCount });
    }

    if (postAction === 'send-message') {
      if (
        !callerIsAdmin &&
        (callerUser?.accountStatus === 'suspended' ||
          callerUser?.accountStatus === 'banned' ||
          callerUser?.permissions?.canMessage === false)
      ) {
        return jsonResponse({ success: false, error: 'Messaging is currently disabled for your account.' }, 403);
      }
      const rl = await enforceWorkerRateLimit(db, `msg:${auth.uid}`, 60, 60);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Message rate limit exceeded. Please slow down.' }, 429);
      }
      const conversationId = String(body.conversationId || body.id || '').trim().slice(0, 128);
      const text = sanitizeWorkerText(body.text, 2000);
      if (!conversationId || !text) {
        return jsonResponse({ success: false, error: 'conversationId and text are required.' }, 400);
      }
      if (containsDangerousWorkerMarkup(text)) {
        return jsonResponse({ success: false, error: 'Invalid characters or markup detected in message.' }, 400);
      }
      await ensureD1Schema(db);
      const row = await db
        .prepare(`SELECT raw_json FROM conversations WHERE id = ? LIMIT 1`)
        .bind(conversationId)
        .first<{ raw_json: string }>();
      let existing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try { existing = JSON.parse(row.raw_json); } catch {}
      }

      const senderId = callerUser?.id || auth.uid;
      const senderName = String(callerUser?.businessName || callerUser?.name || body.senderName || 'User').trim() || 'User';
      const now = nowIso();
      const msgId = String(body.messageId || body.clientMessageId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();
      const newMsg = {
        id: msgId,
        senderId,
        senderName,
        text,
        timestamp: now,
      };

      let targetConv: Record<string, any>;
      if (existing?.id) {
        const isParticipant =
          callerIsAdmin ||
          isOwnerOfRecord(auth, callerUser, String(existing.buyerId || '')) ||
          isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''));
        if (!isParticipant) {
          return jsonResponse({ success: false, error: 'Access denied to this conversation.' }, 403);
        }
        const mergedMessages = mergeConversationMessages(existing.messages, [newMsg]);
        targetConv = {
          ...existing,
          updatedAt: now,
          messages: mergedMessages,
        };
      } else {
        const listingId = String(body.listingId || '').trim();
        let listingTitle = String(body.listingTitle || 'Listing Inquiry').trim() || 'Listing Inquiry';
        let listingPrice = Number(body.listingPrice || 0);
        let sellerId = String(body.sellerId || '').trim();
        let sellerName = String(body.sellerName || 'Seller').trim() || 'Seller';
        if (listingId) {
          const lRow = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(listingId).first<{ raw_json: string }>().catch(() => null);
          if (lRow?.raw_json) {
            try {
              const lObj = JSON.parse(lRow.raw_json);
              if (lObj?.title) listingTitle = String(lObj.title);
              if (typeof lObj?.price === 'number') listingPrice = Number(lObj.price);
              if (lObj?.sellerId) sellerId = String(lObj.sellerId);
              if (lObj?.sellerName) sellerName = String(lObj.sellerName);
            } catch {}
          }
        }
        const buyerId = String(body.buyerId || senderId).trim() || senderId;
        const buyerName = String(body.buyerName || senderName).trim() || senderName;
        const isParticipant =
          callerIsAdmin ||
          isOwnerOfRecord(auth, callerUser, buyerId) ||
          isOwnerOfRecord(auth, callerUser, sellerId);
        if (!isParticipant) {
          return jsonResponse({ success: false, error: 'Access denied to create this conversation.' }, 403);
        }
        targetConv = {
          id: conversationId,
          listingId,
          listingTitle,
          listingPrice,
          buyerId,
          buyerName,
          sellerId: sellerId || 'seller',
          sellerName,
          participants: [buyerId, sellerId || 'seller'],
          updatedAt: now,
          messages: [newMsg],
        };
      }

      const ok = await runBatchMutations(db, buildConversationMutation(targetConv));
      return jsonResponse({ success: ok, configured: true, conversation: targetConv, message: newMsg }, ok ? 200 : 503);
    }

    if (postAction === 'push-item') {
      const type = String(body.type || '').toLowerCase();
      const data = body.data;
      if (!data) return jsonResponse({ success: false, error: 'data is required' }, 400);
      let ok = false;
      if (type === 'category' && data.id) {
        if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
        ok = await runBatchMutations(db, buildCategoryMutation(data));
      } else if (type === 'settings') {
        if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
        ok = await runBatchMutations(db, buildSettingsMutation(data, 'platform'));
      } else if (type === 'user' && data.id) {
        if (!usersDb || !usersDbDedicated) {
          return proxyToAccountWorker(request, env, 'push-item', body);
        }
        const targetId = String(data.id);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, targetId)) {
          return jsonResponse({ success: false, error: 'Access denied to modify another user account.' }, 403);
        }
        const existing = await findUserForAuth(usersDb, auth, targetId, data.email, callerIsAdmin);
        if (!callerIsAdmin && (existing?.accountStatus === 'suspended' || existing?.accountStatus === 'banned')) {
          return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot modify profile settings.' }, 403);
        }
        if (!callerIsAdmin) {
          const forbiddenSelfKeys = [
            'role',
            'isVerified',
            'verificationStatus',
            'verificationNote',
            'accountStatus',
            'suspensionReason',
            'canAppeal',
            'appealStatus',
            'appealMessage',
            'appealSubmittedAt',
            'appealDecisionNote',
            'appealReviewedAt',
            'permissions',
            'tokensValidAfterSec',
            'avatarR2Key',
            'nationalIdR2Key',
            'allowDocumentUpdate',
            'accountType',
            'referredBy',
            'referred_by',
            'ambassadorSuspended',
            'ambassador_suspended',
            'ambassadorBalance',
            'ambassadorPendingBalance',
            'ambassadorTotalEarned',
          ];
          const attemptedForbidden = forbiddenSelfKeys.find(
            (k) => data[k] !== undefined && JSON.stringify(data[k]) !== JSON.stringify(existing?.[k])
          );
          if (attemptedForbidden) {
            return jsonResponse({ success: false, error: `Forbidden profile field modification: ${attemptedForbidden}` }, 403);
          }
        }
        const nextName = sanitizeWorkerText(data.name, 120);
        const nextOwnerName = sanitizeWorkerText(data.ownerFullName, 120);
        const nextBusinessName = sanitizeWorkerText(data.businessName, 150);
        const nextLocationDetails = sanitizeWorkerText(data.locationDetails, 200);
        if (
          containsDangerousWorkerMarkup(nextName) ||
          containsDangerousWorkerMarkup(nextOwnerName) ||
          containsDangerousWorkerMarkup(nextBusinessName) ||
          containsDangerousWorkerMarkup(nextLocationDetails)
        ) {
          return jsonResponse({ success: false, error: 'Invalid characters or markup detected in profile fields.' }, 400);
        }
        const rawPushAvatar = typeof data.avatarUrl === 'string' ? data.avatarUrl.trim() : '';
        const safePushAvatar = rawPushAvatar && isSafeWorkerMediaUrl(rawPushAvatar) ? rawPushAvatar : (existing?.avatarUrl || '');
        const merged = callerIsAdmin
          ? data
          : {
              ...(existing || {}),
              id: existing?.id || auth.uid,
              email: existing?.email || auth.email || '',
              name: nextName || existing?.name || '',
              ownerFullName: nextOwnerName || existing?.ownerFullName || '',
              phone: sanitizeWorkerText(data.phone, 50) || existing?.phone || '',
              whatsapp: sanitizeWorkerText(data.whatsapp, 50) || existing?.whatsapp || '',
              region: sanitizeWorkerText(data.region, 80) || existing?.region || '',
              district: sanitizeWorkerText(data.district, 100) || existing?.district || '',
              locationDetails: nextLocationDetails || existing?.locationDetails || '',
              businessName: existing?.accountType === 'business' ? (nextBusinessName || existing?.businessName || '') : '',
              avatarUrl: safePushAvatar,
              role: isAdminToken(auth, env) ? 'admin' : (existing?.role || 'seller'),
              accountType: existing?.accountType || 'regular',
              isVerified: existing ? Boolean(existing.isVerified) : false,
              verificationStatus: existing?.verificationStatus || 'unsubmitted',
              accountStatus: existing?.accountStatus || 'active',
              permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
              nationalIdUrl: existing?.nationalIdUrl || '',
              documentsSubmittedAt: existing?.documentsSubmittedAt || '',
              referredBy: existing?.referredBy,
              ambassadorSuspended: existing?.ambassadorSuspended,
            };
        ok = await runUserBatchMutations(usersDb, usersDbDedicated, buildUserMutation(merged));
      } else if (type === 'wanted_request' && data.id) {
        if (
          !callerIsAdmin &&
          (callerUser?.accountStatus === 'suspended' ||
            callerUser?.accountStatus === 'banned' ||
            callerUser?.permissions?.canPostWanted === false)
        ) {
          return jsonResponse({ success: false, error: 'Account cannot post wanted requests right now.' }, 403);
        }
        await ensureD1Schema(db);
        const existingWantedRow = await db
          .prepare(`SELECT buyer_id, raw_json FROM wanted_requests WHERE id = ? LIMIT 1`)
          .bind(String(data.id))
          .first<{ buyer_id: string; raw_json: string }>()
          .catch(() => null);
        if (existingWantedRow && !callerIsAdmin) {
          let existingBuyerId = String(existingWantedRow.buyer_id || '');
          if (existingWantedRow.raw_json) {
            try {
              const parsed = JSON.parse(existingWantedRow.raw_json);
              if (parsed?.buyerId) existingBuyerId = String(parsed.buyerId);
            } catch {}
          }
          if (!isOwnerOfRecord(auth, callerUser, existingBuyerId)) {
            return jsonResponse({ success: false, error: 'Access denied to modify another buyer wanted request.' }, 403);
          }
        }
        const wTitle = sanitizeWorkerText(data.title, 180);
        const wDesc = sanitizeWorkerText(data.description, 2000);
        if (!wTitle || containsDangerousWorkerMarkup(wTitle) || containsDangerousWorkerMarkup(wDesc)) {
          return jsonResponse({ success: false, error: 'Valid wanted request title and safe text are required.' }, 400);
        }
        const w = {
          ...data,
          title: wTitle,
          description: wDesc,
          district: sanitizeWorkerText(data.district, 100),
          buyerName: sanitizeWorkerText(data.buyerName || callerUser?.name || auth.name, 120),
          buyerId: callerIsAdmin ? String(data.buyerId || callerUser?.id || auth.uid) : (callerUser?.id || auth.uid),
        };
        ok = await runBatchMutations(db, buildWantedMutation(w));
      } else if (type === 'report' && data.id) {
        if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.accountStatus === 'banned')) {
          return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot submit reports.' }, 403);
        }
        await ensureD1Schema(db);
        const existingReportRow = await db
          .prepare(`SELECT reporter_id, raw_json FROM reports WHERE id = ? LIMIT 1`)
          .bind(String(data.id))
          .first<{ reporter_id: string; raw_json: string }>()
          .catch(() => null);
        if (existingReportRow && !callerIsAdmin) {
          let existingReporterId = String(existingReportRow.reporter_id || '');
          if (existingReportRow.raw_json) {
            try {
              const parsed = JSON.parse(existingReportRow.raw_json);
              if (parsed?.reporterId) existingReporterId = String(parsed.reporterId);
            } catch {}
          }
          if (!isOwnerOfRecord(auth, callerUser, existingReporterId)) {
            return jsonResponse({ success: false, error: 'Access denied to modify another user report.' }, 403);
          }
        }
        const repReason = sanitizeWorkerText(data.reason, 120) || 'other';
        const repDetails = sanitizeWorkerText(data.details, 1500);
        if (containsDangerousWorkerMarkup(repReason) || containsDangerousWorkerMarkup(repDetails)) {
          return jsonResponse({ success: false, error: 'Invalid characters detected in report.' }, 400);
        }
        const rep = {
          ...data,
          reason: repReason,
          details: repDetails,
          reporterName: sanitizeWorkerText(data.reporterName || callerUser?.name || auth.name, 120),
          reporterId: callerUser?.id || auth.uid,
        };
        ok = await runBatchMutations(db, buildReportMutation(rep));
      } else if (type === 'conversation' && data.id) {
        if (
          !callerIsAdmin &&
          (callerUser?.accountStatus === 'suspended' ||
            callerUser?.accountStatus === 'banned' ||
            callerUser?.permissions?.canMessage === false)
        ) {
          return jsonResponse({ success: false, error: 'Messaging is currently disabled for your account.' }, 403);
        }
        await ensureD1Schema(db);
        const existingRow = await db
          .prepare(`SELECT raw_json FROM conversations WHERE id = ? LIMIT 1`)
          .bind(String(data.id))
          .first<{ raw_json: string }>()
          .catch(() => null);
        let mergedConv = data;
        if (existingRow?.raw_json) {
          let prevConv: Record<string, any> | null = null;
          try {
            prevConv = JSON.parse(existingRow.raw_json);
          } catch {}
          if (prevConv?.id) {
            const isExistingParticipant =
              callerIsAdmin ||
              isOwnerOfRecord(auth, callerUser, String(prevConv.buyerId || '')) ||
              isOwnerOfRecord(auth, callerUser, String(prevConv.sellerId || ''));
            if (!isExistingParticipant) {
              return jsonResponse({ success: false, error: 'Access denied to this conversation.' }, 403);
            }
            mergedConv = {
              ...prevConv,
              ...data,
              buyerId: prevConv.buyerId,
              sellerId: prevConv.sellerId,
              listingId: prevConv.listingId,
              participants: prevConv.participants || [prevConv.buyerId, prevConv.sellerId],
              messages: mergeConversationMessages(prevConv.messages, data.messages),
            };
          }
        } else {
          const isParticipant =
            callerIsAdmin ||
            isOwnerOfRecord(auth, callerUser, String(data.buyerId || '')) ||
            isOwnerOfRecord(auth, callerUser, String(data.sellerId || ''));
          if (!isParticipant) {
            return jsonResponse({ success: false, error: 'Access denied to this conversation.' }, 403);
          }
        }
        ok = await runBatchMutations(db, buildConversationMutation(mergedConv));
      } else if (type === 'payment' && data.id) {
        await ensureD1Schema(db);
        const existingPayRow = await db
          .prepare(`SELECT seller_id FROM payments WHERE id = ? LIMIT 1`)
          .bind(String(data.id))
          .first<{ seller_id: string }>()
          .catch(() => null);
        if (existingPayRow?.seller_id && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, existingPayRow.seller_id)) {
          return jsonResponse({ success: false, error: 'Payment record belongs to another seller.' }, 403);
        }
        if (!callerIsAdmin) {
          const paymentKind = String(data.type || data.paymentType || '').trim().toLowerCase();
          const packageId = String(data.packageId || '').trim();
          if (!packageId || !paymentKind) {
            return jsonResponse({ success: false, error: 'A valid package and payment type are required for server-side payment verification.' }, 400);
          }
          const authoritativeFee = await resolveAuthoritativeFeeUgx(
            db,
            packageId,
            paymentKind,
            Number(data.amountUgx || 0),
            false
          );
          if (!Number.isFinite(authoritativeFee) || authoritativeFee <= 0) {
            return jsonResponse({ success: false, error: 'Unable to determine the required package fee on the server.' }, 400);
          }
          const payCheck = await verifyJjumaPaymentServerSide(db, env, {
            identifiers: [String(data.transactionId || ''), String(data.id || ''), String(data.reference || '')],
            expectedMinAmountUgx: authoritativeFee,
            targetListingId: data.listingId ? String(data.listingId) : undefined,
            sellerId: callerUser?.id || auth.uid,
            authUid: auth.uid,
          });
          if (!payCheck.verified) {
            return jsonResponse({ success: false, error: payCheck.error || 'Payment could not be verified.' }, payCheck.replayed ? 409 : 402);
          }
          const p = {
            ...data,
            sellerId: callerUser?.id || auth.uid,
            amountUgx: payCheck.amountUgx,
            status: 'successful',
            reference: payCheck.reference,
          };
          ok = await runBatchMutations(db, buildPaymentMutation(p));
          if (ok && Number(p.amountUgx || 0) > 0) {
            await recordAmbassadorCommissionInWorker(db, usersDb, {
              buyerUser: callerUser,
              buyerId: String(p.sellerId),
              buyerName: String(p.sellerName || callerUser?.name || 'Seller'),
              paymentId: String(p.id),
              packageId: String(p.packageId || 'standard'),
              packageName: String(p.packageName || 'Package'),
              amountUgx: Number(p.amountUgx),
            });
          }
        } else {
          ok = await runBatchMutations(db, buildPaymentMutation(data));
          if (ok && data.status === 'successful' && Number(data.amountUgx || 0) > 0 && data.sellerId) {
            await recordAmbassadorCommissionInWorker(db, usersDb, {
              buyerUser: String(data.sellerId) === callerUser?.id ? callerUser : null,
              buyerId: String(data.sellerId),
              buyerName: String(data.sellerName || 'Seller'),
              paymentId: String(data.id),
              packageId: String(data.packageId || 'standard'),
              packageName: String(data.packageName || 'Package'),
              amountUgx: Number(data.amountUgx),
            });
          }
        }
      }
      return jsonResponse({ success: true, synced: ok, configured: true });
    }

    if (postAction === 'update-wanted') {
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['active', 'fulfilled', 'closed'].includes(status)) {
        return jsonResponse({ success: false, error: 'Valid id and status required' }, 400);
      }
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM wanted_requests WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          existing = JSON.parse(row.raw_json);
        } catch {}
      }
      if (!existing) return jsonResponse({ success: false, configured: true, error: 'Wanted request not found' }, 404);
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.buyerId || ''))) {
        return jsonResponse({ success: false, error: 'Access denied' }, 403);
      }
      if (
        !callerIsAdmin &&
        (callerUser?.accountStatus === 'suspended' ||
          callerUser?.accountStatus === 'banned' ||
          callerUser?.permissions?.canPostWanted === false)
      ) {
        return jsonResponse({ success: false, error: 'Account cannot modify wanted requests right now.' }, 403);
      }
      const updated = { ...existing, status, updatedAt: nowIso() };
      const ok = await runBatchMutations(db, buildWantedMutation(updated));
      return jsonResponse({ success: ok, configured: true, wantedRequest: updated }, ok ? 200 : 503);
    }

    if (postAction === 'update-report') {
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['pending', 'dismissed', 'action_taken', 'resolved'].includes(status)) {
        return jsonResponse({ success: false, error: 'Valid id and status required' }, 400);
      }
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM reports WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let existing: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          existing = JSON.parse(row.raw_json);
        } catch {}
      }
      if (!existing) return jsonResponse({ success: false, configured: true, error: 'Report not found' }, 404);
      const updated = { ...existing, status };
      const ok = await runBatchMutations(db, buildReportMutation(updated));
      return jsonResponse({ success: ok, configured: true, report: updated }, ok ? 200 : 503);
    }

    if (postAction === 'admin-passcode-verify') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcode-verify', body);
      }
      await ensureUsersD1Schema(usersDb, true);
      const rl = await enforceWorkerRateLimit(usersDb, `admpass:${auth.uid}:${clientIp}`, 5, 300);
      if (!rl.allowed) {
        return workerJsonResponse(
          request,
          env,
          {
            success: false,
            code: 'RATE_LIMITED',
            retryAfterSec: rl.retryAfterSec,
            error: `Too many incorrect passcode attempts. Please wait ${rl.retryAfterSec} seconds before trying again.`,
          },
          429,
          'POST, OPTIONS'
        );
      }
      const candidate = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!candidate || candidate.length > 128) {
        return jsonResponse({ success: false, error: 'Passcode is required.' }, 400);
      }
      const envPasscode = String(env.ADMIN_PANEL_PASSCODE || '').trim();
      const list = await apReadPasscodesFromDb(usersDb);
      let matchedId: string | null = null;
      let matched = false;
      if (envPasscode && (await apConstTimeEqualStrings(candidate, envPasscode))) {
        matched = true;
      } else {
        for (const rec of list) {
          if (!rec.isActive) continue;
          if (await apVerifyPasscodeHash(candidate, rec.passcodeHash)) {
            matched = true;
            matchedId = rec.id;
            break;
          }
        }
      }
      if (!matched) {
        return jsonResponse({ success: false, code: 'INVALID_PASSCODE', error: 'Incorrect admin passcode. Please try again.' }, 403);
      }
      if (matchedId) {
        const now = nowIso();
        await usersDb
          .prepare(`UPDATE admin_passcodes SET last_used_at = ?, updated_at = ? WHERE id = ?`)
          .bind(now, now, matchedId)
          .run()
          .catch(() => {});
      }
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      const issued = await apSignUnlockToken(auth, hmacSecret);
      return jsonResponse({
        success: true,
        configured: true,
        unlockToken: issued.unlockToken,
        expiresAt: issued.expiresAt,
      });
    }

    if (postAction === 'admin-passcode-create') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcode-create', body);
      }
      await ensureUsersD1Schema(usersDb, true);
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const existingList = await apReadPasscodesFromDb(usersDb);
      const isBootstrap = existingList.length === 0 && !envPasscodeConfigured;
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      if (!isBootstrap) {
        const unlocked = await apVerifyUnlockToken(request, auth, callerIsAdmin, hmacSecret);
        if (!unlocked) {
          return jsonResponse({
            success: false,
            code: 'PASSCODE_REQUIRED',
            error: 'Unlock the Admin Console with an active passcode before creating additional passcodes.',
          }, 403);
        }
      }
      const label = sanitizeWorkerText(body.label || 'Primary Admin Passcode', 60);
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!label || containsDangerousWorkerMarkup(label)) {
        return jsonResponse({ success: false, error: 'Valid passcode label (1-60 characters) is required.' }, 400);
      }
      if (passcode.length < 4 || passcode.length > 128) {
        return jsonResponse({ success: false, error: 'Passcode must be between 4 and 128 characters.' }, 400);
      }
      const { passcodeHash, salt } = await apHashPasscode(passcode);
      const id = `apc_${Date.now()}_${apBytesToHex(crypto.getRandomValues(new Uint8Array(4)))}`;
      const now = nowIso();
      const ins = await usersDb
        .prepare(
          `INSERT INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
           VALUES (?, ?, ?, ?, 1, ?, ?, '', ?)`
        )
        .bind(id, label, passcodeHash, salt, now, now, auth.email)
        .run();
      if (!ins.success) {
        return jsonResponse({ success: false, error: 'Failed to store admin passcode in Private D1.' }, 502);
      }
      const safeRecord = {
        id,
        label,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        createdBy: auth.email,
      };
      const issued = isBootstrap ? await apSignUnlockToken(auth, hmacSecret) : null;
      return jsonResponse(
        {
          success: true,
          configured: true,
          passcode: safeRecord,
          ...(issued ? { unlockToken: issued.unlockToken, expiresAt: issued.expiresAt } : {}),
        },
        201
      );
    }

    if (postAction === 'admin-passcode-toggle') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcode-toggle', body);
      }
      await ensureUsersD1Schema(usersDb, true);
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      const unlocked = await apVerifyUnlockToken(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' }, 403);
      }
      const id = String(body.id || '').trim();
      if (!id || typeof body.isActive !== 'boolean') {
        return jsonResponse({ success: false, error: 'Valid passcode id and isActive flag are required.' }, 400);
      }
      const list = await apReadPasscodesFromDb(usersDb);
      const target = list.find((p) => p.id === id);
      if (!target) {
        return jsonResponse({ success: false, error: 'Passcode not found.' }, 404);
      }
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const activeCount = list.filter((p) => p.isActive).length;
      if (!body.isActive && target.isActive && activeCount <= 1 && !envPasscodeConfigured) {
        return jsonResponse({
          success: false,
          error: 'Cannot disable the only active passcode. Create another passcode first or delete this one.',
        }, 400);
      }
      const now = nowIso();
      const upd = await usersDb
        .prepare(`UPDATE admin_passcodes SET is_active = ?, updated_at = ? WHERE id = ?`)
        .bind(body.isActive ? 1 : 0, now, id)
        .run();
      if (!upd.success) {
        return jsonResponse({ success: false, error: 'Failed to update passcode in Private D1.' }, 502);
      }
      const { passcodeHash: _h, salt: _s, ...safe } = target;
      return jsonResponse({ success: true, configured: true, passcode: { ...safe, isActive: body.isActive, updatedAt: now } });
    }

    if (postAction === 'admin-passcode-delete') {
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      if (!usersDb || !usersDbDedicated) {
        return proxyToAccountWorker(request, env, 'admin-passcode-delete', body);
      }
      await ensureUsersD1Schema(usersDb, true);
      const hmacSecret = await apResolveHmacSecret(usersDb, env);
      const unlocked = await apVerifyUnlockToken(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' }, 403);
      }
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) {
        return jsonResponse({ success: false, error: 'Passcode id is required.' }, 400);
      }
      const del = await usersDb.prepare(`DELETE FROM admin_passcodes WHERE id = ?`).bind(id).run();
      if (!del.success) {
        return jsonResponse({ success: false, error: 'Failed to delete passcode from Private D1.' }, 502);
      }
      return jsonResponse({ success: true, configured: true, deletedId: id });
    }

    if (postAction === 'submit-appeal') {
      return proxyToAccountWorker(request, env, 'submit-appeal', body);
    }

    if (postAction === 'cleanup-public-d1-private-tables') {
      if (!auth || !callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      }
      const existingRes = await db
        .prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_passcodes','admin_security_meta','audit_logs','privacy_requests','users')`
        )
        .all<{ name: string }>()
        .catch(() => ({ results: [] as { name: string }[] }));
      const present = new Set((existingRes.results || []).map((r) => String(r.name || '')));
      let migratedAuditLogs = 0;
      let migratedAdminPasscodes = 0;
      let migratedUsers = 0;
      let migratedPrivacyRequests = 0;
      if (usersDb && usersDbDedicated) {
        await ensureUsersD1Schema(usersDb, true).catch(() => false);
        if (present.has('admin_security_meta')) {
          const metaRes = await db
            .prepare(`SELECT meta_key, meta_value, updated_at FROM admin_security_meta`)
            .all<{ meta_key: string; meta_value: string; updated_at: string }>()
            .catch(() => ({ results: [] as { meta_key: string; meta_value: string; updated_at: string }[] }));
          for (const m of metaRes.results || []) {
            if (m?.meta_key && m?.meta_value) {
              await usersDb
                .prepare(`INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES (?, ?, ?)`)
                .bind(String(m.meta_key), String(m.meta_value), String(m.updated_at || nowIso()))
                .run()
                .catch(() => {});
            }
          }
        }
        if (present.has('admin_passcodes')) {
          const passRes = await db
            .prepare(
              `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by FROM admin_passcodes`
            )
            .all<any>()
            .catch(() => ({ results: [] as any[] }));
          for (const p of passRes.results || []) {
            if (p?.id && p?.passcode_hash && p?.salt) {
              const ins = await usersDb
                .prepare(
                  `INSERT OR IGNORE INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(
                  String(p.id),
                  String(p.label || ''),
                  String(p.passcode_hash),
                  String(p.salt),
                  Number(p.is_active) ? 1 : 0,
                  String(p.created_at || nowIso()),
                  String(p.updated_at || nowIso()),
                  String(p.last_used_at || ''),
                  String(p.created_by || '')
                )
                .run()
                .catch(() => ({ success: false }));
              if (ins.success) migratedAdminPasscodes++;
            }
          }
        }
        if (present.has('users')) {
          const uRes = await db.prepare(`SELECT raw_json FROM users`).all<{ raw_json: string }>().catch(() => ({ results: [] }));
          for (const r of uRes.results || []) {
            try {
              const u = JSON.parse(r.raw_json);
              if (u?.id) {
                await runUserBatchMutations(usersDb, true, buildUserMutation(u));
                migratedUsers++;
              }
            } catch {}
          }
        }
        if (present.has('privacy_requests')) {
          const pRes = await db.prepare(`SELECT raw_json FROM privacy_requests`).all<{ raw_json: string }>().catch(() => ({ results: [] }));
          for (const r of pRes.results || []) {
            try {
              const p = JSON.parse(r.raw_json);
              if (p?.id) {
                await runUserBatchMutations(usersDb, true, buildPrivacyRequestMutation(p));
                migratedPrivacyRequests++;
              }
            } catch {}
          }
        }
      }
      if (present.has('audit_logs')) {
        const logsRes = await db.prepare(`SELECT raw_json FROM audit_logs`).all<{ raw_json: string }>().catch(() => ({ results: [] }));
        for (const r of logsRes.results || []) {
          try {
            const log = JSON.parse(r.raw_json);
            if (log?.id) {
              if (usersDb && usersDbDedicated) {
                await runUserBatchMutations(usersDb, true, buildAuditLogMutation(log));
              } else {
                await forwardAuditLogToAccountWorker(request, env, log);
              }
              migratedAuditLogs++;
            }
          } catch {}
        }
      }
      const droppedTables: string[] = [];
      for (const tbl of LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1) {
        if (!present.has(tbl)) continue;
        await db.prepare(`DROP TABLE IF EXISTS ${tbl}`).run().catch(() => {});
        droppedTables.push(tbl);
      }
      await db.prepare(`DROP INDEX IF EXISTS idx_users_email`).run().catch(() => {});
      await db.prepare(`DROP INDEX IF EXISTS idx_privacy_user`).run().catch(() => {});
      await db.prepare(`DROP INDEX IF EXISTS idx_audit_timestamp`).run().catch(() => {});
      await db.prepare(`DROP INDEX IF EXISTS idx_admin_passcodes_active`).run().catch(() => {});
      return jsonResponse({
        success: true,
        configured: true,
        migratedAuditLogs,
        migratedAdminPasscodes,
        migratedUsers,
        migratedPrivacyRequests,
        droppedTables,
      });
    }

    if (postAction === 'ambassador-sync-referral') {
      await ensureD1Schema(db);
      const userId = callerUser?.id || auth.uid;
      if (callerUser?.referredBy) {
        await ensureAmbassadorReferralInWorker(db, usersDb, callerUser);
      }
      const row = await db
        .prepare(`SELECT raw_json FROM ambassador_referrals WHERE referred_user_id = ? LIMIT 1`)
        .bind(userId)
        .first<{ raw_json: string }>()
        .catch(() => null);
      return jsonResponse({
        success: true,
        referred: Boolean(row?.raw_json),
      });
    }

    if (postAction === 'ambassador-payout-quote') {
      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = toJjumaPayoutNetwork(body.network);
      const freshAccountCaller = !usersDbDedicated ? await fetchCallerFromAccountWorker(request, env) : null;
      const profilePhoneRaw = String(freshAccountCaller?.phone || callerUser?.phone || '');
      const userPhone = normalizeUgandaPhone(profilePhoneRaw);
      const networksRes = await fetchJjumaMobileNetworksInWorker(env);
      let quoteRes: any = null;
      if (amountUgx > 0 && userPhone.replace(/\D/g, '').length >= 9) {
        quoteRes = await fetchJjumaPayoutQuoteInWorker(env, {
          amount: amountUgx,
          network,
          phone: userPhone,
          name: String(freshAccountCaller?.name || callerUser?.name || auth.name || 'Kumpi Ambassador'),
        });
      }
      return jsonResponse({
        success: true,
        configured: Boolean(getJjumaPayoutSecretKey(env)),
        supportedNetworks: networksRes.ok ? networksRes.networks : ['MTN', 'AIRTEL'],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : undefined,
      });
    }

    if (postAction === 'ambassador-withdraw') {
      // Wallet access is protected by verify-wallet-pin. Withdrawals require an authenticated session
      // but deliberately do not prompt for the Wallet PIN a second time.
      await ensureD1Schema(db);
      const freshAccountCaller = !usersDbDedicated ? await fetchCallerFromAccountWorker(request, env) : null;
      const activeCaller = freshAccountCaller || callerUser;
      const userId = activeCaller?.id || auth.uid;
      const rl = await enforceWorkerRateLimit(db, `amb_with:${userId}`, 5, 300);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many withdrawal attempts. Please wait a few minutes.' }, 429);
      }

      const { liveSettings } = await getWorkerSettingsAndPackages(db);
      if (liveSettings?.ambassadorProgramEnabled === false) {
        return jsonResponse({ success: false, error: 'The Ambassador Program is currently disabled by administrator.' }, 403);
      }
      if (activeCaller?.accountStatus === 'suspended' || activeCaller?.accountStatus === 'banned') {
        return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot request withdrawals.' }, 403);
      }
      const suspended = await isAmbassadorSuspendedInWorker(db, usersDb, userId);
      if (suspended) {
        return jsonResponse({ success: false, error: 'Your ambassador account has been suspended by an administrator.' }, 403);
      }

      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = body.network === 'airtel_money' ? 'airtel_money' : 'mtn_momo';
      const userPhone = normalizeUgandaPhone(String(activeCaller?.phone || ''));
      const userPhoneDigits = userPhone.replace(/\D/g, '');
      if (!userPhone || userPhoneDigits.length < 9) {
        return jsonResponse({ success: false, code: 'REGISTERED_PHONE_REQUIRED', error: 'Add a valid registered phone number to your Kumpi account before requesting a withdrawal.' }, 400);
      }
      const requestedWithdrawalPhone = String(body.userPhone || body.phone || '').trim();
      if (requestedWithdrawalPhone) {
        const reqDigits = normalizeUgandaPhone(requestedWithdrawalPhone).replace(/\D/g, '');
        if (!reqDigits || reqDigits.slice(-9) !== userPhoneDigits.slice(-9)) {
          return jsonResponse({
            success: false,
            code: 'WITHDRAWAL_PHONE_MISMATCH',
            error: 'Withdrawal phone number must match your registered profile phone number and cannot be edited on the withdrawal page.',
          }, 400);
        }
      }

      const minWithdrawal = Math.max(500, Number(liveSettings?.ambassadorMinWithdrawalUgx ?? 10000));
      const withdrawalFeeUgx = Math.max(0, Number(liveSettings?.ambassadorWithdrawalFeeUgx ?? 500));
      if (!Number.isFinite(amountUgx) || amountUgx < minWithdrawal) {
        return jsonResponse({
          success: false,
          error: `Minimum withdrawal amount is UGX ${minWithdrawal.toLocaleString()}.`,
        }, 400);
      }
      if (amountUgx <= withdrawalFeeUgx) {
        return jsonResponse({
          success: false,
          error: `Withdrawal amount must exceed the UGX ${withdrawalFeeUgx.toLocaleString()} transaction fee.`,
        }, 400);
      }

      const existingPending = await db
        .prepare(`SELECT id FROM ambassador_withdrawals WHERE user_id = ? AND status IN ('pending', 'approved', 'processing') LIMIT 1`)
        .bind(userId)
        .first<{ id: string }>()
        .catch(() => null);
      if (existingPending?.id) {
        return jsonResponse({
          success: false,
          error: 'You already have a withdrawal request being processed. Please wait for it to finish.',
        }, 409);
      }

      const withdrawalId = `amb_with_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const idempotencyKey = sanitizeJjumaIdempotencyKey(body.idempotencyKey, withdrawalId);
      const dupRef = await db
        .prepare(`SELECT id FROM ambassador_withdrawals WHERE transaction_ref = ? LIMIT 1`)
        .bind(idempotencyKey)
        .first<{ id: string }>()
        .catch(() => null);
      if (dupRef?.id) {
        return jsonResponse({
          success: false,
          error: 'Duplicate withdrawal request detected.',
        }, 409);
      }

      const dash = await computeAmbassadorDashboardInWorker(db, usersDb, env, userId);
      if (amountUgx > dash.stats.availableBalanceUgx) {
        return jsonResponse({
          success: false,
          error: `Insufficient available balance. Available: UGX ${dash.stats.availableBalanceUgx.toLocaleString()}.`,
        }, 400);
      }

      const now = nowIso();
      const netAmountUgx = Math.max(0, amountUgx - withdrawalFeeUgx);
      const userName = sanitizeWorkerText(callerUser?.name || auth.name || 'Ambassador', 120);
      const withdrawalRec: Record<string, any> = {
        id: withdrawalId,
        userId,
        userName,
        userPhone,
        network,
        amountUgx,
        feeUgx: withdrawalFeeUgx,
        netAmountUgx,
        status: 'pending' as WorkerAmbWithdrawalStatus,
        payoutStatus: '',
        jjumaFailureReason: '',
        jjumaFeeUgx: undefined as number | undefined,
        jjumaTestMode: false,
        transactionRef: idempotencyKey,
        jjumaReference: '',
        adminNote: '',
        requestedAt: now,
        processedAt: '',
      };

      const requireManualApproval = liveSettings?.ambassadorRequireManualApproval !== false;
      const secretKey = getJjumaPayoutSecretKey(env);
      let instantFailureStatusCode = 0;
      let instantFailureCode = '';

      if (!secretKey) {
        withdrawalRec.adminNote = requireManualApproval
          ? 'Awaiting administrator approval. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts.'
          : 'Queued as pending payout. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts.';
      } else if (requireManualApproval) {
        withdrawalRec.adminNote = 'Awaiting administrator approval before JjumaPay payout disbursement.';
      } else {
        const payoutResult = await createJjumaThirdPartyPayoutInWorker(env, {
          idempotencyKey,
          amount: netAmountUgx,
          merchantReference: withdrawalId,
          narration: 'Kumpi Market Ambassador Commission Payout',
          metadata: {
            withdrawal_id: withdrawalId,
            user_id: userId,
            gross_amount_ugx: amountUgx,
            platform_fee_ugx: withdrawalFeeUgx,
          },
          network: toJjumaPayoutNetwork(network),
          phone: userPhone,
          name: userName,
        });

        if (payoutResult.outcomeUnknown) {
          withdrawalRec.status = 'processing';
          withdrawalRec.payoutStatus = 'outcome_unknown';
          withdrawalRec.jjumaReference = String(payoutResult.data?.id || payoutResult.data?.reference || '');
          withdrawalRec.adminNote =
            'JjumaPay payout outcome unconfirmed due to network/gateway timeout. Funds remain safely reserved — check status using the same reference before retrying.';
        } else if (!payoutResult.ok) {
          const d = payoutResult.data || {};
          const failMsg = sanitizeWorkerText(
            payoutResult.error || d.failure_reason || d.message || 'JjumaPay declined the payout request. Your wallet balance has been returned.',
            280
          );
          withdrawalRec.status = 'failed';
          withdrawalRec.payoutStatus = String(d.payout_status || 'failed');
          withdrawalRec.jjumaReference = String(d.id || d.reference || d.merchant_reference || '');
          withdrawalRec.jjumaFailureReason = failMsg;
          withdrawalRec.adminNote = failMsg;
          withdrawalRec.processedAt = now;
          instantFailureStatusCode =
            payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502;
          instantFailureCode = String(payoutResult.code || '');
        } else if (payoutResult.testMode) {
          withdrawalRec.status = 'pending';
          withdrawalRec.payoutStatus = 'validated_test_mode';
          withdrawalRec.jjumaTestMode = true;
          const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
          if (Number.isFinite(qFee)) withdrawalRec.jjumaFeeUgx = qFee;
          withdrawalRec.adminNote =
            'Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.';
        } else {
          const d = payoutResult.data || {};
          const mapped = mapJjumaStatusToAmbassadorWithdrawal(d.status, d.provider_confirmed, d.payout_status);
          withdrawalRec.jjumaReference = String(d.id || d.reference || d.merchant_reference || '');
          withdrawalRec.payoutStatus = String(d.payout_status || '');
          if (typeof d.total_fee === 'number') withdrawalRec.jjumaFeeUgx = d.total_fee;
          if (['failed', 'rejected', 'cancelled'].includes(mapped)) {
            const failMsg = sanitizeWorkerText(
              d.failure_reason || d.reason || d.message || d.error || 'JjumaPay rejected this payout. Your wallet balance has been returned.',
              280
            );
            withdrawalRec.status = mapped;
            withdrawalRec.jjumaFailureReason = failMsg;
            withdrawalRec.adminNote = failMsg;
            withdrawalRec.processedAt = now;
            instantFailureStatusCode = 400;
          } else {
            withdrawalRec.status = mapped;
            if (mapped === 'paid') {
              withdrawalRec.processedAt = nowIso();
            } else {
              withdrawalRec.adminNote = sanitizeWorkerText(
                d.message || payoutResult.raw?.message || `Submitted to JjumaPay (${d.status || 'processing'}). Final confirmation follows by webhook.`,
                280
              );
            }
          }
        }
      }

      const isInstantFailed = ['failed', 'rejected', 'cancelled'].includes(String(withdrawalRec.status));
      const ok = await runBatchMutations(db, [
        ...buildAmbassadorWithdrawalMutation(withdrawalRec),
        ...buildAmbassadorAuditLogMutation({
          id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          actorId: userId,
          actorName: withdrawalRec.userName,
          action: isInstantFailed ? 'WITHDRAWAL_FAILED_FUNDS_RESTORED' : 'WITHDRAWAL_REQUESTED',
          targetType: 'withdrawal',
          targetId: withdrawalId,
          details: `Requested UGX ${amountUgx.toLocaleString()} (fee UGX ${withdrawalFeeUgx.toLocaleString()}, net UGX ${netAmountUgx.toLocaleString()}) to ${network} ${userPhone}. Status: ${withdrawalRec.status}.${withdrawalRec.jjumaReference ? ` Jjuma ID: ${withdrawalRec.jjumaReference}.` : ''}${withdrawalRec.jjumaFailureReason ? ` Reason: ${withdrawalRec.jjumaFailureReason}. Wallet balance remains available.` : ''}`,
          timestamp: now,
        }),
      ]);

      const updatedDash = await computeAmbassadorDashboardInWorker(db, usersDb, env, userId);
      if (instantFailureStatusCode > 0) {
        return jsonResponse({
          success: false,
          error: withdrawalRec.jjumaFailureReason || 'JjumaPay declined the payout request. Your wallet balance has been returned.',
          code: instantFailureCode || undefined,
          fundsRestored: true,
          withdrawal: withdrawalRec,
          ...updatedDash,
        }, instantFailureStatusCode);
      }
      return jsonResponse({
        success: ok,
        withdrawal: withdrawalRec,
        ...updatedDash,
      }, ok ? 201 : 502);
    }

    if (postAction === 'admin-ambassador-manage') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Administrator permission required.' }, 403);
      }
      await ensureD1Schema(db);
      const operation = String(body.operation || body.actionType || '').trim().toLowerCase();
      const actorId = callerUser?.id || auth.uid;
      const actorName = callerUser?.name || auth.email || 'Admin';
      const now = nowIso();

      if (operation === 'suspend_ambassador' || operation === 'unsuspend_ambassador') {
        const userId = String(body.userId || '').trim();
        if (!userId) return jsonResponse({ success: false, error: 'userId is required.' }, 400);
        const suspended = operation === 'suspend_ambassador';
        const reason = sanitizeWorkerText(body.reason || body.adminNote || '', 300);

        if (usersDb && usersDbDedicated) {
          const uRow = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(userId).first<{ raw_json: string }>().catch(() => null);
          if (uRow?.raw_json) {
            const target = sanitizeUserRecord(JSON.parse(uRow.raw_json));
            if (isAdminEmail(target.email, env) && suspended) {
              return jsonResponse({ success: false, error: 'Protected administrator cannot be suspended.' }, 403);
            }
            target.ambassadorSuspended = suspended;
            await runUserBatchMutations(usersDb, true, buildUserMutation(target));
          }
        } else {
          await proxyToAccountWorker(request, env, 'admin-update-user', {
            userId,
            ambassadorSuspended: suspended,
            auditAction: suspended ? 'AMBASSADOR_SUSPENDED' : 'AMBASSADOR_UNSUSPENDED',
            auditDetails: reason || (suspended ? 'Suspended ambassador privileges' : 'Restored ambassador privileges'),
          });
        }

        const ok = await runBatchMutations(
          db,
          buildAmbassadorAuditLogMutation({
            id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            actorId,
            actorName,
            action: suspended ? 'AMBASSADOR_SUSPENDED' : 'AMBASSADOR_UNSUSPENDED',
            targetType: 'ambassador',
            targetId: userId,
            details: reason || (suspended ? `Suspended ambassador ${userId}` : `Re-activated ambassador ${userId}`),
            timestamp: now,
          })
        );
        return jsonResponse({ success: ok, userId, ambassadorSuspended: suspended });
      }

      if (operation === 'cancel_commission') {
        const commissionId = String(body.commissionId || '').trim();
        if (!commissionId) return jsonResponse({ success: false, error: 'commissionId is required.' }, 400);
        const row = await db.prepare(`SELECT raw_json FROM ambassador_commissions WHERE id = ? LIMIT 1`).bind(commissionId).first<{ raw_json: string }>();
        if (!row?.raw_json) return jsonResponse({ success: false, error: 'Commission record not found.' }, 404);
        const comm = JSON.parse(row.raw_json);
        const updated = { ...comm, status: 'cancelled' };
        const reason = sanitizeWorkerText(body.reason || body.adminNote || 'Cancelled by administrator', 300);
        const ok = await runBatchMutations(db, [
          ...buildAmbassadorCommissionMutation(updated),
          ...buildAmbassadorAuditLogMutation({
            id: `amb_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            actorId,
            actorName,
            action: 'COMMISSION_CANCELLED',
            targetType: 'commission',
            targetId: commissionId,
            details: `Cancelled UGX ${Number(comm.commissionUgx || 0).toLocaleString()} commission for ${comm.referrerId}: ${reason}`,
            timestamp: now,
          }),
        ]);
        return jsonResponse({ success: ok, commission: updated });
      }

      if (operation === 'disburse_jjuma') {
        const withdrawalId = String(body.withdrawalId || '').trim();
        if (!withdrawalId) return jsonResponse({ success: false, error: 'withdrawalId is required.' }, 400);
        const row = await db.prepare(`SELECT raw_json FROM ambassador_withdrawals WHERE id = ? LIMIT 1`).bind(withdrawalId).first<{ raw_json: string }>();
        if (!row?.raw_json) return jsonResponse({ success: false, error: 'Withdrawal request not found.' }, 404);
        const w = JSON.parse(row.raw_json);
        if (!['pending', 'approved'].includes(String(w.status))) {
          return jsonResponse({ success: false, error: `Cannot initiate JjumaPay payout for withdrawal in "${w.status}" status.` }, 409);
        }
        if (!getJjumaPayoutSecretKey(env)) {
          return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured in Cloudflare Worker secrets.' }, 503);
        }

        const idempotencyKey = sanitizeJjumaIdempotencyKey(w.transactionRef, w.id);
        const netAmt = Math.max(0, Number(w.netAmountUgx ?? (Number(w.amountUgx || 0) - Number(w.feeUgx || 0))));
        const payoutResult = await createJjumaThirdPartyPayoutInWorker(env, {
          idempotencyKey,
          amount: netAmt,
          merchantReference: String(w.id),
          narration: sanitizeWorkerText(body.adminNote || 'Kumpi Market Ambassador Commission Payout', 140),
          metadata: {
            withdrawal_id: w.id,
            user_id: w.userId,
            approved_by: actorId,
          },
          network: toJjumaPayoutNetwork(w.network),
          phone: normalizeUgandaPhone(String(w.userPhone || '')),
          name: String(w.userName || 'Kumpi Ambassador'),
        });

        if (payoutResult.outcomeUnknown) {
          const rec = await reconcileAmbassadorWithdrawalInWorker(db, { ...w, transactionRef: idempotencyKey }, {
            nextStatus: 'processing',
            payoutStatus: 'outcome_unknown',
            jjumaReference: String(payoutResult.data?.id || payoutResult.data?.reference || w.jjumaReference || ''),
            adminNote: 'JjumaPay payout outcome unconfirmed after dispatch. Click "Check Jjuma Status" to verify before taking further action.',
            actorId,
            actorName,
          });
          return jsonResponse({ success: rec.ok, withdrawal: rec.withdrawal, outcomeUnknown: true });
        }

        if (!payoutResult.ok) {
          const d = payoutResult.data || {};
          const failReason = sanitizeWorkerText(
            payoutResult.error || d.failure_reason || d.message || 'JjumaPay declined the payout disbursement.',
            280
          );
          const rec = await reconcileAmbassadorWithdrawalInWorker(db, { ...w, transactionRef: idempotencyKey }, {
            nextStatus: 'failed',
            payoutStatus: String(d.payout_status || 'failed'),
            jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
            jjumaFailureReason: failReason,
            adminNote: failReason,
            actorId,
            actorName,
          });
          return jsonResponse(
            {
              success: false,
              error: failReason,
              code: payoutResult.code,
              fundsRestored: true,
              withdrawal: rec.withdrawal,
            },
            payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502
          );
        }

        if (payoutResult.testMode) {
          const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
          const rec = await reconcileAmbassadorWithdrawalInWorker(db, { ...w, transactionRef: idempotencyKey, jjumaTestMode: true }, {
            nextStatus: 'approved',
            payoutStatus: 'validated_test_mode',
            jjumaFeeUgx: Number.isFinite(qFee) ? qFee : w.jjumaFeeUgx,
            adminNote: 'Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.',
            actorId,
            actorName,
          });
          return jsonResponse({ success: rec.ok, withdrawal: rec.withdrawal, testMode: true });
        }

        const d = payoutResult.data || {};
        const nextSt = mapJjumaStatusToAmbassadorWithdrawal(d.status, d.provider_confirmed, d.payout_status);
        const failureReason =
          d.failure_reason ||
          d.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : undefined);
        const rec = await reconcileAmbassadorWithdrawalInWorker(db, { ...w, transactionRef: idempotencyKey }, {
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ''),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
          jjumaFailureReason: failureReason ? sanitizeWorkerText(failureReason, 280) : undefined,
          jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeWorkerText(failureReason || body.adminNote || d.message || payoutResult.raw?.message || w.adminNote || '', 280),
          actorId,
          actorName,
        });
        return jsonResponse({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          fundsRestored: ['failed', 'rejected', 'cancelled'].includes(nextSt),
        });
      }

      if (operation === 'sync_withdrawal_status') {
        const withdrawalId = String(body.withdrawalId || '').trim();
        if (!withdrawalId) return jsonResponse({ success: false, error: 'withdrawalId is required.' }, 400);
        const row = await db.prepare(`SELECT raw_json FROM ambassador_withdrawals WHERE id = ? LIMIT 1`).bind(withdrawalId).first<{ raw_json: string }>();
        if (!row?.raw_json) return jsonResponse({ success: false, error: 'Withdrawal request not found.' }, 404);
        const w = JSON.parse(row.raw_json);
        if (!getJjumaPayoutSecretKey(env)) {
          return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured.' }, 503);
        }
        const candidates = Array.from(
          new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || '').trim()).filter(Boolean))
        );
        let lookup = await lookupJjumaPayoutInWorker(env, candidates[0] || String(w.id), 'payout');
        for (let i = 1; i < candidates.length && !lookup.ok; i++) {
          lookup = await lookupJjumaPayoutInWorker(env, candidates[i], 'payout');
        }
        if (!lookup.ok) {
          return jsonResponse({ success: false, error: lookup.error || 'Could not retrieve payout status from JjumaPay.' }, 502);
        }
        const d = lookup.data || {};
        const nextSt = mapJjumaStatusToAmbassadorWithdrawal(d.status, d.provider_confirmed, d.payout_status);
        const failureReason =
          d.failure_reason ||
          d.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : undefined);
        const rec = await reconcileAmbassadorWithdrawalInWorker(db, w, {
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ''),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
          jjumaFailureReason: failureReason ? sanitizeWorkerText(failureReason, 280) : undefined,
          jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeWorkerText(failureReason || d.message || w.adminNote || '', 280),
          actorId,
          actorName,
        });
        return jsonResponse({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          ignored: rec.ignored,
          fundsRestored: ['failed', 'rejected', 'cancelled'].includes(nextSt),
        });
      }

      if (['approve_withdrawal', 'reject_withdrawal', 'mark_paid'].includes(operation)) {
        const withdrawalId = String(body.withdrawalId || '').trim();
        if (!withdrawalId) return jsonResponse({ success: false, error: 'withdrawalId is required.' }, 400);
        const row = await db.prepare(`SELECT raw_json FROM ambassador_withdrawals WHERE id = ? LIMIT 1`).bind(withdrawalId).first<{ raw_json: string }>();
        if (!row?.raw_json) return jsonResponse({ success: false, error: 'Withdrawal request not found.' }, 404);
        const w = JSON.parse(row.raw_json);

        if (['rejected', 'failed', 'cancelled', 'paid'].includes(String(w.status))) {
          return jsonResponse({ success: false, error: `Withdrawal is already ${w.status} and cannot be modified.` }, 409);
        }

        const nextStatus: WorkerAmbWithdrawalStatus =
          operation === 'reject_withdrawal'
            ? 'rejected'
            : operation === 'mark_paid'
              ? 'paid'
              : 'approved';
        const adminNote = sanitizeWorkerText(body.adminNote || body.reason || w.adminNote || '', 300);
        const jjumaReference = sanitizeWorkerText(body.jjumaReference || body.transactionRef || w.jjumaReference || '', 120);

        const rec = await reconcileAmbassadorWithdrawalInWorker(db, w, {
          nextStatus,
          jjumaReference,
          adminNote,
          actorId,
          actorName,
        });
        return jsonResponse({ success: rec.ok, withdrawal: rec.withdrawal });
      }

      return jsonResponse({ success: false, error: 'Unsupported ambassador management operation.' }, 400);
    }

    // Full snapshot sync (Admin-only)
    if (!callerIsAdmin) {
      return jsonResponse({ success: false, error: 'Admin permission required for full database sync' }, 403);
    }
    const snapshot = body.snapshot || body || {};
    const mutations: SqlMutation[] = [];
    if (snapshot.settings) mutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
    for (const cat of snapshot.categories || []) if (cat?.id) mutations.push(...buildCategoryMutation(cat));
    for (const ad of snapshot.listings || []) if (ad?.id) mutations.push(...buildListingMutation(ad));
    if (usersDb) {
      await runUserBatchMutations(
        usersDb,
        usersDbDedicated,
        (snapshot.users || []).filter((u: any) => u?.id).flatMap((u: any) => buildUserMutation(u))
      );
    }
    for (const w of snapshot.wantedRequests || []) if (w?.id) mutations.push(...buildWantedMutation(w));
    for (const rep of snapshot.reports || []) if (rep?.id) mutations.push(...buildReportMutation(rep));
    for (const conv of snapshot.conversations || []) if (conv?.id) mutations.push(...buildConversationMutation(conv));

    const ok = await runBatchMutations(db, mutations);
    return jsonResponse(
      {
        success: ok,
        configured: true,
        databaseId: dbId,
        syncedAt: nowIso(),
        ...(ok ? {} : { error: 'D1 batch sync failed' }),
      },
      ok ? 200 : 502
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handleUploads(request: Request, url: URL, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, POST, DELETE, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'GET, POST, DELETE, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const bucket = resolveR2Binding(env);
  const db = resolveD1Binding(env);

  if (request.method === 'GET' || request.method === 'HEAD') {
    const key = String(url.searchParams.get('key') || '').trim();
    if (key) {
      if (!isSafeStorageKey(key)) {
        return jsonResponse({ error: 'Invalid storage object key' }, 400);
      }
      const isPrivateObject = key.startsWith('kyc/') || key.startsWith('avatars/');
      const privateBucket = isPrivateObject ? resolvePrivateR2Binding(env) : undefined;
      if (isPrivateObject && !privateBucket) {
        return jsonResponse(
          { error: 'Private identity and avatar files are served exclusively by the Account Worker.' },
          403
        );
      }
      if (isPrivateObject) {
        const auth = await verifyFirebaseRequestToken(request, env);
        if (!auth) {
          return jsonResponse({ error: 'Authentication required to view private files.' }, 401);
        }
        const ownerUid = key.split('/')[1] || '';
        const callerUser =
          auth.uid === ownerUid || isAdminToken(auth, env)
            ? null
            : await fetchCallerFromAccountWorker(request, env);
        if (auth.uid !== ownerUid && !isAdminToken(auth, env) && !isOwnerOfRecord(auth, callerUser, ownerUid)) {
          return jsonResponse({ error: 'Access denied to another user file.' }, 403);
        }
      }
      const targetBucket = isPrivateObject ? privateBucket : bucket;
      if (!targetBucket) {
        return jsonResponse({ error: 'Cloudflare R2 bucket binding not configured' }, 503);
      }
      const obj =
        request.method === 'HEAD' && typeof targetBucket.head === 'function'
          ? await targetBucket.head(key)
          : await targetBucket.get(key);
      if (!obj) {
        return jsonResponse({ error: 'Object not found in Cloudflare R2' }, 404);
      }
      const lowerKey = key.toLowerCase();
      const rawCt = obj.httpMetadata?.contentType || '';
      const inferredContentType =
        rawCt && rawCt !== 'application/octet-stream'
          ? rawCt
          : lowerKey.endsWith('.png')
            ? 'image/png'
            : lowerKey.endsWith('.webp')
              ? 'image/webp'
              : lowerKey.endsWith('.gif')
                ? 'image/gif'
                : lowerKey.endsWith('.jpg') || lowerKey.endsWith('.jpeg') || lowerKey.startsWith('listings/')
                  ? 'image/jpeg'
                  : 'application/octet-stream';
      const responseHeaders: Record<string, string> = {
        ...corsHeaders('GET, HEAD, OPTIONS'),
        'Content-Type': inferredContentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': isPrivateObject ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable',
      };
      if (typeof (obj as any).size === 'number') {
        responseHeaders['Content-Length'] = String((obj as any).size);
      }
      if (!isPrivateObject) {
        responseHeaders['Access-Control-Allow-Origin'] = '*';
        responseHeaders['Cross-Origin-Resource-Policy'] = 'cross-origin';
      }
      return new Response(request.method === 'HEAD' ? null : (obj as any).body, {
        status: 200,
        headers: responseHeaders,
      });
    }

    const configured = Boolean(bucket);
    return jsonResponse({
      success: true,
      configured,
      provider: configured ? 'cloudflare_r2' : 'inline_fallback',
      bucketConfigured: configured,
      publicUrlConfigured: Boolean(getR2PublicUrl(env)),
    });
  }

  if (request.method === 'POST') {
    const auth = await verifyFirebaseRequestToken(request, env);
    if (!auth) {
      return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
    }
    const rl = await enforceWorkerRateLimit(db, `up:${auth.uid}`, 40, 600);
    if (!rl.allowed) {
      return jsonResponse({ success: false, error: 'Too many uploads. Please wait before uploading again.' }, 429);
    }

    const parsedUp = await readJsonBodyWithLimit(request, 12 * 1024 * 1024);
    if (parsedUp.tooLarge) {
      return jsonResponse({ success: false, error: 'Upload payload too large (max 12MB).' }, 413);
    }
    if (parsedUp.invalidJson) {
      return jsonResponse({ success: false, error: 'Invalid upload JSON payload.' }, 400);
    }
    const body = parsedUp.body;
    const action = String(url.searchParams.get('action') || body.action || 'upload').toLowerCase();
    if (action === 'presign') {
      return jsonResponse(
        {
          success: false,
          error: 'Direct Worker R2 upload should use POST /api/uploads with { images }.',
        },
        400
      );
    }

    const { images, prefix } = body;
    if (!Array.isArray(images)) {
      return jsonResponse({ error: 'images array is required' }, 400);
    }
    const cleanPrefix = typeof prefix === 'string' ? prefix : 'ad';
    // Enforce the marketplace listing limit on the server as well as the UI.
    // Other upload types (avatars/KYC) retain their existing independent rules.
    if ((cleanPrefix === 'ad' || cleanPrefix.startsWith('ad_')) && images.length > 2) {
      return jsonResponse({ success: false, error: 'Security limit: a post can contain a maximum of 2 photos. Remove extra photos and try again.' }, 400);
    }
    const isIdentityUpload =
      cleanPrefix === 'kyc' ||
      cleanPrefix.startsWith('kyc_') ||
      cleanPrefix === 'avatar' ||
      cleanPrefix.startsWith('avatar_');
    if (isIdentityUpload && !resolvePrivateR2Binding(env)) {
      return jsonResponse(
        { success: false, error: 'Private identity and avatar uploads must go through the Account Worker.' },
        403
      );
    }

    const result = await uploadImagesToR2Binding(
      images,
      cleanPrefix,
      env,
      url.origin,
      auth.uid
    );
    if (result.error) {
      return jsonResponse({ success: false, error: result.error }, 400);
    }
    return jsonResponse({
      success: true,
      scanned: true,
      standardFormat: 'image/jpeg',
      standardSize: '1080x810',
      urls: result.urls,
      provider: result.provider,
    });
  }

  if (request.method === 'DELETE') {
    const auth = await verifyFirebaseRequestToken(request, env);
    if (!auth) {
      return jsonResponse({ error: 'Authentication required to delete storage objects' }, 401);
    }
    if (!bucket) {
      return jsonResponse({ success: false, deleted: 0, error: 'R2 binding not configured' }, 503);
    }
    const adminCaller = isAdminToken(auth, env);
    const cleanUid = auth.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

    const parsedDel = await readJsonBodyWithLimit(request, 64 * 1024);
    if (parsedDel.tooLarge) return jsonResponse({ success: false, error: 'Request payload too large.' }, 413);
    const body = parsedDel.body;
    const rawCandidates: string[] = [];
    const qKey = url.searchParams.get('key');
    if (qKey && isSafeStorageKey(qKey)) rawCandidates.push(qKey);
    if (typeof body.key === 'string' && isSafeStorageKey(body.key)) rawCandidates.push(body.key);
    if (Array.isArray(body.urls)) {
      for (const u of body.urls) {
        const k = extractR2KeyFromUrl(String(u || ''), env);
        if (k && isSafeStorageKey(k)) rawCandidates.push(k);
      }
    }

    const candidates: string[] = [];
    for (const k of rawCandidates) {
      if (adminCaller) {
        candidates.push(k);
        continue;
      }
      if (k.startsWith('kyc/')) {
        return jsonResponse({ success: false, error: 'Forbidden: KYC files cannot be deleted by users.' }, 403);
      }
      if (k.startsWith('avatars/')) {
        if (k.startsWith(`avatars/${auth.uid}/`)) {
          candidates.push(k);
          continue;
        }
        return jsonResponse({ success: false, error: 'Forbidden: cannot delete another user avatar.' }, 403);
      }
      if (k.startsWith('listings/')) {
        const parts = k.split('/');
        const filename = parts[parts.length - 1] || '';
        let ownsListingKey = Boolean(cleanUid && filename.startsWith(`${cleanUid}_`));
        if (!ownsListingKey && db) {
          await ensureD1Schema(db);
          const ownerListings = await db
            .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
            .bind(auth.uid)
            .all<{ raw_json: string }>()
            .catch(() => ({ results: [] as { raw_json: string }[] }));
          for (const lr of ownerListings.results || []) {
            if (lr?.raw_json && lr.raw_json.includes(k)) {
              ownsListingKey = true;
              break;
            }
          }
        }
        if (!ownsListingKey) {
          return jsonResponse({ success: false, error: 'Forbidden: you can only delete your own listing images.' }, 403);
        }
        candidates.push(k);
      }
    }

    let deleted = 0;
    if (candidates.length > 0) {
      await bucket.delete(candidates);
      deleted = candidates.length;
    }
    return jsonResponse({ success: true, deleted });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function resolveAuthoritativeFeeUgx(
  db: WorkerD1Database | undefined,
  packageId: unknown,
  type: unknown,
  requestedAmount: number,
  callerIsAdmin: boolean,
  bodyPkgId?: unknown
): Promise<number> {
  if (callerIsAdmin && Number.isFinite(requestedAmount) && requestedAmount > 0) {
    return Math.round(requestedAmount);
  }
  let liveSettings: Record<string, any> | null = null;
  if (db) {
    await ensureD1Schema(db);
    const setRow = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>().catch(() => null);
    if (setRow?.raw_json) {
      try { liveSettings = JSON.parse(setRow.raw_json); } catch {}
    }
  }
  const pkgMap = normalizeWorkerPackagesMap(liveSettings?.packages, liveSettings);
  const rawPkg = String(packageId || bodyPkgId || '').trim();
  const normalizedPkg =
    rawPkg === 'business' || rawPkg === 'business_pro_pack'
      ? 'business_pro'
      : rawPkg === 'bronze'
        ? 'agent'
        : rawPkg;
  const reqType = String(type || '').toLowerCase();
  const isSubPurchase = reqType === 'subscription' || reqType === 'subscription_purchase' || reqType === 'subscription_upgrade';
  const isSubRenewal = reqType === 'subscription_renewal';
  const isRenewal = reqType === 'renewal' || String(packageId || '').toLowerCase() === 'renew';

  const isBoost = reqType === 'boost';
  const isFreeBoost = Boolean(liveSettings?.freeBoostEnabled ?? liveSettings?.free_boost_enabled);
  const targetPkg = (normalizedPkg && pkgMap[normalizedPkg]) ? pkgMap[normalizedPkg] : pkgMap.standard;
  const resolvedBoostPrice = isFreeBoost
    ? 0
    : typeof targetPkg?.boostPriceUgx === 'number'
      ? Math.max(0, Number(targetPkg.boostPriceUgx))
      : typeof liveSettings?.boostPriceUgx === 'number'
        ? Math.max(0, Number(liveSettings.boostPriceUgx))
        : 4000;

  if (isSubPurchase) {
    return Math.max(100, Number(targetPkg?.feeUgx ?? 20000));
  }
  if (isSubRenewal) {
    return Math.max(100, Number(targetPkg?.renewalFeeUgx ?? targetPkg?.feeUgx ?? 10000));
  }
  if (isBoost) {
    return resolvedBoostPrice;
  }
  if (isRenewal) {
    if (normalizedPkg && normalizedPkg !== 'renew' && pkgMap[normalizedPkg] && typeof pkgMap[normalizedPkg].renewalFeeUgx === 'number') {
      return Math.max(100, Number(pkgMap[normalizedPkg].renewalFeeUgx));
    }
    return Math.max(100, Number(liveSettings?.renewalFeeUgx ?? 2000));
  }
  const isFreePosting = Boolean(liveSettings?.freePostingEnabled ?? liveSettings?.free_posting_enabled);
  const baseFee = isFreePosting ? 0 : Math.max(100, Number(targetPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
  const boostAddon = resolvedBoostPrice;
  const featAddon = isFreePosting ? 0 : Math.max(0, Number(targetPkg?.featuredPriceUgx ?? 10000));
  const roundedReq = Number.isFinite(requestedAmount) ? Math.round(requestedAmount) : 0;
  if (
    roundedReq > baseFee &&
    (roundedReq === baseFee + boostAddon ||
      roundedReq === baseFee + featAddon ||
      roundedReq === baseFee + boostAddon + featAddon)
  ) {
    return roundedReq;
  }
  return baseFee;
}

async function handleJjuma(request: Request, url: URL, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, POST, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'GET, POST, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders('GET, POST, OPTIONS') });
  }

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  const parsedPayReq = request.method === 'POST' ? await readJsonBodyWithLimit(request, 64 * 1024) : { body: {} };
  if (parsedPayReq.tooLarge) {
    return jsonResponse({ success: false, error: 'Payment request payload too large.' }, 413);
  }
  if (parsedPayReq.invalidJson) {
    return jsonResponse({ success: false, error: 'Invalid payment JSON payload.' }, 400);
  }
  const body = parsedPayReq.body;
  const action = String(url.searchParams.get('action') || body.action || '').toLowerCase();
  const db = resolveD1Binding(env);

  try {
    if (action === 'create') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, POST, OPTIONS');
      const auth = await verifyFirebaseRequestToken(request, env);
      if (!auth) {
        return jsonResponse({ success: false, error: 'Authentication required. Please sign in before starting checkout.' }, 401);
      }
      if (!isAllowedGmailEmail(auth.email)) {
        return jsonResponse({ success: false, code: 'GMAIL_ONLY_REQUIRED', error: GMAIL_ONLY_ERROR }, 403);
      }
      const rl = await enforceWorkerRateLimit(db, `pay:${auth.uid}`, 15, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many payment attempts. Please wait before retrying.' }, 429);
      }
      if (!secretKey) {
        return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY is not configured in Cloudflare Worker secrets.' }, 503);
      }
      const callerIsAdmin = isAdminToken(auth, env);
      if (!callerIsAdmin) {
        const { db: uDb, dedicated: uDedicated } = resolveUsersD1Binding(env);
        let jjCaller: Record<string, any> | null = null;
        if (uDb) {
          await ensureUsersD1Schema(uDb, uDedicated);
          jjCaller = await findUserForAuth(uDb, auth, undefined, undefined, false);
        }
        if (!jjCaller) {
          jjCaller = await fetchCallerFromAccountWorker(request, env);
        }
        if (jjCaller?.accountStatus === 'banned' || jjCaller?.accountStatus === 'suspended') {
          return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot initiate payments.' }, 403);
        }
        if (jjCaller?.permissions?.canPostAds === false) {
          return jsonResponse({ success: false, error: 'Ad posting permission is currently disabled for your account.' }, 403);
        }
      }
      const requestedAmount = Number(body.amountUgx || body.amount || 0);
      const amountUgx = await resolveAuthoritativeFeeUgx(db, body.packageId, body.type, requestedAmount, callerIsAdmin);
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        return jsonResponse({ error: 'Valid positive amountUgx is required' }, 400);
      }
      const customerName = sanitizeWorkerText(body.customerName || auth.name, 100) || 'Kumpi Market Member';
      const customerPhone = normalizeUgandaPhone(body.customerPhone || '') || '+256700000000';
      const rawEmail = String(auth.email || body.customerEmail || '').trim();
      const customerEmail =
        rawEmail && !rawEmail.includes('guest@')
          ? rawEmail
          : `seller_${customerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
      const description = sanitizeWorkerText(body.description, 120) || 'Kumpi Market Uganda Ad Checkout';
      const reference = sanitizeWorkerText(
        body.reference || `KMU-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`,
        64
      );
      const runtimeOrigin = 'https://www.kumpimarketuganda.com';

      const requestedRedirect = sanitizeWorkerRedirectUrl(body.redirectUrl);
      const createPayload: Record<string, any> = {
        amount: amountUgx,
        currency: 'UGX',
        payment_method: 'mobile_money',
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        description,
        reference,
        redirect_url: requestedRedirect,
        cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`,
      };

      const callCreateUpstream = (payloadObj: Record<string, any>) =>
        fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${secretKey}`,
          },
          body: JSON.stringify(payloadObj),
        });

      let upstreamRes = await callCreateUpstream(createPayload);
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const retryPayload = { ...createPayload };
        delete retryPayload.payment_method;
        upstreamRes = await callCreateUpstream(retryPayload);
      }

      const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};
      if (!upstreamRes.ok || !data.transaction_id) {
        return jsonResponse(
          {
            success: false,
            error: sanitizeMessage(
              upstreamJson?.detail || upstreamJson?.message || upstreamJson?.error,
              'Failed to initialize payment session'
            ),
          },
          upstreamRes.status || 502
        );
      }

      // Record pending subscription intent so webhook completion can auto-activate reliably without duplication
      const reqPayType = String(body.type || '').toLowerCase();
      if (db && ['subscription', 'subscription_purchase', 'subscription_renewal', 'subscription_upgrade'].includes(reqPayType) && isEligibleWorkerSubscriptionPackage(body.packageId)) {
        try {
          await ensureD1Schema(db);
          const pendingKey = `pending_intent_${String(data.transaction_id)}`;
          const modeLabel = reqPayType === 'subscription_renewal' ? 'renewal' : reqPayType === 'subscription_upgrade' ? 'upgrade' : 'purchase';
          await db
            .prepare(
              `INSERT OR REPLACE INTO subscription_payment_locks (payment_key, subscription_id, user_id, package_id, created_at)
               VALUES (?, ?, ?, ?, ?)`
            )
            .bind(pendingKey, `pending_${modeLabel}:${customerPhone}`, auth.uid, String(body.packageId || 'agent'), nowIso())
            .run();
        } catch {}
      }

      return jsonResponse({
        success: true,
        transactionId: String(data.transaction_id),
        reference: String(data.reference || reference),
        amountUgx: Number(data.amount || amountUgx),
        currency: 'UGX',
        checkoutUrl:
          sanitizeWorkerCheckoutUrl(data.checkout_url || data.payment_url || '') ||
          `https://pay.jjuma.com/${encodeURIComponent(String(data.transaction_id))}`,
        merchantName: 'Kumpi Market Uganda',
      });
    }

    if (action === 'quote') {
      const slug = String(url.searchParams.get('slug') || body.slug || '').trim();
      const amount = Number(url.searchParams.get('amount') || body.amount || 0);
      if (!isValidWorkerJjumaSlug(slug) || !Number.isFinite(amount) || amount <= 0) {
        return jsonResponse({ error: 'Valid slug and positive amount are required' }, 400);
      }
      const qs = new URLSearchParams({
        amount: String(amount),
        source_amount: String(amount),
        source_currency: 'UGX',
        currency: 'UGX',
        provider: 'auto',
      });
      const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const quoteData: any = await upstreamRes.json().catch(() => ({}));
      if (!upstreamRes.ok) {
        return jsonResponse(
          {
            success: false,
            error: sanitizeMessage(quoteData?.detail || quoteData?.message, 'Unable to fetch fee quote'),
          },
          upstreamRes.status || 502
        );
      }
      return jsonResponse({
        success: true,
        amount: Number(quoteData.amount ?? amount),
        processingFee: Number(quoteData.processing_fee ?? quoteData.fee ?? 0),
        totalToPay: Number(quoteData.total_to_pay ?? quoteData.customer_pays ?? amount),
        feePolicyVersion: quoteData.fee_policy_version,
        feePayer: String(quoteData.fee_payer || 'customer'),
        currency: String(quoteData.currency || 'UGX'),
      });
    }

    if (action === 'pay') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, POST, OPTIONS');
      const auth = await verifyFirebaseRequestToken(request, env);
      if (!auth) {
        return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
      }
      if (!isAdminToken(auth, env)) {
        const { db: uDb, dedicated: uDedicated } = resolveUsersD1Binding(env);
        let jjCaller: Record<string, any> | null = null;
        if (uDb) {
          await ensureUsersD1Schema(uDb, uDedicated);
          jjCaller = await findUserForAuth(uDb, auth, undefined, undefined, false);
        }
        if (!jjCaller) {
          jjCaller = await fetchCallerFromAccountWorker(request, env);
        }
        if (jjCaller?.accountStatus === 'banned' || jjCaller?.accountStatus === 'suspended') {
          return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot authorize payments.' }, 403);
        }
        if (jjCaller?.permissions?.canPostAds === false) {
          return jsonResponse({ success: false, error: 'Ad posting permission is currently disabled for your account.' }, 403);
        }
      }
      const rl = await enforceWorkerRateLimit(db, `pay:${auth.uid}`, 15, 600);
      if (!rl.allowed) {
        return jsonResponse({ success: false, error: 'Too many payment attempts. Please wait before retrying.' }, 429);
      }
      const slug = String(body.slug || body.transactionId || '').trim();
      const senderName = sanitizeWorkerText(body.senderName || body.customerName || auth.name, 100);
      const senderEmail = String(auth.email || body.senderEmail || body.customerEmail || '').trim();
      const senderPhone = normalizeUgandaPhone(body.senderPhone || body.customerPhone || '');
      const amount = Number(body.amount || body.amountUgx || 0);
      const clientRequestId = sanitizeWorkerText(
        body.clientRequestId || `kmu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        80
      );
      const redirectUrl = sanitizeWorkerRedirectUrl(body.redirectUrl);

      if (!isValidWorkerJjumaSlug(slug) || !senderName || !senderPhone || !Number.isFinite(amount) || amount <= 0) {
        return jsonResponse({ error: 'Locked checkout details are incomplete. Go back to verify form details.' }, 400);
      }

      const hostedUrl = `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      let hostedCheckoutEnabled = true;
      if (db) {
        try {
          await ensureD1Schema(db);
          const setRow = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>().catch(() => null);
          if (setRow?.raw_json) {
            const parsedSettings = JSON.parse(setRow.raw_json);
            hostedCheckoutEnabled = Boolean(
              parsedSettings?.hostedCheckoutEnabled ?? parsedSettings?.hosted_checkout_enabled ?? true
            );
          }
        } catch {}
      }

      if (body.preferHosted === true || (hostedCheckoutEnabled && body.preferDirect !== true)) {
        try {
          const preCheck = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: 'application/json' },
          });
          if (preCheck.ok) {
            const linkData: any = await preCheck.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            const alreadyPaid =
              stList.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) &&
              (Boolean(linkData?.completion_verified || txObj?.completion_verified) ||
                Boolean(linkData?.provider_verified || txObj?.provider_verified) ||
                Boolean(linkData?.paid || txObj?.paid));
            if (alreadyPaid) {
              return jsonResponse({
                success: true,
                verified: true,
                status: 'successful',
                action: 'redirect',
                provider: 'jjuma_hosted',
                redirectRequired: false,
                checkoutUrl: '',
                referenceCode: String(txObj?.reference_code || ''),
                clientRequestId,
                message: 'Payment verified successfully!',
              });
            }
          }
        } catch {}

        return jsonResponse({
          success: true,
          verified: false,
          status: 'pending',
          action: 'redirect',
          provider: 'jjuma_hosted',
          redirectRequired: true,
          checkoutUrl: hostedUrl,
          referenceCode: '',
          clientRequestId,
          message: 'Opening Jjuma Pay hosted checkout to complete your payment.',
        });
      }

      const fetchLiveQuote = async () => {
        const qParams = new URLSearchParams({
          amount: String(amount),
          source_amount: String(amount),
          source_currency: 'UGX',
          currency: 'UGX',
          provider: 'auto',
        });
        try {
          const qRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qParams.toString()}`, {
            headers: { Accept: 'application/json' },
          });
          if (qRes.ok) return await qRes.json().catch(() => null);
        } catch {}
        return null;
      };

      const submitPay = async (quoteSnapshot: any) => {
        const sessionAmount = Number(quoteSnapshot?.amount ?? amount);
        const displayAmount = Number(
          quoteSnapshot?.display_total_to_pay ??
            quoteSnapshot?.total_to_pay ??
            quoteSnapshot?.customer_pays ??
            body.displayAmount ??
            sessionAmount
        );
        const payPayload: Record<string, any> = {
          sender_name: senderName,
          sender_email: senderEmail || `seller_${senderPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`,
          sender_phone: senderPhone,
          message: '',
          anonymous_donation: false,
          amount: sessionAmount,
          source_amount: sessionAmount,
          source_currency: 'UGX',
          currency: 'UGX',
          display_amount: displayAmount,
          redirect_url: redirectUrl,
          provider: 'auto',
          client_request_id: clientRequestId,
        };
        if (quoteSnapshot?.fee_policy_version !== undefined) {
          payPayload.fee_policy_version = quoteSnapshot.fee_policy_version;
        }
        const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payPayload),
        });
        const payData: any = await upstreamRes.json().catch(() => ({}));
        return { upstreamRes, payData };
      };

      let quoteSnapshot = await fetchLiveQuote();
      let { upstreamRes, payData } = await submitPay(quoteSnapshot);
      const getErrText = (payload: any) =>
        sanitizeMessage(payload?.detail || payload?.message || payload?.error, '');
      let upstreamMessage = getErrText(payData);
      let isAlreadyInitializing =
        /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);

      // When upstream returns HTTP 409 because the quote/total changed (not an active lock),
      // refresh the live quote and retry once before attempting in-flight recovery.
      if (upstreamRes.status === 409 && !isAlreadyInitializing) {
        quoteSnapshot = await fetchLiveQuote();
        ({ upstreamRes, payData } = await submitPay(quoteSnapshot));
        upstreamMessage = getErrText(payData);
        isAlreadyInitializing =
          upstreamRes.status === 409 ||
          /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);
      }

      // A duplicate/in-flight response must never trigger a second collection request.
      // Recover the original request using its stable client request ID instead.
      if (isAlreadyInitializing) {
        let recoveryData: any = {};
        try {
          const recoveryQs = new URLSearchParams({
            recovery: 'attempt',
            client_request_id: clientRequestId,
          });
          const recoveryRes = await fetch(
            `${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recoveryQs.toString()}`,
            { headers: { Accept: 'application/json' } }
          );
          if (recoveryRes.ok) recoveryData = await recoveryRes.json().catch(() => ({}));
        } catch {}

        const recoveredTransaction = recoveryData?.transaction && typeof recoveryData.transaction === 'object'
          ? recoveryData.transaction
          : {};
        const recoveredStatuses = [
          recoveryData?.status,
          recoveryData?.payment_status,
          recoveredTransaction?.status,
          recoveredTransaction?.payment_status,
        ]
          .filter((value: unknown) => typeof value === 'string' && String(value).trim())
          .map((value: string) => String(value).trim().toLowerCase());
        const recoveredPaid = recoveredStatuses.some((value: string) =>
          ['success', 'successful', 'completed', 'paid'].includes(value)
        );
        const recoveredFailed = recoveredStatuses.find((value: string) =>
          ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(value)
        );
        const recoveredReference = String(
          recoveredTransaction?.reference_code ||
          recoveryData?.reference_code ||
          recoveryData?.transaction_reference ||
          recoveryData?.reference ||
          ''
        );
        const recoveredProviderVerified = Boolean(recoveryData?.provider_verified);
        const recoveredCompletionVerified = Boolean(recoveryData?.completion_verified);
        const recoveredIsVerified = recoveredPaid && (
          recoveredProviderVerified ||
          recoveredCompletionVerified ||
          recoveryData?.provider_verification_required === false
        );

        if (recoveredFailed) {
          return jsonResponse(
            {
              success: false,
              verified: false,
              status: recoveredFailed,
              referenceCode: recoveredReference,
              clientRequestId,
              error: sanitizeMessage(recoveryData?.message, `The previous payment attempt ${recoveredFailed}. Please try again.`),
            },
            400
          );
        }

        return jsonResponse({
          success: true,
          verified: recoveredIsVerified,
          status: recoveredIsVerified ? 'successful' : 'initializing',
          action: 'provider_flow',
          existingRequest: true,
          redirectRequired: false,
          checkoutUrl: '',
          referenceCode: recoveredReference,
          clientRequestId,
          providerVerified: recoveredProviderVerified,
          completionVerified: recoveredCompletionVerified,
          message: recoveredIsVerified
            ? 'Your existing Mobile Money payment has been recovered and verified.'
            : 'Your existing payment request is being recovered. No duplicate charge was created. If a Mobile Money PIN prompt is already on your phone, approve it; otherwise check payment status again shortly.',
        });
      }

      if (!upstreamRes.ok) {
        if (
          upstreamRes.status >= 500 ||
          /unavailable|disabled|temporarily|gateway|timeout|trouble|maintenance/i.test(upstreamMessage)
        ) {
          return jsonResponse({
            success: true,
            verified: false,
            status: 'pending',
            action: 'redirect',
            provider: 'jjuma_hosted',
            redirectRequired: true,
            checkoutUrl: hostedUrl,
            referenceCode: '',
            clientRequestId,
            message: 'Direct payment is temporarily unavailable. Continue to Jjuma Pay hosted checkout to complete payment.',
          });
        }
        return jsonResponse(
          {
            success: false,
            verified: false,
            error: upstreamMessage || 'Payment initiation failed',
          },
          upstreamRes.status || 400
        );
      }

      const status = String(payData?.status || '').trim().toLowerCase();
      const payAction = String(payData?.action || '').trim().toLowerCase();
      const rawProvider =
        payData?.provider ||
        payData?.selected_provider ||
        payData?.transaction?.provider ||
        payData?.transaction?.gateway ||
        '';
      const provider = String(rawProvider).trim().toLowerCase();
      const isIotecProvider = provider.replace(/[-_\s]+/g, '') === 'iotec';
      const flutterwaveCheckout =
        payData?.flutterwave_checkout && typeof payData.flutterwave_checkout === 'object'
          ? payData.flutterwave_checkout
          : payData?.flutterwave && typeof payData.flutterwave === 'object'
            ? payData.flutterwave
            : null;
      const rawCheckoutUrl = sanitizeWorkerCheckoutUrl(
        payData?.checkout_url || payData?.payment_url || payData?.redirect_url || payData?.authorization_url || payData?.url || ''
      );
      const hostedFallbackUrl = rawCheckoutUrl || `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      const referenceCode = String(
        payData?.transaction_reference || payData?.transaction?.reference_code || payData?.reference_code || payData?.reference || ''
      );

      if (['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(status)) {
        return jsonResponse(
          {
            success: false,
            verified: false,
            status,
            referenceCode,
            clientRequestId,
            error: sanitizeMessage(payData?.message || payData?.detail, `Payment ${status}. Please try again.`),
          },
          400
        );
      }

      const isVerified =
        ['success', 'successful', 'completed', 'paid'].includes(status) &&
        ((payData?.completion_verified === true && payData?.provider_verified === true) || payData?.paid === true);

      if (isVerified) {
        return jsonResponse({
          success: true,
          verified: true,
          status: 'successful',
          action: payAction || 'provider_flow',
          provider: provider || undefined,
          redirectRequired: false,
          checkoutUrl: '',
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(payData?.message, 'Payment verified successfully!'),
        });
      }

      // In-page Flutterwave inline checkout (zero full-page redirect)
      if ((payAction === 'inline' || status === 'inline' || (!payAction && Boolean(flutterwaveCheckout))) && !isIotecProvider && flutterwaveCheckout) {
        return jsonResponse({
          success: true,
          verified: false,
          status: status || 'pending',
          action: 'inline',
          provider: provider || 'flutterwave',
          flutterwaveCheckout,
          redirectRequired: false,
          checkoutUrl: rawCheckoutUrl || hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            'Complete your Mobile Money authorization in the secure payment overlay.'
          ),
        });
      }

      // Hosted redirect fallback when JJuma gateway requires external authorization
      if (
        payAction === 'redirect' ||
        Boolean(payData?.redirect_required) ||
        ((payAction === 'inline' || status === 'inline') && !isIotecProvider && !flutterwaveCheckout && Boolean(rawCheckoutUrl))
      ) {
        return jsonResponse({
          success: true,
          verified: false,
          status: status || 'pending',
          action: 'redirect',
          provider: provider || undefined,
          redirectRequired: true,
          checkoutUrl: hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            'Continue to Jjuma Pay secure checkout to authorize your Mobile Money payment.'
          ),
        });
      }

      // Direct in-app Mobile Money STK/USSD PIN prompt (iotec / yopayments / provider_flow)
      return jsonResponse({
        success: true,
        verified: false,
        status: status || 'pending',
        action: payAction || 'provider_flow',
        provider: provider || undefined,
        redirectRequired: false,
        checkoutUrl: '',
        referenceCode,
        clientRequestId,
        message: sanitizeMessage(
          payData?.message,
          'Payment prompt sent! Enter your Mobile Money PIN on your phone to confirm.'
        ),
      });
    }

    if (action === 'status') {
      const slug = String(url.searchParams.get('slug') || body.slug || url.searchParams.get('transactionId') || '').trim();
      const refParam = String(url.searchParams.get('ref') || body.ref || '').trim();
      const clientRequestId = String(url.searchParams.get('clientRequestId') || body.clientRequestId || '').trim();
      const providerTxnId = String(url.searchParams.get('providerTxnId') || body.providerTxnId || '').trim();
      const orderTrackingId = String(url.searchParams.get('orderTrackingId') || body.orderTrackingId || '').trim();

      if ((!slug || !isValidWorkerJjumaSlug(slug)) && !refParam) {
        return jsonResponse({ error: 'Valid slug or ref is required' }, 400);
      }

      let verified = false;
      let status = 'pending';
      let providerVerified = false;
      let completionVerified = false;
      let referenceCode = refParam;
      let message = 'Awaiting payment confirmation.';

      if (secretKey) {
        const verifyIds = Array.from(new Set([slug, refParam].filter(Boolean)));
        for (const vid of verifyIds) {
          if (verified) break;
          try {
            const vRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
              headers: { Accept: 'application/json', Authorization: `Bearer ${secretKey}` },
            });
            if (vRes.ok) {
              const vData: any = await vRes.json().catch(() => ({}));
              const d = vData?.data && typeof vData.data === 'object' ? vData.data : vData;
              if (d?.reference_code && !referenceCode) referenceCode = String(d.reference_code);
              else if (d?.transaction_reference && !referenceCode) referenceCode = String(d.transaction_reference);
              else if (d?.reference && !referenceCode) referenceCode = String(d.reference);

              const rawStatuses = [
                d?.status,
                d?.payment_status,
                d?.provider_status,
                d?.raw_gateway_status,
                d?.transaction?.status,
                d?.transaction?.payment_status,
                vData?.transaction?.status,
              ]
                .filter((v) => typeof v === 'string' && v.trim())
                .map((v) => String(v).trim().toLowerCase());
              const isPaid =
                rawStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) ||
                d?.paid === true ||
                d?.credited === true;
              const failedStatus = rawStatuses.find((s) =>
                ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(s)
              );
              if (isPaid) {
                verified = true;
                providerVerified = true;
                completionVerified = true;
                status = 'successful';
                message = 'Payment verified successfully!';
              } else if (failedStatus) {
                status = failedStatus;
                message = sanitizeMessage(d?.gateway_message || d?.message, `Payment ${failedStatus}.`);
              }
            }
          } catch {}
        }
      }

      const applyCallbackSnapshot = (cbData: any) => {
        if (!cbData || typeof cbData !== 'object') return;
        const cbStatuses = [cbData?.status, cbData?.transaction?.status, cbData?.transaction?.payment_status]
          .filter((v) => typeof v === 'string' && v.trim())
          .map((v) => String(v).trim().toLowerCase());
        providerVerified = providerVerified || Boolean(cbData?.provider_verified);
        completionVerified = completionVerified || Boolean(cbData?.completion_verified);
        if (cbData?.transaction?.reference_code) {
          referenceCode = String(cbData.transaction.reference_code);
        }
        const cbPaid = cbStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s));
        const cbFailed = cbStatuses.find((s) =>
          ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(s)
        );
        if (cbPaid && (providerVerified || completionVerified || cbData?.provider_verification_required === false)) {
          verified = true;
          status = 'successful';
          message = 'Payment verified successfully!';
        } else if (!verified && cbFailed) {
          status = cbFailed;
          message = sanitizeMessage(cbData?.message, 'Payment was not completed.');
        }
      };

      if (!verified && slug && (referenceCode || providerTxnId || orderTrackingId)) {
        try {
          const cbQs = new URLSearchParams();
          if (referenceCode) cbQs.set('ref', referenceCode);
          if (providerTxnId) cbQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) cbQs.set('OrderTrackingId', orderTrackingId);

          const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${cbQs.toString()}`, {
            headers: { Accept: 'application/json' },
          });
          if (cbRes.ok) {
            applyCallbackSnapshot(await cbRes.json().catch(() => ({})));
          }
        } catch {}
      }

      if (!verified && slug && clientRequestId) {
        try {
          const recQs = new URLSearchParams({
            recovery: 'attempt',
            client_request_id: clientRequestId,
          });
          if (providerTxnId) recQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) recQs.set('OrderTrackingId', orderTrackingId);

          const recRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recQs.toString()}`, {
            headers: { Accept: 'application/json' },
          });
          if (recRes.ok) {
            applyCallbackSnapshot(await recRes.json().catch(() => ({})));
          }
        } catch {}
      }

      if (!verified && slug) {
        try {
          const linkRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: 'application/json' },
          });
          if (linkRes.ok) {
            const linkData: any = await linkRes.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            if (txObj?.reference_code) referenceCode = String(txObj.reference_code);
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            const isPaid =
              stList.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) &&
              (Boolean(linkData?.completion_verified || txObj?.completion_verified) ||
                Boolean(linkData?.provider_verified || txObj?.provider_verified) ||
                Boolean(linkData?.paid || txObj?.paid));
            if (isPaid) {
              verified = true;
              providerVerified = true;
              completionVerified = true;
              status = 'successful';
              message = 'Payment verified successfully!';
            }
          }
        } catch {}
      }

      return jsonResponse({
        success: true,
        verified,
        status,
        providerVerified,
        completionVerified,
        referenceCode,
        message,
      });
    }

    return jsonResponse({ error: 'Unknown action. Expected create, quote, pay, or status.' }, 400);
  } catch {
    return jsonResponse(
      {
        success: false,
        error: 'Payment service temporarily unavailable.',
      },
      500
    );
  }
}

async function handleLegacyJjumaCreate(request: Request, url: URL, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'POST, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'POST, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('POST, OPTIONS') });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'POST, OPTIONS');

  const auth = await verifyFirebaseRequestToken(request, env);
  if (!auth) {
    return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
  }
  if (!isAdminToken(auth, env)) {
    const { db: uDb, dedicated: uDedicated } = resolveUsersD1Binding(env);
    let jjCaller: Record<string, any> | null = null;
    if (uDb) {
      await ensureUsersD1Schema(uDb, uDedicated);
      jjCaller = await findUserForAuth(uDb, auth, undefined, undefined, false);
    }
    if (!jjCaller) {
      jjCaller = await fetchCallerFromAccountWorker(request, env);
    }
    if (jjCaller?.accountStatus === 'banned' || jjCaller?.accountStatus === 'suspended') {
      return jsonResponse({ success: false, error: 'Suspended or banned accounts cannot initiate payments.' }, 403);
    }
    if (jjCaller?.permissions?.canPostAds === false) {
      return jsonResponse({ success: false, error: 'Ad posting permission is currently disabled for your account.' }, 403);
    }
  }

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  if (!secretKey) {
    return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY is not configured in Cloudflare Worker secrets.' }, 503);
  }

  const db = resolveD1Binding(env);
  const rl = await enforceWorkerRateLimit(db, `pay:${auth.uid}`, 15, 600);
  if (!rl.allowed) {
    return jsonResponse({ success: false, error: 'Too many payment attempts. Please wait before retrying.' }, 429);
  }

  const parsedLegacy = await readJsonBodyWithLimit(request, 256 * 1024);
  if (parsedLegacy.tooLarge) return jsonResponse({ success: false, error: 'Request payload too large.' }, 413);
  if (parsedLegacy.invalidJson) return jsonResponse({ success: false, error: 'Invalid JSON request payload.' }, 400);
  const body = parsedLegacy.body;
  const {
    listingId,
    draftListing,
    type = 'posting',
    packageId,
    packageName,
    amountUgx: requestedAmount,
    customerName,
    customerEmail,
    customerPhone,
  } = body;

  const reqTypeLower = String(type || 'posting').toLowerCase();
  const isSubscriptionPayment = ['subscription', 'subscription_purchase', 'subscription_renewal', 'subscription_upgrade'].includes(reqTypeLower);
  const isRenewal = reqTypeLower === 'renewal';
  const resolvedPackageId = isRenewal ? 'renew' : String(packageId || draftListing?.packageId || 'standard');
  if (isSubscriptionPayment && !isEligibleWorkerSubscriptionPackage(resolvedPackageId)) {
    return jsonResponse({ success: false, error: 'Subscriptions are only available for Bronze, Business Pro Pack, Business Golden, and Diamond.' }, 400);
  }
  const amountUgx = await resolveAuthoritativeFeeUgx(
    db,
    resolvedPackageId,
    type,
    Number(requestedAmount || 0),
    isAdminToken(auth, env)
  );

  const listingTitle = sanitizeWorkerText(
    draftListing?.title || (isSubscriptionPayment ? `${packageName || 'Package'} Subscription` : isRenewal ? 'Ad Re-subscription' : 'Marketplace Advertisement'),
    120
  );
  const resolvedPackageName = sanitizeWorkerText(packageName || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad'), 80);
  const payerName = sanitizeWorkerText(customerName || draftListing?.sellerName || auth.name, 100) || 'Kumpi Market Member';
  const rawPhone = sanitizeWorkerText(customerPhone || draftListing?.sellerPhone, 30).replace(/[\s\-()]/g, '').trim();
  const payerPhone = normalizeUgandaPhone(rawPhone) || '+256700000000';
  const rawEmail = String(auth.email || (typeof customerEmail === 'string' ? customerEmail.trim() : '')).trim();
  const payerEmail =
    rawEmail && !rawEmail.includes('guest@')
      ? rawEmail
      : `seller_${payerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
  const reference = `JJPAY-${isSubscriptionPayment ? 'SUB' : isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const runtimeOrigin = 'https://www.kumpimarketuganda.com';

  const legacyCreatePayload: Record<string, any> = {
    amount: amountUgx,
    currency: 'UGX',
    payment_method: 'mobile_money',
    description: isSubscriptionPayment
      ? `Kumpi Market ${resolvedPackageName} Subscription`
      : isRenewal
        ? `Kumpi Market Ad Renewal: ${listingTitle.slice(0, 40)}`
        : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
    customer_name: payerName,
    customer_email: payerEmail,
    customer_phone: payerPhone,
    redirect_url: `${runtimeOrigin}/?kmu_pay_return=1`,
    cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
    webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`,
  };

  const callLegacyCreate = (payloadObj: Record<string, any>) =>
    fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${secretKey}`,
      },
      body: JSON.stringify(payloadObj),
    });

  let upstreamRes = await callLegacyCreate(legacyCreatePayload);
  if (upstreamRes.status === 400 || upstreamRes.status === 422) {
    const retryPayload = { ...legacyCreatePayload };
    delete retryPayload.payment_method;
    upstreamRes = await callLegacyCreate(retryPayload);
  }

  const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
  const jjumaData = upstreamJson?.data || upstreamJson;

  if (upstreamRes.ok && jjumaData?.transaction_id) {
    const jjumaTxnId = String(jjumaData.transaction_id);
    const jjumaRef = String(jjumaData.reference || reference);
    if (db && isSubscriptionPayment) {
      try {
        await ensureD1Schema(db);
        const pendingKey = `pending_intent_${jjumaTxnId}`;
        const modeLabel = reqTypeLower === 'subscription_renewal' ? 'renewal' : reqTypeLower === 'subscription_upgrade' ? 'upgrade' : 'purchase';
        await db
          .prepare(
            `INSERT OR REPLACE INTO subscription_payment_locks (payment_key, subscription_id, user_id, package_id, created_at)
             VALUES (?, ?, ?, ?, ?)`
          )
          .bind(pendingKey, `pending_${modeLabel}:${payerPhone}`, auth.uid, resolvedPackageId, nowIso())
          .run();
      } catch {}
    }
    return jsonResponse(
      {
        success: true,
        transaction: {
          id: jjumaTxnId,
          reference: jjumaRef,
          listingId: listingId || `draft_${Date.now()}`,
          listingTitle,
          sellerId: auth.uid,
          sellerName: payerName,
          amountUgx,
          currency: 'UGX',
          provider: 'jjuma_pay',
          accountOrPhone: payerPhone,
          status: 'pending',
          packageId: resolvedPackageId,
          packageName: resolvedPackageName,
          idempotencyKey: `idem_jjuma_${jjumaTxnId}`,
          createdAt: nowIso(),
          receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
        },
        transactionId: jjumaTxnId,
        reference: jjumaRef,
        amountUgx,
        checkoutUrl: sanitizeWorkerCheckoutUrl(jjumaData.checkout_url || jjumaData.payment_url || ''),
      },
      201
    );
  }

  return jsonResponse(
    {
      success: false,
      error: sanitizeMessage(
        upstreamJson?.detail || upstreamJson?.message || upstreamJson?.error,
        'Unable to initialize Jjuma Pay API session.'
      ),
    },
    upstreamRes.status || 502
  );
}

async function handleLegacyJjumaConfig(request: Request, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'GET, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('GET, OPTIONS') });
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, OPTIONS');

  const db = resolveD1Binding(env);
  const postingFeeUgx = await resolveAuthoritativeFeeUgx(db, 'standard', 'posting', 0, false);
  const renewalFeeUgx = await resolveAuthoritativeFeeUgx(db, 'renew', 'renewal', 0, false);
  return jsonResponse({
    apiConfigured: Boolean(String(env.JJUMA_SECRET_KEY || '').trim()),
    publicKey: String(env.JJUMA_PUBLIC_KEY || '').trim(),
    postingFeeUgx,
    renewalFeeUgx,
  });
}

async function handleLegacyJjumaVerify(request: Request, identifier: string, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'GET, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('GET, OPTIONS') });
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, OPTIONS');

  const auth = await verifyFirebaseRequestToken(request, env);
  if (!auth) {
    return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
  }

  const cleanId = decodeURIComponent(identifier || '').trim();
  if (!cleanId) return jsonResponse({ error: 'Payment identifier is required' }, 400);

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  if (!secretKey) {
    return jsonResponse({ success: false, verified: false, status: 'pending', message: 'Payment verification secret not configured.' }, 503);
  }

  try {
    const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(cleanId)}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${secretKey}` },
    });
    if (upstreamRes.ok) {
      const upstreamDetails: any = await upstreamRes.json().catch(() => ({}));
      const dataObj = upstreamDetails?.data || upstreamDetails || {};
      const txEmail = String(dataObj.customer_email || upstreamDetails?.customer_email || '').trim().toLowerCase();
      const authEmail = String(auth.email || '').trim().toLowerCase();
      if (!isAdminToken(auth, env) && txEmail && authEmail && txEmail !== authEmail && !txEmail.startsWith('seller_')) {
        return jsonResponse({ success: false, error: 'Forbidden: payment does not belong to your account.' }, 403);
      }
      const status = String(dataObj.status || upstreamDetails?.status || '').toLowerCase();
      const isPaid = status === 'success' || status === 'completed' || status === 'paid' || dataObj.paid === true;
      if (isPaid) {
        return jsonResponse({
          success: true,
          verified: true,
          status: 'successful',
          transactionId: dataObj.transaction_id || cleanId,
          reference: dataObj.reference || cleanId,
          amountUgx: Number(dataObj.amount || 0) || undefined,
          message: 'Payment verified and confirmed by Jjuma Pay!',
        });
      }
    }
    return jsonResponse({
      success: false,
      verified: false,
      status: 'pending',
      message: 'Payment verification pending. Please complete confirmation on your phone.',
    });
  } catch {
    return jsonResponse({
      success: false,
      verified: false,
      status: 'pending',
      message: 'Unable to reach Jjuma Pay verification right now. Retrying...',
    });
  }
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase().replace(/^sha256=/, '');
  const cleanB = b.trim().toLowerCase().replace(/^sha256=/, '');
  if (!cleanA || !cleanB || cleanA.length !== cleanB.length) return false;
  let diff = 0;
  for (let i = 0; i < cleanA.length; i++) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

async function handleJjumaWebhook(request: Request, env: Env): Promise<Response> {
  const corsHeaders = (methods = 'GET, POST, OPTIONS') => buildWorkerCorsHeaders(request, methods, env);
  const jsonResponse = (data: unknown, status = 200, methods = 'GET, POST, OPTIONS') =>
    workerJsonResponse(request, env, data, status, methods);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('GET, POST, OPTIONS') });
  const webhookSecret = String(env.JJUMA_WEBHOOK_SECRET || '').trim();

  if (request.method === 'GET') {
    return jsonResponse({
      status: 'ok',
      endpoint: '/api/webhooks/jjuma',
      configured: Boolean(webhookSecret),
    });
  }

  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, POST, OPTIONS');
  if (!webhookSecret) {
    return jsonResponse({ status: 'error', error: 'JJUMA_WEBHOOK_SECRET is not configured on the server.' }, 503);
  }

  try {
    const rawRead = await readTextBodyWithLimit(request, 128 * 1024);
    if (rawRead.tooLarge) {
      return jsonResponse({ status: 'error', error: 'Webhook payload too large' }, 413);
    }
    const rawBody = rawRead.text;
    const signature = String(
      request.headers.get('x-jjuma-signature') || request.headers.get('x-signature') || ''
    ).trim();

    if (!signature) {
      return jsonResponse({ status: 'error', error: 'Missing webhook signature' }, 401);
    }

    const timestampHeader = String(request.headers.get('x-jjuma-timestamp') || '').trim();
    if (!timestampHeader) {
      return jsonResponse({ status: 'error', error: 'Missing webhook timestamp' }, 401);
    }
    const tsMs = Date.parse(timestampHeader);
    if (Number.isNaN(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
      return jsonResponse({ status: 'error', error: 'Stale or invalid webhook timestamp' }, 401);
    }

    // JJuma signs the exact timestamp + raw body; never accept an unsigned-format fallback.
    const signedPayload = `${timestampHeader}.${rawBody}`;
    const computed = await hmacSha256Hex(webhookSecret, signedPayload);
    if (!timingSafeEqualHex(computed, signature)) {
      return jsonResponse({ status: 'error', error: 'Invalid webhook signature' }, 401);
    }

    const event = rawBody ? JSON.parse(rawBody) : {};
    const eventName = String(request.headers.get('x-jjuma-event') || event?.event || '').trim().toLowerCase();
    const eventId = String(event?.event_id || event?.delivery_id || request.headers.get('x-jjuma-delivery-id') || '').trim();
    const eventData = event?.data || event;

    if (eventName === 'webhook.test') {
      return jsonResponse({ status: 'ok', received: true, test: true, signatureVerified: true });
    }
    if (!eventId || eventId.length > 200) {
      return jsonResponse({ status: 'error', error: 'Missing or invalid webhook event/delivery ID' }, 400);
    }

    const db = resolveD1Binding(env);
    if (!db) {
      return jsonResponse({ status: 'error', error: 'Payment database is unavailable; webhook was not processed.' }, 503);
    }
    if (!(await ensureD1Schema(db))) {
      return jsonResponse({ status: 'error', error: 'Payment database schema is unavailable; webhook was not processed.' }, 503);
    }
    if (db) {
      if (eventId) {
        const seen = await db
          .prepare(`SELECT event_id FROM webhook_events WHERE event_id = ? LIMIT 1`)
          .bind(eventId)
          .first<{ event_id: string }>()
          .catch(() => null);
        if (seen?.event_id) {
          return jsonResponse({ status: 'ok', duplicate: true, eventId });
        }
      }
    }

    const dataType = String(eventData?.type || '').toLowerCase();
    const isWithdrawalEvent =
      eventName.startsWith('withdrawal.') ||
      eventName.startsWith('payout.') ||
      eventName.startsWith('transfer.') ||
      dataType === 'third_party_payout' ||
      dataType === 'withdrawal' ||
      dataType === 'payout' ||
      Boolean(eventData?.payout_status);

    if (isWithdrawalEvent && db) {
      const jjumaId = String(eventData?.id || '').trim();
      const merchantRef = String(eventData?.merchant_reference || eventData?.reference || '').trim();
      const idemKey = String(eventData?.idempotency_key || '').trim();
      const lookupIds = [jjumaId, merchantRef, idemKey].filter(Boolean);

      let matchedRow: { raw_json: string } | null = null;
      for (const lid of lookupIds) {
        matchedRow = await db
          .prepare(`SELECT raw_json FROM ambassador_withdrawals WHERE id = ? OR jjuma_reference = ? OR transaction_ref = ? LIMIT 1`)
          .bind(lid, lid, lid)
          .first<{ raw_json: string }>()
          .catch(() => null);
        if (matchedRow?.raw_json) break;
      }

      if (matchedRow?.raw_json) {
        const w = JSON.parse(matchedRow.raw_json);
        let authData = eventData;
        const verifyTarget = jjumaId || merchantRef || idemKey || w.jjumaReference || w.transactionRef || w.id;
        if (getJjumaPayoutSecretKey(env) && verifyTarget) {
          const verified = await lookupJjumaPayoutInWorker(
            env,
            verifyTarget,
            dataType === 'withdrawal' ? 'withdrawal' : 'payout'
          );
          if (verified.ok && verified.data) {
            authData = verified.data;
          }
        }
        const nextStatus = mapJjumaStatusToAmbassadorWithdrawal(
          authData?.status || eventData?.status,
          authData?.provider_confirmed ?? eventData?.provider_confirmed,
          authData?.payout_status || eventData?.payout_status
        );
        const failureReasonRaw =
          authData?.failure_reason ||
          eventData?.failure_reason ||
          authData?.reason ||
          eventData?.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextStatus)
            ? (authData?.message || eventData?.message || authData?.error || eventData?.error || 'Payout failed at JjumaPay')
            : '');
        await reconcileAmbassadorWithdrawalInWorker(db, w, {
          nextStatus,
          payoutStatus: String(authData?.payout_status || eventData?.payout_status || ''),
          jjumaReference: String(authData?.id || jjumaId || w.jjumaReference || ''),
          jjumaFailureReason: failureReasonRaw ? sanitizeWorkerText(failureReasonRaw, 280) : undefined,
          jjumaFeeUgx: typeof authData?.total_fee === 'number' ? authData.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeWorkerText(
            failureReasonRaw || w.adminNote || `Webhook ${eventName || 'update'}: ${nextStatus}`,
            280
          ),
          actorId: 'webhook_jjuma',
          actorName: `JjumaPay Webhook (${eventName || 'payout'})`,
        });
      }

      if (eventId) {
        await db
          .prepare(`INSERT OR IGNORE INTO webhook_events (event_id, event_name, received_at) VALUES (?, ?, ?)`)
          .bind(eventId, eventName || 'withdrawal', nowIso())
          .run()
          .catch(() => {});
      }
      return jsonResponse({ status: 'ok', received: true, signatureVerified: true, event: eventName });
    }

    const status = String(eventData?.status || event?.status || '').toLowerCase();
    const transactionId = String(eventData?.transaction_id || eventData?.id || '').trim();
    const reference = String(eventData?.transaction_reference || eventData?.reference || event?.reference || '').trim();
    const amountUgx = Number(eventData?.source_amount ?? eventData?.amount ?? 0);

    if (
      db &&
      ['success', 'successful', 'completed', 'paid'].includes(status) &&
      (transactionId || reference)
    ) {
      const existing = await db
        .prepare(`SELECT raw_json FROM payments WHERE id = ? OR reference = ? LIMIT 1`)
        .bind(transactionId || reference, reference || transactionId)
        .first<{ raw_json: string }>()
        .catch(() => null);
      if (existing?.raw_json) {
        try {
          const prev = JSON.parse(existing.raw_json);
          if (String(prev?.status || '').toLowerCase() !== 'successful') {
            await runBatchMutations(
              db,
              buildPaymentMutation({
                ...prev,
                status: 'successful',
                webhookVerified: true,
                completedAt: prev.completedAt || nowIso(),
              })
            );
          }
        } catch {}
      } else if (transactionId) {
        const payId = `webhook_${transactionId}`;
        await runBatchMutations(
          db,
          buildPaymentMutation({
            id: payId,
            reference: reference || transactionId,
            amountUgx: Number.isFinite(amountUgx) && amountUgx > 0 ? amountUgx : 0,
            currency: 'UGX',
            provider: 'jjuma_pay',
            status: 'successful',
            webhookVerified: true,
            createdAt: nowIso(),
            completedAt: nowIso(),
          })
        );
      }

      // If this webhook matches a pending subscription checkout intent, auto-activate idempotently
      if (transactionId) {
        try {
          const pendingLock = await db
            .prepare(`SELECT subscription_id, user_id, package_id FROM subscription_payment_locks WHERE payment_key = ? LIMIT 1`)
            .bind(`pending_intent_${transactionId}`)
            .first<{ subscription_id: string; user_id: string; package_id: string }>()
            .catch(() => null);
          if (pendingLock?.user_id && pendingLock?.package_id && pendingLock.subscription_id?.startsWith('pending_')) {
            const meta = pendingLock.subscription_id.slice('pending_'.length).split(':');
            const mode = ['renewal', 'upgrade'].includes(meta[0]) ? (meta[0] as 'renewal' | 'upgrade') : 'purchase';
            await activateOrUpdateSubscriptionInWorker(db, {
              userId: pendingLock.user_id,
              userPhone: meta[1] || '',
              packageId: pendingLock.package_id,
              mode,
              paymentReference: reference || transactionId,
              transactionId,
              amountUgx: Number.isFinite(amountUgx) && amountUgx > 0 ? amountUgx : 0,
              actorId: pendingLock.user_id,
              actorName: 'Webhook Activation',
              actorRole: 'system',
              provider: 'jjuma_pay',
            });
          }
        } catch {}
      }
    }

    if (db && eventId) {
      await db
        .prepare(`INSERT OR IGNORE INTO webhook_events (event_id, event_name, received_at) VALUES (?, ?, ?)`)
        .bind(eventId, eventName || 'payment', nowIso())
        .run()
        .catch(() => {});
    }

    return jsonResponse({
      status: 'ok',
      received: true,
      signatureVerified: true,
      paymentStatus: status || 'unknown',
      transactionId,
      reference,
    });
  } catch {
    return jsonResponse({ status: 'error', error: 'Malformed webhook payload' }, 400);
  }
}

function applyAssetHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=(self "https://checkout.flutterwave.com" "https://checkout-v3.flutterwave.com" "https://pay.jjuma.com")');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  if (pathname.endsWith('.apk')) {
    headers.set('Content-Type', 'application/vnd.android.package-archive');
    headers.set('Content-Disposition', 'attachment; filename="KumpiMarketUganda.apk"');
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');
  } else if (
    pathname === '/' ||
    pathname === '/index.html' ||
    pathname === '/version.json' ||
    pathname === '/sw.js' ||
    pathname.endsWith('webmanifest') ||
    pathname.endsWith('manifest.json')
  ) {
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    headers.set('Pragma', 'no-cache');
    headers.set('Expires', '0');
    if (pathname === '/version.json') {
      headers.set('Content-Type', 'application/json; charset=utf-8');
    } else if (pathname === '/sw.js') {
      headers.set('Content-Type', 'text/javascript; charset=utf-8');
    } else if (pathname.endsWith('webmanifest') || pathname.endsWith('manifest.json')) {
      headers.set('Content-Type', 'application/manifest+json; charset=utf-8');
    }
  } else if (
    pathname.startsWith('/assets/') ||
    /\.(js|css|png|jpg|jpeg|gif|ico|svg|webp|woff|woff2)$/i.test(pathname)
  ) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleListingsRest(request: Request, url: URL, env: Env): Promise<Response> {
  const methods = 'GET, POST, PUT, DELETE, OPTIONS';
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildWorkerCorsHeaders(request, methods, env) });
  }

  const pathname = url.pathname.replace(/\/+$/, '');
  const idMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
  const listingId = idMatch ? decodeURIComponent(idMatch[1]).trim() : '';

  const buildSubHeaders = () => {
    const headers = new Headers();
    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
    if (authHeader) headers.set('Authorization', authHeader);
    const passcodeToken =
      request.headers.get('X-Admin-Passcode-Token') || request.headers.get('x-admin-passcode-token');
    if (passcodeToken) headers.set('X-Admin-Passcode-Token', passcodeToken);
    const origin = request.headers.get('Origin');
    if (origin) headers.set('Origin', origin);
    headers.set('Accept', 'application/json');
    return headers;
  };

  if (request.method === 'GET' && !listingId) {
    const d1Url = new URL(`${url.origin}/api/d1`);
    url.searchParams.forEach((v, k) => d1Url.searchParams.append(k, v));
    d1Url.searchParams.set('action', 'listings');
    const subReq = new Request(d1Url.toString(), { method: 'GET', headers: buildSubHeaders() });
    const d1Res = await handleD1(subReq, d1Url, env);
    const json = (await d1Res.json().catch(() => null)) as { listings?: any[]; error?: string } | null;
    if (!d1Res.ok) {
      return workerJsonResponse(request, env, json || { error: 'Failed to load listings' }, d1Res.status, methods);
    }
    return workerJsonResponse(request, env, Array.isArray(json?.listings) ? json.listings : [], 200, methods);
  }

  if (request.method === 'GET' && listingId) {
    const d1Url = new URL(`${url.origin}/api/d1?action=listing&id=${encodeURIComponent(listingId)}`);
    const subReq = new Request(d1Url.toString(), { method: 'GET', headers: buildSubHeaders() });
    const d1Res = await handleD1(subReq, d1Url, env);
    const json = (await d1Res.json().catch(() => null)) as { listing?: any; error?: string } | null;
    const listing = json?.listing || null;
    if (!listing) {
      return workerJsonResponse(request, env, { error: 'Advertisement not found' }, 404, methods);
    }
    const allListingsUrl = new URL(`${url.origin}/api/d1?action=listings`);
    const allListingsReq = new Request(allListingsUrl.toString(), { method: 'GET', headers: buildSubHeaders() });
    const allRes = await handleD1(allListingsReq, allListingsUrl, env);
    const allJson = (await allRes.json().catch(() => null)) as { listings?: any[] } | null;
    const all = Array.isArray(allJson?.listings) ? allJson.listings : [];
    const similar = all.filter((l: any) => l.id !== listingId && l.categoryId === listing.categoryId && l.status === 'active').slice(0, 10);
    const sellerListings = all.filter((l: any) => l.sellerId === listing.sellerId && l.id !== listingId && l.status === 'active').slice(0, 10);

    return workerJsonResponse(request, env, { listing, similar, sellerListings }, 200, methods);
  }

  if (request.method === 'POST' && !listingId) {
    const parsed = await readJsonBodyWithLimit(request, 6 * 1024 * 1024);
    if (parsed.tooLarge) {
      return workerJsonResponse(request, env, { success: false, error: 'Request payload too large.' }, 413, methods);
    }
    if (parsed.invalidJson) {
      return workerJsonResponse(request, env, { success: false, error: 'Invalid JSON request payload.' }, 400, methods);
    }
    const rawBody = parsed.body || {};
    const generatedId = `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const listingPayload = {
      ...rawBody,
      id: String(rawBody.id || generatedId).trim(),
      createdAt: rawBody.createdAt || nowIso(),
    };
    const d1Url = new URL(`${url.origin}/api/d1?action=create-listing`);
    const headers = buildSubHeaders();
    headers.set('Content-Type', 'application/json');
    const subReq = new Request(d1Url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ listing: listingPayload }),
    });
    const d1Res = await handleD1(subReq, d1Url, env);
    const json = (await d1Res.json().catch(() => null)) as { success?: boolean; listing?: any; error?: string } | null;
    if (!d1Res.ok || !json?.listing) {
      return workerJsonResponse(
        request,
        env,
        json || { success: false, error: 'Failed to create listing.' },
        d1Res.ok ? 502 : d1Res.status,
        methods
      );
    }
    return workerJsonResponse(request, env, json.listing, 201, methods);
  }

  if (request.method === 'PUT' && listingId) {
    const parsed = await readJsonBodyWithLimit(request, 6 * 1024 * 1024);
    if (parsed.tooLarge) {
      return workerJsonResponse(request, env, { success: false, error: 'Request payload too large.' }, 413, methods);
    }
    if (parsed.invalidJson) {
      return workerJsonResponse(request, env, { success: false, error: 'Invalid JSON request payload.' }, 400, methods);
    }
    const d1Url = new URL(`${url.origin}/api/d1?action=update-listing`);
    const headers = buildSubHeaders();
    headers.set('Content-Type', 'application/json');
    const subReq = new Request(d1Url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ id: listingId, patch: parsed.body || {} }),
    });
    const d1Res = await handleD1(subReq, d1Url, env);
    const json = (await d1Res.json().catch(() => null)) as { success?: boolean; listing?: any; error?: string } | null;
    if (!d1Res.ok || !json?.listing) {
      return workerJsonResponse(
        request,
        env,
        json || { success: false, error: 'Failed to update advertisement.' },
        d1Res.ok ? 404 : d1Res.status,
        methods
      );
    }
    return workerJsonResponse(request, env, json.listing, 200, methods);
  }

  if (request.method === 'DELETE' && listingId) {
    const d1Url = new URL(`${url.origin}/api/d1?action=delete-listing`);
    const headers = buildSubHeaders();
    headers.set('Content-Type', 'application/json');
    const subReq = new Request(d1Url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({ id: listingId }),
    });
    const d1Res = await handleD1(subReq, d1Url, env);
    const json = (await d1Res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
    const ok = Boolean(d1Res.ok && json?.success);
    return workerJsonResponse(
      request,
      env,
      {
        success: ok,
        deleted: ok,
        error: json?.error,
        message: ok ? 'Advertisement deleted successfully.' : json?.error || 'Failed to delete advertisement.',
      },
      d1Res.ok ? (ok ? 200 : 500) : d1Res.status,
      methods
    );
  }

  return workerJsonResponse(request, env, { success: false, error: 'Method not allowed' }, 405, methods);
}

export async function handleApiRequest(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (pathname === '/api/health' || pathname === '/api/health/') {
    return workerJsonResponse(request, env, {
      ok: true,
      provider: env.ASSETS ? 'cloudflare_workers' : 'cloudflare_pages',
      d1: Boolean(resolveD1Binding(env)),
      r2: Boolean(resolveR2Binding(env)),
      jjumaConfigured: Boolean(env.JJUMA_SECRET_KEY),
    });
  }

  if (pathname === '/api/listings' || pathname === '/api/listings/' || pathname.startsWith('/api/listings/')) {
    return handleListingsRest(request, url, env);
  }

  if (pathname === '/api/d1' || pathname === '/api/d1/') {
    return handleD1(request, url, env);
  }

  if (pathname === '/api/uploads' || pathname === '/api/uploads/') {
    return handleUploads(request, url, env);
  }

  if (pathname === '/api/jjuma' || pathname === '/api/jjuma/') {
    return handleJjuma(request, url, env);
  }

  if (pathname === '/api/payments/jjuma/config' || pathname === '/api/payments/jjuma/config/') {
    return handleLegacyJjumaConfig(request, env);
  }

  if (pathname === '/api/payments/jjuma/create' || pathname === '/api/payments/jjuma/create/') {
    return handleLegacyJjumaCreate(request, url, env);
  }

  if (pathname.startsWith('/api/payments/jjuma/verify/')) {
    const identifier = pathname.slice('/api/payments/jjuma/verify/'.length);
    return handleLegacyJjumaVerify(request, identifier, env);
  }

  if (pathname === '/api/webhooks/jjuma' || pathname === '/api/webhooks/jjuma/') {
    return handleJjumaWebhook(request, env);
  }

  const routeToD1Action = (d1Action: string) => {
    const d1Url = new URL(request.url);
    d1Url.pathname = '/api/d1';
    d1Url.searchParams.set('action', d1Action);
    const subReq = new Request(d1Url.toString(), request);
    return handleD1(subReq, d1Url, env);
  };

  if (pathname === '/api/subscriptions/me' || pathname === '/api/subscriptions/me/') {
    return routeToD1Action('user-subscription');
  }
  if (pathname === '/api/subscriptions/activate' || pathname === '/api/subscriptions/activate/') {
    return routeToD1Action('activate-subscription');
  }
  if (pathname === '/api/subscriptions/repost' || pathname === '/api/subscriptions/repost/') {
    return routeToD1Action('repost-subscription-listing');
  }
  if (pathname === '/api/subscriptions/replace' || pathname === '/api/subscriptions/replace/') {
    return routeToD1Action('replace-subscription-listing');
  }
  if (pathname === '/api/admin/subscriptions' || pathname === '/api/admin/subscriptions/') {
    return routeToD1Action('admin-subscriptions');
  }
  if (pathname === '/api/admin/subscriptions/manage' || pathname === '/api/admin/subscriptions/manage/') {
    return routeToD1Action('admin-manage-subscription');
  }

  return null;
}

let lastWorkerMaintenanceMs = 0;

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil(p: Promise<any>): void }): Promise<Response> {
    try {
      const db = resolveD1Binding(env);
      const bucket = resolveR2Binding(env);
      const nowMs = Date.now();
      if (db && nowMs - lastWorkerMaintenanceMs >= 120_000) {
        lastWorkerMaintenanceMs = nowMs;
        const p = Promise.all([
          purgeExpiredListingsInWorker(db, bucket, env),
          enforceSubscriptionExpiryInWorker(db),
        ]).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(p);
        } else {
          void p;
        }
      }

      const apiRes = await handleApiRequest(request, env);
      if (apiRes) return apiRes;

      const url = new URL(request.url);
      const adId = url.searchParams.get('ad');
      if (env.ASSETS) {
        const assetResponse = await env.ASSETS.fetch(request);
        if (adId && assetResponse.ok && (assetResponse.headers.get('content-type') || '').includes('text/html')) {
          try {
            let html = await assetResponse.text();
            const db = resolveD1Binding(env);
            if (db) {
              const row = await db.prepare(`SELECT * FROM listings WHERE id = ? AND status = 'active' LIMIT 1`).bind(adId).first<any>();
              let parsedAd: any = null;
              if (row?.raw_json) {
                try {
                  parsedAd = JSON.parse(row.raw_json);
                } catch {}
              }
              if (row && parsedAd?.sellerSuspended !== true) {
                const priceDisplay = row.price ? Number(row.price).toLocaleString() : 'Negotiable';
                const title = `${row.title} - UGX ${priceDisplay} | Kumpi Market Uganda`;
                const description = `Buy ${row.title} for UGX ${priceDisplay} in ${row.district || 'Uganda'}. Connect directly with verified sellers on Kumpi Market Uganda.`;
                // D1 stores listing photos in images_json; raw_json preserves the full payload.
                const parseImageList = (value: unknown): any[] => {
                  if (Array.isArray(value)) return value;
                  if (typeof value === 'string') {
                    try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
                  }
                  return [];
                };
                const canonicalOrigin = 'https://www.kumpimarketuganda.com';
                const fallbackImage = `${canonicalOrigin}/assets/aistudio/Gradient_Circular_Commerce_Emblem_8bbda444.png`;
                const resolveWorkerShareImageUrl = (rawVal: unknown): string => {
                  if (typeof rawVal !== 'string') return '';
                  const trimmed = rawVal.trim();
                  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';
                  if (/^(?:data|blob|javascript|vbscript):/i.test(trimmed)) return '';
                  const uploadsIdx = trimmed.indexOf('/api/uploads?key=');
                  if (uploadsIdx !== -1) {
                    const suffix = trimmed.slice(uploadsIdx);
                    const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
                    if (!rawKey || rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) return '';
                    return `${canonicalOrigin}${suffix}`;
                  }
                  if (trimmed.startsWith('kyc/') || trimmed.startsWith('avatars/')) return '';
                  if (trimmed.startsWith('listings/')) {
                    return `${canonicalOrigin}/api/uploads?key=${encodeURIComponent(trimmed)}`;
                  }
                  if (trimmed.startsWith('api/uploads')) {
                    return `${canonicalOrigin}/${trimmed}`;
                  }
                  if (trimmed.startsWith('/')) {
                    return trimmed.startsWith('//') ? '' : `${canonicalOrigin}${trimmed}`;
                  }
                  if (!isSafeWorkerMediaUrl(trimmed)) return '';
                  try {
                    const parsed = new URL(trimmed);
                    const host = parsed.hostname.toLowerCase();
                    if (host === 'kumpimarketuganda.com' || host === 'www.kumpimarketuganda.com') {
                      return `${canonicalOrigin}${parsed.pathname}${parsed.search}`;
                    }
                    return parsed.protocol === 'http:' ? `https://${parsed.host}${parsed.pathname}${parsed.search}` : parsed.toString();
                  } catch {
                    return '';
                  }
                };

                const imgs = parseImageList(parsedAd?.images || parsedAd?.imageUrls || row.images_json || row.images);
                let resolvedImg = '';
                for (const candidate of imgs) {
                  resolvedImg = resolveWorkerShareImageUrl(candidate);
                  if (resolvedImg) break;
                }
                const isListingPhoto = Boolean(resolvedImg);
                const image = resolvedImg || fallbackImage;
                const lowerImg = image.toLowerCase();
                const imageMime = lowerImg.includes('.png')
                  ? 'image/png'
                  : lowerImg.includes('.webp')
                    ? 'image/webp'
                    : lowerImg.includes('.gif')
                      ? 'image/gif'
                      : 'image/jpeg';
                const imageWidth = isListingPhoto ? '1080' : '1254';
                const imageHeight = isListingPhoto ? '810' : '1254';
                const shareUrl = `${canonicalOrigin}/?ad=${encodeURIComponent(adId)}`;

                const esc = (s: string) =>
                  String(s || '')
                    .replace(/&/g, '&amp;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                const titleText = String(row.title || 'Kumpi Market Uganda');
                html = html
                  .replace(/<title>.*?<\/title>/i, `<title>${esc(title)}</title>`)
                  .replace(/<meta name="description" content=".*?"\s*\/?>/i, `<meta name="description" content="${esc(description)}" />`)
                  .replace(/<link rel="canonical" href=".*?"\s*\/?>/i, `<link rel="canonical" href="${esc(shareUrl)}" />`)
                  .replace(/<meta property="og:title" content=".*?"\s*\/?>/i, `<meta property="og:title" content="${esc(title)}" />`)
                  .replace(/<meta property="og:description" content=".*?"\s*\/?>/i, `<meta property="og:description" content="${esc(description)}" />`)
                  .replace(/<meta property="og:type" content=".*?"\s*\/?>/i, `<meta property="og:type" content="product" />`)
                  .replace(/<meta property="og:image" content=".*?"\s*\/?>/i, `<meta property="og:image" content="${esc(image)}" />`)
                  .replace(/<meta property="og:image:secure_url" content=".*?"\s*\/?>/i, `<meta property="og:image:secure_url" content="${esc(image)}" />`)
                  .replace(/<meta property="og:image:type" content=".*?"\s*\/?>/i, `<meta property="og:image:type" content="${esc(imageMime)}" />`)
                  .replace(/<meta property="og:image:width" content=".*?"\s*\/?>/i, `<meta property="og:image:width" content="${esc(imageWidth)}" />`)
                  .replace(/<meta property="og:image:height" content=".*?"\s*\/?>/i, `<meta property="og:image:height" content="${esc(imageHeight)}" />`)
                  .replace(/<meta property="og:image:alt" content=".*?"\s*\/?>/i, `<meta property="og:image:alt" content="${esc(titleText)}" />`)
                  .replace(/<meta property="og:url" content=".*?"\s*\/?>/i, `<meta property="og:url" content="${esc(shareUrl)}" />`)
                  .replace(/<meta name="twitter:url" content=".*?"\s*\/?>/i, `<meta name="twitter:url" content="${esc(shareUrl)}" />`)
                  .replace(/<meta name="twitter:title" content=".*?"\s*\/?>/i, `<meta name="twitter:title" content="${esc(title)}" />`)
                  .replace(/<meta name="twitter:description" content=".*?"\s*\/?>/i, `<meta name="twitter:description" content="${esc(description)}" />`)
                  .replace(/<meta name="twitter:image" content=".*?"\s*\/?>/i, `<meta name="twitter:image" content="${esc(image)}" />`)
                  .replace(/<meta name="twitter:image:alt" content=".*?"\s*\/?>/i, `<meta name="twitter:image:alt" content="${esc(titleText)}" />`);
              }
            }
            return applyAssetHeaders(
              new Response(request.method === 'HEAD' ? null : html, {
                status: assetResponse.status,
                headers: assetResponse.headers
              }),
              url.pathname
            );
          } catch {}
        }
        return applyAssetHeaders(assetResponse, url.pathname);
      }

      return workerJsonResponse(request, env, { error: 'Not found' }, 404);
    } catch {
      return workerJsonResponse(request, env, { success: false, error: 'Internal server error' }, 500);
    }
  },
  async scheduled(_event: any, env: Env, ctx: { waitUntil(p: Promise<any>): void }): Promise<void> {
    const db = resolveD1Binding(env);
    const bucket = resolveR2Binding(env);
    if (db) {
      ctx.waitUntil(
        Promise.all([
          purgeExpiredListingsInWorker(db, bucket, env),
          enforceSubscriptionExpiryInWorker(db),
        ]).catch(() => {})
      );
    }
  },
};
