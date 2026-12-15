import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Award,
  Wallet,
  Users,
  DollarSign,
  CheckCircle2,
  XCircle,
  Save,
  RotateCw,
  AlertCircle,
  Search,
  Download,
  ShieldAlert,
  ShieldCheck,
  FileText,
  ShoppingBag,
  Ban,
  Settings,
  Info,
  Send,
  Copy,
  Check,
} from 'lucide-react';
import publicWorkerCode from '../../cloudflare/worker.js?raw';
import { ADMIN_EMAIL } from '../../server/firebaseJwt';
import { AdminAmbassadorOverview, AmbassadorWithdrawal } from '../types';
import { api } from '../lib/api';
import { INITIAL_SETTINGS } from '../data/initialData';
import { normalizePackagesMap } from '../lib/packages';
import {
  DEFAULT_KUMPI_MARKUP_PERCENT,
  resolveWithdrawalSettingsConfig,
} from '../lib/withdrawalTariff';

type AdminSubTab = 'overview' | 'ambassadors' | 'referrals' | 'commissions' | 'withdrawals' | 'audit';

function csvEscape(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getStatusTextColor(status: string): string {
  switch (status) {
    case 'paid':
    case 'approved':
    case 'active':
      return 'text-emerald-700';
    case 'processing':
      return 'text-slate-700';
    case 'rejected':
    case 'failed':
    case 'cancelled':
    case 'suspended':
      return 'text-rose-700';
    default:
      return 'text-amber-700';
  }
}

export const AdminAmbassadorTab: React.FC = () => {
  const { currentUser, settings, refreshSettings, addToast } = useApp();

  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [withdrawalFilter, setWithdrawalFilter] = useState<
    'all' | 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed' | 'cancelled'
  >('all');

  const resolvedTariff = useMemo(() => resolveWithdrawalSettingsConfig(settings), [settings]);
  const [programEnabled, setProgramEnabled] = useState<boolean>(settings?.ambassadorProgramEnabled !== false);
  const [commissionPercent, setCommissionPercent] = useState<number>(settings?.ambassadorCommissionPercent ?? 5);
  const [minWithdrawal, setMinWithdrawal] = useState<number>(settings?.ambassadorMinWithdrawalUgx ?? 10000);
  const [withdrawalFee, setWithdrawalFee] = useState<number>(settings?.ambassadorWithdrawalFeeUgx ?? 500);
  const [requireManualApproval, setRequireManualApproval] = useState<boolean>(
    settings?.ambassadorRequireManualApproval !== false
  );
  const [withdrawalMarkupPercent, setWithdrawalMarkupPercent] = useState<number>(resolvedTariff.markupPercent);
  const [qualifyingPackages, setQualifyingPackages] = useState<string[]>(
    Array.isArray(settings?.ambassadorQualifyingPackages) && settings.ambassadorQualifyingPackages.length > 0
      ? settings.ambassadorQualifyingPackages
      : INITIAL_SETTINGS.ambassadorQualifyingPackages!
  );
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Server overview state
  const [overview, setOverview] = useState<AdminAmbassadorOverview | null>(null);
  const [jjumaWithdrawalConfigured, setJjumaWithdrawalConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Action states (no window.prompt / window.confirm)
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [activeActionModal, setActiveActionModal] = useState<{
    type: 'approve_withdrawal' | 'mark_paid' | 'reject_withdrawal' | 'suspend_ambassador' | 'cancel_commission';
    id: string;
    title: string;
    subtitle: string;
    requireRef?: boolean;
  } | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [actionRef, setActionRef] = useState('');

  // Worker code copy state
  const [hasCopiedWorker, setHasCopiedWorker] = useState(false);
  const handleCopyWorkerCode = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicWorkerCode);
      } else {
        const ta = document.createElement('textarea');
        ta.value = publicWorkerCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setHasCopiedWorker(true);
      addToast('Copied Cloudflare worker.js (432 KB) to clipboard! Ready to paste into Cloudflare.', 'success');
      setTimeout(() => setHasCopiedWorker(false), 3500);
    } catch {
      addToast('Failed to copy to clipboard', 'error');
    }
  };

  const packageOptions = useMemo(() => {
    const pkgMap = normalizePackagesMap(settings?.packages, settings);
    const list = Object.values(pkgMap).map((p) => ({
      id: p.id,
      label: `${p.name} (UGX ${Number(p.feeUgx || 0).toLocaleString()})`,
    }));
    list.push({
      id: 'renew',
      label: `Listing Renewal (UGX ${Number(settings?.renewalFeeUgx ?? 2000).toLocaleString()})`,
    });
    return list;
  }, [settings]);

  const loadAdminAmbassadorData = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'admin') {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await api.getAdminAmbassadorOverview(currentUser);
      setOverview(res.overview);
      setJjumaWithdrawalConfigured(Boolean(res.jjumaWithdrawalConfigured));
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load ambassador overview.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadAdminAmbassadorData();
  }, [loadAdminAmbassadorData]);

  useEffect(() => {
    if (!settings) return;
    setProgramEnabled(settings.ambassadorProgramEnabled !== false);
    setCommissionPercent(settings.ambassadorCommissionPercent ?? 5);
    setMinWithdrawal(settings.ambassadorMinWithdrawalUgx ?? 10000);
    setWithdrawalFee(settings.ambassadorWithdrawalFeeUgx ?? 500);
    setRequireManualApproval(settings.ambassadorRequireManualApproval !== false);
    const resTariff = resolveWithdrawalSettingsConfig(settings);
    setWithdrawalMarkupPercent(resTariff.markupPercent);
    if (Array.isArray(settings.ambassadorQualifyingPackages)) {
      setQualifyingPackages(settings.ambassadorQualifyingPackages);
    }
  }, [settings]);

  const toggleQualifyingPackage = (pkgId: string) => {
    setQualifyingPackages((prev) =>
      prev.includes(pkgId) ? prev.filter((p) => p !== pkgId) : [...prev, pkgId]
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.role !== 'admin') return;
    if (qualifyingPackages.length === 0) {
      addToast('Select at least one qualifying package for ambassador commissions.', 'error');
      return;
    }

    setIsSavingSettings(true);
    try {
      const updated = {
        ...(settings || INITIAL_SETTINGS),
        ambassadorProgramEnabled: Boolean(programEnabled),
        ambassadorCommissionPercent: Math.max(0, Math.min(50, Number(commissionPercent) || 0)),
        ambassadorMinWithdrawalUgx: Math.max(500, Number(minWithdrawal) || 10000),
        ambassadorWithdrawalFeeUgx: Math.max(0, Number(withdrawalFee) || 0),
        withdrawalMarkupPercent: Math.max(0, Math.min(100, Number(withdrawalMarkupPercent) || 20)),
        withdrawalTariffBands: resolvedTariff.tariffBands,
        ambassadorRequireManualApproval: Boolean(requireManualApproval),
        ambassadorQualifyingPackages: qualifyingPackages,
        packages: settings?.packages || INITIAL_SETTINGS.packages,
      };
      await api.updateSettings(updated, currentUser);
      await refreshSettings();
      addToast('Ambassador program settings saved successfully.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to update ambassador settings.', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const executeAdminAction = async (payload: Parameters<typeof api.adminManageAmbassador>[0], busyId: string) => {
    if (!currentUser) return;
    setBusyKey(busyId);
    try {
      const res = await api.adminManageAmbassador(payload, currentUser);
      const wStatus = String(res?.withdrawal?.status || '').toLowerCase();
      if (['failed', 'rejected', 'cancelled'].includes(wStatus)) {
        addToast(
          res?.withdrawal?.jjumaFailureReason ||
            'Payout failed at JjumaPay. Reserved funds have been returned to the user wallet.',
          'error'
        );
      } else if (wStatus === 'paid') {
        addToast('Withdrawal disbursed and confirmed Paid!', 'success');
      } else if (wStatus === 'processing') {
        addToast('Payout submitted to JjumaPay and is currently processing.', 'info');
      } else {
        addToast('Ambassador record updated successfully.', 'success');
      }
      setActiveActionModal(null);
      setActionNote('');
      setActionRef('');
      await loadAdminAmbassadorData();
    } catch (err: any) {
      addToast(err?.message || 'Failed to execute action.', 'error');
      if (
        payload.operation === 'disburse_jjuma' ||
        payload.operation === 'sync_withdrawal_status' ||
        err?.fundsRestored
      ) {
        await loadAdminAmbassadorData();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmActionModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeActionModal) return;
    const { type, id } = activeActionModal;
    if (type === 'suspend_ambassador') {
      await executeAdminAction(
        { operation: 'suspend_ambassador', userId: id, reason: actionNote || 'Suspended by administrator' },
        id
      );
      return;
    }
    if (type === 'cancel_commission') {
      await executeAdminAction(
        { operation: 'cancel_commission', commissionId: id, reason: actionNote || 'Cancelled by administrator' },
        id
      );
      return;
    }
    await executeAdminAction(
      {
        operation: type,
        withdrawalId: id,
        adminNote: actionNote || undefined,
        jjumaReference: actionRef || undefined,
      },
      id
    );
  };

  const handleExportCsv = (kind: 'ambassadors' | 'commissions' | 'withdrawals') => {
    if (!overview) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (kind === 'ambassadors') {
      const header = [
        'User ID',
        'Name',
        'Email',
        'Phone',
        'Status',
        'Referrals',
        'Purchases',
        'Total Earned (UGX)',
        'Available Balance (UGX)',
        'Pending (UGX)',
        'Withdrawals',
      ].join(',');
      const rows = overview.ambassadors.map((a) =>
        [
          csvEscape(a.user.id),
          csvEscape(a.user.businessName || a.user.name),
          csvEscape(a.user.email),
          csvEscape(a.user.phone),
          csvEscape(a.status),
          csvEscape(a.referralCount),
          csvEscape(a.successfulPurchasesCount ?? 0),
          csvEscape(a.totalEarnedUgx),
          csvEscape(a.currentBalanceUgx),
          csvEscape(a.pendingBalanceUgx ?? 0),
          csvEscape(a.withdrawalsCount),
        ].join(',')
      );
      triggerFileDownload(`kmu-ambassadors-${dateStamp}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
      addToast('Ambassadors CSV exported.', 'success');
      return;
    }
    if (kind === 'commissions') {
      const header = [
        'Commission ID',
        'Referrer ID',
        'Referred User ID',
        'Referred Name',
        'Payment ID',
        'Package',
        'Package Fee (UGX)',
        'Rate (%)',
        'Commission (UGX)',
        'Status',
        'Date',
      ].join(',');
      const rows = overview.commissions.map((c) =>
        [
          csvEscape(c.id),
          csvEscape(c.referrerId),
          csvEscape(c.referredUserId),
          csvEscape(c.referredUserName),
          csvEscape(c.paymentId || ''),
          csvEscape(c.packageName),
          csvEscape(c.packageFeeUgx),
          csvEscape(c.commissionPercent),
          csvEscape(c.commissionUgx),
          csvEscape(c.status),
          csvEscape(c.createdAt),
        ].join(',')
      );
      triggerFileDownload(
        `kmu-ambassador-commissions-${dateStamp}.csv`,
        [header, ...rows].join('\n'),
        'text/csv;charset=utf-8'
      );
      addToast('Commissions CSV exported.', 'success');
      return;
    }
    const header = [
      'Withdrawal ID',
      'User ID',
      'Name',
      'Phone',
      'Network',
      'Amount (UGX)',
      'Fee (UGX)',
      'Net Payout (UGX)',
      'Status',
      'Reference',
      'JjumaPay Ref',
      'Admin Note',
      'Requested At',
      'Processed At',
    ].join(',');
    const rows = overview.withdrawals.map((w) =>
      [
        csvEscape(w.id),
        csvEscape(w.userId),
        csvEscape(w.userName),
        csvEscape(w.userPhone),
        csvEscape(w.network || 'mtn_momo'),
        csvEscape(w.amountUgx),
        csvEscape(w.feeUgx ?? 0),
        csvEscape(w.netAmountUgx ?? w.amountUgx),
        csvEscape(w.status),
        csvEscape(w.transactionRef || ''),
        csvEscape(w.jjumaReference || ''),
        csvEscape(w.adminNote || ''),
        csvEscape(w.requestedAt),
        csvEscape(w.processedAt || ''),
      ].join(',')
    );
    triggerFileDownload(
      `kmu-ambassador-withdrawals-${dateStamp}.csv`,
      [header, ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    addToast('Withdrawals CSV exported.', 'success');
  };

  const handleExportJson = () => {
    if (!overview) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `kmu-ambassador-report-${dateStamp}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), ...overview }, null, 2),
      'application/json'
    );
    addToast('Full Ambassador JSON report downloaded.', 'success');
  };

  const q = searchTerm.trim().toLowerCase();

  const filteredAmbassadors = useMemo(() => {
    const list = overview?.ambassadors || [];
    if (!q) return list;
    return list.filter(
      (a) =>
        a.user.id.toLowerCase().includes(q) ||
        (a.user.name || '').toLowerCase().includes(q) ||
        (a.user.businessName || '').toLowerCase().includes(q) ||
        (a.user.email || '').toLowerCase().includes(q) ||
        (a.user.phone || '').toLowerCase().includes(q)
    );
  }, [overview, q]);

  const filteredReferrals = useMemo(() => {
    const list = overview?.referrals || [];
    if (!q) return list;
    return list.filter(
      (r) =>
        r.referrerId.toLowerCase().includes(q) ||
        r.referredUserId.toLowerCase().includes(q) ||
        (r.referredUserName || '').toLowerCase().includes(q) ||
        (r.referredUserEmail || '').toLowerCase().includes(q) ||
        (r.referredUserPhone || '').toLowerCase().includes(q)
    );
  }, [overview, q]);

  const filteredCommissions = useMemo(() => {
    const list = overview?.commissions || [];
    if (!q) return list;
    return list.filter(
      (c) =>
        c.referrerId.toLowerCase().includes(q) ||
        c.referredUserId.toLowerCase().includes(q) ||
        (c.referredUserName || '').toLowerCase().includes(q) ||
        (c.packageName || '').toLowerCase().includes(q) ||
        (c.paymentId || '').toLowerCase().includes(q)
    );
  }, [overview, q]);

  const filteredWithdrawals = useMemo(() => {
    let list = overview?.withdrawals || [];
    if (withdrawalFilter !== 'all') {
      list = list.filter((w) => w.status === withdrawalFilter);
    }
    if (!q) return list;
    return list.filter(
      (w) =>
        w.userId.toLowerCase().includes(q) ||
        (w.userName || '').toLowerCase().includes(q) ||
        (w.userPhone || '').toLowerCase().includes(q) ||
        (w.transactionRef || '').toLowerCase().includes(q) ||
        (w.jjumaReference || '').toLowerCase().includes(q)
    );
  }, [overview, q, withdrawalFilter]);

  const filteredAuditLogs = useMemo(() => {
    const list = overview?.auditLogs || [];
    if (!q) return list;
    return list.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
    );
  }, [overview, q]);

  const renderWithdrawalActions = (w: AmbassadorWithdrawal) => {
    const busy = busyKey === w.id;
    const canEdit = w.status === 'pending' || w.status === 'approved' || w.status === 'processing';
    if (!canEdit) {
      return (
        <span className="text-[11px] font-medium text-slate-500">
          {w.processedAt ? new Date(w.processedAt).toLocaleDateString() : w.status}
        </span>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {(w.status === 'pending' || w.status === 'approved') && jjumaWithdrawalConfigured && (
          <button
            type="button"
            disabled={busy}
            onClick={() => executeAdminAction({ operation: 'disburse_jjuma', withdrawalId: w.id }, w.id)}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
            title="Dispatch live Mobile Money payout via JjumaPay Third-Party Payouts API"
          >
            <Send className="w-3 h-3 shrink-0" />
            <span>Send via JjumaPay</span>
          </button>
        )}
        {jjumaWithdrawalConfigured && (w.jjumaReference || w.status === 'processing' || w.status === 'approved') && (
          <button
            type="button"
            disabled={busy}
            onClick={() => executeAdminAction({ operation: 'sync_withdrawal_status', withdrawalId: w.id }, w.id)}
            className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 text-slate-700 text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
            title="Check authoritative status on JjumaPay (/api/v1/payouts/{id})"
          >
            <RotateCw className={`w-3 h-3 shrink-0 ${busy ? 'animate-spin' : ''}`} />
            <span>Check Status</span>
          </button>
        )}
        {w.status === 'pending' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setActionNote('');
              setActionRef('');
              setActiveActionModal({
                type: 'approve_withdrawal',
                id: w.id,
                title: 'Approve Withdrawal Request',
                subtitle: `Approve UGX ${w.amountUgx.toLocaleString()} for ${w.userName} (${w.userPhone}).`,
              });
            }}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
          >
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>Approve</span>
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setActionNote('Disbursed via JjumaPay Mobile Money');
            setActionRef(w.jjumaReference || '');
            setActiveActionModal({
              type: 'mark_paid',
              id: w.id,
              title: 'Mark Withdrawal Paid',
              subtitle: `Confirm payout of net UGX ${(
                w.netAmountUgx ?? Math.max(0, w.amountUgx - (w.feeUgx ?? 0))
              ).toLocaleString()} to ${w.userPhone}.`,
              requireRef: true,
            });
          }}
          className="px-2.5 py-1 bg-white hover:bg-emerald-50 border border-emerald-300 disabled:opacity-50 text-emerald-700 text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
        >
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>Mark Paid</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setActionNote('Rejected by administrator');
            setActionRef('');
            setActiveActionModal({
              type: 'reject_withdrawal',
              id: w.id,
              title: 'Reject & Restore Funds',
              subtitle: `Reject UGX ${w.amountUgx.toLocaleString()} request for ${w.userName} and restore funds to their available balance.`,
            });
          }}
          className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-300 disabled:opacity-50 text-rose-700 text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
        >
          <XCircle className="w-3 h-3 shrink-0" />
          <span>Reject</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-3 text-slate-900">
      {/* Compact Header */}
      <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5 min-w-0">
            <Award className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">Ambassador Administration</span>
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Commission rules, qualifying packages, ambassador accounts, and JjumaPay disbursements.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdminAmbassadorData}
          disabled={isLoading}
          className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Compact JjumaPay Status */}
      {!jjumaWithdrawalConfigured ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11.5px] text-amber-900">
          <div className="flex items-start gap-2 min-w-0">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold">Server API Key: </span>
              <span className="text-amber-800">
                Withdrawals automatically use your server-side <code className="font-mono">JJUMA_SECRET_KEY</code>. Make sure the <code className="font-mono">payouts</code> permission is enabled on your Jjuma merchant account for live dispatches via <code className="font-mono">POST /api/v1/payouts</code>.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyWorkerCode}
            className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1.5 transition-colors self-start sm:self-auto shadow-2xs"
            title="Copy compiled worker.js to clipboard"
          >
            {hasCopiedWorker ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{hasCopiedWorker ? 'Worker Copied!' : 'Copy Cloudflare Worker'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11.5px] text-emerald-900">
          <div className="flex items-start gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="font-bold">JjumaPay Connected: </span>
              <span className="text-emerald-800">
                Using your connected server-side key. Ensure the <code className="font-mono">payouts</code> permission is enabled in Jjuma Admin and webhooks route to{' '}
                <code className="font-mono">/api/webhooks/jjuma</code>.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyWorkerCode}
            className="px-2.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0 flex items-center gap-1.5 transition-colors self-start sm:self-auto shadow-2xs"
            title="Copy compiled worker.js to clipboard"
          >
            {hasCopiedWorker ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{hasCopiedWorker ? 'Worker Copied!' : 'Copy Cloudflare Worker'}</span>
          </button>
        </div>
      )}

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadAdminAmbassadorData}
            className="px-2.5 py-1 bg-rose-600 text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Compact Non-Overlapping KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
        <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 truncate">Active Ambassadors</div>
          <div className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            {overview?.totalAmbassadors ?? 0}
          </div>
        </div>
        <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 truncate">Total Referrals</div>
          <div className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            {overview?.totalReferrals ?? 0}
          </div>
        </div>
        <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 truncate">Qualifying Orders</div>
          <div className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate mt-0.5">
            {overview?.totalSuccessfulPurchases ?? 0}
          </div>
        </div>
        <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0">
          <div className="text-[11px] font-medium text-slate-500 truncate">Commissions Earned</div>
          <div className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums truncate mt-0.5">
            UGX {(overview?.totalCommissionsPaidUgx ?? 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-white px-3 py-2.5 rounded-xl border border-slate-200 min-w-0 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium text-slate-500 truncate">
            Pending Payouts ({overview?.pendingWithdrawalsCount ?? 0})
          </div>
          <div className="text-sm sm:text-base font-extrabold text-amber-700 tabular-nums truncate mt-0.5">
            UGX {(overview?.pendingWithdrawalsTotalUgx ?? 0).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Sub-navigation + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl">
          {(
            [
              { id: 'overview', label: 'Rules & Export', icon: Settings },
              { id: 'ambassadors', label: `Ambassadors (${overview?.ambassadors.length ?? 0})`, icon: Users },
              { id: 'referrals', label: `Referrals (${overview?.referrals.length ?? 0})`, icon: ShoppingBag },
              { id: 'commissions', label: `Commissions (${overview?.commissions.length ?? 0})`, icon: DollarSign },
              { id: 'withdrawals', label: `Withdrawals (${overview?.pendingWithdrawalsCount ?? 0})`, icon: Wallet },
              { id: 'audit', label: 'Audit Log', icon: FileText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {subTab !== 'overview' && (
          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, phone, ID..."
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>
        )}
      </div>

      {/* SUB-TAB: OVERVIEW & SETTINGS */}
      {subTab === 'overview' && (
        <div className="space-y-3">
          <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">Program Configuration</h3>
                <p className="text-[11px] text-slate-500">
                  Rate updates apply strictly to future confirmed purchases.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 shrink-0">
                <input
                  type="checkbox"
                  checked={programEnabled}
                  onChange={(e) => setProgramEnabled(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>{programEnabled ? 'Program Enabled' : 'Program Paused'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Commission Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={commissionPercent}
                  onChange={(e) => setCommissionPercent(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold tabular-nums"
                  required
                />
                <p className="text-[10.5px] text-slate-500 mt-0.5">Default: 5%. Direct only.</p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Min Withdrawal (UGX)</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={minWithdrawal}
                  onChange={(e) => setMinWithdrawal(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold tabular-nums"
                  required
                />
                <p className="text-[10.5px] text-slate-500 mt-0.5">Minimum wallet payout.</p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kumpi Markup (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={withdrawalMarkupPercent}
                  onChange={(e) => setWithdrawalMarkupPercent(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold tabular-nums"
                  required
                />
                <p className="text-[10.5px] text-slate-500 mt-0.5">Markup on Jjuma base fee (Default: 20%).</p>
              </div>

              <div className="flex flex-col justify-center">
                <label className="inline-flex items-start gap-2 cursor-pointer bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={requireManualApproval}
                    onChange={(e) => setRequireManualApproval(e.target.checked)}
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 shrink-0"
                  />
                  <div>
                    <div className="font-semibold text-slate-800">Require Admin Approval</div>
                    <div className="text-[10.5px] text-slate-500">
                      Queue requests before sending payout.
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-800">Qualifying Packages</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {packageOptions.map((pkg) => {
                  const checked = qualifyingPackages.includes(pkg.id);
                  return (
                    <label
                      key={pkg.id}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors min-w-0 ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleQualifyingPackage(pkg.id)}
                        className="rounded text-emerald-600 focus:ring-emerald-500 shrink-0"
                      />
                      <span className="truncate">{pkg.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={isSavingSettings}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingSettings ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>

          {/* Compact Export Reports */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">Export Reports</h3>
              </div>
              <span className="text-[11px] text-slate-500">CSV &amp; JSON snapshots</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!overview}
                onClick={() => handleExportCsv('ambassadors')}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ambassadors CSV</span>
              </button>
              <button
                type="button"
                disabled={!overview}
                onClick={() => handleExportCsv('commissions')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Commissions CSV</span>
              </button>
              <button
                type="button"
                disabled={!overview}
                onClick={() => handleExportCsv('withdrawals')}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-40 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Withdrawals CSV</span>
              </button>
              <button
                type="button"
                disabled={!overview}
                onClick={handleExportJson}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-40 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Full JSON</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB: AMBASSADORS */}
      {subTab === 'ambassadors' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Ambassador Accounts ({filteredAmbassadors.length})
          </h3>
          {filteredAmbassadors.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No matching ambassadors found.</div>
          ) : (
            <div className="space-y-2">
              {filteredAmbassadors.map((a) => {
                const suspended = a.status === 'suspended';
                const busy = busyKey === a.user.id;
                return (
                  <div
                    key={a.user.id}
                    className="px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 truncate">
                          {a.user.businessName || a.user.name || 'Member'}
                        </span>
                        <span className={`text-[10.5px] font-bold capitalize ${getStatusTextColor(a.status)}`}>
                          {a.status}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 truncate">
                        {a.user.email || 'No email'} · {a.user.phone || 'No phone'} ·{' '}
                        <code className="font-mono">{a.user.id}</code>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-700 pt-0.5 tabular-nums">
                        <span>
                          Refs: <strong>{a.referralCount}</strong>
                        </span>
                        <span>
                          Orders: <strong>{a.successfulPurchasesCount ?? 0}</strong>
                        </span>
                        <span>
                          Earned: <strong className="text-emerald-700">UGX {a.totalEarnedUgx.toLocaleString()}</strong>
                        </span>
                        <span>
                          Avail: <strong>UGX {a.currentBalanceUgx.toLocaleString()}</strong>
                        </span>
                        <span>
                          Pending: <strong>UGX {(a.pendingBalanceUgx ?? 0).toLocaleString()}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {suspended ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            executeAdminAction(
                              { operation: 'unsuspend_ambassador', userId: a.user.id },
                              a.user.id
                            )
                          }
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Unsuspend</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setActionNote('Suspected referral abuse');
                            setActionRef('');
                            setActiveActionModal({
                              type: 'suspend_ambassador',
                              id: a.user.id,
                              title: 'Suspend Ambassador Account',
                              subtitle: `Suspend ${
                                a.user.businessName || a.user.name
                              } from earning commissions or withdrawing funds.`,
                            });
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-300 disabled:opacity-50 text-rose-700 text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: REFERRALS */}
      {subTab === 'referrals' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Direct Referrals ({filteredReferrals.length})
          </h3>
          {filteredReferrals.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No referral records match your search.</div>
          ) : (
            <div className="space-y-1.5">
              {filteredReferrals.map((r) => (
                <div
                  key={r.id}
                  className="px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {r.referredUserName}{' '}
                      <code className="text-[10px] font-mono text-slate-500">({r.referredUserId})</code>
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      Referrer: <code className="font-mono text-slate-700">{r.referrerId}</code> ·{' '}
                      {r.referredUserPhone || r.referredUserEmail || 'No contact'} ·{' '}
                      {new Date(r.joinedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0 tabular-nums">
                    <div className="font-bold text-emerald-700">
                      UGX {(r.totalCommissionGeneratedUgx ?? 0).toLocaleString()} comm.
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {r.successfulPurchasesCount ?? 0} orders · UGX {(r.totalSpentUgx ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: COMMISSIONS */}
      {subTab === 'commissions' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Commissions Ledger ({filteredCommissions.length})
          </h3>
          {filteredCommissions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No commissions found.</div>
          ) : (
            <div className="space-y-1.5">
              {filteredCommissions.map((c) => {
                const busy = busyKey === c.id;
                return (
                  <div
                    key={c.id}
                    className="px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 tabular-nums">
                          +UGX {Number(c.commissionUgx || 0).toLocaleString()}
                        </span>
                        <span className={`text-[10.5px] font-bold capitalize ${getStatusTextColor(c.status)}`}>
                          {c.status}
                        </span>
                        <span className="text-[11px] font-medium text-slate-700">{c.packageName}</span>
                      </div>
                      <div className="text-[10.5px] text-slate-600 truncate">
                        Ambassador: <code className="font-mono">{c.referrerId}</code> · Buyer:{' '}
                        <strong>{c.referredUserName}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        Fee: UGX {Number(c.packageFeeUgx || 0).toLocaleString()} ({c.commissionPercent}%) ·{' '}
                        {new Date(c.createdAt).toLocaleDateString()}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {c.status !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setActionNote('Fraudulent or refunded payment');
                            setActionRef('');
                            setActiveActionModal({
                              type: 'cancel_commission',
                              id: c.id,
                              title: 'Cancel Commission',
                              subtitle: `Cancel UGX ${c.commissionUgx.toLocaleString()} commission (${c.id}) and deduct it from balance.`,
                            });
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-300 disabled:opacity-50 text-rose-700 text-[11px] font-semibold rounded-lg cursor-pointer flex items-center gap-1 whitespace-nowrap"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: WITHDRAWALS */}
      {subTab === 'withdrawals' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">
              Withdrawals ({filteredWithdrawals.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              {(['all', 'pending', 'approved', 'processing', 'paid', 'rejected', 'failed', 'cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setWithdrawalFilter(st)}
                    className={`px-2 py-0.5 rounded-md font-semibold capitalize cursor-pointer whitespace-nowrap ${
                      withdrawalFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredWithdrawals.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 space-y-1.5">
              <Wallet className="w-6 h-6 text-slate-300 mx-auto" />
              <p>No withdrawal requests match the selected filter.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredWithdrawals.map((w) => (
                <div
                  key={w.id}
                  className="px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 tabular-nums">
                        UGX {Number(w.amountUgx || 0).toLocaleString()}
                      </span>
                      <span className={`text-[10.5px] font-bold capitalize ${getStatusTextColor(w.status)}`}>
                        {w.status}
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {w.network === 'airtel_money' ? 'Airtel Money' : 'MTN MoMo'}
                      </span>
                      {w.jjumaTestMode && (
                        <span className="text-[10.5px] font-semibold text-amber-700">Test Key</span>
                      )}
                      {w.payoutStatus && (
                        <span className="text-[10px] font-mono text-slate-500">
                          payout: {w.payoutStatus}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-700 truncate">
                      <strong>{w.userName}</strong> (<code className="text-[10px] font-mono">{w.userId}</code>) ·{' '}
                      <strong>{w.userPhone}</strong>
                    </div>
                    <div className="text-[10.5px] text-slate-500 flex flex-wrap gap-x-2">
                      <span className="tabular-nums">
                        Fee UGX {(w.feeUgx ?? 0).toLocaleString()} · Net{' '}
                        <strong className="text-emerald-700">
                          UGX {(w.netAmountUgx ?? Math.max(0, w.amountUgx - (w.feeUgx ?? 0))).toLocaleString()}
                        </strong>
                      </span>
                      <span>
                        Ref: <code className="font-mono">{w.transactionRef || w.id}</code>
                      </span>
                      {w.jjumaReference && <span>Jjuma: {w.jjumaReference}</span>}
                      <span>{new Date(w.requestedAt).toLocaleString()}</span>
                    </div>
                    {(w.jjumaFailureReason || w.adminNote) && (
                      <div className="text-[10.5px] text-slate-600 bg-white px-2 py-1 rounded border border-slate-200 mt-0.5">
                        {w.jjumaFailureReason ? `Failure: ${w.jjumaFailureReason}` : `Note: ${w.adminNote}`}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-200">
                    {renderWithdrawalActions(w)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB: AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900">
            Audit Trail ({filteredAuditLogs.length})
          </h3>
          {filteredAuditLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No audit log entries recorded yet.</div>
          ) : (
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-0.5">
              {filteredAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg text-xs space-y-0.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold text-slate-900">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-700">{log.details}</div>
                  <div className="text-[10px] text-slate-500">
                    Actor: {log.actorName} ({log.actorId}) · Target: {log.targetType} ({log.targetId})
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compact Action Confirmation Modal */}
      {activeActionModal && (
        <div className="fixed inset-0 z-[85] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <form
            onSubmit={handleConfirmActionModal}
            className="bg-white rounded-xl max-w-md w-full p-4 shadow-xl border border-slate-200 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">{activeActionModal.title}</h3>
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="px-2 py-0.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 cursor-pointer text-base leading-none"
              >
                &times;
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">{activeActionModal.subtitle}</p>

            {activeActionModal.requireRef && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  JjumaPay / MoMo Reference (optional)
                </label>
                <input
                  type="text"
                  value={actionRef}
                  onChange={(e) => setActionRef(e.target.value)}
                  placeholder="e.g. JJ-PAYOUT-123456"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs"
                />
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admin Note / Reason</label>
              <input
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Optional note for audit trail"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                disabled={busyKey === activeActionModal.id}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === activeActionModal.id}
                className={`px-3.5 py-1.5 rounded-lg text-white font-semibold cursor-pointer ${
                  activeActionModal.type === 'reject_withdrawal' ||
                  activeActionModal.type === 'suspend_ambassador' ||
                  activeActionModal.type === 'cancel_commission'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {busyKey === activeActionModal.id ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
