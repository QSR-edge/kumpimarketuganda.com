import React from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Shield, HelpCircle, FileText, Phone, Mail, MapPin, Smartphone } from 'lucide-react';

export const Footer: React.FC = () => {
  const { setCurrentView, setIsHowItWorksOpen, setIsPricingOpen, setIsInstallModalOpen, setSearchState } = useApp();
  const { install: triggerInstall } = usePWAInstall();

  const handleInstallApp = async () => {
    const outcome = await triggerInstall();
    if (outcome === 'manual_needed') {
      setIsInstallModalOpen(true);
    }
  };

  const handleCategoryLink = (catId: string) => {
    setSearchState(prev => ({ ...prev, category: catId }));
    setCurrentView('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          {/* Brand & Overview */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
                alt="Kumpi Market Uganda"
                className="w-14 h-14 object-contain rounded-xl bg-white p-1 border border-slate-700 shadow-md shrink-0"
                style={{ imageRendering: '-webkit-optimize-contrast' }}
              />
              <div>
                <span className="text-base font-black text-white tracking-tight block">Kumpi Market Uganda</span>
                <span className="text-[11px] font-semibold text-emerald-400">Buy &amp; Sell. Connect. Grow.</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Uganda's trusted classifieds marketplace connecting buyers and sellers directly across Kampala, Wakiso, Jinja, Mbarara, Gulu, and all 136+ districts with zero sales commissions.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <MapPin className="w-3.5 h-3.5" />
              <span>Kampala · Wakiso · Jinja · Mbarara · Gulu · Lira</span>
            </div>
          </div>

          {/* Quick Categories */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Top Categories</h4>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_electronics')}
                  className="hover:text-white transition-colors"
                >
                  Electronics & Computers
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_vehicles')}
                  className="hover:text-white transition-colors"
                >
                  Vehicles & Motorcycles
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_property_sale')}
                  className="hover:text-white transition-colors"
                >
                  Property & Houses for Sale
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_agriculture')}
                  className="hover:text-white transition-colors"
                >
                  Agriculture & Farm Produce
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_furniture')}
                  className="hover:text-white transition-colors"
                >
                  Solar Power Systems
                </button>
              </li>
            </ul>
          </div>

          {/* Platform & Trust */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Platform & Trust</h4>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => setIsHowItWorksOpen(true)}
                  className="hover:text-white transition-colors flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  <span>How Posting & Buying Works</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setIsPricingOpen(true)}
                  className="hover:text-white transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Listing Fees & Promotion Packages</span>
                </button>
              </li>
              <li>
                <button
                  onClick={handleInstallApp}
                  className="hover:text-emerald-400 text-emerald-300 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Install App (Add to Home Screen)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setCurrentView('my_dashboard');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors flex items-center gap-1.5"
                >
                  <Shield className="w-3.5 h-3.5 text-emerald-500" />
                  <span>My Dashboard (Manage Ads)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentView('wanted')}
                  className="hover:text-white transition-colors flex items-center gap-1.5"
                >
                  <Shield className="w-3.5 h-3.5 text-slate-500" />
                  <span>Buyer Wanted Leads</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Support & Safety */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">Safety & Payments</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Always inspect goods in person before paying. FindIt Market does not process payments between buyers and sellers.
            </p>
            <div className="pt-1 text-[11px] text-slate-400 space-y-1">
              <div>Payments accepted: MTN Mobile Money (*165#), Airtel Money (*185#), Cards.</div>
              <div className="text-emerald-400 font-semibold">UGX Currency Guaranteed</div>
            </div>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} FindIt Market Uganda. All rights reserved.</p>
          <p>Connecting verified sellers with active buyers nationwide.</p>
        </div>
      </div>
    </footer>
  );
};
