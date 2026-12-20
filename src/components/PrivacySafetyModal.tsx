import React, { useState, useEffect } from 'react';
import { useApp, PrivacySafetyTab } from '../context/AppContext';
import { api } from '../lib/api';
import { GMAIL_ONLY_ERROR, isAllowedGmailEmail } from '../lib/sanitize';
import {
  X,
  Shield,
  FileText,
  Lock,
  Mail,
  Phone,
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
    updateOwnProfile,
    setCurrentView,
    addToast
  } = useApp();

  const [isExporting, setIsExporting] = useState(false);
  const [phoneChangeNumber, setPhoneChangeNumber] = useState('');
  const [isSubmittingPhoneChange, setIsSubmittingPhoneChange] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletionReason, setDeletionReason] = useState('');
  const [isRequestingDelete, setIsRequestingDelete] = useState(false);

  const [contactType, setContactType] = useState<'privacy' | 'complaint' | 'data_request' | 'contact'>('privacy');
  const [contactName, setContactName] = useState(currentUser?.name || '');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || currentUser?.whatsapp || '');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [isSubmittingContact, setIsSubmittingContact] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setContactName((prev) => prev || currentUser.name || '');
      setContactEmail((prev) => prev || currentUser.email || '');
      setContactPhone((prev) => prev || currentUser.phone || currentUser.whatsapp || '');
    }
  }, [currentUser]);

  if (!isPrivacySafetyOpen) return null;

  const tabs: { id: PrivacySafetyTab; label: string; icon: React.ComponentType<any> }[] = [
    { id: 'buyer_protection', label: 'Buyer Protection', icon: Shield },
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

  const handlePhoneChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id) {
      addToast('Please sign in first.', 'error');
      return;
    }
    const cleanPhone = phoneChangeNumber.trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      addToast('Please enter a valid phone number (at least 9 digits).', 'error');
      return;
    }
    setIsSubmittingPhoneChange(true);
    try {
      await updateOwnProfile({ phone: cleanPhone });
      setPhoneChangeNumber('');
      addToast('Your registered phone number has been updated.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not update your registered phone number.', 'error');
    } finally {
      setIsSubmittingPhoneChange(false);
    }
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEmail.trim() || !isAllowedGmailEmail(contactEmail)) {
      addToast(GMAIL_ONLY_ERROR, 'error');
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
    <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[88dvh] flex flex-col text-slate-800"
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
          {privacySafetyTab === 'buyer_protection' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center gap-2 text-emerald-900">
                  <Shield className="h-5 w-5 shrink-0" />
                  <h3 className="text-sm font-black">Buyer Protection &amp; Safety Centre</h3>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-emerald-900">
                  Kumpi Market Uganda helps buyers and sellers discover one another. Private transactions are arranged directly between the parties. Use these steps to reduce risk before sending money or collecting an item.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h4 className="text-xs font-black text-slate-900">Before you pay</h4>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700">
                    <li>Inspect the item in person and test it where practical.</li>
                    <li>Compare the asking price with similar products.</li>
                    <li>Confirm the seller's name, contact details, item condition and availability.</li>
                    <li>Do not send deposits or advance payments to an unknown seller.</li>
                    <li>Never share your mobile-money PIN, password or one-time verification code.</li>
                  </ul>
                </section>
                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h4 className="text-xs font-black text-slate-900">When meeting a seller</h4>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-700">
                    <li>Choose a public, well-lit meeting place.</li>
                    <li>Consider going with someone you trust.</li>
                    <li>Tell someone where you are going and who you are meeting.</li>
                    <li>Do not share unnecessary personal or financial information.</li>
                    <li>Agree on collection or delivery details directly before the transaction.</li>
                  </ul>
                </section>
                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <h4 className="text-xs font-black text-slate-900">Understand verification</h4>
                  <p className="text-[11px] text-slate-700">
                    A Kumpi verified badge indicates that an account has passed the platform's applicable business verification process. It is not a guarantee that a product is genuine, that a seller will deliver, or that a transaction will succeed.
                  </p>
                </section>
                <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                  <h4 className="text-xs font-black text-amber-950">What Kumpi does not guarantee</h4>
                  <p className="text-[11px] text-amber-900">
                    Kumpi Market Uganda is a marketplace that connects users. It does not hold private transaction funds in escrow, guarantee product quality, process buyer-to-seller payments, or operate a delivery service for these transactions.
                  </p>
                </section>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                <h4 className="text-xs font-black text-rose-950">See suspicious activity? Report it.</h4>
                <p className="text-[11px] text-rose-900">
                  Open the listing and use <strong>Report listing</strong>. Choose the closest reason and include clear details. For urgent account or safety concerns, contact support.
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                  <a href="mailto:support@kumpimarketuganda.com" className="text-rose-800 underline">support@kumpimarketuganda.com</a>
                  <a href="tel:+256794364548" className="text-rose-800 underline">+256 794364548</a>
                </div>
              </div>
            </div>
          )}

          {privacySafetyTab === 'privacy' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <h3 className="text-sm font-black text-slate-900">
                  KUMPI MARKET UGANDA – PRIVACY POLICY
                </h3>
                <div className="text-[11px] font-semibold text-emerald-800 space-y-0.5">
                  <p>Effective Date: 1 December 2026</p>
                  <p>Last Updated: 1 December 2026</p>
                </div>
                <div className="text-[11px] text-slate-700 pt-1 space-y-0.5">
                  <p>
                    Website:{' '}
                    <a
                      href="https://www.kumpimarketuganda.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      https://www.kumpimarketuganda.com/
                    </a>
                  </p>
                  <p>
                    Email:{' '}
                    <a
                      href="mailto:support@kumpimarketuganda.com"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      support@kumpimarketuganda.com
                    </a>
                  </p>
                  <p>
                    Contact:{' '}
                    <a
                      href="tel:+256794364548"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>+256 794364548</span>
                    </a>
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  {
                    title: '1. INTRODUCTION',
                    paragraphs: [
                      'Welcome to Kumpi Market Uganda.',
                      'Kumpi Market Uganda ("we", "our", or "us") respects your privacy and is committed to protecting the personal information of everyone who uses our website, services and marketplace platform.',
                      'This Privacy Policy explains how we collect, receive, use, store, process, protect, share and manage personal information when you visit our website, create an account, publish advertisements, purchase listing packages, communicate with other users or otherwise use our services.',
                      'Kumpi Market Uganda operates as an online classified marketplace that connects buyers and sellers across Uganda.',
                      'Our platform allows individuals and businesses to advertise products, discover available goods and services, and communicate directly with other users.',
                      'By using our website or services, you acknowledge that you have read this Privacy Policy.',
                      'Where applicable law requires consent, we will request it separately and will not treat general website usage as consent to every type of data processing.'
                    ]
                  },
                  {
                    title: '2. INFORMATION WE COLLECT',
                    paragraphs: [
                      'We collect only the information reasonably necessary to operate, maintain, secure and improve our marketplace, subject to applicable legal requirements.',
                      'The information we may collect includes:'
                    ],
                    subsections: [
                      {
                        subtitle: '2.1 Personal and Account Information',
                        paragraphs: ['When you register or use Kumpi Market Uganda, we may collect:'],
                        bullets: [
                          'Full name.',
                          'Email address.',
                          'Telephone number.',
                          'Google account identification information.',
                          'Account profile information.',
                          'Account type, such as regular or business.',
                          'Account registration date.',
                          'Account status.',
                          'Login and authentication-related information.'
                        ]
                      },
                      {
                        subtitle: '2.2 Google Sign-In and Authentication Information',
                        paragraphs: [
                          'Kumpi Market Uganda may use Firebase Authentication and Google Sign-In to allow users to create accounts and securely access their accounts.',
                          'When you sign in using Google, we may receive information made available through the authentication process, such as your email address, display name and profile information, depending on your Google account permissions.',
                          'We do not receive your Google account password through Google Sign-In.',
                          'Authentication services are provided through third-party infrastructure, and their processing of information is also subject to their applicable privacy policies.'
                        ]
                      },
                      {
                        subtitle: '2.3 Location Information',
                        paragraphs: ['We may collect location information that you voluntarily provide, including:'],
                        bullets: [
                          'Country.',
                          'Region.',
                          'District.',
                          'City or town.',
                          'Area or neighbourhood.',
                          "Seller's business location.",
                          'Product collection or delivery location, where provided.'
                        ],
                        afterBullets: [
                          'This information helps buyers discover advertisements relevant to their locations.',
                          "We do not promise that every location displayed on the platform represents a user's precise physical location."
                        ]
                      },
                      {
                        subtitle: '2.4 Listing and Advertisement Information',
                        paragraphs: ['When sellers publish advertisements, we may collect:'],
                        bullets: [
                          'Product or service names.',
                          'Product descriptions.',
                          'Advertised prices.',
                          'Product categories.',
                          'Product photographs.',
                          'Videos, where supported.',
                          'Seller contact information.',
                          'Product condition.',
                          'Availability information.',
                          'Location of the advertised item.',
                          'Listing package information.',
                          'Advertisement publication and expiry dates.'
                        ],
                        afterBullets: [
                          'Information intentionally published in a public advertisement may be visible to website visitors and other users.',
                          'Users should avoid publishing confidential or unnecessary personal information in public advertisements.'
                        ]
                      },
                      {
                        subtitle: '2.5 Payment Information',
                        paragraphs: [
                          'Kumpi Market Uganda may collect and process information relating to payments for advertisement packages and other platform services.',
                          'This may include:'
                        ],
                        bullets: [
                          'Payment transaction references.',
                          'Payment amounts.',
                          'Payment dates and times.',
                          'Payment status.',
                          'Selected payment method.',
                          'Transaction confirmation information.',
                          'Relevant account and listing references.'
                        ],
                        afterBullets: [
                          'Payments may be processed through independent third-party payment providers.',
                          'Where a payment provider processes your mobile money or card information, that provider is responsible for handling the information within its own payment-processing environment.',
                          'Kumpi Market Uganda does not intentionally store complete bank card numbers, card security codes, or mobile money PINs.',
                          'Users should never disclose their mobile money PINs, passwords or authentication codes to Kumpi Market Uganda representatives or other users.'
                        ]
                      },
                      {
                        subtitle: '2.6 Technical and Device Information',
                        paragraphs: ['When you access our website, we may collect technical information, including:'],
                        bullets: [
                          'IP address.',
                          'Browser type and version.',
                          'Device type.',
                          'Operating system.',
                          'Website access times.',
                          'Pages visited.',
                          'General usage information.',
                          'Error reports.',
                          'Security-related logs.',
                          'Session and authentication information.'
                        ],
                        afterBullets: [
                          'This information helps us maintain website performance, identify technical problems and protect our platform.'
                        ]
                      }
                    ]
                  },
                  {
                    title: '3. HOW WE USE YOUR INFORMATION',
                    paragraphs: [
                      'Kumpi Market Uganda uses personal information for legitimate business and operational purposes, including:'
                    ],
                    orderedBullets: [
                      'Creating and managing user accounts.',
                      'Authenticating users and maintaining secure access.',
                      'Publishing and managing advertisements.',
                      'Connecting buyers with sellers.',
                      'Displaying relevant products based on categories and locations.',
                      'Processing listing package payments.',
                      'Confirming successful payment transactions.',
                      'Managing listing subscriptions, renewals and expiry dates.',
                      'Preventing fraudulent accounts and misleading advertisements.',
                      'Investigating suspicious activities and reported violations.',
                      'Responding to customer support requests.',
                      'Communicating important service announcements.',
                      'Improving website functionality and user experience.',
                      'Maintaining platform security.',
                      'Complying with applicable Ugandan laws and lawful regulatory requests.',
                      'Enforcing our Terms and Conditions and other applicable platform policies.'
                    ],
                    afterBullets: [
                      'We will not knowingly use personal information for purposes incompatible with the purposes for which it was collected without an appropriate legal basis.'
                    ]
                  },
                  {
                    title: '4. HOW WE STORE YOUR INFORMATION',
                    paragraphs: [
                      'Kumpi Market Uganda uses third-party technology infrastructure to operate its platform.',
                      'Our infrastructure may include:'
                    ],
                    subsections: [
                      {
                        subtitle: '4.1 Firebase Authentication',
                        paragraphs: [
                          'Firebase Authentication is used to support account registration, authentication and login functionality.',
                          "Authentication information is processed through Google's Firebase services."
                        ]
                      },
                      {
                        subtitle: '4.2 Cloudflare D1',
                        paragraphs: [
                          'Cloudflare D1 is used as part of our database infrastructure to store and manage application information.',
                          'Depending on the information required to operate the platform, this may include:'
                        ],
                        bullets: [
                          'User account records.',
                          'Advertisement information.',
                          'Listing package records.',
                          'Transaction references and payment statuses.',
                          'Account settings.',
                          'Other operational information.'
                        ]
                      },
                      {
                        subtitle: '4.3 Cloudflare R2',
                        paragraphs: [
                          'Cloudflare R2 is used as part of our file and image storage infrastructure.',
                          'It may store uploaded files such as:'
                        ],
                        bullets: [
                          'Product photographs.',
                          'Advertisement images.',
                          'Other files supported by our platform.'
                        ],
                        afterBullets: [
                          'We take reasonable steps to restrict unauthorized access to stored information.',
                          'The actual security of stored information also depends on the configuration and access controls implemented within our systems and service providers.'
                        ]
                      }
                    ]
                  },
                  {
                    title: '5. HOW WE SHARE YOUR INFORMATION',
                    paragraphs: [
                      "Kumpi Market Uganda does not sell users' personal information to third parties.",
                      'However, we may share or disclose certain information in the following circumstances:'
                    ],
                    subsections: [
                      {
                        subtitle: '5.1 With Other Marketplace Users',
                        paragraphs: ['Information that you choose to publish in a public advertisement may be accessible to other users.', 'This may include:'],
                        bullets: [
                          'Seller names or business names.',
                          'Product photographs.',
                          'Product descriptions.',
                          'Advertised prices.',
                          'Advertised locations.',
                          'Seller contact details, where displayed.'
                        ],
                        afterBullets: [
                          'Buyers and sellers may use this information to contact one another and arrange transactions.'
                        ]
                      },
                      {
                        subtitle: '5.2 With Service Providers',
                        paragraphs: [
                          'We may share relevant information with service providers that help us operate our platform.',
                          'These may include:'
                        ],
                        bullets: [
                          'Google Firebase for authentication.',
                          'Cloudflare for database and file storage infrastructure.',
                          'Payment service providers for transaction processing.',
                          'Website security and infrastructure providers.',
                          'Other technical providers necessary to operate our services.'
                        ],
                        afterBullets: [
                          'Such providers should only process personal information for authorized purposes and subject to appropriate contractual, technical and legal safeguards.'
                        ]
                      },
                      {
                        subtitle: '5.3 For Legal and Regulatory Reasons',
                        paragraphs: ['We may disclose information where reasonably necessary to:'],
                        bullets: [
                          'Comply with applicable Ugandan laws.',
                          'Respond to valid legal requests.',
                          'Cooperate with authorized regulatory authorities.',
                          'Investigate suspected fraud or unlawful activities.',
                          'Protect users, Kumpi Market Uganda or other parties from serious harm.'
                        ],
                        afterBullets: [
                          'We will assess the legality and appropriateness of disclosure requests before responding.'
                        ]
                      },
                      {
                        subtitle: '5.4 Business Transfers',
                        paragraphs: [
                          'If Kumpi Market Uganda undergoes a merger, restructuring, acquisition or transfer of business ownership, relevant information may be transferred as part of that transaction, subject to applicable privacy laws and appropriate safeguards.'
                        ]
                      }
                    ]
                  },
                  {
                    title: '6. PUBLIC INFORMATION AND USER RESPONSIBILITIES',
                    paragraphs: [
                      'Kumpi Market Uganda is a classified marketplace.',
                      'Information included in public advertisements may be visible to anyone accessing the website.',
                      'When publishing an advertisement, you understand that information you choose to make public may be viewed, copied, saved or shared by other internet users.',
                      'You are responsible for ensuring that you do not publish:'
                    ],
                    bullets: [
                      'Passwords or authentication codes.',
                      'Mobile money PINs.',
                      'Private financial information.',
                      'Sensitive personal information unrelated to your advertisement.'
                    ],
                    afterBullets: [
                      'We encourage buyers and sellers to communicate carefully and avoid sharing unnecessary personal information.'
                    ]
                  },
                  {
                    title: '7. DATA SECURITY',
                    paragraphs: [
                      'Kumpi Market Uganda takes reasonable technical and organizational measures to protect personal information against unauthorized access, disclosure, alteration, loss, misuse and destruction.',
                      'Our security measures may include:'
                    ],
                    bullets: [
                      'Authentication and account access controls.',
                      'Restricted administrative access.',
                      'Database access restrictions.',
                      'Secure communication through HTTPS.',
                      'File storage access controls.',
                      'Payment verification procedures.',
                      'Monitoring of suspicious activities.',
                      'Security updates and maintenance.',
                      'Backup and recovery procedures, where configured.',
                      'Investigation and handling of reported security incidents.'
                    ],
                    afterBullets: [
                      'No website, database, internet transmission or electronic storage system can be guaranteed to be completely secure.',
                      'Although we work to protect your information, we cannot guarantee absolute security against every possible cyberattack, technical failure or unauthorized activity.',
                      'Users are responsible for keeping their passwords and authentication credentials confidential and reporting suspected unauthorized account access.'
                    ]
                  },
                  {
                    title: '8. DATA RETENTION',
                    paragraphs: [
                      'Kumpi Market Uganda retains personal information only for as long as reasonably necessary for the purposes described in this Privacy Policy, unless a longer retention period is required or permitted by law.',
                      'Different categories of information may be retained for different periods.',
                      'For example:'
                    ],
                    bullets: [
                      'Account information may be retained while an account remains active.',
                      'Advertisement information may be retained while an advertisement is active and for a reasonable period afterwards.',
                      'Payment records may be retained for accounting, transaction verification and legal compliance.',
                      'Security logs may be retained for security monitoring and investigation.'
                    ],
                    afterBullets: [
                      'When personal information is no longer necessary, we will take reasonable steps to delete, anonymize or securely dispose of it, subject to applicable legal requirements and legitimate record-retention needs.'
                    ]
                  },
                  {
                    title: '9. YOUR PRIVACY RIGHTS',
                    paragraphs: [
                      "Subject to applicable law, including Uganda's Data Protection and Privacy Act, 2019, users may have rights concerning their personal information.",
                      'These rights may include:'
                    ],
                    subsections: [
                      {
                        subtitle: '9.1 Right to Access',
                        paragraphs: ['You may request information about the personal information Kumpi Market Uganda holds about you.']
                      },
                      {
                        subtitle: '9.2 Right to Correction',
                        paragraphs: ['You may request correction of inaccurate, incomplete or outdated personal information.']
                      },
                      {
                        subtitle: '9.3 Right to Prevent Unlawful Processing',
                        paragraphs: ['You may request that we stop processing your personal information where the processing is unlawful or otherwise violates your applicable rights.']
                      },
                      {
                        subtitle: '9.4 Right to Withdraw Consent',
                        paragraphs: [
                          'Where processing is based on your consent, you may withdraw that consent.',
                          'Withdrawal does not affect the lawfulness of processing that occurred before the withdrawal.'
                        ]
                      },
                      {
                        subtitle: '9.5 Right to Request Deletion',
                        paragraphs: [
                          'You may request deletion of personal information where applicable law provides that right.',
                          'Some information may need to be retained where there is a valid legal obligation or another lawful reason.'
                        ]
                      },
                      {
                        subtitle: '9.6 Right to Complain',
                        paragraphs: [
                          "If you believe your personal information has been handled improperly, you may contact Kumpi Market Uganda or raise a complaint with Uganda's Personal Data Protection Office.",
                          'To exercise your privacy rights, contact:',
                          'Email: support@kumpimarketuganda.com',
                          'We may request reasonable information to verify your identity before responding to a privacy request.'
                        ]
                      }
                    ]
                  },
                  {
                    title: '10. ACCOUNT DELETION',
                    paragraphs: [
                      'Users may request the deletion of their Kumpi Market Uganda accounts.',
                      'When a valid account deletion request is received and verified, we will take reasonable steps to delete or anonymize personal information associated with the account, subject to applicable legal retention requirements.',
                      'Please understand that:'
                    ],
                    bullets: [
                      'Some transaction records may need to be retained.',
                      'Certain information may remain in security or backup records for limited periods.',
                      'Public information previously copied or shared by other internet users may not be recoverable.',
                      'Information that must legally be retained will be handled according to applicable law.'
                    ],
                    afterBullets: [
                      'To request account deletion, contact our support team using the official support email.'
                    ]
                  },
                  {
                    title: '11. COOKIES AND SIMILAR TECHNOLOGIES',
                    paragraphs: [
                      'Kumpi Market Uganda may use cookies and similar technologies to support website functionality, security and user experience.',
                      'These technologies may be used for:'
                    ],
                    bullets: [
                      'Maintaining login sessions.',
                      'Remembering user preferences.',
                      'Supporting website security.',
                      'Understanding website performance.',
                      'Improving website functionality.'
                    ],
                    afterBullets: [
                      'Where analytics or advertising technologies are used, we will provide appropriate information and obtain consent where required by law.',
                      'Users may manage cookies through their browser settings. However, disabling certain essential cookies may affect some website features.'
                    ]
                  },
                  {
                    title: '12. THIRD-PARTY SERVICES AND WEBSITES',
                    paragraphs: [
                      'Kumpi Market Uganda may use or link to third-party services, websites and platforms.',
                      'These may include Google services, Cloudflare infrastructure and payment service providers.',
                      'We do not control the privacy practices of independent third-party websites and services.',
                      'Users should review the relevant third-party privacy policies before providing information directly to those providers.',
                      'Relevant policies include:'
                    ],
                    bullets: [
                      'Google Privacy Policy: https://policies.google.com/privacy',
                      'Firebase Privacy and Security Information: https://firebase.google.com/support/privacy',
                      'Cloudflare Privacy Policy: https://www.cloudflare.com/privacypolicy/'
                    ]
                  },
                  {
                    title: '13. INTERNATIONAL DATA PROCESSING',
                    paragraphs: [
                      'Some of the service providers supporting Kumpi Market Uganda may process or store information in countries outside Uganda.',
                      'Where personal information is transferred outside Uganda, Kumpi Market Uganda will take reasonable steps to ensure that the transfer complies with applicable Ugandan data protection requirements.',
                      'This may include assessing the destination, applicable safeguards, service provider arrangements and legal requirements governing international transfers.'
                    ]
                  },
                  {
                    title: "14. CHILDREN'S PRIVACY",
                    paragraphs: [
                      'Kumpi Market Uganda is not intended to encourage children to independently participate in commercial transactions.',
                      'We do not knowingly collect personal information from children in circumstances where doing so would violate applicable law.',
                      'Where we become aware that personal information has been collected unlawfully from a child, we will take appropriate steps to investigate and address the situation.',
                      'Parents or legal guardians who believe that a child has provided personal information without appropriate authorization may contact our support team.'
                    ]
                  },
                  {
                    title: '15. DATA BREACHES AND SECURITY INCIDENTS',
                    paragraphs: [
                      'If Kumpi Market Uganda becomes aware of a personal data breach affecting user information, we will investigate the incident and take reasonable steps to contain, assess and address it.',
                      'Where notification is required by applicable law, we will notify the relevant authorities and affected individuals within the legally required timeframes.',
                      'We may also take additional measures to prevent similar incidents from occurring.',
                      'Users who suspect unauthorized access to their accounts or personal information should report the issue immediately.'
                    ]
                  },
                  {
                    title: '16. DIRECT COMMUNICATION AND MARKETING',
                    paragraphs: [
                      'Kumpi Market Uganda may send users necessary service-related communications, including:'
                    ],
                    bullets: [
                      'Account notifications.',
                      'Payment confirmations.',
                      'Listing status updates.',
                      'Listing expiry reminders.',
                      'Security alerts.',
                      'Important policy updates.',
                      'Customer support responses.'
                    ],
                    afterBullets: [
                      'Where we send promotional or marketing communications, we will respect applicable consent and opt-out requirements.',
                      'Users may unsubscribe from promotional communications where an unsubscribe option is provided.',
                      'Essential account, security and transaction-related messages may still be sent when necessary to operate the service.'
                    ]
                  },
                  {
                    title: '17. CHANGES TO THIS PRIVACY POLICY',
                    paragraphs: [
                      'Kumpi Market Uganda reserves the right to update or amend this Privacy Policy when necessary.',
                      'Changes may be made to reflect:'
                    ],
                    bullets: [
                      'New website features.',
                      'Changes in technology.',
                      'New service providers.',
                      'Changes in data collection practices.',
                      'Changes in applicable laws and regulations.',
                      'Improvements to privacy and security practices.'
                    ],
                    afterBullets: [
                      'When significant changes are made, we will take reasonable steps to inform affected users.',
                      'Where legally required, we will obtain renewed consent before implementing changes that require it.',
                      'The latest version will be published on our official website with its updated effective date.'
                    ]
                  },
                  {
                    title: "18. COMPLIANCE WITH UGANDA'S DATA PROTECTION LAWS",
                    paragraphs: [
                      'Kumpi Market Uganda aims to handle personal information in accordance with applicable data protection and privacy laws in Uganda, including:'
                    ],
                    bullets: [
                      'The Data Protection and Privacy Act, 2019.',
                      'The Data Protection and Privacy Regulations, 2021.',
                      'Other applicable laws and regulatory requirements.'
                    ],
                    afterBullets: [
                      'Users may contact the Personal Data Protection Office (PDPO) in Uganda for information about their rights and available complaint procedures.',
                      'Official website: https://pdpo.go.ug/'
                    ]
                  },
                  {
                    title: '19. CONTACT INFORMATION',
                    paragraphs: [
                      'If you have questions, concerns, requests or complaints regarding this Privacy Policy or the handling of your personal information, please contact us.',
                      'KUMPI MARKET UGANDA',
                      'Website: https://www.kumpimarketuganda.com/',
                      'Email: support@kumpimarketuganda.com',
                      'Subject: Privacy Policy / Data Protection Request',
                      'We will review privacy-related requests and respond within the timeframes required by applicable law.'
                    ]
                  },
                  {
                    title: '20. FINAL NOTICE',
                    paragraphs: [
                      'By accessing or using Kumpi Market Uganda, you acknowledge that you have had the opportunity to read this Privacy Policy.',
                      'Your personal information will be handled according to the purposes, conditions and legal requirements described in this document.',
                      'Kumpi Market Uganda is committed to respecting user privacy, maintaining responsible data-handling practices and continuously improving the protection of personal information.'
                    ]
                  }
                ].map((section: {
                  title: string;
                  paragraphs?: string[];
                  bullets?: string[];
                  orderedBullets?: string[];
                  afterBullets?: string[];
                  subsections?: {
                    subtitle: string;
                    paragraphs?: string[];
                    bullets?: string[];
                    afterBullets?: string[];
                  }[];
                }) => (
                  <section key={section.title} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <h4 className="font-bold text-slate-900">{section.title}</h4>
                    {section.paragraphs?.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                    {section.orderedBullets && (
                      <ol className="list-decimal pl-5 space-y-1 text-slate-700">
                        {section.orderedBullets.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ol>
                    )}
                    {section.bullets && (
                      <ul className="list-disc pl-5 space-y-1 text-slate-700">
                        {section.bullets.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ul>
                    )}
                    {section.subsections?.map((sub) => (
                      <div key={sub.subtitle} className="pt-1.5 pl-2.5 border-l-2 border-emerald-200 space-y-1.5">
                        <h5 className="font-bold text-slate-900 text-[11.5px]">{sub.subtitle}</h5>
                        {sub.paragraphs?.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                        {sub.bullets && (
                          <ul className="list-disc pl-5 space-y-1 text-slate-700">
                            {sub.bullets.map((b, idx) => (
                              <li key={idx}>{b}</li>
                            ))}
                          </ul>
                        )}
                        {sub.afterBullets?.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    ))}
                    {section.afterBullets?.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </section>
                ))}

                <div className="p-3.5 rounded-xl bg-slate-900 text-white text-center space-y-0.5">
                  <p className="font-bold text-[11px] text-slate-200">&copy; 2026 Kumpi Market Uganda. All Rights Reserved.</p>
                  <p className="text-[11px] text-emerald-300 font-semibold">Buy &amp; Sell. Connect. Grow.</p>
                </div>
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
                      'Using Kumpi Market Uganda for money laundering or other unlawful activities.'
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

              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-3">
                <div>
                  <h4 className="text-xs font-black text-slate-900">Change registered phone number</h4>
                  <p className="text-[11px] text-slate-600 mt-1">Current registered number: <strong>{currentUser?.phone || 'Not set'}</strong>. This exact number is used for wallet withdrawals and can be updated anytime without administrator approval.</p>
                </div>
                <form onSubmit={handlePhoneChangeRequest} className="space-y-2">
                  <input type="tel" required value={phoneChangeNumber} onChange={(e) => setPhoneChangeNumber(e.target.value)} placeholder="+256 7XX XXX XXX" className="w-full min-h-[40px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl" />
                  <button type="submit" disabled={isSubmittingPhoneChange || !currentUser?.id} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">{isSubmittingPhoneChange ? 'Updating...' : 'Update phone number'}</button>
                </form>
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
                      Update your registered phone number, WhatsApp, region, district, or business name directly in your profile.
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <a
                      href="tel:+256794364548"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>+256 794364548</span>
                    </a>
                    <a
                      href="mailto:support@kumpimarketuganda.com"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Email: support@kumpimarketuganda.com
                    </a>
                    <a
                      href="https://www.facebook.com/profile.php?id=61595707753277"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#1877F2] hover:underline"
                    >
                      Facebook
                    </a>
                    <a
                      href="https://x.com/KMUgandacom"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-slate-900 hover:underline"
                    >
                      X (@KMUgandacom)
                    </a>
                  </div>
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
