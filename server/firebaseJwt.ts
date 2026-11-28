import crypto from 'crypto';

export const FIREBASE_PROJECT_ID = 'deductive-falcon-m3kqt';
export const ADMIN_EMAIL = 'saviorquest3@gmail.com';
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

  const res = await fetch(GOOGLE_JWK_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    if (jwkCache?.keys.size) return jwkCache.keys;
    throw new Error(`Failed to load Firebase public keys (${res.status})`);
  }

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
  jwkCache = { keys: map, expiresAtMs: now + ttlMs };
  return map;
}

const MAX_BEARER_TOKEN_CHARS = 8192;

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
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Cache-Control',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && isAllowedBrowserOrigin(origin, extraAllowedOrigins)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export async function verifyFirebaseIdToken(token: string | undefined | null): Promise<VerifiedFirebaseToken | null> {
  if (!token || typeof token !== 'string') return null;
  const clean = token.trim();
  if (!clean || clean.length > MAX_BEARER_TOKEN_CHARS) return null;
  const parts = clean.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
      typ?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    if (header.typ && header.typ !== 'JWT') return null;

    const payload = JSON.parse(decodeBase64UrlToBuffer(parts[1]).toString('utf8')) as Record<string, any>;
    const nowSec = Math.floor(Date.now() / 1000);

    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIss) return null;
    if (typeof payload.sub !== 'string' || !/^[A-Za-z0-9_.:-]{4,128}$/.test(payload.sub)) return null;
    if (payload.user_id !== undefined && payload.user_id !== payload.sub) return null;
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) return null;
    if (typeof payload.auth_time !== 'number' || !Number.isFinite(payload.auth_time) || payload.auth_time <= 0 || payload.auth_time > nowSec + 60) {
      return null;
    }

    let keys = await loadFirebasePublicKeys(false);
    let pubKey = keys.get(header.kid);
    if (!pubKey) {
      keys = await loadFirebasePublicKeys(true);
      pubKey = keys.get(header.kid);
    }
    if (!pubKey) return null;

    const signedContent = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = decodeBase64UrlToBuffer(parts[2]);
    const valid = crypto.verify('RSA-SHA256', signedContent, pubKey, signature);
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      emailVerified: Boolean(payload.email_verified),
      name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture.trim() : undefined,
      signInProvider: typeof payload.firebase?.sign_in_provider === 'string' ? payload.firebase.sign_in_provider : undefined,
    };
  } catch {
    return null;
  }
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
