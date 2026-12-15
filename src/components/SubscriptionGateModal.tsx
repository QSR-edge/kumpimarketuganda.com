import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  api,
  buildJjumaReturnUrl,
  clearJjumaRequestId,
  getOrCreateJjumaRequestId,
  isTerminalPaymentFailure,
  launchJjumaInlineCheckout,
  navigateToJjumaCheckout,
  setActiveCheckoutContext
} from '../lib/api';
import {
  getCanonicalTierLabel,
  getEligibleSubscriptionPackages,
  resolveSubscriptionTierId
} from '../lib/packages';
import {
  X,
  Check,
  Award,
  Briefcase,
  Gem,
  ShieldCheck,
  AlertTriangle,
  Layers,
  CreditCard,
  Smartphone,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Trash2,
  Sparkles,
  LogIn,
  ExternalLink
} from 'lucide-react';

export const SubscriptionGateModal: React.FC = () => {
  const {
    currentUser,
    settings,
    subscriptionGateOpen,
    setSubscriptionGateOpen,
    subscriptionGateReason,
    preselectedGatePackageId,
    userSubscription,
    refreshUserSubscription,
    openUploadFlow,
    openLoginModal,
    setCurrentView,
    addToast,
    triggerDataRefresh
  } = useApp();

  const eligiblePackages = useMemo(
    () => getEligibleSubscriptionPackages(settings, { includeInactive: false }),
    [settings]
  );

  const [step, setStep] = useState<'plans' | 'checkout' | 'success'>('plans');
  const [selectedPkgId, setSelectedPkgId] = useState<string>('business_pro');
  const [checkoutMode, setCheckoutMode] = useState<'purchase' | 'renewal' | 'upgrade'>('purchase');

  const [payerName, setPayerName] = useState<string>('');
  const [payerEmail, setPayerEmail] = useState<string>('');
  const [payerPhone, setPayerPhone] = useState<string>('');
  const [isCreatingSession, setIsCreatingSession] = useState<boolean>(false);
  const [isInitiatingPay, setIsInitiatingPay] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const [jjumaSession, setJjumaSession] = useState<{
    transactionId: string;
    reference: string;
    amountUgx: number;
    customerPhone: string;
    fallbackUrl?: string;
  } | null>(null);
  const [jjumaQuote, setJjumaQuote] = useState<{
    amount: number;
    processingFee: number;
    totalToPay: number;
  } | null>(null);
  const [payFlowInfo, setPayFlowInfo] = useState<{
    clientRequestId?: string;
    referenceCode?: string;
    message?: string;
    checkoutUrl?: string;
    redirectRequired?: boolean;
  } | null>(null);
  const [activatedPkgName, setActivatedPkgName] = useState<string>('');
  const [checkoutWarning, setCheckoutWarning] = useState<string>('');

  const currentSubTier = userSubscription?.subscription
    ? resolveSubscriptionTierId(userSubscription.subscription.packageId)
    : null;

  useEffect(() => {
    if (!subscriptionGateOpen) {
      setStep('plans');
      setJjumaSession(null);
      setJjumaQuote(null);
      setPayFlowInfo(null);
      setIsCreatingSession(false);
      setIsInitiatingPay(false);
      setIsVerifying(false);
      setCheckoutWarning('');
      return;
    }

    setPayerName(currentUser?.businessName || currentUser?.name || '');
    setPayerEmail(currentUser?.email || '');
    setPayerPhone(currentUser?.phone || currentUser?.whatsapp || '');

    if (preselectedGatePackageId) {
      const targetTier = resolveSubscriptionTierId(preselectedGatePackageId);
      const matched = eligiblePackages.find((p) => p.id === preselectedGatePackageId || p.tierId === targetTier);
      if (matched) {
        setSelectedPkgId(matched.id);
      }
    } else if (userSubscription?.isExpired && userSubscription.subscription?.packageId) {
      setSelectedPkgId(userSubscription.subscription.packageId);
    } else if (eligiblePackages.length > 0) {
      const defPkg = eligiblePackages.find((p) => p.tierId === 'business_pro') || eligiblePackages[0];
      setSelectedPkgId(defPkg.id);
    }
  }, [subscriptionGateOpen, preselectedGatePackageId, userSubscription?.subscription?.packageId, currentUser?.phone, currentUser?.whatsapp]);

  useEffect(() => {
    if (!subscriptionGateOpen || !currentUser) return;
    const acctPhone = (currentUser.phone || currentUser.whatsapp || '').trim();
    if (acctPhone) setPayerPhone(prev => prev || acctPhone);
    const acctName = (currentUser.businessName || currentUser.name || '').trim();
    if (acctName) setPayerName(prev => prev || acctName);
    if (currentUser.email) setPayerEmail(prev => prev || currentUser.email || '');
  }, [subscriptionGateOpen, currentUser?.id, currentUser?.phone, currentUser?.whatsapp, currentUser?.name, currentUser?.businessName, currentUser?.email]);

  useEffect(() => {
    if (!subscriptionGateOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSubscriptionGateOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subscriptionGateOpen, setSubscriptionGateOpen]);

  const selectedPkg = useMemo(
    () => eligiblePackages.find((p) => p.id === selectedPkgId) || eligiblePackages[0],
    [eligiblePackages, selectedPkgId]
  );

  const finalizeSubscriptionActivation = async (
    pkgId: string,
    mode: 'purchase' | 'renewal' | 'upgrade',
    proof: {
      transactionId: string;
      reference: string;
      clientRequestId?: string;
      referenceCode?: string;
    }
  ) => {
    const res = await api.activateSubscription(
      {
        packageId: pkgId,
        mode,
        transactionId: proof.transactionId,
        jjumaTransactionId: proof.transactionId,
        paymentReference: proof.referenceCode || proof.reference,
        jjumaReference: proof.referenceCode || proof.reference,
        clientRequestId: proof.clientRequestId,
        referenceCode: proof.referenceCode,
        userName: payerName.trim() || currentUser?.name,
        userEmail: payerEmail.trim() || currentUser?.email,
        userPhone: payerPhone.trim() || currentUser?.phone
      },
      currentUser
    );
    setActivatedPkgName(res.subscription?.packageName || selectedPkg?.name || 'Package');
    await refreshUserSubscription();
    triggerDataRefresh();
    setStep('success');
    addToast(
      `${res.subscription?.packageName || 'Package'} subscription activated successfully!`,
      'success'
    );
  };

  // Auto-poll JjumaPay confirmation while waiting for MoMo / Airtel PIN approval
  useEffect(() => {
    if (!subscriptionGateOpen || step !== 'checkout' || !jjumaSession || !selectedPkg) return;
    let mounted = true;
    const timer = window.setInterval(async () => {
      try {
        const res = await api.jjumaProxyStatus({
          slug: jjumaSession.transactionId,
          ref: payFlowInfo?.referenceCode || jjumaSession.reference,
          clientRequestId: payFlowInfo?.clientRequestId
        });
        if (res?.verified && mounted) {
          window.clearInterval(timer);
          clearJjumaRequestId(jjumaSession.transactionId);
          await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
            transactionId: jjumaSession.transactionId,
            reference: jjumaSession.reference,
            clientRequestId: payFlowInfo?.clientRequestId,
            referenceCode: res.referenceCode || payFlowInfo?.referenceCode
          });
        } else if (isTerminalPaymentFailure(res?.status) && mounted) {
          window.clearInterval(timer);
          clearJjumaRequestId(jjumaSession.transactionId);
          setPayFlowInfo(null);
          const failMsg = res?.message || `Payment ${res?.status}. Please verify your phone number and try again.`;
          setCheckoutWarning(failMsg);
          addToast(failMsg, 'error');
        }
      } catch {
        // silent poll
      }
    }, 2600);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [subscriptionGateOpen, step, jjumaSession, payFlowInfo, selectedPkg?.id, checkoutMode]);

  if (!subscriptionGateOpen) return null;

  const getTierStyle = (tierId: string) => {
    switch (tierId) {
      case 'bronze':
        return {
          icon: Award,
          ring: 'border-amber-700 bg-white',
          badge: 'bg-amber-800 text-white',
          btn: 'bg-amber-800 hover:bg-amber-900 text-white'
        };
      case 'business_pro':
        return {
          icon: Briefcase,
          ring: 'border-emerald-600 bg-white',
          badge: 'bg-emerald-700 text-white',
          btn: 'bg-emerald-700 hover:bg-emerald-800 text-white'
        };
      case 'business_golden':
        return {
          icon: Award,
          ring: 'border-amber-500 bg-white',
          badge: 'bg-amber-400 text-slate-950',
          btn: 'bg-amber-500 hover:bg-amber-600 text-slate-950'
        };
      case 'diamond':
      default:
        return {
          icon: Gem,
          ring: 'border-slate-900 bg-white',
          badge: 'bg-slate-900 text-amber-300',
          btn: 'bg-slate-900 hover:bg-black text-white'
        };
    }
  };

  const resolveModeAndFee = (pkg: typeof eligiblePackages[number]) => {
    const pkgTier = resolveSubscriptionTierId(pkg.id, pkg);
    const isSameTier = Boolean(userSubscription?.hasSubscription && currentSubTier && pkgTier === currentSubTier);
    const mode: 'purchase' | 'renewal' | 'upgrade' = isSameTier
      ? 'renewal'
      : userSubscription?.isActive || userSubscription?.isExpired
        ? 'upgrade'
        : 'purchase';
    const fee = mode === 'renewal'
      ? Math.max(100, Number(pkg.renewalFeeUgx ?? pkg.feeUgx ?? 10000))
      : Math.max(100, Number(pkg.feeUgx ?? 20000));
    return { mode, fee, isSameTier };
  };

  const handleSelectPackageForCheckout = async (pkg: typeof eligiblePackages[number]) => {
    if (!currentUser?.id) {
      setSubscriptionGateOpen(false);
      openLoginModal();
      return;
    }

    const { mode, fee } = resolveModeAndFee(pkg);
    setSelectedPkgId(pkg.id);
    setCheckoutMode(mode);
    setPayFlowInfo(null);
    setJjumaQuote(null);
    setIsCreatingSession(true);

    try {
      const cleanName = (payerName || currentUser.businessName || currentUser.name || 'Kumpi Member').trim();
      const rawEmail = (payerEmail || currentUser.email || '').trim();
      const cleanEmail = rawEmail && !rawEmail.includes('guest@') ? rawEmail : '';
      const cleanPhone = (payerPhone || currentUser.phone || currentUser.whatsapp || '').trim();
      const jType =
        mode === 'renewal'
          ? 'subscription_renewal'
          : mode === 'upgrade'
            ? 'subscription_upgrade'
            : 'subscription';

      let sessionId = '';
      let sessionRef = '';
      let sessionAmount = fee;
      let sessionFallbackUrl = '';

      try {
        const proxyRes = await api.jjumaProxyCreate({
          packageId: pkg.id,
          type: jType,
          amountUgx: fee,
          customerName: cleanName,
          customerEmail: cleanEmail || undefined,
          customerPhone: cleanPhone,
          description: `Kumpi Market ${pkg.name} Subscription (${mode})`,
          redirectUrl: buildJjumaReturnUrl()
        });
        sessionId = proxyRes.transactionId;
        sessionRef = proxyRes.reference;
        sessionAmount = proxyRes.amountUgx || fee;
        sessionFallbackUrl = proxyRes.checkoutUrl || '';
      } catch (proxyErr: any) {
        try {
          const fallbackRes = await api.createJjumaPayment(
            {
              type: jType,
              packageId: pkg.id,
              packageName: pkg.name,
              amountUgx: fee,
              customerName: cleanName,
              customerEmail: cleanEmail || undefined,
              customerPhone: cleanPhone
            },
            currentUser
          );
          sessionId = fallbackRes.transactionId;
          sessionRef = fallbackRes.reference;
          sessionAmount = fallbackRes.amountUgx || fee;
          sessionFallbackUrl = fallbackRes.checkoutUrl || '';
        } catch (fallbackErr: any) {
          throw new Error(
            proxyErr?.message ||
              fallbackErr?.message ||
              'Unable to initialize JjumaPay checkout session.'
          );
        }
      }

      setJjumaSession({
        transactionId: sessionId,
        reference: sessionRef,
        amountUgx: sessionAmount,
        customerPhone: cleanPhone,
        fallbackUrl: sessionFallbackUrl || undefined
      });

      setActiveCheckoutContext({
        type: jType,
        slug: sessionId,
        reference: sessionRef,
        feePaidUgx: sessionAmount,
        durationDays: pkg.durationDays,
        subscriptionPackageId: pkg.id,
        subscriptionMode: mode
      });

      api
        .jjumaProxyQuote(sessionId, sessionAmount)
        .then((q) => {
          setJjumaQuote({
            amount: q.amount,
            processingFee: q.processingFee,
            totalToPay: q.totalToPay
          });
        })
        .catch(() => {});

      setStep('checkout');
    } catch (err: any) {
      addToast(err?.message || 'Unable to initialize JjumaPay checkout session.', 'error');
    } finally {
      setIsCreatingSession(false);
    }
  };

  const handleTriggerJjumaPay = async () => {
    if (!jjumaSession || !selectedPkg) return;
    const cleanPhone = payerPhone.trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      setCheckoutWarning('Please enter a valid Mobile Money phone number (at least 8 digits).');
      addToast('Please enter a valid Mobile Money phone number.', 'error');
      return;
    }
    setCheckoutWarning('');
    setIsInitiatingPay(true);
    try {
      const clientRequestId = getOrCreateJjumaRequestId(jjumaSession.transactionId, 'kmu-sub');
      const returnUrl = buildJjumaReturnUrl(jjumaSession.transactionId, jjumaSession.reference);
      const payRes = await api.jjumaProxyPay({
        slug: jjumaSession.transactionId,
        senderName: payerName.trim() || currentUser?.name || 'Subscriber',
        senderEmail: payerEmail.trim() || currentUser?.email || undefined,
        senderPhone: cleanPhone,
        amount: jjumaSession.amountUgx,
        displayAmount: jjumaQuote?.totalToPay || jjumaSession.amountUgx,
        clientRequestId,
        redirectUrl: returnUrl
      });

      const resolvedReference = payRes.referenceCode || jjumaSession.reference;
      const resolvedRequestId = payRes.clientRequestId || clientRequestId;
      const fallbackUrl = payRes.checkoutUrl || jjumaSession.fallbackUrl || '';
      setActiveCheckoutContext({
        type: checkoutMode === 'renewal' ? 'subscription_renewal' : checkoutMode === 'upgrade' ? 'subscription_upgrade' : 'subscription',
        slug: jjumaSession.transactionId,
        reference: jjumaSession.reference,
        referenceCode: resolvedReference,
        clientRequestId: resolvedRequestId,
        feePaidUgx: jjumaSession.amountUgx,
        durationDays: selectedPkg.durationDays,
        subscriptionPackageId: selectedPkg.id,
        subscriptionMode: checkoutMode
      });
      setPayFlowInfo({
        referenceCode: resolvedReference,
        clientRequestId: resolvedRequestId,
        checkoutUrl: fallbackUrl,
        redirectRequired: payRes.redirectRequired,
        message: payRes.message || ('Payment prompt sent to ' + cleanPhone + '. Approve it using your Mobile Money PIN.')
      });

      if (payRes.verified) {
        clearJjumaRequestId(jjumaSession.transactionId);
        await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
          transactionId: jjumaSession.transactionId,
          reference: jjumaSession.reference,
          clientRequestId: resolvedRequestId,
          referenceCode: resolvedReference
        });
        return;
      }

      if (payRes.action === 'inline' && payRes.flutterwaveCheckout) {
        const inlineOutcome = await launchJjumaInlineCheckout(payRes.flutterwaveCheckout, {
          onComplete: (resp: any) => {
            const rawId = resp?.transaction_id ?? resp?.id;
            const txnId = rawId ? String(rawId) : undefined;
            void handleVerifyPayment(txnId);
          },
          onClose: () => {
            addToast('Payment window closed. Tap "Verify Status" if you completed authorization.', 'info');
          }
        });
        if (inlineOutcome === 'opened') {
          addToast(payRes.message || 'Complete Mobile Money authorization in the payment window.', 'info');
          return;
        }
        if (fallbackUrl) {
          setPayFlowInfo(prev => (prev ? { ...prev, redirectRequired: true, checkoutUrl: fallbackUrl } : prev));
          if (navigateToJjumaCheckout(fallbackUrl)) {
            addToast('Redirecting to JjumaPay secure checkout...', 'info');
            return;
          }
          addToast('Tap "Continue to JjumaPay Secure Checkout" below to complete payment.', 'info');
          return;
        }
      }

      if (payRes.redirectRequired && fallbackUrl) {
        if (navigateToJjumaCheckout(fallbackUrl)) {
          addToast('Redirecting to JjumaPay secure checkout...', 'info');
          return;
        }
        addToast(payRes.message || 'Tap "Continue to JjumaPay Secure Checkout" below to complete payment.', 'info');
        return;
      }

      addToast(payRes.message || ('Mobile Money approval prompt sent to ' + cleanPhone + '. Stay on this page and approve it on your phone.'), 'info');
    } catch (err: any) {
      clearJjumaRequestId(jjumaSession.transactionId);
      setPayFlowInfo(null);
      const message = err?.message || 'Payment could not be started. Check the existing transaction status before trying again.';
      setCheckoutWarning(message);
      addToast(message, 'error');
    } finally {
      setIsInitiatingPay(false);
    }
  };

  const handleVerifyPayment = async (providerTxnId?: string) => {
    if (!jjumaSession || !selectedPkg) return;
    const safeProviderTxnId = typeof providerTxnId === 'string' && providerTxnId.trim() ? providerTxnId.trim() : undefined;
    setIsVerifying(true);
    try {
      const res = await api.jjumaProxyStatus({
        slug: jjumaSession.transactionId,
        ref: payFlowInfo?.referenceCode || jjumaSession.reference,
        clientRequestId: payFlowInfo?.clientRequestId,
        providerTxnId: safeProviderTxnId
      });
      if (res?.verified) {
        clearJjumaRequestId(jjumaSession.transactionId);
        await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
          transactionId: jjumaSession.transactionId,
          reference: jjumaSession.reference,
          clientRequestId: payFlowInfo?.clientRequestId,
          referenceCode: res.referenceCode || payFlowInfo?.referenceCode
        });
        return;
      }
      if (isTerminalPaymentFailure(res?.status)) {
        clearJjumaRequestId(jjumaSession.transactionId);
        setPayFlowInfo(null);
        const failMsg = res?.message || `Payment ${res?.status}. Please try again.`;
        setCheckoutWarning(failMsg);
        addToast(failMsg, 'error');
        return;
      }
      addToast(
        res?.message || 'Payment not confirmed yet. Complete your Mobile Money PIN prompt and check again.',
        'info'
      );
    } catch (err: any) {
      addToast(err?.message || 'Verification failed.', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const activeSub = userSubscription?.subscription;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) setSubscriptionGateOpen(false);
      }}
      className="fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${step === 'checkout' ? 'max-w-[360px] sm:max-w-[385px]' : 'max-w-2xl'} bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden my-auto max-h-[76dvh] flex flex-col text-slate-900`}
      >
        {/* Top Modal Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Kumpi Market Uganda · Premium Packages
            </div>
            <h2 className="text-xs sm:text-sm font-black text-white truncate">
              {step === 'plans' &&
                (subscriptionGateReason === 'unauthenticated'
                  ? 'Sign In to Upload & Manage Products'
                  : subscriptionGateReason === 'expired'
                    ? 'Package Expired — Renew or Upgrade'
                    : subscriptionGateReason === 'limit_reached'
                      ? 'Active Listing Limit Reached'
                      : 'Choose a Premium Package')}
              {step === 'checkout' && `JjumaPay Checkout · ${selectedPkg?.name || 'Package'}`}
              {step === 'success' && 'Subscription Active!'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSubscriptionGateOpen(false)}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {step === 'plans' && (
          <div className="overflow-y-auto p-3.5 sm:p-4 space-y-3 flex-1 min-h-0">
            {/* Contextual Status Banner */}
            {subscriptionGateReason === 'unauthenticated' && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-xs sm:text-sm font-extrabold text-amber-950">
                    Google Sign-In Required
                  </h3>
                  <p className="text-xs text-amber-900">
                    Sign in with your Google account to activate Bronze, Business Pro Pack, Business Golden, or Diamond and upload products.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubscriptionGateOpen(false);
                    openLoginModal();
                  }}
                  className="shrink-0 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In with Google</span>
                </button>
              </div>
            )}

            {subscriptionGateReason === 'expired' && activeSub && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 space-y-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-xs sm:text-sm font-extrabold text-rose-950">
                      Your {activeSub.packageName} package expired on{' '}
                      {new Date(activeSub.expiresAt).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </h3>
                    <p className="text-xs text-rose-900">
                      All your existing products and subscription history remain safely saved. Renew your package or upgrade below to resume free uploads, edits, replacements, and reposts.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {subscriptionGateReason === 'limit_reached' && activeSub && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-xs sm:text-sm font-extrabold text-amber-950">
                    {activeSub.packageName} Slot Limit Reached ({userSubscription?.usedSlots}/{userSubscription?.maxSlots} Active)
                  </h3>
                  <p className="text-xs text-amber-900">
                    Delete or replace any existing product in your dashboard for FREE (UGX 0) to immediately free a slot, or upgrade to a larger tier below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubscriptionGateOpen(false);
                    setCurrentView('my_dashboard');
                  }}
                  className="shrink-0 px-3.5 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-amber-300" />
                  <span>Manage My Products</span>
                </button>
              </div>
            )}

            {subscriptionGateReason === 'no_subscription' && currentUser?.id && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950">
                  <strong>Unlock Free Product Management:</strong> Subscribe to any of the four packages below to upload products and freely edit, delete, replace, or repost within your active listing limit.
                </div>
              </div>
            )}

            {/* 4 Eligible Packages Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {eligiblePackages.map((pkg) => {
                const style = getTierStyle(pkg.tierId);
                const IconComp = style.icon;
                const { mode, fee, isSameTier } = resolveModeAndFee(pkg);
                const qty = Math.max(1, Number(pkg.listingQuantity || 1));
                const priv = pkg.privileges || {};
                const isCurrentActive = Boolean(userSubscription?.isActive && isSameTier);

                return (
                  <div
                    key={pkg.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all ${style.ring} ${
                      selectedPkgId === pkg.id ? 'ring-2 ring-emerald-600' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-900">
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${style.badge}`}>
                          {getCanonicalTierLabel(pkg.tierId)}
                        </span>
                      </div>

                      <h3 className="text-sm font-black text-slate-900">{pkg.name}</h3>
                      <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 min-h-[30px]">
                        {pkg.tagline}
                      </p>

                      <div className="my-2.5 py-2 border-y border-slate-200">
                        <div className="text-base font-black text-slate-950 tabular-nums">
                          UGX {fee.toLocaleString()}
                        </div>
                        <div className="text-[11px] font-bold text-emerald-800 mt-0.5">
                          {qty} Active {qty === 1 ? 'Slot' : 'Slots'} · {pkg.durationDays} Days
                        </div>
                        {typeof pkg.renewalFeeUgx === 'number' && !isSameTier && (
                          <div className="text-[10px] text-slate-600 font-semibold mt-0.5">
                            Renewal fee: UGX {pkg.renewalFeeUgx.toLocaleString()}
                          </div>
                        )}
                      </div>

                      <ul className="space-y-1 text-[11px] text-slate-700 mb-3">
                        <li className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span>Free delete, edit &amp; slot replacement</span>
                        </li>
                        {priv.freeReposting !== false && (
                          <li className="flex items-start gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>Free reposting while active</span>
                          </li>
                        )}
                        {priv.featuredBadge && (
                          <li className="flex items-start gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>Featured placement badge</span>
                          </li>
                        )}
                        {priv.urgentLeadAlerts && (
                          <li className="flex items-start gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>Priority urgent buyer lead alerts</span>
                          </li>
                        )}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isCreatingSession}
                      onClick={() => void handleSelectPackageForCheckout(pkg)}
                      className={`w-full py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${style.btn}`}
                    >
                      {isCreatingSession && selectedPkgId === pkg.id ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Opening...</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {isSameTier
                              ? isCurrentActive
                                ? 'Extend / Renew Plan'
                                : 'Renew Package'
                              : mode === 'upgrade'
                                ? `Upgrade to ${pkg.name}`
                                : `Activate ${pkg.name}`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Single-Listing Fallback Preserved */}
            {currentUser?.id && (
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  Only posting a one-off listing instead of a subscription?
                </span>
                <button
                  type="button"
                  onClick={() => void openUploadFlow({ bypassGateToSingleAd: true, preselectPackageId: 'standard' })}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-700" />
                  <span>Post Single Paid Ad (Standard / Featured)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* JjumaPay Checkout Step */}
        {step === 'checkout' && selectedPkg && jjumaSession && (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('plans')}
                className="flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-slate-950 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Packages</span>
              </button>
              <button
                type="button"
                onClick={() => void handleVerifyPayment()}
                disabled={isVerifying}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
                <span>{isVerifying ? 'Checking...' : 'Verify Status'}</span>
              </button>
            </div>

            <div className="overflow-y-auto p-3.5 space-y-3 text-xs flex-1 min-h-0">
              {checkoutWarning && (
                <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-semibold">{checkoutWarning}</span>
                </div>
              )}
              <div className="p-3 rounded-xl bg-emerald-950 text-white flex items-center justify-between gap-2">
                <div>
                  <div className="font-black text-sm">{selectedPkg.name}</div>
                  <div className="text-[11px] text-emerald-200">
                    {selectedPkg.listingQuantity || 1} active listing slots · {selectedPkg.durationDays} days ·{' '}
                    {checkoutMode === 'renewal' ? 'Renewal' : checkoutMode === 'upgrade' ? 'Upgrade' : 'New Subscription'}
                  </div>
                </div>
                <div className="text-right font-black text-base text-amber-300 tabular-nums">
                  UGX {(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()}
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-700" />
                  <span>MTN MoMo / Airtel Money Number</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Phone Number (any MTN or Airtel number) <span className="text-rose-600">*</span>
                  </label>
                  <p className="text-[10.5px] text-slate-500 mb-1">You may pay using another person's number. It does not have to match your Kumpi registered number.</p>
                  <input
                    type="tel"
                    value={payerPhone}
                    onChange={(e) => {
                      setPayerPhone(e.target.value);
                      if (checkoutWarning) setCheckoutWarning('');
                    }}
                    placeholder="e.g. 0772123456"
                    className={`w-full min-h-[42px] px-3 py-2 bg-white border rounded-xl text-sm font-semibold ${
                      checkoutWarning ? 'border-rose-500 ring-1 ring-rose-500/40 bg-rose-50/40' : 'border-slate-300'
                    }`}
                  />
                </div>
              </div>

              {payFlowInfo && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                  <div className="font-bold text-amber-950 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                    <span>
                      {payFlowInfo.redirectRequired
                        ? 'Complete JjumaPay Authorization'
                        : 'Waiting for Mobile Money PIN Confirmation'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-900">
                    {payFlowInfo.message || `Check ${payerPhone} and enter your PIN. Activation happens automatically once JjumaPay confirms.`}
                  </p>
                  {payFlowInfo.redirectRequired && payFlowInfo.checkoutUrl && (
                    <a
                      href={payFlowInfo.checkoutUrl}
                      target={typeof window !== 'undefined' && window.self === window.top ? '_self' : '_blank'}
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold"
                    >
                      <span>Continue to JjumaPay Secure Checkout</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 bg-white space-y-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleTriggerJjumaPay()}
                disabled={isInitiatingPay}
                className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {isInitiatingPay
                    ? 'Connecting to JjumaPay...'
                    : payFlowInfo
                      ? `Resend PIN Prompt (UGX ${(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()})`
                      : `Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()} via JjumaPay`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Activated Success Step */}
        {step === 'success' && (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">{activatedPkgName} Activated!</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                Your subscription is active and ready. You can upload products now and manage, replace, delete, or repost them for free anytime before expiry.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSubscriptionGateOpen(false);
                  void openUploadFlow();
                }}
                className="w-full sm:w-auto px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Upload Product Now (UGX 0)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubscriptionGateOpen(false);
                  setCurrentView('my_dashboard');
                }}
                className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs rounded-xl cursor-pointer"
              >
                Go to My Subscription
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
