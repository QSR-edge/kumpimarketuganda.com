import React, { Component, ErrorInfo, ReactNode, useEffect, useRef } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { api, getActiveCheckoutContext } from './lib/api';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { RecentAdsView } from './components/RecentAdsView';
import { SearchResultsView } from './components/SearchResultsView';
import { WantedRequestsView } from './components/WantedRequestsView';
import { MyDashboard } from './components/MyDashboard';
import { BuyerDashboard } from './components/BuyerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { ListingDetailModal } from './components/ListingDetailModal';
import { PostAdWizardModal } from './components/PostAdWizardModal';
import { HowItWorksModal } from './components/HowItWorksModal';
import { PricingPackagesModal } from './components/PricingPackagesModal';
import { ReportListingModal } from './components/ReportListingModal';
import { AuthModal } from './components/AuthModal';
import { ToastContainer } from './components/ToastContainer';
import { InstallAppModal } from './components/InstallAppModal';
import { ContactSupportModal } from './components/ContactSupportModal';
import { Footer } from './components/Footer';
import { Home, Compass, PlusCircle, Bell, LayoutDashboard } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_error: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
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
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 flex flex-col items-center">
            <img
              src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
              alt="Kumpi Market Uganda"
              className="w-16 h-16 rounded-xl object-contain mb-4 shadow-xs"
            />
            <h2 className="text-base font-black text-slate-900 mb-1">Kumpi Market Uganda</h2>
            <p className="text-xs text-slate-600 mb-4">
              Tap reload to refresh the marketplace.
            </p>
            <button
              onClick={this.handleReload}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    isPostingAd,
    setIsPostingAd,
    triggerDataRefresh,
    addToast,
    resetSearch,
    isInstallModalOpen,
    setIsInstallModalOpen
  } = useApp();

  const isPostingAdRef = useRef(isPostingAd);
  useEffect(() => {
    isPostingAdRef.current = isPostingAd;
  }, [isPostingAd]);

  // Silent Background OTA Update System for APK & Computer App:
  // Checks lightweight static /version.json on app launch, foreground return, and every 15 mins.
  // When a new Vercel deploy is detected and user isn't mid-checkout, silently refreshes to show new features.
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
          const statusRes = await api.jjumaProxyStatus({
            slug: slug || undefined,
            ref: ref || undefined,
            clientRequestId: activeCtx?.clientRequestId,
            providerTxnId: providerTxnId || undefined,
            orderTrackingId: orderTrackingId || undefined
          }).catch(() => null);

          if (statusRes?.verified) {
            if (activeCtx?.type === 'renewal' && activeCtx.renewalListing) {
              await api.activateVerifiedRenewal(activeCtx.renewalListing, activeCtx.feePaidUgx || 2000);
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast('Payment verified! Your advertisement has been renewed for 30 days.', 'success');
              return;
            }
            if (statusRes.listing) {
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast(`Payment verified! Advertisement "${statusRes.listing.title}" is now live.`, 'success');
              return;
            }
            if (activeCtx?.draftAd) {
              const liveAd = await api.activateVerifiedDraftListing(
                activeCtx.draftAd,
                activeCtx.feePaidUgx || 5000,
                activeCtx.durationDays || 30
              );
              setIsPostingAd(false);
              setCurrentView('my_dashboard');
              triggerDataRefresh();
              addToast(`Payment verified! Advertisement "${liveAd.title}" is now live.`, 'success');
              return;
            }
            const fallbackVerify = await api.verifyJjumaPayment(slug || ref).catch(() => null);
            if (fallbackVerify?.verified) {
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

  return (
    <div
      className="min-h-screen flex flex-col bg-[#e9eef4] text-slate-900 w-full max-w-full min-w-0"
      style={{ backgroundColor: '#e9eef4', color: '#0f172a' }}
    >
      {/* Top Bar */}
      <Header />

      {/* Main Page Content by Active View */}
      <main className="flex-1 pb-20 md:pb-0 w-full max-w-full min-w-0 kmu-main-scroll">
        {currentView === 'home' && <HomeView />}
        {currentView === 'recent_ads' && <RecentAdsView />}
        {currentView === 'search' && <SearchResultsView />}
        {currentView === 'wanted' && <WantedRequestsView />}
        {(currentView === 'my_dashboard' || currentView === 'seller_dashboard') && <MyDashboard />}
        {currentView === 'buyer_dashboard' && <BuyerDashboard />}
        {currentView === 'admin_dashboard' && <AdminDashboard />}
      </main>

      {/* Native-feeling Mobile Bottom Navigation Bar (Phone mode - matches reference UI across all browsers) */}
      <nav
        className="md:hidden kmu-bottom-nav px-1.5 pt-1 pb-1.5 grid grid-cols-5 items-end max-w-full"
        style={{
          backgroundColor: '#ffffff',
          borderTop: '1px solid #cbd5e1',
          overflow: 'visible'
        }}
      >
        <button
          onClick={() => { resetSearch(); setCurrentView('home'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'home' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'home' ? '#ea580c' : '#0f172a' }}
        >
          <Home className="w-5 h-5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Home</span>
        </button>

        <button
          onClick={() => { resetSearch(); setCurrentView('search'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'search' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'search' ? '#ea580c' : '#0f172a' }}
        >
          <Compass className="w-5 h-5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Browse</span>
        </button>

        {/* Center Raised Prominent Post Ad Button */}
        <button
          onClick={() => setIsPostingAd(true)}
          className="flex flex-col items-center justify-end pb-1 px-1 rounded-lg cursor-pointer min-w-0 active:scale-95 transition-transform"
          style={{ overflow: 'visible' }}
          aria-label="Post an Ad"
        >
          <span
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: '#059669',
              color: '#ffffff',
              marginTop: '-22px',
              border: '3px solid #ffffff',
              boxShadow: '0 4px 12px rgba(5, 150, 105, 0.38)'
            }}
          >
            <PlusCircle className="w-5 h-5 text-white stroke-[2.2]" style={{ color: '#ffffff' }} />
          </span>
          <span
            className="text-[10.5px] font-extrabold leading-none mt-1 tracking-tight"
            style={{ color: '#047857' }}
          >
            Post
          </span>
        </button>

        <button
          onClick={() => setCurrentView('wanted')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'wanted' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'wanted' ? '#ea580c' : '#0f172a' }}
        >
          <Bell className="w-5 h-5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Wanted</span>
        </button>

        <button
          onClick={() => setCurrentView('my_dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? 'text-orange-600' : 'text-slate-900 hover:text-slate-950'
          }`}
          style={{ color: currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? '#ea580c' : '#0f172a' }}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Dashboard</span>
        </button>
      </nav>

      {/* Modals & Overlays */}
      <ListingDetailModal />
      <PostAdWizardModal />
      <HowItWorksModal />
      <PricingPackagesModal />
      <ReportListingModal />
      <AuthModal />
      <InstallAppModal isOpen={isInstallModalOpen} onClose={() => setIsInstallModalOpen(false)} />
      <ContactSupportModal />
      <ToastContainer />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
