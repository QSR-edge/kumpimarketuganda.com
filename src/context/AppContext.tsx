import React, { createContext, useContext, useState, useEffect } from 'react';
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
  getUserProfile,
  saveUserProfile
} from '../lib/firebase';
import { detectBrowserGpsLocation } from '../lib/location';
import { INITIAL_SETTINGS, INITIAL_CATEGORIES } from '../data/initialData';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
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
  login: (identifier: string, password: string) => Promise<boolean>;
  register: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'buyer' | 'seller';
    district?: string;
    whatsapp?: string;
    businessName?: string;
  }) => Promise<boolean>;
  loginWithGoogle: (preferredDistrict?: string) => Promise<boolean>;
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
      const result = await detectBrowserGpsLocation();
      if (result) {
        setUserLocation(result.district, 'gps');
        addToast(`GPS Active: ${result.district} (Recommending nearest products)`, 'success');
        return result.district;
      } else {
        addToast('GPS unavailable or permission not granted. Please select your district.', 'info');
        return null;
      }
    } catch (err: any) {
      addToast('GPS unavailable. Please select your district.', 'info');
      return null;
    } finally {
      setIsDetectingGps(false);
    }
  };

  useEffect(() => {
    if (currentUser?.district) {
      setUserLocation(currentUser.district, 'manual');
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

  const login = async (identifier: string, password: string): Promise<boolean> => {
    const isEmail = identifier.includes('@');

    // Attempt Firebase Email Authentication if it's an email format
    if (isEmail) {
      try {
        const userCredential = await signInWithEmailAndPassword(auth, identifier.trim().toLowerCase(), password);
        const fbUser = userCredential.user;

        // Fetch or create profile in Firestore
        let profile: User | null = null;
        try {
          profile = await getUserProfile(fbUser.uid);
        } catch (e) {
          // Silent fallback
        }
        if (!profile) {
          const fallbackName = (fbUser.displayName && fbUser.displayName.trim().length >= 1)
            ? fbUser.displayName.trim()
            : identifier.split('@')[0];
          profile = {
            id: fbUser.uid,
            email: fbUser.email || identifier,
            name: fallbackName,
            role: 'buyer',
            phone: '',
            whatsapp: '',
            district: 'Kampala Capital City',
            isVerified: Boolean(fbUser.emailVerified),
            joinedDate: new Date().toISOString().split('T')[0],
            avatarUrl: fbUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fallbackName)}&backgroundColor=059669`
          };
          try {
            await saveUserProfile(profile);
          } catch (e) {
            // Silent fallback
          }
        }

        if (profile) {
          if (profile.email?.toLowerCase() === 'saviorquest3@gmail.com') {
            profile.role = 'admin';
          }
          setCurrentUser(profile);
          localStorage.setItem('findit_auth_user', JSON.stringify(profile));
          localStorage.setItem('findit_auth_token', fbUser.uid);
          addToast(`Welcome back, ${profile.name}! (Firebase Auth)`, 'success');
          setIsAuthModalOpen(false);
          refreshUsers();
          return true;
        }
        return false;
      } catch (fbErr: any) {
        // Fallback to local server in case user signed up before or used seed demo account
        try {
          const res = await api.login(identifier, password);
          if (res.user) {
            setCurrentUser(res.user);
            localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
            localStorage.setItem('findit_auth_token', res.token);
            addToast(res.message || `Welcome back, ${res.user.name}!`, 'success');
            setIsAuthModalOpen(false);
            refreshUsers();
            return true;
          }
        } catch {}

        let userMsg = 'Invalid login credentials. Please check your email and password.';
        if (fbErr.code === 'auth/user-not-found') {
          userMsg = 'No account found with this email in Firebase. Please register first.';
        } else if (fbErr.code === 'auth/wrong-password' || fbErr.code === 'auth/invalid-credential') {
          userMsg = 'Incorrect password. Please verify and try again.';
        } else if (fbErr.code === 'auth/operation-not-allowed') {
          userMsg = 'Email/Password sign-in needs to be enabled in Firebase Console (Authentication > Sign-in method).';
        } else if (fbErr.code === 'auth/too-many-requests') {
          userMsg = 'Too many attempts. Please try again in a few moments.';
        }
        addToast(userMsg, 'error');
        return false;
      }
    } else {
      // Identifier is a phone number or username: use API
      try {
        const res = await api.login(identifier, password);
        if (res.user) {
          setCurrentUser(res.user);
          localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
          localStorage.setItem('findit_auth_token', res.token);
          addToast(res.message || `Welcome back, ${res.user.name}!`, 'success');
          setIsAuthModalOpen(false);
          refreshUsers();
          return true;
        }
        return false;
      } catch (err: any) {
        addToast(err.message || 'Login failed. Please check your credentials.', 'error');
        return false;
      }
    }
    return false;
  };

  const register = async (data: Parameters<AppContextType['register']>[0]): Promise<boolean> => {
    try {
      // 1. Create account in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        data.email.trim().toLowerCase(),
        data.password
      );
      const fbUser = userCredential.user;

      // Update Firebase Auth user display name
      try {
        await updateProfile(fbUser, { displayName: data.name.trim() });
      } catch (e) {
        // Silent fallback
      }

      // 2. Build full User profile conforming to blueprint
      const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(data.name)}&backgroundColor=059669`;
      const profile: User = {
        id: fbUser.uid,
        email: data.email.trim().toLowerCase(),
        name: data.name.trim(),
        role: data.role,
        phone: data.phone.trim(),
        whatsapp: data.whatsapp || data.phone.trim(),
        district: data.district || 'Kampala Capital City',
        businessName: data.businessName ? data.businessName.trim() : undefined,
        isVerified: false,
        joinedDate: new Date().toISOString().split('T')[0],
        avatarUrl: avatar
      };

      // 3. Persist to Firestore /users/{uid}
      try {
        await saveUserProfile(profile);
      } catch (firestoreErr) {
        // Silent fallback
      }

      // 4. Cross-register in API for server-side mock compatibility
      try {
        await api.register(data);
      } catch {}

      setCurrentUser(profile);
      localStorage.setItem('findit_auth_user', JSON.stringify(profile));
      localStorage.setItem('findit_auth_token', fbUser.uid);
      addToast(`Account created via Firebase Auth! Welcome, ${profile.name}.`, 'success');
      setIsAuthModalOpen(false);
      refreshUsers();
      return true;
    } catch (fbErr: any) {
      let userMsg = 'Registration failed. Please check your details.';
      if (fbErr.code === 'auth/email-already-in-use') {
        userMsg = 'This email is already registered. Please sign in instead.';
      } else if (fbErr.code === 'auth/invalid-email') {
        userMsg = 'Please provide a valid email address.';
      } else if (fbErr.code === 'auth/weak-password') {
        userMsg = 'Password is too weak. Please use at least 6 characters.';
      } else if (fbErr.code === 'auth/operation-not-allowed') {
        userMsg = 'Email/Password sign-up is not yet enabled in the Firebase Console. Trying fallback registration...';
        // Fallback so the user can test immediately
        try {
          const res = await api.register(data);
          if (res.user) {
            setCurrentUser(res.user);
            localStorage.setItem('findit_auth_user', JSON.stringify(res.user));
            localStorage.setItem('findit_auth_token', res.token);
            addToast(`Account created (${res.user.name})! Note: Enable Email provider in Firebase Console.`, 'info');
            setIsAuthModalOpen(false);
            refreshUsers();
            return true;
          }
        } catch {}
      }
      addToast(userMsg, 'error');
      return false;
    }
  };

  const loginWithGoogle = async (preferredDistrict?: string): Promise<boolean> => {
    try {
      const userCredential = await signInWithPopup(auth, googleProvider);
      const fbUser = userCredential.user;

      let profile: User | null = null;
      try {
        profile = await getUserProfile(fbUser.uid);
      } catch (e) {
        // Silent fallback
      }
      if (!profile) {
        const fallbackName = (fbUser.displayName && fbUser.displayName.trim().length >= 1)
          ? fbUser.displayName.trim()
          : (fbUser.email ? fbUser.email.split('@')[0] : 'Google User');
        const chosenLoc = preferredDistrict?.trim() || userLocation || 'Kampala Capital City';
        const isAdminEmail = fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com';
        profile = {
          id: fbUser.uid,
          email: fbUser.email || '',
          name: fallbackName,
          role: isAdminEmail ? 'admin' : 'buyer',
          phone: fbUser.phoneNumber || '',
          whatsapp: '',
          district: chosenLoc,
          isVerified: Boolean(fbUser.emailVerified),
          joinedDate: new Date().toISOString().split('T')[0],
          avatarUrl: fbUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fallbackName)}&backgroundColor=059669`
        };
        try {
          await saveUserProfile(profile);
        } catch (e) {
          // Silent fallback
        }
      } else {
        if (fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com' || profile.email?.toLowerCase() === 'saviorquest3@gmail.com') {
          profile.role = 'admin';
        }
        if (preferredDistrict && profile.district !== preferredDistrict) {
          profile = { ...profile, district: preferredDistrict };
          try {
            await saveUserProfile(profile);
          } catch (e) {
            // Silent fallback
          }
        }
      }

      if (profile?.district) {
        setUserLocation(profile.district, 'manual');
      }

      if (fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com') {
        profile.role = 'admin';
      }

      setCurrentUser(profile);
      localStorage.setItem('findit_auth_user', JSON.stringify(profile));
      localStorage.setItem('findit_auth_token', fbUser.uid);
      addToast(`Signed in with Google as ${profile.name}! Nearest to ${profile.district || 'Uganda'}.`, 'success');
      setIsAuthModalOpen(false);
      refreshUsers();
      return true;
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        addToast('Google sign-in was cancelled.', 'info');
        return false;
      }
      addToast(err.message || 'Google sign-in failed. Please try again.', 'error');
      return false;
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
      const cats = await api.getCategories();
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

    // Sync with Firebase Auth state
    const unsubscribe = onFirebaseAuthChanged(
      auth,
      async (fbUser) => {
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
              const profile = await getUserProfile(fbUser.uid);
              if (profile) {
                if (fbUser.email?.toLowerCase() === 'saviorquest3@gmail.com' || profile.email?.toLowerCase() === 'saviorquest3@gmail.com') {
                  profile.role = 'admin';
                }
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
