import React from 'react';
import { useApp } from '../context/AppContext';
import { X, CheckCircle, Shield, Phone, DollarSign, Search, Users, Mail } from 'lucide-react';

export const HowItWorksModal: React.FC = () => {
  const { isHowItWorksOpen, setIsHowItWorksOpen, setIsPostingAd, settings, openSupportContact } = useApp();

  if (!isHowItWorksOpen) return null;

  const publishingFee = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
      <div className="bg-white rounded-xl max-w-lg w-full p-3.5 sm:p-4 shadow-xl border border-slate-200 overflow-hidden relative text-slate-800">
        <button
          onClick={() => setIsHowItWorksOpen(false)}
          className="absolute top-3 right-3 p-1 text-slate-400 hover:text-slate-700 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-3">
          <div>
            <span className="text-[9.5px] font-bold text-emerald-600 uppercase tracking-wider">
              About Kumpi Market Uganda
            </span>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
              How Kumpi Market Works
            </h2>
            <p className="text-[10.5px] text-slate-600 mt-1 leading-snug">
              We connect Ugandan sellers, farmers, entrepreneurs, and service providers directly with serious buyers. Buyers pay zero checkout fees, and sellers keep 100% of their sale.
            </p>
          </div>

          {/* 3 Step Journey */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="w-6 h-6 rounded bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                1
              </div>
              <h3 className="font-bold text-[11px] text-slate-900">Sellers Advertise</h3>
              <p className="text-[9.5px] text-slate-600 leading-snug">
                Post your item with photos and price. Pay via MTN MoMo or Airtel Money.
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="w-6 h-6 rounded bg-slate-900 text-white font-bold flex items-center justify-center text-xs">
                2
              </div>
              <h3 className="font-bold text-[11px] text-slate-900">Buyers Discover</h3>
              <p className="text-[9.5px] text-slate-600 leading-snug">
                Buyers search by keyword, district, category, or condition.
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="w-6 h-6 rounded bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                3
              </div>
              <h3 className="font-bold text-[11px] text-slate-900">Direct Contact</h3>
              <p className="text-[9.5px] text-slate-600 leading-snug">
                Connect directly via Phone call or WhatsApp. Inspect in person.
              </p>
            </div>
          </div>

          {/* Why the small listing fee? */}
          <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-0.5">
            <h4 className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 text-emerald-900">
              <Shield className="w-3 h-3 text-emerald-700" />
              Why do we charge a listing fee?
            </h4>
            <p className="text-[9.5px] leading-snug text-emerald-800">
              The small fee (from UGX {publishingFee.toLocaleString()}) guarantees that only genuine, serious sellers advertise, protecting buyers from spam and fraud.
            </p>
          </div>

          {/* Official Support Info */}
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px]">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>Official Help &amp; Support:</span>
            </span>
            <button
              type="button"
              onClick={openSupportContact}
              className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer text-left"
            >
              support@kumpimarketuganda.com
            </button>
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button
              onClick={() => setIsHowItWorksOpen(false)}
              className="px-3 py-1.5 border border-slate-200 text-slate-700 rounded-md text-[10.5px] font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                setIsHowItWorksOpen(false);
                setIsPostingAd(true);
              }}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[10.5px] font-bold shadow-2xs cursor-pointer"
            >
              Post an Ad Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
