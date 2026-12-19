import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, getSafeJjumaHostedUrl, setActiveCheckoutContext } from '../lib/api';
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
    paymentUrl?: string;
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
  } | null>(null);
  const [activatedPkgName, setActivatedPkgName] = useState<string>('');
  const [checkoutWarning, setCheckoutWarning] = useState<string>('');
  const [hostedCheckoutUrl, setHostedCheckoutUrl] = useState<string>('');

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
      setHostedCheckoutUrl('');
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
          await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
            transactionId: jjumaSession.transactionId,
            reference: jjumaSession.reference,
            clientRequestId: payFlowInfo?.clientRequestId,
            referenceCode: res.referenceCode || payFlowInfo?.referenceCode
          });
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

  const handleTriggerJjumaPay = async () => {
    if (!jjumaSession || !selectedPkg) return;
    const cleanPhone = payerPhone.trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      setCheckoutWarning('Please enter a valid MTN or Airtel Mobile Money phone number (at least 8 digits).');
      addToast('Please enter a valid MTN or Airtel Mobile Money phone number.', 'error');
      return;
    }
    setCheckoutWarning('');

    setIsInitiatingPay(true);
    try {
      const clientRequestId = `kmu-sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
      const returnUrl = `${origin}/?kmu_pay_return=1&slug=${encodeURIComponent(jjumaSession.transactionId)}&ref=${encodeURIComponent(jjumaSession.reference)}`;

      const payRes = await api.jjumaProxyPay({
        slug: jjumaSession.transactionId,
        senderName: payerName.trim() || currentUser?.name || 'Subscriber',
        senderEmail: payerEmail.trim() || undefined,
        senderPhone: cleanPhone,
        amount: jjumaSession.amountUgx,
        displayAmount: jjumaQuote?.totalToPay || jjumaSession.amountUgx,
        clientRequestId,
        redirectUrl: returnUrl
      });

      const jType =
        checkoutMode === 'renewal'
          ? 'subscription_renewal'
          : checkoutMode === 'upgrade'
            ? 'subscription_upgrade'
            : 'subscription';

      setActiveCheckoutContext({
        type: jType,
        slug: jjumaSession.transactionId,
        reference: jjumaSession.reference,
        referenceCode: payRes.referenceCode || jjumaSession.reference,
        clientRequestId: payRes.clientRequestId || clientRequestId,
        feePaidUgx: jjumaSession.amountUgx,
        durationDays: selectedPkg.durationDays,
        subscriptionPackageId: selectedPkg.id,
        subscriptionMode: checkoutMode
      });

      setPayFlowInfo({
        clientRequestId: payRes.clientRequestId || clientRequestId,
        referenceCode: payRes.referenceCode || jjumaSession.reference,
        message: payRes.message,
        checkoutUrl: payRes.checkoutUrl
      });

      if (payRes.verified) {
        await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
          transactionId: jjumaSession.transactionId,
          reference: jjumaSession.reference,
          clientRequestId: payRes.clientRequestId || clientRequestId,
          referenceCode: payRes.referenceCode
        });
        return;
      }

      if (payRes.redirectRequired && payRes.checkoutUrl) {
        const safeRedirectUrl = getSafeJjumaHostedUrl(payRes.checkoutUrl, jjumaSession.transactionId);
        if (safeRedirectUrl) {
          setHostedCheckoutUrl(safeRedirectUrl);
          return;
        }
      }

      addToast(
        payRes.message || `Payment prompt sent to ${cleanPhone}. Enter your Mobile Money PIN to activate ${selectedPkg.name}.`,
        'info'
      );
    } catch (err: any) {
      addToast(err?.message || 'Failed to initiate Mobile Money prompt.', 'error');
    } finally {
      setIsInitiatingPay(false);
    }
  };

  // Direct API mode: package selection automatically sends the Mobile Money request
  // once the session and fee quote are ready. The ref prevents duplicate prompts
  // if React re-runs effects while the checkout is mounted.
  const autoInitiatedDirectSessionRef = useRef<string>('');
  useEffect(() => {
    if (
      !subscriptionGateOpen ||
      step !== 'checkout' ||
      !settings?.jjumaDirectPayEnabled ||
      !jjumaSession ||
      !selectedPkg ||
      isCreatingSession ||
      isInitiatingPay ||
      payFlowInfo
    ) return;

    const phone = payerPhone.trim();
    if (!phone || phone.length < 8) return;
    if (autoInitiatedDirectSessionRef.current === jjumaSession.transactionId) return;

    autoInitiatedDirectSessionRef.current = jjumaSession.transactionId;
    void handleTriggerJjumaPay();
  }, [
    subscriptionGateOpen,
    step,
    settings?.jjumaDirectPayEnabled,
    jjumaSession,
    selectedPkg,
    isCreatingSession,
    isInitiatingPay,
    payFlowInfo,
    payerPhone
  ]);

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
      let sessionCheckoutUrl = '';
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';

      try {
        const proxyRes = await api.jjumaProxyCreate({
          packageId: pkg.id,
          type: jType,
          amountUgx: fee,
          customerName: cleanName,
          customerEmail: cleanEmail || undefined,
          customerPhone: cleanPhone,
          redirectUrl: `${origin}/?kmu_pay_return=1`,
          cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`,
          description: `Kumpi Market ${pkg.name} Subscription (${mode})`
        });
        sessionId = proxyRes.transactionId;
        sessionRef = proxyRes.reference;
        sessionAmount = proxyRes.amountUgx || fee;
        sessionCheckoutUrl = getSafeJjumaHostedUrl(
          proxyRes.paymentUrl || proxyRes.checkoutUrl,
          sessionId
        );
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
              customerPhone: cleanPhone,
              redirectUrl: `${origin}/?kmu_pay_return=1`,
              cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`
            },
            currentUser
          );
          sessionId = fallbackRes.transactionId;
          sessionRef = fallbackRes.reference;
          sessionAmount = fallbackRes.amountUgx || fee;
          sessionCheckoutUrl = getSafeJjumaHostedUrl(
            fallbackRes.paymentUrl || fallbackRes.checkoutUrl,
            sessionId
          );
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
        paymentUrl: sessionCheckoutUrl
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

      // Calculate and retain the payment summary as soon as a package is tapped.
      // This quote is for displaying the breakdown; JJuma hosted checkout remains
      // authoritative for the amount it actually collects.
      try {
        const quote = await api.jjumaProxyQuote(sessionId, sessionAmount);
        setJjumaQuote({
          amount: quote.amount,
          processingFee: quote.processingFee,
          totalToPay: quote.totalToPay
        });
      } catch (quoteErr) {
        // A quote-service issue must not block a valid hosted checkout session.
        console.warn('Kumpi payment quote unavailable; continuing to JJuma checkout.', quoteErr);
        setJjumaQuote(null);
      }

      // Continue automatically after the quote attempt: no second Kumpi Pay tap.
      if (sessionCheckoutUrl && !settings?.jjumaDirectPayEnabled) {
        setHostedCheckoutUrl(sessionCheckoutUrl);
      } else {
        setStep('checkout');
      }
    } catch (err: any) {
      addToast(err?.message || 'Unable to initialize JjumaPay checkout session.', 'error');
    } finally {
      setIsCreatingSession(false);
    }
  };

  const handleOpenHostedCheckout = () => {
    if (!jjumaSession || !selectedPkg) return;
    const hostedUrl = getSafeJjumaHostedUrl(
      payFlowInfo?.checkoutUrl || jjumaSession.paymentUrl,
      jjumaSession.transactionId
    );
    if (!hostedUrl) {
      addToast('Hosted Checkout link is unavailable right now. Please try again.', 'error');
      return;
    }
    const jType =
      checkoutMode === 'renewal'
        ? 'subscription_renewal'
        : checkoutMode === 'upgrade'
          ? 'subscription_upgrade'
          : 'subscription';
    setActiveCheckoutContext({
      type: jType,
      slug: jjumaSession.transactionId,
      reference: jjumaSession.reference,
      referenceCode: payFlowInfo?.referenceCode || jjumaSession.reference,
      clientRequestId: payFlowInfo?.clientRequestId,
      feePaidUgx: jjumaSession.amountUgx,
      durationDays: selectedPkg.durationDays,
      subscriptionPackageId: selectedPkg.id,
      subscriptionMode: checkoutMode
    });
    setHostedCheckoutUrl(hostedUrl);
  };

  const handleVerifyPayment = async () => {
    if (!jjumaSession || !selectedPkg) return;
    setIsVerifying(true);
    try {
      const res = await api.jjumaProxyStatus({
        slug: jjumaSession.transactionId,
        ref: payFlowInfo?.referenceCode || jjumaSession.reference,
        clientRequestId: payFlowInfo?.clientRequestId
      });
      if (res?.verified) {
        await finalizeSubscriptionActivation(selectedPkg.id, checkoutMode, {
          transactionId: jjumaSession.transactionId,
          reference: jjumaSession.reference,
          clientRequestId: payFlowInfo?.clientRequestId,
          referenceCode: res.referenceCode || payFlowInfo?.referenceCode
        });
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
      className={`fixed inset-0 ${hostedCheckoutUrl ? "z-[30] bg-transparent overflow-hidden" : "z-[80] bg-slate-950/70 backdrop-blur-xs overflow-y-auto"} flex items-center justify-center p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${hostedCheckoutUrl ? 'hidden' : 'w-full'} ${step === 'checkout' ? 'max-w-md' : 'max-w-4xl'} bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden my-auto ${step === 'checkout' && payFlowInfo ? 'max-h-[calc(100dvh-132px)]' : 'max-h-[88dvh]'} flex flex-col text-slate-900`}
      >
        {/* Top Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
              Kumpi Market Uganda · Premium Packages
            </div>
            <h2 className="text-sm sm:text-base font-black text-white truncate">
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
          <div className="overflow-y-auto p-4 sm:p-5 space-y-4 flex-1 min-h-0">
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
                  className="w-full sm:w-auto min-h-[50px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white font-extrabold text-sm sm:text-base shadow-md hover:shadow-lg border-2 border-emerald-800 cursor-pointer flex items-center justify-center gap-2 transition-all"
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

            <div className={`text-xs flex-1 min-h-0 ${payFlowInfo ? 'overflow-hidden p-2 space-y-2' : 'overflow-y-auto p-3.5 space-y-3'}`}>
              {checkoutWarning && (
                <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-semibold">{checkoutWarning}</span>
                </div>
              )}
              <div className={`rounded-xl bg-emerald-950 text-white flex items-center justify-between gap-2 ${payFlowInfo ? 'p-2' : 'p-3'}`}>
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

              <div className={`${payFlowInfo ? 'hidden' : 'p-3 space-y-1.5'} bg-slate-50 border border-slate-200 rounded-xl`}>
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-700" />
                  <span>Registered Mobile Money Number</span>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {payerPhone || 'No phone number saved'}
                </div>
                <p className="text-[10px] text-slate-600">
                  This is the phone number saved in your Kumpi account. Update your profile if it is incorrect.
                </p>
              </div>

              {payFlowInfo && (
                <div className="rounded-lg border border-amber-300 bg-white overflow-hidden">
                  <div className="px-2.5 py-1.5 bg-amber-50 border-b border-amber-200">
                    <div className="inline-flex items-center rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">
                      Pending Confirmation
                    </div>
                    <h3 className="mt-1 text-sm font-black leading-tight text-slate-950">
                      Approve payment on your phone
                    </h3>
                    <p className="mt-0.5 text-[10px] leading-tight text-slate-700">
                      {payFlowInfo.message || `A payment request has been sent to ${payerPhone}. Enter your Mobile Money PIN on your phone to approve it.`}
                    </p>
                    <p className="mt-1 text-[9px] leading-tight font-bold text-slate-800">
                      Never share your PIN. JjumaPay will never ask for it on this page.
                    </p>
                  </div>
                  <div className="px-2.5 py-1 space-y-0 divide-y divide-slate-100">
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500">Amount</span>
                      <strong className="text-xs tabular-nums text-slate-950">UGX {(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500">Reference</span>
                      <strong className="text-[11px] font-mono text-slate-950">{payFlowInfo.referenceCode || jjumaSession.reference}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500">Payment method</span>
                      <strong className="text-slate-950">Mobile Money</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500">Phone</span>
                      <strong className="text-slate-950">{payerPhone ? `${payerPhone.slice(0, 5)}•••${payerPhone.slice(-3)}` : 'Not available'}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1">
                      <span className="text-slate-500">Status</span>
                      <strong className="text-amber-700">Pending</strong>
                    </div>
                  </div>
                  <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-600 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                      Checking payment automatically
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">Keep this page open</span>
                  </div>
                </div>
              )}
            </div>

            <div className={`border-t border-slate-200 bg-white shrink-0 ${payFlowInfo ? 'p-2' : 'p-4 space-y-2'}`}>
              {payFlowInfo ? (
                <div className="text-center text-[11px] font-semibold text-emerald-800 py-1">
                  Payment request sent. Approve it on your phone; Kumpi is checking the status automatically.
                </div>
              ) : (
                <>
              {Boolean(settings?.jjumaDirectPayEnabled) && (
                <button
                  type="button"
                  onClick={() => void handleTriggerJjumaPay()}
                  disabled={isInitiatingPay || !payerPhone}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {isInitiatingPay
                      ? 'Sending payment request...'
                      : payFlowInfo
                        ? `Resend payment prompt (UGX ${(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()})`
                        : `Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()}`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenHostedCheckout}
                disabled={isInitiatingPay}
                className={`w-full min-h-[44px] py-2.5 px-4 disabled:opacity-60 font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer ${
                  Boolean(settings?.jjumaDirectPayEnabled)
                    ? 'bg-slate-900 hover:bg-slate-800 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                <ExternalLink className="w-4 h-4" />
                <span>
                  {`Pay UGX ${(jjumaQuote?.totalToPay || jjumaSession.amountUgx).toLocaleString()} via Jjuma Hosted Checkout`}
                </span>
              </button>
                </>
              )}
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
      {hostedCheckoutUrl && (
        <div
          className="fixed inset-0 z-[100] bg-white flex flex-col overflow-hidden"
          style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
          role="dialog"
          aria-modal="true"
          aria-label="JjumaPay secure checkout"
        >
          <div className="min-h-14 shrink-0 bg-slate-950 text-white flex items-center justify-between gap-3 px-3 shadow-md">
            <div className="min-w-0">
              <div className="text-sm font-extrabold">Kumpi Market Uganda</div>
              <div className="text-[10px] text-slate-300 truncate">Secure payment provided by JjumaPay</div>
            </div>
            <button
              type="button"
              onClick={() => setHostedCheckoutUrl('')}
              className="min-h-11 min-w-11 ml-2 shrink-0 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold"
              aria-label="Close payment browser"
            >
              Close
            </button>
          </div>
          <div className="relative flex-1 min-h-0 overflow-hidden bg-white">
            <iframe
              title="JjumaPay hosted checkout"
              src={hostedCheckoutUrl}
              className="absolute inset-0 h-full w-full border-0 bg-white"
              scrolling="yes"
              style={{ height: '100%', overflow: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehavior: 'auto' }}
              allow="payment *; clipboard-read; clipboard-write"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>
      )}
    </div>
  );
};
