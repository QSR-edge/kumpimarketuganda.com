import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { X, Flag, AlertTriangle } from 'lucide-react';

export const ReportListingModal: React.FC = () => {
  const { reportListingTarget, setReportListingTarget, currentUser, addToast, openSupportContact } = useApp();
  const [reason, setReason] = useState<any>('fraud');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!reportListingTarget) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      addToast('Please sign in to your account to submit a report', 'info');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.createReport(reportListingTarget.id, reason, details, currentUser);
      addToast('Thank you for reporting. Our moderation team has flagged this listing for immediate review.', 'success');
      setReportListingTarget(null);
      setDetails('');
    } catch (err: any) {
      addToast(err.message || 'Failed to submit report', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-[370px] w-full p-4 shadow-xl border border-slate-200 text-slate-800 max-h-[76dvh] overflow-y-auto my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-rose-600">
            <Flag className="w-4 h-4" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900">Report Advertisement</h3>
          </div>
          <button
            onClick={() => setReportListingTarget(null)}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 mt-2">
          Flagging: <strong className="text-slate-800">{reportListingTarget.title}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-800 block mb-1">
              Reason for reporting *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-rose-600"
            >
              <option value="fraud">Suspected Fraud / Fake Seller</option>
              <option value="misleading_price">Misleading or Unrealistic Price</option>
              <option value="prohibited">Prohibited or Illegal Item</option>
              <option value="spam_duplicate">Duplicate or Spam Posting</option>
              <option value="inappropriate">Inappropriate Imagery or Content</option>
              <option value="other">Other Violation</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-800 block mb-1">
              Additional Details *
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe why this listing violates standards..."
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-rose-600"
            />
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportListingTarget(null)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !details.trim()}
              className="min-h-[40px] px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl shadow-2xs cursor-pointer"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>

        <p className="text-[11px] text-slate-500 text-center mt-3 pt-2.5 border-t border-slate-100">
          For urgent fraud issues or safety inquiries, contact{' '}
          <button
            type="button"
            onClick={openSupportContact}
            className="font-bold text-emerald-700 hover:underline cursor-pointer"
          >
            support@kumpimarketuganda.com
          </button>
        </p>
      </div>
    </div>
  );
};
