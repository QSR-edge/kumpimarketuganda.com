import crypto from 'crypto';
import {
  ADMIN_EMAIL,
  extractBearerToken,
  isAdminToken,
  verifyFirebaseIdToken,
  type VerifiedFirebaseToken,
} from '../server/firebaseJwt.js';

interface D1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
  configured: boolean;
  usersDatabaseId?: string;
  usersDatabaseName?: string;
  usersDbDedicated?: boolean;
}

function getD1Config(): D1Config {
  const accountId = (
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    process.env.R2_ACCOUNT_ID ||
    process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
    ''
  ).trim();
  const databaseId = (
    process.env.CLOUDFLARE_D1_DATABASE_ID ||
    process.env.D1_DATABASE_ID ||
    'fac8c3eb-b26e-448b-a288-850ba3df904b'
  ).trim();
  const apiToken = (
    process.env.CLOUDFLARE_D1_API_TOKEN ||
    process.env.CLOUDFLARE_API_TOKEN ||
    ''
  ).trim();

  const usersDatabaseId = (
    process.env.CLOUDFLARE_USERS_D1_DATABASE_ID ||
    process.env.USERS_D1_DATABASE_ID ||
    ''
  ).trim();
  const usersDatabaseName = (process.env.CLOUDFLARE_USERS_D1_NAME || '').trim() || undefined;

  return {
    accountId,
    databaseId,
    apiToken,
    configured: Boolean(accountId && databaseId && apiToken),
    usersDatabaseId: usersDatabaseId || undefined,
    usersDatabaseName,
    usersDbDedicated: Boolean(usersDatabaseId),
  };
}

function getUsersD1Config(): D1Config {
  const main = getD1Config();
  const databaseId = main.usersDatabaseId || main.databaseId;
  return {
    ...main,
    databaseId,
    configured: Boolean(main.accountId && databaseId && main.apiToken),
  };
}

const DEFAULT_D1_PACKAGES: Record<string, Record<string, any>> = {
  standard: {
    id: 'standard',
    name: 'Standard',
    tagline: 'Single-product visibility in search & district listings',
    feeUgx: 5000,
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
    name: 'Agent',
    tagline: 'Built for independent agents & brokers selling high-value items',
    feeUgx: 20000,
    durationDays: 30,
    listingQuantity: 1,
    allowedAccountTypes: 'all',
    isActive: true,
    badge: 'Agent',
    features: [
      '1 agent-priority product listing',
      'Highlighted Agent contact card',
      '30 days priority lead matching',
      'Zero sales commission',
    ],
  },
  business_pro: {
    id: 'business_pro',
    name: 'Business Pro',
    tagline: 'Multi-item or single-product promotion for verified Uganda shops',
    feeUgx: 35000,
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

function normalizeD1PackagesMap(
  rawPackages?: Record<string, any> | null,
  settings?: Record<string, any> | null
): Record<string, Record<string, any>> {
  const merged: Record<string, Record<string, any>> = {};
  for (const [k, v] of Object.entries(DEFAULT_D1_PACKAGES)) {
    merged[k] = { ...v, features: [...(v.features || [])] };
  }
  if (rawPackages && typeof rawPackages === 'object') {
    for (const [rawKey, rawVal] of Object.entries(rawPackages)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
      if (rawKey === 'urgent') continue;
      const key = rawKey === 'business' ? 'business_pro' : rawKey;
      const base = merged[key] || {
        id: key,
        name: String(rawVal.name || key),
        tagline: String(rawVal.tagline || ''),
        feeUgx: Number(rawVal.feeUgx || 5000),
        durationDays: Number(rawVal.durationDays || 30),
        listingQuantity: Number(rawVal.listingQuantity || 1),
        allowedAccountTypes: rawVal.allowedAccountTypes || 'all',
        isActive: rawVal.isActive !== false,
        isRenewal: Boolean(rawVal.isRenewal || key === 'renew'),
        badge: rawVal.badge || key,
        features: Array.isArray(rawVal.features) ? rawVal.features.map(String) : [],
      };
      const isBizDefault = key === 'business_pro' || key === 'business_golden' || key === 'diamond';
      merged[key] = {
        ...base,
        ...rawVal,
        id: key,
        name: String(rawVal.name || base.name),
        tagline: String(rawVal.tagline ?? base.tagline),
        feeUgx: typeof rawVal.feeUgx === 'number' ? rawVal.feeUgx : base.feeUgx,
        durationDays: typeof rawVal.durationDays === 'number' ? rawVal.durationDays : base.durationDays,
        listingQuantity:
          typeof rawVal.listingQuantity === 'number' && rawVal.listingQuantity > 0
            ? rawVal.listingQuantity
            : (base.listingQuantity || 1),
        allowedAccountTypes: rawVal.allowedAccountTypes || (isBizDefault ? 'business' : base.allowedAccountTypes || 'all'),
        isActive: rawVal.isActive !== undefined ? Boolean(rawVal.isActive) : base.isActive !== false,
        isRenewal: Boolean(rawVal.isRenewal ?? base.isRenewal ?? key === 'renew'),
        features: Array.isArray(rawVal.features) && rawVal.features.length > 0 ? rawVal.features.map(String) : base.features,
      };
    }
  }
  if (settings && typeof settings.standardListingFeeUgx === 'number' && merged.standard && !rawPackages?.standard?.feeUgx) {
    merged.standard.feeUgx = settings.standardListingFeeUgx;
  }
  if (settings && typeof settings.renewalFeeUgx === 'number' && merged.renew && !rawPackages?.renew?.feeUgx) {
    merged.renew.feeUgx = settings.renewalFeeUgx;
  }
  return merged;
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
    permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true}',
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
    provider TEXT DEFAULT '',
    account_or_phone TEXT DEFAULT '',
    status TEXT DEFAULT 'pending',
    package_id TEXT DEFAULT '',
    created_at TEXT DEFAULT '',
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
  `CREATE TABLE IF NOT EXISTS firestore_documents (
    collection_name TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    PRIMARY KEY (collection_name, doc_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_listings_status_district ON listings(status, district)`,
  `CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_wanted_status ON wanted_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_payments_seller ON payments(seller_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp)`,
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
];

const USERS_ONLY_SCHEMA_STATEMENTS: string[] = [
  D1_SCHEMA_STATEMENTS[3],
  D1_SCHEMA_STATEMENTS[4],
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_privacy_user ON privacy_requests(user_id, created_at)`,
];

let schemaInitializedForDb = '';
let usersSchemaInitializedForDb = '';

async function d1QueryOnDatabase<T = any>(
  cfg: D1Config,
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  if (!cfg.configured) {
    return { success: false, results: [], error: 'Cloudflare D1 API token not configured' };
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params.length > 0 ? { sql, params } : { sql }),
  });

  const payload: any = await res.json().catch(() => ({}));
  if (!res.ok || payload?.success === false) {
    const errMsg =
      payload?.errors?.[0]?.message ||
      payload?.messages?.[0]?.message ||
      `Cloudflare D1 HTTP ${res.status}`;
    return { success: false, results: [], error: errMsg };
  }

  const first = Array.isArray(payload?.result) ? payload.result[0] : payload?.result;
  return {
    success: true,
    results: Array.isArray(first?.results) ? first.results : [],
    meta: first?.meta,
  };
}

async function d1Query<T = any>(
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  return d1QueryOnDatabase<T>(getD1Config(), sql, params);
}

async function usersD1Query<T = any>(
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  return d1QueryOnDatabase<T>(getUsersD1Config(), sql, params);
}

async function ensureD1Schema(force = false): Promise<{ ok: boolean; error?: string }> {
  const cfg = getD1Config();
  if (!cfg.configured) {
    return { ok: false, error: 'Cloudflare D1 API token not configured' };
  }
  if (!force && schemaInitializedForDb === cfg.databaseId) {
    return { ok: true };
  }

  const combined = `${D1_SCHEMA_STATEMENTS.join(';\n')};`;
  const res = await d1Query(combined);
  if (!res.success) {
    return { ok: false, error: res.error };
  }
  for (const stmt of USER_COLUMN_MIGRATIONS) {
    await d1Query(stmt).catch(() => {});
  }
  schemaInitializedForDb = cfg.databaseId;
  return { ok: true };
}

async function ensureUsersD1Schema(force = false): Promise<{ ok: boolean; error?: string }> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) {
    return { ok: false, error: 'Cloudflare Users D1 API token not configured' };
  }
  if (!ucfg.usersDbDedicated) {
    return ensureD1Schema(force);
  }
  if (!force && usersSchemaInitializedForDb === ucfg.databaseId) {
    return { ok: true };
  }
  const combined = `${USERS_ONLY_SCHEMA_STATEMENTS.join(';\n')};`;
  const res = await usersD1Query(combined);
  if (!res.success) {
    return { ok: false, error: res.error };
  }
  for (const stmt of USER_COLUMN_MIGRATIONS) {
    await usersD1Query(stmt).catch(() => {});
  }
  usersSchemaInitializedForDb = ucfg.databaseId;
  return { ok: true };
}

function nowIso(): string {
  return new Date().toISOString();
}

function isAdminEmail(email?: string): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

function sanitizeUserRecord(u: Record<string, any>): Record<string, any> {
  const { password: _pw, ...safe } = u || {};
  return safe;
}

function isOwnerOfRecord(
  auth: VerifiedFirebaseToken,
  callerUser: Record<string, any> | null,
  recordOwnerId: string
): boolean {
  if (!recordOwnerId) return false;
  if (recordOwnerId === auth.uid) return true;
  if (callerUser?.id && recordOwnerId === callerUser.id) return true;
  return false;
}

function buildCategoryMutation(cat: Record<string, any>): { sql: string; params: unknown[] }[] {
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
  ];
}

function buildListingMutation(ad: Record<string, any>): { sql: string; params: unknown[] }[] {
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
  ];
}

function buildSettingsMutation(s: Record<string, any>, docId = 'platform'): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(s);
  const ts = String(s.updatedAt || nowIso());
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
        String(s.siteName || 'Kumpi Market Uganda'),
        String(s.tagline || ''),
        String(s.defaultCurrency || 'UGX'),
        Number(s.standardListingFeeUgx || 0),
        Number(s.renewalFeeUgx || 0),
        Number(s.standardDurationDays || 30),
        s.freePostingEnabled ? 1 : 0,
        s.freeRenewalEnabled ? 1 : 0,
        JSON.stringify(s.packages && typeof s.packages === 'object' ? s.packages : {}),
        raw,
        ts,
      ],
    },
  ];
}

function buildUserMutation(user: Record<string, any>): { sql: string; params: unknown[] }[] {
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
              verification_status, verification_note, deletion_requested_at, deletion_reason, permissions_json,
              raw_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        raw,
        ts,
      ],
    },
  ];
}

function buildPrivacyRequestMutation(reqRec: Record<string, any>): { sql: string; params: unknown[] }[] {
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

function buildWantedMutation(w: Record<string, any>): { sql: string; params: unknown[] }[] {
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
  ];
}

function buildReportMutation(r: Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(r);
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
  ];
}

function buildConversationMutation(c: Record<string, any>): { sql: string; params: unknown[] }[] {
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
  ];
}

function buildPaymentMutation(p: Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(p);
  return [
    {
      sql: `INSERT INTO payments (
              id, reference, listing_id, listing_title, seller_id, seller_name,
              amount_ugx, currency, provider, account_or_phone, status, package_id,
              created_at, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              reference = excluded.reference,
              listing_id = excluded.listing_id,
              listing_title = excluded.listing_title,
              seller_id = excluded.seller_id,
              seller_name = excluded.seller_name,
              amount_ugx = excluded.amount_ugx,
              currency = excluded.currency,
              provider = excluded.provider,
              account_or_phone = excluded.account_or_phone,
              status = excluded.status,
              package_id = excluded.package_id,
              created_at = excluded.created_at,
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
        String(p.provider || ''),
        String(p.accountOrPhone || ''),
        String(p.status || 'pending'),
        String(p.packageId || ''),
        String(p.createdAt || nowIso()),
        raw,
      ],
    },
  ];
}

function buildAuditLogMutation(log: Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(log);
  return [
    {
      sql: `INSERT INTO audit_logs (
              id, actor_id, actor_name, actor_role, action, target_type, target_id, details, timestamp, raw_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              details = excluded.details,
              timestamp = excluded.timestamp,
              raw_json = excluded.raw_json`,
      params: [
        String(log.id),
        String(log.actorId || ''),
        String(log.actorName || ''),
        String(log.actorRole || ''),
        String(log.action || ''),
        String(log.targetType || ''),
        String(log.targetId || ''),
        String(log.details || ''),
        String(log.timestamp || nowIso()),
        raw,
      ],
    },
  ];
}

async function runMutations(mutations: { sql: string; params: unknown[] }[]): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || mutations.length === 0) return false;
  const schema = await ensureD1Schema();
  if (!schema.ok) return false;
  for (const m of mutations) {
    const r = await d1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}

async function runUserMutations(mutations: { sql: string; params: unknown[] }[]): Promise<boolean> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || mutations.length === 0) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of mutations) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}

async function getListingsFromD1(): Promise<{ ok: boolean; listings: Record<string, any>[] }> {
  const cfg = getD1Config();
  if (!cfg.configured) return { ok: false, listings: [] };
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM listings ORDER BY is_promoted DESC, created_at DESC`
  );
  if (!res.success) return { ok: false, listings: [] };
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json);
      if (!ad || !ad.id) continue;
      const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
      if (!isNaN(expMs) && now >= expMs + threeDaysMs) continue;
      out.push(ad);
    } catch {}
  }
  return { ok: true, listings: out };
}

async function getListingByIdFromD1(id: string): Promise<Record<string, any> | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM listings WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json);
  } catch {
    return null;
  }
}

async function getCategoriesFromD1(): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM categories ORDER BY name ASC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json);
      if (c?.id) out.push(c);
    } catch {}
  }
  return out;
}

async function getSettingsFromD1(): Promise<Record<string, any> | null> {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const parsed = JSON.parse(res.results[0].raw_json);
    return {
      ...parsed,
      packages: normalizeD1PackagesMap(parsed?.packages, parsed),
    };
  } catch {
    return null;
  }
}

async function getWantedRequestsFromD1(): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM wanted_requests ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const w = JSON.parse(row.raw_json);
      if (w?.id) out.push(w);
    } catch {}
  }
  return out;
}

async function getWantedByIdFromD1(id: string): Promise<Record<string, any> | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM wanted_requests WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json);
  } catch {
    return null;
  }
}

async function getUserFromD1(params: {
  id?: string;
  email?: string;
}): Promise<Record<string, any> | null> {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {});
  const id = String(params.id || '').trim();
  const email = String(params.email || '').trim().toLowerCase();
  let res: { success: boolean; results: { raw_json: string }[] } = { success: false, results: [] };
  if (id) {
    res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`, [id]);
  }
  if ((!res.success || !res.results[0]?.raw_json) && email) {
    res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`, [email]);
  }
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return sanitizeUserRecord(JSON.parse(res.results[0].raw_json));
  } catch {
    return null;
  }
}

async function findUserForAuth(
  auth: VerifiedFirebaseToken,
  explicitId?: string,
  explicitEmail?: string
): Promise<Record<string, any> | null> {
  const byId = await getUserFromD1({ id: explicitId || auth.uid });
  if (byId) return byId;
  const email = (explicitEmail || auth.email || '').trim().toLowerCase();
  if (email) {
    const byEmail = await getUserFromD1({ email });
    if (byEmail) return byEmail;
  }
  return null;
}

async function getAllUsersFromD1(): Promise<Record<string, any>[]> {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return [];
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM users ORDER BY updated_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const u = JSON.parse(row.raw_json);
      if (u?.id) out.push(sanitizeUserRecord(u));
    } catch {}
  }
  return out;
}

async function getPrivacyRequestsFromD1(userId?: string): Promise<Record<string, any>[]> {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return [];
  await ensureUsersD1Schema().catch(() => {});
  const res = userId
    ? await usersD1Query<{ raw_json: string }>(
        `SELECT raw_json FROM privacy_requests WHERE user_id = ? ORDER BY created_at DESC`,
        [userId]
      )
    : await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM privacy_requests ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const rec = JSON.parse(row.raw_json);
      if (rec?.id) out.push(rec);
    } catch {}
  }
  return out;
}

async function getPaymentsFromD1(sellerId?: string, authUid?: string): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const cleanSeller = String(sellerId || '').trim();
  const cleanAuthUid = String(authUid || '').trim();
  const res = cleanSeller
    ? await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM payments WHERE seller_id = ? OR seller_id = ? ORDER BY created_at DESC`,
        [cleanSeller, cleanAuthUid || cleanSeller]
      )
    : await d1Query<{ raw_json: string }>(`SELECT raw_json FROM payments ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const p = JSON.parse(row.raw_json);
      if (p?.id) out.push(p);
    } catch {}
  }
  return out;
}

async function getAuditLogsFromD1(): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const log = JSON.parse(row.raw_json);
      if (log?.id) out.push(log);
    } catch {}
  }
  return out;
}

async function getReportsFromD1(): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM reports ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const r = JSON.parse(row.raw_json);
      if (r?.id) out.push(r);
    } catch {}
  }
  return out;
}

async function getReportByIdFromD1(id: string): Promise<Record<string, any> | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM reports WHERE id = ? LIMIT 1`, [id]);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json);
  } catch {
    return null;
  }
}

async function getConversationsFromD1(userId?: string, authUid?: string): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const cleanUid = String(userId || '').trim();
  const cleanAuthUid = String(authUid || cleanUid).trim();
  const res = cleanUid
    ? await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM conversations WHERE buyer_id = ? OR seller_id = ? OR buyer_id = ? OR seller_id = ? ORDER BY updated_at DESC`,
        [cleanUid, cleanUid, cleanAuthUid, cleanAuthUid]
      )
    : await d1Query<{ raw_json: string }>(`SELECT raw_json FROM conversations ORDER BY updated_at DESC`);
  if (!res.success) return [];
  const out: Record<string, any>[] = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json);
      if (c?.id) out.push(c);
    } catch {}
  }
  return out;
}

async function getD1TableCounts(): Promise<Record<string, number> | null> {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<Record<string, number>>(
    `SELECT
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM listings) AS listings,
       (SELECT COUNT(*) FROM settings) AS settings,
       (SELECT COUNT(*) FROM users) AS users,
       (SELECT COUNT(*) FROM wanted_requests) AS wanted_requests,
       (SELECT COUNT(*) FROM reports) AS reports,
       (SELECT COUNT(*) FROM conversations) AS conversations,
       (SELECT COUNT(*) FROM payments) AS payments,
       (SELECT COUNT(*) FROM audit_logs) AS audit_logs`
  );
  if (!res.success || !res.results[0]) return null;
  const row = res.results[0];
  return {
    categories: Number(row.categories || 0),
    listings: Number(row.listings || 0),
    settings: Number(row.settings || 0),
    users: Number(row.users || 0),
    wanted_requests: Number(row.wanted_requests || 0),
    reports: Number(row.reports || 0),
    conversations: Number(row.conversations || 0),
    payments: Number(row.payments || 0),
    audit_logs: Number(row.audit_logs || 0),
  };
}

function scanD1UploadedImageBuffer(
  buffer: Buffer
): { ok: true; ext: 'jpg' | 'png' | 'webp' | 'gif'; contentType: string } | { ok: false; reason: string } {
  if (!buffer || buffer.length < 24 || buffer.length > 4 * 1024 * 1024) {
    return { ok: false, reason: 'Invalid or oversized image file.' };
  }
  if (
    (buffer[0] === 0x4d && buffer[1] === 0x5a) ||
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) ||
    (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) ||
    (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04)
  ) {
    return { ok: false, reason: 'Blocked non-image binary payload.' };
  }

  let detected: { ext: 'jpg' | 'png' | 'webp' | 'gif'; contentType: string } | null = null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detected = { ext: 'jpg', contentType: 'image/jpeg' };
  } else if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    detected = { ext: 'png', contentType: 'image/png' };
  } else if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    detected = { ext: 'webp', contentType: 'image/webp' };
  } else if (
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61
  ) {
    detected = { ext: 'gif', contentType: 'image/gif' };
  }

  if (!detected) {
    return { ok: false, reason: 'Invalid image file signature.' };
  }

  const head = buffer.subarray(0, Math.min(buffer.length, 4096)).toString('latin1');
  const tail = buffer.subarray(Math.max(0, buffer.length - 2048)).toString('latin1');
  const probe = `${head}\n${tail}`.toLowerCase();
  for (const sig of ['<script', '</script', '<!doctype', '<html', '<svg', '<?xml', '<?php', 'javascript:', 'onerror=', 'onload=']) {
    if (probe.includes(sig)) {
      return { ok: false, reason: 'Blocked embedded markup or script inside image.' };
    }
  }
  return { ok: true, ...detected };
}

async function uploadDataImagesToR2(
  images: string[],
  prefix = 'ad',
  publicOrigin = '',
  ownerUid = ''
): Promise<string[]> {
  if (!Array.isArray(images) || images.length === 0) return [];
  const accountId = (process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET || process.env.R2_BUCKET || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  const endpointHost = accountId ? `${accountId}.r2.cloudflarestorage.com` : '';

  const encodeRfc3986 = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const sha256 = (d: Buffer | string) => crypto.createHash('sha256').update(d).digest('hex');
  const hmac = (k: Buffer | string, d: string) => crypto.createHmac('sha256', k).update(d, 'utf8').digest();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const cleanOwner = String(ownerUid || 'anonymous').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'anonymous';
  const isKyc = safePrefix === 'kyc' || safePrefix.startsWith('kyc_');
  const isAvatar = safePrefix === 'avatar' || safePrefix.startsWith('avatar_');
  const dateFolder = new Date().toISOString().slice(0, 7);

  return Promise.all(
    images.map(async (img) => {
      if (!img || typeof img !== 'string') return img;
      if (img.startsWith('data:')) {
        const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match || match[1].toLowerCase().includes('svg')) {
          throw new Error('Blocked unsupported or SVG image data.');
        }
        const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
        const scan = scanD1UploadedImageBuffer(buffer);
        if (!scan.ok) {
          throw new Error(scan.reason);
        }
        if (!endpointHost || !accessKeyId || !secretAccessKey || !bucketName) {
          return img;
        }
        try {
          const hash = sha256(buffer).slice(0, 20);
          const key = isKyc
            ? `kyc/${cleanOwner}/${safePrefix}_${hash}.${scan.ext}`
            : isAvatar
            ? `avatars/${cleanOwner}/${safePrefix}_${hash}.${scan.ext}`
            : `listings/${dateFolder}/${safePrefix}_${hash}.${scan.ext}`;

          const iso = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
          const amzDate = iso;
          const dateStamp = iso.slice(0, 8);
          const canonicalUri = `/${encodeRfc3986(bucketName)}/${key.split('/').map(encodeRfc3986).join('/')}`;
          const payloadHash = sha256(buffer);
          const canonicalHeaders = `host:${endpointHost}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
          const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
          const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
          const scope = `${dateStamp}/auto/s3/aws4_request`;
          const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
          const signingKey = hmac(hmac(hmac(hmac(`AWS4${secretAccessKey}`, dateStamp), 'auto'), 's3'), 'aws4_request');
          const sig = hmac(signingKey, stringToSign).toString('hex');

          const putRes = await fetch(`https://${endpointHost}${canonicalUri}`, {
            method: 'PUT',
            headers: {
              Host: endpointHost,
              'x-amz-date': amzDate,
              'x-amz-content-sha256': payloadHash,
              Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
              'Content-Type': scan.contentType,
              'Content-Length': String(buffer.length),
              'Cache-Control': isKyc ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable',
            },
            body: new Uint8Array(buffer),
          });
          if (!putRes.ok) return img;
          if (!isKyc && publicUrl) return `${publicUrl}/${key}`;
          const rel = `/api/uploads?key=${encodeURIComponent(key)}`;
          return !isKyc && publicOrigin ? `${publicOrigin.replace(/\/+$/, '')}${rel}` : rel;
        } catch {
          return img;
        }
      }
      return img;
    })
  );
}

function extractD1R2Key(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const idx = rawUrl.indexOf('/api/uploads?key=');
    if (idx !== -1) {
      return decodeURIComponent(rawUrl.slice(idx + '/api/uploads?key='.length).split('&')[0]);
    }
    const pubUrl = (process.env.R2_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
    if (pubUrl && rawUrl.startsWith(pubUrl)) {
      return rawUrl.slice(pubUrl.length).replace(/^\/+/, '');
    }
  } catch {}
  return '';
}

function sqlLit(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function exportSnapshotAsSqliteDump(snapshot: Record<string, any>): string {
  const lines: string[] = [
    '-- Kumpi Market Uganda — Cloudflare D1 SQLite Export',
    `-- Target Database ID: ${getD1Config().databaseId}`,
    `-- Generated At: ${nowIso()}`,
    '',
    ...D1_SCHEMA_STATEMENTS.map((s) => `${s};`),
    '',
  ];
  const allMutations: { sql: string; params: unknown[] }[] = [];
  if (snapshot.settings) allMutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
  for (const cat of snapshot.categories || []) if (cat?.id) allMutations.push(...buildCategoryMutation(cat));
  for (const ad of snapshot.listings || []) if (ad?.id) allMutations.push(...buildListingMutation(ad));
  for (const u of snapshot.users || []) if (u?.id) allMutations.push(...buildUserMutation(u));
  for (const w of snapshot.wantedRequests || []) if (w?.id) allMutations.push(...buildWantedMutation(w));
  for (const rep of snapshot.reports || []) if (rep?.id) allMutations.push(...buildReportMutation(rep));
  for (const conv of snapshot.conversations || []) if (conv?.id) allMutations.push(...buildConversationMutation(conv));
  for (const pay of snapshot.payments || []) if (pay?.id) allMutations.push(...buildPaymentMutation(pay));
  for (const log of snapshot.auditLogs || []) if (log?.id) allMutations.push(...buildAuditLogMutation(log));

  for (const m of allMutations) {
    let idx = 0;
    const formatted = m.sql.replace(/\?/g, () => sqlLit(m.params[idx++]));
    lines.push(`${formatted};`);
  }
  return `${lines.join('\n')}\n`;
}

function parseJsonBody(body: any): Record<string, any> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body;
  return {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, x-user-id, x-user-email, x-user-role'
  );
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const cfg = getD1Config();
  const query = req.query || {};
  const action = String(query.action || '').toLowerCase();

  const bearerToken = extractBearerToken(req.headers?.authorization);
  const auth = bearerToken ? await verifyFirebaseIdToken(bearerToken) : null;
  const callerUser = auth ? await findUserForAuth(auth) : null;
  const callerIsAdmin = Boolean(isAdminToken(auth) || callerUser?.role === 'admin');

  if (req.method === 'GET') {
    if (action === 'listings') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      const d1Res = await getListingsFromD1();
      if (!d1Res.ok) {
        res.status(502).json({ success: false, configured: true, error: 'Cloudflare D1 query failed' });
        return;
      }
      res.status(200).json({ success: true, configured: true, listings: d1Res.listings });
      return;
    }

    if (action === 'listing') {
      const id = String(query.id || '').trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const listing = await getListingByIdFromD1(id);
      res.status(listing ? 200 : 404).json({ success: Boolean(listing), configured: cfg.configured, listing });
      return;
    }

    if (action === 'categories') {
      const categories = await getCategoriesFromD1();
      res.status(200).json({ success: true, configured: cfg.configured, categories });
      return;
    }

    if (action === 'settings') {
      const settings = await getSettingsFromD1();
      res.status(200).json({ success: true, configured: cfg.configured, settings });
      return;
    }

    if (action === 'packages') {
      const settings = await getSettingsFromD1();
      const packages = normalizeD1PackagesMap(settings?.packages, settings);
      const isBusiness = callerUser?.accountType === 'business' || callerIsAdmin;
      const eligiblePackages = Object.values(packages).filter((p: any) => {
        if (p.isActive === false) return false;
        if (p.allowedAccountTypes === 'business' && !isBusiness) return false;
        return true;
      });
      res.status(200).json({ success: true, configured: cfg.configured, packages, eligiblePackages });
      return;
    }

    if (action === 'wanted') {
      const wantedRequests = await getWantedRequestsFromD1();
      res.status(200).json({ success: true, configured: cfg.configured, wantedRequests });
      return;
    }

    if (action === 'user') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const reqId = String(query.id || '').trim();
      const reqEmail = String(query.email || '').trim().toLowerCase();
      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && (!callerUser || callerUser.id !== reqId)) {
          res.status(403).json({ success: false, error: 'Access denied to another user profile.' });
          return;
        }
        if (reqEmail && auth.email && reqEmail !== auth.email.toLowerCase()) {
          res.status(403).json({ success: false, error: 'Access denied to another user profile.' });
          return;
        }
      }
      const user = await findUserForAuth(
        auth,
        callerIsAdmin ? reqId || auth.uid : reqId || auth.uid,
        callerIsAdmin ? reqEmail || undefined : auth.email
      );
      if (user && isAdminEmail(user.email)) {
        user.role = 'admin';
      }
      res.status(user ? 200 : 404).json({ success: Boolean(user), configured: true, user });
      return;
    }

    if (action === 'users') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const users = await getAllUsersFromD1();
      res.status(200).json({ success: true, configured: true, users });
      return;
    }

    if (action === 'payments') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const payments = callerIsAdmin
        ? await getPaymentsFromD1()
        : await getPaymentsFromD1(callerUser?.id || auth.uid, auth.uid);
      res.status(200).json({ success: true, configured: true, payments });
      return;
    }

    if (action === 'reports') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const reports = await getReportsFromD1();
      res.status(200).json({ success: true, configured: true, reports });
      return;
    }

    if (action === 'audit-logs') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const auditLogs = await getAuditLogsFromD1();
      res.status(200).json({ success: true, configured: true, auditLogs });
      return;
    }

    if (action === 'admin-stats') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const [users, listingsRes, payments, reports, wantedRequests] = await Promise.all([
        getAllUsersFromD1(),
        getListingsFromD1(),
        getPaymentsFromD1(),
        getReportsFromD1(),
        getWantedRequestsFromD1(),
      ]);
      const listings = listingsRes.listings;
      const activeListingsCount = listings.filter((l: any) => l.status === 'active').length;
      const paidListingsCount = listings.filter((l: any) => Number(l.feePaidUgx || 0) > 0).length;
      const pendingReviewCount = listings.filter((l: any) => l.status === 'pending_moderation').length;
      const reportedListingsCount = reports.filter((r: any) => r.status === 'pending').length;
      const totalRevenueUgx = payments.reduce(
        (acc: number, p: any) => (p.status === 'successful' ? acc + Number(p.amountUgx || 0) : acc),
        0
      );
      const catMap = new Map<string, number>();
      for (const l of listings) {
        const cn = String(l.categoryName || 'General');
        catMap.set(cn, (catMap.get(cn) || 0) + 1);
      }
      const pkgMap = new Map<string, { packageName: string; amountUgx: number; count: number }>();
      for (const p of payments) {
        if (p.status !== 'successful') continue;
        const pn = String(p.packageName || p.packageId || 'Standard Ad');
        const cur = pkgMap.get(pn) || { packageName: pn, amountUgx: 0, count: 0 };
        cur.amountUgx += Number(p.amountUgx || 0);
        cur.count += 1;
        pkgMap.set(pn, cur);
      }
      res.status(200).json({
        success: true,
        configured: true,
        stats: {
          totalUsers: users.length,
          activeListingsCount,
          paidListingsCount,
          totalRevenueUgx,
          pendingReviewCount,
          reportedListingsCount,
          totalWantedCount: wantedRequests.length,
          categoryDistribution: Array.from(catMap.entries()).map(([categoryName, count]) => ({ categoryName, count })),
          revenueByPackage: Array.from(pkgMap.values()),
          recentZeroResultSearches: [],
        },
      });
      return;
    }

    if (action === 'privacy-requests') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const list = await getPrivacyRequestsFromD1(callerIsAdmin && String(query.all || '') === '1' ? undefined : (callerUser?.id || auth.uid));
      res.status(200).json({ success: true, configured: cfg.configured, privacyRequests: list });
      return;
    }

    if (action === 'export-my-data') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const targetUid = callerUser?.id || auth.uid;
      const [userRec, listingsRes, wantedList, paymentsList, convList, privList] = await Promise.all([
        findUserForAuth(auth),
        getListingsFromD1(),
        getWantedRequestsFromD1(),
        getPaymentsFromD1(targetUid, auth.uid),
        getConversationsFromD1(targetUid, auth.uid),
        getPrivacyRequestsFromD1(targetUid),
      ]);
      const myListings = listingsRes.listings.filter((l: any) => l.sellerId === targetUid || l.sellerId === auth.uid);
      const myWanted = wantedList.filter((w: any) => w.buyerId === targetUid || w.buyerId === auth.uid);
      res.status(200).json({
        success: true,
        configured: cfg.configured,
        exportedAt: nowIso(),
        account: userRec,
        listings: myListings,
        wantedRequests: myWanted,
        payments: paymentsList,
        conversations: convList,
        privacyRequests: privList,
      });
      return;
    }

    if (action === 'conversations') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const conversations = callerIsAdmin && String(query.all || '') === '1'
        ? await getConversationsFromD1()
        : await getConversationsFromD1(callerUser?.id || auth.uid, auth.uid);
      res.status(200).json({ success: true, configured: true, conversations });
      return;
    }

    const counts = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    const ucfg = getUsersD1Config();
    res.status(200).json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
      usersDbConfigured: Boolean(ucfg.usersDbDedicated && ucfg.configured),
      usersDatabaseId: ucfg.usersDatabaseId || null,
      tables: counts,
    });
    return;
  }

  if (req.method === 'DELETE') {
    const id = String(query.id || '').trim();
    const type = String(query.type || 'listing').toLowerCase();
    if (!id) {
      res.status(400).json({ success: false, error: 'id is required' });
      return;
    }
    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    let deleted = false;
    if (type === 'listing') {
      const existing = await getListingByIdFromD1(id);
      if (!existing && !callerIsAdmin) {
        res.status(404).json({ success: false, error: 'Listing not found' });
        return;
      }
      if (existing && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        res.status(403).json({ success: false, error: 'You can only delete your own listings.' });
        return;
      }
      deleted = await runMutations([
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
    } else if (type === 'category') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      deleted = await runMutations([
        { sql: 'DELETE FROM categories WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'categories' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
    } else if (type === 'wanted_request') {
      const existing = await getWantedByIdFromD1(id);
      if (existing && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.buyerId || ''))) {
        res.status(403).json({ success: false, error: 'You can only delete your own wanted request.' });
        return;
      }
      deleted = await runMutations([
        { sql: 'DELETE FROM wanted_requests WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'wanted_requests' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
    }
    res.status(200).json({ success: true, deleted, configured: cfg.configured });
    return;
  }

  if (req.method === 'POST') {
    const body = parseJsonBody(req.body);
    const postAction = String(query.action || body.action || 'sync').toLowerCase();
    const reqHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
    const reqProto = req.headers?.['x-forwarded-proto'] || 'https';
    const origin = reqHost ? `${reqProto}://${reqHost}` : '';

    if (postAction === 'export-sql') {
      if (!auth || !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const sql = exportSnapshotAsSqliteDump(body.snapshot || body || {});
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.status(200).send(sql);
      return;
    }

    if (postAction === 'increment-metric') {
      const id = String(body.id || '').trim();
      const field = String(body.field || '');
      const allowed = ['viewsCount', 'impressionsCount', 'phoneClicksCount', 'whatsappClicksCount', 'inquiriesCount', 'favoritesCount', 'sharesCount'];
      if (!id || !allowed.includes(field)) {
        res.status(400).json({ success: false, error: 'Valid id and metric field required' });
        return;
      }
      const existing = await getListingByIdFromD1(id);
      if (!existing) {
        res.status(200).json({ success: false, configured: cfg.configured, listing: null });
        return;
      }
      const delta = Math.max(0, Math.min(5, Number(body.delta || 1)));
      const updated = {
        ...existing,
        [field]: Math.max(0, Number(existing[field] || 0) + delta),
      };
      const ok = await runMutations(buildListingMutation(updated)).catch(() => false);
      res.status(200).json({ success: ok, configured: cfg.configured, listing: updated });
      return;
    }

    if (postAction === 'privacy-complaint') {
      const reqType = ['account_deletion', 'data_request', 'complaint', 'contact'].includes(String(body.type || ''))
        ? String(body.type)
        : 'complaint';
      const subject = String(body.subject || '').trim().slice(0, 160);
      const message = String(body.message || '').trim().slice(0, 2000);
      const contactEmail = (auth?.email || String(body.email || callerUser?.email || '')).trim().toLowerCase().slice(0, 150);
      const contactName = String(body.name || callerUser?.name || auth?.name || 'Member').trim().slice(0, 120);
      if (!subject || !message) {
        res.status(400).json({ success: false, error: 'Subject and message are required.' });
        return;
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
      const ok = await runUserMutations(buildPrivacyRequestMutation(rec)).catch(() => false);
      res.status(ok ? 201 : 200).json({ success: true, persisted: ok, configured: cfg.configured, privacyRequest: rec });
      return;
    }

    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
      return;
    }

    if (postAction === 'register-profile') {
      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = String(body.businessName || '').trim().slice(0, 150);
      const fullName = String(body.name || body.ownerFullName || auth.name || '').trim().slice(0, 120);
      const phone = String(body.phone || '').trim().slice(0, 50);
      const whatsapp = String(body.whatsapp || '').trim().slice(0, 50);
      const region = String(body.region || '').trim().slice(0, 80);
      const district = String(body.district || '').trim().slice(0, 100);
      const locationDetails = String(body.locationDetails || '').trim().slice(0, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (!email || !email.includes('@')) {
        res.status(400).json({ success: false, error: 'A valid registered email address is required.' });
        return;
      }
      if (!fullName || fullName.length < 2) {
        res.status(400).json({ success: false, error: 'Full name is required.' });
        return;
      }
      if (phone.replace(/\D/g, '').length < 8) {
        res.status(400).json({ success: false, error: 'Valid phone number is required.' });
        return;
      }
      if (!region) {
        res.status(400).json({ success: false, error: 'Region is required.' });
        return;
      }
      if (!district) {
        res.status(400).json({ success: false, error: 'District is required.' });
        return;
      }

      const existingByUid = await getUserFromD1({ id: auth.uid });
      const existingByEmail = await getUserFromD1({ email });
      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_EMAIL',
          error: 'An account with this registered email already exists.',
        });
        return;
      }
      const existing = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.phone && existing.district) {
        res.status(409).json({
          success: false,
          code: 'ALREADY_ONBOARDED',
          error: 'This account is already registered. Returning you to your existing account.',
          user: existing,
        });
        return;
      }

      let avatarUrl = rawAvatar;
      if (avatarUrl.startsWith('data:')) {
        try {
          avatarUrl = (await uploadDataImagesToR2([avatarUrl], 'avatar', origin, auth.uid))[0] || avatarUrl;
        } catch (err: any) {
          res.status(400).json({ success: false, error: err?.message || 'Invalid profile photo.' });
          return;
        }
      }

      const now = nowIso();
      const adminFlag = isAdminEmail(email);
      const newProfile: Record<string, any> = {
        id: existing?.id || auth.uid,
        email,
        name: fullName,
        ownerFullName: String(body.ownerFullName || fullName).trim().slice(0, 120),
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
        avatarR2Key: extractD1R2Key(avatarUrl) || existing?.avatarR2Key || '',
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus: existing?.accountStatus === 'suspended' ? 'suspended' : 'active',
        verificationStatus: adminFlag ? 'approved' : (existing?.verificationStatus || 'unsubmitted'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
      };

      const ok = await runUserMutations(buildUserMutation(newProfile)).catch(() => false);
      res.status(ok ? 201 : 502).json({ success: ok, configured: cfg.configured, user: sanitizeUserRecord(newProfile) });
      return;
    }

    if (postAction === 'submit-verification') {
      const existing = callerUser || (await findUserForAuth(auth));
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found. Complete registration first.' });
        return;
      }
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended accounts cannot submit verification documents.' });
        return;
      }
      const canResubmit =
        !existing.nationalIdUrl ||
        existing.verificationStatus === 'rejected' ||
        existing.verificationStatus === 'unsubmitted' ||
        existing.allowDocumentUpdate === true;
      if (!canResubmit && !callerIsAdmin) {
        res.status(409).json({
          success: false,
          error: 'Your National ID verification was already submitted. Contact an administrator if you need to update it.',
        });
        return;
      }

      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const nationalIdNumber = String(body.nationalIdNumber || existing.nationalIdNumber || '').trim().slice(0, 40);
      if (!rawNationalId) {
        res.status(400).json({ success: false, error: 'Please select a National ID photo to upload for seller verification.' });
        return;
      }
      let nationalIdUrl = rawNationalId;
      if (nationalIdUrl.startsWith('data:')) {
        try {
          nationalIdUrl = (await uploadDataImagesToR2([nationalIdUrl], 'kyc', origin, existing.id || auth.uid))[0] || nationalIdUrl;
        } catch (err: any) {
          res.status(400).json({ success: false, error: err?.message || 'Invalid National ID photo.' });
          return;
        }
      }

      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key: extractD1R2Key(nationalIdUrl) || existing.nationalIdR2Key || '',
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: isAdminEmail(existing.email) ? 'approved' : 'pending',
        verificationNote: '',
        allowDocumentUpdate: false,
      };
      const ok = await runUserMutations(buildUserMutation(updatedUser)).catch(() => false);
      res.status(ok ? 200 : 502).json({ success: ok, configured: cfg.configured, user: sanitizeUserRecord(updatedUser) });
      return;
    }

    if (postAction === 'update-profile') {
      const existing = callerUser || (await findUserForAuth(auth));
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found. Complete registration first.' });
        return;
      }
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended accounts cannot modify profile settings.' });
        return;
      }

      let nextAvatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith('data:')) {
        try {
          nextAvatarUrl = (await uploadDataImagesToR2([nextAvatarUrl], 'avatar', origin, auth.uid))[0] || nextAvatarUrl;
        } catch (err: any) {
          res.status(400).json({ success: false, error: err?.message || 'Invalid profile photo.' });
          return;
        }
      }

      const nextAccountType =
        body.accountType === 'business' || body.accountType === 'regular'
          ? body.accountType
          : existing.accountType || 'regular';

      const updatedUser: Record<string, any> = {
        ...existing,
        accountType: nextAccountType,
        phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 50) : existing.phone,
        whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 50) : existing.whatsapp,
        region: typeof body.region === 'string' && body.region.trim() ? body.region.trim().slice(0, 80) : (existing.region || ''),
        district: typeof body.district === 'string' && body.district.trim() ? body.district.trim().slice(0, 100) : existing.district,
        locationDetails: typeof body.locationDetails === 'string' ? body.locationDetails.trim().slice(0, 200) : (existing.locationDetails || ''),
        businessName:
          nextAccountType === 'business' && typeof body.businessName === 'string'
            ? body.businessName.trim().slice(0, 150)
            : (nextAccountType === 'regular' ? '' : existing.businessName),
        name:
          typeof body.name === 'string' && body.name.trim()
            ? body.name.trim().slice(0, 120)
            : existing.name,
        ownerFullName:
          typeof body.ownerFullName === 'string' && body.ownerFullName.trim()
            ? body.ownerFullName.trim().slice(0, 120)
            : (existing.ownerFullName || existing.name),
        avatarUrl: nextAvatarUrl || existing.avatarUrl || '',
        avatarR2Key: extractD1R2Key(nextAvatarUrl || '') || existing.avatarR2Key || '',
      };

      const ok = await runUserMutations(buildUserMutation(updatedUser)).catch(() => false);
      res.status(ok ? 200 : 502).json({ success: ok, configured: cfg.configured, user: sanitizeUserRecord(updatedUser) });
      return;
    }

    if (postAction === 'request-account-deletion') {
      const existing = callerUser || (await findUserForAuth(auth));
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found.' });
        return;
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
      const ok = await runUserMutations([
        ...buildUserMutation(updatedUser),
        ...buildPrivacyRequestMutation(reqRec),
      ]).catch(() => false);
      res.status(ok ? 200 : 502).json({
        success: ok,
        configured: cfg.configured,
        user: sanitizeUserRecord(updatedUser),
        privacyRequest: reqRec,
      });
      return;
    }

    if (postAction === 'admin-update-privacy-request') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['pending', 'in_review', 'completed', 'dismissed'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required.' });
        return;
      }
      const list = await getPrivacyRequestsFromD1();
      const existing = list.find((r) => r.id === id);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Privacy request not found.' });
        return;
      }
      const updated = {
        ...existing,
        status,
        adminNote: typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 400) : existing.adminNote,
        updatedAt: nowIso(),
      };
      const ok = await runUserMutations(buildPrivacyRequestMutation(updated)).catch(() => false);
      res.status(ok ? 200 : 502).json({ success: ok, configured: cfg.configured, privacyRequest: updated });
      return;
    }

    if (postAction === 'admin-update-user') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        res.status(400).json({ success: false, error: 'userId is required' });
        return;
      }
      const target = await getUserFromD1({ id: targetId });
      if (!target) {
        res.status(404).json({ success: false, error: 'User not found' });
        return;
      }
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
      if (typeof body.accountStatus === 'string' && ['active', 'suspended', 'pending_onboarding'].includes(body.accountStatus)) {
        if (!isAdminEmail(updated.email)) {
          updated.accountStatus = body.accountStatus;
        }
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = body.suspensionReason.trim().slice(0, 300);
      }
      if (typeof body.role === 'string' && ['buyer', 'seller', 'admin'].includes(body.role)) {
        if (!isAdminEmail(updated.email)) {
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
        };
      }

      const userOk = await runUserMutations(buildUserMutation(updated)).catch(() => false);
      const mainMutations: { sql: string; params: unknown[] }[] = [];
      const sellerListingsRes = await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM listings WHERE seller_id = ?`,
        [updated.id]
      );
      for (const lr of sellerListingsRes.results || []) {
        try {
          const ad = JSON.parse(lr.raw_json);
          if (ad?.id && Boolean(ad.sellerVerified) !== Boolean(updated.isVerified)) {
            ad.sellerVerified = Boolean(updated.isVerified);
            mainMutations.push(...buildListingMutation(ad));
          }
        } catch {}
      }

      mainMutations.push(
        ...buildAuditLogMutation({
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
        })
      );

      await runMutations(mainMutations).catch(() => false);
      res.status(userOk ? 200 : 502).json({ success: userOk, configured: cfg.configured, user: updated });
      return;
    }

    if (postAction === 'record-payment') {
      const p = body.payment || body;
      if (!p || !p.id) {
        res.status(400).json({ success: false, error: 'Payment record with id is required' });
        return;
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : (callerUser?.id || auth.uid);
      const record = {
        ...p,
        sellerId,
        sellerName: String(p.sellerName || callerUser?.name || auth.name || 'Seller'),
        createdAt: String(p.createdAt || nowIso()),
      };
      const ok = await runMutations(buildPaymentMutation(record)).catch(() => false);
      res.status(ok ? 200 : 502).json({ success: ok, configured: cfg.configured, payment: record });
      return;
    }

    if (postAction === 'create-listing' || (postAction === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: 'listing with id is required' });
        return;
      }
      if (!callerIsAdmin && callerUser?.accountStatus === 'suspended') {
        res.status(403).json({ success: false, error: 'Your account is currently suspended from posting ads.' });
        return;
      }
      if (!callerIsAdmin && callerUser?.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: 'Posting permission is currently disabled for your account.' });
        return;
      }

      // Package account-type enforcement (Business accounts can use ALL active packages including Diamond; Regular accounts only Standard, Featured, Boosted, Agent)
      const requestedPkgId = String(raw.packageId || 'standard') === 'business' ? 'business_pro' : String(raw.packageId || 'standard');
      const liveSettings = await getSettingsFromD1().catch(() => null);
      const pkgMap = normalizeD1PackagesMap(liveSettings?.packages, liveSettings);
      const chosenPkg = pkgMap[requestedPkgId];
      if (chosenPkg && !callerIsAdmin) {
        if (chosenPkg.isActive === false) {
          res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
          return;
        }
        if (chosenPkg.allowedAccountTypes === 'business' && callerUser?.accountType !== 'business') {
          res.status(403).json({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only. Please switch to a Business Account in your profile or select Standard, Featured, Boosted, or Agent.`,
          });
          return;
        }
      }

      const listing = { ...raw, packageId: requestedPkgId };
      if (!callerIsAdmin) {
        listing.sellerId = callerUser?.id || auth.uid;
        listing.sellerVerified = Boolean(callerUser?.isVerified);
      }
      if (Array.isArray(listing.images) && listing.images.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
        try {
          listing.images = await uploadDataImagesToR2(listing.images, 'ad', origin);
        } catch (imgErr: any) {
          res.status(400).json({ success: false, configured: cfg.configured, error: imgErr?.message || 'Invalid image payload' });
          return;
        }
      }

      const mutations: { sql: string; params: unknown[] }[] = [...buildListingMutation(listing)];
      if (Number(listing.feePaidUgx || 0) > 0 && listing.status !== 'awaiting_payment') {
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
            packageName: chosenPkg?.name || listing.packageId || 'Standard',
            idempotencyKey: payId,
            createdAt: listing.createdAt || nowIso(),
            completedAt: nowIso(),
            receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
          })
        );
      }

      const ok = await runMutations(mutations).catch(() => false);
      res.status(ok ? 200 : 503).json({ success: ok, configured: cfg.configured, listing });
      return;
    }

    if (postAction === 'update-listing') {
      const id = String(body.id || query.id || '').trim();
      const patch = body.patch || body.data || body;
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const existing = await getListingByIdFromD1(id);
      if (!existing) {
        res.status(404).json({ success: false, configured: cfg.configured, error: 'Listing not found in D1' });
        return;
      }
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        res.status(403).json({ success: false, error: 'You can only modify your own advertisements.' });
        return;
      }
      const nextPatch = { ...patch };
      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
        if (callerUser?.accountStatus === 'suspended') {
          res.status(403).json({ success: false, error: 'Suspended accounts cannot modify advertisements.' });
          return;
        }
      }
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
        try {
          nextPatch.images = await uploadDataImagesToR2(nextPatch.images, `ad_${id}`, origin);
        } catch (imgErr: any) {
          res.status(400).json({ success: false, configured: cfg.configured, error: imgErr?.message || 'Invalid image payload' });
          return;
        }
      }
      const merged = { ...existing, ...nextPatch, id: existing.id };
      const ok = await runMutations(buildListingMutation(merged)).catch(() => false);
      res.status(ok ? 200 : 503).json({ success: ok, configured: cfg.configured, listing: merged });
      return;
    }

    if (postAction === 'delete-listing') {
      const id = String(body.id || query.id || '').trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const existing = await getListingByIdFromD1(id);
      if (existing && !callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.sellerId || ''))) {
        res.status(403).json({ success: false, error: 'You can only delete your own advertisements.' });
        return;
      }
      const ok = await runMutations([
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
      res.status(200).json({ success: ok, configured: cfg.configured });
      return;
    }

    if (postAction === 'push-item') {
      const type = String(body.type || '').toLowerCase();
      const data = body.data;
      if (!data) {
        res.status(400).json({ success: false, error: 'data is required' });
        return;
      }
      let ok = false;
      if (type === 'category' && data.id) {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: 'Admin permission required' });
          return;
        }
        ok = await runMutations(buildCategoryMutation(data)).catch(() => false);
      } else if (type === 'settings') {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: 'Admin permission required' });
          return;
        }
        ok = await runMutations(buildSettingsMutation(data, 'platform')).catch(() => false);
      } else if (type === 'user' && data.id) {
        const targetId = String(data.id);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, targetId)) {
          res.status(403).json({ success: false, error: 'Access denied to modify another user account.' });
          return;
        }
        const existing = await findUserForAuth(auth, targetId, data.email);
        const merged = callerIsAdmin
          ? data
          : {
              ...(existing || {}),
              ...data,
              id: existing?.id || auth.uid,
              email: existing?.email || auth.email || String(data.email || '').toLowerCase(),
              role: isAdminEmail(auth.email) ? 'admin' : (existing?.role || 'seller'),
              isVerified: existing ? Boolean(existing.isVerified) : false,
              verificationStatus: existing?.verificationStatus || 'unsubmitted',
              accountStatus: existing?.accountStatus || 'active',
              permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
              nationalIdUrl: existing?.nationalIdUrl || data.nationalIdUrl || '',
              documentsSubmittedAt: existing?.documentsSubmittedAt || data.documentsSubmittedAt || '',
            };
        ok = await runUserMutations(buildUserMutation(merged)).catch(() => false);
      } else if (type === 'wanted_request' && data.id) {
        if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.permissions?.canPostWanted === false)) {
          res.status(403).json({ success: false, error: 'Account cannot post wanted requests right now.' });
          return;
        }
        const w = callerIsAdmin ? data : { ...data, buyerId: callerUser?.id || auth.uid };
        ok = await runMutations(buildWantedMutation(w)).catch(() => false);
      } else if (type === 'report' && data.id) {
        ok = await runMutations(buildReportMutation({ ...data, reporterId: callerUser?.id || auth.uid })).catch(() => false);
      } else if (type === 'conversation' && data.id) {
        if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.permissions?.canMessage === false)) {
          res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
          return;
        }
        const isParticipant =
          callerIsAdmin ||
          isOwnerOfRecord(auth, callerUser, String(data.buyerId || '')) ||
          isOwnerOfRecord(auth, callerUser, String(data.sellerId || ''));
        if (!isParticipant) {
          res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
          return;
        }
        ok = await runMutations(buildConversationMutation(data)).catch(() => false);
      } else if (type === 'payment' && data.id) {
        const p = callerIsAdmin ? data : { ...data, sellerId: callerUser?.id || auth.uid };
        ok = await runMutations(buildPaymentMutation(p)).catch(() => false);
      }

      res.status(200).json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    if (postAction === 'update-wanted') {
      const id = String(body.id || query.id || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['active', 'fulfilled', 'closed'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required' });
        return;
      }
      const existing = await getWantedByIdFromD1(id);
      if (!existing) {
        res.status(404).json({ success: false, configured: cfg.configured, error: 'Wanted request not found' });
        return;
      }
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing.buyerId || ''))) {
        res.status(403).json({ success: false, error: 'Access denied' });
        return;
      }
      const updated = { ...existing, status, updatedAt: nowIso() };
      const ok = await runMutations(buildWantedMutation(updated)).catch(() => false);
      res.status(ok ? 200 : 503).json({ success: ok, configured: cfg.configured, wantedRequest: updated });
      return;
    }

    if (postAction === 'update-report') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const id = String(body.id || query.id || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['pending', 'dismissed', 'action_taken', 'resolved'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required' });
        return;
      }
      const existing = await getReportByIdFromD1(id);
      if (!existing) {
        res.status(404).json({ success: false, configured: cfg.configured, error: 'Report not found' });
        return;
      }
      const updated = { ...existing, status };
      const ok = await runMutations(buildReportMutation(updated)).catch(() => false);
      res.status(ok ? 200 : 503).json({ success: ok, configured: cfg.configured, report: updated });
      return;
    }

    if (!callerIsAdmin) {
      res.status(403).json({ success: false, error: 'Admin permission required for snapshot sync.' });
      return;
    }

    const snapshot = body.snapshot || body || {};
    if (!cfg.configured) {
      res.status(200).json({
        success: false,
        configured: false,
        databaseId: cfg.databaseId,
        error: 'Cloudflare D1 API token is not configured.',
      });
      return;
    }
    const schema = await ensureD1Schema(true);
    if (!schema.ok) {
      res.status(502).json({ success: false, configured: true, databaseId: cfg.databaseId, error: schema.error });
      return;
    }
    const mutations: { sql: string; params: unknown[] }[] = [];
    if (snapshot.settings) mutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
    for (const cat of snapshot.categories || []) if (cat?.id) mutations.push(...buildCategoryMutation(cat));
    for (const ad of snapshot.listings || []) if (ad?.id) mutations.push(...buildListingMutation(ad));
    for (const u of snapshot.users || []) if (u?.id) mutations.push(...buildUserMutation(u));
    for (const w of snapshot.wantedRequests || []) if (w?.id) mutations.push(...buildWantedMutation(w));
    for (const rep of snapshot.reports || []) if (rep?.id) mutations.push(...buildReportMutation(rep));
    for (const conv of snapshot.conversations || []) if (conv?.id) mutations.push(...buildConversationMutation(conv));
    for (const pay of snapshot.payments || []) if (pay?.id) mutations.push(...buildPaymentMutation(pay));
    for (const log of snapshot.auditLogs || []) if (log?.id) mutations.push(...buildAuditLogMutation(log));

    for (const m of mutations) {
      const r = await d1Query(m.sql, m.params);
      if (!r.success) {
        res.status(502).json({ success: false, configured: true, databaseId: cfg.databaseId, error: r.error });
        return;
      }
    }
    res.status(200).json({ success: true, configured: true, databaseId: cfg.databaseId, syncedAt: nowIso() });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
