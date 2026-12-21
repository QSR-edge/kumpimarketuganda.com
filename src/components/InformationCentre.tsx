import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { InformationLanguage, articleTranslations, categoryLabels, faqTranslations, uiText } from './informationCentreTranslations';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronRight, ExternalLink, Mail, MessageCircle, Phone, Search, ShieldCheck } from 'lucide-react';

type Article = { slug: string; category: string; title: string; summary: string; sections: { heading: string; body: string[] }[] };

const articles: Article[] = [
  { slug: 'about-kumpi-market-uganda', category: 'about', title: 'About Kumpi Market Uganda', summary: 'What Kumpi Market Uganda is, what it helps people do, and what it does not promise.', sections: [
    { heading: 'A marketplace for direct connections', body: ['Kumpi Market Uganda is an online classified marketplace that helps people discover products and services advertised in Uganda and connect directly with advertisers.', 'Our message is simple: Buy & Sell. Connect. Grow. Kumpi Market Uganda provides a place to discover listings; buyers and sellers communicate and agree on the details of a transaction directly.'] },
    { heading: 'What Kumpi Market Uganda does not claim', body: ['Kumpi Market Uganda is not automatically the seller, buyer, payment custodian, delivery company or guarantor for a transaction between users. A listing or account badge should not be treated as a guarantee that a particular transaction is risk-free.', 'The marketplace started as a project in 2026. Information on this website describes the service and its current operation; it should not be read as a claim of a particular company registration or certification.'] }
  ]},
  { slug: 'how-kumpi-works', category: 'how-it-works', title: 'How Kumpi Market Uganda works', summary: 'A straightforward guide to browsing, contacting advertisers and publishing listings.', sections: [
    { heading: 'For buyers', body: ['Browse public listings, review the description and photos, then contact the advertiser using the contact options shown on the listing.', 'Ask questions, verify important details and agree directly with the seller on price, payment, collection or delivery before committing.'] },
    { heading: 'For sellers', body: ['Create an account, choose the available listing option shown in the platform and follow the instructions to publish an advertisement.', 'Keep your listing accurate and current. Respond honestly to questions and remove or update information that is no longer correct.'] },
    { heading: 'Direct transactions', body: ['Kumpi Market Uganda helps people find one another. Unless a specific service is clearly stated in the platform, the buyer and seller arrange the transaction directly.'] }
  ]},
  { slug: 'accounts-and-registration', category: 'accounts', title: 'Accounts and registration', summary: 'Understand Regular and Business Accounts and how to access your account.', sections: [
    { heading: 'Choose the account type that fits', body: ['A Regular Account is for an individual using the marketplace. A Business Account is for a business advertising through Kumpi Market Uganda and may be subject to Kumpi Market Uganda’s business verification process.', 'Choose the type that accurately describes who is advertising. A Business Account is not automatically verified; only accounts that pass Kumpi Market Uganda’s checks may display the Verified Business Badge.', 'Do not create multiple accounts to evade restrictions or misrepresent who is advertising.'] },
    { heading: 'Sign-in and account security', body: ['Use the sign-in method presented on the official Kumpi Market Uganda website. Keep access to your email and device secure.', 'Never share your password, wallet PIN, one-time password (OTP), verification code or sign-in link with another person—including someone claiming to be support. Kumpi Market Uganda support will not need your password or wallet PIN to investigate a report.'] },
    { heading: 'Account access help', body: ['If you cannot access your account, use the available account-recovery options on the sign-in screen. If you still need help, contact support using the official details on this page.'] }
  ]},
  { slug: 'buying-safely', category: 'buying', title: 'Buying safely on Kumpi Market Uganda', summary: 'Practical checks to make before paying for an item or service.', sections: [
    { heading: 'Check the offer', body: ['Read the full listing, compare details and ask the advertiser clear questions. Request current photos or other reasonable evidence when appropriate.', 'For valuable items, inspect the item in person where practical and verify ownership, condition, specifications and any relevant documents before paying.'] },
    { heading: 'Protect your money and information', body: ['Be cautious of pressure, unusually attractive offers, advance-payment demands and requests to move to suspicious links.', 'Do not share passwords, wallet PINs, OTPs or verification codes. Use payment methods you understand and confirm the recipient and amount before authorising a payment.'] },
    { heading: 'Agree clearly', body: ['Confirm the final price, payment method, collection or delivery arrangements and who is responsible for each step before completing the transaction.', 'If an offer or account appears suspicious, use the in-platform reporting feature and do not proceed until you are comfortable.'] }
  ]},
  { slug: 'selling-and-managing-listings', category: 'selling', title: 'Selling and managing listings', summary: 'Create clear advertisements and keep them accurate.', sections: [
    { heading: 'Create a clear listing', body: ['Use an accurate title, honest description, appropriate category, realistic price and photos that represent the actual item or service.', 'Do not post misleading claims, duplicate spam, prohibited content or material you do not have the right to advertise.'] },
    { heading: 'Keep listings current', body: ['Review your advertisements and update information when availability, price or condition changes. Use the listing controls available in your account to edit, renew or remove a listing.', 'Listing visibility and posting access depend on the package and conditions currently displayed in the platform.'] },
    { heading: 'Follow the rules', body: ['Purchasing a listing slot does not exempt an advertisement from the Community Guidelines. Kumpi Market Uganda may remove content that violates the rules, and users are notified of listing removals or account restrictions with the reason communicated.'] }
  ]},
  { slug: 'listing-packages-and-payments', category: 'packages', title: 'Listing packages and payments', summary: 'Where to check current package details and which mobile-money methods are supported.', sections: [
    { heading: 'Check current package details in the app', body: ['Available listing packages, prices, durations, limits and conditions are shown in the Kumpi Market Uganda platform. Check the live information before purchasing; do not rely on old screenshots or messages quoting prices.', 'A package does not override the Community Guidelines. Listings must remain compliant and may be removed if they violate the rules.'] },
    { heading: 'Payment methods', body: ['The platform currently supports MTN Mobile Money and Airtel Money for relevant package payments. Follow the payment instructions displayed in the official Kumpi Market Uganda platform and verify the amount and prompt before approving.', 'Never share your mobile-money PIN, wallet PIN, OTP or verification code with anyone. Kumpi Market Uganda support does not need these secrets.'] },
    { heading: 'Payment questions', body: ['If a payment appears delayed or its status is unclear, check the transaction status in the platform and contact official support with the transaction reference. Do not pay a second time simply because a page is taking time to update.'] }
  ]},
  { slug: 'business-account-verification', category: 'business-verification', title: 'Business Account verification', summary: 'How Kumpi Market Uganda reviews Business Accounts and what a badge means.', sections: [
    { heading: 'Kumpi Market Uganda performs the review', body: ['Business Account verification is carried out by Kumpi Market Uganda. Google does not verify Kumpi Market Uganda sellers or issue the Kumpi Market Uganda Verified Business Badge.', 'Where appropriate or necessary, Kumpi Market Uganda may ask a business to provide supporting business registration or other relevant documents for review.'] },
    { heading: 'What the badge means', body: ['Only businesses that successfully complete Kumpi Market Uganda’s verification process may display the Verified Business Badge.', 'A badge indicates that the account passed Kumpi Market Uganda’s business verification checks. It is not a guarantee of product quality, delivery, payment safety or the outcome of an individual transaction. Buyers should still carry out their own checks.'] }
  ]},
  { slug: 'delivery-and-collection', category: 'delivery', title: 'Delivery and collection', summary: 'Who arranges delivery, collection, cost and timing.', sections: [
    { heading: 'Arrangements are made directly', body: ['Kumpi Market Uganda does not currently operate, assign or guarantee delivery riders or courier services.', 'The buyer and seller should agree directly on whether an item will be collected or delivered, the method, the cost, the timing and who is responsible for each step.'] },
    { heading: 'Before handing over money or goods', body: ['Confirm the delivery or collection details with the other party. For a collection, choose a sensible meeting arrangement and inspect the item before completing payment where practical.', 'Do not assume a delivery service is provided by Kumpi Market Uganda unless the platform explicitly announces such a service in the future.'] }
  ]},
  { slug: 'safety-scams-and-reporting', category: 'safety', title: 'Safety, scams and reporting', summary: 'Recognise warning signs and report suspicious listings or accounts.', sections: [
    { heading: 'Warning signs', body: ['Be cautious of requests for advance payments under pressure, inconsistent seller details, copied photos, unrealistic prices, suspicious links and requests for secret codes.', 'Never send a password, wallet PIN, OTP or verification code to another person.'] },
    { heading: 'Report inside the platform', body: ['Use the inbuilt reporting feature on the relevant listing or account to report suspicious activity. Include clear, factual information that can help Kumpi Market Uganda understand the concern.', 'Do not post private identity documents, payment credentials or another person’s sensitive information in public comments.'] },
    { heading: 'Review and action', body: ['Kumpi Market Uganda reviews reports and may take action under its Community Guidelines. Review times can vary; no fixed resolution time is promised.'] }
  ]},
  { slug: 'community-guidelines', category: 'guidelines', title: 'Community Guidelines', summary: 'The standards that apply to listings and marketplace activity.', sections: [
    { heading: 'Follow the published rules', body: ['All users must follow Kumpi Market Uganda’s Community Guidelines and Terms & Conditions. Advertisements should be lawful, accurate, relevant and respectful.', 'Do not post prohibited items, fraudulent offers, misleading claims, abusive content, spam or content that infringes another person’s rights.'] },
    { heading: 'Read the full guidelines', body: ['The dedicated Community Guidelines page contains the platform’s detailed rules and prohibited-content requirements. Read it before publishing and whenever you are unsure whether a listing is allowed.'] }
  ]},
  { slug: 'listing-removals-suspensions-and-appeals', category: 'appeals', title: 'Listing removals, suspensions and appeals', summary: 'What happens when content or an account is restricted and how to appeal.', sections: [
    { heading: 'When Kumpi Market Uganda takes action', body: ['Kumpi Market Uganda may remove a listing or restrict an account when it identifies a violation of platform rules or a safety concern. Buying a listing package does not prevent a non-compliant listing from being removed.', 'Kumpi Market Uganda notifies affected users and communicates the reason for a listing removal or account suspension.'] },
    { heading: 'Submit an appeal', body: ['If your account is suspended, use the inbuilt account appeal feature. Explain why you believe the action was incorrect and include relevant account or listing information.', 'For a removed listing, you may request a review through customer support. Do not include passwords, wallet PINs, OTPs or verification codes in an appeal or support message.'] }
  ]},
  { slug: 'ambassador-programme', category: 'ambassador', title: 'Ambassador Programme', summary: 'How direct referrals and ambassador commissions work.', sections: [
    { heading: 'Direct referrals', body: ['The Kumpi Market Uganda Ambassador Programme rewards qualifying activity from people directly referred by an ambassador, according to the programme terms and the commission percentage configured by Kumpi Market Uganda.', 'The arrangement is one level: an ambassador may earn on qualifying package purchases by their direct referrals. It does not extend to people referred by those direct referrals.'] },
    { heading: 'Wallet and withdrawals', body: ['Eligible commissions are reflected in the ambassador wallet. Withdrawal requests are subject to the programme’s current in-app rules, checks and processing arrangements.', 'Check the current dashboard information for applicable conditions. Do not assume a withdrawal is instant or guaranteed before it has been processed.'] }
  ]},
  { slug: 'privacy-and-account-requests', category: 'privacy', title: 'Privacy and account requests', summary: 'How to contact Kumpi Market Uganda about personal information and account deletion.', sections: [
    { heading: 'Use the available account controls', body: ['Use any available in-platform privacy or account option to submit a request. You may also contact official support for help with an account or data request.', 'Kumpi Market Uganda does not publish an unsupported fixed completion time for deletion or other data requests. The handling of a request may depend on the nature of the request and applicable requirements.'] },
    { heading: 'Keep credentials private', body: ['Never send your password, wallet PIN, OTP or verification codes to support. Provide only the information reasonably needed to identify and understand your request.'] }
  ]},
  { slug: 'contact-support', category: 'contact', title: 'Contact Kumpi Market Uganda support', summary: 'Official support channels and expected response times.', sections: [
    { heading: 'Official support contacts', body: ['Email: support@kumpimarketuganda.com', 'Phone and WhatsApp: +256 794364548', 'These are the official support contacts published by Kumpi Market Uganda. Use them if you need help with your account, a listing, a payment question or a platform concern.'] },
    { heading: 'Response times', body: ['A support response may take 24 hours or longer, and in some cases approximately 3–4 business days. This is an estimate, not a guaranteed response or resolution deadline.', 'For suspicious listings or accounts, use the in-platform reporting feature as well.'] },
    { heading: 'Protect your account', body: ['Support will not need your password, wallet PIN, OTP or verification code. Do not share these details with anyone.'] }
  ]}
];

const categories = [
  ['about', 'About Kumpi Market Uganda'], ['how-it-works', 'How it works'], ['accounts', 'Accounts'],
  ['buying', 'Buying'], ['selling', 'Selling'], ['packages', 'Packages & payments'],
  ['business-verification', 'Business verification'], ['delivery', 'Delivery & collection'],
  ['safety', 'Safety & reporting'], ['guidelines', 'Community Guidelines'],
  ['appeals', 'Removals & appeals'], ['ambassador', 'Ambassador Programme'],
  ['privacy', 'Privacy & account requests'], ['contact', 'Contact support']
] as const;

const faqs = [
  ['Does Kumpi Market Uganda sell the products listed?', 'No. Kumpi Market Uganda provides a marketplace for advertisers and buyers to connect. Buyers and sellers agree on the transaction directly.'],
  ['Does Kumpi Market Uganda provide delivery riders?', 'Not currently. Buyers and sellers arrange delivery or collection, including the method, cost and timing, directly.'],
  ['Which payment methods can I use for packages?', 'The platform currently supports MTN Mobile Money and Airtel Money for relevant package payments. Follow the live instructions shown in the platform.'],
  ['Does a Verified Business Badge guarantee a transaction?', 'No. It indicates that the business passed Kumpi Market Uganda’s verification checks. It is not a guarantee of product quality, delivery or transaction outcome.'],
  ['How do I report a suspicious listing?', 'Use the inbuilt reporting feature on the relevant listing or account.'],
  ['How do I appeal an account suspension?', 'Use the inbuilt account appeal feature and explain why you believe the action was incorrect.'],
  ['How can I contact support?', 'Email support@kumpimarketuganda.com or call/WhatsApp +256 794364548. A response may take 24 hours or longer, sometimes around 3–4 business days.']
];

const canonicalBase = 'https://www.kumpimarketuganda.com';
const getRoute = () => window.location.pathname.replace(/\/+$/, '') || '/information-centre';

const FeedbackForm: React.FC<{ articleSlug: string; language: InformationLanguage }> = ({ articleSlug, language }) => {
  const t = uiText[language];
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (helpful === null || status === 'sending') return;
    setStatus('sending');
    setError('');
    try {
      const response = await fetch('/api/information-centre-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleSlug, helpful, comment: comment.trim() })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.error || t.error);
      }
      setStatus('sent');
      setComment('');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : t.error);
    }
  };

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-extrabold text-slate-900">{t.feedbackTitle}</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">{t.feedbackIntro}</p>
      {status === 'sent' ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800"><ShieldCheck className="h-4 w-4" /> {t.thanks}</p>
      ) : (
        <form onSubmit={submit} className="mt-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={helpful === true} onClick={() => setHelpful(true)} className={`rounded-lg border px-4 py-2 text-sm font-bold ${helpful === true ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{t.yes}</button>
            <button type="button" aria-pressed={helpful === false} onClick={() => setHelpful(false)} className={`rounded-lg border px-4 py-2 text-sm font-bold ${helpful === false ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{t.no}</button>
          </div>
          <label className="mt-4 block text-xs font-semibold text-slate-700">{t.optional}
            <textarea value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} rows={3} placeholder={t.comment} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-normal text-slate-800 outline-none focus:border-emerald-600" />
          </label>
          {status === 'error' && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
          <button type="submit" disabled={helpful === null || status === 'sending'} className="mt-3 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{status === 'sending' ? t.sending : t.send}</button>
        </form>
      )}
    </section>
  );
};

export const InformationCentre: React.FC = () => {
  const [path, setPath] = useState(getRoute);
  const [query, setQuery] = useState('');
  const [faqQuery, setFaqQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [language, setLanguage] = useState<InformationLanguage>(() => {
    try { const saved = localStorage.getItem('kmu_information_centre_language'); return saved === 'sw' || saved === 'lg' ? saved : 'en'; } catch { return 'en'; }
  });
  const t = uiText[language];
  useEffect(() => { try { localStorage.setItem('kmu_information_centre_language', language); } catch {} }, [language]);
  const localizedArticles = useMemo(() => articles.map(article => {
    if (language === 'en') return article;
    const translated = articleTranslations[language][article.slug];
    return translated ? { ...article, ...translated } : article;
  }), [language]);
  const localizedCategories = categories.map(([slug]) => [slug, categoryLabels[language][slug] || slug] as const);
  const localizedFaqs = language === 'en' ? faqs : faqTranslations[language];

  useEffect(() => {
    const update = () => { setPath(getRoute()); window.scrollTo(0, 0); };
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);

  useLayoutEffect(() => {
    const article = path.startsWith('/information-centre/article/')
      ? localizedArticles.find(item => item.slug === path.split('/').pop()) : undefined;
    const category = path.startsWith('/information-centre/')
      ? path.split('/').pop() : undefined;
    const categoryName = localizedCategories.find(item => item[0] === category)?.[1];
    const title = article ? article.title : categoryName ? categoryName : 'Help, safety and support';
    document.title = `${title} | Kumpi Market Uganda Information Centre`;
    const description = article?.summary || 'Official information about using Kumpi Market Uganda, marketplace safety, accounts, payments, policies and support.';
    let meta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!meta) { meta = document.createElement('meta'); meta.name = 'description'; document.head.appendChild(meta); }
    meta.content = description;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = canonicalBase + path;
  }, [path, language]);

  const activeArticle = path.startsWith('/information-centre/article/')
    ? localizedArticles.find(item => item.slug === path.split('/').pop()) : undefined;
  const activeCategory = localizedCategories.find(item => item[0] === path.split('/').pop());
  const filteredArticles = useMemo(() => {
    const term = query.trim().toLowerCase();
    return localizedArticles.filter(item => !term || [item.title, item.summary, item.category, ...item.sections.flatMap(section => [section.heading, ...section.body])].join(' ').toLowerCase().includes(term));
  }, [query, localizedArticles]);
  const filteredFaqs = localizedFaqs.filter(([q, a]) => !faqQuery || `${q} ${a}`.toLowerCase().includes(faqQuery.toLowerCase()));

  const navigate = (url: string) => {
    window.history.pushState({ kmuInformationCentre: true }, '', url);
    setPath(getRoute());
    window.scrollTo(0, 0);
  };
  const share = async () => {
    const url = canonicalBase + path;
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2500); }
      else window.prompt('Copy this link', url);
    } catch { /* User cancelled sharing. */ }
  };

  const LinkButton = ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to} onClick={event => { event.preventDefault(); navigate(to); }} className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40">
      <span className="min-w-0">{children}</span><ChevronRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-emerald-700" />
    </a>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <a href="/" className="flex min-w-0 items-center gap-3">
            <img src="/brand-emblem.png" alt="Kumpi Market Uganda" className="h-10 w-10 rounded-full object-contain" />
            <span className="min-w-0"><strong className="block truncate text-sm font-extrabold text-slate-950">Kumpi Market Uganda</strong><span className="block text-xs text-slate-500">Buy &amp; Sell. Connect. Grow.</span></span>
          </a>
          <a href="/" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">{t.back}</a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <section aria-label="Choose language" className="mb-6">
          <div className="grid w-full grid-cols-3 gap-2">
            {([['en', 'English'], ['sw', 'Kiswahili'], ['lg', 'Luganda']] as const).map(([code, label]) => (
              <button key={code} type="button" aria-pressed={language === code} onClick={() => setLanguage(code)} className={`flex min-w-0 items-center justify-center whitespace-nowrap rounded-xl border px-2 py-3 text-xs font-bold transition sm:px-4 sm:text-sm ${language === code ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-500 hover:bg-emerald-50'}`}>
                {label}
              </button>
            ))}
          </div>
        </section>
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-slate-500">
          <a href="/information-centre" onClick={e => {e.preventDefault(); navigate('/information-centre');}} className="hover:text-emerald-700">{t.centre}</a>
          {activeArticle && <><ChevronRight className="h-3 w-3" /><span className="truncate text-slate-700">{activeArticle.title}</span></>}
          {!activeArticle && activeCategory && <><ChevronRight className="h-3 w-3" /><span>{activeCategory[1]}</span></>}
        </nav>

        {activeArticle ? (
          <article className="mx-auto max-w-3xl">
            <button onClick={() => navigate('/information-centre')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950"><ArrowLeft className="h-4 w-4" /> All help topics</button>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">{categoryLabels[language][activeArticle.category] || t.help}</p>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950 leading-tight">{activeArticle.title}</h1>
            <p className="mt-3 text-lg leading-relaxed text-slate-600">{activeArticle.summary}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3 border-y border-slate-200 py-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-700" /> Official Kumpi Market Uganda information</span>
              <div className="ml-auto flex flex-wrap items-center gap-3">
                <a href={`https://wa.me/?text=${encodeURIComponent(document.title + ' ' + canonicalBase + path)}`} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-800 hover:underline">WhatsApp</a>
                <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalBase + path)}`} target="_blank" rel="noopener noreferrer" className="font-bold text-emerald-800 hover:underline">Facebook</a>
                <button onClick={share} className="font-bold text-emerald-800 hover:underline">{copied ? t.copied : t.share}</button>
              </div>
            </div>
            <div className="space-y-7 py-7">
              {activeArticle.sections.map(section => <section key={section.heading}>
                <h2 className="mb-3 text-xl font-extrabold text-slate-900">{section.heading}</h2>
                <div className="space-y-3">{section.body.map((paragraph, index) => <p key={index} className="leading-7 text-slate-700">{paragraph}</p>)}</div>
              </section>)}
            </div>
            {activeArticle.slug === 'community-guidelines' && <a href="/community-guidelines" className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800">{t.readGuidelines} <ExternalLink className="h-4 w-4" /></a>}
            <FeedbackForm articleSlug={activeArticle.slug} language={language} />
            <div className="mt-8 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
              <h2 className="font-extrabold text-slate-900">{t.stillHelp}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-700">{t.contactText}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a href="mailto:support@kumpimarketuganda.com" className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><Mail className="h-4 w-4" /> Email support</a>
                <a href="https://wa.me/256794364548" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-emerald-900"><MessageCircle className="h-4 w-4" /> WhatsApp support</a>
              </div>
            </div>
          </article>
        ) : activeCategory ? (
          <section className="mx-auto max-w-4xl">
            <button onClick={() => navigate('/information-centre')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800"><ArrowLeft className="h-4 w-4" /> All topics</button>
            <h1 className="text-2xl font-black text-slate-950 leading-tight">{activeCategory[1]}</h1>
            <p className="mt-2 text-slate-600">{t.intro}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {localizedArticles.filter(item => item.category === activeCategory[0]).map(item => <LinkButton key={item.slug} to={`/information-centre/article/${item.slug}`}><strong className="block text-sm text-slate-900">{item.title}</strong><span className="mt-1 block text-xs leading-5 text-slate-500">{item.summary}</span></LinkButton>)}
            </div>
          </section>
        ) : (
          <>
            <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-5 py-9 text-white sm:px-9 sm:py-12">
              <div className="max-w-3xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-4 w-4" /> Official help and information</div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">{t.centre === "Information Centre" ? "Kumpi Market Uganda Information Centre" : language === "sw" ? "Kituo cha Taarifa cha Kumpi Market Uganda" : "Ekifo ky’Amawulire ekya Kumpi Market Uganda"}</h1>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200 sm:text-base">{t.intro}</p>
                <label className="mt-6 flex max-w-2xl items-center gap-3 rounded-xl bg-white px-4 py-3 text-slate-500 shadow-lg">
                  <Search className="h-5 w-5 shrink-0" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" aria-label={t.search} />
                </label>
              </div>
            </section>

            {query.trim() ? (
              <section className="mt-9">
                <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-extrabold text-slate-950">{t.results}</h2><span className="text-xs text-slate-500">{filteredArticles.length} {t.topics}</span></div>
                <div className="grid gap-3 sm:grid-cols-2">{filteredArticles.map(item => <LinkButton key={item.slug} to={`/information-centre/article/${item.slug}`}><strong className="block text-sm text-slate-900">{item.title}</strong><span className="mt-1 block text-xs leading-5 text-slate-500">{item.summary}</span></LinkButton>)}</div>
                {!filteredArticles.length && <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{t.noResults}</p>}
              </section>
            ) : (
              <>
                <section className="mt-9">
                  <div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-extrabold text-slate-950">{t.browse}</h2><p className="mt-1 text-sm text-slate-500">{t.choose}</p></div><BookOpen className="h-6 w-6 text-emerald-700" /></div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{localizedCategories.map(([slug, title]) => <LinkButton key={slug} to={`/information-centre/${slug}`}><strong className="text-sm font-bold text-slate-900">{title}</strong><span className="mt-1 block text-xs text-slate-500">{localizedArticles.filter(item => item.category === slug).length} {t.guides}</span></LinkButton>)}</div>
                </section>

                <section className="mt-11 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                  <h2 className="text-xl font-extrabold text-slate-950">{t.faqs}</h2>
                  <p className="mt-1 text-sm text-slate-500">{t.faqIntro}</p>
                  <label className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-500"><Search className="h-4 w-4" /><input value={faqQuery} onChange={e => setFaqQuery(e.target.value)} placeholder={t.searchFaq} className="w-full bg-transparent text-sm text-slate-900 outline-none" /></label>
                  <div className="mt-4 divide-y divide-slate-100">{filteredFaqs.map(([question, answer]) => <details key={question} className="py-3"><summary className="cursor-pointer list-none pr-4 text-sm font-bold text-slate-800 marker:hidden">{question}</summary><p className="mt-2 text-sm leading-6 text-slate-600">{answer}</p></details>)}</div>
                  <FeedbackForm articleSlug="faq" language={language} />
                </section>

                <section className="mt-10 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-6">
                    <h2 className="text-lg font-extrabold text-slate-950">{t.contact}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{t.response}</p>
                    <div className="mt-4 space-y-3 text-sm">
                      <a href="mailto:support@kumpimarketuganda.com" className="flex items-center gap-2 font-semibold text-emerald-900"><Mail className="h-4 w-4" /> support@kumpimarketuganda.com</a>
                      <a href="tel:+256794364548" className="flex items-center gap-2 font-semibold text-emerald-900"><Phone className="h-4 w-4" /> +256 794364548</a>
                      <a href="https://wa.me/256794364548" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-emerald-900"><MessageCircle className="h-4 w-4" /> WhatsApp support</a>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h2 className="text-lg font-extrabold text-slate-950">{t.safety}</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{t.safetyText}</p>
                    <button onClick={() => navigate('/information-centre/safety')} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:underline">{t.readSafety} <ArrowRight className="h-4 w-4" /></button>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} Kumpi Market Uganda. {t.footer}.</span>
          <div className="flex flex-wrap gap-4"><a href="/community-guidelines" className="hover:text-emerald-800">{categoryLabels[language].guidelines}</a><a href="/privacy-policy" className="hover:text-emerald-800">{t.privacy}</a><a href="/terms" className="hover:text-emerald-800">{t.terms}</a><a href="https://www.facebook.com/profile.php?id=61595707753277" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-800">Facebook</a><a href="https://x.com/KMUgandacom" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-800">X</a><a href="/" className="hover:text-emerald-800">{t.marketplace}</a></div>
        </div>
      </footer>
    </div>
  );
};
