import React, { useEffect, useState } from 'react';
import { X, PhoneCall, ShieldCheck, Send } from 'lucide-react';
import { Advertisement, User } from '../types';
import { api } from '../lib/api';\nimport { useApp } from '../context/AppContext';

interface Props {
  listing: Advertisement;
  currentUser: User | null;
  onClose: () => void;
  onSubmitted: () => void;
}

export const CallbackRequestModal: React.FC<Props> = ({ listing, currentUser, onClose, onSubmitted }) => {
  const { addToast } = useApp();\n  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !sending) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sending]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser || sending) return;
    const digits = phone.replace(/\\D/g, '');
    if (digits.length < 9 || digits.length > 15) return;
    setSending(true);
    try {
      await api.createCallbackRequest({
        sellerId: listing.sellerId,
        listingId: listing.id,
        listingTitle: listing.title,
        buyerPhone: phone.trim(),
        message: message.trim()
      });
      onSubmitted();
    } catch (error: any) {
      addToast(error?.message || 'Could not send your callback request.', 'error');
    } finally { setSending(false); }
  };

  return <div className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/60 p-3 sm:p-4" onMouseDown={e => { if (e.target === e.currentTarget && !sending) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="callback-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
      <header className="flex items-start gap-3 bg-gradient-to-br from-emerald-800 to-emerald-600 px-5 py-5 text-white">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15"><PhoneCall size={22}/></span>
        <div className="min-w-0 flex-1"><h2 id="callback-title" className="text-lg font-extrabold">Request a Callback</h2><p className="mt-1 text-xs leading-5 text-emerald-50">Leave your number and the seller will call you about this item.</p></div>
        <button type="button" onClick={onClose} disabled={sending} aria-label="Close" className="rounded-full p-2 text-white/90 hover:bg-white/15 disabled:opacity-50"><X size={19}/></button>
      </header>
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Product</p><p className="mt-1 line-clamp-2 text-sm font-extrabold text-slate-900">{listing.title}</p><p className="mt-1 text-xs text-slate-500">Seller: {listing.sellerName || 'Kumpi seller'}</p></div>
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">Your phone number</span><input type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 07XX XXX XXX" className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-700">Message <span className="font-normal text-slate-400">(optional)</span></span><textarea value={message} onChange={e => setMessage(e.target.value.slice(0,600))} rows={3} placeholder="Tell the seller when or what to call you about…" className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"/></label>
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[11px] leading-5 text-emerald-900"><ShieldCheck size={15} className="mt-0.5 shrink-0"/><span>Your phone number will be shared privately with this product's seller so they can call you.</span></div>
        <div className="flex gap-2 pt-1"><button type="button" onClick={onClose} disabled={sending} className="h-11 flex-1 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Cancel</button><button type="submit" disabled={sending || phone.replace(/\\D/g,'').length < 9} className="flex h-11 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{sending ? 'Sending…' : <><Send size={15}/> Send Request</>}</button></div>
      </form>
    </section>
  </div>;
};
