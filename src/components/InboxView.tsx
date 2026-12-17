import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Conversation } from '../types';
import { MessageCircle, Send, ArrowLeft, RefreshCw, UserRound, Clock, Search, Sparkles, LockKeyhole } from 'lucide-react';
import { WantedRequestsView } from './WantedRequestsView';

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const InboxView: React.FC = () => {
  const { currentUser, refreshDataCounter, addToast } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!currentUser) {
      setConversations([]);
      setSelected(null);
      return;
    }
    setLoading(true);
    try {
      const items = await api.getConversations(currentUser);
      const sorted = [...items].sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
      setConversations(sorted);
      if (selected) {
        const fresh = sorted.find(c => c.id === selected.id);
        if (fresh) setSelected(fresh);
      }
    } catch {
      addToast('Unable to load your messages. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id, refreshDataCounter]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);

  const ordered = useMemo(() => [...conversations].sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  ), [conversations]);

  const openConversation = async (conversation: Conversation) => {
    if (!currentUser) return;
    try {
      const fresh = await api.getConversationById(conversation.id, currentUser);
      setSelected(fresh || conversation);
    } catch {
      setSelected(conversation);
    }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!currentUser || !selected || !message || sending) return;
    if (currentUser.role !== 'admin' && currentUser.permissions?.canMessage === false) {
      addToast('Messaging is disabled for your account.', 'error');
      return;
    }
    setSending(true);
    try {
      const updated = await api.sendMessage(selected.id, message, currentUser, selected);
      setSelected(updated);
      setConversations(prev => [updated, ...prev.filter(c => c.id !== updated.id)]
        .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()));
      setDraft('');
    } catch (error: any) {
      addToast(error?.message || 'Message could not be sent. Please try again.', 'error');
    } finally {
      setSending(false);
    }
  };

  const counterpart = (conversation: Conversation) => conversation.buyerId === currentUser?.id
    ? conversation.sellerName : conversation.buyerName;
  const lastMessage = (conversation: Conversation) => conversation.messages?.[conversation.messages.length - 1];

  return (
    <main className="min-h-screen w-full min-w-0 bg-[#f5f7f6] pb-8">
      <header className="relative overflow-hidden bg-[#102b25] text-white"><div className="mx-auto max-w-6xl px-4 sm:px-6 pt-7 pb-8"><div className="flex items-center gap-2 text-emerald-200 text-[11px] font-bold uppercase tracking-[.18em]"><Sparkles className="h-3.5 w-3.5" /> Kumpi community</div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            
            <h1 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-white">Inbox<span className="text-emerald-300">.</span></h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-emerald-50/75">Discover what people are looking for, then keep every conversation in one place.</p>
          </div>
        </div></div></header><div className="mx-auto max-w-6xl px-3 sm:px-6"><section aria-labelledby="wanted-inbox-heading" className="pt-6">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"><Search className="h-5 w-5" /></span>
            <div><h2 id="wanted-inbox-heading" className="text-lg font-black tracking-tight text-slate-900">Wanted Requests</h2><p className="text-xs text-slate-500">What buyers are searching for</p></div>
            <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Public</span>
          </div>
        </div>
        <div className="overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-sm"><WantedRequestsView /></div>
      </section>

      <section aria-labelledby="messages-heading" className="pt-8 pb-8">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white"><MessageCircle className="h-5 w-5" /></span>
          <div><h2 id="messages-heading" className="text-lg font-black tracking-tight text-slate-900">Messages</h2><p className="text-xs text-slate-500">Your conversations, newest first</p></div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600"><LockKeyhole className="h-3 w-3" /> Private</span>
        </div>

        {!currentUser ? (
          <div className="rounded-[22px] border border-slate-200 bg-white p-8 text-center shadow-sm">
            <UserRound className="w-8 h-8 mx-auto mb-2 text-slate-400" />
            <p className="text-sm font-bold text-slate-900">Sign in to see your messages</p>
            <p className="text-xs text-slate-600 mt-1">Your conversations are private to your account.</p>
          </div>
        ) : selected ? (
          <div className="rounded-[22px] border border-slate-200 bg-white overflow-hidden shadow-sm">
            <div className="flex items-center gap-3 p-3 border-b border-slate-200 bg-[#f7faf8]">
              <button onClick={() => setSelected(null)} className="p-2 rounded-lg hover:bg-slate-200" aria-label="Back to messages"><ArrowLeft className="w-5 h-5" /></button>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-slate-900 truncate">{counterpart(selected)}</p>
                <p className="text-xs text-slate-600 truncate">{selected.listingTitle || 'Kumpi conversation'}</p>
              </div>
            </div>
            <div className="max-h-[52vh] min-h-40 overflow-y-auto p-3 sm:p-4 space-y-2 bg-slate-50">
              {(selected.messages || []).map(message => (
                <div key={message.id} className={message.senderId === currentUser.id ? 'flex justify-end' : 'flex justify-start'}>
                  <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${message.senderId === currentUser.id ? 'bg-[#126b4d] text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'}`}>
                    <p className="text-[10px] font-bold opacity-75 mb-0.5">{message.senderId === currentUser.id ? 'You' : message.senderName}</p>
                    <p className="text-sm whitespace-pre-wrap break-words">{message.text}</p>
                    <p className="text-[9px] opacity-70 mt-1 text-right">{formatTime(message.timestamp)}</p>
                  </div>
                </div>
              ))}
              {(!selected.messages || selected.messages.length === 0) && <p className="text-xs text-center text-slate-500 py-8">No messages in this conversation yet.</p>}
            </div>
            <form onSubmit={send} className="p-3 flex items-end gap-2 border-t border-slate-200">
              <textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={2000} rows={2} placeholder="Write a message..." className="flex-1 min-w-0 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600" />
              <button type="submit" disabled={!draft.trim() || sending} className="min-h-11 min-w-11 rounded-2xl bg-[#126b4d] text-white flex items-center justify-center disabled:opacity-50" aria-label="Send message"><Send className="w-4 h-4" /></button>
            </form>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between p-3 border-b border-slate-100">
              <p className="text-xs text-slate-600">{ordered.length} conversation{ordered.length === 1 ? '' : 's'} · newest first</p>
              <button onClick={() => void loadConversations()} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 px-2 py-1.5 rounded-lg hover:bg-emerald-50"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
            </div>
            {!ordered.length ? (
              <div className="p-8 text-center">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <p className="text-sm font-bold text-slate-900">{loading ? 'Loading messages...' : 'No messages yet'}</p>
                <p className="text-xs text-slate-600 mt-1">When someone messages you about a listing, the conversation will appear here.</p>
              </div>
            ) : ordered.map(conversation => {
              const latest = lastMessage(conversation);
              return (
                <button key={conversation.id} onClick={() => void openConversation(conversation)} className="w-full text-left flex items-center gap-3 px-4 py-4 border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-100 to-teal-200 text-emerald-900 flex items-center justify-center shrink-0"><UserRound className="w-5 h-5" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-extrabold text-slate-900 truncate">{counterpart(conversation) || 'Kumpi user'}</p>
                      <span className="text-[10px] text-slate-500 shrink-0 inline-flex items-center gap-1"><Clock className="w-3 h-3" />{formatTime(conversation.updatedAt)}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-700 truncate">{conversation.listingTitle || 'Conversation'}</p>
                    <p className="text-xs text-slate-500 truncate">{latest?.text || 'Open conversation'}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
