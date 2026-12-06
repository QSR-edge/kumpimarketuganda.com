import crypto from 'crypto';
import type {
  Advertisement,
  Category,
  Conversation,
  ListingReport,
  PlatformSettings,
  User,
  WantedRequest,
  AdvertisingPackage,
  VideoAdvertisement,
  VideoAdPaymentRecord,
} from '../src/types';
import { INITIAL_ADVERTISING_PACKAGES, type AdminPasscodeRecord } from './db';
import { normalizePackagesMap } from '../src/lib/packages';

export interface D1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
  configured: boolean;
  usersDatabaseId?: string;
  usersDatabaseName?: string;
  usersDbDedicated?: boolean;
}

export interface D1SyncSnapshot {
  settings?: PlatformSettings | Record<string, any> | null;
  categories?: Category[];
  listings?: Advertisement[];
  users?: User[];
  wantedRequests?: WantedRequest[];
  reports?: ListingReport[];
  conversations?: Conversation[];
}

export const DEFAULT_PUBLIC_D1_DATABASE_ID = 'fac8c3eb-b26e-448b-a288-850ba3df904b';
export const DEFAULT_USERS_D1_DATABASE_ID = '666a90ef-117d-4458-a66e-f6f9ed49b2e7';

export function getD1Config(): D1Config {
  const accountId = (
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    process.env.R2_ACCOUNT_ID ||
    process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
    ''
  ).trim();
  const databaseId = (
    process.env.CLOUDFLARE_D1_DATABASE_ID ||
    process.env.D1_DATABASE_ID ||
    DEFAULT_PUBLIC_D1_DATABASE_ID
  ).trim();
  const apiToken = (
    process.env.CLOUDFLARE_D1_API_TOKEN ||
    process.env.CLOUDFLARE_API_TOKEN ||
    ''
  ).trim();

  const rawUsersDatabaseId = (
    process.env.CLOUDFLARE_USERS_D1_DATABASE_ID ||
    process.env.USERS_D1_DATABASE_ID ||
    DEFAULT_USERS_D1_DATABASE_ID
  ).trim();
  const usersDbDedicated = Boolean(rawUsersDatabaseId && rawUsersDatabaseId !== databaseId);

  return {
    accountId,
    databaseId,
    apiToken,
    configured: Boolean(accountId && databaseId && apiToken),
    usersDatabaseId: usersDbDedicated ? rawUsersDatabaseId : undefined,
    usersDatabaseName: (process.env.CLOUDFLARE_USERS_D1_NAME || '').trim() || undefined,
    usersDbDedicated,
  };
}

export function getUsersD1Config(): D1Config {
  const main = getD1Config();
  const rawUsersDatabaseId = (
    process.env.CLOUDFLARE_USERS_D1_DATABASE_ID ||
    process.env.USERS_D1_DATABASE_ID ||
    DEFAULT_USERS_D1_DATABASE_ID
  ).trim();
  const usersDatabaseName = (process.env.CLOUDFLARE_USERS_D1_NAME || '').trim() || undefined;
  const usersDbDedicated = Boolean(rawUsersDatabaseId && rawUsersDatabaseId !== main.databaseId);
  return {
    ...main,
    databaseId: usersDbDedicated ? rawUsersDatabaseId : '',
    usersDatabaseId: usersDbDedicated ? rawUsersDatabaseId : undefined,
    usersDatabaseName,
    usersDbDedicated,
    configured: Boolean(main.accountId && main.apiToken && usersDbDedicated),
  };
}

export const D1_SCHEMA_STATEMENTS: string[] = [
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
  `CREATE TABLE IF NOT EXISTS advertising_packages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    duration_days INTEGER NOT NULL DEFAULT 7,
    price_ugx REAL NOT NULL DEFAULT 10000,
    is_active INTEGER NOT NULL DEFAULT 1,
    allowed_placements_json TEXT DEFAULT '["hero_video"]',
    rotation_priority INTEGER DEFAULT 1,
    max_active_ads INTEGER DEFAULT 0,
    raw_json TEXT NOT NULL,
    created_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS video_advertisements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    youtube_video_id TEXT NOT NULL,
    youtube_url TEXT NOT NULL,
    embed_url TEXT NOT NULL,
    website_url TEXT DEFAULT '',
    title TEXT DEFAULT '',
    description TEXT DEFAULT '',
    thumbnail_url TEXT DEFAULT '',
    video_duration_seconds INTEGER DEFAULT 15,
    placements_json TEXT DEFAULT '["hero_video"]',
    rotation_priority INTEGER DEFAULT 1,
    duration_days INTEGER DEFAULT 7,
    amount_ugx REAL DEFAULT 0,
    payment_status TEXT DEFAULT 'unpaid',
    payment_reference TEXT DEFAULT '',
    payment_transaction_id TEXT DEFAULT '',
    approval_status TEXT DEFAULT 'pending',
    display_status TEXT DEFAULT 'inactive',
    rejection_reason TEXT DEFAULT '',
    impressions_count INTEGER DEFAULT 0,
    clicks_count INTEGER DEFAULT 0,
    start_at TEXT DEFAULT '',
    expires_at TEXT DEFAULT '',
    created_at TEXT DEFAULT '',
    updated_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS advertisement_payments (
    id TEXT PRIMARY KEY,
    advertisement_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    amount_ugx REAL NOT NULL DEFAULT 0,
    currency TEXT DEFAULT 'UGX',
    provider TEXT DEFAULT 'jjuma_pay',
    transaction_id TEXT DEFAULT '',
    reference TEXT DEFAULT '',
    status TEXT DEFAULT 'successful',
    created_at TEXT DEFAULT '',
    raw_json TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS advertisement_impressions (
    id TEXT PRIMARY KEY,
    advertisement_id TEXT NOT NULL,
    viewer_key TEXT DEFAULT '',
    placement TEXT DEFAULT 'hero_video',
    created_at TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS advertisement_clicks (
    id TEXT PRIMARY KEY,
    advertisement_id TEXT NOT NULL,
    viewer_key TEXT DEFAULT '',
    destination_url TEXT DEFAULT '',
    created_at TEXT DEFAULT ''
  )`,
  `CREATE INDEX IF NOT EXISTS idx_listings_status_district ON listings(status, district)`,
  `CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category_id)`,
  `CREATE INDEX IF NOT EXISTS idx_wanted_status ON wanted_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_payments_seller ON payments(seller_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_video_ads_user ON video_advertisements(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_video_ads_live ON video_advertisements(payment_status, approval_status, display_status, expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ad_payments_tx ON advertisement_payments(transaction_id, reference)`,
  `CREATE INDEX IF NOT EXISTS idx_ad_impressions_ad ON advertisement_impressions(advertisement_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ad_clicks_ad ON advertisement_clicks(advertisement_id, created_at)`,
];

const LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1 = [
  'admin_passcodes',
  'admin_security_meta',
  'audit_logs',
  'privacy_requests',
  'users',
] as const;

const LEGACY_PRIVATE_INDEXES_IN_PUBLIC_D1 = [
  'idx_users_email',
  'idx_privacy_user',
  'idx_audit_timestamp',
  'idx_admin_passcodes_active',
] as const;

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
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT DEFAULT '',
    name TEXT DEFAULT '',
    role TEXT DEFAULT 'buyer',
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

export async function d1Query<T = any>(
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  return d1QueryOnDatabase<T>(getD1Config(), sql, params);
}

export async function usersD1Query<T = any>(
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  return d1QueryOnDatabase<T>(getUsersD1Config(), sql, params);
}

async function cleanupEmptyPrivateTablesFromPublicD1(): Promise<void> {
  const existing = await d1Query<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_passcodes','admin_security_meta','audit_logs','privacy_requests','users')`
  ).catch(() => ({ success: false, results: [] as { name: string }[] }));
  if (!existing.success || !existing.results.length) return;
  const present = new Set(existing.results.map((r) => String(r.name || '')));
  for (const idxName of LEGACY_PRIVATE_INDEXES_IN_PUBLIC_D1) {
    await d1Query(`DROP INDEX IF EXISTS ${idxName}`).catch(() => {});
  }
  for (const tbl of ['admin_passcodes', 'audit_logs', 'privacy_requests', 'users'] as const) {
    if (!present.has(tbl)) continue;
    const cntRes = await d1Query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ${tbl}`).catch(() => ({ success: false, results: [] as { cnt: number }[] }));
    if (cntRes.success && Number(cntRes.results[0]?.cnt || 0) === 0) {
      await d1Query(`DROP TABLE IF EXISTS ${tbl}`).catch(() => {});
      present.delete(tbl);
    }
  }
  if (present.has('admin_security_meta')) {
    let passcodesEmpty = !present.has('admin_passcodes');
    if (!passcodesEmpty) {
      const pCnt = await d1Query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM admin_passcodes`).catch(() => ({ success: false, results: [] as { cnt: number }[] }));
      passcodesEmpty = pCnt.success && Number(pCnt.results[0]?.cnt || 0) === 0;
    }
    if (passcodesEmpty) {
      await d1Query(`DROP TABLE IF EXISTS admin_security_meta`).catch(() => {});
    }
  }
}

export async function ensureD1Schema(force = false): Promise<{ ok: boolean; error?: string }> {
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
  await cleanupEmptyPrivateTablesFromPublicD1().catch(() => {});
  const pkgCountRes = await d1Query<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM advertising_packages`).catch(() => ({
    success: false,
    results: [] as { cnt: number }[],
  }));
  if (pkgCountRes.success && Number(pkgCountRes.results[0]?.cnt || 0) === 0) {
    for (const pkg of INITIAL_ADVERTISING_PACKAGES) {
      await syncAdvertisingPackageToD1(pkg).catch(() => false);
    }
  }
  schemaInitializedForDb = cfg.databaseId;
  return { ok: true };
}

export async function ensureUsersD1Schema(force = false): Promise<{ ok: boolean; error?: string }> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) {
    return { ok: false, error: 'Dedicated Private Users & Admin D1 database is not configured' };
  }
  if (!force && usersSchemaInitializedForDb === ucfg.databaseId) {
    return { ok: true };
  }
  const combined = `${USERS_ONLY_SCHEMA_STATEMENTS.join(';\n')};`;
  const res = await usersD1Query(combined);
  if (!res.success) {
    return { ok: false, error: res.error };
  }
  for (const alterSql of USER_COLUMN_MIGRATIONS) {
    await usersD1Query(alterSql).catch(() => {});
  }
  usersSchemaInitializedForDb = ucfg.databaseId;
  return { ok: true };
}

function sanitizeUserRecord(u: User | Record<string, any>): Record<string, any> {
  const { password: _pw, ...safe } = u as any;
  return safe;
}

function nowIso(): string {
  return new Date().toISOString();
}

function buildCategoryMutation(cat: Category | Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(cat);
  const ts = String((cat as any).updatedAt || nowIso());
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

function buildListingMutation(ad: Advertisement | Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(ad);
  const ts = String((ad as any).updatedAt || nowIso());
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

function buildSettingsMutation(s: PlatformSettings | Record<string, any>, docId = 'platform'): { sql: string; params: unknown[] }[] {
  const normalizedPkgs = normalizePackagesMap(s.packages, s);
  const stdFee = Number(s.standardListingFeeUgx ?? (s as any).standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5000);
  const renFee = Number(s.renewalFeeUgx ?? (s as any).renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2000);
  const featFee = Number((s as any).featuredListingFeeUgx ?? (s as any).featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15000);
  const boostFee = Number((s as any).boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 10000);
  const agentFee = Number((s as any).agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 20000);
  const bizFee = Number((s as any).businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35000);
  const bizGoldFee = Number((s as any).businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65000);
  const diamFee = Number((s as any).diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 100000);
  const durationDays = Number(s.standardDurationDays ?? (s as any).standard_duration_days ?? 30);
  const freePost = Boolean(s.freePostingEnabled ?? (s as any).free_posting_enabled ?? false);
  const freeRen = Boolean(s.freeRenewalEnabled ?? (s as any).free_renewal_enabled ?? false);
  const freeBoost = Boolean((s as any).freeBoostEnabled ?? (s as any).free_boost_enabled ?? false);
  const rawBoostPrice = (s as any).boostPriceUgx ?? (s as any).boost_price_ugx;
  const boostPriceUgx = typeof rawBoostPrice === 'number' && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : undefined;
  const heroNotice = String(s.heroNotice ?? (s as any).hero_notice ?? '');

  const enriched = {
    ...s,
    siteName: String(s.siteName || (s as any).site_name || 'Kumpi Market Uganda'),
    site_name: String(s.siteName || (s as any).site_name || 'Kumpi Market Uganda'),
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
    ...(boostPriceUgx !== undefined ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {}),
    boostBannerDurationDays: Math.max(1, Number((s as any).boostBannerDurationDays ?? 14)),
    boostBannerRotationSeconds: Math.max(3, Number((s as any).boostBannerRotationSeconds ?? 5)),
    heroNotice: heroNotice,
    hero_notice: heroNotice,
    packages: normalizedPkgs,
    packages_json: JSON.stringify(normalizedPkgs),
    updatedAt: String((s as any).updatedAt || nowIso()),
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

function buildUserMutation(user: User | Record<string, any>): { sql: string; params: unknown[] }[] {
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
              id, email, name, role, phone, whatsapp, region, district, location_details, business_name, is_verified,
              joined_date, avatar_url, avatar_r2_key, account_type, owner_full_name, national_id_number, national_id_url, national_id_r2_key,
              onboarding_completed, documents_submitted_at, allow_document_update, account_status, suspension_reason, verification_status,
              verification_note, deletion_requested_at, deletion_reason, permissions_json, raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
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
              account_type = excluded.account_type,
              owner_full_name = excluded.owner_full_name,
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
        String(safe.accountType || 'regular'),
        String(safe.ownerFullName || ''),
        String(safe.nationalIdNumber || ''),
        String(safe.nationalIdUrl || ''),
        String(safe.nationalIdR2Key || ''),
        safe.onboardingCompleted ? 1 : 0,
        String(safe.documentsSubmittedAt || ''),
        safe.allowDocumentUpdate ? 1 : 0,
        String(safe.accountStatus || 'active'),
        String(safe.suspensionReason || ''),
        String(safe.verificationStatus || 'unsubmitted'),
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

function buildPaymentMutation(p: Record<string, any>): { sql: string; params: unknown[] }[] {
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

function buildAuditLogMutation(log: Record<string, any>): { sql: string; params: unknown[] }[] {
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

function buildWantedMutation(w: WantedRequest | Record<string, any>): { sql: string; params: unknown[] }[] {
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

function buildReportMutation(r: ListingReport | Record<string, any>): { sql: string; params: unknown[] }[] {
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

function buildConversationMutation(c: Conversation | Record<string, any>): { sql: string; params: unknown[] }[] {
  const raw = JSON.stringify(c);
  const ts = String((c as any).updatedAt || nowIso());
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
        String((c as any).listingId || ''),
        String((c as any).buyerId || ''),
        String((c as any).sellerId || ''),
        JSON.stringify(Array.isArray((c as any).participants) ? (c as any).participants : []),
        JSON.stringify(Array.isArray((c as any).messages) ? (c as any).messages : []),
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

export async function syncCategoryToD1(cat: Category | Record<string, any>): Promise<boolean> {
  if (!cat?.id) return false;
  return runMutations(buildCategoryMutation(cat)).catch(() => false);
}

export async function deleteCategoryFromD1(id: string): Promise<boolean> {
  if (!id) return false;
  return runMutations([
    { sql: 'DELETE FROM categories WHERE id = ?', params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'categories' AND doc_id = ?", params: [id] },
  ]).catch(() => false);
}

export async function syncListingToD1(ad: Advertisement | Record<string, any>): Promise<boolean> {
  if (!ad?.id) return false;
  return runMutations(buildListingMutation(ad)).catch(() => false);
}

export async function deleteListingFromD1(id: string): Promise<boolean> {
  if (!id) return false;
  return runMutations([
    { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
  ]).catch(() => false);
}

export async function syncSettingsToD1(s: PlatformSettings | Record<string, any>, docId = 'platform'): Promise<boolean> {
  if (!s) return false;
  return runMutations(buildSettingsMutation(s, docId)).catch(() => false);
}

export async function syncUserToD1(u: User | Record<string, any>): Promise<boolean> {
  if (!u?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildUserMutation(u)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}

export async function syncPrivacyRequestToD1(reqRec: Record<string, any>): Promise<boolean> {
  if (!reqRec?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildPrivacyRequestMutation(reqRec)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}

export async function getPrivacyRequestsFromD1(userId?: string): Promise<Record<string, any>[]> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return [];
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

export async function syncWantedToD1(w: WantedRequest | Record<string, any>): Promise<boolean> {
  if (!w?.id) return false;
  return runMutations(buildWantedMutation(w)).catch(() => false);
}

export async function deleteWantedFromD1(id: string): Promise<boolean> {
  if (!id) return false;
  return runMutations([
    { sql: 'DELETE FROM wanted_requests WHERE id = ?', params: [id] },
    { sql: "DELETE FROM firestore_documents WHERE collection_name = 'wanted_requests' AND doc_id = ?", params: [id] },
  ]).catch(() => false);
}

export async function syncReportToD1(r: ListingReport | Record<string, any>): Promise<boolean> {
  if (!r?.id) return false;
  return runMutations(buildReportMutation(r)).catch(() => false);
}

export async function syncConversationToD1(c: Conversation | Record<string, any>): Promise<boolean> {
  if (!c?.id) return false;
  return runMutations(buildConversationMutation(c)).catch(() => false);
}

export async function syncPaymentToD1(p: Record<string, any>): Promise<boolean> {
  if (!p?.id) return false;
  return runMutations(buildPaymentMutation(p)).catch(() => false);
}

export async function syncAuditLogToD1(log: Record<string, any>): Promise<boolean> {
  if (!log?.id) return false;
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) return false;
  const schema = await ensureUsersD1Schema();
  if (!schema.ok) return false;
  for (const m of buildAuditLogMutation(log)) {
    const r = await usersD1Query(m.sql, m.params);
    if (!r.success) return false;
  }
  return true;
}

export async function getAllUsersFromD1(): Promise<Record<string, any>[]> {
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

export async function getPaymentsFromD1(sellerId?: string): Promise<Record<string, any>[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const cleanSeller = String(sellerId || '').trim();
  const res = cleanSeller
    ? await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM payments WHERE seller_id = ? ORDER BY created_at DESC`,
        [cleanSeller]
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

export async function getAuditLogsFromD1(): Promise<Record<string, any>[]> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured || !ucfg.usersDbDedicated) return [];
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`);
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

export async function updateListingsSellerVerifiedInD1(sellerId: string, verified: boolean): Promise<void> {
  const cfg = getD1Config();
  if (!cfg.configured || !sellerId) return;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM listings WHERE seller_id = ?`,
    [sellerId]
  );
  if (!res.success) return;
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json);
      if (ad?.id) {
        ad.sellerVerified = verified;
        await syncListingToD1(ad);
      }
    } catch {}
  }
}

export async function syncSnapshotToD1(snapshot: D1SyncSnapshot): Promise<{
  success: boolean;
  configured: boolean;
  databaseId: string;
  counts: {
    settings: number;
    categories: number;
    listings: number;
    users: number;
    wanted_requests: number;
    reports: number;
    conversations: number;
  };
  syncedAt?: string;
  error?: string;
}> {
  const cfg = getD1Config();
  const counts = {
    settings: snapshot.settings ? 1 : 0,
    categories: snapshot.categories?.length || 0,
    listings: snapshot.listings?.length || 0,
    users: snapshot.users?.length || 0,
    wanted_requests: snapshot.wantedRequests?.length || 0,
    reports: snapshot.reports?.length || 0,
    conversations: snapshot.conversations?.length || 0,
  };

  if (!cfg.configured) {
    return {
      success: false,
      configured: false,
      databaseId: cfg.databaseId,
      counts,
      error: 'Cloudflare D1 API token (CLOUDFLARE_D1_API_TOKEN with D1 Edit permission) is not configured yet.',
    };
  }

  const schema = await ensureD1Schema(true);
  if (!schema.ok) {
    return {
      success: false,
      configured: true,
      databaseId: cfg.databaseId,
      counts,
      error: schema.error,
    };
  }

  const mutations: { sql: string; params: unknown[] }[] = [];
  if (snapshot.settings) {
    mutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
  }
  for (const cat of snapshot.categories || []) {
    if (cat?.id) mutations.push(...buildCategoryMutation(cat));
  }
  for (const ad of snapshot.listings || []) {
    if (ad?.id) mutations.push(...buildListingMutation(ad));
  }
  for (const w of snapshot.wantedRequests || []) {
    if (w?.id) mutations.push(...buildWantedMutation(w));
  }
  for (const rep of snapshot.reports || []) {
    if (rep?.id) mutations.push(...buildReportMutation(rep));
  }
  for (const conv of snapshot.conversations || []) {
    if (conv?.id) mutations.push(...buildConversationMutation(conv));
  }

  for (const m of mutations) {
    const res = await d1Query(m.sql, m.params);
    if (!res.success) {
      return {
        success: false,
        configured: true,
        databaseId: cfg.databaseId,
        counts,
        error: res.error,
      };
    }
  }

  if (Array.isArray(snapshot.users) && snapshot.users.length > 0) {
    const ucfg = getUsersD1Config();
    if (ucfg.configured && ucfg.usersDbDedicated) {
      await ensureUsersD1Schema().catch(() => {});
      for (const u of snapshot.users) {
        if (u?.id) {
          await syncUserToD1(u).catch(() => false);
        }
      }
    }
  }

  return {
    success: true,
    configured: true,
    databaseId: cfg.databaseId,
    counts,
    syncedAt: nowIso(),
  };
}

export async function getListingsFromD1(): Promise<Advertisement[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM listings ORDER BY is_promoted DESC, created_at DESC`
  );
  if (!res.success) return [];
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const out: Advertisement[] = [];
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json) as Advertisement;
      if (!ad || !ad.id) continue;
      const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
      if (!isNaN(expMs) && now >= expMs + threeDaysMs) continue;
      out.push(ad);
    } catch {}
  }
  return out;
}

export async function getListingByIdFromD1(id: string): Promise<Advertisement | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM listings WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json) as Advertisement;
  } catch {
    return null;
  }
}

export async function updateListingFieldsInD1(id: string, patch: Partial<Advertisement>): Promise<Advertisement | null> {
  const existing = await getListingByIdFromD1(id);
  if (!existing) return null;
  const merged: Advertisement = {
    ...existing,
    ...patch,
    id: existing.id,
  };
  await syncListingToD1(merged);
  return merged;
}

export async function incrementListingMetricInD1(
  id: string,
  field: 'viewsCount' | 'impressionsCount' | 'phoneClicksCount' | 'whatsappClicksCount' | 'inquiriesCount' | 'favoritesCount' | 'sharesCount' | 'bannerViewCount' | 'bannerClickCount',
  delta = 1
): Promise<Advertisement | null> {
  const existing = await getListingByIdFromD1(id);
  if (!existing) return null;
  const nextVal = Math.max(0, Number((existing as any)[field] || 0) + delta);
  const updated: Advertisement = {
    ...existing,
    [field]: nextVal,
  };
  await syncListingToD1(updated);
  return updated;
}

export async function getCategoriesFromD1(): Promise<Category[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM categories ORDER BY name ASC`);
  if (!res.success) return [];
  const out: Category[] = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json) as Category;
      if (c?.id) out.push(c);
    } catch {}
  }
  return out;
}

export async function getSettingsFromD1(): Promise<PlatformSettings | null> {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const parsed = JSON.parse(res.results[0].raw_json) as any;
    const normalizedPkgs = normalizePackagesMap(parsed.packages, parsed);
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
    const rawBoostPrice = parsed.boostPriceUgx ?? parsed.boost_price_ugx;
    const boostPriceUgx = typeof rawBoostPrice === 'number' && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : undefined;
    const heroNotice = String(parsed.heroNotice ?? parsed.hero_notice ?? '');

    return {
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
      ...(boostPriceUgx !== undefined ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {}),
      boostBannerDurationDays: Math.max(1, Number(parsed.boostBannerDurationDays ?? 14)),
      boostBannerRotationSeconds: Math.max(3, Number(parsed.boostBannerRotationSeconds ?? 5)),
      heroNotice: heroNotice,
      hero_notice: heroNotice,
      packages: normalizedPkgs,
      packages_json: JSON.stringify(normalizedPkgs),
    } as PlatformSettings;
  } catch {
    return null;
  }
}

export async function getWantedRequestsFromD1(): Promise<WantedRequest[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM wanted_requests ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: WantedRequest[] = [];
  for (const row of res.results) {
    try {
      const w = JSON.parse(row.raw_json) as WantedRequest;
      if (w?.id) out.push(w);
    } catch {}
  }
  return out;
}

export async function getReportsFromD1(): Promise<ListingReport[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM reports ORDER BY created_at DESC`);
  if (!res.success) return [];
  const out: ListingReport[] = [];
  for (const row of res.results) {
    try {
      const r = JSON.parse(row.raw_json) as ListingReport;
      if (r?.id) out.push(r);
    } catch {}
  }
  return out;
}

export async function getUserFromD1(params: {
  id?: string;
  email?: string;
  phone?: string;
}): Promise<Record<string, any> | null> {
  const cfg = getUsersD1Config();
  if (!cfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {});
  const id = String(params.id || '').trim();
  const email = String(params.email || '').trim().toLowerCase();
  const phoneDigits = String(params.phone || '').replace(/\D/g, '');
  let res: { success: boolean; results: { raw_json: string }[] } = { success: false, results: [] };
  if (id) {
    res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`, [id]);
  } else if (email) {
    res = await usersD1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`, [email]);
  } else if (phoneDigits.length >= 9) {
    const tail = phoneDigits.slice(-9);
    res = await usersD1Query<{ raw_json: string }>(
      `SELECT raw_json FROM users WHERE phone LIKE ? OR whatsapp LIKE ? LIMIT 1`,
      [`%${tail}`, `%${tail}`]
    );
  }
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return sanitizeUserRecord(JSON.parse(res.results[0].raw_json));
  } catch {
    return null;
  }
}

export async function getConversationsFromD1(userId?: string): Promise<Conversation[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const cleanUid = String(userId || '').trim();
  const res = cleanUid
    ? await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM conversations WHERE buyer_id = ? OR seller_id = ? ORDER BY updated_at DESC`,
        [cleanUid, cleanUid]
      )
    : await d1Query<{ raw_json: string }>(`SELECT raw_json FROM conversations ORDER BY updated_at DESC`);
  if (!res.success) return [];
  const out: Conversation[] = [];
  for (const row of res.results) {
    try {
      const c = JSON.parse(row.raw_json) as Conversation;
      if (c?.id) out.push(c);
    } catch {}
  }
  return out;
}

export async function updateWantedStatusInD1(id: string, status: string): Promise<WantedRequest | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM wanted_requests WHERE id = ? LIMIT 1`, [id]);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const existing = JSON.parse(res.results[0].raw_json) as WantedRequest;
    const updated: WantedRequest = { ...existing, status: status as WantedRequest['status'] };
    await syncWantedToD1(updated);
    return updated;
  } catch {
    return null;
  }
}

export async function updateReportStatusInD1(id: string, status: string): Promise<ListingReport | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM reports WHERE id = ? LIMIT 1`, [id]);
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    const existing = JSON.parse(res.results[0].raw_json) as ListingReport;
    const updated: ListingReport = { ...existing, status: status as any };
    await syncReportToD1(updated);
    return updated;
  } catch {
    return null;
  }
}

export async function getD1TableCounts(): Promise<Record<string, number> | null> {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<Record<string, number>>(
    `SELECT
       (SELECT COUNT(*) FROM categories) AS categories,
       (SELECT COUNT(*) FROM listings) AS listings,
       (SELECT COUNT(*) FROM settings) AS settings,
       (SELECT COUNT(*) FROM wanted_requests) AS wanted_requests,
       (SELECT COUNT(*) FROM reports) AS reports,
       (SELECT COUNT(*) FROM conversations) AS conversations,
       (SELECT COUNT(*) FROM firestore_documents) AS firestore_documents`
  );
  if (!res.success || !res.results[0]) return null;
  const row = res.results[0];

  let usersCount = 0;
  let auditLogsCount = 0;
  const ucfg = getUsersD1Config();
  if (ucfg.configured && ucfg.usersDbDedicated) {
    await ensureUsersD1Schema().catch(() => {});
    const uRes = await usersD1Query<Record<string, number>>(
      `SELECT
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM audit_logs) AS audit_logs`
    ).catch(() => ({ success: false, results: [] as Record<string, number>[] }));
    if (uRes.success && uRes.results[0]) {
      usersCount = Number(uRes.results[0].users || 0);
      auditLogsCount = Number(uRes.results[0].audit_logs || 0);
    }
  }

  return {
    categories: Number(row.categories || 0),
    listings: Number(row.listings || 0),
    settings: Number(row.settings || 0),
    users: usersCount,
    audit_logs: auditLogsCount,
    wanted_requests: Number(row.wanted_requests || 0),
    reports: Number(row.reports || 0),
    conversations: Number(row.conversations || 0),
    firestore_documents: Number(row.firestore_documents || 0),
  };
}

export async function cleanupPrivateAdminTablesInPublicD1(): Promise<{
  success: boolean;
  configured: boolean;
  migratedAuditLogs: number;
  migratedUsers: number;
  migratedPrivacyRequests: number;
  migratedAdminPasscodes: number;
  droppedTables: string[];
  error?: string;
}> {
  const cfg = getD1Config();
  if (!cfg.configured) {
    return {
      success: false,
      configured: false,
      migratedAuditLogs: 0,
      migratedUsers: 0,
      migratedPrivacyRequests: 0,
      migratedAdminPasscodes: 0,
      droppedTables: [],
      error: 'Cloudflare D1 API token not configured',
    };
  }

  const existing = await d1Query<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('admin_passcodes','admin_security_meta','audit_logs','privacy_requests','users')`
  );
  if (!existing.success) {
    return {
      success: false,
      configured: true,
      migratedAuditLogs: 0,
      migratedUsers: 0,
      migratedPrivacyRequests: 0,
      migratedAdminPasscodes: 0,
      droppedTables: [],
      error: existing.error,
    };
  }

  const present = new Set(existing.results.map((r) => String(r.name || '')));
  let migratedAuditLogs = 0;
  let migratedUsers = 0;
  let migratedPrivacyRequests = 0;
  let migratedAdminPasscodes = 0;

  const ucfg = getUsersD1Config();
  if (ucfg.configured && ucfg.usersDbDedicated) {
    await ensureUsersD1Schema().catch(() => {});
    if (present.has('admin_security_meta')) {
      const metaRes = await d1Query<{ meta_key: string; meta_value: string; updated_at: string }>(
        `SELECT meta_key, meta_value, updated_at FROM admin_security_meta`
      ).catch(() => ({ success: false, results: [] as { meta_key: string; meta_value: string; updated_at: string }[] }));
      for (const m of metaRes.results) {
        if (m?.meta_key && m?.meta_value) {
          await usersD1Query(
            `INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES (?, ?, ?)`,
            [String(m.meta_key), String(m.meta_value), String(m.updated_at || nowIso())]
          ).catch(() => {});
        }
      }
    }
    if (present.has('admin_passcodes')) {
      const passRes = await d1Query<{
        id: string;
        label: string;
        passcode_hash: string;
        salt: string;
        is_active: number;
        created_at: string;
        updated_at: string;
        last_used_at: string;
        created_by: string;
      }>(
        `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by FROM admin_passcodes`
      ).catch(() => ({ success: false, results: [] as any[] }));
      for (const p of passRes.results) {
        if (p?.id && p?.passcode_hash && p?.salt) {
          const ins = await usersD1Query(
            `INSERT OR IGNORE INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(p.id),
              String(p.label || ''),
              String(p.passcode_hash),
              String(p.salt),
              Number(p.is_active) ? 1 : 0,
              String(p.created_at || nowIso()),
              String(p.updated_at || nowIso()),
              String(p.last_used_at || ''),
              String(p.created_by || ''),
            ]
          ).catch(() => ({ success: false }));
          if (ins.success) migratedAdminPasscodes++;
        }
      }
    }
    if (present.has('audit_logs')) {
      const logsRes = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM audit_logs`).catch(() => ({
        success: false,
        results: [] as { raw_json: string }[],
      }));
      for (const r of logsRes.results) {
        try {
          const log = JSON.parse(r.raw_json);
          if (log?.id && (await syncAuditLogToD1(log))) {
            migratedAuditLogs++;
          }
        } catch {}
      }
    }
    if (present.has('users')) {
      const usersRes = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM users`).catch(() => ({
        success: false,
        results: [] as { raw_json: string }[],
      }));
      for (const r of usersRes.results) {
        try {
          const u = JSON.parse(r.raw_json);
          if (u?.id && (await syncUserToD1(u))) {
            migratedUsers++;
          }
        } catch {}
      }
    }
    if (present.has('privacy_requests')) {
      const privRes = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM privacy_requests`).catch(() => ({
        success: false,
        results: [] as { raw_json: string }[],
      }));
      for (const r of privRes.results) {
        try {
          const p = JSON.parse(r.raw_json);
          if (p?.id && (await syncPrivacyRequestToD1(p))) {
            migratedPrivacyRequests++;
          }
        } catch {}
      }
    }
  }

  const droppedTables: string[] = [];
  for (const idxName of LEGACY_PRIVATE_INDEXES_IN_PUBLIC_D1) {
    await d1Query(`DROP INDEX IF EXISTS ${idxName}`).catch(() => {});
  }
  for (const tbl of LEGACY_PRIVATE_TABLES_IN_PUBLIC_D1) {
    if (!present.has(tbl)) continue;
    const dropRes = await d1Query(`DROP TABLE IF EXISTS ${tbl}`);
    if (dropRes.success) {
      droppedTables.push(tbl);
    }
  }

  return {
    success: true,
    configured: true,
    migratedAuditLogs,
    migratedUsers,
    migratedPrivacyRequests,
    migratedAdminPasscodes,
    droppedTables,
  };
}

function sqlLit(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function formatSqlInsert(sqlTemplate: string, params: unknown[]): string {
  let idx = 0;
  return sqlTemplate.replace(/\?/g, () => sqlLit(params[idx++]));
}

export function exportSnapshotAsSqliteDump(snapshot: D1SyncSnapshot): string {
  const lines: string[] = [
    '-- Kumpi Market Uganda — Firestore to Cloudflare Public Marketplace D1 SQLite Export',
    `-- Target Public Database ID: ${getD1Config().databaseId}`,
    '-- Note: Private user profiles, privacy requests, admin passcodes, and audit logs live in the isolated Private Users D1.',
    `-- Generated At: ${nowIso()}`,
    '',
    ...D1_SCHEMA_STATEMENTS.map((s) => `${s};`),
    '',
  ];

  const allMutations: { sql: string; params: unknown[] }[] = [];
  if (snapshot.settings) allMutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
  for (const cat of snapshot.categories || []) {
    if (cat?.id) allMutations.push(...buildCategoryMutation(cat));
  }
  for (const ad of snapshot.listings || []) {
    if (ad?.id) allMutations.push(...buildListingMutation(ad));
  }
  for (const w of snapshot.wantedRequests || []) {
    if (w?.id) allMutations.push(...buildWantedMutation(w));
  }
  for (const rep of snapshot.reports || []) {
    if (rep?.id) allMutations.push(...buildReportMutation(rep));
  }
  for (const conv of snapshot.conversations || []) {
    if (conv?.id) allMutations.push(...buildConversationMutation(conv));
  }

  for (const m of allMutations) {
    lines.push(`${formatSqlInsert(m.sql, m.params)};`);
  }

  return `${lines.join('\n')}\n`;
}

export async function getOrCreateAdminHmacSecretFromD1(): Promise<string | null> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query<{ meta_value: string }>(
    `SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`
  );
  if (res.success && res.results[0]?.meta_value && res.results[0].meta_value.length >= 32) {
    return res.results[0].meta_value;
  }
  const secret = crypto.randomBytes(32).toString('hex');
  const ins = await usersD1Query(
    `INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES ('panel_hmac_secret', ?, ?)`,
    [secret, nowIso()]
  );
  if (ins.success) {
    const reread = await usersD1Query<{ meta_value: string }>(
      `SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`
    );
    if (reread.success && reread.results[0]?.meta_value) {
      return reread.results[0].meta_value;
    }
    return secret;
  }
  return null;
}

export async function getAdminPasscodesFromD1(): Promise<AdminPasscodeRecord[] | null> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return null;
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query<{
    id: string;
    label: string;
    passcode_hash: string;
    salt: string;
    is_active: number;
    created_at: string;
    updated_at: string;
    last_used_at: string;
    created_by: string;
  }>(
    `SELECT id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by
     FROM admin_passcodes
     ORDER BY created_at DESC`
  );
  if (!res.success) return null;
  return res.results.map((r) => ({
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

export async function insertAdminPasscodeToD1(record: AdminPasscodeRecord): Promise<boolean> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query(
    `INSERT INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      record.label,
      record.passcodeHash,
      record.salt,
      record.isActive ? 1 : 0,
      record.createdAt,
      record.updatedAt,
      record.lastUsedAt || '',
      record.createdBy || '',
    ]
  );
  return res.success;
}

export async function toggleAdminPasscodeInD1(id: string, isActive: boolean): Promise<boolean> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query(
    `UPDATE admin_passcodes SET is_active = ?, updated_at = ? WHERE id = ?`,
    [isActive ? 1 : 0, nowIso(), id]
  );
  return res.success;
}

export async function touchAdminPasscodeUsedInD1(id: string): Promise<boolean> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  const now = nowIso();
  const res = await usersD1Query(
    `UPDATE admin_passcodes SET last_used_at = ?, updated_at = ? WHERE id = ?`,
    [now, now, id]
  );
  return res.success;
}

export async function deleteAdminPasscodeFromD1(id: string): Promise<boolean> {
  const ucfg = getUsersD1Config();
  if (!ucfg.configured) return false;
  await ensureUsersD1Schema().catch(() => {});
  const res = await usersD1Query(`DELETE FROM admin_passcodes WHERE id = ?`, [id]);
  return res.success;
}

// --- Paid YouTube Video & URL Advertising D1 Operations ---
export async function getAdvertisingPackagesFromD1(includeInactive = false): Promise<AdvertisingPackage[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const sql = includeInactive
    ? `SELECT raw_json FROM advertising_packages ORDER BY price_ugx ASC, rotation_priority ASC`
    : `SELECT raw_json FROM advertising_packages WHERE is_active = 1 ORDER BY price_ugx ASC, rotation_priority ASC`;
  const res = await d1Query<{ raw_json: string }>(sql);
  if (!res.success) return [];
  const out: AdvertisingPackage[] = [];
  for (const row of res.results) {
    try {
      const p = JSON.parse(row.raw_json) as AdvertisingPackage;
      if (p?.id) out.push(p);
    } catch {}
  }
  return out;
}

export async function syncAdvertisingPackageToD1(pkg: AdvertisingPackage): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !pkg?.id) return false;
  const ts = pkg.updatedAt || nowIso();
  const raw = JSON.stringify(pkg);
  const res = await d1Query(
    `INSERT INTO advertising_packages (
       id, name, duration_days, price_ugx, is_active, allowed_placements_json,
       rotation_priority, max_active_ads, raw_json, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       duration_days = excluded.duration_days,
       price_ugx = excluded.price_ugx,
       is_active = excluded.is_active,
       allowed_placements_json = excluded.allowed_placements_json,
       rotation_priority = excluded.rotation_priority,
       max_active_ads = excluded.max_active_ads,
       raw_json = excluded.raw_json,
       updated_at = excluded.updated_at`,
    [
      pkg.id,
      pkg.name,
      Number(pkg.durationDays || 7),
      Number(pkg.priceUgx || 0),
      pkg.isActive !== false ? 1 : 0,
      JSON.stringify(pkg.allowedPlacements || ['hero_video']),
      Number(pkg.rotationPriority || 1),
      Number(pkg.maxActiveAds || 0),
      raw,
      pkg.createdAt || ts,
      ts,
    ]
  );
  return res.success;
}

export async function deleteAdvertisingPackageFromD1(id: string): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return false;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query(`DELETE FROM advertising_packages WHERE id = ?`, [id]);
  return res.success;
}

export async function getVideoAdvertisementsFromD1(filters?: { userId?: string }): Promise<VideoAdvertisement[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = filters?.userId
    ? await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM video_advertisements WHERE user_id = ? ORDER BY created_at DESC`,
        [filters.userId]
      )
    : await d1Query<{ raw_json: string }>(
        `SELECT raw_json FROM video_advertisements ORDER BY created_at DESC`
      );
  if (!res.success) return [];
  const out: VideoAdvertisement[] = [];
  for (const row of res.results) {
    try {
      const ad = JSON.parse(row.raw_json) as VideoAdvertisement;
      if (ad?.id) out.push(ad);
    } catch {}
  }
  return out;
}

export async function getVideoAdvertisementByIdFromD1(id: string): Promise<VideoAdvertisement | null> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM video_advertisements WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json) as VideoAdvertisement;
  } catch {
    return null;
  }
}

export async function syncVideoAdvertisementToD1(ad: VideoAdvertisement): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !ad?.id) return false;
  await ensureD1Schema().catch(() => {});
  const ts = ad.updatedAt || nowIso();
  const raw = JSON.stringify(ad);
  const res = await d1Query(
    `INSERT INTO video_advertisements (
       id, user_id, package_id, youtube_video_id, youtube_url, embed_url, website_url,
       title, description, thumbnail_url, video_duration_seconds, placements_json,
       rotation_priority, duration_days, amount_ugx, payment_status, payment_reference,
       payment_transaction_id, approval_status, display_status, rejection_reason,
       impressions_count, clicks_count, start_at, expires_at, created_at, updated_at, raw_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       package_id = excluded.package_id,
       youtube_video_id = excluded.youtube_video_id,
       youtube_url = excluded.youtube_url,
       embed_url = excluded.embed_url,
       website_url = excluded.website_url,
       title = excluded.title,
       description = excluded.description,
       thumbnail_url = excluded.thumbnail_url,
       video_duration_seconds = excluded.video_duration_seconds,
       placements_json = excluded.placements_json,
       rotation_priority = excluded.rotation_priority,
       duration_days = excluded.duration_days,
       amount_ugx = excluded.amount_ugx,
       payment_status = excluded.payment_status,
       payment_reference = excluded.payment_reference,
       payment_transaction_id = excluded.payment_transaction_id,
       approval_status = excluded.approval_status,
       display_status = excluded.display_status,
       rejection_reason = excluded.rejection_reason,
       impressions_count = excluded.impressions_count,
       clicks_count = excluded.clicks_count,
       start_at = excluded.start_at,
       expires_at = excluded.expires_at,
       updated_at = excluded.updated_at,
       raw_json = excluded.raw_json`,
    [
      ad.id,
      ad.userId,
      ad.packageId,
      ad.youtubeVideoId,
      ad.youtubeUrl,
      ad.embedUrl,
      ad.websiteUrl || '',
      ad.title,
      ad.description || '',
      ad.thumbnailUrl || '',
      Number(ad.videoDurationSeconds || 15),
      JSON.stringify(ad.placements || ['hero_video']),
      Number(ad.rotationPriority || 1),
      Number(ad.durationDays || 7),
      Number(ad.amountUgx || 0),
      ad.paymentStatus,
      ad.paymentReference || '',
      ad.paymentTransactionId || '',
      ad.approvalStatus,
      ad.displayStatus,
      ad.rejectionReason || '',
      Number(ad.impressionsCount || 0),
      Number(ad.clicksCount || 0),
      ad.startAt || '',
      ad.expiresAt || '',
      ad.createdAt || ts,
      ts,
      raw,
    ]
  );
  return res.success;
}

export async function deleteVideoAdvertisementFromD1(id: string): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !id) return false;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query(`DELETE FROM video_advertisements WHERE id = ?`, [id]);
  return res.success;
}

export async function getAdvertisementPaymentsFromD1(): Promise<VideoAdPaymentRecord[]> {
  const cfg = getD1Config();
  if (!cfg.configured) return [];
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM advertisement_payments ORDER BY created_at DESC`
  );
  if (!res.success) return [];
  const out: VideoAdPaymentRecord[] = [];
  for (const row of res.results) {
    try {
      const p = JSON.parse(row.raw_json) as VideoAdPaymentRecord;
      if (p?.id) out.push(p);
    } catch {}
  }
  return out;
}

export async function findAdvertisementPaymentInD1(
  transactionId: string,
  reference?: string
): Promise<VideoAdPaymentRecord | null> {
  const cfg = getD1Config();
  if (!cfg.configured || (!transactionId && !reference)) return null;
  await ensureD1Schema().catch(() => {});
  const res = await d1Query<{ raw_json: string }>(
    `SELECT raw_json FROM advertisement_payments WHERE transaction_id = ? OR reference = ? LIMIT 1`,
    [String(transactionId || ''), String(reference || transactionId || '')]
  );
  if (!res.success || !res.results[0]?.raw_json) return null;
  try {
    return JSON.parse(res.results[0].raw_json) as VideoAdPaymentRecord;
  } catch {
    return null;
  }
}

export async function syncAdvertisementPaymentToD1(payment: VideoAdPaymentRecord): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !payment?.id) return false;
  await ensureD1Schema().catch(() => {});
  const raw = JSON.stringify(payment);
  const res = await d1Query(
    `INSERT INTO advertisement_payments (
       id, advertisement_id, user_id, package_id, amount_ugx, currency,
       provider, transaction_id, reference, status, created_at, raw_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       status = excluded.status,
       raw_json = excluded.raw_json`,
    [
      payment.id,
      payment.advertisementId,
      payment.userId,
      payment.packageId,
      Number(payment.amountUgx || 0),
      payment.currency || 'UGX',
      payment.provider || 'jjuma_pay',
      payment.transactionId,
      payment.reference,
      payment.status,
      payment.createdAt || nowIso(),
      raw,
    ]
  );
  return res.success;
}

export async function recordVideoAdImpressionInD1(
  advertisementId: string,
  viewerKey: string,
  placement: string
): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !advertisementId) return false;
  await ensureD1Schema().catch(() => {});
  const id = `imp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const now = nowIso();
  const ins = await d1Query(
    `INSERT INTO advertisement_impressions (id, advertisement_id, viewer_key, placement, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, advertisementId, viewerKey.slice(0, 80), placement.slice(0, 32), now]
  );
  await d1Query(
    `UPDATE video_advertisements SET impressions_count = impressions_count + 1, updated_at = ? WHERE id = ?`,
    [now, advertisementId]
  );
  return ins.success;
}

export async function recordVideoAdClickInD1(
  advertisementId: string,
  viewerKey: string,
  destinationUrl: string
): Promise<boolean> {
  const cfg = getD1Config();
  if (!cfg.configured || !advertisementId) return false;
  await ensureD1Schema().catch(() => {});
  const id = `clk_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const now = nowIso();
  const ins = await d1Query(
    `INSERT INTO advertisement_clicks (id, advertisement_id, viewer_key, destination_url, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, advertisementId, viewerKey.slice(0, 80), destinationUrl.slice(0, 400), now]
  );
  await d1Query(
    `UPDATE video_advertisements SET clicks_count = clicks_count + 1, updated_at = ? WHERE id = ?`,
    [now, advertisementId]
  );
  return ins.success;
}
