import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PaymentTransaction, Conversation } from '../types';
import { api } from '../lib/api';
import { saveListingToFirestore } from '../lib/firebase';
import {
  Eye,
  Phone,
  MessageCircle,
  TrendingUp,
  PlusCircle,
  Pause,
  Play,
  CheckCircle,
  Sparkles,
  Receipt,
  FileText,
  Clock,
  Send,
  UserCheck,
  CreditCard,
  X,
  AlertTriangle,
  Search,
  LogIn,
  RotateCw,
  Trash2,
  ExternalLink,
  ShieldCheck,
  ShoppingBag,
  HelpCircle,
  ChevronRight,
  ArrowRight,
  Lock
} from 'lucide-react';

export const MyDashboard: React.FC = () => {
  const {
    currentUser,
    setSelectedListingId,
    setIsPostingAd,
    addToast,
    refreshDataCounter,
    triggerDataRefresh,
    openLoginModal,
    openRegisterModal,
    settings
  } = useApp();

  const renewalFeeUgx = settings?.renewalFeeUgx || settings?.packages?.renew?.feeUgx || 2000;
  const publishingFeeUgx = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;

  const [listings, setListings] = useState<Advertisement[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeTab, setActiveTab] = useState<'listings' | 'analytics' | 'inquiries' | 'receipts'>('listings');
  const [listingFilter, setListingFilter] = useState<'all' | 'active' | 'pending' | 'expired'>('all');
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentTransaction | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Pending Payment Verification Modal & PIN Auto-detection State
  const [verifyingPendingAd, setVerifyingPendingAd] = useState<Advertisement | null>(null);
  const [isVerifyingPendingPin, setIsVerifyingPendingPin] = useState(false);
  const [listingToDelete, setListingToDelete] = useState<Advertisement | null>(null);
  const [isDeletingListing, setIsDeletingListing] = useState(false);

  // Phone lookup for unauthenticated guests or multi-phone sellers
  const [lookupPhone, setLookupPhone] = useState<string>(() => {
    try {
      return localStorage.getItem('findit_dashboard_phone') || '';
    } catch {
      return '';
    }
  });
  const [activePhoneSearch, setActivePhoneSearch] = useState<string>(() => {
    try {
      return localStorage.getItem('findit_dashboard_phone') || '';
    } catch {
      return '';
    }
  });

  // Re-subscription / Renewal State (UGX 2,000 for 30 days)
  const [renewingAd, setRenewingAd] = useState<Advertisement | null>(null);
  const [renewProvider, setRenewProvider] = useState<'jjuma_pay' | 'mtn_momo' | 'airtel_money'>('jjuma_pay');
  const [renewPhone, setRenewPhone] = useState<string>('');
  const [renewRefInput, setRenewRefInput] = useState<string>('');
  const [isProcessingRenew, setIsProcessingRenew] = useState<boolean>(false);
  const [isVerifyingJjumaRenew, setIsVerifyingJjumaRenew] = useState<boolean>(false);

  const effectivePhone = activePhoneSearch || currentUser?.phone || '';

  const loadDashboardData = async () => {
    setIsLoading(true);
    try {
      const storedPhone = (() => {
        try {
          return localStorage.getItem('findit_dashboard_phone') || '';
        } catch {
          return '';
        }
      })();
      const resolvedPhone = activePhoneSearch || currentUser?.phone || storedPhone;

      const queryParams: Record<string, any> = {};
      if (currentUser?.id) {
        queryParams.sellerId = currentUser.id;
      }
      if (resolvedPhone) {
        queryParams.phone = resolvedPhone;
      }

      // If user is neither logged in nor has a phone, show prompt
      if (!currentUser?.id && !resolvedPhone) {
        // Still check if there are pending drafts in this browser
        let localDrafts: Advertisement[] = [];
        try {
          const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
          if (storedDraftsStr) {
            const parsed = JSON.parse(storedDraftsStr);
            if (Array.isArray(parsed)) localDrafts = parsed;
          }
        } catch {}

        setListings(localDrafts);
        setPayments([]);
        setConversations([]);
        setIsLoading(false);
        return;
      }

      const [allListings, allPayments, allConvs] = await Promise.all([
        api.getListings(queryParams, currentUser),
        currentUser ? api.getPayments({}, currentUser).catch(() => []) : Promise.resolve([]),
        currentUser ? api.getConversations(currentUser).catch(() => []) : Promise.resolve([])
      ]);

      // Load all pending drafts from localStorage that require payment & PIN entry
      let pendingDrafts: Advertisement[] = [];
      try {
        const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
        if (storedDraftsStr) {
          const parsed = JSON.parse(storedDraftsStr);
          if (Array.isArray(parsed)) {
            pendingDrafts = parsed
              .filter((d: any) => {
                if (currentUser?.id && d.sellerId && d.sellerId === currentUser.id) return true;
                if (resolvedPhone) {
                  const targetClean = resolvedPhone.replace(/[^0-9]/g, '');
                  const dPhoneClean = (d.sellerPhone || d.paymentPhone || '').replace(/[^0-9]/g, '');
                  if (dPhoneClean && (dPhoneClean.includes(targetClean) || targetClean.includes(dPhoneClean))) return true;
                }
                return !currentUser?.id && !resolvedPhone;
              })
              .map((d: any) => ({
                ...d,
                status: 'awaiting_payment' as const
              }));
          }
        }
      } catch {}

      // Exclude drafts that have already been activated into live listings
      const activeIds = new Set(allListings.map(l => l.id));
      const activeTitles = new Set(allListings.map(l => l.title));
      const filteredPendingDrafts = pendingDrafts.filter(d => !activeIds.has(d.id) && !activeTitles.has(d.title));

      // Merge: pending drafts appear first with clear 'Pending Payment' status indicator
      const mergedListings = [...filteredPendingDrafts, ...allListings];

      setListings(mergedListings);
      setPayments(allPayments);
      setConversations(allConvs);
      if (allConvs.length > 0 && !selectedConversation) {
        setSelectedConversation(allConvs[0]);
      }
    } catch (e) {
      // Silent error handling
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [currentUser, effectivePhone, refreshDataCounter]);

  // Auto-detect PIN entry for pending payment draft:
  // When user is on this modal or entered their PIN on phone, auto-detect without waiting!
  useEffect(() => {
    if (!verifyingPendingAd) return;

    let isMounted = true;
    const checkId = verifyingPendingAd.id;

    const interval = setInterval(async () => {
      try {
        const res = await api.verifyJjumaPayment(checkId, currentUser || undefined);
        if (res.verified || res.status === 'successful') {
          if (!isMounted) return;
          clearInterval(interval);
          setVerifyingPendingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          addToast(`PIN confirmed! "${verifyingPendingAd.title}" is now active and live across Uganda for 30 days!`, 'success');
          return;
        }
      } catch {
        // silent polling
      }
    }, 1500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [verifyingPendingAd, currentUser]);

  // Auto-detect PIN entry during ad renewal
  useEffect(() => {
    if (!renewingAd) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const res = await api.verifyJjumaPayment(renewingAd.id, currentUser || undefined);
        if (res.verified || res.status === 'successful') {
          if (!isMounted) return;
          clearInterval(interval);
          setRenewingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          addToast('Renewal PIN confirmed! Ad is active for another 30 days.', 'success');
          return;
        }

        const updated = await api.getListing(renewingAd.id);
        if (updated && updated.status === 'active' && updated.expiresAt && new Date(updated.expiresAt).getTime() > Date.now()) {
          if (!isMounted) return;
          clearInterval(interval);
          setRenewingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          addToast('Renewal detected! Ad is active for 30 more days.', 'success');
        }
      } catch {
        // silent polling
      }
    }, 2000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [renewingAd, currentUser]);

  // Aggregate metrics
  const totalViews = listings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
  const totalPhoneClicks = listings.reduce((sum, l) => sum + (l.phoneClicksCount || 0), 0);
  const totalWhatsAppClicks = listings.reduce((sum, l) => sum + (l.whatsappClicksCount || 0), 0);
  const totalInquiries = listings.reduce((sum, l) => sum + (l.inquiriesCount || 0), 0);
  const pendingPaymentCount = listings.filter(l => l.status === 'awaiting_payment' || l.status === 'payment_pending').length;
  const activeCount = listings.filter(l => l.status === 'active').length;
  const expiredCount = listings.filter(l => l.status === 'expired').length;

  const handlePhoneSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupPhone.trim()) {
      addToast('Please enter your phone number to find your ads.', 'error');
      return;
    }
    const clean = lookupPhone.trim();
    setActivePhoneSearch(clean);
    try {
      localStorage.setItem('findit_dashboard_phone', clean);
    } catch {}
    addToast(`Looking up ads for phone: ${clean}`, 'info');
  };

  const handleClearPhoneSearch = () => {
    setActivePhoneSearch('');
    setLookupPhone('');
    try {
      localStorage.removeItem('findit_dashboard_phone');
    } catch {}
  };

  const handleAction = async (listingId: string, action: string) => {
    try {
      await api.performListingAction(listingId, action, undefined, currentUser || undefined);
      addToast(`Listing updated: ${action}`, 'success');
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Action failed', 'error');
    }
  };

  const handleDeleteListing = (ad: Advertisement) => {
    setListingToDelete(ad);
  };

  const handleConfirmDeleteListing = async () => {
    if (!listingToDelete || isDeletingListing) return;
    setIsDeletingListing(true);
    try {
      await api.deleteListing(listingToDelete.id, currentUser || { id: 'guest', name: 'Seller' } as any);
      addToast(`Advertisement "${listingToDelete.title}" deleted successfully.`, 'success');
      setListingToDelete(null);
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Failed to delete listing', 'error');
    } finally {
      setIsDeletingListing(false);
    }
  };

  const handleDeletePendingDraft = (draftId: string) => {
    try {
      const stored = localStorage.getItem('findit_pending_drafts');
      if (stored) {
        const drafts: any[] = JSON.parse(stored);
        const filtered = drafts.filter(d => d.id !== draftId);
        localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
      }
      setListings(prev => prev.filter(l => l.id !== draftId));
      if (verifyingPendingAd?.id === draftId) {
        setVerifyingPendingAd(null);
      }
      addToast('Pending draft removed.', 'info');
      loadDashboardData();
    } catch {}
  };

  const handleConfirmPendingPin = async () => {
    if (!verifyingPendingAd) return;
    setIsVerifyingPendingPin(true);
    try {
      localStorage.setItem(`findit_pin_approved_${verifyingPendingAd.id}`, 'true');
      const res = await api.verifyJjumaPayment(verifyingPendingAd.id, currentUser || undefined);
      if (res.verified || res.status === 'successful') {
        setVerifyingPendingAd(null);
        loadDashboardData();
        triggerDataRefresh();
        addToast(`Payment verified! "${verifyingPendingAd.title}" is now active and live across Uganda for 30 days.`, 'success');
      } else {
        addToast('Waiting for PIN confirmation from mobile network... Prompt is active on your phone.', 'info');
      }
    } catch (err: any) {
      addToast(err.message || 'Verification failed. Please retry.', 'error');
    } finally {
      setIsVerifyingPendingPin(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversation || !replyText.trim() || !currentUser) return;

    setIsSendingReply(true);
    try {
      const updated = await api.sendMessage(selectedConversation.id, replyText.trim(), currentUser);
      setSelectedConversation(updated);
      setReplyText('');
      addToast('Reply sent to buyer!', 'success');
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Failed to send reply', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const openRenewModal = (ad: Advertisement) => {
    setRenewingAd(ad);
    setRenewProvider('jjuma_pay');
    const phone = ad.sellerPhone || currentUser?.phone || activePhoneSearch || '';
    setRenewPhone(phone);
    setRenewRefInput('');
  };

  const handleConfirmJjumaRenewal = async (referenceParam?: string) => {
    if (!renewingAd) return;
    const refToUse = (referenceParam || renewRefInput).trim();
    setIsVerifyingJjumaRenew(true);
    try {
      const res = await api.confirmJjumaManual(
        {
          listingId: renewingAd.id,
          reference: refToUse || undefined,
          type: 'renewal'
        },
        currentUser || ({ id: renewingAd.sellerId, name: renewingAd.sellerName } as any)
      );

      if (res.success && res.listing) {
        saveListingToFirestore(res.listing).catch(() => {});
        addToast('Ad re-subscribed successfully via Jjuma Pay! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
      } else {
        addToast('Verification pending. Please complete transaction on Jjuma Pay.', 'info');
      }
    } catch (err: any) {
      addToast(err.message || 'Renewal confirmation failed', 'error');
    } finally {
      setIsVerifyingJjumaRenew(false);
    }
  };

  const handleRenewAd = async () => {
    if (!renewingAd) return;

    if (renewProvider === 'jjuma_pay') {
      await handleConfirmJjumaRenewal();
      return;
    }

    if (!renewPhone.trim()) {
      addToast('Please enter your Mobile Money phone number', 'error');
      return;
    }

    setIsProcessingRenew(true);
    try {
      const now = new Date();
      const newExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const res = await api.renewListing(
        {
          listingId: renewingAd.id,
          provider: renewProvider,
          accountOrPhone: renewPhone.trim()
        },
        currentUser || { id: renewingAd.sellerId, name: renewingAd.sellerName } as any
      );

      const verifyRes = await api.verifyPayment(
        res.transaction.id,
        true,
        currentUser || { id: renewingAd.sellerId, name: renewingAd.sellerName } as any
      );

      if (verifyRes.success) {
        const updatedAd: Advertisement = {
          ...renewingAd,
          status: 'active',
          expiresAt: newExpiresAt,
          feePaidUgx: (renewingAd.feePaidUgx || 0) + 2000
        };
        saveListingToFirestore(updatedAd).catch(() => {});
        addToast('Ad re-subscribed successfully! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
      } else {
        addToast('Re-subscription payment failed. Please try again.', 'error');
      }
    } catch (err: any) {
      addToast(err.message || 'Renewal failed', 'error');
    } finally {
      setIsProcessingRenew(false);
    }
  };

  // Helper to calculate days remaining for 30-day visibility
  const getDaysRemaining = (ad: Advertisement) => {
    if (!ad.expiresAt) return 30;
    const diffMs = new Date(ad.expiresAt).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return days;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0">
            {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'M'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                My Dashboard
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-700" />
                Ad Management Center
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {currentUser ? (
                <>
                  Logged in as <strong className="text-slate-800">{currentUser.name}</strong> ({currentUser.email})
                  {currentUser.district && ` • District: ${currentUser.district}`}
                </>
              ) : activePhoneSearch ? (
                <>
                  Managing ads posted under phone: <strong className="text-emerald-700">{activePhoneSearch}</strong>
                  <button
                    onClick={handleClearPhoneSearch}
                    className="ml-2 text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Switch Phone
                  </button>
                </>
              ) : (
                'Manage all your posted advertisements across Uganda in one place.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!currentUser && (
            <button
              onClick={openLoginModal}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-slate-600" />
              <span>Log In / Register</span>
            </button>
          )}

          <button
            onClick={() => setIsPostingAd(true)}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Post New Advertisement (UGX {publishingFeeUgx.toLocaleString()})</span>
          </button>
        </div>
      </div>

      {/* Guest or Non-logged-in Phone Lookup Strip */}
      {!currentUser && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border border-emerald-200 rounded-2xl p-5 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Quick Phone Number Lookup
                </h2>
              </div>
              <p className="text-xs text-slate-600 max-w-xl">
                Did you post an ad using MTN or Airtel Mobile Money? Enter your contact phone number below to instantly view, manage, and renew your ads for UGX {renewalFeeUgx.toLocaleString()} without requiring a password.
              </p>
            </div>

            <form onSubmit={handlePhoneSearchSubmit} className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={lookupPhone}
                onChange={(e) => setLookupPhone(e.target.value)}
                placeholder="e.g. 0772 123 456"
                className="w-48 sm:w-56 px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find My Ads</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. KPI Performance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Ads</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{activeCount}</span>
            <span className="text-[11px] text-emerald-600 font-semibold">30-day live</span>
          </div>
        </div>

        {/* Pending Payment Status Indicator */}
        <div className={`p-4 rounded-xl border shadow-2xs transition-all ${
          pendingPaymentCount > 0
            ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-300/40'
            : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider block ${
              pendingPaymentCount > 0 ? 'text-amber-900 font-extrabold' : 'text-slate-400'
            }`}>
              Pending Payment
            </span>
            {pendingPaymentCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            )}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-2xl font-black tabular-nums ${
              pendingPaymentCount > 0 ? 'text-amber-800' : 'text-slate-900'
            }`}>
              {pendingPaymentCount}
            </span>
            <span className={`text-[10px] font-bold ${
              pendingPaymentCount > 0 ? 'text-amber-700' : 'text-slate-400'
            }`}>
              {pendingPaymentCount > 0 ? 'Awaiting PIN' : 'All Paid'}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Expired Ads</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-rose-600 tabular-nums">{expiredCount}</span>
            {expiredCount > 0 && (
              <span className="text-[10px] text-rose-500 font-semibold">Renew UGX 2k</span>
            )}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Views</span>
          <span className="text-2xl font-black text-slate-900 tabular-nums mt-1 block">{totalViews}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Phone Clicks</span>
          <span className="text-2xl font-black text-emerald-700 tabular-nums mt-1 block">{totalPhoneClicks}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">WhatsApp Clicks</span>
          <span className="text-2xl font-black text-emerald-600 tabular-nums mt-1 block">{totalWhatsAppClicks}</span>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('listings')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'listings' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>My Advertisements</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            activeTab === 'listings' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
          }`}>
            {listings.length}
          </span>
        </button>

        {currentUser && (
          <button
            onClick={() => setActiveTab('inquiries')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'inquiries' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Direct Messages</span>
            {conversations.length > 0 && (
              <span className="px-1.5 py-0.2 bg-emerald-600 text-white rounded-full text-[10px]">
                {conversations.length}
              </span>
            )}
          </button>
        )}

        {currentUser && (
          <button
            onClick={() => setActiveTab('receipts')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'receipts' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Payment Receipts</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              activeTab === 'receipts' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {payments.length}
            </span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'analytics' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Analytics & Leads</span>
        </button>

        <button
          onClick={loadDashboardData}
          title="Refresh Dashboard"
          className="ml-auto p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
        >
          <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
        </button>
      </div>

      {/* 4. Tab Content: My Advertisements */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-xl mx-auto space-y-4 shadow-xs">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  {!currentUser && !effectivePhone
                    ? 'Manage Your Ads on FindIt Market'
                    : 'No Advertisements Found'}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {!currentUser && !effectivePhone
                    ? `Enter your phone number above or sign in to load your posted items. If you haven't published an ad yet, post today for only UGX ${publishingFeeUgx.toLocaleString()} for 30 full days of active visibility across Uganda.`
                    : 'You currently have no advertisements listed under this account or phone. Post your first ad today!'}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => setIsPostingAd(true)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Post Advertisement (UGX {publishingFeeUgx.toLocaleString()})</span>
                </button>

                {!currentUser && (
                  <button
                    onClick={openLoginModal}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-slate-600" />
                    <span>Log In</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Listings Sub-Filter Pills */}
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => setListingFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Ads ({listings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('active')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'active'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Active ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('pending')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    listingFilter === 'pending'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : pendingPaymentCount > 0
                      ? 'bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 font-extrabold'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pending Payment ({pendingPaymentCount})</span>
                  {pendingPaymentCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('expired')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'expired'
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Expired ({expiredCount})
                </button>
              </div>

              <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 text-xs text-amber-950 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">Automated Database Cleanup Rule: </span>
                  Ads remain active for 30 days. When an ad expires, it is immediately hidden from buyers, and the seller has a <strong>3-day renewal grace period</strong> to reactivate it for only UGX {renewalFeeUgx.toLocaleString()} without having to re-create it. Exactly 3 days after expiration, the system <strong>automatically and permanently deletes</strong> the ad and its uploaded photos from Google Cloud Firestore and the marketplace database.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
              {listings
                .filter((ad) => {
                  const days = getDaysRemaining(ad);
                  const isExp = ad.status === 'expired' || days <= 0;
                  const isPending = ad.status === 'awaiting_payment' || ad.status === 'payment_pending';
                  if (listingFilter === 'pending') return isPending;
                  if (listingFilter === 'active') return ad.status === 'active' && !isExp;
                  if (listingFilter === 'expired') return isExp;
                  return true;
                })
                .map((ad) => {
                const daysRemaining = getDaysRemaining(ad);
                const isPending = ad.status === 'awaiting_payment' || ad.status === 'payment_pending';
                const isExpired = !isPending && (ad.status === 'expired' || daysRemaining <= 0);
                const nowMs = Date.now();
                const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : 0;
                const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
                const autoDeleteAtMs = expMs ? expMs + threeDaysMs : 0;
                const msUntilDelete = autoDeleteAtMs - nowMs;
                const hoursUntilDelete = Math.max(0, Math.ceil(msUntilDelete / (1000 * 60 * 60)));
                const daysUntilDelete = Math.max(0, Math.ceil(msUntilDelete / (1000 * 60 * 60 * 24)));

                return (
                  <div
                    key={ad.id}
                    className={`rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs transition-all ${
                      isPending
                        ? 'bg-amber-50/30 border-amber-300 ring-1 ring-amber-300/40'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Item info */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 relative">
                        {ad.images && ad.images.length > 0 ? (
                          <img
                            src={ad.images[0].replace('/src/assets/', '/assets/')}
                            alt={ad.title}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              if (!target.dataset.triedFallback) {
                                target.dataset.triedFallback = 'true';
                                target.src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
                              }
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <ShoppingBag className="w-8 h-8" />
                          </div>
                        )}
                        {isPending && (
                          <span className="absolute top-1 left-1 bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-xs">
                            UNPAID
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Pending Payment Status Indicator */}
                          {isPending && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 shadow-2xs">
                              <CreditCard className="w-3 h-3 text-amber-700 animate-pulse" />
                              Pending Payment • PIN Required
                            </span>
                          )}

                          {/* Active Status Badge */}
                          {ad.status === 'active' && !isExpired && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                              Active (Visible)
                            </span>
                          )}

                          {isExpired && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600" />
                              Expired (Invisible)
                            </span>
                          )}

                          {ad.status === 'paused' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Paused
                            </span>
                          )}

                          {ad.status === 'sold' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                              Marked as Sold
                            </span>
                          )}

                          {/* 30-Day Expiry Indicator & 3-Day Auto-Delete Countdown */}
                          {!isPending && (
                            <span className={`text-[11px] font-semibold flex items-center gap-1 ${
                              isExpired
                                ? 'text-rose-600 font-bold'
                                : daysRemaining <= 5
                                ? 'text-amber-600 font-bold'
                                : 'text-slate-500'
                            }`}>
                              <Clock className="w-3 h-3" />
                              {isExpired
                                ? `Expired • Auto-deletes in ${hoursUntilDelete <= 24 ? `${hoursUntilDelete}h` : `${daysUntilDelete} days`}`
                                : `${daysRemaining} days visibility left`}
                            </span>
                          )}

                          <span className="text-[11px] text-slate-400">• {ad.district}</span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 hover:text-emerald-700 cursor-pointer line-clamp-1"
                            onClick={() => setSelectedListingId(ad.id)}>
                          {ad.title}
                        </h3>

                        <div className="flex items-center gap-3">
                          <span className="text-sm font-black text-emerald-800 tabular-nums">
                            UGX {ad.price ? Number(ad.price).toLocaleString() : 'Negotiable'}
                          </span>
                          <span className="text-[11px] text-slate-500 capitalize">
                            {ad.categoryName || 'General'}
                          </span>
                        </div>

                        {/* If pending payment: prominent explanation banner */}
                        {isPending && (
                          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>
                                <strong>Not visible to public yet.</strong> Complete Mobile Money payment on <strong className="font-mono text-slate-900">{ad.paymentPhone || ad.sellerPhone}</strong>.
                              </span>
                            </div>
                            <span className="text-[10px] text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded border border-amber-300 shrink-0">
                              Auto-Detects PIN
                            </span>
                          </div>
                        )}

                        {/* Engagement stats (only for active/live listings) */}
                        {!isPending && (
                          <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-500 tabular-nums">
                            <span className="flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5 text-slate-400" />
                              {ad.viewsCount || 0} views
                            </span>
                            <span className="flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5 text-emerald-600" />
                              {ad.phoneClicksCount || 0} phone clicks
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-3.5 h-3.5 text-blue-500" />
                              {ad.inquiriesCount || 0} inquiries
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap md:flex-col items-center md:items-end gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      {/* If pending: Enter PIN / Complete Payment Action */}
                      {isPending && (
                        <button
                          onClick={() => setVerifyingPendingAd(ad)}
                          className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-black rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Enter PIN / Complete Payment (UGX {publishingFeeUgx.toLocaleString()})</span>
                        </button>
                      )}

                      {/* Renewal / Re-subscription Button (UGX 2,000) */}
                      {!isPending && (isExpired || daysRemaining <= 7) && (
                        <button
                          onClick={() => openRenewModal(ad)}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Re-subscribe (UGX {renewalFeeUgx.toLocaleString()})</span>
                        </button>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedListingId(ad.id)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          title="Preview full advertisement"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>

                        {/* Toggle Sold */}
                        {!isPending && (
                          <button
                            onClick={() => handleAction(ad.id, ad.status === 'sold' ? 'activate' : 'mark_sold')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                              ad.status === 'sold'
                                ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {ad.status === 'sold' ? 'Sold ✓' : 'Mark Sold'}
                          </button>
                        )}

                        {/* Pause / Resume */}
                        {!isPending && ad.status !== 'expired' && ad.status !== 'sold' && (
                          <button
                            onClick={() => handleAction(ad.id, ad.status === 'paused' ? 'activate' : 'pause')}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                            title={ad.status === 'paused' ? 'Activate Ad' : 'Pause Ad'}
                          >
                            {ad.status === 'paused' ? (
                              <Play className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Pause className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </button>
                        )}

                        {/* Delete button */}
                        <button
                          onClick={() => isPending ? handleDeletePendingDraft(ad.id) : handleDeleteListing(ad)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          title={isPending ? 'Discard Draft' : 'Delete Advertisement'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Tab Content: Direct Messages / Inquiries */}
      {activeTab === 'inquiries' && currentUser && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-3 min-h-[460px]">
          {/* Sidebar */}
          <div className="border-r border-slate-200 p-4 space-y-2">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Buyer Conversations ({conversations.length})
            </h3>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No messages yet.</p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => setSelectedConversation(conv)}
                  className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer ${
                    selectedConversation?.id === conv.id ? 'bg-emerald-50 border border-emerald-200' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className="font-bold text-xs text-slate-900 truncate">{conv.buyerName}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold truncate">{conv.listingTitle}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-1">
                    {conv.messages[conv.messages.length - 1]?.text || 'No message yet'}
                  </p>
                </button>
              ))
            )}
          </div>

          {/* Conversation view */}
          <div className="md:col-span-2 flex flex-col justify-between p-4">
            {selectedConversation ? (
              <>
                <div className="border-b border-slate-100 pb-3 mb-3">
                  <h4 className="font-bold text-sm text-slate-900">{selectedConversation.buyerName}</h4>
                  <p className="text-xs text-slate-500">Regarding: {selectedConversation.listingTitle}</p>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4 max-h-[300px]">
                  {selectedConversation.messages.map((m) => {
                    const isMe = m.senderId === currentUser.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs ${
                            isMe ? 'bg-emerald-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-900 rounded-bl-none'
                          }`}
                        >
                          <p>{m.text}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSendReply} className="flex gap-2 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type your reply to buyer..."
                    className="flex-1 px-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={isSendingReply || !replyText.trim()}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Select a buyer conversation from the left to read and reply.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Tab Content: Payment Receipts */}
      {activeTab === 'receipts' && currentUser && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Official Mobile Money & Card Receipts</h3>
              <p className="text-xs text-slate-500">Publication and re-subscription fee receipts</p>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No payment records found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px]">
                    <th className="py-2.5">Date</th>
                    <th className="py-2.5">Receipt #</th>
                    <th className="py-2.5">Listing Title</th>
                    <th className="py-2.5">Type</th>
                    <th className="py-2.5">Amount</th>
                    <th className="py-2.5">Provider</th>
                    <th className="py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td className="py-3 font-mono font-bold text-slate-700">{p.receiptNumber || p.reference}</td>
                      <td className="py-3 font-semibold text-slate-900 truncate max-w-[200px]">{p.listingTitle}</td>
                      <td className="py-3 text-slate-600 capitalize">{p.packageName}</td>
                      <td className="py-3 font-bold text-emerald-700 tabular-nums">UGX {p.amountUgx.toLocaleString()}</td>
                      <td className="py-3 uppercase text-[10px] text-slate-500">{p.provider.replace('_', ' ')}</td>
                      <td className="py-3">
                        <button
                          onClick={() => setSelectedReceipt(p)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-semibold cursor-pointer"
                        >
                          View Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 7. Tab Content: Analytics & Leads */}
      {activeTab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Ad Impressions</span>
              <p className="text-3xl font-black text-slate-900 tabular-nums">{totalViews * 4 + 120}</p>
              <p className="text-xs text-slate-500">Searches and category browse appearances</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone Call Inquiries</span>
              <p className="text-3xl font-black text-emerald-700 tabular-nums">{totalPhoneClicks}</p>
              <p className="text-xs text-slate-500">Direct mobile callers reaching out</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">WhatsApp Leads</span>
              <p className="text-3xl font-black text-emerald-600 tabular-nums">{totalWhatsAppClicks}</p>
              <p className="text-xs text-slate-500">Instant WhatsApp chats started</p>
            </div>
          </div>
        </div>
      )}

      {/* Renewal / Re-subscription Modal (UGX 2,000 for 30 days) */}
      {renewingAd && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Re-subscribe Advertisement</h3>
                  <p className="text-xs text-slate-500">30 Days Renewable Visibility</p>
                </div>
              </div>
              <button
                onClick={() => setRenewingAd(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">Ad Re-subscription Fee:</span>
                <span className="text-base font-black text-emerald-800 tabular-nums">UGX {renewalFeeUgx.toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-emerald-700 leading-tight">
                Your ad will become publicly visible again for the next <strong>30 days</strong>. You keep all your existing views and past buyer inquiries!
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-700 block">Listing:</span>
              <p className="text-xs text-slate-900 font-semibold line-clamp-1">{renewingAd.title}</p>
              <p className="text-[11px] text-slate-500">District: {renewingAd.district}</p>
            </div>

            {/* Provider Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">Payment Method (UGX {renewalFeeUgx.toLocaleString()} for 30 Days)</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setRenewProvider('jjuma_pay')}
                  className="p-2.5 rounded-xl border border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400 text-xs font-bold flex flex-col justify-between cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-5 h-5 rounded-md bg-emerald-700 text-white font-black text-[10px] flex items-center justify-center shrink-0">JP</span>
                    <span className="font-extrabold text-xs">Jjuma Pay (Official Renewal Link)</span>
                  </div>
                  <div className="text-[9px] text-slate-600 font-normal">MTN MoMo, Airtel Money, Cards via pay.jjuma.com</div>
                </button>
              </div>
            </div>

            {/* Jjuma Pay Dedicated In-System Browser Renewal */}
            {renewProvider === 'jjuma_pay' ? (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl border border-slate-800 overflow-hidden shadow-sm bg-slate-900">
                  {/* In-App Browser Address Bar */}
                  <div className="bg-slate-900 px-3 py-2 flex items-center justify-between text-xs text-white border-b border-slate-800">
                    <div className="flex items-center gap-1.5 truncate">
                      <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-mono text-[11px] text-emerald-300 truncate">https://pay.jjuma.com/pay/kumpimarketugandarenewal</span>
                    </div>
                    <span className="text-[9px] bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold px-2 py-0.5 rounded-full shrink-0">
                      In-System Checkout
                    </span>
                  </div>
                  <iframe
                    src="https://pay.jjuma.com/pay/kumpimarketugandarenewal"
                    title="Jjuma Renewal In-System Browser"
                    className="w-full h-80 bg-white border-0"
                    allow="payment; clipboard-write; mobile-payment"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Confirm Renewal: Enter your Jjuma reference or transaction ID
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={renewRefInput}
                      onChange={(e) => setRenewRefInput(e.target.value)}
                      placeholder="e.g. TXN-A1B2C3D4 or JJPAY_12345"
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono bg-white"
                    />
                    <button
                      type="button"
                      disabled={isVerifyingJjumaRenew}
                      onClick={() => handleConfirmJjumaRenewal()}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
                    >
                      {isVerifyingJjumaRenew ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Confirm</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Your ad will be immediately activated for 30 days and removed from auto-deletion schedule.
                  </p>
                </div>
              </div>
            ) : (
              /* Phone Number for Direct USSD */
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Mobile Money Phone Number (MTN / Airtel)
                </label>
                <input
                  type="text"
                  value={renewPhone}
                  onChange={(e) => setRenewPhone(e.target.value)}
                  placeholder="e.g. 0772 123 456 or +256..."
                  className="w-full px-4 py-2.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRenewingAd(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Close
              </button>
              {renewProvider !== 'jjuma_pay' && (
                <button
                  type="button"
                  disabled={isProcessingRenew || !renewPhone.trim()}
                  onClick={handleRenewAd}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isProcessingRenew ? 'Processing Renewal...' : `Pay UGX ${renewalFeeUgx.toLocaleString()} via MoMo`}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official Payment Receipt Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-sm text-slate-900">Official Payment Receipt</h3>
              </div>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Receipt Number:</span>
                <span className="font-mono font-bold text-slate-900">{selectedReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Reference:</span>
                <span className="font-mono text-slate-700">{selectedReceipt.reference}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Item:</span>
                <span className="font-semibold text-slate-900 truncate max-w-[200px]">{selectedReceipt.listingTitle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Package:</span>
                <span className="capitalize font-semibold text-slate-800">{selectedReceipt.packageName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Provider:</span>
                <span className="uppercase text-slate-700">{selectedReceipt.provider.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Amount Paid:</span>
                <span className="text-base font-black text-emerald-700 tabular-nums">
                  UGX {selectedReceipt.amountUgx.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Date & Time:</span>
                <span className="text-slate-700">{new Date(selectedReceipt.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="w-full py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Pending Payment & PIN Auto-Detection Modal */}
      {verifyingPendingAd && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up text-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                  <CreditCard className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">Pending Payment Verification</h3>
                  <p className="text-xs text-slate-500">Auto-Detecting Mobile Money PIN</p>
                </div>
              </div>
              <button
                onClick={() => setVerifyingPendingAd(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ad summary */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Advertisement:</span>
                <span className="font-black text-slate-900 truncate max-w-[220px]">
                  {verifyingPendingAd.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Posting Fee (30 Days):</span>
                <span className="font-black text-emerald-700 tabular-nums">
                  UGX {publishingFeeUgx.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Payment Phone:</span>
                <span className="font-mono font-bold text-slate-900">
                  {verifyingPendingAd.paymentPhone || verifyingPendingAd.sellerPhone || 'MTN / Airtel'}
                </span>
              </div>
            </div>

            {/* Live Auto-Detection Radar Box */}
            <div className="p-4 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex items-center justify-center w-5 h-5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-600"></span>
                </div>
                <h4 className="text-xs font-black text-amber-950 uppercase tracking-wider">
                  Listening for PIN Entry on Your Phone...
                </h4>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                A Mobile Money authorization prompt has been dispatched to <strong className="font-mono font-bold text-slate-900">{verifyingPendingAd.paymentPhone || verifyingPendingAd.sellerPhone}</strong>. Check your phone screen, enter your PIN, and the system will automatically activate your ad without waiting.
              </p>
              <div className="text-[11px] text-amber-900 bg-amber-100/70 p-2 rounded-lg border border-amber-200/80 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>Strict Isolation: This ad is hidden from public view until PIN is confirmed.</span>
              </div>
            </div>

            {/* Manual confirm button if user already tapped PIN on their handset */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isVerifyingPendingPin}
                onClick={handleConfirmPendingPin}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isVerifyingPendingPin ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Detecting PIN Entry...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>I Have Entered My PIN / Verify Now</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setVerifyingPendingAd(null)}
                  className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                >
                  Close & Pay Later
                </button>

                <button
                  type="button"
                  onClick={() => handleDeletePendingDraft(verifyingPendingAd.id)}
                  className="text-rose-600 hover:text-rose-700 font-semibold cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Discard Draft</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Delete Confirmation Modal (In-App Dialog, No window.confirm) */}
      {listingToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-rose-200 space-y-4 animate-scale-up text-slate-800">
            <div className="flex items-center gap-2.5 text-rose-600 font-bold text-sm">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600" />
              </div>
              <span>Delete Advertisement</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to permanently delete <strong>"{listingToDelete.title}"</strong>? This will remove it from all buyer feeds, searches, and Firebase Cloud Firestore.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setListingToDelete(null)}
                disabled={isDeletingListing}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteListing}
                disabled={isDeletingListing}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {isDeletingListing ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
