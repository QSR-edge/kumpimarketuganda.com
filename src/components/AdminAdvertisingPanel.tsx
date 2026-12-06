import React, { useState, useEffect, useCallback } from 'react';
import {
  Video,
  CheckCircle2,
  XCircle,
  Pause,
  Play,
  Trash2,
  Eye,
  Plus,
  Pencil,
  ExternalLink,
  RotateCw,
  DollarSign,
  MousePointerClick,
  Sliders,
  X
} from 'lucide-react';
import {
  AdvertisingPackage,
  VideoAdAnalyticsSummary,
  VideoAdPlacement,
  VideoAdvertisement
} from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { buildCleanYouTubeEmbedUrl } from '../lib/youtubeAds';

const ALL_PLACEMENTS: Array<{ id: VideoAdPlacement; label: string }> = [
  { id: 'hero_video', label: 'Hero Video' },
  { id: 'homepage', label: 'Homepage' },
  { id: 'feed', label: 'Listings Feed' },
  { id: 'mobile', label: 'Mobile APK' }
];

export const AdminAdvertisingPanel: React.FC = () => {
  const { addToast, triggerDataRefresh } = useApp();

  const [ads, setAds] = useState<VideoAdvertisement[]>([]);
  const [packages, setPackages] = useState<AdvertisingPackage[]>([]);
  const [analytics, setAnalytics] = useState<VideoAdAnalyticsSummary>({
    totalAds: 0,
    activeAds: 0,
    pendingAds: 0,
    rejectedAds: 0,
    expiredAds: 0,
    pausedAds: 0,
    totalImpressions: 0,
    totalClicks: 0,
    totalRevenueUgx: 0,
    revenueByPackage: [],
    topAds: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'active' | 'paused' | 'rejected' | 'expired' | 'unpaid'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Preview / Reject / Edit / Delete Modals
  const [previewAd, setPreviewAd] = useState<VideoAdvertisement | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VideoAdvertisement | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editTarget, setEditTarget] = useState<VideoAdvertisement | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDays, setEditDays] = useState(7);
  const [editPriority, setEditPriority] = useState(1);
  const [editPlacements, setEditPlacements] = useState<VideoAdPlacement[]>(['hero_video', 'homepage', 'mobile']);
  const [deleteTarget, setDeleteTarget] = useState<VideoAdvertisement | null>(null);

  // Advertising Package Create / Edit Form
  const [showPkgForm, setShowPkgForm] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string>('');
  const [pkgName, setPkgName] = useState('');
  const [pkgPrice, setPkgPrice] = useState('10000');
  const [pkgDays, setPkgDays] = useState('7');
  const [pkgPriority, setPkgPriority] = useState('1');
  const [pkgMaxActive, setPkgMaxActive] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgPlacements, setPkgPlacements] = useState<VideoAdPlacement[]>(['hero_video', 'homepage', 'mobile']);
  const [isSavingPkg, setIsSavingPkg] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [adsData, pkgs] = await Promise.all([
        api.adminGetVideoAds(),
        api.getAdvertisingPackages(true)
      ]);
      setAds(adsData.advertisements);
      setAnalytics(adsData.analytics);
      setPackages(pkgs);
    } catch (err: any) {
      addToast(err?.message || 'Could not load Advertising Management data.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAction = async (
    ad: VideoAdvertisement,
    body: {
      action: 'approve' | 'reject' | 'pause' | 'resume' | 'update';
      rejectionReason?: string;
      durationDays?: number;
      placements?: VideoAdPlacement[];
      rotationPriority?: number;
      title?: string;
    },
    successText: string
  ) => {
    setBusyId(ad.id);
    try {
      await api.adminActionVideoAd(ad.id, body);
      addToast(successText, 'success');
      setRejectTarget(null);
      setRejectReason('');
      setEditTarget(null);
      await loadAll();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteAd = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await api.adminDeleteVideoAd(deleteTarget.id);
      addToast(`Deleted video ad "${deleteTarget.title}".`, 'success');
      setDeleteTarget(null);
      await loadAll();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Delete failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (ad: VideoAdvertisement) => {
    setEditTarget(ad);
    setEditTitle(ad.title);
    setEditDays(ad.durationDays || 7);
    setEditPriority(ad.rotationPriority || 1);
    setEditPlacements(ad.placements?.length ? ad.placements : ['hero_video', 'homepage', 'mobile']);
  };

  const openCreatePkgForm = () => {
    setEditingPkgId('');
    setPkgName('');
    setPkgPrice('15000');
    setPkgDays('14');
    setPkgPriority('2');
    setPkgMaxActive('');
    setPkgDesc('');
    setPkgActive(true);
    setPkgPlacements(['hero_video', 'homepage', 'mobile']);
    setShowPkgForm(true);
  };

  const openEditPkgForm = (pkg: AdvertisingPackage) => {
    setEditingPkgId(pkg.id);
    setPkgName(pkg.name);
    setPkgPrice(String(pkg.priceUgx));
    setPkgDays(String(pkg.durationDays));
    setPkgPriority(String(pkg.rotationPriority));
    setPkgMaxActive(pkg.maxActiveAds ? String(pkg.maxActiveAds) : '');
    setPkgDesc(pkg.description || '');
    setPkgActive(pkg.isActive);
    setPkgPlacements(pkg.placements?.length ? pkg.placements : ['hero_video', 'homepage', 'mobile']);
    setShowPkgForm(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) {
      addToast('Package name is required.', 'error');
      return;
    }
    setIsSavingPkg(true);
    try {
      await api.saveAdvertisingPackage({
        id: editingPkgId || undefined,
        name: pkgName.trim(),
        priceUgx: Math.max(0, Math.round(Number(pkgPrice) || 0)),
        durationDays: Math.max(1, Math.round(Number(pkgDays) || 7)),
        rotationPriority: Math.max(1, Math.round(Number(pkgPriority) || 1)),
        maxActiveAds: pkgMaxActive.trim() ? Math.max(1, Math.round(Number(pkgMaxActive))) : undefined,
        description: pkgDesc.trim(),
        isActive: pkgActive,
        placements: pkgPlacements.length ? pkgPlacements : ['hero_video']
      });
      addToast(editingPkgId ? 'Advertising package updated.' : 'Advertising package created.', 'success');
      setShowPkgForm(false);
      await loadAll();
    } catch (err: any) {
      addToast(err?.message || 'Failed to save package.', 'error');
    } finally {
      setIsSavingPkg(false);
    }
  };

  const handleTogglePackageActive = async (pkg: AdvertisingPackage) => {
    setBusyId(pkg.id);
    try {
      await api.saveAdvertisingPackage({
        ...pkg,
        isActive: !pkg.isActive
      });
      addToast(`Package "${pkg.name}" ${!pkg.isActive ? 'enabled' : 'disabled'}.`, 'success');
      await loadAll();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update package.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePackage = async (pkg: AdvertisingPackage) => {
    setBusyId(pkg.id);
    try {
      await api.deleteAdvertisingPackage(pkg.id);
      addToast(`Deleted package "${pkg.name}".`, 'success');
      await loadAll();
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete package.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filteredAds = ads.filter((ad) => {
    if (statusFilter === 'pending' && !(ad.approvalStatus === 'pending' && ad.paymentStatus === 'paid')) return false;
    if (statusFilter === 'active' && ad.displayStatus !== 'active') return false;
    if (statusFilter === 'paused' && ad.displayStatus !== 'paused') return false;
    if (statusFilter === 'rejected' && ad.approvalStatus !== 'rejected') return false;
    if (statusFilter === 'expired' && ad.displayStatus !== 'expired') return false;
    if (statusFilter === 'unpaid' && ad.paymentStatus === 'paid') return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      ad.title.toLowerCase().includes(q) ||
      (ad.advertiserName || '').toLowerCase().includes(q) ||
      (ad.advertiserEmail || '').toLowerCase().includes(q) ||
      (ad.websiteDomain || '').toLowerCase().includes(q) ||
      ad.youtubeVideoId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <Video className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-black uppercase tracking-wide text-slate-900">
              Advertising Management
            </h2>
            <p className="text-[10.5px] text-slate-500">
              Approve paid YouTube video ads, inspect website destinations, manage dynamic packages, and track revenue.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
        >
          <RotateCw className={`w-3 h-3 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 8 Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Total Ads</span>
          <span className="text-sm font-black text-slate-900 tabular-nums">{analytics.totalAds}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Active</span>
          <span className="text-sm font-black text-emerald-700 tabular-nums">{analytics.activeAds}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Pending</span>
          <span className="text-sm font-black text-amber-600 tabular-nums">{analytics.pendingAds}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Rejected</span>
          <span className="text-sm font-black text-rose-600 tabular-nums">{analytics.rejectedAds}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Expired</span>
          <span className="text-sm font-black text-slate-600 tabular-nums">{analytics.expiredAds}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Impressions</span>
          <span className="text-sm font-black text-slate-900 tabular-nums">{analytics.totalImpressions.toLocaleString()}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-slate-200">
          <span className="text-[9px] font-bold text-slate-400 uppercase block">Clicks</span>
          <span className="text-sm font-black text-blue-700 tabular-nums">{analytics.totalClicks.toLocaleString()}</span>
        </div>
        <div className="bg-white p-2 rounded-lg border border-emerald-200 bg-emerald-50/40">
          <span className="text-[9px] font-bold text-emerald-700 uppercase block">Ad Revenue</span>
          <span className="text-sm font-black text-emerald-900 tabular-nums">
            UGX {analytics.totalRevenueUgx.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Submitted Video Advertisements Moderation */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending Approval'],
                ['active', 'Active'],
                ['paused', 'Paused'],
                ['rejected', 'Rejected'],
                ['expired', 'Expired'],
                ['unpaid', 'Unpaid']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-bold cursor-pointer ${
                  statusFilter === key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search advertiser, domain, or YouTube ID..."
            className="w-full sm:w-56 px-2.5 py-1 rounded-md border border-slate-300 text-[11px]"
          />
        </div>

        {filteredAds.length === 0 ? (
          <div className="p-6 text-center rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
            No advertisements match the selected filter.
          </div>
        ) : (
          <div className="space-y-2">
            {filteredAds.map((ad) => {
              const ctr = ad.impressionsCount > 0 ? ((ad.clicksCount / ad.impressionsCount) * 100).toFixed(2) : '0.00';
              const busy = busyId === ad.id;
              return (
                <div
                  key={ad.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <img
                      src={ad.thumbnailUrl}
                      alt={ad.title}
                      className="w-24 h-14 rounded-md object-cover bg-black border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-slate-900 truncate max-w-[240px]">{ad.title}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                            ad.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ad.paymentStatus}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                            ad.approvalStatus === 'approved'
                              ? 'bg-emerald-700 text-white'
                              : ad.approvalStatus === 'rejected'
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {ad.approvalStatus}
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-white border border-slate-300 text-slate-700">
                          {ad.displayStatus}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-600">
                        <strong>{ad.advertiserName}</strong> ({ad.advertiserEmail}) ·{' '}
                        <strong>{ad.packageName}</strong> (UGX {Number(ad.priceUgx || 0).toLocaleString()} · {ad.durationDays}d · Priority {ad.rotationPriority}) ·{' '}
                        {ad.videoDurationSeconds}s video
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 text-[10px]">
                        <a
                          href={ad.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>YT: {ad.youtubeVideoId}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                        {ad.websiteUrl && (
                          <a
                            href={ad.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>Visit: {ad.websiteDomain || ad.websiteUrl}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        <span className="text-slate-500 tabular-nums">
                          {ad.impressionsCount.toLocaleString()} imp · {ad.clicksCount.toLocaleString()} clicks · {ctr}% CTR
                        </span>
                      </div>
                      {ad.rejectionReason && (
                        <p className="text-[10px] text-rose-700 font-medium">Reason: {ad.rejectionReason}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewAd(ad)}
                      className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>

                    {ad.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={busy || ad.paymentStatus !== 'paid'}
                        title={ad.paymentStatus !== 'paid' ? 'Wait until Jjuma Pay confirms payment' : 'Approve & publish live'}
                        onClick={() => void handleAction(ad, { action: 'approve' }, `"${ad.title}" approved and live!`)}
                        className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                    )}

                    {ad.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(ad);
                          setRejectReason(ad.rejectionReason || '');
                        }}
                        className="px-2 py-1 rounded bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                    )}

                    {ad.displayStatus === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAction(ad, { action: 'pause' }, `"${ad.title}" paused.`)}
                        className="px-2 py-1 rounded bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </button>
                    )}

                    {ad.displayStatus === 'paused' && ad.approvalStatus === 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAction(ad, { action: 'resume' }, `"${ad.title}" resumed.`)}
                        className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>Resume</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openEditModal(ad)}
                      className="px-2 py-1 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(ad)}
                      className="px-2 py-1 rounded bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dynamic Advertising Packages Configuration */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-emerald-700" />
            <h3 className="text-xs font-black text-slate-900">Advertising Packages &amp; Dynamic Pricing</h3>
          </div>
          <button
            type="button"
            onClick={openCreatePkgForm}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>New Package</span>
          </button>
        </div>

        {showPkgForm && (
          <form onSubmit={handleSavePackage} className="p-3 rounded-lg bg-slate-50 border border-slate-300 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-black text-slate-900">
                {editingPkgId ? 'Edit Advertising Package' : 'Create Advertising Package'}
              </span>
              <button
                type="button"
                onClick={() => setShowPkgForm(false)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-0.5">Package Name</label>
                <input
                  type="text"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-0.5">Price (UGX)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-0.5">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pkgDays}
                  onChange={(e) => setPkgDays(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-0.5">Rotation Priority</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={pkgPriority}
                  onChange={(e) => setPkgPriority(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-0.5">Max Active Ads (opt)</label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={pkgMaxActive}
                  onChange={(e) => setPkgMaxActive(e.target.value)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
              <input
                type="text"
                placeholder="Package description..."
                value={pkgDesc}
                onChange={(e) => setPkgDesc(e.target.value)}
                className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                {ALL_PLACEMENTS.map((pl) => (
                  <label key={pl.id} className="inline-flex items-center gap-1 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pkgPlacements.includes(pl.id)}
                      onChange={(e) =>
                        setPkgPlacements((prev) =>
                          e.target.checked ? [...prev, pl.id] : prev.filter((x) => x !== pl.id)
                        )
                      }
                    />
                    <span>{pl.label}</span>
                  </label>
                ))}
                <label className="inline-flex items-center gap-1 font-bold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkgActive}
                    onChange={(e) => setPkgActive(e.target.checked)}
                  />
                  <span>Enabled</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={isSavingPkg}
                className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSavingPkg ? 'Saving...' : 'Save Package'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`p-2.5 rounded-lg border text-[11px] space-y-1.5 ${
                pkg.isActive ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-100 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-extrabold text-slate-900">{pkg.name}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${
                    pkg.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {pkg.isActive ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div className="text-sm font-black text-emerald-800 tabular-nums">
                UGX {Number(pkg.priceUgx || 0).toLocaleString()}
              </div>
              <p className="text-[10px] text-slate-600">
                {pkg.durationDays} days · Priority {pkg.rotationPriority}
                {pkg.maxActiveAds ? ` · Max ${pkg.maxActiveAds}` : ''}
              </p>
              <div className="flex items-center gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => openEditPkgForm(pkg)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === pkg.id}
                  onClick={() => void handleTogglePackageActive(pkg)}
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold cursor-pointer"
                >
                  {pkg.isActive ? 'Disable' : 'Enable'}
                </button>
                <button
                  type="button"
                  disabled={busyId === pkg.id}
                  onClick={() => void handleDeletePackage(pkg)}
                  className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer ml-auto"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue & Top Performance Breakdown */}
      {(analytics.revenueByPackage.length > 0 || (analytics.topAds || []).length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
              <h3 className="text-xs font-black text-slate-900">Revenue by Package</h3>
            </div>
            <div className="space-y-1.5">
              {analytics.revenueByPackage.map((row) => (
                <div key={row.packageName} className="flex items-center justify-between text-[11px] p-2 rounded bg-slate-50">
                  <span className="font-bold text-slate-800">
                    {row.packageName} <span className="text-slate-500 font-normal">({row.count} paid)</span>
                  </span>
                  <span className="font-black text-emerald-800 tabular-nums">UGX {(row.revenueUgx || row.amountUgx || 0).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5 text-blue-700" />
              <h3 className="text-xs font-black text-slate-900">Top Performing Video Ads</h3>
            </div>
            <div className="space-y-1.5">
              {(analytics.topAds || []).map((row) => (
                <div key={row.id} className="flex items-center justify-between text-[11px] p-2 rounded bg-slate-50 gap-2">
                  <span className="font-bold text-slate-800 truncate">{row.title}</span>
                  <span className="text-slate-700 font-semibold tabular-nums shrink-0">
                    {row.impressionsCount} imp · {row.clicksCount} clicks ({row.ctr ?? row.ctrPercent ?? 0}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Safe Admin Preview Modal */}
      {previewAd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3" onClick={() => setPreviewAd(null)}>
          <div className="bg-white rounded-xl max-w-lg w-full p-4 space-y-3 shadow-2xl border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="min-w-0">
                <h3 className="text-xs font-black text-slate-900 truncate">{previewAd.title}</h3>
                <p className="text-[10.5px] text-slate-500">
                  {previewAd.advertiserName} ({previewAd.advertiserEmail}) · {previewAd.videoDurationSeconds}s
                </p>
              </div>
              <button type="button" onClick={() => setPreviewAd(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative aspect-video rounded-lg overflow-hidden bg-black">
              <iframe
                src={buildCleanYouTubeEmbedUrl(previewAd.youtubeVideoId)}
                title={previewAd.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                className="w-full h-full border-0"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <a
                href={previewAd.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
              >
                <span>Open YouTube Source</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              {previewAd.websiteUrl && (
                <a
                  href={previewAd.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                >
                  <span>Visit {previewAd.websiteDomain || 'Website'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 space-y-3 shadow-2xl border border-slate-200">
            <h3 className="text-xs font-black text-slate-900">Reject Video Advertisement</h3>
            <p className="text-[11px] text-slate-600">
              Provide a clear reason for rejecting <strong>&quot;{rejectTarget.title}&quot;</strong> (visible to the advertiser):
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Broken YouTube video link or misleading website destination."
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() =>
                  void handleAction(
                    rejectTarget,
                    {
                      action: 'reject',
                      rejectionReason: rejectReason.trim() || 'Advertisement does not meet marketplace guidelines.'
                    },
                    `Rejected "${rejectTarget.title}".`
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Schedule / Priority / Placements Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-md w-full p-4 space-y-3 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-900">Edit Video Advertisement Settings</h3>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Campaign Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={editDays}
                  onChange={(e) => setEditDays(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rotation Priority</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editPriority}
                  onChange={(e) => setEditPriority(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {ALL_PLACEMENTS.map((pl) => (
                <label key={pl.id} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editPlacements.includes(pl.id)}
                    onChange={(e) =>
                      setEditPlacements((prev) =>
                        e.target.checked ? [...prev, pl.id] : prev.filter((x) => x !== pl.id)
                      )
                    }
                  />
                  <span>{pl.label}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === editTarget.id}
                onClick={() =>
                  void handleAction(
                    editTarget,
                    {
                      action: 'update',
                      title: editTitle.trim(),
                      durationDays: Math.max(1, editDays),
                      rotationPriority: Math.max(1, editPriority),
                      placements: editPlacements.length ? editPlacements : ['hero_video']
                    },
                    `Updated "${editTitle.trim()}".`
                  )
                }
                className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 space-y-3 shadow-2xl border border-slate-200 text-xs">
            <h3 className="font-black text-rose-700">Delete Video Advertisement</h3>
            <p className="text-slate-700">
              Permanently remove <strong>&quot;{deleteTarget.title}&quot;</strong>? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.id}
                onClick={() => void handleConfirmDeleteAd()}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
