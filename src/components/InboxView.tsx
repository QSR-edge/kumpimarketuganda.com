import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Conversation, CallbackRequest } from '../types';
import { ArrowLeft, MessageCircle, Send, UserRound, RefreshCw, Clock, LockKeyhole, Users, Bell, Search, X, ImagePlus, PhoneCall, CheckCircle2, ClipboardList } from 'lucide-react';

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatChatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const getInitials = (name?: string) => {
  const parts = (name || 'Kumpi Market Uganda User').trim().split(/\\s+/).filter(Boolean);
  return parts.slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'K';
};

const ChatListingLinkPreview: React.FC<{ url: string }> = ({ url }) => {
  const [listing, setListing] = useState<import('../types').Advertisement | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let listingId = '';
    try {
      const parsed = new URL(url);
      if (!['kumpimarketuganda.com', 'www.kumpimarketuganda.com'].includes(parsed.hostname.toLowerCase())) return;
      listingId = parsed.searchParams.get('ad') || '';
      if (!listingId) {
        const pathMatch = parsed.pathname.match(/^\/(?:listing|listings)\/([^/]+)\/?$/i);
        listingId = pathMatch ? decodeURIComponent(pathMatch[1]) : '';
      }
    } catch {}
    if (!listingId) return;
    api.getListing(listingId).then(item => {
      if (active && item && item.status === 'active') setListing(item);
      else if (active) setFailed(true);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [url]);
  if (!listing) return null;
  const images = (listing.images || []).filter((src): src is string => typeof src === 'string' && /^https?:\/\//i.test(src)).slice(0, 3);
  const price = listing.priceType === 'negotiable' ? 'Negotiable' : listing.priceType === 'contact_for_price' ? 'Contact seller' : `UGX ${Number(listing.price || 0).toLocaleString()}`;
  return <a href={url} target="_blank" rel="noopener noreferrer" className="my-2 block max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 no-underline shadow-sm">
    {images.length > 0 && <div className={images.length > 1 ? 'grid grid-cols-2 gap-0.5 bg-slate-100' : 'block'}>
      {images.map((src, index) => <img key={src + index} src={src} alt={listing.title} loading="lazy" referrerPolicy="no-referrer" className={images.length === 1 ? 'h-44 w-full object-cover' : 'h-28 w-full object-cover'} />)}
    </div>}
    <div className="p-3"><p className="line-clamp-2 text-sm font-extrabold">{listing.title}</p><p className="mt-1 text-sm font-bold text-emerald-700">{price}</p><p className="mt-1 text-xs text-slate-500">{[listing.town, listing.district].filter(Boolean).join(', ') || 'Uganda'} · View listing on Kumpi Market Uganda</p></div>
  </a>;
};

const renderMessageText = (value: string, onOpenImage: (src: string) => void) => {
  const text = String(value || '');
  const urlPattern = /https?:\/\/[^\s<>"']+/gi;
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = urlPattern.exec(text))) {
    let raw = match[0];
    let trailing = '';
    while (/[.,!?;:)]$/.test(raw)) { trailing = raw.slice(-1) + trailing; raw = raw.slice(0, -1); }
    let safeUrl = '';
    try { const parsed = new URL(raw); if (parsed.protocol === 'http:' || parsed.protocol === 'https:') safeUrl = parsed.href; } catch {}
    if (!safeUrl) continue;
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    let isImage = false;
    try { isImage = /\.(?:avif|gif|jpe?g|png|webp|bmp)(?:$)/i.test(new URL(safeUrl).pathname); } catch {}
    nodes.push(<a key={`url-${match.index}`} href={safeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline decoration-blue-500 break-all">{raw}</a>);
    let isKumpiListing = false;
    try {
      const parsed = new URL(safeUrl);
      isKumpiListing = ['kumpimarketuganda.com', 'www.kumpimarketuganda.com'].includes(parsed.hostname.toLowerCase()) &&
        (Boolean(parsed.searchParams.get('ad')) || /^\/(?:listing|listings)\/[^/]+\/?$/i.test(parsed.pathname));
    } catch {}
    if (isKumpiListing) nodes.push(<ChatListingLinkPreview key={`listing-preview-${match.index}`} url={safeUrl} />);
    if (isImage) {
      nodes.push(<button key={`image-link-${match.index}`} type="button" onClick={() => onOpenImage(safeUrl)} className="my-2 block max-w-full overflow-hidden rounded-xl"><img src={safeUrl} alt="Image shared by link" loading="lazy" referrerPolicy="no-referrer" className="max-h-64 max-w-full rounded-xl object-contain" onError={e => { e.currentTarget.style.display = 'none'; }} /></button>);
    }
    if (trailing) nodes.push(trailing);
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes.length ? nodes : text;
};

const ChatImage: React.FC<{ attachment: NonNullable<Conversation['messages'][number]['attachment']>; onOpen: (src: string) => void }> = ({ attachment, onOpen }) => {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setFailed(false);
    api.getChatImage(attachment.key).then(url => { objectUrl = url; if (active) setSrc(url); else URL.revokeObjectURL(url); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [attachment.key]);
  if (failed) return <div className="my-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Picture could not be loaded. Please try again later.</div>;
  if (!src) return <div className="my-1 h-32 w-48 rounded-xl bg-slate-200 animate-pulse" aria-label="Loading picture"/>;
  return <button type="button" onClick={() => onOpen(src)} className="my-1 block overflow-hidden rounded-xl"><img src={src} alt="Picture shared in chat" className="max-h-64 max-w-full object-contain" /></button>;
};

const inboxReadKey = (userId: string, kind: string) => `kmu_inbox_read_${kind}_${userId}`;
const readIdSet = (userId: string, kind: string): Set<string> => { try { const raw = localStorage.getItem(inboxReadKey(userId, kind)); const parsed = raw ? JSON.parse(raw) : []; return new Set(Array.isArray(parsed) ? parsed.map(String) : []); } catch { return new Set(); } };
const saveReadIds = (userId: string, kind: string, ids: Set<string>) => { try { localStorage.setItem(inboxReadKey(userId, kind), JSON.stringify(Array.from(ids))); } catch {} };
const badgeCount = (count: number) => count > 99 ? '99+' : String(count);

export const InboxView: React.FC = () => {
  const { currentUser, refreshDataCounter, addToast, setCurrentView, settings } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [callbackRequests, setCallbackRequests] = useState<CallbackRequest[]>([]);
  const [callbackLoading, setCallbackLoading] = useState(false);
  const [callbackUnreadCount, setCallbackUnreadCount] = useState(0);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const inboxRoute = () => {
    const path = window.location.pathname;
    if (path === '/inbox/announcement') return { section: 'announcement' as const, conversationId: '' };
    if (path === '/inbox/requests') return { section: 'requests' as const, conversationId: '' };
    if (path === '/inbox/messages' || path.startsWith('/inbox/messages/')) {
      return { section: 'messages' as const, conversationId: decodeURIComponent(path.split('/')[3] || '') };
    }
    return { section: 'home' as const, conversationId: '' };
  };
  const initialInboxRoute = inboxRoute();
  const [inboxSection, setInboxSection] = useState<'home' | 'messages' | 'announcement' | 'requests'>(initialInboxRoute.section);
  const navigateInbox = (section: 'home' | 'messages' | 'announcement', conversationId?: string, replace = false) => {
    const path = section === 'home' ? '/inbox' : section === 'announcement' ? '/inbox/announcement' : conversationId ? `/inbox/messages/${encodeURIComponent(conversationId)}` : '/inbox/messages';
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method]({ ...(window.history.state || {}), kmuInbox: true }, '', path);
    setInboxSection(section);
    if (!conversationId) setSelected(null);
  };
  const [draft, setDraft] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [openedImage, setOpenedImage] = useState('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [conversationSearch, setConversationSearch] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [wantedCount, setWantedCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [announcementUnreadCount, setAnnouncementUnreadCount] = useState(0);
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
        const readIds = readIdSet(currentUser.id, 'messages');
        const unread = sorted.reduce((count, c) => count + (c.messages || []).filter(m => m.senderId !== currentUser.id && !readIds.has(String(m.id))).length, 0);
        setUnreadMessageCount(unread);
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

  // Load unread message totals on the Inbox home as well as inside Messages.
  // Otherwise the home badge is calculated before conversations have been fetched.
  useEffect(() => { if (!selected && (inboxSection === 'home' || inboxSection === 'messages')) void loadConversations(); }, [selected, inboxSection, loadConversations]);

  const loadCallbackRequests = useCallback(async () => {
    if (!currentUser) { setCallbackRequests([]); return; }
    setCallbackLoading(true);
    try {
      const items = await api.getCallbackRequests();
      setCallbackRequests(items);
      const received = items.filter(item => item.sellerId === currentUser.id);
      const seen = readIdSet(currentUser.id, 'callback');
      setCallbackUnreadCount(received.filter(item => !seen.has(item.id)).length);
    } catch (error: any) { addToastRef.current(error?.message || 'Unable to load callback requests.', 'error'); }
    finally { setCallbackLoading(false); }
  }, [currentUser?.id, refreshDataCounter]);

  useEffect(() => { if (currentUser && (inboxSection === 'home' || inboxSection === 'requests')) void loadCallbackRequests(); }, [currentUser?.id, inboxSection, loadCallbackRequests]);

  useEffect(() => {
    let active = true;
    const loadWantedCount = async () => {
      try {
        const requests = await api.getWantedRequests({ district: 'all', categoryId: '' });
        if (active) { const seen = currentUser?.id ? readIdSet(currentUser.id, 'wanted') : new Set<string>(); setWantedCount(Array.isArray(requests) ? requests.filter(r => !seen.has(String(r.id))).length : 0); }
      } catch { /* Keep the last known count if the network is unavailable. */ }
    };
    void loadWantedCount();
    const refresh = () => { void loadWantedCount(); };
    window.addEventListener('findit:wanted-updated', refresh);
    return () => { active = false; window.removeEventListener('findit:wanted-updated', refresh); };
  }, [refreshDataCounter, currentUser?.id]);

  useEffect(() => {
    const notice = settings?.heroNotice?.trim() || '';
    if (!currentUser?.id || !notice) { setAnnouncementUnreadCount(0); return; }
    setAnnouncementUnreadCount(readIdSet(currentUser.id, 'announcements').has(notice) ? 0 : 1);
  }, [currentUser?.id, settings?.heroNotice]);

  useEffect(() => {
    if (!currentUser?.id) return;
    const total = wantedCount + unreadMessageCount + announcementUnreadCount + callbackUnreadCount;
    try { localStorage.setItem(`kmu_notification_total_${currentUser.id}`, String(total)); } catch {}
    window.dispatchEvent(new Event('kmu-inbox-count'));
  }, [currentUser?.id, wantedCount, unreadMessageCount, announcementUnreadCount, callbackUnreadCount]);

  const ordered = useMemo(() => [...conversations].sort((a,b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()), [conversations]);
  const counterpart = (c: Conversation) => c.buyerId === currentUser?.id ? c.sellerName : c.buyerName;
  const lastMessage = (c: Conversation) => c.messages?.[c.messages.length - 1];
  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();
    if (!query) return ordered;
    return ordered.filter(c => [counterpart(c), c.listingTitle, lastMessage(c)?.text].some(value => String(value || '').toLowerCase().includes(query)));
  }, [ordered, conversationSearch, currentUser?.id]);

  useEffect(() => {
    if (selected) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [selected?.id, selected?.messages?.length]);

  const openConversation = async (conversation: Conversation) => {
    if (!currentUser) return;
    const readIds = readIdSet(currentUser.id, 'messages');
    (conversation.messages || []).filter(m => m.senderId !== currentUser.id).forEach(m => readIds.add(String(m.id)));
    saveReadIds(currentUser.id, 'messages', readIds);
    const unread = conversations.reduce((count, c) => count + (c.messages || []).filter(m => m.senderId !== currentUser.id && !readIds.has(String(m.id))).length, 0);
    setUnreadMessageCount(unread);
    localStorage.setItem('kmu_inbox_unread_count', String(unread));
    window.dispatchEvent(new Event('kmu-inbox-count'));
    navigateInbox('messages', conversation.id);
    setSelected(conversation);
    try { const latest = await api.getConversationById(conversation.id, currentUser) || conversation; (latest.messages || []).filter(m => m.senderId !== currentUser.id).forEach(m => readIds.add(String(m.id))); saveReadIds(currentUser.id, 'messages', readIds); setSelected(latest); }
    catch { /* Keep the cached conversation visible immediately. */ }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!currentUser || !selected || (!message && !imageFile) || sending) return;
    if (currentUser.role !== 'admin' && currentUser.permissions?.canMessage === false) { addToast('Messaging is disabled for your account.', 'error'); return; }
    setSending(true);
    try {
      const attachment = imageFile ? await api.uploadChatImage(selected.id, imageFile) : undefined;
      const updated = await api.sendMessage(selected.id, message, currentUser, selected, undefined, attachment);
      setSelected(updated);
      setConversations(prev => [updated, ...prev.filter(c => c.id !== updated.id)]);
      setDraft('');
      setImageFile(null);
      setImagePreview('');
      if (imageInputRef.current) imageInputRef.current.value = '';
    } catch (error: any) { addToast(error?.message || 'Message could not be sent.', 'error'); }
    finally { setSending(false); }
  };

  if (selected) return (
    <main className="fixed inset-0 z-[100] h-[100dvh] min-h-0 max-h-[100dvh] w-screen bg-[#efeae2] flex flex-col overflow-hidden overscroll-none">
      <header className="z-10 shrink-0 bg-[#f8faf9] border-b border-slate-200 px-3 sm:px-4 py-2.5 flex items-center gap-2.5 shadow-sm">
        <button onClick={() => window.history.back()} aria-label="Back to Inbox" className="h-10 w-10 shrink-0 rounded-full hover:bg-slate-100 grid place-items-center"><ArrowLeft size={21}/></button>
        <span className="h-10 w-10 shrink-0 rounded-full bg-emerald-700 text-white grid place-items-center text-sm font-extrabold">{getInitials(counterpart(selected))}</span>
        <div className="min-w-0 flex-1"><h1 className="font-bold text-[15px] text-slate-900 truncate">{counterpart(selected) || 'Conversation'}</h1><p className="text-[11px] text-slate-500 truncate">{selected.listingTitle || 'Kumpi Market Uganda private chat'}</p></div>
        <span className="hidden sm:flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-full"><LockKeyhole size={12}/> Private</span>
      </header>
      <section className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 space-y-2.5" style={{ backgroundImage: 'radial-gradient(rgba(15, 70, 48, 0.055) 0.8px, transparent 0.8px)', backgroundSize: '18px 18px' }}>
        <div className="mx-auto mb-3 w-fit rounded-lg bg-white/90 border border-white px-3 py-1.5 text-[10px] text-slate-500 shadow-sm flex items-center gap-1.5"><LockKeyhole size={11}/> Messages are private to this conversation</div>
        {(selected.messages || []).map(m => <div key={m.id} className={m.senderId === currentUser?.id ? 'flex justify-end' : 'flex justify-start'}>
          <div className={`relative max-w-[88%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 shadow-sm ${m.senderId === currentUser?.id ? 'bg-[#d9fdd3] text-slate-900 rounded-tr-sm' : 'bg-white text-slate-900 rounded-tl-sm'}`}>
            {m.senderId !== currentUser?.id && <p className="text-[10px] font-bold text-emerald-800 mb-1">{m.senderName}</p>}
            {m.attachment && <ChatImage attachment={m.attachment} onOpen={setOpenedImage} />}
            {m.text && <p className="text-[14px] leading-[1.45] whitespace-pre-wrap break-words">{renderMessageText(m.text, setOpenedImage)}</p>}
            <p className="text-[10px] text-slate-500 mt-1 text-right pl-8">{formatChatTime(m.timestamp)}</p>
          </div>
        </div>)}
        {!selected.messages?.length && <div className="mx-auto mt-8 max-w-xs rounded-xl bg-white/90 border border-white px-4 py-3 text-center text-xs text-slate-500 shadow-sm">This is the beginning of your conversation. Send a message to get started.</div>}
        <div ref={messagesEndRef}/>
      </section>
      {openedImage && <div className="fixed inset-0 z-[130] bg-black/95 flex items-center justify-center p-3" onClick={() => setOpenedImage('')}><button type="button" onClick={() => setOpenedImage('')} aria-label="Close picture" className="absolute right-4 top-4 h-11 w-11 rounded-full bg-white/15 text-white grid place-items-center"><X size={24}/></button><img src={openedImage} alt="Full-size chat picture" className="max-h-full max-w-full object-contain" onClick={e => e.stopPropagation()} /></div>}
      <form onSubmit={send} className="z-10 shrink-0 bg-[#f7f8f6] border-t border-slate-200 px-2.5 py-2.5 sm:px-4 flex gap-2 items-end">
        <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => {
          const file = e.target.files?.[0] || null;
          if (!file) return;
          if (file.size <= 0 || file.size > 4 * 1024 * 1024) { addToast('Choose an image up to 4 MB.', 'error'); e.target.value = ''; return; }
          setImageFile(file);
          setImagePreview(URL.createObjectURL(file));
        }} />
        <button type="button" onClick={() => imageInputRef.current?.click()} aria-label="Attach picture" className="h-11 w-11 shrink-0 rounded-full bg-white border border-slate-200 text-emerald-700 grid place-items-center"><ImagePlus size={19}/></button>
        <div className="min-w-0 flex-1 flex flex-col gap-1">
          {imagePreview && <div className="relative w-fit"><img src={imagePreview} alt="Picture preview" className="h-20 max-w-28 rounded-lg object-cover"/><button type="button" onClick={() => { setImageFile(null); setImagePreview(''); if (imageInputRef.current) imageInputRef.current.value = ''; }} aria-label="Remove picture" className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-slate-800 text-white grid place-items-center"><X size={14}/></button></div>}
          <textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if ((draft.trim() || imageFile) && !sending) void send(e as any); } }} rows={1} maxLength={2000} placeholder="Message" aria-label="Write a message" className="min-h-11 max-h-28 w-full resize-y rounded-3xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" />
        </div>
        <button type="submit" disabled={(!draft.trim() && !imageFile) || sending} aria-label="Send message" className="h-11 w-11 shrink-0 rounded-full bg-[#087b55] text-white grid place-items-center shadow-sm hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition"><Send size={18}/></button>
      </form>
    </main>
  );

  return (
    <main className="fixed inset-0 z-[100] h-[100dvh] min-h-0 max-h-[100dvh] w-screen bg-[#f3f7f5] flex flex-col overflow-hidden overscroll-none">
      {inboxSection === 'home' ? (
        <>
          <header className="shrink-0 bg-white px-4 py-4 border-b border-slate-200 flex items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 flex-1">Inbox</h1>
            {(() => { const total = wantedCount + unreadMessageCount + announcementUnreadCount; return total > 0 ? <span aria-label={`${total} unread notifications`} className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{badgeCount(total)}</span> : null; })()}
          </header>
          <section className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4 flex flex-col gap-3">
            <button type="button" onClick={async () => { if (currentUser) { try { const requests = await api.getWantedRequests({ district: 'all', categoryId: '' }, true); const seen = readIdSet(currentUser.id, 'wanted'); (requests || []).forEach(r => seen.add(String(r.id))); saveReadIds(currentUser.id, 'wanted', seen); } catch {} } setWantedCount(0); setCurrentView('wanted'); }}
              className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition"
              aria-label={`Open Wanted Requests, ${wantedCount} requests`}>
              <span className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center shrink-0"><Users size={22}/></span>
              <span className="min-w-0 flex-1">
                <strong className="block text-base font-extrabold text-slate-900">Wanted Requests</strong>
                <span className="block text-xs text-slate-500 mt-1">Browse requests from the community</span>
              </span>
              {wantedCount > 0 && <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{badgeCount(wantedCount)}</span>}
              <span className="text-slate-400 text-xl">›</span>
            </button>
            <button type="button" onClick={() => {
              if (currentUser) {
                const seen = readIdSet(currentUser.id, 'callback');
                callbackRequests.filter(r => r.sellerId === currentUser.id).forEach(r => seen.add(r.id));
                saveReadIds(currentUser.id, 'callback', seen);
                setCallbackUnreadCount(0);
              }
              navigateInbox('requests');
            }} className="w-full shrink-0 rounded-2xl border border-emerald-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition" aria-label={`Open Requests, ${callbackUnreadCount} unread callback requests`}>
              <span className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center shrink-0"><PhoneCall size={21}/></span>
              <span className="min-w-0 flex-1"><strong className="block text-base font-extrabold text-slate-900">Requests</strong><span className="block text-xs text-slate-500 mt-1">People asking you to call them about your products</span></span>
              {callbackUnreadCount > 0 && <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{badgeCount(callbackUnreadCount)}</span>}
              <span className="text-slate-400 text-xl">›</span>
            </button>
            <button type="button" onClick={() => { if (currentUser && settings?.heroNotice?.trim()) { const seen = readIdSet(currentUser.id, 'announcements'); seen.add(settings.heroNotice.trim()); saveReadIds(currentUser.id, 'announcements', seen); } setAnnouncementUnreadCount(0); navigateInbox('announcement'); }}
              className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3 text-left shadow-sm active:scale-[.99] transition"
              aria-label="Open administrator announcement">
              <span className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-800 grid place-items-center shrink-0"><Bell size={22}/></span>
              <span className="min-w-0 flex-1"><strong className="block text-base font-extrabold text-slate-900">Announcement</strong><span className="block text-xs text-slate-500 mt-1">Updates from Kumpi Market Uganda administrators</span></span>
              {announcementUnreadCount > 0 && <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{badgeCount(announcementUnreadCount)}</span>}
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
              {unreadMessageCount > 0 && <span className="min-w-8 h-8 px-2 rounded-full bg-emerald-700 text-white text-xs font-extrabold grid place-items-center">{badgeCount(unreadMessageCount)}</span>}
              <span className="text-slate-400 text-xl">›</span>
            </button>
          </section>
        </>
      ) : inboxSection === 'requests' ? (
        <>
          <header className="shrink-0 bg-white px-4 py-3 border-b border-slate-200 flex items-center gap-3">
            <button type="button" onClick={() => window.history.back()} aria-label="Back to Inbox" className="h-10 w-10 rounded-full bg-slate-100 grid place-items-center"><ArrowLeft size={19}/></button>
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-100 text-emerald-800"><PhoneCall size={20}/></span>
            <div className="min-w-0 flex-1"><h1 className="text-xl font-extrabold text-slate-950">Requests</h1><p className="text-xs text-slate-500">People who want you to call them</p></div>
            <button type="button" onClick={() => void loadCallbackRequests()} disabled={callbackLoading} aria-label="Refresh requests" className="grid h-10 w-10 place-items-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-50"><RefreshCw size={17} className={callbackLoading ? 'animate-spin' : ''}/></button>
          </header>
          <section className="flex-1 min-h-0 overflow-y-auto bg-slate-50 p-3 sm:p-4 space-y-3">
            {!currentUser ? <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-600">Sign in to view your requests.</div> :
              callbackLoading && callbackRequests.length === 0 ? <div className="space-y-3">{[1,2,3].map(n => <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200"/> )}</div> :
              callbackRequests.filter(r => r.sellerId === currentUser.id).length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><span className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><ClipboardList size={26}/></span><p className="text-sm font-extrabold text-slate-900">No callback requests yet</p><p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">When someone wants to discuss one of your products, their callback request will appear here.</p></div> :
              [...callbackRequests].filter(r => r.sellerId === currentUser.id).sort((a,b) => new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()).map(request => (
                <article key={request.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-extrabold text-slate-900">{request.buyerName}</p><p className="mt-0.5 text-[11px] text-slate-500">{formatTime(request.createdAt)}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${request.status === 'completed' ? 'bg-slate-100 text-slate-600' : request.status === 'contacted' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>{request.status === 'pending' ? 'New request' : request.status === 'contacted' ? 'Contacted' : 'Completed'}</span></div>
                  <div className="mt-3 rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Product</p><p className="mt-1 text-sm font-bold text-slate-900">{request.listingTitle}</p></div>
                  {request.message && <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-700">{request.message}</p>}
                  <div className="mt-3 flex flex-wrap gap-2"><a href={`tel:${request.buyerPhone.replace(/[^0-9+]/g,'')}`} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 text-xs font-extrabold text-white hover:bg-emerald-800"><PhoneCall size={15}/> Call {request.buyerPhone}</a>
                    {request.status === 'pending' && <button type="button" onClick={async () => { try { const updated = await api.updateCallbackRequest(request.id, 'contacted'); setCallbackRequests(prev => prev.map(r => r.id === updated.id ? updated : r)); addToast('Request marked as contacted.', 'success'); } catch (e: any) { addToast(e?.message || 'Could not update request.', 'error'); } }} className="h-10 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800">Mark contacted</button>}
                    {request.status !== 'completed' && <button type="button" onClick={async () => { try { const updated = await api.updateCallbackRequest(request.id, 'completed'); setCallbackRequests(prev => prev.map(r => r.id === updated.id ? updated : r)); addToast('Request marked completed.', 'success'); } catch (e: any) { addToast(e?.message || 'Could not update request.', 'error'); } }} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Mark completed"><CheckCircle2 size={17}/></button>}
                  </div>
                </article>
              ))}
          </section>
        </>
      ) : inboxSection === 'announcement' ? (
        <>
          <header className="shrink-0 bg-white px-3 py-3 border-b border-slate-200 flex items-center gap-3">
            <button type="button" onClick={() => window.history.back()} aria-label="Back to Inbox" className="h-10 w-10 rounded-full bg-slate-100 grid place-items-center"><ArrowLeft size={19}/></button>
            <div className="min-w-0"><h1 className="text-xl font-extrabold text-slate-950">Announcement</h1><p className="text-xs text-slate-500">Official updates from Kumpi Market Uganda</p></div>
          </header>
          <section className="flex-1 min-h-0 overflow-y-auto p-4">
            {settings?.heroNotice?.trim() ? <article className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-2 text-amber-800 mb-3"><Bell size={18}/><span className="text-xs font-extrabold uppercase tracking-wide">Administrator announcement</span></div><p className="text-sm leading-6 text-slate-800 whitespace-pre-wrap">{settings.heroNotice}</p></article> : <div className="h-full min-h-0 grid place-items-center text-center p-6"><div><Bell size={30} className="mx-auto mb-3 text-slate-300"/><p className="font-bold text-slate-800">No announcements yet</p><p className="text-sm text-slate-500 mt-1">Official messages from administrators will appear here.</p></div></div>}
          </section>
        </>
      ) : (
        <>
          <header className="shrink-0 bg-white px-4 pt-4 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3 mb-3">
              <button type="button" onClick={() => window.history.back()} aria-label="Back to Inbox" className="h-10 w-10 rounded-full hover:bg-slate-100 grid place-items-center"><ArrowLeft size={20}/></button>
              <div className="min-w-0 flex-1"><h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Messages</h1><p className="text-xs text-slate-500">Your Kumpi Market Uganda conversations</p></div>
              <button onClick={() => void loadConversations()} disabled={loading} aria-label="Refresh messages" className="h-10 w-10 rounded-full hover:bg-slate-100 grid place-items-center text-slate-600 disabled:opacity-50"><RefreshCw size={17} className={loading ? 'animate-spin' : ''}/></button>
            </div>
            <label className="flex h-11 items-center gap-2.5 rounded-xl bg-slate-100 px-3.5 focus-within:ring-2 focus-within:ring-emerald-100">
              <Search size={17} className="text-slate-400 shrink-0"/>
              <input value={conversationSearch} onChange={e => setConversationSearch(e.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"/>
              {conversationSearch && <button type="button" onClick={() => setConversationSearch('')} aria-label="Clear search" className="h-7 w-7 grid place-items-center rounded-full text-slate-400 hover:bg-slate-200"><X size={15}/></button>}
            </label>
          </header>
          {!currentUser ? <div className="flex-1 min-h-0 grid place-items-center p-6 text-center text-sm text-slate-600">Sign in to see your private messages.</div> : (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white">
              {loading && ordered.length === 0 && <div className="p-6 text-center text-xs text-slate-500">Loading conversations…</div>}
              {!loading && ordered.length === 0 && <div className="p-10 text-center"><span className="mx-auto mb-3 h-16 w-16 rounded-full bg-emerald-50 text-emerald-700 grid place-items-center"><MessageCircle size={28}/></span><p className="font-bold text-sm text-slate-800">No conversations yet</p><p className="text-xs text-slate-500 mt-1">When you message a buyer or seller, your chats will appear here.</p></div>}
              {!loading && ordered.length > 0 && filteredConversations.length === 0 && <div className="p-8 text-center text-sm text-slate-500">No conversations match “{conversationSearch}”.</div>}
              {filteredConversations.map(c => {
                const last = lastMessage(c);
                const otherName = counterpart(c) || 'Kumpi Market Uganda user';
                const readIds = currentUser?.id ? readIdSet(currentUser.id, 'messages') : new Set<string>();
                const unreadConversationCount = (c.messages || []).filter(m => m.senderId !== currentUser?.id && !readIds.has(String(m.id))).length;
                const isUnread = unreadConversationCount > 0;
                return <button key={c.id} onClick={() => void openConversation(c)} className="w-full min-h-[76px] px-4 py-3 flex gap-3 text-left border-b border-slate-100 hover:bg-emerald-50/60 active:bg-emerald-50 transition-colors">
                  <span className="relative h-12 w-12 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center shrink-0 text-sm font-extrabold">{getInitials(otherName)}</span>
                  <span className="min-w-0 flex-1 self-center">
                    <span className="flex justify-between gap-2 items-center"><strong className={`text-[15px] truncate ${isUnread ? 'font-extrabold text-slate-950' : 'font-bold text-slate-800'}`}>{otherName}</strong><small className={`text-[10px] shrink-0 ${isUnread ? 'text-emerald-700 font-bold' : 'text-slate-400'}`}>{formatTime(c.updatedAt)}</small></span>
                    <span className="block text-[11px] font-medium text-emerald-800 truncate mt-0.5">{c.listingTitle || 'Kumpi Market Uganda chat'}</span>
                    <span className={`block text-xs truncate mt-0.5 ${isUnread ? 'font-semibold text-slate-700' : 'text-slate-500'}`}>{last?.text || 'Start a conversation'}</span>
                  </span>
                  {unreadConversationCount > 0 && <span aria-label={`${unreadConversationCount} unread messages`} className="self-center min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold grid place-items-center tabular-nums shrink-0">{badgeCount(unreadConversationCount)}</span>}
                </button>;
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
};
