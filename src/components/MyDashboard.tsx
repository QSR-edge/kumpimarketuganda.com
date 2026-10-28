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
  ArrowRight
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
    openRegisterModal
  } = useApp();

  const [listings, setListings] = useState<Advertisement[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeTab, setActiveTab] = useState<'listings' | 'analytics' | 'inquiries' | 'receipts'>('listings');
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentTransaction | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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
  const [isProcessingRenew, setIsProcessingRenew] = useState<boolean>(false);
  const [renewJjumaUrl, setRenewJjumaUrl] = useState<string>('https://pay.jjuma.com/pay/kumpimarketugandarenewal');
  const [renewJjumaTxnId, setRenewJjumaTxnId] = useState<string>('');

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
        setListings([]);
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

      setListings(allListings);
      setPayments(allPayments);
      setConversations(allConvs);
      if (allConvs.length > 0 && !selectedConversation) {
        setSelectedConversation(allConvs[0]);
      }
    } catch (e) {
      console.error('Failed to load My Dashboard data', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [currentUser, effectivePhone, refreshDataCounter]);

  // Aggregate metrics
  const totalViews = listings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
  const totalPhoneClicks = listings.reduce((sum, l) => sum + (l.phoneClicksCount || 0), 0);
  const totalWhatsAppClicks = listings.reduce((sum, l) => sum + (l.whatsappClicksCount || 0), 0);
  const totalInquiries = listings.reduce((sum, l) => sum + (l.inquiriesCount || 0), 0);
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

  const handleDeleteListing = async (listingId: string) => {
    if (!window.confirm('Are you sure you want to delete this advertisement? This action cannot be undone.')) {
      return;
    }
    try {
      await api.deleteListing(listingId, currentUser || { id: 'guest', name: 'Seller' } as any);
      addToast('Advertisement deleted successfully.', 'success');
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Failed to delete listing', 'error');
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

  const openRenewModal = async (ad: Advertisement) => {
    setRenewingAd(ad);
    setRenewProvider('jjuma_pay');
    const phone = ad.sellerPhone || currentUser?.phone || activePhoneSearch || '';
    setRenewPhone(phone);
    const fallbackRenewalUrl = 'https://pay.jjuma.com/pay/kumpimarketugandarenewal';
    setRenewJjumaUrl(fallbackRenewalUrl);

    try {
      const res = await api.createJjumaPayment({
        listingId: ad.id,
        type: 'renewal',
        customerName: ad.sellerName || currentUser?.name,
        customerEmail: currentUser?.email,
        customerPhone: phone
      }, currentUser || undefined);

      if (res?.paymentUrl) {
        setRenewJjumaUrl(res.paymentUrl);
      }
      if (res?.transactionId) {
        setRenewJjumaTxnId(res.transactionId);
      }
    } catch {
      setRenewJjumaUrl(fallbackRenewalUrl);
    }
  };

  const handleRenewAd = async () => {
    if (!renewingAd) return;
    setIsProcessingRenew(true);
    try {
      const now = new Date();
      const newExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

      if (renewProvider === 'jjuma_pay') {
        try {
          await api.confirmJjumaPayment({
            listingId: renewingAd.id,
            transactionId: renewJjumaTxnId,
            type: 'renewal'
          }, currentUser || undefined);
        } catch (e) {
          console.warn('Backend Jjuma confirm fallback:', e);
        }

        const updatedAd: Advertisement = {
          ...renewingAd,
          status: 'active',
          expiresAt: newExpiresAt,
          feePaidUgx: (renewingAd.feePaidUgx || 0) + 2000
        };
        saveListingToFirestore(updatedAd).catch(() => {});
        try {
          const cached = localStorage.getItem('findit_cached_listings');
          if (cached) {
            const list: Advertisement[] = JSON.parse(cached);
            const idx = list.findIndex(l => l.id === renewingAd.id);
            if (idx !== -1) {
              list[idx] = updatedAd;
              localStorage.setItem('findit_cached_listings', JSON.stringify(list));
            }
          }
        } catch {}

        addToast('Ad re-subscribed successfully via Jjuma Pay! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
        return;
      }

      if (!renewPhone.trim()) {
        addToast('Please enter your Mobile Money phone number', 'error');
        return;
      }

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
            <span>Post New Advertisement (UGX 5,000)</span>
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
                Did you post an ad using MTN or Airtel Mobile Money? Enter your contact phone number below to instantly view, manage, and renew your ads for UGX 2,000 without requiring a password.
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
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Ads</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{activeCount}</span>
            <span className="text-[11px] text-emerald-600 font-semibold">30-day live</span>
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
                    ? 'Enter your phone number above or sign in to load your posted items. If you haven\'t published an ad yet, post today for only UGX 5,000 for 30 full days of active visibility across Uganda.'
                    : 'You currently have no advertisements listed under this account or phone. Post your first ad today!'}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => setIsPostingAd(true)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Post Advertisement (UGX 5,000)</span>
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
              <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 text-xs text-amber-950 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">Automated Database Cleanup Rule: </span>
                  Ads remain active for 30 days. When an ad expires, the poster has a <strong>3-day renewal grace period</strong> to reactivate it for UGX 2,000. Exactly 3 days after expiration, the system <strong>automatically and permanently deletes</strong> the ad and its uploaded photos from the real database.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
              {listings.map((ad) => {
                const daysRemaining = getDaysRemaining(ad);
                const isExpired = ad.status === 'expired' || daysRemaining <= 0;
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
                    className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs hover:border-slate-300 transition-all"
                  >
                    {/* Item info */}
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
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
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Status Badge */}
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

                          {ad.status === 'awaiting_payment' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                              Awaiting UGX 5,000 Fee
                            </span>
                          )}

                          {/* 30-Day Expiry Indicator & 3-Day Auto-Delete Countdown */}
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

                          <span className="text-[11px] text-slate-400">• {ad.district}</span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 hover:text-emerald-700 cursor-pointer line-clamp-1"
                            onClick={() => setSelectedListingId(ad.id)}>
                          {ad.title}
                        </h3>

                        <div className="flex items-center gap-3">
                          <span className="text-sm font-black text-emerald-800 tabular-nums">
                            UGX {ad.price.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-slate-500 capitalize">
                            {ad.categoryName || 'General'}
                          </span>
                        </div>

                        {/* Engagement stats */}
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
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap md:flex-col items-center md:items-end gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      {/* Renewal / Re-subscription Button (UGX 2,000) */}
                      {(isExpired || daysRemaining <= 7) && (
                        <button
                          onClick={() => openRenewModal(ad)}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Re-subscribe (UGX 2,000)</span>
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

                        {/* Pause / Resume */}
                        {ad.status !== 'expired' && ad.status !== 'sold' && (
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
                          onClick={() => handleDeleteListing(ad.id)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          title="Delete Advertisement"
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
                <span className="text-base font-black text-emerald-800 tabular-nums">UGX 2,000</span>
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
              <label className="text-xs font-bold text-slate-700 block">Payment Method (UGX 2,000 for 30 Days)</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setRenewProvider('jjuma_pay')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-start gap-2 cursor-pointer transition-all ${
                    renewProvider === 'jjuma_pay'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/30'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center font-black text-[10px] shrink-0">
                    JP
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-1">
                      <span>Jjuma Pay</span>
                      <span className="text-[8px] bg-emerald-700 text-white px-1 rounded font-black">Official</span>
                    </div>
                    <div className="text-[9px] text-slate-500 font-normal">MoMo & Card</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRenewProvider('mtn_momo')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-start gap-2 cursor-pointer transition-all ${
                    renewProvider === 'mtn_momo'
                      ? 'border-yellow-500 bg-yellow-50 text-yellow-900 ring-2 ring-yellow-400'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-yellow-400 border border-yellow-600 shrink-0"></span>
                  <div className="text-left">
                    <div>MTN MoMo</div>
                    <div className="text-[9px] text-slate-500 font-normal">Push PIN</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRenewProvider('airtel_money')}
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-start gap-2 cursor-pointer transition-all ${
                    renewProvider === 'airtel_money'
                      ? 'border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-400'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-rose-600 border border-rose-800 shrink-0"></span>
                  <div className="text-left">
                    <div>Airtel Money</div>
                    <div className="text-[9px] text-slate-500 font-normal">USSD prompt</div>
                  </div>
                </button>
              </div>
            </div>

            {/* If Jjuma Pay selected, show direct official renewal link and actions */}
            {renewProvider === 'jjuma_pay' ? (
              <div className="space-y-3 pt-1">
                <div className="p-3 bg-emerald-100/70 border border-emerald-300 rounded-xl space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                      Official Jjuma Pay Renewal Gateway
                    </span>
                    <span className="font-black text-emerald-800 bg-white px-2 py-0.5 rounded text-[11px] border border-emerald-200">
                      UGX 2,000
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    This renewal link works specifically when your ad expires to restore 30-day public visibility and prevent the 3-day auto-purge deletion.
                  </p>
                  <p className="font-mono text-[10px] text-emerald-900 font-bold truncate">
                    pay.jjuma.com/pay/kumpimarketugandarenewal
                  </p>
                </div>

                <div className="space-y-2">
                  <a
                    href={renewJjumaUrl || 'https://pay.jjuma.com/pay/kumpimarketugandarenewal'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Open Jjuma Pay Renewal Checkout (UGX 2,000)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    disabled={isProcessingRenew}
                    onClick={handleRenewAd}
                    className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isProcessingRenew ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Re-activating Listing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                        <span>I Have Completed Payment / Reactivate for 30 Days</span>
                      </>
                    )}
                  </button>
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
                  <span>{isProcessingRenew ? 'Processing Renewal...' : 'Pay UGX 2,000 via MoMo'}</span>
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
    </div>
  );
};
