import crypto from 'crypto';

interface D1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
  configured: boolean;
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

  return {
    accountId,
    databaseId,
    apiToken,
    configured: Boolean(accountId && databaseId && apiToken),
  };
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
    role TEXT DEFAULT 'buyer',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    district TEXT DEFAULT '',
    business_name TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 0,
    joined_date TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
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
];

let schemaInitializedForDb = '';

async function d1Query<T = any>(
  sql: string,
  params: unknown[] = []
): Promise<{ success: boolean; results: T[]; meta?: any; error?: string }> {
  const cfg = getD1Config();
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
  schemaInitializedForDb = cfg.databaseId;
  return { ok: true };
}

function nowIso(): string {
  return new Date().toISOString();
}

function sanitizeUserRecord(u: Record<string, any>): Record<string, any> {
  const { password: _pw, ...safe } = u || {};
  return safe;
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

function buildUserMutation(user: Record<string, any>): { sql: string; params: unknown[] }[] {
  const safe = sanitizeUserRecord(user);
  const raw = JSON.stringify(safe);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO users (id, email, name, role, phone, whatsapp, district, business_name, is_verified, joined_date, avatar_url, raw_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              email = excluded.email,
              name = excluded.name,
              role = excluded.role,
              phone = excluded.phone,
              whatsapp = excluded.whatsapp,
              district = excluded.district,
              business_name = excluded.business_name,
              is_verified = excluded.is_verified,
              joined_date = excluded.joined_date,
              avatar_url = excluded.avatar_url,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(safe.id),
        String(safe.email || ''),
        String(safe.name || ''),
        String(safe.role || 'buyer'),
        String(safe.phone || ''),
        String(safe.whatsapp || ''),
        String(safe.district || ''),
        String(safe.businessName || ''),
        safe.isVerified ? 1 : 0,
        String(safe.joinedDate || ''),
        String(safe.avatarUrl || ''),
        raw,
        ts,
      ],
    },
    {
      sql: `INSERT INTO firestore_documents (collection_name, doc_id, data_json, synced_at)
            VALUES ('users', ?, ?, ?)
            ON CONFLICT(collection_name, doc_id) DO UPDATE SET
              data_json = excluded.data_json,
              synced_at = excluded.synced_at`,
      params: [String(safe.id), raw, ts],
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

function buildReportMutation(r: Record<string, any>): { sql: string; params: unknown[] }[] {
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
    return JSON.parse(res.results[0].raw_json);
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
  phone?: string;
}): Promise<Record<string, any> | null> {
  const cfg = getD1Config();
  if (!cfg.configured) return null;
  await ensureD1Schema().catch(() => {});
  const id = String(params.id || '').trim();
  const email = String(params.email || '').trim().toLowerCase();
  const phoneDigits = String(params.phone || '').replace(/\D/g, '');
  let res: { success: boolean; results: { raw_json: string }[] } = { success: false, results: [] };
  if (id) {
    res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`, [id]);
  } else if (email) {
    res = await d1Query<{ raw_json: string }>(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`, [email]);
  } else if (phoneDigits.length >= 9) {
    const tail = phoneDigits.slice(-9);
    res = await d1Query<{ raw_json: string }>(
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

async function getConversationsFromD1(userId?: string): Promise<Record<string, any>[]> {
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
       (SELECT COUNT(*) FROM firestore_documents) AS firestore_documents`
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
    firestore_documents: Number(row.firestore_documents || 0),
  };
}

// Inline R2 upload for base64 images attached to listing payloads
async function uploadDataImagesToR2(images: string[], prefix = 'ad', publicOrigin = ''): Promise<string[]> {
  if (!Array.isArray(images) || images.length === 0) return [];
  const accountId = (process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '').trim();
  const bucketName = (process.env.R2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET || process.env.R2_BUCKET || '').trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  const endpointHost = accountId ? `${accountId}.r2.cloudflarestorage.com` : '';

  if (!endpointHost || !accessKeyId || !secretAccessKey || !bucketName) {
    return images;
  }

  const encodeRfc3986 = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const sha256 = (d: Buffer | string) => crypto.createHash('sha256').update(d).digest('hex');
  const hmac = (k: Buffer | string, d: string) => crypto.createHmac('sha256', k).update(d, 'utf8').digest();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const dateFolder = new Date().toISOString().slice(0, 7);

  return Promise.all(
    images.map(async (img) => {
      if (!img || typeof img !== 'string') return img;
      const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return img;
      try {
        const rawExt = match[1].toLowerCase();
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';
        const contentType = rawExt === 'svg+xml' ? 'image/svg+xml' : `image/${rawExt === 'jpg' ? 'jpeg' : rawExt}`;
        const buffer = Buffer.from(match[2], 'base64');
        const hash = sha256(buffer).slice(0, 20);
        const key = `listings/${dateFolder}/${safePrefix}_${hash}.${ext}`;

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
            'Content-Type': contentType,
            'Content-Length': String(buffer.length),
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
          body: new Uint8Array(buffer),
        });
        if (!putRes.ok) return img;
        if (publicUrl) return `${publicUrl}/${key}`;
        const rel = `/api/uploads?key=${encodeURIComponent(key)}`;
        return publicOrigin ? `${publicOrigin.replace(/\/+$/, '')}${rel}` : rel;
      } catch {
        return img;
      }
    })
  );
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
      const id = String(query.id || '').trim();
      const email = String(query.email || '').trim();
      const phone = String(query.phone || '').trim();
      if (!id && !email && !phone) {
        res.status(400).json({ success: false, error: 'id, email, or phone is required' });
        return;
      }
      const user = await getUserFromD1({ id, email, phone });
      res.status(user ? 200 : 404).json({ success: Boolean(user), configured: true, user });
      return;
    }

    if (action === 'reports') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      const reports = await getReportsFromD1();
      res.status(200).json({ success: true, configured: true, reports });
      return;
    }

    if (action === 'conversations') {
      if (!cfg.configured) {
        res.status(503).json({ success: false, configured: false, error: 'D1 not configured' });
        return;
      }
      const userId = String(query.userId || '').trim();
      const conversations = await getConversationsFromD1(userId);
      res.status(200).json({ success: true, configured: true, conversations });
      return;
    }

    const counts = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    res.status(200).json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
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
    let deleted = false;
    if (type === 'listing') {
      deleted = await runMutations([
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
    } else if (type === 'category') {
      deleted = await runMutations([
        { sql: 'DELETE FROM categories WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'categories' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
    } else if (type === 'wanted_request') {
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
      const sql = exportSnapshotAsSqliteDump(body.snapshot || body || {});
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.status(200).send(sql);
      return;
    }

    if (postAction === 'create-listing' || (postAction === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: 'listing with id is required' });
        return;
      }
      const listing = { ...raw };
      if (Array.isArray(listing.images) && listing.images.some((u: any) => typeof u === 'string' && u.startsWith('data:image/'))) {
        listing.images = await uploadDataImagesToR2(listing.images, 'ad', origin);
      }
      const ok = await runMutations(buildListingMutation(listing)).catch(() => false);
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
      const nextPatch = { ...patch };
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: any) => typeof u === 'string' && u.startsWith('data:image/'))) {
        nextPatch.images = await uploadDataImagesToR2(nextPatch.images, `ad_${id}`, origin);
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
      const ok = await runMutations([
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]).catch(() => false);
      res.status(200).json({ success: ok, configured: cfg.configured });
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
      const delta = Number(body.delta || 1);
      const updated = {
        ...existing,
        [field]: Math.max(0, Number(existing[field] || 0) + delta),
      };
      const ok = await runMutations(buildListingMutation(updated)).catch(() => false);
      res.status(200).json({ success: ok, configured: cfg.configured, listing: updated });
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
      if (type === 'category' && data.id) ok = await runMutations(buildCategoryMutation(data)).catch(() => false);
      else if (type === 'settings') ok = await runMutations(buildSettingsMutation(data, 'platform')).catch(() => false);
      else if (type === 'user' && data.id) ok = await runMutations(buildUserMutation(data)).catch(() => false);
      else if (type === 'wanted_request' && data.id) ok = await runMutations(buildWantedMutation(data)).catch(() => false);
      else if (type === 'report' && data.id) ok = await runMutations(buildReportMutation(data)).catch(() => false);
      else if (type === 'conversation' && data.id) ok = await runMutations(buildConversationMutation(data)).catch(() => false);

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
      const updated = { ...existing, status, updatedAt: nowIso() };
      const ok = await runMutations(buildWantedMutation(updated)).catch(() => false);
      res.status(ok ? 200 : 503).json({ success: ok, configured: cfg.configured, wantedRequest: updated });
      return;
    }

    if (postAction === 'update-report') {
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

    // Full snapshot sync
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
