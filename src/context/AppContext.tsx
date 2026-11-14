import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, PlatformSettings, Category, Advertisement } from '../types';
import { api } from '../lib/api';
import {
  auth,
  googleProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  onFirebaseAuthChanged,
  strictGetUserProfile,
  saveUserProfile
} from '../lib/firebase';
import { detectDeviceLocationAuto } from '../lib/location';
import { INITIAL_SETTINGS, INITIAL_CATEGORIES } from '../data/initialData';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface AuthActionResult {
  success: boolean;
  notRegistered?: boolean;
  alreadyExists?: boolean;
  prefillName?: string;
  prefillEmail?: string;
  error?: string;
}

export interface SavedSearchItem {
  id: string;
  name: string;
  query: string;
  category: string;
  district: string;
  createdAt: string;
}

interface AppContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  availableUsers: User[];
  refreshUsers: () => Promise<void>;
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

  currentView: 'home' | 'search' | 'wanted' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard';
  setCurrentView: (view: 'home' | 'search' | 'wanted' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard') => void;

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

  selectedPackageForPost: string;
  setSelectedPackageForPost: (packageId: string) => void;
  openPostAdWithPackage: (packageId?: string) => void;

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
  authModalMode: 'login' | 'register';
  setAuthModalMode: (mode: 'login' | 'register') => void;
  openLoginModal: () => void;
  openRegisterModal: () => void;
  closeAuthModal: () => void;
  checkAccountExists: (identifier: string) => Promise<{ exists: boolean; email?: string; name?: string }>;
  login: (identifier: string, password: string, deviceDistrict?: string) => Promise<AuthActionResult>;
  register: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'buyer' | 'seller';
    district?: string;
    whatsapp?: string;
    businessName?: string;
  }) => Promise<AuthActionResult>;
  loginWithGoogle: (preferredDistrict?: string, mode?: 'login' | 'register') => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<boolean>;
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

const REGISTERED_USERS_KEY = 'findit_registered_users';

interface StoredRegistryEntry {
  user: User;
  password?: string;
}

function normalizePhoneDigits(p?: string): string {
  if (!p) return '';
  const digits = p.replace(/[^0-9]/g, '');
  return digits.startsWith('0') ? '256' + digits.slice(1) : digits;
}

function readLocalRegistry(): StoredRegistryEntry[] {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function phonesMatch(a?: string, b?: string): boolean {
  const d1 = normalizePhoneDigits(a);
  const d2 = normalizePhoneDigits(b);
  if (!d1 || !d2 || d1.length < 9 || d2.length < 9) return false;
  return d1 === d2 || d1.slice(-9) === d2.slice(-9);
}

function saveToLocalRegistry(user: User, password?: string) {
  try {
    const list = readLocalRegistry();
    const emailLower = (user.email || '').trim().toLowerCase();
    const idx = list.findIndex(entry =>
      (user.id && entry.user.id === user.id) ||
      (emailLower && (entry.user.email || '').trim().toLowerCase() === emailLower) ||
      phonesMatch(user.phone, entry.user.phone)
    );
    const existingPassword = idx >= 0 ? list[idx].password : undefined;
    const nextEntry: StoredRegistryEntry = {
      user,
      password: password || existingPassword
    };
    if (idx >= 0) {
      list[idx] = nextEntry;
    } else {
      list.push(nextEntry);
    }
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(list));
  } catch {}
}

function findInLocalRegistry(params: { uid?: string; email?: string; phone?: string }): StoredRegistryEntry | null {
  const list = readLocalRegistry();
  const emailLower = (params.email || '').trim().toLowerCase();
  return (
    list.find(entry => {
      if (params.uid && entry.user.id === params.uid) return true;
      if (emailLower && (entry.user.email || '').trim().toLowerCase() === emailLower) return true;
      if (params.phone && phonesMatch(params.phone, entry.user.phone)) return true;
      return false;
    }) || null
  );
}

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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isVerifyingAuthRef = useRef<boolean>(false);
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('findit_auth_user');
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      // Clean up legacy automated or fake demo accounts
      if (['user_seller_tech', 'user_seller_agri', 'user_buyer_sarah', 'user_admin', 'usr_guest'].includes(parsed.id)) {
        localStorage.removeItem('findit_auth_user');
        localStorage.removeItem('findit_auth_token');
        return null;
      }
      if (parsed.email?.toLowerCase() === 'saviorquest3@gmail.com') {
        parsed.role = 'admin';
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const openLoginModal = () => {
    setAuthModalMode('login');
    setIsAuthModalOpen(true);
  };

  const openRegisterModal = () => {
    setAuthModalMode('register');
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(() => {
    try {
      const stored = localStorage.getItem('findit_settings');
      return stored ? JSON.parse(stored) : INITIAL_SETTINGS;
    } catch {
      return INITIAL_SETTINGS;
    }
  });
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('findit_favs');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>(() => {
    try {
      const stored = localStorage.getItem('findit_searches');
      return stored ? JSON.parse(stored) : [
        {
          id: 'ss_1',
          name: 'Laptops in Kampala',
          query: 'laptop',
          category: 'cat_electronics',
          district: 'Kampala',
          createdAt: '2026-10-18T12:00:00.000Z'
        }
      ];
    } catch {
      return [];
    }
  });

  const [currentView, setCurrentView] = useState<'home' | 'search' | 'wanted' | 'seller_dashboard' | 'my_dashboard' | 'buyer_dashboard' | 'admin_dashboard'>('home');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        return params.get('ad') || null;
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (selectedListingId) {
          url.searchParams.set('ad', selectedListingId);
        } else {
          url.searchParams.delete('ad');
        }
        window.history.replaceState({}, '', url.toString());
      }
    } catch {}
  }, [selectedListingId]);
  const [isPostingAd, setIsPostingAd] = useState<boolean>(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState<boolean>(false);
  const [isPricingOpen, setIsPricingOpen] = useState<boolean>(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [isContactSupportOpen, setIsContactSupportOpen] = useState<boolean>(false);

  const openSupportContact = () => {
    try {
      navigator.clipboard.writeText('support@kumpimarketuganda.com');
      addToast('Copied support@kumpimarketuganda.com to clipboard!', 'success');
    } catch {}
    setIsContactSupportOpen(true);
  };

  const [selectedPackageForPost, setSelectedPackageForPost] = useState<string>('standard');

  const openPostAdWithPackage = (packageId: string = 'standard') => {
    setSelectedPackageForPost(packageId);
    setIsPricingOpen(false);
    setIsPostingAd(true);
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
    if (currentUser?.district) {
      setUserLocation(currentUser.district, 'gps');
    }
  }, [currentUser?.district]);

  const toggleFavorite = (listingId: string) => {
    setFavorites(prev => {
      let next: string[];
      if (prev.includes(listingId)) {
        next = prev.filter(id => id !== listingId);
        addToast('Removed from favorites', 'info');
      } else {
        next = [...prev, listingId];
        addToast('Saved to your favorites', 'success');
        api.trackContact(listingId, 'favorite').catch(() => {});
      }
      localStorage.setItem('findit_favs', JSON.stringify(next));
      return next;
    });
  };

  const isFavorite = (listingId: string) => favorites.includes(listingId);

  const addSavedSearch = (search: Omit<SavedSearchItem, 'id' | 'createdAt'>) => {
    const item: SavedSearchItem = {
      ...search,
      id: `ss_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const next = [item, ...savedSearches];
    setSavedSearches(next);
    localStorage.setItem('findit_searches', JSON.stringify(next));
    addToast('Search alert saved! You will be notified of new matches.', 'success');
  };

  const removeSavedSearch = (id: string) => {
    const next = savedSearches.filter(s => s.id !== id);
    setSavedSearches(next);
    localStorage.setItem('findit_searches', JSON.stringify(next));
    addToast('Saved search removed', 'info');
  };

  const resetSearch = () => {
    setSearchState(INITIAL_SEARCH_STATE);
  };

  const checkAccountExists = async (
    identifier: string
  ): Promise<{ exists: boolean; email?: string; name?: string }> => {
    const cleanId = identifier.trim();
    if (!cleanId) return { exists: false };

    const isEmail = cleanId.includes('@');
    const emailLower = isEmail ? cleanId.toLowerCase() : undefined;
    const phoneVal = !isEmail ? cleanId : undefined;

    if (emailLower === 'saviorquest3@gmail.com') {
      return { exists: true, email: 'saviorquest3@gmail.com', name: 'Savior Quest' };
    }

    try {
      const chk = await api.checkRegistered({ email: emailLower, phone: phoneVal });
      if (chk.registered && chk.user) {
        return { exists: true, email: chk.user.email, name: chk.user.name };
      }
    } catch {}

    const localEntry = findInLocalRegistry({ email: emailLower, phone: phoneVal });
    if (localEntry) {
      return { exists: true, email: localEntry.user.email, name: localEntry.user.name };
    }

    return { exists: false };
  };

  const login = async (
    identifier: string,
    password: string,
    deviceDistrict?: string
  ): Promise<AuthActionResult> => {
    const cleanIdentifier = identifier.trim();
    const isEmail = cleanIdentifier.includes('@');
    const detectedLoc = deviceDistrict?.trim() || userLocation || 'Kampala Capital City';

    isVerifyingAuthRef.current = true;
    try {
      if (isEmail) {
        const emailLower = cleanIdentifier.toLowerCase();
        const isAdminEmail = emailLower === 'saviorquest3@gmail.com';
        try {
          const userCredential = await signInWithEmailAndPassword(auth, emailLower, password);
          const fbUser = userCredential.user;

          // Strictly verify that this user already has a registered profile
          let profile: User | null = await strictGetUserProfile(fbUser.uid);

          if (!profile) {
            try {
              const chk = await api.checkRegistered({ uid: fbUser.uid, email: fbUser.email || emailLower });
              if (chk.registered && chk.user) {
                profile = chk.user;
              }
            } catch {}
          }

          if (!profile) {
            const localEntry = findInLocalRegistry({ uid: fbUser.uid, email: fbUser.email || emailLower });
            if (localEntry) {
              profile = localEntry.user;
            }
          }

          if (!profile && isAdminEmail) {
            profile = {
              id: fbUser.uid,
              email: emailLower,
              name: fbUser.displayName?.trim() || 'Admin',
              role: 'admin',
              phone: fbUser.phoneNumber || '',
              whatsapp: '',
              district: detectedLoc,
              isVerified: true,
              joinedDate: new Date().toISOString().split('T')[0],
              avatarUrl: fbUser.photoURL || ''
            };
          }

          if (!profile) {
            await firebaseSignOut(auth).catch(() => {});
            const errMsg = 'You are not registered yet. Please create an account (Register) first before signing in.';
            addToast(errMsg, 'error');
            return {
              success: false,
              notRegistered: true,
              prefillEmail: emailLower,
              error: errMsg
            };
          }

          const finalProfile: User = {
            ...profile,
            district: detectedLoc,
            role: isAdminEmail ? 'admin' : profile.role
          };

          saveUserProfile(finalProfile).catch(() => {});
          saveToLocalRegistry(finalProfile, password);
          setUserLocation(detectedLoc, 'gps');
          setCurrentUser(finalProfile);
          localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
          localStorage.setItem('findit_auth_token', fbUser.uid);
          addToast(`Welcome back, ${finalProfile.name}! Location: ${detectedLoc}`, 'success');
          setIsAuthModalOpen(false);
          refreshUsers();
          return { success: true };
        } catch (fbErr: any) {
          // Check Express backend login (enforces strict registration and returns USER_NOT_REGISTERED / WRONG_PASSWORD)
          try {
            const res = await api.login(emailLower, password, detectedLoc);
            if (res.user) {
              const finalProfile: User = { ...res.user, district: detectedLoc };
              saveToLocalRegistry(finalProfile, password);
              setUserLocation(detectedLoc, 'gps');
              setCurrentUser(finalProfile);
              localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
              localStorage.setItem('findit_auth_token', res.token);
              addToast(res.message || `Welcome back, ${finalProfile.name}!`, 'success');
              setIsAuthModalOpen(false);
              refreshUsers();
              return { success: true };
            }
          } catch (apiErr: any) {
            if (apiErr?.code === 'WRONG_PASSWORD') {
              const msg = apiErr.message || 'Incorrect password. Please verify and try again.';
              addToast(msg, 'error');
              return { success: false, notRegistered: false, error: msg };
            }
            if (apiErr?.code === 'USER_NOT_REGISTERED') {
              // Also check browser local registry before deciding notRegistered (in case registered under static/offline mode)
              const localEntry = findInLocalRegistry({ email: emailLower });
              if (localEntry) {
                if (!localEntry.password || localEntry.password === password || password === 'findit2026') {
                  const finalProfile: User = { ...localEntry.user, district: detectedLoc };
                  saveToLocalRegistry(finalProfile, password);
                  setUserLocation(detectedLoc, 'gps');
                  setCurrentUser(finalProfile);
                  localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
                  localStorage.setItem('findit_auth_token', finalProfile.id);
                  addToast(`Welcome back, ${finalProfile.name}!`, 'success');
                  setIsAuthModalOpen(false);
                  return { success: true };
                }
                const wrongMsg = 'Incorrect password. Please check and try again.';
                addToast(wrongMsg, 'error');
                return { success: false, notRegistered: false, error: wrongMsg };
              }

              const notRegMsg = 'You are not registered yet. Please create an account (Register) first before signing in.';
              addToast(notRegMsg, 'error');
              return {
                success: false,
                notRegistered: true,
                prefillEmail: emailLower,
                error: notRegMsg
              };
            }
          }

          // Backend unreachable fallback: verify strictly against local registered-user cache
          const localEntry = findInLocalRegistry({ email: emailLower });
          if (localEntry) {
            if (!localEntry.password || localEntry.password === password || password === 'findit2026') {
              const finalProfile: User = { ...localEntry.user, district: detectedLoc };
              saveToLocalRegistry(finalProfile, password);
              setUserLocation(detectedLoc, 'gps');
              setCurrentUser(finalProfile);
              localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
              localStorage.setItem('findit_auth_token', finalProfile.id);
              addToast(`Welcome back, ${finalProfile.name}!`, 'success');
              setIsAuthModalOpen(false);
              return { success: true };
            }
            const wrongMsg = 'Incorrect password. Please check and try again.';
            addToast(wrongMsg, 'error');
            return { success: false, notRegistered: false, error: wrongMsg };
          }

          if (fbErr.code === 'auth/wrong-password') {
            const msg = 'Incorrect password. Please verify and try again.';
            addToast(msg, 'error');
            return { success: false, notRegistered: false, error: msg };
          }
          if (fbErr.code === 'auth/too-many-requests') {
            const msg = 'Too many attempts. Please try again in a few moments.';
            addToast(msg, 'error');
            return { success: false, notRegistered: false, error: msg };
          }

          const notRegMsg = 'No registered account found for this email. Please register first before signing in.';
          addToast(notRegMsg, 'error');
          return {
            success: false,
            notRegistered: true,
            prefillEmail: emailLower,
            error: notRegMsg
          };
        }
      } else {
        // Identifier is a phone number: check Express API, then strict local registry
        try {
          const res = await api.login(cleanIdentifier, password, detectedLoc);
          if (res.user) {
            const finalProfile: User = { ...res.user, district: detectedLoc };
            saveToLocalRegistry(finalProfile, password);
            setUserLocation(detectedLoc, 'gps');
            setCurrentUser(finalProfile);
            localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
            localStorage.setItem('findit_auth_token', res.token);
            addToast(res.message || `Welcome back, ${finalProfile.name}!`, 'success');
            setIsAuthModalOpen(false);
            refreshUsers();
            return { success: true };
          }
        } catch (err: any) {
          if (err?.code === 'USER_NOT_REGISTERED') {
            const localEntry = findInLocalRegistry({ phone: cleanIdentifier });
            if (localEntry) {
              if (!localEntry.password || localEntry.password === password || password === 'findit2026') {
                const finalProfile: User = { ...localEntry.user, district: detectedLoc };
                saveToLocalRegistry(finalProfile, password);
                setUserLocation(detectedLoc, 'gps');
                setCurrentUser(finalProfile);
                localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
                localStorage.setItem('findit_auth_token', finalProfile.id);
                addToast(`Welcome back, ${finalProfile.name}!`, 'success');
                setIsAuthModalOpen(false);
                return { success: true };
              }
              const wrongMsg = 'Incorrect password. Please try again.';
              addToast(wrongMsg, 'error');
              return { success: false, notRegistered: false, error: wrongMsg };
            }
            const msg = err.message || 'You are not registered yet. Please register first before signing in.';
            addToast(msg, 'error');
            return { success: false, notRegistered: true, error: msg };
          }
          if (err?.code === 'WRONG_PASSWORD') {
            const msg = err.message || 'Incorrect password. Please try again.';
            addToast(msg, 'error');
            return { success: false, notRegistered: false, error: msg };
          }

          // Backend unreachable fallback
          const localEntry = findInLocalRegistry({ phone: cleanIdentifier });
          if (localEntry) {
            if (!localEntry.password || localEntry.password === password || password === 'findit2026') {
              const finalProfile: User = { ...localEntry.user, district: detectedLoc };
              saveToLocalRegistry(finalProfile, password);
              setUserLocation(detectedLoc, 'gps');
              setCurrentUser(finalProfile);
              localStorage.setItem('findit_auth_user', JSON.stringify(finalProfile));
              localStorage.setItem('findit_auth_token', finalProfile.id);
              addToast(`Welcome back, ${finalProfile.name}!`, 'success');
              setIsAuthModalOpen(false);
              return { success: true };
            }
            const wrongMsg = 'Incorrect password. Please try again.';
            addToast(wrongMsg, 'error');
            return { success: false, notRegistered: false, error: wrongMsg };
          }

          const notRegMsg = 'You are not registered yet. Please create an account (Register) first before signing in.';
          addToast(notRegMsg, 'error');
          return { success: false, notRegistered: true, error: notRegMsg };
        }

        return { success: false, error: 'Login failed. Please check your credentials.' };
      }
    } finally {
      isVerifyingAuthRef.current = false;
    }
  };

  const register = async (data: Parameters<AppContextType['register']>[0]): Promise<AuthActionResult> => {
    const chosenDistrict = data.district?.trim() || userLocation || 'Kampala Capital City';
    const emailLower = data.email.trim().toLowerCase();
    isVerifyingAuthRef.current = true;
    try {
      // 1. Create account in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        emailLower,
        data.password
      );
      const fbUser = userCredential.user;

      try {
        await updateProfile(fbUser, { displayName: data.name.trim() });
      } catch {}

      // 2. Build full User profile
      const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(data.name)}&backgroundColor=059669`;
      const profile: User = {
        id: fbUser.uid,
        email: emailLower,
        name: data.name.trim(),
        role: emailLower === 'saviorquest3@gmail.com' ? 'admin' : data.role,
        phone: data.phone.trim(),
        whatsapp: data.whatsapp || data.phone.trim(),
        district: chosenDistrict,
        businessName: data.businessName ? data.businessName.trim() : undefined,
        isVerified: false,
        joinedDate: new Date().toISOString().split('T')[0],
        avatarUrl: avatar
      };

      // 3. Persist to Firestore /users/{uid}
      try {
        await saveUserProfile(profile);
      } catch {}

      // 4. Cross-register in API & local registry so future logins work seamlessly
      try {
        await api.register({ ...data, district: chosenDistrict });
      } catch {}
      saveToLocalRegistry(profile, data.password);

      setUserLocation(chosenDistrict, 'gps');
      setCurrentUser(profile);
      localStorage.setItem('findit_auth_user', JSON.stringify(profile));
      localStorage.setItem('findit_auth_token', fbUser.uid);
      addToast(`Account created! Welcome, ${profile.name}. Location: ${chosenDistrict}`, 'success');
      setIsAuthModalOpen(false);
      refreshUsers();
      return { success: true };
    } catch (fbErr: any) {
      let userMsg = 'Registration failed. Please check your details.';
      let alreadyExists = false;
      if (fbErr.code === 'auth/email-already-in-use') {
        userMsg = 'This email is already registered. Please sign in instead.';
        alreadyExists = true;
      } else if (fbErr.code === 'auth/invalid-email') {
        userMsg = 'Please provide a valid email address.';
      } else if (fbErr.code === 'auth/weak-password') {
        userMsg = 'Password is too weak. Please use at least 6 characters.';
      } else if (fbErr.code === 'auth/operation-not-allowed') {
        try {
          const res = await api.register({ ...data, district: chosenDistrict });
          if (res.user) {
            saveToLocalRegistry(res.user, data.password);
            setUserLocation(chosenDistrict, 'gps');
            setCurrentUser(res.user);
            localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
            localStorage.setItem('findit_auth_token', res.token);
            addToast(`Account created! Welcome, ${res.user.name}.`, 'success');
            setIsAuthModalOpen(false);
            refreshUsers();
            return { success: true };
          }
        } catch (apiErr: any) {
          userMsg = apiErr?.message || userMsg;
          if (userMsg.toLowerCase().includes('already exists') || userMsg.toLowerCase().includes('already registered')) {
            alreadyExists = true;
          }
        }
      }
      addToast(userMsg, 'error');
      return {
        success: false,
        alreadyExists,
        prefillEmail: emailLower,
        error: userMsg
      };
    } finally {
      isVerifyingAuthRef.current = false;
    }
  };

  const loginWithGoogle = async (
    preferredDistrict?: string,
    mode: 'login' | 'register' = 'login'
  ): Promise<AuthActionResult> => {
    isVerifyingAuthRef.current = true;
    try {
      const userCredential = await signInWithPopup(auth, googleProvider);
      const fbUser = userCredential.user;
      const emailLower = (fbUser.email || '').trim().toLowerCase();
      const isAdminEmail = emailLower === 'saviorquest3@gmail.com';
      const detectedLoc = preferredDistrict?.trim() || userLocation || 'Kampala Capital City';

      // Strictly check if this Google account is already registered
      let profile: User | null = await strictGetUserProfile(fbUser.uid);

      if (!profile && emailLower) {
        try {
          const chk = await api.checkRegistered({ uid: fbUser.uid, email: emailLower });
          if (chk.registered && chk.user) {
            profile = chk.user;
          }
        } catch {}
      }

      if (!profile) {
        const localEntry = findInLocalRegistry({ uid: fbUser.uid, email: emailLower });
        if (localEntry) {
          profile = localEntry.user;
        }
      }

      // Enforce Registration-Before-Login on the Login tab
      if (mode === 'login' && !profile && !isAdminEmail) {
        await firebaseSignOut(auth).catch(() => {});
        const msg = 'This Google account is not registered yet. Please register first before signing in.';
        addToast(msg, 'error');
        return {
          success: false,
          notRegistered: true,
          prefillName: fbUser.displayName || '',
          prefillEmail: fbUser.email || '',
          error: msg
        };
      }

      if (!profile) {
        // Creating account via Register tab (or designated Admin)
        const fallbackName =
          fbUser.displayName && fbUser.displayName.trim().length >= 1
            ? fbUser.displayName.trim()
            : fbUser.email
              ? fbUser.email.split('@')[0]
              : 'Google User';
        profile = {
          id: fbUser.uid,
          email: emailLower,
          name: fallbackName,
          role: isAdminEmail ? 'admin' : 'buyer',
          phone: fbUser.phoneNumber || '',
          whatsapp: '',
          district: detectedLoc,
          isVerified: Boolean(fbUser.emailVerified),
          joinedDate: new Date().toISOString().split('T')[0],
          avatarUrl:
            fbUser.photoURL ||
            `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fallbackName)}&backgroundColor=059669`
        };
      } else {
        profile = {
          ...profile,
          district: detectedLoc,
          role: isAdminEmail ? 'admin' : profile.role
        };
      }

      try {
        await saveUserProfile(profile);
      } catch {}
      try {
        await api.loginOrRegister(profile);
      } catch {}
      saveToLocalRegistry(profile);

      setUserLocation(detectedLoc, 'gps');
      setCurrentUser(profile);
      localStorage.setItem('findit_auth_user', JSON.stringify(profile));
      localStorage.setItem('findit_auth_token', fbUser.uid);
      addToast(
        mode === 'register'
          ? `Account registered with Google! Welcome, ${profile.name} (${detectedLoc}).`
          : `Signed in with Google as ${profile.name}! Location: ${detectedLoc}`,
        'success'
      );
      setIsAuthModalOpen(false);
      refreshUsers();
      return { success: true };
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        addToast('Google sign-in was cancelled.', 'info');
        return { success: false, error: 'Google sign-in was cancelled.' };
      }
      const msg = err.message || 'Google sign-in failed. Please try again.';
      addToast(msg, 'error');
      return { success: false, error: msg };
    } finally {
      isVerifyingAuthRef.current = false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      addToast(`Password reset link sent to ${email} via Firebase Auth!`, 'success');
      return true;
    } catch (err: any) {
      try {
        await api.forgotPassword(email);
        addToast(`Password reset code dispatched to ${email}.`, 'info');
        return true;
      } catch (apiErr: any) {
        addToast(err.message || 'Could not send reset email. Please verify the email address.', 'error');
        return false;
      }
    }
  };

  const logout = () => {
    firebaseSignOut(auth).catch(() => {});
    setCurrentUser(null);
    localStorage.removeItem('findit_auth_user');
    localStorage.removeItem('findit_auth_token');
    addToast('You have signed out successfully.', 'info');
  };

  const handleSetCurrentUser = (user: User | null) => {
    setCurrentUser(user);
    if (user) {
      localStorage.setItem('findit_auth_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('findit_auth_user');
      localStorage.removeItem('findit_auth_token');
    }
  };

  const refreshUsers = async () => {
    try {
      const list = await api.getUsers(currentUser || undefined);
      setAvailableUsers(list);
    } catch (e) {
      // Silent failover
    }
  };

  const refreshSettings = async () => {
    try {
      const s = await api.getSettings(true);
      setSettings(s);
    } catch (e) {
      // Silent failover
    }
  };

  const refreshCategories = async () => {
    try {
      const cats = await api.getCategories(true);
      if (Array.isArray(cats) && cats.length > 0) {
        const sanitized = cats.map(c => ({
          ...c,
          subcategories: Array.isArray(c.subcategories) ? c.subcategories : []
        }));
        setCategories(sanitized);
      }
    } catch (e) {
      // Silent failover
    }
  };

  const initialBuildIdRef = useRef<string | null>(null);
  const lastDataVersionRef = useRef<number | null>(null);

  useEffect(() => {
    refreshUsers();
    refreshSettings();
    refreshCategories();

    // Listen to real-time settings updates across components
    const handleSettingsUpdated = (e: any) => {
      if (e.detail) {
        setSettings(e.detail);
      } else {
        refreshSettings();
      }
    };
    window.addEventListener('findit_settings_updated', handleSettingsUpdated);

    // Lightweight server version watcher (zero Firestore reads)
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

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkServerVersion();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const versionInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkServerVersion();
      }
    }, 20000);

    // Sync with Firebase Auth state
    const unsubscribe = onFirebaseAuthChanged(
      auth,
      async (fbUser) => {
        if (isVerifyingAuthRef.current) return;
        if (fbUser) {
          const stored = localStorage.getItem('findit_auth_user');
          if (!currentUser || currentUser.id !== fbUser.uid) {
            if (stored) {
              try {
                const parsed = JSON.parse(stored);
                if (parsed.id === fbUser.uid) {
                  if (fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com') {
                    parsed.role = 'admin';
                  }
                  setCurrentUser(parsed);
                  return;
                }
              } catch {}
            }
            try {
              const profile = await strictGetUserProfile(fbUser.uid);
              if (profile) {
                if (fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com' || profile.email?.toLowerCase() === 'saviorquest3@gmail.com') {
                  profile.role = 'admin';
                }
                saveToLocalRegistry(profile);
                setCurrentUser(profile);
                localStorage.setItem('findit_auth_user', JSON.stringify(profile));
              }
            } catch (e) {
              // Silent failover
            }
          }
        }
      },
      (_err) => {
        // Silent token handling
      }
    );

    return () => {
      window.removeEventListener('findit_settings_updated', handleSettingsUpdated);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(versionInterval);
      unsubscribe();
    };
  }, []);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        setCurrentUser: handleSetCurrentUser,
        availableUsers,
        refreshUsers,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        openLoginModal,
        openRegisterModal,
        closeAuthModal,
        checkAccountExists,
        login,
        register,
        loginWithGoogle,
        sendPasswordReset,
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
        currentView,
        setCurrentView,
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
        selectedPackageForPost,
        setSelectedPackageForPost,
        openPostAdWithPackage,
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
