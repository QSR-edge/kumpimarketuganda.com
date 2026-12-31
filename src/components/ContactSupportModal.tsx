import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import {
  X, Bot, Send, MessageCircle, Headset, ShieldCheck, Sparkles,
  ExternalLink, WifiOff
} from 'lucide-react';

type ChatMessage = {
  id: string;
  role: 'assistant' | 'customer';
  text: string;
  showHandover?: boolean;
};

const WHATSAPP_URL = 'https://wa.me/256794364548';

const QUICK_QUESTIONS = [
  'How do I create an account?',
  'How do I post an advert?',
  'How do I edit my advert?',
  'How do I avoid scams?'
];

function getApprovedAnswer(question: string): string | null {
  const q = question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  if (/\b(register|registration|sign up|create account|new account)\b/.test(q)) {
    return 'To create an account, choose Register on Kumpi Market Uganda, enter the requested details, and follow the on-screen steps to complete registration.';
  }
  if (/\b(login|log in|sign in|cannot log|can t log|forgot password|password reset)\b/.test(q)) {
    return 'Use the Login option with the email and password linked to your account. If you have forgotten your password, use the password-reset option on the login screen. Never share your password or verification code with anyone.';
  }
  if (/\bgoogle|gmail\b/.test(q)) {
    return 'If Google sign-in is available on your login screen, select Continue with Google and choose the Google account you use for Kumpi Market Uganda.';
  }
  if (/\b(post|upload|publish|place)\b.*\b(advert|listing|product|item)\b|\bhow.*\b(advert|listing)\b/.test(q)) {
    return 'Sign in to your account, choose the option to post an advert, complete the product details and photos, then follow the package and payment instructions shown on the site. Check your advert details before submitting.';
  }
  if (/\b(edit|update|change)\b.*\b(advert|listing|post|product)\b/.test(q)) {
    return 'Open your dashboard, find the advert you want to change, and use its Edit option if it is available. Review your changes before saving.';
  }
  if (/\b(delete|remove)\b.*\b(advert|listing|post)\b/.test(q)) {
    return 'Open your dashboard and find the advert. Use its Delete option if available, and confirm only after checking that you selected the correct advert.';
  }
  if (/\b(package|packages|pricing|price|how much|cost|fee)\b/.test(q)) {
    return 'You can review the current packages and their features in the Packages section of Kumpi Market Uganda. Please rely on the prices displayed there, as package details may change.';
  }
  if (/\b(buy|purchase|contact seller|seller|buyer)\b/.test(q)) {
    return 'Open the advert you are interested in, review its description and seller details, then use the contact options provided on that advert. Confirm the item and seller before making any payment.';
  }
  if (/\b(scam|fraud|safe|safety|cheat|fake seller|report)\b/.test(q)) {
    return 'For your safety, inspect the item and verify the seller before paying. Avoid paying in advance to an unknown person, and never share your mobile-money PIN, password, or one-time verification code. If an advert or seller seems suspicious, use the report option where available.';
  }
  if (/\b(hello|hi|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return 'Hello! Welcome to Kumpi Market Uganda. I can help with registration, login, posting adverts, packages, editing adverts, and marketplace safety. What would you like help with?';
  }

  return null;
}

export const ContactSupportModal: React.FC = () => {
  const { isContactSupportOpen, setIsContactSupportOpen } = useApp();
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hello! 👋 Welcome to Kumpi Market Uganda. I'm your AI support assistant. I can help with registration, accounts, adverts, packages, and marketplace safety. What would you like help with?"
    }
  ]);
  const [humanInfoShown, setHumanInfoShown] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    if (isContactSupportOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 100);
      return () => window.clearTimeout(timer);
    }
  }, [isContactSupportOpen]);

  const addMessage = (message: ChatMessage) => {
    setMessages(previous => [...previous, message]);
  };

  const submitQuestion = (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question) return;
    addMessage({ id: `customer-${Date.now()}`, role: 'customer', text: question });
    setDraft('');
    setIsTyping(true);

    const answer = getApprovedAnswer(question);
    if (answer) {
      window.setTimeout(() => {
        addMessage({ id: `answer-${Date.now()}`, role: 'assistant', text: answer });
        setIsTyping(false);
      }, 3750);
      return;
    }

    window.setTimeout(() => {
      addMessage({
        id: `unknown-${Date.now()}`,
        role: 'assistant',
        text: "I don't have a verified answer for that question yet. I don't want to guess or give you incorrect information. You can choose to chat with a human support representative or contact our team directly on WhatsApp.",
        showHandover: true
      });
      setIsTyping(false);
    }, 3750);
  };

  const handleHumanChat = () => {
    if (humanInfoShown) return;
    setHumanInfoShown(true);
    addMessage({
      id: `human-${Date.now()}`,
      role: 'assistant',
      text: 'The secure in-app live-agent connection is not active yet, so I cannot transfer this conversation to an agent inside the website. To speak to a real person now, please use the official WhatsApp option below.'
    });
  };

  if (!isContactSupportOpen) return null;

  return (
    createPortal(
    <div className="fixed inset-0 z-[2147483647] flex h-[100dvh] w-screen items-stretch justify-stretch bg-white" role="dialog" aria-modal="true" aria-label="Kumpi Market AI Support">
      <section className="flex h-full min-h-0 w-full max-w-none flex-col overflow-hidden border-0 bg-white shadow-none">
        <header className="flex shrink-0 items-center justify-between bg-slate-950 px-4 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold">Kumpi Market Support</h2>
              <p className="text-[11px] text-emerald-300">AI assistant · Always here to help</p>
            </div>
          </div>
          <button type="button" onClick={() => setIsContactSupportOpen(false)} aria-label="Close support chat" className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Official Kumpi support
          </span>
          <span className={`flex items-center gap-1.5 text-[11px] font-semibold ${isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
            {isOnline ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : <WifiOff className="h-3.5 w-3.5" />}
            {isOnline ? 'Online' : 'Offline · AI answers still available'}
          </span>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-scroll overscroll-y-contain touch-pan-y bg-slate-50/70 px-3 py-4 sm:px-4" aria-live="polite">
          {messages.map(message => (
            <div key={message.id} className={`flex ${message.role === 'customer' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-[13px] leading-relaxed shadow-sm ${message.role === 'customer' ? 'rounded-br-md bg-emerald-600 text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-800'}`}>
                {message.role === 'assistant' && <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700"><Sparkles className="h-3 w-3" /> Kumpi AI</div>}
                <p className="whitespace-pre-wrap">{message.text}</p>
                {message.showHandover && (
                  <div className="mt-3 space-y-2">
                    <button type="button" onClick={handleHumanChat} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800">
                      <Headset className="h-4 w-4" /> Chat with a human
                    </button>
                    <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100">
                      <MessageCircle className="h-4 w-4" /> Chat directly on WhatsApp <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start" role="status" aria-label="Kumpi AI is typing">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Kumpi AI</span>
                <style>{`
                  @keyframes kumpiTypingDot {
                    0%, 60%, 100% { transform: translateY(0); opacity: 0.55; }
                    30% { transform: translateY(-6px); opacity: 1; }
                  }
                `}</style>
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="block h-2 w-2 rounded-full bg-emerald-600" style={{ animation: 'kumpiTypingDot 0.9s ease-in-out infinite', animationDelay: '0s', willChange: 'transform, opacity' }} />
                  <span className="block h-2 w-2 rounded-full bg-emerald-600" style={{ animation: 'kumpiTypingDot 0.9s ease-in-out infinite', animationDelay: '0.15s', willChange: 'transform, opacity' }} />
                  <span className="block h-2 w-2 rounded-full bg-emerald-600" style={{ animation: 'kumpiTypingDot 0.9s ease-in-out infinite', animationDelay: '0.3s', willChange: 'transform, opacity' }} />
                </span>
              </div>
            </div>
          )}
          {!messages.some(message => message.role === 'customer') && (
            <div className="pt-1">
              <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Popular questions</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_QUESTIONS.map(question => (
                  <button key={question} type="button" onClick={() => submitQuestion(question)} className="rounded-full border border-emerald-200 bg-white px-3 py-2 text-left text-[11px] font-semibold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-50">
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={event => { event.preventDefault(); submitQuestion(draft); }} className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-3">
          <input
            ref={inputRef}
            value={draft}
            onChange={event => setDraft(event.target.value)}
            placeholder="Type your question here..."
            aria-label="Type your support question"
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
          />
          <button type="submit" disabled={!draft.trim()} aria-label="Send question" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40">
            <Send className="h-4 w-4" />
          </button>
        </form>
        <footer className="shrink-0 bg-white px-3 pb-2 text-center text-[10px] text-slate-400">
          Never share your password, PIN, or one-time verification code.
        </footer>
      </section>
    </div>,
    document.body
    )
  );
};
