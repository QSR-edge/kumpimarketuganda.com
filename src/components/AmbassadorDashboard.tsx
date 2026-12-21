import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  Share2,
  Award,
  Copy,
  Check,
  DollarSign,
  Users,
  Clock,
  ShieldAlert,
  AlertCircle,
  Smartphone,
  TrendingUp,
  Wallet,
  Eye,
  EyeOff,
  ArrowDownToLine,
  CircleDollarSign,
  RotateCw,
  MessageCircle,
  Send,
  ShoppingBag,
  Info,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  AmbassadorReferral,
  AmbassadorCommission,
  AmbassadorWithdrawal,
  AmbassadorStats,
} from '../types';
import { api } from '../lib/api';
import { auth, googleProvider, reauthenticateWithPopup } from '../lib/firebase';
import { calculateWithdrawalBreakdown } from '../lib/withdrawalTariff';

const WALLET_RECOVERY_QUESTIONS = [
  { id: 'first_school', label: 'What was the name of your first school?' },
  { id: 'favourite_food', label: 'What is your favourite food?' },
  { id: 'childhood_friend', label: 'What is the name of your childhood best friend?' },
  { id: 'favourite_colour', label: 'What is your favourite colour?' },
] as const;

function getStatusTextClass(status: string): string {
  switch (status) {
    case 'approved':
    case 'paid':
      return 'text-emerald-700';
    case 'processing':
      return 'text-slate-700';
    case 'rejected':
    case 'failed':
    case 'cancelled':
      return 'text-rose-700';
    default:
      return 'text-amber-700';
  }
}

export const AmbassadorDashboard: React.FC<{ view?: 'ambassador' | 'wallet' | 'walletHistory' }> = ({ view = 'ambassador' }) => {
  const isWalletView = view === 'wallet';
  const isWalletHistoryView = view === 'walletHistory';
  const { currentUser, settings, addToast, setDashboardTab } = useApp();

  const [stats, setStats] = useState<AmbassadorStats | null>(null);
  const [referrals, setReferrals] = useState<AmbassadorReferral[]>([]);
  const [commissions, setCommissions] = useState<AmbassadorCommission[]>([]);
  const [withdrawals, setWithdrawals] = useState<AmbassadorWithdrawal[]>([]);
  const [ambassadorSuspended, setAmbassadorSuspended] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  const [copiedLink, setCopiedLink] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawNetwork, setWithdrawNetwork] = useState<'mtn_momo' | 'airtel_money'>('mtn_momo');
  const [withdrawPin, setWithdrawPin] = useState('');
  const [withdrawStep, setWithdrawStep] = useState<'details' | 'pin'>('details');
  const [setupWalletPin, setSetupWalletPin] = useState('');
  const [confirmWalletPin, setConfirmWalletPin] = useState('');
  const [isSavingWalletPin, setIsSavingWalletPin] = useState(false);
  const [walletPinSetupError, setWalletPinSetupError] = useState('');
  const [setupRecoveryAnswers, setSetupRecoveryAnswers] = useState<Record<string, string>>({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
  const [walletRecoveryConfigured, setWalletRecoveryConfigured] = useState<boolean | null>(null);
  const [isRecoverySetupOpen, setIsRecoverySetupOpen] = useState(false);
  const [walletRecoveryCurrentPin, setWalletRecoveryCurrentPin] = useState('');
  const [walletRecoveryAnswers, setWalletRecoveryAnswers] = useState<Record<string, string>>({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
  const [isSavingWalletRecovery, setIsSavingWalletRecovery] = useState(false);
  const [walletRecoveryError, setWalletRecoveryError] = useState('');
  const [isForgotWalletPin, setIsForgotWalletPin] = useState(false);
  const [forgotWalletQuestions, setForgotWalletQuestions] = useState<Array<{ id: string; label: string }>>([]);
  const [forgotWalletAnswers, setForgotWalletAnswers] = useState<Record<string, string>>({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
  const [forgotWalletNewPin, setForgotWalletNewPin] = useState('');
  const [forgotWalletConfirmPin, setForgotWalletConfirmPin] = useState('');
  const [forgotWalletError, setForgotWalletError] = useState('');
  const [isResettingWalletPin, setIsResettingWalletPin] = useState(false);
  const [walletAccessPin, setWalletAccessPin] = useState('');
  const [walletAccessError, setWalletAccessError] = useState('');
  const [walletAccessVerified, setWalletAccessVerified] = useState(false);
  const [isWalletBalanceVisible, setIsWalletBalanceVisible] = useState(true);
  const [isVerifyingWalletAccess, setIsVerifyingWalletAccess] = useState(false);
  const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const idempotencyKeyRef = useRef<string>('');

  const commissionPercent = stats?.commissionRatePercent ?? settings?.ambassadorCommissionPercent ?? 5;
  const minWithdrawalUgx = stats?.minWithdrawalUgx ?? settings?.ambassadorMinWithdrawalUgx ?? 10000;
  const withdrawalFeeUgx = stats?.withdrawalFeeUgx ?? settings?.ambassadorWithdrawalFeeUgx ?? 500;
  const programEnabled = stats ? stats.programEnabled : settings?.ambassadorProgramEnabled !== false;
  const requireManualApproval = stats?.requireManualApproval ?? (settings?.ambassadorRequireManualApproval !== false);
  const jjumaWithdrawalConfigured = Boolean(stats?.jjumaWithdrawalConfigured);
  const setupRecoveryAnswersComplete = WALLET_RECOVERY_QUESTIONS.every((item) => Boolean(setupRecoveryAnswers[item.id]?.trim()));
  const existingRecoveryAnswersComplete = WALLET_RECOVERY_QUESTIONS.every((item) => Boolean(walletRecoveryAnswers[item.id]?.trim()));
  const resetRecoveryAnswersComplete = WALLET_RECOVERY_QUESTIONS.every((item) => Boolean(forgotWalletAnswers[item.id]?.trim()));

  const availableBalance = stats?.availableBalanceUgx ?? 0;
  const pendingBalance = stats?.pendingBalanceUgx ?? 0;
  const totalEarned = stats?.totalEarnedUgx ?? 0;
  const totalWithdrawn = stats?.totalWithdrawnUgx ?? 0;
  const totalReferrals = stats?.totalReferrals ?? referrals.length;
  const successfulPurchasesCount = stats?.successfulPurchasesCount ?? 0;

  const hasActiveWithdrawal = withdrawals.some(
    (w) => w.status === 'pending' || w.status === 'approved' || w.status === 'processing'
  );

  const mtnEnabled = settings?.mtnMomoEnabled !== false;
  const airtelEnabled = settings?.airtelMoneyEnabled !== false;

  const referralLink =
    typeof window !== 'undefined' && currentUser?.id
      ? `${window.location.origin}/?ref=${encodeURIComponent(currentUser.id)}`
      : '';

  const loadAmbassadorData = useCallback(async () => {
    if (!currentUser?.id) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError('');
    try {
      const data = await api.getAmbassadorDashboard(currentUser);
      setStats(data.stats);
      setReferrals(data.referrals);
      setCommissions(data.commissions);
      setWithdrawals(data.withdrawals);
      setAmbassadorSuspended(Boolean(data.ambassadorSuspended));
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load your ambassador dashboard right now.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  const profilePhone = String(currentUser?.phone || '').trim();
  const hasValidProfilePhone = profilePhone.replace(/\D/g, '').length >= 9;

  useEffect(() => {
    loadAmbassadorData();
  }, [loadAmbassadorData]);

  useEffect(() => {
    if (!isWalletView || !walletAccessVerified || !hasActiveWithdrawal || !currentUser?.id) return;
    const timer = window.setInterval(async () => {
      try {
        const data = await api.getAmbassadorDashboard(currentUser);
        setStats(data.stats);
        setReferrals(data.referrals);
        setCommissions(data.commissions);
        setWithdrawals(data.withdrawals);
        setAmbassadorSuspended(Boolean(data.ambassadorSuspended));
      } catch {}
    }, 12000);
    return () => window.clearInterval(timer);
  }, [isWalletView, walletAccessVerified, hasActiveWithdrawal, currentUser]);

  useEffect(() => {
    if (!mtnEnabled && airtelEnabled) {
      setWithdrawNetwork('airtel_money');
    } else if (mtnEnabled) {
      setWithdrawNetwork('mtn_momo');
    }
  }, [mtnEnabled, airtelEnabled]);

  const handleCopyLink = () => {
    if (!referralLink) return;
    navigator.clipboard.writeText(referralLink);
    setCopiedLink(true);
    addToast('Referral link copied to clipboard!', 'success');
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const shareTitle = 'Join Kumpi Market Uganda';
  const shareText =
    'Join Kumpi Market Uganda — buy and sell verified products across all districts of Uganda. Register using my ambassador referral link:';

  const handleShareLink = async () => {
    if (!referralLink) {
      addToast('Sign in to generate your referral link', 'info');
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: `${shareText}\n${referralLink}`,
          url: referralLink,
        });
        addToast('Referral link shared successfully!', 'success');
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    handleCopyLink();
  };

  const handleShareWhatsApp = () => {
    if (!referralLink) return;
    const msg = encodeURIComponent(
      `Hello! Join Kumpi Market Uganda to buy and sell verified products securely across all districts. Register using my ambassador referral link:\n${referralLink}`
    );
    window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareFacebook = () => {
    if (!referralLink) return;
    const url = encodeURIComponent(referralLink);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareTwitter = () => {
    if (!referralLink) return;
    const text = encodeURIComponent(
      'Buy and sell securely across Uganda on Kumpi Market Uganda! Register with my ambassador link:'
    );
    const url = encodeURIComponent(referralLink);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareTelegram = () => {
    if (!referralLink) return;
    const text = encodeURIComponent(shareText);
    const url = encodeURIComponent(referralLink);
    window.open(`https://t.me/share/url?url=${url}&text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareSms = () => {
    if (!referralLink) return;
    const body = encodeURIComponent(`${shareText} ${referralLink}`);
    window.location.href = `sms:?body=${body}`;
  };

  const handleSetupWalletPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingWalletPin) return;
    const pin = setupWalletPin.trim();
    const confirmation = confirmWalletPin.trim();
    if (!/^\d{4,6}$/.test(pin)) {
      setWalletPinSetupError('Your Wallet PIN must contain 4–6 digits.');
      return;
    }
    if (pin !== confirmation) {
      setWalletPinSetupError('The Wallet PIN entries do not match.');
      return;
    }
    if (!setupRecoveryAnswersComplete) {
      setWalletPinSetupError('Answer all four personal security questions. Choose answers you will remember.');
      return;
    }
    setIsSavingWalletPin(true);
    setWalletPinSetupError('');
    try {
      const result = await api.setWalletPin({ newPin: pin, confirmPin: confirmation, recoveryAnswers: setupRecoveryAnswers });
      if (!result.hasWalletPin) throw new Error('Wallet PIN setup could not be confirmed. Please try again.');
      setStats((previous) => previous ? { ...previous, hasWalletPin: true } : previous);
      setSetupWalletPin('');
      setConfirmWalletPin('');
      setSetupRecoveryAnswers({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
      setWalletRecoveryConfigured(true);
      addToast('Wallet PIN and your four personal recovery answers are secured. You can now unlock your Wallet.', 'success');
      await loadAmbassadorData();
    } catch (err: any) {
      setWalletPinSetupError(err?.message || 'Could not create your Wallet PIN. Please try again.');
    } finally {
      setIsSavingWalletPin(false);
    }
  };

  const handleVerifyWalletAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifyingWalletAccess) return;
    if (!/^\d{4,6}$/.test(walletAccessPin)) {
      setWalletAccessError('Enter your 4–6 digit Wallet PIN.');
      return;
    }
    setIsVerifyingWalletAccess(true);
    setWalletAccessError('');
    try {
      await api.verifyWalletPin({ walletPin: walletAccessPin });
      try {
        await api.getWalletPinRecoveryQuestions();
        setWalletRecoveryConfigured(true);
      } catch (recoveryErr: any) {
        if (recoveryErr?.code === 'WALLET_RECOVERY_NOT_CONFIGURED') {
          setWalletRecoveryConfigured(false);
          let skipped = false;
          try { skipped = localStorage.getItem(`kmu_wallet_recovery_skipped_${currentUser?.id || 'user'}`) === '1'; } catch {}
          setIsRecoverySetupOpen(!skipped);
        }
        else setWalletRecoveryConfigured(null);
      }
      setWalletAccessVerified(true);
      setWalletAccessPin('');
    } catch (err: any) {
      setWalletAccessError(err?.message || 'Incorrect Wallet PIN. Please try again.');
    } finally {
      setIsVerifyingWalletAccess(false);
    }
  };

  useEffect(() => {
    if (isWalletView) {
      setWalletAccessVerified(false);
      setWalletAccessPin('');
      setWalletAccessError('');
    }
  }, [isWalletView]);

  const handleSaveWalletRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingWalletRecovery) return;
    setIsSavingWalletRecovery(true);
    setWalletRecoveryError('');
    try {
      await api.setWalletPinRecovery({ currentPin: walletRecoveryCurrentPin.trim(), recoveryAnswers: walletRecoveryAnswers });
      setWalletRecoveryConfigured(true);
      setIsRecoverySetupOpen(false);
      try { localStorage.removeItem(`kmu_wallet_recovery_skipped_${currentUser?.id || 'user'}`); } catch {}
      setWalletRecoveryCurrentPin('');
      setWalletRecoveryAnswers({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
      addToast('Your four personal Wallet PIN recovery answers have been saved.', 'success');
    } catch (err: any) {
      setWalletRecoveryError(err?.message || 'Could not save Wallet recovery details.');
    } finally {
      setIsSavingWalletRecovery(false);
    }
  };

  const handleStartWalletPinRecovery = async () => {
    setForgotWalletError('');
    setForgotWalletAnswers({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
    setForgotWalletNewPin('');
    setForgotWalletConfirmPin('');
    setIsForgotWalletPin(true);
    try {
      const result = await api.getWalletPinRecoveryQuestions();
      const rawQ = Array.isArray(result.questions) ? result.questions : [];
      const mapped = rawQ
        .filter((q: any) => q && typeof q.id === 'string' && typeof q.label === 'string')
        .map((q: any) => ({ id: q.id, label: q.label }));
      setForgotWalletQuestions(mapped.length ? mapped : [
        { id: 'first_school', label: 'What is your first school?' },
        { id: 'favourite_food', label: 'What is your favourite food?' },
        { id: 'childhood_friend', label: 'Who is your childhood friend?' },
        { id: 'favourite_colour', label: 'What is your favourite colour?' }
      ]);
    } catch (err: any) {
      setForgotWalletQuestions([
        { id: 'first_school', label: 'What is your first school?' },
        { id: 'favourite_food', label: 'What is your favourite food?' },
        { id: 'childhood_friend', label: 'Who is your childhood friend?' },
        { id: 'favourite_colour', label: 'What is your favourite colour?' }
      ]);
      setForgotWalletError(err?.message || 'Wallet recovery is not available for this account.');
    }
  };

  const handleResetWalletPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResettingWalletPin) return;
    if (!/^\d{4,6}$/.test(forgotWalletNewPin) || forgotWalletNewPin !== forgotWalletConfirmPin) {
      setForgotWalletError('Enter matching new PINs containing 4–6 digits.');
      return;
    }
    setIsResettingWalletPin(true);
    setForgotWalletError('');
    try {
      if (!auth.currentUser) throw new Error('Please sign in with your Google account again.');
      await reauthenticateWithPopup(auth.currentUser, googleProvider);
      await api.resetWalletPin({ recoveryAnswers: forgotWalletAnswers, newPin: forgotWalletNewPin, confirmPin: forgotWalletConfirmPin });
      setIsForgotWalletPin(false);
      setWalletAccessPin('');
      setForgotWalletAnswers({ first_school: '', favourite_food: '', childhood_friend: '', favourite_colour: '' });
      setForgotWalletNewPin('');
      setForgotWalletConfirmPin('');
      setWalletAccessError('');
      addToast('Wallet PIN reset successfully. Unlock your Wallet with the new PIN.', 'success');
    } catch (err: any) {
      setForgotWalletError(err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment'
        ? 'Google re-authentication popup is not supported here. Open Kumpi Market Uganda in a browser and try again.'
        : err?.message || 'Wallet PIN reset failed.');
    } finally {
      setIsResettingWalletPin(false);
    }
  };

  const handleOpenWithdrawModal = () => {
    if (!programEnabled) {
      addToast('The Ambassador Program is currently paused by administrator.', 'error');
      return;
    }
    if (ambassadorSuspended) {
      addToast('Your ambassador account is suspended. Contact support for help.', 'error');
      return;
    }
    if (hasActiveWithdrawal) {
      addToast('You already have a withdrawal request being processed.', 'info');
      return;
    }
    if (availableBalance < minWithdrawalUgx) {
      addToast(`Minimum withdrawal is UGX ${minWithdrawalUgx.toLocaleString()}.`, 'error');
      return;
    }

    const safeUid = String(currentUser?.id || 'usr').replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 24);
    idempotencyKeyRef.current = `kmu_wdr_${safeUid}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}`.slice(0, 96);
    setWithdrawAmount(String(availableBalance));
    setWithdrawNetwork(mtnEnabled ? 'mtn_momo' : 'airtel_money');
    setWithdrawError('');
    setWithdrawPin('');
    setWithdrawStep('details');
    setIsWithdrawModalOpen(true);
  };

  const withdrawalBreakdown = React.useMemo(() => {
    return calculateWithdrawalBreakdown(
      withdrawAmount,
      stats?.withdrawalTariffBands || settings?.withdrawalTariffBands,
      stats?.withdrawalMarkupPercent ?? settings?.withdrawalMarkupPercent
    );
  }, [withdrawAmount, stats, settings]);

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id || isSubmittingWithdrawal) return;

    const amt = Math.floor(Number(withdrawAmount));
    const cleanPhone = String(currentUser?.phone || '').trim();

    if (!withdrawalBreakdown.valid) {
      setWithdrawError(withdrawalBreakdown.reason || 'Invalid withdrawal breakdown.');
      return;
    }
    if (amt > availableBalance) {
      setWithdrawError('Amount exceeds your available ambassador wallet balance.');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 9) {
      setWithdrawError('Add a valid Mobile Money phone number in your Profile before withdrawing.');
      return;
    }
    if (!stats?.hasWalletPin) {
      setWithdrawError('Create your Wallet PIN before requesting a withdrawal.');
      return;
    }
    setIsSubmittingWithdrawal(true);
    setWithdrawError('');

    try {
      const res = await api.requestAmbassadorWithdrawal(
        {
          amountUgx: amt,
          userPhone: cleanPhone,
          network: withdrawNetwork,
          idempotencyKey: idempotencyKeyRef.current,
        },
        currentUser
      );

      setStats(res.stats);
      setReferrals(res.referrals);
      setCommissions(res.commissions);
      setWithdrawals(res.withdrawals);
      setAmbassadorSuspended(Boolean(res.ambassadorSuspended));
      setIsWithdrawModalOpen(false);
      addToast(
        res.withdrawal.status === 'paid'
          ? 'Withdrawal processed and disbursed!'
          : res.withdrawal.status === 'processing'
            ? 'Withdrawal sent to Mobile Money provider and is currently processing.'
            : 'Withdrawal request submitted! Your funds are safely reserved while awaiting processing.',
        'success'
      );
    } catch (err: any) {
      const msg = err?.message || 'Failed to submit withdrawal request.';
      setWithdrawError(msg);
      if (err?.stats) setStats(err.stats);
      if (Array.isArray(err?.referrals)) setReferrals(err.referrals);
      if (Array.isArray(err?.commissions)) setCommissions(err.commissions);
      if (Array.isArray(err?.withdrawals)) {
        setWithdrawals(err.withdrawals);
      } else {
        void loadAmbassadorData();
      }
      if (err?.fundsRestored || ['failed', 'rejected', 'cancelled'].includes(err?.withdrawal?.status)) {
        addToast('Withdrawal failed at JjumaPay. Your wallet balance has been returned and recorded in Withdrawal History.', 'error');
      }
      if (err?.status !== 409) {
        const safeUid = String(currentUser?.id || 'usr').replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 24);
        idempotencyKeyRef.current = `kmu_wdr_${safeUid}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 7)}`.slice(0, 96);
      }
    } finally {
      setIsSubmittingWithdrawal(false);
    }
  };

  if (!currentUser?.id) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center space-y-2">
        <Award className="w-8 h-8 text-emerald-600 mx-auto" />
        <h2 className="text-sm font-bold text-slate-900">Sign in to access your Ambassador Dashboard</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Every registered member gets a unique referral link and earns direct commissions whenever referred sellers purchase qualifying listing packages.
        </p>
      </div>
    );
  }

  if (isWalletView && !isLoading && stats && !stats.hasWalletPin) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-4">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
          <Wallet className="h-7 w-7" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-lg font-extrabold text-slate-900">Secure Your Ambassador Wallet</h2>
          <p className="text-sm text-slate-600">
            Create your Wallet PIN to protect access to your Wallet. You will enter it when opening the Wallet.
          </p>
        </div>
        <form onSubmit={handleSetupWalletPin} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Create Wallet PIN (4–6 digits)</span>
            <input type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4,6}" maxLength={6}
              value={setupWalletPin} onChange={(e) => setSetupWalletPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 4–6 digits"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-center text-base tracking-[0.35em] outline-none focus:border-emerald-600" required />
          </label>
          <div className="space-y-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
            <p className="text-xs font-bold text-slate-800">Choose your own answers. Use answers you can remember but other people cannot easily guess.</p>
            {WALLET_RECOVERY_QUESTIONS.map((item) => <label key={item.id} className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">{item.label}</span>
              <input type="text" autoComplete="off" value={setupRecoveryAnswers[item.id] || ''} onChange={(e) => setSetupRecoveryAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))} placeholder="Enter an answer only you know" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm" required />
            </label>)}
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Confirm Wallet PIN</span>
            <input type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4,6}" maxLength={6}
              value={confirmWalletPin} onChange={(e) => setConfirmWalletPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Re-enter your PIN"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-center text-lg tracking-[0.4em] outline-none focus:border-emerald-600" required />
          </label>
          {walletPinSetupError && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{walletPinSetupError}</p>}
          <button type="submit"
            disabled={isSavingWalletPin || !/^\d{4,6}$/.test(setupWalletPin) || setupWalletPin !== confirmWalletPin}
            className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
            {isSavingWalletPin ? 'Securing Wallet…' : 'Create Wallet PIN & Continue'}
          </button>
        </form>
        <p className="text-center text-[11px] text-slate-500">
          Your PIN and all four recovery answers are stored securely as hashes.
        </p>
      </div>
    );
  }

  if (isWalletView && !isLoading && stats?.hasWalletPin && !walletAccessVerified) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 px-4 py-5">
        <section className="relative box-border max-h-[calc(100dvh-2.5rem)] w-full max-w-sm min-w-0 overflow-y-auto overscroll-contain rounded-3xl border border-white/70 bg-white p-5 shadow-2xl sm:p-6">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="mb-5 text-center">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">Kumpi Market Uganda • Secure Wallet</p>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Unlock your wallet</h2>
            <p className="mx-auto mt-2 max-w-[260px] text-sm leading-5 text-slate-500">Enter your 4–6 digit PIN to view your balance and wallet activity.</p>
          </div>
          {isForgotWalletPin ? (
            <form onSubmit={handleResetWalletPin} className="space-y-3">
              <p className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs leading-5 text-emerald-900">Answer the four personal security questions you selected when setting up Wallet recovery.</p>
              {forgotWalletQuestions.map((item) => <label key={item.id} className="block min-w-0 space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700">{item.label}</span>
                <input type="text" autoComplete="off" value={forgotWalletAnswers[item.id] || ''} onChange={(e) => setForgotWalletAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))} placeholder="Your personal answer" className="box-border w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/10" required />
              </label>)}
              <input type="password" inputMode="numeric" maxLength={6} value={forgotWalletNewPin} onChange={(e) => setForgotWalletNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="New 4–6 digit PIN" className="box-border w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center text-sm tracking-[0.3em] outline-none focus:border-emerald-600" required />
              <input type="password" inputMode="numeric" maxLength={6} value={forgotWalletConfirmPin} onChange={(e) => setForgotWalletConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Confirm new PIN" className="box-border w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center text-sm tracking-[0.3em] outline-none focus:border-emerald-600" required />
              {forgotWalletError && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-700">{forgotWalletError}</p>}
              <button type="submit" disabled={isResettingWalletPin || forgotWalletQuestions.length !== 4 || !resetRecoveryAnswersComplete || !/^\d{4,6}$/.test(forgotWalletNewPin) || forgotWalletNewPin !== forgotWalletConfirmPin} className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{isResettingWalletPin ? 'Verifying and resetting…' : 'Verify and Reset PIN'}</button>
              <button type="button" onClick={() => setIsForgotWalletPin(false)} className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-50">Back to PIN entry</button>
            </form>
          ) : (
            <>
              <form onSubmit={handleVerifyWalletAccess} className="space-y-3">
                <label htmlFor="wallet-access-pin" className="block text-center text-xs font-semibold text-slate-700">Wallet PIN</label>
                <input id="wallet-access-pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4,6}" minLength={4} maxLength={6} value={walletAccessPin} onChange={(e) => setWalletAccessPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" aria-label="Wallet PIN" className="box-border block w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-center text-2xl tracking-[0.45em] outline-none transition placeholder:tracking-[0.35em] focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-600/10" required />
                {walletAccessError && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-center text-xs leading-5 text-rose-700">{walletAccessError}</p>}
                <button type="submit" disabled={isVerifyingWalletAccess || !/^\d{4,6}$/.test(walletAccessPin)} className="w-full rounded-xl bg-emerald-700 px-4 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-900/10 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{isVerifyingWalletAccess ? 'Verifying…' : 'Unlock Wallet'}</button>
              </form>
              <button type="button" onClick={handleStartWalletPinRecovery} className="mt-4 w-full rounded-xl py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50">Forgot your PIN?</button>
              {forgotWalletError && <p role="alert" className="mt-2 text-center text-xs leading-5 text-rose-700">{forgotWalletError}</p>}
              <div className="mt-4 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>Your PIN keeps your wallet information private.</span>
              </div>
            </>
          )}
        </section>
      </div>
    );
  }

  const canWithdraw =
    programEnabled && !ambassadorSuspended && availableBalance >= minWithdrawalUgx && !hasActiveWithdrawal;

  return (
    <div className="space-y-4 text-slate-900">
      {isWalletView && walletAccessVerified && walletRecoveryConfigured === false && isRecoverySetupOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 px-3 py-4" role="dialog" aria-modal="true" aria-labelledby="wallet-recovery-title">
          <section className="box-border w-full max-w-md min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 id="wallet-recovery-title" className="text-sm font-extrabold text-slate-900">Recovery</h3>
              <button type="button" onClick={() => { setIsRecoverySetupOpen(false); try { localStorage.setItem(`kmu_wallet_recovery_skipped_${currentUser?.id || 'user'}`, '1'); } catch {} }} aria-label="Close recovery setup" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">×</button>
            </div>
            <form onSubmit={handleSaveWalletRecovery} className="space-y-2">
              <label className="block min-w-0 space-y-0.5">
                <span className="text-[10px] font-semibold text-slate-700">Current Wallet PIN</span>
                <input type="password" inputMode="numeric" maxLength={6} value={walletRecoveryCurrentPin} onChange={(e) => setWalletRecoveryCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="4–6 digit PIN" className="box-border h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-2 text-center text-sm tracking-widest" required />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {WALLET_RECOVERY_QUESTIONS.map((item) => <label key={item.id} className="block min-w-0 space-y-0.5">
                  <span className="block min-h-7 text-[10px] font-semibold leading-3 text-slate-700">{item.label}</span>
                  <input type="text" autoComplete="off" value={walletRecoveryAnswers[item.id] || ''} onChange={(e) => setWalletRecoveryAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))} placeholder="Your answer" className="box-border h-9 w-full min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs" required />
                </label>)}
              </div>
              {walletRecoveryError && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-[10px] leading-4 text-rose-700">{walletRecoveryError}</p>}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="submit" disabled={isSavingWalletRecovery || !/^\d{4,6}$/.test(walletRecoveryCurrentPin) || !existingRecoveryAnswersComplete} className="min-h-9 rounded-lg bg-emerald-700 px-2 py-2 text-xs font-bold text-white disabled:opacity-50">{isSavingWalletRecovery ? 'Saving…' : 'Save answers'}</button>
                <button type="button" onClick={() => { setIsRecoverySetupOpen(false); try { localStorage.setItem(`kmu_wallet_recovery_skipped_${currentUser?.id || 'user'}`, '1'); } catch {} }} className="min-h-9 rounded-lg border border-slate-200 px-2 py-2 text-xs font-semibold text-slate-600">Skip</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {/* Status / Warning Alerts */}
      {!programEnabled && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold">Ambassador Program Paused: </span>
            <span className="text-amber-800">
              New commissions and withdrawals are temporarily paused. Your existing balance remains recorded.
            </span>
          </div>
        </div>
      )}

      {ambassadorSuspended && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-900">
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold">Account Suspended: </span>
            <span className="text-rose-800">
              Commission earning and withdrawals are disabled by an administrator.
            </span>
          </div>
        </div>
      )}

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadAmbassadorData}
            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <RotateCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Dashboard heading */}
      {!isWalletView && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {isWalletView ? <Wallet className="w-4 h-4 text-emerald-600 shrink-0" /> : <Award className="w-4 h-4 text-emerald-600 shrink-0" />}
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {isWalletHistoryView ? 'Withdrawal History' : isWalletView ? 'My Wallet' : 'Ambassador Program'}
              </h1>
              {!isWalletView && <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                {commissionPercent}% direct commission
              </span>}
            </div>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              {isWalletHistoryView ? 'Review the status and details of your wallet withdrawal requests.' : isWalletView ? 'Manage your wallet balance and withdrawals.' : <>Earn <strong className="text-slate-700">{commissionPercent}%</strong> on every confirmed qualifying package purchased by sellers you directly refer.</>}
            </p>
          </div>
          <button
            type="button"
            onClick={loadAmbassadorData}
            disabled={isLoading}
            aria-label="Refresh ambassador data"
            title="Refresh"
            className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>
        </div>
      )}

      {/* Wallet balance card */}
      <section className={isWalletView ? 'w-full box-border rounded-xl bg-[#073f32] p-3.5 text-white shadow-sm' : 'hidden'}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-[1.3px] text-[#b7d8ca]">
              MY WALLET BALANCE
            </span>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="text-2xl font-bold tracking-tight tabular-nums">
                <small className="mr-1 text-[15px] font-medium text-[#b7d8ca]">UGX</small>
                {isWalletBalanceVisible ? availableBalance.toLocaleString() : '••••••••'}
              </div>
              <button
                type="button"
                onClick={() => setIsWalletBalanceVisible((visible) => !visible)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={isWalletBalanceVisible ? 'Hide wallet balance' : 'Reveal wallet balance'}
                aria-pressed={!isWalletBalanceVisible}
                title={isWalletBalanceVisible ? 'Hide balance' : 'Reveal balance'}
              >
                {isWalletBalanceVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
          <div className="grid h-[45px] w-[45px] shrink-0 place-items-center rounded-xl bg-white/10">
            <Wallet className="h-[22px] w-[22px] text-white" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-2.5">
          <div className="space-y-0.5">
            <span className="flex items-center text-xs text-[#d1e7dd]">
              <span className={`mr-1.5 inline-block h-[7px] w-[7px] rounded-full ${hasActiveWithdrawal ? 'bg-amber-400' : 'bg-green-400'}`} />
              {hasActiveWithdrawal ? 'Withdrawal pending / processing' : 'Available balance'}
            </span>
            {pendingBalance > 0 && (
              <div className="text-[11px] text-[#b7d8ca] tabular-nums">
                Pending payout reserved: UGX {isWalletBalanceVisible ? pendingBalance.toLocaleString() : '••••••••'}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleOpenWithdrawModal}
            disabled={!canWithdraw}
            title={
              hasActiveWithdrawal
                ? 'Withdrawal currently in progress'
                : availableBalance < minWithdrawalUgx
                  ? `Minimum withdrawal is UGX ${minWithdrawalUgx.toLocaleString()}`
                  : 'Withdraw available commissions'
            }
            className="inline-flex min-h-8 items-center rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-[#064e3b] transition-colors hover:bg-[#d1fae5] disabled:cursor-not-allowed disabled:bg-white/50 disabled:text-[#064e3b]/60"
          >
            {hasActiveWithdrawal ? 'Payout Pending' : 'Withdraw'}
            <span className="ml-2" aria-hidden="true">→</span>
          </button>
        </div>
        {availableBalance < minWithdrawalUgx && !hasActiveWithdrawal && (
          <p className="mt-2 text-[11px] text-[#b7d8ca]">
            Minimum withdrawal: UGX {minWithdrawalUgx.toLocaleString()}
          </p>
        )}
      </section>

      {/* Wallet summary figures */}
      <div className={isWalletView ? 'grid grid-cols-2 gap-1.5' : 'hidden'}>
        <div className={isWalletView ? 'hidden' : 'bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0'}>
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-slate-500 truncate">Total Referrals</span>
            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </div>
          <div className="text-[13px] font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            {totalReferrals}
          </div>
          <div className="text-[10px] text-slate-400 truncate">Direct accounts</div>
        </div>

        <div className={isWalletView ? 'hidden' : 'bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0'}>
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-slate-500 truncate">Purchases</span>
            <ShoppingBag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </div>
          <div className="text-[13px] font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            {successfulPurchasesCount}
          </div>
          <div className="text-[10px] text-slate-400 truncate">Confirmed orders</div>
        </div>

        <div className={isWalletView || isWalletHistoryView ? 'hidden' : 'bg-white px-3 py-2.5 rounded-xl border border-emerald-200 min-w-0'}>
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold text-emerald-700 truncate">Available Balance</span>
            <Wallet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          </div>
          <div className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums truncate mt-0.5">
            UGX {availableBalance.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 truncate">
            Min UGX {minWithdrawalUgx.toLocaleString()}
          </div>
        </div>

        <div className={isWalletView ? 'hidden' : 'bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0'}>
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-slate-500 truncate">Pending</span>
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          </div>
          <div className="text-sm sm:text-base font-extrabold text-amber-700 tabular-nums truncate mt-0.5">
            UGX {pendingBalance.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400 truncate">Awaiting payout</div>
        </div>

        <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 truncate">Total Earned</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          </div>
          <div className="text-[13px] font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            UGX {totalEarned.toLocaleString()}
          </div>
          <div className="text-[9px] text-slate-400 truncate">Lifetime commissions</div>
        </div>

        <div className="bg-white px-2.5 py-2 rounded-lg border border-slate-200 min-w-0">
          <div className="flex items-center justify-between gap-1.5 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 truncate">Withdrawn</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          </div>
          <div className="text-[13px] font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            UGX {totalWithdrawn.toLocaleString()}
          </div>
          <div className="text-[9px] text-slate-400 truncate">Paid to MoMo</div>
        </div>
      </div>

      {isWalletView && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setDashboardTab('walletHistory')}
            className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50/40"
          >
            <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span>Withdrawal History</span>
          </button>
          {walletRecoveryConfigured === false && (
            <button
              type="button"
              onClick={() => setIsRecoverySetupOpen(true)}
              className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-2 text-[11px] font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-100"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Setup Recovery</span>
            </button>
          )}
        </div>
      )}

      {isWalletHistoryView && (
        <button
          type="button"
          onClick={() => setDashboardTab('wallet')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <span aria-hidden="true">←</span>
          Back to Wallet
        </button>
      )}

      {/* Ambassador referral tools */}
      <div className={isWalletView ? 'hidden' : 'bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Share2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <h2 className="text-xs font-bold text-slate-900 truncate">Your Referral Link</h2>          </div>
          <span className="text-[11px] text-slate-500">
            Single-level direct referrals only
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
          <input
            type="text"
            readOnly
            value={referralLink}
            aria-label="Your unique referral link"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-700 select-all"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleShareLink}
              disabled={!referralLink}
              className="flex-1 sm:flex-initial px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Share referral link via device apps"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!referralLink}
              className="flex-1 sm:flex-initial px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Copy link to clipboard"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Unified Quick Share Row + Inline Program Rules */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-0.5">Quick share:</span>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={!referralLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-40 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handleShareFacebook}
              disabled={!referralLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3 h-3 text-slate-500 shrink-0" />
              <span>Facebook</span>
            </button>
            <button
              type="button"
              onClick={handleShareTwitter}
              disabled={!referralLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3 h-3 text-slate-500 shrink-0" />
              <span>X</span>
            </button>
            <button
              type="button"
              onClick={handleShareTelegram}
              disabled={!referralLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3 h-3 text-slate-500 shrink-0" />
              <span>Telegram</span>
            </button>
            <button
              type="button"
              onClick={handleShareSms}
              disabled={!referralLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-3 h-3 text-slate-500 shrink-0" />
              <span>SMS</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="text-slate-500 block">Commission Rate</span>
            <strong className="text-slate-900">{commissionPercent}% per order</strong>
          </div>
          <div className="min-w-0">
            <span className="text-slate-500 block">Min Withdrawal</span>
            <strong className="text-slate-900 tabular-nums">UGX {minWithdrawalUgx.toLocaleString()}</strong>
          </div>
          <div className="min-w-0">
            <span className="text-slate-500 block">Withdrawal Fee</span>
            <strong className="text-slate-900 tabular-nums">UGX {withdrawalFeeUgx.toLocaleString()}</strong>
          </div>
          <div className="min-w-0">
            <span className="text-slate-500 block">Payout Mode</span>
            <strong className="text-slate-900">
              {requireManualApproval || !jjumaWithdrawalConfigured ? 'Admin Review' : 'Auto JjumaPay'}
            </strong>
          </div>
        </div>
      </div>

      {/* Ambassador referral and commission records */}
      <div className={isWalletView ? 'hidden' : 'grid grid-cols-1 lg:grid-cols-2 gap-3'}>
        {/* Referred Users List */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 min-w-0 truncate">
              <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Referred Users ({referrals.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500 shrink-0">
              {successfulPurchasesCount} order{successfulPurchasesCount === 1 ? '' : 's'}
            </span>
          </div>

          {isLoading && referrals.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading your referrals...</div>
          ) : referrals.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 space-y-1.5">
              <Users className="w-6 h-6 text-slate-300 mx-auto" />
              <p>No referrals yet. Share your link to start earning.</p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {referrals.map((r) => (
                <div
                  key={r.id}
                  className="px-2.5 py-2 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-slate-900 truncate">{r.referredUserName}</div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      {r.referredUserPhone || r.referredUserEmail || 'Registered Seller'} ·{' '}
                      {new Date(r.joinedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <div className="font-bold text-emerald-700 tabular-nums">
                      +UGX {(r.totalCommissionGeneratedUgx ?? 0).toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500 tabular-nums">
                      {r.successfulPurchasesCount ?? 0} paid · UGX {(r.totalSpentUgx ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Commission History */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 min-w-0 truncate">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Commission History ({commissions.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500 shrink-0">Server-verified</span>
          </div>

          {isLoading && commissions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading commission records...</div>
          ) : commissions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 space-y-1.5">
              <DollarSign className="w-6 h-6 text-slate-300 mx-auto" />
              <p>Commissions from confirmed referral purchases appear here.</p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {commissions.map((c) => (
                <div
                  key={c.id}
                  className="px-2.5 py-2 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-slate-900 truncate">
                      {c.referredUserName} · {c.packageName}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      UGX {Number(c.packageFeeUgx || 0).toLocaleString()} ({c.commissionPercent}%) ·{' '}
                      {new Date(c.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <div
                      className={`font-bold tabular-nums ${
                        c.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-emerald-700'
                      }`}
                    >
                      +UGX {Number(c.commissionUgx || 0).toLocaleString()}
                    </div>
                    <div className={`text-[10px] font-bold capitalize ${getStatusTextClass(c.status)}`}>
                      {c.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dedicated wallet withdrawal history page */}
      <div className={isWalletHistoryView ? 'bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5' : 'hidden'}>
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 min-w-0 truncate">
            <Wallet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">Withdrawal History ({withdrawals.length})</span>
          </h3>
          <button
            type="button"
            onClick={loadAmbassadorData}
            disabled={isLoading}
            className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 cursor-pointer shrink-0"
            title="Refresh"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {!jjumaWithdrawalConfigured && (
          <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2 text-[11px] text-slate-600">
            <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Withdrawal requests reserve your wallet balance on the server and are reviewed by an admin for MTN MoMo or Airtel Money payout via JjumaPay.
            </span>
          </div>
        )}

        {withdrawals.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400">
            No withdrawal requests submitted yet.
          </div>
        ) : (
          <div className="space-y-1.5">
            {withdrawals.map((w) => {
              const isPaid = w.status === 'paid';
              const isFailed = w.status === 'failed' || w.status === 'rejected' || w.status === 'cancelled';
              const isPendingState = !isPaid && !isFailed;
              return (
                <div
                  key={w.id}
                  className="px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span className="font-bold text-slate-900 tabular-nums">
                        UGX {Number(w.amountUgx || 0).toLocaleString()}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {w.network === 'airtel_money' ? 'Airtel Money' : 'MTN MoMo'} · {w.userPhone}
                      </span>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-[11px] font-bold capitalize shrink-0 ${getStatusTextClass(w.status)}`}>
                      {isPaid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : isFailed ? (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{w.status}</span>
                    </span>
                  </div>

                  <div className="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {typeof w.feeUgx === 'number' && (
                      <span className="tabular-nums">
                        Fee UGX {w.feeUgx.toLocaleString()} · Net{' '}
                        <strong className="text-emerald-700">
                          UGX {(w.netAmountUgx ?? Math.max(0, w.amountUgx - w.feeUgx)).toLocaleString()}
                        </strong>
                      </span>
                    )}
                    <span>
                      Ref: <code className="font-mono">{w.transactionRef || w.id}</code>
                    </span>
                    {w.jjumaReference && <span>Jjuma: {w.jjumaReference}</span>}
                    <span>{new Date(w.requestedAt).toLocaleString()}</span>
                  </div>

                  <div
                    className={`text-[10.5px] font-semibold ${
                      isPaid ? 'text-emerald-700' : isFailed ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {isPaid
                      ? 'Deducted from wallet balance'
                      : isFailed
                        ? 'Withdrawal failed — balance returned to your wallet'
                        : isPendingState
                          ? 'Pending payout — balance temporarily reserved'
                          : ''}
                  </div>

                  {w.jjumaTestMode && (
                    <div className="text-[10.5px] font-semibold text-amber-700">
                      Test mode validation (no live transfer sent)
                    </div>
                  )}

                  {(w.jjumaFailureReason || w.adminNote) && (
                    <div className="text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded border border-slate-200 flex items-start gap-1.5">
                      {isFailed ? (
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className="min-w-0 break-words">{w.jjumaFailureReason || w.adminNote}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Withdrawal Modal */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRequestWithdrawal}
            className="relative my-auto flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-emerald-100 bg-white p-0 text-slate-800 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 rounded-t-2xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-800 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5 text-white">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-emerald-100">
                  <Wallet className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-white">Withdraw Earnings</h3>
                  <p className="mt-0.5 text-[11px] text-emerald-100/80">Secure Mobile Money payout</p>
                </div>
              </div>
              <div aria-hidden="true" className="flex shrink-0 items-center gap-1.5 text-emerald-100/90">
                <div className="relative grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-white/10 shadow-inner">
                  <CircleDollarSign className="h-5 w-5" />
                  <span className="absolute -bottom-0.5 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-emerald-900 bg-emerald-300 text-emerald-950">
                    <ArrowDownToLine className="h-3 w-3" />
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(false)}
                disabled={isSubmittingWithdrawal}
                aria-label="Close withdrawal form"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xl leading-none text-white transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
              >
                &times;
              </button>
            </div>

<div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 text-xs sm:p-5">
              {true ? (
                <>
              {withdrawError && (
                <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{withdrawError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Money Network *</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {mtnEnabled && (
                    <button
                      type="button"
                      onClick={() => setWithdrawNetwork('mtn_momo')}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        withdrawNetwork === 'mtn_momo'
                          ? 'border-[#087f70] bg-[#e7f5f1] text-[#064e45] ring-1 ring-[#087f70]/20'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold text-xs">MTN MoMo</div>
                      <div className="text-[10px] text-slate-500">077 / 078 / 076</div>
                    </button>
                  )}
                  {airtelEnabled && (
                    <button
                      type="button"
                      onClick={() => setWithdrawNetwork('airtel_money')}
                      className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        withdrawNetwork === 'airtel_money'
                          ? 'border-[#087f70] bg-[#e7f5f1] text-[#064e45] ring-1 ring-[#087f70]/20'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold text-xs">Airtel Money</div>
                      <div className="text-[10px] text-slate-500">070 / 075 / 074</div>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Amount (UGX) *</label>
                  <button
                    type="button"
                    onClick={() => setWithdrawAmount(String(availableBalance))}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Use Max
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value.replace(/\D/g, ''))}
                  className="w-full min-w-0 min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-bold tabular-nums outline-none transition focus:border-[#087f70] focus:ring-2 focus:ring-[#087f70]/15"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Profile Withdrawal Number (Not Editable)</label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={profilePhone}
                    placeholder="No phone number saved in Profile"
                    readOnly
                    disabled
                    tabIndex={-1}
                    aria-readonly="true"
                    className="w-full min-w-0 min-h-[42px] rounded-xl border border-slate-300 bg-slate-100 py-2 pl-9 pr-3 text-xs sm:text-sm font-semibold text-slate-700 cursor-not-allowed select-none"
                    required
                  />
                </div>
                {!hasValidProfilePhone ? (
                  <p className="text-[11px] text-rose-700 font-semibold mt-1">
                    Add a valid phone number in My Profile first. Withdrawals cannot be edited here.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Locked to your profile phone number. To change it, update your phone number in Profile. Processed via JjumaPay{' '}
                    {requireManualApproval || !jjumaWithdrawalConfigured
                      ? 'upon admin approval.'
                      : 'automatically.'}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#f7f9fc] px-3 py-2.5 space-y-1.5 text-[11px]">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-slate-600">
                  <span>Withdrawal Amount</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    UGX {withdrawalBreakdown.amountUgx.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-slate-600">
                  <span>Withdraw Charge</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    UGX {withdrawalBreakdown.baseFeeUgx.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-slate-600">
                  <span>Tax ({withdrawalBreakdown.markupPercent}%)</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    UGX {withdrawalBreakdown.kumpiMarkupUgx.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-slate-600">
                  <span>Total Charge</span>
                  <span className="font-semibold text-rose-600 tabular-nums">
                    - UGX {withdrawalBreakdown.totalFeeUgx.toLocaleString()}
                  </span>
                </div>
                {withdrawalBreakdown.bandLabel && (
                  <div className="text-[10px] text-slate-400 pt-0.5">
                    Tariff Band: {withdrawalBreakdown.bandLabel}
                  </div>
                )}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t border-slate-200 pt-1.5 text-slate-900">
                  <span className="font-bold">Exact Amount Received</span>
                  <span className="font-extrabold text-emerald-700 text-xs tabular-nums">
                    UGX {withdrawalBreakdown.netAmountUgx.toLocaleString()}
                  </span>
                </div>
              </div>


                </>
              ) : (
                <>

              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-2.5 text-center">
                <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-full bg-white text-emerald-700 shadow-sm">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <h4 className="text-sm font-extrabold text-slate-900">Confirm Withdrawal</h4>
                <p className="mt-1 text-[10.5px] text-slate-600">Your withdrawal request is ready. Enter your Wallet PIN to authorize it.</p>
                <p className="mt-2 text-xs font-bold text-emerald-800">UGX {withdrawalBreakdown.amountUgx.toLocaleString()}</p>
                <p className="text-[10px] text-slate-500">You will receive UGX {withdrawalBreakdown.netAmountUgx.toLocaleString()}</p>
              </div>
              {withdrawError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-800" role="alert">{withdrawError}</div>
              )}
              <div className="space-y-1.5 pt-1">
                <label htmlFor="ambassador-withdraw-wallet-pin" className="block font-semibold text-slate-800">Wallet PIN <span className="text-rose-600">*</span></label>
                <p className="text-[10px] text-slate-500">Enter your 4–6 digit PIN. Never share it with anyone.</p>
                <input
                  id="ambassador-withdraw-wallet-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  pattern="[0-9]{4,6}"
                  minLength={4}
                  maxLength={6}
                  value={withdrawPin}
                  onChange={(e) => setWithdrawPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter Wallet PIN"
                  aria-required="true"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-center text-sm font-bold tracking-[0.5em] outline-none focus:border-[#087f70] focus:ring-2 focus:ring-[#087f70]/15"
                  required
                />
              </div>
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-5">

              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(false)}
                disabled={isSubmittingWithdrawal}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingWithdrawal || !hasValidProfilePhone}
                className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {isSubmittingWithdrawal ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <span>Submit Withdrawal</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};