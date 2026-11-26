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
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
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
        <div className="px-4 pt-3 pb-2 border-b border-slate-200 bg-slate-50 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = privacySafetyTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPrivacySafetyTab(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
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
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs leading-relaxed text-slate-700">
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
                    Sellers may optionally submit a National ID photo inside their Dashboard to earn a Verified Seller Badge. Uploaded verification documents are stored privately in encrypted Cloudflare R2 storage, accessible only to authorized platform administrators for manual review, and are never shown publicly.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">3. How We Store &amp; Protect Your Data</h4>
                  <p>
                    Authentication is handled securely via Google / Firebase Authentication. Your account profile is stored in a dedicated Cloudflare D1 account database separate from public marketplace listings, allowing seamless account recovery across web and Android devices.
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
              <div>
                <h3 className="text-sm font-black text-slate-900">Terms &amp; Conditions</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Rules for buying, selling, and promoting listings on Kumpi Market Uganda.
                </p>
              </div>

              <div className="space-y-3">
                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">1. Authentic Accounts &amp; Listings</h4>
                  <p>
                    Each email address maintains one permanent account. Sellers must post accurate descriptions, genuine photos, and real UGX pricing for legal goods and services across Uganda.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">2. Account Packages &amp; Fees</h4>
                  <p>
                    Regular accounts access Standard, Featured, Boosted, and Agent listing packages. Business accounts have access to all Regular packages plus Business Pro, Business Golden, and Diamond packages (usable for single-product or multi-product campaigns). All package fees are one-time per listing duration with zero hidden commissions.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">3. Direct Transactions &amp; Buyer Safety</h4>
                  <p>
                    Kumpi Market connects buyers and sellers directly. Always inspect goods in person at a safe, public meeting place before making mobile money or cash payments. Never pay unverified advance fees.
                  </p>
                </section>

                <section className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="font-bold text-slate-900 mb-1">4. Moderation &amp; Enforcement</h4>
                  <p>
                    Administrators reserve the right to remove prohibited or misleading advertisements, revoke verification badges, or suspend accounts that violate marketplace safety rules.
                  </p>
                </section>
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
