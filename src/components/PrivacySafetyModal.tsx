import React, { useState, useEffect } from 'react';
import { useApp, PrivacySafetyTab } from '../context/AppContext';
import { api } from '../lib/api';
import {
  X,
  Shield,
  FileText,
  Lock,
  Mail,
  Download,
  Trash2,
  Send,
  CheckCircle2,
  AlertTriangle,
  UserCheck
} from 'lucide-react';

export const PrivacySafetyModal: React.FC = () => {
  const {
    isPrivacySafetyOpen,
    setIsPrivacySafetyOpen,
    privacySafetyTab,
    setPrivacySafetyTab,
    currentUser,
    refreshCurrentUser,
    setCurrentView,
    addToast
  } = useApp();

  const [isExporting, setIsExporting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [isRequestingDelete, setIsRequestingDelete] = useState(false);

  const [contactType, setContactType] = useState<'privacy' | 'complaint' | 'data_request' | 'contact'>('privacy');
  const [contactName, setContactName] = useState(currentUser?.name || '');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || '');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setContactName((prev) => prev || currentUser.name || '');
      setContactEmail((prev) => prev || currentUser.email || '');
      setContactPhone((prev) => prev || currentUser.phone || '');
    }
  }, [currentUser]);

  if (!isPrivacySafetyOpen) return null;

  const tabs: { id: PrivacySafetyTab; label: string; icon: React.ComponentType<any> }[] = [
    { id: 'privacy', label: 'Privacy Policy', icon: Shield },
    { id: 'terms', label: 'Terms & Conditions', icon: FileText },
    { id: 'security', label: 'Privacy & Security', icon: Lock },
    { id: 'contact', label: 'Contact & Complaints', icon: Mail }
  ];

  const handleExportMyData = async () => {
    if (!currentUser?.id) {
      addToast('Please sign in first to download your account data.', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const data = await api.exportMyData();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kumpi-market-data-${currentUser.id.slice(0, 8)}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast('Your account data JSON file has been downloaded.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Unable to export account data.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleRequestDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id) {
      addToast('Please sign in first to submit an account deletion request.', 'error');
      return;
    }
    setIsRequestingDelete(true);
    try {
      await api.requestAccountDeletion(deletionReason.trim() || 'User requested account deletion');
      await refreshCurrentUser();
      setShowDeleteConfirm(false);
      setDeletionReason('');
      addToast('Account deletion request submitted. Our team will process it promptly.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not submit account deletion request.', 'error');
    } finally {
      setIsRequestingDelete(false);
    }
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !contactEmail.includes('@')) {
      addToast('Please provide a valid email address so we can respond.', 'error');
      return;
    }
    if (!contactSubject.trim() || !contactMessage.trim()) {
      addToast('Please fill in both the subject and message.', 'error');
      return;
    }
    setIsSubmittingContact(true);
    try {
      const res = await api.submitPrivacyComplaint({
        type: contactType,
        name: contactName.trim() || 'Marketplace User',
        email: contactEmail.trim(),
        phone: contactPhone.trim(),
        subject: contactSubject.trim(),
        message: contactMessage.trim()
      });
      setSubmittedRef(res.request.id);
      setContactSubject('');
      setContactMessage('');
      addToast('Your request has been submitted to Kumpi Market Uganda support.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to submit request.', 'error');
    } finally {
      setIsSubmittingContact(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div
        className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0 relative z-20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                Privacy, Safety &amp; Legal Center
              </h2>
              <p className="text-[11px] text-slate-300">
                Kumpi Market Uganda • Data Protection, Verification &amp; Support
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsPrivacySafetyOpen(false)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2 overflow-x-auto shrink-0 relative z-20 shadow-2xs">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = privacySafetyTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPrivacySafetyTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4 text-xs leading-relaxed text-slate-700 relative z-0 isolate">
          {privacySafetyTab === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-900">Kumpi Market Uganda Privacy Policy</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Effective across kumpimarketuganda.com and the Kumpi Market Uganda Android application.
                </p>
              </div>

              <div className="space-y-3">
                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">1. Information We Collect</h4>
                  <p>
                    When you register with Google Sign-In or Email, we collect only the necessary account details: your full name, email address, phone number, region and district in Uganda, and account type (Regular or Business). Buyers never need to upload identity documents.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">2. Optional Seller Identity Verification</h4>
                  <p>
                    Sellers may optionally submit a National ID photo inside their Dashboard to earn a Verified Seller Badge. Uploaded verification documents are kept private, accessible only to authorized platform administrators for manual review, and are never shown publicly.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">3. How We Store &amp; Protect Your Data</h4>
                  <p>
                    Authentication is handled securely via Google / Email sign-in. Your account profile is protected separately from public marketplace listings, allowing seamless account recovery across web and Android devices.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">4. Your Privacy Rights</h4>
                  <p>
                    You may update your phone number, region, district, or business name anytime in your Dashboard, download a full JSON copy of your stored data, or request permanent account deletion.
                  </p>
                </section>
              </div>
            </div>
          )}

          {privacySafetyTab === 'terms' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    TERMS AND CONDITIONS – KUMPI MARKET UGANDA
                  </h3>
                  <p className="text-[11px] font-semibold text-emerald-800 mt-0.5">
                    Effective Date: 1 December 2026
                  </p>
                </div>
                <p>
                  Welcome to Kumpi Market Uganda. These Terms and Conditions govern your access to and use of our website,{' '}
                  <a
                    href="https://www.kumpimarketuganda.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    https://www.kumpimarketuganda.com/
                  </a>
                  , and any services provided through our platform.
                </p>
                <p>
                  By registering an account, browsing listings, posting advertisements or using any of our services, you agree to these Terms and Conditions. If you do not agree, please discontinue using our platform.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    title: '1. ABOUT KUMPI MARKET UGANDA',
                    paragraphs: [
                      'Kumpi Market Uganda is an online classified advertising marketplace that connects buyers and sellers across Uganda.',
                      'Our platform allows individuals, agents and businesses to advertise products and services, discover available listings and communicate directly with potential buyers and sellers.',
                      'Kumpi Market Uganda operates as a marketplace and advertising platform. We do not own, manufacture, stock, sell or deliver products advertised by users.'
                    ]
                  },
                  {
                    title: '2. ACCOUNT REGISTRATION',
                    paragraphs: [
                      'Users may be required to create an account to access certain platform features.',
                      'When registering, you agree to:'
                    ],
                    bullets: [
                      'Provide accurate and truthful personal information.',
                      'Use your own account and not impersonate another person.',
                      'Keep your account credentials secure.',
                      'Avoid creating multiple accounts for fraudulent purposes.',
                      'Notify us if you suspect unauthorised access to your account.',
                      'Take responsibility for activities conducted through your account, subject to applicable law.'
                    ],
                    afterBullets: [
                      'We reserve the right to suspend or terminate accounts involved in fraudulent, abusive or prohibited activities.'
                    ]
                  },
                  {
                    title: '3. POSTING ADVERTISEMENTS',
                    paragraphs: [
                      'Users may advertise products and services through the listing packages available on Kumpi Market Uganda.',
                      'By submitting an advertisement, you confirm that:'
                    ],
                    bullets: [
                      'You have the legal right to advertise the product or service.',
                      'The information provided is accurate and not misleading.',
                      'The photographs represent the actual advertised product reasonably accurately.',
                      'The advertised product is legally available for sale.',
                      'Your advertisement does not violate applicable Ugandan laws.'
                    ],
                    afterBullets: [
                      'Kumpi Market Uganda reserves the right to review, reject, hide or remove advertisements that violate our policies or these Terms and Conditions.',
                      'Submitting an advertisement does not guarantee its approval or publication.'
                    ]
                  },
                  {
                    title: '4. LISTING PACKAGES AND PAYMENTS',
                    paragraphs: [
                      'Kumpi Market Uganda may provide different advertising packages, including Standard, Featured, Boosted, Agent, Business Pro, Business Golden and Diamond packages.',
                      'Package prices, advertising periods, listing limits and promotional benefits will be displayed on the platform.',
                      'By purchasing a package, you agree that:'
                    ],
                    bullets: [
                      'You will pay the displayed package price.',
                      'Payments must be made through the supported payment methods.',
                      'A listing will only be activated after successful payment verification.',
                      'Listing fees are payments for advertising services, not payments for the advertised products.',
                      'Promotional offers may be subject to additional conditions.'
                    ],
                    afterBullets: [
                      'Kumpi Market Uganda does not charge commission on transactions independently completed between buyers and sellers.'
                    ]
                  },
                  {
                    title: '5. LISTING EXPIRATION AND RENEWAL',
                    paragraphs: [
                      'Unless otherwise stated in a particular package, advertisements remain active for 30 days after activation.',
                      'After expiration, an advertisement may be removed from public search results.',
                      'A renewal grace period of three days may apply. If the advertisement is not renewed within the applicable period, it may be permanently deleted.',
                      'Users are responsible for monitoring their listing expiration dates and renewing their advertisements when necessary.'
                    ]
                  },
                  {
                    title: '6. PAYMENT ISSUES AND REFUNDS',
                    paragraphs: [
                      'If a payment is deducted but a listing is not activated, users should contact our support team with the relevant transaction reference.',
                      'Duplicate payments, failed transactions and incorrect payment processing will be investigated.',
                      "Refund requests will be reviewed in accordance with applicable law, the circumstances of the transaction and the relevant payment provider's procedures.",
                      'Nothing in these terms removes any refund or consumer rights that users are legally entitled to.'
                    ]
                  },
                  {
                    title: '7. BUYER RESPONSIBILITIES',
                    paragraphs: [
                      'Buyers are responsible for conducting their own checks before purchasing products advertised on Kumpi Market Uganda.',
                      'We encourage buyers to:'
                    ],
                    bullets: [
                      "Verify the seller's identity and contact details.",
                      'Confirm product availability and condition.',
                      'Inspect products before making payment whenever possible.',
                      'Agree on prices and delivery arrangements directly with sellers.',
                      'Avoid sending money to suspicious or unverified individuals.',
                      'Report suspected scams or fraudulent advertisements.'
                    ],
                    afterBullets: [
                      'Buyers should exercise reasonable caution when communicating with sellers or arranging physical meetings.'
                    ]
                  },
                  {
                    title: '8. SELLER RESPONSIBILITIES',
                    paragraphs: [
                      'Sellers are responsible for the products and services they advertise.',
                      'Sellers agree to:'
                    ],
                    bullets: [
                      'Provide honest and accurate product descriptions.',
                      'Advertise genuine products and services.',
                      'Disclose important product defects or limitations.',
                      'Respect agreed prices and transaction arrangements.',
                      'Communicate honestly with potential buyers.',
                      'Comply with applicable laws and regulations.'
                    ],
                    afterBullets: [
                      'Sellers must not advertise stolen, counterfeit, illegal or prohibited products.'
                    ]
                  },
                  {
                    title: '9. TRANSACTIONS BETWEEN BUYERS AND SELLERS',
                    paragraphs: [
                      'All transactions conducted through connections made on Kumpi Market Uganda are independently arranged between buyers and sellers.',
                      'Kumpi Market Uganda is not a party to these transactions.',
                      'We do not:'
                    ],
                    bullets: [
                      'Own or control products advertised by users.',
                      'Guarantee the quality or authenticity of advertised products.',
                      'Guarantee that buyers will make payments.',
                      'Guarantee that sellers will deliver products.',
                      'Arrange or guarantee private deliveries.',
                      'Provide escrow services for private buyer-seller transactions.',
                      'Guarantee the successful completion of transactions.'
                    ],
                    afterBullets: [
                      'Buyers and sellers are responsible for their own agreements, payments, inspections and delivery arrangements.'
                    ]
                  },
                  {
                    title: '10. PROHIBITED ACTIVITIES',
                    paragraphs: ['Users are strictly prohibited from:'],
                    bullets: [
                      'Advertising stolen or illegally obtained products.',
                      'Posting counterfeit or fraudulent advertisements.',
                      'Impersonating individuals or businesses.',
                      'Uploading misleading product photographs.',
                      'Advertising illegal drugs, prohibited weapons or other unlawful products.',
                      'Using the platform to conduct scams or fraudulent activities.',
                      'Harassing, threatening or abusing other users.',
                      'Attempting to hack, disrupt or damage our systems.',
                      "Accessing another user's account without permission.",
                      'Uploading malicious software or harmful content.',
                      'Using Kumpi Market for money laundering or other unlawful activities.'
                    ],
                    afterBullets: [
                      'We reserve the right to remove prohibited advertisements, restrict accounts and report suspected illegal activities to relevant authorities where appropriate.'
                    ]
                  },
                  {
                    title: '11. ADVERTISEMENT REMOVAL AND ACCOUNT SUSPENSION',
                    paragraphs: [
                      'Kumpi Market Uganda may remove advertisements, restrict features or suspend accounts where users violate these Terms and Conditions.',
                      'Actions may be taken where we identify:'
                    ],
                    bullets: [
                      'Fraudulent or misleading advertisements.',
                      'Repeated violations of platform policies.',
                      'Suspicious account activities.',
                      'Illegal or prohibited products.',
                      'Abuse of other users.',
                      'Attempts to compromise platform security.'
                    ],
                    afterBullets: [
                      'Where reasonably possible, affected users may be informed of the reasons for such actions.'
                    ]
                  },
                  {
                    title: '12. INTELLECTUAL PROPERTY',
                    paragraphs: [
                      'The Kumpi Market Uganda name, logo, branding, website design, software and other platform materials belong to their respective owners and are protected by applicable intellectual property laws.',
                      'Users retain ownership of content they upload.',
                      'By submitting advertisements, photographs and descriptions, you grant Kumpi Market Uganda permission to host, display, reproduce and use that content as reasonably necessary to operate, promote and improve our marketplace.',
                      "You must not upload content that infringes another person's intellectual property rights."
                    ]
                  },
                  {
                    title: '13. PRIVACY AND PERSONAL INFORMATION',
                    paragraphs: [
                      'Kumpi Market Uganda respects the privacy of its users.',
                      'We may collect and process personal information for account registration, authentication, payment verification, customer support, fraud prevention, platform security and other legitimate operational purposes.',
                      'Personal information will be handled in accordance with applicable data protection laws in Uganda.',
                      'Please read our Privacy Policy for further information about how we collect, use, store and protect your personal information.'
                    ]
                  },
                  {
                    title: '14. THIRD-PARTY SERVICES',
                    paragraphs: [
                      'Our platform may rely on third-party services, including authentication providers, payment processors, hosting providers and other technology services.',
                      'Such services may have their own terms, conditions and privacy policies.',
                      'We are not responsible for independent third-party services beyond our reasonable control, subject to applicable law.'
                    ]
                  },
                  {
                    title: '15. PLATFORM AVAILABILITY AND SECURITY',
                    paragraphs: [
                      'We make reasonable efforts to keep Kumpi Market Uganda operational, accessible and secure.',
                      'However, we cannot guarantee that the website or application will always be available, uninterrupted or free from technical errors.',
                      'We reserve the right to perform maintenance, updates and improvements or temporarily suspend services when necessary.'
                    ]
                  },
                  {
                    title: '16. LIMITATION OF LIABILITY',
                    paragraphs: [
                      'To the extent permitted by applicable law, Kumpi Market Uganda shall not be responsible for losses arising from:'
                    ],
                    bullets: [
                      'Disputes between buyers and sellers.',
                      'Fraudulent conduct by platform users.',
                      'False or misleading advertisements submitted by users.',
                      'Product defects or misrepresentation.',
                      'Failed private transactions.',
                      'Delivery arrangements made independently by users.',
                      'Temporary technical interruptions.',
                      'Unauthorised actions by third parties beyond our reasonable control.'
                    ],
                    afterBullets: [
                      'Nothing in these Terms and Conditions excludes liability that cannot legally be excluded under Ugandan law.'
                    ]
                  },
                  {
                    title: '17. CHANGES TO OUR SERVICES',
                    paragraphs: [
                      'We reserve the right to modify, improve, introduce or discontinue features, listing packages, pricing structures and other platform services.',
                      'Where necessary, important changes will be communicated through our website or other appropriate channels.'
                    ]
                  },
                  {
                    title: '18. CHANGES TO THESE TERMS AND CONDITIONS',
                    paragraphs: [
                      'Kumpi Market Uganda may update these Terms and Conditions from time to time to reflect changes in our services, operations or applicable laws.',
                      'Updated terms will be published on our website with a revised effective date.',
                      'Continued use of our platform after updated terms take effect constitutes acceptance of those changes, to the extent permitted by applicable law.'
                    ]
                  },
                  {
                    title: '19. COMPLAINTS AND DISPUTE RESOLUTION',
                    paragraphs: [
                      'Users experiencing problems with accounts, advertisements, payments or other platform services may contact our support team.',
                      'We will make reasonable efforts to investigate and address complaints.',
                      'Disputes arising directly between buyers and sellers should initially be addressed between the parties involved.',
                      'Users remain entitled to seek assistance from relevant Ugandan authorities or competent courts.'
                    ]
                  },
                  {
                    title: '20. GOVERNING LAW',
                    paragraphs: [
                      'These Terms and Conditions shall be governed by and interpreted in accordance with the laws of the Republic of Uganda.',
                      'Any legal disputes relating to these terms shall be handled by the competent courts of Uganda.'
                    ]
                  },
                  {
                    title: '21. CONTACT US',
                    paragraphs: [
                      'If you have questions, complaints or concerns regarding these Terms and Conditions, please contact us:',
                      'Business Name: Kumpi Market Uganda',
                      'Website: https://www.kumpimarketuganda.com/',
                      'Email: support@kumpimarketuganda.com',
                      'Country: Uganda'
                    ]
                  },
                  {
                    title: '22. ACCEPTANCE OF TERMS',
                    paragraphs: [
                      'By creating an account, accessing or using Kumpi Market Uganda, you confirm that you have read, understood and agreed to these Terms and Conditions.',
                      'Thank you for choosing Kumpi Market Uganda.'
                    ]
                  }
                ].map((section) => (
                  <section key={section.title} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <h4 className="font-bold text-slate-900">{section.title}</h4>
                    {section.paragraphs?.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                    {section.bullets && (
                      <ul className="list-disc pl-5 space-y-1 text-slate-700">
                        {section.bullets.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ul>
                    )}
                    {section.afterBullets?.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </section>
                ))}

                <div className="p-3.5 rounded-xl bg-slate-900 text-white text-center space-y-0.5">
                  <p className="font-black tracking-wide text-xs">KUMPI MARKET UGANDA</p>
                  <p className="text-[11px] text-emerald-300 font-semibold">Buy &amp; Sell. Connect. Grow.</p>
                </div>
              </div>
            </div>
          )}

          {privacySafetyTab === 'security' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-900">Privacy, Security &amp; Account Controls</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Manage your account information, download your personal data, or request account deletion.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Update My Info */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-bold text-slate-900 mb-1">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span>Update My Information</span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Edit your phone number, WhatsApp, region, district, business name, or account type anytime without creating a duplicate account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPrivacySafetyOpen(false);
                      setCurrentView('my_dashboard');
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                  >
                    Open My Dashboard Profile
                  </button>
                </div>

                {/* Download My Data */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-bold text-slate-900 mb-1">
                      <Download className="w-4 h-4 text-emerald-600" />
                      <span>Request My Data (Export)</span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Download a structured JSON copy of your profile, listings, wanted requests, receipts, and privacy records.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isExporting || !currentUser?.id}
                    onClick={handleExportMyData}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isExporting ? 'Preparing Download...' : (currentUser?.id ? 'Download My Data (.json)' : 'Sign In to Download Data')}</span>
                  </button>
                </div>
              </div>

              {/* Request Account Deletion */}
              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-bold text-rose-900">
                      <Trash2 className="w-4 h-4 text-rose-600" />
                      <span>Request Account Deletion</span>
                    </div>
                    <p className="text-[11px] text-rose-800 mt-1">
                      Submit a formal request to permanently delete your Kumpi Market Uganda account, profile records, and private documents.
                    </p>
                  </div>
                  {currentUser?.deletionRequestedAt && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold shrink-0">
                      Request Pending
                    </span>
                  )}
                </div>

                {currentUser?.deletionRequestedAt ? (
                  <div className="p-2.5 rounded-lg bg-white border border-amber-200 text-[11px] text-slate-700">
                    Your deletion request was submitted on{' '}
                    <strong>{new Date(currentUser.deletionRequestedAt).toLocaleDateString()}</strong>. Our privacy team will review and finalize it shortly.
                  </div>
                ) : showDeleteConfirm ? (
                  <form onSubmit={handleRequestDeletion} className="space-y-2.5 pt-1">
                    <textarea
                      value={deletionReason}
                      onChange={(e) => setDeletionReason(e.target.value)}
                      rows={2}
                      placeholder="Optional: Tell us why you want to delete your account..."
                      className="w-full px-3 py-2 text-xs bg-white border border-rose-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                    />
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isRequestingDelete}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                      >
                        {isRequestingDelete ? 'Submitting...' : 'Confirm Deletion Request'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    disabled={!currentUser?.id}
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{currentUser?.id ? 'Request Account Deletion' : 'Sign In to Request Deletion'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {privacySafetyTab === 'contact' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-900">Contact &amp; Privacy Complaints</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Send a privacy inquiry, report abuse, or request help directly from Kumpi Market Uganda (<strong>support@kumpimarketuganda.com</strong>).
                </p>
              </div>

              {submittedRef && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Request Received (Ref: {submittedRef})</p>
                    <p className="text-[11px]">
                      We have logged your message in our Privacy &amp; Support queue and will reply to {contactEmail}.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitContact} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Request Category</label>
                    <select
                      value={contactType}
                      onChange={(e) => setContactType(e.target.value as any)}
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="privacy">Privacy Question / Concern</option>
                      <option value="complaint">Safety / Abuse Complaint</option>
                      <option value="data_request">Data Access or Correction Request</option>
                      <option value="contact">General Account Support</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Your Name</label>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Phone Number (Optional)</label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+256 7XX XXX XXX"
                      className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Subject <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    placeholder="Brief summary of your privacy question or complaint"
                    className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Message <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Provide details so our team can investigate and help..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <a
                    href="mailto:support@kumpimarketuganda.com"
                    className="text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    Email: support@kumpimarketuganda.com
                  </a>
                  <button
                    type="submit"
                    disabled={isSubmittingContact}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmittingContact ? 'Sending...' : 'Submit Request'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
