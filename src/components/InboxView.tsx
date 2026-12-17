import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Conversation } from '../types';
import { ArrowLeft, MessageCircle, Send, UserRound, RefreshCw, Clock, Bell, LockKeyhole } from 'lucide-react';
import { WantedRequestsView } from './WantedRequestsView';

type InboxPage = 'wanted' | 'messages';

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const InboxView: React.FC = () => {
  const { currentUser, refreshDataCounter, addToast } = useApp();
  const [page, setPage] = useState<InboxPage>('wanted');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!currentUser) { setConversations([]); return; }
    setLoading(true);
    try {
      const items = await api.getConversations(currentUser);
      const sorted = [...items].sort((a,b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
      setConversations(sorted);
      try { localStorage.setItem('kmu_inbox_unread_count', String(sorted.filter(c => {
        const last = c.messages?.[c.messages.length - 1];
        return Boolean(last && last.senderId !== currentUser.id);
      }).length)); window.dispatchEvent(new Event('kmu-inbox-count')); } catch {}
    } catch { addToast('Unable to load messages. Please try again.', 'error'); }
    finally { setLoading(false); }
  }, [currentUser?.id, refreshDataCounter, addToast]);

  useEffect(() => { if (page === 'messages' && !selected) void loadConversations(); }, [page, selected, loadConversations]);

  const ordered = useMemo(() => [...conversations].sort((a,b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()), [conversations]);
  const counterpart = (c: Conversation) => c.buyerId === currentUser?.id ? c.sellerName : c.buyerName;
  const lastMessage = (c: Conversation) => c.messages?.[c.messages.length - 1];

  const openConversation = async (conversation: Conversation) => {
    if (!currentUser) return;
    try { setSelected(await api.getConversationById(conversation.id, currentUser) || conversation); }
    catch { setSelected(conversation); }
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

  const unread = ordered.filter(c => { const last = lastMessage(c); return Boolean(last && last.senderId !== currentUser?.id); }).length;

  if (selected) return (
    <main className="min-h-[calc(100dvh-128px)] bg-[#f4f7f5] flex flex-col">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-3 py-3 flex items-center gap-3">
        <button onClick={() => setSelected(null)} aria-label="Back to messages" className="rounded-full p-2 hover:bg-slate-100"><ArrowLeft /></button>
        <div className="min-w-0"><h1 className="font-extrabold text-slate-900 truncate">{counterpart(selected) || 'Conversation'}</h1><p className="text-xs text-slate-500 truncate">{selected.listingTitle || 'Kumpi Market chat'}</p></div>
      </header>
      <section className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
        {(selected.messages || []).map(m => <div key={m.id} className={m.senderId === currentUser?.id ? 'flex justify-end' : 'flex justify-start'}>
          <div className={`max-w-[84%] rounded-2xl px-4 py-2.5 shadow-sm ${m.senderId === currentUser?.id ? 'bg-[#087b55] text-white rounded-br-sm' : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'}`}>
            <p className="text-[10px] font-bold opacity-70 mb-1">{m.senderId === currentUser?.id ? 'You' : m.senderName}</p><p className="text-sm whitespace-pre-wrap break-words">{m.text}</p><p className="text-[10px] opacity-65 mt-1 text-right">{formatTime(m.timestamp)}</p>
          </div>
        </div>)}
        {!selected.messages?.length && <p className="text-center text-sm text-slate-500 py-12">Start the conversation.</p>}
      </section>
      <form onSubmit={send} className="sticky bottom-0 bg-white border-t border-slate-200 p-3 flex gap-2 items-end">
        <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={1} maxLength={2000} placeholder="Message..." className="flex-1 resize-none rounded-2xl bg-slate-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-600" />
        <button disabled={!draft.trim() || sending} aria-label="Send message" className="h-11 w-11 rounded-full bg-emerald-700 text-white grid place-items-center disabled:opacity-40"><Send size={18}/></button>
      </form>
    </main>
  );

  if (page === 'wanted') return (
    <main className="min-h-screen bg-[#f4f7f5]">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-emerald-700">Kumpi community</p><h1 className="text-xl font-black text-slate-950">Wanted Requests</h1></div>
          <button onClick={() => { setPage('messages'); setSelected(null); }} className="relative rounded-full bg-slate-100 p-3 text-slate-800" aria-label="Open messages"><MessageCircle size={21}/>{unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold grid place-items-center">{unread > 99 ? '99+' : unread}</span>}</button>
        </div>
      </header>
      <div className="max-w-3xl mx-auto px-2 sm:px-4 pt-3 pb-24"><WantedRequestsView /></div>
    </main>
  );

  return (
    <main className="min-h-[calc(100dvh-128px)] bg-[#f4f7f5]">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-3"><button onClick={() => setPage('wanted')} aria-label="Back to Wanted Requests" className="rounded-full p-2 hover:bg-slate-100"><ArrowLeft/></button><div className="flex-1"><h1 className="text-xl font-black text-slate-950">Messages</h1><p className="text-xs text-slate-500">Private conversations</p></div><LockKeyhole size={18} className="text-slate-500"/></div>
      </header>
      {!currentUser ? <div className="p-10 text-center text-sm text-slate-600">Sign in to see your messages.</div> : <section className="max-w-3xl mx-auto bg-white min-h-[70vh] divide-y divide-slate-100">
        <div className="px-4 py-3 flex items-center justify-between text-xs text-slate-500"><span>{ordered.length} conversations · newest first</span><button onClick={() => void loadConversations()} disabled={loading} className="flex items-center gap-1 text-emerald-800 font-bold"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/> Refresh</button></div>
        {loading && ordered.length === 0 && <div className="p-8 text-center text-sm text-slate-500">Loading messages…</div>}
        {!loading && ordered.length === 0 && <div className="p-10 text-center"><MessageCircle className="mx-auto mb-2 text-slate-400"/><p className="font-bold text-slate-800">No messages yet</p><p className="text-xs text-slate-500 mt-1">Conversations about your listings will appear here.</p></div>}
        {ordered.map(c => <button key={c.id} onClick={() => void openConversation(c)} className="w-full p-4 flex gap-3 text-left hover:bg-slate-50">
          <span className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center shrink-0"><UserRound/></span><span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><strong className="text-sm text-slate-900 truncate">{counterpart(c) || 'Kumpi user'}</strong><small className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1"><Clock size={11}/>{formatTime(c.updatedAt)}</small></span><span className="block text-xs font-semibold text-slate-700 truncate">{c.listingTitle || 'Conversation'}</span><span className="block text-xs text-slate-500 truncate">{lastMessage(c)?.text || 'Open conversation'}</span></span>
        </button>)}
      </section>}
    </main>
  );
};
