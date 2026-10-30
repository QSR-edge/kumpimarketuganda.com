import React from 'react';
import { useApp } from '../context/AppContext';
import { X, CheckCircle, Shield, Phone, DollarSign, Search, Users } from 'lucide-react';

export const HowItWorksModal: React.FC = () => {
  const { isHowItWorksOpen, setIsHowItWorksOpen, setIsPostingAd, settings } = useApp();

  if (!isHowItWorksOpen) return null;

  const publishingFee = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 overflow-hidden relative">
        <button
          onClick={() => setIsHowItWorksOpen(false)}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-6">
          <div>
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
              About Kumpi Market Uganda
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              How Kumpi Market Works
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
              We connect Ugandan sellers, farmers, entrepreneurs, and service providers directly with serious buyers. <strong>This is not an online store</strong> — buyers pay no checkout fees, and sellers keep 100% of their sale.
            </p>
          </div>

          {/* 3 Step Journey */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-sm">
                1
              </div>
              <h3 className="font-bold text-sm text-slate-900">Sellers Advertise</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Post your item or service with photos and price. Pay a small fee via MTN MoMo or Airtel Money to publish.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center text-sm">
                2
              </div>
              <h3 className="font-bold text-sm text-slate-900">Buyers Discover</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Buyers search by keyword, district, category, or condition, or post a "Wanted" request.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-sm">
                3
              </div>
              <h3 className="font-bold text-sm text-slate-900">Direct Contact</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Connect directly via Phone call or WhatsApp. Inspect in person and transact safely with zero middlemen.
              </p>
            </div>
          </div>

          {/* Why the small listing fee? */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-emerald-900">
              <Shield className="w-4 h-4 text-emerald-700" />
              Why do we charge a listing fee?
            </h4>
            <p className="text-xs leading-relaxed text-emerald-800">
              Free platforms get flooded with fake ads, duplicate spam, and scammers. The small fee (starting from UGX {publishingFee.toLocaleString()}) guarantees that only genuine, serious sellers advertise, protecting buyers and keeping the marketplace safe.
            </p>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              onClick={() => setIsHowItWorksOpen(false)}
              className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
            >
              Close
            </button>
            <button
              onClick={() => {
                setIsHowItWorksOpen(false);
                setIsPostingAd(true);
              }}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
            >
              Post an Ad Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
