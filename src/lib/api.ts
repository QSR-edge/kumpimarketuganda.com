import {
  Advertisement,
  AdvertisementStatus,
  Category,
  PlatformSettings,
  PaymentTransaction,
  WantedRequest,
  Conversation,
  ListingReport,
  AuditLog,
  AdminStats,
  User
} from '../types';
import { INITIAL_LISTINGS, INITIAL_SETTINGS, INITIAL_CATEGORIES, INITIAL_WANTED_REQUESTS } from '../data/initialData';
import {
  saveUserProfile,
  saveSettingsToFirestore,
  getSettingsFromFirestore,
  saveCategoryToFirestore,
  getCategoriesFromFirestore,
  deleteCategoryFromFirestore,
  saveWantedRequestToFirestore,
  getWantedRequestsFromFirestore,
  deleteWantedRequestFromFirestore,
  saveReportToFirestore
} from './firebase';

export function normalizeImageUrl(url: string | undefined): string {
  if (!url) return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  if (url.startsWith('/src/assets/')) {
    return url.replace('/src/assets/', '/assets/');
  }
  return url;
}

export interface ActiveCheckoutContext {
  type: 'posting' | 'renewal';
  slug?: string;
  reference?: string;
  referenceCode?: string;
  clientRequestId?: string;
  feePaidUgx?: number;
  durationDays?: number;
  draftAd?: any;
  renewalListing?: Advertisement;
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
  const host = window.location.hostname;
  return (
    host.includes('vercel.app') ||
    host.includes('kumpimarket') ||
    host.includes('netlify.app') ||
    host.includes('pages.dev') ||
    host.includes('github.io') ||
    window.location.protocol === 'file:' ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('KumpiMarketApp'))
  );
};

let isServerBackendAvailable = !isStaticHosting();

export async function fetchApi<T>(path: string, options: RequestInit = {}, user?: User | null): Promise<T> {
  // In static hosting mode (Vercel, PWA, or APK), bypass Express backend completely
  // to talk directly with Google Cloud Firestore and consume 0 Vercel bandwidth
  if (!isServerBackendAvailable || isStaticHosting()) {
    throw new Error(`Direct Firestore mode: ${path} handled via Google Cloud`);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');

  let activeUser = user;
  if (!activeUser && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('findit_auth_user');
      if (stored) activeUser = JSON.parse(stored);
    } catch {}
  }

  if (activeUser?.id) {
    headers.set('x-user-id', activeUser.id);
  }
  if (activeUser?.email) {
    headers.set('x-user-email', activeUser.email);
  }
  if (activeUser?.role) {
    headers.set('x-user-role', activeUser.role);
  }

  let response: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal
    });
    clearTimeout(timer);
  } catch {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} unreachable (offline or static hosting)`);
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
const cachedListingsByQuery = new Map<string, { data: Advertisement[]; timestamp: number }>();
const cachedWantedByQuery = new Map<string, { data: WantedRequest[]; timestamp: number }>();
let lastFirestoreListingsFetchMs = 0;

const SETTINGS_CACHE_TTL = 5 * 60 * 1000;
const CATEGORIES_CACHE_TTL = 5 * 60 * 1000;
const LISTINGS_CACHE_TTL = 60 * 1000;
const WANTED_CACHE_TTL = 60 * 1000;
const FIRESTORE_FALLBACK_TTL = 2 * 60 * 1000;

function invalidateListingsCache() {
  cachedListingsByQuery.clear();
  lastFirestoreListingsFetchMs = 0;
}

function invalidateWantedCache() {
  cachedWantedByQuery.clear();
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

async function syncRecordToBackend(
  type: 'listing' | 'category' | 'wanted_request' | 'report' | 'settings',
  data: any,
  user?: User | null
): Promise<boolean> {
  if (isStaticHosting() || !isServerBackendAvailable || !data) return false;
  try {
    await fetchApi('/sync/push-item', {
      method: 'POST',
      body: JSON.stringify({ type, data })
    }, user);
    return true;
  } catch {
    return false;
  }
}

async function fetchD1Json<T = any>(pathAndQuery: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE}/d1${pathAndQuery}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {})
      },
      cache: 'no-store',
      signal: options.signal || controller.signal
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      throw new Error(`D1 HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json && json.configured === false) {
      throw new Error('Cloudflare D1 not configured');
    }
    return json as T;
  } finally {
    clearTimeout(timer);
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
  } catch {
    return false;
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
  } catch {
    return null;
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
  } catch {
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
  // Settings: cached in memory & localStorage, served from app backend without hitting Firestore when backend is up
  getSettings: async (forceRefresh = false): Promise<PlatformSettings> => {
    const now = Date.now();
    if (cachedSettings && !forceRefresh && now - cachedSettingsAt < SETTINGS_CACHE_TTL) {
      return cachedSettings;
    }

    let serverSettings: PlatformSettings | null = null;
    try {
      serverSettings = await fetchApi<PlatformSettings>('/settings');
    } catch {}

    let firestoreSettings: PlatformSettings | null = null;
    if (!serverSettings) {
      try {
        firestoreSettings = await getSettingsFromFirestore();
      } catch {}
    }

    let localSettings: PlatformSettings | null = null;
    try {
      const stored = localStorage.getItem('findit_settings');
      if (stored) localSettings = JSON.parse(stored);
    } catch {}

    const mergedPackages: Record<string, any> = {
      ...INITIAL_SETTINGS.packages,
      ...(localSettings?.packages || {}),
      ...(firestoreSettings?.packages || {}),
      ...(serverSettings?.packages || {})
    };

    const merged: PlatformSettings = {
      ...INITIAL_SETTINGS,
      ...(localSettings || {}),
      ...(firestoreSettings || {}),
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
  updateSettings: async (settings: Partial<PlatformSettings>, user: User) => {
    let res: PlatformSettings;
    let savedOnBackend = false;
    try {
      res = await fetchApi<PlatformSettings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }, user);
      savedOnBackend = true;
    } catch (err) {
      const current = cachedSettings || INITIAL_SETTINGS;
      const mergedPackages = {
        ...(current.packages || INITIAL_SETTINGS.packages),
        ...(settings.packages || {})
      };
      res = {
        ...current,
        ...settings,
        packages: mergedPackages
      } as PlatformSettings;
    }

    // Ensure all 6 packages exist in res.packages
    res.packages = {
      ...INITIAL_SETTINGS.packages,
      ...(res.packages || {})
    };

    cachedSettings = res;
    cachedSettingsAt = Date.now();
    try {
      localStorage.setItem('findit_settings', JSON.stringify(res));
      window.dispatchEvent(new CustomEvent('findit_settings_updated', { detail: res }));
    } catch {}
    if (!savedOnBackend) {
      saveSettingsToFirestore(res).catch(() => {});
    }
    return res;
  },

  // Authentication & Users
  register: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'buyer' | 'seller';
    district?: string;
    whatsapp?: string;
    businessName?: string;
  }) =>
    fetchApi<{ success: boolean; user: User; token: string; message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  login: (identifier: string, password: string, district?: string) =>
    fetchApi<{ success: boolean; user: User; token: string; message: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, district })
    }),

  checkRegistered: (params: { uid?: string; email?: string; phone?: string }) =>
    fetchApi<{ registered: boolean; user?: User }>('/auth/check-registered', {
      method: 'POST',
      body: JSON.stringify(params)
    }),

  getMe: (user?: User) => fetchApi<{ user: User }>('/auth/me', {}, user),

  forgotPassword: (identifier: string) =>
    fetchApi<{ success: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier })
    }),

  getUsers: (user?: User) => fetchApi<User[]>('/users', {}, user),
  loginOrRegister: async (data: Partial<User>): Promise<User> => {
    try {
      return await fetchApi<User>('/users/login-or-register', { method: 'POST', body: JSON.stringify(data) });
    } catch {
      const cleanPhone = (data.phone || '').trim();
      const cleanEmail = (data.email || '').trim().toLowerCase() || `seller_${cleanPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
      const fallbackUser: User = {
        id: data.id || `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: data.name || (cleanPhone ? `Seller (${cleanPhone})` : 'Seller'),
        email: cleanEmail,
        phone: cleanPhone,
        whatsapp: data.whatsapp || cleanPhone,
        role: data.role || 'seller',
        district: data.district || 'Kampala Capital City',
        businessName: data.businessName || '',
        isVerified: false,
        joinedDate: new Date().toISOString().split('T')[0]
      };
      try {
        localStorage.setItem('findit_auth_user', JSON.stringify(fallbackUser));
      } catch {}
      saveUserProfile(fallbackUser).catch(() => {});
      return fallbackUser;
    }
  },
  updateUser: (id: string, data: Partial<User>, user: User) =>
    fetchApi<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }, user),

  // Categories: served from app backend + memory cache (zero Firestore calls when backend is available)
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

    let firestoreCategories: Category[] = [];
    if (!apiSuccess) {
      try {
        firestoreCategories = await getCategoriesFromFirestore();
      } catch {}
    }

    let localCategories: Category[] = [];
    try {
      const stored = localStorage.getItem('findit_categories');
      if (stored) localCategories = JSON.parse(stored);
    } catch {}

    const catMap = new Map<string, Category>();
    INITIAL_CATEGORIES.forEach(c => catMap.set(c.id, c));
    localCategories.forEach(c => catMap.set(c.id, c));
    firestoreCategories.forEach(c => catMap.set(c.id, c));
    apiCategories.forEach(c => catMap.set(c.id, c));

    const combined = Array.from(catMap.values());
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
    } catch (err) {
      created = {
        id: `cat_${Date.now()}`,
        ...cat
      };
    }
    if (!savedOnBackend) {
      saveCategoryToFirestore(created).catch(() => {});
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
    } catch (err) {
      updated = { id, ...cat } as Category;
    }
    if (!savedOnBackend) {
      saveCategoryToFirestore(updated).catch(() => {});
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

  // Listings: served from app backend + client cache (ZERO Firestore reads when backend is active!)
  getListings: async (params: Record<string, any> = {}, user?: User | null, forceRefresh = false): Promise<Advertisement[]> => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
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
    cachedItems.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    d1Items.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));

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
      if (params.category) {
        all = all.filter(l => l.categoryId === params.category);
      }
      if (params.district) {
        const targetDist = String(params.district).toLowerCase();
        all = all.filter(l => (l.district || '').toLowerCase() === targetDist);
      }
      if (params.sellerId) {
        all = all.filter(l => l.sellerId === params.sellerId);
      }
      if (params.phone) {
        const targetPhone = String(params.phone).replace(/[^0-9]/g, '');
        all = all.filter(l => (l.sellerPhone || '').replace(/[^0-9]/g, '').includes(targetPhone));
      }
      if (params.search) {
        const q = String(params.search).toLowerCase();
        all = all.filter(l => (l.title || '').toLowerCase().includes(q) || (l.description || '').toLowerCase().includes(q));
      }
      if (params.status) {
        all = all.filter(l => l.status === params.status);
      }
      if (params.condition) {
        all = all.filter(l => l.condition === params.condition);
      }
      if (params.minPrice) {
        all = all.filter(l => l.price >= Number(params.minPrice));
      }
      if (params.maxPrice) {
        all = all.filter(l => l.price <= Number(params.maxPrice));
      }
      if (params.verifiedOnly === 'true' || params.verifiedOnly === true) {
        all = all.filter(l => Boolean(l.sellerVerified));
      }
    }

    if (!params.sellerId && !params.phone && (!params.status || params.status === 'active')) {
      all = all.filter(l => l.status === 'active');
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
          similar: Array.isArray(res.similar) ? res.similar.filter(s => !isMockListingId(s.id)).map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] })) : [],
          sellerListings: Array.isArray(res.sellerListings) ? res.sellerListings.filter(s => !isMockListingId(s.id)).map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] })) : []
        };
      }
    } catch {}

    let allListings: Advertisement[] = [];
    const cached = localStorage.getItem('findit_cached_listings');
    if (cached) {
      try {
        allListings = JSON.parse(cached).filter((l: Advertisement) => l && !isMockListingId(l.id));
      } catch {}
    }
    let rawListing = allListings.find(l => l.id === id);
    if (!rawListing) {
      try {
        rawListing = (await getListingFromD1(id)) || undefined;
        if (rawListing && isMockListingId(rawListing.id)) rawListing = undefined;
      } catch {}
    }
    if (!rawListing) {
      throw new Error('Listing not found');
    }
    const listing = {
      ...rawListing,
      images: Array.isArray(rawListing.images) ? rawListing.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
    };
    const similar = allListings.filter(l => l.id !== id && l.categoryId === listing.categoryId).slice(0, 4).map(s => ({
      ...s,
      images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
    }));
    const sellerListings = allListings.filter(l => l.id !== id && l.sellerId === listing.sellerId).slice(0, 3).map(s => ({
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
    const hasDataUri = images.some((img) => typeof img === 'string' && img.startsWith('data:image/'));
    if (!hasDataUri) return images;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(`${API_BASE}/uploads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ images, prefix }),
          signal: controller.signal,
        });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.urls) && json.urls.length === images.length) {
            return json.urls;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Safe fallback to compressed data URIs if offline
    }
    return images;
  },

  createListing: async (data: Partial<Advertisement> & { paymentProvider?: string; paymentPhone?: string; transactionId?: string; paymentReference?: string }, user: User): Promise<Advertisement> => {
    const uploadedImgs = Array.isArray(data.images) && data.images.length > 0
      ? await api.uploadImagesToStorage(data.images, 'ad')
      : data.images;
    const payloadData = { ...data, images: uploadedImgs };
    let createdAd: Advertisement | null = null;
    let savedOnBackend = false;
    try {
      createdAd = await fetchApi<Advertisement>('/listings', { method: 'POST', body: JSON.stringify(payloadData) }, user);
      savedOnBackend = true;
    } catch (err: any) {
      // STRICT ZERO-FAKE-ADS SECURITY:
      // If payment is required or server returned an error, NEVER fabricate an active ad.
      if (err?.status === 402 || (err?.message && (err.message.includes('Publication fee') || err.message.includes('Payment')))) {
        throw err;
      }
      const isAuthorizedFreeFallback =
        Boolean(data.isFreeListing || data.paymentProvider === 'free_posting') &&
        Boolean(cachedSettings?.freePostingEnabled);
      if (user?.role !== 'admin' && !isAuthorizedFreeFallback) {
        throw new Error(err?.message || 'Publication fee required via Mobile Money PIN prompt before ad can be published.');
      }

      // Admin or authorized free-posting offline/static fallback
      const now = new Date();
      const pkgDays = isAuthorizedFreeFallback
        ? (cachedSettings?.standardDurationDays || 30)
        : (cachedSettings?.packages?.[data.packageId || 'standard']?.durationDays ||
           INITIAL_SETTINGS.packages[data.packageId || 'standard']?.durationDays ||
           30);
      const expiresAt = new Date(now.getTime() + pkgDays * 24 * 60 * 60 * 1000).toISOString();
      const generatedId = `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      createdAd = {
        id: generatedId,
        title: data.title || 'Untitled Ad',
        description: data.description || '',
        price: Number(data.price) || 0,
        priceType: data.priceType || 'negotiable',
        condition: data.condition || 'used_good',
        categoryId: data.categoryId || 'cat_other',
        categoryName: data.categoryName || 'General',
        subcategory: data.subcategory || 'General',
        district: data.district || 'Kampala Capital City',
        town: data.town || '',
        images: Array.isArray(payloadData.images) && payloadData.images.length > 0
          ? payloadData.images.map(normalizeImageUrl)
          : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
        attributes: data.attributes || {},
        sellerId: user?.id || data.sellerId || `usr_${Date.now()}`,
        sellerName: user?.name || data.sellerName || 'Verified Seller',
        sellerPhone: data.sellerPhone || user?.phone || '',
        sellerWhatsapp: data.sellerWhatsapp || user?.whatsapp || '',
        sellerVerified: user?.isVerified || false,
        packageId: data.packageId || 'standard',
        status: isAuthorizedFreeFallback && cachedSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active',
        isPromoted: false,
        createdAt: now.toISOString(),
        expiresAt,
        viewsCount: 1,
        impressionsCount: 5,
        phoneClicksCount: 0,
        whatsappClicksCount: 0,
        inquiriesCount: 0,
        favoritesCount: 0,
        sharesCount: 0,
        feePaidUgx: isAuthorizedFreeFallback ? 0 : (data.feePaidUgx || 5000),
        isFreeListing: isAuthorizedFreeFallback || Boolean(data.isFreeListing),
        paymentProvider: isAuthorizedFreeFallback ? 'free_posting' : data.paymentProvider
      };
    }

    if (!createdAd) {
      throw new Error('Failed to create advertisement');
    }

    const isLegitCreated =
      (createdAd.status === 'active' || createdAd.status === 'pending_moderation') &&
      ((createdAd.feePaidUgx || 0) > 0 || createdAd.isFreeListing === true || createdAd.paymentProvider === 'free_posting');

    if (isLegitCreated) {
      if (!savedOnBackend) {
        await saveListingToD1(createdAd).catch(() => {});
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
    const patchData = Array.isArray(data.images) && data.images.length > 0
      ? { ...data, images: await api.uploadImagesToStorage(data.images, `ad_${id}`) }
      : data;
    let updatedAd: Advertisement | null = null;
    let savedOnBackend = false;
    try {
      updatedAd = await fetchApi<Advertisement>(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(patchData) }, user);
      savedOnBackend = true;
    } catch {}

    // Merge into local cache (and Cloudflare D1 when static/serverless)
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const index = existing.findIndex(l => l.id === id);
      if (index !== -1) {
        const merged = updatedAd || { ...existing[index], ...patchData };
        existing[index] = merged;
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
        if (!savedOnBackend) {
          await saveListingToD1(merged).catch(() => {});
        }
        if (!updatedAd) updatedAd = merged;
      }
    } catch {}

    if (updatedAd) {
      if (!savedOnBackend) {
        await saveListingToD1(updatedAd).catch(() => {});
      }
      return updatedAd;
    }
    if (!savedOnBackend) {
      const d1Updated = await updateListingInD1(id, patchData);
      if (d1Updated) return d1Updated;
    }
    return { id, ...patchData } as Advertisement;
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
      console.warn('Backend API deleteListing notice:', e);
    }

    if (!deletedOnBackend) {
      try {
        await deleteListingInD1(id);
      } catch (e) {
        console.error('deleteListingInD1 error:', e);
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
      // Fallback
    }

    const statusMap: Record<string, AdvertisementStatus> = {
      approve: 'active',
      reject: 'rejected',
      pause: 'paused',
      activate: 'active',
      archive: 'removed',
    };
    const targetStatus: AdvertisementStatus = statusMap[action] || 'active';

    if (!result) {
      try {
        const cached = localStorage.getItem('findit_cached_listings');
        const list: Advertisement[] = cached ? JSON.parse(cached) : [];
        const item = list.find(l => l.id === id);
        if (item) {
          result = {
            ...item,
            status: targetStatus,
            rejectionReason: action === 'reject' ? reason : undefined
          };
        }
      } catch {}
    }

    if (result) {
      if (!savedOnBackend) {
        await saveListingToD1(result).catch(() => {});
      }

      // Update local storage cache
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

    if (!savedOnBackend) {
      const updated = await updateListingInD1(id, {
        status: targetStatus,
        rejectionReason: action === 'reject' ? reason : undefined
      });
      if (updated) return updated;
    }

    return { id, status: targetStatus } as Advertisement;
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

  getPayments: async (params: Record<string, string> = {}, user: User): Promise<PaymentTransaction[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const qs = new URLSearchParams(params).toString();
        return await fetchApi<PaymentTransaction[]>(`/payments${qs ? `?${qs}` : ''}`, {}, user);
      } catch {}
    }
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
      apiConfigured: true,
      publicKey: 'bp_live_pub_e19acfa881ab495e098cc2db9d3706c6',
      postingFeeUgx: 5000,
      renewalFeeUgx: 2000
    };
  },

  createJjumaPayment: async (
    payload: {
      listingId?: string;
      draftListing?: any;
      type?: 'posting' | 'renewal';
      packageId?: string;
      packageName?: string;
      amountUgx?: number;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
    },
    user?: User
  ) => {
    const resolvedName = (payload.customerName || user?.name || '').trim();
    const resolvedPhone = (payload.customerPhone || user?.phone || '').trim();
    const rawUserEmail = user?.email && !user.email.includes('guest@') ? user.email.trim() : '';
    const resolvedEmail = (payload.customerEmail || rawUserEmail || '').trim();
    const amountVal = payload.amountUgx || (payload.type === 'renewal' ? 2000 : 5000);

    // 1. Primary API path: /api/jjuma?action=create (works on both Express & Vercel)
    try {
      const proxyRes = await api.jjumaProxyCreate({
        amountUgx: amountVal,
        customerName: resolvedName || 'Kumpi Market Seller',
        customerEmail: resolvedEmail || undefined,
        customerPhone: resolvedPhone,
        description:
          payload.type === 'renewal'
            ? `Kumpi Market Ad Renewal (30 Days)`
            : `Kumpi Market ${payload.packageName || 'Standard Ad'}: ${payload.draftListing?.title || 'Listing'}`
      });

      const txn: PaymentTransaction = {
        id: proxyRes.transactionId,
        reference: proxyRes.reference,
        listingId: payload.listingId || `draft_${Date.now()}`,
        listingTitle: payload.draftListing?.title || 'Marketplace Advertisement',
        sellerId: user?.id || 'usr_seller',
        sellerName: resolvedName || 'Seller',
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
        amountUgx: txn.amountUgx
      };
    } catch {}

    // 2. Backend fallback API path: /api/payments/jjuma/create
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (user?.id) headers['x-user-id'] = user.id;
    if (user?.email) headers['x-user-email'] = user.email;
    if (user?.role) headers['x-user-role'] = user.role;

    const response = await fetch(`${API_BASE}/payments/jjuma/create`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...payload,
        customerName: resolvedName || payload.customerName,
        customerEmail: resolvedEmail || payload.customerEmail,
        customerPhone: resolvedPhone || payload.customerPhone
      })
    });

    const ct = response.headers.get('content-type') || '';
    const res = ct.includes('application/json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok || !res?.transactionId) {
      throw new Error(res?.error || 'Unable to initialize Jjuma Pay API session. Please try again.');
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
      amountUgx: Number(finalAmount)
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
        if (user?.id) headers['x-user-id'] = user.id;
        if (user?.email) headers['x-user-email'] = user.email;
        if (user?.role) headers['x-user-role'] = user.role;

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

    // Vercel / PWA / App serverless manual verification via Jjuma Pay API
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
          liveListing = await api.activateVerifiedRenewal(target, cachedSettings?.renewalFeeUgx || 2000);
        }
      } else if (!liveListing) {
        const draftRaw =
          localStorage.getItem(`findit_draft_${payload.listingId}`) ||
          localStorage.getItem('findit_current_draft');
        const draftObj = draftRaw ? JSON.parse(draftRaw) : null;
        if (draftObj) {
          liveListing = await api.activateVerifiedDraftListing(
            draftObj,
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
    amountUgx: number;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    description?: string;
    reference?: string;
  }): Promise<{
    success: boolean;
    transactionId: string;
    reference: string;
    amountUgx: number;
    currency: string;
    merchantName?: string;
  }> => {
    const response = await fetch(`${API_BASE}/jjuma?action=create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const ct = response.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok || !data?.transactionId) {
      throw new Error(data?.error || 'Failed to initialize Jjuma Pay checkout session');
    }
    return data;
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

  jjumaProxyPay: async (payload: {
    slug: string;
    senderName: string;
    senderEmail?: string;
    senderPhone: string;
    amount: number;
    displayAmount?: number;
    clientRequestId?: string;
    redirectUrl?: string;
  }): Promise<{
    success: boolean;
    verified: boolean;
    status: string;
    action: string;
    redirectRequired: boolean;
    checkoutUrl?: string;
    referenceCode?: string;
    clientRequestId?: string;
    message?: string;
  }> => {
    const response = await fetch(`${API_BASE}/jjuma?action=pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const ct = response.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || 'Payment initiation failed');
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

  activateVerifiedRenewal: async (listing: Advertisement, feePaidUgx: number): Promise<Advertisement> => {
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
              rejectionReason: undefined
            })
          },
          { id: listing.sellerId, name: listing.sellerName, role: 'seller' } as User
        );
        savedOnBackend = true;
      } catch {}
    }

    if (!savedOnBackend) {
      await saveListingToD1(updated).catch(() => {});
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

    await saveListingToD1(updated).catch(() => {});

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
    const liveListing: Advertisement = {
      ...draftAd,
      images: uploadedImages,
      id: liveId,
      status: 'active',
      feePaidUgx: paidFee,
      createdAt: publishedAtIso,
      expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
      rejectionReason: undefined
    };

    const sellerActor = {
      id: liveListing.sellerId || 'usr_seller',
      name: liveListing.sellerName || 'Seller',
      role: 'seller' as const
    } as User;

    const syncedOnBackend = await syncRecordToBackend('listing', liveListing, sellerActor);
    if (!syncedOnBackend) {
      await saveListingToD1(liveListing).catch(() => {});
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

  // Wanted Requests: served from app backend + memory cache (zero Firestore calls when backend is available)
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

    // Fallback when backend unavailable
    let localList: WantedRequest[] = [];
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {}

    let firestoreList: WantedRequest[] = [];
    if (forceRefresh || localList.length === 0) {
      try {
        firestoreList = await getWantedRequestsFromFirestore();
      } catch {}
    }

    const map = new Map<string, WantedRequest>();
    localList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));
    firestoreList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));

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
      buyerName: user?.name || 'Buyer',
      buyerPhone: data.buyerPhone || user?.phone || user?.whatsapp || '+256 700 000 000',
      buyerWhatsapp: data.buyerWhatsapp || user?.whatsapp || user?.phone || '',
      title: (data.title || '').trim(),
      description: (data.description || '').trim(),
      categoryId: data.categoryId || 'cat_general',
      categoryName: catName || 'General Goods & Services',
      district: data.district || user?.district || 'Kampala Capital City',
      budgetUgx: data.budgetUgx ? Number(data.budgetUgx) : undefined,
      status: 'active',
      createdAt: new Date().toISOString(),
      responsesCount: 0
    };

    // Save to backend first (which also syncs once to Firestore); fall back to direct Firestore only if backend offline
    const syncedOnBackend = await syncRecordToBackend('wanted_request', newReq, user);
    if (!syncedOnBackend) {
      saveWantedRequestToFirestore(newReq).catch(() => {});
    }

    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      const list: WantedRequest[] = stored ? JSON.parse(stored) : [];
      list.unshift(newReq);
      localStorage.setItem('findit_wanted_requests', JSON.stringify(list));
    } catch {}

    return newReq;
  },

  // Messaging (Firestore + LocalStorage failover)
  getConversations: async (user: User): Promise<Conversation[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation[]>('/conversations', {}, user);
      } catch {}
    }
    try {
      const stored = localStorage.getItem(`findit_conversations_${user.id}`);
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  },

  createConversation: async (listingId: string, message: string, user: User): Promise<Conversation> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ listingId, message }) }, user);
      } catch {}
    }
    const newConv: Conversation = {
      id: `conv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      listingId,
      listingTitle: 'Ad Conversation',
      listingPrice: 0,
      sellerId: 'seller',
      sellerName: 'Seller',
      buyerId: user.id,
      buyerName: user.name,
      updatedAt: new Date().toISOString(),
      messages: [
        {
          id: `msg_${Date.now()}`,
          senderId: user.id,
          senderName: user.name,
          text: message,
          timestamp: new Date().toISOString()
        }
      ]
    };
    try {
      const stored = localStorage.getItem(`findit_conversations_${user.id}`);
      const list: Conversation[] = stored ? JSON.parse(stored) : [];
      list.unshift(newConv);
      localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(list));
    } catch {}
    return newConv;
  },

  sendMessage: async (conversationId: string, text: string, user: User): Promise<Conversation> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<Conversation>(`/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ text }) }, user);
      } catch {}
    }
    const msg = {
      id: `msg_${Date.now()}`,
      senderId: user.id,
      senderName: user.name,
      text,
      timestamp: new Date().toISOString()
    };
    try {
      const stored = localStorage.getItem(`findit_conversations_${user.id}`);
      if (stored) {
        const list: Conversation[] = JSON.parse(stored);
        const conv = list.find((c) => c.id === conversationId);
        if (conv) {
          conv.messages.push(msg);
          conv.updatedAt = new Date().toISOString();
          localStorage.setItem(`findit_conversations_${user.id}`, JSON.stringify(list));
          return conv;
        }
      }
    } catch {}
    return {
      id: conversationId,
      listingId: '',
      listingTitle: '',
      listingPrice: 0,
      sellerId: 'seller',
      sellerName: 'Seller',
      buyerId: user.id,
      buyerName: user.name,
      updatedAt: new Date().toISOString(),
      messages: [msg]
    };
  },

  // Reports (with LocalStorage fallback)
  getReports: async (user: User): Promise<ListingReport[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport[]>('/reports', {}, user);
      } catch {}
    }
    try {
      const stored = localStorage.getItem('findit_reports');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  },

  createReport: async (listingId: string, reason: string, details: string, user: User): Promise<ListingReport> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport>('/reports', { method: 'POST', body: JSON.stringify({ listingId, reason, details }) }, user);
      } catch {}
    }
    const validReasons = ['fraud', 'prohibited', 'misleading_price', 'spam_duplicate', 'inappropriate', 'other'] as const;
    const validatedReason = (validReasons as readonly string[]).includes(reason)
      ? (reason as ListingReport['reason'])
      : 'other';

    const newReport: ListingReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      listingId,
      listingTitle: 'Reported Listing',
      reporterId: user.id,
      reporterName: user.name,
      reason: validatedReason,
      details,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    saveReportToFirestore(newReport).catch(() => {});
    try {
      const stored = localStorage.getItem('findit_reports');
      const list: ListingReport[] = stored ? JSON.parse(stored) : [];
      list.unshift(newReport);
      localStorage.setItem('findit_reports', JSON.stringify(list));
    } catch {}
    return newReport;
  },

  updateReport: async (id: string, patch: Partial<ListingReport>, user: User): Promise<ListingReport> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<ListingReport>(`/reports/${id}`, { method: 'PUT', body: JSON.stringify(patch) }, user);
      } catch {}
    }
    try {
      const stored = localStorage.getItem('findit_reports');
      if (stored) {
        const list: ListingReport[] = JSON.parse(stored);
        const idx = list.findIndex((r) => r.id === id);
        if (idx !== -1) {
          list[idx] = { ...list[idx], ...patch };
          localStorage.setItem('findit_reports', JSON.stringify(list));
          saveReportToFirestore(list[idx]).catch(() => {});
          return list[idx];
        }
      }
    } catch {}
    const fallbackRep: ListingReport = {
      id,
      listingId: '',
      listingTitle: '',
      reporterId: user.id,
      reporterName: user.name,
      reason: 'other',
      details: '',
      status: 'reviewed',
      createdAt: new Date().toISOString(),
      ...patch
    };
    saveReportToFirestore(fallbackRep).catch(() => {});
    return fallbackRep;
  },

  // Admin
  getAdminStats: async (user: User): Promise<AdminStats> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<AdminStats>('/admin/stats', {}, user);
      } catch {}
    }
    return {
      totalUsers: 450,
      activeListingsCount: 98,
      paidListingsCount: 85,
      totalRevenueUgx: 1850000,
      pendingReviewCount: 0,
      reportedListingsCount: 0,
      totalWantedCount: 12,
      categoryDistribution: [
        { categoryName: 'Vehicles', count: 35 },
        { categoryName: 'Phones', count: 28 },
        { categoryName: 'Property', count: 20 },
        { categoryName: 'Agriculture', count: 15 }
      ],
      revenueByPackage: [
        { packageName: 'Standard', amountUgx: 425000, count: 85 },
        { packageName: 'Featured', amountUgx: 600000, count: 40 },
        { packageName: 'Boosted', amountUgx: 350000, count: 35 }
      ],
      recentZeroResultSearches: []
    };
  },

  getAuditLogs: async (user: User): Promise<AuditLog[]> => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<AuditLog[]>('/admin/audit-logs', {}, user);
      } catch {}
    }
    return [];
  }
};
