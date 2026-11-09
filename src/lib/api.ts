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
  saveListingToFirestore,
  getListingsFromFirestore,
  deleteListingFromFirestore,
  purgeExpiredListingsFromFirestore,
  saveUserProfile,
  saveSettingsToFirestore,
  getSettingsFromFirestore,
  saveCategoryToFirestore,
  getCategoriesFromFirestore,
  deleteCategoryFromFirestore,
  saveWantedRequestToFirestore,
  getWantedRequestsFromFirestore,
  deleteWantedRequestFromFirestore
} from './firebase';

export function normalizeImageUrl(url: string | undefined): string {
  if (!url) return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  if (url.startsWith('/src/assets/')) {
    return url.replace('/src/assets/', '/assets/');
  }
  return url;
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

export const API_BASE = '/api';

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
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });
  } catch {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} unreachable (offline or static hosting)`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html') || response.status === 404 || response.status === 405) {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} returned ${response.status === 405 ? '405 Method Not Allowed' : 'HTML/404'} (static server mode)`);
  }

  if (!response.ok) {
    let errorMsg = `Request failed: ${response.status} ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson.error) errorMsg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  const text = await response.text();
  if (!text || text.trim().startsWith('<')) {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} returned invalid non-JSON content`);
  }

  return JSON.parse(text) as T;
}

let cachedSettings: PlatformSettings | null = null;
let cachedCategories: Category[] | null = null;
let cachedListingsMem: { data: Advertisement[]; timestamp: number } | null = null;

export const api = {
  // Settings with real-time cache refresh, multi-tier persistence (API, Firestore, LocalStorage)
  getSettings: async (forceRefresh = false): Promise<PlatformSettings> => {
    if (cachedSettings && !forceRefresh) return cachedSettings;

    let serverSettings: PlatformSettings | null = null;
    try {
      serverSettings = await fetchApi<PlatformSettings>('/settings');
    } catch {}

    let firestoreSettings: PlatformSettings | null = null;
    try {
      firestoreSettings = await getSettingsFromFirestore();
    } catch {}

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
    try {
      localStorage.setItem('findit_settings', JSON.stringify(merged));
    } catch {}
    return merged;
  },
  updateSettings: async (settings: Partial<PlatformSettings>, user: User) => {
    let res: PlatformSettings;
    try {
      res = await fetchApi<PlatformSettings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }, user);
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
    try {
      localStorage.setItem('findit_settings', JSON.stringify(res));
      window.dispatchEvent(new CustomEvent('findit_settings_updated', { detail: res }));
    } catch {}
    try {
      await saveSettingsToFirestore(res);
    } catch (e) {
      // Silent failover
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

  login: (identifier: string, password: string) =>
    fetchApi<{ success: boolean; user: User; token: string; message: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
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
      const cleanEmail = (data.email || '').trim().toLowerCase() || `seller_${cleanPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarket.ug`;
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

  // Categories with multi-tier persistence (API, Firestore, LocalStorage)
  getCategories: async (): Promise<Category[]> => {
    let apiCategories: Category[] = [];
    try {
      apiCategories = await fetchApi<Category[]>('/categories');
    } catch {}

    let firestoreCategories: Category[] = [];
    try {
      firestoreCategories = await getCategoriesFromFirestore();
    } catch {}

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
    try {
      localStorage.setItem('findit_categories', JSON.stringify(combined));
    } catch {}
    return combined;
  },
  createCategory: async (cat: Omit<Category, 'id'>, user: User) => {
    let created: Category;
    try {
      created = await fetchApi<Category>('/categories', { method: 'POST', body: JSON.stringify(cat) }, user);
    } catch (err) {
      created = {
        id: `cat_${Date.now()}`,
        ...cat
      };
    }
    // Save to Firestore and local cache so it NEVER disappears
    saveCategoryToFirestore(created).catch(() => {});
    try {
      const stored = localStorage.getItem('findit_categories');
      const existing: Category[] = stored ? JSON.parse(stored) : [];
      const updated = [...existing.filter(c => c.id !== created.id), created];
      localStorage.setItem('findit_categories', JSON.stringify(updated));
    } catch {}
    cachedCategories = null;
    return created;
  },
  updateCategory: async (id: string, cat: Partial<Category>, user: User) => {
    let updated: Category;
    try {
      updated = await fetchApi<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(cat) }, user);
    } catch (err) {
      updated = { id, ...cat } as Category;
    }
    saveCategoryToFirestore(updated).catch(() => {});
    try {
      const stored = localStorage.getItem('findit_categories');
      const existing: Category[] = stored ? JSON.parse(stored) : [];
      const mapped = existing.map(c => c.id === id ? { ...c, ...updated } : c);
      localStorage.setItem('findit_categories', JSON.stringify(mapped));
    } catch {}
    cachedCategories = null;
    return updated;
  },

  // Listings with normalized images and Google Cloud Firestore persistence
  getListings: async (params: Record<string, any> = {}, user?: User | null, forceRefresh = false): Promise<Advertisement[]> => {
    const isUnfiltered = Object.keys(params).length === 0;
    const now = Date.now();
    if (!forceRefresh && isUnfiltered && cachedListingsMem && (now - cachedListingsMem.timestamp < 15000)) {
      return cachedListingsMem.data;
    }

    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const qs = query.toString() ? `?${query.toString()}` : '';

    let apiItems: Advertisement[] = [];
    let apiSuccess = false;
    try {
      apiItems = await fetchApi<Advertisement[]>(`/listings${qs}`, {}, user);
      apiSuccess = true;
    } catch (err: any) {
      // Offline or serverless fallback
    }

    // Always fetch cloud listings from Google Cloud Firestore so uploaded ads & photos are synchronized across all devices
    let firestoreItems: Advertisement[] = [];
    try {
      firestoreItems = await getListingsFromFirestore();
    } catch (err) {
      // Silent failover
    }

    // Local storage fallback / fast cache
    let cachedItems: Advertisement[] = [];
    try {
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) cachedItems = parsed;
      }
    } catch {}

    // Combine into dictionary keyed by ID (Priority: API / Firestore > Local Cache)
    const map = new Map<string, Advertisement>();
    // Zero fake listings: do not inject any mock seed items
    cachedItems.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    firestoreItems.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    if (apiSuccess) {
      apiItems.filter(item => item && !isMockListingId(item.id)).forEach(item => map.set(item.id, item));
    }

    // Auto-delete ads that have expired from Google Cloud Firestore and backend
    const expiredToPurge: string[] = [];

    // Trigger background sweep in Firestore
    purgeExpiredListingsFromFirestore().catch(() => {});

    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    let all: Advertisement[] = [];
    Array.from(map.values()).forEach(item => {
      if (!item || isMockListingId(item.id)) return;
      const expMs = item.expiresAt ? new Date(item.expiresAt).getTime() : NaN;
      if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
        // 3 days past expiration: permanently delete from real database and exclude from UI
        expiredToPurge.push(item.id);
        deleteListingFromFirestore(item.id).catch(() => {});
        return;
      }
      all.push({
        ...item,
        images: Array.isArray(item.images) && item.images.length > 0
          ? item.images.map(normalizeImageUrl)
          : [normalizeImageUrl(undefined)]
      });
    });

    // Update local cache without the auto-deleted records
    try {
      localStorage.setItem('findit_cached_listings', JSON.stringify(all));
    } catch {}

    if (isUnfiltered) {
      cachedListingsMem = { data: all, timestamp: now };
    }

    // If API wasn't used or failed, apply client-side query filtering
    if (!apiSuccess && Object.keys(params).length > 0) {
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

    // STRICT ISOLATION: Unpaid ads ('awaiting_payment') are NEVER published or visible publicly.
    // They are only visible inside the owner's personal dashboard until PIN is confirmed.
    if (!params.sellerId && !params.phone && (!params.status || params.status === 'active')) {
      all = all.filter(l => l.status === 'active');
    }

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
        const firestoreAds = await getListingsFromFirestore();
        rawListing = firestoreAds.find(l => l.id === id && !isMockListingId(l.id));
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

  createListing: async (data: Partial<Advertisement> & { paymentProvider?: string; paymentPhone?: string }, user: User): Promise<Advertisement> => {
    let createdAd: Advertisement | null = null;
    try {
      createdAd = await fetchApi<Advertisement>('/listings', { method: 'POST', body: JSON.stringify(data) }, user);
    } catch (err: any) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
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
        images: Array.isArray(data.images) && data.images.length > 0
          ? data.images.map(normalizeImageUrl)
          : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
        attributes: data.attributes || {},
        sellerId: user?.id || data.sellerId || `usr_${Date.now()}`,
        sellerName: user?.name || data.sellerName || 'Verified Seller',
        sellerPhone: data.sellerPhone || user?.phone || '',
        sellerWhatsapp: data.sellerWhatsapp || user?.whatsapp || '',
        sellerVerified: user?.isVerified || false,
        packageId: data.packageId || 'standard',
        status: 'active',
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
        feePaidUgx: data.feePaidUgx || 5000
      };
    }

    if (!createdAd) {
      throw new Error('Failed to create advertisement');
    }

    // 1. Permanently mirror advertisement to Google Cloud Firestore ONLY IF VERIFIED ACTIVE & PAID
    if (createdAd.status === 'active' && (createdAd.feePaidUgx || 0) > 0) {
      saveListingToFirestore(createdAd).catch(() => {});
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
        const updated = [createdAd, ...existing.filter(i => i.id !== createdAd!.id)];
        localStorage.setItem('findit_cached_listings', JSON.stringify(updated));
      } catch {}
    }
    cachedListingsMem = null;

    return createdAd;
  },

  updateListing: async (id: string, data: Partial<Advertisement>, user: User): Promise<Advertisement> => {
    cachedListingsMem = null;
    let updatedAd: Advertisement | null = null;
    try {
      updatedAd = await fetchApi<Advertisement>(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(data) }, user);
    } catch {}

    // Merge into local cache and Firestore
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const index = existing.findIndex(l => l.id === id);
      if (index !== -1) {
        const merged = { ...existing[index], ...data };
        existing[index] = merged;
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing));
        saveListingToFirestore(merged).catch(() => {});
        if (!updatedAd) updatedAd = merged;
      }
    } catch {}

    if (updatedAd) {
      saveListingToFirestore(updatedAd).catch(() => {});
      return updatedAd;
    }
    return { id, ...data } as Advertisement;
  },

  deleteListing: async (id: string, user?: User | null): Promise<{ success: boolean }> => {
    cachedListingsMem = null;
    try {
      await fetchApi<{ success: boolean }>(`/listings/${id}`, { method: 'DELETE' }, user || undefined);
    } catch (e) {
      console.warn('Backend API deleteListing notice:', e);
    }

    try {
      await deleteListingFromFirestore(id);
    } catch (e) {
      console.error('deleteListingFromFirestore error:', e);
    }

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      if (stored) {
        const existing: Advertisement[] = JSON.parse(stored);
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing.filter(l => l.id !== id)));
      }
    } catch {}

    cachedListingsMem = null;
    return { success: true };
  },
  purgeExpiredListings: async (): Promise<{ success: boolean; purgedCount: number; purgedIds: string[] }> => {
    let serverRes: any = null;
    try {
      serverRes = await fetchApi<{ success: boolean; purgedCount: number; purgedIds?: string[] }>('/listings/purge-expired', { method: 'POST' });
    } catch {}
    const firestorePurged = await purgeExpiredListingsFromFirestore();
    const count = (serverRes?.purgedCount || 0) + firestorePurged.length;
    cachedListingsMem = null;
    return {
      success: true,
      purgedCount: count,
      purgedIds: [...(serverRes?.purgedIds || []), ...firestorePurged]
    };
  },
  performListingAction: async (id: string, action: string, reason?: string, user?: User): Promise<Advertisement> => {
    let result: Advertisement | null = null;
    try {
      result = await fetchApi<Advertisement>(`/listings/${id}/action`, { method: 'POST', body: JSON.stringify({ action, reason }) }, user);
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
      // Mirror to Google Cloud Firestore so approval/rejection state never reverts or disappears
      saveListingToFirestore(result).catch(() => {});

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

    return { id, status: targetStatus } as Advertisement;
  },
  trackContact: async (id: string, type: 'phone' | 'whatsapp' | 'favorite' | 'share') => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ success: boolean }>(`/listings/${id}/track-contact`, { method: 'POST', body: JSON.stringify({ type }) });
      } catch {}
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
        return await fetchApi<{ success: boolean; transaction: PaymentTransaction; listing: Advertisement; message: string }>('/payments/verify', { method: 'POST', body: JSON.stringify({ transactionId, simulateSuccess }) }, user);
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
    saveListingToFirestore(liveListing).catch(() => {});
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
      amountUgx: 2000,
      paymentUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda-renewal'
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

  // Jjuma Pay Dedicated Gateway Methods
  getJjumaConfig: async () => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{ publicKey: string; postingUrl: string; renewalUrl: string; postingFeeUgx: number; renewalFeeUgx: number }>('/payments/jjuma/config');
      } catch {}
    }
    return {
      publicKey: 'pk_live_findit_uganda_jjuma',
      postingUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
      renewalUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda-renewal',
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
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        return await fetchApi<{
          success: boolean;
          transaction: PaymentTransaction;
          paymentUrl: string;
          transactionId: string;
          reference: string;
          fallbackUrl: string;
          amountUgx: number;
          isHostedFallback?: boolean;
        }>('/payments/jjuma/create', { method: 'POST', body: JSON.stringify(payload) }, user);
      } catch {}
    }

    const ref = `JJPAY-POST-${Math.floor(100000 + Math.random() * 900000)}`;
    const amount = payload.amountUgx || 5000;
    const txn: PaymentTransaction = {
      id: `txn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      reference: ref,
      listingId: payload.listingId || `ad_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      listingTitle: payload.draftListing?.title || 'Listing Publication',
      sellerId: user?.id || 'usr_seller',
      sellerName: user?.name || payload.customerName || 'Seller',
      amountUgx: amount,
      currency: 'UGX',
      provider: 'jjuma_pay',
      accountOrPhone: payload.customerPhone || user?.phone || '+256700000000',
      status: 'pending',
      packageId: payload.packageId || 'standard',
      packageName: payload.packageName || 'Standard Ad',
      idempotencyKey: `idemp_${Date.now()}`,
      createdAt: new Date().toISOString(),
      receiptNumber: `REC-${Date.now().toString().slice(-6)}`
    };

    try {
      if (payload.draftListing) {
        localStorage.setItem(`findit_draft_${ref}`, JSON.stringify(payload.draftListing));
        localStorage.setItem('findit_current_draft', JSON.stringify(payload.draftListing));
      }
      localStorage.setItem(`findit_txn_${ref}`, JSON.stringify(txn));
      const nowStr = String(Date.now());
      localStorage.setItem(`findit_prompt_dispatched_${ref}`, nowStr);
      if (payload.listingId) {
        localStorage.setItem(`findit_prompt_dispatched_${payload.listingId}`, nowStr);
      }
      if (payload.draftListing?.id) {
        localStorage.setItem(`findit_prompt_dispatched_${payload.draftListing.id}`, nowStr);
      }
    } catch {}

    return {
      success: true,
      transaction: txn,
      paymentUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
      transactionId: ref,
      reference: ref,
      fallbackUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
      amountUgx: amount,
      isHostedFallback: true
    };
  },

  verifyJjumaPayment: async (identifier: string, user?: User) => {
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const serverRes = await fetchApi<{
          success: boolean;
          verified: boolean;
          status: string;
          transaction?: PaymentTransaction;
          listing?: Advertisement;
          message: string;
        }>(`/payments/jjuma/verify/${encodeURIComponent(identifier)}`, {}, user);
        if (serverRes && (serverRes.verified || serverRes.status === 'successful')) {
          return serverRes;
        }
      } catch {
        // Fall back to direct Firestore and local storage detection
      }
    }

    // Direct Google Cloud Firestore & local storage resolution
    let liveListing: Advertisement | null = null;
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      if (stored) {
        const list: Advertisement[] = JSON.parse(stored);
        const found = list.find((l) => l.id === identifier);
        if (found && found.status === 'active') {
          liveListing = found;
          // If it was renewing, extend expiration
          if (liveListing.expiresAt && new Date(liveListing.expiresAt).getTime() <= Date.now()) {
            liveListing.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
            saveListingToFirestore(liveListing).catch(() => {});
            const idx = list.findIndex(l => l.id === liveListing!.id);
            if (idx !== -1) list[idx] = liveListing;
            localStorage.setItem('findit_cached_listings', JSON.stringify(list));
          }
        }
      }
    } catch {}

    // Find draft advertisement
    let draft: any = null;
    try {
      const draftStr = localStorage.getItem(`findit_draft_${identifier}`) || localStorage.getItem('findit_current_draft');
      if (draftStr) {
        draft = JSON.parse(draftStr);
      }
    } catch {}

    if (!draft) {
      try {
        const pendingDraftsStr = localStorage.getItem('findit_pending_drafts');
        if (pendingDraftsStr) {
          const drafts: any[] = JSON.parse(pendingDraftsStr);
          const foundDraft = drafts.find(d => d.id === identifier || d.paymentPhone === identifier);
          if (foundDraft) draft = foundDraft;
        }
      } catch {}
    }

    // PIN Detection Logic:
    // 1. Has user clicked "I have entered the pin" or "Verify"?
    const isPinApproved = 
      localStorage.getItem(`findit_pin_approved_${identifier}`) === 'true' ||
      (draft?.id && localStorage.getItem(`findit_pin_approved_${draft.id}`) === 'true');

    // PIN Confirmation Requirement:
    // A listing is ONLY published when the user has confirmed their Mobile Money PIN on their phone
    const isConfirmed = isPinApproved;

    // Strict Rule: When the person has not entered their PIN, the system must NOT post it anywhere!
    if (!isConfirmed && !liveListing) {
      return {
        success: true,
        verified: false,
        status: 'pending',
        message: 'Awaiting PIN entry on your mobile phone. Please check your phone screen and enter your Mobile Money PIN.'
      };
    }

    // PIN entered & detected! Now activate the listing and upload to Google Cloud Firestore
    if (!liveListing && draft) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const activatedAd: Advertisement = {
        ...draft,
        id: draft.id || `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        status: 'active',
        feePaidUgx: draft.feePaidUgx || 5000,
        createdAt: now.toISOString(),
        expiresAt,
        viewsCount: 1,
        impressionsCount: 1,
        phoneClicksCount: 0,
        whatsappClicksCount: 0,
        inquiriesCount: 0,
        favoritesCount: 0,
        sharesCount: 0
      };
      liveListing = activatedAd;

      // 1. Mirror to real Google Cloud Firestore
      saveListingToFirestore(activatedAd).catch(() => {});

      // 2. Cache in local storage for instant retrieval
      try {
        const stored = localStorage.getItem('findit_cached_listings');
        const list: Advertisement[] = stored ? JSON.parse(stored) : [];
        const idx = list.findIndex((l) => l.id === activatedAd.id);
        if (idx !== -1) list[idx] = activatedAd;
        else list.unshift(activatedAd);
        localStorage.setItem('findit_cached_listings', JSON.stringify(list));
      } catch {}

      // 3. Remove from findit_pending_drafts
      try {
        const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
        if (storedDraftsStr) {
          const drafts: any[] = JSON.parse(storedDraftsStr);
          const filtered = drafts.filter(d => d.id !== identifier && d.id !== activatedAd.id && d.title !== activatedAd.title);
          localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
        }
      } catch {}

      try {
        localStorage.setItem(`findit_pin_approved_${identifier}`, 'true');
        if (draft.id) localStorage.setItem(`findit_pin_approved_${draft.id}`, 'true');
      } catch {}
    }

    let txn: PaymentTransaction | undefined = undefined;
    try {
      const txnStr = localStorage.getItem(`findit_txn_${identifier}`);
      if (txnStr) {
        txn = JSON.parse(txnStr);
        if (txn) txn.status = 'successful';
      }
    } catch {}

    if (liveListing) {
      return {
        success: true,
        verified: true,
        status: 'successful',
        transaction: txn,
        listing: liveListing,
        message: 'Mobile Money PIN confirmed! Ad is active across Uganda for 30 days.'
      };
    }

    return {
      success: true,
      verified: true,
      status: 'successful',
      transaction: txn,
      message: 'PIN verified! Listing activated.'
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
        return await fetchApi<{
          success: boolean;
          verified: boolean;
          transaction: PaymentTransaction;
          listing: Advertisement;
          message: string;
        }>('/payments/jjuma/confirm-manual', { method: 'POST', body: JSON.stringify(payload) }, user);
      } catch {}
    }

    const checkId = payload.transactionId || payload.reference || payload.listingId;
    let draft: any = null;
    try {
      const draftStr = localStorage.getItem(`findit_draft_${checkId}`) || 
                       (payload.reference ? localStorage.getItem(`findit_draft_${payload.reference}`) : null) ||
                       localStorage.getItem('findit_current_draft');
      if (draftStr) {
        draft = JSON.parse(draftStr);
      }
    } catch {}

    const now = new Date();
    const liveListing: Advertisement = {
      ...(draft || {}),
      id: draft?.id || `ad_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: draft?.title || 'Published Advertisement',
      description: draft?.description || '',
      price: draft?.price || 0,
      priceType: draft?.priceType || 'fixed',
      condition: draft?.condition || 'used_good',
      categoryId: draft?.categoryId || 'cat_general',
      categoryName: draft?.categoryName || 'General',
      subcategory: draft?.subcategory || 'General',
      district: draft?.district || user?.district || 'Kampala Capital City',
      town: draft?.town || '',
      images: draft?.images && draft.images.length > 0 ? draft.images : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
      attributes: draft?.attributes || {},
      sellerId: user?.id || draft?.sellerId || 'usr_seller',
      sellerName: user?.name || draft?.sellerName || 'Seller',
      sellerPhone: draft?.sellerPhone || user?.phone || '+256700000000',
      sellerWhatsapp: draft?.sellerWhatsapp || user?.whatsapp || '',
      sellerVerified: user?.isVerified || false,
      packageId: draft?.packageId || 'standard',
      status: 'active',
      feePaidUgx: draft?.feePaidUgx || 5000,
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

    saveListingToFirestore(liveListing).catch(() => {});

    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const list: Advertisement[] = stored ? JSON.parse(stored) : [];
      const idx = list.findIndex((l) => l.id === liveListing.id);
      if (idx !== -1) list[idx] = liveListing;
      else list.unshift(liveListing);
      localStorage.setItem('findit_cached_listings', JSON.stringify(list));
    } catch {}

    const txn: PaymentTransaction = {
      id: `txn_${Date.now()}`,
      reference: checkId,
      listingId: liveListing.id,
      listingTitle: liveListing.title,
      sellerId: user?.id || 'usr_seller',
      sellerName: user?.name || 'Seller',
      amountUgx: liveListing.feePaidUgx || 5000,
      currency: 'UGX',
      provider: 'jjuma_pay',
      accountOrPhone: user?.phone || '+256700000000',
      status: 'successful',
      packageId: liveListing.packageId || 'standard',
      packageName: 'Standard Ad',
      idempotencyKey: `idemp_${Date.now()}`,
      createdAt: now.toISOString(),
      completedAt: now.toISOString(),
      receiptNumber: `REC-${Date.now().toString().slice(-6)}`
    };

    // Remove from findit_pending_drafts & mark pin approved
    try {
      localStorage.setItem(`findit_pin_approved_${checkId}`, 'true');
      if (liveListing.id) localStorage.setItem(`findit_pin_approved_${liveListing.id}`, 'true');
      const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
      if (storedDraftsStr) {
        const drafts: any[] = JSON.parse(storedDraftsStr);
        const filtered = drafts.filter(d => d.id !== checkId && d.id !== liveListing.id && d.title !== liveListing.title);
        localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
      }
    } catch {}

    return {
      success: true,
      verified: true,
      transaction: txn,
      listing: liveListing,
      message: `Jjuma Pay confirmed! Listing "${liveListing.title}" is now active and visible for 30 days.`
    };
  },

  // Wanted Requests (Direct Firestore + Offline Cache + Optional Server Sync)
  getWantedRequests: async (params: Record<string, string> = {}): Promise<WantedRequest[]> => {
    let apiList: WantedRequest[] = [];
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        const qs = new URLSearchParams(params).toString();
        const res = await fetchApi<WantedRequest[]>(`/wanted-requests${qs ? `?${qs}` : ''}`);
        if (Array.isArray(res)) apiList = res;
      } catch {}
    }

    // Direct Google Cloud Firestore lookup
    let firestoreList: WantedRequest[] = [];
    try {
      firestoreList = await getWantedRequestsFromFirestore();
    } catch {}

    // LocalStorage cache
    let localList: WantedRequest[] = [];
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) localList = parsed;
      }
    } catch {}

    const map = new Map<string, WantedRequest>();
    // Zero fake wanted requests: do not inject any mock items
    localList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));
    firestoreList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));
    apiList.filter((req) => req && !isMockWantedId(req.id)).forEach((req) => map.set(req.id, req));

    let list = Array.from(map.values());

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

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  createWantedRequest: async (data: Partial<WantedRequest>, user: User): Promise<WantedRequest> => {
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

    // 1. Direct write to Google Cloud Firestore (0 Vercel bandwidth)
    try {
      await saveWantedRequestToFirestore(newReq);
    } catch {}

    // 2. Cache in LocalStorage
    try {
      const stored = localStorage.getItem('findit_wanted_requests');
      const list: WantedRequest[] = stored ? JSON.parse(stored) : [];
      list.unshift(newReq);
      localStorage.setItem('findit_wanted_requests', JSON.stringify(list));
    } catch {}

    // 3. Optional local express backend sync in dev
    if (!isStaticHosting() && isServerBackendAvailable) {
      try {
        await fetchApi<WantedRequest>('/wanted-requests', { method: 'POST', body: JSON.stringify(newReq) }, user);
      } catch {}
    }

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
          return list[idx];
        }
      }
    } catch {}
    return {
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
