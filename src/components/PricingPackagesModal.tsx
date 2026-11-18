import React from 'react';
import { useApp } from '../context/AppContext';
import { INITIAL_SETTINGS } from '../data/initialData';
import {
  X,
  Check,
  Sparkles,
  Zap,
  Flame,
  Briefcase,
  RotateCw,
  Layers,
  ArrowRight,
  ShieldCheck,
  CreditCard
} from 'lucide-react';

export const PricingPackagesModal: React.FC = () => {
  const {
    isPricingOpen,
    setIsPricingOpen,
    settings,
    openPostAdWithPackage,
    setCurrentView
  } = useApp();

  if (!isPricingOpen) return null;

  // Retrieve dynamic packages merged with defaults
  const packages = {
    ...INITIAL_SETTINGS.packages,
    ...(settings?.packages || {})
  };

  const isFreePosting = Boolean(settings?.freePostingEnabled);
  const isFreeRenewal = Boolean(settings?.freeRenewalEnabled);
  const freeRenewalLimit = Number(settings?.freeRenewalLimitPerUser ?? 1);

  // Ensure fees are synced with platform fee overrides
  const standardFee = isFreePosting ? 0 : (settings?.standardListingFeeUgx || packages.standard?.feeUgx || 5000);
  const renewalFee = settings?.renewalFeeUgx || packages.renew?.feeUgx || 2000;
  const featuredFee = packages.featured?.feeUgx || 15000;
  const boostedFee = packages.boosted?.feeUgx || 10000;
  const urgentFee = packages.urgent?.feeUgx || 8000;
  const businessFee = packages.business?.feeUgx || 35000;

  const packageList = [
    {
      id: 'standard',
      name: packages.standard?.name || 'Standard Ad',
      feeUgx: standardFee,
      durationDays: packages.standard?.durationDays || 30,
      badge: 'Starter',
      badgeColor: 'bg-slate-900 text-white',
      accentColor: 'border-slate-300 hover:border-slate-400 bg-white',
      btnColor: 'bg-slate-900 hover:bg-slate-800 text-white',
      icon: Layers,
      tagline: packages.standard?.tagline || 'Standard public search visibility and direct customer contact',
      features: packages.standard?.features || [
        '30 days active listing visibility',
        'Direct phone & WhatsApp contact from buyers',
        'Search & category placement across Uganda',
        'Option to renew for UGX 2,000 after 30 days',
        'Zero sales commission'
      ]
    },
    {
      id: 'featured',
      name: packages.featured?.name || 'Featured Ad',
      feeUgx: featuredFee,
      durationDays: packages.featured?.durationDays || 30,
      badge: 'Most Popular 🔥',
      badgeColor: 'bg-amber-500 text-slate-950 font-black',
      accentColor: 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/30',
      btnColor: 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-sm',
      icon: Sparkles,
      tagline: packages.featured?.tagline || 'High-visibility placement on homepage and top of category search',
      features: packages.featured?.features || [
        'Priority homepage carousel placement',
        'Top of category search results',
        'Prominent Featured highlight badge',
        'Up to 3x more buyer inquiries & calls',
        'Zero commission on sales'
      ]
    },
    {
      id: 'boosted',
      name: packages.boosted?.name || 'Boosted Ad',
      feeUgx: boostedFee,
      durationDays: packages.boosted?.durationDays || 14,
      badge: 'Fast Discovery ⚡',
      badgeColor: 'bg-indigo-600 text-white font-bold',
      accentColor: 'border-indigo-300 hover:border-indigo-400 bg-indigo-50/20',
      btnColor: 'bg-indigo-600 hover:bg-indigo-700 text-white',
      icon: Zap,
      tagline: packages.boosted?.tagline || 'Accelerate lead discovery in location and related search matching',
      features: packages.boosted?.features || [
        'Boosted organic search discovery rank',
        'Recommended on similar listing pages',
        '14 days accelerated exposure',
        'Direct buyer WhatsApp & phone access',
        'Zero commission on sales'
      ]
    },
    {
      id: 'urgent',
      name: packages.urgent?.name || 'Urgent Ad',
      feeUgx: urgentFee,
      durationDays: packages.urgent?.durationDays || 14,
      badge: 'Urgent Deal 🚨',
      badgeColor: 'bg-rose-600 text-white font-bold',
      accentColor: 'border-rose-300 hover:border-rose-400 bg-rose-50/20',
      btnColor: 'bg-rose-600 hover:bg-rose-700 text-white',
      icon: Flame,
      tagline: packages.urgent?.tagline || 'Need a fast deal? Highlight your urgency to serious buyers',
      features: packages.urgent?.features || [
        'Prominent red Urgent badge on listing',
        'Listed in dedicated Urgent Deals section',
        'Alert notification to buyers with saved searches',
        'Direct contact with ready-cash buyers',
        'Zero commission on sales'
      ]
    },
    {
      id: 'business',
      name: packages.business?.name || 'Business Pro Pack',
      feeUgx: businessFee,
      durationDays: packages.business?.durationDays || 45,
      badge: 'Business Pro 💼',
      badgeColor: 'bg-emerald-700 text-white font-black',
      accentColor: 'border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500/20',
      btnColor: 'bg-emerald-700 hover:bg-emerald-800 text-white font-bold',
      icon: Briefcase,
      tagline: packages.business?.tagline || 'Ideal for established businesses, dealerships & multi-item suppliers',
      features: packages.business?.features || [
        '45 days prolonged listing duration',
        'Verified Business badge highlight',
        'Dedicated seller showcase on ad page',
        'Priority buyer inquiry alerts',
        'Maximum credibility & inquiries'
      ]
    },
    {
      id: 'renew',
      name: packages.renew?.name || 'Ad Re-subscription',
      feeUgx: renewalFee,
      durationDays: packages.renew?.durationDays || 30,
      badge: 'Reactivate 🔄',
      badgeColor: 'bg-teal-700 text-white font-bold',
      accentColor: 'border-teal-300 hover:border-teal-400 bg-teal-50/20',
      btnColor: 'bg-teal-700 hover:bg-teal-800 text-white',
      icon: RotateCw,
      tagline: packages.renew?.tagline || 'Make your expired ad visible again for another 30 days',
      features: packages.renew?.features || [
        '30 days renewed public visibility',
        'Keep all previous views, clicks & inquiries',
        'Instant reactivation via MTN MoMo or Airtel',
        'Applies to any expired listing',
        'Zero sales commission'
      ],
      isRenewal: true
    }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-1.5 sm:p-3 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-3xl w-full p-2.5 sm:p-3.5 shadow-xl border border-slate-200 overflow-hidden relative my-auto max-h-[92vh] flex flex-col">
        {/* Header Bar */}
        <div className="flex items-start justify-between pb-2 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-black tracking-wider text-emerald-800 uppercase bg-emerald-100 px-1.5 py-0.2 rounded-full">
                All 6 Packages
              </span>
              <span className="text-[10px] text-slate-700 font-bold">• Dynamic Platform Pricing (UGX)</span>
            </div>
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5">
              Advertisement Visibility &amp; Promotion Packages
            </h2>
            <p className="text-[10px] text-slate-700 font-medium max-w-xl">
              MTN Mobile Money &amp; Airtel Money supported with zero recurring deductions.
            </p>
          </div>
          <button
            onClick={() => setIsPricingOpen(false)}
            className="p-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Package Cards Grid */}
        <div className="overflow-y-auto py-2.5 pr-0.5 flex-1 space-y-2.5">
          {isFreePosting && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-950 text-[11px] font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Free Ad Posting is currently ACTIVE! Publish any new advertisement for FREE (UGX 0) for 30 days.</span>
            </div>
          )}
          {isFreeRenewal && (
            <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-300 text-teal-950 text-[11px] font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
              <span>Free Renewal Promotion ACTIVE! Claim a free 30-day extension in My Dashboard for up to {freeRenewalLimit} expired product(s).</span>
            </div>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
            {packageList.map((pkg) => {
              const IconComp = pkg.icon;
              return (
                <div
                  key={pkg.id}
                  className={`rounded-lg p-2 sm:p-2.5 border transition-all flex flex-col justify-between shadow-2xs hover:shadow-xs ${pkg.accentColor}`}
                >
                  <div>
                    {/* Top Row: Icon + Badge */}
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <div className="w-5 h-5 rounded bg-white border border-slate-300 shadow-2xs flex items-center justify-center text-slate-900">
                        <IconComp className="w-2.5 h-2.5" />
                      </div>
                      <span className={`text-[8px] px-1 py-0.2 rounded-full uppercase tracking-wider ${pkg.badgeColor}`}>
                        {pkg.badge}
                      </span>
                    </div>

                    {/* Title & Tagline */}
                    <h3 className="font-extrabold text-[11px] sm:text-xs text-slate-900">{pkg.name}</h3>
                    <p className="text-[9px] text-slate-700 font-medium line-clamp-1 leading-snug">
                      {pkg.tagline}
                    </p>

                    {/* Price and Duration */}
                    <div className="my-1.5 py-1 border-y border-slate-200/70">
                      <div className="flex items-baseline gap-1">
                        <span className="text-xs sm:text-sm font-black text-slate-900 tabular-nums">
                          {(isFreePosting && !pkg.isRenewal) || (isFreeRenewal && pkg.isRenewal) ? (
                            <span className="flex items-center gap-1.5">
                              <span className="text-emerald-700">
                                {pkg.isRenewal ? `FREE CLAIM (Up to ${freeRenewalLimit})` : 'FREE (UGX 0)'}
                              </span>
                              {pkg.feeUgx > 0 && (
                                <span className="text-[10px] font-medium text-slate-400 line-through">
                                  UGX {pkg.feeUgx.toLocaleString()}
                                </span>
                              )}
                            </span>
                          ) : (
                            <>UGX {pkg.feeUgx.toLocaleString()}</>
                          )}
                        </span>
                      </div>
                      <div className="text-[8.5px] font-bold text-emerald-800 mt-0.5 flex items-center gap-1">
                        <span>Active {isFreePosting && !pkg.isRenewal ? (settings?.standardDurationDays || 30) : pkg.durationDays} Days</span>
                        <span className="text-slate-700 font-semibold">• 0% Comm.</span>
                      </div>
                    </div>

                    {/* Feature Bullets */}
                    <ul className="space-y-0.5 text-[9px] text-slate-800 font-medium mb-2">
                      {pkg.features.map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-1">
                          <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-tight line-clamp-1">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Card Action */}
                  <div className="pt-1">
                    {pkg.isRenewal ? (
                      <button
                        onClick={() => {
                          setIsPricingOpen(false);
                          setCurrentView('my_dashboard');
                        }}
                        className={`w-full py-1 px-2 rounded-md text-[9.5px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${pkg.btnColor}`}
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                        <span>{isFreeRenewal ? 'Claim Free Renewal' : 'Renew'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => openPostAdWithPackage(pkg.id)}
                        className={`w-full py-1 px-2 rounded-md text-[9.5px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${pkg.btnColor}`}
                      >
                        <span>{isFreePosting ? 'Post Free Ad' : `Choose ${pkg.name}`}</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer info strip */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[9.5px] text-slate-700 font-medium">
          <div className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>
              Secure checkout via <strong>MTN MoMo</strong> (*165#) &amp; <strong>Airtel Money</strong> (*185#).
            </span>
          </div>
          <div className="text-[9px] text-slate-700 font-semibold">
            Zero deduction until ad is approved.
          </div>
        </div>
      </div>
    </div>
  );
};
