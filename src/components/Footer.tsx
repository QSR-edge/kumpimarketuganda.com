import React from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Shield, HelpCircle, FileText, Mail, MapPin, Smartphone, Clock } from 'lucide-react';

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
      className="bg-slate-900 text-slate-200 text-[10px] border-t border-slate-800 w-full max-w-full overflow-hidden"
      style={{ backgroundColor: '#0f172a', color: '#e2e8f0' }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-16 md:py-4 w-full min-w-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 pb-3 border-b border-slate-800">
          {/* Brand & Overview */}
          <div className="col-span-2 md:col-span-1 space-y-1">
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/Kumpi_Market_Uganda_Classifieds_Poster_d5f297fe.png"
                alt="Kumpi Market Uganda"
                className="w-7 h-7 object-contain rounded-lg bg-white p-0.5 border border-slate-700 shadow-xs shrink-0"
                style={{ imageRendering: '-webkit-optimize-contrast' }}
              />
              <div className="leading-tight min-w-0">
                <span className="text-xs font-black text-white tracking-tight block truncate">Kumpi Market Uganda</span>
                <span className="text-[9px] font-semibold text-emerald-300 block truncate">Buy &amp; Sell. Connect. Grow.</span>
              </div>
            </div>
            <p className="text-[9.5px] text-slate-200 leading-snug">
              Uganda&apos;s direct classifieds across Kampala, Wakiso, Jinja, Mbarara, Gulu &amp; all 136+ districts.
            </p>
            <div className="flex items-center gap-1 text-[9px] text-slate-200">
              <MapPin className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
              <span className="truncate">Kampala · Wakiso · Jinja · Mbarara · Gulu · Lira</span>
            </div>
          </div>

          {/* Quick Categories */}
          <div className="space-y-1 min-w-0">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Top Categories</h4>
            <ul className="space-y-1 text-[10px]">
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_electronics')}
                  className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer"
                >
                  Electronics &amp; Computers
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_vehicles')}
                  className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer"
                >
                  Vehicles &amp; Motorcycles
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_property_sale')}
                  className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer"
                >
                  Property &amp; Houses
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_agriculture')}
                  className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer"
                >
                  Agriculture &amp; Produce
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleCategoryLink('cat_furniture')}
                  className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer"
                >
                  Solar Power Systems
                </button>
              </li>
            </ul>
          </div>

          {/* Platform & Trust */}
          <div className="space-y-1 min-w-0">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Platform &amp; Trust</h4>
            <ul className="space-y-1 text-[10px]">
              <li>
                <button
                  onClick={() => setIsHowItWorksOpen(true)}
                  className="text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <HelpCircle className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>How It Works</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setIsPricingOpen(true)}
                  className="text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <FileText className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>Listing Fees &amp; Packages</span>
                </button>
              </li>
              <li>
                <button
                  onClick={handleInstallApp}
                  className="text-emerald-300 hover:text-emerald-200 font-semibold transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <Smartphone className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                  <span>Get App (APK / PC)</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setCurrentView('my_dashboard');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <Shield className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>My Dashboard</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    setCurrentView('recent_ads');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <Clock className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>Recent Ads</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentView('wanted')}
                  className="text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer text-left"
                >
                  <Shield className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span>Buyer Wanted Leads</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Support & Safety */}
          <div className="col-span-2 md:col-span-1 space-y-1 min-w-0">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider">Safety &amp; Support</h4>
            <p className="text-[9.5px] text-slate-200 leading-snug">
              Inspect goods in person before paying. MTN (*165#) · Airtel (*185#) · UGX.
            </p>
            <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center justify-between gap-1 md:block md:space-y-0.5">
              <span className="text-[9px] font-bold text-slate-200 uppercase tracking-wider">Official Email:</span>
              <button
                type="button"
                onClick={openSupportContact}
                className="text-[10px] font-bold text-emerald-300 hover:text-emerald-200 hover:underline flex items-center gap-1 break-all transition-colors cursor-pointer text-left"
                title="Click to copy email & open options"
              >
                <Mail className="w-3 h-3 text-emerald-300 shrink-0" />
                <span>support@kumpimarketuganda.com</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between text-[9px] text-slate-200 gap-1 text-center sm:text-left">
          <p>© {new Date().getFullYear()} Kumpi Market Uganda. All rights reserved.</p>
          <p>Connecting verified sellers with active buyers nationwide.</p>
        </div>
      </div>
    </footer>
  );
};
