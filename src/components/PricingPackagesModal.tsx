import React from 'react';
import { useApp } from '../context/AppContext';
import { getPackagesForAccount, isEligibleSubscriptionPackage, isFreePostingEnabled, resolveSubscriptionTierId } from '../lib/packages';
import { PromotionPackage } from '../types';
import {
  X,
  Check,
  Star,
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
        icon: Star,
        badgeColor: 'bg-amber-400 text-slate-950 font-extrabold',
        accentColor: 'border-amber-400 bg-white',
        btnColor: 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold'
      };
    case 'agent':
    case 'bronze':
      return {
        icon: Award,
        badgeColor: 'bg-amber-800 text-white font-bold',
        accentColor: 'border-amber-700 hover:border-amber-800 bg-white',
        btnColor: 'bg-amber-800 hover:bg-amber-900 text-white font-bold'
      };
    case 'business_pro':
    case 'business':
      return {
        icon: Briefcase,
        badgeColor: 'bg-emerald-700 text-white font-extrabold',
        accentColor: 'border-emerald-500 bg-white',
        btnColor: 'bg-emerald-700 hover:bg-emerald-800 text-white font-bold'
      };
    case 'business_golden':
      return {
        icon: Award,
        badgeColor: 'bg-amber-500 text-slate-950 font-extrabold',
        accentColor: 'border-amber-500 bg-white',
        btnColor: 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold'
      };
    case 'diamond':
      return {
        icon: Gem,
        badgeColor: 'bg-emerald-950 text-amber-300 font-extrabold',
        accentColor: 'border-emerald-800 bg-white',
        btnColor: 'bg-emerald-900 hover:bg-emerald-950 text-white font-extrabold'
      };
    case 'renew':
      return {
        icon: RotateCw,
        badgeColor: 'bg-teal-700 text-white font-bold',
        accentColor: 'border-slate-300 hover:border-teal-500 bg-white',
        btnColor: 'bg-teal-700 hover:bg-teal-800 text-white'
      };
    default:
      return {
        icon: Layers,
        badgeColor: 'bg-slate-800 text-white font-bold',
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
    userSubscription,
    openPostAdWithPackage,
    openSubscriptionCheckout,
    openUploadFlow
  } = useApp();

  if (!isPricingOpen) return null;

  const isFreePosting = isFreePostingEnabled(settings);
  const isFreeBoost = Boolean(settings?.freeBoostEnabled);
  const isFreeRenewal = Boolean(settings?.freeRenewalEnabled);
  const freeRenewalLimit = Number(settings?.freeRenewalLimitPerUser ?? 1);

  const isBusinessOrAdmin = currentUser?.accountType === 'business' || currentUser?.role === 'admin';
  const accountUserForFilter = currentUser
    ? currentUser
    : { accountType: 'regular' as const, role: 'buyer' as const };

  const packageList = getPackagesForAccount(settings, accountUserForFilter, {
    includeRenewal: false,
    includeInactive: false
  })
    // During admin-enabled free posting, keep only the Standard (UGX 2,000) option.
    // The package remains configured and is displayed as FREE until the setting is disabled.
    .filter((pkg) => !isFreePosting || pkg.id === 'standard')
    .map((pkg) => {
    const isStandard = pkg.id === 'standard';
    const effectiveFee =
      isStandard && isFreePosting
        ? 0
        : isStandard && settings?.standardListingFeeUgx !== undefined
          ? Number(pkg.feeUgx ?? settings.standardListingFeeUgx)
          : Number(pkg.feeUgx || 0);
    return {
      ...pkg,
      feeUgx: effectiveFee
    };
  });

  return (
    <div
      onClick={() => setIsPricingOpen(false)}
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl border border-slate-300 overflow-hidden relative my-auto max-h-[88dvh] flex flex-col"
      >
        {/* Header Bar */}
        <div className="shrink-0 flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold text-emerald-700 uppercase tracking-wider">
              {packageList.length} Packages · {isBusinessOrAdmin ? 'Business Account Tiers' : 'Regular Account Tiers'}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              Advertisement Visibility &amp; Promotion Packages
            </h2>
            <p className="text-[11px] text-slate-600 font-medium max-w-xl mt-0.5 leading-snug">
              {isBusinessOrAdmin
                ? 'Choose any single-product or multi-item business tier plus optional Boost & Featured add-ons.'
                : 'Select Standard or Bronze for your listing, plus optional banner Boost.'}
            </p>
          </div>
          <button
            onClick={() => setIsPricingOpen(false)}
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Package Cards Grid */}
        <div className="overflow-y-auto py-4 pr-0.5 flex-1 min-h-0 space-y-3">
          {isFreePosting && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Free Ad Posting is active — publish any new advertisement for FREE (UGX 0).</span>
            </div>
          )}
          {isFreeRenewal && (
            <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-300 text-teal-950 text-xs font-bold flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Free Renewal active — claim a 30-day extension in My Dashboard for up to {freeRenewalLimit} expired item(s).</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 min-w-0">
            {packageList.map((pkg) => {
              const visual = getPackageVisuals(pkg);
              const IconComp = visual.icon;
              const qty = Math.max(1, Number(pkg.listingQuantity || 1));
              const resolvedBoostFee = isFreeBoost
                ? 0
                : Math.max(0, Number(pkg.boostPriceUgx ?? settings?.boostPriceUgx ?? 5000));

              return (
                <div
                  key={pkg.id}
                  className={`w-full min-w-0 rounded-xl p-3.5 sm:p-4 border transition-colors flex flex-col justify-between gap-3 ${visual.accentColor}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-300 flex items-center justify-center text-slate-900 shrink-0">
                        <IconComp className="w-4 h-4" />
                      </div>
                      <span className={`max-w-[72%] min-w-0 text-[10px] px-2 py-0.5 rounded uppercase tracking-wide text-center whitespace-normal break-words leading-tight ${visual.badgeColor}`}>
                        {pkg.badge || pkg.name}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 leading-tight break-words">{pkg.name}</h3>
                    <p className="text-[11px] sm:text-xs text-slate-600 font-medium line-clamp-2 leading-snug mt-0.5 break-words">
                      {pkg.tagline}
                    </p>

                    <div className="my-2 py-1.5 border-y border-slate-200 min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-sm sm:text-base font-black text-slate-900 tabular-nums break-words">
                          {isFreePosting ? (
                            <span className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-emerald-700">FREE (UGX 0)</span>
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
                      <div className="text-[11px] font-semibold text-slate-700 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-emerald-800">
                          {isFreePosting ? (settings?.standardDurationDays || 30) : pkg.durationDays} Days
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {qty > 1 ? `Up to ${qty} listings` : '1 product listing'}
                        </span>
                      </div>
                      <div className="mt-2 text-[10.5px] sm:text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug break-words">
                        Boost: {resolvedBoostFee === 0 ? 'FREE' : `+UGX ${resolvedBoostFee.toLocaleString()}`}
                        {isBusinessOrAdmin && ` · Featured +UGX ${Number(pkg.featuredPriceUgx ?? 10000).toLocaleString()}`}
                        {typeof pkg.renewalFeeUgx === 'number' && ` · Renew UGX ${pkg.renewalFeeUgx.toLocaleString()}`}
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-[11px] text-slate-700 font-medium mb-3 min-w-0">
                      {(pkg.features || []).map((feat, fIdx) => (
                        <li key={fIdx} className="flex items-start gap-1.5 min-w-0">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span className="leading-snug min-w-0 break-words">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-1">
                    {(() => {
                      const isSubTier = isEligibleSubscriptionPackage(pkg.id, pkg);
                      const tier = resolveSubscriptionTierId(pkg.id, pkg);
                      const activeTier = userSubscription?.isActive && userSubscription.subscription
                        ? resolveSubscriptionTierId(userSubscription.subscription.packageId)
                        : null;
                      const hasFreeSlotOnThisTier = Boolean(
                        isSubTier && tier && activeTier === tier && (userSubscription?.availableSlots ?? 0) > 0
                      );
                      return (
                        <button
                          onClick={() => {
                            if (hasFreeSlotOnThisTier) {
                              void openUploadFlow({ preselectPackageId: pkg.id });
                            } else if (isSubTier) {
                              openSubscriptionCheckout(
                                pkg.id,
                                userSubscription?.hasSubscription ? (activeTier === tier ? 'renewal' : 'upgrade') : 'purchase'
                              );
                            } else {
                              openPostAdWithPackage(pkg.id);
                            }
                          }}
                          className={`w-full min-w-0 min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold leading-tight transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${visual.btnColor}`}
                        >
                          <span className="min-w-0 break-words text-center">
                            {hasFreeSlotOnThisTier
                              ? `Upload Free (${userSubscription?.availableSlots} slot left)`
                              : isSubTier
                                ? activeTier === tier
                                  ? `Renew ${pkg.name}`
                                  : userSubscription?.hasSubscription
                                    ? `Upgrade to ${pkg.name}`
                                    : `Subscribe to ${pkg.name}`
                                : isFreePosting
                                  ? 'Post Free Ad'
                                  : `Choose ${pkg.name}`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer info strip */}
        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-700 font-medium">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Checkout via <strong>MTN MoMo</strong> (*165#) &amp; <strong>Airtel Money</strong> (*185#).
            </span>
          </div>
          <div className="text-[11px] text-slate-600 font-semibold">
            No deduction until payment is confirmed.
          </div>
        </div>
      </div>
    </div>
  );
};
