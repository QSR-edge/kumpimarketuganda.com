import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, PlatformSettings, Category, Advertisement, UserSubscriptionSummary } from '../types';
import { api, saveUserToD1 } from '../lib/api';
import {
  auth,
  googleProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  firebaseSignOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onFirebaseAuthChanged,
  ensureAuthPersistence,
  getFirebaseIdToken,
  waitForFirebaseAuthReady,
  FirebaseUser
} from '../lib/firebase';
import { detectDeviceLocationAuto } from '../lib/location';
import { INITIAL_SETTINGS, INITIAL_CATEGORIES, normalizeCategories } from '../data/initialData';
import { inferRegionFromDistrict, normalizePackagesMap } from '../lib/packages';
import { GMAIL_ONLY_ERROR, isAllowedGmailEmail } from '../lib/sanitize';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface AuthActionResult {
  success: boolean;
  needsOnboarding?: boolean;
  notRegistered?: boolean;
  alreadyExists?: boolean;
  prefillName?: string;
  prefillEmail?: string;
  error?: string;
}

export type PrivacySafetyTab = 'buyer_protection' | 'privacy' | 'terms' | 'security' | 'contact';

export interface OnboardingRegistrationInput {
  accountType: 'regular' | 'business';
  name: string;
  businessName?: string;
  ownerFullName?: string;
  phone: string;
  whatsapp?: string;
  region: string;
  district: string;
  locationDetails?: string;
  avatarUrl?: string;
  email?: string;
}

export interface SavedSearchItem {
  id: string;
  name: string;
  query: string;
  category: string;
  district: string;
  createdAt: string;
}

export interface SavedPriceAlert {
  id: string;
  listingId: string;
  listingTitle: string;
  lastSeenPrice: number;
  createdAt: string;
}

interface AppContextType {
  currentUser: User | null;
  firebaseUid: string | null;
  isFirebaseAuthReady: boolean;
  setCurrentUser: (user: User | null) => void;
  needsOnboarding: boolean;
  availableUsers: User[];
  refreshUsers: () => Promise<void>;
  refreshCurrentUser: () => Promise<User | null>;
  settings: PlatformSettings | null;
  refreshSettings: () => Promise<void>;
  categories: Category[];
  refreshCategories: () => Promise<void>;

  favorites: string[];
  toggleFavorite: (listingId: string) => void;
  isFavorite: (listingId: string) => boolean;

  savedSearches: SavedSearchItem[];
  addSavedSearch: (search: Omit<SavedSearchItem, 'id' | 'createdAt'>) => void;
  removeSavedSearch: (id: string) => void;

  savedPriceAlerts: SavedPriceAlert[];
  addPriceAlert: (listing: Pick<Advertisement, 'id' | 'title' | 'price'>) => void;
  removePriceAlert: (listingId: string) => void;
  isPriceAlertActive: (listingId: string) => boolean;
  checkPriceAlerts: (listings: Advertisement[]) => void;

  currentView: 'home' | 'recent_ads' | 'search' | 'wanted' | 'inbox' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard' | 'worker_dashboard' | 'community_guidelines' | 'privacy_policy' | 'terms';
  setCurrentView: (view: 'home' | 'recent_ads' | 'search' | 'wanted' | 'inbox' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard' | 'worker_dashboard' | 'community_guidelines' | 'privacy_policy' | 'terms') => void;
  dashboardTab: 'overview' | 'subscription' | 'subscriptionHistory' | 'listings' | 'analytics' | 'inquiries' | 'receipts' | 'profile' | 'ambassador' | 'wallet' | 'walletHistory' | 'suggestions';
  setDashboardTab: (tab: 'overview' | 'subscription' | 'subscriptionHistory' | 'listings' | 'analytics' | 'inquiries' | 'receipts' | 'profile' | 'ambassador' | 'wallet' | 'walletHistory' | 'suggestions') => void;
  openDashboardTab: (tab?: 'overview' | 'subscription' | 'subscriptionHistory' | 'listings' | 'analytics' | 'inquiries' | 'receipts' | 'profile' | 'ambassador' | 'wallet' | 'walletHistory' | 'suggestions') => void;

  selectedListingId: string | null;
  setSelectedListingId: (id: string | null) => void;

  isPostingAd: boolean;
  setIsPostingAd: (open: boolean) => void;

  isHowItWorksOpen: boolean;
  setIsHowItWorksOpen: (open: boolean) => void;

  isPricingOpen: boolean;
  setIsPricingOpen: (open: boolean) => void;

  isInstallModalOpen: boolean;
  setIsInstallModalOpen: (open: boolean) => void;

  isContactSupportOpen: boolean;
  setIsContactSupportOpen: (open: boolean) => void;
  openSupportContact: () => void;

  isPrivacySafetyOpen: boolean;
  setIsPrivacySafetyOpen: (open: boolean) => void;
  privacySafetyTab: PrivacySafetyTab;
  setPrivacySafetyTab: (tab: PrivacySafetyTab) => void;
  openPrivacySafety: (tab?: PrivacySafetyTab) => void;

  selectedPackageForPost: string;
  setSelectedPackageForPost: (packageId: string) => void;
  openPostAdWithPackage: (packageId?: string) => void;

  // Premium Subscription Package System
  userSubscription: UserSubscriptionSummary | null;
  subscriptionLoading: boolean;
  subscriptionLoadError: boolean;
  refreshUserSubscription: () => Promise<UserSubscriptionSummary | null>;
  subscriptionGateOpen: boolean;
  setSubscriptionGateOpen: (open: boolean) => void;
  subscriptionGateReason: 'unauthenticated' | 'no_subscription' | 'expired' | 'limit_reached' | 'select_plan';
  setSubscriptionGateReason: (reason: 'unauthenticated' | 'no_subscription' | 'expired' | 'limit_reached' | 'select_plan') => void;
  preselectedGatePackageId: string | null;
  setPreselectedGatePackageId: (pkgId: string | null) => void;
  openSubscriptionCheckout: (packageId?: string, mode?: 'purchase' | 'renewal' | 'upgrade') => void;
  replacingListing: Advertisement | null;
  setReplacingListing: (ad: Advertisement | null) => void;
  editingListing: Advertisement | null;
  setEditingListing: (ad: Advertisement | null) => void;
  openUploadFlow: (options?: { bypassGateToSingleAd?: boolean; preselectPackageId?: string }) => Promise<void>;

  reportListingTarget: Advertisement | null;
  setReportListingTarget: (ad: Advertisement | null) => void;

  searchState: {
    query: string;
    category: string;
    district: string;
    condition: string;
    minPrice?: number;
    maxPrice?: number;
    verifiedOnly: boolean;
    sort: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'views';
  };
  setSearchState: React.Dispatch<React.SetStateAction<AppContextType['searchState']>>;
  resetSearch: () => void;

  // Authentication & Session
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register' | 'complete_onboarding';
  setAuthModalMode: (mode: 'login' | 'register' | 'complete_onboarding') => void;
  openLoginModal: () => void;
  openRegisterModal: () => void;
  closeAuthModal: () => void;
  login: (identifier: string, password: string) => Promise<AuthActionResult>;
  register: (
    data: OnboardingRegistrationInput & {
      email: string;
      password: string;
    }
  ) => Promise<AuthActionResult>;
  completeRegistrationOnboarding: (data: OnboardingRegistrationInput) => Promise<AuthActionResult>;
  submitSellerVerification: (nationalIdUrl: string, nationalIdNumber?: string) => Promise<User>;
  updateOwnProfile: (payload: {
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
  }) => Promise<User>;
  loginWithGoogle: (preferredDistrict?: string, mode?: 'login' | 'register') => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  submitAccountAppeal: (appealMessage: string) => Promise<User>;
  logout: () => void;

  toasts: ToastMessage[];
  addToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;

  // Location & Geolocation Discovery
  userLocation: string;
  locationSource: 'gps' | 'manual' | 'default';
  isDetectingGps: boolean;
  setUserLocation: (district: string, source?: 'gps' | 'manual') => void;
  detectGpsLocation: () => Promise<string | null>;

  refreshDataCounter: number;
  triggerDataRefresh: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const INITIAL_SEARCH_STATE: AppContextType['searchState'] = {
  query: '',
  category: '',
  district: 'all',
  condition: 'all',
  minPrice: undefined,
  maxPrice: undefined,
  verifiedOnly: false,
  sort: 'relevance'
};

const ADMIN_EMAIL = 'saviorquest3@gmail.com';
const AUTH_USER_KEY = 'findit_auth_user';
const AUTH_TOKEN_KEY = 'findit_auth_token';
const AUTH_COOKIE_KEY = 'kmu_auth_user';
const EXPLICIT_LOGOUT_KEY = 'findit_explicit_logout';
const LEGACY_DEMO_IDS = new Set([
  'user_seller_tech',
  'user_seller_agri',
  'user_buyer_sarah',
  'user_admin',
  'usr_guest'
]);

function normalizeSessionUser(parsed: any): User | null {
  if (!parsed || typeof parsed !== 'object' || !parsed.id) return null;
  if (LEGACY_DEMO_IDS.has(parsed.id)) return null;
  if (!isAllowedGmailEmail(parsed.email)) return null;
  const user: User = { ...parsed };
  const legacyReg = (parsed as any).registrationDetails;
  if ((!user.phone || !String(user.phone).trim()) && typeof user.whatsapp === 'string' && user.whatsapp.trim()) {
    user.phone = user.whatsapp.trim();
  }
  if ((!user.phone || !String(user.phone).trim()) && typeof legacyReg?.phone === 'string' && legacyReg.phone.trim()) {
    user.phone = legacyReg.phone.trim();
  }
  if ((!user.district || !String(user.district).trim()) && typeof legacyReg?.district === 'string' && legacyReg.district.trim()) {
    user.district = legacyReg.district.trim();
  }
  const hasCompleteDetails = Boolean(
    user.phone &&
    String(user.phone).trim() &&
    user.district &&
    String(user.district).trim() &&
    user.accountStatus !== 'pending_onboarding'
  );
  user.onboardingCompleted = Boolean(
    user.onboardingCompleted === true ||
    Number(user.onboardingCompleted as unknown as number) === 1 ||
    hasCompleteDetails
  );
  if (user.email?.toLowerCase().trim() === ADMIN_EMAIL) {
    user.role = 'admin';
    user.onboardingCompleted = true;
    user.isVerified = true;
    user.accountStatus = 'active';
    user.verificationStatus = 'approved';
  }
  return user;
}

const GOOGLE_REDIRECT_PENDING_KEY = 'kmu_google_redirect_pending';
const GOOGLE_REDIRECT_TTL_MS = 10 * 60 * 1000;

interface PendingGoogleRedirectInfo {
  district?: string;
  mode?: 'login' | 'register' | string;
  ts?: number;
}

function writePendingGoogleRedirect(info: PendingGoogleRedirectInfo): boolean {
  const payload = JSON.stringify({ ...info, ts: Date.now() });
  let wrote = false;
  try {
    sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
    wrote = true;
  } catch {}
  try {
    localStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
    wrote = true;
  } catch {}
  return wrote;
}

function readPendingGoogleRedirect(): PendingGoogleRedirectInfo | null {
  const tryParse = (raw: string | null): PendingGoogleRedirectInfo | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as PendingGoogleRedirectInfo;
      if (parsed && typeof parsed.ts === 'number' && Date.now() - parsed.ts < GOOGLE_REDIRECT_TTL_MS) {
        return parsed;
      }
    } catch {}
    return null;
  };

  try {
    const fromSession = tryParse(sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY));
    if (fromSession) return fromSession;
  } catch {}
  try {
    const fromLocal = tryParse(localStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY));
    if (fromLocal) return fromLocal;
  } catch {}
  return null;
}

function clearPendingGoogleRedirect(): void {
  try {
    sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {}
  try {
    localStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {}
}

function isCompleteVerifiedProfile(u: User | null | undefined, isAdminEmail = false): boolean {
  if (!u || !u.id) return false;
  if (u.role === 'admin' || isAdminEmail) return true;
  if (u.accountStatus === 'pending_onboarding') return false;
  return Boolean(
    u.onboardingCompleted === true ||
    (u.phone && String(u.phone).trim() && u.district && String(u.district).trim())
  );
}

function buildAdminBootstrap(fbUser: FirebaseUser, fallbackDistrict: string): User {
  const emailLower = (fbUser.email || ADMIN_EMAIL).trim().toLowerCase();
  return {
    id: fbUser.uid,
    email: emailLower,
    name: fbUser.displayName?.trim() || 'Admin',
    ownerFullName: fbUser.displayName?.trim() || 'Admin',
    role: 'admin',
    accountType: 'business',
    phone: fbUser.phoneNumber || '',
    whatsapp: '',
    district: fallbackDistrict || 'Kampala Capital City',
    businessName: 'Kumpi Market Uganda Administration',
    isVerified: true,
    joinedDate: new Date().toISOString().split('T')[0],
    avatarUrl: fbUser.photoURL || '',
    onboardingCompleted: true,
    accountStatus: 'active',
    verificationStatus: 'approved',
    permissions: { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true }
  };
}

function buildPendingOnboardingUser(fbUser: FirebaseUser, fallbackDistrict: string): User {
  const emailLower = (fbUser.email || '').trim().toLowerCase();
  const fallbackName = fbUser.displayName?.trim() || emailLower.split('@')[0] || 'User';
  return {
    id: fbUser.uid,
    email: emailLower,
    name: fallbackName,
    role: 'buyer',
    phone: fbUser.phoneNumber || '',
    whatsapp: '',
    district: fallbackDistrict || 'Kampala Capital City',
    isVerified: false,
    joinedDate: new Date().toISOString().split('T')[0],
    avatarUrl: fbUser.photoURL || '',
    onboardingCompleted: false,
    accountStatus: 'pending_onboarding',
    verificationStatus: 'unsubmitted',
    permissions: { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true }
  };
}

function readAuthCookie(): User | null {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const prefix = `${AUTH_COOKIE_KEY}=`;
    const part = document.cookie
      .split('; ')
      .find(row => row.startsWith(prefix));
    if (!part) return null;
    const raw = decodeURIComponent(part.slice(prefix.length));
    return normalizeSessionUser(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeAuthCookie(user: User) {
  try {
    if (typeof document === 'undefined') return;
    const compact: User = {
      id: user.id,
      email: user.email || '',
      name: user.name || 'User',
      ownerFullName: user.ownerFullName,
      role: user.email?.toLowerCase().trim() === ADMIN_EMAIL ? 'admin' : user.role,
      accountType: user.accountType,
      phone: user.phone || '',
      whatsapp: user.whatsapp || '',
      region: user.region || inferRegionFromDistrict(user.district),
      district: user.district || 'Kampala Capital City',
      businessName: user.businessName,
      isVerified: Boolean(user.isVerified),
      joinedDate: user.joinedDate || new Date().toISOString().split('T')[0],
      avatarUrl: user.avatarUrl && user.avatarUrl.length < 400 ? user.avatarUrl : '',
      onboardingCompleted: Boolean(user.onboardingCompleted),
      accountStatus: user.accountStatus,
      verificationStatus: user.verificationStatus,
      canAppeal: user.canAppeal,
      appealStatus: user.appealStatus,
      permissions: user.permissions
    };
    const encoded = encodeURIComponent(JSON.stringify(compact));
    if (encoded.length < 3800) {
      const secureFlag = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${AUTH_COOKIE_KEY}=${encoded}; path=/; max-age=31536000; SameSite=Lax${secureFlag}`;
    }
  } catch {}
}

function clearAuthCookie() {
  try {
    if (typeof document === 'undefined') return;
    document.cookie = `${AUTH_COOKIE_KEY}=; path=/; max-age=0; SameSite=Lax`;
  } catch {}
}

function isExplicitlyLoggedOut(): boolean {
  try {
    return localStorage.getItem(EXPLICIT_LOGOUT_KEY) === '1';
  } catch {
    return false;
  }
}

function readPersistentSession(): User | null {
  if (isExplicitlyLoggedOut()) return null;
  try {
    const stored = localStorage.getItem(AUTH_USER_KEY);
    if (stored) {
      const parsed = normalizeSessionUser(JSON.parse(stored));
      if (parsed) return parsed;
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {}

  const cookieUser = readAuthCookie();
  if (cookieUser) {
    try {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(cookieUser));
      localStorage.setItem(AUTH_TOKEN_KEY, cookieUser.id);
    } catch {}
    return cookieUser;
  }
  return null;
}

function writePersistentSession(user: User, token?: string) {
  const normalized = normalizeSessionUser(user) || user;
  try {
    localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(normalized));
    localStorage.setItem(AUTH_TOKEN_KEY, token || normalized.id);
  } catch {}
  writeAuthCookie(normalized);
}

function clearPersistentSession(explicitLogout = false) {
  try {
    if (explicitLogout) {
      localStorage.setItem(EXPLICIT_LOGOUT_KEY, '1');
    }
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {}
  clearAuthCookie();
}

function loadUserFavorites(userId?: string): string[] {
  if (!userId) return [];
  try {
    const stored = localStorage.getItem(`findit_favs_${userId}`);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function loadUserSavedSearches(userId?: string): SavedSearchItem[] {
  if (!userId) return [];
  try {
    const stored = localStorage.getItem(`findit_searches_${userId}`);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function loadUserPriceAlerts(userId?: string): SavedPriceAlert[] {
  if (!userId) return [];
  try {
    const stored = localStorage.getItem(`kmu_price_alerts_${userId}`);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((item: any) => item && item.listingId && Number(item.lastSeenPrice) > 0) : [];
  } catch {
    return [];
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isVerifyingAuthRef = useRef<boolean>(false);
  const authVerificationDepthRef = useRef<number>(0);
  const beginAuthVerification = () => {
    authVerificationDepthRef.current += 1;
    isVerifyingAuthRef.current = true;
  };
  const endAuthVerification = () => {
    authVerificationDepthRef.current = Math.max(0, authVerificationDepthRef.current - 1);
    isVerifyingAuthRef.current = authVerificationDepthRef.current > 0;
  };
  const isRefreshingUserRef = useRef<boolean>(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(() => auth.currentUser?.uid || null);
  const [isFirebaseAuthReady, setIsFirebaseAuthReady] = useState<boolean>(() => Boolean(auth.currentUser));
  const [currentUser, setCurrentUser] = useState<User | null>(() => readPersistentSession());
  const currentUserRef = useRef<User | null>(currentUser);
  currentUserRef.current = currentUser;

  const needsOnboarding = Boolean(
    currentUser &&
      currentUser.email?.toLowerCase().trim() !== ADMIN_EMAIL &&
      currentUser.role !== 'admin' &&
      (!currentUser.onboardingCompleted || !currentUser.phone?.trim() || !currentUser.district?.trim())
  );

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'complete_onboarding'>('login');

  const openLoginModal = () => {
    setAuthModalMode(needsOnboarding ? 'complete_onboarding' : 'login');
    setIsAuthModalOpen(true);
  };

  const openRegisterModal = () => {
    setAuthModalMode(needsOnboarding ? 'complete_onboarding' : 'register');
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(() => {
    try {
      const stored = localStorage.getItem('findit_settings');
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          ...INITIAL_SETTINGS,
          ...parsed,
          packages: normalizePackagesMap(parsed?.packages, parsed)
        };
      }
      return INITIAL_SETTINGS;
    } catch {
      return INITIAL_SETTINGS;
    }
  });
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [favorites, setFavorites] = useState<string[]>(() => loadUserFavorites(readPersistentSession()?.id));
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>(() =>
    loadUserSavedSearches(readPersistentSession()?.id)
  );
  const [savedPriceAlerts, setSavedPriceAlerts] = useState<SavedPriceAlert[]>(() =>
    loadUserPriceAlerts(readPersistentSession()?.id)
  );

  useEffect(() => {
    if (currentUser?.id) {
      setFavorites(loadUserFavorites(currentUser.id));
      setSavedSearches(loadUserSavedSearches(currentUser.id));
      setSavedPriceAlerts(loadUserPriceAlerts(currentUser.id));
    } else {
      setFavorites([]);
      setSavedSearches([]);
      setSavedPriceAlerts([]);
    }
  }, [currentUser?.id]);

  const [currentView, setCurrentView] = useState<
    'home' | 'recent_ads' | 'search' | 'wanted' | 'inbox' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard' | 'worker_dashboard' | 'community_guidelines' | 'privacy_policy' | 'terms'
  >('home');
  const [dashboardTab, setDashboardTab] = useState<'overview' | 'subscription' | 'subscriptionHistory' | 'listings' | 'analytics' | 'inquiries' | 'receipts' | 'profile' | 'ambassador' | 'wallet' | 'walletHistory' | 'suggestions'>('overview');
  const openDashboardTab = (tab: 'overview' | 'subscription' | 'subscriptionHistory' | 'listings' | 'analytics' | 'inquiries' | 'receipts' | 'profile' | 'ambassador' | 'wallet' | 'walletHistory' = 'overview') => {
    setDashboardTab(tab);
    setCurrentView('my_dashboard');
  };
  const [selectedListingId, setSelectedListingId] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const productMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/);
        if (productMatch) return decodeURIComponent(productMatch[1]);
        const params = new URLSearchParams(window.location.search);
        return params.get('ad') || null;
      }
    } catch {}
    return null;
  });

  const [isPostingAd, setIsPostingAdRaw] = useState<boolean>(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState<boolean>(false);
  const [isPricingOpen, setIsPricingOpen] = useState<boolean>(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [isContactSupportOpen, setIsContactSupportOpen] = useState<boolean>(false);
  const [isPrivacySafetyOpen, setIsPrivacySafetyOpen] = useState<boolean>(false);
  const [privacySafetyTab, setPrivacySafetyTab] = useState<PrivacySafetyTab>('privacy');

  const openSupportContact = () => {
    try {
      navigator.clipboard.writeText('support@kumpimarketuganda.com');
      addToast('Copied support@kumpimarketuganda.com to clipboard!', 'success');
    } catch {}
    setIsContactSupportOpen(true);
  };

  const openPrivacySafety = (tab: PrivacySafetyTab = 'privacy') => {
    setPrivacySafetyTab(tab);
    setIsPrivacySafetyOpen(true);
  };

  const [selectedPackageForPost, setSelectedPackageForPost] = useState<string>('standard');

  // Premium Subscription Package State
  const [userSubscription, setUserSubscription] = useState<UserSubscriptionSummary | null>(null);
  const userSubscriptionRef = useRef<UserSubscriptionSummary | null>(null);
  const subscriptionRefreshInFlightRef = useRef<Promise<UserSubscriptionSummary | null> | null>(null);
  userSubscriptionRef.current = userSubscription;
  const [subscriptionLoading, setSubscriptionLoading] = useState<boolean>(false);
  const [subscriptionLoadError, setSubscriptionLoadError] = useState<boolean>(false);
  const subscriptionLoadErrorRef = useRef<boolean>(false);
  subscriptionLoadErrorRef.current = subscriptionLoadError;
  const [subscriptionGateOpen, setSubscriptionGateOpen] = useState<boolean>(false);
  const [subscriptionGateReason, setSubscriptionGateReason] = useState<
    'unauthenticated' | 'no_subscription' | 'expired' | 'limit_reached' | 'select_plan'
  >('no_subscription');
  const [preselectedGatePackageId, setPreselectedGatePackageId] = useState<string | null>(null);
  const [replacingListing, setReplacingListing] = useState<Advertisement | null>(null);
  const [editingListing, setEditingListing] = useState<Advertisement | null>(null);
  const expiryWarnedRef = useRef<string | null>(null);

  const readConfirmedCachedSubscription = (uid?: string | null, email?: string | null): UserSubscriptionSummary | null => {
    if (typeof window === 'undefined') return null;
    const keys: string[] = [];
    if (uid) keys.push(`kmu_subscription_status_${encodeURIComponent(uid)}`);
    if (email) keys.push(`kmu_subscription_email_${encodeURIComponent(email.trim().toLowerCase())}`);
    for (const key of keys) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as UserSubscriptionSummary | null;
        if (parsed && typeof parsed === 'object' && parsed.hasSubscription === true && parsed.subscription) {
          return parsed;
        }
      } catch {}
    }
    return null;
  };

  const refreshUserSubscription = (): Promise<UserSubscriptionSummary | null> => {
    const active = currentUserRef.current;
    if (!active?.id) {
      userSubscriptionRef.current = null;
      setUserSubscription(null);
      subscriptionLoadErrorRef.current = false;
      setSubscriptionLoadError(false);
      return Promise.resolve(null);
    }
    // Share one in-flight request across screens/events so weak mobile networks
    // are not flooded by duplicate subscription checks.
    if (subscriptionRefreshInFlightRef.current) return subscriptionRefreshInFlightRef.current;

    // Hydrate the last confirmed package immediately from this user's local cache
    // so Wi-Fi/MTN transitions never blank out a confirmed active package.
    const confirmedCached = readConfirmedCachedSubscription(active.id, active.email);
    if (confirmedCached && !userSubscriptionRef.current?.hasSubscription) {
      userSubscriptionRef.current = confirmedCached;
      setUserSubscription(confirmedCached);
    }

    const request = (async (): Promise<UserSubscriptionSummary | null> => {
      const hasKnownSub = Boolean(userSubscriptionRef.current?.hasSubscription || confirmedCached?.hasSubscription);
      setSubscriptionLoading(!hasKnownSub);
      try {
        const summary = await api.fetchUserSubscription(active);
        if (currentUserRef.current?.id === active.id) {
          userSubscriptionRef.current = summary;
          setUserSubscription(summary);
          subscriptionLoadErrorRef.current = false;
          setSubscriptionLoadError(false);
        }
        if (
          summary?.isActive &&
          summary.isExpiringSoon &&
          summary.subscription?.id &&
          expiryWarnedRef.current !== summary.subscription.id
        ) {
          expiryWarnedRef.current = summary.subscription.id;
          addToast(
            `Your ${summary.subscription.packageName} subscription expires in ${summary.remainingDays} day(s). Renew from My Subscription to keep posting.`,
            'info'
          );
        }
        return summary;
      } catch (err: any) {
        const fallback =
          (userSubscriptionRef.current?.hasSubscription ? userSubscriptionRef.current : null) ||
          (err?.fallbackSummary?.hasSubscription ? (err.fallbackSummary as UserSubscriptionSummary) : null) ||
          confirmedCached;
        if (fallback && currentUserRef.current?.id === active.id) {
          userSubscriptionRef.current = fallback;
          setUserSubscription(fallback);
        }
        subscriptionLoadErrorRef.current = true;
        setSubscriptionLoadError(true);
        return fallback || null;
      } finally {
        setSubscriptionLoading(false);
      }
    })();
    subscriptionRefreshInFlightRef.current = request;
    void request.finally(() => {
      if (subscriptionRefreshInFlightRef.current === request) {
        subscriptionRefreshInFlightRef.current = null;
      }
    });
    return request;
  };

  const openSubscriptionCheckout = (
    packageId?: string,
    mode: 'purchase' | 'renewal' | 'upgrade' = 'purchase'
  ) => {
    const u = currentUserRef.current;
    if (u && u.role !== 'admin') {
      if (u.accountStatus === 'banned' || u.accountStatus === 'suspended') {
        addToast('Your account is currently restricted. Submit an appeal if eligible.', 'error');
        return;
      }
      if (u.permissions?.canPostAds === false) {
        addToast('Posting advertisements is restricted on your account.', 'error');
        return;
      }
    }
    if (!u?.id) {
      setSubscriptionGateReason('unauthenticated');
      setPreselectedGatePackageId(packageId || null);
      setSubscriptionGateOpen(true);
      return;
    }
    setPreselectedGatePackageId(packageId || null);
    setSubscriptionGateReason(
      mode === 'renewal' ? 'expired' : 'select_plan'
    );
    setIsPricingOpen(false);
    setSubscriptionGateOpen(true);
  };

  const openUploadFlow = async (options?: {
    bypassGateToSingleAd?: boolean;
    preselectPackageId?: string;
  }) => {
    const u = currentUserRef.current;
    if (u && u.role !== 'admin') {
      if (u.accountStatus === 'banned' || u.accountStatus === 'suspended') {
        addToast('Your account is currently restricted. Submit an appeal if eligible.', 'error');
        return;
      }
      if (u.permissions?.canPostAds === false) {
        addToast('Posting advertisements is restricted on your account. You can submit an appeal from your dashboard.', 'error');
        return;
      }
    }

    if (!u?.id) {
      setReplacingListing(null);
      setEditingListing(null);
      setPreselectedGatePackageId(options?.preselectPackageId || null);
      setSubscriptionGateReason('unauthenticated');
      setSubscriptionGateOpen(true);
      return;
    }

    if (
      u.role !== 'admin' &&
      (!u.onboardingCompleted || !u.phone?.trim() || !u.district?.trim())
    ) {
      addToast('Complete your account profile details before uploading products.', 'info');
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
      return;
    }

    if (options?.bypassGateToSingleAd) {
      setReplacingListing(null);
      setEditingListing(null);
      setSelectedPackageForPost(options.preselectPackageId || 'standard');
      setIsPricingOpen(false);
      setSubscriptionGateOpen(false);
      setIsPostingAdRaw(true);
      return;
    }

    const summary = (await refreshUserSubscription()) || userSubscriptionRef.current;

    if (summary?.isActive && summary.subscription) {
      if (summary.availableSlots > 0) {
        setReplacingListing(null);
        setEditingListing(null);
        setSelectedPackageForPost(options?.preselectPackageId || summary.subscription.packageId);
        setIsPricingOpen(false);
        setSubscriptionGateOpen(false);
        setIsPostingAdRaw(true);
        return;
      }
      // Active subscription but all slots used
      setPreselectedGatePackageId(null);
      setSubscriptionGateReason('limit_reached');
      setIsPricingOpen(false);
      setSubscriptionGateOpen(true);
      return;
    }

    if (summary?.isExpired) {
      setPreselectedGatePackageId(summary.subscription?.packageId || null);
      setSubscriptionGateReason('expired');
      setIsPricingOpen(false);
      setSubscriptionGateOpen(true);
      return;
    }

    if (!summary && subscriptionLoadErrorRef.current) {
      addToast(
        'Could not verify your subscription status on this connection. Please check mobile data or Wi-Fi and try again.',
        'error'
      );
      return;
    }

    // Only show "no_subscription" after server explicitly confirmed no package exists
    setPreselectedGatePackageId(options?.preselectPackageId || null);
    setSubscriptionGateReason('no_subscription');
    setIsPricingOpen(false);
    setSubscriptionGateOpen(true);
  };

  const setIsPostingAd = (open: boolean) => {
    if (open) {
      const u = currentUserRef.current;
      if (u && u.role !== 'admin') {
        if (u.accountStatus === 'banned' || u.accountStatus === 'suspended') {
          addToast('Your account is currently restricted. Submit an appeal if eligible.', 'error');
          return;
        }
        if (u.permissions?.canPostAds === false) {
          addToast('Posting advertisements is restricted on your account. You can submit an appeal from your dashboard.', 'error');
          return;
        }
      }
    } else {
      setReplacingListing(null);
      setEditingListing(null);
    }
    setIsPostingAdRaw(open);
  };

  const openPostAdWithPackage = (packageId: string = 'standard') => {
    const u = currentUserRef.current;
    if (u && u.role !== 'admin') {
      if (u.accountStatus === 'banned' || u.accountStatus === 'suspended') {
        addToast('Your account is currently restricted. Submit an appeal if eligible.', 'error');
        return;
      }
      if (u.permissions?.canPostAds === false) {
        addToast('Posting advertisements is restricted on your account. You can submit an appeal from your dashboard.', 'error');
        return;
      }
    }
    setReplacingListing(null);
    setEditingListing(null);
    setSelectedPackageForPost(packageId);
    setIsPricingOpen(false);
    setSubscriptionGateOpen(false);
    setIsPostingAdRaw(true);
  };
  const [reportListingTarget, setReportListingTarget] = useState<Advertisement | null>(null);

  const [searchState, setSearchState] = useState(INITIAL_SEARCH_STATE);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [refreshDataCounter, setRefreshDataCounter] = useState(0);

  const triggerDataRefresh = () => setRefreshDataCounter(c => c + 1);

  const addToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random()}`;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Location & Geolocation state
  const [userLocation, setUserLocationState] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('findit_user_location');
      if (stored) return stored;
    } catch {}
    return currentUser?.district || 'Kampala Capital City';
  });
  const userLocationRef = useRef<string>(userLocation);
  userLocationRef.current = userLocation;

  const [locationSource, setLocationSource] = useState<'gps' | 'manual' | 'default'>(() => {
    try {
      const stored = localStorage.getItem('findit_location_source');
      if (stored === 'gps' || stored === 'manual') return stored;
    } catch {}
    return 'default';
  });

  const [isDetectingGps, setIsDetectingGps] = useState<boolean>(false);

  const setUserLocation = (district: string, source: 'gps' | 'manual' = 'manual') => {
    setUserLocationState(district);
    setLocationSource(source);
    try {
      localStorage.setItem('findit_user_location', district);
      localStorage.setItem('findit_location_source', source);
    } catch {}
  };

  const detectGpsLocation = async (): Promise<string | null> => {
    setIsDetectingGps(true);
    try {
      const result = await detectDeviceLocationAuto();
      setUserLocation(result.district, 'gps');
      addToast(
        result.source === 'gps'
          ? `Device GPS Active: ${result.district}`
          : `Device Location Detected: ${result.district}`,
        'success'
      );
      return result.district;
    } catch {
      return null;
    } finally {
      setIsDetectingGps(false);
    }
  };

  useEffect(() => {
    if (locationSource === 'default') {
      detectDeviceLocationAuto()
        .then(res => {
          if (res?.district) {
            setUserLocation(res.district, 'gps');
          }
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (currentUser?.district && locationSource === 'default') {
      setUserLocation(currentUser.district, 'gps');
    }
  }, [currentUser?.district]);

  const toggleFavorite = (listingId: string) => {
    if (!currentUser?.id) {
      addToast('Sign in to save listings.', 'info');
      openLoginModal();
      return;
    }
    setFavorites(prev => {
      let next: string[];
      if (prev.includes(listingId)) {
        next = prev.filter(id => id !== listingId);
        addToast('Removed from saved items', 'info');
      } else {
        next = [...prev, listingId];
        addToast('Listing saved', 'success');
        api.trackContact(listingId, 'favorite').catch(() => {});
      }
      try {
        localStorage.setItem(`findit_favs_${currentUser.id}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const isFavorite = (listingId: string) => favorites.includes(listingId);

  const addSavedSearch = (search: Omit<SavedSearchItem, 'id' | 'createdAt'>) => {
    if (!currentUser?.id) {
      addToast('Sign in to save searches.', 'info');
      openLoginModal();
      return;
    }
    const item: SavedSearchItem = {
      ...search,
      id: `ss_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const next = [item, ...savedSearches];
    setSavedSearches(next);
    try {
      localStorage.setItem(`findit_searches_${currentUser.id}`, JSON.stringify(next));
    } catch {}
    addToast('Search alert saved.', 'success');
  };

  const removeSavedSearch = (id: string) => {
    const next = savedSearches.filter(s => s.id !== id);
    setSavedSearches(next);
    if (currentUser?.id) {
      try {
        localStorage.setItem(`findit_searches_${currentUser.id}`, JSON.stringify(next));
      } catch {}
    }
    addToast('Saved search removed', 'info');
  };

  const addPriceAlert = (listing: Pick<Advertisement, 'id' | 'title' | 'price'>) => {
    if (!currentUser?.id) {
      addToast('Sign in to receive price alerts.', 'info');
      openLoginModal();
      return;
    }
    const price = Number(listing.price);
    if (!listing.id || !Number.isFinite(price) || price <= 0) {
      addToast('A listed price is required to set a price alert.', 'info');
      return;
    }
    setSavedPriceAlerts((previous) => {
      if (previous.some((item) => item.listingId === listing.id)) return previous;
      const next = [{ id: `pa_${Date.now()}`, listingId: listing.id, listingTitle: listing.title || 'Saved listing', lastSeenPrice: price, createdAt: new Date().toISOString() }, ...previous];
      try { localStorage.setItem(`kmu_price_alerts_${currentUser.id}`, JSON.stringify(next)); } catch {}
      return next;
    });
    addToast('Price alert saved. We will check for price changes when you return to Kumpi.', 'success');
  };

  const removePriceAlert = (listingId: string) => {
    const next = savedPriceAlerts.filter((item) => item.listingId !== listingId);
    setSavedPriceAlerts(next);
    if (currentUser?.id) {
      try { localStorage.setItem(`kmu_price_alerts_${currentUser.id}`, JSON.stringify(next)); } catch {}
    }
  };

  const isPriceAlertActive = (listingId: string) => savedPriceAlerts.some((item) => item.listingId === listingId);

  const checkPriceAlerts = (listingsToCheck: Advertisement[]) => {
    if (!currentUser?.id || !Array.isArray(listingsToCheck) || !savedPriceAlerts.length) return;
    let changed = false;
    const next = savedPriceAlerts.map((alert) => {
      const current = listingsToCheck.find((item) => item.id === alert.listingId);
      const currentPrice = Number(current?.price);
      if (!current || !Number.isFinite(currentPrice) || currentPrice <= 0 || currentPrice === alert.lastSeenPrice) return alert;
      changed = true;
      if (currentPrice < alert.lastSeenPrice) {
        addToast(`Price dropped for "${current.title || alert.listingTitle}" to UGX ${currentPrice.toLocaleString()}.`, 'success');
      }
      return { ...alert, listingTitle: current.title || alert.listingTitle, lastSeenPrice: currentPrice };
    });
    if (changed) {
      setSavedPriceAlerts(next);
      try { localStorage.setItem(`kmu_price_alerts_${currentUser.id}`, JSON.stringify(next)); } catch {}
    }
  };

  const resetSearch = () => {
    setSearchState(INITIAL_SEARCH_STATE);
  };

  const applyUserWithEnforcementToasts = (nextRaw: User): User => {
    const next = normalizeSessionUser(nextRaw) || nextRaw;
    const prev = currentUserRef.current;

    if (prev && prev.id === next.id && next.role !== 'admin') {
      const statusChanged = prev.accountStatus !== next.accountStatus;

      if (statusChanged) {
        if (next.accountStatus === 'banned') {
          addToast('Your account has been banned by administration.', 'error');
        } else if (next.accountStatus === 'suspended') {
          addToast('Your account has been suspended by administration.', 'error');
        } else if (
          next.accountStatus === 'active' &&
          (prev.accountStatus === 'banned' || prev.accountStatus === 'suspended')
        ) {
          addToast('Your account has been restored! You now have access again.', 'success');
        }
        try {
          localStorage.removeItem('findit_cached_listings');
        } catch {}
        triggerDataRefresh();
      }

      if (prev.appealStatus !== next.appealStatus) {
        if (next.appealStatus === 'approved') {
          addToast('Your appeal was approved and your account access has been restored.', 'success');
        } else if (next.appealStatus === 'rejected') {
          addToast('Your appeal was reviewed and declined by administration.', 'error');
        }
      }

      const featureLabels: Array<[keyof NonNullable<User['permissions']>, string]> = [
        ['canPostAds', 'post/edit/boost ads'],
        ['canMessage', 'send messages'],
        ['canPostWanted', 'post wanted requests'],
        ['canContactSellers', 'call or WhatsApp sellers'],
      ];
      const newlyBlocked: string[] = [];
      const newlyRestored: string[] = [];
      for (const [permKey, label] of featureLabels) {
        const wasAllowed = prev.permissions?.[permKey] !== false;
        const isAllowed = next.permissions?.[permKey] !== false;
        if (wasAllowed && !isAllowed) newlyBlocked.push(label);
        if (!wasAllowed && isAllowed) newlyRestored.push(label);
      }
      if (newlyBlocked.length > 0 && next.accountStatus === 'active') {
        addToast(`Restricted by Admin: You can no longer ${newlyBlocked.join(', ')}.`, 'error');
      }
      if (newlyRestored.length > 0 && next.accountStatus === 'active') {
        addToast(`Access Restored: You can now ${newlyRestored.join(', ')} again.`, 'success');
      }
    }

    if (
      next.role !== 'admin' &&
      (next.accountStatus === 'banned' ||
        next.accountStatus === 'suspended' ||
        next.permissions?.canPostAds === false)
    ) {
      setIsPostingAdRaw(false);
    }

    setCurrentUser(next);
    writePersistentSession(next, next.id);
    return next;
  };

  const refreshCurrentUser = async (): Promise<User | null> => {
    if (isRefreshingUserRef.current) return currentUserRef.current;
    isRefreshingUserRef.current = true;
    try {
      const token = await getFirebaseIdToken();
      if (!token) return currentUserRef.current;
      const profile = await api.getMyProfile().catch(() => null);
      if (profile && profile.id) {
        return applyUserWithEnforcementToasts(profile);
      }
      return currentUserRef.current;
    } finally {
      isRefreshingUserRef.current = false;
    }
  };

  const login = async (identifier: string, password: string): Promise<AuthActionResult> => {
    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier.includes('@')) {
      const msg = 'Please sign in using your registered @gmail.com email address and password, or Continue with Google.';
      addToast(msg, 'error');
      return { success: false, error: msg };
    }

    const emailLower = cleanIdentifier.toLowerCase();
    if (!isAllowedGmailEmail(emailLower)) {
      addToast(GMAIL_ONLY_ERROR, 'error');
      return { success: false, error: GMAIL_ONLY_ERROR };
    }
    const isAdminEmail = emailLower === ADMIN_EMAIL;

    beginAuthVerification();
    try {
      await ensureAuthPersistence();
      const userCredential = await signInWithEmailAndPassword(auth, emailLower, password);
      const fbUser = userCredential.user;
      if (!isAllowedGmailEmail(fbUser.email || emailLower)) {
        clearPersistentSession(true);
        setCurrentUser(null);
        await firebaseSignOut(auth).catch(() => {});
        addToast(GMAIL_ONLY_ERROR, 'error');
        return { success: false, error: GMAIL_ONLY_ERROR };
      }

      setFirebaseUid(fbUser.uid);
      setIsFirebaseAuthReady(true);
      await fbUser.getIdToken(true).catch(() => null);

      // A valid Firebase sign-in must not fail because one profile request
      // was delayed or dropped on mobile data. Reuse the shared bounded retry.
      let { profile, error: profileFetchError } = await fetchAuthoritativeProfile(fbUser);
      if (!profile && !profileFetchError && isAdminEmail) {
        profile = buildAdminBootstrap(fbUser, userLocation);
        await saveUserToD1(profile).catch(() => {});
      }

      const normalizedProfile = profile ? (normalizeSessionUser(profile) || profile) : null;
      if (normalizedProfile && isCompleteVerifiedProfile(normalizedProfile, isAdminEmail)) {
        setCurrentUser(normalizedProfile);
        writePersistentSession(normalizedProfile, fbUser.uid);
        setIsAuthModalOpen(false);
        addToast(`Welcome back, ${normalizedProfile.name}! Your account has been restored.`, 'success');
        triggerDataRefresh();
        if (normalizedProfile.role === 'admin') {
          void refreshUsers();
        }
        return { success: true, needsOnboarding: false };
      }

      if (profileFetchError) {
        const status = Number(profileFetchError?.status || 0);
        const isHardAuthReject = status === 401 || status === 403;
        if (!isHardAuthReject) {
          const persisted = readPersistentSession();
          const persistedMatches =
            persisted &&
            isCompleteVerifiedProfile(persisted, isAdminEmail) &&
            (persisted.id === fbUser.uid || (emailLower && persisted.email?.toLowerCase().trim() === emailLower));
          if (persistedMatches && persisted) {
            setCurrentUser(persisted);
            writePersistentSession(persisted, fbUser.uid);
            setIsAuthModalOpen(false);
            triggerDataRefresh();
            return { success: true, needsOnboarding: false };
          }
        }
        if (isHardAuthReject) {
          clearPersistentSession(false);
          setCurrentUser(null);
          await firebaseSignOut(auth).catch(() => {});
        }
        const errMsg =
          profileFetchError?.message ||
          'Sign-in could not be verified with the account server. Please try again.';
        addToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }

      // Firebase credentials verified, but required registration profile details are incomplete
      const pendingUser = normalizedProfile || buildPendingOnboardingUser(fbUser, userLocation);
      setCurrentUser(pendingUser);
      writePersistentSession(pendingUser, fbUser.uid);
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
      addToast('Signed in! Please complete your required profile details to activate your account.', 'info');
      return {
        success: true,
        needsOnboarding: true,
        prefillName: pendingUser.name,
        prefillEmail: pendingUser.email
      };
    } catch (fbErr: any) {
      if (fbErr?.code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        const msg = `Login is not yet authorized on ${host}. Please check Firebase Authorized Domains.`;
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (fbErr?.code === 'auth/too-many-requests') {
        const msg = 'Too many login attempts. Please wait a moment and try again.';
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (fbErr?.code === 'auth/network-request-failed') {
        const msg = 'Network error. Please check your internet connection and try again.';
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (fbErr?.code === 'auth/wrong-password' || fbErr?.code === 'auth/invalid-credential' || fbErr?.code === 'auth/user-not-found') {
        const msg =
          'Incorrect email or password. If you registered with Google, tap "Continue with Google" above (or use "Forgot password?" to set a password for this Gmail).';
        addToast(msg, 'error');
        return { success: false, prefillEmail: emailLower, error: msg };
      }
      const msg = fbErr?.message || 'Sign in failed. Please check your credentials.';
      addToast(msg, 'error');
      return { success: false, error: msg };
    } finally {
      endAuthVerification();
    }
  };

  const completeRegistrationOnboarding = async (
    data: OnboardingRegistrationInput
  ): Promise<AuthActionResult> => {
    const activeEmail = (auth.currentUser?.email || data.email || currentUserRef.current?.email || '').trim().toLowerCase();
    if (!isAllowedGmailEmail(activeEmail)) {
      clearPersistentSession(true);
      setCurrentUser(null);
      await firebaseSignOut(auth).catch(() => {});
      addToast(GMAIL_ONLY_ERROR, 'error');
      return { success: false, error: GMAIL_ONLY_ERROR };
    }
    beginAuthVerification();
    try {
      let finalAvatar = data.avatarUrl || '';
      if (finalAvatar && finalAvatar.startsWith('data:')) {
        finalAvatar = await api.uploadIdentityImage(finalAvatar, 'avatar');
      }

      const registeredUser = await api.registerCompleteProfile({
        accountType: data.accountType,
        businessName: data.businessName,
        ownerFullName: data.ownerFullName,
        name: data.name,
        phone: data.phone,
        whatsapp: data.whatsapp,
        region: data.region || inferRegionFromDistrict(data.district),
        district: data.district,
        locationDetails: data.locationDetails,
        avatarUrl: finalAvatar || undefined,
        email: data.email
      });

      const normalized = normalizeSessionUser(registeredUser) || registeredUser;
      setCurrentUser(normalized);
      writePersistentSession(normalized, normalized.id);
      setIsAuthModalOpen(false);
      addToast(`Welcome, ${normalized.name}! Your account is ready.`, 'success');
      triggerDataRefresh();
      return { success: true, needsOnboarding: false };
    } catch (err: any) {
      if (err?.code === 'ALREADY_ONBOARDED' && err?.user) {
        const recovered = normalizeSessionUser(err.user) || err.user;
        setCurrentUser(recovered);
        writePersistentSession(recovered, recovered.id);
        setIsAuthModalOpen(false);
        addToast(`Your existing account for ${recovered.email} has been restored.`, 'success');
        triggerDataRefresh();
        return { success: true, needsOnboarding: false };
      }
      if (err?.code === 'DUPLICATE_EMAIL' && auth.currentUser && !auth.currentUser.emailVerified) {
        await sendEmailVerification(auth.currentUser).catch(() => {});
        const verifyMsg =
          'An existing Kumpi Market Uganda account uses this Gmail. Click "Continue with Google" for instant access, or open the verification link we just sent to your Gmail and sign in.';
        addToast(verifyMsg, 'info');
        return {
          success: false,
          alreadyExists: true,
          error: verifyMsg
        };
      }
      const msg = err?.message || 'Could not complete registration. Please check all required fields.';
      addToast(msg, 'error');
      return {
        success: false,
        alreadyExists: err?.code === 'DUPLICATE_EMAIL',
        error: msg
      };
    } finally {
      endAuthVerification();
    }
  };

  const submitSellerVerification = async (
    nationalIdUrl: string,
    nationalIdNumber?: string
  ): Promise<User> => {
    const uploadedKey = nationalIdUrl.startsWith('data:')
      ? await api.uploadIdentityImage(nationalIdUrl, 'kyc')
      : nationalIdUrl;
    const updated = await api.submitSellerVerification({
      nationalIdUrl: uploadedKey,
      nationalIdNumber: nationalIdNumber?.trim() || undefined
    });
    const normalized = normalizeSessionUser(updated) || updated;
    setCurrentUser(normalized);
    writePersistentSession(normalized, normalized.id);
    triggerDataRefresh();
    return normalized;
  };

  const register = async (
    data: OnboardingRegistrationInput & {
      email: string;
      password: string;
    }
  ): Promise<AuthActionResult> => {
    const emailLower = data.email.trim().toLowerCase();
    if (!isAllowedGmailEmail(emailLower)) {
      addToast(GMAIL_ONLY_ERROR, 'error');
      return {
        success: false,
        prefillEmail: emailLower,
        error: GMAIL_ONLY_ERROR
      };
    }
    beginAuthVerification();
    try {
      await ensureAuthPersistence();
      const userCredential = await createUserWithEmailAndPassword(auth, emailLower, data.password);
      const fbUser = userCredential.user;
      setFirebaseUid(fbUser.uid);
      setIsFirebaseAuthReady(true);

      try {
        await updateProfile(fbUser, {
          displayName: data.accountType === 'business' ? (data.businessName || data.ownerFullName || data.name) : data.name
        });
      } catch {}

      await fbUser.getIdToken(true).catch(() => null);

      const pendingUser = buildPendingOnboardingUser(fbUser, data.district || userLocationRef.current || 'Kampala Capital City');
      setCurrentUser(pendingUser);
      writePersistentSession(pendingUser, fbUser.uid);

      const onboardingRes = await completeRegistrationOnboarding({
        ...data,
        email: emailLower
      });
      if (!onboardingRes.success && !onboardingRes.alreadyExists) {
        setAuthModalMode('complete_onboarding');
        setIsAuthModalOpen(true);
      }
      return onboardingRes;
    } catch (fbErr: any) {
      let userMsg = 'Registration failed. Please check your details.';
      let alreadyExists = false;
      if (fbErr?.code === 'auth/email-already-in-use') {
        userMsg = 'This email already has an account. Please Sign In using your existing email & password or Google.';
        alreadyExists = true;
      } else if (fbErr?.code === 'auth/invalid-email') {
        userMsg = 'Please provide a valid email address.';
      } else if (fbErr?.code === 'auth/weak-password') {
        userMsg = 'Password is too weak. Please use at least 6 characters.';
      } else if (fbErr?.code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        userMsg = `Registration is not yet authorized on ${host}. Please check Firebase Authorized Domains.`;
      } else if (fbErr?.message) {
        userMsg = fbErr.message;
      }
      addToast(userMsg, 'error');
      return {
        success: false,
        alreadyExists,
        prefillEmail: emailLower,
        error: userMsg
      };
    } finally {
      endAuthVerification();
    }
  };

  const updateOwnProfile = async (payload: {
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
    let finalAvatar = payload.avatarUrl;
    if (finalAvatar && finalAvatar.startsWith('data:')) {
      finalAvatar = await api.uploadIdentityImage(finalAvatar, 'avatar');
    }
    const updated = await api.updateOwnProfile({
      ...payload,
      avatarUrl: finalAvatar
    });
    const normalized = normalizeSessionUser(updated) || updated;
    setCurrentUser(normalized);
    writePersistentSession(normalized, normalized.id);
    triggerDataRefresh();
    return normalized;
  };

  const fetchAuthoritativeProfile = async (
    fbUser: FirebaseUser
  ): Promise<{ profile: User | null; error: any }> => {
    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          await fbUser.getIdToken(true).catch(() => null);
        }
        const profile = await api.getMyProfile(fbUser);
        return { profile, error: null };
      } catch (err: any) {
        lastErr = err;
        const status = Number(err?.status || 0);
        if (status === 401 || status === 403) {
          break;
        }
      }
    }
    return { profile: null, error: lastErr };
  };

  const finalizeGoogleFirebaseUser = async (
    fbUser: FirebaseUser,
    preferredDistrict?: string
  ): Promise<AuthActionResult> => {
    try {
      localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
    } catch {}

    const activeLoc = preferredDistrict?.trim() || userLocationRef.current || 'Kampala Capital City';
    const emailLower = (fbUser.email || '').trim().toLowerCase();
    if (!isAllowedGmailEmail(emailLower)) {
      clearPersistentSession(true);
      setCurrentUser(null);
      await firebaseSignOut(auth).catch(() => {});
      addToast(GMAIL_ONLY_ERROR, 'error');
      return { success: false, error: GMAIL_ONLY_ERROR };
    }
    const isAdminEmail = emailLower === ADMIN_EMAIL;

    setFirebaseUid(fbUser.uid);
    setIsFirebaseAuthReady(true);
    const freshToken = await fbUser.getIdToken(true).catch(() => null);
    if (!freshToken) {
      const tokenMsg = 'Google sign-in returned without a valid session token. Please tap Continue with Google again.';
      clearPersistentSession(false);
      setCurrentUser(null);
      addToast(tokenMsg, 'error');
      return { success: false, error: tokenMsg };
    }

    let { profile, error: profileFetchError } = await fetchAuthoritativeProfile(fbUser);
    if (!profile && !profileFetchError && isAdminEmail) {
      profile = buildAdminBootstrap(fbUser, activeLoc);
      await saveUserToD1(profile).catch(() => {});
    }

    const normalizedProfile = profile ? (normalizeSessionUser(profile) || profile) : null;
    if (normalizedProfile && isCompleteVerifiedProfile(normalizedProfile, isAdminEmail)) {
      setCurrentUser(normalizedProfile);
      writePersistentSession(normalizedProfile, fbUser.uid);
      setIsAuthModalOpen(false);
      addToast(`Welcome back, ${normalizedProfile.name}! Your account has been restored.`, 'success');
      triggerDataRefresh();
      if (normalizedProfile.role === 'admin') {
        void refreshUsers();
      }
      return { success: true, needsOnboarding: false };
    }

    if (profileFetchError) {
      const status = Number(profileFetchError?.status || 0);
      const isHardAuthReject = status === 401 || status === 403;
      if (!isHardAuthReject) {
        const persisted = readPersistentSession();
        const persistedMatches =
          persisted &&
          isCompleteVerifiedProfile(persisted, isAdminEmail) &&
          (persisted.id === fbUser.uid || (emailLower && persisted.email?.toLowerCase().trim() === emailLower));
        if (persistedMatches && persisted) {
          setCurrentUser(persisted);
          writePersistentSession(persisted, fbUser.uid);
          setIsAuthModalOpen(false);
          triggerDataRefresh();
          addToast(`Welcome back, ${persisted.name}!`, 'success');
          return { success: true, needsOnboarding: false };
        }
      }

      clearPersistentSession(false);
      setCurrentUser(null);
      if (isHardAuthReject) {
        await firebaseSignOut(auth).catch(() => {});
      }
      const netMsg =
        profileFetchError?.message ||
        'Could not verify your Google account with the server. Please try signing in again.';
      addToast(netMsg, 'error');
      return { success: false, error: netMsg };
    }

    // First-time Google account (404 in D1) or incomplete profile -> complete required profile details
    const pendingUser = normalizedProfile || buildPendingOnboardingUser(fbUser, activeLoc);
    setCurrentUser(pendingUser);
    writePersistentSession(pendingUser, fbUser.uid);
    setAuthModalMode('complete_onboarding');
    setIsAuthModalOpen(true);
    addToast('Google account verified! Complete your required contact and district details to finish.', 'info');
    return {
      success: true,
      needsOnboarding: true,
      prefillName: pendingUser.name,
      prefillEmail: pendingUser.email
    };
  };

  const loginWithGoogle = async (
    preferredDistrict?: string,
    mode: 'login' | 'register' = 'login'
  ): Promise<AuthActionResult> => {
    const detectedLoc = preferredDistrict?.trim() || userLocationRef.current || 'Kampala Capital City';
    beginAuthVerification();
    try {
      localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
      clearPendingGoogleRedirect();
      await ensureAuthPersistence();
      const storedPending = writePendingGoogleRedirect({ district: detectedLoc, mode });
      if (!storedPending) {
        throw new Error('Your browser is blocking the secure sign-in storage required by Google. Enable site storage and try again.');
      }
      // Use one predictable Google flow on mobile: start the redirect directly
      // from the user's tap, then complete it once in initializeAuthSession.
      await signInWithRedirect(auth, googleProvider);
      return { success: true };
    } catch (err: any) {
      clearPendingGoogleRedirect();
      if (err?.code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        const msg = `Google sign-in is not yet authorized on ${host}. Add ${host} in Firebase Authentication -> Authorized domains.`;
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (err?.code === 'auth/account-exists-with-different-credential') {
        const msg = 'This email is already registered with Email & Password. Please sign in using your password.';
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (err?.code === 'auth/missing-initial-state' || err?.code === 'auth/web-storage-unsupported' || err?.code === 'auth/unsupported-persistence-type') {
        const msg = 'Google sign-in storage was blocked by this browser. Open Kumpi Market Uganda directly in Chrome and allow site storage, then try again.';
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      if (err?.code === 'auth/network-request-failed') {
        const msg = 'Network interrupted Google sign-in. Please check your connection and try once more.';
        addToast(msg, 'error');
        return { success: false, error: msg };
      }
      const msg = err?.message || 'Google sign-in could not start. Please try again.';
      addToast(msg, 'error');
      return { success: false, error: msg };
    } finally {
      endAuthVerification();
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!isAllowedGmailEmail(cleanEmail)) {
      addToast(GMAIL_ONLY_ERROR, 'error');
      return false;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      addToast(
        `If ${cleanEmail} uses Email & Password, a reset link was sent (check Spam). Google-only accounts must use Continue with Google.`,
        'info'
      );
      return true;
    } catch (err: any) {
      addToast(err?.message || 'Could not send reset email. Please verify the email address.', 'error');
      return false;
    }
  };

  const submitAccountAppeal = async (appealMessage: string): Promise<User> => {
    const updated = await api.submitAccountAppeal(appealMessage);
    const normalized = applyUserWithEnforcementToasts(updated);
    addToast('Your appeal has been submitted to administration for review.', 'success');
    triggerDataRefresh();
    return normalized;
  };

  const logout = () => {
    api.lockAdminPanel();
    clearPendingGoogleRedirect();
    clearPersistentSession(true);
    firebaseSignOut(auth).catch(() => {});
    setFirebaseUid(null);
    setCurrentUser(null);
    setFavorites([]);
    setSavedSearches([]);
    setAvailableUsers([]);
    if (['my_dashboard', 'seller_dashboard', 'buyer_dashboard', 'admin_dashboard'].includes(currentView)) {
      setCurrentView('home');
    }
    addToast('You have signed out safely.', 'info');
  };

  const handleSetCurrentUser = (user: User | null) => {
    setCurrentUser(user);
    if (user) {
      writePersistentSession(user, user.id);
    } else {
      api.lockAdminPanel();
      clearPersistentSession(true);
    }
  };

  const refreshUsers = async () => {
    try {
      const active = currentUserRef.current;
      if (!active || active.role !== 'admin') return;
      const list = await api.getUsers(active);
      setAvailableUsers(list);
    } catch {
      // Silent failover
    }
  };

  const refreshSettings = async () => {
    try {
      const s = await api.getSettings(true);
      setSettings(s);
    } catch {}
  };

  const refreshCategories = async () => {
    try {
      const cats = await api.getCategories(true);
      if (Array.isArray(cats) && cats.length > 0) {
        // Merge saved category records with the complete defaults so older D1
        // records with empty fields still receive the right category-specific form.
        setCategories(normalizeCategories(cats));
      }
    } catch {}
  };

  const initialBuildIdRef = useRef<string | null>(null);
  const lastDataVersionRef = useRef<number | null>(null);

  useEffect(() => {
    refreshSettings();
    refreshCategories();

    const isApkBridgeUrl =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('apk_google_auth') === '1';

    let pendingRedirectInfo: PendingGoogleRedirectInfo | null = null;
    if (!isApkBridgeUrl) {
      pendingRedirectInfo = readPendingGoogleRedirect();
      if (pendingRedirectInfo) {
        try {
          localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
        } catch {}
      }
    }

    const handleSettingsUpdated = (e: any) => {
      if (e.detail) {
        setSettings({
          ...INITIAL_SETTINGS,
          ...e.detail,
          packages: normalizePackagesMap(e.detail?.packages, e.detail)
        });
      } else {
        refreshSettings();
      }
    };
    window.addEventListener('findit_settings_updated', handleSettingsUpdated);

    let isCheckingVersion = false;
    const checkServerVersion = async () => {
      if (isCheckingVersion) return;
      isCheckingVersion = true;
      try {
        const info = await api.getServerVersion();
        if (!info) return;

        if (initialBuildIdRef.current === null) {
          initialBuildIdRef.current = info.buildId;
          lastDataVersionRef.current = info.dataVersion;
          return;
        }

        if (info.buildId && info.buildId !== initialBuildIdRef.current) {
          const now = Date.now();
          let lastReload = 0;
          try {
            lastReload = Number(sessionStorage.getItem('findit_last_build_reload') || '0');
          } catch {}
          if (now - lastReload > 30000) {
            try {
              sessionStorage.setItem('findit_last_build_reload', String(now));
            } catch {}
            initialBuildIdRef.current = info.buildId;
            api.invalidateAllCaches();
            window.location.reload();
            return;
          }
        }

        if (
          typeof info.dataVersion === 'number' &&
          lastDataVersionRef.current !== null &&
          info.dataVersion !== lastDataVersionRef.current
        ) {
          lastDataVersionRef.current = info.dataVersion;
          api.invalidateAllCaches();
          refreshSettings();
          refreshCategories();
          triggerDataRefresh();
        }
      } finally {
        isCheckingVersion = false;
      }
    };

    checkServerVersion();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkServerVersion();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const versionInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkServerVersion();
      }
    }, 5 * 60 * 1000);

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === EXPLICIT_LOGOUT_KEY && e.newValue === '1') {
        setCurrentUser(null);
        return;
      }
      if (e.key === AUTH_USER_KEY) {
        if (e.newValue) {
          try {
            const parsed = normalizeSessionUser(JSON.parse(e.newValue));
            if (parsed) setCurrentUser(parsed);
          } catch {}
        } else if (isExplicitlyLoggedOut()) {
          setCurrentUser(null);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);

    let cancelled = false;
    let unsubscribeAuth: (() => void) | undefined;
    let handledRedirectUid: string | null = null;

    const formatRedirectError = (err: any): string => {
      const code = String(err?.code || '');
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return `Google sign-in is not yet authorized on ${host}. Add ${host} in Firebase Authentication -> Authorized domains.`;
      }
      if (code === 'auth/missing-initial-state') {
        return 'Your browser cleared sign-in state during the Google redirect. Please enable site cookies/storage and tap Continue with Google again.';
      }
      if (code === 'auth/account-exists-with-different-credential') {
        return 'This email is already registered with Email & Password. Please sign in using your password.';
      }
      if (code === 'auth/network-request-failed') {
        return 'Network error while finishing Google sign-in. Please check your connection and try again.';
      }
      return err?.message || 'Google sign-in could not complete. Please try again.';
    };

    const initializeAuthSession = async () => {
      beginAuthVerification();
      try {
        if (!isApkBridgeUrl) {
          try {
            await ensureAuthPersistence();
            const res = await getRedirectResult(auth);
            if (cancelled) return;
            if (res?.user) {
              clearPendingGoogleRedirect();
              try {
                localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
              } catch {}
              const outcome = await finalizeGoogleFirebaseUser(
                res.user,
                pendingRedirectInfo?.district || userLocationRef.current
              );
              if (outcome.success) {
                handledRedirectUid = res.user.uid;
              } else {
                setAuthModalMode(pendingRedirectInfo?.mode === 'register' ? 'register' : 'login');
                setIsAuthModalOpen(true);
              }
            } else if (pendingRedirectInfo) {
              const settledUser = await waitForFirebaseAuthReady(8000);
              if (cancelled) return;
              clearPendingGoogleRedirect();
              if (settledUser) {
                const outcome = await finalizeGoogleFirebaseUser(
                  settledUser,
                  pendingRedirectInfo.district || userLocationRef.current
                );
                if (outcome.success) {
                  handledRedirectUid = settledUser.uid;
                } else {
                  setAuthModalMode(pendingRedirectInfo.mode === 'register' ? 'register' : 'login');
                  setIsAuthModalOpen(true);
                }
              } else {
                addToast(
                  'Google redirect sign-in did not complete in this browser. Please tap Continue with Google again or use Email & Password.',
                  'error'
                );
                setAuthModalMode(pendingRedirectInfo.mode === 'register' ? 'register' : 'login');
                setIsAuthModalOpen(true);
              }
            }
          } catch (err: any) {
            if (cancelled) return;
            let recoveredUser: FirebaseUser | null = null;
            if (pendingRedirectInfo || auth.currentUser) {
              try {
                recoveredUser = auth.currentUser || (await waitForFirebaseAuthReady(4000));
              } catch {}
            }
            if (recoveredUser) {
              clearPendingGoogleRedirect();
              try {
                localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
              } catch {}
              const outcome = await finalizeGoogleFirebaseUser(
                recoveredUser,
                pendingRedirectInfo?.district || userLocationRef.current
              );
              if (outcome.success) {
                handledRedirectUid = recoveredUser.uid;
              } else {
                setAuthModalMode(pendingRedirectInfo?.mode === 'register' ? 'register' : 'login');
                setIsAuthModalOpen(true);
              }
            } else {
              clearPendingGoogleRedirect();
              if (pendingRedirectInfo || err?.code) {
                addToast(formatRedirectError(err), 'error');
                setAuthModalMode(pendingRedirectInfo?.mode === 'register' ? 'register' : 'login');
                setIsAuthModalOpen(true);
              }
            }
          }
        }
      } finally {
        endAuthVerification();
      }

      if (cancelled) return;

      // Subscribe to Firebase auth changes ONLY after redirect processing finishes
      // so there is never a race between getRedirectResult() and onAuthStateChanged().
      unsubscribeAuth = onFirebaseAuthChanged(
        auth,
        async (fbUser) => {
          setFirebaseUid(fbUser?.uid || null);
          setIsFirebaseAuthReady(true);
          if (isVerifyingAuthRef.current) return;

          if (!fbUser) {
            const settledUser = await waitForFirebaseAuthReady(2500);
            if (!settledUser && !isVerifyingAuthRef.current) {
              setFirebaseUid(null);
              if (currentUserRef.current) {
                clearPersistentSession(false);
                setCurrentUser(null);
                api.lockAdminPanel();
              }
            }
            return;
          }

          if (handledRedirectUid && handledRedirectUid === fbUser.uid) {
            handledRedirectUid = null;
            return;
          }

          if (isExplicitlyLoggedOut()) {
            firebaseSignOut(auth).catch(() => {});
            return;
          }

          const emailLower = (fbUser.email || '').trim().toLowerCase();
          if (!isAllowedGmailEmail(emailLower)) {
            clearPersistentSession(true);
            setCurrentUser(null);
            firebaseSignOut(auth).catch(() => {});
            addToast(GMAIL_ONLY_ERROR, 'error');
            return;
          }
          const isAdminEmail = emailLower === ADMIN_EMAIL;
          const activeLoc = userLocationRef.current || 'Kampala Capital City';

          let { profile: resolved, error: profileFetchError } = await fetchAuthoritativeProfile(fbUser);
          if (!resolved && !profileFetchError && isAdminEmail) {
            resolved = buildAdminBootstrap(fbUser, activeLoc);
            await saveUserToD1(resolved).catch(() => {});
          }

          if (resolved) {
            const normalized = applyUserWithEnforcementToasts(normalizeSessionUser(resolved) || resolved);
            if (!isCompleteVerifiedProfile(normalized, isAdminEmail)) {
              setAuthModalMode('complete_onboarding');
              setIsAuthModalOpen(true);
            }
            if (normalized.role === 'admin') {
              void refreshUsers();
            }
            return;
          }

          if (profileFetchError) {
            const status = Number(profileFetchError?.status || 0);
            const isHardAuthReject = status === 401 || status === 403;
            if (!isHardAuthReject) {
              const persisted = readPersistentSession() || currentUserRef.current;
              const matchesPersisted =
                persisted &&
                isCompleteVerifiedProfile(persisted, isAdminEmail) &&
                (persisted.id === fbUser.uid || (emailLower && persisted.email?.toLowerCase().trim() === emailLower));
              if (matchesPersisted && persisted) {
                setCurrentUser(persisted);
                writePersistentSession(persisted, fbUser.uid);
                return;
              }
            } else {
              clearPersistentSession(false);
              setCurrentUser(null);
              firebaseSignOut(auth).catch(() => {});
              return;
            }
            // Do not create a fake signed-in shell when D1 profile verification fails.
            setCurrentUser(null);
            return;
          }

          // Signed-in Firebase user who hasn't completed one-time registration yet (404 in D1)
          const pendingUser = buildPendingOnboardingUser(fbUser, activeLoc);
          setCurrentUser(pendingUser);
          writePersistentSession(pendingUser, fbUser.uid);
          setAuthModalMode('complete_onboarding');
          setIsAuthModalOpen(true);
        },
        () => {}
      );
    };

    void initializeAuthSession();

    return () => {
      cancelled = true;
      window.removeEventListener('findit_settings_updated', handleSettingsUpdated);
      window.removeEventListener('storage', handleStorageChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(versionInterval);
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  // Force-close any open ad creation wizard immediately if posting gets restricted
  useEffect(() => {
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      isPostingAd &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      setIsPostingAdRaw(false);
    }
  }, [
    currentUser?.accountStatus,
    currentUser?.permissions?.canPostAds,
    currentUser?.role,
    isPostingAd
  ]);

  // D1 is the source of truth for account enforcement. Refresh on focus and poll while visible.
  useEffect(() => {
    const uid = currentUser?.id;
    const isRootAdmin =
      currentUser?.role === 'admin' &&
      currentUser?.email?.toLowerCase().trim() === ADMIN_EMAIL;
    if (!uid || isRootAdmin) return;

    const handleSyncNow = () => {
      void refreshCurrentUser();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshCurrentUser();
      }
    };

    window.addEventListener('findit:enforcement-sync-needed', handleSyncNow);
    window.addEventListener('focus', handleSyncNow);
    document.addEventListener('visibilitychange', handleVisibility);
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshCurrentUser();
      }
    }, 15000);

    return () => {
      window.removeEventListener('findit:enforcement-sync-needed', handleSyncNow);
      window.removeEventListener('focus', handleSyncNow);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(pollInterval);
    };
  }, [currentUser?.id, currentUser?.role, currentUser?.email]);

  // Show the last known confirmed subscription immediately, then reconcile with D1.
  // Refresh on account changes, payments/admin changes, network/interface switches and tab return.
  useEffect(() => {
    const uid = currentUser?.id;
    const userEmail = currentUser?.email;
    if (!uid) {
      userSubscriptionRef.current = null;
      setUserSubscription(null);
      subscriptionLoadErrorRef.current = false;
      setSubscriptionLoadError(false);
      return;
    }

    const confirmedCached = readConfirmedCachedSubscription(uid, userEmail);
    if (confirmedCached) {
      // Seed the synchronous ref as well as React state so a network switch
      // cannot lose the confirmed package or fall back to "No active package".
      userSubscriptionRef.current = confirmedCached;
      setUserSubscription(confirmedCached);
    }

    let networkSwitchTimer: number | undefined;
    const syncSubscription = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void refreshUserSubscription();
      }
    };
    const handleNetworkChange = () => {
      if (networkSwitchTimer) window.clearTimeout(networkSwitchTimer);
      networkSwitchTimer = window.setTimeout(() => {
        syncSubscription();
      }, 400);
    };
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === `kmu_subscription_status_${encodeURIComponent(uid)}` ||
        (userEmail && event.key === `kmu_subscription_email_${encodeURIComponent(userEmail.trim().toLowerCase())}`)
      ) {
        syncSubscription();
      }
    };

    window.addEventListener('findit:subscription-sync-needed', syncSubscription);
    window.addEventListener('focus', syncSubscription);
    window.addEventListener('online', handleNetworkChange);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', syncSubscription);

    const connection = (navigator as any).connection;
    try {
      connection?.addEventListener?.('change', handleNetworkChange);
    } catch {}

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel('kumpi-subscription-sync');
        channel.onmessage = (event) => {
          if (event.data?.userId === uid || event.data?.type === 'refresh') syncSubscription();
        };
      }
    } catch {}

    syncSubscription();
    // Lightweight cross-device fallback: D1 remains authoritative. Use a slower
    // interval on metered/2G links and never poll while hidden or offline.
    const effectiveType = String(connection?.effectiveType || '').toLowerCase();
    const pollMs = connection?.saveData || effectiveType.includes('2g') ? 60000 : 30000;
    const pollInterval = window.setInterval(syncSubscription, pollMs);

    return () => {
      if (networkSwitchTimer) window.clearTimeout(networkSwitchTimer);
      window.removeEventListener('findit:subscription-sync-needed', syncSubscription);
      window.removeEventListener('focus', syncSubscription);
      window.removeEventListener('online', handleNetworkChange);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', syncSubscription);
      try {
        connection?.removeEventListener?.('change', handleNetworkChange);
      } catch {}
      window.clearInterval(pollInterval);
      channel?.close();
    };
  }, [currentUser?.id, currentUser?.email, refreshDataCounter]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        firebaseUid,
        isFirebaseAuthReady,
        setCurrentUser: handleSetCurrentUser,
        needsOnboarding,
        availableUsers,
        refreshUsers,
        refreshCurrentUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        openLoginModal,
        openRegisterModal,
        closeAuthModal,
        login,
        register,
        completeRegistrationOnboarding,
        submitSellerVerification,
        updateOwnProfile,
        loginWithGoogle,
        sendPasswordReset,
        submitAccountAppeal,
        logout,
        settings,
        refreshSettings,
        categories,
        refreshCategories,
        favorites,
        toggleFavorite,
        isFavorite,
        savedSearches,
        addSavedSearch,
        removeSavedSearch,
        savedPriceAlerts,
        addPriceAlert,
        removePriceAlert,
        isPriceAlertActive,
        checkPriceAlerts,
        currentView,
        setCurrentView,
        dashboardTab,
        setDashboardTab,
        openDashboardTab,
        selectedListingId,
        setSelectedListingId,
        isPostingAd,
        setIsPostingAd,
        isHowItWorksOpen,
        setIsHowItWorksOpen,
        isPricingOpen,
        setIsPricingOpen,
        isInstallModalOpen,
        setIsInstallModalOpen,
        isContactSupportOpen,
        setIsContactSupportOpen,
        openSupportContact,
        isPrivacySafetyOpen,
        setIsPrivacySafetyOpen,
        privacySafetyTab,
        setPrivacySafetyTab,
        openPrivacySafety,
        selectedPackageForPost,
        setSelectedPackageForPost,
        openPostAdWithPackage,
        userSubscription,
        subscriptionLoading,
        subscriptionLoadError,
        refreshUserSubscription,
        subscriptionGateOpen,
        setSubscriptionGateOpen,
        subscriptionGateReason,
        setSubscriptionGateReason,
        preselectedGatePackageId,
        setPreselectedGatePackageId,
        openSubscriptionCheckout,
        replacingListing,
        setReplacingListing,
        editingListing,
        setEditingListing,
        openUploadFlow,
        reportListingTarget,
        setReportListingTarget,
        searchState,
        setSearchState,
        resetSearch,
        toasts,
        addToast,
        removeToast,
        userLocation,
        locationSource,
        isDetectingGps,
        setUserLocation,
        detectGpsLocation,
        refreshDataCounter,
        triggerDataRefresh
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
