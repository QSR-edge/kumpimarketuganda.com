import crypto from 'crypto';

export const FIREBASE_PROJECT_ID = 'kumpimarketuganda';
export const ADMIN_EMAIL = 'saviorquest3@gmail.com';
export const GMAIL_ONLY_RE = /^[^\s@]+@gmail\.com$/i;
export const GMAIL_ONLY_ERROR = 'Only @gmail.com email addresses are allowed.';

export function isAllowedGmailEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 254) return false;
  return GMAIL_ONLY_RE.test(clean);
}

const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  signInProvider?: string;
}

interface JwkCacheEntry {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

let jwkCache: JwkCacheEntry | null = null;

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function loadFirebasePublicKeys(forceRefresh = false): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (!forceRefresh && jwkCache && now < jwkCache.expiresAtMs && jwkCache.keys.size > 0) {
    return jwkCache.keys;
  }

  let lastStatus = 0;
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(GOOGLE_JWK_URL, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.ok) {
        const cc = res.headers.get('cache-control') || '';
        const maxAgeMatch = cc.match(/max-age=(\d+)/i);
        const ttlMs = maxAgeMatch ? Math.max(60, Math.min(21600, Number(maxAgeMatch[1]))) * 1000 : 3600 * 1000;

        const data = (await res.json()) as { keys?: Array<Record<string, any>> };
        const map = new Map<string, crypto.KeyObject>();
        for (const jwk of data.keys || []) {
          if (jwk && typeof jwk.kid === 'string') {
            try {
              const keyObj = crypto.createPublicKey({ key: jwk as any, format: 'jwk' });
              map.set(jwk.kid, keyObj);
            } catch {}
          }
        }
        if (map.size > 0) {
          jwkCache = { keys: map, expiresAtMs: now + ttlMs };
          return map;
        }
      } else {
        lastStatus = res.status;
      }
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  if (!forceRefresh && jwkCache?.keys.size) return jwkCache.keys;
  throw lastErr instanceof Error
    ? lastErr
    : new Error(`Failed to load Firebase public keys (${lastStatus || 'network_error'})`);
}

const MAX_BEARER_TOKEN_CHARS = 16384;

export function isAllowedBrowserOrigin(origin: string, extraAllowedOrigins?: string): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    if (u.protocol === 'capacitor:' || u.protocol === 'ionic:') return true;
    if ((u.protocol === 'http:' || u.protocol === 'https:') && (host === 'localhost' || host === '127.0.0.1')) {
      return true;
    }
    if (u.protocol !== 'https:') return false;
    const rawExtra = extraAllowedOrigins ?? process.env.ALLOWED_ORIGINS ?? '';
    if (rawExtra) {
      const extra = String(rawExtra)
        .split(/[\s,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (extra.includes(origin.toLowerCase()) || extra.includes(host)) return true;
    }
    return (
      host === 'kumpimarketuganda.com' ||
      host === 'www.kumpimarketuganda.com' ||
      host.endsWith('.kumpimarketuganda.com') ||
      host === 'kumpimarketaccountworker.saviorquest3.workers.dev' ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.run.app')
    );
  } catch {
    return false;
  }
}

export function getCorsHeaders(
  originHeader?: string | string[],
  methods = 'GET, POST, DELETE, OPTIONS',
  extraAllowedOrigins?: string
): Record<string, string> {
  const origin = (Array.isArray(originHeader) ? originHeader[0] : originHeader || '').trim();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Cache-Control, X-Admin-Passcode-Token',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && isAllowedBrowserOrigin(origin, extraAllowedOrigins)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export interface FirebaseTokenVerifyResult {
  auth: VerifiedFirebaseToken | null;
  jwkUnavailable: boolean;
}

export async function verifyFirebaseIdTokenDetailed(
  token: string | undefined | null
): Promise<FirebaseTokenVerifyResult> {
  if (!token || typeof token !== 'string') return { auth: null, jwkUnavailable: false };
  const clean = token.trim();
  if (!clean || clean.length > MAX_BEARER_TOKEN_CHARS) return { auth: null, jwkUnavailable: false };
  const parts = clean.split('.');
  if (parts.length !== 3) return { auth: null, jwkUnavailable: false };

  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
      typ?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return { auth: null, jwkUnavailable: false };
    if (header.typ && header.typ !== 'JWT') return { auth: null, jwkUnavailable: false };

    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[1]).toString('utf8')) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);

    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIss) return { auth: null, jwkUnavailable: false };
    if (typeof payload.sub !== 'string' || !/^[A-Za-z0-9_.:-]{4,128}$/.test(payload.sub)) return { auth: null, jwkUnavailable: false };
    if (payload.user_id !== undefined && payload.user_id !== payload.sub) return { auth: null, jwkUnavailable: false };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) return { auth: null, jwkUnavailable: false };
    if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) return { auth: null, jwkUnavailable: false };
    if (typeof payload.auth_time !== 'number' || !Number.isFinite(payload.auth_time) || payload.auth_time <= 0 || payload.auth_time > nowSec + 300) {
      return { auth: null, jwkUnavailable: false };
    }

    let keys: Map<string, crypto.KeyObject>;
    try {
      keys = await loadFirebasePublicKeys(false);
    } catch {
      return { auth: null, jwkUnavailable: true };
    }
    let pubKey = keys.get(header.kid);
    if (!pubKey) {
      try {
        keys = await loadFirebasePublicKeys(true);
      } catch {
        return { auth: null, jwkUnavailable: true };
      }
      pubKey = keys.get(header.kid);
    }
    if (!pubKey) return { auth: null, jwkUnavailable: false };

    const signedContent = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = decodeBase64UrlToBuffer(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signedContent, pubKey, signature);
    if (!valid) return { auth: null, jwkUnavailable: false };

    return {
      jwkUnavailable: false,
      auth: {
        uid: payload.sub,
        email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
        emailVerified: Boolean(payload.email_verified),
        name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
        picture: typeof payload.picture === 'string' ? payload.picture.trim() : undefined,
        signInProvider: typeof payload.firebase?.sign_in_provider === 'string' ? payload.firebase.sign_in_provider : undefined,
      },
    };
  } catch {
    return { auth: null, jwkUnavailable: false };
  }
}

export async function verifyFirebaseIdToken(token: string | undefined | null): Promise<VerifiedFirebaseToken | null> {
  const result = await verifyFirebaseIdTokenDetailed(token);
  return result.auth;
}

export function extractBearerToken(authHeader: string | string[] | undefined): string | null {
  if (!authHeader) return null;
  const val = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!val || typeof val !== 'string') return null;
  if (val.length > MAX_BEARER_TOKEN_CHARS + 16) return null;
  const match = val.match(/^Bearer\s+([^\s]+)$/i);
  return match && match[1].length <= MAX_BEARER_TOKEN_CHARS ? match[1].trim() : null;
}

export function isAdminToken(auth: VerifiedFirebaseToken | null): boolean {
  return Boolean(auth && auth.emailVerified && auth.email && auth.email.toLowerCase() === ADMIN_EMAIL);
}

const ADMIN_PASSCODE_PBKDF2_ITERATIONS = 100_000;
const ADMIN_UNLOCK_TOKEN_TTL_SEC = 12 * 60 * 60;

function encodeBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function hashAdminPasscode(passcode: string): { passcodeHash: string; salt: string } {
  const saltBytes = crypto.randomBytes(16);
  const saltHex = saltBytes.toString('hex');
  const dk = crypto.pbkdf2Sync(passcode, saltBytes, ADMIN_PASSCODE_PBKDF2_ITERATIONS, 32, 'sha256');
  const hashHex = dk.toString('hex');
  return {
    salt: saltHex,
    passcodeHash: `pbkdf2_sha256$${ADMIN_PASSCODE_PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`,
  };
}

export function verifyAdminPasscodeHash(passcode: string, storedHash: string): boolean {
  if (!passcode || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  if (!/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{64}$/i.test(expectedHex)) return false;
  try {
    const saltBytes = Buffer.from(saltHex, 'hex');
    const expectedBytes = Buffer.from(expectedHex, 'hex');
    const actualBytes = crypto.pbkdf2Sync(passcode, saltBytes, iterations, 32, 'sha256');
    if (actualBytes.length !== expectedBytes.length) return false;
    return crypto.timingSafeEqual(actualBytes, expectedBytes);
  } catch {
    return false;
  }
}

export function hashWalletPin(pin: string): string {
  return hashAdminPasscode(pin).passcodeHash;
}

export function verifyWalletPinHash(pin: string, storedHash: string): boolean {
  return verifyAdminPasscodeHash(pin, storedHash);
}

export function constantTimeCompareStrings(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function signAdminUnlockToken(
  auth: VerifiedFirebaseToken,
  hmacSecret: string,
  ttlSec = ADMIN_UNLOCK_TOKEN_TTL_SEC
): { unlockToken: string; expiresAt: string } {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + Math.max(60, ttlSec);
  const payload = {
    uid: auth.uid,
    email: auth.email.toLowerCase(),
    scope: 'admin_panel',
    iat: nowSec,
    exp: expSec,
  };
  const encodedPayload = encodeBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const sig = crypto.createHmac('sha256', hmacSecret).update(encodedPayload, 'utf8').digest();
  const unlockToken = `${encodedPayload}.${encodeBase64Url(sig)}`;
  return {
    unlockToken,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

export function verifyAdminUnlockToken(
  tokenHeader: string | string[] | undefined,
  auth: VerifiedFirebaseToken | null,
  hmacSecret: string
): boolean {
  if (!auth || !isAdminToken(auth) || !hmacSecret || !tokenHeader) return false;
  const raw = (Array.isArray(tokenHeader) ? tokenHeader[0] : tokenHeader).trim();
  if (!raw || raw.length > 2048) return false;
  const parts = raw.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  try {
    const expectedSig = crypto.createHmac('sha256', hmacSecret).update(parts[0], 'utf8').digest();
    const actualSig = decodeBase64UrlToBuffer(parts[1]);
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return false;
    }
    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as Record<string, any>;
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

