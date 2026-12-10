import React from 'react';
import { useApp } from '../context/AppContext';
import { X, CheckCircle, Shield, Phone, DollarSign, Search, Users, Mail } from 'lucide-react';

export const HowItWorksModal: React.FC = () => {
  const { isHowItWorksOpen, setIsHowItWorksOpen, openUploadFlow, settings, openSupportContact } = useApp();

  if (!isHowItWorksOpen) return null;

  const publishingFee = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-xl border border-slate-200 overflow-y-auto relative text-slate-800 my-auto max-h-[78dvh]">
        <button
          onClick={() => setIsHowItWorksOpen(false)}
          className="absolute top-3.5 right-3.5 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-4">
          <div className="pr-8">
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
              About Kumpi Market Uganda
            </span>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
              How Kumpi Market Works
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              We connect Ugandan sellers, farmers, entrepreneurs, and service providers directly with serious buyers. Buyers pay zero checkout fees, and sellers keep 100% of their sale.
            </p>
          </div>

          {/* 3 Step Journey */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                1
              </div>
              <h3 className="font-bold text-xs text-slate-900">Sellers Advertise</h3>
              <p className="text-[11px] text-slate-600 leading-snug">
                Post your item with photos and price. Pay via MTN MoMo or Airtel Money.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center text-xs">
                2
              </div>
              <h3 className="font-bold text-xs text-slate-900">Buyers Discover</h3>
              <p className="text-[11px] text-slate-600 leading-snug">
                Buyers search by keyword, district, category, or condition.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                3
              </div>
              <h3 className="font-bold text-xs text-slate-900">Direct Contact</h3>
              <p className="text-[11px] text-slate-600 leading-snug">
                Connect directly via Phone call or WhatsApp. Inspect in person.
              </p>
            </div>
          </div>

          {/* Why the small listing fee? */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1">
            <h4 className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 text-emerald-900">
              <Shield className="w-3.5 h-3.5 text-emerald-700" />
              Why do we charge a listing fee?
            </h4>
            <p className="text-xs leading-snug text-emerald-800">
              The small fee (from UGX {publishingFee.toLocaleString()}) guarantees that only genuine, serious sellers advertise, protecting buyers from spam and fraud.
            </p>
          </div>

          {/* Official Support Info */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 font-medium flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Official Help &amp; Support:</span>
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href="tel:+256794364548"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>+256 794364548</span>
              </a>
              <button
                type="button"
                onClick={openSupportContact}
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer text-left"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>support@kumpimarketuganda.com</span>
              </button>
            </div>
          </div>

          <div className="pt-1 flex justify-end gap-2.5">
            <button
              onClick={() => setIsHowItWorksOpen(false)}
              className="min-h-[40px] px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                setIsHowItWorksOpen(false);
                void openUploadFlow();
              }}
              className="min-h-[40px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-2xs cursor-pointer"
            >
              Post an Ad Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
