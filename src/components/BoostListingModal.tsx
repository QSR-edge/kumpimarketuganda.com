import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Advertisement, User } from '../types';
import { useApp } from '../context/AppContext';
import { api, getSafeJjumaHostedUrl, setActiveCheckoutContext } from '../lib/api';
import { normalizePackagesMap } from '../lib/packages';
import {
  X,
  Flame,
  CheckCircle,
  Clock,
  Sparkles,
  RotateCw,
  ExternalLink,
  Smartphone,
  Lock,
  AlertCircle
} from 'lucide-react';

interface BoostListingModalProps {
  listing: Advertisement | null;
  onClose: () => void;
  onSuccess: (updated: Advertisement) => void;
}

export const BoostListingModal: React.FC<BoostListingModalProps> = ({
  listing,
  onClose,
  onSuccess
}) => {
  const { settings, currentUser, addToast, triggerDataRefresh } = useApp();

  const [payerPhone, setPayerPhone] = useState<string>('');
  const [payerName, setPayerName] = useState<string>('');
  const [payerEmail, setPayerEmail] = useState<string>('');
  const [refInput, setRefInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [initError, setInitError] = useState<string>('');
  const [formWarning, setFormWarning] = useState<string>('');
  const [checkoutOpen, setCheckoutOpen] = useState<boolean>(false);
  const [checkoutReloadKey, setCheckoutReloadKey] = useState<number>(0);

  // JJuma session states
  const [txSlug, setTxSlug] = useState<string>('');
  const [txRef, setTxRef] = useState<string>('');
  const [txCheckoutUrl, setTxCheckoutUrl] = useState<string>('');
  const [sessionAmount, setSessionAmount] = useState<number | null>(null);
  const [quote, setQuote] = useState<{ amount: number; processingFee: number; totalToPay: number } | null>(null);
  const [payFlowInfo, setPayFlowInfo] = useState<{
    referenceCode?: string;
    clientRequestId?: string;
    actionUrl?: string;
    mode?: string;
    message?: string;
  } | null>(null);

  const boostOnceRef = useRef<boolean>(false);

  const durationDays = settings?.boostBannerDurationDays || 14;
  const normalizedPackages = normalizePackagesMap(settings?.packages, settings);
  const pkgKey = listing?.packageId === 'business' ? 'business_pro' : (listing?.packageId || 'standard');
  const pkg = listing ? (normalizedPackages[pkgKey] || normalizedPackages.standard) : undefined;
  const isFreeBoostSetting = Boolean(settings?.freeBoostEnabled);
  const rawBoostPrice = typeof pkg?.boostPriceUgx === 'number'
    ? pkg.boostPriceUgx
    : (typeof settings?.boostPriceUgx === 'number' ? settings.boostPriceUgx : 4000);
  const effectiveFee = isFreeBoostSetting ? 0 : Math.max(0, Number(rawBoostPrice));
  const activeFee = sessionAmount !== null && sessionAmount >= 0 ? sessionAmount : effectiveFee;
  const isFree = isFreeBoostSetting || effectiveFee === 0;

  const completeBoostActivation = useCallback(
    async (transactionId?: string, referenceCode?: string, explicitClientReqId?: string) => {
      if (!listing || boostOnceRef.current) return;
      boostOnceRef.current = true;
      try {
        setIsSubmitting(true);
        const userToUse =
          currentUser || ({ id: listing.sellerId, name: listing.sellerName, role: 'seller' } as User);
        const updated = await api.boostListing(
          listing,
          {
            feePaidUgx: activeFee,
            durationDays,
            jjumaTransactionId: transactionId || txSlug || undefined,
            jjumaReference: referenceCode || payFlowInfo?.referenceCode || txRef || undefined,
            clientRequestId: explicitClientReqId || payFlowInfo?.clientRequestId
          },
          userToUse
        );
        setActiveCheckoutContext(null);
        triggerDataRefresh();
        addToast(
          `"${listing.title}" boosted! It is now live on the homepage rotating banner for ${durationDays} days.`,
          'success'
        );
        onSuccess(updated);
        onClose();
      } catch (err: any) {
        boostOnceRef.current = false;
        addToast(err?.message || 'Failed to activate boost', 'error');
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      listing,
      currentUser,
      activeFee,
      durationDays,
      txSlug,
      txRef,
      payFlowInfo?.referenceCode,
      payFlowInfo?.clientRequestId,
      triggerDataRefresh,
      addToast,
      onSuccess,
      onClose
    ]
  );

  const completeBoostRef = useRef(completeBoostActivation);
  useEffect(() => {
    completeBoostRef.current = completeBoostActivation;
  }, [completeBoostActivation]);

  // Initialize form & payment session
  useEffect(() => {
    if (!listing) return;
    boostOnceRef.current = false;
    const accountPhone = (currentUser?.phone || currentUser?.whatsapp || '').trim();
    const contactPhone = accountPhone || listing.sellerPhone || '';
    const contactName = (currentUser?.name || listing.sellerName || '').trim() || 'Kumpi Market Seller';
    const contactEmail =
      currentUser?.email && !currentUser.email.includes('guest@') ? currentUser.email.trim() : '';

    setPayerPhone(contactPhone);
    setPayerName(contactName);
    setPayerEmail(contactEmail);
    setRefInput('');
    setTxSlug('');
    setTxRef('');
    setTxCheckoutUrl('');
    setSessionAmount(null);
    setQuote(null);
    setPayFlowInfo(null);
    setInitError('');

    if (effectiveFee <= 0) return;

    let cancelled = false;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
    const initSession = async () => {
      try {
        const res = await api.jjumaProxyCreate({
          packageId: pkgKey,
          type: 'boost',
          amountUgx: effectiveFee,
          customerName: contactName,
          customerEmail: contactEmail || undefined,
          customerPhone: contactPhone,
          redirectUrl: `${origin}/?kmu_pay_return=1`,
          cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`,
          description: `Kumpi Market Boost (${durationDays} Days): ${listing.title.slice(0, 45)}`
        });
        if (cancelled) return;
        const resolvedAmt = typeof res.amountUgx === 'number' && res.amountUgx > 0 ? res.amountUgx : effectiveFee;
        setTxSlug(res.transactionId);
        setTxRef(res.reference);
        setTxCheckoutUrl(getSafeJjumaHostedUrl(res.paymentUrl || res.checkoutUrl, res.transactionId));
        setSessionAmount(resolvedAmt);
        setActiveCheckoutContext({
          type: 'boost',
          slug: res.transactionId,
          reference: res.reference,
          boostListing: listing,
          feePaidUgx: resolvedAmt,
          durationDays
        });
        api
          .jjumaProxyQuote(res.transactionId, resolvedAmt)
          .then((q) => {
            if (!cancelled) {
              setQuote({ amount: q.amount, processingFee: q.processingFee, totalToPay: q.totalToPay });
            }
          })
          .catch(() => {});
      } catch (proxyErr: any) {
        if (cancelled) return;
        try {
          const userToUse =
            currentUser || ({ id: listing.sellerId, name: contactName, role: 'seller' } as User);
          const fallbackRes = await api.createJjumaPayment(
            {
              listingId: listing.id,
              type: 'boost',
              packageId: pkgKey,
              packageName: `Banner Boost (${durationDays} Days)`,
              amountUgx: effectiveFee,
              customerName: contactName,
              customerEmail: contactEmail || undefined,
              customerPhone: contactPhone,
              redirectUrl: `${origin}/?kmu_pay_return=1`,
              cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`
            },
            userToUse
          );
          if (cancelled) return;
          const resolvedAmt =
            typeof fallbackRes.amountUgx === 'number' && fallbackRes.amountUgx > 0
              ? fallbackRes.amountUgx
              : effectiveFee;
          const fallbackSlug = fallbackRes.transactionId || fallbackRes.reference;
          setTxSlug(fallbackSlug);
          setTxRef(fallbackRes.reference);
          setTxCheckoutUrl(
            getSafeJjumaHostedUrl(fallbackRes.paymentUrl || fallbackRes.checkoutUrl, fallbackSlug)
          );
          setSessionAmount(resolvedAmt);
          setActiveCheckoutContext({
            type: 'boost',
            slug: fallbackSlug,
            reference: fallbackRes.reference,
            boostListing: listing,
            feePaidUgx: resolvedAmt,
            durationDays
          });
          if (fallbackRes.transactionId) {
            api
              .jjumaProxyQuote(fallbackRes.transactionId, resolvedAmt)
              .then((q) => {
                if (!cancelled) {
                  setQuote({ amount: q.amount, processingFee: q.processingFee, totalToPay: q.totalToPay });
                }
              })
              .catch(() => {});
          }
        } catch (createErr: any) {
          if (!cancelled) {
            setInitError(createErr?.message || proxyErr?.message || '');
          }
        }
      }
    };

    void initSession();
    return () => {
      cancelled = true;
    };
  }, [listing?.id, pkgKey, effectiveFee, durationDays]);

  useEffect(() => {
    if (!listing) return;
    const fallbackPhone = (currentUser?.phone || currentUser?.whatsapp || listing.sellerPhone || '').trim();
    if (fallbackPhone) {
      setPayerPhone(prev => prev || fallbackPhone);
    }
  }, [listing?.id, currentUser?.phone, currentUser?.whatsapp, listing?.sellerPhone]);

  // Auto-polling only starts once user has initiated payment prompt
  useEffect(() => {
    if (!listing || activeFee <= 0 || !txSlug || !payFlowInfo) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      if (boostOnceRef.current) return;
      try {
        const res = await api.jjumaProxyStatus({
          slug: txSlug || undefined,
          ref: payFlowInfo.referenceCode || txRef || undefined,
          clientRequestId: payFlowInfo.clientRequestId
        });
        if (res?.verified && isMounted && !boostOnceRef.current) {
          clearInterval(interval);
          void completeBoostRef.current(
            txSlug,
            res.referenceCode || payFlowInfo.referenceCode || txRef,
            payFlowInfo.clientRequestId
          );
        }
      } catch {
        // silent polling
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [
    listing?.id,
    txSlug,
    txRef,
    payFlowInfo?.referenceCode,
    payFlowInfo?.clientRequestId,
    activeFee
  ]);

  if (!listing) return null;

  const isBoostRestricted = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
  );

  const handleFreeBoost = async () => {
    if (isBoostRestricted) {
      addToast('Boosting advertisements is restricted on your account.', 'error');
      return;
    }
    await completeBoostActivation();
  };

  const handleTriggerMobileMoneyPrompt = async () => {
    if (isBoostRestricted) {
      addToast('Boosting advertisements is restricted on your account.', 'error');
      return;
    }
    const cleanPhone = payerPhone.trim() || currentUser?.phone || currentUser?.whatsapp || listing.sellerPhone || '';
    if (!cleanPhone || cleanPhone.length < 8) {
      setFormWarning('Please enter a valid Mobile Money phone number (at least 8 digits).');
      addToast('Please enter a valid Mobile Money phone number', 'error');
      return;
    }
    setFormWarning('');
    const cleanName = payerName.trim() || listing.sellerName || 'Kumpi Market Seller';
    const cleanEmail = payerEmail.trim() || undefined;

    setIsSubmitting(true);
    setInitError('');
    try {
      let activeSlug = txSlug;
      let activeRef = txRef;
      let chargeAmount = activeFee;

      if (!activeSlug) {
        try {
          const created = await api.jjumaProxyCreate({
            packageId: pkgKey,
            type: 'boost',
            amountUgx: effectiveFee,
            customerName: cleanName,
            customerEmail: cleanEmail,
            customerPhone: cleanPhone,
            description: `Kumpi Market Boost (${durationDays} Days): ${listing.title.slice(0, 45)}`
          });
          activeSlug = created.transactionId;
          activeRef = created.reference;
          chargeAmount = created.amountUgx || effectiveFee;
        } catch (proxyErr: any) {
          const userToUse =
            currentUser || ({ id: listing.sellerId, name: cleanName, role: 'seller' } as User);
          const fallbackCreated = await api
            .createJjumaPayment(
              {
                listingId: listing.id,
                type: 'boost',
                packageId: pkgKey,
                packageName: `Banner Boost (${durationDays} Days)`,
                amountUgx: effectiveFee,
                customerName: cleanName,
                customerEmail: cleanEmail,
                customerPhone: cleanPhone
              },
              userToUse
            )
            .catch((e: any) => {
              throw new Error(e?.message || proxyErr?.message || 'Unable to start boost checkout session.');
            });
          activeSlug = fallbackCreated.transactionId || fallbackCreated.reference;
          activeRef = fallbackCreated.reference;
          chargeAmount = fallbackCreated.amountUgx || effectiveFee;
        }

        setTxSlug(activeSlug);
        setTxRef(activeRef);
        setSessionAmount(chargeAmount);
      }

      const clientRequestId = `kmu-boost-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
      const returnUrl = `${origin}/?kmu_pay_return=1&slug=${encodeURIComponent(activeSlug)}&ref=${encodeURIComponent(activeRef)}`;

      const res = await api.jjumaProxyPay({
        slug: activeSlug,
        senderPhone: cleanPhone,
        senderName: cleanName,
        senderEmail: cleanEmail,
        amount: chargeAmount,
        displayAmount: quote?.totalToPay || chargeAmount,
        clientRequestId,
        redirectUrl: returnUrl
      });

      const resolvedRefCode = res?.referenceCode || activeRef;
      const resolvedReqId = res?.clientRequestId || clientRequestId;

      setActiveCheckoutContext({
        type: 'boost',
        slug: activeSlug,
        reference: activeRef,
        referenceCode: resolvedRefCode,
        clientRequestId: resolvedReqId,
        boostListing: listing,
        feePaidUgx: chargeAmount,
        durationDays
      });

      setPayFlowInfo({
        referenceCode: resolvedRefCode,
        clientRequestId: resolvedReqId,
        actionUrl: res?.checkoutUrl,
        mode: res?.action,
        message: res?.message
      });

      if (res?.verified) {
        await completeBoostActivation(activeSlug, resolvedRefCode, resolvedReqId);
        return;
      }

      if (res?.redirectRequired && res?.checkoutUrl) {
        const safeRedirectUrl = getSafeJjumaHostedUrl(res.checkoutUrl, activeSlug);
        if (safeRedirectUrl) {
          setTxCheckoutUrl(safeRedirectUrl);
          setCheckoutOpen(true);
          addToast('Jjuma secure checkout opened inside Kumpi Market.', 'info');
          return;
        }
      }

      addToast(res?.message || `USSD prompt sent to ${cleanPhone}. Please approve with your PIN.`, 'info');
    } catch (err: any) {
      addToast(err?.message || 'Failed to initiate Mobile Money request', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenHostedCheckout = async () => {
    if (isBoostRestricted) {
      addToast('Boosting advertisements is restricted on your account.', 'error');
      return;
    }
    const cleanPhone = payerPhone.trim() || currentUser?.phone || currentUser?.whatsapp || listing.sellerPhone || '';
    const cleanName = payerName.trim() || listing.sellerName || 'Kumpi Market Seller';
    const cleanEmail = payerEmail.trim() || undefined;
    setFormWarning('');
    setIsSubmitting(true);
    setInitError('');
    try {
      let activeSlug = txSlug;
      let activeRef = txRef;
      let chargeAmount = activeFee;
      let hostedUrl = getSafeJjumaHostedUrl(payFlowInfo?.actionUrl || txCheckoutUrl, activeSlug);
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';

      if (!activeSlug || !hostedUrl) {
        const created = await api.jjumaProxyCreate({
          packageId: pkgKey,
          type: 'boost',
          amountUgx: effectiveFee,
          customerName: cleanName,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone || undefined,
          redirectUrl: `${origin}/?kmu_pay_return=1`,
          cancelUrl: `${origin}/?kmu_pay_return=1&status=cancelled`,
          description: `Kumpi Market Boost (${durationDays} Days): ${listing.title.slice(0, 45)}`
        });
        activeSlug = created.transactionId;
        activeRef = created.reference;
        chargeAmount = created.amountUgx || effectiveFee;
        hostedUrl = getSafeJjumaHostedUrl(created.paymentUrl || created.checkoutUrl, activeSlug);
        setTxSlug(activeSlug);
        setTxRef(activeRef);
        setTxCheckoutUrl(hostedUrl);
        setSessionAmount(chargeAmount);
      }

      if (!hostedUrl) {
        throw new Error('Unable to build Jjuma Hosted Checkout link.');
      }

      setActiveCheckoutContext({
        type: 'boost',
        slug: activeSlug,
        reference: activeRef,
        referenceCode: payFlowInfo?.referenceCode || activeRef,
        clientRequestId: payFlowInfo?.clientRequestId,
        boostListing: listing,
        feePaidUgx: chargeAmount,
        durationDays
      });
      setTxCheckoutUrl(hostedUrl);
      setCheckoutOpen(true);
    } catch (err: any) {
      addToast(err?.message || 'Unable to open Jjuma Hosted Checkout.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualVerify = async () => {
    if (isBoostRestricted) {
      addToast('Boosting advertisements is restricted on your account.', 'error');
      return;
    }
    const refToUse = (refInput || payFlowInfo?.referenceCode || txRef).trim();
    if (!refToUse && !txSlug) {
      addToast('Please initiate payment or enter your Transaction Reference to verify.', 'error');
      return;
    }
    setIsCheckingStatus(true);
    try {
      const statusRes = await api.jjumaProxyStatus({
        slug: txSlug || (refToUse.startsWith('TXN-') ? refToUse : undefined),
        ref: refToUse || undefined,
        clientRequestId: payFlowInfo?.clientRequestId
      });

      if (statusRes?.verified) {
        await completeBoostActivation(
          txSlug || (refToUse.startsWith('TXN-') ? refToUse : undefined),
          statusRes.referenceCode || refToUse || undefined,
          payFlowInfo?.clientRequestId
        );
      } else {
        addToast(
          statusRes?.message ||
            'Payment has not completed yet. Please approve the USSD prompt on your phone and try again.',
          'info'
        );
      }
    } catch (err: any) {
      addToast(err?.message || 'Verification check failed', 'error');
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const isCurrentlyBoosted =
    listing.isBoosted &&
    listing.isBannerActive !== false &&
    (!listing.boostExpiresAt || new Date(listing.boostExpiresAt).getTime() > Date.now());

  const totalToPayDisplay = quote?.totalToPay || activeFee;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#172554]/90 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88dvh] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 bg-emerald-700 px-4 sm:px-5 py-3 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-teal-100" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight truncate">
                {isCurrentlyBoosted ? 'Extend Banner Boost' : 'Boost to Homepage Banner'}
              </h3>
              <p className="text-[11px] text-teal-100/90 font-medium truncate">
                {durationDays} days on the homepage banner
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {checkoutOpen && txCheckoutUrl && (
        <div className="fixed inset-x-0 bottom-0 top-[64px] z-[100] flex flex-col bg-white">
          <div className="shrink-0 bg-emerald-800 text-white shadow-md">
            <div className="flex items-center justify-between gap-3 px-3 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Lock className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-black">Secure payment browser</h4>
                  <p className="truncate text-[11px] text-emerald-100">Jjuma Hosted Checkout</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="shrink-0 rounded-lg border border-white/30 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                Back to Kumpi
              </button>
            </div>
            <div className="flex items-center gap-2 border-t border-white/15 px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-white px-3 py-2 text-slate-800">
                <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span className="truncate text-xs font-semibold">Jjuma secure checkout</span>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutReloadKey(value => value + 1)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
                aria-label="Reload payment page"
                title="Reload payment page"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 bg-white">
            <iframe
              key={checkoutReloadKey}
              title="Jjuma secure hosted payment"
              src={txCheckoutUrl}
              className="h-full w-full border-0 bg-white"
              allow="payment; clipboard-read; clipboard-write"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 text-center text-[11px] font-medium text-slate-600">
            Payment confirmation is checked securely by Kumpi. Keep this page open until the payment is verified.
          </div>
        </div>
      )}

      {/* Scrollable Content */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-3 overflow-y-auto bg-white">
          {formWarning && (
            <div role="alert" className="p-2.5 bg-rose-50 border border-rose-300 rounded-xl flex items-start gap-2 text-[11px] text-rose-900">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-semibold">{formWarning}</span>
            </div>
          )}
          {isBoostRestricted ? (
            <div className="p-5 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-2.5">
              <Lock className="w-8 h-8 text-rose-600 mx-auto" />
              <h4 className="text-sm font-black text-rose-950">Ad Boosting Restricted</h4>
              <p className="text-xs text-rose-800 leading-relaxed">
                Your permission to post or promote advertisements is currently restricted. You can submit an appeal from your dashboard.
              </p>
            </div>
          ) : (
            <>
              {/* Target Ad Info Card */}
              <div className="p-3 bg-white border border-slate-200 rounded-xl flex items-center gap-3">
                <img
                  src={listing.images?.[0] || '/assets/images/hero_marketplace_uganda_1792597314940.jpg'}
                  alt={listing.title}
                  className="w-14 h-14 rounded-lg object-cover shrink-0 border border-emerald-200"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">{listing.title}</h4>
                  <p className="text-xs font-black text-emerald-800">
                    {listing.priceType === 'contact_for_price'
                      ? 'Contact for Price'
                      : `UGX ${Number(listing.price || 0).toLocaleString()}`}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {listing.district} • {listing.categoryName}
                  </p>
                </div>
              </div>

              {isFree ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-center">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Free Boosting Enabled</span>
                  </div>
                  <p className="text-xs text-emerald-950 font-medium">
                    Boost this product directly onto the homepage banner for <strong>{durationDays} days</strong> at zero cost (UGX 0).
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Cost summary */}
                  <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-slate-700">Boost Duration</span>
                      <p className="text-[11px] text-slate-500">{durationDays} Days on Homepage Banner</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total Fee</span>
                      <span className="text-lg font-black text-emerald-800 tabular-nums">
                        UGX {totalToPayDisplay.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {initError && !txSlug && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{initError}</span>
                    </div>
                  )}

                  {/* Mobile Money Phone Input */}
                  <div>
                    <label className="text-xs font-bold text-slate-800 block mb-1">
                      Mobile Money Phone Number (MTN / Airtel)
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        placeholder="e.g. 0770000000 / 0750000000"
                        className="w-full min-h-[42px] pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  </div>

                  {payFlowInfo && (
                    <div className="p-3 bg-teal-50 border border-emerald-200 rounded-xl space-y-2 text-xs text-emerald-950">
                      <div className="flex items-center gap-2 font-bold text-emerald-800">
                        <Clock className="w-4 h-4 animate-pulse shrink-0" />
                        <span>Approve Prompt on Your Phone</span>
                      </div>
                      <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                        {payFlowInfo.message ||
                          `Check ${payerPhone} and enter your Mobile Money PIN. This window automatically detects confirmation.`}
                      </p>
                      {payFlowInfo.actionUrl && (
                        <a
                          href={payFlowInfo.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950 underline"
                        >
                          <span>Open Payment Gateway</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Manual Verification Fallback */}
                  {(txSlug || payFlowInfo) && (
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <label className="text-[11px] font-bold text-slate-600 block">
                        Already approved with PIN? Verify here:
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={refInput}
                          onChange={(e) => setRefInput(e.target.value)}
                          placeholder={`Ref or TXN (e.g. ${payFlowInfo?.referenceCode || txRef || txSlug})`}
                          className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleManualVerify}
                          disabled={isCheckingStatus || isSubmitting}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                        >
                          {isCheckingStatus ? (
                            <RotateCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Compact Benefits Box */}
              <div className="hidden bg-white border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs text-slate-800">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Homepage Promotional Banner Placement</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Displays every {settings?.boostBannerRotationSeconds || 5} seconds at the top of Kumpi Market for {durationDays} days so buyers tap directly into your listing.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Sticky Always-Visible Payment Footer */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5 space-y-2 shadow-[0_-4px_12px_rgba(15,23,42,0.12)]">
          {!isBoostRestricted && !isFree && (
            <div className="flex flex-col gap-2">
              {Boolean(settings?.jjumaDirectPayEnabled) && (
                <button
                  type="button"
                  onClick={handleTriggerMobileMoneyPrompt}
                  disabled={isSubmitting}
                  className="w-full min-h-[42px] py-2 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? <RotateCw className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                  <span>
                    {isSubmitting
                      ? 'Initiating Payment...'
                      : payFlowInfo
                        ? `Resend Direct PIN Prompt (UGX ${totalToPayDisplay.toLocaleString()})`
                        : `Pay UGX ${totalToPayDisplay.toLocaleString()} via Mobile Money PIN`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenHostedCheckout}
                disabled={isSubmitting}
                className={`w-full min-h-[42px] py-2 px-4 font-black text-xs rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 ${
                  Boolean(settings?.jjumaDirectPayEnabled)
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {isSubmitting ? <RotateCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                <span>
                  {isSubmitting
                    ? 'Opening Hosted Checkout...'
                    : `Pay UGX ${totalToPayDisplay.toLocaleString()} via Jjuma Hosted Checkout`}
                </span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              {isBoostRestricted ? 'Close' : 'Cancel'}
            </button>

            {!isBoostRestricted && isFree && (
              <button
                type="button"
                onClick={handleFreeBoost}
                disabled={isSubmitting}
                className="flex-1 min-h-[44px] py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? <RotateCw className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4" />}
                <span>{isSubmitting ? 'Activating Boost...' : `Boost for Free (UGX 0)`}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
