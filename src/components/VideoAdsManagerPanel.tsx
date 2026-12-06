import React, { useState, useEffect, useCallback } from 'react';
import {
  Video,
  Link2,
  Globe,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CreditCard,
  Eye,
  MousePointerClick,
  RotateCw,
  ShieldAlert,
  Sparkles,
  XCircle,
  Lock
} from 'lucide-react';
import { AdvertisingPackage, VideoAdvertisement } from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import {
  buildCleanYouTubeEmbedUrl,
  isApkRuntime,
  parseYouTubeVideoUrl,
  validatePublicWebsiteUrl
} from '../lib/youtubeAds';

interface PreviewState {
  youtubeUrl: string;
  youtubeVideoId: string;
  embedUrl: string;
  thumbnailUrl: string;
  title: string;
  videoDurationSeconds: number;
  isShort: boolean;
  websiteUrl?: string;
  websiteDomain?: string;
  destinationUrl: string;
}

export const VideoAdsManagerPanel: React.FC = () => {
  const { currentUser, addToast, triggerDataRefresh, refreshDataCounter } = useApp();
  const isApk = isApkRuntime();

  const [packages, setPackages] = useState<AdvertisingPackage[]>([]);
  const [myAds, setMyAds] = useState<VideoAdvertisement[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Submission Form State (URL-based only; zero file uploads)
  const [youtubeInput, setYoutubeInput] = useState('');
  const [websiteInput, setWebsiteInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [selectedPkgId, setSelectedPkgId] = useState('');

  const [previewData, setPreviewData] = useState<PreviewState | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [urlConfirmed, setUrlConfirmed] = useState(false);

  // Checkout / JjumaPay State
  const [activeDraft, setActiveDraft] = useState<VideoAdvertisement | null>(null);
  const [activePkg, setActivePkg] = useState<AdvertisingPackage | null>(null);
  const [payerName, setPayerName] = useState(currentUser?.name || '');
  const [payerEmail, setPayerEmail] = useState(currentUser?.email || '');
  const [payerPhone, setPayerPhone] = useState(currentUser?.phone || '');

  const [sessionSlug, setSessionSlug] = useState('');
  const [sessionRef, setSessionRef] = useState('');
  const [quoteTotal, setQuoteTotal] = useState<number | null>(null);
  const [clientRequestId, setClientRequestId] = useState('');
  const [payMessage, setPayMessage] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [manualRefInput, setManualRefInput] = useState('');

  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [isSendingPin, setIsSendingPin] = useState(false);
  const [isVerifyingPay, setIsVerifyingPay] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pkgs, ads] = await Promise.all([
        api.getAdvertisingPackages(false),
        currentUser?.id && !isApk ? api.getMyVideoAdvertisements() : Promise.resolve([])
      ]);
      setPackages(pkgs);
      if (pkgs.length > 0 && !pkgs.some((p) => p.id === selectedPkgId)) {
        setSelectedPkgId(pkgs[0].id);
      }
      setMyAds(ads);
    } catch (err: any) {
      addToast(err?.message || 'Could not load video advertising data.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.id, isApk, selectedPkgId, addToast]);

  useEffect(() => {
    void loadData();
  }, [refreshDataCounter]);

  useEffect(() => {
    if (currentUser) {
      setPayerName((prev) => prev || currentUser.name || '');
      setPayerEmail((prev) => prev || currentUser.email || '');
      setPayerPhone((prev) => prev || currentUser.phone || '');
    }
  }, [currentUser]);

  // Auto-poll JjumaPay verification while awaiting PIN prompt confirmation
  useEffect(() => {
    if (!activeDraft || !sessionSlug || !payMessage) return;
    let cancelled = false;
    const poll = setInterval(async () => {
      if (cancelled) return;
      try {
        const statusRes = await api.jjumaProxyStatus({
          slug: sessionSlug,
          ref: sessionRef || undefined,
          clientRequestId: clientRequestId || undefined
        });
        if (statusRes?.verified && !cancelled) {
          clearInterval(poll);
          await finalizeVerifiedVideoAdPayment(activeDraft.id, sessionSlug, statusRes.referenceCode || sessionRef);
        }
      } catch {}
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [activeDraft?.id, sessionSlug, payMessage]);

  const isRestrictedUser = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
  );

  const handleFetchPreview = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ytParsed = parseYouTubeVideoUrl(youtubeInput);
    if (!ytParsed.valid) {
      addToast(ytParsed.error || 'Please paste a valid YouTube link.', 'error');
      return;
    }
    const webParsed = validatePublicWebsiteUrl(websiteInput);
    if (!webParsed.valid) {
      addToast(webParsed.error || 'Invalid optional website URL.', 'error');
      return;
    }

    setIsPreviewLoading(true);
    setUrlConfirmed(false);
    try {
      const preview = await api.previewVideoAdUrl(
        ytParsed.canonicalUrl || youtubeInput.trim(),
        webParsed.normalizedUrl || undefined
      );
      setPreviewData(preview);
      if (!customTitle.trim() && preview.title) {
        setCustomTitle(preview.title);
      }
      addToast(`Preview ready (${preview.videoDurationSeconds}s YouTube video). Confirm URL and select a package.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Unable to retrieve YouTube video preview.', 'error');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleResetCheckout = () => {
    setActiveDraft(null);
    setActivePkg(null);
    setSessionSlug('');
    setSessionRef('');
    setQuoteTotal(null);
    setClientRequestId('');
    setPayMessage('');
    setCheckoutUrl('');
    setManualRefInput('');
  };

  const handleProceedToPayment = async () => {
    if (!currentUser?.id) {
      addToast('Sign in to submit a video advertisement.', 'error');
      return;
    }
    if (isRestrictedUser) {
      addToast('Your account is currently restricted from advertising.', 'error');
      return;
    }
    const ytParsed = parseYouTubeVideoUrl(youtubeInput);
    if (!ytParsed.valid) {
      addToast(ytParsed.error || 'Valid YouTube link required.', 'error');
      return;
    }
    const webParsed = validatePublicWebsiteUrl(websiteInput);
    if (!webParsed.valid) {
      addToast(webParsed.error || 'Invalid website URL.', 'error');
      return;
    }
    if (!selectedPkgId) {
      addToast('Please select an advertising package.', 'error');
      return;
    }
    if (!urlConfirmed) {
      addToast('Please confirm your previewed URLs before payment.', 'error');
      return;
    }

    setIsCreatingDraft(true);
    try {
      const { advertisement, package: pkg } = await api.submitVideoAdDraft({
        youtubeUrl: ytParsed.canonicalUrl || youtubeInput.trim(),
        websiteUrl: webParsed.normalizedUrl || undefined,
        packageId: selectedPkgId,
        title: customTitle.trim() || previewData?.title || 'Sponsored Video'
      });

      const created = await api.jjumaProxyCreate({
        type: 'video_ad',
        advertisingPackageId: pkg.id,
        amountUgx: pkg.priceUgx,
        customerName: payerName.trim() || currentUser.name,
        customerEmail: payerEmail.trim() || currentUser.email,
        customerPhone: payerPhone.trim() || currentUser.phone,
        description: `Kumpi Market Video Ad (${pkg.name} - ${pkg.durationDays}d): ${advertisement.title.slice(0, 40)}`
      });

      setActiveDraft(advertisement);
      setActivePkg(pkg);
      setSessionSlug(created.transactionId);
      setSessionRef(created.reference);
      setPayMessage('');
      setCheckoutUrl('');

      api
        .jjumaProxyQuote(created.transactionId, created.amountUgx || pkg.priceUgx)
        .then((q) => setQuoteTotal(q.totalToPay))
        .catch(() => setQuoteTotal(pkg.priceUgx));

      addToast(`Payment session created for UGX ${pkg.priceUgx.toLocaleString()}. Complete payment with Jjuma Pay.`, 'info');
      void loadData();
    } catch (err: any) {
      addToast(err?.message || 'Unable to start video advertisement checkout.', 'error');
    } finally {
      setIsCreatingDraft(false);
    }
  };

  const handleTriggerMobileMoneyPrompt = async () => {
    if (!activeDraft || !activePkg || !sessionSlug) return;
    const cleanPhone = payerPhone.trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      addToast('Please enter a valid MTN or Airtel Mobile Money phone number.', 'error');
      return;
    }
    setIsSendingPin(true);
    try {
      const reqId = `kmu-vad-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setClientRequestId(reqId);
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
      const payRes = await api.jjumaProxyPay({
        slug: sessionSlug,
        senderName: payerName.trim() || currentUser?.name || 'Kumpi Advertiser',
        senderEmail: payerEmail.trim() || currentUser?.email || undefined,
        senderPhone: cleanPhone,
        amount: activePkg.priceUgx,
        displayAmount: quoteTotal || activePkg.priceUgx,
        clientRequestId: reqId,
        redirectUrl: `${origin}/?kmu_vad_return=1&slug=${encodeURIComponent(sessionSlug)}`
      });

      if (payRes.checkoutUrl) setCheckoutUrl(payRes.checkoutUrl);
      setPayMessage(
        payRes.message || `PIN prompt sent to ${cleanPhone}. Enter your Mobile Money PIN to complete payment.`
      );

      if (payRes.verified) {
        await finalizeVerifiedVideoAdPayment(
          activeDraft.id,
          sessionSlug,
          payRes.referenceCode || sessionRef,
          reqId
        );
        return;
      }

      addToast(`Mobile Money PIN prompt sent to ${cleanPhone}.`, 'info');
    } catch (err: any) {
      addToast(err?.message || 'Could not initiate Mobile Money prompt.', 'error');
    } finally {
      setIsSendingPin(false);
    }
  };

  const finalizeVerifiedVideoAdPayment = async (
    advertisementId: string,
    txSlug: string,
    refCode?: string,
    reqId?: string
  ) => {
    setIsVerifyingPay(true);
    try {
      await api.verifyVideoAdPayment({
        advertisementId,
        transactionId: txSlug,
        reference: refCode || undefined,
        clientRequestId: reqId || clientRequestId || undefined,
        accountOrPhone: payerPhone.trim() || undefined
      });
      addToast('Payment verified! Your YouTube video ad is now pending admin approval.', 'success');
      handleResetCheckout();
      setYoutubeInput('');
      setWebsiteInput('');
      setCustomTitle('');
      setPreviewData(null);
      setUrlConfirmed(false);
      await loadData();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Payment verification pending or failed.', 'error');
    } finally {
      setIsVerifyingPay(false);
    }
  };

  const handleManualVerifyPayment = async () => {
    if (!activeDraft) return;
    const txToCheck = (manualRefInput.trim() || sessionSlug || '').trim();
    if (!txToCheck) {
      addToast('Enter your Jjuma Pay transaction reference or trigger payment first.', 'error');
      return;
    }
    await finalizeVerifiedVideoAdPayment(activeDraft.id, sessionSlug || txToCheck, manualRefInput.trim() || sessionRef);
  };

  const handleResumeUnpaidDraft = async (ad: VideoAdvertisement) => {
    const pkg = packages.find((p) => p.id === ad.packageId) || {
      id: ad.packageId || 'pkg_default',
      name: ad.packageName || 'Standard',
      priceUgx: ad.priceUgx || ad.amountUgx || 10000,
      durationDays: ad.durationDays || 7,
      placement: ad.placement || 'hero_video',
      placements: ad.placements || ['hero_video'],
      rotationPriority: ad.rotationPriority || 1,
      isActive: true,
      createdAt: ad.createdAt,
      updatedAt: ad.updatedAt
    };

    try {
      const created = await api.jjumaProxyCreate({
        type: 'video_ad',
        advertisingPackageId: pkg.id,
        amountUgx: pkg.priceUgx,
        customerName: currentUser?.name,
        customerEmail: currentUser?.email,
        customerPhone: currentUser?.phone,
        description: `Kumpi Market Video Ad (${pkg.name} - ${pkg.durationDays}d)`
      });
      setActiveDraft(ad);
      setActivePkg(pkg);
      setSessionSlug(created.transactionId);
      setSessionRef(created.reference);
      setQuoteTotal(created.amountUgx || pkg.priceUgx);
      setPayMessage('');
      addToast(`Resumed Jjuma Pay checkout for "${ad.title}".`, 'info');
    } catch (err: any) {
      addToast(err?.message || 'Could not resume checkout session.', 'error');
    }
  };

  if (isApk) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Video Advertising (Website Only)</h2>
            <p className="text-xs text-slate-600">
              Paid YouTube video ads play across the Kumpi Market Uganda homepage and app, but submitting and paying for new video ad campaigns is available exclusively on our website.
            </p>
          </div>
        </div>
        <a
          href="https://www.kumpimarketuganda.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
        >
          <span>Open Website to Submit Video Ad</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  const selectedPkg = packages.find((p) => p.id === selectedPkgId) || null;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900">YouTube Video &amp; URL Advertising</h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Promote your business at the top of Kumpi Market Uganda using an official public <strong>YouTube video URL</strong> and optional destination website link. Muted video playback runs automatically for the video&apos;s duration, and tapping opens your link in another browser.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="self-start sm:self-center px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {isRestrictedUser && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-900 text-xs">
          <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Video Advertising Restricted</p>
            <p className="mt-0.5">Your account is currently restricted from submitting new advertisements. Check the banner above if an appeal option is available.</p>
          </div>
        </div>
      )}

      {/* Active JjumaPay Checkout Card */}
      {activeDraft && activePkg ? (
        <div className="bg-white rounded-2xl border-2 border-emerald-500 p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Jjuma Pay Secure Checkout</span>
              <h3 className="text-sm font-black text-slate-900">{activeDraft.title}</h3>
              <p className="text-xs text-slate-600">
                Package: <strong>{activePkg.name}</strong> ({activePkg.durationDays} days visibility) · Base Price:{' '}
                <strong className="text-emerald-800 tabular-nums">UGX {activePkg.priceUgx.toLocaleString()}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetCheckout}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cancel Checkout
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Payer Name</label>
              <input
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mobile Money Number (MTN / Airtel)</label>
              <input
                type="tel"
                value={payerPhone}
                onChange={(e) => setPayerPhone(e.target.value)}
                placeholder="e.g. 0772 123 456"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Receipt Email</label>
              <input
                type="email"
                value={payerEmail}
                onChange={(e) => setPayerEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {payMessage && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>Awaiting Mobile Money PIN Confirmation</span>
              </div>
              <p>{payMessage}</p>
              {checkoutUrl && (
                <a
                  href={checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline"
                >
                  <span>Open Jjuma Pay Checkout Page</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isSendingPin}
              onClick={handleTriggerMobileMoneyPrompt}
              className="px-5 py-2.5 min-h-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {isSendingPin
                  ? 'Sending PIN Prompt...'
                  : `Pay UGX ${(quoteTotal || activePkg.priceUgx).toLocaleString()} via Jjuma Pay`}
              </span>
            </button>

            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <input
                type="text"
                value={manualRefInput}
                onChange={(e) => setManualRefInput(e.target.value)}
                placeholder="Optional Jjuma Ref if already paid"
                className="flex-1 px-3 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs bg-slate-50"
              />
              <button
                type="button"
                disabled={isVerifyingPay}
                onClick={handleManualVerifyPayment}
                className="px-4 py-2 min-h-[40px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {isVerifyingPay ? 'Verifying...' : 'Verify Payment'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Submission Form (URL-only, NO image/video uploads) */
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-sm font-black text-slate-900">1. Submit YouTube Video &amp; Website Links</h3>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
              URL-Only · No File Uploads
            </span>
          </div>

          <form onSubmit={handleFetchPreview} className="space-y-3.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  YouTube Video URL <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    required
                    value={youtubeInput}
                    onChange={(e) => {
                      setYoutubeInput(e.target.value);
                      setUrlConfirmed(false);
                    }}
                    placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                    className="w-full pl-9 pr-3 py-2.5 min-h-[42px] text-xs bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <p className="mt-1 text-[10.5px] text-slate-500">
                  Public YouTube videos &amp; Shorts only. Plays muted on homepage for its full video duration.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Destination Website URL <span className="text-slate-400 font-normal">(Optional — shows &quot;Visit&quot; button)</span>
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={websiteInput}
                    onChange={(e) => {
                      setWebsiteInput(e.target.value);
                      setUrlConfirmed(false);
                    }}
                    placeholder="https://yourbusiness.ug (optional)"
                    className="w-full pl-9 pr-3 py-2.5 min-h-[42px] text-xs bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <p className="mt-1 text-[10.5px] text-slate-500">
                  When provided, tapping Visit or the video opens your website in a new browser.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">Campaign Label (for your records &amp; admin review)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto-filled from YouTube title or type a campaign name"
                  className="w-full px-3 py-2.5 min-h-[42px] text-xs bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex justify-start md:justify-end">
                <button
                  type="submit"
                  disabled={isPreviewLoading || isRestrictedUser}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>{isPreviewLoading ? 'Fetching YouTube Metadata...' : 'Generate Automatic Preview'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Automatic Preview Card Before Payment */}
          {previewData && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-300 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900">2. Live Ad Preview (Muted · No Playback Controls)</span>
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded tabular-nums">
                  Duration: {previewData.videoDurationSeconds} seconds
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
                <div className="md:col-span-3 relative aspect-video rounded-xl overflow-hidden bg-black border border-slate-300">
                  <iframe
                    src={buildCleanYouTubeEmbedUrl(previewData.youtubeVideoId)}
                    title={previewData.title}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    className="w-full h-full border-0 pointer-events-none"
                  />
                  <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-bold uppercase">
                    Sponsored
                  </span>
                  {previewData.websiteUrl && (
                    <a
                      href={previewData.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      <span>Visit</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="md:col-span-2 space-y-2.5 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Video Title</span>
                    <p className="font-bold text-slate-900 line-clamp-2">{customTitle.trim() || previewData.title}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Tap Destination</span>
                    <p className="text-[11px] text-emerald-700 font-semibold break-all">
                      {previewData.websiteUrl || previewData.youtubeUrl}
                    </p>
                  </div>
                  <label className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={urlConfirmed}
                      onChange={(e) => setUrlConfirmed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 text-emerald-600 rounded"
                    />
                    <span className="text-[11px] font-bold text-slate-800">
                      I confirm this YouTube video &amp; destination link are accurate and public.
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Dynamic Advertising Packages Section (Admin-Controlled Prices Only) */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900">3. Select Advertising Package</h3>
              <span className="text-[11px] text-slate-500">Approved by admin before going live</span>
            </div>

            {packages.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                No active advertising packages are currently configured. Please check back later.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {packages.map((pkg) => {
                  const selected = pkg.id === selectedPkgId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/30'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-xs text-slate-900">{pkg.name}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
                          {pkg.durationDays}d
                        </span>
                      </div>
                      <div className="text-base font-black text-emerald-800 tabular-nums">
                        UGX {Number(pkg.priceUgx || 0).toLocaleString()}
                      </div>
                      {pkg.description && (
                        <p className="text-[11px] text-slate-600 line-clamp-2">{pkg.description}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-[11px] text-slate-500">
                {selectedPkg
                  ? `Total payable via Jjuma Pay: UGX ${Number(selectedPkg.priceUgx || 0).toLocaleString()} for ${selectedPkg.durationDays} days (pending admin review).`
                  : 'Select a package to continue.'}
              </p>
              <button
                type="button"
                disabled={isCreatingDraft || !previewData || !urlConfirmed || !selectedPkg || isRestrictedUser}
                onClick={handleProceedToPayment}
                className="px-5 py-2.5 min-h-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>{isCreatingDraft ? 'Preparing Checkout...' : 'Continue to Jjuma Pay'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advertiser History & Analytics */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900">My Video Advertising Campaigns ({myAds.length})</h3>
        </div>

        {myAds.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
            You have not submitted any YouTube video advertisements yet.
          </div>
        ) : (
          <div className="space-y-3">
            {myAds.map((ad) => {
              const ctr = ad.impressionsCount > 0 ? ((ad.clicksCount / ad.impressionsCount) * 100).toFixed(2) : '0.00';
              return (
                <div
                  key={ad.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col md:flex-row gap-3.5 justify-between"
                >
                  <div className="flex gap-3 min-w-0">
                    <img
                      src={ad.thumbnailUrl}
                      alt={ad.title}
                      className="w-28 h-16 rounded-lg object-cover bg-black border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-xs font-extrabold text-slate-900 truncate max-w-[260px]">{ad.title}</h4>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            ad.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ad.paymentStatus === 'failed'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ad.paymentStatus}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            ad.approvalStatus === 'approved'
                              ? 'bg-emerald-700 text-white'
                              : ad.approvalStatus === 'rejected'
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {ad.approvalStatus}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-white border border-slate-200 text-slate-700">
                          {ad.displayStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {ad.packageName} · UGX {Number(ad.priceUgx || 0).toLocaleString()} · {ad.durationDays}d · Video {ad.videoDurationSeconds}s
                        {ad.expiresAt && ` · Expires ${new Date(ad.expiresAt).toLocaleDateString()}`}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                        <a
                          href={ad.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <span>YouTube Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {ad.websiteUrl && (
                          <a
                            href={ad.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-700 font-semibold hover:underline inline-flex items-center gap-1"
                          >
                            <span>{ad.websiteDomain || 'Website'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {ad.approvalStatus === 'rejected' && ad.rejectionReason && (
                        <div className="mt-1 p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-900 flex items-start gap-1.5">
                          <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>Rejection Reason:</strong> {ad.rejectionReason}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0 border-t md:border-t-0 pt-2.5 md:pt-0 border-slate-200">
                    <div className="flex items-center gap-3 text-xs tabular-nums">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Impressions</span>
                        <span className="font-black text-slate-900 inline-flex items-center gap-1">
                          <Eye className="w-3 h-3 text-slate-400" />
                          {Number(ad.impressionsCount || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Clicks</span>
                        <span className="font-black text-emerald-700 inline-flex items-center gap-1">
                          <MousePointerClick className="w-3 h-3 text-emerald-600" />
                          {Number(ad.clicksCount || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">CTR</span>
                        <span className="font-black text-slate-800">{ctr}%</span>
                      </div>
                    </div>

                    {ad.paymentStatus !== 'paid' && !isRestrictedUser && (
                      <button
                        type="button"
                        onClick={() => void handleResumeUnpaidDraft(ad)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Complete Payment</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
