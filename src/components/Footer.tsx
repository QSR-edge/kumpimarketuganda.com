import React from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Shield, HelpCircle, FileText, Phone, Mail, MapPin, Smartphone } from 'lucide-react';

export const Footer: React.FC = () => {
  const { setCurrentView, setIsHowItWorksOpen, setIsPricingOpen, setIsInstallModalOpen, setSearchState, openSupportContact } = useApp();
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
    <footer
      className="bg-slate-900 text-slate-400 text-[10px] border-t border-slate-800 w-full max-w-full overflow-hidden"
      style={{ backgroundColor: '#0f172a', color: '#94a3b8' }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-20 md:py-5 w-full min-w-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 pb-4 border-b border-slate-800/80">
          {/* Brand & Overview */}
          <div className="col-span-2 md:col-span-1 space-y-1.5">
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
                alt="Kumpi Market Uganda"
                className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 border border-slate-700 shadow-xs shrink-0"
                style={{ imageRendering: '-webkit-optimize-contrast' }}
              />
              <div className="leading-tight">
                <span className="text-xs font-black text-white tracking-tight block">Kumpi Market Uganda</span>
                <span className="text-[9px] font-semibold text-emerald-400">Buy &amp; Sell. Connect. Grow.</span>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 leading-snug">
              Uganda's trusted classifieds connecting buyers and sellers directly across Kampala, Wakiso, Jinja, Mbarara, Gulu, and all 136+ districts.
            </p>
            <div className="flex items-center gap-1.5 text-[9px] text-slate-500">
              <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              <span>Kampala · Wakiso · Jinja · Mbarara · Gulu · Lira</span>
            </div>
          </div>

          {/* Quick Categories */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Top Categories</h4>
            <ul className="space-y-1 text-[10px]">
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_electronics')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Electronics & Computers
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_vehicles')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Vehicles & Motorcycles
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_property_sale')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Property & Houses for Sale
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_agriculture')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Agriculture & Produce
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_furniture')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Solar Power Systems
                </button>
              </li>
            </ul>
          </div>

          {/* Platform & Trust */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Platform & Trust</h4>
            <ul className="space-y-1 text-[10px]">
              <li>
                <button
                  onClick={() => setIsHowItWorksOpen(true)}
                  className="hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                  <span>How It Works</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setIsPricingOpen(true)}
                  className="hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                  <span>Listing Fees & Packages</span>
                </button>
              </li>
              <li>
                <button
                  onClick={handleInstallApp}
                  className="hover:text-emerald-400 text-emerald-300 font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Smartphone className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>Install App (Home Screen)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setCurrentView('my_dashboard');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Shield className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
                  <span>My Dashboard</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentView('wanted')}
                  className="hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Shield className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                  <span>Buyer Wanted Leads</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Support & Safety */}
          <div className="col-span-2 md:col-span-1 space-y-1.5">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Safety &amp; Support</h4>
            <p className="text-[10px] text-slate-400 leading-snug">
              Always inspect goods in person before paying. Transact safely with direct contact.
            </p>
            <div className="text-[9px] text-slate-400 space-y-0.5">
              <div>MTN Mobile Money (*165#) · Airtel Money (*185#)</div>
              <div className="text-emerald-400 font-semibold">UGX Currency Guaranteed</div>
            </div>
            <div className="pt-1.5 border-t border-slate-800 space-y-0.5">
              <span className="text-[9px] font-bold text-slate-300 block uppercase tracking-wider">Official Email Support</span>
              <button
                type="button"
                onClick={openSupportContact}
                className="text-[10.5px] font-bold text-emerald-400 hover:text-emerald-300 hover:underline flex items-center gap-1.5 break-all transition-colors cursor-pointer text-left"
                title="Click to copy email & open options"
              >
                <Mail className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>support@kumpimarketuganda.com</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="pt-3 flex flex-col sm:flex-row items-center justify-between text-[9px] text-slate-500 gap-1">
          <p>© {new Date().getFullYear()} FindIt Market Uganda. All rights reserved.</p>
          <p>Connecting verified sellers with active buyers nationwide.</p>
        </div>
      </div>
    </footer>
  );
};
