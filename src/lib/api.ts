import {
  Advertisement,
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
import { INITIAL_LISTINGS, INITIAL_SETTINGS, INITIAL_CATEGORIES } from '../data/initialData';
import {
  saveListingToFirestore,
  getListingsFromFirestore,
  deleteListingFromFirestore,
  purgeExpiredListingsFromFirestore,
  saveUserProfile
} from './firebase';

export function normalizeImageUrl(url: string | undefined): string {
  if (!url) return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  if (url.startsWith('/src/assets/')) {
    return url.replace('/src/assets/', '/assets/');
  }
  return url;
}

export const API_BASE = '/api';

export const isStaticHosting = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.includes('vercel.app') || host.includes('netlify.app') || host.includes('pages.dev') || host.includes('github.io');
};

let isServerBackendAvailable = !isStaticHosting();

export async function fetchApi<T>(path: string, options: RequestInit = {}, user?: User | null): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (!isServerBackendAvailable && (method === 'POST' || method === 'PUT' || method === 'DELETE')) {
    throw new Error(`API endpoint ${path} unavailable (static hosting mode)`);
  }

  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (user?.id) {
    headers.set('x-user-id', user.id);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('text/html') || response.status === 405) {
    isServerBackendAvailable = false;
    throw new Error(`API endpoint ${path} returned ${response.status === 405 ? '405 Method Not Allowed' : 'HTML'} (static server mode)`);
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

export const api = {
  // Settings with in-memory caching and resilient fallback
  getSettings: async (): Promise<PlatformSettings> => {
    if (cachedSettings) return cachedSettings;
    try {
      const res = await fetchApi<PlatformSettings>('/settings');
      cachedSettings = res;
      return res;
    } catch {
      return INITIAL_SETTINGS;
    }
  },
  updateSettings: async (settings: Partial<PlatformSettings>, user: User) => {
    const res = await fetchApi<PlatformSettings>('/settings', { method: 'PUT', body: JSON.stringify(settings) }, user);
    cachedSettings = res;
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

  // Categories with in-memory caching and resilient fallback
  getCategories: async (): Promise<Category[]> => {
    if (cachedCategories && cachedCategories.length > 0) return cachedCategories;
    try {
      const res = await fetchApi<Category[]>('/categories');
      cachedCategories = res;
      return res;
    } catch {
      return INITIAL_CATEGORIES;
    }
  },
  createCategory: async (cat: Omit<Category, 'id'>, user: User) => {
    const res = await fetchApi<Category>('/categories', { method: 'POST', body: JSON.stringify(cat) }, user);
    cachedCategories = null; // invalidate
    return res;
  },
  updateCategory: async (id: string, cat: Partial<Category>, user: User) => {
    const res = await fetchApi<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(cat) }, user);
    cachedCategories = null; // invalidate
    return res;
  },

  // Listings with normalized images and Google Cloud Firestore persistence
  getListings: async (params: Record<string, any> = {}, user?: User | null): Promise<Advertisement[]> => {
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
      console.warn('API listings fetch (static / serverless fallback mode):', err?.message || err);
    }

    // Always fetch cloud listings from Google Cloud Firestore so uploaded ads & photos are synchronized across all devices
    let firestoreItems: Advertisement[] = [];
    try {
      firestoreItems = await getListingsFromFirestore();
    } catch (err) {
      console.warn('Firestore fetch warning:', err);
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

    // Combine into dictionary keyed by ID (Priority: API / Firestore > Local Cache > Initial Seeds)
    const map = new Map<string, Advertisement>();
    INITIAL_LISTINGS.forEach(item => map.set(item.id, item));
    cachedItems.forEach(item => map.set(item.id, item));
    firestoreItems.forEach(item => map.set(item.id, item));
    if (apiSuccess) {
      apiItems.forEach(item => map.set(item.id, item));
    }

    // Auto-delete ads that have exceeded 3 days past their expiration date from the real database
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const expiredToPurge: string[] = [];

    // Trigger background sweep in Firestore
    purgeExpiredListingsFromFirestore().catch(() => {});

    let all: Advertisement[] = [];
    Array.from(map.values()).forEach(item => {
      if (item.expiresAt) {
        const expMs = new Date(item.expiresAt).getTime();
        if (!isNaN(expMs) && now >= expMs + threeDaysMs) {
          // 3 days past expiration: permanently delete from real database and exclude from UI
          expiredToPurge.push(item.id);
          deleteListingFromFirestore(item.id).catch(() => {});
          return;
        }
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

    return all;
  },

  getListingDetails: async (id: string, user?: User | null) => {
    try {
      const res = await fetchApi<{ listing: Advertisement; similar: Advertisement[]; sellerListings: Advertisement[] }>(`/listings/${id}`, {}, user);
      return {
        listing: {
          ...res.listing,
          images: Array.isArray(res.listing.images) ? res.listing.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
        },
        similar: Array.isArray(res.similar) ? res.similar.map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] })) : [],
        sellerListings: Array.isArray(res.sellerListings) ? res.sellerListings.map(s => ({ ...s, images: Array.isArray(s.images) ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)] })) : []
      };
    } catch {
      let allListings = INITIAL_LISTINGS;
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        try {
          allListings = JSON.parse(cached);
        } catch {}
      }
      const rawListing = allListings.find(l => l.id === id) || INITIAL_LISTINGS.find(l => l.id === id) || INITIAL_LISTINGS[0];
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
    }
  },

  createListing: async (data: Partial<Advertisement> & { paymentProvider?: string; paymentPhone?: string }, user: User): Promise<Advertisement> => {
    let createdAd: Advertisement | null = null;
    try {
      createdAd = await fetchApi<Advertisement>('/listings', { method: 'POST', body: JSON.stringify(data) }, user);
    } catch (err: any) {
      console.warn('Backend API /listings unavailable (static hosting mode). Creating listing with Firestore persistence:', err?.message || err);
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

    // 1. Permanently mirror advertisement and uploaded images to Google Cloud Firestore
    saveListingToFirestore(createdAd).catch(err => {
      console.warn('Firestore listing sync warning:', err);
    });

    // 2. Cache in local storage for instant zero-latency retrieval
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      const existing: Advertisement[] = stored ? JSON.parse(stored) : [];
      const updated = [createdAd, ...existing.filter(i => i.id !== createdAd!.id)];
      localStorage.setItem('findit_cached_listings', JSON.stringify(updated));
    } catch {}

    return createdAd;
  },

  updateListing: async (id: string, data: Partial<Advertisement>, user: User): Promise<Advertisement> => {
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

  deleteListing: async (id: string, user: User): Promise<{ success: boolean }> => {
    try {
      await fetchApi<{ success: boolean }>(`/listings/${id}`, { method: 'DELETE' }, user);
    } catch {}
    deleteListingFromFirestore(id).catch(() => {});
    try {
      const stored = localStorage.getItem('findit_cached_listings');
      if (stored) {
        const existing: Advertisement[] = JSON.parse(stored);
        localStorage.setItem('findit_cached_listings', JSON.stringify(existing.filter(l => l.id !== id)));
      }
    } catch {}
    return { success: true };
  },
  performListingAction: (id: string, action: string, reason?: string, user?: User) =>
    fetchApi<Advertisement>(`/listings/${id}/action`, { method: 'POST', body: JSON.stringify({ action, reason }) }, user),
  trackContact: (id: string, type: 'phone' | 'whatsapp' | 'favorite' | 'share') =>
    fetchApi<{ success: boolean }>(`/listings/${id}/track-contact`, { method: 'POST', body: JSON.stringify({ type }) }),

  // Payments
  initiatePayment: (payload: { listingId: string; packageId: string; provider: string; accountOrPhone: string; idempotencyKey?: string }, user: User) =>
    fetchApi<{ transaction: PaymentTransaction; instruction: string }>('/payments/initiate', { method: 'POST', body: JSON.stringify(payload) }, user),
  verifyPayment: (transactionId: string, simulateSuccess: boolean, user?: User) =>
    fetchApi<{ success: boolean; transaction: PaymentTransaction; listing: Advertisement; message: string }>('/payments/verify', { method: 'POST', body: JSON.stringify({ transactionId, simulateSuccess }) }, user),
  renewListing: (payload: { listingId: string; provider: string; accountOrPhone: string }, user: User) =>
    fetchApi<{ transaction: PaymentTransaction; instruction: string; amountUgx: number }>(`/listings/${payload.listingId}/renew`, { method: 'POST', body: JSON.stringify(payload) }, user),
  getPayments: (params: Record<string, string> = {}, user: User) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi<PaymentTransaction[]>(`/payments${qs ? `?${qs}` : ''}`, {}, user);
  },

  // Jjuma Pay (Posting: UGX 5,000 | Renewal: UGX 2,000)
  getJjumaConfig: async () => {
    try {
      return await fetchApi<{
        status: string;
        postingUrl: string;
        renewalUrl: string;
        postingFeeUgx: number;
        renewalFeeUgx: number;
        publicKey: string;
      }>('/payments/jjuma/config');
    } catch {
      return {
        status: 'ok',
        postingUrl: 'https://pay.jjuma.com/pay/kumpimarketuganda',
        renewalUrl: 'https://pay.jjuma.com/pay/kumpimarketugandarenewal',
        postingFeeUgx: 5000,
        renewalFeeUgx: 2000,
        publicKey: 'bp_live_pub_e19acfa881ab495e098cc2db9d3706c6'
      };
    }
  },

  createJjumaPayment: async (payload: {
    listingId?: string;
    type: 'posting' | 'renewal';
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
  }, user?: User) => {
    try {
      return await fetchApi<{
        success: boolean;
        paymentUrl: string;
        transactionId: string;
        reference: string;
        jjumaTransactionId?: string;
        hostedFallbackUrl: string;
        isHostedFallback?: boolean;
        amount: number;
        type: string;
      }>('/payments/jjuma/create', { method: 'POST', body: JSON.stringify(payload) }, user);
    } catch (err) {
      console.warn('Backend Jjuma create unavailable, using direct hosted checkout:', err);
      const isRenewal = payload.type === 'renewal';
      const fallbackUrl = isRenewal
        ? 'https://pay.jjuma.com/pay/kumpimarketugandarenewal'
        : 'https://pay.jjuma.com/pay/kumpimarketuganda';
      return {
        success: true,
        paymentUrl: fallbackUrl,
        transactionId: `pay_jjuma_${Date.now()}`,
        reference: `JJUMA-${Date.now().toString(36).toUpperCase()}`,
        hostedFallbackUrl: fallbackUrl,
        isHostedFallback: true,
        amount: isRenewal ? 2000 : 5000,
        type: payload.type
      };
    }
  },

  verifyJjumaPayment: (id: string, user?: User) =>
    fetchApi<{ success: boolean; status: string; transaction: PaymentTransaction; listing?: Advertisement; message: string }>(
      `/payments/jjuma/verify/${encodeURIComponent(id)}`,
      {},
      user
    ),

  confirmJjumaPayment: (payload: { transactionId?: string; listingId?: string; reference?: string; type?: 'posting' | 'renewal' }, user?: User) =>
    fetchApi<{ success: boolean; transaction: PaymentTransaction; listing?: Advertisement; message: string }>(
      '/payments/jjuma/confirm',
      { method: 'POST', body: JSON.stringify(payload) },
      user
    ),

  // Wanted Requests
  getWantedRequests: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return fetchApi<WantedRequest[]>(`/wanted-requests${qs ? `?${qs}` : ''}`);
  },
  createWantedRequest: (data: Partial<WantedRequest>, user: User) =>
    fetchApi<WantedRequest>('/wanted-requests', { method: 'POST', body: JSON.stringify(data) }, user),

  // Messaging
  getConversations: (user: User) => fetchApi<Conversation[]>('/conversations', {}, user),
  createConversation: (listingId: string, message: string, user: User) =>
    fetchApi<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ listingId, message }) }, user),
  sendMessage: (conversationId: string, text: string, user: User) =>
    fetchApi<Conversation>(`/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ text }) }, user),

  // Reports
  getReports: (user: User) => fetchApi<ListingReport[]>('/reports', {}, user),
  createReport: (listingId: string, reason: string, details: string, user: User) =>
    fetchApi<ListingReport>('/reports', { method: 'POST', body: JSON.stringify({ listingId, reason, details }) }, user),
  updateReport: (id: string, patch: Partial<ListingReport>, user: User) =>
    fetchApi<ListingReport>(`/reports/${id}`, { method: 'PUT', body: JSON.stringify(patch) }, user),

  // Admin
  getAdminStats: (user: User) => fetchApi<AdminStats>('/admin/stats', {}, user),
  getAuditLogs: (user: User) => fetchApi<AuditLog[]>('/admin/audit-logs', {}, user)
};
