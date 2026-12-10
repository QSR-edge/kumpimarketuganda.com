import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PaymentTransaction, Conversation } from '../types';
import { api, getAlternateImageUrl, normalizeImageUrl } from '../lib/api';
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
  Lock
} from 'lucide-react';
import { RestrictionAppealBanner } from './RestrictionAppealBanner';

export const SellerDashboard: React.FC = () => {
  const {
    currentUser,
    setSelectedListingId,
    setIsPostingAd,
    openUploadFlow,
    addToast,
    refreshDataCounter,
    triggerDataRefresh,
    settings
  } = useApp();

  const renewalFeeUgx = settings?.renewalFeeUgx ?? 2000;

  const [listings, setListings] = useState<Advertisement[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeTab, setActiveTab] = useState<'listings' | 'analytics' | 'inquiries' | 'receipts'>('listings');
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentTransaction | null>(null);

  // Re-subscription / Renewal State
  const [renewingAd, setRenewingAd] = useState<Advertisement | null>(null);
  const [renewProvider, setRenewProvider] = useState<'mtn_momo' | 'airtel_money'>('mtn_momo');
  const [renewPhone, setRenewPhone] = useState<string>('');
  const [isProcessingRenew, setIsProcessingRenew] = useState<boolean>(false);

  const loadSellerData = async () => {
    if (!currentUser) return;
    try {
      const [allListings, allPayments, allConvs] = await Promise.all([
        api.getListings({ sellerId: currentUser.id }, currentUser),
        api.getPayments({}, currentUser),
        api.getConversations(currentUser)
      ]);
      setListings(allListings);
      setPayments(allPayments);
      setConversations(allConvs);
      if (allConvs.length > 0 && !selectedConversation) {
        setSelectedConversation(allConvs[0]);
      }
    } catch (e) {
      // Silent error handling
    }
  };

  useEffect(() => {
    loadSellerData();
  }, [currentUser, refreshDataCounter]);

  // Aggregate metrics
  const totalViews = listings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
  const totalPhoneClicks = listings.reduce((sum, l) => sum + (l.phoneClicksCount || 0), 0);
  const totalWhatsAppClicks = listings.reduce((sum, l) => sum + (l.whatsappClicksCount || 0), 0);
  const totalInquiries = listings.reduce((sum, l) => sum + (l.inquiriesCount || 0), 0);
  const activeCount = listings.filter(l => l.status === 'active').length;

  const isAccountSuspendedOrBanned = Boolean(
    currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')
  );
  const canPostAds = Boolean(
    !currentUser ||
      currentUser.role === 'admin' ||
      (!isAccountSuspendedOrBanned && currentUser.permissions?.canPostAds !== false)
  );
  const canMessage = Boolean(
    !currentUser ||
      currentUser.role === 'admin' ||
      (!isAccountSuspendedOrBanned && currentUser.permissions?.canMessage !== false)
  );

  const handleAction = async (listingId: string, action: string) => {
    if (!canPostAds) {
      addToast('Listing actions are restricted on your account.', 'error');
      return;
    }
    try {
      await api.performListingAction(listingId, action, undefined, currentUser || undefined);
      addToast(`Listing status updated: ${action}`, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Action failed', 'error');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversation || !replyText.trim() || !currentUser) return;
    if (!canMessage) {
      addToast('Messaging is restricted on your account.', 'error');
      return;
    }

    setIsSendingReply(true);
    try {
      const updated = await api.sendMessage(selectedConversation.id, replyText.trim(), currentUser);
      setSelectedConversation(updated);
      setReplyText('');
      addToast('Reply sent to buyer!', 'success');
      loadSellerData();
    } catch (err: any) {
      addToast(err.message || 'Failed to send reply', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleRenewAd = async () => {
    if (!renewingAd || !currentUser) return;
    if (!canPostAds) {
      addToast('Renewing or posting advertisements is restricted on your account.', 'error');
      return;
    }
    if (!renewPhone.trim()) {
      addToast('Please enter your Mobile Money phone number', 'error');
      return;
    }
    setIsProcessingRenew(true);
    try {
      const res = await api.renewListing(
        {
          listingId: renewingAd.id,
          provider: renewProvider,
          accountOrPhone: renewPhone.trim()
        },
        currentUser
      );
      // Verify/confirm payment immediately
      const verifyRes = await api.verifyPayment(res.transaction.id, true, currentUser);
      if (verifyRes.success) {
        addToast('Ad re-subscribed successfully! Visible again for the next 30 days.', 'success');
        setRenewingAd(null);
        loadSellerData();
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

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      <RestrictionAppealBanner />

      {/* Seller Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-600 text-white font-black text-xl sm:text-2xl flex items-center justify-center shadow-md shrink-0">
            {currentUser?.name.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{currentUser?.name}</h1>
              {currentUser?.isVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <UserCheck className="w-3 h-3" />
                  Verified Advertiser
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentUser?.businessName ? `${currentUser.businessName} · ` : ''}District: {currentUser?.district} · Phone: {currentUser?.phone}
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            void openUploadFlow();
          }}
          className={`px-5 py-2.5 min-h-[42px] w-full md:w-auto justify-center rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 shrink-0 cursor-pointer ${
            canPostAds
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-slate-200 text-slate-600 border border-slate-300'
          }`}
        >
          {canPostAds ? <PlusCircle className="w-4 h-4" /> : <Lock className="w-4 h-4 text-rose-500" />}
          <span>{canPostAds ? 'Post New Advertisement' : 'Posting Restricted'}</span>
        </button>
      </div>

      {/* KPI Performance Strip (Tabular Numerals) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Ads</span>
          <span className="text-2xl font-black text-slate-900 tabular-nums mt-1 block">{activeCount}</span>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Ad Views</span>
          <span className="text-2xl font-black text-slate-900 tabular-nums mt-1 block">{totalViews}</span>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Phone Clicks</span>
          <span className="text-2xl font-black text-emerald-700 tabular-nums mt-1 block">{totalPhoneClicks}</span>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">WhatsApp Clicks</span>
          <span className="text-2xl font-black text-emerald-600 tabular-nums mt-1 block">{totalWhatsAppClicks}</span>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-sm col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Inquiries</span>
          <span className="text-2xl font-black text-blue-600 tabular-nums mt-1 block">{totalInquiries}</span>
        </div>
      </div>

      {/* Nav Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('listings')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeTab === 'listings' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          My Advertisements ({listings.length})
        </button>
        <button
          onClick={() => setActiveTab('inquiries')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'inquiries' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Direct Messages</span>
          {conversations.length > 0 && (
            <span className="px-1.5 py-0.2 bg-emerald-600 text-white rounded-full text-[10px]">
              {conversations.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('receipts')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeTab === 'receipts' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Payment Receipts ({payments.length})
        </button>
      </div>

      {/* TAB 1: LISTINGS MANAGEMENT */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">No advertisements yet</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Publish your first listing to reach thousands of buyers across Uganda.
              </p>
              <button
                onClick={() => {
                  void openUploadFlow();
                }}
                className={`px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                  canPostAds ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600 border border-slate-300'
                }`}
              >
                {canPostAds ? 'Post an Ad' : 'Posting Restricted'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {listings.map((ad) => {
                const isExpired = ad.status === 'expired' || (ad.expiresAt && new Date(ad.expiresAt).getTime() < Date.now());
                const daysRemaining = ad.expiresAt ? Math.max(0, Math.ceil((new Date(ad.expiresAt).getTime() - Date.now()) / 86400000)) : 0;

                return (
                  <div
                    key={ad.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isExpired ? 'border-rose-200 bg-rose-50/20' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex gap-4 items-start">
                      <div className="w-24 aspect-[4/3] rounded-lg bg-slate-50 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                        {ad.images && ad.images.length > 0 ? (
                          <img
                            src={normalizeImageUrl(ad.images[0])}
                            alt={ad.title || ''}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              if (!target.dataset.altTried) {
                                const alt = getAlternateImageUrl(target.src);
                                if (alt && alt !== target.src) {
                                  target.dataset.altTried = '1';
                                  target.src = alt;
                                  return;
                                }
                              }
                              target.style.display = 'none';
                            }}
                          />
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isExpired ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                              Expired • Invisible to Buyers
                            </span>
                          ) : (
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              ad.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                              ad.status === 'awaiting_payment' ? 'bg-amber-100 text-amber-800' :
                              ad.status === 'sold' ? 'bg-slate-200 text-slate-800' :
                              ad.status === 'paused' ? 'bg-blue-100 text-blue-800' :
                              'bg-rose-100 text-rose-800'
                            }`}>
                              {ad.status.replace('_', ' ')}
                            </span>
                          )}

                          {ad.packageId === 'featured' && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-amber-400 text-amber-950 rounded">
                              Featured
                            </span>
                          )}

                          <span className="text-xs text-slate-400 font-medium">
                            {isExpired ? (
                              <span className="text-rose-600 font-semibold">Expired on {new Date(ad.expiresAt).toLocaleDateString()}</span>
                            ) : (
                              <span>Expires in {daysRemaining} days (30 days total)</span>
                            )}
                          </span>
                        </div>

                        <h3
                          onClick={() => setSelectedListingId(ad.id)}
                          className="text-base font-bold text-slate-900 hover:text-emerald-700 cursor-pointer transition-colors"
                        >
                          {ad.title}
                        </h3>

                        <div className="flex items-center gap-3 text-xs text-slate-600 font-medium flex-wrap">
                          <span className="font-extrabold text-slate-900 tabular-nums">
                            UGX {ad.price.toLocaleString()}
                          </span>
                          <span>·</span>
                          <span>{ad.district}</span>
                          <span>·</span>
                          <span className="text-slate-400">{ad.viewsCount} views</span>
                          <span>·</span>
                          <span className="text-emerald-700">{ad.phoneClicksCount + ad.whatsappClicksCount} direct clicks</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 flex-wrap">
                      <button
                        onClick={() => setSelectedListingId(ad.id)}
                        className="px-3 py-2 min-h-[38px] border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        View Ad
                      </button>

                      {/* Re-subscribe Button if Expired or about to expire */}
                      {isExpired ? (
                        <button
                          onClick={() => {
                            setRenewingAd(ad);
                            setRenewPhone(currentUser?.phone || currentUser?.whatsapp || ad.sellerPhone || '');
                          }}
                          className="px-3.5 py-2 min-h-[38px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>Re-subscribe (UGX {renewalFeeUgx.toLocaleString()} / 30 Days)</span>
                        </button>
                      ) : (
                        ad.status === 'active' && daysRemaining <= 7 && (
                          <button
                            onClick={() => {
                              setRenewingAd(ad);
                              setRenewPhone(currentUser?.phone || currentUser?.whatsapp || ad.sellerPhone || '');
                            }}
                            className="px-3 py-2 min-h-[38px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            title="Renew visibility for another 30 days"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Renew (UGX {renewalFeeUgx.toLocaleString()})</span>
                          </button>
                        )
                      )}

                      {!isExpired && ad.status === 'active' && (
                        <button
                          onClick={() => handleAction(ad.id, 'pause')}
                          className="px-3 py-2 min-h-[38px] border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>
                      )}

                      {!isExpired && ad.status === 'paused' && (
                        <button
                          onClick={() => handleAction(ad.id, 'resume')}
                          className="px-3 py-2 min-h-[38px] border border-emerald-200 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </button>
                      )}

                      {ad.status !== 'sold' && (
                        <button
                          onClick={() => handleAction(ad.id, 'mark_sold')}
                          className="px-3 py-2 min-h-[38px] border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Mark Sold</span>
                        </button>
                      )}

                      {ad.status === 'awaiting_payment' && (
                        <button
                          onClick={() => setIsPostingAd(true)}
                          className="px-3.5 py-2 min-h-[38px] bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-sm cursor-pointer"
                        >
                          Complete Payment
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INQUIRIES & DIRECT MESSAGING */}
      {activeTab === 'inquiries' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          {/* Conversation List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/50 p-3 space-y-1 overflow-y-auto max-h-[500px]">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 block">
              Recent Inquiries
            </span>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">No buyer inquiries yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedConversation(c)}
                  className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                    selectedConversation?.id === c.id ? 'bg-white shadow-sm border border-slate-200 font-semibold' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-900 truncate">{c.buyerName}</span>
                    <span className="text-[10px] text-slate-400">{new Date(c.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 truncate mt-0.5">{c.listingTitle}</p>
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {c.messages[c.messages.length - 1]?.text || 'No messages'}
                  </p>
                </button>
              ))
            )}
          </div>

          {/* Active Conversation View */}
          <div className="md:col-span-8 flex flex-col justify-between p-4 sm:p-6">
            {selectedConversation ? (
              <>
                <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Conversation with {selectedConversation.buyerName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Listing: <strong className="text-slate-800">{selectedConversation.listingTitle}</strong> (UGX {selectedConversation.listingPrice.toLocaleString()})
                    </p>
                  </div>
                </div>

                {/* Message Thread */}
                <div className="my-4 space-y-3 overflow-y-auto max-h-80 pr-2">
                  {selectedConversation.messages.map((m) => {
                    const isMe = m.senderId === currentUser?.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-md p-3 rounded-2xl text-xs ${
                          isMe ? 'bg-slate-900 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'
                        }`}>
                          <p>{m.text}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Reply input */}
                {!canMessage ? (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center gap-2 font-semibold">
                    <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Messaging is restricted on your account. Submit an appeal from the banner above.</span>
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} className="flex gap-2 pt-3 border-t border-slate-100">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Type your reply to the buyer..."
                      className="flex-1 min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={isSendingReply || !replyText.trim()}
                      className="px-4 sm:px-5 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="p-12 text-center text-xs text-slate-400">
                Select an inquiry on the left to view messages.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT RECEIPTS */}
      {activeTab === 'receipts' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Paid Listing Transactions & Downloadable Receipts
            </h3>
            <p className="text-xs text-slate-500">
              Tax-compliant records for all advertising fees paid on Kumpi Market Uganda.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Receipt #</th>
                  <th className="p-3.5">Listing Title</th>
                  <th className="p-3.5">Package</th>
                  <th className="p-3.5">Channel</th>
                  <th className="p-3.5 text-right">Fee (UGX)</th>
                  <th className="p-3.5 text-center">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3.5 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="p-3.5 font-mono font-bold text-slate-900">{p.receiptNumber}</td>
                    <td className="p-3.5 font-medium text-slate-800 max-w-xs truncate">{p.listingTitle}</td>
                    <td className="p-3.5 text-slate-600">{p.packageName}</td>
                    <td className="p-3.5 uppercase font-semibold text-slate-700">{p.provider}</td>
                    <td className="p-3.5 text-right font-extrabold text-slate-900 tabular-nums">
                      UGX {p.amountUgx.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => setSelectedReceipt(p)}
                        className="px-3 py-1.5 min-h-[34px] rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition-colors cursor-pointer"
                      >
                        View Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receipt View Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-[365px] w-full p-4 shadow-2xl border border-slate-200 space-y-3 my-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                <span className="font-extrabold text-slate-900">Official Payment Receipt</span>
              </div>
              <button onClick={() => setSelectedReceipt(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No:</span>
                <span className="font-mono font-bold text-slate-900">{selectedReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Reference:</span>
                <span className="font-mono text-slate-700">{selectedReceipt.reference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Listing:</span>
                <span className="font-bold text-slate-900 max-w-[200px] truncate text-right">{selectedReceipt.listingTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Advertiser:</span>
                <span className="font-semibold text-slate-800">{selectedReceipt.sellerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Channel:</span>
                <span className="uppercase font-semibold text-slate-800">{selectedReceipt.provider}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100">
                <span className="text-slate-500 font-bold">Total Amount Paid:</span>
                <span className="text-base font-black text-emerald-700 tabular-nums">UGX {selectedReceipt.amountUgx.toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RE-SUBSCRIBE / RENEWAL MODAL (UGX 2,000 for 30 Days) */}
      {renewingAd && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-[365px] w-full p-4 shadow-2xl border border-slate-200 relative text-slate-800 max-h-[76dvh] overflow-y-auto my-auto">
            <button
              onClick={() => setRenewingAd(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-1 mb-5">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2 font-black text-sm">
                UGX
              </div>
              <h3 className="text-lg font-bold text-slate-900">Re-subscribe Advertisement</h3>
              <p className="text-xs text-slate-500">
                Make your product visible again to buyers for another 30 days.
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 mb-4 text-xs space-y-1.5">
              <div className="font-bold text-slate-900 truncate">{renewingAd.title}</div>
              <div className="flex justify-between text-slate-500">
                <span>Re-subscription Fee:</span>
                <span className="font-bold text-emerald-700 text-sm">UGX {renewalFeeUgx.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Duration:</span>
                <span className="font-bold text-slate-800">30 Days Active Visibility</span>
              </div>
            </div>

            <div className="space-y-3 mb-5">
              <label className="block text-xs font-bold text-slate-800">
                Select Mobile Money Provider
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRenewProvider('mtn_momo')}
                  className={`p-3 min-h-[44px] rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                    renewProvider === 'mtn_momo'
                      ? 'border-amber-400 bg-amber-50 text-amber-950 ring-2 ring-amber-400/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  MTN MoMo
                </button>
                <button
                  type="button"
                  onClick={() => setRenewProvider('airtel_money')}
                  className={`p-3 min-h-[44px] rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                    renewProvider === 'airtel_money'
                      ? 'border-rose-400 bg-rose-50 text-rose-950 ring-2 ring-rose-400/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  Airtel Money
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mobile Money Phone Number
                </label>
                <input
                  type="tel"
                  value={renewPhone}
                  onChange={(e) => setRenewPhone(e.target.value)}
                  placeholder="e.g. 0772 123 456"
                  required
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRenewingAd(null)}
                className="px-4 py-2 min-h-[42px] text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRenewAd}
                disabled={isProcessingRenew}
                className="px-5 py-2 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                {isProcessingRenew ? `Processing UGX ${renewalFeeUgx.toLocaleString()}...` : `Pay UGX ${renewalFeeUgx.toLocaleString()} & Make Visible for 30 Days`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
