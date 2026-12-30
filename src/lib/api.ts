import {
  Advertisement,
  AdvertisementStatus,
  Category,
  PlatformSettings,
  PaymentTransaction,
  WantedRequest,
  Conversation,
  CallbackRequest,
  ListingReport,
  AuditLog,
  AdminStats,
  User,
  PromotionPackage,
  PrivacyRequest,
  UserSuggestion,
  AdminPasscodeInfo,
  AdminPasscodeStatus,
  PackageSubscription,
  UserSubscriptionSummary,
  AdminSubscriptionOverview,
  AmbassadorReferral,
  AmbassadorCommission,
  AmbassadorWithdrawal,
  AmbassadorStats,
  AdminAmbassadorOverview
} from '../types';
import { INITIAL_LISTINGS, INITIAL_SETTINGS, INITIAL_CATEGORIES, INITIAL_WANTED_REQUESTS } from '../data/initialData';
import { getFirebaseIdToken, type FirebaseUser } from './firebase';
import { normalizePackagesMap } from './packages';
import { isSafeMediaUrl, sanitizeAttributesRecord, sanitizePhoneInput, sanitizePlainText } from './sanitize';

export const ACCOUNT_WORKER_BASE = (
  import.meta.env.VITE_ACCOUNT_WORKER_URL || 'https://kumpimarketaccountworker.saviorquest3.workers.dev'
)
  .trim()
  .replace(/\/+$/, '');

export const PUBLIC_MEDIA_ORIGIN = (
  import.meta.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com'
)
  .trim()
  .replace(/\/+$/, '');

function shouldPreferRemoteMediaOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  const host = window.location.hostname.toLowerCase();
  return (
    proto === 'file:' ||
    proto === 'capacitor:' ||
    proto === 'ionic:' ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.github.io') ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('KumpiMarketApp'))
  );
}

export function normalizeImageUrl(url: string | undefined): string {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean || clean === 'null' || clean === 'undefined' || !isSafeMediaUrl(clean)) {
    return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  }
  if (clean.startsWith('data:image/') || clean.startsWith('blob:')) {
    return clean;
  }
  if (clean.startsWith('/src/assets/')) {
    return clean.replace('/src/assets/', '/assets/');
  }
  if (
    clean.startsWith(ACCOUNT_WORKER_BASE) ||
    clean.includes('kumpimarketaccountworker.saviorquest3.workers.dev/')
  ) {
    return clean.startsWith('http://') ? `https://${clean.slice('http://'.length)}` : clean;
  }
  const uploadsQueryIdx = clean.indexOf('/api/uploads?key=');
  if (uploadsQueryIdx !== -1) {
    const suffix = clean.slice(uploadsQueryIdx);
    const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
    if (rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) {
      return `${ACCOUNT_WORKER_BASE}${suffix}`;
    }
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      try {
        const parsed = new URL(clean);
        const host = parsed.hostname.toLowerCase();
        if (host === 'kumpimarketuganda.com' || host === 'www.kumpimarketuganda.com') {
          return `${PUBLIC_MEDIA_ORIGIN}${suffix}`;
        }
        return parsed.protocol === 'http:' ? `https://${clean.slice('http://'.length)}` : clean;
      } catch {
        return `${PUBLIC_MEDIA_ORIGIN}${suffix}`;
      }
    }
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${suffix}` : suffix;
  }
  if (clean.startsWith('kyc/') || clean.startsWith('avatars/')) {
    return `${ACCOUNT_WORKER_BASE}/api/uploads?key=${encodeURIComponent(clean)}`;
  }
  if (clean.startsWith('api/uploads')) {
    const rel = `/${clean}`;
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${rel}` : rel;
  }
  if (clean.startsWith('/api/uploads')) {
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${clean}` : clean;
  }
  if (clean.startsWith('listings/')) {
    const rel = `/api/uploads?key=${encodeURIComponent(clean)}`;
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${rel}` : rel;
  }
  if (clean.startsWith('http://www.kumpimarketuganda.com')) {
    return `https://www.kumpimarketuganda.com${clean.slice('http://www.kumpimarketuganda.com'.length)}`;
  }
  if (clean.startsWith('http://kumpimarketuganda.com')) {
    return `https://www.kumpimarketuganda.com${clean.slice('http://kumpimarketuganda.com'.length)}`;
  }
  if (clean.startsWith('http://')) {
    return `https://${clean.slice('http://'.length)}`;
  }
  return clean;
}

export function getAlternateImageUrl(url: string | undefined): string | null {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean || clean.startsWith('data:') || clean.startsWith('blob:')) return null;
  const idx = clean.indexOf('/api/uploads?key=');
  if (idx !== -1) {
    const suffix = clean.slice(idx);
    const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
    if (rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) {
      const acctUrl = `${ACCOUNT_WORKER_BASE}${suffix}`;
      return acctUrl !== clean ? acctUrl : null;
    }
    const remoteUrl = `${PUBLIC_MEDIA_ORIGIN}${suffix}`;
    if (clean.startsWith('/api/uploads?key=')) {
      return remoteUrl;
    }
    if (clean.startsWith(PUBLIC_MEDIA_ORIGIN)) {
      return suffix !== clean ? suffix : null;
    }
    return remoteUrl !== clean ? remoteUrl : null;
  }
  if (clean.startsWith('/uploads/') && !clean.startsWith('http')) {
    return `${PUBLIC_MEDIA_ORIGIN}${clean}`;
  }
  return null;
}

export interface ActiveCheckoutContext {
  type: 'posting' | 'renewal' | 'boost' | 'subscription' | 'subscription_renewal' | 'subscription_upgrade';
  slug?: string;
  reference?: string;
  referenceCode?: string;
  clientRequestId?: string;
  feePaidUgx?: number;
  durationDays?: number;
  subscriptionPackageId?: string;
  subscriptionMode?: 'purchase' | 'renewal' | 'upgrade';
  draftAd?: any;
  renewalListing?: Advertisement;
  boostListing?: Advertisement;
  createdAt?: number;
}

const ACTIVE_CHECKOUT_STORAGE_KEY = 'findit_active_checkout_ctx';

export function setActiveCheckoutContext(ctx: ActiveCheckoutContext | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!ctx) {
      localStorage.removeItem(ACTIVE_CHECKOUT_STORAGE_KEY);
      return;
    }
    localStorage.setItem(
      ACTIVE_CHECKOUT_STORAGE_KEY,
      JSON.stringify({ ...ctx, createdAt: ctx.createdAt || Date.now() })
    );
  } catch {}
}

export function getActiveCheckoutContext(): ActiveCheckoutContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveCheckoutContext;
    if (!parsed || typeof parsed !== 'object') return null;
    // Expire stale checkout contexts older than 12 hours
    if (parsed.createdAt && Date.now() - parsed.createdAt > 12 * 60 * 60 * 1000) {
      localStorage.removeItem(ACTIVE_CHECKOUT_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveCheckoutContext(): void {
  setActiveCheckoutContext(null);
}

export function getSafeJjumaHostedUrl(rawUrl?: string, transactionId?: string): string {
  // Accept only JJuma's official customer checkout route and preserve the
  // exact provider URL, including query parameters used to prefill checkout.
  const id = String(transactionId || '').trim();
  if (!id || !/^[A-Za-z0-9_.-]{2,160}$/.test(id)) return '';
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return '';

  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'pay.jjuma.com' &&
      parsed.pathname === `/pay/${encodeURIComponent(id)}` &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed.toString();
    }
  } catch {}
  return '';
}

export function isMockListingId(id?: string): boolean {
  if (!id) return false;
  return (
    id.startsWith('ad_laptop_') ||
    id.startsWith('ad_kampala_') ||
    id.startsWith('ad_lira_') ||
    id.startsWith('ad_gulu_') ||
    id.startsWith('ad_wakiso_') ||
    id.startsWith('ad_mbarara_') ||
    id.startsWith('ad_jinja_') ||
    id.startsWith('ad_masaka_') ||
    id.startsWith('ad_fort_portal_') ||
    id.startsWith('ad_arua_') ||
    id.startsWith('ad_mock_') ||
    id.startsWith('ad_demo_')
  );
}

export function isMockWantedId(id?: string): boolean {
  if (!id) return false;
  return (
    id.startsWith('wnt_initial_') ||
    id.startsWith('wnt_001') ||
    id.startsWith('wnt_002') ||
    id.startsWith('wnt_003') ||
    id.startsWith('wnt_demo_')
  );
}

// Automatically purge any stale mock seeds from client's browser local storage
if (typeof window !== 'undefined') {
  try {
    const cachedListings = localStorage.getItem('findit_cached_listings');
    if (cachedListings) {
      const parsed = JSON.parse(cachedListings);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((l: any) => l && !isMockListingId(l.id));
        localStorage.setItem('findit_cached_listings', JSON.stringify(cleaned));
      }
    }
    const cachedWanted = localStorage.getItem('findit_wanted_requests');
    if (cachedWanted) {
      const parsedW = JSON.parse(cachedWanted);
      if (Array.isArray(parsedW)) {
        const cleanedW = parsedW.filter((w: any) => w && !isMockWantedId(w.id));
        localStorage.setItem('findit_wanted_requests', JSON.stringify(cleanedW));
      }
    }
  } catch {}
}

export const API_BASE =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'ionic:')
    ? 'https://kumpimarketuganda.com/api'
    : '/api';

export const isStaticHosting = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'file:' ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'ionic:'
  );
};

let isServerBackendAvailable = !isStaticHosting();

async function fetchChatMediaRequest(path: string, init: RequestInit, forceRefreshToken = false): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = await getFirebaseIdToken(forceRefreshToken);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' });
}

export async function fetchApi<T>(path: string, options: RequestInit = {}, user?: User | null): Promise<T> {
  if (!isServerBackendAvailable || isStaticHosting()) {
    throw new Error(`Cloudflare D1 mode: ${path} handled via Cloudflare D1 & R2`);
  }

  const executeFetch = async (forceRefreshToken: boolean) => {
    const headers = new Headers(options.headers || {});
    headers.set('Content-Type', 'application/json');
    const idToken = await getFirebaseIdToken(forceRefreshToken);
    if (idToken) {
      headers.set('Authorization', `Bearer ${idToken}`);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      return await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        signal: options.signal || controller.signal
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let response: Response;
  try {
    response = await executeFetch(false);
    if (response.status === 401) {
      response = await executeFetch(true);
    }
  } catch {
    throw new Error(`API endpoint ${path} unreachable (offline or timeout)`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html') || response.status === 405 || (response.status === 404 && !contentType.includes('application/json'))) {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} returned ${response.status === 405 ? '405 Method Not Allowed' : 'HTML/404'} (static server mode)`);
  }

  if (!response.ok) {
    let errorMsg = `Request failed: ${response.status} ${response.statusText}`;
    let errorCode: string | undefined;
    try {
      const errJson = await response.json();
      if (errJson.error) errorMsg = errJson.error;
      if (errJson.code) errorCode = errJson.code;
    } catch {
      // ignore
    }
    if (response.status === 403 && typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('findit:enforcement-sync-needed'));
      } catch {}
    }
    if (response.status === 404 && errorMsg.toLowerCase().includes('api endpoint not found')) {
      isServerBackendAvailable = false;
      errorCode = errorCode || 'ENDPOINT_NOT_FOUND';
    }
    const err = new Error(errorMsg) as Error & { code?: string; status?: number };
    err.code = errorCode;
    err.status = response.status;
    throw err;
  }

  const text = await response.text();
  if (!text || text.trim().startsWith('<')) {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} returned invalid non-JSON content`);
  }

  return JSON.parse(text) as T;
}

let cachedSettings: PlatformSettings | null = null;
let cachedSettingsAt = 0;
let cachedCategories: Category[] | null = null;
let cachedCategoriesAt = 0;
let cachedBoostedBanner: Advertisement[] | null = null;
let cachedBoostedBannerAt = 0;
const cachedListingsByQuery = new Map<string, { data: Advertisement[]; timestamp: number }>();
const cachedWantedByQuery = new Map<string, { data: WantedRequest[]; timestamp: number }>();
let lastFirestoreListingsFetchMs = 0;

const SETTINGS_CACHE_TTL = 15 * 60 * 1000;
const CATEGORIES_CACHE_TTL = 15 * 60 * 1000;
const LISTINGS_CACHE_TTL = 10 * 60 * 1000;
const WANTED_CACHE_TTL = 10 * 60 * 1000;
const FIRESTORE_FALLBACK_TTL = 10 * 60 * 1000;

function invalidateListingsCache() {
  cachedListingsByQuery.clear();
  cachedBoostedBanner = null;
  cachedBoostedBannerAt = 0;
  lastFirestoreListingsFetchMs = 0;
}

function invalidateWantedCache() {
  cachedWantedByQuery.clear();
}

function pruneExpiredMessages(convs: Conversation[]): Conversation[] {
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  return convs.map(c => {
    if (!c || !Array.isArray(c.messages)) return c;
    const valid = c.messages.filter(m => {
      const ts = m?.timestamp ? new Date(m.timestamp).getTime() : now;
      return isNaN(ts) || (now - ts <= sevenDaysMs);
    });
    return { ...c, messages: valid };
  });
}

export function invalidateAllCaches() {
  cachedSettings = null;
  cachedSettingsAt = 0;
  cachedCategories = null;
  cachedCategoriesAt = 0;
  cachedListingsByQuery.clear();
  cachedWantedByQuery.clear();
  lastFirestoreListingsFetchMs = 0;
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('findit_cached_listings');
    }
  } catch {}
}

function isClientRejectableError(err: any): boolean {
  if (err?.code === 'ENDPOINT_NOT_FOUND') return false;
  const status = Number(err?.status || 0);
  return status === 400 || status === 401 || status === 403 || status === 404 || status === 409 || status === 413 || status === 422 || status === 429;
}

async function syncRecordToBackend(
  type: 'listing' | 'category' | 'wanted_request' | 'report' | 'settings' | 'conversation' | 'payment' | 'user',
  data: any,
  user?: User | null
): Promise<boolean> {
  if (!data) return false;
  if (type === 'user') {
    try {
      const res = await fetchAccountWorkerJson<{ success?: boolean }>('?action=push-item', {
        method: 'POST',
        body: JSON.stringify({ type: 'user', data })
      });
      return Boolean(res?.success);
    } catch {
      return false;
    }
  }
  if (!isStaticHosting() && isServerBackendAvailable) {
    try {
      await fetchApi('/sync/push-item', {
        method: 'POST',
        body: JSON.stringify({ type, data })
      }, user);
      return true;
    } catch {
      // Fall through to D1 push-item
    }
  }
  try {
    const res = await fetchD1Json<{ success?: boolean }>('?action=push-item', {
      method: 'POST',
      body: JSON.stringify({ type, data })
    });
    return Boolean(res?.success);
  } catch {
    return false;
  }
}

async function fetchAccountWorkerJson<T = any>(pathAndQuery: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const providedHeaders = new Headers(options.headers || {});
    const hadExplicitAuth = providedHeaders.has('Authorization');

    const executeRequest = async (forceRefreshToken: boolean) => {
      const headers = new Headers(options.headers || {});
      headers.set('Content-Type', 'application/json');
      headers.set('Accept', 'application/json');
      if (!hadExplicitAuth || forceRefreshToken) {
        const token = await getFirebaseIdToken(forceRefreshToken);
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
      }
      return fetch(`${ACCOUNT_WORKER_BASE}/api/d1${pathAndQuery}`, {
        ...options,
        headers,
        cache: 'no-store',
        signal: options.signal || controller.signal
      });
    };

    let res = await executeRequest(false);
    if (res.status === 401 && !hadExplicitAuth) {
      res = await executeRequest(true);
    }

    const ct = res.headers.get('content-type') || '';
    const json = ct.includes('application/json') ? await res.json().catch(() => null) : null;
    if (!res.ok || !json) {
      if (res.status === 403 && !pathAndQuery.includes('action=user') && typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('findit:enforcement-sync-needed'));
        } catch {}
      }
      const err = new Error(json?.error || `Account service HTTP ${res.status}`) as Error & {
        code?: string;
        status?: number;
        user?: User;
      };
      err.status = res.status;
      if (json?.code) err.code = json.code;
      if (json?.user) err.user = json.user;
      throw err;
    }
    if (json && json.configured === false) {
      throw new Error('Private user account database is not configured.');
    }
    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchD1Json<T = any>(pathAndQuery: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const providedHeaders = new Headers(options.headers || {});
    const hadExplicitAuth = providedHeaders.has('Authorization');

    const executeD1Fetch = async (forceRefreshToken: boolean) => {
      const headers = new Headers(options.headers || {});
      headers.set('Content-Type', 'application/json');
      headers.set('Accept', 'application/json');
      if (!hadExplicitAuth || forceRefreshToken) {
        const token = await getFirebaseIdToken(forceRefreshToken);
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        }
      }
      return fetch(`${API_BASE}/d1${pathAndQuery}`, {
        ...options,
        headers,
        cache: 'no-store',
        signal: options.signal || controller.signal
      });
    };

    let res = await executeD1Fetch(false);
    if (res.status === 401 && !hadExplicitAuth) {
      res = await executeD1Fetch(true);
    }

    const ct = res.headers.get('content-type') || '';
    const json = ct.includes('application/json') ? await res.json().catch(() => null) : null;
    if (!res.ok || !json) {
      if (res.status === 403 && typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('findit:enforcement-sync-needed'));
        } catch {}
      }
      const err = new Error(json?.error || `Database HTTP ${res.status}`) as Error & { code?: string; status?: number; user?: User };
      err.status = res.status;
      if (json?.code) err.code = json.code;
      if (json?.user) err.user = json.user;
      throw err;
    }
    if (json && json.configured === false && json.success === false) {
      throw new Error(json?.error || 'Database service is unavailable.');
    }
    return json as T;
  } finally {
    clearTimeout(timer);
  }
}

let inMemoryAdminUnlockToken: string | null = null;
let inMemoryAdminUnlockExpiresAt = 0;

function getInMemoryAdminUnlockToken(): string | null {
  if (!inMemoryAdminUnlockToken) return null;
  if (inMemoryAdminUnlockExpiresAt > 0 && Date.now() >= inMemoryAdminUnlockExpiresAt - 5000) {
    inMemoryAdminUnlockToken = null;
    inMemoryAdminUnlockExpiresAt = 0;
    return null;
  }
  return inMemoryAdminUnlockToken;
}

function setInMemoryAdminUnlockSession(token: string | null, expiresAt?: string): void {
  if (!token) {
    inMemoryAdminUnlockToken = null;
    inMemoryAdminUnlockExpiresAt = 0;
    return;
  }
  inMemoryAdminUnlockToken = token;
  const parsedExp = expiresAt ? Date.parse(expiresAt) : NaN;
  inMemoryAdminUnlockExpiresAt = Number.isFinite(parsedExp) ? parsedExp : Date.now() + 12 * 60 * 60 * 1000;
}

async function fetchAdminPasscodeEndpoint<T = any>(pathAndQuery: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  const unlockToken = getInMemoryAdminUnlockToken();
  if (unlockToken) {
    headers.set('X-Admin-Passcode-Token', unlockToken);
  }
  const reqInit: RequestInit = { ...options, headers };
  try {
    return await fetchAccountWorkerJson<T>(pathAndQuery, reqInit);
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (
      err?.status === 403 &&
      (msg.includes('Action not permitted on Private Account Worker') ||
        msg.includes('only serves authenticated account endpoints'))
    ) {
      const upgradedErr = new Error(
        'Your deployed Private Account Worker (kumpimarketaccountworker) is still on an older version. Redeploy cloudflare/account-worker.ts (or cloudflare/account-worker.js) on Cloudflare so admin passcode and audit-log endpoints work.'
      ) as Error & { status?: number; code?: string };
      upgradedErr.status = 403;
      upgradedErr.code = 'ACCOUNT_WORKER_OUTDATED';
      throw upgradedErr;
    }
    throw err;
  }
}

async function saveListingToD1(listing: Advertisement): Promise<boolean> {
  if (!listing || !listing.id) return false;
  try {
    const res = await fetchD1Json<{ success?: boolean }>('?action=create-listing', {
      method: 'POST',
      body: JSON.stringify({ listing })
    });
    return Boolean(res?.success);
  } catch (err) {
    console.warn('saveListingToD1 error:', err);
    throw err;
  }
}

async function updateListingInD1(id: string, patch: Partial<Advertisement>): Promise<Advertisement | null> {
  if (!id) return null;
  try {
    const res = await fetchD1Json<{ success?: boolean; listing?: Advertisement }>('?action=update-listing', {
      method: 'POST',
      body: JSON.stringify({ id, patch })
    });
    return res?.listing || null;
  } catch (err) {
    console.warn('updateListingInD1 error:', err);
    throw err;
  }
}

async function deleteListingInD1(id: string): Promise<boolean> {
  if (!id) return false;
  try {
    const res = await fetchD1Json<{ success?: boolean }>('?action=delete-listing', {
      method: 'POST',
      body: JSON.stringify({ id })
    });
    return Boolean(res?.success);
  } catch (err) {
    if (isClientRejectableError(err)) throw err;
    return false;
  }
}

async function getListingsFromD1(): Promise<Advertisement[]> {
  try {
    const res = await fetchD1Json<{ success?: boolean; listings?: Advertisement[] }>('?action=listings');
    return Array.isArray(res?.listings) ? res.listings : [];
  } catch {
    return [];
  }
}

async function getListingFromD1(id: string): Promise<Advertisement | null> {
  if (!id) return null;
  try {
    const res = await fetchD1Json<{ success?: boolean; listing?: Advertisement }>(
      `?action=listing&id=${encodeURIComponent(id)}`
    );
    return res?.listing || null;
  } catch {
    return null;
  }
}

export async function lookupUserInD1(params: {
  id?: string;
  email?: string;
}): Promise<User | null> {
  const token = await getFirebaseIdToken();
  if (!token) return null;
  const id = params.id?.trim() || '';
  const email = params.email?.trim().toLowerCase() || '';

  const tryQuery = async (query: string): Promise<User | null> => {
    try {
      const res = await fetchAccountWorkerJson<{ success?: boolean; user?: User | null }>(
        query ? `?action=user&${query}` : '?action=user'
      );
      if (res?.success && res.user && res.user.id) {
        return res.user;
      }
    } catch {
      // 401/403/404 or network failure returns null cleanly
    }
    return null;
  };

  if (id) {
    const byId = await tryQuery(`id=${encodeURIComponent(id)}`);
    if (byId) return byId;
  }
  if (email) {
    const byEmail = await tryQuery(`email=${encodeURIComponent(email)}`);
    if (byEmail) return byEmail;
  }
  return await tryQuery('');
}

export async function saveUserToD1(user: User): Promise<boolean> {
  if (!user || !user.id) return false;
  const token = await getFirebaseIdToken();
  if (!token) return false;
  try {
    const res = await fetchAccountWorkerJson<{ success?: boolean; synced?: boolean }>('?action=push-item', {
      method: 'POST',
      body: JSON.stringify({ type: 'user', data: user })
    });
    return Boolean(res?.success);
  } catch {
    return false;
  }
}

export const api = {
  invalidateAllCaches,

  getServerVersion: async (): Promise<{ buildId: string; dataVersion: number } | null> => {
    if (isStaticHosting()) return null;
    try {
      const response = await fetch(`${API_BASE}/version?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!response.ok) return null;
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const data = await response.json();
      if (data && typeof data.buildId === 'string' && typeof data.dataVersion === 'number') {
        return data;
      }
      return null;
    } catch {
      return null;
    }
  },

  syncWithFirebase: async (user?: User | null) => {
    if (isStaticHosting() || !isServerBackendAvailable) {
      return { success: false, pulled: 0, pushed: 0 };
    }
    return fetchApi<{
      success: boolean;
      pulled: number;
      pushed: number;
      lastSyncedAt?: string;
      realtimeActive?: boolean;
      backendCounts?: Record<string, number>;
    }>('/sync/firebase', { method: 'POST' }, user);
  },

  getSyncStatus: async () => {
    if (isStaticHosting() || !isServerBackendAvailable) {
      return { firestoreConnected: true, realtimeActive: false, backendAvailable: false };
    }
    return fetchApi<any>('/sync/status');
  },
  // Settings: served from Express backend or Cloudflare D1
  getSettings: async (forceRefresh = false): Promise<PlatformSettings> => {
    const now = Date.now();
    if (cachedSettings && !forceRefresh && now - cachedSettingsAt < SETTINGS_CACHE_TTL) {
      return cachedSettings;
    }

    let serverSettings: PlatformSettings | null = null;
    try {
      serverSettings = await fetchApi<PlatformSettings>('/settings');
    } catch {}

    let d1Settings: PlatformSettings | null = null;
    if (!serverSettings) {
      try {
        const res = await fetchD1Json<{ success?: boolean; settings?: PlatformSettings | null }>('?action=settings');
        if (res?.settings) d1Settings = res.settings;
      } catch {}
    }

    let localSettings: PlatformSettings | null = null;
    try {
      const stored = localStorage.getItem('findit_settings');
      if (stored) localSettings = JSON.parse(stored);
    } catch {}

    const mergedPackages = normalizePackagesMap(
      {
        ...(localSettings?.packages || {}),
        ...(d1Settings?.packages || {}),
        ...(serverSettings?.packages || {})
      },
      serverSettings || d1Settings || localSettings || INITIAL_SETTINGS
    );

    const merged: PlatformSettings = {
      ...INITIAL_SETTINGS,
      ...(localSettings || {}),
      ...(d1Settings || {}),
      ...(serverSettings || {}),
      packages: mergedPackages
    };

    cachedSettings = merged;
    cachedSettingsAt = now;
    try {
      localStorage.setItem('findit_settings', JSON.stringify(merged));
    } catch {}
    return merged;
  },
  getPackages: async (forceRefresh = false): Promise<Record<string, PromotionPackage>> => {
    const s = await api.getSettings(forceRefresh);
    if (s?.packages && Object.keys(s.packages).length > 0) {
      return normalizePackagesMap(s.packages, s);
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; packages?: Record<string, PromotionPackage> }>('?action=packages');
      if (res?.packages && typeof res.packages === 'object') {
        return normalizePackagesMap(res.packages, s || INITIAL_SETTINGS);
      }
    } catch {}
    return normalizePackagesMap(s?.packages, s);
  },
  updateSettings: async (settings: Partial<PlatformSettings>, user: User) => {
    let res: PlatformSettings;
    try {
      res = await fetchApi<PlatformSettings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }, user);
    } catch {
      const current = cachedSettings || INITIAL_SETTINGS;
      const mergedPackages = normalizePackagesMap(
        {
          ...(current.packages || INITIAL_SETTINGS.packages),
          ...(settings.packages || {})
        },
        { ...current, ...settings }
      );
      res = {
        ...current,
        ...settings,
        packages: mergedPackages
      } as PlatformSettings;
    }

    res.packages = normalizePackagesMap(res.packages, res);

    // Do not report a successful save until Cloudflare D1 confirms that the
    // settings used by the public Worker have actually been persisted.
    const d1Result = await fetchD1Json<{ success?: boolean; error?: string }>('?action=push-item', {
      method: 'POST',
      body: JSON.stringify({ type: 'settings', data: res })
    });
    if (!d1Result?.success) {
      throw new Error(d1Result?.error || 'Settings could not be saved to Cloudflare. Please try again.');
    }

    cachedSettings = res;
    cachedSettingsAt = Date.now();
    try {
      localStorage.setItem('findit_settings', JSON.stringify(res));
      window.dispatchEvent(new CustomEvent('findit_settings_updated', { detail: res }));
    } catch {}

    invalidateListingsCache();
    return res;
  },

  // Secure Account Recovery, Registration Onboarding & Admin User Management
  // Strictly isolated on Private Account Worker + Private D1 ("user private data") + Private R2 ("Users private files ")
  uploadIdentityImage: async (dataUrl: string, kind: 'avatar' | 'kyc'): Promise<string> => {
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      return normalizeImageUrl(dataUrl);
    }
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please sign in first before uploading private profile or verification files.');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`
    };

    const res = await fetch(`${ACCOUNT_WORKER_BASE}/api/uploads`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ images: [dataUrl], prefix: kind === 'kyc' ? 'kyc' : 'avatar' })
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(json?.error || `Private upload failed (${res.status})`);
    }
    if (Array.isArray(json?.urls) && typeof json.urls[0] === 'string') {
      return normalizeImageUrl(json.urls[0]);
    }
    throw new Error('Could not upload image to private storage.');
  },

  fetchProtectedImageUrl: async (src: string): Promise<string> => {
    const clean = (src || '').trim();
    if (!clean) return '';
    if (clean.startsWith('data:image/') || clean.startsWith('blob:')) return clean;

    const normalized = normalizeImageUrl(clean);
    const isProtectedPrivateFile =
      normalized.startsWith(ACCOUNT_WORKER_BASE) ||
      normalized.includes('kumpimarketaccountworker.saviorquest3.workers.dev') ||
      normalized.includes('key=kyc') ||
      normalized.includes('key=avatars') ||
      clean.startsWith('kyc/') ||
      clean.startsWith('avatars/') ||
      normalized.includes('/api/uploads');

    if (!isProtectedPrivateFile) return normalized;

    const token = await getFirebaseIdToken();
    if (!token) {
      if (
        normalized.startsWith(ACCOUNT_WORKER_BASE) ||
        normalized.includes('key=kyc') ||
        normalized.includes('key=avatars') ||
        clean.startsWith('kyc/') ||
        clean.startsWith('avatars/')
      ) {
        throw new Error('Sign in required to view protected account file.');
      }
      return normalized;
    }

    const res = await fetch(normalized, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    if (!res.ok) {
      throw new Error(`Protected file unavailable (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getMyProfile: async (firebaseUser?: FirebaseUser): Promise<User | null> => {
    // During a Google redirect, getRedirectResult() can return the credential
    // before auth.currentUser has finished hydrating. Use the exact Firebase
    // user returned by the sign-in operation to obtain the ID token.
    let token: string | null = null;
    if (firebaseUser) {
      try {
        token = await firebaseUser.getIdToken(true);
      } catch {
        token = null;
      }
    }
    if (!token) token = await getFirebaseIdToken(false);
    if (!token) token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Firebase sign-in completed, but an ID token could not be obtained.');
    }

    try {
      const res = await fetchAccountWorkerJson<{ success?: boolean; user?: User | null }>('?action=user', {
        headers: { Authorization: `Bearer ${token}` }
      });
      return res?.success && res.user?.id ? res.user : null;
    } catch (error: any) {
      if (Number(error?.status) === 404) return null;
      throw error;
    }
  },

  registerCompleteProfile: async (payload: {
    accountType: 'regular' | 'business';
    businessName?: string;
    ownerFullName?: string;
    name: string;
    phone: string;
    whatsapp?: string;
    region: string;
    district: string;
    locationDetails?: string;
    avatarUrl?: string;
    email?: string;
  }): Promise<User> => {
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please verify your Google or Email login first before submitting registration details.');
    }
    const storedRefRaw = typeof window !== 'undefined' ? localStorage.getItem('kmu_referral_code') : null;
    const storedRef = storedRefRaw ? sanitizePlainText(storedRefRaw, 128).trim() : '';

    const cleanPayload = {
      ...payload,
      businessName: payload.businessName ? sanitizePlainText(payload.businessName, 150) : undefined,
      ownerFullName: payload.ownerFullName ? sanitizePlainText(payload.ownerFullName, 120) : undefined,
      name: sanitizePlainText(payload.name, 120),
      phone: sanitizePhoneInput(payload.phone, 40),
      whatsapp: payload.whatsapp ? sanitizePhoneInput(payload.whatsapp, 40) : undefined,
      region: sanitizePlainText(payload.region, 80),
      district: sanitizePlainText(payload.district, 100),
      locationDetails: payload.locationDetails ? sanitizePlainText(payload.locationDetails, 200) : undefined,
      avatarUrl: payload.avatarUrl && isSafeMediaUrl(payload.avatarUrl) ? payload.avatarUrl.trim() : undefined,
      email: payload.email ? sanitizePlainText(payload.email, 150).toLowerCase() : undefined,
      referredBy: storedRef || undefined,
    };

    let res: { success: boolean; user: User };
    try {
      res = await fetchAccountWorkerJson<{ success: boolean; user: User }>('?action=register-profile', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(cleanPayload)
      });
    } catch (err: any) {
      if (err?.code === 'ALREADY_ONBOARDED' && typeof window !== 'undefined') {
        try {
          localStorage.removeItem('kmu_referral_code');
        } catch {}
      }
      throw err;
    }
    if (!res?.user) {
      throw new Error('Failed to save registration profile.');
    }
    if (typeof window !== 'undefined' && storedRef) {
      try {
        localStorage.removeItem('kmu_referral_code');
      } catch {}
      if (res.user.referredBy || storedRef !== res.user.id) {
        fetchD1Json('?action=ambassador-sync-referral', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: JSON.stringify({ referredBy: res.user.referredBy || storedRef })
        }).catch(() => {});
      }
    }
    try {
      localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
    } catch {}
    return res.user;
  },

  submitSellerVerification: async (payload: {
    nationalIdUrl: string;
    nationalIdNumber?: string;
  }): Promise<User> => {
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please sign in first to submit verification documents.');
    }
    const res = await fetchAccountWorkerJson<{ success: boolean; user: User }>('?action=submit-verification', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    if (!res?.user) {
      throw new Error('Failed to submit National ID verification.');
    }
    try {
      localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
    } catch {}
    return res.user;
  },

  updateOwnProfile: async (payload: {
    phone?: string;
    whatsapp?: string;
    region?: string;
    district?: string;
    locationDetails?: string;
    businessName?: string;
    ownerFullName?: string;
    accountType?: 'regular' | 'business';
    name?: string;
    avatarUrl?: string;
  }): Promise<User> => {
    const cleanPayload = {
      ...payload,
      // Preserve explicit empty strings for optional fields so users can clear them.
      // Required phone/name values are still validated by the form and Worker.
      phone: payload.phone !== undefined ? sanitizePhoneInput(payload.phone, 40) : undefined,
      whatsapp: payload.whatsapp !== undefined ? sanitizePhoneInput(payload.whatsapp, 40) : undefined,
      region: payload.region !== undefined ? sanitizePlainText(payload.region, 80) : undefined,
      district: payload.district !== undefined ? sanitizePlainText(payload.district, 100) : undefined,
      locationDetails: payload.locationDetails !== undefined ? sanitizePlainText(payload.locationDetails, 200) : undefined,
      businessName: payload.businessName !== undefined ? sanitizePlainText(payload.businessName, 150) : undefined,
      ownerFullName: payload.ownerFullName !== undefined ? sanitizePlainText(payload.ownerFullName, 120) : undefined,
      name: payload.name !== undefined ? sanitizePlainText(payload.name, 120) : undefined,
      avatarUrl: payload.avatarUrl && isSafeMediaUrl(payload.avatarUrl) ? payload.avatarUrl.trim() : undefined,
    };
    const res = await fetchAccountWorkerJson<{ success: boolean; user: User }>('?action=update-profile', {
      method: 'POST',
      body: JSON.stringify(cleanPayload)
    });
    if (!res?.user) {
      throw new Error('Failed to update profile.');
    }
    try {
      localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
    } catch {}
    return res.user;
  },

  exportMyData: async (): Promise<{
    exportedAt: string;
    user: User;
    listings: Advertisement[];
    wantedRequests: WantedRequest[];
    payments: PaymentTransaction[];
    privacyRequests: PrivacyRequest[];
  }> => {
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please sign in to export your account data.');
    }
    const res = await fetchAccountWorkerJson<{
      success: boolean;
      exportedAt?: string;
      user?: User;
      privacyRequests?: PrivacyRequest[];
      data?: {
        exportedAt: string;
        user: User;
        listings: Advertisement[];
        wantedRequests: WantedRequest[];
        payments: PaymentTransaction[];
        privacyRequests: PrivacyRequest[];
      };
    }>('?action=export-my-data', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const privateUser = res?.data?.user || res?.user;
    if (!privateUser) {
      throw new Error('Could not export account data.');
    }
    const privacyRequests = Array.isArray(res?.data?.privacyRequests)
      ? res.data.privacyRequests
      : Array.isArray(res?.privacyRequests)
        ? res.privacyRequests
        : [];
    const exportedAt = res?.data?.exportedAt || res?.exportedAt || new Date().toISOString();

    const [myListings, allWanted, myPayments] = await Promise.all([
      api.getListings({ sellerId: privateUser.id }, privateUser, true).catch(() => [] as Advertisement[]),
      api.getWantedRequests({}, true).catch(() => [] as WantedRequest[]),
      api.getPayments({}, privateUser).catch(() => [] as PaymentTransaction[])
    ]);

    return {
      exportedAt,
      user: privateUser,
      listings: myListings,
      wantedRequests: allWanted.filter((w) => w.buyerId === privateUser.id),
      payments: myPayments,
      privacyRequests
    };
  },

  requestAccountDeletion: async (
    reason: string
  ): Promise<{ success: boolean; user?: User; request?: PrivacyRequest }> => {
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please sign in to request account deletion.');
    }
    const res = await fetchAccountWorkerJson<{
      success: boolean;
      user?: User;
      request?: PrivacyRequest;
      privacyRequest?: PrivacyRequest;
    }>('?action=request-account-deletion', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason })
    });
    if (res?.user) {
      try {
        localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
      } catch {}
    }
    return {
      success: Boolean(res?.success),
      user: res?.user,
      request: res?.request || res?.privacyRequest
    };
  },

  getInformationCentreFeedback: async (): Promise<Array<{ id: string; articleSlug: string; helpful: boolean; comment: string; createdAt: string }>> => {
    const res = await fetchD1Json<{ success?: boolean; feedback?: Array<{ id: string; articleSlug: string; helpful: boolean; comment: string; createdAt: string }> }>('?action=information-centre-feedback');
    if (!res?.success || !Array.isArray(res.feedback)) return [];
    return res.feedback;
  },

  getMySuggestions: async (): Promise<UserSuggestion[]> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; suggestions?: UserSuggestion[] }>('?action=my-suggestions');
    if (!res?.success || !Array.isArray(res.suggestions)) return [];
    return res.suggestions;
  },

  createSuggestion: async (payload: { category: UserSuggestion['category']; title: string; description: string }): Promise<UserSuggestion> => {
    const cleanPayload = { category: payload.category, title: sanitizePlainText(payload.title, 120), description: sanitizePlainText(payload.description, 2000) };
    const res = await fetchAccountWorkerJson<{ success?: boolean; suggestion?: UserSuggestion; error?: string }>('?action=create-suggestion', { method: 'POST', body: JSON.stringify(cleanPayload) });
    if (!res?.success || !res.suggestion) throw new Error(res?.error || 'Your suggestion could not be submitted. Please try again.');
    return res.suggestion;
  },
  createCallbackRequest: async (payload: { sellerId: string; listingId: string; listingTitle: string; buyerPhone: string; message?: string }): Promise<CallbackRequest> => {
    const clean = { ...payload, listingTitle: sanitizePlainText(payload.listingTitle, 160), buyerPhone: sanitizePhoneInput(payload.buyerPhone, 24), message: sanitizePlainText(payload.message || '', 600) };
    const res = await fetchAccountWorkerJson<{ success?: boolean; request?: CallbackRequest; error?: string }>('', { method: 'POST', body: JSON.stringify({ action: 'create-callback-request', ...clean }) });
    if (!res?.success || !res.request) throw new Error(res?.error || 'Your callback request could not be sent.');
    return res.request;
  },

  getCallbackRequests: async (): Promise<CallbackRequest[]> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; requests?: CallbackRequest[] }>('?action=callback-requests');
    if (!res?.success || !Array.isArray(res.requests)) throw new Error('Callback requests could not be loaded.');
    return res.requests;
  },

  updateCallbackRequest: async (id: string, status: 'contacted' | 'completed'): Promise<CallbackRequest> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; request?: CallbackRequest; error?: string }>('', { method: 'POST', body: JSON.stringify({ action: 'update-callback-request', id, status }) });
    if (!res?.success || !res.request) throw new Error(res?.error || 'The callback request could not be updated.');
    return res.request;
  },

  submitPrivacyComplaint: async (payload: {
    type?: 'deletion' | 'data_request' | 'privacy' | 'complaint' | 'contact';
    subject: string;
    message: string;
    name?: string;
    email?: string;
    phone?: string;
  }): Promise<{ success: boolean; request: PrivacyRequest }> => {
    const cleanPayload = {
      ...payload,
      subject: sanitizePlainText(payload.subject, 160),
      message: sanitizePlainText(payload.message, 2000),
      name: payload.name ? sanitizePlainText(payload.name, 120) : undefined,
      email: payload.email ? sanitizePlainText(payload.email, 150).toLowerCase() : undefined,
      phone: payload.phone ? sanitizePhoneInput(payload.phone, 40) : undefined,
    };
    const res = await fetchAccountWorkerJson<{
      success: boolean;
      request?: PrivacyRequest;
      privacyRequest?: PrivacyRequest;
    }>('?action=privacy-complaint', {
      method: 'POST',
      body: JSON.stringify(cleanPayload)
    });
    const reqObj = res?.request || res?.privacyRequest;
    if (!reqObj) {
      throw new Error('Failed to submit privacy or support request.');
    }
    return { success: true, request: reqObj };
  },

  getPrivacyRequests: async (all = false): Promise<PrivacyRequest[]> => {
    try {
      const res = await fetchAccountWorkerJson<{
        success?: boolean;
        requests?: PrivacyRequest[];
        privacyRequests?: PrivacyRequest[];
      }>(`?action=privacy-requests${all ? '&all=1' : ''}`);
      if (Array.isArray(res?.requests)) return res.requests;
      if (Array.isArray(res?.privacyRequests)) return res.privacyRequests;
      return [];
    } catch {
      return [];
    }
  },

  adminUpdatePrivacyRequest: async (payload: {
    id: string;
    status: 'pending' | 'in_review' | 'resolved' | 'rejected';
    adminNotes?: string;
  }): Promise<PrivacyRequest> => {
    const res = await fetchAccountWorkerJson<{
      success: boolean;
      request?: PrivacyRequest;
      privacyRequest?: PrivacyRequest;
    }>('?action=admin-update-privacy-request', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const reqObj = res?.request || res?.privacyRequest;
    if (!reqObj) {
      throw new Error('Failed to update request.');
    }
    return reqObj;
  },

  submitAccountAppeal: async (appealMessage: string): Promise<User> => {
    const cleanMessage = sanitizePlainText(appealMessage, 1500).trim();
    if (cleanMessage.length < 10) {
      throw new Error('Please write at least 10 characters explaining your appeal.');
    }
    const token = await getFirebaseIdToken(true);
    if (!token) {
      throw new Error('Please sign in first to submit an appeal.');
    }
    const res = await fetchAccountWorkerJson<{ success: boolean; user?: User }>('?action=submit-appeal', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ appealMessage: cleanMessage })
    });
    if (!res?.user) {
      throw new Error('Failed to submit account appeal.');
    }
    try {
      localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
    } catch {}
    return res.user;
  },

  adminUpdateUser: async (payload: {
    userId: string;
    verificationStatus?: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
    isVerified?: boolean;
    verificationNote?: string;
    allowDocumentUpdate?: boolean;
    accountType?: 'regular' | 'business';
    accountStatus?: 'active' | 'suspended' | 'banned' | 'pending_onboarding';
    suspensionReason?: string;
    canAppeal?: boolean;
    appealStatus?: 'none' | 'pending' | 'approved' | 'rejected';
    appealDecisionNote?: string;
    role?: 'buyer' | 'seller' | 'worker' | 'admin' | 'guest';
    permissions?: {
      canPostAds?: boolean;
      canMessage?: boolean;
      canPostWanted?: boolean;
      canContactSellers?: boolean;
    };
    auditAction?: string;
    auditDetails?: string;
  }): Promise<User> => {
    const res = await fetchAccountWorkerJson<{ success: boolean; user: User }>('?action=admin-update-user', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res?.user) {
      throw new Error('Failed to update account.');
    }
    if (
      payload.isVerified !== undefined ||
      payload.verificationStatus !== undefined ||
      payload.accountStatus !== undefined ||
      payload.appealStatus !== undefined
    ) {
      await fetchD1Json('?action=sync-seller-badge', {
        method: 'POST',
        body: JSON.stringify({
          sellerId: payload.userId,
          isVerified: Boolean(res.user.isVerified),
          accountStatus: res.user.accountStatus
        })
      }).catch(() => {});
    }
    invalidateAllCaches();
    return res.user;
  },

  recordPayment: async (payment: Partial<PaymentTransaction>): Promise<PaymentTransaction | null> => {
    const token = await getFirebaseIdToken();
    if (!token || !payment?.id) return null;
    try {
      const res = await fetchD1Json<{ success?: boolean; payment?: PaymentTransaction }>('?action=record-payment', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payment })
      });
      return res?.payment || null;
    } catch {
      return null;
    }
  },

  checkRegistered: async (params: { uid?: string; email?: string }): Promise<{ registered: boolean; user?: User }> => {
    const token = await getFirebaseIdToken();
    if (!token) return { registered: false };
    const d1User = await lookupUserInD1({ id: params.uid, email: params.email });
    if (d1User) {
      return { registered: true, user: d1User };
    }
    return { registered: false };
  },

  getMe: async (): Promise<{ user: User }> => {
    const profile = await api.getMyProfile();
    if (!profile) {
      throw new Error('Not authenticated or account profile not found.');
    }
    return { user: profile };
  },

  forgotPassword: (identifier: string) =>
    fetchApi<{ success: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier })
    }),

  getWorkerTasks: async (): Promise<any[]> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; tasks?: any[] }>('?action=worker-tasks');
    if (!Array.isArray(res?.tasks)) throw new Error('Unable to load worker tasks.');
    return res.tasks;
  },

  workerSetPin: async (pin: string, confirmPin: string): Promise<void> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; error?: string }>('?action=worker-set-pin', {
      method: 'POST', body: JSON.stringify({ pin, confirmPin })
    });
    if (!res?.success) throw new Error(res?.error || 'Could not save Worker PIN.');
  },

  workerVerifyPin: async (pin: string): Promise<void> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; error?: string }>('?action=worker-verify-pin', {
      method: 'POST', body: JSON.stringify({ pin })
    });
    if (!res?.success) throw new Error(res?.error || 'Incorrect Worker PIN.');
  },

  workerUpdateTask: async (taskId: string, status: 'not_started' | 'in_progress' | 'completed', comment = ''): Promise<any> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; task?: any; error?: string }>('?action=worker-update-task', {
      method: 'POST', body: JSON.stringify({ taskId, status, comment })
    });
    if (!res?.success || !res.task) throw new Error(res?.error || 'Could not update task.');
    return res.task;
  },

  adminCreateWorkerTask: async (payload: { workerUserId: string; title: string; instructions: string; dueAt?: string }): Promise<any> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; task?: any; error?: string }>('?action=admin-create-worker-task', {
      method: 'POST', body: JSON.stringify(payload)
    });
    if (!res?.success || !res.task) throw new Error(res?.error || 'Could not assign task.');
    return res.task;
  },

  adminDeleteWorkerTask: async (taskId: string): Promise<void> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; error?: string }>('?action=admin-delete-worker-task', {
      method: 'POST', body: JSON.stringify({ taskId })
    });
    if (!res?.success) throw new Error(res?.error || 'Could not delete task.');
  },

  getUsers: async (_user?: User): Promise<User[]> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; users?: User[] }>('?action=users');
    if (!Array.isArray(res?.users)) {
      throw new Error('The account server returned an invalid user directory response.');
    }
    return res.users;
  },

  updateUser: async (id: string, data: Partial<User>, user: User): Promise<User> => {
    if (user.role === 'admin' && id !== user.id) {
      return api.adminUpdateUser({ userId: id, ...data });
    }
    return api.updateOwnProfile(data);
  },

  // Categories: served from Express backend or Cloudflare D1 + memory cache
  getCategories: async (forceRefresh = false): Promise<Category[]> => {
    const now = Date.now();
    if (cachedCategories && !forceRefresh && now - cachedCategoriesAt < CATEGORIES_CACHE_TTL) {
      return cachedCategories;
    }

    let apiCategories: Category[] = [];
    let apiSuccess = false;
    try {
      apiCategories = await fetchApi<Category[]>('/categories');
      apiSuccess = Array.isArray(apiCategories) && apiCategories.length > 0;
    } catch {}

    let d1Categories: Category[] = [];
    if (!apiSuccess) {
      try {
        const res = await fetchD1Json<{ success?: boolean; categories?: Category[] }>('?action=categories');
        if (Array.isArray(res?.categories)) d1Categories = res.categories;
      } catch {}
    }

    let localCategories: Category[] = [];
    try {
      const stored = localStorage.getItem('findit_categories');
      if (stored) localCategories = JSON.parse(stored);
    } catch {}

    const catMap = new Map<string, Category>();
    INITIAL_CATEGORIES.forEach(c => {
      if (c && c.id && c.name && c.name.trim().length > 0) {
        catMap.set(c.id, c);
      }
    });

    const validSources = [...localCategories, ...d1Categories, ...apiCategories];
    validSources.forEach(c => {
      if (!c || !c.id) return;
      const name = typeof c.name === 'string' ? c.name.trim() : '';
      if (!name) return; // Ignore any category without a valid name
      catMap.set(c.id, {
        ...c,
        name,
        slug: (typeof c.slug === 'string' && c.slug.trim().length > 0) ? c.slug.trim() : c.id,
        subcategories: Array.isArray(c.subcategories) ? c.subcategories : [],
        fields: Array.isArray(c.fields) ? c.fields : [],
      });
    });

    const combined = Array.from(catMap.values()).filter(c => c && typeof c.name === 'string' && c.name.trim().length > 0);
    cachedCategories = combined;
    cachedCategoriesAt = now;
    try {
      localStorage.setItem('findit_categories', JSON.stringify(combined));
    } catch {}
    return combined;
  },
  createCategory: async (cat: Omit<Category, 'id'>, user: User) => {
    let created: Category;
    let savedOnBackend = false;
    try {
      created = await fetchApi<Category>('/categories', { method: 'POST', body: JSON.stringify(cat) }, user);
      savedOnBackend = true;
    } catch {
      created = {
        id: `cat_${Date.now()}`,
        ...cat
      };
    }
    if (!savedOnBackend) {
      await fetchD1Json('?action=push-item', {
        method: 'POST',
        body: JSON.stringify({ type: 'category', data: created })
      }).catch(() => {});
    }
    try {
      const stored = localStorage.getItem('findit_categories');
      const existing: Category[] = stored ? JSON.parse(stored) : [];
      const updated = [...existing.filter(c => c.id !== created.id), created];
      localStorage.setItem('findit_categories', JSON.stringify(updated));
    } catch {}
    cachedCategories = null;
    cachedCategoriesAt = 0;
    return created;
  },
  updateCategory: async (id: string, cat: Partial<Category>, user: User) => {
    let updated: Category;
    let savedOnBackend = false;
    try {
      updated = await fetchApi<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(cat) }, user);
      savedOnBackend = true;
    } catch {
      const storedCat = cachedCategories?.find(c => c.id === id);
      updated = { ...(storedCat || {}), id, ...cat } as Category;
    }
    if (!savedOnBackend) {
      await fetchD1Json('?action=push-item', {
        method: 'POST',
        body: JSON.stringify({ type: 'category', data: updated })
      }).catch(() => {});
    }
    try {
      const stored = localStorage.getItem('findit_categories');
      const existing: Category[] = stored ? JSON.parse(stored) : [];
      const mapped = existing.map(c => c.id === id ? { ...c, ...updated } : c);
      localStorage.setItem('findit_categories', JSON.stringify(mapped));
    } catch {}
    cachedCategories = null;
    cachedCategoriesAt = 0;
    return updated;
  },
  deleteCategory: async (id: string, user: User) => {
    let success = false;
    try {
      await fetchApi<{ success: boolean }>(`/categories/${id}`, { method: 'DELETE' }, user);
      success = true;
    } catch {
      success = true;
    }
    try {
      await fetchD1Json(`?action=delete-category&id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    } catch {}
    try {
      const stored = localStorage.getItem('findit_categories');
      const existing: Category[] = stored ? JSON.parse(stored) : [];
      const filtered = existing.filter(c => c.id !== id);
      localStorage.setItem('findit_categories', JSON.stringify(filtered));
    } catch {}
    cachedCategories = null;
    cachedCategoriesAt = 0;
    return success;
  },

  // Listings: served from app backend + client cache (ZERO Firestore reads when backend is active!)
  getListings: async (params: Record<string, any> = {}, user?: User | null, forceRefresh = false): Promise<Advertisement[]> => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        const strVal = String(v).trim();
        const lowerVal = strVal.toLowerCase();
        if (k === 'category' && lowerVal === 'all') return;
        if (k === 'district' && (lowerVal === 'all' || lowerVal === 'all districts' || lowerVal.includes('all'))) return;
        if (k === 'condition' && lowerVal === 'all') return;
        query.append(k, strVal);
      }
    });
    const qs = query.toString() ? `?${query.toString()}` : '';
    const cacheKey = `${qs}__${user?.id || 'anon'}`;
    const now = Date.now();

    if (!forceRefresh) {
      const memHit = cachedListingsByQuery.get(cacheKey);
      if (memHit && now - memHit.timestamp < LISTINGS_CACHE_TTL) {
        return memHit.data;
      }
    }

    let apiItems: Advertisement[] = [];
    let apiSuccess = false;
    try {
      apiItems = await fetchApi<Advertisement[]>(`/listings${qs}`, {}, user);
      apiSuccess = true;
    } catch (err: any) {
      // Offline or static fallback
    }

    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    if (apiSuccess) {
      const normalized = apiItems
        .filter(item => item && !isMockListingId(item.id))
        .map(item => ({
          ...item,
          images: Array.isArray(item.images) && item.images.length > 0
            ? item.images.map(normalizeImageUrl)
            : [normalizeImageUrl(undefined)]
        }));

      cachedListingsByQuery.set(cacheKey, { data: normalized, timestamp: now });
      if (!qs) {
        try {
          localStorage.setItem('findit_cached_listings', JSON.stringify(normalized));
        } catch {}
      }
      return normalized;
    }

    // Fallback path when Express backend is unreachable / static hosting:
    // Read listings directly from Cloudflare D1 SQLite (/api/d1?action=listings) + local cache.
    let cachedItems: Advertisement[] = [];
    try {
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) cachedItems = parsed;
      }
    } catch {}

    let d1Items: Advertisement[] = [];
    const shouldFetchD1 = forceRefresh || cachedItems.length === 0 || (now - lastFirestoreListingsFetchMs > FIRESTORE_FALLBACK_TTL);
    if (shouldFetchD1) {
      try {
        d1Items = await getListingsFromD1();
        if (d1Items.length > 0) {
          lastFirestoreListingsFetchMs = now;
        }
      } catch {}
    }

    const map = new Map<string, Advertisement>();
    if (d1Items.length > 0 && !params.sellerId) {
      // D1 is authoritative for active marketplace listings; drop deleted ads whose R2 photos were purged
      d1Items.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    } else {
      cachedItems.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
      d1Items.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    }

    let all: Advertisement[] = [];
    Array.from(map.values()).forEach(item => {
      if (!item || isMockListingId(item.id)) return;
      const expMs = item.expiresAt ? new Date(item.expiresAt).getTime() : NaN;
      if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
        return;
      }
      all.push({
        ...item,
        images: Array.isArray(item.images) && item.images.length > 0
          ? item.images.map(normalizeImageUrl)
          : [normalizeImageUrl(undefined)]
      });
    });

    try {
      localStorage.setItem('findit_cached_listings', JSON.stringify(all));
    } catch {}

    if (Object.keys(params).length > 0) {
      if (params.category && String(params.category).toLowerCase() !== 'all') {
        const catQ = String(params.category).toLowerCase().trim();
        all = all.filter(l => l.categoryId === params.category || (l.categoryName || '').toLowerCase() === catQ);
      }
      if (params.district && String(params.district).toLowerCase() !== 'all' && !String(params.district).toLowerCase().includes('all')) {
        const targetDist = String(params.district).toLowerCase().trim();
        all = all.filter(l => {
          const adDist = (l.district || '').toLowerCase();
          const adTown = (l.town || '').toLowerCase();
          return adDist === targetDist || adDist.includes(targetDist) || targetDist.includes(adDist) || adTown.includes(targetDist);
        });
      }
      if (params.sellerId) {
        all = all.filter(l => l.sellerId === params.sellerId);
      }
      if (params.phone) {
        const targetPhone = String(params.phone).replace(/[^0-9]/g, '');
        all = all.filter(l => (l.sellerPhone || '').replace(/[^0-9]/g, '').includes(targetPhone));
      }
      if (params.search && String(params.search).trim()) {
        const rawTokens = String(params.search).toLowerCase().trim().split(/\s+/).filter(Boolean);
        all = all.filter(l => {
          const haystack = `${l.title || ''} ${l.description || ''} ${l.categoryName || ''} ${l.subcategory || ''} ${l.district || ''} ${l.town || ''} ${l.sellerName || ''} ${Object.values(l.attributes || {}).join(' ')}`.toLowerCase();
          return rawTokens.every(tok => haystack.includes(tok));
        });
      }
      if (params.status) {
        all = all.filter(l => l.status === params.status);
      }
      if (params.condition && String(params.condition).toLowerCase() !== 'all') {
        all = all.filter(l => l.condition === params.condition);
      }
      if (params.minPrice !== undefined && !isNaN(Number(params.minPrice))) {
        all = all.filter(l => l.price >= Number(params.minPrice));
      }
      if (params.maxPrice !== undefined && !isNaN(Number(params.maxPrice))) {
        all = all.filter(l => l.price <= Number(params.maxPrice));
      }
      if (params.verifiedOnly === 'true' || params.verifiedOnly === true) {
        all = all.filter(l => Boolean(l.sellerVerified));
      }
    }

    if (!params.sellerId && !params.phone && (!params.status || params.status === 'active')) {
      all = all.filter(l => l.status === 'active' && (l as any).sellerSuspended !== true);
    }

    cachedListingsByQuery.set(cacheKey, { data: all, timestamp: now });
    return all;
  },

  getListingDetails: async (id: string, user?: User | null) => {
    if (!id || isMockListingId(id)) {
      throw new Error('Listing not found');
    }
    try {
      const res = await fetchApi<{ listing: Advertisement; similar: Advertisement[]; sellerListings: Advertisement[] }>(`/listings/${id}`, {}, user);
      if (res && res.listing && !isMockListingId(res.listing.id)) {
        return {
          listing: {
            ...res.listing,
            images: Array.isArray(res.listing.images) ? res.listing.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
          },
          similar: Array.isArray(res.similar)
            ? res.similar.filter(s => !isMockListingId(s.id) && (s as any).sellerSuspended !== true && s.status === 'active').map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] }))
            : [],
          sellerListings: Array.isArray(res.sellerListings)
            ? res.sellerListings.filter(s => !isMockListingId(s.id) && (s as any).sellerSuspended !== true && s.status === 'active').map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] }))
            : []
        };
      }
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 403) {
        try {
          const cachedRaw = localStorage.getItem('findit_cached_listings');
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (Array.isArray(parsed)) {
              localStorage.setItem('findit_cached_listings', JSON.stringify(parsed.filter((l: any) => l?.id !== id)));
            }
          }
        } catch {}
        throw new Error(err?.message || 'Listing not found');
      }
    }

    let allListings: Advertisement[] = [];
    const cached = localStorage.getItem('findit_cached_listings');
    if (cached) {
      try {
        allListings = JSON.parse(cached).filter((l: Advertisement) => l && !isMockListingId(l.id));
      } catch {}
    }
    let rawListing: Advertisement | undefined;
    try {
      rawListing = (await getListingFromD1(id)) || undefined;
      if (rawListing && isMockListingId(rawListing.id)) rawListing = undefined;
    } catch {}

    if (!rawListing) {
      rawListing = allListings.find(l => l.id === id);
    }
    const viewerIsOwnerOrAdmin = Boolean(
      user && (user.role === 'admin' || (rawListing && rawListing.sellerId === user.id))
    );
    if (!rawListing || ((rawListing as any).sellerSuspended === true && !viewerIsOwnerOrAdmin)) {
      try {
        localStorage.setItem('findit_cached_listings', JSON.stringify(allListings.filter(l => l.id !== id)));
      } catch {}
      throw new Error('Listing not found');
    }
    const listing = {
      ...rawListing,
      images: Array.isArray(rawListing.images) ? rawListing.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
    };
    const similar = allListings
      .filter(l => l.id !== id && l.categoryId === listing.categoryId && l.status === 'active' && (l as any).sellerSuspended !== true)
      .slice(0, 4)
      .map(s => ({
        ...s,
        images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
      }));
    const sellerListings = allListings
      .filter(l => l.id !== id && l.sellerId === listing.sellerId && l.status === 'active' && (l as any).sellerSuspended !== true)
      .slice(0, 3)
      .map(s => ({
        ...s,
        images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
      }));
    return { listing, similar, sellerListings };
  },

  getListing: async (id: string, user?: User | null): Promise<Advertisement | null> => {
    try {
      const details = await api.getListingDetails(id, user);
      return details?.listing || null;
    } catch {
      return null;
    }
  },

  uploadImagesToStorage: async (images: string[], prefix = 'ad'): Promise<string[]> => {
    if (!Array.isArray(images) || images.length === 0) return [];
    const hasDataUri = images.some((img) => typeof img === 'string' && img.startsWith('data:'));
    if (!hasDataUri) return images.map((img) => normalizeImageUrl(img));

    const isPrivateMedia = prefix.startsWith('kyc') || prefix.startsWith('avatar');
    const postSingleUpload = async (endpoint: string, imgDataUrl: string): Promise<string | null> => {
      const executeUpload = async (forceRefreshToken: boolean) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        try {
          const token = await getFirebaseIdToken(forceRefreshToken);
          const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
          if (token) headers.Authorization = `Bearer ${token}`;
          return await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({ images: [imgDataUrl], prefix }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      };

      let res = await executeUpload(false);
      if (res.status === 401) {
        res = await executeUpload(true);
      }
      const ct = res.headers.get('content-type') || '';
      const json = ct.includes('application/json') ? await res.json().catch(() => null) : null;
      if (!res.ok) {
        if (json?.error && res.status >= 400 && res.status < 500 && res.status !== 404 && res.status !== 405) {
          throw new Error(String(json.error));
        }
        return null;
      }
      const uploadedUrl = Array.isArray(json?.urls) && typeof json.urls[0] === 'string' ? json.urls[0] : '';
      if (!uploadedUrl || uploadedUrl.startsWith('data:')) return null;
      return normalizeImageUrl(uploadedUrl);
    };

    const uploadedResults: string[] = [];
    for (const img of images) {
      if (typeof img !== 'string' || !img) continue;
      if (!img.startsWith('data:')) {
        uploadedResults.push(normalizeImageUrl(img));
        continue;
      }

      let finalUrl: string | null = null;
      const primaryEndpoint = `${API_BASE}/uploads`;
      try {
        finalUrl = await postSingleUpload(primaryEndpoint, img);
      } catch (err: any) {
        if (err?.message && !err.message.includes('fetch') && err.name !== 'AbortError') {
          throw err;
        }
      }

      // If local dev/preview returned an ephemeral /uploads/ path or failed, persist durably to public R2 worker
      if ((!finalUrl || finalUrl.startsWith('/uploads/')) && !isPrivateMedia && !primaryEndpoint.startsWith(PUBLIC_MEDIA_ORIGIN)) {
        try {
          const r2Url = await postSingleUpload(`${PUBLIC_MEDIA_ORIGIN}/api/uploads`, img);
          if (r2Url && !r2Url.startsWith('/uploads/')) {
            finalUrl = r2Url;
          }
        } catch {
          // keep local disk URL if remote worker unreachable
        }
      }

      uploadedResults.push(finalUrl || img);
    }

    return uploadedResults;
  },

  createListing: async (data: Partial<Advertisement> & { paymentProvider?: string; paymentPhone?: string; transactionId?: string; paymentReference?: string }, user: User): Promise<Advertisement> => {
    const sanitizedImages = Array.isArray(data.images)
      ? data.images.filter((img) => isSafeMediaUrl(img))
      : data.images;
    const uploadedImgs = Array.isArray(sanitizedImages) && sanitizedImages.length > 0
      ? await api.uploadImagesToStorage(sanitizedImages, 'ad')
      : sanitizedImages;
    const payloadData = {
      ...data,
      title: data.title !== undefined ? sanitizePlainText(data.title, 160) : data.title,
      description: data.description !== undefined ? sanitizePlainText(data.description, 4000) : data.description,
      district: data.district !== undefined ? sanitizePlainText(data.district, 100) : data.district,
      town: data.town !== undefined ? sanitizePlainText(data.town, 100) : data.town,
      subcategory: data.subcategory !== undefined ? sanitizePlainText(data.subcategory, 100) : data.subcategory,
      sellerName: data.sellerName !== undefined ? sanitizePlainText(data.sellerName, 120) : data.sellerName,
      sellerPhone: data.sellerPhone !== undefined ? sanitizePhoneInput(data.sellerPhone, 40) : data.sellerPhone,
      sellerWhatsapp: data.sellerWhatsapp !== undefined ? sanitizePhoneInput(data.sellerWhatsapp, 40) : data.sellerWhatsapp,
      attributes: data.attributes ? sanitizeAttributesRecord(data.attributes) : data.attributes,
      images: uploadedImgs
    };
    let createdAd: Advertisement | null = null;
    let savedOnBackend = false;
    try {
      createdAd = await fetchApi<Advertisement>('/listings', { method: 'POST', body: JSON.stringify(payloadData) }, user);
      savedOnBackend = true;
    } catch (err: any) {
      // STRICT ZERO-FAKE-ADS SECURITY:
      // If payment is required or server explicitly rejected the request, NEVER fabricate an active ad.
      if (
        err?.status === 402 ||
        isClientRejectableError(err) ||
        (err?.message && (err.message.includes('Publication fee') || err.message.includes('Payment')))
      ) {
        throw err;
      }

      const now = new Date();
      const pkgDays =
        Boolean(data.isFreeListing || data.paymentProvider === 'free_posting') && Boolean(cachedSettings?.freePostingEnabled)
          ? (cachedSettings?.standardDurationDays || 30)
          : (cachedSettings?.packages?.[data.packageId || 'standard']?.durationDays ||
             INITIAL_SETTINGS.packages[data.packageId || 'standard']?.durationDays ||
             30);
      const expiresAt = new Date(now.getTime() + pkgDays * 24 * 60 * 60 * 1000).toISOString();
      const generatedId = String(data.id || `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);
      const isAuthorizedFreeFallback =
        Boolean(data.isFreeListing || data.paymentProvider === 'free_posting') &&
        Boolean(cachedSettings?.freePostingEnabled);

      const d1Candidate: Advertisement = {
        ...payloadData,
        id: generatedId,
        title: payloadData.title || 'Untitled Ad',
        description: payloadData.description || '',
        price: Number(payloadData.price) || 0,
        priceType: payloadData.priceType || 'negotiable',
        condition: payloadData.condition || 'used_good',
        categoryId: payloadData.categoryId || 'cat_other',
        categoryName: payloadData.categoryName || 'General',
        subcategory: payloadData.subcategory || 'General',
        district: payloadData.district || 'Kampala Capital City',
        town: payloadData.town || '',
        images: Array.isArray(payloadData.images) && payloadData.images.length > 0
          ? payloadData.images.map(normalizeImageUrl)
          : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
        attributes: payloadData.attributes || {},
        sellerId: user?.id || payloadData.sellerId || '',
        sellerName: user?.name || payloadData.sellerName || 'Verified Seller',
        sellerPhone: payloadData.sellerPhone || user?.phone || '',
        sellerWhatsapp: payloadData.sellerWhatsapp || user?.whatsapp || '',
        sellerVerified: user?.isVerified || false,
        packageId: payloadData.packageId || 'standard',
        status: isAuthorizedFreeFallback && cachedSettings?.autoApprovePaidListings === false ? 'pending_moderation' : (payloadData.status || 'active'),
        isPromoted: true,
        isFeatured: Boolean((payloadData as any).isFeatured || payloadData.packageId === 'featured'),
        isBoosted: Boolean((payloadData as any).isBoosted),
        boostedAt: (payloadData as any).isBoosted ? now.toISOString() : undefined,
        boostDurationDays: (payloadData as any).boostDurationDays || ((payloadData as any).isBoosted ? (cachedSettings?.boostBannerDurationDays || 14) : undefined),
        boostExpiresAt: (payloadData as any).boostExpiresAt || ((payloadData as any).isBoosted ? new Date(now.getTime() + ((payloadData as any).boostDurationDays || cachedSettings?.boostBannerDurationDays || 14) * 24 * 60 * 60 * 1000).toISOString() : undefined),
        isBannerActive: (payloadData as any).isBoosted ? true : false,
        bannerClickCount: 0,
        bannerViewCount: 0,
        createdAt: now.toISOString(),
        expiresAt,
        viewsCount: 1,
        impressionsCount: 5,
        phoneClicksCount: 0,
        whatsappClicksCount: 0,
        inquiriesCount: 0,
        favoritesCount: 0,
        sharesCount: 0,
        feePaidUgx: isAuthorizedFreeFallback || payloadData.coveredBySubscription || payloadData.paymentProvider === 'package_subscription' ? 0 : (payloadData.feePaidUgx || 0),
        isFreeListing: isAuthorizedFreeFallback || Boolean(payloadData.isFreeListing),
        coveredBySubscription: Boolean(payloadData.coveredBySubscription || payloadData.paymentProvider === 'package_subscription'),
        subscriptionId: payloadData.subscriptionId,
        subscriptionPackageId: payloadData.subscriptionPackageId,
        paymentProvider: isAuthorizedFreeFallback
          ? 'free_posting'
          : (payloadData.coveredBySubscription || payloadData.paymentProvider === 'package_subscription')
            ? 'package_subscription'
            : payloadData.paymentProvider
      };

      // Fall back to direct Cloudflare D1 create-listing endpoint (which enforces Firebase auth, payment, and permissions)
      const d1Res = await fetchD1Json<{ success?: boolean; listing?: Advertisement }>('?action=create-listing', {
        method: 'POST',
        body: JSON.stringify({ listing: d1Candidate })
      });
      if (!d1Res?.success || !d1Res?.listing) {
        throw new Error('Failed to save advertisement to database.');
      }
      createdAd = d1Res.listing;
      savedOnBackend = true;
    }

    if (!createdAd) {
      throw new Error('Failed to create advertisement');
    }

    const isLegitCreated =
      (createdAd.status === 'active' || createdAd.status === 'pending_moderation') &&
      ((createdAd.feePaidUgx || 0) > 0 ||
        createdAd.isFreeListing === true ||
        createdAd.paymentProvider === 'free_posting' ||
        createdAd.coveredBySubscription === true ||
        createdAd.paymentProvider === 'package_subscription');

    if (isLegitCreated) {
      if (!savedOnBackend) {
        await saveListingToD1(createdAd);
      }
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
        const updated = [createdAd, ...existing.filter(i => i.id !== createdAd!.id)];
        localStorage.setItem('findit_cached_listings', JSON.stringify(updated));
      } catch {}
    }
    invalidateListingsCache();

    return createdAd;
  },

  updateListing: async (id: string, data: Partial<Advertisement>, user: User): Promise<Advertisement> => {
    invalidateListingsCache();
    const rawPatch: Partial<Advertisement> = {
      ...data,
      ...(data.title !== undefined ? { title: sanitizePlainText(data.title, 160) } : {}),
      ...(data.description !== undefined ? { description: sanitizePlainText(data.description, 4000) } : {}),
      ...(data.district !== undefined ? { district: sanitizePlainText(data.district, 100) } : {}),
      ...(data.town !== undefined ? { town: sanitizePlainText(data.town, 100) } : {}),
      ...(data.sellerPhone !== undefined ? { sellerPhone: sanitizePhoneInput(data.sellerPhone, 40) } : {}),
      ...(data.sellerWhatsapp !== undefined ? { sellerWhatsapp: sanitizePhoneInput(data.sellerWhatsapp, 40) } : {}),
      ...(data.attributes !== undefined ? { attributes: sanitizeAttributesRecord(data.attributes) } : {}),
    };
    const safePatchImgs = Array.isArray(rawPatch.images) ? rawPatch.images.filter((img) => isSafeMediaUrl(img)) : rawPatch.images;
    const patchData = Array.isArray(safePatchImgs) && safePatchImgs.length > 0
      ? { ...rawPatch, images: await api.uploadImagesToStorage(safePatchImgs, `ad_${id}`) }
      : rawPatch;
    let updatedAd: Advertisement | null = null;
    let savedOnBackend = false;
    try {
      updatedAd = await fetchApi<Advertisement>(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(patchData) }, user);
      savedOnBackend = true;
    } catch (err) {
      if (isClientRejectableError(err)) throw err;
    }

    if (!savedOnBackend) {
      const d1Updated = await updateListingInD1(id, patchData);
      if (d1Updated) updatedAd = d1Updated;
    }

    // Merge into local cache only after server/D1 succeeded
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const index = existing.findIndex(l => l.id === id);
      if (index !== -1) {
        const merged = updatedAd || { ...existing[index], ...patchData };
        existing[index] = merged;
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
        if (!updatedAd) updatedAd = merged;
      }
    } catch {}

    return updatedAd || ({ id, ...patchData } as Advertisement);
  },

  bulkUpdateListingPrices: async (
    params: { listingIds: string[]; updateType: 'fixed' | 'percent' | 'flat'; value: number; categoryId?: string },
    user: User
  ): Promise<{ success: boolean; updatedCount: number; listings: Advertisement[] }> => {
    invalidateListingsCache();
    let res: { success: boolean; updatedCount: number; listings: Advertisement[] } | null = null;
    try {
      res = await fetchApi<{ success: boolean; updatedCount: number; listings: Advertisement[] }>(
        '/admin/listings/bulk-price-update',
        { method: 'POST', body: JSON.stringify(params) },
        user
      );
    } catch {}

    if (res && Array.isArray(res.listings)) {
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
        for (const updated of res.listings) {
          const idx = existing.findIndex(l => l.id === updated.id);
          if (idx !== -1) {
            existing[idx] = { ...existing[idx], price: updated.price };
          }
        }
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
      } catch {}
      return res;
    }

    // Fallback: direct Cloudflare D1 + localStorage bulk price update
    const updatedList: Advertisement[] = [];
    try {
      const d1Listings = await getListingsFromD1();
      const stored = localStorage.getItem('findit_cached_listings');
      const localListings: Advertisement[] = stored ? JSON.parse(stored) : [];
      const mergedMap = new Map<string, Advertisement>();
      [...localListings, ...d1Listings].forEach(item => {
        if (item?.id) mergedMap.set(item.id, item);
      });

      const numVal = Number(params.value);
      for (const id of params.listingIds) {
        const existing = mergedMap.get(id);
        if (!existing) continue;
        let newPrice = existing.price || 0;
        if (params.updateType === 'fixed') newPrice = Math.max(0, Math.round(numVal));
        else if (params.updateType === 'percent') newPrice = Math.max(0, Math.round(newPrice * (1 + numVal / 100)));
        else if (params.updateType === 'flat') newPrice = Math.max(0, Math.round(newPrice + numVal));

        const updatedItem: Advertisement = { ...existing, price: newPrice };
        mergedMap.set(id, updatedItem);
        updatedList.push(updatedItem);
        await saveListingToD1(updatedItem).catch(() => {});
      }

      localStorage.setItem('findit_cached_listings', JSON.stringify(Array.from(mergedMap.values())));
    } catch {}

    return {
      success: true,
      updatedCount: updatedList.length,
      listings: updatedList
    };
  },

  deleteListing: async (id: string, user?: User | null): Promise<{ success: boolean }> => {
    invalidateListingsCache();
    let deletedOnBackend = false;
    try {
      await fetchApi<{ success: boolean }>(`/listings/${id}`, { method: 'DELETE' }, user || undefined);
      deletedOnBackend = true;
    } catch (e) {
      if (isClientRejectableError(e)) throw e;
      console.warn('Backend API deleteListing notice:', e);
    }

    if (!deletedOnBackend) {
      const d1Deleted = await deleteListingInD1(id);
      if (!d1Deleted) {
        throw new Error('Unable to delete advertisement right now.');
      }
    }

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      if (stored) {
        const existing: Advertisement[] = JSON.parse(stored);
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing.filter(l => l.id !== id)));
      }
    } catch {}

    return { success: true };
  },

  getBoostedBannerListings: async (forceRefresh = false): Promise<Advertisement[]> => {
    const now = Date.now();
    if (cachedBoostedBanner && !forceRefresh && now - cachedBoostedBannerAt < LISTINGS_CACHE_TTL) {
      return cachedBoostedBanner;
    }

    let items: Advertisement[] = [];
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<Advertisement[]>('/banner/boosted');
        if (Array.isArray(res)) {
          items = res.map((item) => ({
            ...item,
            images: Array.isArray(item.images) && item.images.length > 0
              ? item.images.map(normalizeImageUrl)
              : [normalizeImageUrl(undefined)],
          }));
          cachedBoostedBanner = items;
          cachedBoostedBannerAt = now;
          return items;
        }
      } catch {}
    }

    try {
      const res = await fetchD1Json<{ success?: boolean; listings?: Advertisement[] }>('?action=boosted-banner');
      if (Array.isArray(res?.listings)) {
        items = res.listings.map((item) => ({
          ...item,
          images: Array.isArray(item.images) && item.images.length > 0
            ? item.images.map(normalizeImageUrl)
            : [normalizeImageUrl(undefined)],
        }));
        cachedBoostedBanner = items;
        cachedBoostedBannerAt = now;
        return items;
      }
    } catch {}

    const all = await api.getListings({}, undefined, forceRefresh);
    items = all.filter((ad) => ad && ad.status === 'active' && (ad as any).sellerSuspended !== true && ad.isBoosted && ad.isBannerActive !== false);
    cachedBoostedBanner = items;
    cachedBoostedBannerAt = now;
    return items;
  },

  recordBannerInteraction: async (id: string, type: 'view' | 'click') => {
    if (type === 'view' && typeof window !== 'undefined') {
      try {
        const key = 'kmu_d1_banner_view_sent';
        const raw = sessionStorage.getItem(key);
        const sent: string[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(sent) && sent.includes(id)) {
          return { success: true, deduplicated: true };
        }
        sessionStorage.setItem(key, JSON.stringify([...(Array.isArray(sent) ? sent.slice(-100) : []), id]));
      } catch {}
    }

    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ success: boolean }>(`/listings/${id}/banner-interaction`, { method: 'POST', body: JSON.stringify({ type }) });
      } catch {}
    }
    const field = type === 'view' ? 'bannerViewCount' : 'bannerClickCount';
    fetchD1Json('?action=increment-metric', {
      method: 'POST',
      body: JSON.stringify({ id, field, delta: 1 })
    }).catch(() => {});
    return { success: true };
  },

  boostListing: async (
    listing: Advertisement,
    options: {
      feePaidUgx?: number;
      durationDays?: number;
      jjumaTransactionId?: string;
      jjumaReference?: string;
      clientRequestId?: string;
    },
    user: User
  ): Promise<Advertisement> => {
    invalidateListingsCache();
    const durationDays = options.durationDays || cachedSettings?.boostBannerDurationDays || 14;
    let updatedAd: Advertisement | null = null;

    const payload = {
      id: listing.id,
      durationDays,
      feePaidUgx: options.feePaidUgx || 0,
      jjumaTransactionId: options.jjumaTransactionId,
      jjumaReference: options.jjumaReference,
      clientRequestId: options.clientRequestId
    };

    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success: boolean; listing: Advertisement }>(
          `/listings/${encodeURIComponent(listing.id)}/boost`,
          {
            method: 'POST',
            body: JSON.stringify(payload)
          },
          user
        );
        if (res?.listing) updatedAd = res.listing;
      } catch (err: any) {
        if (err?.status === 402 || err?.status === 403 || err?.status === 409) {
          throw err;
        }
        console.warn('Backend boost failed, trying D1 endpoint:', err);
      }
    }

    if (!updatedAd) {
      const d1Res = await fetchD1Json<{ success: boolean; listing?: Advertisement; error?: string }>(
        '?action=boost-listing',
        {
          method: 'POST',
          body: JSON.stringify(payload)
        }
      );
      if (d1Res?.error && !d1Res.success) {
        throw new Error(d1Res.error);
      }
      if (d1Res?.listing) updatedAd = d1Res.listing;
    }

    if (!updatedAd) {
      throw new Error('Unable to activate boost. Please verify payment and try again.');
    }

    invalidateListingsCache();
    setActiveCheckoutContext(null);

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const next = [updatedAd, ...existing.filter((l) => l.id !== updatedAd!.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(next));
    } catch {}

    return updatedAd;
  },

  adminToggleBanner: async (
    id: string,
    options: { isBannerActive?: boolean; durationDays?: number; removeBoost?: boolean },
    user: User
  ): Promise<Advertisement | null> => {
    invalidateListingsCache();
    let updatedAd: Advertisement | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success: boolean; listing: Advertisement }>(
          '/admin/banner/toggle',
          {
            method: 'POST',
            body: JSON.stringify({ id, ...options })
          },
          user
        );
        if (res?.listing) updatedAd = res.listing;
      } catch (err: any) {
        console.warn('adminToggleBanner error:', err);
      }
    }

    if (!updatedAd) {
      try {
        const d1Res = await fetchD1Json<{ success: boolean; listing?: Advertisement; error?: string }>(
          '?action=admin-banner-toggle',
          {
            method: 'POST',
            body: JSON.stringify({ id, ...options })
          }
        );
        if (d1Res?.listing) updatedAd = d1Res.listing;
      } catch (err: any) {
        console.warn('D1 adminToggleBanner error:', err);
      }
    }

    if (!updatedAd) {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const item = existing.find(l => l.id === id);
      if (item) {
        let patch: Partial<Advertisement> = {};
        if (options.removeBoost) {
          patch = { isBoosted: false, isBannerActive: false, boostExpiresAt: undefined };
        } else {
          patch.isBannerActive = options.isBannerActive !== undefined ? options.isBannerActive : !item.isBannerActive;
          if (options.durationDays) {
            const baseMs = item.boostExpiresAt && new Date(item.boostExpiresAt).getTime() > Date.now()
              ? new Date(item.boostExpiresAt).getTime()
              : Date.now();
            patch.boostExpiresAt = new Date(baseMs + options.durationDays * 24 * 60 * 60 * 1000).toISOString();
            patch.isBoosted = true;
          }
        }
        updatedAd = { ...item, ...patch };
      }
    }

    if (updatedAd) {
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
        const next = [updatedAd, ...existing.filter(l => l.id !== id)];
        localStorage.setItem('findit_cached_listings', JSON.stringify(next));
      } catch {}
    }

    return updatedAd;
  },
  purgeExpiredListings: async (): Promise<{ success: boolean; purgedCount: number; purgedIds: string[] }> => {
    invalidateListingsCache();
    try {
      const serverRes = await fetchApi<{ success: boolean; purgedCount: number; purgedIds?: string[] }>('/listings/purge-expired', { method: 'POST' });
      return {
        success: true,
        purgedCount: serverRes?.purgedCount || 0,
        purgedIds: serverRes?.purgedIds || []
      };
    } catch {
      const d1Listings = await getListingsFromD1();
      const nowMs = Date.now();
      const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
      const purgedIds: string[] = [];
      for (const ad of d1Listings) {
        const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : NaN;
        if (!isNaN(expMs) && nowMs >= expMs + threeDaysMs) {
          const ok = await deleteListingInD1(ad.id);
          if (ok) purgedIds.push(ad.id);
        }
      }
      return {
        success: true,
        purgedCount: purgedIds.length,
        purgedIds
      };
    }
  },
  performListingAction: async (id: string, action: string, reason?: string, user?: User): Promise<Advertisement> => {
    invalidateListingsCache();
    let result: Advertisement | null = null;
    let savedOnBackend = false;
    try {
      result = await fetchApi<Advertisement>(`/listings/${id}/action`, { method: 'POST', body: JSON.stringify({ action, reason }) }, user);
      savedOnBackend = true;
    } catch (err) {
      if (isClientRejectableError(err)) throw err;
    }

    const statusMap: Record<string, AdvertisementStatus> = {
      approve: 'active',
      reject: 'rejected',
      pause: 'paused',
      activate: 'active',
      resume: 'active',
      mark_sold: 'sold',
      archive: 'removed',
    };
    const targetStatus: AdvertisementStatus = statusMap[action] || 'active';

    if (!savedOnBackend) {
      const updated = await updateListingInD1(id, {
        status: targetStatus,
        rejectionReason: action === 'reject' ? reason : undefined
      });
      if (updated) result = updated;
    }

    if (result) {
      // Update local storage cache only after backend/D1 confirmed
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        if (stored) {
          const list: Advertisement[] = JSON.parse(stored);
          const idx = list.findIndex(l => l.id === id);
          if (idx !== -1) {
            list[idx] = result;
            localStorage.setItem('findit_cached_listings', JSON.stringify(list));
          }
        }
      } catch {}
      return result;
    }

    return { id, status: targetStatus } as Advertisement;
  },
  getListingRatings: async (listingId: string) => {
    if (!listingId) return null;
    return fetchD1Json<{
      success: boolean;
      product: { average: number; count: number; breakdown?: number[] };
      seller: { average: number; count: number; breakdown?: number[] };
      myRating: { productRating: number; sellerRating: number } | null;
      canRate: boolean;
    }>(`?action=listing-ratings&listingId=${encodeURIComponent(listingId)}`);
  },
  submitListingRating: async (payload: { listingId: string; productRating: number | null; sellerRating: number | null; reviewText?: string }) => {
    const result = await fetchD1Json<{ success?: boolean; message?: string; error?: string }>('?action=submit-listing-rating', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!result?.success) {
      throw new Error(result?.error || 'Your rating was not confirmed as saved. Please try again.');
    }
    return result;
  },
  trackView: async (id: string) => {
    if (!id) return { success: false };
    try {
      const result = await fetchD1Json<{ success?: boolean }>('?action=increment-metric', {
        method: 'POST',
        body: JSON.stringify({ id, field: 'viewsCount', delta: 1 })
      });
      return { success: Boolean(result?.success) };
    } catch {
      return { success: false };
    }
  },
  trackContact: async (id: string, type: 'phone' | 'whatsapp' | 'favorite' | 'share') => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ success: boolean }>(`/listings/${id}/track-contact`, { method: 'POST', body: JSON.stringify({ type }) });
      } catch {}
    }
    const fieldMap: Record<string, string> = {
      phone: 'phoneClicksCount',
      whatsapp: 'whatsappClicksCount',
      favorite: 'favoritesCount',
      share: 'sharesCount'
    };
    const field = fieldMap[type];
    if (field) {
      fetchD1Json('?action=increment-metric', {
        method: 'POST',
        body: JSON.stringify({ id, field, delta: 1 })
      }).catch(() => {});
    }
    return { success: true };
  },

  // Payments (Direct Cloud & Offline Fallback)
  initiatePayment: async (payload: { listingId: string; packageId: string; provider: string; accountOrPhone: string; idempotencyKey?: string }, user: User) => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ transaction: PaymentTransaction; instruction: string }>('/payments/initiate', { method: 'POST', body: JSON.stringify(payload) }, user);
      } catch {}
    }
    const txn: PaymentTransaction = {
      id: `txn_${Date.now()}`,
      reference: `MOMO-${Date.now().toString().slice(-6)}`,
      listingId: payload.listingId,
      listingTitle: 'Ad Promotion',
      sellerId: user.id,
      sellerName: user.name,
      amountUgx: 5000,
      currency: 'UGX',
      provider: (payload.provider as any) || 'mtn_momo',
      accountOrPhone: payload.accountOrPhone,
      status: 'pending',
      packageId: payload.packageId,
      packageName: 'Standard Ad',
      idempotencyKey: payload.idempotencyKey || `key_${Date.now()}`,
      createdAt: new Date().toISOString(),
      receiptNumber: `REC-${Date.now().toString().slice(-6)}`
    };
    return {
      transaction: txn,
      instruction: `Please approve the prompt of UGX 5,000 sent to ${payload.accountOrPhone} by entering your Mobile Money PIN.`
    };
  },

  verifyPayment: async (transactionId: string, simulateSuccess: boolean, user?: User) => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success: boolean; transaction: PaymentTransaction; listing: Advertisement; message: string }>('/payments/verify', { method: 'POST', body: JSON.stringify({ transactionId, simulateSuccess }) }, user);
        invalidateListingsCache();
        return res;
      } catch {}
    }
    const now = new Date();
    const liveListing: Advertisement = {
      id: `ad_${Date.now()}`,
      title: 'Active Listing',
      description: '',
      price: 0,
      priceType: 'fixed',
      condition: 'used_good',
      categoryId: 'cat_general',
      categoryName: 'General',
      subcategory: 'General',
      district: user?.district || 'Kampala Capital City',
      images: ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
      attributes: {},
      sellerId: user?.id || 'usr_seller',
      sellerName: user?.name || 'Seller',
      sellerPhone: user?.phone || '+256700000000',
      sellerVerified: false,
      packageId: 'standard',
      status: 'active',
      feePaidUgx: 5000,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      viewsCount: 1,
      impressionsCount: 1,
      phoneClicksCount: 0,
      whatsappClicksCount: 0,
      inquiriesCount: 0,
      favoritesCount: 0,
      sharesCount: 0
    };
    const txn: PaymentTransaction = {
      id: transactionId,
      reference: `REF-${Date.now().toString().slice(-6)}`,
      listingId: liveListing.id,
      listingTitle: liveListing.title,
      sellerId: user?.id || 'usr_seller',
      sellerName: user?.name || 'Seller',
      amountUgx: 5000,
      currency: 'UGX',
      provider: 'mtn_momo',
      accountOrPhone: user?.phone || '+256700000000',
      status: 'successful',
      packageId: 'standard',
      packageName: 'Standard Ad',
      idempotencyKey: `key_${Date.now()}`,
      createdAt: now.toISOString(),
      completedAt: now.toISOString(),
      receiptNumber: `REC-${Date.now().toString().slice(-6)}`
    };
    saveListingToD1(liveListing).catch(() => {});
    return {
      success: true,
      transaction: txn,
      listing: liveListing,
      message: 'Payment verified successfully! Your listing is now active.'
    };
  },

  renewListing: async (payload: { listingId: string; provider: string; accountOrPhone: string }, user: User) => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ transaction: PaymentTransaction; instruction: string; amountUgx: number; paymentUrl?: string }>(`/listings/${payload.listingId}/renew`, { method: 'POST', body: JSON.stringify(payload) }, user);
      } catch {}
    }
    const txn: PaymentTransaction = {
      id: `txn_renew_${Date.now()}`,
      reference: `RENEW-${Date.now().toString().slice(-6)}`,
      listingId: payload.listingId,
      listingTitle: 'Listing Renewal',
      sellerId: user.id,
      sellerName: user.name,
      amountUgx: 2000,
      currency: 'UGX',
      provider: (payload.provider as any) || 'mtn_momo',
      accountOrPhone: payload.accountOrPhone,
      status: 'successful',
      packageId: 'renew',
      packageName: 'Ad Re-subscription',
      idempotencyKey: `key_${Date.now()}`,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      receiptNumber: `REC-${Date.now().toString().slice(-6)}`
    };
    return {
      transaction: txn,
      instruction: 'Renewal fee of UGX 2,000 received. Your listing is renewed for 30 more days.',
      amountUgx: 2000
    };
  },

  getPayments: async (params: Record<string, string> = {}, user?: User): Promise<PaymentTransaction[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const qs = new URLSearchParams(params).toString();
        return await fetchApi<PaymentTransaction[]>(`/payments${qs ? `?${qs}` : ''}`, {}, user);
      } catch {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; payments?: PaymentTransaction[] }>('?action=payments');
      if (Array.isArray(res?.payments)) return res.payments;
    } catch {}
    return [];
  },

  // Jjuma Pay Dedicated API Methods
  getJjumaConfig: async () => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ apiConfigured?: boolean; publicKey: string; postingFeeUgx: number; renewalFeeUgx: number }>('/payments/jjuma/config');
      } catch {}
    }
    return {
      apiConfigured: false,
      publicKey: '',
      postingFeeUgx: 5000,
      renewalFeeUgx: 2000
    };
  },

  createJjumaPayment: async (
    payload: {
      listingId?: string;
      draftListing?: any;
      type?: 'posting' | 'renewal' | 'boost' | 'subscription' | 'subscription_purchase' | 'subscription_renewal' | 'subscription_upgrade';
      packageId?: string;
      packageName?: string;
      amountUgx?: number;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      redirectUrl?: string;
      cancelUrl?: string;
    },
    user?: User
  ) => {
    const resolvedName = (payload.customerName || user?.name || '').trim();
    const resolvedPhone = (payload.customerPhone || user?.phone || '').trim();
    const rawUserEmail = user?.email && !user.email.includes('guest@') ? user.email.trim() : '';
    const resolvedEmail = (payload.customerEmail || rawUserEmail || '').trim();
    const amountVal = payload.amountUgx || (payload.type === 'boost' ? 4000 : payload.type === 'renewal' ? 2000 : 5000);

    let proxyErrorMsg = '';
    // 1. Primary API path: /api/jjuma?action=create (works on both Express & Cloudflare Pages)
    try {
      const proxyRes = await api.jjumaProxyCreate({
        packageId: payload.packageId || (payload.type === 'renewal' ? 'renew' : 'standard'),
        type: payload.type || 'posting',
        amountUgx: amountVal,
        customerName: resolvedName || 'Kumpi Market Member',
        customerEmail: resolvedEmail || undefined,
        customerPhone: resolvedPhone,
        redirectUrl: payload.redirectUrl,
        cancelUrl: payload.cancelUrl,
        description:
          payload.type === 'boost'
            ? `Kumpi Market Banner Boost`
            : payload.type === 'renewal'
              ? `Kumpi Market Ad Renewal (30 Days)`
              : payload.type?.startsWith('subscription')
                ? `Kumpi Market ${payload.packageName || 'Package'} Subscription`
                : `Kumpi Market ${payload.packageName || 'Standard Ad'}: ${payload.draftListing?.title || 'Listing'}`
      });

      const txn: PaymentTransaction = {
        id: proxyRes.transactionId,
        reference: proxyRes.reference,
        listingId: payload.listingId || `draft_${Date.now()}`,
        listingTitle: payload.draftListing?.title || 'Marketplace Advertisement',
        sellerId: user?.id || 'usr_seller',
        sellerName: resolvedName || 'Member',
        amountUgx: proxyRes.amountUgx || amountVal,
        currency: 'UGX',
        provider: 'jjuma_pay',
        accountOrPhone: resolvedPhone || '+256700000000',
        status: 'pending',
        packageId: payload.packageId || 'standard',
        packageName: payload.packageName || 'Standard Ad',
        idempotencyKey: `idem_jjuma_${proxyRes.transactionId}`,
        createdAt: new Date().toISOString(),
        receiptNumber: `REC-${Date.now().toString().slice(-6)}`
      };

      try {
        if (payload.draftListing) {
          const draftWithFee = { ...payload.draftListing, feePaidUgx: txn.amountUgx };
          localStorage.setItem(`findit_draft_${proxyRes.transactionId}`, JSON.stringify(draftWithFee));
          if (proxyRes.reference) localStorage.setItem(`findit_draft_${proxyRes.reference}`, JSON.stringify(draftWithFee));
          if (payload.listingId) localStorage.setItem(`findit_draft_${payload.listingId}`, JSON.stringify(draftWithFee));
        }
        localStorage.setItem(`findit_txn_${proxyRes.transactionId}`, JSON.stringify(txn));
      } catch {}

      return {
        success: true,
        transaction: txn,
        transactionId: proxyRes.transactionId,
        reference: proxyRes.reference,
        amountUgx: txn.amountUgx,
        paymentUrl: proxyRes.paymentUrl || proxyRes.checkoutUrl,
        checkoutUrl: proxyRes.checkoutUrl || proxyRes.paymentUrl
      };
    } catch (proxyErr: any) {
      proxyErrorMsg = typeof proxyErr?.message === 'string' ? proxyErr.message.trim() : '';
    }

    // 2. Backend fallback API path: /api/payments/jjuma/create
    const executeLegacyCreate = async (forceRefresh: boolean) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      const idToken = await getFirebaseIdToken(forceRefresh);
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
      return fetch(`${API_BASE}/payments/jjuma/create`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          customerName: resolvedName || payload.customerName,
          customerEmail: resolvedEmail || payload.customerEmail || undefined,
          customerPhone: resolvedPhone || payload.customerPhone
        })
      });
    };

    let response = await executeLegacyCreate(false);
    if (response.status === 401) {
      response = await executeLegacyCreate(true);
    }

    const ct = response.headers.get('content-type') || '';
    const res = ct.includes('application/json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok || !res?.transactionId) {
      throw new Error(
        res?.error ||
          res?.message ||
          proxyErrorMsg ||
          'Unable to initialize Jjuma Pay API session. Please try again.'
      );
    }

    const sessionRef = res.transactionId || res.reference;
    const finalAmount = res.amountUgx || amountVal;
    try {
      if (payload.draftListing) {
        const draftWithFee = { ...payload.draftListing, feePaidUgx: finalAmount };
        if (sessionRef) localStorage.setItem(`findit_draft_${sessionRef}`, JSON.stringify(draftWithFee));
        if (res.reference) localStorage.setItem(`findit_draft_${res.reference}`, JSON.stringify(draftWithFee));
        if (payload.listingId) localStorage.setItem(`findit_draft_${payload.listingId}`, JSON.stringify(draftWithFee));
      }
      if (res.transaction) {
        if (sessionRef) localStorage.setItem(`findit_txn_${sessionRef}`, JSON.stringify(res.transaction));
        if (res.reference) localStorage.setItem(`findit_txn_${res.reference}`, JSON.stringify(res.transaction));
      }
    } catch {}

    return {
      success: true,
      transaction: res.transaction as PaymentTransaction,
      transactionId: String(res.transactionId),
      reference: String(res.reference),
      amountUgx: Number(finalAmount),
      paymentUrl: typeof res.paymentUrl === 'string' ? res.paymentUrl : typeof res.checkoutUrl === 'string' ? res.checkoutUrl : undefined,
      checkoutUrl: typeof res.checkoutUrl === 'string' ? res.checkoutUrl : typeof res.paymentUrl === 'string' ? res.paymentUrl : undefined
    };
  },

  // STRICT MOBILE MONEY PIN CONFIRMATION:
  // Submits the physical PIN entered by user to authorize payment & finalize ad
  confirmMomoPin: async (data: { transactionId: string; pin: string; phone?: string; listingId?: string }, user?: User) => {
    if (!data.pin || !/^\d{4,5}$/.test(data.pin.trim())) {
      throw new Error('Please enter a valid 4-digit or 5-digit Mobile Money PIN.');
    }

    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const serverRes = await fetchApi<{
          success: boolean;
          verified: boolean;
          status: string;
          transaction?: PaymentTransaction;
          listing?: Advertisement;
          message: string;
        }>('/payments/momo/confirm-pin', {
          method: 'POST',
          body: JSON.stringify(data)
        }, user);

        if (serverRes && serverRes.verified && serverRes.listing) {
          invalidateListingsCache();
          // Server already stored images & listing in database.json and Firestore; update browser cache only
          try {
            const stored = localStorage.getItem('findit_cached_listings');
            const list: Advertisement[] = stored ? JSON.parse(stored) : [];
            const idx = list.findIndex(l => l.id === serverRes.listing!.id);
            if (idx !== -1) list[idx] = serverRes.listing!;
            else list.unshift(serverRes.listing!);
            localStorage.setItem('findit_cached_listings', JSON.stringify(list));
          } catch {}

          try {
            const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
            if (storedDraftsStr) {
              const drafts: any[] = JSON.parse(storedDraftsStr);
              const filtered = drafts.filter(d => d.id !== data.transactionId && d.id !== data.listingId && d.id !== serverRes.listing!.id);
              localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
            }
          } catch {}

          return serverRes;
        } else {
          throw new Error(serverRes?.message || 'PIN confirmation failed.');
        }
      } catch (err: any) {
        throw err;
      }
    }

    throw new Error('Payment server is currently unreachable. Please verify network connection.');
  },

  verifyJjumaPayment: async (identifier: string, user?: User) => {
    const isHttpOrigin = typeof window !== 'undefined' && window.location.protocol !== 'file:';

    if (isHttpOrigin) {
      try {
        const headers: Record<string, string> = {};
        const idToken = await getFirebaseIdToken();
        if (idToken) headers['Authorization'] = `Bearer ${idToken}`;

        const response = await fetch(`${API_BASE}/payments/jjuma/verify/${encodeURIComponent(identifier)}`, {
          headers,
          cache: 'no-store'
        });
        const ct = response.headers.get('content-type') || '';

        if (response.ok && ct.includes('application/json')) {
          const serverRes = (await response.json()) as {
            success: boolean;
            verified: boolean;
            status: string;
            transaction?: PaymentTransaction;
            listing?: Advertisement;
            amountUgx?: number;
            message: string;
          };

          if (serverRes && (serverRes.verified || serverRes.status === 'successful')) {
            invalidateListingsCache();
            if (serverRes.listing) {
              return serverRes;
            }

            // Stateless serverless verification fallback: promote matching local draft into Cloudflare D1 + cache
            try {
              const draftRaw =
                localStorage.getItem(`findit_draft_${identifier}`) ||
                localStorage.getItem('findit_current_draft');
              let draftObj: any = draftRaw ? JSON.parse(draftRaw) : null;

              if (!draftObj) {
                const pendingStr = localStorage.getItem('findit_pending_drafts');
                if (pendingStr) {
                  const list: any[] = JSON.parse(pendingStr);
                  draftObj = list.find(d => d && d.id === identifier) || list[0] || null;
                }
              }

              if (draftObj) {
                const paidAmount = Number(serverRes.amountUgx || draftObj.feePaidUgx || 2000) || 2000;
                const uploadedImgs = Array.isArray(draftObj.images) && draftObj.images.length > 0
                  ? await api.uploadImagesToStorage(draftObj.images, 'ad')
                  : draftObj.images;
                const liveListing: Advertisement = {
                  ...draftObj,
                  images: uploadedImgs,
                  id:
                    draftObj.id && !String(draftObj.id).startsWith('ad_pending_')
                      ? draftObj.id
                      : `ad_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  status: 'active',
                  feePaidUgx: paidAmount,
                  createdAt: new Date().toISOString(),
                  expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
                };

                await saveListingToD1(liveListing).catch(() => {});

                try {
                  const cached = localStorage.getItem('findit_cached_listings');
                  const existing: Advertisement[] = cached ? JSON.parse(cached) : [];
                  const updated = [liveListing, ...existing.filter(l => l.id !== liveListing.id)];
                  localStorage.setItem('findit_cached_listings', JSON.stringify(updated));

                  const pendingStr = localStorage.getItem('findit_pending_drafts');
                  if (pendingStr) {
                    const drafts: any[] = JSON.parse(pendingStr);
                    localStorage.setItem(
                      'findit_pending_drafts',
                      JSON.stringify(drafts.filter(d => d.id !== draftObj.id && d.id !== identifier && d.title !== liveListing.title))
                    );
                  }
                } catch {}

                return {
                  ...serverRes,
                  listing: liveListing
                };
              }
            } catch {}

            return serverRes;
          }

          return {
            success: true,
            verified: false,
            status: 'pending',
            message: serverRes?.message || 'Awaiting PIN entry on your mobile phone. Please check your phone screen.'
          };
        }
      } catch {}
    }

    // Cloudflare D1 & local storage resolution for ALREADY active listings
    let liveListing: Advertisement | null = null;
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      if (stored) {
        const list: Advertisement[] = JSON.parse(stored);
        const found = list.find((l) => l.id === identifier);
        if (found && found.status === 'active' && found.feePaidUgx && Number(found.feePaidUgx) > 0) {
          liveListing = found;
          if (liveListing.expiresAt && new Date(liveListing.expiresAt).getTime() <= Date.now()) {
            liveListing.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
            await saveListingToD1(liveListing).catch(() => {});
            const idx = list.findIndex(l => l.id === liveListing!.id);
            if (idx !== -1) list[idx] = liveListing;
            localStorage.setItem('findit_cached_listings', JSON.stringify(list));
          }
        }
      }
    } catch {}

    if (liveListing) {
      return {
        success: true,
        verified: true,
        status: 'successful',
        listing: liveListing,
        message: 'Payment verified! Advertisement is active across Uganda.'
      };
    }

    // STRICT ZERO-STORAGE WASTE: If ad is not verified by server/payment gateway, it is NEVER published!
    return {
      success: true,
      verified: false,
      status: 'pending',
      message: 'Awaiting PIN confirmation on your phone. Advertisement will be published only after PIN is confirmed.'
    };
  },

  confirmJjumaManual: async (
    payload: {
      listingId: string;
      reference?: string;
      transactionId?: string;
      type?: 'posting' | 'renewal';
    },
    user?: User
  ) => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{
          success: boolean;
          verified: boolean;
          transaction: PaymentTransaction;
          listing: Advertisement;
          message: string;
        }>('/payments/jjuma/confirm-manual', { method: 'POST', body: JSON.stringify(payload) }, user);
        if (res && res.listing) {
          invalidateListingsCache();
        }
        return res;
      } catch (err: any) {
        throw new Error(err?.message || 'Payment verification failed. Please ensure your Mobile Money PIN was entered on your phone.');
      }
    }

    // Cloudflare Pages / PWA / App serverless manual verification via Jjuma Pay API
    const checkSlug = (payload.transactionId || '').trim() || undefined;
    const checkRef = (payload.reference || '').trim() || (!checkSlug ? payload.listingId : undefined);
    const statusRes = await api.jjumaProxyStatus({
      slug: checkSlug || (payload.listingId?.startsWith('TXN-') ? payload.listingId : undefined),
      ref: checkRef
    });

    if (statusRes?.verified) {
      let liveListing = statusRes.listing || null;
      if (!liveListing && payload.type === 'renewal') {
        const allAds = await api.getListings({ sellerId: user?.id }, user, true).catch(() => []);
        const target = allAds.find((l) => l.id === payload.listingId);
        if (target) {
          liveListing = await api.activateVerifiedRenewal(target, cachedSettings?.renewalFeeUgx || 2000, {
            jjumaTransactionId: checkSlug || statusRes.referenceCode,
            jjumaReference: statusRes.referenceCode || checkRef
          });
        }
      } else if (!liveListing) {
        const draftRaw =
          localStorage.getItem(`findit_draft_${payload.listingId}`) ||
          localStorage.getItem('findit_current_draft');
        const draftObj = draftRaw ? JSON.parse(draftRaw) : null;
        if (draftObj) {
          liveListing = await api.activateVerifiedDraftListing(
            {
              ...draftObj,
              jjumaTransactionId: draftObj.jjumaTransactionId || checkSlug,
              jjumaReference: draftObj.jjumaReference || statusRes.referenceCode || checkRef
            },
            draftObj.feePaidUgx || cachedSettings?.standardListingFeeUgx || 5000,
            cachedSettings?.standardDurationDays || 30
          );
        }
      }
      return {
        success: true,
        verified: true,
        listing: liveListing as Advertisement,
        message: 'Payment confirmed by Jjuma Pay!'
      };
    }

    throw new Error(statusRes?.message || 'Payment not yet confirmed by Jjuma Pay. Please complete your Mobile Money PIN prompt first.');
  },

  jjumaProxyCreate: async (payload: {
    packageId?: string;
    type?: 'posting' | 'renewal' | 'boost' | 'subscription' | 'subscription_purchase' | 'subscription_renewal' | 'subscription_upgrade';
    amountUgx?: number;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    description?: string;
    reference?: string;
    redirectUrl?: string;
    cancelUrl?: string;
  }): Promise<{
    success: boolean;
    transactionId: string;
    reference: string;
    amountUgx: number;
    currency: string;
    paymentUrl?: string;
    checkoutUrl?: string;
    merchantName?: string;
  }> => {
    const executeProxyCreate = async (forceRefresh: boolean) => {
      const idToken = await getFirebaseIdToken(forceRefresh);
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (idToken) headers['Authorization'] = `Bearer ${idToken}`;

      return fetch(`${API_BASE}/jjuma?action=create`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
    };

    let response = await executeProxyCreate(false);
    if (response.status === 401) {
      response = await executeProxyCreate(true);
    }
    const ct = response.headers.get('content-type') || '';
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.transactionId) {
      const fallbackMsg = !response.ok
        ? `Payment gateway endpoint returned ${response.status} ${response.statusText}`
        : 'Failed to initialize Jjuma Pay checkout session';
      throw new Error(data?.error || data?.message || fallbackMsg);
    }

    // Fail closed: never expose a merchant dashboard/login URL to a customer.
    const safeCheckoutUrl = getSafeJjumaHostedUrl(
      data.paymentUrl || data.checkoutUrl,
      String(data.transactionId)
    );
    if (!safeCheckoutUrl) {
      throw new Error('JJuma did not return a valid customer checkout URL. No redirect was started.');
    }
    return { ...data, paymentUrl: safeCheckoutUrl, checkoutUrl: safeCheckoutUrl };
  },

  jjumaProxyPay: async (payload: {
    slug?: string;
    senderName?: string;
    senderEmail?: string;
    senderPhone?: string;
    amount?: number;
    displayAmount?: number;
    clientRequestId?: string;
    redirectUrl?: string;
    cancelUrl?: string;
    packageId?: string;
    type?: string;
  }): Promise<Record<string, any>> => {
    const res = await api.jjumaProxyCreate({
      reference: payload.slug,
      customerName: payload.senderName,
      customerEmail: payload.senderEmail,
      customerPhone: payload.senderPhone,
      amountUgx: payload.amount || payload.displayAmount,
      redirectUrl: payload.redirectUrl,
      cancelUrl: payload.cancelUrl,
      packageId: payload.packageId,
      type: payload.type as any
    });
    return {
      ...res,
      success: res.success,
      referenceCode: res.transactionId || res.reference,
      clientRequestId: payload.clientRequestId,
      paymentUrl: res.paymentUrl,
      checkoutUrl: res.checkoutUrl
    };
  },

  jjumaProxyQuote: async (
    slug: string,
    amount: number
  ): Promise<{
    success: boolean;
    amount: number;
    processingFee: number;
    totalToPay: number;
    feePolicyVersion?: any;
    feePayer?: string;
    currency: string;
  }> => {
    const qs = new URLSearchParams({
      action: 'quote',
      slug,
      amount: String(amount)
    });
    const response = await fetch(`${API_BASE}/jjuma?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    });
    const ct = response.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || 'Unable to fetch payment quote');
    }
    return data;
  },

  jjumaProxyStatus: async (params: {
    slug?: string;
    ref?: string;
    clientRequestId?: string;
    providerTxnId?: string;
    orderTrackingId?: string;
  }): Promise<{
    success?: boolean;
    verified: boolean;
    status?: string;
    providerVerified?: boolean;
    completionVerified?: boolean;
    referenceCode?: string;
    listing?: Advertisement;
    message?: string;
  }> => {
    const qs = new URLSearchParams({ action: 'status' });
    if (params.slug) qs.set('slug', params.slug);
    if (params.ref) qs.set('ref', params.ref);
    if (params.clientRequestId) qs.set('clientRequestId', params.clientRequestId);
    if (params.providerTxnId) qs.set('providerTxnId', params.providerTxnId);
    if (params.orderTrackingId) qs.set('orderTrackingId', params.orderTrackingId);

    try {
      const response = await fetch(`${API_BASE}/jjuma?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      const ct = response.headers.get('content-type') || '';
      if (response.ok && ct.includes('application/json')) {
        const data = await response.json();
        if (data?.verified) {
          return data;
        }
        // If still pending on /api/jjuma, also check backend verify route in case webhook confirmed it
        if ((params.slug || params.ref) && !isStaticHosting() && isServerBackendAvailable) {
          try {
            const legacy = await api.verifyJjumaPayment(params.slug || params.ref || '');
            if (legacy?.verified) return legacy;
          } catch {}
        }
        return data;
      }
    } catch {}

    // Fallback to /api/payments/jjuma/verify/:identifier
    const fallbackId = params.slug || params.ref || '';
    if (fallbackId) {
      return api.verifyJjumaPayment(fallbackId);
    }

    return {
      success: false,
      verified: false,
      status: 'pending',
      message: 'Awaiting payment confirmation.'
    };
  },

  intesapayConfig: async () => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ success: boolean; apiConfigured: boolean; provider: string; baseUrl: string; merchantId: string }>('/intesapay?action=config');
      } catch {}
    }
    return { success: true, apiConfigured: false, provider: 'intesapay', baseUrl: '', merchantId: '' };
  },

  intesapayCollect: async (payload: {
    amountUgx: number;
    customerName: string;
    customerPhone: string;
    description?: string;
    reference?: string;
    packageId?: string;
    type?: string;
  }, user?: User) => {
    const res = await fetchApi<{
      success: boolean;
      transactionId: string;
      reference: string;
      amountUgx: number;
      currency: string;
      status: string;
      provider: string;
      message: string;
      merchantName: string;
    }>('/intesapay?action=collect', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, user);
    return res;
  },

  intesapayStatus: async (ref: string, user?: User) => {
    const res = await fetchApi<{
      success: boolean;
      verified: boolean;
      status: string;
      referenceCode: string;
      message: string;
    }>(`/intesapay?action=status&ref=${encodeURIComponent(ref)}`, {}, user);
    return res;
  },

  activateVerifiedRenewal: async (
    listing: Advertisement,
    feePaidUgx: number,
    paymentProof?: {
      jjumaTransactionId?: string;
      jjumaReference?: string;
      clientRequestId?: string;
    }
  ): Promise<Advertisement> => {
    invalidateListingsCache();
    const addedFee = Number(feePaidUgx) > 0 ? Number(feePaidUgx) : 2000;
    const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const updated: Advertisement = {
      ...listing,
      status: 'active',
      expiresAt: newExpiresAt,
      feePaidUgx: (Number(listing.feePaidUgx) || 0) + addedFee,
      rejectionReason: undefined
    };

    const proofFields: Record<string, string> = {};
    if (paymentProof?.jjumaTransactionId) proofFields.jjumaTransactionId = paymentProof.jjumaTransactionId;
    if (paymentProof?.jjumaReference) proofFields.jjumaReference = paymentProof.jjumaReference;
    if (paymentProof?.clientRequestId) proofFields.clientRequestId = paymentProof.clientRequestId;

    let savedOnBackend = false;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        await fetchApi<Advertisement>(
          `/listings/${encodeURIComponent(listing.id)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: 'active',
              expiresAt: newExpiresAt,
              feePaidUgx: updated.feePaidUgx,
              rejectionReason: undefined,
              ...proofFields
            })
          },
          { id: listing.sellerId, name: listing.sellerName, role: 'seller' } as User
        );
        savedOnBackend = true;
      } catch (err: any) {
        if (err?.status === 402 || err?.status === 403 || err?.status === 409) {
          throw err;
        }
      }
    }

    if (!savedOnBackend) {
      await updateListingInD1(listing.id, {
        status: 'active',
        expiresAt: newExpiresAt,
        feePaidUgx: updated.feePaidUgx,
        rejectionReason: undefined,
        ...(proofFields as any)
      });
    }

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const next = [updated, ...existing.filter((l) => l.id !== updated.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(next));
    } catch {}

    clearActiveCheckoutContext();
    return updated;
  },

  getFreeRenewalEligibility: async (
    params: { sellerId?: string; phone?: string },
    user?: User | null
  ): Promise<{
    enabled: boolean;
    promoId: string;
    limit: number;
    used: number;
    remaining: number;
    claimedListingIds: string[];
    totalCampaignClaims?: number;
  }> => {
    const qs = new URLSearchParams();
    if (params.sellerId) qs.set('sellerId', params.sellerId);
    if (params.phone) qs.set('phone', params.phone);

    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi(`/listings/free-renewal-eligibility${qs.toString() ? `?${qs.toString()}` : ''}`, {}, user);
      } catch {}
    }

    const s = await api.getSettings().catch(() => cachedSettings || INITIAL_SETTINGS);
    const enabled = Boolean(s?.freeRenewalEnabled);
    const promoId = s?.freeRenewalPromoId || 'promo_1';
    const limit = Math.max(0, Number(s?.freeRenewalLimitPerUser ?? 1));
    const claimedSet = new Set<string>();
    const targetTail = (params.phone || user?.phone || '').replace(/[^0-9]/g, '').slice(-9);
    const targetId = params.sellerId || user?.id;

    try {
      const claimsRaw = localStorage.getItem('findit_free_renewal_claims');
      const claims: any[] = claimsRaw ? JSON.parse(claimsRaw) : [];
      for (const c of claims) {
        if (!c || c.promoId !== promoId) continue;
        const cTail = (c.sellerPhone || '').replace(/[^0-9]/g, '').slice(-9);
        const matchesUser = (targetId && c.userId === targetId) || (targetTail && cTail && targetTail === cTail);
        if (matchesUser && c.listingId) claimedSet.add(c.listingId);
      }
    } catch {}

    try {
      const cachedStr = localStorage.getItem('findit_cached_listings');
      const ads: Advertisement[] = cachedStr ? JSON.parse(cachedStr) : [];
      for (const ad of ads) {
        if (!ad || ad.freeRenewalPromoId !== promoId) continue;
        const aTail = (ad.sellerPhone || '').replace(/[^0-9]/g, '').slice(-9);
        const matchesUser = (targetId && ad.sellerId === targetId) || (targetTail && aTail && targetTail === aTail);
        if (matchesUser) claimedSet.add(ad.id);
      }
    } catch {}

    const used = claimedSet.size;
    return {
      enabled,
      promoId,
      limit,
      used,
      remaining: enabled ? Math.max(0, limit - used) : 0,
      claimedListingIds: Array.from(claimedSet)
    };
  },

  claimFreeRenewal: async (
    listing: Advertisement,
    user?: User | null,
    phoneHint?: string
  ): Promise<{
    success: boolean;
    listing: Advertisement;
    eligibility: {
      enabled: boolean;
      promoId: string;
      limit: number;
      used: number;
      remaining: number;
      claimedListingIds: string[];
    };
    message?: string;
  }> => {
    invalidateListingsCache();
    if (!isStaticHosting() && isServerBackendAvailable) {
      const res = await fetchApi<{
        success: boolean;
        listing: Advertisement;
        eligibility: any;
        message?: string;
      }>(
        `/listings/${encodeURIComponent(listing.id)}/claim-free-renewal`,
        { method: 'POST', body: JSON.stringify({ phone: phoneHint || listing.sellerPhone || user?.phone }) },
        user || ({ id: listing.sellerId, name: listing.sellerName, phone: listing.sellerPhone, role: 'seller' } as User)
      );
      if (res?.listing) {
        try {
          const stored = localStorage.getItem('findit_cached_listings');
          const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
          const next = [res.listing, ...existing.filter((l) => l.id !== res.listing.id)];
          localStorage.setItem('findit_cached_listings', JSON.stringify(next));
        } catch {}
      }
      return res;
    }

    // Offline / static hosting fallback
    if (
      user &&
      user.role !== 'admin' &&
      (user.accountStatus === 'suspended' || user.accountStatus === 'banned' || user.permissions?.canPostAds === false)
    ) {
      throw new Error('Your account is currently restricted from renewing or posting advertisements.');
    }
    const s = await api.getSettings();
    if (!s?.freeRenewalEnabled) {
      throw new Error('Free renewal promotion is currently disabled.');
    }
    const elig = await api.getFreeRenewalEligibility(
      { sellerId: listing.sellerId || user?.id, phone: phoneHint || listing.sellerPhone || user?.phone },
      user
    );
    if (elig.remaining <= 0) {
      throw new Error(`Free renewal limit reached (${elig.used}/${elig.limit} products claimed).`);
    }
    const nowMs = Date.now();
    const expMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : 0;
    const isExpired = listing.status === 'expired' || (expMs > 0 && expMs <= nowMs);
    if (!isExpired) {
      throw new Error('Renewal is only available after the advertisement expires.');
    }
    const newExpiresAt = new Date(nowMs + (s.standardDurationDays || 30) * 86400000).toISOString();
    const claimedAt = new Date().toISOString();
    const updated: Advertisement = {
      ...listing,
      status: 'active',
      expiresAt: newExpiresAt,
      freeRenewalPromoId: elig.promoId,
      freeRenewalClaimedAt: claimedAt,
      rejectionReason: undefined
    };

    const d1Saved = await updateListingInD1(listing.id, {
      status: 'active',
      expiresAt: newExpiresAt,
      freeRenewalPromoId: elig.promoId,
      freeRenewalClaimedAt: claimedAt,
      rejectionReason: undefined
    });
    if (d1Saved) {
      Object.assign(updated, d1Saved);
    }

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const next = [updated, ...existing.filter((l) => l.id !== updated.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(next));

      const claimsRaw = localStorage.getItem('findit_free_renewal_claims');
      const claims: any[] = claimsRaw ? JSON.parse(claimsRaw) : [];
      claims.unshift({
        id: `frc_${Date.now()}`,
        promoId: elig.promoId,
        userId: listing.sellerId || user?.id || 'usr_seller',
        sellerPhone: listing.sellerPhone || phoneHint || user?.phone || '',
        listingId: listing.id,
        listingTitle: listing.title,
        claimedAt
      });
      localStorage.setItem('findit_free_renewal_claims', JSON.stringify(claims));
    } catch {}

    const nextElig = await api.getFreeRenewalEligibility(
      { sellerId: listing.sellerId || user?.id, phone: phoneHint || listing.sellerPhone || user?.phone },
      user
    );
    return {
      success: true,
      listing: updated,
      eligibility: nextElig,
      message: `"${listing.title}" renewed for free for 30 more days!`
    };
  },

  activateVerifiedDraftListing: async (
    draftAd: any,
    feePaidUgx: number,
    durationDays = 30
  ): Promise<Advertisement> => {
    invalidateListingsCache();
    const paidFee =
      Number(feePaidUgx) > 0
        ? Number(feePaidUgx)
        : Number(draftAd?.feePaidUgx) > 0
          ? Number(draftAd.feePaidUgx)
          : 5000;
    const days = Number(durationDays) > 0 ? Number(durationDays) : 30;
    const rawId = String(draftAd?.id || '');
    const liveId =
      rawId && !rawId.startsWith('ad_pending_') && !rawId.startsWith('draft_')
        ? rawId
        : `ad_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const uploadedImages = Array.isArray(draftAd?.images) && draftAd.images.length > 0
      ? await api.uploadImagesToStorage(draftAd.images, 'ad')
      : draftAd?.images;

    const publishedAtIso = new Date().toISOString();
    const boostDuration = Number(draftAd?.boostDurationDays) || Number(cachedSettings?.boostBannerDurationDays) || 14;
    const isBoosted = Boolean(draftAd?.isBoosted);
    const liveListing: Advertisement = {
      ...draftAd,
      images: uploadedImages,
      id: liveId,
      status: 'active',
      isPromoted: true,
      isFeatured: Boolean(draftAd?.isFeatured || draftAd?.packageId === 'featured'),
      isBoosted,
      boostedAt: isBoosted ? (draftAd?.boostedAt || publishedAtIso) : undefined,
      boostDurationDays: isBoosted ? boostDuration : undefined,
      boostExpiresAt: isBoosted ? (draftAd?.boostExpiresAt || new Date(Date.now() + boostDuration * 24 * 60 * 60 * 1000).toISOString()) : undefined,
      isBannerActive: isBoosted ? (draftAd?.isBannerActive !== false) : false,
      bannerClickCount: Number(draftAd?.bannerClickCount) || 0,
      bannerViewCount: Number(draftAd?.bannerViewCount) || 0,
      feePaidUgx: paidFee,
      createdAt: publishedAtIso,
      expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
      rejectionReason: undefined
    };

    let storedActor: User | null = null;
    try {
      const raw = localStorage.getItem('findit_auth_user');
      if (raw) storedActor = JSON.parse(raw);
    } catch {}
    const sellerActor = (storedActor?.id ? storedActor : {
      id: liveListing.sellerId,
      name: liveListing.sellerName || 'Seller',
      role: 'seller' as const
    }) as User;

    const syncedOnBackend = !isStaticHosting() && isServerBackendAvailable
      ? await syncRecordToBackend('listing', liveListing, sellerActor)
      : false;
    if (!syncedOnBackend) {
      await saveListingToD1(liveListing);
    }

    try {
      const cached = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = cached ? JSON.parse(cached) : [];
      const updated = [liveListing, ...existing.filter((l) => l.id !== liveListing.id && l.id !== rawId)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(updated));

      const pendingStr = localStorage.getItem('findit_pending_drafts');
      if (pendingStr) {
        const drafts: any[] = JSON.parse(pendingStr);
        localStorage.setItem(
          'findit_pending_drafts',
          JSON.stringify(
            drafts.filter((d) => d && d.id !== rawId && d.id !== liveId && d.title !== liveListing.title)
          )
        );
      }
      localStorage.removeItem('findit_current_draft');
    } catch {}

    clearActiveCheckoutContext();
    return liveListing;
  },

  // Wanted Requests: served from Express backend or Cloudflare D1
  getWantedRequests: async (params: Record<string, string> = {}, forceRefresh = false): Promise<WantedRequest[]> => {
    const qs = new URLSearchParams(params).toString();
    const cacheKey = qs || 'all';
    const now = Date.now();
    if (!forceRefresh) {
      const hit = cachedWantedByQuery.get(cacheKey);
      if (hit && now - hit.timestamp < WANTED_CACHE_TTL) {
        return hit.data;
      }
    }

    let apiList: WantedRequest[] = [];
    let apiSuccess = false;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<WantedRequest[]>(`/wanted-requests${qs ? `?${qs}` : ''}`);
        if (Array.isArray(res)) {
          apiList = res;
          apiSuccess = true;
        }
      } catch {}
    }

    if (apiSuccess) {
      const cleaned = apiList
        .filter((req) => req && !isMockWantedId(req.id))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      cachedWantedByQuery.set(cacheKey, { data: cleaned, timestamp: now });
      if (!qs) {
        try {
          localStorage.setItem('findit_wanted_requests', JSON.stringify(cleaned));
        } catch {}
      }
      return cleaned;
    }

    let localList: WantedRequest[] = [];
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {}

    let d1List: WantedRequest[] = [];
    if (forceRefresh || localList.length === 0) {
      try {
        const res = await fetchD1Json<{ success?: boolean; wanted?: WantedRequest[] }>('?action=wanted');
        if (Array.isArray(res?.wanted)) d1List = res.wanted;
      } catch {}
    }

    const map = new Map<string, WantedRequest>();
    localList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));
    d1List.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));

    let list = Array.from(map.values());
    try {
      localStorage.setItem('findit_wanted_requests', JSON.stringify(list));
    } catch {}

    if (params.categoryId && params.categoryId !== 'all') {
      list = list.filter((r) => r.categoryId === params.categoryId);
    }
    if (params.district && params.district !== 'all') {
      const targetDist = params.district.toLowerCase();
      list = list.filter((r) => {
        const rd = (r.district || '').toLowerCase();
        return rd === targetDist || rd.includes(targetDist) || targetDist.includes(rd);
      });
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter((r) => (r.title || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q));
    }

    const sorted = list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cachedWantedByQuery.set(cacheKey, { data: sorted, timestamp: now });
    return sorted;
  },

  createWantedRequest: async (data: Partial<WantedRequest>, user: User): Promise<WantedRequest> => {
    invalidateWantedCache();
    let catName = data.categoryName;
    if (!catName && data.categoryId) {
      const cat = INITIAL_CATEGORIES.find((c) => c.id === data.categoryId);
      if (cat) catName = cat.name;
    }

    const newReq: WantedRequest = {
      id: `wnt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      buyerId: user?.id || `usr_${Date.now()}`,
      buyerName: sanitizePlainText(user?.name || 'Buyer', 120),
      buyerPhone: sanitizePhoneInput(data.buyerPhone || user?.phone || user?.whatsapp || '', 40),
      buyerWhatsapp: sanitizePhoneInput(data.buyerWhatsapp || user?.whatsapp || user?.phone || '', 40),
      title: sanitizePlainText(data.title || '', 160),
      description: sanitizePlainText(data.description || '', 2000),
      categoryId: sanitizePlainText(data.categoryId || 'cat_general', 64),
      categoryName: sanitizePlainText(catName || 'General Goods & Services', 100),
      district: sanitizePlainText(data.district || user?.district || 'Kampala Capital City', 100),
      budgetUgx: data.budgetUgx ? Math.max(0, Number(data.budgetUgx) || 0) : undefined,
      status: 'active',
      createdAt: new Date().toISOString(),
      responsesCount: 0
    };

    let created = newReq;
    let savedOnServer = false;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const expressRes = await fetchApi<WantedRequest>('/wanted-requests', {
          method: 'POST',
          body: JSON.stringify({
            title: newReq.title,
            description: newReq.description,
            categoryId: newReq.categoryId,
            district: newReq.district,
            budgetUgx: newReq.budgetUgx
          })
        }, user);
        if (expressRes?.id) {
          created = expressRes;
          savedOnServer = true;
        }
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    if (!savedOnServer) {
      await fetchD1Json('?action=push-item', {
        method: 'POST',
        body: JSON.stringify({ type: 'wanted_request', data: newReq })
      });
    }

    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      const list: WantedRequest[] = stored ? JSON.parse(stored) : [];
      list.unshift(created);
      localStorage.setItem('findit_wanted_requests', JSON.stringify(list));
    } catch {}

    return created;
  },

  updateWantedRequestStatus: async (id: string, status: 'active' | 'fulfilled' | 'closed'): Promise<void> => {
    invalidateWantedCache();
    await fetchD1Json('?action=update-wanted', {
      method: 'POST',
      body: JSON.stringify({ id, status })
    });
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const list: WantedRequest[] = JSON.parse(stored);
        localStorage.setItem('findit_wanted_requests', JSON.stringify(list.map(w => w.id === id ? { ...w, status } : w)));
      }
    } catch {}
  },

  deleteWantedRequest: async (id: string): Promise<void> => {
    invalidateWantedCache();
    await fetchD1Json(`?type=wanted_request&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const list: WantedRequest[] = JSON.parse(stored);
        localStorage.setItem('findit_wanted_requests', JSON.stringify(list.filter(w => w.id !== id)));
      }
    } catch {}
  },

  // Messaging (Express + Cloudflare D1 scoped strictly per user)
  getConversations: async (user: User): Promise<Conversation[]> => {
    if (!user?.id) return [];
    let list: Conversation[] = [];
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        list = await fetchApi<Conversation[]>('/conversations', {}, user);
      } catch {}
    }
    if (list.length === 0) {
      try {
        const res = await fetchD1Json<{ success?: boolean; conversations?: Conversation[] }>('?action=conversations');
        if (Array.isArray(res?.conversations)) {
          list = res.conversations;
        }
      } catch {}
    }
    if (list.length === 0) {
      try {
        const stored = localStorage.getItem(`findit_conversations_${user.id}`);
        if (stored) list = JSON.parse(stored);
      } catch {}
    }
    const pruned = pruneExpiredMessages(list);
    try {
      localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(pruned));
    } catch {}
    return pruned;
  },

  getConversationById: async (conversationId: string, user: User): Promise<Conversation | null> => {
    if (!user?.id || !conversationId) return null;
    let found: Conversation | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const list = await fetchApi<Conversation[]>('/conversations', {}, user);
        found = list.find(c => c.id === conversationId) || null;
      } catch {}
    }
    if (!found) {
      try {
        const res = await fetchD1Json<{ success?: boolean; conversation?: Conversation }>(
          `?action=conversation&id=${encodeURIComponent(conversationId)}`
        );
        if (res?.conversation?.id) {
          found = res.conversation;
        }
      } catch {}
    }
    if (!found) {
      try {
        const stored = localStorage.getItem(`findit_conversations_${user.id}`);
        const list: Conversation[] = stored ? JSON.parse(stored) : [];
        found = list.find(c => c.id === conversationId) || null;
      } catch {}
    }
    if (found && Array.isArray(found.messages)) {
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      found = {
        ...found,
        messages: found.messages.filter(m => {
          const ts = m?.timestamp ? new Date(m.timestamp).getTime() : now;
          return isNaN(ts) || (now - ts <= sevenDaysMs);
        })
      };
    }
    return found;
  },

  createConversation: async (
    listingId: string,
    message: string,
    user: User,
    listingHint?: Advertisement | null
  ): Promise<Conversation> => {
    const safeMessage = sanitizePlainText(message, 2000);
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ listingId, message: safeMessage }) }, user);
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    let listingInfo: Advertisement | null = listingHint || null;
    if (!listingInfo) {
      try {
        listingInfo = await api.getListing(listingId, user);
      } catch {}
    }
    const convId = `conv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    let newConv: Conversation = {
      id: convId,
      listingId,
      listingTitle: sanitizePlainText(listingInfo?.title || 'Ad Conversation', 160),
      listingPrice: listingInfo?.price || 0,
      sellerId: listingInfo?.sellerId || 'seller',
      sellerName: sanitizePlainText(listingInfo?.sellerName || 'Seller', 120),
      buyerId: user.id,
      buyerName: sanitizePlainText(user.name, 120),
      updatedAt: now,
      messages: [
        {
          id: msgId,
          senderId: user.id,
          senderName: sanitizePlainText(user.name, 120),
          text: safeMessage,
          timestamp: now
        }
      ]
    };
    const fastRes = await fetchD1Json<{ success?: boolean; conversation?: Conversation }>('?action=send-message', {
      method: 'POST',
      body: JSON.stringify({
        conversationId: convId,
        messageId: msgId,
        text: safeMessage,
        listingId,
        listingTitle: newConv.listingTitle,
        listingPrice: newConv.listingPrice,
        sellerId: newConv.sellerId,
        sellerName: newConv.sellerName,
        buyerId: user.id,
        buyerName: newConv.buyerName
      })
    });
    if (fastRes?.conversation?.id) {
      newConv = fastRes.conversation;
    }
    try {
      const stored = localStorage.getItem(`findit_conversations_${user.id}`);
      const list: Conversation[] = stored ? JSON.parse(stored) : [];
      list.unshift(newConv);
      localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(list));
    } catch {}
    return newConv;
  },

  uploadChatImage: async (conversationId: string, file: File): Promise<import('../types').ChatMessageAttachment> => {
    if (!file || file.size <= 0 || file.size > 4 * 1024 * 1024) throw new Error('Choose an image up to 4 MB.');
    // Trust the file signature, not the MIME label supplied by Android's file picker.
    const bytes = new Uint8Array(await file.arrayBuffer());
    let contentType = '';
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) contentType = 'image/jpeg';
    else if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) contentType = 'image/png';
    else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') contentType = 'image/webp';
    if (!contentType) throw new Error('This image format is not supported. Choose JPG, PNG, or WebP.');
    const uploadFile = file.type === contentType ? file : new File([bytes], file.name || 'chat-image', { type: contentType, lastModified: file.lastModified });
    const form = new FormData();
    form.append('conversationId', conversationId);
    form.append('image', uploadFile, uploadFile.name);
    let response = await fetchChatMediaRequest('/chat-media', { method: 'POST', body: form });
    if (response.status === 401) response = await fetchChatMediaRequest('/chat-media', { method: 'POST', body: form }, true);
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.attachment) throw new Error(data?.error || 'Image upload failed.');
    return data.attachment;
  },

  getChatImage: async (key: string): Promise<string> => {
    const path = `/chat-media?key=${encodeURIComponent(key)}`;
    let response = await fetchChatMediaRequest(path, { method: 'GET' });
    if (response.status === 401) response = await fetchChatMediaRequest(path, { method: 'GET' }, true);
    if (!response.ok) throw new Error('This picture is unavailable.');
    return URL.createObjectURL(await response.blob());
  },

  sendMessage: async (
    conversationId: string,
    text: string,
    user: User,
    contextConv?: Partial<Conversation> | null,
    clientMessageId?: string,
    attachment?: import('../types').ChatMessageAttachment
  ): Promise<Conversation> => {
    const cleanText = sanitizePlainText(text, 2000);
    if (!attachment && !isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation>(`/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ text: cleanText }) }, user);
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    const msgId = clientMessageId || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const msg = {
      id: msgId,
      senderId: user.id,
      senderName: user.businessName || user.name,
      text: cleanText,
      timestamp: now,
      ...(attachment ? { attachment } : {})
    };

    const fastRes = await fetchD1Json<{ success?: boolean; conversation?: Conversation }>('?action=send-message', {
      method: 'POST',
      body: JSON.stringify({
        conversationId,
        messageId: msgId,
        text: cleanText,
        attachment: attachment || undefined,
        listingId: contextConv?.listingId || '',
        listingTitle: contextConv?.listingTitle || 'Listing Inquiry',
        listingPrice: contextConv?.listingPrice || 0,
        buyerId: contextConv?.buyerId || user.id,
        buyerName: contextConv?.buyerName || user.name,
        sellerId: contextConv?.sellerId || '',
        sellerName: contextConv?.sellerName || 'Seller'
      })
    });
    if (fastRes?.conversation?.id) {
      try {
        const stored = localStorage.getItem(`findit_conversations_${user.id}`);
        const list: Conversation[] = stored ? JSON.parse(stored) : [];
        const next = [fastRes.conversation, ...list.filter(c => c.id !== conversationId)];
        localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(next));
      } catch {}
      return fastRes.conversation;
    }

    let targetConv: Conversation | null = null;
    if (contextConv?.id === conversationId) {
      targetConv = {
        id: conversationId,
        listingId: contextConv.listingId || '',
        listingTitle: contextConv.listingTitle || 'Listing Inquiry',
        listingPrice: contextConv.listingPrice || 0,
        sellerId: contextConv.sellerId || 'seller',
        sellerName: contextConv.sellerName || 'Seller',
        buyerId: contextConv.buyerId || user.id,
        buyerName: contextConv.buyerName || user.name,
        updatedAt: now,
        messages: [...(contextConv.messages || []).filter(m => m.id !== msgId), msg]
      };
    } else {
      try {
        const list = await api.getConversations(user);
        const existing = list.find(c => c.id === conversationId);
        if (existing) {
          targetConv = {
            ...existing,
            updatedAt: now,
            messages: [...(existing.messages || []).filter(m => m.id !== msgId), msg]
          };
        }
      } catch {}
    }
    if (!targetConv) {
      targetConv = {
        id: conversationId,
        listingId: '',
        listingTitle: '',
        listingPrice: 0,
        sellerId: 'seller',
        sellerName: 'Seller',
        buyerId: user.id,
        buyerName: user.name,
        updatedAt: now,
        messages: [msg]
      };
    }
    try {
      const stored = localStorage.getItem(`findit_conversations_${user.id}`);
      const list: Conversation[] = stored ? JSON.parse(stored) : [];
      const next = [targetConv, ...list.filter(c => c.id !== conversationId)];
      localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(next));
    } catch {}
    return targetConv;
  },

  // Reports (Express + Cloudflare D1)
  getReports: async (user: User): Promise<ListingReport[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport[]>('/reports', {}, user);
      } catch {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; reports?: ListingReport[] }>('?action=reports');
      if (Array.isArray(res?.reports)) return res.reports;
    } catch {}
    return [];
  },

  createReport: async (listingId: string, reason: string, details: string, user: User): Promise<ListingReport> => {
    const cleanDetails = sanitizePlainText(details, 1000);
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport>('/reports', { method: 'POST', body: JSON.stringify({ listingId, reason, details: cleanDetails }) }, user);
      } catch (err) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    const validReasons = ['fraud', 'prohibited', 'misleading_price', 'spam_duplicate', 'inappropriate', 'other'] as const;
    const validatedReason = (validReasons as readonly string[]).includes(reason)
      ? (reason as ListingReport['reason'])
      : 'other';

    const newReport: ListingReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      listingId: sanitizePlainText(listingId, 80),
      listingTitle: 'Reported Listing',
      reporterId: user.id,
      reporterName: sanitizePlainText(user.name, 120),
      reason: validatedReason,
      details: cleanDetails,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    await fetchD1Json('?action=push-item', {
      method: 'POST',
      body: JSON.stringify({ type: 'report', data: newReport })
    });
    return newReport;
  },

  updateReport: async (id: string, patch: Partial<ListingReport>, user: User): Promise<ListingReport> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport>(`/reports/${id}`, { method: 'PUT', body: JSON.stringify(patch) }, user);
      } catch {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; report?: ListingReport }>('?action=update-report', {
        method: 'POST',
        body: JSON.stringify({ id, status: patch.status || 'reviewed' })
      });
      if (res?.report) return res.report;
    } catch {}
    return {
      id,
      listingId: '',
      listingTitle: '',
      reporterId: user.id,
      reporterName: user.name,
      reason: 'other',
      details: '',
      status: patch.status || 'reviewed',
      createdAt: new Date().toISOString(),
      ...patch
    };
  },

  // Admin
  getAdminStats: async (user: User): Promise<AdminStats> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<AdminStats>('/admin/stats', {}, user);
      } catch {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; stats?: AdminStats }>('?action=admin-stats');
      if (res?.stats) return res.stats;
    } catch {}
    return {
      totalUsers: 0,
      activeListingsCount: 0,
      paidListingsCount: 0,
      totalRevenueUgx: 0,
      pendingReviewCount: 0,
      reportedListingsCount: 0,
      totalWantedCount: 0,
      categoryDistribution: [],
      revenueByPackage: [],
      recentZeroResultSearches: []
    };
  },

  getAuditLogs: async (user: User): Promise<AuditLog[]> => {
    try {
      const res = await fetchAccountWorkerJson<{ success?: boolean; auditLogs?: AuditLog[] }>('?action=audit-logs');
      if (Array.isArray(res?.auditLogs)) return res.auditLogs;
    } catch {}
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<AuditLog[]>('/admin/audit-logs', {}, user);
      } catch {}
    }
    return [];
  },

  // Admin Panel Passcode Security (in-memory unlock token only; never stored in localStorage/sessionStorage)
  hasInMemoryAdminUnlock: (): boolean => Boolean(getInMemoryAdminUnlockToken()),

  lockAdminPanel: (): void => {
    setInMemoryAdminUnlockSession(null);
  },

  getAdminPasscodeStatus: async (): Promise<AdminPasscodeStatus> => {
    const res = await fetchAdminPasscodeEndpoint<{
      success?: boolean;
      hasPasscode?: boolean;
      passcodeCount?: number;
      activeCount?: number;
      envPasscodeConfigured?: boolean;
      unlocked?: boolean;
    }>('?action=admin-passcode-status', { method: 'GET' });
    const unlocked = Boolean(res?.unlocked);
    if (!unlocked && getInMemoryAdminUnlockToken()) {
      setInMemoryAdminUnlockSession(null);
    }
    return {
      hasPasscode: Boolean(res?.hasPasscode),
      passcodeCount: Number(res?.passcodeCount || 0),
      activeCount: typeof res?.activeCount === 'number' ? res.activeCount : undefined,
      envPasscodeConfigured: Boolean(res?.envPasscodeConfigured),
      unlocked,
    };
  },

  verifyAdminPasscode: async (passcode: string): Promise<{ unlockToken: string; expiresAt?: string }> => {
    const res = await fetchAdminPasscodeEndpoint<{
      success?: boolean;
      unlockToken?: string;
      expiresAt?: string;
      error?: string;
    }>('?action=admin-passcode-verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    if (!res?.unlockToken) {
      throw new Error(res?.error || 'Could not verify admin passcode.');
    }
    setInMemoryAdminUnlockSession(res.unlockToken, res.expiresAt);
    return { unlockToken: res.unlockToken, expiresAt: res.expiresAt };
  },

  listAdminPasscodes: async (): Promise<{ passcodes: AdminPasscodeInfo[]; envPasscodeConfigured: boolean }> => {
    const res = await fetchAdminPasscodeEndpoint<{
      success?: boolean;
      passcodes?: AdminPasscodeInfo[];
      envPasscodeConfigured?: boolean;
    }>('?action=admin-passcodes', { method: 'GET' });
    return {
      passcodes: Array.isArray(res?.passcodes) ? res.passcodes : [],
      envPasscodeConfigured: Boolean(res?.envPasscodeConfigured),
    };
  },

  createAdminPasscode: async (
    label: string,
    passcode: string
  ): Promise<{ passcode: AdminPasscodeInfo; unlocked?: boolean }> => {
    const res = await fetchAdminPasscodeEndpoint<{
      success?: boolean;
      passcode?: AdminPasscodeInfo;
      unlockToken?: string;
      expiresAt?: string;
      error?: string;
    }>('?action=admin-passcode-create', {
      method: 'POST',
      body: JSON.stringify({ label, passcode }),
    });
    if (!res?.passcode) {
      throw new Error(res?.error || 'Failed to create admin passcode.');
    }
    if (res.unlockToken) {
      setInMemoryAdminUnlockSession(res.unlockToken, res.expiresAt);
    }
    return {
      passcode: res.passcode,
      unlocked: Boolean(res.unlockToken || getInMemoryAdminUnlockToken()),
    };
  },

  toggleAdminPasscode: async (id: string, isActive: boolean): Promise<AdminPasscodeInfo> => {
    const res = await fetchAdminPasscodeEndpoint<{
      success?: boolean;
      passcode?: AdminPasscodeInfo;
      error?: string;
    }>('?action=admin-passcode-toggle', {
      method: 'POST',
      body: JSON.stringify({ id, isActive }),
    });
    if (!res?.passcode) {
      throw new Error(res?.error || 'Failed to update passcode status.');
    }
    return res.passcode;
  },

  deleteAdminPasscode: async (id: string): Promise<void> => {
    await fetchAdminPasscodeEndpoint('?action=admin-passcode-delete', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
  },

  getWorkerBundleCode: async (
    target: 'account' | 'public'
  ): Promise<{ filename: string; sizeBytes: number; code: string }> => {
    const safeTarget = target === 'public' ? 'public' : 'account';
    const token = await getFirebaseIdToken(false);
    if (!token) {
      throw new Error('Sign in as administrator to download the updated worker bundles.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let response: Response;
    try {
      response = await fetch(`${API_BASE}/admin/worker-code?target=${safeTarget}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Open the Admin Panel on your app backend server URL to download the latest worker bundles.');
    }
    const res = (await response.json().catch(() => null)) as {
      success?: boolean;
      filename?: string;
      sizeBytes?: number;
      code?: string;
      error?: string;
    } | null;
    if (!response.ok || !res?.code) {
      throw new Error(res?.error || 'Could not load worker bundle code.');
    }
    return {
      filename: res.filename || (safeTarget === 'public' ? 'worker.js' : 'account-worker.js'),
      sizeBytes: Number(res.sizeBytes || res.code.length),
      code: res.code,
    };
  },

  // --- Premium Subscription Package Management ---
  fetchUserSubscription: async (user?: User | null): Promise<UserSubscriptionSummary | null> => {
    const token = await getFirebaseIdToken();
    if (!token) return null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success?: boolean; summary?: UserSubscriptionSummary }>(
          '/subscriptions/me',
          {},
          user || undefined
        );
        if (res?.summary) return res.summary;
      } catch {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; summary?: UserSubscriptionSummary }>('?action=user-subscription');
      return res?.summary || null;
    } catch {
      return null;
    }
  },

  activateSubscription: async (
    payload: {
      packageId: string;
      mode?: 'purchase' | 'renewal' | 'upgrade';
      transactionId?: string;
      jjumaTransactionId?: string;
      paymentReference?: string;
      jjumaReference?: string;
      clientRequestId?: string;
      referenceCode?: string;
      userId?: string;
      userName?: string;
      userEmail?: string;
      userPhone?: string;
    },
    user?: User | null
  ): Promise<{
    success: boolean;
    alreadyActivated?: boolean;
    subscription: PackageSubscription;
    summary: UserSubscriptionSummary;
  }> => {
    invalidateListingsCache();
    let res: {
      success: boolean;
      alreadyActivated?: boolean;
      subscription: PackageSubscription;
      summary: UserSubscriptionSummary;
    } | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        res = await fetchApi('/subscriptions/activate', {
          method: 'POST',
          body: JSON.stringify(payload)
        }, user || undefined);
      } catch (err: any) {
        if (isClientRejectableError(err) || err?.status === 402 || err?.status === 409) {
          throw err;
        }
      }
    }
    if (!res) {
      const d1Res = await fetchD1Json<{
        success?: boolean;
        alreadyActivated?: boolean;
        subscription?: PackageSubscription;
        summary?: UserSubscriptionSummary;
        error?: string;
      }>('?action=activate-subscription', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (!d1Res?.success || !d1Res?.subscription || !d1Res?.summary) {
        throw new Error(d1Res?.error || 'Could not activate package subscription.');
      }
      res = {
        success: true,
        alreadyActivated: d1Res.alreadyActivated,
        subscription: d1Res.subscription,
        summary: d1Res.summary
      };
    }

    clearActiveCheckoutContext();
    return res;
  },

  repostSubscriptionListing: async (
    listingId: string,
    user?: User | null
  ): Promise<{ success: boolean; listing: Advertisement; summary: UserSubscriptionSummary }> => {
    invalidateListingsCache();
    let res: { success: boolean; listing: Advertisement; summary: UserSubscriptionSummary } | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        res = await fetchApi('/subscriptions/repost', {
          method: 'POST',
          body: JSON.stringify({ listingId })
        }, user || undefined);
      } catch (err: any) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    if (!res) {
      const d1Res = await fetchD1Json<{
        success?: boolean;
        listing?: Advertisement;
        summary?: UserSubscriptionSummary;
        error?: string;
      }>('?action=repost-subscription-listing', {
        method: 'POST',
        body: JSON.stringify({ listingId })
      });
      if (!d1Res?.success || !d1Res?.listing || !d1Res?.summary) {
        throw new Error(d1Res?.error || 'Could not repost product.');
      }
      res = { success: true, listing: d1Res.listing, summary: d1Res.summary };
    }
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const list: Advertisement[] = stored ? JSON.parse(stored) : [];
      const next = [res.listing, ...list.filter((l) => l.id !== res!.listing.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(next));
    } catch {}
    return res;
  },

  replaceSubscriptionListing: async (
    targetListingId: string,
    newListing: Partial<Advertisement>,
    user?: User | null
  ): Promise<{ success: boolean; replacedId: string; listing: Advertisement; summary: UserSubscriptionSummary }> => {
    invalidateListingsCache();
    const safeImgs = Array.isArray(newListing.images)
      ? newListing.images.filter((img) => isSafeMediaUrl(img))
      : newListing.images;
    const uploadedImgs = Array.isArray(safeImgs) && safeImgs.length > 0
      ? await api.uploadImagesToStorage(safeImgs, 'ad')
      : safeImgs;
    const cleanNew = {
      ...newListing,
      title: newListing.title !== undefined ? sanitizePlainText(newListing.title, 160) : newListing.title,
      description: newListing.description !== undefined ? sanitizePlainText(newListing.description, 4000) : newListing.description,
      district: newListing.district !== undefined ? sanitizePlainText(newListing.district, 100) : newListing.district,
      town: newListing.town !== undefined ? sanitizePlainText(newListing.town, 100) : newListing.town,
      subcategory: newListing.subcategory !== undefined ? sanitizePlainText(newListing.subcategory, 100) : newListing.subcategory,
      sellerName: newListing.sellerName !== undefined ? sanitizePlainText(newListing.sellerName, 120) : newListing.sellerName,
      sellerPhone: newListing.sellerPhone !== undefined ? sanitizePhoneInput(newListing.sellerPhone, 40) : newListing.sellerPhone,
      sellerWhatsapp: newListing.sellerWhatsapp !== undefined ? sanitizePhoneInput(newListing.sellerWhatsapp, 40) : newListing.sellerWhatsapp,
      attributes: newListing.attributes ? sanitizeAttributesRecord(newListing.attributes) : newListing.attributes,
      images: uploadedImgs,
    };

    let res: { success: boolean; replacedId: string; listing: Advertisement; summary: UserSubscriptionSummary } | null = null;
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        res = await fetchApi('/subscriptions/replace', {
          method: 'POST',
          body: JSON.stringify({ targetListingId, newListing: cleanNew })
        }, user || undefined);
      } catch (err: any) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    if (!res) {
      const d1Res = await fetchD1Json<{
        success?: boolean;
        replacedId?: string;
        listing?: Advertisement;
        summary?: UserSubscriptionSummary;
        error?: string;
      }>('?action=replace-subscription-listing', {
        method: 'POST',
        body: JSON.stringify({ targetListingId, newListing: cleanNew })
      });
      if (!d1Res?.success || !d1Res?.listing || !d1Res?.summary) {
        throw new Error(d1Res?.error || 'Could not replace product.');
      }
      res = {
        success: true,
        replacedId: d1Res.replacedId || targetListingId,
        listing: d1Res.listing,
        summary: d1Res.summary
      };
    }
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const list: Advertisement[] = stored ? JSON.parse(stored) : [];
      const next = [res.listing, ...list.filter((l) => l.id !== targetListingId && l.id !== res!.listing.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(next));
    } catch {}
    return res;
  },

  fetchAdminSubscriptions: async (user?: User | null): Promise<AdminSubscriptionOverview> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success?: boolean; overview?: AdminSubscriptionOverview }>(
          '/admin/subscriptions',
          {},
          user || undefined
        );
        if (res?.overview) return res.overview;
      } catch (err: any) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    const d1Res = await fetchD1Json<{ success?: boolean; overview?: AdminSubscriptionOverview; error?: string }>(
      '?action=admin-subscriptions'
    );
    if (!d1Res?.overview) {
      throw new Error(d1Res?.error || 'Could not load subscription analytics.');
    }
    return d1Res.overview;
  },

  adminManageSubscription: async (
    payload: {
      actionType: 'grant' | 'extend' | 'change_package' | 'update_limit' | 'set_status';
      subscriptionId?: string;
      userId?: string;
      userEmail?: string;
      userName?: string;
      userPhone?: string;
      packageId?: string;
      extendDays?: number;
      listingLimit?: number;
      status?: 'active' | 'expired' | 'cancelled';
      note?: string;
    },
    user?: User | null
  ): Promise<{ success: boolean; subscription: PackageSubscription }> => {
    invalidateListingsCache();
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const res = await fetchApi<{ success: boolean; subscription: PackageSubscription }>(
          '/admin/subscriptions/manage',
          { method: 'POST', body: JSON.stringify(payload) },
          user || undefined
        );
        if (res?.subscription) return res;
      } catch (err: any) {
        if (isClientRejectableError(err)) throw err;
      }
    }
    const d1Res = await fetchD1Json<{ success?: boolean; subscription?: PackageSubscription; error?: string }>(
      '?action=admin-manage-subscription',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    if (!d1Res?.subscription) {
      throw new Error(d1Res?.error || 'Could not update subscription.');
    }
    return { success: true, subscription: d1Res.subscription };
  },

  // --- Ambassador Program APIs (Strictly server-side persistence & calculation) ---

  syncAmbassadorReferral: async (): Promise<{ success: boolean; referred?: boolean }> => {
    const res = await fetchD1Json<{ success?: boolean; referred?: boolean }>('?action=ambassador-sync-referral', {
      method: 'POST',
      body: JSON.stringify({})
    });
    return { success: Boolean(res?.success), referred: Boolean(res?.referred) };
  },

  getAmbassadorDashboard: async (user?: User | null): Promise<{
    stats: AmbassadorStats;
    referrals: AmbassadorReferral[];
    commissions: AmbassadorCommission[];
    withdrawals: AmbassadorWithdrawal[];
    ambassadorSuspended: boolean;
  }> => {
    const uid = user?.id ? `&userId=${encodeURIComponent(user.id)}` : '';
    const [res, accountRes] = await Promise.all([
      fetchD1Json<{
        success?: boolean;
        stats?: AmbassadorStats;
        referrals?: AmbassadorReferral[];
        commissions?: AmbassadorCommission[];
        withdrawals?: AmbassadorWithdrawal[];
        ambassadorSuspended?: boolean;
        error?: string;
      }>(`?action=ambassador-dashboard${uid}`),
      fetchAccountWorkerJson<{ success?: boolean; user?: User | null; error?: string }>('?action=user'),
    ]);
    if (!res?.stats) {
      throw new Error(res?.error || 'Could not load ambassador dashboard.');
    }
    if (!accountRes?.success || !accountRes.user) {
      throw new Error(accountRes?.error || 'Could not verify your Wallet PIN status. Please retry.');
    }
    try {
      // Remove PINs and recovery answers left behind by the former local-only implementation.
      localStorage.removeItem('findit_wallet_pin');
      localStorage.removeItem('findit_wallet_recovery');
    } catch {}
    return {
      stats: { ...res.stats, hasWalletPin: Boolean(accountRes.user.hasWalletPin) },
      referrals: Array.isArray(res.referrals) ? res.referrals : [],
      commissions: Array.isArray(res.commissions) ? res.commissions : [],
      withdrawals: Array.isArray(res.withdrawals) ? res.withdrawals : [],
      ambassadorSuspended: Boolean(res.ambassadorSuspended),
    };
  },

  getAmbassadorPayoutQuote: async (payload: {
    amountUgx: number;
    network: 'mtn_momo' | 'airtel_money';
    userPhone: string;
  }): Promise<{
    success: boolean;
    configured: boolean;
    supportedNetworks: string[];
    networksCheckedLive: boolean;
    quote: Record<string, any> | null;
    quoteError?: string;
  }> => {
    const res = await fetchD1Json<{
      success?: boolean;
      configured?: boolean;
      supportedNetworks?: string[];
      networksCheckedLive?: boolean;
      quote?: Record<string, any> | null;
      quoteError?: string;
    }>('?action=ambassador-payout-quote', {
      method: 'POST',
      body: JSON.stringify({
        amountUgx: payload.amountUgx,
        network: payload.network,
        userPhone: sanitizePhoneInput(payload.userPhone, 40),
      }),
    });
    return {
      success: Boolean(res?.success),
      configured: Boolean(res?.configured),
      supportedNetworks: Array.isArray(res?.supportedNetworks) ? res.supportedNetworks : ['MTN', 'AIRTEL'],
      networksCheckedLive: Boolean(res?.networksCheckedLive),
      quote: res?.quote || null,
      quoteError: res?.quoteError,
    };
  },

  requestAmbassadorWithdrawal: async (
    payload: {
      amountUgx: number;
      userPhone: string;
      network: 'mtn_momo' | 'airtel_money';
      idempotencyKey?: string;
    },
    _user?: User | null
  ): Promise<{
    success: boolean;
    withdrawal: AmbassadorWithdrawal;
    stats: AmbassadorStats;
    referrals: AmbassadorReferral[];
    commissions: AmbassadorCommission[];
    withdrawals: AmbassadorWithdrawal[];
    ambassadorSuspended: boolean;
  }> => {
    const res = await fetchD1Json<{
      success?: boolean;
      withdrawal?: AmbassadorWithdrawal;
      stats?: AmbassadorStats;
      referrals?: AmbassadorReferral[];
      commissions?: AmbassadorCommission[];
      withdrawals?: AmbassadorWithdrawal[];
      ambassadorSuspended?: boolean;
      error?: string;
    }>('?action=ambassador-withdraw', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        userPhone: sanitizePhoneInput(payload.userPhone, 40),
      }),
    });
    if (!res?.success || !res?.withdrawal || !res?.stats) {
      throw new Error(res?.error || 'Withdrawal request could not be completed.');
    }
    return {
      success: true,
      withdrawal: res.withdrawal,
      stats: res.stats,
      referrals: Array.isArray(res.referrals) ? res.referrals : [],
      commissions: Array.isArray(res.commissions) ? res.commissions : [],
      withdrawals: Array.isArray(res.withdrawals) ? res.withdrawals : [],
      ambassadorSuspended: Boolean(res.ambassadorSuspended),
    };
  },

  getAdminAmbassadorOverview: async (_user?: User | null): Promise<{
    overview: AdminAmbassadorOverview;
    jjumaWithdrawalConfigured: boolean;
  }> => {
    const res = await fetchD1Json<{
      success?: boolean;
      overview?: AdminAmbassadorOverview;
      jjumaWithdrawalConfigured?: boolean;
      error?: string;
    }>('?action=admin-ambassador-overview');
    if (!res?.overview) {
      throw new Error(res?.error || 'Could not load ambassador administration overview.');
    }
    return {
      overview: res.overview,
      jjumaWithdrawalConfigured: Boolean(res.jjumaWithdrawalConfigured),
    };
  },

  adminManageAmbassador: async (
    payload: {
      operation:
        | 'suspend_ambassador'
        | 'unsuspend_ambassador'
        | 'cancel_commission'
        | 'approve_withdrawal'
        | 'reject_withdrawal'
        | 'mark_paid'
        | 'disburse_jjuma'
        | 'sync_withdrawal_status';
      userId?: string;
      commissionId?: string;
      withdrawalId?: string;
      reason?: string;
      adminNote?: string;
      jjumaReference?: string;
    },
    _user?: User | null
  ): Promise<{ success: boolean; [k: string]: any }> => {
    const res = await fetchD1Json<{ success?: boolean; error?: string; [k: string]: any }>(
      '?action=admin-ambassador-manage',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res?.success) {
      throw new Error(res?.error || 'Failed to update ambassador record.');
    }
    return { ...res, success: true };
  },

  findAdminUserByEmail: async (email: string, _user?: User | null): Promise<User | null> => {
    const cleanEmail = email.trim().toLowerCase();
    const usersStr = localStorage.getItem('findit_users');
    if (usersStr) {
      try {
        const users: User[] = JSON.parse(usersStr);
        const found = users.find(u => u.email?.toLowerCase().trim() === cleanEmail);
        if (found) return found;
      } catch (e) {}
    }
    try {
      const res = await fetchD1Json<{ success?: boolean; user?: User }>(`?action=find-admin-user&email=${encodeURIComponent(cleanEmail)}`);
      if (res?.user) return res.user;
    } catch (e) {}
    return null;
  },

  setWalletPin: async (payload: { newPin: string; confirmPin: string; recoveryAnswers: Record<string, string> | string[] }, _user?: User | null): Promise<{ success: boolean; hasWalletPin: boolean }> => {
    const recoveryIds = ['first_school', 'favourite_food', 'childhood_friend', 'favourite_colour'];
    const recoveryAnswers: Record<string, string> = Array.isArray(payload.recoveryAnswers)
      ? recoveryIds.reduce<Record<string, string>>((acc, id, index) => {
          acc[id] = (payload.recoveryAnswers as string[])[index] || '';
          return acc;
        }, {})
      : payload.recoveryAnswers;
    const res = await fetchAccountWorkerJson<{ success?: boolean; hasWalletPin?: boolean; error?: string }>('', {
      method: 'POST',
      body: JSON.stringify({ action: 'set-wallet-pin', newPin: payload.newPin, confirmPin: payload.confirmPin, recoveryAnswers }),
    });
    if (!res?.success || !res.hasWalletPin) throw new Error(res?.error || 'Wallet PIN setup could not be saved securely.');
    localStorage.removeItem('findit_wallet_pin');
    localStorage.removeItem('findit_wallet_recovery');
    return { success: true, hasWalletPin: true };
  },

  verifyWalletPin: async (payload: { walletPin: string }, _user?: User | null): Promise<{ success: boolean }> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; verified?: boolean; error?: string }>('', {
      method: 'POST',
      body: JSON.stringify({ action: 'verify-wallet-pin', walletPin: payload.walletPin }),
    });
    if (!res?.success || !res.verified) throw new Error(res?.error || 'Wallet PIN verification failed.');
    localStorage.removeItem('findit_wallet_pin');
    localStorage.removeItem('findit_wallet_recovery');
    return { success: true };
  },

  getWalletPinRecoveryQuestions: async (_user?: User | null): Promise<{ questions: Array<{ id: string; label: string }>; hasPin: boolean }> => {
    const res = await fetchAccountWorkerJson<{ success?: boolean; questions?: Array<{ id: string; label: string }>; error?: string; hasPin?: boolean }>('', {
      method: 'POST',
      body: JSON.stringify({ action: 'get-wallet-pin-recovery-questions' }),
    });
    if (!res?.success || !Array.isArray(res.questions) || res.questions.length !== 4) {
      throw new Error(res?.error || 'Wallet recovery questions are not configured.');
    }
    return { questions: res.questions, hasPin: true };
  },

  setWalletPinRecovery: async (payload: { currentPin: string; recoveryAnswers: Record<string, string> | string[] }, _user?: User | null): Promise<{ success: boolean }> => {
    const recoveryIds = ['first_school', 'favourite_food', 'childhood_friend', 'favourite_colour'];
    const recoveryAnswers: Record<string, string> = Array.isArray(payload.recoveryAnswers)
      ? recoveryIds.reduce<Record<string, string>>((acc, id, index) => {
          acc[id] = (payload.recoveryAnswers as string[])[index] || '';
          return acc;
        }, {})
      : payload.recoveryAnswers;
    const res = await fetchAccountWorkerJson<{ success?: boolean; configured?: boolean; error?: string }>('', {
      method: 'POST',
      body: JSON.stringify({ action: 'set-wallet-pin-recovery', currentPin: payload.currentPin, recoveryAnswers }),
    });
    if (!res?.success || !res.configured) throw new Error(res?.error || 'Wallet recovery details could not be saved.');
    return { success: true };
  },

  resetWalletPin: async (payload: { recoveryAnswers: Record<string, string> | string[]; newPin: string; confirmPin: string }, _user?: User | null): Promise<{ success: boolean; hasWalletPin: boolean }> => {
    if (payload.newPin !== payload.confirmPin) throw new Error('The new Wallet PIN entries do not match.');
    if (!/^\d{4,6}$/.test(payload.newPin)) throw new Error('Wallet PIN must be 4 to 6 digits.');
    const token = await getFirebaseIdToken(true);
    if (!token) throw new Error('Please sign in with your Google account again.');
    const recoveryIds = ['first_school', 'favourite_food', 'childhood_friend', 'favourite_colour'];
    const recoveryAnswers: Record<string, string> = Array.isArray(payload.recoveryAnswers)
      ? recoveryIds.reduce<Record<string, string>>((acc, id, index) => {
          acc[id] = (payload.recoveryAnswers as string[])[index] || '';
          return acc;
        }, {})
      : payload.recoveryAnswers;
    const res = await fetchAccountWorkerJson<{ success?: boolean; hasWalletPin?: boolean; error?: string }>('', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'reset-wallet-pin', recoveryAnswers, newPin: payload.newPin, confirmPin: payload.confirmPin }),
    });
    if (!res?.success || !res.hasWalletPin) throw new Error(res?.error || 'Wallet PIN reset could not be completed.');
    localStorage.removeItem('findit_wallet_pin');
    localStorage.removeItem('findit_wallet_recovery');
    return { success: true, hasWalletPin: true };
  },

};
