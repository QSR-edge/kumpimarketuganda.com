import React from 'react';
import { useApp } from '../context/AppContext';
import { X, Check, Sparkles } from 'lucide-react';

export const PricingPackagesModal: React.FC = () => {
  const { isPricingOpen, setIsPricingOpen, settings, setIsPostingAd } = useApp();

  if (!isPricingOpen) return null;

  const publishingFee = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;
  const renewalFee = settings?.renewalFeeUgx || settings?.packages?.renew?.feeUgx || 2000;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 overflow-hidden relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={() => setIsPricingOpen(false)}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-6">
          <div className="text-center max-w-lg mx-auto">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Transparent Pricing (UGX)
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              Advertisement Visibility Packages
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Choose the right exposure for your item or service. No recurring subscriptions or automatic renewal charges.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 max-w-2xl mx-auto">
            {/* Card 1: Dynamic Publishing Fee */}
            <div className="rounded-2xl p-6 border border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-lg text-slate-900">Publish Any Advertisement</h3>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-600 text-white uppercase">
                    All Categories
                  </span>
                </div>
                <p className="text-xs text-slate-600">Standard publication for all items, vehicles, properties, services & jobs</p>

                <div className="my-4 pb-4 border-b border-emerald-200/60">
                  <span className="text-3xl font-black text-slate-900 tabular-nums">
                    UGX {publishingFee.toLocaleString()}
                  </span>
                  <span className="text-xs text-emerald-800 font-semibold block mt-1">
                    Visible for 30 Days
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>30 days active visibility on search & category pages</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Direct phone calls & WhatsApp inquiries from buyers</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Easy manual details entry (no pre-filled clutter)</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Zero commission on sales</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPricingOpen(false);
                  setIsPostingAd(true);
                }}
                className="w-full mt-6 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer"
              >
                Post an Ad (UGX {publishingFee.toLocaleString()})
              </button>
            </div>

            {/* Card 2: Dynamic Renewal Fee */}
            <div className="rounded-2xl p-6 border border-slate-200 bg-white shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-lg text-slate-900">Re-subscription / Renewal</h3>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-400 text-amber-950 uppercase">
                    30 Days More
                  </span>
                </div>
                <p className="text-xs text-slate-500">When an ad reaches 30 days and becomes invisible, reactivate it anytime</p>

                <div className="my-4 pb-4 border-b border-slate-100">
                  <span className="text-3xl font-black text-slate-900 tabular-nums">
                    UGX {renewalFee.toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-500 font-semibold block mt-1">
                    for an additional 30 Days
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Make your product visible again immediately</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Retains all previous view stats and inquiries</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Expires after 30 days unless renewed again</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>One-click renewal via MTN MoMo or Airtel Money</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center text-[11px] text-slate-500 font-medium">
                Renewable from your Seller Dashboard
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
            Payment accepted via <strong>MTN Mobile Money</strong> (*165#), <strong>Airtel Money</strong> (*185#), and Visa/Mastercard.
          </div>
        </div>
      </div>
    </div>
  );
};
