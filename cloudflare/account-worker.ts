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

interface WorkerR2ObjectHead {
  key?: string;
  size?: number;
  httpMetadata?: { contentType?: string };
}

interface WorkerR2ObjectBody extends WorkerR2ObjectHead {
  body: ReadableStream<Uint8Array>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

interface WorkerR2Bucket {
  head?(key: string): Promise<WorkerR2ObjectHead | null>;
  get(key: string): Promise<WorkerR2ObjectBody | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array> | string,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      customMetadata?: Record<string, string>;
    }
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
}

interface CloudflareImagesBinding {
  input(stream: ReadableStream<Uint8Array> | ArrayBuffer | Uint8Array): {
    output(options: { format: string; quality?: number }): Promise<{
      response(): Response;
    }>;
  };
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
  IMAGES?: CloudflareImagesBinding;
  ADMIN_EMAIL?: string;
  ADMIN_PANEL_PASSCODE?: string;
  ADMIN_PANEL_TOKEN_SECRET?: string;
  ADMIN_EMAILS?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_WEB_API_KEY?: string;
  STRICT_FIREBASE_REVOCATION?: string;
  CLOUDFLARE_USERS_D1_DATABASE_ID?: string;
  ALLOWED_ORIGINS?: string;
  [key: string]: unknown;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  authTime: number;
  iat: number;
  name?: string;
  picture?: string;
  rawToken: string;
  projectId?: string;
}

interface SqlMutation {
  sql: string;
  params: unknown[];
}

const DEFAULT_ADMIN_EMAIL = 'saviorquest3@gmail.com';
const GMAIL_ONLY_RE = /^[^\s@]+@gmail\.com$/i;
const GMAIL_ONLY_ERROR = 'Only @gmail.com email addresses are allowed.';

function isAllowedGmailEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 254) return false;
  return GMAIL_ONLY_RE.test(clean);
}

const DEFAULT_FIREBASE_PROJECT_ID = 'kumpimarketuganda';
const USERS_D1_DATABASE_ID = '666a90ef-117d-4458-a66e-f6f9ed49b2e7';
const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_ACCOUNTS_LOOKUP_URL =
  'https://identitytoolkit.googleapis.com/v1/accounts:lookup';

const MAX_BEARER_TOKEN_CHARS = 16384;
const MAX_UPLOAD_BODY_BYTES = 6 * 1024 * 1024;
const MAX_ACCOUNT_JSON_BODY_BYTES = 128 * 1024;
const MAX_PRIVACY_COMPLAINT_BODY_BYTES = 16 * 1024;
const MAX_UPLOAD_IMAGE_BYTES = 4 * 1024 * 1024;
const MIN_IMAGE_DIM = 16;
const MAX_IMAGE_DIM = 8192;
const MAX_IMAGE_PIXELS = 32_000_000;

const ALLOWED_IMAGE_MIMES = new Set(['jpeg', 'jpg', 'png', 'webp', 'gif']);

const FORBIDDEN_SELF_UPDATE_KEYS = new Set([
  'id',
  'email',
  'role',
  'isVerified',
  'is_verified',
  'verified',
  'verificationStatus',
  'verification_status',
  'verificationNote',
  'verification_note',
  'accountStatus',
  'account_status',
  'suspensionReason',
  'suspension_reason',
  'permissions',
  'permissions_json',
  'allowDocumentUpdate',
  'allow_document_update',
  'nationalIdUrl',
  'national_id_url',
  'nationalIdR2Key',
  'national_id_r2_key',
  'nationalIdNumber',
  'national_id_number',
  'documentsSubmittedAt',
  'documents_submitted_at',
  'onboardingCompleted',
  'onboarding_completed',
  'joinedDate',
  'joined_date',
  'deletionRequestedAt',
  'deletion_requested_at',
  'deletionReason',
  'deletion_reason',
  'tokensValidAfterSec',
  'tokens_valid_after_sec',
  'avatarR2Key',
  'avatar_r2_key',
  'canAppeal',
  'can_appeal',
  'appealStatus',
  'appeal_status',
  'appealMessage',
  'appeal_message',
  'appealSubmittedAt',
  'appeal_submitted_at',
  'appealDecisionNote',
  'appeal_decision_note',
  'appealReviewedAt',
  'appeal_reviewed_at',
  'referredBy',
  'referred_by',
  'ambassadorSuspended',
  'ambassador_suspended',
  'ambassadorBalance',
  'ambassadorPendingBalance',
  'ambassadorTotalEarned',
  'password',
  'walletPinHash',
  'workerPinHash',
  'workerPinFailedAttempts',
  'workerPinLockedUntil',
  'workerPinUpdatedAt',
  'workerPinVerifiedUntil',
  'wallet_pin_hash',
  'walletPin',
  'wallet_pin',
  'pinHash',
  'walletPinFailedAttempts',
  'walletPinLockedUntil',
  'walletPinUpdatedAt',
  'walletPinRecoveryAnswerHashes',
  'walletPinRecoveryAnswerHash',
  'walletPinRecoveryQuestionId',
  'walletPinRecoveryVersion',
  'walletPinRecoveryUpdatedAt',
  'wallet_pin_recovery_answer_hashes',
  'wallet_pin_recovery_answer_hash',
  'wallet_pin_recovery_question_id',
  'wallet_pin_recovery_version',
  'wallet_pin_recovery_updated_at',
  'wallet_pin_recovery_salt',
  'hasWalletPin',
]);

let jwkCache: { keys: Record<string, JsonWebKey>; expiresAt: number } | null = null;
const initializedDbs = new WeakSet<object>();
const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();
const upstreamRevocationCache = new Map<string, { valid: boolean; validSinceSec: number; expiresAt: number }>();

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
  for (const [, val] of Object.entries(env || {})) {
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

function isAllowedBrowserOrigin(origin: string, env?: AccountWorkerEnv): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if ((u.protocol === 'capacitor:' || u.protocol === 'ionic:') && host === 'localhost') return true;
    if (u.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1')) return true;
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

function buildPrivateCorsHeaders(
  request: Request,
  methods = 'GET, POST, DELETE, OPTIONS',
  env?: AccountWorkerEnv
): Record<string, string> {
  const origin = (request.headers.get('origin') || '').trim();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Cache-Control, X-Admin-Passcode-Token, X-Kumpi-Client',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'Cache-Control': 'private, no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  };
  if (isAllowedBrowserOrigin(origin, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(
  request: Request,
  data: unknown,
  status = 200,
  methods = 'GET, POST, DELETE, OPTIONS',
  extraHeaders?: Record<string, string>,
  env?: AccountWorkerEnv
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...buildPrivateCorsHeaders(request, methods, env),
      'Content-Type': 'application/json; charset=utf-8',
      ...(extraHeaders || {}),
    },
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function getClientIp(request: Request): string {
  const cfIp = (request.headers.get('CF-Connecting-IP') || '').trim();
  if (cfIp) return cfIp.slice(0, 64);
  const xff = (request.headers.get('X-Forwarded-For') || '').split(',')[0]?.trim();
  return xff ? xff.slice(0, 64) : 'unknown';
}

function getAdminEmailAllowlist(env: AccountWorkerEnv): Set<string> {
  const list = new Set<string>();
  const primary = String(env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  if (primary) list.add(primary);
  const extras = String(env.ADMIN_EMAILS || '')
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const e of extras) list.add(e);
  return list;
}

function isAllowlistedAdminEmail(email: string | undefined | null, env: AccountWorkerEnv): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmailAllowlist(env).has(normalized);
}

function isVerifiedAdminAuth(auth: VerifiedFirebaseToken | null, env: AccountWorkerEnv): boolean {
  if (!auth) return false;
  if (auth.emailVerified !== true) return false;
  return isAllowlistedAdminEmail(auth.email, env);
}

function isCallerAdmin(
  auth: VerifiedFirebaseToken | null,
  dbUser: Record<string, any> | null,
  env: AccountWorkerEnv
): boolean {
  if (!isVerifiedAdminAuth(auth, env)) return false;
  if (dbUser && (dbUser.accountStatus === 'suspended' || dbUser.accountStatus === 'banned')) return false;
  return true;
}

function maskNationalIdNumber(nin: string | undefined | null): string {
  const clean = String(nin || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
}

function sanitizeUserRecord(
  u: Record<string, any>,
  options: { maskNin?: boolean; adminAllowlistEnv?: AccountWorkerEnv } = {}
): Record<string, any> {
  const {
    password: _pw,
    tokensValidAfterSec: _tva,
    avatarR2Key: _ark,
    nationalIdR2Key: _nrk,
    walletPinHash: wph,
    workerPinHash: _workerPinHash,
    workerPinFailedAttempts: _workerPinFailedAttempts,
    workerPinLockedUntil: _workerPinLockedUntil,
    workerPinUpdatedAt: _workerPinUpdatedAt,
    workerPinVerifiedUntil: _workerPinVerifiedUntil,
    walletPin: _wp,
    pinHash: _ph,
    walletPinSalt: _wps,
    walletPinFailedAttempts: _wpfa,
    walletPinLockedUntil: _wplu,
    wallet_pin_hash: _wphSnake,
    wallet_pin: _wpSnake,
    pin_hash: _phSnake,
    wallet_pin_salt: _wpsSnake,
    wallet_pin_failed_attempts: _wpfaSnake,
    wallet_pin_locked_until: _wpluSnake,
    walletPinRecoveryAnswerHash: _wprh,
    walletPinRecoveryQuestionId: _wprq,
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
  const regDetails =
    _registrationDetails && typeof _registrationDetails === 'object'
      ? (_registrationDetails as Record<string, any>)
      : null;
  if (!safe.phone || !String(safe.phone).trim()) {
    const recoveredPhone = regDetails?.phone || safe.whatsapp || regDetails?.whatsapp;
    if (recoveredPhone && String(recoveredPhone).trim()) {
      safe.phone = String(recoveredPhone).trim();
    }
  }
  if (!safe.whatsapp || !String(safe.whatsapp).trim()) {
    const recoveredWhatsapp = regDetails?.whatsapp || safe.phone;
    if (recoveredWhatsapp && String(recoveredWhatsapp).trim()) {
      safe.whatsapp = String(recoveredWhatsapp).trim();
    }
  }
  if (!safe.district || !String(safe.district).trim()) {
    const recoveredDistrict = regDetails?.district;
    if (recoveredDistrict && String(recoveredDistrict).trim()) {
      safe.district = String(recoveredDistrict).trim();
    }
  }
  if (!safe.region || !String(safe.region).trim()) {
    const recoveredRegion = regDetails?.region;
    if (recoveredRegion && String(recoveredRegion).trim()) {
      safe.region = String(recoveredRegion).trim();
    }
  }
  if (!safe.name || !String(safe.name).trim()) {
    const recoveredName = regDetails?.name || regDetails?.ownerFullName;
    if (recoveredName && String(recoveredName).trim()) {
      safe.name = String(recoveredName).trim();
    }
  }
  const hasCompleteOnboardingFields = Boolean(
    safe.phone &&
    String(safe.phone).trim() &&
    safe.district &&
    String(safe.district).trim() &&
    safe.accountStatus !== 'pending_onboarding'
  );
  safe.onboardingCompleted = Boolean(
    safe.onboardingCompleted === true ||
    Number(safe.onboardingCompleted) === 1 ||
    hasCompleteOnboardingFields
  );
  safe.hasWalletPin = Boolean(((typeof wph === 'string' && wph.length > 0) || (typeof _wphSnake === 'string' && _wphSnake.length > 0)) || u?.hasWalletPin === true || u?.has_wallet_pin === true);
  if (options.adminAllowlistEnv && safe.role === 'admin' && !isAllowlistedAdminEmail(safe.email, options.adminAllowlistEnv)) {
    safe.role = 'seller';
  }
  if (options.maskNin && safe.nationalIdNumber) {
    safe.nationalIdNumber = maskNationalIdNumber(safe.nationalIdNumber);
  }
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
        lastErr = new Error(`Unable to load Firebase JWKs (${res.status})`);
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
        jwkCache = { keys, expiresAt: now + ttl };
        return keys;
      }
      lastErr = new Error('Empty Firebase JWK response');
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }
  if (!force && jwkCache?.keys && Object.keys(jwkCache.keys).length > 0) return jwkCache.keys;
  throw lastErr instanceof Error ? lastErr : new Error('Unable to load Firebase JWKs');
}

async function verifyFirebaseRequestToken(
  request: Request,
  env: AccountWorkerEnv
): Promise<VerifiedFirebaseToken | null> {
  const authHeader = request.headers.get('authorization') || request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!token || token.length > MAX_BEARER_TOKEN_CHARS) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = String(env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID).trim();
  try {
    const headerJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
      typ?: string;
    };
    if (headerJson.alg !== 'RS256' || typeof headerJson.kid !== 'string' || !headerJson.kid) return null;
    if (headerJson.typ !== undefined && headerJson.typ !== 'JWT') return null;

    const payloadJson = JSON.parse(new TextDecoder().decode(decodeBase64UrlBytes(parts[1]))) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${projectId}`;

    if (payloadJson.aud !== projectId || payloadJson.iss !== expectedIss) return null;
    if (typeof payloadJson.sub !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(payloadJson.sub)) return null;
    if (payloadJson.user_id !== undefined && payloadJson.user_id !== payloadJson.sub) return null;

    // Immediate expiration enforcement: zero grace window after exp
    if (typeof payloadJson.exp !== 'number' || !Number.isFinite(payloadJson.exp) || payloadJson.exp <= nowSec) {
      return null;
    }
    if (
      typeof payloadJson.iat !== 'number' ||
      !Number.isFinite(payloadJson.iat) ||
      payloadJson.iat <= 0 ||
      payloadJson.iat > nowSec + 300 ||
      payloadJson.iat >= payloadJson.exp
    ) {
      return null;
    }
    if (
      typeof payloadJson.auth_time !== 'number' ||
      !Number.isFinite(payloadJson.auth_time) ||
      payloadJson.auth_time <= 0 ||
      payloadJson.auth_time > nowSec + 300
    ) {
      return null;
    }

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
      emailVerified: payloadJson.email_verified === true,
      authTime: Math.floor(payloadJson.auth_time),
      iat: Math.floor(payloadJson.iat),
      name: typeof payloadJson.name === 'string' ? payloadJson.name.trim() : undefined,
      picture: typeof payloadJson.picture === 'string' ? payloadJson.picture.trim() : undefined,
      rawToken: token,
      projectId,
    };
  } catch {
    return null;
  }
}

async function checkUpstreamFirebaseRevocation(
  auth: VerifiedFirebaseToken,
  env: AccountWorkerEnv
): Promise<{ ok: boolean; validSinceSec?: number; reason?: string; unavailable?: boolean }> {
  const isStrict = String(env.STRICT_FIREBASE_REVOCATION || '').trim().toLowerCase() === 'true';
  const apiKey = typeof env.FIREBASE_WEB_API_KEY === 'string' ? env.FIREBASE_WEB_API_KEY.trim() : '';
  if (!apiKey) {
    if (!isStrict) {
      // Local cryptographic verification (RS256 Google JWK, aud/iss/exp/iat/auth_time) and D1 tokensValidAfterSec still run.
      return { ok: true };
    }
    return {
      ok: false,
      unavailable: true,
      reason: 'Session security verification is temporarily unavailable. Please try again later.',
    };
  }

  const tokenHash = await sha256Hex(new TextEncoder().encode(auth.rawToken));
  const nowMs = Date.now();
  const cached = upstreamRevocationCache.get(tokenHash);
  if (cached && nowMs < cached.expiresAt) {
    if (!cached.valid) return { ok: false, reason: 'Firebase session revoked or disabled.' };
    if (cached.validSinceSec > 0 && auth.authTime < cached.validSinceSec) {
      return { ok: false, validSinceSec: cached.validSinceSec, reason: 'Firebase token revoked.' };
    }
    return { ok: true, validSinceSec: cached.validSinceSec };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${FIREBASE_ACCOUNTS_LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: auth.rawToken }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    const data = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      const msg = String(data?.error?.message || '');
      if (
        msg.includes('INVALID_ID_TOKEN') ||
        msg.includes('TOKEN_EXPIRED') ||
        msg.includes('USER_DISABLED') ||
        msg.includes('USER_NOT_FOUND')
      ) {
        upstreamRevocationCache.set(tokenHash, { valid: false, validSinceSec: 0, expiresAt: nowMs + 60_000 });
        return { ok: false, reason: 'Firebase session is revoked, disabled, or expired.' };
      }
      if (!isStrict) {
        return { ok: true };
      }
      return {
        ok: false,
        unavailable: true,
        reason: 'Unable to verify Firebase token revocation status. Please try again later.',
      };
    }

    const fbUser = Array.isArray(data?.users) ? data.users[0] : null;
    if (!fbUser || fbUser.disabled === true) {
      upstreamRevocationCache.set(tokenHash, { valid: false, validSinceSec: 0, expiresAt: nowMs + 60_000 });
      return { ok: false, reason: 'User account is disabled in Firebase.' };
    }
    const validSinceSec = fbUser.validSince ? Number(fbUser.validSince) || 0 : 0;
    if (validSinceSec > 0 && auth.authTime < validSinceSec) {
      upstreamRevocationCache.set(tokenHash, { valid: false, validSinceSec, expiresAt: nowMs + 60_000 });
      return { ok: false, validSinceSec, reason: 'Firebase session has been revoked.' };
    }
    upstreamRevocationCache.set(tokenHash, { valid: true, validSinceSec, expiresAt: nowMs + 60_000 });
    return { ok: true, validSinceSec };
  } catch {
    clearTimeout(timer);
    if (!isStrict) {
      return { ok: true };
    }
    return {
      ok: false,
      unavailable: true,
      reason: 'Unable to verify Firebase token revocation status. Please try again later.',
    };
  }
}

function isTokenRevokedForDbUser(auth: VerifiedFirebaseToken, dbUserRaw: Record<string, any> | null): boolean {
  if (!dbUserRaw) return false;
  const validAfter = Number(dbUserRaw.tokensValidAfterSec || 0);
  if (validAfter > 0 && (auth.authTime < validAfter || auth.iat < validAfter)) {
    return true;
  }
  return false;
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
    permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true,"canContactSellers":true}',
    referred_by TEXT DEFAULT '',
    tokens_valid_after_sec INTEGER DEFAULT 0,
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
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_suggestions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'under_review',
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, raw_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_suggestions_user_created ON user_suggestions(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS privacy_dedupe (
    dedupe_key TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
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
  `CREATE TABLE IF NOT EXISTS worker_tasks (
    id TEXT PRIMARY KEY,
    worker_user_id TEXT NOT NULL,
    created_by TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    raw_json TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_worker_tasks_worker ON worker_tasks(worker_user_id, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_privacy_user ON privacy_requests(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_admin_passcodes_active ON admin_passcodes(is_active, created_at)`,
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
  `ALTER TABLE users ADD COLUMN permissions_json TEXT DEFAULT '{"canPostAds":true,"canMessage":true,"canPostWanted":true,"canContactSellers":true}'`,
  `ALTER TABLE users ADD COLUMN referred_by TEXT DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN tokens_valid_after_sec INTEGER DEFAULT 0`,
];

async function ensureUsersSchema(db: WorkerD1Database, force = false): Promise<boolean> {
  if (!force && initializedDbs.has(db)) return true;
  try {
    const stmts = USERS_SCHEMA_STATEMENTS.map((sql) => db.prepare(sql));
    const results = await db.batch(stmts);
    const ok = results.every((r) => r.success !== false);
    if (ok) {
      let existingCols: Set<string> | null = null;
      try {
        const pragmaRes = await db.prepare(`PRAGMA table_info(users)`).all<{ name: string }>();
        if (Array.isArray(pragmaRes.results) && pragmaRes.results.length > 0) {
          existingCols = new Set(pragmaRes.results.map((r) => String(r?.name || '').trim().toLowerCase()).filter(Boolean));
        }
      } catch {}
      for (const alterSql of USER_COLUMN_MIGRATIONS) {
        const colMatch = alterSql.match(/ADD\s+COLUMN\s+([a-zA-Z0-9_]+)/i);
        const colName = colMatch ? colMatch[1].toLowerCase() : '';
        if (existingCols && colName && existingCols.has(colName)) continue;
        try {
          await db.prepare(alterSql).run();
        } catch {}
      }
      initializedDbs.add(db);
    }
    return ok;
  } catch {
    return false;
  }
}

async function enforceRateLimit(
  db: WorkerD1Database | undefined,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (db) {
    try {
      await ensureUsersSchema(db);
      // One atomic D1 upsert prevents parallel requests from racing past the limit.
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
      const resetAt = Number(row.reset_at);
      const count = Number(row.count);
      if (!Number.isFinite(resetAt) || !Number.isFinite(count)) {
        return { allowed: false, retryAfterSec: windowSeconds };
      }
      if (count > maxRequests) {
        return { allowed: false, retryAfterSec: Math.max(1, resetAt - nowSec) };
      }
      return { allowed: true, retryAfterSec: 0 };
    } catch {
      // Fail closed when the shared limiter is unavailable; per-isolate memory
      // counters are not a safe substitute for security-sensitive endpoints.
      return { allowed: false, retryAfterSec: windowSeconds };
    }
  }

  // Memory limiting is only a fallback when no D1 binding is configured.
  const mem = memoryRateLimits.get(bucketKey);
  if (!mem || mem.resetAt <= nowSec) {
    memoryRateLimits.set(bucketKey, { count: 1, resetAt: nowSec + windowSeconds });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (mem.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, mem.resetAt - nowSec) };
  }
  mem.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

async function checkAndMarkComplaintDedupe(
  db: WorkerD1Database,
  dedupeKey: string,
  ttlSeconds: number
): Promise<boolean> {
  const nowSec = Math.floor(Date.now() / 1000);
  try {
    const existing = await db
      .prepare(`SELECT expires_at FROM privacy_dedupe WHERE dedupe_key = ? LIMIT 1`)
      .bind(dedupeKey)
      .first<{ expires_at: number }>();
    if (existing && Number(existing.expires_at) > nowSec) {
      return false;
    }
    await db
      .prepare(`INSERT OR REPLACE INTO privacy_dedupe (dedupe_key, expires_at) VALUES (?, ?)`)
      .bind(dedupeKey, nowSec + ttlSeconds)
      .run();
    return true;
  } catch {
    return true;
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
  const { password: _pw, walletPin: _wp, hasWalletPin: _hwp, ...persistable } = user || {};
  const raw = JSON.stringify(persistable);
  const ts = nowIso();
  const permsJson = JSON.stringify(
    persistable.permissions && typeof persistable.permissions === 'object'
      ? {
          canPostAds: persistable.permissions.canPostAds !== false,
          canMessage: persistable.permissions.canMessage !== false,
          canPostWanted: persistable.permissions.canPostWanted !== false,
          canContactSellers: persistable.permissions.canContactSellers !== false,
        }
      : { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true }
  );
  return [
    {
      sql: `INSERT INTO users (
              id, email, name, role, account_type, owner_full_name,
              phone, whatsapp, region, district, location_details, business_name, is_verified,
              joined_date, avatar_url, avatar_r2_key, national_id_number, national_id_url, national_id_r2_key,
              onboarding_completed, documents_submitted_at, allow_document_update, account_status, suspension_reason,
              verification_status, verification_note, deletion_requested_at, deletion_reason, permissions_json,
              referred_by, tokens_valid_after_sec, raw_json, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
              referred_by = CASE WHEN COALESCE(users.referred_by, '') <> '' THEN users.referred_by ELSE excluded.referred_by END,
              tokens_valid_after_sec = excluded.tokens_valid_after_sec,
              raw_json = excluded.raw_json,
              updated_at = excluded.updated_at`,
      params: [
        String(persistable.id),
        String(persistable.email || '').toLowerCase(),
        String(persistable.name || ''),
        String(persistable.role || 'seller'),
        String(persistable.accountType || 'regular'),
        String(persistable.ownerFullName || ''),
        String(persistable.phone || ''),
        String(persistable.whatsapp || ''),
        String(persistable.region || ''),
        String(persistable.district || ''),
        String(persistable.locationDetails || ''),
        String(persistable.businessName || ''),
        persistable.isVerified ? 1 : 0,
        String(persistable.joinedDate || ''),
        String(persistable.avatarUrl || ''),
        String(persistable.avatarR2Key || ''),
        String(persistable.nationalIdNumber || ''),
        String(persistable.nationalIdUrl || ''),
        String(persistable.nationalIdR2Key || ''),
        persistable.onboardingCompleted ? 1 : 0,
        String(persistable.documentsSubmittedAt || ''),
        persistable.allowDocumentUpdate ? 1 : 0,
        String(persistable.accountStatus || 'active'),
        String(persistable.suspensionReason || ''),
        String(persistable.verificationStatus || (persistable.isVerified ? 'approved' : 'unsubmitted')),
        String(persistable.verificationNote || ''),
        String(persistable.deletionRequestedAt || ''),
        String(persistable.deletionReason || ''),
        permsJson,
        String(persistable.referredBy || ''),
        Number(persistable.tokensValidAfterSec || 0),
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
        String(log.targetType || 'setting'),
        String(log.targetId || ''),
        String(log.details || ''),
        String(log.timestamp || nowIso()),
        raw,
      ],
    },
  ];
}

async function recordPrivateAuditLog(
  usersDb: WorkerD1Database,
  auth: { uid: string; email?: string; name?: string },
  callerUser: Record<string, any> | null,
  entry: { action: string; targetType?: string; targetId?: string; details?: string }
): Promise<Record<string, any> | null> {
  const rec = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actorId: String(callerUser?.id || auth.uid || ''),
    actorName: String(callerUser?.name || auth.name || auth.email || 'Admin'),
    actorRole: 'admin',
    action: String(entry.action || 'ADMIN_ACTION').slice(0, 120),
    targetType: String(entry.targetType || 'setting').slice(0, 60),
    targetId: String(entry.targetId || '').slice(0, 160),
    details: String(entry.details || '').slice(0, 1000),
    timestamp: nowIso(),
  };
  const ok = await runUserBatchMutations(usersDb, buildAuditLogMutation(rec)).catch(() => false);
  return ok ? rec : null;
}

const ADMIN_PASSCODE_PBKDF2_ITERATIONS = 100_000;
const ADMIN_UNLOCK_TOKEN_TTL_SEC = 12 * 60 * 60;
let ephemeralWorkerHmacSecret: string | null = null;

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function encodeBase64UrlBytes(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlToBytes(segment: string): Uint8Array {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function constantTimeEqualStrings(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return constantTimeEqualBytes(new Uint8Array(da), new Uint8Array(db));
}

async function hashAdminPasscodeWorker(passcode: string): Promise<{ passcodeHash: string; salt: string }> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(saltBytes);
  const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: ADMIN_PASSCODE_PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMat,
    256
  );
  const hashHex = bytesToHex(new Uint8Array(bits));
  return {
    salt: saltHex,
    passcodeHash: `pbkdf2_sha256$${ADMIN_PASSCODE_PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`,
  };
}

async function verifyAdminPasscodeHashWorker(passcode: string, storedHash: string): Promise<boolean> {
  if (!passcode || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  if (!/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;
  try {
    const saltBytes = hexToBytes(saltHex);
    const expectedBytes = hexToBytes(expectedHex);
    const keyMat = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes as any, iterations, hash: 'SHA-256' },
      keyMat,
      256
    );
    return constantTimeEqualBytes(new Uint8Array(bits), expectedBytes);
  } catch {
    return false;
  }
}

const WALLET_RECOVERY_FIELDS = {
  first_school: { label: "What was the name of your first school?" },
  favourite_food: { label: "What is your favourite food?" },
  childhood_friend: { label: "What is the name of your childhood best friend?" },
  favourite_colour: { label: "What is your favourite colour?" }
};
function normalizeWalletRecoveryAnswer(value: unknown): string {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}
async function resolveAdminHmacSecretWorker(db: WorkerD1Database | undefined, env: AccountWorkerEnv): Promise<string> {
  const envSecret = String(env.ADMIN_PANEL_TOKEN_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  if (db) {
    try {
      await ensureUsersSchema(db);
      const row = await db
        .prepare(`SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`)
        .first<{ meta_value: string }>();
      if (row?.meta_value && row.meta_value.length >= 32) {
        return row.meta_value;
      }
      const generated = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
      await db
        .prepare(`INSERT OR IGNORE INTO admin_security_meta (meta_key, meta_value, updated_at) VALUES ('panel_hmac_secret', ?, ?)`)
        .bind(generated, nowIso())
        .run();
      const reread = await db
        .prepare(`SELECT meta_value FROM admin_security_meta WHERE meta_key = 'panel_hmac_secret' LIMIT 1`)
        .first<{ meta_value: string }>();
      if (reread?.meta_value && reread.meta_value.length >= 32) {
        return reread.meta_value;
      }
      return generated;
    } catch {}
  }
  if (!ephemeralWorkerHmacSecret) {
    ephemeralWorkerHmacSecret = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  }
  return ephemeralWorkerHmacSecret;
}

async function signAdminUnlockTokenWorker(
  auth: { uid: string; email: string },
  hmacSecret: string
): Promise<{ unlockToken: string; expiresAt: string }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + ADMIN_UNLOCK_TOKEN_TTL_SEC;
  const payload = {
    uid: auth.uid,
    email: auth.email.toLowerCase(),
    scope: 'admin_panel',
    iat: nowSec,
    exp: expSec,
  };
  const encodedPayload = encodeBase64UrlBytes(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encodedPayload));
  return {
    unlockToken: `${encodedPayload}.${encodeBase64UrlBytes(new Uint8Array(sigBuf))}`,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

async function verifyAdminUnlockTokenWorker(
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
    const actualSig = decodeBase64UrlToBytes(parts[1]);
    if (!constantTimeEqualBytes(expectedSig, actualSig)) return false;
    const payloadJson = new TextDecoder().decode(decodeBase64UrlToBytes(parts[0]));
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

async function readAdminPasscodesFromWorkerDb(usersDb: WorkerD1Database) {
  const qRes = await usersDb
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

async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number,
  env?: AccountWorkerEnv
): Promise<{ body?: Record<string, any>; errorResponse?: Response }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const cl = Number(contentLengthHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      return {
        errorResponse: jsonResponse(
          request,
          { success: false, error: `Request payload exceeds ${Math.round(maxBytes / 1024)}KB limit.` },
          413,
          'GET, POST, DELETE, OPTIONS',
          undefined,
          env
        ),
      };
    }
  }

  try {
    let bytes: Uint8Array;
    if (request.body) {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            try {
              await reader.cancel();
            } catch {}
            return {
              errorResponse: jsonResponse(
                request,
                { success: false, error: `Request payload exceeds ${Math.round(maxBytes / 1024)}KB limit.` },
                413,
                'GET, POST, DELETE, OPTIONS',
                undefined,
                env
              ),
            };
          }
          chunks.push(value);
        }
      }
      bytes = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        bytes.set(c, offset);
        offset += c.byteLength;
      }
    } else {
      const buf = new Uint8Array(await request.arrayBuffer());
      if (buf.byteLength > maxBytes) {
        return {
          errorResponse: jsonResponse(
            request,
            { success: false, error: `Request payload exceeds ${Math.round(maxBytes / 1024)}KB limit.` },
            413,
            'GET, POST, DELETE, OPTIONS',
            undefined,
            env
          ),
        };
      }
      bytes = buf;
    }

    const text = new TextDecoder().decode(bytes).trim();
    if (!text) return { body: {} };
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        errorResponse: jsonResponse(
          request,
          { success: false, error: 'JSON object payload is required.' },
          400,
          'GET, POST, DELETE, OPTIONS',
          undefined,
          env
        ),
      };
    }
    return { body: parsed as Record<string, any> };
  } catch {
    return {
      errorResponse: jsonResponse(
        request,
        { success: false, error: 'Malformed JSON payload.' },
        400,
        'GET, POST, DELETE, OPTIONS',
        undefined,
        env
      ),
    };
  }
}

function hasCompletedProfileData(u: Record<string, any> | null | undefined): boolean {
  if (!u || typeof u !== 'object') return false;
  if (u.role === 'admin') return true;
  if (u.accountStatus === 'pending_onboarding') return false;
  const regDetails = u.registrationDetails && typeof u.registrationDetails === 'object' ? u.registrationDetails : null;
  const phone = String(u.phone || u.whatsapp || regDetails?.phone || regDetails?.whatsapp || '').trim();
  const district = String(u.district || regDetails?.district || '').trim();
  return Boolean(
    u.onboardingCompleted === true ||
    Number(u.onboardingCompleted) === 1 ||
    (phone && district)
  );
}

async function findRawUserForAuth(
  db: WorkerD1Database,
  auth: VerifiedFirebaseToken | null,
  explicitId?: string,
  explicitEmail?: string,
  allowUnverifiedEmailLookup = false
): Promise<Record<string, any> | null> {
  const id = String(explicitId || auth?.uid || '').trim();
  let matchedById: Record<string, any> | null = null;
  if (id) {
    const row = await db.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
    if (row?.raw_json) {
      try {
        const parsed = JSON.parse(row.raw_json);
        if (parsed && typeof parsed === 'object') {
          if (hasCompletedProfileData(parsed)) return parsed;
          matchedById = parsed;
        }
      } catch {}
    }
  }

  const email = String(explicitEmail || auth?.email || '').trim().toLowerCase();
  const canLookupByEmail =
    Boolean(email) &&
    (allowUnverifiedEmailLookup || Boolean(auth && auth.emailVerified === true && email === auth.email));
  if (canLookupByEmail) {
    const row = await db
      .prepare(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) ORDER BY onboarding_completed DESC, updated_at DESC LIMIT 1`)
      .bind(email)
      .first<{ raw_json: string }>();
    if (row?.raw_json) {
      try {
        const parsed = JSON.parse(row.raw_json);
        if (parsed && typeof parsed === 'object') {
          if (!matchedById || hasCompletedProfileData(parsed)) {
            return parsed;
          }
        }
      } catch {}
    }
  }
  return matchedById;
}

function isOwnerOfRecord(auth: VerifiedFirebaseToken, dbUser: Record<string, any> | null, ownerId: string): boolean {
  if (!ownerId) return false;
  if (auth.uid === ownerId) return true;
  if (auth.emailVerified === true && dbUser?.id && dbUser.id === ownerId) return true;
  return false;
}

function isSafePrivateKey(key: string): boolean {
  return (
    Boolean(key) &&
    /^(kyc|avatars)\/[a-zA-Z0-9_.-]{1,128}\/[a-zA-Z0-9._-]+$/.test(key) &&
    !key.includes('..')
  );
}

function extractPrivateR2KeyFromUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  try {
    if (trimmed.startsWith('kyc/') || trimmed.startsWith('avatars/')) {
      return isSafePrivateKey(trimmed) ? trimmed : null;
    }
    const qIdx = trimmed.indexOf('/api/uploads?key=');
    if (qIdx !== -1) {
      const val = decodeURIComponent(trimmed.slice(qIdx + '/api/uploads?key='.length).split('&')[0]);
      return isSafePrivateKey(val) ? val : null;
    }
  } catch {}
  return null;
}

async function verifyR2ObjectExists(bucket: WorkerR2Bucket | undefined, key: string): Promise<boolean> {
  if (!bucket || !isSafePrivateKey(key)) return false;
  try {
    if (typeof bucket.head === 'function') {
      const head = await bucket.head(key);
      return Boolean(head);
    }
    const obj = await bucket.get(key);
    return Boolean(obj);
  } catch {
    return false;
  }
}

function isAllowedGoogleAvatarHost(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h === 'lh3.googleusercontent.com' ||
      h.endsWith('.googleusercontent.com') ||
      h.endsWith('.ggpht.com')
    );
  } catch {
    return false;
  }
}

function decodeBase64Bytes(b64: string): Uint8Array | null {
  try {
    if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 !== 0) {
      return null;
    }
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const BLOCKED_PAYLOAD_PATTERNS = [
  '<script',
  '</script',
  '<!doctype',
  '<html',
  '<svg',
  '<iframe',
  '<?xml',
  '<?php',
  'javascript:',
  'vbscript:',
  'onerror=',
  'onload=',
];

function containsDangerousMarkup(text: string): boolean {
  const lower = text.toLowerCase();
  return BLOCKED_PAYLOAD_PATTERNS.some((p) => lower.includes(p));
}

function sanitizePlainTextInput(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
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

function parsePngDimensionsAndClean(
  bytes: Uint8Array
): { ok: true; width: number; height: number; cleaned: Uint8Array } | { ok: false; reason: string } {
  if (bytes.length < 33) return { ok: false, reason: 'Corrupted PNG image header.' };
  // IHDR must be first chunk at offset 8
  const ihdrLen = ((bytes[8] << 24) | (bytes[9] << 16) | (bytes[10] << 8) | bytes[11]) >>> 0;
  const ihdrType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (ihdrType !== 'IHDR' || ihdrLen !== 13) {
    return { ok: false, reason: 'Invalid PNG IHDR chunk.' };
  }
  const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
  const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;

  let pos = 8;
  let sawIend = false;
  let sawIdat = false;
  const safeChunks: Uint8Array[] = [bytes.slice(0, 8)];
  const safeTypes = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'pHYs', 'bKGD']);

  while (pos + 12 <= bytes.length) {
    const len = ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    const totalChunk = 12 + len;
    if (len > bytes.length || pos + totalChunk > bytes.length) {
      return { ok: false, reason: 'Truncated or malformed PNG chunk structure.' };
    }
    if (!/^[A-Za-z]{4}$/.test(type) || !isValidPngChunkCrc(bytes, pos, len)) {
      return { ok: false, reason: 'PNG chunk checksum or type validation failed.' };
    }
    if (type === 'IEND' && len !== 0) return { ok: false, reason: 'Invalid PNG IEND chunk.' };
    if (type === 'IDAT') sawIdat = true;
    if (type[0] >= 'A' && type[0] <= 'Z' && !safeTypes.has(type)) {
      return { ok: false, reason: 'Unsupported critical PNG chunk.' };
    }
    if (safeTypes.has(type)) {
      safeChunks.push(bytes.slice(pos, pos + totalChunk));
    }
    pos += totalChunk;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend || !sawIdat) {
    return { ok: false, reason: 'PNG image missing required image data or IEND terminator.' };
  }
  if (pos !== bytes.length) {
    return { ok: false, reason: 'Rejected PNG containing trailing data after IEND.' };
  }

  let totalLen = 0;
  for (const c of safeChunks) totalLen += c.length;
  const cleaned = new Uint8Array(totalLen);
  let off = 0;
  for (const c of safeChunks) {
    cleaned.set(c, off);
    off += c.length;
  }
  return { ok: true, width, height, cleaned };
}

function parseGifDimensions(bytes: Uint8Array): { ok: true; width: number; height: number } | { ok: false; reason: string } {
  if (bytes.length < 14) return { ok: false, reason: 'Corrupted GIF header.' };
  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  // GIF trailer must be the final byte; reject appended payloads.
  if (bytes[bytes.length - 1] !== 0x3b) {
    return { ok: false, reason: 'Invalid GIF trailer.' };
  }
  return { ok: true, width, height };
}

function parseWebpDimensions(bytes: Uint8Array): { ok: true; width: number; height: number } | { ok: false; reason: string } {
  if (bytes.length < 30) return { ok: false, reason: 'Corrupted WebP image.' };
  const riffSize = (bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24)) >>> 0;
  if (riffSize + 8 !== bytes.length) {
    return { ok: false, reason: 'Invalid WebP RIFF container size.' };
  }
  const chunkType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (chunkType === 'VP8 ' && bytes.length >= 30) {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      return { ok: false, reason: 'Invalid WebP VP8 keyframe signature.' };
    }
    const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
    const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    return { ok: true, width, height };
  }
  if (chunkType === 'VP8L' && bytes.length >= 25) {
    if (bytes[20] !== 0x2f) {
      return { ok: false, reason: 'Invalid WebP VP8L signature.' };
    }
    const b0 = bytes[21];
    const b1 = bytes[22];
    const b2 = bytes[23];
    const b3 = bytes[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { ok: true, width, height };
  }
  if (chunkType === 'VP8X' && bytes.length >= 30) {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    return { ok: true, width, height };
  }
  return { ok: false, reason: 'Unsupported or malformed WebP bitstream.' };
}

function parseJpegDimensionsAndStripMetadata(
  bytes: Uint8Array
): { ok: true; width: number; height: number; cleaned: Uint8Array } | { ok: false; reason: string } {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { ok: false, reason: 'Invalid JPEG SOI marker.' };
  }
  let pos = 2;
  let width = 0;
  let height = 0;
  let sosOffset = -1;
  const keptSegments: Uint8Array[] = [bytes.slice(0, 2)];

  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) {
      return { ok: false, reason: 'Malformed JPEG marker stream.' };
    }
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];

    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      keptSegments.push(new Uint8Array([0xff, marker]));
      continue;
    }
    if (marker === 0xd9) {
      keptSegments.push(new Uint8Array([0xff, 0xd9]));
      break;
    }
    if (pos + 2 > bytes.length) {
      return { ok: false, reason: 'Truncated JPEG segment length.' };
    }
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) {
      return { ok: false, reason: 'Invalid JPEG segment bounds.' };
    }

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      if (segLen < 7) return { ok: false, reason: 'Corrupted JPEG frame header.' };
      height = (bytes[pos + 3] << 8) | bytes[pos + 4];
      width = (bytes[pos + 5] << 8) | bytes[pos + 6];
    }

    if (marker === 0xda) {
      sosOffset = pos - 2;
      break;
    }

    // Strip APP1 (EXIF/XMP/GPS) & COM comments to neutralize embedded metadata/scripts
    const stripMarker = marker === 0xe1 || marker === 0xfe;
    if (!stripMarker) {
      const segBytes = new Uint8Array(2 + segLen);
      segBytes[0] = 0xff;
      segBytes[1] = marker;
      segBytes.set(bytes.slice(pos, pos + segLen), 2);
      keptSegments.push(segBytes);
    }
    pos += segLen;
  }

  if (sosOffset === -1 || width <= 0 || height <= 0) {
    return { ok: false, reason: 'JPEG image is missing frame dimensions or scan data.' };
  }

  // Locate final EOI (FF D9) in entropy-coded scan stream
  let eoiEnd = -1;
  for (let i = bytes.length - 2; i >= sosOffset; i--) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
      eoiEnd = i + 2;
      break;
    }
  }
  if (eoiEnd === -1) {
    return { ok: false, reason: 'JPEG image is missing valid EOI terminator.' };
  }
  if (bytes.length !== eoiEnd) {
    return { ok: false, reason: 'Rejected JPEG containing trailing payload after EOI.' };
  }

  const scanSlice = bytes.slice(sosOffset, eoiEnd);
  let total = scanSlice.length;
  for (const seg of keptSegments) total += seg.length;
  const cleaned = new Uint8Array(total);
  let outOff = 0;
  for (const seg of keptSegments) {
    cleaned.set(seg, outOff);
    outOff += seg.length;
  }
  cleaned.set(scanSlice, outOff);
  return { ok: true, width, height, cleaned };
}

function scanUploadedImageBytes(
  bytes: Uint8Array,
  declaredSubtype?: string
):
  | {
      ok: true;
      ext: 'jpg' | 'png' | 'webp' | 'gif';
      contentType: string;
      width: number;
      height: number;
      sanitizedBytes: Uint8Array;
    }
  | { ok: false; reason: string } {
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

  if (declaredSubtype) {
    const normSub = declaredSubtype.toLowerCase();
    const expectedMatch =
      (detected.ext === 'jpg' && (normSub === 'jpeg' || normSub === 'jpg')) ||
      detected.ext === normSub;
    if (!expectedMatch) {
      return { ok: false, reason: 'Declared MIME type does not match image binary signature.' };
    }
  }

  const probe = new TextDecoder('latin1').decode(bytes).toLowerCase();
  for (const sig of BLOCKED_PAYLOAD_PATTERNS) {
    if (probe.includes(sig)) {
      return { ok: false, reason: 'Blocked embedded markup or script payload inside image file.' };
    }
  }

  let width = 0;
  let height = 0;
  let sanitizedBytes = bytes;

  if (detected.ext === 'png') {
    const parsed = parsePngDimensionsAndClean(bytes);
    if (!parsed.ok) return parsed;
    width = parsed.width;
    height = parsed.height;
    sanitizedBytes = parsed.cleaned;
  } else if (detected.ext === 'jpg') {
    const parsed = parseJpegDimensionsAndStripMetadata(bytes);
    if (!parsed.ok) return parsed;
    width = parsed.width;
    height = parsed.height;
    sanitizedBytes = parsed.cleaned;
  } else if (detected.ext === 'webp') {
    const parsed = parseWebpDimensions(bytes);
    if (!parsed.ok) return parsed;
    width = parsed.width;
    height = parsed.height;
  } else if (detected.ext === 'gif') {
    const parsed = parseGifDimensions(bytes);
    if (!parsed.ok) return parsed;
    width = parsed.width;
    height = parsed.height;
  }

  if (
    width < MIN_IMAGE_DIM ||
    height < MIN_IMAGE_DIM ||
    width > MAX_IMAGE_DIM ||
    height > MAX_IMAGE_DIM ||
    width * height > MAX_IMAGE_PIXELS
  ) {
    return {
      ok: false,
      reason: `Image dimensions (${width}x${height}) are outside allowed bounds (${MIN_IMAGE_DIM}px to ${MAX_IMAGE_DIM}px).`,
    };
  }

  return { ok: true, ...detected, width, height, sanitizedBytes };
}

async function reencodeWithCloudflareImagesIfAvailable(
  bytes: Uint8Array,
  contentType: string,
  env: AccountWorkerEnv
): Promise<{ bytes: Uint8Array; contentType: string }> {
  try {
    if (env.IMAGES && typeof env.IMAGES.input === 'function' && contentType !== 'image/gif') {
      const transformed = await env.IMAGES.input(bytes).output({ format: contentType, quality: 88 });
      const res = transformed.response();
      if (res.ok) {
        const outBuf = new Uint8Array(await res.arrayBuffer());
        if (outBuf.byteLength >= 24 && outBuf.byteLength <= MAX_UPLOAD_IMAGE_BYTES) {
          return { bytes: outBuf, contentType: res.headers.get('content-type') || contentType };
        }
      }
    }
  } catch {
    // Fallback gracefully to metadata-stripped verified binary buffer when Cloudflare Images is not bound
  }
  return { bytes, contentType };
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
  const cleanUid = ownerUid.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 128);
  if (!cleanUid) {
    return { url: '', key: '', error: 'Valid authenticated UID required for private file storage.' };
  }

  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { url: '', key: '', error: 'Only valid base64-encoded raster image data URIs are supported.' };
  }
  const declaredSubtype = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(declaredSubtype)) {
    return { url: '', key: '', error: 'Unsupported image format. Only JPG, PNG, WebP, or GIF photos are allowed.' };
  }

  const cleanB64 = match[2].replace(/\s+/g, '');
  if (cleanB64.length > Math.ceil((MAX_UPLOAD_IMAGE_BYTES * 4) / 3) + 16) {
    return { url: '', key: '', error: 'Uploaded image exceeds 4MB standardized size limit.' };
  }
  const bytes = decodeBase64Bytes(cleanB64);
  if (!bytes) {
    return { url: '', key: '', error: 'Invalid base64 image encoding.' };
  }
  const scan = scanUploadedImageBytes(bytes, declaredSubtype);
  if (!scan.ok) {
    return { url: '', key: '', error: scan.reason };
  }

  const finalPayload = await reencodeWithCloudflareImagesIfAvailable(scan.sanitizedBytes, scan.contentType, env);
  const hash = (await sha256Hex(finalPayload.bytes)).slice(0, 20);
  const key = `${kind === 'kyc' ? 'kyc' : 'avatars'}/${cleanUid}/${kind}_${hash}.${scan.ext}`;
  await bucket.put(key, finalPayload.bytes, {
    httpMetadata: {
      contentType: finalPayload.contentType,
      cacheControl: 'private, no-store, max-age=0',
    },
    customMetadata: {
      ownerUid: cleanUid,
      kind,
      dimensions: `${scan.width}x${scan.height}`,
      uploadedAt: nowIso(),
    },
  });
  const base = origin.replace(/\/+$/, '');
  return {
    key,
    url: `${base}/api/uploads?key=${encodeURIComponent(key)}`,
  };
}

async function resolveValidatedAvatarInput(
  rawAvatar: string,
  auth: VerifiedFirebaseToken,
  existingUser: Record<string, any> | null,
  env: AccountWorkerEnv,
  origin: string,
  bucket: WorkerR2Bucket | undefined
): Promise<{ ok: true; avatarUrl: string; avatarR2Key: string } | { ok: false; status: number; error: string }> {
  const trimmed = rawAvatar.trim();
  if (!trimmed) {
    return {
      ok: true,
      avatarUrl: existingUser?.avatarUrl || '',
      avatarR2Key: existingUser?.avatarR2Key || '',
    };
  }
  if (trimmed.startsWith('data:')) {
    const up = await uploadPrivateFileToR2(trimmed, 'avatar', env, origin, auth.uid);
    if (up.error) return { ok: false, status: 400, error: up.error };
    return { ok: true, avatarUrl: up.url, avatarR2Key: up.key };
  }

  const r2Key = extractPrivateR2KeyFromUrl(trimmed);
  if (r2Key) {
    if (r2Key.startsWith('kyc/')) {
      return { ok: false, status: 400, error: 'National ID KYC documents cannot be used as profile avatars.' };
    }
    const r2OwnerUid = r2Key.split('/')[1] || '';
    if (!isOwnerOfRecord(auth, existingUser, r2OwnerUid)) {
      return { ok: false, status: 403, error: 'Access denied: avatar file belongs to another account.' };
    }
    const exists = await verifyR2ObjectExists(bucket, r2Key);
    if (!exists) {
      return { ok: false, status: 400, error: 'Referenced private avatar file does not exist in R2.' };
    }
    const base = origin.replace(/\/+$/, '');
    return {
      ok: true,
      avatarUrl: `${base}/api/uploads?key=${encodeURIComponent(r2Key)}`,
      avatarR2Key: r2Key,
    };
  }

  if (
    (auth.picture && trimmed === auth.picture) ||
    (existingUser?.avatarUrl && trimmed === existingUser.avatarUrl) ||
    isAllowedGoogleAvatarHost(trimmed)
  ) {
    if (!trimmed.startsWith('https://')) {
      return { ok: false, status: 400, error: 'Avatar URL must use HTTPS.' };
    }
    return {
      ok: true,
      avatarUrl: trimmed.slice(0, 500),
      avatarR2Key: '',
    };
  }

  return {
    ok: false,
    status: 400,
    error: 'Invalid avatar URL. Upload a valid photo or use your Google profile photo.',
  };
}

async function resolveAuthenticatedCaller(
  request: Request,
  usersDb: WorkerD1Database | undefined,
  env: AccountWorkerEnv
): Promise<{
  auth: VerifiedFirebaseToken | null;
  rawUser: Record<string, any> | null;
  callerUser: Record<string, any> | null;
  callerIsAdmin: boolean;
  revokedError?: string;
  unavailableError?: string;
  domainError?: string;
}> {
  const auth = await verifyFirebaseRequestToken(request, env);
  if (!auth) {
    return { auth: null, rawUser: null, callerUser: null, callerIsAdmin: false };
  }
  if (!isAllowedGmailEmail(auth.email)) {
    return {
      auth: null,
      rawUser: null,
      callerUser: null,
      callerIsAdmin: false,
      domainError: GMAIL_ONLY_ERROR,
    };
  }

  const upstream = await checkUpstreamFirebaseRevocation(auth, env);
  if (!upstream.ok) {
    return {
      auth: null,
      rawUser: null,
      callerUser: null,
      callerIsAdmin: false,
      ...(upstream.unavailable
        ? { unavailableError: upstream.reason || 'Session security verification is temporarily unavailable.' }
        : { revokedError: upstream.reason || 'Session revoked. Please sign in again.' }),
    };
  }

  const rawUser = usersDb ? await findRawUserForAuth(usersDb, auth) : null;
  if (isTokenRevokedForDbUser(auth, rawUser)) {
    return {
      auth: null,
      rawUser: null,
      callerUser: null,
      callerIsAdmin: false,
      revokedError: 'Your session was revoked. Please sign in again.',
    };
  }

  const callerUser = rawUser ? sanitizeUserRecord(rawUser, { adminAllowlistEnv: env }) : null;
  const callerIsAdmin = isCallerAdmin(auth, rawUser, env);
  return { auth, rawUser, callerUser, callerIsAdmin };
}

async function handlePrivateUploads(
  request: Request,
  url: URL,
  env: AccountWorkerEnv
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request, 'GET, POST, DELETE, OPTIONS', env) });
  }

  const usersDb = resolvePrivateUsersD1(env);
  if (usersDb) await ensureUsersSchema(usersDb);

  const caller = await resolveAuthenticatedCaller(request, usersDb, env);
  if (!caller.auth) {
    return jsonResponse(
      request,
      {
        success: false,
        code: caller.domainError
          ? 'GMAIL_ONLY_REQUIRED'
          : caller.unavailableError
            ? 'AUTH_VERIFICATION_UNAVAILABLE'
            : caller.revokedError
              ? 'TOKEN_REVOKED'
              : 'AUTH_REQUIRED',
        error:
          caller.domainError ||
          caller.unavailableError ||
          caller.revokedError ||
          'Authentication required to access private user files.',
      },
      caller.domainError ? 403 : caller.unavailableError ? 503 : 401,
      'GET, POST, DELETE, OPTIONS',
      undefined,
      env
    );
  }
  const auth = caller.auth;
  const bucket = resolvePrivateFilesR2(env);
  const callerIsAdmin = caller.callerIsAdmin;

  if (request.method === 'GET') {
    const key = String(url.searchParams.get('key') || '').trim();
    if (!key) {
      return jsonResponse(
        request,
        {
          success: true,
          service: 'kumpi-account-files',
          configured: Boolean(bucket),
        },
        200,
        'GET, POST, DELETE, OPTIONS',
        undefined,
        env
      );
    }
    if (!isSafePrivateKey(key)) {
      return jsonResponse(request, { success: false, error: 'Invalid private user file key.' }, 400, 'GET, OPTIONS', undefined, env);
    }

    const ownerUid = key.split('/')[1] || '';
    if (!callerIsAdmin && !isOwnerOfRecord(auth, caller.callerUser, ownerUid)) {
      return jsonResponse(
        request,
        { success: false, error: 'Access denied. Only the account owner or administrator can view this private file.' },
        403,
        'GET, OPTIONS',
        undefined,
        env
      );
    }
    if (!bucket) {
      return jsonResponse(request, { success: false, error: 'Private R2 bucket not configured.' }, 503, 'GET, OPTIONS', undefined, env);
    }
    const obj = await bucket.get(key);
    if (!obj) {
      return jsonResponse(request, { success: false, error: 'Private file not found in R2.' }, 404, 'GET, OPTIONS', undefined, env);
    }

    return new Response(obj.body, {
      status: 200,
      headers: {
        ...buildPrivateCorsHeaders(request, 'GET, OPTIONS', env),
        'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  }

  if (request.method === 'POST') {
    const ip = getClientIp(request);
    const rlUid = await enforceRateLimit(usersDb, `upload:uid:${auth.uid}`, 20, 600);
    if (!rlUid.allowed) {
      return jsonResponse(
        request,
        { success: false, code: 'RATE_LIMITED', error: 'Too many file uploads. Please wait a few minutes.' },
        429,
        'POST, OPTIONS',
        { 'Retry-After': String(rlUid.retryAfterSec) },
        env
      );
    }
    const rlIp = await enforceRateLimit(usersDb, `upload:ip:${ip}`, 40, 600);
    if (!rlIp.allowed) {
      return jsonResponse(
        request,
        { success: false, code: 'RATE_LIMITED', error: 'Upload rate limit exceeded for this network.' },
        429,
        'POST, OPTIONS',
        { 'Retry-After': String(rlIp.retryAfterSec) },
        env
      );
    }

    const parsed = await readJsonBodyWithLimit(request, MAX_UPLOAD_BODY_BYTES, env);
    if (parsed.errorResponse) return parsed.errorResponse;
    const body = parsed.body || {};

    const { images, prefix } = body;
    if (!Array.isArray(images) || images.length === 0) {
      return jsonResponse(request, { success: false, error: 'images array is required.' }, 400, 'POST, OPTIONS', undefined, env);
    }
    if (images.length > 2) {
      return jsonResponse(request, { success: false, error: 'Only private identity or profile photos can be uploaded here.' }, 400, 'POST, OPTIONS', undefined, env);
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
        403,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    const urls: string[] = [];
    for (const img of images) {
      if (typeof img !== 'string' || !img.trim()) {
        return jsonResponse(request, { success: false, error: 'Empty image entry is not allowed.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (!img.trim().startsWith('data:image/')) {
        return jsonResponse(
          request,
          {
            success: false,
            error: 'External URLs and raw strings are rejected. Upload an encoded image file.',
          },
          400,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      const up = await uploadPrivateFileToR2(img.trim(), isKyc ? 'kyc' : 'avatar', env, url.origin, auth.uid);
      if (up.error) {
        return jsonResponse(request, { success: false, error: up.error }, 400, 'POST, OPTIONS', undefined, env);
      }
      urls.push(up.url);
    }

    if (urls.length === 0) {
      return jsonResponse(request, { success: false, error: 'At least one valid image upload is required.' }, 400, 'POST, OPTIONS', undefined, env);
    }

    return jsonResponse(
      request,
      {
        success: true,
        scanned: true,
        privateBucket: 'usersprivatefileskumpimarketuganda',
        urls,
        provider: 'cloudflare_r2',
      },
      200,
      'POST, OPTIONS',
      undefined,
      env
    );
  }

  if (request.method === 'DELETE') {
    if (!bucket) {
      return jsonResponse(request, { success: false, deleted: 0, error: 'Private R2 bucket not configured.' }, 503, 'DELETE, OPTIONS', undefined, env);
    }
    const parsed = await readJsonBodyWithLimit(request, MAX_ACCOUNT_JSON_BODY_BYTES, env);
    if (parsed.errorResponse) return parsed.errorResponse;
    const body = parsed.body || {};

    const rawCandidates: string[] = [];
    const qKey = url.searchParams.get('key');
    if (qKey !== null) {
      const k = extractPrivateR2KeyFromUrl(qKey) || (isSafePrivateKey(qKey.trim()) ? qKey.trim() : null);
      if (!k) return jsonResponse(request, { success: false, error: 'Invalid private object key.' }, 400, 'DELETE, OPTIONS', undefined, env);
      rawCandidates.push(k);
    }
    if (typeof body.key === 'string' && body.key.trim()) {
      const k = extractPrivateR2KeyFromUrl(body.key) || (isSafePrivateKey(body.key.trim()) ? body.key.trim() : null);
      if (!k) return jsonResponse(request, { success: false, error: 'Invalid private object key.' }, 400, 'DELETE, OPTIONS', undefined, env);
      rawCandidates.push(k);
    }
    if (Array.isArray(body.urls)) {
      if (body.urls.length > 10) {
        return jsonResponse(request, { success: false, error: 'Maximum 10 keys per deletion request.' }, 400, 'DELETE, OPTIONS', undefined, env);
      }
      for (const u of body.urls) {
        const k = extractPrivateR2KeyFromUrl(String(u || ''));
        if (!k) return jsonResponse(request, { success: false, error: 'Invalid private object URL.' }, 400, 'DELETE, OPTIONS', undefined, env);
        rawCandidates.push(k);
      }
    }

    const uniqueKeys = Array.from(new Set(rawCandidates)).slice(0, 10);
    if (uniqueKeys.length === 0) {
      return jsonResponse(request, { success: false, deleted: 0, error: 'At least one valid object key or URL is required.' }, 400, 'DELETE, OPTIONS', undefined, env);
    }

    // Strict ownership & KYC deletion enforcement: reject unauthorized targets with 403
    if (!callerIsAdmin) {
      for (const k of uniqueKeys) {
        if (k.startsWith('kyc/')) {
          return jsonResponse(
            request,
            { success: false, deleted: 0, error: 'Only authorized administrators can delete private KYC documents.' },
            403,
            'DELETE, OPTIONS',
            undefined,
            env
          );
        }
        if (!k.startsWith(`avatars/${auth.uid}/`)) {
          return jsonResponse(
            request,
            { success: false, deleted: 0, error: 'Access denied. You can only delete your own avatar files.' },
            403,
            'DELETE, OPTIONS',
            undefined,
            env
          );
        }
      }
    }

    await bucket.delete(uniqueKeys);
    return jsonResponse(request, { success: true, deleted: uniqueKeys.length }, 200, 'DELETE, OPTIONS', undefined, env);
  }

  return jsonResponse(request, { success: false, error: 'Method not allowed' }, 405, 'GET, POST, DELETE, OPTIONS', undefined, env);
}

async function handlePrivateAccountApi(
  request: Request,
  url: URL,
  env: AccountWorkerEnv
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request, 'GET, POST, OPTIONS', env) });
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
      503,
      'GET, POST, OPTIONS',
      undefined,
      env
    );
  }
  await ensureUsersSchema(usersDb);

  const bucket = resolvePrivateFilesR2(env);
  const ip = getClientIp(request);

  const generalRl = await enforceRateLimit(usersDb, `api:ip:${ip}`, 120, 60);
  if (!generalRl.allowed) {
    return jsonResponse(
      request,
      { success: false, code: 'RATE_LIMITED', error: 'Too many requests. Please slow down.' },
      429,
      'GET, POST, OPTIONS',
      { 'Retry-After': String(generalRl.retryAfterSec) },
      env
    );
  }

  const caller = await resolveAuthenticatedCaller(request, usersDb, env);
  const auth = caller.auth;
  const rawCallerUser = caller.rawUser;
  const callerUser = caller.callerUser;
  const callerIsAdmin = caller.callerIsAdmin;

  const action = String(url.searchParams.get('action') || '').trim().toLowerCase();

  if (request.method === 'GET') {
    if (!auth) {
      return jsonResponse(
        request,
        {
          success: false,
          code: caller.domainError
            ? 'GMAIL_ONLY_REQUIRED'
            : caller.unavailableError
              ? 'AUTH_VERIFICATION_UNAVAILABLE'
              : caller.revokedError
                ? 'TOKEN_REVOKED'
                : 'AUTH_REQUIRED',
          error:
            caller.domainError ||
            caller.unavailableError ||
            caller.revokedError ||
            'Authentication required. Private account information can only be viewed by the account owner or administrator.',
        },
        caller.domainError ? 403 : caller.unavailableError ? 503 : 401,
        'GET, OPTIONS',
        undefined,
        env
      );
    }

    if (action === 'worker-tasks') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!callerIsAdmin && (!existing || existing.role !== 'worker' || existing.accountStatus === 'suspended' || existing.accountStatus === 'banned')) {
        return jsonResponse(request, { success: false, error: 'Worker access is not enabled for this account.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const workerPinSessionUntil = existing ? Date.parse(String(existing.workerPinVerifiedUntil || '')) : 0;
      if (!callerIsAdmin && (!Number.isFinite(workerPinSessionUntil) || workerPinSessionUntil <= Date.now())) {
        return jsonResponse(request, { success: false, code: 'WORKER_PIN_REQUIRED', error: 'Verify your Worker PIN to view assigned tasks.' }, 409, 'GET, OPTIONS', undefined, env);
      }
      const q = callerIsAdmin
        ? await usersDb.prepare(`SELECT raw_json FROM worker_tasks ORDER BY updated_at DESC LIMIT 500`).all<{raw_json:string}>()
        : await usersDb.prepare(`SELECT raw_json FROM worker_tasks WHERE worker_user_id = ? ORDER BY updated_at DESC LIMIT 200`).bind(existing.id).all<{raw_json:string}>();
      const tasks = (q.results || []).map((row) => { try { return JSON.parse(row.raw_json); } catch { return null; } }).filter(Boolean);
      return jsonResponse(request, { success: true, tasks }, 200, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'user') {
      const reqId = String(url.searchParams.get('id') || '').trim();
      const reqEmail = String(url.searchParams.get('email') || '').trim().toLowerCase();

      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && (!callerUser || callerUser.id !== reqId)) {
          return jsonResponse(request, { success: false, error: 'Access denied to another user account.' }, 403, 'GET, OPTIONS', undefined, env);
        }
        if (reqEmail && (!auth.emailVerified || !auth.email || reqEmail !== auth.email.toLowerCase())) {
          return jsonResponse(request, { success: false, error: 'Access denied to another user account.' }, 403, 'GET, OPTIONS', undefined, env);
        }
      }

      const foundRaw = await findRawUserForAuth(
        usersDb,
        auth,
        callerIsAdmin ? reqId || auth.uid : callerUser?.id || auth.uid,
        callerIsAdmin ? reqEmail || undefined : auth.emailVerified ? auth.email : undefined,
        callerIsAdmin
      );
      const found = foundRaw ? sanitizeUserRecord(foundRaw, { adminAllowlistEnv: env }) : null;
      if (found && isAllowlistedAdminEmail(found.email, env)) {
        found.role = 'admin';
      }
      return jsonResponse(request, { success: Boolean(found), configured: true, user: found }, found ? 200 : 404, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'users') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const adminRl = await enforceRateLimit(usersDb, `admin-users:${auth.uid}`, 30, 60);
      if (!adminRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Administrator directory query limit reached.' },
          429,
          'GET, OPTIONS',
          { 'Retry-After': String(adminRl.retryAfterSec) },
          env
        );
      }
      const rawLimit = Number(url.searchParams.get('limit') || 200);
      const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(500, Math.floor(rawLimit))) : 200;
      const rawOffset = Number(url.searchParams.get('offset') || 0);
      const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;

      const qRes = await usersDb
        .prepare(`SELECT raw_json FROM users ORDER BY updated_at DESC LIMIT ? OFFSET ?`)
        .bind(limit, offset)
        .all<{ raw_json: string }>();
      const users: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const u = JSON.parse(row.raw_json);
          if (u?.id) users.push(sanitizeUserRecord(u, { adminAllowlistEnv: env }));
        } catch {}
      }
      return jsonResponse(request, { success: true, configured: true, users }, 200, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'phone-change-requests') {
      const wantsAll = url.searchParams.get('all') === '1';
      if (wantsAll && !callerIsAdmin) return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      const q = wantsAll
        ? await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE type = 'phone_change' ORDER BY created_at DESC LIMIT 500`).all<{ raw_json: string }>()
        : await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE type = 'phone_change' AND (user_id = ? OR user_id = ?) ORDER BY created_at DESC LIMIT 100`).bind(callerUser?.id || auth.uid, auth.uid).all<{ raw_json: string }>();
      const requests = (q.results || []).map((r) => { try { return JSON.parse(r.raw_json); } catch { return null; } }).filter(Boolean);
      return jsonResponse(request, { success: true, requests }, 200, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'my-suggestions') {
      const targetId = callerUser?.id || auth.uid;
      const qRes = callerIsAdmin
        ? await usersDb.prepare(`SELECT raw_json FROM user_suggestions ORDER BY created_at DESC LIMIT 300`).all<{ raw_json: string }>()
        : await usersDb.prepare(`SELECT raw_json FROM user_suggestions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`).bind(targetId).all<{ raw_json: string }>();
      const suggestions: Record<string, any>[] = [];
      for (const row of qRes.results || []) { try { const item = JSON.parse(row.raw_json); if (item?.id) suggestions.push(item); } catch {} }
      return jsonResponse(request, { success: true, configured: true, suggestions }, 200, 'GET, OPTIONS', undefined, env);
    }
    if (action === 'callback-requests') {
      const targetId = callerUser?.id || auth.uid;
      const qRes = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE type = 'callback_request' ORDER BY created_at DESC LIMIT 500`).all<{ raw_json: string }>();
      const requests: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const item = JSON.parse(row.raw_json);
          if (item?.id && (item.sellerId === targetId || item.buyerId === targetId)) requests.push(item);
        } catch {}
      }
      return jsonResponse(request, { success: true, configured: true, requests }, 200, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'privacy-requests') {
      const wantsAll = url.searchParams.get('all') === '1';
      if (wantsAll && !callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const targetId = callerUser?.id || auth.uid;
      const qRes = wantsAll
        ? await usersDb.prepare(`SELECT raw_json FROM privacy_requests ORDER BY created_at DESC LIMIT 500`).all<{ raw_json: string }>()
        : await usersDb
            .prepare(`SELECT raw_json FROM privacy_requests WHERE user_id = ? OR user_id = ? ORDER BY created_at DESC LIMIT 200`)
            .bind(targetId, auth.uid)
            .all<{ raw_json: string }>();
      const privacyRequests: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const item = JSON.parse(row.raw_json);
          if (item?.id && item.type !== 'callback_request') privacyRequests.push(item);
        } catch {}
      }
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          privacyRequests,
          requests: privacyRequests,
        },
        200,
        'GET, OPTIONS',
        undefined,
        env
      );
    }

    if (action === 'export-my-data') {
      const reqId = String(url.searchParams.get('id') || url.searchParams.get('userId') || '').trim();
      const wantsAll = url.searchParams.get('all') === '1';
      if (wantsAll || (reqId && reqId !== auth.uid && (!callerUser || callerUser.id !== reqId))) {
        return jsonResponse(
          request,
          { success: false, error: 'Data export is strictly restricted to your own authenticated account.' },
          403,
          'GET, OPTIONS',
          undefined,
          env
        );
      }

      const targetUid = callerUser?.id || auth.uid;
      const [userRaw, privRes] = await Promise.all([
        findRawUserForAuth(usersDb, auth),
        usersDb
          .prepare(`SELECT raw_json FROM privacy_requests WHERE user_id = ? OR user_id = ? ORDER BY created_at DESC LIMIT 200`)
          .bind(targetUid, auth.uid)
          .all<{ raw_json: string }>(),
      ]);
      const userRec = userRaw
        ? sanitizeUserRecord(userRaw, { maskNin: true, adminAllowlistEnv: env })
        : null;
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
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          ...exportPayload,
          data: exportPayload,
        },
        200,
        'GET, OPTIONS',
        undefined,
        env
      );
    }

    if (action === 'audit-logs') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const qRes = await usersDb
        .prepare(`SELECT raw_json FROM audit_logs ORDER BY timestamp DESC LIMIT 200`)
        .all<{ raw_json: string }>();
      const auditLogs: Record<string, any>[] = [];
      for (const row of qRes.results || []) {
        try {
          const log = JSON.parse(row.raw_json);
          if (log?.id) auditLogs.push(log);
        } catch {}
      }
      return jsonResponse(request, { success: true, configured: true, auditLogs }, 200, 'GET, OPTIONS', undefined, env);
    }

    if (action === 'admin-passcode-status') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const list = await readAdminPasscodesFromWorkerDb(usersDb);
      const activeCount = list.filter((p) => p.isActive).length;
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      const unlocked = await verifyAdminUnlockTokenWorker(request, auth, callerIsAdmin, hmacSecret);
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          hasPasscode: envPasscodeConfigured || list.length > 0,
          passcodeCount: list.length,
          activeCount,
          envPasscodeConfigured,
          unlocked,
        },
        200,
        'GET, OPTIONS',
        undefined,
        env
      );
    }

    if (action === 'admin-passcodes') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'GET, OPTIONS', undefined, env);
      }
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      const unlocked = await verifyAdminUnlockTokenWorker(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse(
          request,
          { success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel passcode verification required.' },
          403,
          'GET, OPTIONS',
          undefined,
          env
        );
      }
      const list = await readAdminPasscodesFromWorkerDb(usersDb);
      const safePasscodes = list.map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          passcodes: safePasscodes,
          envPasscodeConfigured,
        },
        200,
        'GET, OPTIONS',
        undefined,
        env
      );
    }

    return jsonResponse(
      request,
      {
        success: false,
        error: 'Private Account Worker only serves authenticated account endpoints.',
      },
      403,
      'GET, OPTIONS',
      undefined,
      env
    );
  }

  if (request.method === 'POST') {
    const isComplaintRoute = action === 'privacy-complaint';
    const maxBytes = isComplaintRoute ? MAX_PRIVACY_COMPLAINT_BODY_BYTES : MAX_ACCOUNT_JSON_BODY_BYTES;
    const parsed = await readJsonBodyWithLimit(request, maxBytes, env);
    if (parsed.errorResponse) return parsed.errorResponse;
    const body = parsed.body || {};

    const postAction = String(url.searchParams.get('action') || body.action || '').trim().toLowerCase();

    if (postAction === 'worker-set-pin' || postAction === 'worker-verify-pin') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing || existing.role !== 'worker' || existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') {
        return jsonResponse(request, { success: false, error: 'Worker access is not enabled for this account.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const pin = String(body.pin || '').trim();
      if (!/^\d{5,10}$/.test(pin)) return jsonResponse(request, { success: false, error: 'Your worker PIN must contain 5 to 10 digits.' }, 400, 'POST, OPTIONS', undefined, env);
      if (postAction === 'worker-set-pin') {
        if (existing.workerPinHash) return jsonResponse(request, { success: false, error: 'A Worker PIN is already set. Verify it to continue.' }, 409, 'POST, OPTIONS', undefined, env);
        if (pin !== String(body.confirmPin || '').trim()) return jsonResponse(request, { success: false, error: 'PIN confirmation does not match.' }, 400, 'POST, OPTIONS', undefined, env);
        const hashed = await hashAdminPasscodeWorker(pin);
        const updated = { ...existing, workerPinHash: hashed.passcodeHash, workerPinFailedAttempts: 0, workerPinLockedUntil: '', workerPinUpdatedAt: nowIso(), workerPinVerifiedUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString() };
        const ok = await runUserBatchMutations(usersDb, buildUserMutation(updated));
        return jsonResponse(request, { success: ok, hasWorkerPin: ok }, ok ? 200 : 502, 'POST, OPTIONS', undefined, env);
      }
      if (!existing.workerPinHash) return jsonResponse(request, { success: false, code: 'WORKER_PIN_NOT_SET', error: 'Create your Worker PIN first.' }, 409, 'POST, OPTIONS', undefined, env);
      const lockedMs = existing.workerPinLockedUntil ? Date.parse(String(existing.workerPinLockedUntil)) : 0;
      if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
        const waitSec = Math.ceil((lockedMs - Date.now()) / 1000);
        return jsonResponse(request, { success: false, error: `Worker PIN is locked. Try again in ${waitSec}s.` }, 429, 'POST, OPTIONS', { 'Retry-After': String(waitSec) }, env);
      }
      const rl = await enforceRateLimit(usersDb, `worker_pin:${auth.uid}`, 8, 300);
      if (!rl.allowed) return jsonResponse(request, { success: false, error: 'Too many PIN attempts. Try again later.' }, 429, 'POST, OPTIONS', { 'Retry-After': String(rl.retryAfterSec) }, env);
      const okPin = await verifyAdminPasscodeHashWorker(pin, String(existing.workerPinHash));
      if (!okPin) {
        const fails = Number(existing.workerPinFailedAttempts || 0) + 1;
        const lockedUntil = fails >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : '';
        await runUserBatchMutations(usersDb, buildUserMutation({ ...existing, workerPinFailedAttempts: fails, workerPinLockedUntil: lockedUntil }));
        return jsonResponse(request, { success: false, error: fails >= 5 ? 'Too many incorrect PINs. Locked for 15 minutes.' : 'Incorrect PIN.' }, fails >= 5 ? 429 : 400, 'POST, OPTIONS', undefined, env);
      }
      await runUserBatchMutations(usersDb, buildUserMutation({ ...existing, workerPinFailedAttempts: 0, workerPinLockedUntil: '', workerPinVerifiedUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString() }));
      return jsonResponse(request, { success: true, verified: true }, 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'admin-create-worker-task') {
      if (!callerIsAdmin) return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      const workerId = String(body.workerUserId || '').trim();
      const title = sanitizePlainTextInput(body.title || '', 140);
      const instructions = sanitizePlainTextInput(body.instructions || '', 4000);
      if (!workerId || !title || !instructions) return jsonResponse(request, { success: false, error: 'Choose a worker and provide a title and instructions.' }, 400, 'POST, OPTIONS', undefined, env);
      const workerRow = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(workerId).first<{raw_json:string}>();
      if (!workerRow?.raw_json) return jsonResponse(request, { success: false, error: 'Registered worker account not found.' }, 404, 'POST, OPTIONS', undefined, env);
      const worker = JSON.parse(workerRow.raw_json);
      if (worker.role !== 'worker') return jsonResponse(request, { success: false, error: 'Enable this registered account as a worker first.' }, 400, 'POST, OPTIONS', undefined, env);
      const now = nowIso();
      const task = { id: crypto.randomUUID(), workerUserId: workerId, workerName: worker.name || worker.email, workerEmail: worker.email, createdBy: auth.uid, title, instructions, dueAt: String(body.dueAt || '').slice(0, 40), status: 'not_started', comments: [], createdAt: now, updatedAt: now };
      const saved = await usersDb.prepare(`INSERT INTO worker_tasks (id, worker_user_id, created_by, status, created_at, updated_at, raw_json) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(task.id, workerId, auth.uid, task.status, now, now, JSON.stringify(task)).run();
      return jsonResponse(request, { success: saved.success !== false, task }, saved.success === false ? 502 : 201, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'worker-update-task') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing || existing.role !== 'worker' || existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') return jsonResponse(request, { success: false, error: 'Worker access is not enabled for this account.' }, 403, 'POST, OPTIONS', undefined, env);
      const workerPinSessionUntil = Date.parse(String(existing.workerPinVerifiedUntil || ''));
      if (!Number.isFinite(workerPinSessionUntil) || workerPinSessionUntil <= Date.now()) return jsonResponse(request, { success: false, code: 'WORKER_PIN_REQUIRED', error: 'Verify your Worker PIN again to update tasks.' }, 409, 'POST, OPTIONS', undefined, env);
      const taskId = String(body.taskId || '').trim();
      const row = await usersDb.prepare(`SELECT raw_json FROM worker_tasks WHERE id = ? LIMIT 1`).bind(taskId).first<{raw_json:string}>();
      if (!row?.raw_json) return jsonResponse(request, { success: false, error: 'Task not found.' }, 404, 'POST, OPTIONS', undefined, env);
      const task = JSON.parse(row.raw_json);
      if (task.workerUserId !== existing.id) return jsonResponse(request, { success: false, error: 'You cannot update another worker task.' }, 403, 'POST, OPTIONS', undefined, env);
      const status = String(body.status || task.status);
      if (!['not_started', 'in_progress', 'completed'].includes(status)) return jsonResponse(request, { success: false, error: 'Invalid task status.' }, 400, 'POST, OPTIONS', undefined, env);
      const comment = sanitizePlainTextInput(body.comment || '', 1000);
      const updated = { ...task, status, comments: comment ? [...(Array.isArray(task.comments) ? task.comments : []), { id: crypto.randomUUID(), text: comment, createdAt: nowIso(), author: existing.name || existing.email }] : (task.comments || []), updatedAt: nowIso() };
      const saved = await usersDb.prepare(`UPDATE worker_tasks SET status = ?, updated_at = ?, raw_json = ? WHERE id = ? AND worker_user_id = ?`).bind(status, updated.updatedAt, JSON.stringify(updated), taskId, existing.id).run();
      return jsonResponse(request, { success: saved.success !== false, task: updated }, saved.success === false ? 502 : 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'admin-delete-worker-task') {
      if (!callerIsAdmin) return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      const taskId = String(body.taskId || '').trim();
      const deleted = await usersDb.prepare(`DELETE FROM worker_tasks WHERE id = ?`).bind(taskId).run();
      return jsonResponse(request, { success: deleted.success !== false }, deleted.success === false ? 502 : 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'create-suggestion') {
      if (!auth) return jsonResponse(request, { success: false, error: 'Please sign in to submit a suggestion.' }, 401, 'POST, OPTIONS', undefined, env);
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) return jsonResponse(request, { success: false, error: 'Complete your account registration before submitting a suggestion.' }, 403, 'POST, OPTIONS', undefined, env);
      if (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') return jsonResponse(request, { success: false, error: 'Restricted accounts cannot submit suggestions.' }, 403, 'POST, OPTIONS', undefined, env);
      const rl = await enforceRateLimit(usersDb, 'suggestion:' + auth.uid, 3, 1800);
      if (!rl.allowed) return jsonResponse(request, { success: false, code: 'RATE_LIMITED', error: 'You have submitted several suggestions recently. Please try again later.' }, 429, 'POST, OPTIONS', { 'Retry-After': String(rl.retryAfterSec) }, env);
      const category = String(body.category || '').trim();
      if (!['new_feature', 'improvement', 'bug_report', 'other'].includes(category)) return jsonResponse(request, { success: false, error: 'Choose a valid suggestion category.' }, 400, 'POST, OPTIONS', undefined, env);
      const title = sanitizePlainTextInput(body.title, 120);
      const description = sanitizePlainTextInput(body.description, 2000);
      if (title.length < 4 || description.length < 15) return jsonResponse(request, { success: false, error: 'Enter a title of at least 4 characters and details of at least 15 characters.' }, 400, 'POST, OPTIONS', undefined, env);
      if (containsDangerousMarkup(String(body.title || '') + ' ' + String(body.description || ''))) return jsonResponse(request, { success: false, error: 'Invalid markup content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      const now = nowIso();
      const suggestion = { id: 'sug_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), userId: String(existing.id || auth.uid), userName: sanitizePlainTextInput(existing.name || auth.name || 'Kumpi Market user', 120), category, title, description, status: 'under_review', createdAt: now, updatedAt: now };
      const saved = await usersDb.prepare(`INSERT INTO user_suggestions (id, user_id, status, created_at, updated_at, raw_json) VALUES (?, ?, ?, ?, ?, ?)`).bind(suggestion.id, suggestion.userId, suggestion.status, now, now, JSON.stringify(suggestion)).run();
      if (saved.success === false) return jsonResponse(request, { success: false, error: 'We could not save your suggestion. Please try again.' }, 502, 'POST, OPTIONS', undefined, env);
      return jsonResponse(request, { success: true, configured: true, suggestion }, 201, 'POST, OPTIONS', undefined, env);
    }
    if (postAction === 'create-callback-request') {
      if (!auth || !callerUser) return jsonResponse(request, { success: false, error: 'Please sign in before requesting a callback.' }, 401, 'POST, OPTIONS', undefined, env);
      if (callerUser.accountStatus === 'suspended' || callerUser.accountStatus === 'banned') return jsonResponse(request, { success: false, error: 'Restricted accounts cannot request callbacks.' }, 403, 'POST, OPTIONS', undefined, env);
      const sellerId = String(body.sellerId || '').trim().slice(0, 160);
      const listingId = String(body.listingId || '').trim().slice(0, 160);
      const listingTitle = sanitizePlainTextInput(body.listingTitle || 'Marketplace listing', 160);
      const buyerName = sanitizePlainTextInput(callerUser.name || auth.name || 'Kumpi Market user', 120);
      const buyerPhone = String(body.buyerPhone || callerUser.phone || '').replace(/[^0-9+]/g, '').slice(0, 24);
      const message = sanitizePlainTextInput(body.message || '', 600);
      const buyerId = String(callerUser.id || auth.uid);
      if (!sellerId || !listingId || sellerId === buyerId) return jsonResponse(request, { success: false, error: 'A valid seller and product are required.' }, 400, 'POST, OPTIONS', undefined, env);
      if (buyerPhone.replace(/\D/g, '').length < 9) return jsonResponse(request, { success: false, error: 'Enter a valid phone number so the seller can call you.' }, 400, 'POST, OPTIONS', undefined, env);
      if (containsDangerousMarkup(listingTitle + message + buyerName)) return jsonResponse(request, { success: false, error: 'Invalid content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      const rl = await enforceRateLimit(usersDb, 'callback:' + buyerId, 5, 3600);
      if (!rl.allowed) return jsonResponse(request, { success: false, error: 'You have made several callback requests recently. Please try again later.' }, 429, 'POST, OPTIONS', { 'Retry-After': String(rl.retryAfterSec) }, env);
      const now = nowIso();
      const rec = { id: 'cb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8), type: 'callback_request', buyerId, buyerName, buyerPhone, sellerId, listingId, listingTitle, message, status: 'pending', createdAt: now, updatedAt: now };
      const ok = await runUserBatchMutations(usersDb, buildPrivacyRequestMutation({ ...rec, userId: sellerId, email: auth.email || '' }));
      return jsonResponse(request, { success: Boolean(ok), configured: true, persisted: Boolean(ok), request: rec }, ok ? 201 : 502, 'POST, OPTIONS', undefined, env);
    }
    if (postAction === 'update-callback-request') {
      if (!auth || !callerUser) return jsonResponse(request, { success: false, error: 'Authentication required.' }, 401, 'POST, OPTIONS', undefined, env);
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['contacted', 'completed'].includes(status)) return jsonResponse(request, { success: false, error: 'A valid request and status are required.' }, 400, 'POST, OPTIONS', undefined, env);
      const row = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE id = ? AND type = 'callback_request' LIMIT 1`).bind(id).first<{ raw_json: string }>();
      let rec: Record<string, any> | null = null;
      try { rec = row?.raw_json ? JSON.parse(row.raw_json) : null; } catch {}
      if (!rec || rec.sellerId !== String(callerUser.id || auth.uid)) return jsonResponse(request, { success: false, error: 'Only the seller can update this callback request.' }, 403, 'POST, OPTIONS', undefined, env);
      const updated = { ...rec, status, updatedAt: nowIso() };
      const ok = await runUserBatchMutations(usersDb, buildPrivacyRequestMutation({ ...updated, userId: rec.sellerId, email: auth.email || '' }));
      return jsonResponse(request, { success: Boolean(ok), request: updated }, ok ? 200 : 502, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'privacy-complaint') {
      const rlIp = await enforceRateLimit(usersDb, `complaint:ip:${ip}`, 5, 600);
      if (!rlIp.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Too many submissions. Please try again later.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(rlIp.retryAfterSec) },
          env
        );
      }
      if (auth) {
        const rlUid = await enforceRateLimit(usersDb, `complaint:uid:${auth.uid}`, 5, 600);
        if (!rlUid.allowed) {
          return jsonResponse(
            request,
            { success: false, code: 'RATE_LIMITED', error: 'Too many submissions from your account. Please wait.' },
            429,
            'POST, OPTIONS',
            { 'Retry-After': String(rlUid.retryAfterSec) },
            env
          );
        }
      }

      const rawType = String(body.type || '').toLowerCase();
      const reqType = ['account_deletion', 'deletion', 'data_request', 'privacy', 'complaint', 'contact'].includes(rawType)
        ? rawType
        : 'complaint';
      const subject = String(body.subject || '').trim().slice(0, 160);
      const message = String(body.message || '').trim().slice(0, 2000);
      const contactEmail = (auth?.email || String(body.email || callerUser?.email || '')).trim().toLowerCase().slice(0, 150);
      const contactName = String(body.name || callerUser?.name || auth?.name || 'Member').trim().slice(0, 120);

      if (subject.length < 3 || message.length < 5) {
        return jsonResponse(request, { success: false, error: 'Valid subject (3+ chars) and message (5+ chars) are required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (!contactEmail || !isAllowedGmailEmail(contactEmail)) {
        return jsonResponse(request, { success: false, error: GMAIL_ONLY_ERROR }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (containsDangerousMarkup(subject) || containsDangerousMarkup(message) || containsDangerousMarkup(contactName)) {
        return jsonResponse(request, { success: false, error: 'Invalid markup content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      const dedupeHash = (await sha256Hex(new TextEncoder().encode(`${contactEmail}|${subject}|${message}`))).slice(0, 32);
      const notDuplicate = await checkAndMarkComplaintDedupe(usersDb, `comp:${dedupeHash}`, 600);
      if (!notDuplicate) {
        return jsonResponse(
          request,
          { success: false, code: 'DUPLICATE_SUBMISSION', error: 'This request was already received recently. Please wait before submitting again.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': '600' },
          env
        );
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
        ok ? 201 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (!auth) {
      return jsonResponse(
        request,
        {
          success: false,
          code: caller.domainError
            ? 'GMAIL_ONLY_REQUIRED'
            : caller.unavailableError
              ? 'AUTH_VERIFICATION_UNAVAILABLE'
              : caller.revokedError
                ? 'TOKEN_REVOKED'
                : 'AUTH_REQUIRED',
          error:
            caller.domainError ||
            caller.unavailableError ||
            caller.revokedError ||
            'Authentication required. Please sign in.',
        },
        caller.domainError ? 403 : caller.unavailableError ? 503 : 401,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'register-profile') {
      const regRl = await enforceRateLimit(usersDb, `register:${auth.uid}`, 10, 600);
      if (!regRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Too many registration attempts. Please wait.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(regRl.retryAfterSec) },
          env
        );
      }

      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = sanitizePlainTextInput(body.businessName, 150);
      const fullName = sanitizePlainTextInput(body.name || body.ownerFullName || auth.name || '', 120);
      const phone = sanitizePlainTextInput(body.phone, 50);
      const whatsapp = sanitizePlainTextInput(body.whatsapp, 50);
      const region = sanitizePlainTextInput(body.region, 80);
      const district = sanitizePlainTextInput(body.district, 100);
      const locationDetails = sanitizePlainTextInput(body.locationDetails, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (containsDangerousMarkup(`${fullName} ${businessName} ${locationDetails} ${region} ${district}`)) {
        return jsonResponse(request, { success: false, error: 'Invalid markup content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      if (!email || !isAllowedGmailEmail(email)) {
        return jsonResponse(request, { success: false, error: GMAIL_ONLY_ERROR }, 400, 'POST, OPTIONS', undefined, env);
      }
      // Prevent unverified tokens from claiming an allowlisted administrator email
      if (isAllowlistedAdminEmail(email, env) && auth.emailVerified !== true) {
        return jsonResponse(
          request,
          { success: false, error: 'Email verification is required for administrator accounts.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      if (!fullName || fullName.length < 2) {
        return jsonResponse(request, { success: false, error: 'Full name is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (phone.replace(/\D/g, '').length < 8) {
        return jsonResponse(request, { success: false, error: 'Valid phone number is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (!region) {
        return jsonResponse(request, { success: false, error: 'Region is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (!district) {
        return jsonResponse(request, { success: false, error: 'District is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      const uidRow = await usersDb
        .prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`)
        .bind(auth.uid)
        .first<{ raw_json: string }>();
      let existingByUid: Record<string, any> | null = null;
      if (uidRow?.raw_json) {
        try {
          existingByUid = JSON.parse(uidRow.raw_json);
        } catch {}
      }
      // Check email conflict unconditionally against DB, but NEVER return victim record unless verified owner!
      const emailRow = await usersDb
        .prepare(`SELECT raw_json FROM users WHERE LOWER(email) = LOWER(?) ORDER BY onboarding_completed DESC, updated_at DESC LIMIT 1`)
        .bind(email)
        .first<{ raw_json: string }>();
      let existingByEmail: Record<string, any> | null = null;
      if (emailRow?.raw_json) {
        try {
          existingByEmail = JSON.parse(emailRow.raw_json);
        } catch {}
      }

      if (existingByEmail && existingByEmail.id !== auth.uid) {
        const uidOwnsDifferentEmail = Boolean(
          existingByUid?.email &&
          String(existingByUid.email).trim().toLowerCase() !== email
        );
        if (uidOwnsDifferentEmail || !auth.emailVerified || email !== auth.email) {
          return jsonResponse(
            request,
            {
              success: false,
              code: 'DUPLICATE_EMAIL',
              error: 'An account with this registered email already exists.',
            },
            409,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
      }

      const existing =
        existingByEmail && auth.emailVerified && email === auth.email && hasCompletedProfileData(existingByEmail)
          ? existingByEmail
          : existingByUid || (auth.emailVerified && email === auth.email ? existingByEmail : null);
      if (existing && (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !isVerifiedAdminAuth(auth, env)) {
        return jsonResponse(
          request,
          {
            success: false,
            code: existing.accountStatus === 'banned' ? 'ACCOUNT_BANNED' : 'ACCOUNT_SUSPENDED',
            error: `This account is currently ${existing.accountStatus}. Use the appeal option if eligible.`,
            user: sanitizeUserRecord(existing, { adminAllowlistEnv: env }),
          },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      if (existing && hasCompletedProfileData(existing)) {
        return jsonResponse(
          request,
          {
            success: false,
            code: 'ALREADY_ONBOARDED',
            error: 'This account is already registered. Returning you to your existing account.',
            user: sanitizeUserRecord(existing, { adminAllowlistEnv: env }),
          },
          409,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      const avatarRes = await resolveValidatedAvatarInput(rawAvatar, auth, existing, env, url.origin, bucket);
      if (!avatarRes.ok) {
        return jsonResponse(request, { success: false, error: avatarRes.error }, avatarRes.status, 'POST, OPTIONS', undefined, env);
      }

      const now = nowIso();
      const targetNewId = existing?.id || auth.uid;
      let resolvedReferredBy = typeof existing?.referredBy === 'string' && existing.referredBy.trim() ? existing.referredBy.trim() : '';
      if (!resolvedReferredBy && typeof body.referredBy === 'string') {
        const candidateRef = sanitizePlainTextInput(body.referredBy, 128).trim();
        if (
          candidateRef &&
          /^[A-Za-z0-9_-]{3,128}$/.test(candidateRef) &&
          candidateRef !== targetNewId &&
          candidateRef !== auth.uid
        ) {
          const refRow = await usersDb
            .prepare(`SELECT id, email, phone, account_status, raw_json FROM users WHERE id = ? LIMIT 1`)
            .bind(candidateRef)
            .first<{ id: string; email: string; phone: string; account_status: string; raw_json: string }>()
            .catch(() => null);
          if (refRow?.id) {
            const refEmail = String(refRow.email || '').trim().toLowerCase();
            const refPhoneDigits = String(refRow.phone || '').replace(/\D/g, '');
            const newPhoneDigits = phone.replace(/\D/g, '');
            const sameIdentity =
              (refEmail && refEmail === email) ||
              (refPhoneDigits.length >= 9 && newPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === newPhoneDigits.slice(-9));
            if (!sameIdentity && refRow.account_status !== 'banned') {
              resolvedReferredBy = refRow.id;
            }
          }
        }
      }

      const verifiedAdminFlag = isVerifiedAdminAuth(auth, env);
      const preservedStatus =
        existing?.accountStatus === 'suspended' || existing?.accountStatus === 'banned'
          ? existing.accountStatus
          : 'active';
      const newProfile: Record<string, any> = {
        id: targetNewId,
        email,
        name: fullName,
        ownerFullName: String(body.ownerFullName || fullName).trim().slice(0, 120),
        role: verifiedAdminFlag ? 'admin' : 'seller',
        accountType,
        phone,
        whatsapp: whatsapp || phone.replace(/[^0-9]/g, ''),
        region,
        district,
        locationDetails,
        businessName: accountType === 'business' ? businessName : '',
        registrationDetails: existing?.registrationDetails || {
          name: fullName, email, phone, whatsapp: whatsapp || phone.replace(/[^0-9]/g, ''),
          region, district, businessName: accountType === 'business' ? businessName : '',
        },
        isVerified: verifiedAdminFlag ? true : Boolean(existing?.isVerified),
        joinedDate: existing?.joinedDate || now.split('T')[0],
        avatarUrl: avatarRes.avatarUrl,
        avatarR2Key: avatarRes.avatarR2Key,
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus: preservedStatus,
        suspensionReason: existing?.suspensionReason || '',
        canAppeal: existing?.canAppeal !== false,
        appealStatus: existing?.appealStatus || 'none',
        appealMessage: existing?.appealMessage || '',
        appealSubmittedAt: existing?.appealSubmittedAt || '',
        appealDecisionNote: existing?.appealDecisionNote || '',
        appealReviewedAt: existing?.appealReviewedAt || '',
        verificationStatus: verifiedAdminFlag ? 'approved' : existing?.verificationStatus || 'unsubmitted',
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
        referredBy: resolvedReferredBy || undefined,
        tokensValidAfterSec: Number(existing?.tokensValidAfterSec || 0),
        walletPinHash: existing?.walletPinHash || undefined,
        walletPinUpdatedAt: existing?.walletPinUpdatedAt || undefined,
        walletPinFailedAttempts: Number(existing?.walletPinFailedAttempts || 0) || undefined,
        walletPinLockedUntil: existing?.walletPinLockedUntil || undefined,
      };

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(newProfile));
      if (!ok) {
        return jsonResponse(request, { success: false, error: 'Failed to save account in private D1 database.' }, 502, 'POST, OPTIONS', undefined, env);
      }
      return jsonResponse(
        request,
        { success: true, configured: true, user: sanitizeUserRecord(newProfile, { adminAllowlistEnv: env }) },
        201,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'submit-verification') {
      const kycRl = await enforceRateLimit(usersDb, `kyc:${auth.uid}`, 10, 600);
      if (!kycRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Too many verification attempts. Please wait.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(kycRl.retryAfterSec) },
          env
        );
      }

      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found. Complete registration first.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      if ((existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !callerIsAdmin) {
        return jsonResponse(
          request,
          { success: false, error: 'Suspended or banned accounts cannot submit verification documents.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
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
          409,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const nationalIdNumber = String(body.nationalIdNumber || existing.nationalIdNumber || '').trim().slice(0, 40);
      if (!rawNationalId) {
        return jsonResponse(request, { success: false, error: 'Please select a National ID photo to upload for seller verification.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      let nationalIdUrl = '';
      let nationalIdR2Key = '';
      const targetOwnerUid = existing.id || auth.uid;

      if (rawNationalId.startsWith('data:')) {
        const up = await uploadPrivateFileToR2(rawNationalId, 'kyc', env, url.origin, auth.uid);
        if (up.error) return jsonResponse(request, { success: false, error: up.error }, 400, 'POST, OPTIONS', undefined, env);
        nationalIdUrl = up.url;
        nationalIdR2Key = up.key;
      } else {
        const extractedKey = extractPrivateR2KeyFromUrl(rawNationalId);
        if (!extractedKey) {
          return jsonResponse(
            request,
            {
              success: false,
              error: 'External URLs are not accepted as National ID documents. Please upload a genuine ID photo.',
            },
            400,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (extractedKey.startsWith('avatars/')) {
          return jsonResponse(
            request,
            {
              success: false,
              error: 'Profile avatars cannot be submitted as National ID documents. Upload a KYC document photo.',
            },
            400,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (!extractedKey.startsWith(`kyc/${auth.uid}/`) && !extractedKey.startsWith(`kyc/${targetOwnerUid}/`)) {
          return jsonResponse(
            request,
            {
              success: false,
              error: 'Access denied. Verification document must belong to your authenticated UID.',
            },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        const kycOwnerUid = extractedKey.split('/')[1] || '';
        if (!callerIsAdmin && !isOwnerOfRecord(auth, existing, kycOwnerUid)) {
          return jsonResponse(
            request,
            {
              success: false,
              error: 'Access denied. Verification document must belong to your authenticated UID.',
            },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        const existsInR2 = await verifyR2ObjectExists(bucket, extractedKey);
        if (!existsInR2) {
          return jsonResponse(
            request,
            {
              success: false,
              error: 'Referenced National ID file was not found in private R2 storage. Please upload the image again.',
            },
            400,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        const base = url.origin.replace(/\/+$/, '');
        nationalIdR2Key = extractedKey;
        nationalIdUrl = `${base}/api/uploads?key=${encodeURIComponent(extractedKey)}`;
      }

      const now = nowIso();
      const verifiedAdminFlag = isVerifiedAdminAuth(auth, env) && isAllowlistedAdminEmail(existing.email, env);
      const updatedUser: Record<string, any> = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key,
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: verifiedAdminFlag ? 'approved' : 'pending',
        verificationNote: '',
        allowDocumentUpdate: false,
      };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        { success: ok, configured: true, user: sanitizeUserRecord(updatedUser, { adminAllowlistEnv: env }) },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'request-phone-change') {
      const existing = rawCallerUser || await findRawUserForAuth(usersDb, auth);
      if (!existing) return jsonResponse(request, { success: false, error: 'Account not found.' }, 404, 'POST, OPTIONS', undefined, env);
      const newPhone = sanitizePlainTextInput(body.newPhone || body.phone, 50);
      const digits = newPhone.replace(/\\D/g, '');
      const reason = sanitizePlainTextInput(body.reason, 500);
      if (digits.length < 9 || digits.length > 12) return jsonResponse(request, { success: false, error: 'Enter a valid Ugandan phone number.' }, 400, 'POST, OPTIONS', undefined, env);
      if (digits.slice(-9) === String(existing.phone || '').replace(/\\D/g, '').slice(-9)) return jsonResponse(request, { success: false, error: 'That is already your registered phone number.' }, 400, 'POST, OPTIONS', undefined, env);
      if (reason.length < 8) return jsonResponse(request, { success: false, error: 'Explain why you need to change your registered number.' }, 400, 'POST, OPTIONS', undefined, env);
      const targetUserId = String(existing.id || auth.uid);
      const pending = await usersDb.prepare(`SELECT id FROM privacy_requests WHERE (user_id = ? OR user_id = ?) AND type = 'phone_change' AND status = 'pending' LIMIT 1`).bind(targetUserId, auth.uid).first<{ id: string }>();
      if (pending?.id) return jsonResponse(request, { success: false, error: 'You already have a pending phone-number change request.' }, 409, 'POST, OPTIONS', undefined, env);
      const id = `phone_change_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = nowIso();
      const rec = { id, userId: targetUserId, email: auth.email, type: 'phone_change', subject: 'Registered phone number change', currentPhone: String(existing.phone || ''), requestedPhone: newPhone, message: reason, reason, status: 'pending', createdAt: now, updatedAt: now };
      const result = await usersDb.prepare(`INSERT INTO privacy_requests (id, user_id, email, type, subject, message, status, created_at, updated_at, raw_json) VALUES (?, ?, ?, 'phone_change', ?, ?, 'pending', ?, ?, ?)`).bind(id, targetUserId, auth.email, rec.subject, reason, now, now, JSON.stringify(rec)).run();
      return jsonResponse(request, { success: result.success !== false, request: rec }, result.success === false ? 502 : 201, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'admin-review-phone-change') {
      if (!callerIsAdmin) return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      const requestId = String(body.requestId || body.id || '').trim();
      const decision = String(body.decision || '').toLowerCase();
      const adminReason = sanitizePlainTextInput(body.adminReason || body.reason, 500);
      if (!requestId || !['approved', 'rejected'].includes(decision) || adminReason.length < 5) return jsonResponse(request, { success: false, error: 'Request ID, approval/rejection, and an admin reason are required.' }, 400, 'POST, OPTIONS', undefined, env);
      const row = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE id = ? AND type = 'phone_change' LIMIT 1`).bind(requestId).first<{ raw_json: string }>();
      if (!row?.raw_json) return jsonResponse(request, { success: false, error: 'Phone-change request not found.' }, 404, 'POST, OPTIONS', undefined, env);
      const rec = JSON.parse(row.raw_json);
      if (rec.status !== 'pending') return jsonResponse(request, { success: false, error: 'This request has already been reviewed.' }, 409, 'POST, OPTIONS', undefined, env);
      if (decision === 'approved') {
        const userRow = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(String(rec.userId)).first<{ raw_json: string }>();
        if (!userRow?.raw_json) return jsonResponse(request, { success: false, error: 'The account for this request no longer exists.' }, 404, 'POST, OPTIONS', undefined, env);
        const target = JSON.parse(userRow.raw_json);
        target.phone = String(rec.requestedPhone || '');
        target.phoneChangedAt = nowIso();
        target.phoneChangeApprovedBy = auth.uid;
        const saved = await runUserBatchMutations(usersDb, buildUserMutation(target));
        if (!saved) return jsonResponse(request, { success: false, error: 'Could not update the registered phone number.' }, 502, 'POST, OPTIONS', undefined, env);
      }
      const now = nowIso();
      const updated = { ...rec, status: decision, adminReason, reviewedAt: now, reviewedBy: auth.uid, reviewedByEmail: auth.email, updatedAt: now };
      const savedReq = await usersDb.prepare(`UPDATE privacy_requests SET status = ?, message = ?, updated_at = ?, raw_json = ? WHERE id = ? AND status = 'pending'`).bind(decision, adminReason, now, JSON.stringify(updated), requestId).run();
      if (savedReq.success === false) return jsonResponse(request, { success: false, error: 'Could not save the review decision.' }, 502, 'POST, OPTIONS', undefined, env);
      await recordPrivateAuditLog(usersDb, auth, callerUser, { action: `PHONE_CHANGE_${decision.toUpperCase()}`, targetType: 'user', targetId: String(rec.userId), details: `Phone change request ${requestId} ${decision}. Reason: ${adminReason}` });
      return jsonResponse(request, { success: true, request: updated }, 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'update-profile') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found. Complete registration first.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      if ((existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !callerIsAdmin) {
        return jsonResponse(
          request,
          { success: false, error: 'Suspended or banned accounts cannot modify profile settings.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      if (!callerIsAdmin) {
        for (const key of Object.keys(body)) {
          if (FORBIDDEN_SELF_UPDATE_KEYS.has(key)) {
            return jsonResponse(
              request,
              {
                success: false,
                code: 'PRIVILEGE_ESCALATION_BLOCKED',
                error: `Protected account field "${key}" cannot be modified.`,
              },
              403,
              'POST, OPTIONS',
              undefined,
              env
            );
          }
        }
      }

      const existingAccountType = existing.accountType === 'business' ? 'business' : 'regular';
      if (body.accountType !== undefined) {
        const requestedAccountType = String(body.accountType).toLowerCase();
        if (requestedAccountType !== 'regular' && requestedAccountType !== 'business') {
          return jsonResponse(request, { success: false, error: 'Invalid accountType value.' }, 400, 'POST, OPTIONS', undefined, env);
        }
        if (!callerIsAdmin && requestedAccountType !== existingAccountType) {
          return jsonResponse(
            request,
            {
              success: false,
              code: 'BUSINESS_APPROVAL_REQUIRED',
              error: 'Changing account type requires administrator approval.',
            },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
      }
      const nextAccountType = callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')
        ? body.accountType
        : existingAccountType;

      let nextAvatarUrl = existing.avatarUrl || '';
      let nextAvatarKey = existing.avatarR2Key || '';
      if (typeof body.avatarUrl === 'string' && body.avatarUrl.trim()) {
        const avatarRes = await resolveValidatedAvatarInput(body.avatarUrl, auth, existing, env, url.origin, bucket);
        if (!avatarRes.ok) {
          return jsonResponse(request, { success: false, error: avatarRes.error }, avatarRes.status, 'POST, OPTIONS', undefined, env);
        }
        nextAvatarUrl = avatarRes.avatarUrl;
        nextAvatarKey = avatarRes.avatarR2Key;
      }

      if (containsDangerousMarkup(`${body.phone || ''} ${body.name || ''} ${body.ownerFullName || ''} ${body.businessName || ''} ${body.locationDetails || ''}`)) {
        return jsonResponse(request, { success: false, error: 'Invalid markup content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      let nextPhone = String(existing.phone || '');
      let nextPhoneChangedAt = existing.phoneChangedAt;
      if (typeof body.phone === 'string' && body.phone.trim()) {
        const candidatePhone = sanitizePlainTextInput(body.phone, 50);
        const phoneDigits = candidatePhone.replace(/\D/g, '');
        if (phoneDigits.length < 9 || phoneDigits.length > 15) {
          return jsonResponse(
            request,
            { success: false, error: 'Please enter a valid phone number (at least 9 digits).' },
            400,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (candidatePhone !== nextPhone) {
          nextPhone = candidatePhone;
          nextPhoneChangedAt = nowIso();
        }
      }

      const nextName =
        typeof body.name === 'string' && body.name.trim() ? sanitizePlainTextInput(body.name, 120) : existing.name;
      if (!nextName || nextName.length < 2) {
        return jsonResponse(request, { success: false, error: 'Valid full name is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      // Strict allowlist: immutable/privileged fields are preserved exclusively from server-side D1 record
      const updatedUser: Record<string, any> = {
        ...existing,
        id: existing.id,
        email: existing.email,
        role: isAllowlistedAdminEmail(existing.email, env) ? 'admin' : (['buyer', 'seller', 'worker'].includes(existing.role) ? existing.role : 'seller'),
        accountType: nextAccountType,
        phone: nextPhone,
        ...(nextPhoneChangedAt ? { phoneChangedAt: nextPhoneChangedAt } : {}),
        whatsapp: typeof body.whatsapp === 'string' ? sanitizePlainTextInput(body.whatsapp, 50) : existing.whatsapp,
        region:
          typeof body.region === 'string' ? sanitizePlainTextInput(body.region, 80) : existing.region || '',
        district:
          typeof body.district === 'string'
            ? sanitizePlainTextInput(body.district, 100)
            : existing.district,
        locationDetails:
          typeof body.locationDetails === 'string'
            ? sanitizePlainTextInput(body.locationDetails, 200)
            : existing.locationDetails || '',
        businessName:
          nextAccountType === 'business' && typeof body.businessName === 'string'
            ? sanitizePlainTextInput(body.businessName, 150)
            : nextAccountType === 'regular'
            ? ''
            : existing.businessName,
        name: nextName,
        ownerFullName:
          typeof body.ownerFullName === 'string'
            ? sanitizePlainTextInput(body.ownerFullName, 120)
            : existing.ownerFullName || existing.name,
        avatarUrl: nextAvatarUrl,
        avatarR2Key: nextAvatarKey,
      };

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        { success: ok, configured: true, user: sanitizeUserRecord(updatedUser, { adminAllowlistEnv: env }) },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'request-account-deletion') {
      const delRl = await enforceRateLimit(usersDb, `deletion:${auth.uid}`, 3, 3600);
      if (!delRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Account deletion request limit reached.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(delRl.retryAfterSec) },
          env
        );
      }

      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      if (isAllowlistedAdminEmail(existing.email, env)) {
        return jsonResponse(request, { success: false, error: 'Protected administrator accounts cannot be self-deleted here.' }, 403, 'POST, OPTIONS', undefined, env);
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
          user: sanitizeUserRecord(updatedUser, { adminAllowlistEnv: env }),
          privacyRequest: reqRec,
          request: reqRec,
        },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'submit-appeal') {
      const appRl = await enforceRateLimit(usersDb, `appeal:${auth.uid}`, 5, 3600);
      if (!appRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: 'Too many appeal submissions. Please wait before trying again.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(appRl.retryAfterSec) },
          env
        );
      }

      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found.' }, 404, 'POST, OPTIONS', undefined, env);
      }

      const isBannedOrSuspended = existing.accountStatus === 'banned' || existing.accountStatus === 'suspended';
      const perms = existing.permissions || {};
      const hasRestrictedPerm =
        perms.canPostAds === false ||
        perms.canMessage === false ||
        perms.canPostWanted === false ||
        perms.canContactSellers === false;

      if (!isBannedOrSuspended && !hasRestrictedPerm) {
        return jsonResponse(
          request,
          { success: false, error: 'Your account has no active ban, suspension, or feature restriction to appeal.' },
          400,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      if (existing.canAppeal === false) {
        return jsonResponse(
          request,
          { success: false, code: 'APPEAL_DISABLED', error: 'Appeals are not enabled for this enforcement action.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      if (existing.appealStatus === 'pending') {
        return jsonResponse(
          request,
          { success: false, code: 'APPEAL_PENDING', error: 'Your appeal is already pending administrator review.' },
          409,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      const rawMsg = body.appealMessage ?? body.message ?? '';
      if (containsDangerousMarkup(rawMsg)) {
        return jsonResponse(request, { success: false, error: 'Invalid markup content rejected.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const appealMessage = sanitizePlainTextInput(rawMsg, 1500);
      if (appealMessage.length < 10) {
        return jsonResponse(
          request,
          { success: false, error: 'Please provide an appeal explanation of at least 10 characters.' },
          400,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        appealStatus: 'pending',
        appealMessage,
        appealSubmittedAt: now,
        appealDecisionNote: '',
        appealReviewedAt: '',
      };

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        {
          success: ok,
          configured: true,
          user: sanitizeUserRecord(updatedUser, { adminAllowlistEnv: env }),
        },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-update-privacy-request') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !['pending', 'in_review', 'completed', 'dismissed', 'resolved', 'rejected'].includes(status)) {
        return jsonResponse(request, { success: false, error: 'Valid id and status required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM privacy_requests WHERE id = ? LIMIT 1`).bind(id).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse(request, { success: false, error: 'Privacy request not found.' }, 404, 'POST, OPTIONS', undefined, env);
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
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-update-user') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        return jsonResponse(request, { success: false, error: 'userId is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const row = await usersDb.prepare(`SELECT raw_json FROM users WHERE id = ? LIMIT 1`).bind(targetId).first<{ raw_json: string }>();
      if (!row?.raw_json) {
        return jsonResponse(request, { success: false, error: 'User not found.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      const target = JSON.parse(row.raw_json);
      const targetIsProtectedAdmin = isAllowlistedAdminEmail(target.email, env);
      if (targetIsProtectedAdmin && target.id !== auth.uid) {
        return jsonResponse(
          request,
          { success: false, error: 'Protected administrator account cannot be modified by another user.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      const updated = { ...target };

      if (typeof body.verificationStatus === 'string' && ['unsubmitted', 'pending', 'approved', 'rejected'].includes(body.verificationStatus)) {
        if (!targetIsProtectedAdmin) {
          updated.verificationStatus = body.verificationStatus;
          if (body.verificationStatus === 'approved') updated.isVerified = true;
          if (body.verificationStatus === 'rejected') updated.isVerified = false;
        }
      }
      if (typeof body.isVerified === 'boolean' && !targetIsProtectedAdmin) {
        updated.isVerified = body.isVerified;
        if (body.isVerified && updated.verificationStatus !== 'approved') {
          updated.verificationStatus = 'approved';
        } else if (!body.isVerified && updated.verificationStatus === 'approved') {
          updated.verificationStatus = 'unsubmitted';
        }
      }
      if (typeof body.allowDocumentUpdate === 'boolean') {
        updated.allowDocumentUpdate = body.allowDocumentUpdate;
      }
      if (typeof body.verificationNote === 'string') {
        updated.verificationNote = body.verificationNote.trim().slice(0, 400);
      }
      if (
        typeof body.accountStatus === 'string' &&
        ['active', 'suspended', 'banned', 'pending_onboarding'].includes(body.accountStatus)
      ) {
        if (targetIsProtectedAdmin && body.accountStatus !== 'active') {
          return jsonResponse(
            request,
            { success: false, error: 'Protected administrator account cannot be banned, suspended, or deactivated.' },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        const prevStatus = updated.accountStatus;
        updated.accountStatus = body.accountStatus;
        if (body.accountStatus === 'active') {
          updated.tokensValidAfterSec = 0;
          if (body.suspensionReason === undefined) {
            updated.suspensionReason = '';
          }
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
      if (body.revokeTokens === true && !targetIsProtectedAdmin) {
        updated.tokensValidAfterSec = Math.floor(Date.now() / 1000);
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = body.suspensionReason.trim().slice(0, 300);
      }
      if (typeof body.canAppeal === 'boolean' && !targetIsProtectedAdmin) {
        updated.canAppeal = body.canAppeal;
      }
      if (
        typeof body.appealStatus === 'string' &&
        ['none', 'pending', 'approved', 'rejected'].includes(body.appealStatus) &&
        !targetIsProtectedAdmin
      ) {
        updated.appealStatus = body.appealStatus;
        if (body.appealStatus === 'approved' || body.appealStatus === 'rejected') {
          updated.appealReviewedAt = nowIso();
        }
        if (body.appealStatus === 'approved') {
          updated.accountStatus = 'active';
          updated.tokensValidAfterSec = 0;
          if (body.suspensionReason === undefined) {
            updated.suspensionReason = '';
          }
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
        updated.appealDecisionNote = sanitizePlainTextInput(body.appealDecisionNote, 500);
      }
      if (typeof body.ambassadorSuspended === 'boolean' && !targetIsProtectedAdmin) {
        updated.ambassadorSuspended = body.ambassadorSuspended;
      }
      if (typeof body.role === 'string') {
        if (targetIsProtectedAdmin && body.role !== 'admin') {
          return jsonResponse(
            request,
            { success: false, error: 'Protected administrator role cannot be revoked via API.' },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (body.role === 'admin' && !targetIsProtectedAdmin) {
          return jsonResponse(
            request,
            { success: false, error: 'Administrator role is restricted to the server-configured admin allowlist.' },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (['buyer', 'seller', 'worker'].includes(body.role)) {
          updated.role = body.role;
        }
      }
      if (body.accountType === 'regular' || body.accountType === 'business') {
        updated.accountType = body.accountType;
      }
      if (body.permissions && typeof body.permissions === 'object' && !targetIsProtectedAdmin) {
        updated.permissions = {
          canPostAds: body.permissions.canPostAds !== false,
          canMessage: body.permissions.canMessage !== false,
          canPostWanted: body.permissions.canPostWanted !== false,
          canContactSellers: body.permissions.canContactSellers !== false,
        };
      }

      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updated));
      if (ok) {
        await recordPrivateAuditLog(usersDb, auth, callerUser, {
          action: sanitizePlainTextInput(body.auditAction || 'ADMIN_USER_UPDATE', 120) || 'ADMIN_USER_UPDATE',
          targetType: 'user',
          targetId: updated.id,
          details: sanitizePlainTextInput(
            body.auditDetails ||
              `Updated ${updated.email || updated.name}: verified=${updated.isVerified}, status=${updated.accountStatus}, verification=${updated.verificationStatus}`,
            800
          ),
        });
      }
      return jsonResponse(
        request,
        { success: ok, configured: true, user: sanitizeUserRecord(updated, { adminAllowlistEnv: env }) },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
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
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      const data = body.data;
      if (!data || typeof data !== 'object' || Array.isArray(data) || !data.id) {
        return jsonResponse(request, { success: false, error: 'User payload with id is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const targetId = String(data.id).trim();
      if (!callerIsAdmin && !isOwnerOfRecord(auth, callerUser, targetId)) {
        return jsonResponse(request, { success: false, error: 'Access denied to modify another user account.' }, 403, 'POST, OPTIONS', undefined, env);
      }

      const existing = await findRawUserForAuth(
        usersDb,
        auth,
        targetId,
        callerIsAdmin ? data.email : undefined,
        callerIsAdmin
      );

      if (!callerIsAdmin) {
        if (!existing) {
          return jsonResponse(
            request,
            { success: false, error: 'Account not found. Complete registration via register-profile first.' },
            404,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
        if (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') {
          return jsonResponse(
            request,
            { success: false, error: 'Suspended or banned accounts cannot modify profile settings.' },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }

        // Strict mass-assignment rejection on non-admin push-item calls
        for (const k of Object.keys(data)) {
          if (k === 'id' || k === 'email') {
            if (k === 'id' && String(data.id) !== existing.id) {
              return jsonResponse(request, { success: false, error: 'Cannot change account ID.' }, 403, 'POST, OPTIONS', undefined, env);
            }
            if (k === 'email' && String(data.email || '').trim().toLowerCase() !== String(existing.email || '').toLowerCase()) {
              return jsonResponse(request, { success: false, error: 'Cannot change account email.' }, 403, 'POST, OPTIONS', undefined, env);
            }
            continue;
          }
          if (FORBIDDEN_SELF_UPDATE_KEYS.has(k)) {
            return jsonResponse(
              request,
              {
                success: false,
                code: 'MASS_ASSIGNMENT_BLOCKED',
                error: `Protected account field "${k}" cannot be modified via push-item.`,
              },
              403,
              'POST, OPTIONS',
              undefined,
              env
            );
          }
        }

        const existingAcctType = existing.accountType === 'business' ? 'business' : 'regular';
        if (data.accountType !== undefined && String(data.accountType).toLowerCase() !== existingAcctType) {
          return jsonResponse(
            request,
            {
              success: false,
              code: 'BUSINESS_APPROVAL_REQUIRED',
              error: 'Changing account type requires administrator approval.',
            },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }

        let nextAvatarUrl = existing.avatarUrl || '';
        let nextAvatarKey = existing.avatarR2Key || '';
        if (typeof data.avatarUrl === 'string' && data.avatarUrl.trim() && data.avatarUrl.trim() !== existing.avatarUrl) {
          const avRes = await resolveValidatedAvatarInput(data.avatarUrl, auth, existing, env, url.origin, bucket);
          if (!avRes.ok) {
            return jsonResponse(request, { success: false, error: avRes.error }, avRes.status, 'POST, OPTIONS', undefined, env);
          }
          nextAvatarUrl = avRes.avatarUrl;
          nextAvatarKey = avRes.avatarR2Key;
        }

        const merged: Record<string, any> = {
          ...existing,
          id: existing.id,
          email: existing.email,
          role: isAllowlistedAdminEmail(existing.email, env) ? 'admin' : (['buyer', 'seller', 'worker'].includes(existing.role) ? existing.role : 'seller'),
          accountType: existingAcctType,
          name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 120) : existing.name,
          ownerFullName:
            typeof data.ownerFullName === 'string' && data.ownerFullName.trim()
              ? data.ownerFullName.trim().slice(0, 120)
              : existing.ownerFullName || existing.name,
          phone: typeof data.phone === 'string' && data.phone.trim() ? data.phone.trim().slice(0, 50) : existing.phone,
          whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp.trim().slice(0, 50) : existing.whatsapp,
          region: typeof data.region === 'string' && data.region.trim() ? data.region.trim().slice(0, 80) : existing.region,
          district: typeof data.district === 'string' && data.district.trim() ? data.district.trim().slice(0, 100) : existing.district,
          locationDetails:
            typeof data.locationDetails === 'string' ? data.locationDetails.trim().slice(0, 200) : existing.locationDetails,
          businessName:
            existingAcctType === 'business' && typeof data.businessName === 'string'
              ? data.businessName.trim().slice(0, 150)
              : existingAcctType === 'regular'
              ? ''
              : existing.businessName,
          avatarUrl: nextAvatarUrl,
          avatarR2Key: nextAvatarKey,
        };
        const ok = await runUserBatchMutations(usersDb, buildUserMutation(merged));
        return jsonResponse(
          request,
          { success: ok, synced: ok, configured: true, user: sanitizeUserRecord(merged, { adminAllowlistEnv: env }) },
          ok ? 200 : 502,
          'POST, OPTIONS',
          undefined,
          env
        );
      }

      // Verified administrator path (used e.g. for initial admin bootstrap on first sign-in)
      const targetEmail = String(existing?.email || data.email || auth.email || '').trim().toLowerCase();
      if (isAllowlistedAdminEmail(targetEmail, env) && targetId !== auth.uid && (!existing || existing.id !== auth.uid)) {
        return jsonResponse(request, { success: false, error: 'Cannot overwrite another administrator account.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const isTargetAllowlistedAdmin = isAllowlistedAdminEmail(targetEmail, env);
      const requestedRole = String(data.role || existing?.role || 'seller');
      if (requestedRole === 'admin' && !isTargetAllowlistedAdmin) {
        return jsonResponse(
          request,
          { success: false, error: 'Administrator role is restricted to the server-configured allowlist.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      const safeAdminMerged: Record<string, any> = {
        ...(existing || {}),
        id: existing?.id || targetId,
        email: targetEmail,
        name: typeof data.name === 'string' ? data.name.trim().slice(0, 120) : existing?.name || auth.name || 'Admin',
        ownerFullName:
          typeof data.ownerFullName === 'string'
            ? data.ownerFullName.trim().slice(0, 120)
            : existing?.ownerFullName || existing?.name || auth.name || 'Admin',
        role: isTargetAllowlistedAdmin ? 'admin' : (['buyer', 'seller', 'worker'].includes(requestedRole) ? requestedRole : 'seller'),
        accountType: data.accountType === 'business' || data.accountType === 'regular' ? data.accountType : existing?.accountType || 'regular',
        phone: typeof data.phone === 'string' ? data.phone.trim().slice(0, 50) : existing?.phone || '',
        whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp.trim().slice(0, 50) : existing?.whatsapp || '',
        region: typeof data.region === 'string' ? data.region.trim().slice(0, 80) : existing?.region || 'Central Region',
        district: typeof data.district === 'string' ? data.district.trim().slice(0, 100) : existing?.district || 'Kampala Capital City',
        locationDetails:
          typeof data.locationDetails === 'string' ? data.locationDetails.trim().slice(0, 200) : existing?.locationDetails || '',
        businessName:
          typeof data.businessName === 'string' ? data.businessName.trim().slice(0, 150) : existing?.businessName || '',
        isVerified: isTargetAllowlistedAdmin ? true : Boolean(data.isVerified ?? existing?.isVerified),
        joinedDate: existing?.joinedDate || nowIso().split('T')[0],
        avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl.trim().slice(0, 500) : existing?.avatarUrl || '',
        avatarR2Key: existing?.avatarR2Key || '',
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: isTargetAllowlistedAdmin ? true : Boolean(data.onboardingCompleted ?? existing?.onboardingCompleted),
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus: isTargetAllowlistedAdmin
          ? 'active'
          : ['active', 'suspended', 'banned', 'pending_onboarding'].includes(String(data.accountStatus))
            ? data.accountStatus
            : existing?.accountStatus || 'active',
        verificationStatus: isTargetAllowlistedAdmin ? 'approved' : (existing?.verificationStatus || 'unsubmitted'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
        tokensValidAfterSec: Number(existing?.tokensValidAfterSec || 0),
      };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(safeAdminMerged));
      return jsonResponse(
        request,
        { success: ok, synced: ok, configured: true, user: sanitizeUserRecord(safeAdminMerged, { adminAllowlistEnv: env }) },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-passcode-verify' || action === 'admin-passcode-verify') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const ip = getClientIp(request);
      const uidRl = await enforceRateLimit(usersDb, `admpass-uid:${auth.uid}`, 10, 900);
      if (!uidRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', retryAfterSec: uidRl.retryAfterSec, error: 'Too many administrator passcode attempts for this account. Please wait before trying again.' },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(uidRl.retryAfterSec) },
          env
        );
      }
      const rl = await enforceRateLimit(usersDb, `admpass:${auth.uid}:${ip}`, 5, 300);
      if (!rl.allowed) {
        return jsonResponse(
          request,
          {
            success: false,
            code: 'RATE_LIMITED',
            retryAfterSec: rl.retryAfterSec,
            error: `Too many incorrect passcode attempts. Please wait ${rl.retryAfterSec} seconds before trying again.`,
          },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(rl.retryAfterSec) },
          env
        );
      }
      const candidate = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!candidate || candidate.length > 128) {
        return jsonResponse(request, { success: false, error: 'Passcode is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const envPasscode = String(env.ADMIN_PANEL_PASSCODE || '').trim();
      const list = await readAdminPasscodesFromWorkerDb(usersDb);
      let matchedId: string | null = null;
      let matched = false;
      if (envPasscode && (await constantTimeEqualStrings(candidate, envPasscode))) {
        matched = true;
      } else {
        for (const rec of list) {
          if (!rec.isActive) continue;
          if (await verifyAdminPasscodeHashWorker(candidate, rec.passcodeHash)) {
            matched = true;
            matchedId = rec.id;
            break;
          }
        }
      }
      if (!matched) {
        return jsonResponse(
          request,
          { success: false, code: 'INVALID_PASSCODE', error: 'Incorrect admin passcode. Please try again.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      if (matchedId) {
        const now = nowIso();
        await usersDb
          .prepare(`UPDATE admin_passcodes SET last_used_at = ?, updated_at = ? WHERE id = ?`)
          .bind(now, now, matchedId)
          .run()
          .catch(() => {});
      }
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      const issued = await signAdminUnlockTokenWorker(auth, hmacSecret);
      await recordPrivateAuditLog(usersDb, auth, callerUser, {
        action: 'ADMIN_PANEL_UNLOCKED',
        targetType: 'setting',
        targetId: matchedId || 'env_master',
        details: matchedId
          ? `Unlocked Admin Console using passcode ID ${matchedId}`
          : 'Unlocked Admin Console using environment passcode',
      });
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          unlockToken: issued.unlockToken,
          expiresAt: issued.expiresAt,
        },
        200,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-passcode-create' || action === 'admin-passcode-create') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const existingList = await readAdminPasscodesFromWorkerDb(usersDb);
      const isBootstrap = existingList.length === 0 && !envPasscodeConfigured;
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      if (!isBootstrap) {
        const unlocked = await verifyAdminUnlockTokenWorker(request, auth, callerIsAdmin, hmacSecret);
        if (!unlocked) {
          return jsonResponse(
            request,
            {
              success: false,
              code: 'PASSCODE_REQUIRED',
              error: 'Unlock the Admin Console with an active passcode before creating additional passcodes.',
            },
            403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
      }
      const label = sanitizePlainTextInput(body.label || 'Primary Admin Passcode', 60);
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!label || containsDangerousMarkup(label)) {
        return jsonResponse(request, { success: false, error: 'Valid passcode label (1-60 characters) is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (passcode.length < 4 || passcode.length > 128) {
        return jsonResponse(request, { success: false, error: 'Passcode must be between 4 and 128 characters.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const { passcodeHash, salt } = await hashAdminPasscodeWorker(passcode);
      const id = `apc_${Date.now()}_${bytesToHex(crypto.getRandomValues(new Uint8Array(4)))}`;
      const now = nowIso();
      const ins = await usersDb
        .prepare(
          `INSERT INTO admin_passcodes (id, label, passcode_hash, salt, is_active, created_at, updated_at, last_used_at, created_by)
           VALUES (?, ?, ?, ?, 1, ?, ?, '', ?)`
        )
        .bind(id, label, passcodeHash, salt, now, now, auth.email)
        .run();
      if (!ins.success) {
        return jsonResponse(request, { success: false, error: 'Failed to store admin passcode in D1.' }, 502, 'POST, OPTIONS', undefined, env);
      }
      const safeRecord = {
        id,
        label,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        createdBy: auth.email,
      };
      const issued = isBootstrap ? await signAdminUnlockTokenWorker(auth, hmacSecret) : null;
      await recordPrivateAuditLog(usersDb, auth, callerUser, {
        action: 'ADMIN_PASSCODE_CREATED',
        targetType: 'setting',
        targetId: id,
        details: `Created admin passcode "${label}"`,
      });
      return jsonResponse(
        request,
        {
          success: true,
          configured: true,
          passcode: safeRecord,
          ...(issued ? { unlockToken: issued.unlockToken, expiresAt: issued.expiresAt } : {}),
        },
        201,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-passcode-toggle' || action === 'admin-passcode-toggle') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      const unlocked = await verifyAdminUnlockTokenWorker(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse(request, { success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const id = String(body.id || '').trim();
      if (!id || typeof body.isActive !== 'boolean') {
        return jsonResponse(request, { success: false, error: 'Valid passcode id and isActive flag are required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const list = await readAdminPasscodesFromWorkerDb(usersDb);
      const target = list.find((p) => p.id === id);
      if (!target) {
        return jsonResponse(request, { success: false, error: 'Passcode not found.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      const envPasscodeConfigured = String(env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const activeCount = list.filter((p) => p.isActive).length;
      if (!body.isActive && target.isActive && activeCount <= 1 && !envPasscodeConfigured) {
        return jsonResponse(
          request,
          { success: false, error: 'Cannot disable the only active passcode. Create another passcode first or delete this one.' },
          400,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      const now = nowIso();
      const upd = await usersDb
        .prepare(`UPDATE admin_passcodes SET is_active = ?, updated_at = ? WHERE id = ?`)
        .bind(body.isActive ? 1 : 0, now, id)
        .run();
      if (!upd.success) {
        return jsonResponse(request, { success: false, error: 'Failed to update passcode in D1.' }, 502, 'POST, OPTIONS', undefined, env);
      }
      await recordPrivateAuditLog(usersDb, auth, callerUser, {
        action: 'ADMIN_PASSCODE_TOGGLED',
        targetType: 'setting',
        targetId: id,
        details: `${body.isActive ? 'Enabled' : 'Disabled'} admin passcode "${target.label}"`,
      });
      const { passcodeHash: _h, salt: _s, ...safe } = target;
      return jsonResponse(
        request,
        { success: true, configured: true, passcode: { ...safe, isActive: body.isActive, updatedAt: now } },
        200,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'admin-passcode-delete' || action === 'admin-passcode-delete') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const hmacSecret = await resolveAdminHmacSecretWorker(usersDb, env);
      const unlocked = await verifyAdminUnlockTokenWorker(request, auth, callerIsAdmin, hmacSecret);
      if (!unlocked) {
        return jsonResponse(request, { success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const id = String(body.id || url.searchParams.get('id') || '').trim();
      if (!id) {
        return jsonResponse(request, { success: false, error: 'Passcode id is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const del = await usersDb.prepare(`DELETE FROM admin_passcodes WHERE id = ?`).bind(id).run();
      if (!del.success) {
        return jsonResponse(request, { success: false, error: 'Failed to delete passcode from D1.' }, 502, 'POST, OPTIONS', undefined, env);
      }
      await recordPrivateAuditLog(usersDb, auth, callerUser, {
        action: 'ADMIN_PASSCODE_DELETED',
        targetType: 'setting',
        targetId: id,
        details: `Deleted admin passcode ${id}`,
      });
      return jsonResponse(request, { success: true, configured: true, deletedId: id }, 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'set-wallet-pin') {
      const pinRl = await enforceRateLimit(usersDb, `wpin_set:${auth.uid}`, 10, 600);
      if (!pinRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: `Too many Wallet PIN updates. Wait ${pinRl.retryAfterSec}s.` },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(pinRl.retryAfterSec) },
          env
        );
      }
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Complete account onboarding before setting a Wallet PIN.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      if (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') {
        return jsonResponse(request, { success: false, error: 'Suspended or banned accounts cannot configure Wallet PIN.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const newPin = String(body.newPin || body.walletPin || '').trim();
      const confirmPin = body.confirmPin !== undefined ? String(body.confirmPin || '').trim() : newPin;
      if (!/^\d{4,6}$/.test(newPin)) {
        return jsonResponse(request, { success: false, error: 'Wallet PIN must be 4 to 6 numeric digits.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      if (newPin !== confirmPin) {
        return jsonResponse(request, { success: false, error: 'Wallet PIN and confirmation PIN do not match.' }, 400, 'POST, OPTIONS', undefined, env);
      }

      if (existing.walletPinHash) {
        const lockedMs = existing.walletPinLockedUntil ? Date.parse(String(existing.walletPinLockedUntil)) : 0;
        if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
          const waitSec = Math.max(1, Math.ceil((lockedMs - Date.now()) / 1000));
          return jsonResponse(
            request,
            { success: false, code: 'WALLET_PIN_LOCKED', error: `Wallet PIN is temporarily locked. Try again in ${waitSec}s.` },
            429,
            'POST, OPTIONS',
            { 'Retry-After': String(waitSec) },
            env
          );
        }
        const currentPin = String(body.currentPin || '').trim();
        if (!/^\d{4,6}$/.test(currentPin)) {
          return jsonResponse(request, { success: false, code: 'CURRENT_PIN_REQUIRED', error: 'Enter your current Wallet PIN to change it.' }, 400, 'POST, OPTIONS', undefined, env);
        }
        const currentOk = await verifyAdminPasscodeHashWorker(currentPin, String(existing.walletPinHash));
        if (!currentOk) {
          const fails = Number(existing.walletPinFailedAttempts || 0) + 1;
          const lockedUntil = fails >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : '';
          await runUserBatchMutations(
            usersDb,
            buildUserMutation({
              ...existing,
              walletPinFailedAttempts: fails,
              walletPinLockedUntil: lockedUntil,
            })
          );
          return jsonResponse(
            request,
            {
              success: false,
              code: fails >= 5 ? 'WALLET_PIN_LOCKED' : 'INVALID_WALLET_PIN',
              error: fails >= 5
                ? 'Too many incorrect PIN attempts. Wallet PIN locked for 15 minutes.'
                : `Current Wallet PIN is incorrect (${Math.max(0, 5 - fails)} attempt(s) remaining).`,
            },
            fails >= 5 ? 429 : 403,
            'POST, OPTIONS',
            undefined,
            env
          );
        }
      }

      let recoveryAnswerHashes: Record<string, string> = {};
      if (!existing.walletPinHash) {
        const answers = body.recoveryAnswers && typeof body.recoveryAnswers === 'object' ? body.recoveryAnswers : {};
        for (const questionId of Object.keys(WALLET_RECOVERY_FIELDS)) {
          const answer = normalizeWalletRecoveryAnswer(answers[questionId]);
          if (!answer || answer.length > 120) return jsonResponse(request, { success: false, code: 'WALLET_RECOVERY_SETUP_REQUIRED', error: 'Provide your own answer to all four security questions (maximum 120 characters each).' }, 400, 'POST, OPTIONS', undefined, env);
          const answerHash = await hashAdminPasscodeWorker(answer);
          recoveryAnswerHashes[questionId] = answerHash.passcodeHash;
        }
      }
      const hashed = await hashAdminPasscodeWorker(newPin);
      const now = nowIso();
      const updatedUser: Record<string, any> = {
        ...existing,
        walletPinHash: hashed.passcodeHash,
        walletPinUpdatedAt: now,
        walletPinFailedAttempts: 0,
        walletPinLockedUntil: '',
        ...(Object.keys(recoveryAnswerHashes).length === 4 ? { walletPinRecoveryAnswerHashes: recoveryAnswerHashes, walletPinRecoveryVersion: 2, walletPinRecoveryUpdatedAt: now } : {}),
      };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updatedUser));
      return jsonResponse(
        request,
        {
          success: ok,
          configured: true,
          hasWalletPin: true,
          walletPinUpdatedAt: now,
          user: sanitizeUserRecord(updatedUser, { adminAllowlistEnv: env }),
        },
        ok ? 200 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    if (postAction === 'get-wallet-pin-recovery-questions') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing || !existing.walletPinHash) return jsonResponse(request, { success: false, error: 'Wallet PIN is not configured for this account.' }, 404, 'POST, OPTIONS', undefined, env);
      const hashes = existing.walletPinRecoveryAnswerHashes && typeof existing.walletPinRecoveryAnswerHashes === 'object' ? existing.walletPinRecoveryAnswerHashes : {};
      const questions = Object.entries(WALLET_RECOVERY_FIELDS).map(([id, question]) => ({ id, label: question.label }));
      if (existing.walletPinRecoveryVersion !== 2 || questions.length !== 4 || questions.some((question) => !hashes[question.id])) return jsonResponse(request, { success: false, code: 'WALLET_RECOVERY_NOT_CONFIGURED', error: 'Set up your four personal Wallet recovery answers before using PIN recovery.' }, 409, 'POST, OPTIONS', undefined, env);
      return jsonResponse(request, { success: true, questions }, 200, 'POST, OPTIONS', undefined, env);
    }
    if (postAction === 'set-wallet-pin-recovery') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing || !existing.walletPinHash) return jsonResponse(request, { success: false, error: 'Set up your Wallet PIN before configuring recovery.' }, 404, 'POST, OPTIONS', undefined, env);
      if (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') return jsonResponse(request, { success: false, error: 'This account cannot configure Wallet recovery.' }, 403, 'POST, OPTIONS', undefined, env);
      const rl = await enforceRateLimit(usersDb, `wpin_recovery_setup:${auth.uid}`, 5, 900);
      if (!rl.allowed) return jsonResponse(request, { success: false, code: 'RATE_LIMITED', error: `Too many recovery setup attempts. Wait ${rl.retryAfterSec}s.` }, 429, 'POST, OPTIONS', { 'Retry-After': String(rl.retryAfterSec) }, env);
      const currentPin = String(body.currentPin || '').trim();
      if (!/^\d{4,6}$/.test(currentPin) || !await verifyAdminPasscodeHashWorker(currentPin, String(existing.walletPinHash))) return jsonResponse(request, { success: false, error: 'Your current Wallet PIN is incorrect.' }, 403, 'POST, OPTIONS', undefined, env);
      const answers = body.recoveryAnswers && typeof body.recoveryAnswers === 'object' ? body.recoveryAnswers : {};
      const answerHashes: Record<string, string> = {};
      for (const questionId of Object.keys(WALLET_RECOVERY_FIELDS)) {
        const answer = normalizeWalletRecoveryAnswer(answers[questionId]);
        if (!answer || answer.length > 120) return jsonResponse(request, { success: false, code: 'INVALID_RECOVERY_ANSWERS', error: 'Enter your own answer to all four questions (maximum 120 characters each).' }, 400, 'POST, OPTIONS', undefined, env);
        const answerHash = await hashAdminPasscodeWorker(answer);
        answerHashes[questionId] = answerHash.passcodeHash;
      }
      const updated = { ...existing, walletPinRecoveryAnswerHashes: answerHashes, walletPinRecoveryVersion: 2, walletPinRecoveryUpdatedAt: nowIso() };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updated));
      if (ok) await recordPrivateAuditLog(usersDb, auth, sanitizeUserRecord(existing, { adminAllowlistEnv: env }), { action: 'WALLET_PIN_RECOVERY_CONFIGURED', targetType: 'account', targetId: auth.uid, details: 'All four Wallet PIN recovery questions configured.' });
      return jsonResponse(request, { success: ok, configured: ok }, ok ? 200 : 502, 'POST, OPTIONS', undefined, env);
    }
    if (postAction === 'reset-wallet-pin') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing || !existing.walletPinHash) return jsonResponse(request, { success: false, error: 'Wallet PIN is not configured.' }, 404, 'POST, OPTIONS', undefined, env);
      if (existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') return jsonResponse(request, { success: false, error: 'This account cannot reset its Wallet PIN.' }, 403, 'POST, OPTIONS', undefined, env);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(auth.authTime) || nowSec - auth.authTime > 300 || auth.authTime > nowSec + 60) return jsonResponse(request, { success: false, code: 'RECENT_GOOGLE_AUTH_REQUIRED', error: 'Please re-authenticate with your Google account before resetting your Wallet PIN.' }, 401, 'POST, OPTIONS', undefined, env);
      const rl = await enforceRateLimit(usersDb, `wpin_recovery_reset:${auth.uid}`, 5, 900);
      if (!rl.allowed) return jsonResponse(request, { success: false, code: 'RATE_LIMITED', error: `Too many recovery attempts. Wait ${rl.retryAfterSec}s.` }, 429, 'POST, OPTIONS', { 'Retry-After': String(rl.retryAfterSec) }, env);
      const hashes = existing.walletPinRecoveryAnswerHashes && typeof existing.walletPinRecoveryAnswerHashes === 'object' ? existing.walletPinRecoveryAnswerHashes : {};
      const answers = body.recoveryAnswers && typeof body.recoveryAnswers === 'object' ? body.recoveryAnswers : {};
      if (existing.walletPinRecoveryVersion !== 2) return jsonResponse(request, { success: false, code: 'WALLET_RECOVERY_NOT_CONFIGURED', error: 'Set up your four personal Wallet recovery answers first.' }, 409, 'POST, OPTIONS', undefined, env);
      for (const questionId of Object.keys(WALLET_RECOVERY_FIELDS)) {
        if (!hashes[questionId]) return jsonResponse(request, { success: false, code: 'WALLET_RECOVERY_NOT_CONFIGURED', error: 'Set up all four Wallet recovery answers first.' }, 409, 'POST, OPTIONS', undefined, env);
        const answer = normalizeWalletRecoveryAnswer(answers[questionId]);
        const answerOk = await verifyAdminPasscodeHashWorker(answer, String(hashes[questionId]));
        if (!answerOk) return jsonResponse(request, { success: false, code: 'INVALID_RECOVERY_ANSWERS', error: 'One or more of your personal recovery answers is incorrect.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const newPin = String(body.newPin || '').trim();
      const confirmPin = String(body.confirmPin || '').trim();
      if (!/^\d{4,6}$/.test(newPin) || newPin !== confirmPin) return jsonResponse(request, { success: false, error: 'Enter matching 4–6 digit PINs.' }, 400, 'POST, OPTIONS', undefined, env);
      const pinHash = await hashAdminPasscodeWorker(newPin);
      const now = nowIso();
      const updated = { ...existing, walletPinHash: pinHash.passcodeHash, walletPinUpdatedAt: now, walletPinFailedAttempts: 0, walletPinLockedUntil: '' };
      const ok = await runUserBatchMutations(usersDb, buildUserMutation(updated));
      if (ok) await recordPrivateAuditLog(usersDb, auth, sanitizeUserRecord(existing, { adminAllowlistEnv: env }), { action: 'WALLET_PIN_RESET', targetType: 'account', targetId: auth.uid, details: 'Wallet PIN reset after Google re-authentication and all four recovery answers verified.' });
      return jsonResponse(request, { success: ok, hasWalletPin: ok }, ok ? 200 : 502, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'verify-wallet-pin') {
      const existing = rawCallerUser || (await findRawUserForAuth(usersDb, auth));
      if (!existing) {
        return jsonResponse(request, { success: false, error: 'Account not found.' }, 404, 'POST, OPTIONS', undefined, env);
      }
      if (!existing.walletPinHash) {
        return jsonResponse(
          request,
          { success: false, code: 'WALLET_PIN_NOT_SET', error: 'Set up your 4–6 digit Wallet PIN before withdrawing.' },
          403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      const lockedMs = existing.walletPinLockedUntil ? Date.parse(String(existing.walletPinLockedUntil)) : 0;
      if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
        const waitSec = Math.max(1, Math.ceil((lockedMs - Date.now()) / 1000));
        return jsonResponse(
          request,
          { success: false, code: 'WALLET_PIN_LOCKED', error: `Wallet PIN locked after too many wrong attempts. Try again in ${waitSec}s.` },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(waitSec) },
          env
        );
      }
      const pinRl = await enforceRateLimit(usersDb, `wpin_ver:${auth.uid}`, 10, 300);
      if (!pinRl.allowed) {
        return jsonResponse(
          request,
          { success: false, code: 'RATE_LIMITED', error: `Too many Wallet PIN attempts. Please wait ${pinRl.retryAfterSec}s.` },
          429,
          'POST, OPTIONS',
          { 'Retry-After': String(pinRl.retryAfterSec) },
          env
        );
      }
      const candidate = String(body.walletPin || '').trim();
      if (!/^\d{4,6}$/.test(candidate)) {
        return jsonResponse(request, { success: false, code: 'WALLET_PIN_REQUIRED', error: 'Enter your 4–6 digit Wallet PIN to confirm this withdrawal.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const ok = await verifyAdminPasscodeHashWorker(candidate, String(existing.walletPinHash));
      if (!ok) {
        const fails = Number(existing.walletPinFailedAttempts || 0) + 1;
        const lockedUntil = fails >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : '';
        await runUserBatchMutations(
          usersDb,
          buildUserMutation({
            ...existing,
            walletPinFailedAttempts: fails,
            walletPinLockedUntil: lockedUntil,
          })
        );
        return jsonResponse(
          request,
          {
            success: false,
            code: fails >= 5 ? 'WALLET_PIN_LOCKED' : 'INVALID_WALLET_PIN',
            remainingAttempts: Math.max(0, 5 - fails),
            error: fails >= 5
              ? 'Too many incorrect Wallet PIN attempts. Locked for 15 minutes.'
              : `Incorrect Wallet PIN (${Math.max(0, 5 - fails)} attempt(s) left).`,
          },
          fails >= 5 ? 429 : 403,
          'POST, OPTIONS',
          undefined,
          env
        );
      }
      if (Number(existing.walletPinFailedAttempts || 0) > 0 || existing.walletPinLockedUntil) {
        await runUserBatchMutations(
          usersDb,
          buildUserMutation({
            ...existing,
            walletPinFailedAttempts: 0,
            walletPinLockedUntil: '',
          })
        );
      }
      return jsonResponse(request, { success: true, verified: true, hasWalletPin: true }, 200, 'POST, OPTIONS', undefined, env);
    }

    if (postAction === 'audit-log' || postAction === 'admin-audit-log') {
      if (!callerIsAdmin) {
        return jsonResponse(request, { success: false, error: 'Administrator permission required.' }, 403, 'POST, OPTIONS', undefined, env);
      }
      const incoming = body.auditLog && typeof body.auditLog === 'object' ? body.auditLog : body;
      const logAction = sanitizePlainTextInput(incoming.action || '', 120);
      const targetType = sanitizePlainTextInput(incoming.targetType || 'setting', 60) || 'setting';
      const targetId = sanitizePlainTextInput(incoming.targetId || '', 160);
      const details = sanitizePlainTextInput(incoming.details || '', 1000);
      if (!logAction || containsDangerousMarkup(`${logAction} ${details}`)) {
        return jsonResponse(request, { success: false, error: 'Valid audit log action is required.' }, 400, 'POST, OPTIONS', undefined, env);
      }
      const rec = await recordPrivateAuditLog(usersDb, auth, callerUser, {
        action: logAction,
        targetType,
        targetId,
        details,
      });
      return jsonResponse(
        request,
        { success: Boolean(rec), configured: true, auditLog: rec },
        rec ? 201 : 502,
        'POST, OPTIONS',
        undefined,
        env
      );
    }

    return jsonResponse(
      request,
      {
        success: false,
        error: 'Action not permitted on Private Account Worker.',
      },
      403,
      'POST, OPTIONS',
      undefined,
      env
    );
  }

  return jsonResponse(request, { success: false, error: 'Method not allowed' }, 405, 'GET, POST, OPTIONS', undefined, env);
}

export default {
  async fetch(request: Request, env: AccountWorkerEnv): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildPrivateCorsHeaders(request, 'GET, POST, DELETE, OPTIONS', env) });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/health' || pathname === '/health') {
      return jsonResponse(
        request,
        {
          ok: true,
          service: 'kumpi-account-worker',
        },
        200,
        'GET, OPTIONS',
        undefined,
        env
      );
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
      return jsonResponse(
        request,
        {
          ok: true,
          service: 'kumpi-account-worker',
          notice: 'Private User Accounts & Private Identity Files Worker (Owner & Admin Access Only).',
        },
        200,
        'GET, POST, OPTIONS',
        undefined,
        env
      );
    }

    return jsonResponse(request, { success: false, error: 'Endpoint not found on Private Account Worker.' }, 404, 'GET, POST, DELETE, OPTIONS', undefined, env);
  },
};
