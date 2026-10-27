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

export function normalizeImageUrl(url: string | undefined): string {
  if (!url) return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  if (url.startsWith('/src/assets/')) {
    return url.replace('/src/assets/', '/assets/');
  }
  return url;
}

export const API_BASE = '/api';

export async function fetchApi<T>(path: string, options: RequestInit = {}, user?: User | null): Promise<T> {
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
  if (contentType.includes('text/html')) {
    throw new Error(`API endpoint ${path} returned HTML (static server mode)`);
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
  loginOrRegister: (data: Partial<User>) =>
    fetchApi<User>('/users/login-or-register', { method: 'POST', body: JSON.stringify(data) }),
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

  // Listings with normalized images
  getListings: (params: Record<string, any> = {}, user?: User | null): Promise<Advertisement[]> => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const qs = query.toString() ? `?${query.toString()}` : '';
    return fetchApi<Advertisement[]>(`/listings${qs}`, {}, user)
      .then(items => items.map(item => ({
        ...item,
        images: Array.isArray(item.images) ? item.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
      })))
      .catch((err): Advertisement[] => {
        console.warn('API listings fetch fallback:', err?.message || err);
        const cached = localStorage.getItem('findit_cached_listings');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) {
              return parsed.map((item: Advertisement) => ({
                ...item,
                images: Array.isArray(item.images) ? item.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
              }));
            }
          } catch {}
        }
        return INITIAL_LISTINGS.map(item => ({
          ...item,
          images: Array.isArray(item.images) ? item.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
        }));
      });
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

  createListing: (data: Partial<Advertisement>, user: User) =>
    fetchApi<Advertisement>('/listings', { method: 'POST', body: JSON.stringify(data) }, user),
  updateListing: (id: string, data: Partial<Advertisement>, user: User) =>
    fetchApi<Advertisement>(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(data) }, user),
  deleteListing: (id: string, user: User) =>
    fetchApi<{ success: boolean }>(`/listings/${id}`, { method: 'DELETE' }, user),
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
