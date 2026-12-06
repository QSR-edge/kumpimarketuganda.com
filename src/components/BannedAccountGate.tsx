import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ShieldBan,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Send,
  LogOut,
  RefreshCw,
  Phone,
  Mail,
  MessageSquareWarning
} from 'lucide-react';

export const BannedAccountGate: React.FC = () => {
  const { currentUser, submitAccountAppeal, refreshCurrentUser, logout, addToast } = useApp();
  const [isAppealFormOpen, setIsAppealFormOpen] = useState(false);
  const [appealText, setAppealText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!currentUser) return null;

  const isBanned = currentUser.accountStatus === 'banned';
  const canAppeal = currentUser.canAppeal !== false;
  const appealStatus = currentUser.appealStatus || 'none';
  const isAppealPending = appealStatus === 'pending';
  const isAppealRejected = appealStatus === 'rejected';

  const handleRefreshStatus = async () => {
    setIsRefreshing(true);
    try {
      await refreshCurrentUser();
      addToast('Account status checked.', 'info');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = appealText.trim();
    if (trimmed.length < 10) {
      addToast('Please write at least 10 characters explaining your appeal.', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      await submitAccountAppeal(trimmed);
      setAppealText('');
      setIsAppealFormOpen(false);
    } catch (err: any) {
      addToast(err?.message || 'Failed to submit appeal. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950/95 flex items-center justify-center p-4 sm:p-6 text-slate-900">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Top Banner */}
        <div
          className={`px-6 py-5 text-white flex items-center justify-between gap-3 ${
            isBanned ? 'bg-rose-800' : 'bg-amber-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {isBanned ? (
                <ShieldBan className="w-6 h-6 text-white" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/80 block">
                Kumpi Market Uganda Security
              </span>
              <h1 className="text-lg font-black tracking-tight text-white truncate">
                {isBanned ? 'Account Banned' : 'Account Suspended'}
              </h1>
            </div>
          </div>

          <img
            src="/brand-emblem.png"
            alt="Kumpi Market Uganda"
            className="w-9 h-9 rounded-full object-contain shrink-0 bg-white/10 p-0.5"
          />
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Account Info */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                {currentUser.businessName || currentUser.name}
              </p>
              <p className="text-[11px] text-slate-600 truncate">{currentUser.email}</p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                isBanned
                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                  : 'bg-amber-100 text-amber-900 border border-amber-200'
              }`}
            >
              {isBanned ? 'Banned' : 'Suspended'}
            </span>
          </div>

          {/* Lockout & Reason Notice */}
          <div
            className={`p-4 rounded-xl border space-y-2 ${
              isBanned ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <p className="text-xs font-bold leading-relaxed">
              Your account access is temporarily locked across all marketplace services (posting ads, messaging, viewing seller contacts, and wanted requests) until reviewed and restored by administration.
            </p>
            {currentUser.suspensionReason && (
              <div className="pt-2 border-t border-black/10 text-xs">
                <span className="font-black uppercase text-[10px] tracking-wider block opacity-80 mb-0.5">
                  Reason Stated by Admin
                </span>
                <p className="font-semibold">{currentUser.suspensionReason}</p>
              </div>
            )}
          </div>

          {/* Previous Rejected Decision Note */}
          {isAppealRejected && (
            <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-800 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-700">
                <MessageSquareWarning className="w-4 h-4 shrink-0" />
                <span>Previous Appeal Declined</span>
              </div>
              {currentUser.appealDecisionNote ? (
                <p className="text-xs font-medium text-slate-700">{currentUser.appealDecisionNote}</p>
              ) : (
                <p className="text-xs font-medium text-slate-600">
                  Your previous appeal was not approved by administration.
                </p>
              )}
            </div>
          )}

          {/* Appeal Section */}
          {isAppealPending ? (
            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-black text-xs text-indigo-900">
                  <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Appeal Under Review</span>
                </div>
                {currentUser.appealSubmittedAt && (
                  <span className="text-[10px] font-semibold text-indigo-700">
                    {new Date(currentUser.appealSubmittedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <p className="text-xs text-indigo-900/90 leading-relaxed">
                Your appeal has been received. If approved, your account will unlock automatically in real time.
              </p>
              {currentUser.appealMessage && (
                <div className="p-2.5 rounded-lg bg-white border border-indigo-200 text-xs text-slate-800 font-medium">
                  &ldquo;{currentUser.appealMessage}&rdquo;
                </div>
              )}
            </div>
          ) : canAppeal ? (
            <div className="space-y-3">
              {!isAppealFormOpen ? (
                <button
                  type="button"
                  onClick={() => setIsAppealFormOpen(true)}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isAppealRejected ? 'Submit New Appeal' : 'Appeal Account Decision'}</span>
                </button>
              ) : (
                <form onSubmit={handleSubmitAppeal} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-900">
                      Explain why your account should be restored
                    </label>
                    <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                      {appealText.trim().length}/1500
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={1500}
                    value={appealText}
                    onChange={(e) => setAppealText(e.target.value)}
                    placeholder="Provide clear context, any corrections made, or explain why this ban/suspension was made in error (minimum 10 characters)..."
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAppealFormOpen(false)}
                      className="px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || appealText.trim().length < 10}
                      className="px-4 py-2 min-h-[38px] rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSubmitting ? 'Submitting...' : 'Submit Appeal'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-700 font-semibold">
              Appeals are currently disabled for this account by administration. Contact support if you need assistance.
            </div>
          )}

          {/* Support Contact & Actions */}
          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600">
              <a
                href="tel:+256794364548"
                className="inline-flex items-center gap-1 hover:text-emerald-700"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-700" />
                <span>+256 794364548</span>
              </a>
              <a
                href="mailto:support@kumpimarketuganda.com"
                className="inline-flex items-center gap-1 hover:text-emerald-700"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-700" />
                <span>support@kumpimarketuganda.com</span>
              </a>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRefreshStatus}
                disabled={isRefreshing}
                className="px-3 py-2 min-h-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Check Status</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-2 min-h-[36px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
