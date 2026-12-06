import React from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Shield, HelpCircle, FileText, Mail, Phone, MapPin, Smartphone, Clock } from 'lucide-react';
import { DownloadAndroidSection } from './DownloadAndroidSection';

const SOCIAL_FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61595707753277';
const SOCIAL_X_URL = 'https://x.com/KMUgandacom';
const OFFICIAL_CONTACT_PHONE = '+256 794364548';
const OFFICIAL_CONTACT_TEL = 'tel:+256794364548';

const FacebookBrandIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24V15.563H7.078V12.073H10.125V9.413C10.125 6.388 11.917 4.717 14.658 4.717C15.97 4.717 17.344 4.953 17.344 4.953V7.931H15.83C14.339 7.931 13.875 8.862 13.875 9.819V12.073H17.203L16.671 15.563H13.875V24C19.612 23.094 24 18.1 24 12.073Z" />
  </svg>
);

const TwitterXBrandIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const Footer: React.FC = () => {
  const { currentView, setCurrentView, setIsHowItWorksOpen, setIsPricingOpen, setIsInstallModalOpen, setSearchState, openSupportContact, openPrivacySafety } = useApp();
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
      className="bg-slate-900 text-slate-200 text-xs border-t border-slate-800 w-full max-w-full overflow-hidden"
      style={{ backgroundColor: '#0f172a', color: '#e2e8f0' }}
    >
      {currentView === 'home' ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 md:py-8 w-full min-w-0">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-6 pb-5 border-b border-slate-800">
            {/* Brand & Overview */}
            <div className="col-span-2 md:col-span-1 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/brand-emblem.png"
                  alt="Kumpi Market Uganda"
                  className="w-9 h-9 aspect-square object-contain rounded-full bg-transparent shrink-0"
                  style={{ imageRendering: '-webkit-optimize-contrast' }}
                />
                <div className="leading-tight min-w-0">
                  <span className="text-sm font-black text-white tracking-tight block truncate">Kumpi Market Uganda</span>
                  <span className="text-[11px] font-semibold text-emerald-300 block truncate">Buy &amp; Sell. Connect. Grow.</span>
                </div>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                Uganda&apos;s direct classifieds across Kampala, Wakiso, Jinja, Mbarara, Gulu &amp; all 135+ districts.
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-200">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">Kampala · Wakiso · Jinja · Mbarara · Gulu · Lira</span>
              </div>

              {/* Official Social Media Links */}
              <div className="pt-1 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                  Follow Us
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={SOCIAL_FACEBOOK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Kumpi Market Uganda on Facebook"
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs transition-colors"
                  >
                    <FacebookBrandIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Facebook</span>
                  </a>
                  <a
                    href={SOCIAL_X_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Kumpi Market Uganda on X"
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs transition-colors"
                  >
                    <TwitterXBrandIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden">@KMUgandacom</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Quick Categories */}
            <div className="space-y-2 min-w-0">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Top Categories</h4>
              <ul className="space-y-1.5 text-xs">
                <li>
                  <button
                    onClick={() => handleCategoryLink('cat_electronics')}
                    className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer py-0.5"
                  >
                    Electronics &amp; Computers
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleCategoryLink('cat_vehicles')}
                    className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer py-0.5"
                  >
                    Vehicles &amp; Motorcycles
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleCategoryLink('cat_property_sale')}
                    className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer py-0.5"
                  >
                    Property &amp; Houses
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleCategoryLink('cat_agriculture')}
                    className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer py-0.5"
                  >
                    Agriculture &amp; Produce
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleCategoryLink('cat_furniture')}
                    className="text-slate-200 hover:text-white text-left transition-colors cursor-pointer py-0.5"
                  >
                    Solar Power Systems
                  </button>
                </li>
              </ul>
            </div>

            {/* Platform & Trust */}
            <div className="space-y-2 min-w-0">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Platform &amp; Trust</h4>
              <ul className="space-y-1.5 text-xs">
                <li>
                  <button
                    onClick={() => setIsHowItWorksOpen(true)}
                    className="text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>How It Works</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setIsPricingOpen(true)}
                    className="text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Listing Fees &amp; Packages</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={handleInstallApp}
                    className="text-emerald-300 hover:text-emerald-200 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>Get App (APK / PC)</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setCurrentView('my_dashboard');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>My Dashboard</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setCurrentView('recent_ads');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Recent Ads</span>
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setCurrentView('wanted')}
                    className="text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer text-left py-0.5"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Buyer Wanted Leads</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Support & Safety */}
            <div className="col-span-2 md:col-span-1 space-y-2 min-w-0">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Safety &amp; Legal</h4>
              <ul className="space-y-1 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => openPrivacySafety('privacy')}
                    className="text-slate-200 hover:text-white transition-colors cursor-pointer text-left py-0.5"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openPrivacySafety('terms')}
                    className="text-slate-200 hover:text-white transition-colors cursor-pointer text-left py-0.5"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openPrivacySafety('security')}
                    className="text-slate-200 hover:text-white transition-colors cursor-pointer text-left py-0.5"
                  >
                    Privacy, Data Export &amp; Deletion
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openPrivacySafety('contact')}
                    className="text-slate-200 hover:text-white transition-colors cursor-pointer text-left py-0.5"
                  >
                    Contact &amp; Privacy Complaints
                  </button>
                </li>
              </ul>
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Contact:</span>
                  <a
                    href={OFFICIAL_CONTACT_TEL}
                    className="text-xs font-bold text-emerald-300 hover:text-emerald-200 hover:underline inline-flex items-center gap-1.5 transition-colors"
                    title="Call +256 794364548"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>{OFFICIAL_CONTACT_PHONE}</span>
                  </a>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Official Email:</span>
                  <button
                    type="button"
                    onClick={openSupportContact}
                    className="text-xs font-bold text-emerald-300 hover:text-emerald-200 hover:underline flex items-center gap-1.5 break-all transition-colors cursor-pointer text-left"
                    title="Click to copy email & open options"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>support@kumpimarketuganda.com</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Android App Download Bar */}
          <div className="py-4 border-b border-slate-800">
            <DownloadAndroidSection />
          </div>

          {/* Bottom copyright line */}
          <div className="pt-3 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-300 gap-1.5 text-center sm:text-left">
            <p>© {new Date().getFullYear()} Kumpi Market Uganda. All rights reserved.</p>
            <p>MTN (*165#) · Airtel (*185#) · Connecting verified sellers nationwide.</p>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-20 md:py-3.5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-bold text-white">© {new Date().getFullYear()} Kumpi Market Uganda</span>
            <a
              href={OFFICIAL_CONTACT_TEL}
              className="text-emerald-300 hover:text-emerald-200 font-semibold inline-flex items-center gap-1"
              title="Call +256 794364548"
            >
              <Phone className="w-3 h-3 shrink-0" />
              <span>{OFFICIAL_CONTACT_PHONE}</span>
            </a>
            <button
              type="button"
              onClick={openSupportContact}
              className="text-emerald-300 hover:text-emerald-200 font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <Mail className="w-3 h-3 shrink-0" />
              <span>support@kumpimarketuganda.com</span>
            </button>
            <button
              type="button"
              onClick={() => openPrivacySafety('privacy')}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              Privacy &amp; Terms
            </button>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={SOCIAL_FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Kumpi Market Uganda on Facebook"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold transition-colors"
            >
              <FacebookBrandIcon className="w-3 h-3 shrink-0" />
              <span>Facebook</span>
            </a>
            <a
              href={SOCIAL_X_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Kumpi Market Uganda on X"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold transition-colors"
            >
              <TwitterXBrandIcon className="w-3 h-3 shrink-0" />
              <span>@KMUgandacom</span>
            </a>
          </div>
        </div>
      )}
    </footer>
  );
};
