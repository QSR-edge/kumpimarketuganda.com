import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, Conversation, WantedRequest } from '../types';
import { api, normalizeImageUrl, getAlternateImageUrl } from '../lib/api';
import { ListingCard } from './ListingCard';
import { ProtectedKycImage } from './ProtectedKycImage';
import { MySubscriptionPanel } from './MySubscriptionPanel';
import {
  Heart,
  Bookmark,
  Bell,
  MessageCircle,
  Search,
  Trash2,
  ExternalLink,
  Send,
  Lock,
  Package,
  PlusCircle,
  Edit3,
  RefreshCw,
  RotateCw,
  ShoppingBag,
  Clock
} from 'lucide-react';
import { RestrictionAppealBanner } from './RestrictionAppealBanner';

type BuyerDashboardTab = 'manage_products' | 'favorites' | 'price_alerts' | 'saved_searches' | 'my_wanted' | 'messages';

const buyerDashboardPaths: Record<BuyerDashboardTab, string> = {
  manage_products: '/buyer-dashboard/products',
  favorites: '/buyer-dashboard/favorites',
  price_alerts: '/buyer-dashboard/price-alerts',
  saved_searches: '/buyer-dashboard/saved-searches',
  my_wanted: '/buyer-dashboard/wanted',
  messages: '/buyer-dashboard/messages'
};

const resolveBuyerDashboardRoute = (pathname: string): { tab: BuyerDashboardTab; conversationId: string } => {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/buyer-dashboard';
  const match = normalizedPath.match(/^\/buyer-dashboard\/messages\/([^/]+)$/i);
  if (match) return { tab: 'messages', conversationId: decodeURIComponent(match[1]) };
  const routes: Record<string, BuyerDashboardTab> = {
    '/buyer-dashboard': 'manage_products',
    '/buyer-dashboard/products': 'manage_products',
    '/buyer-dashboard/favorites': 'favorites',
    '/buyer-dashboard/price-alerts': 'price_alerts',
    '/buyer-dashboard/saved-searches': 'saved_searches',
    '/buyer-dashboard/wanted': 'my_wanted',
    '/buyer-dashboard/messages': 'messages'
  };
  return { tab: routes[normalizedPath.toLowerCase()] || 'manage_products', conversationId: '' };
};

export const BuyerDashboard: React.FC = () => {
  const {
    currentUser,
    favorites,
    savedSearches,
    removeSavedSearch,
    savedPriceAlerts,
    removePriceAlert,
    checkPriceAlerts,
    setSearchState,
    setCurrentView,
    addToast,
    userSubscription,
    refreshUserSubscription,
    openUploadFlow,
    openSubscriptionCheckout,
    setEditingListing,
    setReplacingListing,
    setIsPostingAd,
    setSelectedListingId,
    refreshDataCounter,
    triggerDataRefresh
  } = useApp();

  const [favListings, setFavListings] = useState<Advertisement[]>([]);
  const [myProducts, setMyProducts] = useState<Advertisement[]>([]);
  const [loadingMyProducts, setLoadingMyProducts] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Advertisement | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);
  const [repostingId, setRepostingId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [myWanted, setMyWanted] = useState<WantedRequest[]>([]);
  const [activeTab, setActiveTabState] = useState<BuyerDashboardTab>(() =>
    typeof window !== 'undefined' ? resolveBuyerDashboardRoute(window.location.pathname).tab : 'manage_products'
  );
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const setActiveTab = (tab: BuyerDashboardTab) => {
    setActiveTabState(tab);
    if (tab !== 'messages') setSelectedConv(null);
    const path = buyerDashboardPaths[tab];
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({ ...(window.history.state || {}), kmuBuyerDashboard: true }, '', path);
    }
  };
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncBuyerRoute = () => {
      const route = resolveBuyerDashboardRoute(window.location.pathname);
      setActiveTabState(route.tab);
      if (!route.conversationId) {
        setSelectedConv(null);
        return;
      }
      if (!currentUser) {
        setSelectedConv(null);
        return;
      }
      void api.getConversationById(route.conversationId, currentUser)
        .then(item => setSelectedConv(item || null))
        .catch(() => addToast('Unable to open this conversation.', 'error'));
    };
    syncBuyerRoute();
    window.addEventListener('popstate', syncBuyerRoute);
    return () => window.removeEventListener('popstate', syncBuyerRoute);
  }, [currentUser?.id]);

  const openBuyerConversation = (conversation: Conversation) => {
    setSelectedConv(conversation);
    const path = `/buyer-dashboard/messages/${encodeURIComponent(conversation.id)}`;
    if (window.location.pathname !== path) {
      window.history.pushState({ ...(window.history.state || {}), kmuBuyerDashboard: true }, '', path);
    }
  };

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [selectedConv?.id, selectedConv?.messages?.length]);

  const loadMyProducts = async () => {
    if (!currentUser?.id) {
      setMyProducts([]);
      return;
    }
    setLoadingMyProducts(true);
    try {
      const list = await api.getListings({ sellerId: currentUser.id }, currentUser, true);
      setMyProducts((list || []).filter((item) => item.sellerId === currentUser.id));
    } catch {
      // ignore error
    } finally {
      setLoadingMyProducts(false);
    }
  };

  useEffect(() => {
    // Load favorites
    if (favorites.length > 0 || savedPriceAlerts.length > 0) {
      api.getListings()
        .then((all) => {
          setFavListings(all.filter(a => favorites.includes(a.id)));
          checkPriceAlerts(all);
        })
        .catch(() => {
          if (favorites.length === 0) setFavListings([]);
        });
    } else {
      setFavListings([]);
    }

    if (currentUser) {
      void loadMyProducts();
      api.getConversations(currentUser)
        .then((convs) => {
          setConversations(convs);
          if (convs.length > 0 && !selectedConv) setSelectedConv(convs[0]);
        })
        .catch(() => {});

      api.getWantedRequests()
        .then((w) => setMyWanted(w.filter(r => r.buyerId === currentUser.id)))
        .catch(() => {});
    } else {
      setMyProducts([]);
      setConversations([]);
      setSelectedConv(null);
      setMyWanted([]);
    }
  }, [currentUser, favorites, savedPriceAlerts, refreshDataCounter]);

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete || !currentUser || isDeletingProduct) return;
    setIsDeletingProduct(true);
    try {
      await api.deleteListing(productToDelete.id, currentUser);
      addToast(`Deleted "${productToDelete.title}". Your listing slot is now free.`, 'success');
      setProductToDelete(null);
      await refreshUserSubscription();
      await loadMyProducts();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete product.', 'error');
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleRepostProductFree = async (ad: Advertisement) => {
    if (!currentUser || repostingId) return;
    setRepostingId(ad.id);
    try {
      await api.repostSubscriptionListing(ad.id, currentUser);
      addToast(`"${ad.title}" reposted for free under your active subscription!`, 'success');
      await refreshUserSubscription();
      await loadMyProducts();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Unable to repost product right now.', 'error');
    } finally {
      setRepostingId(null);
    }
  };

  useEffect(() => {
    if (!currentUser?.id || activeTab !== 'messages') return;
    let cancelled = false;

    const pollSelected = async () => {
      if (cancelled || document.visibilityState !== 'visible' || !selectedConv?.id) return;
      const latest = await api.getConversationById(selectedConv.id, currentUser);
      if (!cancelled && latest) {
        setSelectedConv((prev) => {
          if (!prev || prev.id !== latest.id) return prev;
          const map = new Map<string, typeof latest.messages[number]>();
          for (const m of prev.messages || []) map.set(m.id, m);
          for (const m of latest.messages || []) map.set(m.id, m);
          const merged = Array.from(map.values()).sort(
            (a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0)
          );
          if (merged.length === prev.messages.length && prev.updatedAt === latest.updatedAt) return prev;
          return { ...latest, messages: merged };
        });
      }
    };

    const pollList = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const list = await api.getConversations(currentUser);
        if (!cancelled && Array.isArray(list)) setConversations(list);
      } catch {}
    };

    const t1 = window.setInterval(() => { void pollSelected(); }, 2000);
    const t2 = window.setInterval(() => { void pollList(); }, 6000);
    return () => {
      cancelled = true;
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [currentUser?.id, activeTab, selectedConv?.id]);

  const handleRunSavedSearch = (s: typeof savedSearches[0]) => {
    setSearchState(prev => ({
      ...prev,
      query: s.query,
      category: s.category,
      district: s.district
    }));
    setCurrentView('search');
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = replyText.trim();
    if (!selectedConv || !cleanText || !currentUser) return;
    if (currentUser.role !== 'admin' && (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')) {
      addToast('Your account is currently restricted and cannot send messages.', 'error');
      return;
    }
    if (currentUser.role !== 'admin' && currentUser.permissions?.canMessage === false) {
      addToast('Messaging permission has been restricted on your account.', 'error');
      return;
    }
    const targetId = selectedConv.id;
    const snap = selectedConv;
    const clientMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      id: clientMsgId,
      senderId: currentUser.id,
      senderName: currentUser.businessName || currentUser.name || 'You',
      text: cleanText,
      timestamp: new Date().toISOString()
    };

    setReplyText('');
    setSelectedConv((prev) =>
      prev && prev.id === targetId
        ? { ...prev, updatedAt: optimisticMsg.timestamp, messages: [...(prev.messages || []), optimisticMsg] }
        : prev
    );
    setConversations((prev) => {
      const target = prev.find((c) => c.id === targetId) || snap;
      return [{ ...target, updatedAt: optimisticMsg.timestamp, messages: [...(target.messages || []), optimisticMsg] }, ...prev.filter((c) => c.id !== targetId)];
    });

    setIsSending(true);
    try {
      const updated = await api.sendMessage(targetId, cleanText, currentUser, snap, clientMsgId);
      setSelectedConv((prev) => {
        if (!prev || prev.id !== updated.id) return prev;
        const map = new Map<string, typeof updated.messages[number]>();
        for (const m of prev.messages || []) map.set(m.id, m);
        for (const m of updated.messages || []) map.set(m.id, m);
        const merged = Array.from(map.values()).sort(
          (a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0)
        );
        return { ...updated, messages: merged };
      });
      setConversations((prev) => [updated, ...prev.filter((c) => c.id !== updated.id)]);
    } catch (err: any) {
      addToast(err.message || 'Failed to send message', 'error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6 w-full min-w-0">
      {/* Buyer Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white font-bold text-xl flex items-center justify-center shrink-0 overflow-hidden">
            <ProtectedKycImage
              src={currentUser?.avatarUrl}
              alt={currentUser?.name || 'Guest'}
              className="w-full h-full object-cover"
              fallback={<span>{currentUser ? currentUser.name.charAt(0) : 'G'}</span>}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {currentUser ? (currentUser.businessName || currentUser.name) : 'Account Portal'}
              </h1>
              {currentUser && (
                <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold uppercase border ${
                  currentUser.accountType === 'business'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}>
                  {currentUser.accountType === 'business' ? 'Business Account' : 'Regular Account'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage your subscription, products, saved advertisements, search alerts, and marketplace chats
            </p>
          </div>
        </div>

        <button
          onClick={() => setCurrentView('search')}
          className="px-4 py-2.5 min-h-[42px] w-full sm:w-auto justify-center bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>Browse Marketplace</span>
        </button>
      </div>

      <RestrictionAppealBanner />

      {/* My Subscription Section */}
      <MySubscriptionPanel
        onManageProductsClick={() => setActiveTab('manage_products')}
      />

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('manage_products')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'manage_products' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Manage My Products ({myProducts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('favorites')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'favorites' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>Saved Advertisements ({favListings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('price_alerts')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'price_alerts' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Price Alerts ({savedPriceAlerts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('saved_searches')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'saved_searches' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>Saved Searches ({savedSearches.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('my_wanted')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'my_wanted' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>My Wanted Leads ({myWanted.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('messages')}
          className={`px-3.5 py-2 min-h-[40px] whitespace-nowrap shrink-0 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'messages' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>Messages ({conversations.length})</span>
        </button>
      </div>

      {/* TAB 0: MANAGE MY PRODUCTS */}
      {activeTab === 'manage_products' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">Manage My Products</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {userSubscription?.isActive
                  ? `${userSubscription.availableSlots} of ${userSubscription.maxSlots} active slots available • Edit, replace, delete, and repost free while active.`
                  : 'Upload, edit, replace, delete, or repost your marketplace products.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {userSubscription?.isExpired && userSubscription.subscription && (
                <button
                  type="button"
                  onClick={() => openSubscriptionCheckout(userSubscription.subscription!.packageId, 'renewal')}
                  className="px-3.5 py-2 min-h-[38px] bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Renew Subscription</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  void openUploadFlow();
                }}
                className="px-4 py-2 min-h-[38px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Upload Product</span>
              </button>
            </div>
          </div>

          {loadingMyProducts ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              Loading your products...
            </div>
          ) : myProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <div>
                <h3 className="text-base font-bold text-slate-900">No products uploaded yet</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Tap Upload Product to publish under your package slots or pick an eligible package plan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void openUploadFlow();
                }}
                className="px-4 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Upload Your First Product</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {myProducts.map((ad) => {
                const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : 0;
                const isExpired = ad.status === 'expired' || (expMs > 0 && expMs <= Date.now());
                const canUseSubActions = Boolean(userSubscription?.isActive);
                const canRepostFree = Boolean(
                  canUseSubActions &&
                    (userSubscription?.availableSlots ?? 0) > 0 &&
                    (isExpired || ad.status === 'paused' || ad.status === 'sold')
                );

                return (
                  <div
                    key={ad.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
                  >
                    <div
                      onClick={() => setSelectedListingId(ad.id)}
                      className="flex items-start gap-3.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {ad.images && ad.images.length > 0 ? (
                          <img
                            src={normalizeImageUrl(ad.images[0])}
                            alt={ad.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              const t = e.target as HTMLImageElement;
                              if (!t.dataset.altTried) {
                                const alt = getAlternateImageUrl(t.src);
                                if (alt && alt !== t.src) {
                                  t.dataset.altTried = '1';
                                  t.src = alt;
                                  return;
                                }
                              }
                              t.style.display = 'none';
                            }}
                          />
                        ) : (
                          <ShoppingBag className="w-6 h-6 text-slate-300" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isExpired
                                ? 'bg-rose-100 text-rose-800'
                                : ad.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isExpired ? 'Expired' : ad.status.replace('_', ' ')}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {ad.categoryName || 'General'} · {ad.district}
                          </span>
                          {ad.expiresAt && !isExpired && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                              <Clock className="w-3 h-3" />
                              Expires {new Date(ad.expiresAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 truncate">{ad.title}</h4>
                        <p className="text-xs font-black text-emerald-700 tabular-nums">
                          {ad.price > 0 ? `UGX ${Number(ad.price).toLocaleString()}` : 'Contact for Price'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedListingId(ad.id)}
                        className="px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>

                      {canUseSubActions && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingListing(ad);
                              setIsPostingAd(true);
                            }}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit Free</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setReplacingListing(ad);
                              setIsPostingAd(true);
                            }}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            title="Replace this product in the same active slot for free"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Replace</span>
                          </button>
                        </>
                      )}

                      {canRepostFree && (
                        <button
                          type="button"
                          disabled={repostingId === ad.id}
                          onClick={() => {
                            void handleRepostProductFree(ad);
                          }}
                          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCw className={`w-3.5 h-3.5 ${repostingId === ad.id ? 'animate-spin' : ''}`} />
                          <span>{repostingId === ad.id ? 'Reposting...' : 'Repost Free'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setProductToDelete(ad)}
                        className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                        title="Delete product and immediately free listing slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: FAVORITES */}
      {activeTab === 'favorites' && (
        <div>
          {favListings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
              <Heart className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">No saved advertisements</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Click the heart icon on any listing card to save it for easy access later.
              </p>
              <button
                onClick={() => setCurrentView('search')}
                className="px-4 py-2.5 min-h-[40px] bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Find Listings
              </button>
            </div>
          ) : (
            <div className="listing-grid">
              {favListings.map((ad) => (
                <ListingCard key={ad.id} listing={ad} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PRICE DROP ALERTS */}
      {activeTab === 'price_alerts' && (
        <div className="space-y-3 max-w-2xl">
          {savedPriceAlerts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
              <Bell className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">No price alerts yet</h3>
              <p className="text-xs text-slate-500 mt-1">Open a priced listing and tap the bell icon to watch for a price drop.</p>
            </div>
          ) : savedPriceAlerts.map((alert) => (
            <div key={alert.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">{alert.listingTitle}</h4>
                <p className="text-xs text-slate-500 mt-0.5">Last checked price: UGX {Number(alert.lastSeenPrice).toLocaleString()}</p>
                <p className="text-[10px] text-slate-400 mt-1">Price changes are checked when listings refresh while you use Kumpi.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => setSelectedListingId(alert.listingId)} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">Open listing</button>
                <button type="button" onClick={() => removePriceAlert(alert.listingId)} aria-label="Remove price alert" className="p-2 rounded-lg text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: SAVED SEARCHES */}
      {activeTab === 'saved_searches' && (
        <div className="space-y-3 max-w-2xl">
          {savedSearches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
              <Bookmark className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">No saved search alerts</h3>
              <p className="text-xs text-slate-500 mt-1">
                Save any search from the Browse page to get automatic alerts when new matching ads appear.
              </p>
            </div>
          ) : (
            savedSearches.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate">{s.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    District: {s.district === 'all' ? 'All Uganda' : s.district} {s.category ? `· Category: ${s.category}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleRunSavedSearch(s)}
                    className="px-3.5 py-2 min-h-[38px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Run Search</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => removeSavedSearch(s.id)}
                    className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: MY WANTED REQUESTS */}
      {activeTab === 'my_wanted' && (
        <div className="space-y-3 max-w-3xl">
          {myWanted.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center">
              <Bell className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900">No wanted requests posted</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Looking for something specific? Post a Buyer Wanted Request and let suppliers reach out to you.
              </p>
              <button
                onClick={() => setCurrentView('wanted')}
                className="px-4 py-2.5 min-h-[40px] bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Go to Wanted Section
              </button>
            </div>
          ) : (
            myWanted.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700">{r.categoryName} · {r.district}</span>
                  <span className="text-[10px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                    {r.status}
                  </span>
                </div>
                <h4 className="text-base font-bold text-slate-900">{r.title}</h4>
                <p className="text-xs text-slate-600">{r.description}</p>
                {r.budgetUgx && (
                  <p className="text-xs font-extrabold text-slate-900 tabular-nums">
                    Budget: UGX {r.budgetUgx.toLocaleString()}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: MESSAGES */}
      {activeTab === 'messages' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 md:grid-cols-12 min-h-[420px]">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/50 p-3 space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 block">
              Conversations
            </span>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">No messages sent yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => openBuyerConversation(c)}
                  className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                    selectedConv?.id === c.id ? 'bg-white shadow-sm border border-slate-200 font-semibold' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {c.buyerId === currentUser?.id ? c.sellerName : c.buyerName}
                    </span>
                    <span className="text-[10px] text-slate-400">{new Date(c.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 truncate mt-0.5">{c.listingTitle}</p>
                  <p className="text-xs text-slate-500 truncate mt-1">
                    {c.messages[c.messages.length - 1]?.text || 'No message'}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="md:col-span-8 flex flex-col justify-between p-4 sm:p-6">
            {selectedConv ? (
              <>
                <div className="pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">
                    Chat with: {selectedConv.buyerId === currentUser?.id ? selectedConv.sellerName : selectedConv.buyerName}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    Listing: {selectedConv.listingTitle}
                  </p>
                </div>

                <div ref={chatScrollRef} className="my-4 space-y-3 overflow-y-auto max-h-72">
                  {selectedConv.messages.map((m) => {
                    const isMe = m.senderId === currentUser?.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-md p-3 rounded-2xl text-xs ${
                          isMe ? 'bg-emerald-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'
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

                {currentUser &&
                currentUser.role !== 'admin' &&
                (currentUser.accountStatus === 'banned' ||
                  currentUser.accountStatus === 'suspended' ||
                  currentUser.permissions?.canMessage === false) ? (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center gap-2 font-semibold">
                    <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Messaging is restricted on your account. Use the restriction banner above to submit an appeal.</span>
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} className="flex gap-2 pt-3 border-t border-slate-100">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Type your message..."
                      className="flex-1 min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim()}
                      className="px-4 sm:px-5 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSending ? 'Sending' : 'Send'}</span>
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="p-12 text-center text-xs text-slate-400">
                Select a conversation on the left to see messages.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-rose-200 space-y-4 text-slate-800 max-h-[88dvh] overflow-y-auto my-auto">
            <div className="flex items-center gap-2.5 text-rose-600 font-bold text-sm">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600" />
              </div>
              <span>Delete Product</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Delete <strong>"{productToDelete.title}"</strong> permanently? Your package slot will be freed immediately so you can upload or repost another item.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                disabled={isDeletingProduct}
                className="px-4 py-2 min-h-[38px] rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                disabled={isDeletingProduct}
                className="px-4 py-2 min-h-[38px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingProduct ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
