import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Conversation } from '../types';
import { ArrowLeft, MessageCircle, Send, UserRound, RefreshCw, Clock, LockKeyhole, Users } from 'lucide-react';

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const InboxView: React.FC = () => {
  const { currentUser, refreshDataCounter, addToast, setCurrentView } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [wantedCount, setWantedCount] = useState(0);
  const addToastRef = useRef(addToast);
  useEffect(() => { addToastRef.current = addToast; }, [addToast]);

  const loadConversations = useCallback(async () => {
    if (!currentUser) { setConversations([]); return; }
    setLoading(true);
    try {
      const items = await api.getConversations(currentUser);
      const sorted = [...items].sort((a,b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
      setConversations(sorted);
      try {
        const unread = sorted.filter(c => {
          const last = c.messages?.[c.messages.length - 1];
          return Boolean(last && last.senderId !== currentUser.id);
        }).length;
        localStorage.setItem('kmu_inbox_unread_count', String(unread));
        window.dispatchEvent(new Event('kmu-inbox-count'));
      } catch {}
    } catch { addToastRef.current('Unable to load messages. Please try again.', 'error'); }
    finally { setLoading(false); }
  }, [currentUser?.id, refreshDataCounter]);

  useEffect(() => { if (!selected) void loadConversations(); }, [selected, loadConversations]);

  useEffect(() => {
    let active = true;
    const loadWantedCount = async () => {
      try {
        const requests = await api.getWantedRequests({ district: 'all', categoryId: '' });
        if (active) setWantedCount(Array.isArray(requests) ? requests.length : 0);
      } catch { /* Keep the last known count if the network is unavailable. */ }
    };
    void loadWantedCount();
    const refresh = () => { void loadWantedCount(); };
    window.addEventListener('findit:wanted-updated', refresh);
    return () => { active = false; window.removeEventListener('findit:wanted-updated', refresh); };
  }, [refreshDataCounter]);

  const ordered = useMemo(() => [...conversations].sort((a,b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()), [conversations]);
  const counterpart = (c: Conversation) => c.buyerId === currentUser?.id ? c.sellerName : c.buyerName;
  const lastMessage = (c: Conversation) => c.messages?.[c.messages.length - 1];

  const openConversation = async (conversation: Conversation) => {
    if (!currentUser) return;
    setSelected(conversation);
    try { setSelected(await api.getConversationById(conversation.id, currentUser) || conversation); }
    catch { /* Keep the cached conversation visible immediately. */ }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!currentUser || !selected || !message || sending) return;
    if (currentUser.role !== 'admin' && currentUser.permissions?.canMessage === false) { addToast('Messaging is disabled for your account.', 'error'); return; }
    setSending(true);
    try {
      const updated = await api.sendMessage(selected.id, message, currentUser, selected);
      setSelected(updated);
      setConversations(prev => [updated, ...prev.filter(c => c.id !== updated.id)]);
      setDraft('');
    } catch (error: any) { addToast(error?.message || 'Message could not be sent.', 'error'); }
    finally { setSending(false); }
  };

  if (selected) return (
    <main className="h-[calc(100dvh-124px)] min-h-0 bg-[#f4f7f6] flex flex-col overflow-hidden">
      <header className="shrink-0 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3 shadow-sm">
        <button onClick={() => setSelected(null)} aria-label="Back to Inbox" className="rounded-full p-2.5 bg-slate-100 hover:bg-slate-200"><ArrowLeft size={19}/></button>
        <span className="h-10 w-10 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center"><UserRound/></span>
        <div className="min-w-0"><h1 className="font-extrabold text-slate-900 truncate">{counterpart(selected) || 'Conversation'}</h1><p className="text-xs text-slate-500 truncate">{selected.listingTitle || 'Private Kumpi chat'}</p></div>
        <span className="ml-auto flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-full"><LockKeyhole size={12}/> PRIVATE</span>
      </header>
      <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-3">
        {(selected.messages || []).map(m => <div key={m.id} className={m.senderId === currentUser?.id ? 'flex justify-end' : 'flex justify-start'}>
          <div className={`max-w-[84%] rounded-2xl px-4 py-2.5 shadow-sm ${m.senderId === currentUser?.id ? 'bg-[#087b55] text-white rounded-br-sm' : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'}`}>
            <p className="text-[10px] font-bold opacity-70 mb-1">{m.senderId === currentUser?.id ? 'You' : m.senderName}</p><p className="text-sm whitespace-pre-wrap break-words">{m.text}</p><p className="text-[10px] opacity-65 mt-1 text-right">{formatTime(m.timestamp)}</p>
          </div>
        </div>)}
        {!selected.messages?.length && <p className="text-center text-sm text-slate-500 py-12">Start the conversation.</p>}
      </section>
      <form onSubmit={send} className="shrink-0 bg-white border-t border-slate-200 p-3 flex gap-2 items-end">
        <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={1} maxLength={2000} placeholder="Write a private message..." className="flex-1 resize-none rounded-2xl bg-slate-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-600" />
        <button disabled={!draft.trim() || sending} aria-label="Send message" className="h-11 w-11 rounded-full bg-emerald-700 text-white grid place-items-center disabled:opacity-40"><Send size={18}/></button>
      </form>
    </main>
  );

  return (
    <main className="h-[calc(100dvh-124px)] min-h-0 bg-[#f3f7f5] flex flex-col overflow-hidden">
      <header className="shrink-0 bg-[#075b43] text-white px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-[10px] font-bold tracking-[.14em] text-emerald-200 uppercase">Kumpi Market</p><h1 className="text-lg font-extrabold tracking-tight">Inbox</h1></div>
          <div className="h-11 w-11 rounded-2xl bg-white/15 border border-white/20 grid place-items-center"><MessageCircle size={22}/></div>
        </div>
      </header>

      <button
        type="button"
        onClick={() => setCurrentView('wanted')}
        className="shrink-0 mx-3 mt-3 mb-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex items-center gap-3 text-left shadow-[0_1px_3px_rgba(15,23,42,.05)] hover:bg-emerald-50 active:scale-[.99] transition"
        aria-label={`Open Wanted Requests, ${wantedCount} requests`}
      >
        <span className="h-11 w-11 rounded-xl bg-emerald-100 text-emerald-800 grid place-items-center shrink-0"><Users size={21}/></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><strong className="text-sm font-black text-slate-900">Wanted Requests</strong><span className="text-[9px] font-black tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-full px-2 py-0.5">PUBLIC</span></span>
          <span className="block text-xs text-slate-500 mt-1">Tap to view requests from the community</span>
        </span>
        <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{wantedCount > 99 ? '99+' : wantedCount}</span>
        <span className="text-slate-400 text-lg">›</span>
      </button>

      <section className="flex-1 min-h-0 flex flex-col bg-[#f8faf9]">
        <div className="shrink-0 px-4 py-2.5 flex items-center justify-between border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2"><span className="h-7 w-7 rounded-lg bg-slate-100 text-slate-700 grid place-items-center"><MessageCircle size={15}/></span><div><h2 className="text-sm font-black text-slate-900">Messages</h2><p className="text-[10px] text-slate-500">Your conversations are private</p></div></div>
          <div className="flex items-center gap-2"><span className="text-[9px] font-black tracking-wider text-slate-700 bg-slate-100 rounded-full px-2.5 py-1">PRIVATE</span><button onClick={() => void loadConversations()} disabled={loading} aria-label="Refresh messages" className="p-2 rounded-full text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/></button></div>
        </div>
        {!currentUser ? <div className="flex-1 grid place-items-center p-6 text-center text-sm text-slate-600">Sign in to see your private messages.</div> : <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          {loading && ordered.length === 0 && <div className="p-6 text-center text-xs text-slate-500">Loading conversations…</div>}
          {!loading && ordered.length === 0 && <div className="p-8 text-center"><MessageCircle className="mx-auto mb-2 text-slate-300" size={28}/><p className="font-bold text-sm text-slate-800">No conversations yet</p><p className="text-xs text-slate-500 mt-1">Chats with other users will appear here.</p></div>}
          {ordered.map(c => <button key={c.id} onClick={() => void openConversation(c)} className="w-full px-4 py-2.5 flex gap-3 text-left hover:bg-emerald-50/70 active:bg-emerald-100 transition-colors">
            <span className="h-11 w-11 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-800 grid place-items-center shrink-0"><UserRound size={20}/></span>
            <span className="min-w-0 flex-1 self-center"><span className="flex justify-between gap-2 items-center"><strong className="text-sm text-slate-900 truncate">{counterpart(c) || 'Kumpi user'}</strong><small className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1"><Clock size={10}/>{formatTime(c.updatedAt)}</small></span><span className="block text-[11px] font-semibold text-slate-700 truncate mt-0.5">{c.listingTitle || 'Conversation'}</span><span className="block text-xs text-slate-500 truncate mt-0.5">{lastMessage(c)?.text || 'Open conversation'}</span></span>
            {lastMessage(c)?.senderId !== currentUser?.id && <span className="self-center h-2 w-2 rounded-full bg-emerald-500 shrink-0"/>}
          </button>)}
        </div>}
      </section>
    </main>
  );
};
