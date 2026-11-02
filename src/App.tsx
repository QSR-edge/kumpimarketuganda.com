import React, { useEffect } from 'react';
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
import { InstallAppBanner } from './components/InstallAppBanner';
import { InstallAppModal } from './components/InstallAppModal';
import { Footer } from './components/Footer';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Home, Compass, PlusCircle, Bell, LayoutDashboard, Download } from 'lucide-react';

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

  const { isInstalled, install: triggerInstall } = usePWAInstall();

  const handleMobileBottomInstall = async () => {
    const outcome = await triggerInstall();
    if (outcome === 'manual_needed') {
      setIsInstallModalOpen(true);
    }
  };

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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Bar */}
      <Header />

      {/* Main Page Content by Active View */}
      <main className="flex-1 pb-16 md:pb-0">
        {currentView === 'home' && <HomeView />}
        {currentView === 'search' && <SearchResultsView />}
        {currentView === 'wanted' && <WantedRequestsView />}
        {(currentView === 'my_dashboard' || currentView === 'seller_dashboard') && <MyDashboard />}
        {currentView === 'buyer_dashboard' && <BuyerDashboard />}
        {currentView === 'admin_dashboard' && <AdminDashboard />}
      </main>

      {/* Native-feeling Mobile Bottom Navigation Bar (Phone mode) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-slate-200 px-3 py-1.5 flex items-center justify-around shadow-xl">
        <button
          onClick={() => { resetSearch(); setCurrentView('home'); }}
          className={`flex flex-col items-center justify-center py-0.5 px-2 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
            currentView === 'home' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => { resetSearch(); setCurrentView('search'); }}
          className={`flex flex-col items-center justify-center py-0.5 px-2 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
            currentView === 'search' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Compass className="w-5 h-5 mb-0.5" />
          <span>Browse</span>
        </button>

        {/* Center Prominent Post Ad Button - High Contrast Emerald Circle */}
        <button
          onClick={() => setIsPostingAd(true)}
          className="flex flex-col items-center justify-center -mt-6 w-13 h-13 rounded-full shadow-xl active:scale-95 transition-transform cursor-pointer border-3 border-white shrink-0"
          style={{ backgroundColor: '#059669', color: '#ffffff' }}
          aria-label="Post an Ad"
        >
          <PlusCircle className="w-6 h-6 text-white stroke-[2.5]" style={{ color: '#ffffff' }} />
          <span className="text-[8px] font-black text-white leading-none -mt-0.5 tracking-tight">POST</span>
        </button>

        {/* Dynamic 4th Tab: Install App (if uninstalled) or Wanted */}
        {!isInstalled ? (
          <button
            onClick={handleMobileBottomInstall}
            className="flex flex-col items-center justify-center py-0.5 px-2 rounded-lg text-[10px] font-black transition-all cursor-pointer text-amber-600 hover:text-amber-700 active:scale-95"
            title="Install App to phone"
          >
            <div className="relative">
              <Download className="w-5 h-5 mb-0.5 text-amber-500 stroke-[2.5]" />
              <span className="absolute -top-1 -right-2 bg-amber-400 text-slate-950 font-black text-[8px] px-1 rounded-full uppercase leading-tight shadow-2xs">
                App
              </span>
            </div>
            <span>Install</span>
          </button>
        ) : (
          <button
            onClick={() => setCurrentView('wanted')}
            className={`flex flex-col items-center justify-center py-0.5 px-2 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
              currentView === 'wanted' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bell className="w-5 h-5 mb-0.5" />
            <span>Wanted</span>
          </button>
        )}

        <button
          onClick={() => setCurrentView('my_dashboard')}
          className={`flex flex-col items-center justify-center py-0.5 px-2 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
            currentView === 'my_dashboard' || currentView === 'seller_dashboard' ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span>Dashboard</span>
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
      <ToastContainer />

      {/* Floating Install App Banner */}
      <InstallAppBanner onOpenModal={() => setIsInstallModalOpen(true)} />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
