import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getEligibleSubscriptionPackages, resolveSubscriptionTierId } from '../lib/packages';
import {
  Crown,
  Calendar,
  Clock,
  Layers,
  AlertTriangle,
  WifiOff,
  RefreshCw,
  ArrowUpRight,
  PlusCircle,
  History,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  LogIn
} from 'lucide-react';

interface MySubscriptionPanelProps {
  onManageProductsClick?: () => void;
  compact?: boolean;
  historyOnly?: boolean;
}

const formatShortDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-UG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

export const MySubscriptionPanel: React.FC<MySubscriptionPanelProps> = ({
  onManageProductsClick,
  compact = false,
  historyOnly = false
}) => {
  const {
    currentUser,
    settings,
    userSubscription,
    subscriptionLoading,
    subscriptionLoadError,
    refreshUserSubscription,
    openSubscriptionCheckout,
    openUploadFlow,
    openLoginModal
  } = useApp();

  const [showHistory, setShowHistory] = useState<boolean>(!compact);

  useEffect(() => {
    if (currentUser?.id && !historyOnly) {
      void refreshUserSubscription();
    }
  }, [currentUser?.id, historyOnly]);

  if (!currentUser?.id) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700">
            <Crown className="w-4 h-4 text-amber-500" />
            <span>My Subscription</span>
          </div>
          <h3 className="text-base font-extrabold text-slate-900">
            Sign in to view or manage your premium package
          </h3>
          <p className="text-xs text-slate-500">
            Subscribe to Bronze, Business Pro Pack, Business Golden, or Diamond to manage active product slots, edit, replace, and repost for free.
          </p>
        </div>
        <button
          type="button"
          onClick={openLoginModal}
          className="px-4 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In with Google</span>
        </button>
      </div>
    );
  }

  const eligiblePackages = getEligibleSubscriptionPackages(settings);
  const sub = userSubscription?.subscription || null;
  const hasSub = Boolean(userSubscription?.hasSubscription && sub);
  const confirmedNoPlan = Boolean(
    !hasSub && !subscriptionLoading && !subscriptionLoadError && userSubscription?.hasSubscription === false
  );
  const isUnverifiedConnection = !hasSub && !confirmedNoPlan;
  const isActive = Boolean(userSubscription?.isActive);
  const isExpired = Boolean(hasSub && userSubscription?.isExpired);
  const isExpiringSoon = Boolean(isActive && userSubscription?.isExpiringSoon);
  const remainingDays = Math.max(0, Number(userSubscription?.remainingDays ?? 0));
  const maxSlots = Math.max(0, Number(userSubscription?.maxSlots ?? sub?.listingLimit ?? 0));
  const usedSlots = Math.max(0, Number(userSubscription?.usedSlots ?? 0));
  const availableSlots = Math.max(0, Number(userSubscription?.availableSlots ?? Math.max(0, maxSlots - usedSlots)));
  const history = Array.isArray(userSubscription?.history) ? userSubscription.history : [];

  if (historyOnly) {
    const paymentEvents = history.flatMap((cycle) => {
      if (Array.isArray(cycle.history) && cycle.history.length > 0) {
        return cycle.history.map((h) => ({ id: h.id, date: h.purchasedAt, typeLabel: h.type.replace(/_/g, ' '), packageName: h.packageName, reference: h.paymentReference || cycle.paymentReference, validUntil: h.newExpiresAt, status: cycle.status, amountUgx: h.amountUgx }));
      }
      return [{ id: cycle.id, date: cycle.purchaseDate, typeLabel: 'purchase', packageName: cycle.packageName, reference: cycle.paymentReference, validUntil: cycle.expiresAt, status: cycle.status, amountUgx: cycle.amountUgx }];
    }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));

    return (
      <div className="w-full min-w-0 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 text-emerald-700"><History className="w-5 h-5" /><span className="text-sm font-extrabold">Payment &amp; Renewal History</span></div>
          <p className="mt-1 text-xs text-slate-500">A record of your subscription purchases and renewals.</p>
        </div>
        {paymentEvents.length === 0 ? (
          <p className="p-6 text-xs text-slate-500 text-center">No payment records recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200"><tr><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Package</th><th className="p-3">Reference</th><th className="p-3">Valid Until</th><th className="p-3">Status</th><th className="p-3 text-right">Amount (UGX)</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{paymentEvents.map((ev) => <tr key={ev.id} className="hover:bg-slate-50/70"><td className="p-3 text-slate-600 whitespace-nowrap">{formatShortDate(ev.date)}</td><td className="p-3 uppercase text-[10px] font-bold text-emerald-700 whitespace-nowrap">{ev.typeLabel}</td><td className="p-3 font-bold text-slate-900 whitespace-nowrap">{ev.packageName}</td><td className="p-3 font-mono text-[11px] text-slate-600">{ev.reference}</td><td className="p-3 text-slate-600 whitespace-nowrap">{formatShortDate(ev.validUntil)}</td><td className="p-3 whitespace-nowrap"><span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${ev.status === 'active' ? 'bg-emerald-100 text-emerald-800' : ev.status === 'expired' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}`}>{ev.status}</span></td><td className="p-3 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">{Number(ev.amountUgx || 0) > 0 ? `UGX ${Number(ev.amountUgx).toLocaleString()}` : 'Admin / Free'}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const activeTierId = sub ? resolveSubscriptionTierId(sub.packageId) : null;
  const activeTierIdx = activeTierId
    ? eligiblePackages.findIndex((p) => resolveSubscriptionTierId(p.id) === activeTierId)
    : -1;
  const nextUpgradePkg =
    activeTierIdx >= 0 && activeTierIdx < eligiblePackages.length - 1
      ? eligiblePackages[activeTierIdx + 1]
      : eligiblePackages[eligiblePackages.length - 1];

  const usagePercent = maxSlots > 0 ? Math.min(100, Math.round((usedSlots / maxSlots) * 100)) : 0;

  return (
    <div className="w-full min-w-0 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header Strip */}
      <div
        className={`p-2 sm:p-5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3 ${
          isExpired
            ? 'bg-rose-50/70 border-rose-200'
            : isExpiringSoon
              ? 'bg-amber-50/70 border-amber-200'
              : isActive
                ? 'bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-900 text-white border-slate-800'
                : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-start sm:items-center gap-2 sm:gap-3 min-w-0">
          <div
            className={`w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
              isActive
                ? 'bg-amber-400 text-slate-950'
                : isExpired
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <Crown className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1 sm:gap-2 min-w-0">
              <span
                className={`text-[8px] sm:text-[10.5px] font-black uppercase tracking-wide sm:tracking-wider ${
                  isActive ? 'text-amber-300' : 'text-slate-500'
                }`}
              >
                My Subscription
              </span>

              {subscriptionLoading && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-500/20 text-slate-300">
                  Syncing...
                </span>
              )}

              {isActive && !isExpiringSoon && (
                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black bg-emerald-500 text-white">
                  <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  ACTIVE PACKAGE
                </span>
              )}

              {isExpiringSoon && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
                  <AlertTriangle className="w-3 h-3" />
                  EXPIRING SOON ({remainingDays}d LEFT)
                </span>
              )}

              {isExpired && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                  <XCircle className="w-3 h-3" />
                  EXPIRED
                </span>
              )}

              {confirmedNoPlan && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-200 text-slate-700">
                  NO ACTIVE PLAN
                </span>
              )}

              {subscriptionLoadError && !hasSub && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                  <WifiOff className="w-3 h-3" />
                  PACKAGE STATUS UNAVAILABLE
                </span>
              )}

              {subscriptionLoadError && hasSub && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  <WifiOff className="w-3 h-3" />
                  SYNC PAUSED · VERIFIED CACHE
                </span>
              )}

              <span
                className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-bold uppercase ${
                  isActive
                    ? 'bg-white/15 text-white border border-white/20'
                    : currentUser.accountType === 'business'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                }`}
              >
                {currentUser.accountType === 'business' ? 'Business Account' : 'Regular Account'}
              </span>
            </div>

            <h2
              className={`text-sm sm:text-lg font-black mt-0.5 leading-tight truncate ${
                isActive ? 'text-white' : 'text-slate-900'
              }`}
            >
              {hasSub
                ? sub?.packageName || 'Premium Package'
                : subscriptionLoading
                  ? 'Checking your package status…'
                  : subscriptionLoadError
                    ? 'Unable to verify your package'
                    : confirmedNoPlan
                      ? 'Unlock a Premium Account Package'
                      : 'Checking your package status…'}
            </h2>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 sm:gap-2 w-full lg:w-auto min-w-0">
          {isActive && availableSlots > 0 && (
            <button
              type="button"
              onClick={() => {
                void openUploadFlow();
              }}
              className="w-full min-w-0 justify-center px-2 sm:px-3.5 py-2 min-h-[36px] sm:min-h-[38px] rounded-lg sm:rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Upload Product</span>
            </button>
          )}

          {hasSub && sub && (
            <button
              type="button"
              onClick={() => openSubscriptionCheckout(sub.packageId, 'renewal')}
              className={`w-full min-w-0 justify-center px-2 sm:px-3.5 py-2 min-h-[36px] sm:min-h-[38px] rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer ${
                isExpired || isExpiringSoon
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
              }`}
            >
              <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{isExpired ? 'Renew Package' : 'Renew / Extend'}</span>
            </button>
          )}

          {(confirmedNoPlan || (hasSub && activeTierIdx < eligiblePackages.length - 1)) && (
            <button
              type="button"
              onClick={() =>
                openSubscriptionCheckout(
                  hasSub && nextUpgradePkg ? nextUpgradePkg.id : 'bronze',
                  hasSub ? 'upgrade' : 'purchase'
                )
              }
              className={`w-full min-w-0 justify-center px-2 sm:px-3.5 py-2 min-h-[36px] sm:min-h-[38px] rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer ${
                !hasSub
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : isActive
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{hasSub ? 'Upgrade Package' : 'Subscribe Now'}</span>
            </button>
          )}

          {onManageProductsClick && (
            <button
              type="button"
              onClick={onManageProductsClick}
              className={`w-full min-w-0 justify-center px-2 sm:px-3 py-2 min-h-[34px] sm:min-h-[38px] rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Manage Products
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void refreshUserSubscription();
            }}
            title="Sync subscription status"
            className={`w-full sm:w-auto p-2 min-h-[34px] sm:min-h-[38px] min-w-0 sm:min-w-[38px] rounded-lg sm:rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              isActive
                ? 'bg-white/10 hover:bg-white/20 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${subscriptionLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Warning Banners */}
      {isExpired && sub && (
        <div className="px-4 sm:px-5 py-3 bg-rose-50 border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-rose-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              Your <strong>{sub.packageName}</strong> package expired on{' '}
              <strong>{formatShortDate(sub.expiresAt)}</strong>. Your existing products and history are safely preserved,
              but package-based posting and privileges are paused until renewal.
            </span>
          </div>
          <button
            type="button"
            onClick={() => openSubscriptionCheckout(sub.packageId, 'renewal')}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
          >
            Renew {sub.packageName}
          </button>
        </div>
      )}

      {isExpiringSoon && sub && (
        <div className="px-4 sm:px-5 py-3 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Renewal Reminder:</strong> Your <strong>{sub.packageName}</strong> subscription expires in{' '}
              <strong>
                {remainingDays} day{remainingDays === 1 ? '' : 's'}
              </strong>{' '}
              ({formatShortDate(sub.expiresAt)}). Renew early to keep your slots and privileges uninterrupted.
            </span>
          </div>
          <button
            type="button"
            onClick={() => openSubscriptionCheckout(sub.packageId, 'renewal')}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
          >
            Renew Now
          </button>
        </div>
      )}

      {/* Main Metrics Grid */}
      {hasSub && sub ? (
        <div className="p-2.5 sm:p-5 space-y-3 sm:space-y-4 min-w-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 min-w-0">
            <div className="min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-500">
                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-emerald-600" />
                <span>Purchased</span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1">
                {formatShortDate(sub.purchaseDate)}
              </p>
            </div>

            <div className="min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-500">
                <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-rose-600" />
                <span>Expiry Date</span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1">
                {formatShortDate(sub.expiresAt)}
              </p>
            </div>

            <div
              className={`min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl border ${
                isExpired
                  ? 'bg-rose-50 border-rose-200'
                  : isExpiringSoon
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-600">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>Days Remaining</span>
              </div>
              <p
                className={`text-sm sm:text-base font-black tabular-nums mt-1 ${
                  isExpired ? 'text-rose-700' : isExpiringSoon ? 'text-amber-800' : 'text-emerald-800'
                }`}
              >
                {isExpired ? '0 days (Expired)' : `${remainingDays} day${remainingDays === 1 ? '' : 's'}`}
              </p>
            </div>

            <div className="min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-500">
                <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-slate-600" />
                <span>Max Slots</span>
              </div>
              <p className="text-sm sm:text-base font-black text-slate-900 tabular-nums mt-1">
                {maxSlots}
              </p>
            </div>

            <div className="min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-500">
                <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-blue-600" />
                <span>Used Slots</span>
              </div>
              <p className="text-sm sm:text-base font-black text-blue-700 tabular-nums mt-1">
                {usedSlots}
              </p>
            </div>

            <div
              className={`min-w-0 p-2 sm:p-3 rounded-lg sm:rounded-xl border ${
                availableSlots === 0 && isActive
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-[9px] sm:text-[10px] leading-tight font-bold uppercase tracking-wide sm:tracking-wider text-slate-600">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-emerald-700" />
                <span>Available Slots</span>
              </div>
              <p
                className={`text-sm sm:text-base font-black tabular-nums mt-1 ${
                  availableSlots === 0 && isActive ? 'text-amber-800' : 'text-emerald-800'
                }`}
              >
                {isActive ? availableSlots : 0}
              </p>
            </div>
          </div>

          {/* Slot Usage Bar */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700">
                Active Product Slot Usage: <strong className="tabular-nums">{usedSlots}</strong> of{' '}
                <strong className="tabular-nums">{maxSlots}</strong> used
              </span>
              <span className="text-[11px] text-slate-500">
                Active listings only — deleting a product immediately frees its slot. Edit, replace &amp; repost are free while active.
              </span>
            </div>
            <svg
              role="progressbar"
              aria-valuenow={usedSlots}
              aria-valuemin={0}
              aria-valuemax={Math.max(1, maxSlots)}
              className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 block"
            >
              <rect
                x="0"
                y="0"
                width={`${usagePercent}%`}
                height="100%"
                className={availableSlots === 0 ? 'fill-amber-500' : 'fill-emerald-600'}
              />
            </svg>
          </div>

          {/* Privileges */}
          {isActive && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-slate-500 mr-1">Active Privileges:</span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                Free Edit &amp; Replace (UGX 0)
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                Free Reposting
              </span>
              {sub.privileges?.priorityPlacement && (
                <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[10.5px] font-bold">
                  Priority Placement
                </span>
              )}
              {sub.privileges?.featuredBadge && (
                <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[10.5px] font-bold">
                  Featured Tier Badge
                </span>
              )}
              {sub.privileges?.storefrontHighlight && (
                <span className="px-2 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-800 text-[10.5px] font-bold">
                  Storefront Highlight
                </span>
              )}
            </div>
          )}


        </div>
      ) : isUnverifiedConnection ? (
        <div className="p-4 sm:p-5 space-y-3">
          {subscriptionLoading ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-xs text-slate-700">
              <RefreshCw className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
              <div>
                <p className="font-bold text-slate-900">Verifying your subscription with Kumpi Market…</p>
                <p className="text-slate-500 mt-0.5">
                  Checking your active package and listing slots. This stays lightweight on mobile data and 2G connections.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-amber-950">
                <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">Could not verify your subscription on this connection</p>
                  <p className="text-amber-900 mt-0.5">
                    Your connection was interrupted or timed out before the server responded. Your account has not been marked as inactive — tap Retry Verification once your mobile data or Wi-Fi stabilizes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void refreshUserSubscription();
                }}
                className="shrink-0 px-3.5 py-2 bg-slate-900 hover:bg-black text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${subscriptionLoading ? 'animate-spin' : ''}`} />
                <span>Retry Verification</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Server-confirmed empty state with quick summary of all 4 packages */
        <div className="p-4 sm:p-5 space-y-3">
          <p className="text-xs text-slate-600">
            Choose one of our 4 official subscription packages via JjumaPay to unlock multi-product slots, free editing, instant slot replacement when deleting/updating items, and free reposting:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {eligiblePackages.map((pkg) => (
              <div
                key={pkg.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-emerald-400 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-slate-900">{pkg.name}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {pkg.listingQuantity} slots
                    </span>
                  </div>
                  <p className="text-sm font-black text-emerald-700 tabular-nums mt-1">
                    UGX {Number(pkg.feeUgx).toLocaleString()}
                  </p>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    {pkg.durationDays} days · Free edits &amp; reposts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSubscriptionCheckout(pkg.id, 'purchase')}
                  className="w-full py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Activate {pkg.name}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
