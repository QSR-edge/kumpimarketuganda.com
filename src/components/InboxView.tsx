import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Conversation } from '../types';
import { ArrowLeft, MessageCircle, Send, UserRound, RefreshCw, Clock, LockKeyhole, Users, Bell } from 'lucide-react';

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const InboxView: React.FC = () => {
  const { currentUser, refreshDataCounter, addToast, setCurrentView, settings } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const inboxRoute = () => {
    const path = window.location.pathname;
    if (path === '/inbox/announcement') return { section: 'announcement' as const, conversationId: '' };
    if (path === '/inbox/messages' || path.startsWith('/inbox/messages/')) {
      return { section: 'messages' as const, conversationId: decodeURIComponent(path.split('/')[3] || '') };
    }
    return { section: 'home' as const, conversationId: '' };
  };
  const initialInboxRoute = inboxRoute();
  const [inboxSection, setInboxSection] = useState<'home' | 'messages' | 'announcement'>(initialInboxRoute.section);
  const navigateInbox = (section: 'home' | 'messages' | 'announcement', conversationId?: string, replace = false) => {
    const path = section === 'home' ? '/inbox' : section === 'announcement' ? '/inbox/announcement' : conversationId ? `/inbox/messages/${encodeURIComponent(conversationId)}` : '/inbox/messages';
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method]({ ...(window.history.state || {}), kmuInbox: true }, '', path);
    setInboxSection(section);
    if (!conversationId) setSelected(null);
  };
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

  useEffect(() => {
    const syncInboxRoute = () => {
      const route = inboxRoute();
      setInboxSection(route.section);
      if (!route.conversationId) { setSelected(null); return; }
      if (!currentUser) { setSelected(null); return; }
      void api.getConversationById(route.conversationId, currentUser).then(item => {
        if (item) setSelected(item);
      }).catch(() => addToastRef.current('Unable to open this conversation.', 'error'));
    };
    window.addEventListener('popstate', syncInboxRoute);
    if (initialInboxRoute.conversationId && currentUser) {
      void api.getConversationById(initialInboxRoute.conversationId, currentUser).then(item => {
        if (item) setSelected(item);
      }).catch(() => addToastRef.current('Unable to open this conversation.', 'error'));
    }
    return () => window.removeEventListener('popstate', syncInboxRoute);
  }, [currentUser?.id]);

  useEffect(() => { if (!selected && inboxSection === 'messages') void loadConversations(); }, [selected, inboxSection, loadConversations]);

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
    navigateInbox('messages', conversation.id);\n    setSelected(conversation);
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
    <main className="h-full min-h-0 max-h-full bg-[#f4f7f6] flex flex-col overflow-hidden overscroll-none">
      <header className="shrink-0 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3 shadow-sm">
        <button onClick={() => window.history.back()} aria-label="Back to Inbox" className="rounded-full p-2.5 bg-slate-100 hover:bg-slate-200"><ArrowLeft size={19}/></button>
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
    <main className="h-full min-h-0 max-h-full bg-[#f3f7f5] flex flex-col overflow-hidden overscroll-none">
      {inboxSection === 'home' ? (
        <>
          <header className="shrink-0 bg-white px-4 py-4 border-b border-slate-200">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Inbox</h1>
          </header>
          <section className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4 flex flex-col gap-3">
            <button type="button" onClick={() => setCurrentView('wanted')}
              className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition"
              aria-label={`Open Wanted Requests, ${wantedCount} requests`}>
              <span className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center shrink-0"><Users size={22}/></span>
              <span className="min-w-0 flex-1">
                <strong className="block text-base font-extrabold text-slate-900">Wanted Requests</strong>
                <span className="block text-xs text-slate-500 mt-1">Browse requests from the community</span>
              </span>
              <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{wantedCount > 99 ? '99+' : wantedCount}</span>
              <span className="text-slate-400 text-xl">›</span>
            </button>
            <button type="button" onClick={() => navigateInbox('announcement')}
              className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition"
              aria-label="Open administrator announcement">
              <span className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-800 grid place-items-center shrink-0"><Bell size={22}/></span>
              <span className="min-w-0 flex-1"><strong className="block text-base font-extrabold text-slate-900">Announcement</strong><span className="block text-xs text-slate-500 mt-1">Updates from Kumpi Market administrators</span></span>
              <span className="text-slate-400 text-xl">›</span>
            </button>
            <button type="button" onClick={() => navigateInbox('messages')}
              className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition"
              aria-label={`Open Messages, ${conversations.length} conversations`}>
              <span className="h-12 w-12 rounded-2xl bg-sky-100 text-sky-800 grid place-items-center shrink-0"><MessageCircle size={22}/></span>
              <span className="min-w-0 flex-1">
                <strong className="block text-base font-extrabold text-slate-900">Messages</strong>
                <span className="block text-xs text-slate-500 mt-1">Open your private conversations</span>
              </span>
              <span className="text-slate-400 text-xl">›</span>
            </button>
          </section>
        </>
      ) : inboxSection === 'announcement' ? (
        <>
          <header className="shrink-0 bg-white px-3 py-3 border-b border-slate-200 flex items-center gap-3">
            <button type="button" onClick={() => window.history.back()} aria-label="Back to Inbox" className="h-10 w-10 rounded-full bg-slate-100 grid place-items-center"><ArrowLeft size={19}/></button>
            <div className="min-w-0"><h1 className="text-xl font-extrabold text-slate-950">Announcement</h1><p className="text-xs text-slate-500">Official updates from Kumpi Market</p></div>
          </header>
          <section className="flex-1 min-h-0 overflow-y-auto p-4">
            {settings?.heroNotice?.trim() ? <article className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-amber-800 mb-3"><Bell size={18}/><span className="text-xs font-extrabold uppercase tracking-wide">Administrator announcement</span></div><p className="text-sm leading-6 text-slate-800 whitespace-pre-wrap">{settings.heroNotice}</p></article> : <div className="h-full min-h-0 grid place-items-center text-center p-6"><div><Bell size={30} className="mx-auto mb-3 text-slate-300"/><p className="font-bold text-slate-800">No announcements yet</p><p className="text-sm text-slate-500 mt-1">Official messages from administrators will appear here.</p></div></div>}
          </section>
        </>
      ) : (
        <>
          <header className="shrink-0 bg-white px-3 py-3 border-b border-slate-200 flex items-center gap-3">
            <button type="button" onClick={() => setInboxSection('home')} aria-label="Back to Inbox" className="h-10 w-10 rounded-full bg-slate-100 grid place-items-center"><ArrowLeft size={19}/></button>
            <div className="min-w-0"><h1 className="text-xl font-extrabold text-slate-950">Messages</h1><p className="text-xs text-slate-500">Your private conversations</p></div>
            <button onClick={() => void loadConversations()} disabled={loading} aria-label="Refresh messages" className="ml-auto p-2.5 rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-50"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/></button>
          </header>
          {!currentUser ? <div className="flex-1 min-h-0 grid place-items-center p-6 text-center text-sm text-slate-600">Sign in to see your private messages.</div> : (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100">
              {loading && ordered.length === 0 && <div className="p-6 text-center text-xs text-slate-500">Loading conversations…</div>}
              {!loading && ordered.length === 0 && <div className="p-8 text-center"><MessageCircle className="mx-auto mb-2 text-slate-300" size={28}/><p className="font-bold text-sm text-slate-800">No conversations yet</p><p className="text-xs text-slate-500 mt-1">Chats with other users will appear here.</p></div>}
              {ordered.map(c => <button key={c.id} onClick={() => void openConversation(c)} className="w-full px-4 py-3 flex gap-3 text-left hover:bg-emerald-50/70 active:bg-emerald-100 transition-colors">
                <span className="h-12 w-12 rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-800 grid place-items-center shrink-0"><UserRound size={20}/></span>
                <span className="min-w-0 flex-1 self-center"><span className="flex justify-between gap-2 items-center"><strong className="text-sm text-slate-900 truncate">{counterpart(c) || 'Kumpi user'}</strong><small className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1"><Clock size={10}/>{formatTime(c.updatedAt)}</small></span><span className="block text-[11px] font-semibold text-slate-700 truncate mt-0.5">{c.listingTitle || 'Conversation'}</span><span className="block text-xs text-slate-500 truncate mt-0.5">{lastMessage(c)?.text || 'Open conversation'}</span></span>
                {lastMessage(c)?.senderId !== currentUser?.id && <span className="self-center h-2 w-2 rounded-full bg-emerald-500 shrink-0"/>}
              </button>)}
            </div>
          )}
        </>
      )}
    </main>
  );
};
