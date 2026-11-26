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

export interface AccountWorkerEnv {
  'user private data'?: WorkerD1Database;
  user_private_data?: WorkerD1Database;
  USERS_DB?: WorkerD1Database;
  DB?: WorkerD1Database;
  'Users private files '?: WorkerR2Bucket;
  'Users private files'?: WorkerR2Bucket;
  users_private_files?: WorkerR2Bucket;
  USERS_BUCKET?: WorkerR2Bucket;
  PRIVATE_BUCKET?: WorkerR2Bucket;
  BUCKET?: WorkerR2Bucket;
  ADMIN_EMAIL?: string;
  FIREBASE_PROJECT_ID?: string;
  CLOUDFLARE_USERS_D1_DATABASE_ID?: string;
  [key: string]: unknown;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

interface SqlMutation {
  sql: string;
  params: unknown[];
}

const DEFAULT_ADMIN_EMAIL = 'saviorquest3@gmail.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'deductive-falcon-m3kqt';
const USERS_D1_DATABASE_ID = '666a90ef-117d-4458-a66e-f6f9ed49b2e7';
const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let jwkCache: { keys: Record<string, JsonWebKey>; expiresAt: number } | null = null;
let usersSchemaReady = false;

function resolvePrivateUsersD1(env: AccountWorkerEnv): WorkerD1Database | undefined {
  const candidates = [
    env['user private data'],
    env['user_private_data'],
    env.USERS_DB,
    env.DB,
  ];
  for (const cand of candidates) {
    if (cand && typeof cand.prepare === 'function' && typeof cand.batch === 'function') {
      return cand;
    }
  }
  for (const [k, val] of Object.entries(env || {})) {
    const norm = k.trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (
      (norm.includes('user') || norm.includes('private') || norm === 'db') &&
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

function resolvePrivateFilesR2(env: AccountWorkerEnv): WorkerR2Bucket | undefined {
  const candidates = [
    env['Users private files '],
    env['Users private files'],
    env['users_private_files'],
    env.USERS_BUCKET,
    env.PRIVATE_BUCKET,
    env.BUCKET,
  ];
  for (const cand of candidates) {
    if (
      cand &&
      typeof cand.get === 'function' &&
      typeof cand.put === 'function' &&
      typeof cand.delete === 'function'
    ) {
      return cand;
    }
  }
  for (const [k, val] of Object.entries(env || {})) {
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

function isAllowedBrowserOrigin(origin: string): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (u.protocol === 'capacitor:' || u.protocol === 'ionic:') return true;
    if (u.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1')) return true;
    if (u.protocol !== 'https:') return false;
    return (
      host === 'kumpimarketuganda.com' ||
      host === 'www.kumpimarketuganda.com' ||
      host.endsWith('.kumpimarketuganda.com') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.workers.dev') ||
      host.endsWith('.run.app') ||
      host.endsWith('.vercel.app')
    );
  } catch {
    return false;
  }
}

function buildPrivateCorsHeaders(request: Request, methods = 'GET, POST, DELETE, OPTIONS'): Record<string, string> {
  const origin = (request.headers.get('origin') || '').trim();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Cache-Control',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'private, no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };
  if (isAllowedBrowserOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(
  request: Request,
  data: unknown,
  status = 200,
  methods = 'GET, POST, DELETE, OPTIONS'
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...buildPrivateCorsHeaders(request, methods),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function getAdminEmail(env: AccountWorkerEnv): string {
  return String(env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

function isAdminEmail(email: string | undefined | null, env: AccountWorkerEnv): boolean {
  return Boolean(email && email.trim().toLowerCase() === getAdminEmail(env));
}

function sanitizeUserRecord(u: Record<string, any>): Record<string, any> {
  const { password: _pw, ...safe } = u || {};
  return safe;
}

function decodeBase64UrlBytes(segment: string): Uint8Array {
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (b64.length % 4)) % 4;
  const bin = atob(b64 + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function loadFirebaseJwks(force = false): Promise<Record<string, JsonWebKey>> {
  const now = Date.now();
  if (!force && jwkCache && now < jwkCache.expiresAt) {
    return jwkCache.keys;
  }
  const res = await fetch(GOOGLE_JWK_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    if (jwkCache?.keys) return jwkCache.keys;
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
  jwkCache = { keys, expiresAt: now + ttl };
  return keys;
}

async function verifyFirebaseRequestToken(
  request: Request,
  env: AccountWorkerEnv
): Promise<VerifiedFirebaseToken | null> {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();
  try {
    const headerJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
    };
    if (headerJson.alg !== 'RS256' || !headerJson.kid) return null;

    const payloadJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[1]))) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${projectId}`;
    if (payloadJson.aud !== projectId || payloadJson.iss !== expectedIss) return null;
    if (typeof payloadJson.sub !== 'string' || !payloadJson.sub || payloadJson.sub.length > 128) return null;
    if (typeof payloadJson.exp !== 'number' || payloadJson.exp <= nowSec - 60) return null;
    if (typeof payloadJson.iat !== 'number' || payloadJson.iat > nowSec + 300) return null;

    let keys = await loadFirebaseJwks(false);
    let jwk = keys[headerJson.kid];
    if (!jwk) {
      keys = await loadFirebaseJwks(true);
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

const USERS_SCHEMA_STATEMENTS: string[] = [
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
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_privacy_user ON privacy_requests(user_id, created_at)`,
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

async function ensureUsersSchema(db: WorkerD1Database, force = false): Promise<boolean> {
  if (!force && usersSchemaReady) return true;
  try {
    const stmts = USERS_SCHEMA_STATEMENTS.map((sql) => db.prepare(sql));
    const results = await db.batch(stmts);
    const ok = results.every((r) => r.success !== false);
    if (ok) {
      for (const alterSql of USER_COLUMN_MIGRATIONS) {
        try {
          await db.prepare(alterSql).run();
        } catch {}
      }
      usersSchemaReady = true;
    }
    return ok;
  } catch {
    return false;
  }
}

async function runUserBatchMutations(db: WorkerD1Database, mutations: SqlMutation[]): Promise<boolean> {
  if (mutations.length === 0) return true;
  const ok = await ensureUsersSchema(db);
  if (!ok) return false;
  try {
    const stmts = mutations.map((m) => db.prepare(m.sql).bind(...m.params));
    const res = await db.batch(stmts);
    return res.every((r) => r.success !== false);
  } catch {
    return false;
  }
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
              verification_status, verification_note, deletion_requested_at, deletion_reason, permissions_json,
              raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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

function isOwnerOfRecord(auth: VerifiedFirebaseToken, dbUser: Record<string, any> | null, ownerId: string): boolean {
  if (!ownerId) return false;
  if (auth.uid === ownerId) return true;
  if (dbUser?.id && dbUser.id === ownerId) return true;
  return false;
}

function isCallerAdmin(
  auth: VerifiedFirebaseToken | null,
  dbUser: Record<string, any> | null,
  env: AccountWorkerEnv
): boolean {
  if (!auth) return false;
  if (isAdminEmail(auth.email, env)) return true;
  return dbUser?.role === 'admin' && dbUser?.accountStatus !== 'suspended';
}

function isSafePrivateKey(key: string): boolean {
  return (
    Boolean(key) &&
    (key.startsWith('kyc/') || key.startsWith('avatars/')) &&
    !key.includes('..') &&
    /^[a-zA-Z0-9/_\-.]+$/.test(key)
  );
}

function extractPrivateR2KeyFromUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    if (rawUrl.startsWith('kyc/') || rawUrl.startsWith('avatars/')) {
      return isSafePrivateKey(rawUrl) ? rawUrl : null;
    }
    const qIdx = rawUrl.indexOf('/api/uploads?key=');
    if (qIdx !== -1) {
      const val = decodeURIComponent(rawUrl.slice(qIdx + '/api/uploads?key='.length).split('&')[0]);
      return isSafePrivateKey(val) ? val : null;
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

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(hashBuffer))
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

async function uploadPrivateFileToR2(
  dataUrl: string,
  kind: 'kyc' | 'avatar',
  env: AccountWorkerEnv,
  origin: string,
  ownerUid: string
): Promise<{ url: string; key: string; error?: string }> {
  const bucket = resolvePrivateFilesR2(env);
  if (!bucket) {
    return { url: '', key: '', error: 'Private R2 bucket ("Users private files ") is not bound to this Worker.' };
  }
  const cleanUid = ownerUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanUid) {
    return { url: '', key: '', error: 'Valid authenticated UID required for private file storage.' };
  }

  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match || match[1].toLowerCase().includes('svg')) {
    return { url: '', key: '', error: 'Blocked unsupported or SVG image payload.' };
  }
  const bytes = decodeBase64Bytes(match[2].replace(/\s+/g, ''));
  const scan = scanUploadedImageBytes(bytes);
  if (!scan.ok) {
    return { url: '', key: '', error: scan.reason };
  }

  const hash = (await sha256Hex(bytes)).slice(0, 20);
  const key = `${kind === 'kyc' ? 'kyc' : 'avatars'}/${cleanUid}/${kind}_${hash}.${scan.ext}`;
  await bucket.put(key, bytes, {
    httpMetadata: {
      contentType: scan.contentType,
      cacheControl: 'private, no-store, max-age=0',
    },
  });
  const base = origin.replace(/\/+$/, '');
  return {
    key,
    url: `${base}/api/uploads?key=${encodeURIComponent(key)}`,
  };
}

async function handlePrivateUploads(
  request: Request,
  url: URL,
  env: AccountWorkerEnv
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request) });
  }

  const auth = await verifyFirebaseRequestToken(request, env);
  if (!auth) {
    return jsonResponse(request, { success: false, error: 'Authentication required to access private user files.' }, 401);
  }

  const bucket = resolvePrivateFilesR2(env);
  const callerIsAdmin = isAdminEmail(auth.email, env);

  if (request.method === 'GET') {
    const key = String(url.searchParams.get('key') || '').trim();
    if (!key) {
      return jsonResponse(request, {
        success: true,
        service: 'kumpi-account-files',
        configured: Boolean(bucket),
      });
    }
    if (!isSafePrivateKey(key)) {
      return jsonResponse(request, { success: false, error: 'Invalid private user file key.' }, 400);
    }

    const ownerUid = key.split('/')[1] || '';
    if (!callerIsAdmin && auth.uid !== ownerUid) {
      return jsonResponse(request, { success: false, error: 'Access denied. Only the account owner or administrator can view this private file.' }, 403);
    }
    if (!bucket) {
      return jsonResponse(request, { success: false, error: 'Private R2 bucket not configured.' }, 503);
    }
    const obj = await bucket.get(key);
    if (!obj) {
      return jsonResponse(request, { success: false, error: 'Private file not found in R2.' }, 404);
    }

    return new Response(obj.body, {
      status: 200,
      headers: {
        ...buildPrivateCorsHeaders(request, 'GET, OPTIONS'),
        'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  }

  if (request.method === 'POST') {
    const body = await readJsonBody(request);
    const { images, prefix } = body;
    if (!Array.isArray(images) || images.length === 0) {
      return jsonResponse(request, { success: false, error: 'images array is required.' }, 400);
    }
    if (images.length > 2) {
      return jsonResponse(request, { success: false, error: 'Only private identity or profile photos can be uploaded here.' }, 400);
    }

    const cleanPrefix = typeof prefix === 'string' ? prefix.trim().toLowerCase() : '';
    const isKyc = cleanPrefix === 'kyc' || cleanPrefix.startsWith('kyc_');
    const isAvatar = cleanPrefix === 'avatar' || cleanPrefix.startsWith('avatar_');
    if (!isKyc && !isAvatar) {
      return jsonResponse(
        request,
        {
          success: false,
          error: 'Public listing photos are not stored in the Private Accounts bucket.',
        },
        403
      );
    }

    const urls: string[] = [];
    for (const img of images) {
      if (typeof img !== 'string' || !img.trim()) continue;
      if (img.startsWith('data:')) {
        const up = await uploadPrivateFileToR2(img, isKyc ? 'kyc' : 'avatar', env, url.origin, auth.uid);
        if (up.error) {
          return jsonResponse(request, { success: false, error: up.error }, 400);
        }
        urls.push(up.url);
      } else {
        urls.push(img.trim());
      }
    }

    return jsonResponse(request, {
      success: true,
      scanned: true,
      privateBucket: 'usersprivatefileskumpimarketuganda',
      urls,
      provider: 'cloudflare_r2',
    });
  }

  if (request.method === 'DELETE') {
    if (!bucket) {
      return jsonResponse(request, { success: false, deleted: 0, error: 'Private R2 bucket not configured.' }, 503);
    }
    const body = await readJsonBody(request);
    const rawCandidates: string[] = [];
    const qKey = url.searchParams.get('key');
    if (qKey && isSafePrivateKey(qKey)) rawCandidates.push(qKey);
    if (typeof body.key === 'string' && isSafePrivateKey(body.key)) rawCandidates.push(body.key);
    if (Array.isArray(body.urls)) {
      for (const u of body.urls) {
        const k = extractPrivateR2KeyFromUrl(String(u || ''));
        if (k) rawCandidates.push(k);
      }
    }

    // Only Admin can delete KYC IDs; owner can delete own avatar files
    const candidates = rawCandidates.filter((k) => {
      if (callerIsAdmin) return true;
      return k.startsWith(`avatars/${auth.uid}/`);
    });

    if (candidates.length > 0) {
      await bucket.delete(candidates);
    }
    return jsonResponse(request, { success: true, deleted: candidates.length });
  }

  return jsonResponse(request, { success: false, error: 'Method not allowed' }, 405);
}

async function handlePrivateAccountApi(
  request: Request,
  url: URL,
  env: AccountWorkerEnv
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request) });
  }

  const usersDb = resolvePrivateUsersD1(env);
  if (!usersDb) {
    return jsonResponse(
      request,
      {
        success: false,
        configured: false,
        error: 'Private Users D1 database ("user private data") is not bound.',
      },
      503
    );
  }
  await ensureUsersSchema(usersDb);

  const auth = await verifyFirebaseRequestToken(request, env);
  const callerUser = auth ? await findUserForAuth(usersDb, auth) : null;
  const callerIsAdmin = isCallerAdmin(auth, callerUser, env);

  const action = String(url.searchParams.get('action') || '').trim().toLowerCase();

  if (request.method === 'GET') {
    // Public read endpoints for listings/categories/settings do NOT exist on this Private Account Worker
    if (!auth) {
      return jsonResponse(
        request,
        {
          success: false,
          error: 'Authentication required. Private account information can only be viewed by the account owner or administrator.',
        },
        401
      );
    }

    if (action === 'user') {
      const reqId = String(url.searchParams.get('id') || '').trim();
      const reqEmail = String(url.searchParams.get('email') || '').trim().toLowerCase();

      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && (!callerUser || callerUser.id !== reqId)) {
          return jsonResponse(request, { success: false, error: 'Access denied to another user account.' }, 403);
        }
        if (reqEmail && (!auth.email || reqEmail !== auth.email.toLowerCase())) {
          return jsonResponse(request, { success: false, error: 'Access denied to another user account.' }, 403);
        }
      }

      const found = await findUserForAuth(
        usersDb,
        auth,
        callerIsAdmin ? reqId || auth.uid : callerUser?.id || auth.uid,
        callerIsAdmin ? reqEmail || undefined : auth.email
      );
      if (found && isAdminEmail(found.email, env)) {
        found.role = 'admin';
      }
      return jsonResponse(request, { success: Boolean(found), configured: true, user: found }, found ? 200 : 404);
    }

    if (action === 'users') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403);
      }
      const qRes = await usersDb.prepare(`SELECT raw_json FROM users ORDER BY updated_at DESC`).all<{ raw_json: string }>();
      const users: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const u = JSON.parse(row.raw_json);
          if (u?.id) users.push(sanitizeUserRecord(u));
        } catch {}
      }
      return jsonResponse(request, { success: true, configured: true, users });
    }

    if (action === 'privacy-requests') {
      const targetId = callerUser?.id || auth.uid;
      const qRes =
        callerIsAdmin && url.searchParams.get('all') === '1'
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
      return jsonResponse(request, {
        success: true,
        configured: true,
        privacyRequests,
        requests: privacyRequests,
      });
    }

    if (action === 'export-my-data') {
      const targetUid = callerUser?.id || auth.uid;
      const [userRec, privRes] = await Promise.all([
        findUserForAuth(usersDb, auth),
        usersDb
          .prepare(`SELECT raw_json FROM privacy_requests WHERE user_id = ? OR user_id = ? ORDER BY created_at DESC`)
          .bind(targetUid, auth.uid)
          .all<{ raw_json: string }>(),
      ]);
      const privacyRequests = (privRes.results || [])
        .map((r) => {
          try {
            return JSON.parse(r.raw_json);
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      const exportedAt = nowIso();
      const exportPayload = {
        exportedAt,
        account: userRec,
        user: userRec,
        privacyRequests,
      };
      return jsonResponse(request, {
        success: true,
        configured: true,
        ...exportPayload,
        data: exportPayload,
      });
    }

    return jsonResponse(
      request,
      {
        success: false,
        error: 'Private Account Worker only serves authenticated account endpoints.',
      },
      403
    );
  }

  if (request.method === 'POST') {
    const body = await readJsonBody(request);
    const postAction = String(url.searchParams.get('action') || body.action || '').trim().toLowerCase();

    if (postAction === 'privacy-complaint') {
      const rawType = String(body.type || '').toLowerCase();
      const reqType = ['account_deletion', 'deletion', 'data_request', 'privacy', 'complaint', 'contact'].includes(rawType)
        ? rawType
        : 'complaint';
      const subject = String(body.subject || '').trim().slice(0, 160);
      const message = String(body.message || '').trim().slice(0, 2000);
      const contactEmail = (auth?.email || String(body.email || callerUser?.email || '')).trim().toLowerCase().slice(0, 150);
      const contactName = String(body.name || callerUser?.name || auth?.name || 'Member').trim().slice(0, 120);
      if (!subject || !message) {
        return jsonResponse(request, { success: false, error: 'Subject and message are required.' }, 400);
      }
      const now = nowIso();
      const rec = {
        id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: callerUser?.id || auth?.uid || '',
        name: contactName,
        email: contactEmail,
        phone: String(body.phone || callerUser?.phone || '').trim().slice(0, 50),
        type: reqType,
        subject,
        message,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };
      const ok = await runUserBatchMutations(usersDb, buildPrivacyRequestMutation(rec));
      return jsonResponse(
        request,
        {
          success: ok,
          persisted: ok,
          configured: true,
          privacyRequest: rec,
          request: rec,
        },
        ok ? 201 : 502
      );
    }

    if (!auth) {
      return jsonResponse(request, { success: false, error: 'Authentication required. Please sign in.' }, 401);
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
        return jsonResponse(request, { success: false, error: 'A valid registered email address is required.' }, 400);
      }
      if (!fullName || fullName.length < 2) {
        return jsonResponse(request, { success: false, error: 'Full name is required.' }, 400);
      }
      if (phone.replace(/\D/g, '').length < 8) {
        return jsonResponse(request, { success: false, error: 'Valid phone number is required.' }, 400);
      }
      if (!region) {
        return jsonResponse(request, { success: false, error: 'Region is required.' }, 400);
      }
      if (!district) {
        return jsonResponse(request, { success: false, error: 'District is required.' }, 400);
      }

      const existingByUid = await findUserForAuth(usersDb, auth, auth.uid, undefined);
      const existingByEmail = await findUserForAuth(usersDb, auth, undefined, email);

      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        return jsonResponse(
          request,
          {
            success: false,
            code: 'DUPLICATE_EMAIL',
            error: 'An account with this registered email already exists.',
          },
          409
        );
      }

      const existing = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.phone && existing.district) {
        return jsonResponse(
          request,
          {
            success: false,
            code: 'ALREADY_ONBOARDED',
            error: 'This account is already registered. Returning you to your existing account.',
            user: existing,
          },
          409
        );
      }

      let avatarUrl = rawAvatar;
      let avatarR2Key = existing?.avatarR2Key || '';
      if (avatarUrl.startsWith('data:')) {
        const up = await uploadPrivateFileToR2(avatarUrl, 'avatar', env, url.origin, auth.uid);
        if (up.error) return jsonResponse(request, { success: false, error: up.error }, 400);
        avatarUrl = up.url;
        avatarR2Key = up.key;
      } else {
        avatarR2Key = extractPrivateR2KeyFromUrl(avatarUrl) || avatarR2Key;
      }

      const now = nowIso();
      const adminFlag = isAdminEmail(email, env);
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
        avatarR2Key,
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus: existing?.accountStatus === 'suspended' ? 'suspended' : 'active',
        verificationStatus: adminFlag ? 'approved' : existing?.verificationStatus || 'unsubmitted',
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
      };

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(newProfile));
      if (!ok) {
        return jsonResponse(request, { success: false, error: 'Failed to save account in private D1 database.' }, 502);
      }
      return jsonResponse(request, { success: true, configured: true, user: sanitizeUserRecord(newProfile) }, 201);
    }

    if (postAction === 'submit-verification') {
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found. Complete registration first.' }, 404);
      }
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Suspended accounts cannot submit verification documents.' }, 403);
      }
      const canResubmit =
        !existing.nationalIdUrl ||
        existing.verificationStatus === 'rejected' ||
        existing.verificationStatus === 'unsubmitted' ||
        existing.allowDocumentUpdate === true;
      if (!canResubmit && !callerIsAdmin) {
        return jsonResponse(
          request,
          {
            success: false,
            error: 'Your National ID verification was already submitted. Contact an administrator if you need to update it.',
          },
          409
        );
      }

      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const nationalIdNumber = String(body.nationalIdNumber || existing.nationalIdNumber || '').trim().slice(0, 40);
      if (!rawNationalId) {
        return jsonResponse(request, { success: false, error: 'Please select a National ID photo to upload for seller verification.' }, 400);
      }

      let nationalIdUrl = rawNationalId;
      let nationalIdR2Key = existing.nationalIdR2Key || '';
      if (nationalIdUrl.startsWith('data:')) {
        const up = await uploadPrivateFileToR2(nationalIdUrl, 'kyc', env, url.origin, existing.id || auth.uid);
        if (up.error) return jsonResponse(request, { success: false, error: up.error }, 400);
        nationalIdUrl = up.url;
        nationalIdR2Key = up.key;
      } else {
        nationalIdR2Key = extractPrivateR2KeyFromUrl(nationalIdUrl) || nationalIdR2Key;
      }

      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key,
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: isAdminEmail(existing.email, env) ? 'approved' : 'pending',
        verificationNote: '',
        allowDocumentUpdate: false,
      };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        { success: ok, configured: true, user: sanitizeUserRecord(updatedUser) },
        ok ? 200 : 502
      );
    }

    if (postAction === 'update-profile') {
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found. Complete registration first.' }, 404);
      }
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Suspended accounts cannot modify profile settings.' }, 403);
      }

      let nextAvatarUrl =
        typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl || '';
      let nextAvatarKey = existing.avatarR2Key || '';
      if (nextAvatarUrl.startsWith('data:')) {
        const up = await uploadPrivateFileToR2(nextAvatarUrl, 'avatar', env, url.origin, existing.id || auth.uid);
        if (up.error) return jsonResponse(request, { success: false, error: up.error }, 400);
        nextAvatarUrl = up.url;
        nextAvatarKey = up.key;
      } else {
        nextAvatarKey = extractPrivateR2KeyFromUrl(nextAvatarUrl) || nextAvatarKey;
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
        region:
          typeof body.region === 'string' && body.region.trim() ? body.region.trim().slice(0, 80) : existing.region || '',
        district:
          typeof body.district === 'string' && body.district.trim()
            ? body.district.trim().slice(0, 100)
            : existing.district,
        locationDetails:
          typeof body.locationDetails === 'string'
            ? body.locationDetails.trim().slice(0, 200)
            : existing.locationDetails || '',
        businessName:
          nextAccountType === 'business' && typeof body.businessName === 'string'
            ? body.businessName.trim().slice(0, 150)
            : nextAccountType === 'regular'
            ? ''
            : existing.businessName,
        name:
          typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 120) : existing.name,
        ownerFullName:
          typeof body.ownerFullName === 'string' && body.ownerFullName.trim()
            ? body.ownerFullName.trim().slice(0, 120)
            : existing.ownerFullName || existing.name,
        avatarUrl: nextAvatarUrl,
        avatarR2Key: nextAvatarKey,
      };

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        { success: ok, configured: true, user: sanitizeUserRecord(updatedUser) },
        ok ? 200 : 502
      );
    }

    if (postAction === 'request-account-deletion') {
      const existing = callerUser || (await findUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found.' }, 404);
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
      const ok = await runUserBatchMutations(usersDb, [
        ...buildUserMutation(updatedUser),
        ...buildPrivacyRequestMutation(reqRec),
      ]);
      return jsonResponse(
        request,
        {
          success: ok,
          configured: true,
          user: sanitizeUserRecord(updatedUser),
          privacyRequest: reqRec,
          request: reqRec,
        },
        ok ? 200 : 502
      );
    }

    if (postAction === 'admin-update-privacy-request') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403);
      }
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['pending', 'in_review', 'completed', 'dismissed', 'resolved', 'rejected'].includes(status)) {
        return jsonResponse(request, { success: false, error: 'Valid id and status required.' }, 400);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse(request, { success: false, error: 'Privacy request not found.' }, 404);
      }
      const existing = JSON.parse(row.raw_json);
      const adminNoteVal =
        typeof body.adminNotes === 'string'
          ? body.adminNotes.trim().slice(0, 400)
          : typeof body.adminNote === 'string'
          ? body.adminNote.trim().slice(0, 400)
          : existing.adminNote || existing.adminNotes;
      const updated = {
        ...existing,
        status,
        adminNote: adminNoteVal,
        adminNotes: adminNoteVal,
        updatedAt: nowIso(),
      };
      const ok = await runUserBatchMutations(usersDb, buildPrivacyRequestMutation(updated));
      return jsonResponse(
        request,
        {
          success: ok,
          configured: true,
          privacyRequest: updated,
          request: updated,
        },
        ok ? 200 : 502
      );
    }

    if (postAction === 'admin-update-user') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403);
      }
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        return jsonResponse(request, { success: false, error: 'userId is required.' }, 400);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(targetId).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse(request, { success: false, error: 'User not found.' }, 404);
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
      if (typeof body.accountStatus === 'string' && ['active', 'suspended', 'pending_onboarding'].includes(body.accountStatus)) {
        if (!isAdminEmail(updated.email, env)) {
          updated.accountStatus = body.accountStatus;
        }
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = body.suspensionReason.trim().slice(0, 300);
      }
      if (typeof body.role === 'string' && ['buyer', 'seller', 'admin'].includes(body.role)) {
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
        };
      }

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updated));
      return jsonResponse(request, { success: ok, configured: true, user: updated }, ok ? 200 : 502);
    }

    if (postAction === 'push-item') {
      const type = String(body.type || '').toLowerCase();
      if (type !== 'user') {
        return jsonResponse(
          request,
          {
            success: false,
            error: 'Private Account Worker only accepts private user records.',
          },
          403
        );
      }
      const data = body.data;
      if (!data?.id) {
        return jsonResponse(request, { success: false, error: 'User payload with id is required.' }, 400);
      }
      const targetId = String(data.id);
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, targetId)) {
        return jsonResponse(request, { success: false, error: 'Access denied to modify another user account.' }, 403);
      }
      const existing = await findUserForAuth(usersDb, auth, targetId, data.email);
      const merged = callerIsAdmin
        ? data
        : {
            ...(existing || {}),
            ...data,
            id: existing?.id || auth.uid,
            email: existing?.email || auth.email || String(data.email || '').toLowerCase(),
            role: isAdminEmail(auth.email, env) ? 'admin' : existing?.role || 'seller',
            isVerified: isAdminEmail(auth.email, env) ? true : Boolean(existing?.isVerified),
            verificationStatus: isAdminEmail(auth.email, env) ? 'approved' : existing?.verificationStatus || 'unsubmitted',
            accountStatus: existing?.accountStatus || 'active',
            permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
            nationalIdUrl: existing?.nationalIdUrl || '',
            nationalIdR2Key: existing?.nationalIdR2Key || '',
            documentsSubmittedAt: existing?.documentsSubmittedAt || '',
            allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
          };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(merged));
      return jsonResponse(request, { success: ok, synced: ok, configured: true, user: sanitizeUserRecord(merged) }, ok ? 200 : 502);
    }

    return jsonResponse(
      request,
      {
        success: false,
        error: 'Action not permitted on Private Account Worker.',
      },
      403
    );
  }

  return jsonResponse(request, { success: false, error: 'Method not allowed' }, 405);
}

export default {
  async fetch(request: Request, env: AccountWorkerEnv): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request) });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/health' || pathname === '/health') {
      return jsonResponse(request, {
        ok: true,
        service: 'kumpi-account-worker',
        usersD1Configured: Boolean(resolvePrivateUsersD1(env)),
        usersDatabaseId: String(env.CLOUDFLARE_USERS_D1_DATABASE_ID || USERS_D1_DATABASE_ID),
        privateR2Configured: Boolean(resolvePrivateFilesR2(env)),
      });
    }

    if (pathname === '/api/uploads' || pathname === '/api/uploads/') {
      return handlePrivateUploads(request, url, env);
    }

    if (
      pathname === '/' ||
      pathname === '/api/d1' ||
      pathname === '/api/d1/' ||
      pathname === '/api/account' ||
      pathname === '/api/account/'
    ) {
      if (url.searchParams.has('action') || request.method === 'POST') {
        return handlePrivateAccountApi(request, url, env);
      }
      return jsonResponse(request, {
        ok: true,
        service: 'kumpi-account-worker',
        notice: 'Private User Accounts & Private Identity Files Worker (Owner & Admin Access Only).',
      });
    }

    return jsonResponse(request, { success: false, error: 'Endpoint not found on Private Account Worker.' }, 404);
  },
};
