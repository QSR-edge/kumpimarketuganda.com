import React, { Component, ErrorInfo, ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ACCOUNT_WORKER_BASE, api, clearActiveCheckoutContext, getActiveCheckoutContext, saveUserToD1 } from './lib/api';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  firebaseSignOut,
  onFirebaseAuthChanged,
  ensureAuthPersistence,
  waitForFirebaseAuthReady,
  FirebaseUser
} from './lib/firebase';
import { GMAIL_ONLY_ERROR, isAllowedGmailEmail } from './lib/sanitize';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { ToastContainer } from './components/ToastContainer';
import { Footer } from './components/Footer';
import { inferRegionFromDistrict } from './lib/packages';
import { Home, Compass, PlusCircle, Bell, LayoutDashboard, MessageCircle } from 'lucide-react';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      // One retry helps on flaky mobile connections without stalling forever.
      await new Promise((resolve) => setTimeout(resolve, 600));
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  });
}

const RecentAdsView = lazyWithRetry(() => import('./components/RecentAdsView').then((m) => ({ default: m.RecentAdsView })));
const CommunityGuidelinesView = lazyWithRetry(() => import('./components/CommunityGuidelinesView').then((m) => ({ default: m.CommunityGuidelinesView })));
const PublicLegalPage = lazyWithRetry(() => import('./components/PublicLegalPage').then((m) => ({ default: m.PublicLegalPage })));
const InformationCentre = lazyWithRetry(() => import('./components/InformationCentre').then((m) => ({ default: m.InformationCentre })));
const PostAdWizardModal = lazyWithRetry(() => import('./components/PostAdWizardModal').then((m) => ({ default: m.PostAdWizardModal })));
const ListingDetailModal = lazyWithRetry(() => import('./components/ListingDetailModal').then((m) => ({ default: m.ListingDetailModal })));
const BannedAccountGate = lazyWithRetry(() => import('./components/BannedAccountGate').then((m) => ({ default: m.BannedAccountGate })));
const SearchResultsView = lazyWithRetry(() => import('./components/SearchResultsView').then((m) => ({ default: m.SearchResultsView })));
const WantedRequestsView = lazyWithRetry(() => import('./components/WantedRequestsView').then((m) => ({ default: m.WantedRequestsView })));
const InboxView = lazyWithRetry(() => import('./components/InboxView').then((m) => ({ default: m.InboxView })));
const MyDashboard = lazyWithRetry(() => import('./components/MyDashboard').then((m) => ({ default: m.MyDashboard })));
const BuyerDashboard = lazyWithRetry(() => import('./components/BuyerDashboard').then((m) => ({ default: m.BuyerDashboard })));
const AdminDashboard = lazyWithRetry(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const WorkerDashboard = lazyWithRetry(() => import('./components/WorkerDashboard').then((m) => ({ default: m.WorkerDashboard })));
const HowItWorksModal = lazyWithRetry(() => import('./components/HowItWorksModal').then((m) => ({ default: m.HowItWorksModal })));
const PricingPackagesModal = lazyWithRetry(() => import('./components/PricingPackagesModal').then((m) => ({ default: m.PricingPackagesModal })));
const ReportListingModal = lazyWithRetry(() => import('./components/ReportListingModal').then((m) => ({ default: m.ReportListingModal })));
const AuthModal = lazyWithRetry(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const InstallAppModal = lazyWithRetry(() => import('./components/InstallAppModal').then((m) => ({ default: m.InstallAppModal })));
const ContactSupportModal = lazyWithRetry(() => import('./components/ContactSupportModal').then((m) => ({ default: m.ContactSupportModal })));
const PrivacySafetyModal = lazyWithRetry(() => import('./components/PrivacySafetyModal').then((m) => ({ default: m.PrivacySafetyModal })));
const SubscriptionGateModal = lazyWithRetry(() => import('./components/SubscriptionGateModal').then((m) => ({ default: m.SubscriptionGateModal })));

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  componentStack: string;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', componentStack: '' };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.stack || error?.message || String(error)
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
    this.setState({ componentStack: errorInfo?.componentStack || '' });
  }

  handleReload = async () => {
    try {
      this.setState({ hasError: false });
      if (typeof window !== 'undefined') {
        if ('caches' in window) {
          try {
            const keys = await window.caches.keys();
            await Promise.all(keys.map(k => window.caches.delete(k)));
          } catch {}
        }
        if ('serviceWorker' in navigator) {
          try {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.unregister()));
          } catch {}
        }
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <img
              src="/pwa-192x192.png"
              alt="Kumpi Market Uganda"
              className="mx-auto mb-4 h-16 w-16 rounded-full object-contain"
            />
            <h1 className="mb-2 text-base font-black text-slate-900">Kumpi Market Uganda</h1>
            <p className="mb-5 text-sm text-slate-600">The marketplace could not load. Please try again.</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-md"
            >
              Reload Application
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

class SafeBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('SafeBoundary caught:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="m-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          This section could not load. Please refresh the page and try again.
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const {
    currentUser,
    currentView,
    setCurrentView,
    selectedListingId,
    setSelectedListingId,
    isPostingAd,
    setIsPostingAd,
    openUploadFlow,
    userSubscription,
    refreshUserSubscription,
    openSubscriptionCheckout,
    triggerDataRefresh,
    addToast,
    resetSearch,
    isInstallModalOpen,
    setIsInstallModalOpen,
    isHowItWorksOpen,
    isPricingOpen,
    isContactSupportOpen,
    setIsContactSupportOpen,
    isPrivacySafetyOpen,
    subscriptionGateOpen,
    reportListingTarget,
    needsOnboarding,
    isAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    setIsAuthModalOpen
  } = useApp();

  useEffect(() => {
    if (currentView === 'worker_dashboard' && currentUser?.role !== 'worker') {
      setCurrentView('home');
    }
  }, [currentView, currentUser?.role, setCurrentView]);

  const isAccountLocked = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')
  );
  // Map existing screens to real URLs without changing their components or data flows.
  // Admin Panel intentionally keeps its existing URL/behavior.
  const viewPaths: Record<string, string> = {
    home: '/',
    community_guidelines: '/community-guidelines',
    privacy_policy: '/privacy-policy',
    terms: '/terms',
    recent_ads: '/marketplace',
    search: '/search',
    wanted: '/wanted',
    inbox: '/inbox',
    my_dashboard: '/dashboard',
    seller_dashboard: '/dashboard',
    buyer_dashboard: '/buyer-dashboard',
    worker_dashboard: '/worker-dashboard'
  };
  // The admin panel is intentionally excluded from public URL routing.
  const pathViews: Record<string, typeof currentView> = {
    '/': 'home',
    '/community-guidelines': 'community_guidelines',
    '/privacy-policy': 'privacy_policy',
    '/terms': 'terms',
    '/marketplace': 'recent_ads',
    '/search': 'search',
    '/wanted': 'wanted',
    '/inbox': 'inbox',
    '/dashboard': 'my_dashboard',
    '/buyer-dashboard': 'buyer_dashboard',
    '/worker-dashboard': 'worker_dashboard'
  };
  const resolvePathView = (path: string): typeof currentView | undefined => {
    const normalized = path.replace(/\/+$/, '') || '/';
    if (pathViews[normalized]) return pathViews[normalized];
    if (normalized.startsWith('/inbox/')) return 'inbox';
    if (normalized.startsWith('/dashboard/')) return 'my_dashboard';
    if (normalized.startsWith('/buyer-dashboard/')) return 'buyer_dashboard';
    return undefined;
  };
  const lastBrowserViewRef = useRef(currentView);
  const skipBrowserPushRef = useRef(false);

  // Support opening a feature URL directly or refreshing it.
  useEffect(() => {
    const productMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productMatch) setSelectedListingId(decodeURIComponent(productMatch[1]));
    const initialPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (initialPath === '/register' || initialPath === '/sign-in') {
      setAuthModalMode(initialPath === '/register' ? 'register' : 'login');
      setIsAuthModalOpen(true);
    }
    const initialView = resolvePathView(initialPath);
    if (initialView && initialView !== currentView) {
      skipBrowserPushRef.current = true;
      lastBrowserViewRef.current = initialView;
      setCurrentView(initialView);
    }
    // The posting wizard remains the existing modal workflow, but is addressable at /post.
    if (initialPath === '/post') {
      void openUploadFlow();
    }
  }, []);

  // Browser Back, Android system Back and Android edge-swipe share browser history.
  useEffect(() => {
    const handleBrowserBack = (event: PopStateEvent) => {
      const productMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/);
      setSelectedListingId(productMatch ? decodeURIComponent(productMatch[1]) : null);
      const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (normalizedPath === '/register' || normalizedPath === '/sign-in') {
        setAuthModalMode(normalizedPath === '/register' ? 'register' : 'login');
        setIsAuthModalOpen(true);
      } else if (isAuthModalOpen) {
        setIsAuthModalOpen(false);
      }
      if (normalizedPath !== '/post' && isPostingAd) setIsPostingAd(false);
      const stateView = event.state?.kmuView;
      const pathView = resolvePathView(normalizedPath);
      const targetView = typeof stateView === 'string'
        ? stateView as typeof currentView
        : pathView;
      if (targetView && targetView !== lastBrowserViewRef.current) {
        skipBrowserPushRef.current = true;
        lastBrowserViewRef.current = targetView;
        setCurrentView(targetView);
      }
    };
    window.addEventListener('popstate', handleBrowserBack);
    return () => window.removeEventListener('popstate', handleBrowserBack);
  }, [isPostingAd, setIsPostingAd, isAuthModalOpen, setAuthModalMode, setIsAuthModalOpen]);

  useEffect(() => {
    if (skipBrowserPushRef.current) {
      // Keep the requested nested URL while the initial route is being applied.
      // The first render still has the previous view state, so do not consume the
      // skip flag until React has rendered the view represented by the current URL.
      if (resolvePathView(window.location.pathname) !== currentView) return;
      skipBrowserPushRef.current = false;
      lastBrowserViewRef.current = currentView;
      return;
    }
    if (lastBrowserViewRef.current === currentView) return;

    // A nested dashboard or inbox URL can change its internal section without
    // changing currentView. Never collapse that URL to the section's base path.
    if (resolvePathView(window.location.pathname) === currentView) {
      lastBrowserViewRef.current = currentView;
      return;
    }

    lastBrowserViewRef.current = currentView;
    const nextPath = viewPaths[currentView];
    try {
      window.history.pushState(
        { ...(window.history.state || {}), kmuApp: true, kmuView: currentView },
        document.title,
        nextPath ? nextPath + window.location.search + window.location.hash : window.location.href
      );
    } catch {}
  }, [currentView]);

  // Dedicated URLs reuse the existing authentication modal and Firebase flows.
  // Keep page metadata and canonical URLs aligned with the actual public route.
  useEffect(() => {
    const authPath = isAuthModalOpen ? (authModalMode === 'register' ? '/register' : authModalMode === 'login' ? '/sign-in' : null) : null;
    let currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (authPath && currentPath !== authPath) {
      window.history.pushState({ ...(window.history.state || {}), kmuAuth: true }, document.title, authPath);
      currentPath = authPath;
    } else if (!authPath && (currentPath === '/register' || currentPath === '/sign-in')) {
      window.history.replaceState({ ...(window.history.state || {}), kmuAuth: false }, document.title, '/');
      currentPath = '/';
    }

    const routeMeta: Record<string, { title: string; description: string }> = {
      '/': {
        title: 'Kumpi Market Uganda | Online Marketplace to Buy & Sell in Uganda',
        description: 'Buy and sell products and services across Uganda on Kumpi Market Uganda. Browse local listings, discover items near you and connect directly with advertisers.'
      },
      '/marketplace': {
        title: 'Browse Recent Ads in Uganda | Kumpi Market Uganda',
        description: 'Browse recent products and service adverts across Uganda. Discover local listings, compare details and connect directly with advertisers on Kumpi Market Uganda.'
      },
      '/wanted': {
        title: 'Wanted Ads in Uganda | Find Buyer Requests | Kumpi Market Uganda',
        description: 'Explore wanted ads and buyer requests across Uganda, or let sellers discover what people are looking for on Kumpi Market Uganda.'
      },
      '/community-guidelines': {
        title: 'Community Guidelines | Kumpi Market Uganda',
        description: 'Read Kumpi Market Uganda community guidelines for safe, respectful and responsible buying, selling and advertising.'
      },
      '/privacy-policy': {
        title: 'Privacy Policy | Kumpi Market Uganda',
        description: 'Read how Kumpi Market Uganda collects, uses, stores and protects personal information when you use our online marketplace.'
      },
      '/terms': {
        title: 'Terms and Conditions | Kumpi Market Uganda',
        description: 'Read the terms governing accounts, advertisements, payments and use of the Kumpi Market Uganda marketplace.'
      },
      '/register': {
        title: 'Register | Kumpi Market Uganda',
        description: 'Create your Kumpi Market Uganda account to buy and sell products and services across Uganda.'
      },
      '/sign-in': {
        title: 'Sign In | Kumpi Market Uganda',
        description: 'Sign in to your Kumpi Market Uganda account to manage listings, messages and marketplace activity.'
      },
      '/search': {
        title: 'Search Listings | Kumpi Market Uganda',
        description: 'Search products and services advertised across Uganda on Kumpi Market Uganda.'
      }
    };
    const isPrivatePath = /^\/(dashboard|buyer-dashboard|worker-dashboard|inbox|post|admin)(\/|$)/.test(currentPath);
    const isSearchPath = currentPath === '/search';
    const isProductPath = /^\/product\/[^/]+$/.test(currentPath);
    const meta = routeMeta[currentPath] || (isProductPath
      ? { title: 'Marketplace Listing | Kumpi Market Uganda', description: 'View listing details and contact the advertiser on Kumpi Market Uganda.' }
      : routeMeta['/']);
    const canonicalPath = isPrivatePath ? '/' : currentPath;
    const canonicalUrl = 'https://www.kumpimarketuganda.com' + canonicalPath;
    const robotsContent = isPrivatePath || isSearchPath
      ? 'noindex,follow'
      : 'index,follow,max-image-preview:large';

    document.title = meta.title;
    const setMeta = (selector: string, attribute: string, value: string) => {
      let tag = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!tag) {
        tag = document.createElement('meta');
        const match = selector.match(/\[(name|property)="([^"]+)"\]/);
        if (match) tag.setAttribute(match[1], match[2]);
        document.head.appendChild(tag);
      }
      tag.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[name="robots"]', 'content', robotsContent);
    setMeta('meta[property="og:site_name"]', 'content', 'Kumpi Market Uganda');
    setMeta('meta[property="og:type"]', 'content', 'website');
    setMeta('meta[property="og:title"]', 'content', meta.title);
    setMeta('meta[property="og:description"]', 'content', meta.description);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image');
    setMeta('meta[name="twitter:title"]', 'content', meta.title);
    setMeta('meta[name="twitter:description"]', 'content', meta.description);
    setMeta('meta[name="twitter:url"]', 'content', canonicalUrl);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
  }, [isAuthModalOpen, authModalMode, currentView, selectedListingId]);

  // Keep the existing posting wizard in sync with the browser URL.
  const postRouteOriginRef = useRef<string>('/');
  useEffect(() => {
    if (isPostingAd) {
      if (window.location.pathname !== '/post') {
        postRouteOriginRef.current = window.location.pathname + window.location.search + window.location.hash;
        window.history.pushState(
          { ...(window.history.state || {}), kmuApp: true, kmuPost: true },
          document.title,
          '/post'
        );
      }
      return;
    }
    if (window.location.pathname === '/post') {
      const fallbackPath = postRouteOriginRef.current || '/';
      window.history.replaceState(
        { ...(window.history.state || {}), kmuApp: true },
        document.title,
        fallbackPath
      );
    }
  }, [isPostingAd]);

  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
  useEffect(() => {
    const refreshInboxCount = () => {
      try {
        const notificationTotal = Number(localStorage.getItem(`kmu_notification_total_${currentUser?.id || ''}`) || 0);
        const messageUnread = Number(localStorage.getItem('kmu_inbox_unread_count') || 0);
        const count = Number.isFinite(notificationTotal) && notificationTotal > 0 ? notificationTotal : messageUnread;
        setInboxUnreadCount(Number.isFinite(count) ? Math.max(0, count) : 0);
      } catch { setInboxUnreadCount(0); }
    };
    refreshInboxCount();
    window.addEventListener('kmu-inbox-count', refreshInboxCount);
    window.addEventListener('focus', refreshInboxCount);
    return () => {
      window.removeEventListener('kmu-inbox-count', refreshInboxCount);
      window.removeEventListener('focus', refreshInboxCount);
    };
  }, [currentUser?.id]);

  const canPostAds =
    !currentUser ||
    currentUser.role === 'admin' ||
    (!isAccountLocked && currentUser.permissions?.canPostAds !== false);

  useEffect(() => {
    if (needsOnboarding) {
      setAuthModalMode('complete_onboarding');
      setIsAuthModalOpen(true);
    }
  }, [needsOnboarding]);

  const isPostingAdRef = useRef(isPostingAd);
  useEffect(() => {
    isPostingAdRef.current = isPostingAd;
  }, [isPostingAd]);

  // Silent Background OTA Update System for APK & Computer App:
  // Checks lightweight static /version.json on app launch, foreground return, and every 15 mins.
  // When a new Cloudflare Pages deploy is detected and user isn't mid-checkout, silently refreshes to show new features.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.includes('.run.app')) return;

    let knownVersion: string = typeof __APP_BUILD_VERSION__ !== 'undefined' ? __APP_BUILD_VERSION__ : '';
    let pendingReload = false;

    const checkForUpdate = async () => {
      try {
        const res = await fetch(`/version.json?t=${Math.floor(Date.now() / 60000)}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        const data = await res.json();
        const remoteVersion = typeof data?.version === 'string' ? data.version : '';
        if (!remoteVersion) return;

        if (!knownVersion) {
          knownVersion = remoteVersion;
          return;
        }

        if (remoteVersion !== knownVersion) {
          if (isPostingAdRef.current) {
            pendingReload = true;
            return;
          }
          window.location.reload();
        }
      } catch {
        // Silent ignore when offline
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (pendingReload && !isPostingAdRef.current) {
          window.location.reload();
          return;
        }
        void checkForUpdate();
      }
    };

    const initialTimer = window.setTimeout(() => {
      void checkForUpdate();
    }, 3000);
    const intervalTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    }, 15 * 60 * 1000);

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Capture ambassador referral link parameter (?ref=USER_ID or ?ambassador=USER_ID)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const search = window.location.search;
      if (!search) return;
      const params = new URLSearchParams(search);
      const refCode = params.get('ref') || params.get('ambassador');
      if (refCode) {
        localStorage.setItem('kmu_referral_code', refCode.trim());
      }
    } catch {}
  }, []);

  // Auto-detect redirect from Jjuma, Flutterwave, or PesaPal and strictly verify before instant posting
  useEffect(() => {
    const verifyGatewayReturn = async () => {
      try {
        const search = window.location.search;
        if (!search) return;
        const params = new URLSearchParams(search);

        const isPayReturn =
          params.get('kmu_pay_return') === '1' ||
          params.get('jjuma_verified') === 'true' ||
          Boolean(params.get('payment')) ||
          Boolean(params.get('ref')) ||
          Boolean(params.get('transaction_id')) ||
          Boolean(params.get('OrderTrackingId')) ||
          Boolean(params.get('tx_ref')) ||
          Boolean(params.get('slug'));

        const urlStatus = (params.get('status') || params.get('payment') || '').toLowerCase();
        const viewParam = params.get('view');

        if (!isPayReturn && !urlStatus && viewParam !== 'dashboard') {
          return;
        }

        const activeCtx = getActiveCheckoutContext();
        const slug = params.get('slug') || activeCtx?.slug || params.get('listing_id') || '';
        const ref = params.get('ref') || params.get('tx_ref') || activeCtx?.referenceCode || activeCtx?.reference || '';
        const providerTxnId = params.get('transaction_id') || '';
        const orderTrackingId = params.get('OrderTrackingId') || '';

        window.history.replaceState({}, document.title, window.location.pathname);

        if (urlStatus === 'cancelled' || urlStatus === 'canceled' || urlStatus === 'failed') {
          addToast('Payment was cancelled or incomplete. Your draft remains saved for retry.', 'error');
          return;
        }

        if (slug || ref || providerTxnId || orderTrackingId) {
          addToast('Verifying payment with Jjuma Pay...', 'info');
          await waitForFirebaseAuthReady().catch(() => {});
          const statusRes = await api.jjumaProxyStatus({
            slug: slug || undefined,
            ref: ref || undefined,
            clientRequestId: activeCtx?.clientRequestId,
            providerTxnId: providerTxnId || undefined,
            orderTrackingId: orderTrackingId || undefined
          }).catch(() => null);

          if (statusRes?.verified) {
            if (
              (activeCtx?.type === 'subscription' ||
                activeCtx?.type === 'subscription_renewal' ||
                activeCtx?.type === 'subscription_upgrade') &&
              activeCtx.subscriptionPackageId
            ) {
              await api.activateSubscription(
                {
                  packageId: activeCtx.subscriptionPackageId,
                  mode: activeCtx.subscriptionMode || 'purchase',
                  transactionId: slug || undefined,
                  jjumaTransactionId: slug || undefined,
                  paymentReference: statusRes.referenceCode || ref || undefined,
                  jjumaReference: statusRes.referenceCode || ref || undefined,
                  clientRequestId: activeCtx.clientRequestId
                },
                currentUser
              );
              clearActiveCheckoutContext();
              await refreshUserSubscription();
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Your package subscription is now active.', 'success');
              return;
            }
            if (activeCtx?.type === 'boost' && activeCtx.boostListing) {
              await api.boostListing(
                activeCtx.boostListing,
                {
                  feePaidUgx: activeCtx.feePaidUgx || 4000,
                  durationDays: activeCtx.durationDays || 14,
                  jjumaTransactionId: slug || undefined,
                  jjumaReference: statusRes.referenceCode || ref || undefined,
                  clientRequestId: activeCtx.clientRequestId
                },
                currentUser ||
                  ({
                    id: activeCtx.boostListing.sellerId,
                    name: activeCtx.boostListing.sellerName,
                    role: 'seller'
                  } as any)
              );
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Your listing is now live on the homepage rotating banner.', 'success');
              return;
            }
            if (activeCtx?.type === 'renewal' && activeCtx.renewalListing) {
              await api.activateVerifiedRenewal(
                activeCtx.renewalListing,
                activeCtx.feePaidUgx || 2000,
                {
                  jjumaTransactionId: slug || undefined,
                  jjumaReference: statusRes.referenceCode || ref || undefined,
                  clientRequestId: activeCtx.clientRequestId
                }
              );
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Your advertisement has been renewed for 30 days.', 'success');
              return;
            }
            if (statusRes.listing) {
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast(`Payment verified! Advertisement "${statusRes.listing.title}" is now live.`, 'success');
              return;
            }
            if (activeCtx?.draftAd) {
              const liveAd = await api.activateVerifiedDraftListing(
                {
                  ...activeCtx.draftAd,
                  jjumaTransactionId: activeCtx.draftAd.jjumaTransactionId || slug || undefined,
                  jjumaReference: activeCtx.draftAd.jjumaReference || statusRes.referenceCode || ref || undefined,
                  clientRequestId: activeCtx.draftAd.clientRequestId || activeCtx.clientRequestId
                },
                activeCtx.feePaidUgx || 5000,
                activeCtx.durationDays || 30
              );
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast(`Payment verified! Advertisement "${liveAd.title}" is now live.`, 'success');
              return;
            }
            const fallbackVerify = await api.verifyJjumaPayment(slug || ref).catch(() => null);
            if (fallbackVerify?.verified) {
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Advertisement is now live.', 'success');
              return;
            }
          }

          if (slug) {
            const legacyVerify = await api.verifyJjumaPayment(slug).catch(() => null);
            if (legacyVerify?.verified) {
              clearActiveCheckoutContext();
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Advertisement is now live.', 'success');
              return;
            }
          }

          if (isPayReturn || ['success', 'successful', 'completed'].includes(urlStatus)) {
            addToast('Payment confirmation is still processing. Please click Verify Status once confirmed.', 'info');
            setCurrentView('my_dashboard');
            return;
          }
        }

        if (viewParam === 'dashboard') {
          setIsPostingAd(false);
          setCurrentView('my_dashboard');
          triggerDataRefresh();
        }
      } catch {
        // ignore malformed URL params
      }
    };

    void verifyGatewayReturn();
  }, []);

  if (window.location.pathname.replace(/\/+$/, '').startsWith('/information-centre')) {
    return (
      <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}>
        <InformationCentre />
      </Suspense>
    );
  }

  if (isAccountLocked) {
    return (
      <React.Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}>
        <BannedAccountGate />
        <ToastContainer />
      </React.Suspense>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-[#e9eef4] text-slate-900 w-full max-w-full min-w-0"
      style={{ backgroundColor: '#e9eef4', color: '#0f172a' }}
    >
      {/* Top Bar */}
      <Header />

      {/* Persistent floating Help entry point for Kumpi Support */}
      <button
        type="button"
        onClick={() => setIsContactSupportOpen(true)}
        aria-label="Open Kumpi Market Uganda Help and Support"
        title="Help & Support"
        className="fixed right-4 bottom-20 md:bottom-6 z-[60] inline-flex min-h-12 items-center gap-2 rounded-full border border-orange-700 bg-orange-600 px-4 py-3 text-sm font-extrabold text-white shadow-xl transition-all hover:-translate-y-0.5 hover:bg-orange-700 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-orange-300"
      >
        <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>Help</span>
      </button>
      {currentUser?.role === 'worker' && currentView !== 'worker_dashboard' && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-center">
          <button type="button" onClick={() => setCurrentView('worker_dashboard')} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white">Open Worker Dashboard</button>
        </div>
      )}

      {/* Subtle Pre-Expiry Notification Strip when Subscription is <= 7 days remaining */}
      {userSubscription?.isActive && userSubscription.isExpiringSoon && userSubscription.subscription && (
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-center gap-2.5">
            <span>
              Your <strong>{userSubscription.subscription.packageName}</strong> subscription expires in{' '}
              <strong>{userSubscription.remainingDays} day{userSubscription.remainingDays === 1 ? '' : 's'}</strong>.
            </span>
            <button
              type="button"
              onClick={() => openSubscriptionCheckout(userSubscription.subscription?.packageId, 'renewal')}
              className="px-3 py-1.5 rounded-lg bg-amber-900 hover:bg-black text-white font-bold text-xs cursor-pointer transition-colors"
            >
              Renew Now
            </button>
          </div>
        </div>
      )}

      {/* Main Page Content by Active View */}
      <main className={`flex-1 min-h-0 ${currentView === 'home' ? 'pb-0' : 'pb-24 md:pb-0'} ${currentView === 'inbox' ? 'overflow-hidden' : 'overflow-x-hidden'} w-full max-w-full min-w-0 kmu-main-scroll`}>
        <React.Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}>
          {currentView === 'home' && <HomeView />}
          {currentView === 'recent_ads' && <RecentAdsView />}
          {currentView === 'community_guidelines' && <CommunityGuidelinesView />}
          {currentView === 'privacy_policy' && <PublicLegalPage type="privacy" />}
          {currentView === 'terms' && <PublicLegalPage type="terms" />}
          {currentView === 'search' && <SearchResultsView />}
          {currentView === 'wanted' && <WantedRequestsView />}
          {currentView === 'inbox' && <InboxView />}
          {(currentView === 'my_dashboard' || currentView === 'seller_dashboard') && <MyDashboard />}
          {currentView === 'buyer_dashboard' && <BuyerDashboard />}
          {currentView === 'admin_dashboard' && <AdminDashboard />}
          {currentView === 'worker_dashboard' && currentUser?.role === 'worker' && <WorkerDashboard />}
        </React.Suspense>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden kmu-bottom-nav px-2 pt-1.5 pb-1.5 grid grid-cols-5 items-end max-w-full"
        style={{
          backgroundColor: '#ffffff',
          borderTop: '1px solid #cbd5e1',
          overflow: 'visible'
        }}
      >
        <button
          onClick={() => { resetSearch(); setCurrentView('home'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'home' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'home' ? '#ea580c' : '#0f172a' }}
        >
          <Home className="w-5 h-5 mb-1 shrink-0" />
          <span className="truncate max-w-full leading-none">Home</span>
        </button>

        <button
          onClick={() => { resetSearch(); setCurrentView('search'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'search' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'search' ? '#ea580c' : '#0f172a' }}
        >
          <Compass className="w-5 h-5 mb-1 shrink-0" />
          <span className="truncate max-w-full leading-none">Browse</span>
        </button>

        {/* Center Raised Post Ad Button */}
        <button
          onClick={() => void openUploadFlow()}
          className={`flex flex-col items-center justify-end pb-1 px-1 rounded-lg cursor-pointer min-w-0 ${
            !canPostAds ? 'opacity-50' : ''
          }`}
          style={{ overflow: 'visible' }}
          aria-label={canPostAds ? 'Post an Ad' : 'Ad posting restricted'}
          title={canPostAds ? 'Post an Ad' : 'Ad posting is restricted on your account'}
        >
          <span
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: canPostAds ? '#047857' : '#64748b',
              color: '#ffffff',
              marginTop: '-18px',
              border: '2px solid #ffffff',
              boxShadow: '0 2px 8px rgba(4, 120, 87, 0.35)'
            }}
          >
            <PlusCircle className="w-5 h-5 text-white stroke-[2.2]" style={{ color: '#ffffff' }} />
          </span>
          <span
            className="text-[11px] font-extrabold leading-none mt-1 tracking-tight"
            style={{ color: canPostAds ? '#047857' : '#64748b' }}
          >
            Post
          </span>
        </button>

        <button
          onClick={() => setCurrentView('inbox')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'inbox' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'inbox' ? '#ea580c' : '#0f172a' }}
        >
          <span className="relative mb-1">
            <Bell className="w-5 h-5 shrink-0" />
            {inboxUnreadCount > 0 && <span className="absolute -right-3 -top-2 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[9px] font-black leading-[17px] text-center shadow-sm">{inboxUnreadCount > 99 ? '99+' : inboxUnreadCount}</span>}
          </span>
          <span className="truncate max-w-full leading-none">Inbox</span>
        </button>

        <button
          onClick={() => setCurrentView('my_dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? '#ea580c' : '#0f172a' }}
        >
          <LayoutDashboard className="w-5 h-5 mb-1 shrink-0" />
          <span className="truncate max-w-full leading-none">Dashboard</span>
        </button>
      </nav>

      {/* Modals & Overlays (lazy-loaded only when opened to keep initial mobile download minimal) */}
      <ToastContainer />
      {selectedListingId && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><ListingDetailModal /></Suspense>
        </SafeBoundary>
      )}
      {isPostingAd && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><PostAdWizardModal /></Suspense>
        </SafeBoundary>
      )}
      {subscriptionGateOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><SubscriptionGateModal /></Suspense>
        </SafeBoundary>
      )}
      {isHowItWorksOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><HowItWorksModal /></Suspense>
        </SafeBoundary>
      )}
      {isPricingOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><PricingPackagesModal /></Suspense>
        </SafeBoundary>
      )}
      {reportListingTarget && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><ReportListingModal /></Suspense>
        </SafeBoundary>
      )}
      {isAuthModalOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><AuthModal /></Suspense>
        </SafeBoundary>
      )}
      {isInstallModalOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}>
            <InstallAppModal isOpen={isInstallModalOpen} onClose={() => setIsInstallModalOpen(false)} />
          </Suspense>
        </SafeBoundary>
      )}
      {isContactSupportOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><ContactSupportModal /></Suspense>
        </SafeBoundary>
      )}
      {isPrivacySafetyOpen && (
        <SafeBoundary>
          <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center p-6 text-center text-sm text-slate-600" role="status" aria-live="polite">Loading Kumpi Market Uganda…</div>}><PrivacySafetyModal /></Suspense>
        </SafeBoundary>
      )}

      {/* Footer */}
      <Footer />
    </div>
  );
};

const APK_AUTH_BRIDGE_STORAGE_KEY = 'kmu_apk_google_auth_bridge';

const readStoredApkBridgeContext = (): { mode: 'login' | 'register'; district: string; ts: number } | null => {
  try {
    const raw = localStorage.getItem(APK_AUTH_BRIDGE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ts === 'number' && Date.now() - parsed.ts < 10 * 60 * 1000) {
      return {
        mode: parsed.mode === 'register' ? 'register' : 'login',
        district: typeof parsed.district === 'string' && parsed.district.trim() ? parsed.district : 'Kampala Capital City',
        ts: parsed.ts
      };
    }
    localStorage.removeItem(APK_AUTH_BRIDGE_STORAGE_KEY);
  } catch {}
  return null;
};

const clearStoredApkBridgeContext = () => {
  try {
    localStorage.removeItem(APK_AUTH_BRIDGE_STORAGE_KEY);
  } catch {}
  try {
    sessionStorage.removeItem('kmu_apk_redirect_started');
    sessionStorage.removeItem('kmu_apk_auth_mode');
  } catch {}
};

const ApkGoogleAuthBridge: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const storedBridge = readStoredApkBridgeContext();
  const initialMode: 'login' | 'register' =
    params.get('mode') === 'register' || storedBridge?.mode === 'register' ? 'register' : 'login';
  const district = params.get('district') || storedBridge?.district || 'Kampala Capital City';

  useEffect(() => {
    if (params.get('apk_google_auth') === '1') {
      try {
        localStorage.setItem(
          APK_AUTH_BRIDGE_STORAGE_KEY,
          JSON.stringify({ mode: initialMode, district, ts: Date.now() })
        );
      } catch {}
    }
  }, []);

  const [mode] = useState<'login' | 'register'>(initialMode);
  const [loading, setLoading] = useState(true);
  const [returningToApp, setReturningToApp] = useState(false);
  const [activeGoogleUser, setActiveGoogleUser] = useState<FirebaseUser | null>(null);
  const [callbackUrls, setCallbackUrls] = useState<{ intentUrl: string; customSchemeUrl: string } | null>(null);
  const [statusMsg, setStatusMsg] = useState('Preparing Google Sign-In...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bootStartedRef = useRef(false);

  const isAndroidChromeLike = () => {
    const ua = navigator.userAgent || '';
    return /android/i.test(ua) && /chrome|chromium|crios|edg|samsungbrowser|opr/i.test(ua) && !/firefox/i.test(ua);
  };

  const triggerProgrammaticOpen = (url: string) => {
    try {
      const a = document.createElement('a');
      a.href = url;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        try {
          a.remove();
        } catch {}
      }, 200);
    } catch {}
    try {
      window.location.href = url;
    } catch {}
  };

  const launchAppCallback = (queryStr: string) => {
    clearStoredApkBridgeContext();
    const customSchemeUrl = `kumpimarket://auth-callback?${queryStr}`;
    const intentUrl = `intent://auth-callback?${queryStr}#Intent;scheme=kumpimarket;package=com.kumpimarketuganda;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
    setCallbackUrls({ intentUrl, customSchemeUrl });

    const primaryUrl = isAndroidChromeLike() ? intentUrl : customSchemeUrl;
    triggerProgrammaticOpen(primaryUrl);
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        triggerProgrammaticOpen(customSchemeUrl);
      }
    }, 250);
    window.setTimeout(() => {
      try {
        window.close();
      } catch {}
    }, 1200);
  };

  const fetchAccountProfileWithTimeout = async (fbUser: FirebaseUser, initialToken: string) => {
    const attemptFetch = async (tokenToUse: string) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=user`, {
          headers: {
            Authorization: `Bearer ${tokenToUse}`,
            Accept: 'application/json'
          },
          cache: 'no-store',
          signal: controller.signal
        });
        return res;
      } finally {
        window.clearTimeout(timer);
      }
    };

    try {
      let res = await attemptFetch(initialToken);
      if (res.status === 401) {
        const freshToken = await fbUser.getIdToken(true);
        if (freshToken && freshToken.trim().length >= 20) {
          res = await attemptFetch(freshToken);
        }
      }
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success && data.user?.id) {
          return { profile: data.user, token: await fbUser.getIdToken(false) };
        }
      }
    } catch {}
    return { profile: null, token: initialToken };
  };

  const buildAndLaunchCallback = async (fbUser: FirebaseUser, chosenMode: 'login' | 'register') => {
    setLoading(true);
    setReturningToApp(true);
    setErrorMsg(null);
    setCallbackUrls(null);
    setStatusMsg('Completing sign-in and returning to Kumpi Market Uganda...');
    try {
      const emailLower = (fbUser.email || '').trim().toLowerCase();
      if (!isAllowedGmailEmail(emailLower)) {
        await firebaseSignOut(auth).catch(() => {});
        setActiveGoogleUser(null);
        throw new Error(`${GMAIL_ONLY_ERROR} Please choose a @gmail.com account.`);
      }
      const isAdminEmail = emailLower === 'saviorquest3@gmail.com';
      let idToken = await fbUser.getIdToken(false);
      if (!idToken || idToken.trim().length < 20) {
        idToken = await fbUser.getIdToken(true);
      }
      if (!idToken || idToken.trim().length < 20) {
        throw new Error('Firebase authentication token could not be issued. Please select your Google account again.');
      }
      const refreshToken =
        fbUser.refreshToken ||
        (fbUser.toJSON() as any)?.stsTokenManager?.refreshToken ||
        (fbUser as any)?._delegate?.stsTokenManager?.refreshToken ||
        '';

      const { profile, token: finalToken } = await fetchAccountProfileWithTimeout(fbUser, idToken);
      if (finalToken && finalToken.trim().length >= 20) {
        idToken = finalToken;
      }

      const fallbackName =
        fbUser.displayName && fbUser.displayName.trim().length > 0
          ? fbUser.displayName.trim()
          : emailLower.split('@')[0] || 'Google User';

      const resolvedDistrict = profile?.district || district;
      const resolvedRegion = profile?.region || inferRegionFromDistrict(resolvedDistrict);
      const isProfileComplete = Boolean(
        isAdminEmail ||
        (profile && (profile.onboardingCompleted || (profile.phone && profile.district)))
      );

      const finalProfile = profile
        ? {
            ...profile,
            region: resolvedRegion,
            district: resolvedDistrict,
            role: isAdminEmail ? ('admin' as const) : profile.role,
            onboardingCompleted: isProfileComplete
          }
        : {
            id: fbUser.uid,
            email: emailLower,
            name: fallbackName,
            role: isAdminEmail ? ('admin' as const) : ('buyer' as const),
            phone: fbUser.phoneNumber || '',
            whatsapp: '',
            region: resolvedRegion,
            district: resolvedDistrict,
            businessName: isAdminEmail ? 'Kumpi Market Uganda Administration' : '',
            isVerified: isAdminEmail,
            onboardingCompleted: isAdminEmail,
            accountStatus: isAdminEmail ? ('active' as const) : ('pending_onboarding' as const),
            verificationStatus: isAdminEmail ? ('approved' as const) : ('unsubmitted' as const),
            joinedDate: new Date().toISOString().split('T')[0],
            avatarUrl: fbUser.photoURL || ''
          };

      if (!profile && isAdminEmail) {
        void saveUserToD1(finalProfile).catch(() => {});
      }

      const q = new URLSearchParams({
        uid: finalProfile.id,
        email: finalProfile.email,
        name: finalProfile.name,
        ownerFullName: (finalProfile as any).ownerFullName || '',
        accountType: (finalProfile as any).accountType || 'regular',
        role: finalProfile.role,
        region: (finalProfile as any).region || resolvedRegion,
        district: finalProfile.district,
        phone: finalProfile.phone || '',
        whatsapp: finalProfile.whatsapp || '',
        businessName: finalProfile.businessName || '',
        verified: finalProfile.isVerified ? '1' : '0',
        onboardingCompleted: finalProfile.onboardingCompleted ? '1' : '0',
        accountStatus: (finalProfile as any).accountStatus || 'active',
        verificationStatus: (finalProfile as any).verificationStatus || 'unsubmitted',
        hasNationalId: (finalProfile as any).nationalIdUrl ? '1' : '0',
        avatar: finalProfile.avatarUrl || '',
        idToken,
        refreshToken,
        mode: chosenMode
      });

      setStatusMsg(`Signed in as ${finalProfile.name}. Tap below if the app does not open automatically.`);
      setLoading(false);
      launchAppCallback(q.toString());
    } catch (err: any) {
      setReturningToApp(false);
      setErrorMsg(err?.message || 'Unable to complete Google authentication.');
      setLoading(false);
    }
  };

  useEffect(() => {
    if (bootStartedRef.current) return;
    bootStartedRef.current = true;

    let cancelled = false;
    const runAuthBoot = async () => {
      await ensureAuthPersistence();

      let wasRedirectPending = false;
      let storedMode: 'login' | 'register' = initialMode;
      try {
        wasRedirectPending = sessionStorage.getItem('kmu_apk_redirect_started') === '1';
        const rawMode = sessionStorage.getItem('kmu_apk_auth_mode');
        if (rawMode === 'register' || rawMode === 'login') storedMode = rawMode;
      } catch {}

      try {
        const res = await getRedirectResult(auth);
        if (cancelled) return;
        if (res?.user) {
          try {
            sessionStorage.removeItem('kmu_apk_redirect_started');
            sessionStorage.removeItem('kmu_apk_auth_mode');
          } catch {}
          setActiveGoogleUser(res.user);
          await buildAndLaunchCallback(res.user, storedMode);
          return;
        }
      } catch (err: any) {
        if (cancelled) return;
        try {
          sessionStorage.removeItem('kmu_apk_redirect_started');
          sessionStorage.removeItem('kmu_apk_auth_mode');
        } catch {}
        const code = String(err?.code || '');
        if (code === 'auth/missing-initial-state' || code === 'auth/web-storage-unsupported') {
          setErrorMsg('Browser storage was cleared during redirect. Tap Continue with Google below to sign in via popup.');
        } else {
          setErrorMsg(err?.message || 'Google sign-in failed. Please tap Continue with Google below.');
        }
      }

      // Allow IndexedDB auth state to hydrate cleanly before rendering the button
      const settledUser = await new Promise<FirebaseUser | null>((resolve) => {
        if (auth.currentUser) {
          resolve(auth.currentUser);
          return;
        }
        let done = false;
        const unsub = onFirebaseAuthChanged(auth, (u) => {
          if (done) return;
          if (u) {
            done = true;
            unsub();
            resolve(u);
          }
        });
        window.setTimeout(() => {
          if (done) return;
          done = true;
          unsub();
          resolve(auth.currentUser);
        }, wasRedirectPending ? 1000 : 350);
      });

      if (cancelled) return;

      if (wasRedirectPending) {
        try {
          sessionStorage.removeItem('kmu_apk_redirect_started');
          sessionStorage.removeItem('kmu_apk_auth_mode');
        } catch {}
        if (settledUser) {
          setActiveGoogleUser(settledUser);
          await buildAndLaunchCallback(settledUser, storedMode);
          return;
        }
        setStatusMsg('Google account selection did not finish. Tap below to select your Google account.');
        setLoading(false);
        return;
      }

      if (settledUser) {
        if (!isAllowedGmailEmail(settledUser.email)) {
          await firebaseSignOut(auth).catch(() => {});
          setActiveGoogleUser(null);
          setErrorMsg(`${GMAIL_ONLY_ERROR} Please select a @gmail.com Google account.`);
          setStatusMsg('Tap below to select a @gmail.com Google account.');
        } else {
          setActiveGoogleUser(settledUser);
          setStatusMsg(`Google account ready (${settledUser.email || settledUser.displayName || 'Saved'}). Continue directly or switch accounts.`);
        }
      } else {
        setStatusMsg('Tap below to select your Google account and return to Kumpi Market Uganda.');
      }
      setLoading(false);
    };

    void runAuthBoot();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectGoogleAccount = async () => {
    setErrorMsg(null);
    setReturningToApp(false);
    setCallbackUrls(null);
    setStatusMsg('Opening Google account selector...');
    setLoading(true);
    try {
      // CRITICAL: Call signInWithPopup synchronously inside the click handler with ZERO awaits beforehand
      // so Android Chrome / Safari preserve transient user activation and never trigger auth/popup-blocked.
      const cred = await signInWithPopup(auth, googleProvider);
      setActiveGoogleUser(cred.user);
      void ensureAuthPersistence();
      await buildAndLaunchCallback(cred.user, mode);
    } catch (err: any) {
      if (
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        const isEmbedded = (() => {
          try {
            return typeof window !== 'undefined' && window.self !== window.top;
          } catch {
            return true;
          }
        })();
        if (isEmbedded) {
          setErrorMsg('Popup was blocked inside the embedded preview. Allow popups or open this link in Chrome.');
          setLoading(false);
          return;
        }
        try {
          sessionStorage.setItem('kmu_apk_redirect_started', '1');
          sessionStorage.setItem('kmu_apk_auth_mode', mode);
          setStatusMsg('Redirecting to Google account selector...');
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirErr: any) {
          try {
            sessionStorage.removeItem('kmu_apk_redirect_started');
            sessionStorage.removeItem('kmu_apk_auth_mode');
          } catch {}
          setErrorMsg(redirErr?.message || 'Unable to open Google sign-in. Open this link in Chrome.');
          setLoading(false);
          return;
        }
      }
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setStatusMsg('Tap below to choose your Google account.');
        setErrorMsg('Google account selection was closed. Tap Continue with Google to try again.');
      } else if (err?.code === 'auth/account-exists-with-different-credential') {
        setErrorMsg('This email uses Email & Password login. Return to the app and sign in with your password.');
      } else if (err?.code === 'auth/unauthorized-domain') {
        setErrorMsg(`Domain ${window.location.hostname} must be added to Firebase Authorized Domains.`);
      } else {
        setErrorMsg(err?.message || 'Google sign-in failed. Please try again.');
      }
      setLoading(false);
    }
  };

  const primaryCallbackHref = callbackUrls
    ? (isAndroidChromeLike() ? callbackUrls.intentUrl : callbackUrls.customSchemeUrl)
    : '';

  return (
    <div className="min-h-screen bg-[#e9eef4] flex items-center justify-center p-4 text-slate-900">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="bg-slate-900 text-white p-4 flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Kumpi Market Uganda"
            className="w-10 h-10 rounded-full bg-white p-0.5 shrink-0"
          />
          <div>
            <h1 className="text-base font-black text-white">Kumpi Market Uganda</h1>
            <p className="text-[11px] text-emerald-300 font-semibold">
              Google Authentication • {district}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3">
            {loading && (
              <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin shrink-0" />
            )}
            <p className="text-xs text-slate-700 font-medium leading-relaxed">{statusMsg}</p>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {returningToApp && callbackUrls && (
            <div className="space-y-2.5">
              <a
                href={primaryCallbackHref}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 text-center"
              >
                Open Kumpi Market Uganda App
              </a>
              <a
                href={callbackUrls.customSchemeUrl}
                className="block w-full text-center py-2 text-xs font-semibold text-emerald-700 hover:underline"
              >
                App didn&apos;t open? Tap here to return manually
              </a>
            </div>
          )}

          {!loading && !returningToApp && (
            <div className="space-y-2.5">
              {activeGoogleUser && (
                <button
                  type="button"
                  onClick={() => void buildAndLaunchCallback(activeGoogleUser, mode)}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="truncate">
                    Continue as {activeGoogleUser.displayName || activeGoogleUser.email}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSelectGoogleAccount}
                className="w-full py-3 px-4 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm rounded-xl border border-slate-300 shadow-sm flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>{activeGoogleUser ? 'Use Another Google Account' : 'Continue with Google'}</span>
              </button>

              <a
                href="kumpimarket://auth-callback?cancelled=1"
                onClick={() => clearStoredApkBridgeContext()}
                className="block w-full text-center py-2 text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                Cancel
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const forceStayWeb = params?.get('stay_web') === '1';
  const hasApkAuthParam = params?.get('apk_google_auth') === '1';

  // If not explicitly requesting APK Google Auth, guarantee bridge storage is cleared
  // so regular web marketplace browsing is never hijacked into the APK bridge.
  if (!hasApkAuthParam && typeof window !== 'undefined') {
    try {
      localStorage.removeItem(APK_AUTH_BRIDGE_STORAGE_KEY);
      sessionStorage.removeItem('kmu_apk_redirect_started');
      sessionStorage.removeItem('kmu_apk_auth_mode');
    } catch {}
  }

  const isApkGoogleAuth = !forceStayWeb && hasApkAuthParam;

  if (isApkGoogleAuth) {
    return (
      <ErrorBoundary>
        <ApkGoogleAuthBridge />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}