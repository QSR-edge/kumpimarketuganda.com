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
import { Footer } from './components/Footer';

const AppContent: React.FC = () => {
  const { currentView, setCurrentView, setIsPostingAd, triggerDataRefresh, addToast } = useApp();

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
      <main className="flex-1">
        {currentView === 'home' && <HomeView />}
        {currentView === 'search' && <SearchResultsView />}
        {currentView === 'wanted' && <WantedRequestsView />}
        {(currentView === 'my_dashboard' || currentView === 'seller_dashboard') && <MyDashboard />}
        {currentView === 'buyer_dashboard' && <BuyerDashboard />}
        {currentView === 'admin_dashboard' && <AdminDashboard />}
      </main>

      {/* Modals & Overlays */}
      <ListingDetailModal />
      <PostAdWizardModal />
      <HowItWorksModal />
      <PricingPackagesModal />
      <ReportListingModal />
      <AuthModal />
      <ToastContainer />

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
