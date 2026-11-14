import React, { Component, ErrorInfo, ReactNode, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { api } from './lib/api';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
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
    setIsPostingAd,
    triggerDataRefresh,
    addToast,
    resetSearch,
    isInstallModalOpen,
    setIsInstallModalOpen
  } = useApp();

  // Auto-detect redirect from Jjuma or payment gateway URL callbacks
  useEffect(() => {
    try {
      const search = window.location.search;
      if (!search) return;
      const params = new URLSearchParams(search);
      if (params.get('jjuma_verified') === 'true' || params.get('view') === 'dashboard' || params.get('status') === 'success') {
        const listingId = params.get('listing_id');
        if (listingId) {
          api.verifyJjumaPayment(listingId).catch(() => {});
        }
        setIsPostingAd(false);
        setCurrentView('my_dashboard');
        triggerDataRefresh();
        addToast('Payment detected! Redirected to My Dashboard.', 'success');
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {
      // ignore
    }
  }, []);

  return (
    <div
      className="min-h-screen flex flex-col bg-[#e9eef4] text-slate-900 w-full max-w-full overflow-x-clip min-w-0"
      style={{ backgroundColor: '#e9eef4', color: '#0f172a' }}
    >
      {/* Top Bar */}
      <Header />

      {/* Main Page Content by Active View */}
      <main className="flex-1 pb-16 md:pb-0 w-full max-w-full min-w-0 overflow-x-clip">
        {currentView === 'home' && <HomeView />}
        {currentView === 'search' && <SearchResultsView />}
        {currentView === 'wanted' && <WantedRequestsView />}
        {(currentView === 'my_dashboard' || currentView === 'seller_dashboard') && <MyDashboard />}
        {currentView === 'buyer_dashboard' && <BuyerDashboard />}
        {currentView === 'admin_dashboard' && <AdminDashboard />}
      </main>

      {/* Native-feeling Mobile Bottom Navigation Bar (Phone mode) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-slate-300 px-1 py-1 grid grid-cols-5 items-center shadow-xl max-w-full">
        <button
          onClick={() => { resetSearch(); setCurrentView('home'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'home' ? 'text-orange-600 font-black' : 'text-slate-800 hover:text-slate-950'
          }`}
        >
          <Home className="w-4 h-4 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Home</span>
        </button>

        <button
          onClick={() => { resetSearch(); setCurrentView('search'); }}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'search' ? 'text-orange-600 font-black' : 'text-slate-800 hover:text-slate-950'
          }`}
        >
          <Compass className="w-4 h-4 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Browse</span>
        </button>

        {/* Center Prominent Post Ad Button - Cleanly contained within grid cell */}
        <button
          onClick={() => setIsPostingAd(true)}
          className="flex flex-col items-center justify-center py-0.5 px-1 rounded-lg cursor-pointer min-w-0 active:scale-95 transition-transform"
          aria-label="Post an Ad"
        >
          <span
            className="w-8 h-8 rounded-full shadow-md flex items-center justify-center border border-emerald-700 shrink-0"
            style={{ backgroundColor: '#059669', color: '#ffffff' }}
          >
            <PlusCircle className="w-4 h-4 text-white stroke-[2.5]" style={{ color: '#ffffff' }} />
          </span>
          <span className="text-[8.5px] font-black text-emerald-800 leading-none mt-0.5 tracking-tight">Post</span>
        </button>

        <button
          onClick={() => setCurrentView('wanted')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'wanted' ? 'text-orange-600 font-black' : 'text-slate-800 hover:text-slate-950'
          }`}
        >
          <Bell className="w-4 h-4 mb-0.5 shrink-0" />
          <span className="truncate max-w-full leading-none">Wanted</span>
        </button>

        <button
          onClick={() => setCurrentView('my_dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[9.5px] font-bold transition-colors cursor-pointer min-w-0 ${
            currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? 'text-orange-600 font-black' : 'text-slate-800 hover:text-slate-950'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5 shrink-0" />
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
