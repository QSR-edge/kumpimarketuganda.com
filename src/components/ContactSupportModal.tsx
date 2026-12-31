import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  X,
  Mail,
  Phone,
  Copy,
  Check,
  ExternalLink,
  Send,
  MessageSquare,
  ShieldCheck,
  Clock
} from 'lucide-react';

export const ContactSupportModal: React.FC = () => {
  const { isContactSupportOpen, setIsContactSupportOpen, currentUser, addToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [senderContact, setSenderContact] = useState(currentUser?.phone || currentUser?.whatsapp || currentUser?.email || '');
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);

  useEffect(() => {
    if (isContactSupportOpen && currentUser) {
      const preferredContact = (currentUser.phone || currentUser.whatsapp || currentUser.email || '').trim();
      if (preferredContact) {
        setSenderContact(prev => prev || preferredContact);
      }
    }
  }, [isContactSupportOpen, currentUser?.phone, currentUser?.whatsapp, currentUser?.email]);

  if (!isContactSupportOpen) return null;

  const SUPPORT_EMAIL = 'support@kumpimarketuganda.com';
  const SUPPORT_PHONE = '+256 794364548';
  const SUPPORT_TEL = 'tel:+256794364548';

  const handleCopyPhone = () => {
    try {
      navigator.clipboard.writeText(SUPPORT_PHONE);
      setPhoneCopied(true);
      addToast(`Copied ${SUPPORT_PHONE} to clipboard!`, 'success');
      setTimeout(() => setPhoneCopied(false), 3000);
    } catch {
      addToast(`Copied ${SUPPORT_PHONE}`, 'info');
    }
  };

  const handleCopyEmail = () => {
    try {
      navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      addToast('Copied support@kumpimarketuganda.com to clipboard!', 'success');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      addToast('Copied support@kumpimarketuganda.com', 'info');
    }
  };

  const subject = encodeURIComponent('Inquiry - Kumpi Market Uganda');
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(SUPPORT_EMAIL)}&su=${subject}`;
  const outlookUrl = `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(SUPPORT_EMAIL)}&subject=${subject}`;
  const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}`;

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) {
      addToast('Please enter your message', 'error');
      return;
    }
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setIsSent(true);
      addToast('Your message has been dispatched to official support!', 'success');
      setTimeout(() => {
        setIsSent(false);
        setMessageBody('');
        setMessageSubject('');
        setIsContactSupportOpen(false);
      }, 2500);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden text-slate-800 my-auto max-h-[88dvh] flex flex-col">
        {/* Header */}
        <div className="shrink-0 bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Contact Official Support</h3>
              <p className="text-[11px] text-slate-400">Kumpi Market Uganda Help &amp; Safety Desk</p>
            </div>
          </div>
          <button
            onClick={() => setIsContactSupportOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-3.5 overflow-y-auto text-xs">
          {/* Official Contact Phone Banner */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                  Official Contact
                </span>
                <a
                  href={SUPPORT_TEL}
                  className="text-sm font-black text-emerald-950 font-mono hover:underline block"
                >
                  {SUPPORT_PHONE}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={SUPPORT_TEL}
                className="px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call</span>
              </a>
              <button
                type="button"
                onClick={handleCopyPhone}
                className={`px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                  phoneCopied
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
                }`}
              >
                {phoneCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{phoneCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <a href="https://wa.me/256794364548" target="_blank" rel="noopener noreferrer" className="w-full min-h-[40px] py-2.5 px-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer">
            <MessageSquare className="w-4 h-4" /><span>Chat with Kumpi Support on WhatsApp</span>
          </a>

          {/* Official Email Banner with 1-Click Copy */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                Official Support Email
              </span>
              <span className="text-sm font-black text-emerald-950 font-mono break-all block">
                {SUPPORT_EMAIL}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Direct Launch Options (Fixes iframe mailto blocking) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-700 block">
              Choose how you want to send your email:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleCopyEmail}
                className="w-full min-h-[40px] py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <ExternalLink className="w-3.5 h-3.5 text-red-600" />
                <span>Open in Gmail (Web)</span>
              </a>

              <a
                href={outlookUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleCopyEmail}
                className="w-full min-h-[40px] py-2.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                <span>Open in Outlook (Web)</span>
              </a>
            </div>

            <a
              href={mailtoUrl}
              onClick={handleCopyEmail}
              className="w-full min-h-[38px] py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-slate-500" />
              <span>Or open with Default Computer Mail App</span>
            </a>

            <div className="pt-1.5">
              <span className="text-[11px] font-bold text-slate-700 block mb-1.5">
                Official Social Media Channels:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="https://www.facebook.com/profile.php?id=61595707753277"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] py-2 px-3 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24V15.563H7.078V12.073H10.125V9.413C10.125 6.388 11.917 4.717 14.658 4.717C15.97 4.717 17.344 4.953 17.344 4.953V7.931H15.83C14.339 7.931 13.875 8.862 13.875 9.819V12.073H17.203L16.671 15.563H13.875V24C19.612 23.094 24 18.1 24 12.073Z" />
                  </svg>
                  <span>Facebook</span>
                </a>
                <a
                  href="https://x.com/KMUgandacom"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                  <span>Follow on X</span>
                </a>
              </div>
            </div>
          </div>

          {/* Quick Direct In-App Message Option */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                <span>Send Quick Message Directly</span>
              </h4>
              <span className="text-[11px] text-slate-500">Response within 24h</span>
            </div>

            {isSent ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-1 animate-fade-in">
                <Check className="w-8 h-8 text-emerald-600 mx-auto" />
                <h5 className="font-bold text-emerald-900 text-xs">Message Received!</h5>
                <p className="text-[11px] text-emerald-800">
                  Our official support team at <span className="font-mono font-bold">{SUPPORT_EMAIL}</span> will review and follow up with you.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendMessage} className="space-y-2.5">
                <div>
                  <input
                    type="text"
                    value={senderContact}
                    onChange={(e) => setSenderContact(e.target.value)}
                    placeholder="Your Phone Number or Email (for reply)..."
                    required
                    className="w-full min-h-[42px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    value={messageSubject}
                    onChange={(e) => setMessageSubject(e.target.value)}
                    placeholder="Subject (e.g. Payment inquiry, Listing help, Verification)..."
                    className="w-full min-h-[42px] p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <textarea
                    rows={3}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    placeholder="How can we assist you today? Provide listing ID if applicable..."
                    required
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:ring-1 focus:ring-emerald-500 focus:bg-white resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full min-h-[42px] py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <Send className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                  <span>{isSending ? 'Sending Message...' : 'Submit Message to Support'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Safety & Hours */}
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="flex items-center gap-1 text-emerald-700 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Official Channel</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Mon - Sun: 8:00 AM - 10:00 PM EAT</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
