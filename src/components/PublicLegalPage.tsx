import React from 'react';
import { ArrowLeft, ShieldCheck, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';

type PublicLegalPageProps = { type: 'privacy' | 'terms' };

const privacySections = [
  { title: '1. Introduction', paragraphs: [
    'Kumpi Market Uganda ("Kumpi Market Uganda", "we", "our" or "us") operates an online classified marketplace that connects buyers and sellers across Uganda.',
    'This Privacy Policy explains the personal information that may be collected when you visit the website, create an account, publish an advertisement, purchase a listing package, communicate with another user or contact support.',
    'Where applicable law requires consent, we will request it separately. Using the website does not by itself mean that you have consented to every optional form of processing.'
  ]},
  { title: '2. Information we may collect', paragraphs: [
    'Depending on the features you use, information may include your name, email address, telephone number, Google authentication profile details, account type, profile information and account status.',
    'If you publish an advertisement, information may include its title, description, price, category, photographs, location, contact details and publication or expiry information.',
    'Payment records may include transaction references, amounts, dates, payment status, selected provider and related account or listing references. Payments are processed by independent payment providers under their own terms and privacy policies. Kumpi Market Uganda does not ask users to disclose mobile money PINs or passwords.',
    'Technical information such as device, browser, IP address, log and security-event information may be processed to operate, protect and troubleshoot the platform.'
  ]},
  { title: '3. How information is used', paragraphs: [
    'Information may be used to create and maintain accounts, authenticate users, publish and manage advertisements, facilitate buyer-seller communication, process and reconcile package payments, provide support, prevent fraud and abuse, enforce platform rules, maintain security and meet legal obligations.',
    'Public listing information is visible to visitors as part of the marketplace. Do not place confidential information or another person’s personal information in a public advertisement.'
  ]},
  { title: '4. Service providers and sharing', paragraphs: [
    'Kumpi Market Uganda uses third-party infrastructure and service providers to support authentication, hosting, storage, security and payment processing. These providers may process information as needed to provide their services and are subject to their own applicable policies.',
    'Information may also be disclosed where required by law, to respond to lawful requests, protect users or the platform, investigate suspected fraud, or enforce our terms. We do not describe public listing information as private.'
  ]},
  { title: '5. Storage, security and retention', paragraphs: [
    'We use technical and organisational measures intended to protect account and platform information. No online service can guarantee absolute security.',
    'We retain information for as long as reasonably necessary for the purposes described in this policy, including account operation, transaction records, security, dispute handling and legal compliance. Retention periods may vary according to the type of information and applicable requirements.',
    'If you submit optional feedback on an Information Centre article or FAQ, we store the page identifier, your helpfulness choice, any comment you provide and the submission time. We do not request your name or Kumpi Market Uganda account. A temporary one-way hash derived from your network address and the date is used in a separate rate-limit record to reduce abuse; the feedback tables do not store your raw network address. Feedback comments older than 180 days are pruned when the feedback service next processes a submission. Please do not include passwords, wallet PINs, verification codes or other sensitive personal information in feedback.'
  ]},
  { title: '6. Your choices and requests', paragraphs: [
    'You should keep your account details accurate and protect your sign-in credentials. Do not share passwords, verification codes or mobile money PINs.',
    'You may contact Kumpi Market Uganda to ask about personal information, request correction or raise a privacy concern. Requests may require reasonable verification before action is taken, and some records may need to be retained where the law permits or requires it.'
  ]},
  { title: '7. Children and third-party services', paragraphs: [
    'The marketplace is not intended for children to use independently. A parent or guardian should contact us if they believe a child has provided personal information.',
    'Links to or integrations with third-party services are governed by the relevant provider’s own terms and privacy notices.'
  ]},
  { title: '8. Changes and contact', paragraphs: [
    'We may update this Privacy Policy when our services, practices or legal requirements change. The current version will be published on this page with its effective date.',
    'For privacy questions or data protection requests, contact support@kumpimarketuganda.com or call +256 794 364548.'
  ]}
];

const termsSections = [
  { title: '1. Agreement and eligibility', paragraphs: [
    'These Terms and Conditions govern access to and use of the Kumpi Market Uganda website and marketplace. By creating an account, browsing listings, publishing advertisements or using platform services, you agree to these terms. If you do not agree, do not use the platform.',
    'You must provide accurate information, use the platform lawfully and have the legal capacity required to enter into an agreement.'
  ]},
  { title: '2. Marketplace role', paragraphs: [
    'Kumpi Market Uganda is a classified marketplace that helps buyers and sellers discover advertisements and communicate. Unless expressly stated otherwise, Kumpi Market Uganda is not the seller, buyer, manufacturer, delivery company or guarantor of goods and services advertised by users.',
    'Users are responsible for independently checking products, sellers, prices, condition, ownership, licences, delivery arrangements and other details before making a transaction.'
  ]},
  { title: '3. Accounts and security', paragraphs: [
    'You are responsible for activity carried out through your account and for keeping your sign-in credentials and verification information secure. Do not impersonate another person, create misleading accounts or share passwords, wallet PINs or authentication codes.',
    'Notify Kumpi Market Uganda promptly if you suspect unauthorised access or misuse of your account.'
  ]},
  { title: '4. Advertisements and prohibited conduct', paragraphs: [
    'Advertisers must have the right and authority to offer the advertised goods or services. Listings must be genuine, accurate, current and placed in an appropriate category. Images and descriptions must not mislead users or infringe another person’s rights.',
    'Do not publish illegal goods or services, stolen or counterfeit goods, fraudulent offers, prohibited weapons, controlled substances, harmful content, personal information without authority, spam or deceptive advertisements.',
    'Kumpi Market Uganda may review, reject, hide or remove advertisements that breach these terms, applicable law or platform policies. Accounts may be restricted or suspended for serious or repeated violations.'
  ]},
  { title: '5. Buyer and seller transactions', paragraphs: [
    'Buyers and sellers are responsible for agreeing on price, payment, collection, delivery, inspection, warranties and any other transaction conditions directly with each other.',
    'Use caution when meeting, paying or sharing information. Verify goods and payment confirmations independently. Kumpi Market Uganda does not guarantee that a user, listing, product, service or transaction is genuine, safe or completed.'
  ]},
  { title: '6. Listing packages and payments', paragraphs: [
    'Some advertising features may require payment for a listing package. Package prices, duration, posting limits and included features are displayed on the platform and may vary by package.',
    'A paid package does not guarantee a sale, a particular number of views or uninterrupted publication of a listing that violates platform rules. Listing visibility and package benefits are subject to the package terms and expiry rules shown at purchase.',
    'Payment processing may be provided by third-party providers. Their processing terms may also apply. Users must never provide mobile money PINs or account passwords to Kumpi Market Uganda or another user.'
  ]},
  { title: '7. Intellectual property and user content', paragraphs: [
    'You must have the rights or permissions needed to upload and publish content. You retain responsibility for the content you submit and grant Kumpi Market Uganda permission to host and display it as necessary to operate the marketplace and the features you choose to use.',
    'Do not copy, misuse or publish content that infringes another person’s intellectual property, privacy or other rights.'
  ]},
  { title: '8. Availability, enforcement and liability', paragraphs: [
    'We may update, suspend or change platform features for operational, security, legal or maintenance reasons. We aim to keep the service available but do not promise uninterrupted or error-free operation.',
    'To the extent permitted by applicable law, Kumpi Market Uganda is not responsible for disputes or losses arising from users’ independent transactions, inaccurate user listings, third-party services or events outside our reasonable control. Nothing in these terms excludes liability that cannot legally be excluded under Ugandan law.',
    'We may preserve relevant records and cooperate with lawful requests from competent authorities.'
  ]},
  { title: '9. Privacy, changes and governing law', paragraphs: [
    'Our Privacy Policy explains how personal information may be handled and should be read together with these terms.',
    'We may revise these terms from time to time. Updated terms will be published on this page with a revised effective date. Continued use after changes take effect constitutes acceptance to the extent permitted by law.',
    'These Terms and Conditions are governed by the laws of the Republic of Uganda. Disputes shall be handled by the competent courts of Uganda.'
  ]},
  { title: '10. Contact', paragraphs: [
    'For questions or complaints about these terms, contact support@kumpimarketuganda.com or call +256 794 364548.'
  ]}
];

export const PublicLegalPage: React.FC<PublicLegalPageProps> = ({ type }) => {
  const { setCurrentView } = useApp();
  const isPrivacy = type === 'privacy';
  const sections = isPrivacy ? privacySections : termsSections;
  const heading = isPrivacy ? 'Privacy Policy' : 'Terms and Conditions';
  const Icon = isPrivacy ? ShieldCheck : FileText;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:py-10">
      <button type="button" onClick={() => setCurrentView('home')} className="mb-5 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100">
        <ArrowLeft className="h-4 w-4" /> Back to Kumpi Market Uganda
      </button>
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <header className="mb-7 border-b border-slate-200 pb-5">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon className="h-6 w-6" /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Kumpi Market Uganda</p>
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">{heading}</h1>
            </div>
          </div>
          <p className="text-sm text-slate-600">Effective date: 1 December 2026 · Last updated: 20 December 2026</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {isPrivacy
              ? 'This policy describes how Kumpi Market Uganda handles information when you use the marketplace.'
              : 'These terms explain the rules for using Kumpi Market Uganda and its classified marketplace services.'}
          </p>
        </header>
        <div className="space-y-7">
          {sections.map(section => (
            <section key={section.title}>
              <h2 className="mb-2 text-base font-extrabold text-slate-900">{section.title}</h2>
              <div className="space-y-3 text-sm leading-7 text-slate-700">
                {section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              </div>
            </section>
          ))}
        </div>
        <nav aria-label="Other legal pages" className="mt-8 flex flex-wrap gap-4 border-t border-slate-200 pt-5 text-sm font-semibold">
          <a href="/privacy-policy" className="text-emerald-700 hover:underline">Privacy Policy</a>
          <a href="/terms" className="text-emerald-700 hover:underline">Terms and Conditions</a>
          <a href="/community-guidelines" className="text-emerald-700 hover:underline">Community Guidelines</a>
        </nav>
      </article>
    </main>
  );
};
