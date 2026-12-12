import React, { useState, useEffect, useMemo } from 'react';
import {
  AdminSubscriptionOverview,
  PackagePrivileges,
  PackageSubscription,
  PlatformSettings,
  PromotionPackage,
  User
} from '../types';
import { api } from '../lib/api';
import {
  getDefaultPrivilegesForTier,
  getEligibleSubscriptionPackages,
  normalizePackagesMap,
  resolveSubscriptionTierId
} from '../lib/packages';
import {
  Crown,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  DollarSign,
  Layers,
  Activity,
  Save,
  RefreshCw,
  Search,
  PlusCircle,
  Sliders,
  History,
  ChevronDown,
  ChevronUp,
  X,
  ClipboardList
} from 'lucide-react';

interface AdminSubscriptionsTabProps {
  currentUser: User;
  users: User[];
  settings: PlatformSettings | null;
  onSettingsUpdated: () => void;
  onDataChanged: () => void;
  addToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const formatDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-UG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-UG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const AdminSubscriptionsTab: React.FC<AdminSubscriptionsTabProps> = ({
  currentUser,
  users,
  settings,
  onSettingsUpdated,
  onDataChanged,
  addToast
}) => {
  const [overview, setOverview] = useState<AdminSubscriptionOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expiring_soon' | 'expired' | 'cancelled'>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [accountTypeFilter, setAccountTypeFilter] = useState<'all' | 'business' | 'regular'>('all');
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);

  // Editable config state ONLY for Bronze, Business Pro Pack, Business Golden, Diamond
  const [packageEdits, setPackageEdits] = useState<Record<string, PromotionPackage>>({});
  const [savingConfigs, setSavingConfigs] = useState<boolean>(false);

  // Grant package state
  const [showGrantModal, setShowGrantModal] = useState<boolean>(false);
  const [grantUserId, setGrantUserId] = useState<string>('');
  const [grantPackageId, setGrantPackageId] = useState<string>('agent');
  const [grantDays, setGrantDays] = useState<string>('30');
  const [grantLimit, setGrantLimit] = useState<string>('');
  const [grantNote, setGrantNote] = useState<string>('');
  const [grantEmailQuery, setGrantEmailQuery] = useState<string>('');
  const [grantSelectedUser, setGrantSelectedUser] = useState<User | null>(null);
  const [searchingGrantUser, setSearchingGrantUser] = useState<boolean>(false);
  const [submittingGrant, setSubmittingGrant] = useState<boolean>(false);

  // Manage existing subscriber modal state
  const [managingSub, setManagingSub] = useState<PackageSubscription | null>(null);
  const [manageActionType, setManageActionType] = useState<'extend' | 'change_package' | 'update_limit' | 'set_status'>('extend');
  const [manageExtendDays, setManageExtendDays] = useState<string>('30');
  const [managePackageId, setManagePackageId] = useState<string>('agent');
  const [manageLimit, setManageLimit] = useState<string>('5');
  const [manageStatus, setManageStatus] = useState<'active' | 'expired' | 'cancelled'>('active');
  const [manageNote, setManageNote] = useState<string>('');
  const [submittingManage, setSubmittingManage] = useState<boolean>(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await api.fetchAdminSubscriptions(currentUser);
      setOverview(data);
    } catch (err: any) {
      addToast(err?.message || 'Could not load subscription analytics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [currentUser?.id]);

  // Sync only the 4 eligible packages from settings
  useEffect(() => {
    const eligible = getEligibleSubscriptionPackages(settings, { includeInactive: true });
    const nextMap: Record<string, PromotionPackage> = {};
    for (const p of eligible) {
      nextMap[p.id] = {
        ...p,
        privileges: {
          ...getDefaultPrivilegesForTier(p.tierId),
          ...(p.privileges || {})
        }
      };
    }
    setPackageEdits(nextMap);
  }, [settings]);

  const eligibleConfigList = useMemo(() => Object.values(packageEdits), [packageEdits]);

  const updatePackageField = (
    pkgId: string,
    patch: Partial<PromotionPackage>
  ) => {
    setPackageEdits((prev) => {
      const existing = prev[pkgId];
      if (!existing) return prev;
      return {
        ...prev,
        [pkgId]: { ...existing, ...patch }
      };
    });
  };

  const updatePackagePrivilege = (
    pkgId: string,
    privKey: keyof PackagePrivileges,
    val: boolean
  ) => {
    setPackageEdits((prev) => {
      const existing = prev[pkgId];
      if (!existing) return prev;
      return {
        ...prev,
        [pkgId]: {
          ...existing,
          privileges: {
            ...(existing.privileges || {}),
            [privKey]: val
          }
        }
      };
    });
  };

  const handleSaveFourPackageConfigs = async () => {
    setSavingConfigs(true);
    try {
      // Preserve ALL unrelated packages (Standard, Featured, Boosted, etc.) untouched
      const fullPackages = normalizePackagesMap(settings?.packages, settings);
      for (const [pkgId, edited] of Object.entries(packageEdits)) {
        if (!fullPackages[pkgId] && !resolveSubscriptionTierId(pkgId, edited)) continue;
        fullPackages[pkgId] = {
          ...(fullPackages[pkgId] || {}),
          ...edited,
          feeUgx: Math.max(0, Number(edited.feeUgx) || 0),
          renewalFeeUgx: Math.max(0, Number(edited.renewalFeeUgx ?? edited.feeUgx) || 0),
          durationDays: Math.max(1, Math.floor(Number(edited.durationDays) || 30)),
          listingQuantity: Math.max(1, Math.floor(Number(edited.listingQuantity) || 1)),
          isActive: edited.isActive !== false,
          privileges: edited.privileges
        };
      }

      await api.updateSettings({ packages: fullPackages }, currentUser);
      addToast('Saved prices, durations, listing limits & privileges for Bronze, Business Pro Pack, Business Golden, and Diamond!', 'success');
      onSettingsUpdated();
      onDataChanged();
      await loadOverview();
    } catch (err: any) {
      addToast(err?.message || 'Failed to save package configurations.', 'error');
    } finally {
      setSavingConfigs(false);
    }
  };

  const handleFindGrantUser = async () => {
    const email = grantEmailQuery.trim().toLowerCase();
    if (!email) {
      addToast('Enter the registered user email address.', 'error');
      return;
    }
    setSearchingGrantUser(true);
    setGrantSelectedUser(null);
    setGrantUserId('');
    try {
      const found = await api.findAdminUserByEmail(email);
      if (!found) {
        addToast('No registered Kumpi account was found for that email.', 'error');
        return;
      }
      setGrantSelectedUser(found);
      setGrantUserId(found.id);
      addToast('Registered account found and selected.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not search the registered user directory.', 'error');
    } finally {
      setSearchingGrantUser(false);
    }
  };

  const handleGrantPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantSelectedUser?.id || grantSelectedUser.id !== grantUserId) {
      addToast('Search and select a registered user first.', 'error');
      return;
    }
    setSubmittingGrant(true);
    try {
      await api.adminManageSubscription(
        {
          actionType: 'grant',
          userId: grantSelectedUser.id,
          userEmail: grantSelectedUser.email || grantEmailQuery.trim().toLowerCase(),
          userName: grantSelectedUser.businessName || grantSelectedUser.name || '',
          userPhone: grantSelectedUser.phone || '',
          packageId: grantPackageId,
          extendDays: grantDays ? Math.max(1, Number(grantDays) || 30) : undefined,
          listingLimit: grantLimit ? Math.max(1, Number(grantLimit) || 1) : undefined,
          note: grantNote.trim() || undefined
        },
        currentUser
      );
      addToast('Subscription granted and activated immediately!', 'success');
      setShowGrantModal(false);
      setGrantUserId('');
      setGrantEmailQuery('');
      setGrantSelectedUser(null);
      setGrantNote('');
      setGrantLimit('');
      await loadOverview();
      onDataChanged();
    } catch (err: any) {
      addToast(err?.message || 'Could not grant subscription.', 'error');
    } finally {
      setSubmittingGrant(false);
    }
  };

  const openManageSubscriber = (sub: PackageSubscription) => {
    setManagingSub(sub);
    setManageActionType('extend');
    setManageExtendDays('30');
    setManagePackageId(sub.packageId || 'agent');
    setManageLimit(String(sub.listingLimit || 1));
    setManageStatus(sub.status === 'upgraded' ? 'active' : sub.status);
    setManageNote('');
  };

  const handleSubmitManageSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingSub) return;
    setSubmittingManage(true);
    try {
      await api.adminManageSubscription(
        {
          actionType: manageActionType,
          subscriptionId: managingSub.id,
          userId: managingSub.userId,
          packageId: manageActionType === 'change_package' ? managePackageId : undefined,
          extendDays: manageActionType === 'extend' ? Math.max(1, Number(manageExtendDays) || 30) : undefined,
          listingLimit: manageActionType === 'update_limit' ? Math.max(1, Number(manageLimit) || 1) : undefined,
          status: manageActionType === 'set_status' ? manageStatus : undefined,
          note: manageNote.trim() || undefined
        },
        currentUser
      );
      addToast('Subscriber updated and logged in audit history.', 'success');
      setManagingSub(null);
      await loadOverview();
      onDataChanged();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update subscriber.', 'error');
    } finally {
      setSubmittingManage(false);
    }
  };

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) {
      if (u?.id) map.set(u.id, u);
    }
    return map;
  }, [users]);

  const filteredSubscriptions = useMemo(() => {
    const subs = overview?.subscriptions || [];
    const q = searchQuery.trim().toLowerCase();
    return subs.filter((s) => {
      if (statusFilter === 'active' && s.status !== 'active') return false;
      if (statusFilter === 'expired' && s.status !== 'expired') return false;
      if (statusFilter === 'cancelled' && s.status !== 'cancelled') return false;
      if (statusFilter === 'expiring_soon' && !s.isExpiringSoon) return false;
      if (tierFilter !== 'all') {
        const tier = resolveSubscriptionTierId(s.packageId);
        if (tier !== tierFilter) return false;
      }
      const acctType = usersById.get(s.userId)?.accountType === 'business' ? 'business' : 'regular';
      if (accountTypeFilter === 'business' && acctType !== 'business') return false;
      if (accountTypeFilter === 'regular' && acctType !== 'regular') return false;
      if (q) {
        const hay = `${s.userName || ''} ${s.userEmail || ''} ${s.userPhone || ''} ${s.userId} ${s.paymentReference || ''} ${s.packageName || ''} ${acctType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview?.subscriptions, statusFilter, tierFilter, accountTypeFilter, usersById, searchQuery]);

  const sStats = overview?.stats || {
    totalSubscribers: 0,
    uniqueSubscribers: 0,
    activeSubscriptions: 0,
    expiredSubscriptions: 0,
    expiringSoonCount: 0,
    totalPackageRevenueUgx: 0,
    totalActiveSubscribedListings: 0
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900">
              Premium Package Subscriptions &amp; Config
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              Exclusive tracking &amp; pricing controls for Bronze, Business Pro Pack, Business Golden &amp; Diamond
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowGrantModal(true)}
            className="px-3 py-1.5 min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Grant Package</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadOverview();
            }}
            disabled={loading}
            className="px-3 py-1.5 min-h-[34px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Users className="w-3.5 h-3.5 text-slate-600" />
            <span>Total Subscribers</span>
          </div>
          <p className="text-lg font-black text-slate-900 tabular-nums mt-1">
            {sStats.uniqueSubscribers}
          </p>
          <p className="text-[10px] text-slate-400">{sStats.totalSubscribers} total records</p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Active Packages</span>
          </div>
          <p className="text-lg font-black text-emerald-700 tabular-nums mt-1">
            {sStats.activeSubscriptions}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-rose-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-rose-700">
            <XCircle className="w-3.5 h-3.5" />
            <span>Expired Packages</span>
          </div>
          <p className="text-lg font-black text-rose-700 tabular-nums mt-1">
            {sStats.expiredSubscriptions}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-amber-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-amber-800">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Expiring Soon (&le;7d)</span>
          </div>
          <p className="text-lg font-black text-amber-700 tabular-nums mt-1">
            {sStats.expiringSoonCount}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Active Products</span>
          </div>
          <p className="text-lg font-black text-blue-700 tabular-nums mt-1">
            {sStats.totalActiveSubscribedListings}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-500">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            <span>Package Revenue</span>
          </div>
          <p className="text-sm sm:text-base font-black text-slate-900 tabular-nums mt-1">
            UGX {Number(sStats.totalPackageRevenueUgx || 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* 4 Eligible Package Config + Per-Package Revenue & Activity */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-600" />
              <span>4 Package Configurations, Revenue &amp; Product Activity</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Configure prices, durations, listing limits, and privileges for the 4 subscription tiers. Standard, Featured &amp; Boosted ads remain unaffected.
            </p>
          </div>
          <button
            type="button"
            disabled={savingConfigs}
            onClick={() => {
              void handleSaveFourPackageConfigs();
            }}
            className="px-3.5 py-2 min-h-[36px] rounded-lg bg-slate-900 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingConfigs ? 'Saving...' : 'Save Package Configs'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {eligibleConfigList.map((pkg) => {
            const tierId = resolveSubscriptionTierId(pkg.id, pkg) || pkg.id;
            const statsRow = (overview?.byPackage || []).find(
              (b) => b.packageId === pkg.id || resolveSubscriptionTierId(b.packageId) === tierId
            );
            const priv = pkg.privileges || {};

            return (
              <div
                key={pkg.id}
                className={`rounded-xl border p-3 space-y-2.5 flex flex-col justify-between ${
                  pkg.isActive === false ? 'bg-slate-100 border-slate-200 opacity-75' : 'bg-slate-50/70 border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900">{pkg.name}</span>
                    <label className="flex items-center gap-1 text-[10.5px] font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updatePackageField(pkg.id, { isActive: e.target.checked })}
                        className="w-3.5 h-3.5 rounded text-emerald-600"
                      />
                      <span>Active</span>
                    </label>
                  </div>

                  {/* Performance Summary */}
                  <div className="grid grid-cols-2 gap-1.5 bg-white border border-slate-200 rounded-lg p-2 text-[10.5px]">
                    <div>
                      <span className="text-slate-400 block">Subscribers</span>
                      <strong className="text-emerald-700">{statsRow?.activeCount || 0} active</strong>
                      <span className="text-slate-400"> / {statsRow?.expiredCount || 0} exp</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Revenue</span>
                      <strong className="text-slate-900 tabular-nums">
                        UGX {Number(statsRow?.revenueUgx || 0).toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Live Products</span>
                      <strong className="text-blue-700 tabular-nums">{statsRow?.activeListingsCount || 0}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Product Activity</span>
                      <strong className="text-slate-800 tabular-nums">{statsRow?.activityCount || 0} actions</strong>
                    </div>
                  </div>

                  {/* Numeric Settings */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
                        Price (UGX)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={pkg.feeUgx}
                        onChange={(e) => updatePackageField(pkg.id, { feeUgx: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-full px-2 py-1 text-xs font-bold bg-white border border-slate-300 rounded-md tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
                        Renewal (UGX)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={pkg.renewalFeeUgx ?? pkg.feeUgx}
                        onChange={(e) =>
                          updatePackageField(pkg.id, { renewalFeeUgx: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-2 py-1 text-xs font-bold bg-white border border-slate-300 rounded-md tabular-nums text-emerald-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-slate-500 mb-0.5">
                        Duration (Days)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={pkg.durationDays}
                        onChange={(e) =>
                          updatePackageField(pkg.id, { durationDays: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-2 py-1 text-xs font-bold bg-white border border-slate-300 rounded-md tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-black uppercase text-emerald-800 mb-0.5">
                        Listing Slots (Limit)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={pkg.listingQuantity || 1}
                        onChange={(e) =>
                          updatePackageField(pkg.id, { listingQuantity: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-2 py-1 text-xs font-bold bg-white border border-slate-300 rounded-md tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Privileges */}
                  <div className="pt-1 border-t border-slate-200 space-y-1 text-[10.5px]">
                    <span className="text-[9.5px] font-bold uppercase text-slate-500 block">Privileges</span>
                    {(
                      [
                        ['freeReposting', 'Free Reposting'],
                        ['freeEditingAndReplacement', 'Free Edit & Replace'],
                        ['priorityPlacement', 'Priority Placement'],
                        ['featuredBadge', 'Featured Tier Badge'],
                        ['storefrontHighlight', 'Storefront Highlight'],
                        ['urgentLeadAlerts', 'Urgent Lead Alerts']
                      ] as Array<[keyof PackagePrivileges, string]>
                    ).map(([privKey, label]) => (
                      <label key={privKey} className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(priv[privKey])}
                          onChange={(e) => updatePackagePrivilege(pkg.id, privKey, e.target.checked)}
                          className="w-3 h-3 rounded text-emerald-600"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Individual Subscribers Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900">
              Subscriber Accounts ({filteredSubscriptions.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Track individual package holders, payment references, remaining days, slot usage &amp; renewals
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user, email or ref..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">All 4 Packages</option>
              <option value="bronze">Bronze</option>
              <option value="business_pro">Business Pro Pack</option>
              <option value="business_golden">Business Golden</option>
              <option value="diamond">Diamond</option>
            </select>

            <select
              value={accountTypeFilter}
              onChange={(e) => setAccountTypeFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">All Account Types</option>
              <option value="business">Business Accounts</option>
              <option value="regular">Regular Accounts</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="expiring_soon">Expiring Soon (&le;7d)</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredSubscriptions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {loading ? 'Loading subscriptions...' : 'No package subscribers match your filters.'}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3">Subscriber</th>
                  <th className="p-3">Package &amp; Status</th>
                  <th className="p-3">Payment Ref</th>
                  <th className="p-3">Purchased / Expiry</th>
                  <th className="p-3">Slot Usage &amp; Activity</th>
                  <th className="p-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubscriptions.map((sub) => {
                  const isExpanded = expandedSubId === sub.id;
                  const act = sub.activity || { uploads: 0, edits: 0, deletes: 0, replaces: 0, reposts: 0 };
                  const acctType = usersById.get(sub.userId)?.accountType === 'business' ? 'business' : 'regular';
                  return (
                    <React.Fragment key={sub.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">{sub.userName || 'Subscriber'}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                                acctType === 'business'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {acctType === 'business' ? 'Business' : 'Regular'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">{sub.userEmail || sub.userId}</div>
                          {sub.userPhone && <div className="text-[10.5px] font-mono text-slate-400">{sub.userPhone}</div>}
                        </td>

                        <td className="p-3">
                          <div className="font-extrabold text-slate-900">{sub.packageName}</div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                sub.status === 'active'
                                  ? sub.isExpiringSoon
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-800'
                                  : sub.status === 'expired'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {sub.status}
                            </span>
                            {sub.isExpiringSoon && (
                              <span className="text-[10px] font-bold text-amber-700">
                                {sub.remainingDays}d left
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-3">
                          <div className="font-mono text-[11px] text-slate-800 font-semibold">
                            {sub.paymentReference || '—'}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-700 tabular-nums">
                            UGX {Number(sub.amountUgx || 0).toLocaleString()}
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedSubId(isExpanded ? null : sub.id)}
                            className="text-[10.5px] font-bold text-blue-600 hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            <span>History ({sub.history?.length || 0})</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </td>

                        <td className="p-3 whitespace-nowrap">
                          <div className="text-slate-600">Buy: {formatDate(sub.purchaseDate)}</div>
                          <div className="font-semibold text-slate-900">Exp: {formatDate(sub.expiresAt)}</div>
                          <div
                            className={`text-[10.5px] font-bold ${
                              sub.status === 'expired'
                                ? 'text-rose-600'
                                : sub.isExpiringSoon
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {sub.status === 'expired'
                              ? '0 days left'
                              : `${sub.remainingDays} day${sub.remainingDays === 1 ? '' : 's'} remaining`}
                          </div>
                        </td>

                        <td className="p-3">
                          <div className="font-bold text-slate-900 tabular-nums">
                            {sub.usedSlots} / {sub.listingLimit} active slots
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {sub.availableSlots} free · {sub.totalProductsCount} total items
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            U:{act.uploads} · E:{act.edits} · R:{act.replaces} · Rp:{act.reposts} · D:{act.deletes}
                          </div>
                        </td>

                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => openManageSubscriber(sub)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={6} className="p-3">
                            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                              <div className="text-[11px] font-extrabold text-slate-800">
                                Purchase &amp; Renewal History for {sub.userName || sub.userId}
                              </div>
                              {(!sub.history || sub.history.length === 0) ? (
                                <p className="text-[11px] text-slate-400">No detailed history entries.</p>
                              ) : (
                                <div className="space-y-1.5">
                                  {sub.history.map((h) => (
                                    <div
                                      key={h.id}
                                      className="flex flex-wrap items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-100 last:border-b-0"
                                    >
                                      <div>
                                        <span className="uppercase font-bold text-emerald-700 mr-2">
                                          {h.type.replace('_', ' ')}
                                        </span>
                                        <span className="font-bold text-slate-900">{h.packageName}</span>
                                        <span className="text-slate-500 ml-2 font-mono">{h.paymentReference}</span>
                                        {h.notes && <span className="text-slate-500 ml-2">({h.notes})</span>}
                                      </div>
                                      <div className="text-right tabular-nums">
                                        <span className="font-bold text-slate-900 mr-3">
                                          UGX {Number(h.amountUgx || 0).toLocaleString()}
                                        </span>
                                        <span className="text-slate-500">{formatDateTime(h.purchasedAt)}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Subscription Audit History */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-200 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-slate-600" />
          <h3 className="text-xs sm:text-sm font-black text-slate-900">
            Package Subscription Audit History ({overview?.auditLogs?.length || 0})
          </h3>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          {(!overview?.auditLogs || overview.auditLogs.length === 0) ? (
            <p className="p-6 text-center text-xs text-slate-400">
              No package subscription audit entries logged yet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="p-2.5">Timestamp</th>
                  <th className="p-2.5">Actor</th>
                  <th className="p-2.5">Action</th>
                  <th className="p-2.5">Package</th>
                  <th className="p-2.5">Subscriber</th>
                  <th className="p-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.auditLogs.slice(0, 60).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="p-2.5 text-slate-500 whitespace-nowrap text-[11px]">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="p-2.5 font-semibold text-slate-800 whitespace-nowrap">
                      {log.actorName} <span className="text-[10px] text-slate-400">({log.actorRole})</span>
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold uppercase">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-2.5 font-bold text-slate-900 whitespace-nowrap">{log.packageName}</td>
                    <td className="p-2.5 text-slate-700 whitespace-nowrap">{log.userName || log.userId}</td>
                    <td className="p-2.5 text-slate-600 text-[11px]">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Grant Package Modal */}
      {showGrantModal && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleGrantPackage}
            className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[78dvh] overflow-y-auto my-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-emerald-600" />
                <span>Grant / Activate Package for User</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowGrantModal(false);
                  setGrantEmailQuery('');
                  setGrantSelectedUser(null);
                  setGrantUserId('');
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Find Registered User by Email</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={grantEmailQuery}
                    onChange={(e) => {
                      setGrantEmailQuery(e.target.value);
                      setGrantSelectedUser(null);
                      setGrantUserId('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleFindGrantUser();
                      }
                    }}
                    placeholder="Enter the user's full registered email"
                    autoComplete="off"
                    className="min-w-0 flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => { void handleFindGrantUser(); }}
                    disabled={searchingGrantUser || !grantEmailQuery.trim()}
                    className="shrink-0 px-3 py-2 rounded-xl bg-slate-900 text-white font-bold disabled:opacity-50"
                  >
                    {searchingGrantUser ? 'Searching…' : 'Search'}
                  </button>
                </div>
                {grantSelectedUser && (
                  <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                    <p className="font-bold text-emerald-900">
                      {grantSelectedUser.businessName || grantSelectedUser.name || 'Registered user'}
                    </p>
                    <p className="text-[11px] text-emerald-800">{grantSelectedUser.email}</p>
                    <p className="text-[10px] text-emerald-700">
                      {grantSelectedUser.accountType === 'business' ? 'Business account' : 'Regular account'} · Account verified in the private user database
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Eligible Subscription Package</label>
                <select
                  value={grantPackageId}
                  onChange={(e) => setGrantPackageId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                >
                  {eligibleConfigList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.listingQuantity} slots · {p.durationDays}d)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={grantDays}
                    onChange={(e) => setGrantDays(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Custom Slot Limit (Optional)</label>
                  <input
                    type="number"
                    min={1}
                    value={grantLimit}
                    onChange={(e) => setGrantLimit(e.target.value)}
                    placeholder="Default"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Audit Note</label>
                <input
                  type="text"
                  value={grantNote}
                  onChange={(e) => setGrantNote(e.target.value)}
                  placeholder="Reason or promo credit note..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowGrantModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingGrant}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {submittingGrant ? 'Activating...' : 'Grant Subscription'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage Subscriber Modal */}
      {managingSub && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitManageSubscriber}
            className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[78dvh] overflow-y-auto my-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900">Manage Subscriber</h3>
                <p className="text-[11px] text-slate-500">
                  {managingSub.userName || managingSub.userEmail || managingSub.userId} · {managingSub.packageName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingSub(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Admin Action</label>
                <select
                  value={manageActionType}
                  onChange={(e) => setManageActionType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                >
                  <option value="extend">Extend Subscription Days</option>
                  <option value="change_package">Change Package Tier</option>
                  <option value="update_limit">Adjust Listing Slot Limit</option>
                  <option value="set_status">Set Subscription Status</option>
                </select>
              </div>

              {manageActionType === 'extend' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Days to Add</label>
                  <input
                    type="number"
                    min={1}
                    value={manageExtendDays}
                    onChange={(e) => setManageExtendDays(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              )}

              {manageActionType === 'change_package' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Package</label>
                  <select
                    value={managePackageId}
                    onChange={(e) => setManagePackageId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  >
                    {eligibleConfigList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.listingQuantity} slots)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {manageActionType === 'update_limit' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Active Listing Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={manageLimit}
                    onChange={(e) => setManageLimit(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              )}

              {manageActionType === 'set_status' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Status</label>
                  <select
                    value={manageStatus}
                    onChange={(e) => setManageStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Audit History Note</label>
                <input
                  type="text"
                  value={manageNote}
                  onChange={(e) => setManageNote(e.target.value)}
                  placeholder="Optional reason logged in audit history..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setManagingSub(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingManage}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {submittingManage ? 'Applying...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
