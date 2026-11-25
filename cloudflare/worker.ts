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
  BUCKET?: WorkerR2Bucket;
  ASSETS?: WorkerAssetsFetcher;
  APP_URL?: string;
  R2_PUBLIC_URL?: string;
  CLOUDFLARE_R2_PUBLIC_URL?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  JJUMA_SECRET_KEY?: string;
  JJUMA_WEBHOOK_SECRET?: string;
  [key: string]: unknown;
}

function resolveD1Binding(env: Env): WorkerD1Database | undefined {
  if (env.DB) return env.DB;
  const named = (env['Kumpi market data '] || env['Kumpi market data']) as WorkerD1Database | undefined;
  if (named && typeof named.prepare === 'function') return named;
  for (const val of Object.values(env || {})) {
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

function resolveR2Binding(env: Env): WorkerR2Bucket | undefined {
  if (env.BUCKET) return env.BUCKET;
  const named = (env['R2 bucket'] || env['kumpimarketuganda']) as WorkerR2Bucket | undefined;
  if (named && typeof named.put === 'function' && typeof named.get === 'function') return named;
  for (const val of Object.values(env || {})) {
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

const JJUMA_API_BASE = 'https://api.jjuma.com';
const DEFAULT_D1_DATABASE_ID = 'fac8c3eb-b26e-448b-a288-850ba3df904b';
const ADMIN_EMAIL = 'saviorquest3@gmail.com';
const FIREBASE_PROJECT_ID = 'deductive-falcon-m3kqt';
const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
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

async function loadWorkerFirebaseJwks(force = false): Promise<Record<string, JsonWebKey>> {
  const now = Date.now();
  if (!force && workerJwkCache && now < workerJwkCache.expiresAt) {
    return workerJwkCache.keys;
  }
  const res = await fetch(GOOGLE_JWK_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    if (workerJwkCache?.keys) return workerJwkCache.keys;
    throw new Error('Unable to load Firebase JWKs');
  }
  const cc = res.headers.get('cache-control') || '';
  const m = cc.match(/max-age=(\d+)/i);
  const ttl = m ? Math.max(60, Math.min(21600, Number(m[1]))) * 1000 : 3600 * 1000;
  const body = (await res.json()) as { keys?: Array<JsonWebKey & { kid?: string }> };
  const keys: Record<string, JsonWebKey> = {};
  for (const k of body.keys || []) {
    if (k?.kid) keys[k.kid] = k;
  }
  workerJwkCache = { keys, expiresAt: now + ttl };
  return keys;
}

async function verifyFirebaseRequestToken(request: Request): Promise<VerifiedFirebaseToken | null> {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const headerJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
    };
    if (headerJson.alg !== 'RS256' || !headerJson.kid) return null;

    const payloadJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[1]))) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payloadJson.aud !== FIREBASE_PROJECT_ID || payloadJson.iss !== expectedIss) return null;
    if (typeof payloadJson.sub !== 'string' || !payloadJson.sub || payloadJson.sub.length > 128) return null;
    if (typeof payloadJson.exp !== 'number' || payloadJson.exp <= nowSec - 60) return null;
    if (typeof payloadJson.iat !== 'number' || payloadJson.iat > nowSec + 300) return null;

    let keys = await loadWorkerFirebaseJwks(false);
    let jwk = keys[headerJson.kid];
    if (!jwk) {
      keys = await loadWorkerFirebaseJwks(true);
      jwk = keys[headerJson.kid];
    }
    if (!jwk) return null;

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
    if (!valid) return null;

    return {
      uid: payloadJson.sub,
      email: typeof payloadJson.email === 'string' ? payloadJson.email.trim().toLowerCase() : '',
      emailVerified: Boolean(payloadJson.email_verified),
      name: typeof payloadJson.name === 'string' ? payloadJson.name.trim() : undefined,
      picture: typeof payloadJson.picture === 'string' ? payloadJson.picture.trim() : undefined,
    };
  } catch {
    return null;
  }
}

function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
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
  `ALTER TABLE users ADD COLUMN account_type TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN owner_full_name TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN national_id_url TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN onboarding_completed INTEGER DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN documents_submitted_at TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN account_status TEXT DEFAULT 'active'`,
  `ALTER TABLE users ADD COLUMN verification_status TEXT DEFAULT 'unsubmitted'`,
];

let schemaReady = false;

function corsHeaders(methods = 'GET, POST, DELETE, OPTIONS'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers':
      'Content-Type, Accept, Authorization, x-user-id, x-user-email, x-user-role, x-jjuma-signature, x-signature',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'X-Content-Type-Options': 'nosniff',
  };
}

function jsonResponse(data: unknown, status = 200, methods = 'GET, POST, DELETE, OPTIONS'): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(methods),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function sanitizeUserRecord(u: Record<string, any>): Record<string, any> {
  const { password: _pw, ...safe } = u || {};
  return safe;
}

function sanitizeMessage(msg: unknown, fallback = ''): string {
  if (typeof msg !== 'string') return fallback;
  const cleaned = msg.replace(/haggai\s*tidol\s*ebong/gi, 'Kumpi Market Uganda').trim();
  return cleaned || fallback;
}

function normalizeUgandaPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `+256${cleaned.slice(1)}`;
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

function extractR2KeyFromUrl(rawUrl: string, env: Env): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const qIdx = rawUrl.indexOf('/api/uploads?key=');
    if (qIdx !== -1) {
      const val = rawUrl.slice(qIdx + '/api/uploads?key='.length).split('&')[0];
      return decodeURIComponent(val);
    }
    const pubUrl = getR2PublicUrl(env);
    if (pubUrl && rawUrl.startsWith(pubUrl)) {
      return rawUrl.slice(pubUrl.length).replace(/^\/+/, '');
    }
  } catch {}
  return null;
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

const MAX_UPLOAD_IMAGE_BYTES = 4 * 1024 * 1024;
const BLOCKED_PAYLOAD_PATTERNS = [
  '<script',
  '</script',
  '<!doctype',
  '<html',
  '<svg',
  '<?xml',
  '<?php',
  'javascript:',
  'vbscript:',
  'onerror=',
  'onload=',
];

function scanUploadedImageBytes(
  bytes: Uint8Array
): { ok: true; ext: 'jpg' | 'png' | 'webp' | 'gif'; contentType: string } | { ok: false; reason: string } {
  if (!bytes || bytes.length < 24) {
    return { ok: false, reason: 'Uploaded file is empty or too small to be a valid image.' };
  }
  if (bytes.length > MAX_UPLOAD_IMAGE_BYTES) {
    return { ok: false, reason: 'Uploaded image exceeds 4MB standardized size limit.' };
  }
  // Block executable / PDF / ZIP headers
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { ok: false, reason: 'Blocked executable payload disguised as an image.' };
  }
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { ok: false, reason: 'Blocked binary executable disguised as an image.' };
  }
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { ok: false, reason: 'Blocked PDF payload disguised as an image.' };
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return { ok: false, reason: 'Blocked archive file disguised as an image.' };
  }

  let detected: { ext: 'jpg' | 'png' | 'webp' | 'gif'; contentType: string } | null = null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detected = { ext: 'jpg', contentType: 'image/jpeg' };
  } else if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    detected = { ext: 'png', contentType: 'image/png' };
  } else if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    detected = { ext: 'webp', contentType: 'image/webp' };
  } else if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    detected = { ext: 'gif', contentType: 'image/gif' };
  }

  if (!detected) {
    return { ok: false, reason: 'Invalid image signature. Only genuine JPG, PNG, WebP, or GIF photos are accepted.' };
  }

  const head = bytes.subarray(0, Math.min(bytes.length, 4096));
  const tail = bytes.subarray(Math.max(0, bytes.length - 2048));
  let headStr = '';
  for (let i = 0; i < head.length; i++) headStr += String.fromCharCode(head[i]);
  let tailStr = '';
  for (let i = 0; i < tail.length; i++) tailStr += String.fromCharCode(tail[i]);
  const probe = (headStr + '\n' + tailStr).toLowerCase();
  for (const sig of BLOCKED_PAYLOAD_PATTERNS) {
    if (probe.includes(sig)) {
      return { ok: false, reason: 'Blocked embedded markup or script payload inside image file.' };
    }
  }

  return { ok: true, ...detected };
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

  // Always scan any data:image/* payload before storing, even when falling back
  const parsedImages: Array<{ raw: string; bytes?: Uint8Array; ext?: 'jpg' | 'png' | 'webp' | 'gif'; contentType?: string }> = [];
  for (const img of images) {
    if (!img || typeof img !== 'string') continue;
    if (img.startsWith('data:')) {
      const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match || match[1].toLowerCase().includes('svg')) {
        return { urls: [], provider: 'inline_fallback', error: 'Blocked unsupported or SVG data URI.' };
      }
      const bytes = decodeBase64Bytes(match[2].replace(/\s+/g, ''));
      const scan = scanUploadedImageBytes(bytes);
      if (!scan.ok) {
        return { urls: [], provider: 'inline_fallback', error: scan.reason };
      }
      parsedImages.push({ raw: img, bytes, ext: scan.ext, contentType: scan.contentType });
    } else {
      parsedImages.push({ raw: img });
    }
  }

  const bucket = resolveR2Binding(env);
  if (!bucket) {
    return { urls: parsedImages.map((p) => p.raw), provider: 'inline_fallback' };
  }

  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const cleanUid = ownerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const isKyc = safePrefix === 'kyc' || safePrefix.startsWith('kyc_');
  const isAvatar = safePrefix === 'avatar' || safePrefix.startsWith('avatar_');
  const dateFolder = new Date().toISOString().slice(0, 7);
  let usedR2 = false;

  const urls = await Promise.all(
    parsedImages.map(async (item) => {
      if (!item.bytes || !item.ext || !item.contentType) return item.raw;
      try {
        const hash = (await sha256Hex(item.bytes)).slice(0, 20);
        const filename = `${safePrefix}_${hash}.${item.ext}`;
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
        return resolveR2ObjectUrl(key, env, origin, isKyc);
      } catch {
        return item.raw;
      }
    })
  );

  return {
    urls,
    provider: usedR2 ? 'cloudflare_r2' : 'inline_fallback',
  };
}

async function ensureD1Schema(db: WorkerD1Database, force = false): Promise<boolean> {
  if (!force && schemaReady) return true;
  try {
    const stmts = D1_SCHEMA_STATEMENTS.map((sql) => db.prepare(sql));
    const results = await db.batch(stmts);
    const ok = results.every((r) => r.success !== false);
    if (ok) {
      for (const alterSql of USER_COLUMN_MIGRATIONS) {
        try {
          await db.prepare(alterSql).run();
        } catch {}
      }
      schemaReady = true;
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

function buildUserMutation(user: Record<string, any>): SqlMutation[] {
  const safe = sanitizeUserRecord(user);
  const raw = JSON.stringify(safe);
  const ts = nowIso();
  return [
    {
      sql: `INSERT INTO users (
              id, email, name, role, phone, whatsapp, district, business_name, is_verified,
              joined_date, avatar_url, account_type, owner_full_name, national_id_url,
              onboarding_completed, documents_submitted_at, account_status, verification_status,
              raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
              account_type = excluded.account_type,
              owner_full_name = excluded.owner_full_name,
              national_id_url = excluded.national_id_url,
              onboarding_completed = excluded.onboarding_completed,
              documents_submitted_at = excluded.documents_submitted_at,
              account_status = excluded.account_status,
              verification_status = excluded.verification_status,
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
        String(safe.accountType || ''),
        String(safe.ownerFullName || ''),
        String(safe.nationalIdUrl || ''),
        safe.onboardingCompleted ? 1 : 0,
        String(safe.documentsSubmittedAt || ''),
        String(safe.accountStatus || 'active'),
        String(safe.verificationStatus || 'unsubmitted'),
        raw,
        ts,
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

async function readJsonBody(request: Request): Promise<Record<string, any>> {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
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

async function findUserForAuth(
  db: WorkerD1Database,
  auth: VerifiedFirebaseToken | null,
  explicitId?: string,
  explicitEmail?: string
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
  if (email) {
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

function isCallerAdmin(auth: VerifiedFirebaseToken | null, dbUser: Record<string, any> | null): boolean {
  if (!auth) return false;
  if (isAdminEmail(auth.email)) return true;
  return dbUser?.role === 'admin' && dbUser?.accountStatus !== 'suspended';
}

function isOwnerOfRecord(auth: VerifiedFirebaseToken, dbUser: Record<string, any> | null, ownerId: string): boolean {
  if (!ownerId) return false;
  if (auth.uid === ownerId) return true;
  if (dbUser?.id && dbUser.id === ownerId) return true;
  return false;
}

async function handleD1(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const db = resolveD1Binding(env);
  const dbId = String(env.CLOUDFLARE_D1_DATABASE_ID || DEFAULT_D1_DATABASE_ID);
  const configured = Boolean(db);
  const action = String(url.searchParams.get('action') || '').toLowerCase();

  const auth = await verifyFirebaseRequestToken(request);
  let callerUser: Record<string, any> | null = null;
  if (db && auth) {
    await ensureD1Schema(db);
    callerUser = await findUserForAuth(db, auth);
  }
  const callerIsAdmin = isCallerAdmin(auth, callerUser);

  if (request.method === 'GET') {
    if (action === 'listings') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      await ensureD1Schema(db);

      const statusFilter = String(url.searchParams.get('status') || '').trim().toLowerCase();
      const categoryFilter = String(url.searchParams.get('categoryId') || '').trim();
      const sellerFilter = String(url.searchParams.get('sellerId') || '').trim();

      // Viewing non-active listings or querying a specific seller's private dashboard requires auth matching owner or Admin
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

      // Collect suspended user IDs so suspended sellers' ads are hidden from public feeds
      const suspendedIds = new Set<string>();
      const suspRes = await db
        .prepare(`SELECT id FROM users WHERE account_status = 'suspended'`)
        .all<{ id: string }>()
        .catch(() => ({ success: false, results: [] as { id: string }[] }));
      for (const r of suspRes.results || []) {
        if (r?.id) suspendedIds.add(r.id);
      }

      const qRes = await db
        .prepare(`SELECT raw_json FROM listings ORDER BY is_promoted DESC, created_at DESC`)
        .all<{ raw_json: string }>();
      if (!qRes.success) {
        return jsonResponse({ success: false, configured: true, error: 'Cloudflare D1 query failed' }, 502);
      }
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const listings: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const ad = JSON.parse(row.raw_json);
          if (!ad || !ad.id) continue;
          const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
          if (!isNaN(expMs) && now >= expMs + threeDaysMs) continue;

          if (!sellerFilter && !callerIsAdmin) {
            if (String(ad.status || '').toLowerCase() !== 'active') continue;
            if (suspendedIds.has(String(ad.sellerId || ''))) continue;
          } else {
            if (statusFilter && statusFilter !== 'all' && String(ad.status || '').toLowerCase() !== statusFilter) continue;
          }
          if (categoryFilter && String(ad.categoryId || '') !== categoryFilter) continue;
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
      if (listing && listing.status !== 'active') {
        if (!auth || (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(listing.sellerId || '')))) {
          return jsonResponse({ success: false, error: 'Listing not publicly available' }, 404);
        }
      }
      return jsonResponse({ success: Boolean(listing), configured: true, listing }, listing ? 200 : 404);
    }

    if (action === 'categories') {
      if (!db) return jsonResponse({ success: true, configured: false, categories: [] });
      await ensureD1Schema(db);
      const qRes = await db.prepare(`SELECT raw_json FROM categories ORDER BY name ASC`).all<{ raw_json: string }>();
      const categories: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const c = JSON.parse(row.raw_json);
          if (c?.id) categories.push(c);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, categories });
    }

    if (action === 'settings') {
      if (!db) return jsonResponse({ success: true, configured: false, settings: null });
      await ensureD1Schema(db);
      const row = await db.prepare(`SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`).first<{ raw_json: string }>();
      let settings: Record<string, any> | null = null;
      if (row?.raw_json) {
        try {
          settings = JSON.parse(row.raw_json);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, settings });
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
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      await ensureD1Schema(db);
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
        db,
        auth,
        callerIsAdmin ? reqId || auth.uid : reqId || auth.uid,
        callerIsAdmin ? reqEmail || undefined : auth.email
      );
      if (found && isAdminEmail(found.email)) {
        found.role = 'admin';
      }
      return jsonResponse({ success: Boolean(found), configured: true, user: found }, found ? 200 : 404);
    }

    if (action === 'users') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      await ensureD1Schema(db);
      const qRes = await db.prepare(`SELECT raw_json FROM users ORDER BY updated_at DESC`).all<{ raw_json: string }>();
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
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      await ensureD1Schema(db);
      const qRes = await db.prepare(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`).all<{ raw_json: string }>();
      const auditLogs: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const log = JSON.parse(row.raw_json);
          if (log?.id) auditLogs.push(log);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, auditLogs });
    }

    if (action === 'admin-stats') {
      if (!db) return jsonResponse({ success: false, configured: false, error: 'D1 not configured' }, 503);
      if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);
      if (!callerIsAdmin) return jsonResponse({ success: false, error: 'Admin permission required' }, 403);
      await ensureD1Schema(db);

      const [usersRes, listingsRes, paymentsRes, reportsRes, wantedRes] = await Promise.all([
        db.prepare(`SELECT raw_json FROM users`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM listings`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM payments`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM reports`).all<{ raw_json: string }>(),
        db.prepare(`SELECT raw_json FROM wanted_requests`).all<{ raw_json: string }>(),
      ]);

      const usersCount = (usersRes.results || []).length;
      const listings = (listingsRes.results || []).map((r) => {
        try { return JSON.parse(r.raw_json); } catch { return null; }
      }).filter(Boolean);
      const payments = (paymentsRes.results || []).map((r) => {
        try { return JSON.parse(r.raw_json); } catch { return null; }
      }).filter(Boolean);
      const reports = (reportsRes.results || []).map((r) => {
        try { return JSON.parse(r.raw_json); } catch { return null; }
      }).filter(Boolean);

      const activeListingsCount = listings.filter((l: any) => l.status === 'active').length;
      const paidListingsCount = listings.filter((l: any) => Number(l.feePaidUgx || 0) > 0).length;
      const pendingReviewCount = listings.filter((l: any) => l.status === 'pending_moderation').length;
      const reportedListingsCount = reports.filter((r: any) => r.status === 'pending').length;

      const totalRevenueUgx = payments.reduce((acc: number, p: any) => {
        if (p.status === 'successful') return acc + Number(p.amountUgx || 0);
        return acc;
      }, 0);

      const catMap = new Map<string, number>();
      for (const l of listings) {
        const cn = String(l.categoryName || 'General');
        catMap.set(cn, (catMap.get(cn) || 0) + 1);
      }
      const categoryDistribution = Array.from(catMap.entries()).map(([categoryName, count]) => ({ categoryName, count }));

      const pkgMap = new Map<string, { packageName: string; amountUgx: number; count: number }>();
      for (const p of payments) {
        if (p.status !== 'successful') continue;
        const pn = String(p.packageName || p.packageId || 'Standard Ad');
        const cur = pkgMap.get(pn) || { packageName: pn, amountUgx: 0, count: 0 };
        cur.amountUgx += Number(p.amountUgx || 0);
        cur.count += 1;
        pkgMap.set(pn, cur);
      }

      return jsonResponse({
        success: true,
        configured: true,
        stats: {
          totalUsers: usersCount,
          activeListingsCount,
          paidListingsCount,
          totalRevenueUgx,
          pendingReviewCount,
          reportedListingsCount,
          totalWantedCount: (wantedRes.results || []).length,
          categoryDistribution,
          revenueByPackage: Array.from(pkgMap.values()),
          recentZeroResultSearches: [],
        },
      });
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
      const conversations: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const c = JSON.parse(row.raw_json);
          if (c?.id) conversations.push(c);
        } catch {}
      }
      return jsonResponse({ success: true, configured: true, conversations });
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
             (SELECT COUNT(*) FROM users) AS users,
             (SELECT COUNT(*) FROM wanted_requests) AS wanted_requests,
             (SELECT COUNT(*) FROM reports) AS reports,
             (SELECT COUNT(*) FROM conversations) AS conversations,
             (SELECT COUNT(*) FROM payments) AS payments,
             (SELECT COUNT(*) FROM audit_logs) AS audit_logs`
        )
        .first<Record<string, number>>();
      if (row) {
        tables = {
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
    }
    return jsonResponse({ success: true, configured, databaseId: dbId, tables });
  }

  if (request.method === 'DELETE') {
    const id = String(url.searchParams.get('id') || '').trim();
    const type = String(url.searchParams.get('type') || 'listing').toLowerCase();
    if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
    if (!db) return jsonResponse({ success: false, deleted: false, configured: false }, 503);
    if (!auth) return jsonResponse({ success: false, error: 'Authentication required' }, 401);

    let deleted = false;
    if (type === 'listing') {
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (row?.raw_json) {
        const existing = JSON.parse(row.raw_json);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing?.sellerId || ''))) {
          return jsonResponse({ success: false, error: 'You can only delete your own listings.' }, 403);
        }
      } else if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Listing not found' }, 404);
      }
      deleted = await runBatchMutations(db, [
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]);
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
    const body = await readJsonBody(request);
    const postAction = String(url.searchParams.get('action') || body.action || 'sync').toLowerCase();
    const origin = url.origin;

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

    // Public metric tracking remains callable for views/clicks
    if (postAction === 'increment-metric') {
      const id = String(body.id || '').trim();
      const field = String(body.field || '');
      const allowed = ['viewsCount', 'impressionsCount', 'phoneClicksCount', 'whatsappClicksCount', 'inquiriesCount', 'favoritesCount', 'sharesCount'];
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

    // All remaining mutations require verified Firebase Auth Bearer JWT
    if (!auth) {
      return jsonResponse({ success: false, error: 'Authentication required. Please sign in.' }, 401);
    }

    if (postAction === 'register-profile') {
      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = String(body.businessName || '').trim().slice(0, 150);
      const ownerFullName = String(body.ownerFullName || body.name || '').trim().slice(0, 120);
      const fullName = accountType === 'business' ? ownerFullName : String(body.name || '').trim().slice(0, 120);
      const phone = String(body.phone || '').trim().slice(0, 50);
      const whatsapp = String(body.whatsapp || '').trim().slice(0, 50);
      const district = String(body.district || '').trim().slice(0, 100);
      const rawAvatar = String(body.avatarUrl || '').trim();
      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (!email || !email.includes('@')) {
        return jsonResponse({ success: false, error: 'A valid registered email address is required.' }, 400);
      }
      if (!fullName || fullName.length < 2) {
        return jsonResponse({ success: false, error: 'Full registered name (as shown on National ID) is required.' }, 400);
      }
      if (accountType === 'business' && (!businessName || businessName.length < 2)) {
        return jsonResponse({ success: false, error: 'Business name is required for a Business Account.' }, 400);
      }
      if (phone.replace(/\D/g, '').length < 8) {
        return jsonResponse({ success: false, error: 'Valid phone number is required.' }, 400);
      }
      if (!district) {
        return jsonResponse({ success: false, error: 'District is required.' }, 400);
      }
      if (!rawAvatar) {
        return jsonResponse({ success: false, error: 'Profile photo is required.' }, 400);
      }
      if (!rawNationalId) {
        return jsonResponse({ success: false, error: 'National ID photo is required.' }, 400);
      }

      // Check existing account by UID or email (enforces 1 permanent account per email)
      const existingByUid = await findUserForAuth(db, auth, auth.uid, undefined);
      const existingByEmail = await findUserForAuth(db, auth, undefined, email);

      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        return jsonResponse({
          success: false,
          code: 'DUPLICATE_EMAIL',
          error: 'An account with this registered email already exists.',
        }, 409);
      }
      const existing = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.nationalIdUrl) {
        return jsonResponse({
          success: false,
          code: 'ALREADY_ONBOARDED',
          error: 'This account is already registered and verified. Returning you to your existing account.',
          user: existing,
        }, 409);
      }

      let avatarUrl = rawAvatar;
      if (avatarUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([avatarUrl], 'avatar', env, origin, auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        avatarUrl = up.urls[0] || avatarUrl;
      }

      let nationalIdUrl = rawNationalId;
      if (nationalIdUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([nationalIdUrl], 'kyc', env, origin, auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        nationalIdUrl = up.urls[0] || nationalIdUrl;
      }

      const now = nowIso();
      const adminFlag = isAdminEmail(email);
      const newProfile: Record<string, any> = {
        id: existing?.id || auth.uid,
        email,
        name: fullName,
        ownerFullName: accountType === 'business' ? ownerFullName : fullName,
        role: adminFlag ? 'admin' : 'seller',
        accountType,
        phone,
        whatsapp: whatsapp || phone.replace(/[^0-9]/g, ''),
        district,
        businessName: accountType === 'business' ? businessName : '',
        isVerified: adminFlag ? true : Boolean(existing?.isVerified),
        joinedDate: existing?.joinedDate || now.split('T')[0],
        avatarUrl,
        nationalIdUrl,
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || now,
        accountStatus: existing?.accountStatus === 'suspended' ? 'suspended' : 'active',
        verificationStatus: adminFlag ? 'approved' : (existing?.verificationStatus === 'approved' ? 'approved' : 'pending'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
      };

      const ok = await runBatchMutations(db, buildUserMutation(newProfile));
      if (!ok) {
        return jsonResponse({ success: false, error: 'Failed to save account in database.' }, 502);
      }
      return jsonResponse({ success: true, configured: true, user: sanitizeUserRecord(newProfile) }, 201);
    }

    if (postAction === 'update-profile') {
      const existing = callerUser || (await findUserForAuth(db, auth));
      if (!existing) {
        return jsonResponse({ success: false, error: 'Account not found. Complete registration first.' }, 404);
      }
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Suspended accounts cannot modify profile settings.' }, 403);
      }

      let nextAvatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith('data:')) {
        const up = await uploadImagesToR2Binding([nextAvatarUrl], 'avatar', env, origin, auth.uid);
        if (up.error) return jsonResponse({ success: false, error: up.error }, 400);
        nextAvatarUrl = up.urls[0] || nextAvatarUrl;
      }

      // Strictly only allow updating changeable fields; NEVER touch locked KYC, badge, role, or email
      const updatedUser: Record<string, any> = {
        ...existing,
        phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 50) : existing.phone,
        whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 50) : existing.whatsapp,
        district: typeof body.district === 'string' && body.district.trim() ? body.district.trim().slice(0, 100) : existing.district,
        businessName:
          existing.accountType === 'business' && typeof body.businessName === 'string'
            ? body.businessName.trim().slice(0, 150)
            : existing.businessName,
        name:
          existing.accountType !== 'business' && typeof body.name === 'string' && body.name.trim()
            ? body.name.trim().slice(0, 120)
            : existing.name,
        avatarUrl: nextAvatarUrl || existing.avatarUrl || '',
      };

      const ok = await runBatchMutations(db, buildUserMutation(updatedUser));
      return jsonResponse({ success: ok, configured: true, user: sanitizeUserRecord(updatedUser) }, ok ? 200 : 502);
    }

    if (postAction === 'admin-update-user') {
      if (!callerIsAdmin) {
        return jsonResponse({ success: false, error: 'Admin permission required.' }, 403);
      }
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        return jsonResponse({ success: false, error: 'userId is required' }, 400);
      }
      const row = await db.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(targetId).first<{ raw_json: string }>();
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
      if (body.permissions && typeof body.permissions === 'object') {
        updated.permissions = {
          canPostAds: body.permissions.canPostAds !== false,
          canMessage: body.permissions.canMessage !== false,
          canPostWanted: body.permissions.canPostWanted !== false,
        };
      }

      const mutations: SqlMutation[] = [...buildUserMutation(updated)];

      // Cascade verified badge onto all existing listings owned by this user
      const sellerListings = await db
        .prepare(`SELECT raw_json FROM listings WHERE seller_id = ?`)
        .bind(updated.id)
        .all<{ raw_json: string }>();
      for (const lr of sellerListings.results || []) {
        try {
          const ad = JSON.parse(lr.raw_json);
          if (ad?.id && Boolean(ad.sellerVerified) !== Boolean(updated.isVerified)) {
            ad.sellerVerified = Boolean(updated.isVerified);
            mutations.push(...buildListingMutation(ad));
          }
        } catch {}
      }

      // Append audit log entry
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
      mutations.push(...buildAuditLogMutation(auditEntry));

      const ok = await runBatchMutations(db, mutations);
      return jsonResponse({ success: ok, configured: true, user: updated }, ok ? 200 : 502);
    }

    if (postAction === 'record-payment') {
      const p = body.payment || body;
      if (!p || !p.id) {
        return jsonResponse({ success: false, error: 'Payment record with id is required' }, 400);
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : (callerUser?.id || auth.uid);
      const record = {
        ...p,
        sellerId,
        sellerName: String(p.sellerName || callerUser?.name || auth.name || 'Seller'),
        createdAt: String(p.createdAt || nowIso()),
      };
      const ok = await runBatchMutations(db, buildPaymentMutation(record));
      return jsonResponse({ success: ok, configured: true, payment: record }, ok ? 200 : 502);
    }

    if (postAction === 'create-listing' || (postAction === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) return jsonResponse({ success: false, error: 'listing with id is required' }, 400);
      if (!callerIsAdmin && callerUser?.accountStatus === 'suspended') {
        return jsonResponse({ success: false, error: 'Your account is currently suspended from posting ads.' }, 403);
      }
      if (!callerIsAdmin && callerUser?.permissions?.canPostAds === false) {
        return jsonResponse({ success: false, error: 'Posting permission is currently disabled for your account.' }, 403);
      }

      const listing = { ...raw };
      if (!callerIsAdmin) {
        listing.sellerId = callerUser?.id || auth.uid;
        listing.sellerVerified = Boolean(callerUser?.isVerified);
      }
      if (Array.isArray(listing.images) && listing.images.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
        const uploaded = await uploadImagesToR2Binding(listing.images, 'ad', env, origin);
        if (uploaded.error) {
          return jsonResponse({ success: false, configured: true, error: uploaded.error }, 400);
        }
        listing.images = uploaded.urls;
      }

      const mutations: SqlMutation[] = [...buildListingMutation(listing)];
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
            packageName: listing.packageId || 'Standard Ad',
            idempotencyKey: payId,
            createdAt: listing.createdAt || nowIso(),
            completedAt: nowIso(),
            receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
          })
        );
      }

      const ok = await runBatchMutations(db, mutations);
      return jsonResponse({ success: ok, configured: true, listing }, ok ? 200 : 503);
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
      const nextPatch = { ...patch };
      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
        if (callerUser?.accountStatus === 'suspended') {
          return jsonResponse({ success: false, error: 'Suspended accounts cannot modify advertisements.' }, 403);
        }
      }
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: unknown) => typeof u === 'string' && u.startsWith('data:'))) {
        const uploaded = await uploadImagesToR2Binding(nextPatch.images, `ad_${id}`, env, origin);
        if (uploaded.error) {
          return jsonResponse({ success: false, configured: true, error: uploaded.error }, 400);
        }
        nextPatch.images = uploaded.urls;
      }
      const merged = { ...existing, ...nextPatch, id: existing.id };
      const ok = await runBatchMutations(db, buildListingMutation(merged));
      return jsonResponse({ success: ok, configured: true, listing: merged }, ok ? 200 : 503);
    }

    if (postAction === 'delete-listing') {
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) return jsonResponse({ success: false, error: 'id is required' }, 400);
      const row = await db.prepare(`SELECT raw_json FROM listings WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (row?.raw_json) {
        const existing = JSON.parse(row.raw_json);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, String(existing?.sellerId || ''))) {
          return jsonResponse({ success: false, error: 'You can only delete your own advertisements.' }, 403);
        }
      }
      const ok = await runBatchMutations(db, [
        { sql: 'DELETE FROM listings WHERE id = ?', params: [id] },
        { sql: "DELETE FROM firestore_documents WHERE collection_name = 'listings' AND doc_id = ?", params: [id] },
      ]);
      return jsonResponse({ success: ok, configured: true });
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
        const targetId = String(data.id);
        if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, targetId)) {
          return jsonResponse({ success: false, error: 'Access denied to modify another user account.' }, 403);
        }
        const existing = await findUserForAuth(db, auth, targetId, data.email);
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
        ok = await runBatchMutations(db, buildUserMutation(merged));
      } else if (type === 'wanted_request' && data.id) {
        if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.permissions?.canPostWanted === false)) {
          return jsonResponse({ success: false, error: 'Account cannot post wanted requests right now.' }, 403);
        }
        const w = callerIsAdmin ? data : { ...data, buyerId: callerUser?.id || auth.uid };
        ok = await runBatchMutations(db, buildWantedMutation(w));
      } else if (type === 'report' && data.id) {
        const rep = { ...data, reporterId: callerUser?.id || auth.uid };
        ok = await runBatchMutations(db, buildReportMutation(rep));
      } else if (type === 'conversation' && data.id) {
        if (!callerIsAdmin && (callerUser?.accountStatus === 'suspended' || callerUser?.permissions?.canMessage === false)) {
          return jsonResponse({ success: false, error: 'Messaging is currently disabled for your account.' }, 403);
        }
        const isParticipant =
          callerIsAdmin ||
          isOwnerOfRecord(auth, callerUser, String(data.buyerId || '')) ||
          isOwnerOfRecord(auth, callerUser, String(data.sellerId || ''));
        if (!isParticipant) {
          return jsonResponse({ success: false, error: 'Access denied to this conversation.' }, 403);
        }
        ok = await runBatchMutations(db, buildConversationMutation(data));
      } else if (type === 'payment' && data.id) {
        const p = callerIsAdmin ? data : { ...data, sellerId: callerUser?.id || auth.uid };
        ok = await runBatchMutations(db, buildPaymentMutation(p));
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

    // Full snapshot sync (Admin-only)
    if (!callerIsAdmin) {
      return jsonResponse({ success: false, error: 'Admin permission required for full database sync' }, 403);
    }
    const snapshot = body.snapshot || body || {};
    const mutations: SqlMutation[] = [];
    if (snapshot.settings) mutations.push(...buildSettingsMutation(snapshot.settings, 'platform'));
    for (const cat of snapshot.categories || []) if (cat?.id) mutations.push(...buildCategoryMutation(cat));
    for (const ad of snapshot.listings || []) if (ad?.id) mutations.push(...buildListingMutation(ad));
    for (const u of snapshot.users || []) if (u?.id) mutations.push(...buildUserMutation(u));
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
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const bucket = resolveR2Binding(env);

  if (request.method === 'GET') {
    const key = String(url.searchParams.get('key') || '').trim();
    if (key) {
      if (!isSafeStorageKey(key)) {
        return jsonResponse({ error: 'Invalid storage object key' }, 400);
      }
      const isPrivateKyc = key.startsWith('kyc/');
      if (isPrivateKyc) {
        const auth = await verifyFirebaseRequestToken(request);
        if (!auth) {
          return jsonResponse({ error: 'Authentication required to view National ID documents.' }, 401);
        }
        const ownerUid = key.split('/')[1] || '';
        if (auth.uid !== ownerUid && !isAdminEmail(auth.email)) {
          return jsonResponse({ error: 'Access denied to another user document.' }, 403);
        }
      }
      if (!bucket) {
        return jsonResponse({ error: 'Cloudflare R2 bucket binding not configured' }, 503);
      }
      const obj = await bucket.get(key);
      if (!obj) {
        return jsonResponse({ error: 'Object not found in Cloudflare R2' }, 404);
      }
      return new Response(obj.body, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'Cache-Control': isPrivateKyc ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable',
        },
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
    const body = await readJsonBody(request);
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
    const isIdentityUpload =
      cleanPrefix === 'kyc' ||
      cleanPrefix.startsWith('kyc_') ||
      cleanPrefix === 'avatar' ||
      cleanPrefix.startsWith('avatar_');
    const auth = await verifyFirebaseRequestToken(request);
    if (isIdentityUpload && !auth) {
      return jsonResponse({ success: false, error: 'Authentication required to upload profile or National ID photos.' }, 401);
    }

    const result = await uploadImagesToR2Binding(
      images,
      cleanPrefix,
      env,
      url.origin,
      auth?.uid || ''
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
    const auth = await verifyFirebaseRequestToken(request);
    if (!auth) {
      return jsonResponse({ error: 'Authentication required to delete storage objects' }, 401);
    }
    if (!bucket) {
      return jsonResponse({ success: false, deleted: 0, error: 'R2 binding not configured' }, 503);
    }
    const adminCaller = isAdminEmail(auth.email);

    const body = await readJsonBody(request);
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
    const candidates = rawCandidates.filter((k) => {
      if (adminCaller) return true;
      if (k.startsWith('kyc/')) return false;
      if (k.startsWith(`avatars/${auth.uid}/`)) return true;
      return k.startsWith('listings/');
    });
    let deleted = 0;
    if (candidates.length > 0) {
      await bucket.delete(candidates);
      deleted = candidates.length;
    }
    return jsonResponse({ success: true, deleted });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handleJjuma(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders('GET, POST, OPTIONS') });
  }

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  const body = request.method === 'POST' ? await readJsonBody(request) : {};
  const action = String(url.searchParams.get('action') || body.action || '').toLowerCase();

  try {
    if (action === 'create') {
      if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, POST, OPTIONS');
      if (!secretKey) {
        return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY is not configured in Cloudflare Worker secrets.' }, 503);
      }
      const amountUgx = Number(body.amountUgx || body.amount || 0);
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        return jsonResponse({ error: 'Valid positive amountUgx is required' }, 400);
      }
      const customerName = String(body.customerName || 'Kumpi Market Seller').trim() || 'Kumpi Market Seller';
      const customerPhone = normalizeUgandaPhone(body.customerPhone || '');
      const rawEmail = String(body.customerEmail || '').trim();
      const customerEmail =
        rawEmail && !rawEmail.includes('guest@')
          ? rawEmail
          : `seller_${customerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
      const description = String(body.description || 'Kumpi Market Uganda Ad Checkout').slice(0, 120);
      const reference = String(
        body.reference || `KMU-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`
      );
      const runtimeOrigin = String(env.APP_URL || url.origin || 'https://www.kumpimarketuganda.com').replace(/\/$/, '');

      const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${secretKey}`,
        },
        body: JSON.stringify({
          amount: amountUgx,
          currency: 'UGX',
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          description,
          reference,
          webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`,
        }),
      });

      const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};
      if (!upstreamRes.ok || !data.transaction_id) {
        return jsonResponse(
          {
            success: false,
            error: sanitizeMessage(upstreamJson?.detail || upstreamJson?.message, 'Failed to initialize payment session'),
          },
          upstreamRes.status || 502
        );
      }

      return jsonResponse({
        success: true,
        transactionId: String(data.transaction_id),
        reference: String(data.reference || reference),
        amountUgx: Number(data.amount || amountUgx),
        currency: 'UGX',
        merchantName: 'Kumpi Market Uganda',
      });
    }

    if (action === 'quote') {
      const slug = String(url.searchParams.get('slug') || body.slug || '').trim();
      const amount = Number(url.searchParams.get('amount') || body.amount || 0);
      if (!slug || !Number.isFinite(amount) || amount <= 0) {
        return jsonResponse({ error: 'slug and positive amount are required' }, 400);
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
      const slug = String(body.slug || body.transactionId || '').trim();
      const senderName = String(body.senderName || body.customerName || '').trim();
      const senderEmail = String(body.senderEmail || body.customerEmail || '').trim();
      const senderPhone = normalizeUgandaPhone(body.senderPhone || body.customerPhone || '');
      const amount = Number(body.amount || body.amountUgx || 0);
      const clientRequestId = String(body.clientRequestId || `kmu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      const redirectUrl = String(body.redirectUrl || 'https://www.kumpimarketuganda.com/');

      if (!slug || !senderName || !senderPhone || !Number.isFinite(amount) || amount <= 0) {
        return jsonResponse({ error: 'Locked checkout details are incomplete. Go back to verify form details.' }, 400);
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
        const displayAmount = Number(
          quoteSnapshot?.display_total_to_pay ??
            quoteSnapshot?.total_to_pay ??
            quoteSnapshot?.customer_pays ??
            body.displayAmount ??
            amount
        );
        const payPayload: Record<string, any> = {
          sender_name: senderName,
          sender_email: senderEmail || `seller_${senderPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`,
          sender_phone: senderPhone,
          message: '',
          anonymous_donation: false,
          amount,
          source_amount: amount,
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
      if (upstreamRes.status === 409) {
        quoteSnapshot = await fetchLiveQuote();
        ({ upstreamRes, payData } = await submitPay(quoteSnapshot));
      }

      if (!upstreamRes.ok) {
        return jsonResponse(
          {
            success: false,
            verified: false,
            error: sanitizeMessage(payData?.detail || payData?.message || payData?.error, 'Payment initiation failed'),
          },
          upstreamRes.status || 400
        );
      }

      const status = String(payData?.status || '').trim().toLowerCase();
      const payAction = String(payData?.action || '').trim().toLowerCase();
      if (payAction === 'redirect' || Boolean(payData?.redirect_required)) {
        return jsonResponse(
          {
            success: false,
            verified: false,
            error:
              'External payment redirects are disabled. Please use a valid Uganda MTN MoMo or Airtel Money phone number (e.g. 0772123456) to receive the direct PIN prompt on your phone.',
          },
          400
        );
      }

      const referenceCode = String(
        payData?.transaction_reference || payData?.transaction?.reference_code || payData?.reference_code || ''
      );
      const isVerified =
        ['success', 'successful'].includes(status) &&
        payData?.completion_verified === true &&
        payData?.provider_verified === true;

      return jsonResponse({
        success: true,
        verified: isVerified,
        status: status || 'pending',
        action: payAction || 'provider_flow',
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

      if (!slug && !refParam) {
        return jsonResponse({ error: 'slug or ref is required' }, 400);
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

              const rawStatuses = [d?.status, d?.payment_status, d?.provider_status, d?.raw_gateway_status]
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

      if (!verified && slug && (referenceCode || clientRequestId || providerTxnId || orderTrackingId)) {
        try {
          const cbQs = new URLSearchParams();
          if (referenceCode) cbQs.set('ref', referenceCode);
          else if (clientRequestId) {
            cbQs.set('recovery', 'attempt');
            cbQs.set('client_request_id', clientRequestId);
          }
          if (providerTxnId) cbQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) cbQs.set('OrderTrackingId', orderTrackingId);

          const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${cbQs.toString()}`, {
            headers: { Accept: 'application/json' },
          });
          if (cbRes.ok) {
            const cbData: any = await cbRes.json().catch(() => ({}));
            const cbStatuses = [cbData?.status, cbData?.transaction?.status, cbData?.transaction?.payment_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            providerVerified = Boolean(cbData?.provider_verified);
            completionVerified = Boolean(cbData?.completion_verified);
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
            } else if (cbFailed) {
              status = cbFailed;
              message = sanitizeMessage(cbData?.message, 'Payment was not completed.');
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
  } catch (err: any) {
    return jsonResponse(
      {
        success: false,
        error: sanitizeMessage(err?.message, 'Payment service temporarily unavailable.'),
      },
      500
    );
  }
}

async function handleLegacyJjumaCreate(request: Request, url: URL, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('POST, OPTIONS') });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, 'POST, OPTIONS');

  const secretKey = String(env.JJUMA_SECRET_KEY || '').trim();
  if (!secretKey) {
    return jsonResponse({ success: false, error: 'JJUMA_SECRET_KEY is not configured in Cloudflare Worker secrets.' }, 503);
  }

  const body = await readJsonBody(request);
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

  const isRenewal = type === 'renewal';
  const parsedRequestedAmount = Number(requestedAmount);
  const amountUgx =
    Number.isFinite(parsedRequestedAmount) && parsedRequestedAmount > 0
      ? Math.round(parsedRequestedAmount)
      : isRenewal
        ? 1000
        : 2000;

  const listingTitle = String(
    draftListing?.title || (isRenewal ? 'Ad Re-subscription' : 'Marketplace Advertisement')
  ).trim();
  const resolvedPackageId = isRenewal ? 'renew' : String(packageId || draftListing?.packageId || 'standard');
  const resolvedPackageName = String(packageName || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad'));
  const payerName = String(customerName || draftListing?.sellerName || '').trim() || 'Kumpi Market Seller';
  const rawPhone = String(customerPhone || draftListing?.sellerPhone || '').replace(/[\s\-()]/g, '').trim();
  const payerPhone = normalizeUgandaPhone(rawPhone) || '+256700000000';
  const rawEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
  const payerEmail =
    rawEmail && !rawEmail.includes('guest@')
      ? rawEmail
      : `seller_${payerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
  const reference = `JJPAY-${isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const runtimeOrigin = String(env.APP_URL || url.origin || 'https://www.kumpimarketuganda.com').replace(/\/$/, '');

  const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${secretKey}`,
    },
    body: JSON.stringify({
      amount: amountUgx,
      currency: 'UGX',
      description: isRenewal
        ? `Kumpi Market Ad Renewal: ${listingTitle.slice(0, 40)}`
        : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
      customer_name: payerName,
      customer_email: payerEmail,
      customer_phone: payerPhone,
      webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`,
    }),
  });

  const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
  const jjumaData = upstreamJson?.data || upstreamJson;

  if (upstreamRes.ok && jjumaData?.transaction_id) {
    const jjumaTxnId = String(jjumaData.transaction_id);
    const jjumaRef = String(jjumaData.reference || reference);
    return jsonResponse(
      {
        success: true,
        transaction: {
          id: jjumaTxnId,
          reference: jjumaRef,
          listingId: listingId || `draft_${Date.now()}`,
          listingTitle,
          sellerId: draftListing?.sellerId || 'usr_seller',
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
      },
      201
    );
  }

  return jsonResponse(
    {
      success: false,
      error: upstreamJson?.detail || upstreamJson?.message || 'Unable to initialize Jjuma Pay API session.',
    },
    upstreamRes.status || 502
  );
}

async function handleLegacyJjumaVerify(request: Request, identifier: string, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders('GET, OPTIONS') });
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, 'GET, OPTIONS');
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

async function handleJjumaWebhook(request: Request, env: Env): Promise<Response> {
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

  try {
    const rawBody = await request.text();
    const event = rawBody ? JSON.parse(rawBody) : {};
    const signature = String(
      request.headers.get('x-jjuma-signature') || request.headers.get('x-signature') || ''
    ).trim();

    let signatureValid = false;
    if (webhookSecret) {
      if (!signature) {
        return jsonResponse({ status: 'error', error: 'Missing webhook signature' }, 401);
      }
      const computed = await hmacSha256Hex(webhookSecret, rawBody);
      signatureValid = computed === signature || signature.includes(computed);
      if (!signatureValid) {
        return jsonResponse({ status: 'error', error: 'Invalid webhook signature' }, 401);
      }
    }

    const eventData = event?.data || event;
    const status = String(eventData?.status || event?.status || '').toLowerCase();
    const transactionId = String(eventData?.transaction_id || eventData?.id || '');
    const reference = String(eventData?.transaction_reference || eventData?.reference || event?.reference || '');

    return jsonResponse({
      status: 'ok',
      received: true,
      signatureVerified: signatureValid,
      paymentStatus: status || 'unknown',
      transactionId,
      reference,
    });
  } catch (err: any) {
    return jsonResponse({ status: 'error', error: err?.message || 'Malformed webhook payload' }, 400);
  }
}

function applyAssetHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');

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

export async function handleApiRequest(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (pathname === '/api/health') {
    return jsonResponse({
      ok: true,
      provider: env.ASSETS ? 'cloudflare_workers' : 'cloudflare_pages',
      d1: Boolean(resolveD1Binding(env)),
      r2: Boolean(resolveR2Binding(env)),
      jjumaConfigured: Boolean(env.JJUMA_SECRET_KEY),
    });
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

  if (pathname === '/api/payments/jjuma/create') {
    return handleLegacyJjumaCreate(request, url, env);
  }

  if (pathname.startsWith('/api/payments/jjuma/verify/')) {
    const identifier = pathname.slice('/api/payments/jjuma/verify/'.length);
    return handleLegacyJjumaVerify(request, identifier, env);
  }

  if (pathname === '/api/webhooks/jjuma') {
    return handleJjumaWebhook(request, env);
  }

  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const apiRes = await handleApiRequest(request, env);
    if (apiRes) return apiRes;

    const url = new URL(request.url);
    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      return applyAssetHeaders(assetResponse, url.pathname);
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
