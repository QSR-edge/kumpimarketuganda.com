import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, Conversation, WantedRequest } from '../types';
import { api } from '../lib/api';
import { ListingCard } from './ListingCard';
import { ProtectedKycImage } from './ProtectedKycImage';
import {
  Heart,
  Bookmark,
  Bell,
  MessageCircle,
  Search,
  Trash2,
  ExternalLink,
  Send,
  Lock
} from 'lucide-react';
import { RestrictionAppealBanner } from './RestrictionAppealBanner';

export const BuyerDashboard: React.FC = () => {
  const {
    currentUser,
    favorites,
    savedSearches,
    removeSavedSearch,
    setSearchState,
    setCurrentView,
    addToast
  } = useApp();

  const [favListings, setFavListings] = useState<Advertisement[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [myWanted, setMyWanted] = useState<WantedRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'favorites' | 'saved_searches' | 'my_wanted' | 'messages'>('favorites');
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [selectedConv?.id, selectedConv?.messages?.length]);

  useEffect(() => {
    // Load favorites
    if (favorites.length > 0) {
      api.getListings()
        .then((all) => {
          setFavListings(all.filter(a => favorites.includes(a.id)));
        })
        .catch(() => {});
    } else {
      setFavListings([]);
    }

    if (currentUser) {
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
      setConversations([]);
      setSelectedConv(null);
      setMyWanted([]);
    }
  }, [currentUser, favorites]);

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
    <div className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6 w-full min-w-0">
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
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{currentUser ? (currentUser.businessName || currentUser.name) : 'Buyer Portal'}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage saved listings, search alert notifications, and direct seller inquiries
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

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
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
          <span>Seller Chats ({conversations.length})</span>
        </button>
      </div>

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
              Seller Inquiries
            </span>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">No messages sent yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedConv(c)}
                  className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${
                    selectedConv?.id === c.id ? 'bg-white shadow-sm border border-slate-200 font-semibold' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-900 truncate">{c.sellerName}</span>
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
                  <h3 className="text-sm font-bold text-slate-900">Seller: {selectedConv.sellerName}</h3>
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
                      placeholder="Type your reply to the seller..."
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
    </div>
  );
};
