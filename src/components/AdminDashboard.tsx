import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Advertisement,
  User,
  PaymentTransaction,
  PrivacyRequest,
  AuditLog,
  AdminPasscodeInfo,
  AdminStats,
  ListingReport,
  PlatformSettings,
  Category
} from '../types';
import { api } from '../lib/api';
import { AdminAmbassadorTab } from './AdminAmbassadorTab';
import { AdminSubscriptionsTab } from './AdminSubscriptionsTab';
import { AdminWorkerTab } from './AdminWorkerTab';
import { ProtectedKycImage } from './ProtectedKycImage';
import {
  Shield,
  Award,
  Users,
  AlertTriangle,
  Image as ImageIcon,
  DollarSign,
  Crown,
  Layers,
  CreditCard,
  Lock,
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  Search,
  Filter,
  RotateCw,
  Trash2,
  ArrowUpRight,
  Smartphone,
  Mail,
  Download,
  Key,
  ExternalLink,
  Sliders,
  ChevronDown,
  ChevronUp,
  Bell,
  Check,
  Sparkles,
  UserCheck,
  UserX,
  AlertCircle,
  Clock,
  Save,
  HelpCircle,
  Menu,
  X,
  Cpu,
  Copy
} from 'lucide-react';

export type AdminTab =
  | 'overview'
  | 'worker'
  | 'ambassador'
  | 'subscriptions'
  | 'users'
  | 'moderation'
  | 'banners'
  | 'pricing'
  | 'categories'
  | 'payments'
  | 'privacy'
  | 'audit'
  | 'security';

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    settings,
    refreshSettings,
    categories,
    refreshCategories,
    addToast,
    triggerDataRefresh,
    setSelectedListingId,
    setCurrentView
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const closeAdminDrawer = () => {
    setIsNavDrawerOpen(false);
    if (!(window as any).__kumpiBackIsDismissing) {
      (window as any).__kumpiSkipNextPop = true;
      window.history.back();
    }
  };

  useEffect(() => {
    if (isNavDrawerOpen) {
      window.history.pushState({ kumpiAdminDrawer: true }, '', window.location.href);
    }
  }, [isNavDrawerOpen]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isNavDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAdminDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNavDrawerOpen]);

  // Stats
  const [stats, setStats] = useState<AdminStats | null>(null);

  // Passcode Security Lock
  const [isLocked, setIsLocked] = useState(false);
  const [passcodeAttempt, setPasscodeAttempt] = useState('');
  const [isVerifyingPasscode, setIsVerifyingPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState('');

  // Users Data
  const [users, setUsers] = useState<User[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'seller' | 'buyer'>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'suspended' | 'banned' | 'pending_onboarding'>('all');
  const [selectedUserForKyc, setSelectedUserForKyc] = useState<User | null>(null);

  // Moderation Data
  const [moderationSubTab, setModerationSubTab] = useState<'pending' | 'reported'>('pending');
  const [pendingListings, setPendingListings] = useState<Advertisement[]>([]);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [processingListingId, setProcessingListingId] = useState<string | null>(null);
  const [rejectionModalListing, setRejectionModalListing] = useState<Advertisement | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');

  // Banners & Boosts
  const [boostedListings, setBoostedListings] = useState<Advertisement[]>([]);
  const [heroNoticeText, setHeroNoticeText] = useState(settings?.heroNotice || '');
  const [isSavingHeroNotice, setIsSavingHeroNotice] = useState(false);

  // Pricing Form
  const [pricingForm, setPricingForm] = useState({
    standardListingFeeUgx: settings?.standardListingFeeUgx || 5000,
    renewalFeeUgx: settings?.renewalFeeUgx || 2000,
    standardDurationDays: settings?.standardDurationDays || 30,
    freePostingEnabled: Boolean(settings?.freePostingEnabled),
    freeBoostEnabled: Boolean(settings?.freeBoostEnabled),
    sandboxMode: Boolean(settings?.sandboxMode),
    hostedCheckoutEnabled: settings?.hostedCheckoutEnabled !== false,
    boostPriceUgx: settings?.boostPriceUgx || 3000,
    ambassadorCommissionPercent: settings?.ambassadorCommissionPercent || 5,
    ambassadorMinWithdrawalUgx: settings?.ambassadorMinWithdrawalUgx || 10000
  });
  const [isSavingPricing, setIsSavingPricing] = useState(false);
  const [isTogglingSandbox, setIsTogglingSandbox] = useState(false);
  const [isTogglingHosted, setIsTogglingHosted] = useState(false);

  // Payments Data
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentProviderFilter, setPaymentProviderFilter] = useState<string>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('all');

  // Privacy Requests Data
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequest[]>([]);
  const [privacyFilter, setPrivacyFilter] = useState<string>('all');

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditSearch, setAuditSearch] = useState('');

  // Passcodes & Worker Code
  const [passcodes, setPasscodes] = useState<AdminPasscodeInfo[]>([]);
  const [newPasscodeLabel, setNewPasscodeLabel] = useState('');
  const [newPasscodeValue, setNewPasscodeValue] = useState('');
  const [isCreatingPasscode, setIsCreatingPasscode] = useState(false);
  const [isDownloadingWorker, setIsDownloadingWorker] = useState<string | null>(null);

  // Initial Security Check
  useEffect(() => {
    const checkSecurity = async () => {
      try {
        const status = await api.getAdminPasscodeStatus();
        if (status.hasPasscode && !status.unlocked && !api.hasInMemoryAdminUnlock()) {
          setIsLocked(true);
        } else {
          setIsLocked(false);
        }
      } catch {
        setIsLocked(false);
      }
    };
    checkSecurity();
  }, []);

  // Sync settings when loaded
  useEffect(() => {
    if (settings) {
      setHeroNoticeText(settings.heroNotice || '');
      setPricingForm({
        standardListingFeeUgx: settings.standardListingFeeUgx || 5000,
        renewalFeeUgx: settings.renewalFeeUgx || 2000,
        standardDurationDays: settings.standardDurationDays || 30,
        freePostingEnabled: Boolean(settings.freePostingEnabled),
        freeBoostEnabled: Boolean(settings.freeBoostEnabled),
        sandboxMode: Boolean(settings.sandboxMode),
        hostedCheckoutEnabled: settings.hostedCheckoutEnabled !== false,
        boostPriceUgx: settings.boostPriceUgx || 3000,
        ambassadorCommissionPercent: settings.ambassadorCommissionPercent || 5,
        ambassadorMinWithdrawalUgx: settings.ambassadorMinWithdrawalUgx || 10000
      });
    }
  }, [settings]);

  // Load Tab Specific Data
  const loadAdminData = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    setIsLoading(true);
    try {
      if (activeTab === 'overview') {
        const statsData = await api.getAdminStats(currentUser);
        setStats(statsData);
      } else if (activeTab === 'users') {
        const usersData = await api.getUsers(currentUser);
        setUsers(usersData);
      } else if (activeTab === 'moderation') {
        const [allAds, reportsData] = await Promise.all([
          api.getListings({}, currentUser),
          api.getReports(currentUser).catch(() => [] as ListingReport[])
        ]);
        setPendingListings(
          allAds.filter((ad) => ad.status === 'pending_moderation' || ad.status === 'draft')
        );
        setReports(reportsData);
      } else if (activeTab === 'banners') {
        const allAds = await api.getListings({}, currentUser);
        setBoostedListings(allAds.filter((ad) => ad.isBoosted || ad.isBannerActive));
      } else if (activeTab === 'payments') {
        const paymentsData = await api.getPayments({}, currentUser);
        setPayments(paymentsData);
      } else if (activeTab === 'privacy') {
        const reqs = await api.getPrivacyRequests(true);
        setPrivacyRequests(reqs);
      } else if (activeTab === 'audit') {
        const logs = await api.getAuditLogs(currentUser);
        setAuditLogs(logs);
      } else if (activeTab === 'security') {
        const passcodeData = await api.listAdminPasscodes().catch(() => ({ passcodes: [] }));
        setPasscodes(passcodeData.passcodes || []);
      }
    } catch (err: any) {
      console.warn('Admin data fetch warning:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isLocked) {
      loadAdminData();
    }
  }, [activeTab, isLocked, currentUser]);

  // Handle Passcode Unlock
  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeAttempt.trim()) return;
    setIsVerifyingPasscode(true);
    setPasscodeError('');
    try {
      await api.verifyAdminPasscode(passcodeAttempt.trim());
      setIsLocked(false);
      setPasscodeAttempt('');
      addToast('Admin panel unlocked successfully.', 'success');
      loadAdminData();
    } catch (err: any) {
      setPasscodeError(err.message || 'Incorrect passcode. Access denied.');
    } finally {
      setIsVerifyingPasscode(false);
    }
  };

  const handleLockPanel = () => {
    api.lockAdminPanel();
    setIsLocked(true);
    addToast('Admin panel locked.', 'info');
  };

  // Moderation Handlers
  const handleApproveListing = async (listingId: string) => {
    if (!currentUser) return;
    setProcessingListingId(listingId);
    try {
      await api.updateListing(listingId, { status: 'active', rejectionReason: undefined }, currentUser);
      setPendingListings((prev) => prev.filter((ad) => ad.id !== listingId));
      triggerDataRefresh();
      addToast('Listing approved and published successfully!', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to approve listing', 'error');
    } finally {
      setProcessingListingId(null);
    }
  };

  const handleRejectListing = async () => {
    if (!currentUser || !rejectionModalListing) return;
    const reason = rejectionReasonInput.trim() || 'Does not meet marketplace quality guidelines.';
    setProcessingListingId(rejectionModalListing.id);
    try {
      await api.updateListing(rejectionModalListing.id, { status: 'rejected', rejectionReason: reason }, currentUser);
      setPendingListings((prev) => prev.filter((ad) => ad.id !== rejectionModalListing.id));
      setRejectionModalListing(null);
      setRejectionReasonInput('');
      triggerDataRefresh();
      addToast('Listing rejected.', 'info');
    } catch (err: any) {
      addToast(err.message || 'Failed to reject listing', 'error');
    } finally {
      setProcessingListingId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    if (!currentUser) return;
    if (!window.confirm('Are you sure you want to permanently delete this listing?')) return;
    setProcessingListingId(listingId);
    try {
      await api.deleteListing(listingId, currentUser);
      setPendingListings((prev) => prev.filter((ad) => ad.id !== listingId));
      triggerDataRefresh();
      addToast('Listing permanently deleted.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to delete listing', 'error');
    } finally {
      setProcessingListingId(null);
    }
  };

  // Users Handlers
  const handleUpdateUserRole = async (userId: string, newRole: 'buyer' | 'seller' | 'admin') => {
    if (!currentUser) return;
    try {
      await api.adminUpdateUser({ userId, role: newRole });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      addToast(`User role updated to ${newRole}.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update user role', 'error');
    }
  };

  const handleUpdateUserStatus = async (
    userId: string,
    status: 'active' | 'suspended' | 'banned',
    reason?: string
  ) => {
    if (!currentUser) return;
    try {
      await api.adminUpdateUser({
        userId,
        accountStatus: status,
        suspensionReason: reason || (status === 'active' ? undefined : 'Violation of community safety policies')
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, accountStatus: status, suspensionReason: status === 'active' ? undefined : reason }
            : u
        )
      );
      addToast(`User account status updated to ${status}.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update user status', 'error');
    }
  };

  const handleUpdateKycStatus = async (userId: string, status: 'approved' | 'rejected') => {
    if (!currentUser) return;
    try {
      await api.adminUpdateUser({
        userId,
        verificationStatus: status,
        isVerified: status === 'approved'
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, verificationStatus: status, isVerified: status === 'approved' } : u
        )
      );
      if (selectedUserForKyc?.id === userId) {
        setSelectedUserForKyc((prev) => (prev ? { ...prev, verificationStatus: status, isVerified: status === 'approved' } : null));
      }
      addToast(`KYC verification status marked as ${status}.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update KYC status', 'error');
    }
  };

  // Banner Handlers
  const handleSaveHeroNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsSavingHeroNotice(true);
    try {
      await api.updateSettings({ ...settings, heroNotice: heroNoticeText.trim(), packages: settings?.packages || {} }, currentUser);
      await refreshSettings();
      addToast('Hero notice updated successfully!', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update hero notice', 'error');
    } finally {
      setIsSavingHeroNotice(false);
    }
  };

  const handleToggleBanner = async (listingId: string, currentActive: boolean) => {
    if (!currentUser) return;
    try {
      await api.adminToggleBanner(listingId, { isBannerActive: !currentActive }, currentUser);
      setBoostedListings((prev) =>
        prev.map((ad) => (ad.id === listingId ? { ...ad, isBannerActive: !currentActive } : ad))
      );
      addToast(`Banner display ${!currentActive ? 'enabled' : 'disabled'} for listing.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to toggle banner', 'error');
    }
  };

  // Pricing Form Handler
  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsSavingPricing(true);
    try {
      const updated = {
        ...settings,
        standardListingFeeUgx: Number(pricingForm.standardListingFeeUgx) || 5000,
        renewalFeeUgx: Number(pricingForm.renewalFeeUgx) || 2000,
        standardDurationDays: Number(pricingForm.standardDurationDays) || 30,
        freePostingEnabled: Boolean(pricingForm.freePostingEnabled),
        freeBoostEnabled: Boolean(pricingForm.freeBoostEnabled),
        sandboxMode: Boolean(pricingForm.sandboxMode),
        hostedCheckoutEnabled: Boolean(pricingForm.hostedCheckoutEnabled),
        boostPriceUgx: Number(pricingForm.boostPriceUgx) || 3000,
        ambassadorCommissionPercent: Number(pricingForm.ambassadorCommissionPercent) || 5,
        ambassadorMinWithdrawalUgx: Number(pricingForm.ambassadorMinWithdrawalUgx) || 10000,
        packages: settings?.packages || {}
      };
      await api.updateSettings(updated, currentUser);
      await refreshSettings();
      addToast('Platform pricing and settings saved successfully!', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setIsSavingPricing(false);
    }
  };

  const handleToggleSandboxMode = async () => {
    if (!currentUser || isTogglingSandbox) return;
    const nextSandboxMode = !Boolean(settings?.sandboxMode);
    setIsTogglingSandbox(true);
    try {
      const updated = {
        ...settings,
        sandboxMode: nextSandboxMode,
        packages: settings?.packages || {}
      };
      await api.updateSettings(updated, currentUser);
      setPricingForm((prev) => ({ ...prev, sandboxMode: nextSandboxMode }));
      await refreshSettings();
      addToast(
        nextSandboxMode
          ? 'Sandbox mode enabled in platform settings.'
          : 'Live payment mode enabled! Settings updated.',
        'success'
      );
    } catch (err: any) {
      addToast(err.message || 'Failed to update payment mode', 'error');
    } finally {
      setIsTogglingSandbox(false);
    }
  };

  const handleToggleHostedCheckout = async () => {
    if (!currentUser || isTogglingHosted) return;
    const currentHosted = settings?.hostedCheckoutEnabled !== false;
    const nextHosted = !currentHosted;
    setIsTogglingHosted(true);
    try {
      const updated = {
        ...settings,
        hostedCheckoutEnabled: nextHosted,
        packages: settings?.packages || {}
      };
      await api.updateSettings(updated, currentUser);
      setPricingForm((prev) => ({ ...prev, hostedCheckoutEnabled: nextHosted }));
      await refreshSettings();
      addToast(
        nextHosted
          ? 'Jjuma Pay Hosted Checkout enabled across all payment flows.'
          : 'Direct In-App Payment enabled (with automatic hosted fallback on gateway errors).',
        'success'
      );
    } catch (err: any) {
      addToast(err.message || 'Failed to update checkout mode', 'error');
    } finally {
      setIsTogglingHosted(false);
    }
  };

  // Passcode Handlers
  const handleCreatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPasscodeLabel.trim() || !newPasscodeValue.trim()) return;
    setIsCreatingPasscode(true);
    try {
      const res = await api.createAdminPasscode(newPasscodeLabel.trim(), newPasscodeValue.trim());
      setPasscodes((prev) => [res.passcode, ...prev]);
      setNewPasscodeLabel('');
      setNewPasscodeValue('');
      addToast('New admin passcode created.', 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to create passcode', 'error');
    } finally {
      setIsCreatingPasscode(false);
    }
  };

  const handleTogglePasscode = async (id: string, currentActive: boolean) => {
    try {
      const res = await api.toggleAdminPasscode(id, !currentActive);
      setPasscodes((prev) => prev.map((p) => (p.id === id ? res : p)));
      addToast(`Passcode ${!currentActive ? 'activated' : 'deactivated'}.`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to update passcode', 'error');
    }
  };

  const handleDeletePasscode = async (id: string) => {
    if (!window.confirm('Delete this admin passcode?')) return;
    try {
      await api.deleteAdminPasscode(id);
      setPasscodes((prev) => prev.filter((p) => p.id !== id));
      addToast('Passcode deleted.', 'info');
    } catch (err: any) {
      addToast(err.message || 'Failed to delete passcode', 'error');
    }
  };

  const handleDownloadWorker = async (target: 'account' | 'public') => {
    setIsDownloadingWorker(target);
    try {
      const bundle = await api.getWorkerBundleCode(target);
      const blob = new Blob([bundle.code], { type: 'application/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = bundle.filename || `${target}-worker.js`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast(`Downloaded ${bundle.filename} (${Math.round(bundle.sizeBytes / 1024)} KB)`, 'success');
    } catch (err: any) {
      addToast(err.message || 'Failed to download worker code', 'error');
    } finally {
      setIsDownloadingWorker(null);
    }
  };

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter !== 'all') {
        const status = u.accountStatus || 'active';
        if (status !== userStatusFilter) return false;
      }
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        const matches =
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q) ||
          u.businessName?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [users, userRoleFilter, userStatusFilter, userSearch]);

  // Non-admin check
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-black text-slate-900">Administrator Access Required</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          You must be signed in with an administrator account to view and manage Kumpi Market Uganda administration.
        </p>
        <button
          type="button"
          onClick={() => setCurrentView('home')}
          className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm"
        >
          Return to Marketplace
        </button>
      </div>
    );
  }

  // Passcode Locked Gate
  if (isLocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-md text-center space-y-4">
          <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
            <Key className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900">Admin Security Passcode</h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your authorized admin passcode to unlock the management suite.
            </p>
          </div>

          <form onSubmit={handleVerifyPasscode} className="space-y-4 pt-2">
            <input
              type="password"
              placeholder="Enter passcode"
              value={passcodeAttempt}
              onChange={(e) => setPasscodeAttempt(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-center text-lg font-mono tracking-widest focus:outline-emerald-600"
              autoFocus
              required
            />
            {passcodeError && (
              <p className="text-xs text-rose-600 font-semibold">{passcodeError}</p>
            )}
            <button
              type="submit"
              disabled={isVerifyingPasscode}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-sm text-sm cursor-pointer"
            >
              {isVerifyingPasscode ? 'Verifying...' : 'Unlock Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.FC<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: Layers },
    { id: 'worker', label: 'Cloudflare Worker', icon: Cpu },
    { id: 'ambassador', label: 'Ambassador & Referrals', icon: Award },
    { id: 'subscriptions', label: 'Subscriptions', icon: Crown },
    { id: 'users', label: 'Users & KYC', icon: Users, badge: users.filter((u) => u.verificationStatus === 'pending').length || undefined },
    { id: 'moderation', label: 'Moderation', icon: Shield, badge: pendingListings.length || undefined },
    { id: 'banners', label: 'Banners & Deals', icon: ImageIcon },
    { id: 'pricing', label: 'Pricing & Rules', icon: DollarSign },
    { id: 'categories', label: 'Categories', icon: Sliders },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'privacy', label: 'Privacy & Deletion', icon: FileText, badge: privacyRequests.filter((r) => r.status === 'pending').length || undefined },
    { id: 'audit', label: 'Audit Trail', icon: Clock },
    { id: 'security', label: 'Security & Keys', icon: Lock }
  ];

  const activeTabItem = tabs.find((t) => t.id === activeTab) || tabs[0];
  const totalPendingAlerts = tabs.reduce((sum, t) => sum + (t.badge || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 space-y-4">
      {/* Top Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                Kumpi Market Admin Suite
              </h1>
              <span className="text-[11px] font-semibold text-emerald-700">
                Full Control
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate">
              Signed in as <strong className="text-slate-800">{currentUser.name || currentUser.email}</strong> ({currentUser.role})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('worker')}
            className={`px-3 py-1.5 border text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'worker'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
            title="Copy or download Cloudflare Worker code"
          >
            <Cpu className="w-3.5 h-3.5 text-emerald-600" />
            <span>Copy Worker Code</span>
          </button>
          <button
            type="button"
            onClick={loadAdminData}
            disabled={isLoading}
            className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLockPanel}
            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {/* Compact Left-Hand Slider Drawer Trigger Bar */}
      <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsNavDrawerOpen(true)}
          aria-label="Open admin navigation drawer"
          aria-expanded={isNavDrawerOpen}
          className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span>Menu</span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="text-emerald-400 font-bold">{activeTabItem.label}</span>
          {totalPendingAlerts > 0 && (
            <span className="ml-1 text-[11px] font-bold text-amber-300 tabular-nums">
              ({totalPendingAlerts} pending)
            </span>
          )}
        </button>

        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Use Menu on the left to switch admin sections
        </span>
      </div>

      {/* Left-Hand Slider Drawer */}
      <div
        data-kumpi-back-layer={isNavDrawerOpen ? 'admin-drawer' : undefined}
        className={`fixed inset-0 z-[75] transition-opacity duration-200 ${
          isNavDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isNavDrawerOpen}
      >
        <div
          data-kumpi-back-close
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          onClick={() => closeAdminDrawer()}
        />
        <aside
          className={`fixed inset-y-0 left-0 z-[76] w-72 max-w-[85vw] bg-white border-r border-slate-200 shadow-2xl flex flex-col transform transition-transform duration-200 ease-out ${
            isNavDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">Admin Navigation</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {currentUser.name || currentUser.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => closeAdminDrawer()}
              aria-label="Close admin navigation drawer"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    closeAdminDrawer();
                  }}
                  className={`w-full text-left px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span className="flex-1 truncate">{tab.label}</span>
                  {Boolean(tab.badge) && (
                    <span
                      className={`text-[11px] font-bold tabular-nums shrink-0 ${
                        isActive ? 'text-emerald-400' : 'text-rose-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                loadAdminData();
                closeAdminDrawer();
              }}
              disabled={isLoading}
              className="px-2.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                closeAdminDrawer();
                handleLockPanel();
              }}
              className="px-2.5 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </aside>
      </div>

      {/* TAB CONTENT */}

      {/* TAB: CLOUDFLARE WORKER DEPLOYMENT */}
      {activeTab === 'worker' && <AdminWorkerTab />}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Total Users</span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">
                {(stats?.totalUsers ?? users.length).toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500">Registered platform accounts</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Active Listings</span>
                <Layers className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">
                {(stats?.activeListingsCount ?? 0).toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500">Live marketplace products</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Paid Packages</span>
                <CreditCard className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-slate-900">
                {(stats?.paidListingsCount ?? 0).toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500">Confirmed promotion sales</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Platform Revenue</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-emerald-700">
                UGX {(stats?.totalRevenueUgx ?? 0).toLocaleString()}
              </p>
              <p className="text-[10px] text-slate-500">Listing &amp; subscription earnings</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Pending Moderation</span>
                <Shield className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-amber-700">
                {(stats?.pendingReviewCount ?? pendingListings.length).toLocaleString()}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('moderation')}
                className="text-[11px] font-bold text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Review ads</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Reported Ads</span>
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              </div>
              <p className="text-xl sm:text-2xl font-black text-rose-700">
                {(stats?.reportedListingsCount ?? reports.length).toLocaleString()}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('moderation');
                  setModerationSubTab('reported');
                }}
                className="text-[11px] font-bold text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Inspect reports</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Payment Mode (Live vs Sandbox) */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              settings?.sandboxMode
                ? 'bg-amber-50 border-amber-200'
                : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CreditCard
                  className={`w-4 h-4 ${settings?.sandboxMode ? 'text-amber-700' : 'text-emerald-700'}`}
                />
                <h3 className="text-sm font-bold text-slate-900">Payment Mode</h3>
                <span
                  className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wide rounded-md ${
                    settings?.sandboxMode
                      ? 'bg-amber-200/80 text-amber-900'
                      : 'bg-emerald-200/80 text-emerald-900'
                  }`}
                >
                  {settings?.sandboxMode ? 'Sandbox Mode ON' : 'Live Mode ON'}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {settings?.sandboxMode
                  ? 'Sandbox Mode is currently enabled in platform settings. Turn it off for live payments.'
                  : 'Live Mobile Money payment mode is active.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleSandboxMode}
              disabled={isTogglingSandbox}
              className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                settings?.sandboxMode
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }`}
            >
              {isTogglingSandbox
                ? 'Updating...'
                : settings?.sandboxMode
                  ? 'Turn Off Sandbox (Switch to Live)'
                  : 'Enable Sandbox Mode'}
            </button>
          </div>

          {/* Checkout Flow (Hosted Checkout vs Direct In-App) */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              settings?.hostedCheckoutEnabled !== false
                ? 'bg-blue-50 border-blue-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <ExternalLink
                  className={`w-4 h-4 ${
                    settings?.hostedCheckoutEnabled !== false ? 'text-blue-700' : 'text-slate-700'
                  }`}
                />
                <h3 className="text-sm font-bold text-slate-900">Jjuma Pay Checkout Flow</h3>
                <span
                  className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wide rounded-md ${
                    settings?.hostedCheckoutEnabled !== false
                      ? 'bg-blue-200/80 text-blue-900'
                      : 'bg-emerald-200/80 text-emerald-900'
                  }`}
                >
                  {settings?.hostedCheckoutEnabled !== false ? 'Hosted Checkout ON' : 'Direct In-App ON'}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {settings?.hostedCheckoutEnabled !== false
                  ? 'Sellers are sent to Jjuma Pay secure hosted checkout (pay.jjuma.com) and returned automatically after paying.'
                  : 'Using direct in-app Mobile Money prompts (with automatic hosted fallback if direct pay fails).'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleHostedCheckout}
              disabled={isTogglingHosted}
              className="px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors shrink-0 cursor-pointer disabled:opacity-50 bg-slate-900 hover:bg-slate-800 text-white"
            >
              {isTogglingHosted
                ? 'Updating...'
                : settings?.hostedCheckoutEnabled !== false
                  ? 'Switch to Direct In-App'
                  : 'Use Hosted Checkout'}
            </button>
          </div>

          {/* Quick Shortcuts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Admin Quick Actions</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('ambassador')}
                className="p-3 bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-200 rounded-xl text-left font-bold text-emerald-950 flex flex-col justify-between gap-2 cursor-pointer"
              >
                <Award className="w-5 h-5 text-emerald-600" />
                <span>Ambassador Program &amp; Payouts</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('subscriptions')}
                className="p-3 bg-amber-50 hover:bg-amber-100/70 border border-amber-200 rounded-xl text-left font-bold text-amber-950 flex flex-col justify-between gap-2 cursor-pointer"
              >
                <Crown className="w-5 h-5 text-amber-600" />
                <span>Subscription Packages &amp; Slots</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="p-3 bg-blue-50 hover:bg-blue-100/70 border border-blue-200 rounded-xl text-left font-bold text-blue-950 flex flex-col justify-between gap-2 cursor-pointer"
              >
                <UserCheck className="w-5 h-5 text-blue-600" />
                <span>Verify Seller National IDs</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pricing')}
                className="p-3 bg-purple-50 hover:bg-purple-100/70 border border-purple-200 rounded-xl text-left font-bold text-purple-950 flex flex-col justify-between gap-2 cursor-pointer"
              >
                <DollarSign className="w-5 h-5 text-purple-600" />
                <span>Adjust Fees &amp; Promos</span>
              </button>
            </div>
          </div>

          {/* Zero Results Searches */}
          {stats?.recentZeroResultSearches && stats.recentZeroResultSearches.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-amber-600" />
                <span>Recent Zero-Result Searches (Unmet Buyer Demand)</span>
              </h3>
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-bold">
                      <th className="py-2">Search Query</th>
                      <th className="py-2">Attempts</th>
                      <th className="py-2">Last Searched</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.recentZeroResultSearches.map((s, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-bold text-slate-800 font-mono">{s.query}</td>
                        <td className="py-2 text-slate-600">{s.count} times</td>
                        <td className="py-2 text-slate-500">{new Date(s.date).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AMBASSADOR PROGRAM */}
      {activeTab === 'ambassador' && <AdminAmbassadorTab />}

      {/* TAB 3: SUBSCRIPTIONS */}
      {activeTab === 'subscriptions' && (
        <AdminSubscriptionsTab
          currentUser={currentUser}
          users={users}
          settings={settings}
          onSettingsUpdated={refreshSettings}
          onDataChanged={triggerDataRefresh}
          addToast={addToast}
        />
      )}

      {/* TAB 4: USERS MANAGEMENT & KYC */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, email, phone..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-emerald-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
              >
                <option value="all">All Roles</option>
                <option value="buyer">Buyers</option>
                <option value="seller">Sellers</option>
                <option value="admin">Admins</option>
              </select>

              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="banned">Banned</option>
                <option value="pending_onboarding">Pending Onboarding</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Phone / WhatsApp</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">KYC Verification</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No users match the search and filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{u.businessName || u.name}</div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{u.district || 'Uganda'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{u.phone || '—'}</div>
                          {u.whatsapp && <div className="text-[10px] text-emerald-600">WA: {u.whatsapp}</div>}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={u.role}
                            onChange={(e) => handleUpdateUserRole(u.id, e.target.value as any)}
                            className="px-2 py-1 bg-slate-100 border border-slate-300 rounded-lg font-bold capitalize text-slate-800"
                          >
                            <option value="buyer">buyer</option>
                            <option value="seller">seller</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            u.accountStatus === 'suspended'
                              ? 'bg-amber-100 text-amber-800'
                              : u.accountStatus === 'banned'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {u.accountStatus || 'active'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                              u.isVerified || u.verificationStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : u.verificationStatus === 'pending'
                                ? 'bg-blue-100 text-blue-800'
                                : u.verificationStatus === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {u.verificationStatus || (u.isVerified ? 'approved' : 'unsubmitted')}
                            </span>
                            {Boolean(u.nationalIdUrl) && (
                              <button
                                type="button"
                                onClick={() => setSelectedUserForKyc(u)}
                                className="text-emerald-700 hover:underline font-bold text-[10.5px] cursor-pointer"
                              >
                                View ID
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {u.accountStatus !== 'active' ? (
                              <button
                                type="button"
                                onClick={() => handleUpdateUserStatus(u.id, 'active')}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer"
                              >
                                Activate
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateUserStatus(u.id, 'suspended', 'Suspended by admin')}
                                  className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg cursor-pointer"
                                >
                                  Suspend
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateUserStatus(u.id, 'banned', 'Banned by admin for safety')}
                                  className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg cursor-pointer"
                                >
                                  Ban
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* KYC Document Inspection Modal */}
          {selectedUserForKyc && (
            <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">National ID Document</h3>
                    <p className="text-xs text-slate-500">Seller: {selectedUserForKyc.businessName || selectedUserForKyc.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedUserForKyc(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-xs text-slate-600">
                    ID Number: <strong>{selectedUserForKyc.nationalIdNumber || 'Not provided'}</strong>
                  </div>
                  <ProtectedKycImage
                    src={selectedUserForKyc.nationalIdUrl}
                    alt="National ID"
                    className="w-full max-h-72 object-contain bg-slate-50 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleUpdateKycStatus(selectedUserForKyc.id, 'approved')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Seller ID</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateKycStatus(selectedUserForKyc.id, 'rejected')}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject ID</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MODERATION */}
      {activeTab === 'moderation' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs">
            <button
              type="button"
              onClick={() => setModerationSubTab('pending')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                moderationSubTab === 'pending' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Pending Moderation ({pendingListings.length})
            </button>
            <button
              type="button"
              onClick={() => setModerationSubTab('reported')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                moderationSubTab === 'reported' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Reported Listings ({reports.length})
            </button>
          </div>

          {moderationSubTab === 'pending' && (
            <div className="space-y-3">
              {pendingListings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p>All advertisements are reviewed and approved. No pending listings!</p>
                </div>
              ) : (
                pendingListings.map((ad) => {
                  const busy = processingListingId === ad.id;
                  const thumb = Array.isArray(ad.images) && ad.images.length > 0 ? ad.images[0] : '';
                  return (
                    <div key={ad.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                      <div className="flex items-start gap-3 min-w-0">
                        {thumb ? (
                          <img src={thumb} alt={ad.title} className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200" />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                        <div className="space-y-1 min-w-0">
                          <h4 className="font-black text-slate-900 text-sm truncate">{ad.title}</h4>
                          <div className="text-slate-600 font-bold">
                            UGX {Number(ad.price || 0).toLocaleString()} · {ad.categoryName || 'Marketplace'} · {ad.district}
                          </div>
                          <div className="text-slate-500 text-[11px]">
                            Seller: <strong className="text-slate-800">{ad.sellerName}</strong> ({ad.sellerPhone})
                          </div>
                          <p className="text-slate-500 text-[11px] line-clamp-1">{ad.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                        <button
                          type="button"
                          onClick={() => setSelectedListingId(ad.id)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApproveListing(ad.id)}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRejectionModalListing(ad);
                            setRejectionReasonInput('');
                          }}
                          className="px-3 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteListing(ad.id)}
                          className="px-2.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl cursor-pointer shadow-2xs"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {moderationSubTab === 'reported' && (
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
                  No community reports filed.
                </div>
              ) : (
                reports.map((rep) => (
                  <div key={rep.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-900 text-sm">Listing: {rep.listingTitle}</div>
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                        Reason: {rep.reason}
                      </span>
                    </div>
                    <p className="text-slate-600">{rep.details}</p>
                    <div className="text-slate-400 text-[11px]">
                      Reporter: {rep.reporterName} · Date: {new Date(rep.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Rejection Modal */}
          {rejectionModalListing && (
            <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
                <h3 className="text-base font-bold text-slate-900">Reject Advertisement</h3>
                <p className="text-xs text-slate-500">
                  Provide a clear reason for the seller so they can correct the listing.
                </p>
                <textarea
                  rows={3}
                  placeholder="e.g. Inappropriate item, misleading price, low quality photos..."
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-emerald-600"
                />
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRejectionModalListing(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRejectListing}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: BANNERS & DEALS */}
      {activeTab === 'banners' && (
        <div className="space-y-6">
          {/* Hero Notice Editor */}
          <form onSubmit={handleSaveHeroNotice} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-600" />
              <span>Hero Notice Banner</span>
            </h3>
            <p className="text-xs text-slate-500">
              Display an official announcement at the top of the marketplace homepage. Leave blank to disable.
            </p>
            <input
              type="text"
              placeholder="e.g. Welcome to Kumpi Market Uganda! Buy and sell securely across all districts."
              value={heroNoticeText}
              onChange={(e) => setHeroNoticeText(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
            />
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSavingHeroNotice}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Announcement</span>
              </button>
            </div>
          </form>

          {/* Boosted Deal Banners */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Boosted Deal Carousel Items ({boostedListings.length})</span>
            </h3>

            {boostedListings.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No promoted deal banners active currently.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {boostedListings.map((ad) => {
                  const thumb = Array.isArray(ad.images) && ad.images.length > 0 ? ad.images[0] : '';
                  return (
                    <div key={ad.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {thumb ? (
                          <img src={thumb} alt={ad.title} className="w-12 h-12 rounded-lg object-cover bg-slate-200 shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 truncate">{ad.title}</h4>
                          <div className="text-slate-500 text-[11px]">
                            Seller: {ad.sellerName} · Impressions: {ad.bannerViewCount || 0} · Clicks: {ad.bannerClickCount || 0}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleBanner(ad.id, Boolean(ad.isBannerActive))}
                        className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer text-xs ${
                          ad.isBannerActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ad.isBannerActive ? 'Active in Carousel' : 'Hidden'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: PRICING & RULES */}
      {activeTab === 'pricing' && (
        <form onSubmit={handleSavePricing} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-black text-slate-900">Platform Pricing &amp; Promotion Controls</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Control standard listing fees, promotional waivers, package durations, and direct-referral ambassador commissions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Standard Listing Fee (UGX)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={pricingForm.standardListingFeeUgx}
                onChange={(e) => setPricingForm({ ...pricingForm, standardListingFeeUgx: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Default publishing fee for 1 standard listing</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Standard Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={pricingForm.standardDurationDays}
                onChange={(e) => setPricingForm({ ...pricingForm, standardDurationDays: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Number of days before standard ad expires</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Renewal Fee (UGX)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={pricingForm.renewalFeeUgx}
                onChange={(e) => setPricingForm({ ...pricingForm, renewalFeeUgx: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Fee charged to extend an expiring listing</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Ambassador Commission (%)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={pricingForm.ambassadorCommissionPercent}
                onChange={(e) => setPricingForm({ ...pricingForm, ambassadorCommissionPercent: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold text-emerald-700"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Direct referral reward on package purchase</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Min Ambassador Withdrawal (UGX)</label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={pricingForm.ambassadorMinWithdrawalUgx}
                onChange={(e) => setPricingForm({ ...pricingForm, ambassadorMinWithdrawalUgx: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Minimum wallet balance required to cash out</p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Boost Deal Price (UGX)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={pricingForm.boostPriceUgx}
                onChange={(e) => setPricingForm({ ...pricingForm, boostPriceUgx: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                required
              />
              <p className="text-[10.5px] text-slate-500 mt-1">Hero carousel boost price per item</p>
            </div>
          </div>

          {/* Promotional Toggles */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Free Posting Campaign</div>
                <div className="text-[11px] text-slate-500">Allow users to post without paying listing fees</div>
              </div>
              <input
                type="checkbox"
                checked={pricingForm.freePostingEnabled}
                onChange={(e) => setPricingForm({ ...pricingForm, freePostingEnabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-600 rounded"
              />
            </label>

            <label className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Free Deal Boost Campaign</div>
                <div className="text-[11px] text-slate-500">Allow users to boost items to carousel for free</div>
              </div>
              <input
                type="checkbox"
                checked={pricingForm.freeBoostEnabled}
                onChange={(e) => setPricingForm({ ...pricingForm, freeBoostEnabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-600 rounded"
              />
            </label>

            <label className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Payment Sandbox Mode</div>
                <div className="text-[11px] text-slate-500">Keep unchecked for live Mobile Money payments</div>
              </div>
              <input
                type="checkbox"
                checked={pricingForm.sandboxMode}
                onChange={(e) => setPricingForm({ ...pricingForm, sandboxMode: e.target.checked })}
                className="w-5 h-5 accent-amber-600 rounded"
              />
            </label>

            <label className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between cursor-pointer">
              <div>
                <div className="font-bold text-slate-900">Use Jjuma Hosted Checkout</div>
                <div className="text-[11px] text-slate-500">Send payers to pay.jjuma.com while direct pay is offline</div>
              </div>
              <input
                type="checkbox"
                checked={pricingForm.hostedCheckoutEnabled}
                onChange={(e) => setPricingForm({ ...pricingForm, hostedCheckoutEnabled: e.target.checked })}
                className="w-5 h-5 accent-blue-600 rounded"
              />
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              type="submit"
              disabled={isSavingPricing}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-sm text-xs flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingPricing ? 'Saving Changes...' : 'Save Pricing Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 8: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Marketplace Categories ({categories.length})</h3>
              <p className="text-xs text-slate-500">System defined categories and listing configurations.</p>
            </div>
            <button
              type="button"
              onClick={refreshCategories}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">{cat.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono">{cat.slug}</span>
                </div>
                <p className="text-slate-500 text-[11px] line-clamp-1">{cat.description}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-600 pt-2 border-t border-slate-200/60">
                  <span>Fee: UGX {cat.listingFeeUgx.toLocaleString()}</span>
                  <span>{cat.subcategories?.length || 0} subcategories</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 9: PAYMENTS */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search reference, phone, seller..."
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-emerald-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={paymentProviderFilter}
                onChange={(e) => setPaymentProviderFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
              >
                <option value="all">All Providers</option>
                <option value="jjuma_pay">JjumaPay</option>
                <option value="mtn_momo">MTN MoMo</option>
                <option value="airtel_money">Airtel Money</option>
                <option value="card">Card</option>
              </select>

              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="successful">Successful</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                    <th className="py-3 px-4">Receipt / Ref</th>
                    <th className="py-3 px-4">Item / Package</th>
                    <th className="py-3 px-4">Seller &amp; Phone</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Provider</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments
                      .filter((p) => {
                        if (paymentProviderFilter !== 'all' && p.provider !== paymentProviderFilter) return false;
                        if (paymentStatusFilter !== 'all' && p.status !== paymentStatusFilter) return false;
                        if (paymentSearch.trim()) {
                          const q = paymentSearch.toLowerCase();
                          return (
                            p.reference?.toLowerCase().includes(q) ||
                            p.receiptNumber?.toLowerCase().includes(q) ||
                            p.sellerName?.toLowerCase().includes(q) ||
                            p.accountOrPhone?.toLowerCase().includes(q)
                          );
                        }
                        return true;
                      })
                      .map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4 font-mono font-bold text-slate-800">
                            {p.receiptNumber || p.reference}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{p.packageName || 'Standard Listing'}</div>
                            <div className="text-[10px] text-slate-500 truncate max-w-xs">{p.listingTitle}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800">{p.sellerName}</div>
                            <div className="text-[10.5px] text-slate-500">{p.accountOrPhone}</div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            UGX {p.amountUgx.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 capitalize font-semibold text-slate-700">
                            {p.provider.replace(/_/g, ' ')}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                              p.status === 'successful'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500 text-[11px]">
                            {new Date(p.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: PRIVACY REQUESTS */}
      {activeTab === 'privacy' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">User Privacy &amp; Data Deletion Requests</h3>
                <p className="text-xs text-slate-500">Comply with Uganda Data Protection and Privacy Act regulations.</p>
              </div>
            </div>

            {privacyRequests.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No open privacy or account deletion requests.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {privacyRequests.map((req) => (
                  <div key={req.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-900 text-sm">{req.subject}</div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        req.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                    <p className="text-slate-700">{req.message}</p>
                    <div className="text-[11px] text-slate-500">
                      User: <strong>{req.name}</strong> ({req.email}) · Type: {req.type} · Requested: {new Date(req.createdAt).toLocaleString()}
                    </div>
                    {req.adminNotes && (
                      <div className="text-[11px] italic bg-white p-2 rounded-lg border border-slate-200 text-slate-600">
                        Admin Note: {req.adminNotes}
                      </div>
                    )}
                    {req.type === 'phone_change' && req.status === 'pending' && (
                      <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 space-y-2">
                        <div className="text-[11px] text-slate-700">
                          <div>Current registered number: <strong>{(req as any).currentPhone || req.phone || 'Not available'}</strong></div>
                          <div>Requested new number: <strong>{(req as any).requestedPhone || 'Not available'}</strong></div>
                          <div>User's reason: {(req as any).reason || req.message}</div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={async () => {
                            const reason = window.prompt('Enter the reason for approving this phone-number change:');
                            if (!reason?.trim()) return;
                            try {
                              await api.adminReviewPhoneChange(req.id, 'approved', reason.trim());
                              addToast('Registered phone number updated after approval.', 'success');
                              await loadAdminData();
                            } catch (err: any) { addToast(err?.message || 'Could not approve request.', 'error'); }
                          }} className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold">Approve number change</button>
                          <button type="button" onClick={async () => {
                            const reason = window.prompt('Enter the reason for rejecting this phone-number change:');
                            if (!reason?.trim()) return;
                            try {
                              await api.adminReviewPhoneChange(req.id, 'rejected', reason.trim());
                              addToast('Phone-number change request rejected.', 'info');
                              await loadAdminData();
                            } catch (err: any) { addToast(err?.message || 'Could not reject request.', 'error'); }
                          }} className="px-3 py-2 rounded-lg bg-rose-600 text-white font-bold">Reject request</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 11: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Administrator Activity Audit Logs</h3>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search audit trail..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Target Type</th>
                  <th className="py-2.5 px-4">Target ID</th>
                  <th className="py-2.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs
                    .filter((log) => {
                      if (!auditSearch.trim()) return true;
                      const q = auditSearch.toLowerCase();
                      return (
                        log.actorName?.toLowerCase().includes(q) ||
                        log.action?.toLowerCase().includes(q) ||
                        log.details?.toLowerCase().includes(q)
                      );
                    })
                    .map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 font-mono text-[11px]">
                        <td className="py-2 px-4 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                        <td className="py-2 px-4 font-bold text-slate-800">{log.actorName}</td>
                        <td className="py-2 px-4 font-bold text-emerald-700">{log.action}</td>
                        <td className="py-2 px-4 text-slate-600 capitalize">{log.targetType}</td>
                        <td className="py-2 px-4 text-slate-500">{log.targetId || '—'}</td>
                        <td className="py-2 px-4 text-slate-700 font-sans text-xs">{log.details}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 12: SECURITY & PASSCODES */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Passcodes Manager */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Key className="w-4 h-4 text-amber-600" />
              <span>Admin Security Passcodes</span>
            </h3>
            <p className="text-xs text-slate-500">
              Passcodes safeguard administrative actions. In-memory unlock sessions expire automatically.
            </p>

            <form onSubmit={handleCreatePasscode} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="font-bold text-slate-800">Create New Passcode</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Passcode Label (e.g. Master Admin, Lead Moderator)"
                  value={newPasscodeLabel}
                  onChange={(e) => setNewPasscodeLabel(e.target.value)}
                  className="px-3.5 py-2 bg-white border border-slate-300 rounded-xl font-medium"
                  required
                />
                <input
                  type="password"
                  placeholder="Passcode Secret"
                  value={newPasscodeValue}
                  onChange={(e) => setNewPasscodeValue(e.target.value)}
                  className="px-3.5 py-2 bg-white border border-slate-300 rounded-xl font-mono tracking-wider"
                  required
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isCreatingPasscode}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl cursor-pointer shadow-xs"
                >
                  {isCreatingPasscode ? 'Creating...' : 'Create Passcode'}
                </button>
              </div>
            </form>

            <div className="space-y-2 text-xs">
              {passcodes.length === 0 ? (
                <div className="py-4 text-center text-slate-400">No passcodes registered.</div>
              ) : (
                passcodes.map((p) => (
                  <div key={p.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{p.label}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Created: {new Date(p.createdAt).toLocaleDateString()} · Last Used: {p.lastUsedAt ? new Date(p.lastUsedAt).toLocaleString() : 'Never'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePasscode(p.id, p.isActive)}
                        className={`px-3 py-1 rounded-lg font-bold cursor-pointer text-xs ${
                          p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePasscode(p.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Cloudflare Worker Bundles */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-blue-600" />
              <span>Cloudflare Worker Code Bundles</span>
            </h3>
            <p className="text-xs text-slate-500">
              Download the current pre-compiled JavaScript bundles to deploy to Cloudflare Workers dashboard.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={Boolean(isDownloadingWorker)}
                onClick={() => handleDownloadWorker('account')}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingWorker === 'account' ? 'Downloading...' : 'Account Worker Bundle'}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(isDownloadingWorker)}
                onClick={() => handleDownloadWorker('public')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-bold rounded-xl cursor-pointer shadow-2xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloadingWorker === 'public' ? 'Downloading...' : 'Public Worker Bundle'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};