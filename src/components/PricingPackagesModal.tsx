import React from 'react';
import { useApp } from '../context/AppContext';
import { getPackagesForAccount } from '../lib/packages';
import { PromotionPackage } from '../types';
import {
  X,
  Check,
  Sparkles,
  Zap,
  Briefcase,
  RotateCw,
  Layers,
  ArrowRight,
  ShieldCheck,
  Award,
  Gem
} from 'lucide-react';

function getPackageVisuals(pkg: PromotionPackage) {
  switch (pkg.id) {
    case 'featured':
      return {
        icon: Sparkles,
        badgeColor: 'bg-amber-500 text-slate-950 font-black',
        accentColor: 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/30',
        btnColor: 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-sm'
      };
    case 'boosted':
      return {
        icon: Zap,
        badgeColor: 'bg-indigo-600 text-white font-bold',
        accentColor: 'border-indigo-300 hover:border-indigo-400 bg-indigo-50/20',
        btnColor: 'bg-indigo-600 hover:bg-indigo-700 text-white'
      };
    case 'agent':
      return {
        icon: Award,
        badgeColor: 'bg-sky-700 text-white font-bold',
        accentColor: 'border-sky-300 hover:border-sky-400 bg-sky-50/20',
        btnColor: 'bg-sky-700 hover:bg-sky-800 text-white'
      };
    case 'business_pro':
    case 'business':
      return {
        icon: Briefcase,
        badgeColor: 'bg-emerald-700 text-white font-black',
        accentColor: 'border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500/20',
        btnColor: 'bg-emerald-700 hover:bg-emerald-800 text-white font-bold'
      };
    case 'business_golden':
      return {
        icon: Sparkles,
        badgeColor: 'bg-yellow-500 text-slate-950 font-black',
        accentColor: 'border-yellow-500 bg-yellow-50/40 ring-1 ring-yellow-500/30',
        btnColor: 'bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-black'
      };
    case 'diamond':
      return {
        icon: Gem,
        badgeColor: 'bg-violet-700 text-white font-black',
        accentColor: 'border-violet-500 bg-violet-50/35 ring-2 ring-violet-500/25',
        btnColor: 'bg-violet-700 hover:bg-violet-800 text-white font-black'
      };
    case 'renew':
      return {
        icon: RotateCw,
        badgeColor: 'bg-teal-700 text-white font-bold',
        accentColor: 'border-teal-300 hover:border-teal-400 bg-teal-50/20',
        btnColor: 'bg-teal-700 hover:bg-teal-800 text-white'
      };
    default:
      return {
        icon: Layers,
        badgeColor: 'bg-slate-900 text-white',
        accentColor: 'border-slate-300 hover:border-slate-400 bg-white',
        btnColor: 'bg-slate-900 hover:bg-slate-800 text-white'
      };
  }
}

export const PricingPackagesModal: React.FC = () => {
  const {
    isPricingOpen,
    setIsPricingOpen,
    settings,
    currentUser,
    openPostAdWithPackage,
    setCurrentView
  } = useApp();

  if (!isPricingOpen) return null;

  const isFreePosting = Boolean(settings?.freePostingEnabled);
  const isFreeRenewal = Boolean(settings?.freeRenewalEnabled);
  const freeRenewalLimit = Number(settings?.freeRenewalLimitPerUser ?? 1);

  const isBusinessOrAdmin = currentUser?.accountType === 'business' || currentUser?.role === 'admin';
  const accountUserForFilter = currentUser
    ? currentUser
    : { accountType: 'regular' as const, role: 'buyer' as const };

  // Regular accounts must only see single-product / regular packages (+ renewal).
  // Business accounts & admins see all Regular packages PLUS Business Pro, Business Golden & Diamond.
  const packageList = getPackagesForAccount(settings, accountUserForFilter, {
    includeRenewal: true,
    includeInactive: false
  }).map((pkg) => {
    const isStandard = pkg.id === 'standard';
    const effectiveFee =
      isStandard && isFreePosting
        ? 0
        : isStandard && settings?.standardListingFeeUgx !== undefined
          ? Number(pkg.feeUgx ?? settings.standardListingFeeUgx)
          : pkg.id === 'renew' && settings?.renewalFeeUgx !== undefined
            ? Number(pkg.feeUgx ?? settings.renewalFeeUgx)
            : Number(pkg.feeUgx || 0);
    return {
      ...pkg,
      feeUgx: effectiveFee
    };
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-5xl w-full p-4 sm:p-5 shadow-xl border border-slate-200 overflow-hidden relative my-auto max-h-[92vh] flex flex-col">
        {/* Header Bar */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black tracking-wider text-emerald-800 uppercase bg-emerald-100 px-2 py-0.5 rounded-full">
                {packageList.length} Active Packages
              </span>
              <span className="text-[11px] text-slate-700 font-bold">
                • {isBusinessOrAdmin ? 'Business Account Tiers (Includes Single-Product Access)' : 'Regular Account Packages'}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">
              Advertisement Visibility &amp; Promotion Packages
            </h2>
            <p className="text-xs text-slate-600 font-medium max-w-2xl mt-0.5">
              {isBusinessOrAdmin
                ? 'As a Business account, you can purchase single-product listings using any available package including Business Pro, Business Golden, and Diamond.'
                : 'Select Standard, Featured, Boosted, or Agent for your single-product listings. Business accounts unlock Business Pro, Business Golden, and Diamond tiers.'}
            </p>
          </div>
          <button
            onClick={() => setIsPricingOpen(false)}
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Package Cards Grid */}
        <div className="overflow-y-auto py-3.5 pr-0.5 flex-1 space-y-3">
          {isFreePosting && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Free Ad Posting is currently ACTIVE! Publish any new advertisement for FREE (UGX 0).</span>
            </div>
          )}
          {isFreeRenewal && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-300 text-teal-950 text-xs font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
              <span>Free Renewal Promotion ACTIVE! Claim a free 30-day extension in My Dashboard for up to {freeRenewalLimit} expired product(s).</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {packageList.map((pkg) => {
              const visual = getPackageVisuals(pkg);
              const IconComp = visual.icon;
              const isRenewal = Boolean(pkg.isRenewal || pkg.id === 'renew');
              const qty = Math.max(1, Number(pkg.listingQuantity || 1));

              return (
                <div
                  key={pkg.id}
                  className={`rounded-xl p-3.5 sm:p-4 border transition-all flex flex-col justify-between shadow-2xs hover:shadow-xs ${visual.accentColor}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-300 shadow-2xs flex items-center justify-center text-slate-900 shrink-0">
                        <IconComp className="w-4 h-4" />
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider ${visual.badgeColor}`}>
                        {pkg.badge || pkg.name}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-sm text-slate-900">{pkg.name}</h3>
                    <p className="text-xs text-slate-600 font-medium line-clamp-2 leading-snug mt-0.5">
                      {pkg.tagline}
                    </p>

                    <div className="my-2.5 py-2 border-y border-slate-200/70">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-base font-black text-slate-900 tabular-nums">
                          {(isFreePosting && !isRenewal) || (isFreeRenewal && isRenewal) ? (
                            <span className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-emerald-700">
                                {isRenewal ? `FREE CLAIM (Up to ${freeRenewalLimit})` : 'FREE (UGX 0)'}
                              </span>
                              {pkg.feeUgx > 0 && (
                                <span className="text-xs font-medium text-slate-400 line-through">
                                  UGX {pkg.feeUgx.toLocaleString()}
                                </span>
                              )}
                            </span>
                          ) : (
                            <>UGX {pkg.feeUgx.toLocaleString()}</>
                          )}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-emerald-800 mt-1 flex items-center gap-1.5 flex-wrap">
                        <span>{isFreePosting && !isRenewal ? (settings?.standardDurationDays || 30) : pkg.durationDays} Days</span>
                        <span className="text-slate-600 font-semibold">
                          • {qty > 1 ? `Up to ${qty} listings / Single-product OK` : '1 product listing'}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1 text-[11px] text-slate-800 font-medium mb-3">
                      {(pkg.features || []).map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-1.5">
                    {isRenewal ? (
                      <button
                        onClick={() => {
                          setIsPricingOpen(false);
                          setCurrentView('my_dashboard');
                        }}
                        className={`w-full min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${visual.btnColor}`}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>{isFreeRenewal ? 'Claim Free Renewal' : 'Renew Expired Ad'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => openPostAdWithPackage(pkg.id)}
                        className={`w-full min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${visual.btnColor}`}
                      >
                        <span>{isFreePosting ? 'Post Free Ad' : `Choose ${pkg.name}`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer info strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-700 font-medium">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Secure checkout via <strong>MTN MoMo</strong> (*165#) &amp; <strong>Airtel Money</strong> (*185#).
            </span>
          </div>
          <div className="text-[11px] text-slate-700 font-semibold">
            Zero deduction until ad is approved.
          </div>
        </div>
      </div>
    </div>
  );
};
