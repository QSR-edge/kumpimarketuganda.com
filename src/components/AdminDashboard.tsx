import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AdminStats, Advertisement, ListingReport, PaymentTransaction, AuditLog, Category } from '../types';
import { api } from '../lib/api';
import {
  ShieldCheck,
  DollarSign,
  Users,
  FileCheck,
  AlertTriangle,
  Settings,
  Layers,
  CreditCard,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Search,
  Eye,
  Save,
  Plus
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    settings,
    refreshSettings,
    categories,
    refreshCategories,
    addToast,
    refreshDataCounter,
    triggerDataRefresh
  } = useApp();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [listings, setListings] = useState<Advertisement[]>([]);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [activeTab, setActiveTab] = useState<'overview' | 'moderation' | 'pricing' | 'categories' | 'payments' | 'audit'>('overview');

  // Pricing & Settings Edit Form
  const [standardListingFeeUgx, setStandardListingFeeUgx] = useState(settings?.standardListingFeeUgx ?? 5000);
  const [renewalFeeUgx, setRenewalFeeUgx] = useState(settings?.renewalFeeUgx ?? 2000);
  const [editedPackages, setEditedPackages] = useState<any>(settings?.packages || {});
  const [autoApprove, setAutoApprove] = useState(settings?.autoApprovePaidListings ?? true);
  const [sandboxMode, setSandboxMode] = useState(settings?.sandboxMode ?? true);
  const [heroNotice, setHeroNotice] = useState(settings?.heroNotice || '');

  // Category Add Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatFee, setNewCatFee] = useState('5000');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadAdminData = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    try {
      const [s, allListings, reps, pays, logs] = await Promise.all([
        api.getAdminStats(currentUser),
        api.getListings({ status: '' }, currentUser), // all statuses
        api.getReports(currentUser),
        api.getPayments({}, currentUser),
        api.getAuditLogs(currentUser)
      ]);
      setStats(s);
      setListings(allListings);
      setReports(reps);
      setPayments(pays);
      setAuditLogs(logs);
      if (settings) {
        setEditedPackages(settings.packages || {});
        setStandardListingFeeUgx(settings.standardListingFeeUgx ?? 5000);
        setRenewalFeeUgx(settings.renewalFeeUgx ?? 2000);
        setAutoApprove(settings.autoApprovePaidListings);
        setSandboxMode(settings.sandboxMode);
        setHeroNotice(settings.heroNotice);
      }
    } catch (e) {
      console.error('Failed to load admin data', e);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [currentUser, refreshDataCounter, settings]);

  const handleModerate = async (listingId: string, action: 'approve' | 'reject', reason?: string) => {
    if (!currentUser) return;
    try {
      await api.performListingAction(listingId, action, reason, currentUser);
      addToast(`Listing ${action}d successfully`, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Moderation action failed', 'error');
    }
  };

  const handleSaveSettings = async () => {
    if (!currentUser) return;
    try {
      const updatedPackages = {
        ...editedPackages,
        standard: {
          ...(editedPackages?.standard || {}),
          feeUgx: Number(standardListingFeeUgx)
        },
        renew: {
          ...(editedPackages?.renew || {}),
          feeUgx: Number(renewalFeeUgx)
        }
      };

      await api.updateSettings(
        {
          standardListingFeeUgx: Number(standardListingFeeUgx),
          renewalFeeUgx: Number(renewalFeeUgx),
          packages: updatedPackages,
          autoApprovePaidListings: autoApprove,
          sandboxMode,
          heroNotice
        },
        currentUser
      );
      addToast('Publishing fee and re-subscription fee updated successfully!', 'success');
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Failed to save settings', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !currentUser) return;

    try {
      await api.createCategory(
        {
          name: newCatName.trim(),
          slug: newCatName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          icon: 'Tag',
          description: newCatDesc.trim() || 'Classified goods and services',
          listingFeeUgx: Number(newCatFee) || 5000,
          subcategories: ['General', 'Commercial', 'Accessories'],
          fields: []
        },
        currentUser
      );
      addToast(`Category ${newCatName} created`, 'success');
      setNewCatName('');
      setNewCatDesc('');
      refreshCategories();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Failed to add category', 'error');
    }
  };

  const ADMIN_EMAIL = 'saviorquest3@gmail.com';
  const isAdmin = Boolean(currentUser && currentUser.email?.toLowerCase().trim() === ADMIN_EMAIL);
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-2xl border border-slate-200 text-center">
        <ShieldCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900">Administrator Access Required</h2>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          This portal is restricted to authorized platform administrators. Please sign in with an administrator account.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">FindIt Market Uganda - Administration Console</h1>
            <p className="text-xs text-slate-400">
              Listing moderation, dynamic fee configurations, financial transactions ledger, and audit logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-mono">
            Mode: {settings?.sandboxMode ? 'Mobile Money Sandbox' : 'Live Production'}
          </span>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Revenue</span>
          <span className="text-xl font-black text-emerald-700 tabular-nums mt-1 block">
            UGX {stats?.totalRevenueUgx.toLocaleString() || '0'}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Active Listings</span>
          <span className="text-xl font-black text-slate-900 tabular-nums mt-1 block">
            {stats?.activeListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Paid Listings</span>
          <span className="text-xl font-black text-slate-900 tabular-nums mt-1 block">
            {stats?.paidListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Review</span>
          <span className="text-xl font-black text-amber-600 tabular-nums mt-1 block">
            {stats?.pendingReviewCount || 0}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Reports Queue</span>
          <span className="text-xl font-black text-rose-600 tabular-nums mt-1 block">
            {stats?.reportedListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Wanted Leads</span>
          <span className="text-xl font-black text-blue-600 tabular-nums mt-1 block">
            {stats?.totalWantedCount || 0}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'overview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Analytics & Discovery Logs
        </button>
        <button
          onClick={() => setActiveTab('moderation')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'moderation' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Moderation & Listings</span>
          <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[10px]">
            {listings.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'pricing' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Listing Pricing & Settings</span>
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'categories' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Categories ({categories.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'payments' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Payment Ledger ({payments.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'audit' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Audit Logs</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW & SEARCH ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Revenue By Package */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Revenue by Visibility Package
            </h3>
            <div className="space-y-3">
              {stats?.revenueByPackage && stats.revenueByPackage.length > 0 ? (
                stats.revenueByPackage.map((p) => (
                  <div key={p.packageName} className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-700">{p.packageName} ({p.count} sales)</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      UGX {p.amountUgx.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">No package payments recorded yet.</p>
              )}
            </div>
          </div>

          {/* Zero Result Searches Tracker (Requirement: Track zero-result searches) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Unfulfilled Buyer Demand (Zero-Result Searches)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Identifies what buyers are actively searching for but cannot currently find on the platform.
              </p>
            </div>

            <div className="space-y-2">
              {stats?.recentZeroResultSearches && stats.recentZeroResultSearches.length > 0 ? (
                stats.recentZeroResultSearches.map((z, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 text-xs">
                    <span className="font-semibold text-slate-800">"{z.query}"</span>
                    <span className="text-[11px] text-slate-400">{new Date(z.date).toLocaleDateString()}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">No unfulfilled queries logged recently.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODERATION & ALL LISTINGS */}
      {activeTab === 'moderation' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Marketplace Advertisements Moderation Queue
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              Review, approve, reject, or remove advertisements
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Listing Title</th>
                  <th className="p-3.5">Seller</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price (UGX)</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Package</th>
                  <th className="p-3.5 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listings.map((ad) => (
                  <tr key={ad.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3.5 font-bold text-slate-900 max-w-xs truncate">{ad.title}</td>
                    <td className="p-3.5 text-slate-600">{ad.sellerName}</td>
                    <td className="p-3.5 text-slate-600">{ad.categoryName}</td>
                    <td className="p-3.5 font-extrabold text-slate-900 tabular-nums">
                      UGX {ad.price.toLocaleString()}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        ad.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                        ad.status === 'pending_moderation' ? 'bg-amber-100 text-amber-800' :
                        ad.status === 'awaiting_payment' ? 'bg-blue-100 text-blue-800' :
                        ad.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {ad.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3.5 capitalize text-slate-700 font-medium">{ad.packageId}</td>
                    <td className="p-3.5 text-right space-x-1.5">
                      {ad.status !== 'active' && (
                        <button
                          onClick={() => handleModerate(ad.id, 'approve')}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px]"
                        >
                          Approve
                        </button>
                      )}
                      {ad.status !== 'rejected' && (
                        <button
                          onClick={() => handleModerate(ad.id, 'reject', 'Policy violation')}
                          className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold text-[11px]"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PRICING & SETTINGS CONFIGURATION (Admin Publishing & Subscription Controls) */}
      {activeTab === 'pricing' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 max-w-4xl">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Marketplace Fee Configuration & Policy Settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Administrators configure the exact publishing and renewal fees. Changes immediately govern all Jjuma Pay checkouts and database uploads.
            </p>
          </div>

          {/* Core Administrator Fee Controls (Publishing & Subscription Fees) */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border-2 border-emerald-500/30 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
                  Publishing Fee & Subscription Fee Configuration
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  The admin sets both fees below. Unpaid ads are prevented from uploading to the database until payment is verified.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    New Ad Publishing Fee (UGX)
                  </label>
                  <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-800">
                    Posting Link
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">UGX</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={standardListingFeeUgx}
                    onChange={(e) => setStandardListingFeeUgx(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-12 pr-3 py-2 text-base font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Charged on pay.jjuma.com/pay/kumpimarketuganda when a seller publishes a new ad.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-teal-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Ad Re-subscription / Renewal Fee (UGX)
                  </label>
                  <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-teal-100 text-teal-800">
                    Renewal Link
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">UGX</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={renewalFeeUgx}
                    onChange={(e) => setRenewalFeeUgx(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-12 pr-3 py-2 text-base font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Charged on pay.jjuma.com/pay/kumpimarketugandarenewal when an expired ad is renewed for 30 days.
                </p>
              </div>
            </div>
          </div>

          {/* Visibility Packages Configuration */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Promotional Visibility Package Tiers (UGX)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {editedPackages &&
                Object.entries(editedPackages).map(([key, pkg]: [string, any]) => (
                  <div key={key} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <span className="font-bold text-sm text-slate-900 block">{pkg.name}</span>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Fee (UGX)</label>
                        <input
                          type="number"
                          value={pkg.feeUgx}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], feeUgx: Number(e.target.value) }
                            }))
                          }
                          className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Duration (Days)</label>
                        <input
                          type="number"
                          value={pkg.durationDays}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], durationDays: Number(e.target.value) }
                            }))
                          }
                          className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Platform Settings Toggles */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Payment & Publication Policy Toggles
            </h4>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  Automatically publish advertisements once payment is confirmed
                </span>
                <span className="text-[11px] text-slate-500">
                  When enabled, verified paid listings go live immediately without waiting for manual admin queue review.
                </span>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sandboxMode}
                onChange={(e) => setSandboxMode(e.target.checked)}
                className="w-4 h-4 text-emerald-600 rounded"
              />
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  Mobile Money Sandbox Mode
                </span>
                <span className="text-[11px] text-slate-500">
                  Permits instant simulated payment prompts for testing MTN MoMo & Airtel Money workflows.
                </span>
              </div>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              onClick={handleSaveSettings}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save Pricing & Settings</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: CATEGORY MANAGER */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          {/* Add Category Form */}
          <form onSubmit={handleCreateCategory} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Add New Marketplace Category</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category Name (e.g. Solar & Renewable Energy)"
                className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              />
              <input
                type="number"
                value={newCatFee}
                onChange={(e) => setNewCatFee(e.target.value)}
                placeholder="Base Listing Fee (UGX)"
                className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-bold tabular-nums"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short Description"
                className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-medium"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </form>

          {/* Existing Categories Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Category Name</th>
                  <th className="p-3.5">Slug</th>
                  <th className="p-3.5">Listing Fee (UGX)</th>
                  <th className="p-3.5">Subcategories</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3.5 font-bold text-slate-900">{c.name}</td>
                    <td className="p-3.5 font-mono text-slate-500">{c.slug}</td>
                    <td className="p-3.5 font-bold text-slate-800 tabular-nums">
                      UGX {c.listingFeeUgx.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-slate-500">{c.subcategories.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PAYMENT TRANSACTIONS LEDGER */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Official Payment Ledger & Audit Trail
            </h3>
            <p className="text-xs text-slate-500">
              All payment transactions across MTN Mobile Money, Airtel Money, and Cards with idempotency keys.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Reference</th>
                  <th className="p-3.5">Receipt #</th>
                  <th className="p-3.5">Seller</th>
                  <th className="p-3.5">Listing</th>
                  <th className="p-3.5">Provider</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3.5 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="p-3.5 font-mono text-slate-700">{p.reference}</td>
                    <td className="p-3.5 font-mono font-bold text-slate-900">{p.receiptNumber}</td>
                    <td className="p-3.5 font-semibold text-slate-800">{p.sellerName}</td>
                    <td className="p-3.5 text-slate-600 max-w-xs truncate">{p.listingTitle}</td>
                    <td className="p-3.5 uppercase font-semibold text-slate-700">{p.provider}</td>
                    <td className="p-3.5 font-extrabold text-slate-900 tabular-nums">
                      UGX {p.amountUgx.toLocaleString()}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        p.status === 'successful' ? 'bg-emerald-100 text-emerald-800' :
                        p.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Platform Security & Audit Trail</h3>
            <p className="text-xs text-slate-500">
              Immutable chronological records of admin actions, payments, and moderation events.
            </p>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 font-mono text-[11px]">{log.action}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{log.actorName} ({log.actorRole})</span>
                  </div>
                  <p className="text-slate-700 mt-0.5">{log.details}</p>
                </div>
                <span className="text-[11px] text-slate-400 font-mono shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
