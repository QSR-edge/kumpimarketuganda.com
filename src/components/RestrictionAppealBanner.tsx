import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ShieldAlert, Clock, Send, CheckCircle2, MessageSquareWarning } from 'lucide-react';

export const RestrictionAppealBanner: React.FC = () => {
  const { currentUser, submitAccountAppeal, addToast } = useApp();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [appealText, setAppealText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!currentUser || currentUser.role === 'admin') return null;

  const perms = currentUser.permissions;
  const blockedFeatures: string[] = [];
  if (perms?.canPostAds === false) blockedFeatures.push('Posting, editing & boosting ads');
  if (perms?.canMessage === false) blockedFeatures.push('Sending in-app messages');
  if (perms?.canPostWanted === false) blockedFeatures.push('Posting buyer wanted requests');
  if (perms?.canContactSellers === false) blockedFeatures.push('Calling & WhatsApping sellers');

  if (blockedFeatures.length === 0) return null;

  const canAppeal = currentUser.canAppeal !== false;
  const appealStatus = currentUser.appealStatus || 'none';
  const isPending = appealStatus === 'pending';
  const isRejected = appealStatus === 'rejected';

  const handleSubmit = async (e: React.FormEvent) => {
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
      setIsFormOpen(false);
    } catch (err: any) {
      addToast(err?.message || 'Failed to submit appeal.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-3 text-amber-950 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-black text-sm text-amber-950">Feature Restriction Active</p>
            <p className="font-semibold text-amber-900">
              Restricted features: {blockedFeatures.join(' • ')}
            </p>
            {currentUser.suspensionReason && (
              <p className="text-amber-900/90">
                <strong>Admin note:</strong> {currentUser.suspensionReason}
              </p>
            )}
            {isRejected && currentUser.appealDecisionNote && (
              <p className="text-rose-800 font-semibold flex items-center gap-1 pt-0.5">
                <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                <span>Previous appeal declined: {currentUser.appealDecisionNote}</span>
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isPending ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-extrabold">
              <Clock className="w-3.5 h-3.5" />
              <span>Appeal Pending Review</span>
            </span>
          ) : canAppeal ? (
            <button
              type="button"
              onClick={() => setIsFormOpen((v) => !v)}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isRejected ? 'Re-Appeal Restriction' : 'Appeal Restriction'}</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-slate-600 bg-white/70 border border-amber-200 px-2.5 py-1 rounded-lg">
              Appeals disabled
            </span>
          )}
        </div>
      </div>

      {isPending && currentUser.appealMessage && (
        <div className="p-2.5 rounded-xl bg-white/80 border border-indigo-200 text-xs text-slate-800">
          <span className="font-bold text-indigo-900">Your submitted appeal: </span>
          <span>&ldquo;{currentUser.appealMessage}&rdquo;</span>
        </div>
      )}

      {isFormOpen && canAppeal && !isPending && (
        <form onSubmit={handleSubmit} className="pt-2 border-t border-amber-200 space-y-2.5">
          <label className="text-xs font-bold text-amber-950 block">
            Explain why this restriction should be lifted (min 10 characters):
          </label>
          <textarea
            rows={3}
            maxLength={1500}
            value={appealText}
            onChange={(e) => setAppealText(e.target.value)}
            placeholder="Describe the issue or explain why your feature access should be restored..."
            className="w-full bg-white border border-amber-300 rounded-xl p-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-amber-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || appealText.trim().length < 10}
              className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Sending...' : 'Submit Appeal'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
