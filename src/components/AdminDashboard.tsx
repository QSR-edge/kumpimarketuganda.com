import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { AdminStats, Advertisement, ListingReport, PaymentTransaction, AuditLog, Category, User, PrivacyRequest, AdminPasscodeInfo } from '../types';
import { api } from '../lib/api';
import { syncUserEnforcementDoc, subscribePendingAppealsForAdmin } from '../lib/firebase';
import { normalizePackagesMap } from '../lib/packages';
import { ProtectedKycImage } from './ProtectedKycImage';
import { AdminSubscriptionsTab } from './AdminSubscriptionsTab';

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
  EyeOff,
  Save,
  Plus,
  Pencil,
  Trash2,
  RotateCw,
  Check,
  X,
  Mail,
  Filter,
  Sliders,
  Percent,
  CheckSquare,
  Square,
  BadgeCheck,
  Ban,
  UserCheck,
  ShieldAlert,
  Building2,
  User as UserIcon,
  Lock,
  Unlock,
  KeyRound,
  Flame,
  Sparkles,
  Clock,
  Play,
  Pause,
  ArrowUpRight,
  Copy,
  Download,
  ChevronLeft,
  ChevronRight,
  Activity,
  Crown
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    firebaseUid,
    isFirebaseAuthReady,
    openLoginModal,
    logout,
    settings,
    refreshSettings,
    categories,
    refreshCategories,
    addToast,
    refreshDataCounter,
    triggerDataRefresh,
    openSupportContact,
    setSelectedListingId
  } = useApp();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [listings, setListings] = useState<Advertisement[]>([]);
  const [reports, setReports] = useState<ListingReport[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequest[]>([]);
  const [privacyNotesMap, setPrivacyNotesMap] = useState<Record<string, string>>({});
  const [isUpdatingPrivacyId, setIsUpdatingPrivacyId] = useState<string | null>(null);

  // Admin Panel Passcode Gate & Multi-Passcode Management State (session token kept in memory only)
  const [passcodeStatusLoading, setPasscodeStatusLoading] = useState<boolean>(true);
  const [hasPasscode, setHasPasscode] = useState<boolean>(true);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState<boolean>(false);
  const [isPanelUnlocked, setIsPanelUnlocked] = useState<boolean>(false);
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [showPasscodeText, setShowPasscodeText] = useState<boolean>(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [setupLabel, setSetupLabel] = useState<string>('Primary Admin Passcode');
  const [setupPasscode, setSetupPasscode] = useState<string>('');
  const [setupConfirm, setSetupConfirm] = useState<string>('');
  const [passcodesList, setPasscodesList] = useState<AdminPasscodeInfo[]>([]);
  const [isLoadingPasscodes, setIsLoadingPasscodes] = useState<boolean>(false);
  const [newPasscodeLabel, setNewPasscodeLabel] = useState<string>('');
  const [newPasscodeSecret, setNewPasscodeSecret] = useState<string>('');
  const [newPasscodeConfirm, setNewPasscodeConfirm] = useState<string>('');
  const [showNewPasscodeText, setShowNewPasscodeText] = useState<boolean>(false);
  const [isCreatingPasscode, setIsCreatingPasscode] = useState<boolean>(false);
  const [togglingPasscodeId, setTogglingPasscodeId] = useState<string | null>(null);
  const [deletePasscodeTarget, setDeletePasscodeTarget] = useState<AdminPasscodeInfo | null>(null);
  const [isDeletingPasscodeId, setIsDeletingPasscodeId] = useState<string | null>(null);
  const [workerCodeBusy, setWorkerCodeBusy] = useState<string | null>(null);
  const [copiedWorkerTarget, setCopiedWorkerTarget] = useState<'account' | 'public' | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'moderation' | 'banners' | 'pricing' | 'subscriptions' | 'categories' | 'payments' | 'privacy' | 'audit' | 'security'>('overview');

  // Pagination states for tab pages
  const [usersPage, setUsersPage] = useState(1);
  const [moderationPage, setModerationPage] = useState(1);
  const [bannersPage, setBannersPage] = useState(1);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [privacyPage, setPrivacyPage] = useState(1);
  const [categoriesPage, setCategoriesPage] = useState(1);
  const ADMIN_PAGE_SIZE = 4;

  // Boosted Promotional Banner Admin State
  const [bannerFilter, setBannerFilter] = useState<'all' | 'active' | 'paused' | 'expired'>('all');
  const [bannerSearch, setBannerSearch] = useState('');
  const [manualBoostListingId, setManualBoostListingId] = useState('');
  const [manualBoostDays, setManualBoostDays] = useState<number>(settings?.boostBannerDurationDays ?? 14);
  const [isManagingBannerId, setIsManagingBannerId] = useState<string | null>(null);
  const [isBoostingManual, setIsBoostingManual] = useState(false);

  // Accounts & KYC Management State
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'suspended' | 'banned_suspended' | 'restricted' | 'appeals_pending' | 'business' | 'regular'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [reviewingUser, setReviewingUser] = useState<User | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [suspensionReasonInput, setSuspensionReasonInput] = useState('');
  const [adminDecisionNote, setAdminDecisionNote] = useState('');
  const [editCanAppeal, setEditCanAppeal] = useState(true);
  const [editAccountType, setEditAccountType] = useState<'regular' | 'business'>('regular');
  const [editPermissions, setEditPermissions] = useState({
    canPostAds: true,
    canMessage: true,
    canPostWanted: true,
    canContactSellers: true
  });
  const [isUpdatingUserId, setIsUpdatingUserId] = useState<string | null>(null);

  // Pricing & Settings Edit Form
  const [standardListingFeeUgx, setStandardListingFeeUgx] = useState(settings?.standardListingFeeUgx ?? 5000);
  const [renewalFeeUgx, setRenewalFeeUgx] = useState(settings?.renewalFeeUgx ?? 2000);
  const [editedPackages, setEditedPackages] = useState<Record<string, any>>(() =>
    normalizePackagesMap(settings?.packages, settings)
  );
  const [showAddPkgForm, setShowAddPkgForm] = useState(false);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgTagline, setNewPkgTagline] = useState('');
  const [newPkgFee, setNewPkgFee] = useState('10000');
  const [newPkgDays, setNewPkgDays] = useState('30');
  const [newPkgQty, setNewPkgQty] = useState('1');
  const [newPkgBoostPrice, setNewPkgBoostPrice] = useState('5000');
  const [newPkgFeaturedPrice, setNewPkgFeaturedPrice] = useState('10000');
  const [newPkgScope, setNewPkgScope] = useState<'all' | 'regular' | 'business'>('all');
  const [newPkgBadge, setNewPkgBadge] = useState('');
  const [newPkgFeatures, setNewPkgFeatures] = useState('');
  const [autoApprove, setAutoApprove] = useState(settings?.autoApprovePaidListings ?? true);
  const [sandboxMode, setSandboxMode] = useState(settings?.sandboxMode ?? true);
  const [freePostingEnabled, setFreePostingEnabled] = useState(Boolean(settings?.freePostingEnabled));
  const [isTogglingFreePosting, setIsTogglingFreePosting] = useState(false);
  const [freeBoostEnabled, setFreeBoostEnabled] = useState(Boolean(settings?.freeBoostEnabled));
  const [isTogglingFreeBoost, setIsTogglingFreeBoost] = useState(false);
  const [globalBoostPriceUgx, setGlobalBoostPriceUgx] = useState<number>(
    typeof settings?.boostPriceUgx === 'number'
      ? settings.boostPriceUgx
      : (typeof settings?.packages?.standard?.boostPriceUgx === 'number' ? settings.packages.standard.boostPriceUgx : 5000)
  );
  const [freeRenewalEnabled, setFreeRenewalEnabled] = useState(Boolean(settings?.freeRenewalEnabled));
  const [freeRenewalLimitPerUser, setFreeRenewalLimitPerUser] = useState<number>(Number(settings?.freeRenewalLimitPerUser ?? 1));
  const [freeRenewalPromoId, setFreeRenewalPromoId] = useState<string>(settings?.freeRenewalPromoId || 'promo_1');
  const [isTogglingFreeRenewal, setIsTogglingFreeRenewal] = useState(false);
  const [freeRenewalCampaignClaims, setFreeRenewalCampaignClaims] = useState<number>(0);
  const [heroNotice, setHeroNotice] = useState(settings?.heroNotice || '');
  const [boostBannerDurationDays, setBoostBannerDurationDays] = useState<number>(settings?.boostBannerDurationDays ?? 14);
  const [boostBannerRotationSeconds, setBoostBannerRotationSeconds] = useState<number>(settings?.boostBannerRotationSeconds ?? 5);
  const [isSavingBannerSettings, setIsSavingBannerSettings] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const settingsInitializedRef = useRef(false);

  // Category Edit State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatFee, setEditingCatFee] = useState<number>(5000);

  // Listing Item Price Edit State (Admin override)
  const [editingAdPriceId, setEditingAdPriceId] = useState<string | null>(null);
  const [editingAdPriceVal, setEditingAdPriceVal] = useState<number>(0);
  const [isSavingAdPrice, setIsSavingAdPrice] = useState(false);

  const handleUpdateAdPrice = async (adId: string) => {
    if (!currentUser) return;
    setIsSavingAdPrice(true);
    try {
      await api.updateListing(adId, { price: Number(editingAdPriceVal) }, currentUser);
      setListings((prev) =>
        prev.map((ad) => (ad.id === adId ? { ...ad, price: Number(editingAdPriceVal) } : ad))
      );
      if (manualFoundListing && manualFoundListing.id === adId) {
        setManualFoundListing({ ...manualFoundListing, price: Number(editingAdPriceVal) });
      }
      setEditingAdPriceId(null);
      addToast(`Listing price successfully updated to UGX ${Number(editingAdPriceVal).toLocaleString()}!`, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update listing price', 'error');
    } finally {
      setIsSavingAdPrice(false);
    }
  };

  // Bulk Price Editing by Category State
  const [bulkCategoryFilter, setBulkCategoryFilter] = useState<string>('all');
  const [selectedListingIds, setSelectedListingIds] = useState<string[]>([]);
  const [bulkPriceMode, setBulkPriceMode] = useState<'fixed' | 'percent' | 'flat'>('fixed');
  const [bulkPriceValue, setBulkPriceValue] = useState<string>('');
  const [isApplyingBulkPrice, setIsApplyingBulkPrice] = useState<boolean>(false);

  const filteredListings = listings.filter((ad) => {
    if (bulkCategoryFilter === 'all') return true;
    return ad.categoryId === bulkCategoryFilter;
  });

  const toggleSelectListing = (id: string) => {
    setSelectedListingIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const currentFilteredIds = filteredListings.map((l) => l.id);
    const allSelected = currentFilteredIds.length > 0 && currentFilteredIds.every((id) => selectedListingIds.includes(id));
    if (allSelected) {
      setSelectedListingIds((prev) => prev.filter((id) => !currentFilteredIds.includes(id)));
    } else {
      setSelectedListingIds((prev) => Array.from(new Set([...prev, ...currentFilteredIds])));
    }
  };

  const selectOnlyCategory = (catId: string) => {
    setBulkCategoryFilter(catId);
    const inCat = listings.filter((l) => catId === 'all' || l.categoryId === catId).map((l) => l.id);
    setSelectedListingIds(inCat);
    addToast(`Selected all ${inCat.length} listing(s) in category`, 'info');
  };

  const isAllFilteredSelected =
    filteredListings.length > 0 &&
    filteredListings.every((ad) => selectedListingIds.includes(ad.id));

  const previewItem = selectedListingIds.length > 0
    ? listings.find((ad) => selectedListingIds.includes(ad.id))
    : null;
  const previewOriginalPrice = previewItem ? Number(previewItem.price || 0) : 0;
  const previewNum = Number(bulkPriceValue);
  let previewNewPrice: number | null = null;
  if (previewItem && !isNaN(previewNum) && bulkPriceValue.trim() !== '') {
    if (bulkPriceMode === 'fixed') previewNewPrice = Math.max(0, Math.round(previewNum));
    else if (bulkPriceMode === 'percent') previewNewPrice = Math.max(0, Math.round(previewOriginalPrice * (1 + previewNum / 100)));
    else if (bulkPriceMode === 'flat') previewNewPrice = Math.max(0, Math.round(previewOriginalPrice + previewNum));
  }

  const handleExecuteBulkPriceUpdate = async () => {
    if (selectedListingIds.length === 0) {
      addToast('Please select at least one listing to update prices', 'error');
      return;
    }
    const val = Number(bulkPriceValue);
    if (isNaN(val) || (bulkPriceMode === 'fixed' && val <= 0)) {
      addToast('Please enter a valid price amount', 'error');
      return;
    }
    if (!currentUser) return;

    setIsApplyingBulkPrice(true);
    try {
      const res = await api.bulkUpdateListingPrices(
        {
          listingIds: selectedListingIds,
          updateType: bulkPriceMode,
          value: val,
          categoryId: bulkCategoryFilter !== 'all' ? bulkCategoryFilter : undefined
        },
        currentUser
      );

      if (res.listings && res.listings.length > 0) {
        const map = new Map(res.listings.map((l) => [l.id, l.price]));
        setListings((prev) =>
          prev.map((ad) => {
            if (map.has(ad.id)) {
              return { ...ad, price: map.get(ad.id)! };
            }
            return ad;
          })
        );
      }

      addToast(
        `Successfully updated prices for ${res.updatedCount} listing(s) simultaneously!`,
        'success'
      );
      setSelectedListingIds([]);
      setBulkPriceValue('');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to apply bulk price update', 'error');
    } finally {
      setIsApplyingBulkPrice(false);
    }
  };

  // Sync settings when initially loaded without clobbering in-flight edits
  useEffect(() => {
    if (settings && !settingsInitializedRef.current) {
      settingsInitializedRef.current = true;
      setEditedPackages(normalizePackagesMap(settings.packages, settings));
      setStandardListingFeeUgx(settings.standardListingFeeUgx ?? 5000);
      setRenewalFeeUgx(settings.renewalFeeUgx ?? 2000);
      setAutoApprove(settings.autoApprovePaidListings ?? true);
      setSandboxMode(settings.sandboxMode ?? true);
      setFreePostingEnabled(Boolean(settings.freePostingEnabled));
      setFreeBoostEnabled(Boolean(settings.freeBoostEnabled));
      setGlobalBoostPriceUgx(
        typeof settings.boostPriceUgx === 'number'
          ? settings.boostPriceUgx
          : (typeof settings.packages?.standard?.boostPriceUgx === 'number' ? settings.packages.standard.boostPriceUgx : 5000)
      );
      setFreeRenewalEnabled(Boolean(settings.freeRenewalEnabled));
      setFreeRenewalLimitPerUser(Number(settings.freeRenewalLimitPerUser ?? 1));
      setFreeRenewalPromoId(settings.freeRenewalPromoId || 'promo_1');
      setHeroNotice(settings.heroNotice || '');
      const dur = Math.max(1, Number(settings.boostBannerDurationDays ?? 14));
      const rot = Math.max(3, Number(settings.boostBannerRotationSeconds ?? 5));
      setBoostBannerDurationDays(dur);
      setManualBoostDays(dur);
      setBoostBannerRotationSeconds(rot);
    }
  }, [settings]);

  // Category Add Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatFee, setNewCatFee] = useState('5000');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadAdminPasscodes = async () => {
    setIsLoadingPasscodes(true);
    try {
      const res = await api.listAdminPasscodes();
      setPasscodesList(res.passcodes);
      setEnvPasscodeConfigured(res.envPasscodeConfigured);
      setHasPasscode(res.envPasscodeConfigured || res.passcodes.length > 0);
    } catch (err: any) {
      if (err?.code === 'PASSCODE_REQUIRED') {
        api.lockAdminPanel();
        setIsPanelUnlocked(false);
      }
    } finally {
      setIsLoadingPasscodes(false);
    }
  };

  const loadAdminData = async () => {
    if (!currentUser || currentUser.role !== 'admin' || !isPanelUnlocked) return;
    try {
      const [s, fetchedUsers, allListings, reps, pays, logs, freeElig, privReqs] = await Promise.all([
        api.getAdminStats(currentUser),
        api.getUsers(currentUser).catch(() => []),
        api.getListings({ status: '' }, currentUser), // all statuses
        api.getReports(currentUser),
        api.getPayments({}, currentUser),
        api.getAuditLogs(currentUser),
        api.getFreeRenewalEligibility({}, currentUser).catch(() => null),
        api.getPrivacyRequests(true).catch(() => [])
      ]);
      setStats(s);
      setUsers(fetchedUsers);
      setListings(allListings);
      setReports(reps);
      setPayments(pays);
      setAuditLogs(logs);
      setPrivacyRequests(Array.isArray(privReqs) ? privReqs : []);
      if (freeElig && typeof freeElig.totalCampaignClaims === 'number') {
        setFreeRenewalCampaignClaims(freeElig.totalCampaignClaims);
      }
    } catch (e) {
      // Silent error handling
    }
  };

  const checkAdminPasscodeGate = async () => {
    if (!currentUser || currentUser.email?.toLowerCase().trim() !== 'saviorquest3@gmail.com') {
      setIsPanelUnlocked(false);
      setPasscodeStatusLoading(false);
      return;
    }
    if (!isFirebaseAuthReady) {
      setPasscodeStatusLoading(true);
      return;
    }
    if (!firebaseUid) {
      setIsPanelUnlocked(false);
      setPasscodeStatusLoading(false);
      setUnlockError('Authentication required. Please sign in again with your Admin account.');
      return;
    }
    setPasscodeStatusLoading(true);
    setUnlockError(null);
    try {
      const status = await api.getAdminPasscodeStatus();
      setHasPasscode(status.hasPasscode);
      setEnvPasscodeConfigured(status.envPasscodeConfigured);
      setIsPanelUnlocked(status.unlocked);
    } catch (err: any) {
      setIsPanelUnlocked(false);
      setHasPasscode(true);
      setUnlockError(err?.message || 'Unable to verify Admin Console passcode status. Please retry.');
    } finally {
      setPasscodeStatusLoading(false);
    }
  };

  useEffect(() => {
    void checkAdminPasscodeGate();
  }, [currentUser?.id, currentUser?.email, firebaseUid, isFirebaseAuthReady]);

  const rootRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const kpiRef = useRef<HTMLDivElement>(null);
  const [stickyOffsets, setStickyOffsets] = useState({
    bannerTop: 69,
    kpiTop: 117,
    sidebarTop: 163
  });

  useEffect(() => {
    if (!isPanelUnlocked) return;
    const updateStickyOffsets = () => {
      const headerEl = document.querySelector('header');
      const headerH = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 61;
      const bannerH = bannerRef.current ? Math.round(bannerRef.current.getBoundingClientRect().height) : 40;
      const kpiH = kpiRef.current ? Math.round(kpiRef.current.getBoundingClientRect().height) : 38;
      const computedGap = rootRef.current ? parseFloat(getComputedStyle(rootRef.current).rowGap || '8') : 8;
      const gap = Number.isFinite(computedGap) && computedGap > 0 ? Math.round(computedGap) : 8;
      const bannerTop = headerH + gap;
      const kpiTop = bannerTop + bannerH + gap;
      const sidebarTop = kpiTop + kpiH + gap;
      setStickyOffsets((prev) =>
        prev.bannerTop === bannerTop && prev.kpiTop === kpiTop && prev.sidebarTop === sidebarTop
          ? prev
          : { bannerTop, kpiTop, sidebarTop }
      );
    };

    updateStickyOffsets();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateStickyOffsets) : null;
    const headerEl = document.querySelector('header');
    if (observer) {
      if (headerEl) observer.observe(headerEl);
      if (rootRef.current) observer.observe(rootRef.current);
      if (bannerRef.current) observer.observe(bannerRef.current);
      if (kpiRef.current) observer.observe(kpiRef.current);
    }
    window.addEventListener('resize', updateStickyOffsets);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateStickyOffsets);
    };
  }, [isPanelUnlocked]);

  useEffect(() => {
    if (isPanelUnlocked) {
      void loadAdminData();
      void loadAdminPasscodes();
    }
  }, [isPanelUnlocked, currentUser?.id, refreshDataCounter]);

  const seenAppealSignatureRef = useRef<string>('');
  useEffect(() => {
    if (!isPanelUnlocked || currentUser?.email?.toLowerCase().trim() !== 'saviorquest3@gmail.com') {
      seenAppealSignatureRef.current = '';
      return;
    }
    const unsub = subscribePendingAppealsForAdmin((pendingList) => {
      const sig = pendingList
        .map((p) => `${p.userId}:${p.appealStatus}`)
        .sort()
        .join('|');
      if (seenAppealSignatureRef.current && sig !== seenAppealSignatureRef.current && pendingList.length > 0) {
        addToast(`Live update: ${pendingList.length} pending user appeal(s) waiting for review.`, 'info');
      }
      seenAppealSignatureRef.current = sig;
      void loadAdminData();
    });
    return () => unsub();
  }, [isPanelUnlocked, currentUser?.email]);

  const openUserReview = (u: User) => {
    setReviewingUser(u);
    setReviewNote(u.verificationNote || '');
    setSuspensionReasonInput(u.suspensionReason || '');
    setAdminDecisionNote(u.appealDecisionNote || '');
    setEditCanAppeal(u.canAppeal !== false);
    setEditAccountType(u.accountType === 'business' ? 'business' : 'regular');
    setEditPermissions({
      canPostAds: u.permissions?.canPostAds !== false,
      canMessage: u.permissions?.canMessage !== false,
      canPostWanted: u.permissions?.canPostWanted !== false,
      canContactSellers: u.permissions?.canContactSellers !== false
    });
  };

  const handleAdminUserUpdate = async (
    targetUser: User,
    patch: {
      verificationStatus?: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
      isVerified?: boolean;
      verificationNote?: string;
      allowDocumentUpdate?: boolean;
      accountType?: 'regular' | 'business';
      accountStatus?: 'active' | 'suspended' | 'banned' | 'pending_onboarding';
      suspensionReason?: string;
      canAppeal?: boolean;
      appealStatus?: 'none' | 'pending' | 'approved' | 'rejected';
      appealDecisionNote?: string;
      role?: 'buyer' | 'seller' | 'admin';
      permissions?: { canPostAds?: boolean; canMessage?: boolean; canPostWanted?: boolean; canContactSellers?: boolean };
    },
    auditAction: string,
    auditDetails: string,
    successMessage: string
  ) => {
    if (!currentUser) return;
    setIsUpdatingUserId(targetUser.id);
    try {
      const updated = await api.adminUpdateUser({
        userId: targetUser.id,
        ...patch,
        auditAction,
        auditDetails
      });
      void syncUserEnforcementDoc(updated.id || targetUser.id, updated).catch(() => {});
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      if (reviewingUser?.id === updated.id) {
        setReviewingUser(updated);
        setReviewNote(updated.verificationNote || '');
        setSuspensionReasonInput(updated.suspensionReason || '');
        setAdminDecisionNote(updated.appealDecisionNote || '');
        setEditCanAppeal(updated.canAppeal !== false);
        setEditAccountType(updated.accountType === 'business' ? 'business' : 'regular');
        setEditPermissions({
          canPostAds: updated.permissions?.canPostAds !== false,
          canMessage: updated.permissions?.canMessage !== false,
          canPostWanted: updated.permissions?.canPostWanted !== false,
          canContactSellers: updated.permissions?.canContactSellers !== false
        });
      }
      addToast(successMessage, 'success');
      loadAdminData();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update user account', 'error');
    } finally {
      setIsUpdatingUserId(null);
    }
  };

  const handleUpdatePrivacyRequest = async (
    reqItem: PrivacyRequest,
    status: 'pending' | 'in_review' | 'resolved' | 'rejected'
  ) => {
    setIsUpdatingPrivacyId(reqItem.id);
    try {
      const notes = privacyNotesMap[reqItem.id] !== undefined ? privacyNotesMap[reqItem.id] : (reqItem.adminNotes || '');
      const updated = await api.adminUpdatePrivacyRequest({
        id: reqItem.id,
        status,
        adminNotes: notes.trim()
      });
      setPrivacyRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      addToast(`Request marked as ${status.replace('_', ' ')}.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not update privacy request.', 'error');
    } finally {
      setIsUpdatingPrivacyId(null);
    }
  };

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

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  // Dedicated Admin Manual Delete Tool State
  const [manualDeleteInput, setManualDeleteInput] = useState('');
  const [manualFoundListing, setManualFoundListing] = useState<Advertisement | null>(null);

  const executeDeleteListing = async (listingId: string, title: string) => {
    setIsDeletingId(listingId);
    try {
      await api.deleteListing(listingId, currentUser);
      addToast(`Listing "${title}" permanently deleted!`, 'success');
      setDeleteTarget(null);
      if (manualFoundListing?.id === listingId) {
        setManualFoundListing(null);
        setManualDeleteInput('');
      }
      await loadAdminData();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete listing', 'error');
    } finally {
      setIsDeletingId(null);
    }
  };

  const [isPurgingExpired, setIsPurgingExpired] = useState(false);

  const handleRunAutoPurge = async () => {
    setIsPurgingExpired(true);
    try {
      const res = await api.purgeExpiredListings();
      addToast(
        res.purgedCount > 0
          ? `Auto-purge complete! Permanently deleted ${res.purgedCount} expired listing(s).`
          : 'Auto-purge complete: No expired listings found.',
        'success'
      );
      await loadAdminData();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to run auto-purge', 'error');
    } finally {
      setIsPurgingExpired(false);
    }
  };

  const handleManualSearch = () => {
    const q = manualDeleteInput.trim().toLowerCase();
    if (!q) {
      addToast('Please enter a listing ID or keyword to search', 'error');
      return;
    }
    const found = listings.find(l =>
      l.id.toLowerCase() === q ||
      l.id.toLowerCase().includes(q) ||
      l.title.toLowerCase().includes(q) ||
      (l.sellerPhone && l.sellerPhone.replace(/[^0-9]/g, '').includes(q.replace(/[^0-9]/g, '')))
    );
    if (found) {
      setManualFoundListing(found);
    } else {
      setManualFoundListing(null);
      addToast(`No matching listing found for "${manualDeleteInput}"`, 'error');
    }
  };

  const handleCreateCustomPackage = () => {
    const cleanName = newPkgName.trim();
    if (!cleanName) {
      addToast('Enter a package name first.', 'error');
      return;
    }
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `pkg_${Date.now()}`;
    if (editedPackages[slug]) {
      addToast(`Package ID "${slug}" already exists.`, 'error');
      return;
    }
    const featuresArr = newPkgFeatures
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    setEditedPackages((prev: Record<string, any>) => ({
      ...prev,
      [slug]: {
        id: slug,
        name: cleanName,
        tagline: newPkgTagline.trim() || `${cleanName} promotion package`,
        feeUgx: Math.max(0, Number(newPkgFee) || 0),
        durationDays: Math.max(1, Number(newPkgDays) || 30),
        listingQuantity: Math.max(1, Number(newPkgQty) || 1),
        boostPriceUgx: Math.max(0, Number(newPkgBoostPrice) || 0),
        featuredPriceUgx: Math.max(0, Number(newPkgFeaturedPrice) || 0),
        allowedAccountTypes: newPkgScope,
        isActive: true,
        badge: newPkgBadge.trim() || cleanName,
        features: featuresArr.length > 0 ? featuresArr : [`${Math.max(1, Number(newPkgDays) || 30)} days visibility`]
      }
    }));
    setNewPkgName('');
    setNewPkgTagline('');
    setNewPkgBadge('');
    setNewPkgFeatures('');
    setNewPkgBoostPrice('5000');
    setNewPkgFeaturedPrice('10000');
    setShowAddPkgForm(false);
    addToast(`Added "${cleanName}". Click Save Pricing & Settings to apply.`, 'info');
  };

  const handleSaveSettings = async () => {
    if (!currentUser) return;
    setIsSaving(true);
    try {
      const updatedPackages = normalizePackagesMap(
        {
          ...editedPackages,
          standard: {
            ...(editedPackages?.standard || {}),
            feeUgx: Number(standardListingFeeUgx)
          }
        },
        settings
      );

      const safeGlobalBoost = Math.max(0, Math.floor(Number(globalBoostPriceUgx) || 0));
      const saved = await api.updateSettings(
        {
          standardListingFeeUgx: Number(standardListingFeeUgx),
          renewalFeeUgx: Number(renewalFeeUgx),
          packages: updatedPackages,
          autoApprovePaidListings: autoApprove,
          sandboxMode,
          freePostingEnabled,
          freeBoostEnabled,
          boostPriceUgx: safeGlobalBoost,
          freeRenewalEnabled,
          freeRenewalLimitPerUser: Math.max(1, Math.floor(Number(freeRenewalLimitPerUser) || 1)),
          freeRenewalPromoId,
          heroNotice,
          boostBannerDurationDays: Math.max(1, Math.floor(Number(boostBannerDurationDays) || 14)),
          boostBannerRotationSeconds: Math.max(3, Math.floor(Number(boostBannerRotationSeconds) || 5))
        },
        currentUser
      );

      if (saved) {
        setEditedPackages(normalizePackagesMap(saved.packages, saved));
        setStandardListingFeeUgx(saved.standardListingFeeUgx ?? Number(standardListingFeeUgx));
        setRenewalFeeUgx(saved.renewalFeeUgx ?? Number(renewalFeeUgx));
        setAutoApprove(saved.autoApprovePaidListings ?? autoApprove);
        setSandboxMode(saved.sandboxMode ?? sandboxMode);
        setFreePostingEnabled(Boolean(saved.freePostingEnabled));
        setFreeBoostEnabled(Boolean(saved.freeBoostEnabled));
        if (typeof saved.boostPriceUgx === 'number') setGlobalBoostPriceUgx(saved.boostPriceUgx);
        setFreeRenewalEnabled(Boolean(saved.freeRenewalEnabled));
        setFreeRenewalLimitPerUser(Number(saved.freeRenewalLimitPerUser ?? freeRenewalLimitPerUser));
        setFreeRenewalPromoId(saved.freeRenewalPromoId || freeRenewalPromoId);
        setHeroNotice(saved.heroNotice ?? heroNotice);
        if (saved.boostBannerDurationDays) setBoostBannerDurationDays(saved.boostBannerDurationDays);
        if (saved.boostBannerRotationSeconds) setBoostBannerRotationSeconds(saved.boostBannerRotationSeconds);
      }

      addToast('Packages, fees, and marketplace settings saved permanently!', 'success');
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFreeBoost = async (nextEnabled: boolean) => {
    if (!currentUser || isTogglingFreeBoost) return;
    setFreeBoostEnabled(nextEnabled);
    setIsTogglingFreeBoost(true);
    try {
      const saved = await api.updateSettings({ freeBoostEnabled: nextEnabled }, currentUser);
      setFreeBoostEnabled(Boolean(saved?.freeBoostEnabled ?? nextEnabled));
      addToast(
        nextEnabled
          ? 'Free Banner Boost ENABLED: Sellers can now boost any product for UGX 0 on both Website and APK.'
          : `Free Banner Boost DISABLED: Boost fee of UGX ${Math.max(0, Number(globalBoostPriceUgx) || 0).toLocaleString()} applies.`,
        nextEnabled ? 'success' : 'info'
      );
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      setFreeBoostEnabled(!nextEnabled);
      addToast(err?.message || 'Failed to update free boost setting', 'error');
    } finally {
      setIsTogglingFreeBoost(false);
    }
  };

  const handleSaveBannerSettings = async () => {
    if (!currentUser) return;
    const safeDays = Math.max(1, Math.floor(Number(boostBannerDurationDays) || 14));
    const safeRot = Math.max(3, Math.floor(Number(boostBannerRotationSeconds) || 5));
    const safeBoostPrice = Math.max(0, Math.floor(Number(globalBoostPriceUgx) || 0));
    setBoostBannerDurationDays(safeDays);
    setBoostBannerRotationSeconds(safeRot);
    setGlobalBoostPriceUgx(safeBoostPrice);
    setIsSavingBannerSettings(true);
    try {
      const nextPackages = normalizePackagesMap(editedPackages, settings);
      Object.keys(nextPackages).forEach((k) => {
        nextPackages[k] = { ...nextPackages[k], boostPriceUgx: safeBoostPrice };
      });
      setEditedPackages(nextPackages);
      await api.updateSettings(
        {
          boostBannerDurationDays: safeDays,
          boostBannerRotationSeconds: safeRot,
          freeBoostEnabled,
          boostPriceUgx: safeBoostPrice,
          packages: nextPackages
        },
        currentUser
      );
      addToast(
        freeBoostEnabled
          ? `Saved: Free Boost (UGX 0), ${safeDays}d banner duration, ${safeRot}s rotation (Website & APK).`
          : `Saved: UGX ${safeBoostPrice.toLocaleString()} boost fee, ${safeDays}d banner duration, ${safeRot}s rotation (Website & APK).`,
        'success'
      );
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to save banner settings', 'error');
    } finally {
      setIsSavingBannerSettings(false);
    }
  };

  const handleAdminBannerAction = async (
    listingId: string,
    payload: { isBannerActive?: boolean; durationDays?: number; removeBoost?: boolean },
    successMsg: string
  ) => {
    if (!currentUser) return;
    setIsManagingBannerId(listingId);
    try {
      const updated = await api.adminToggleBanner(listingId, payload, currentUser);
      setListings((prev) => prev.map((ad) => (ad.id === listingId ? { ...ad, ...updated } : ad)));
      addToast(successMsg, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Banner update failed', 'error');
    } finally {
      setIsManagingBannerId(null);
    }
  };

  const handleManualAdminBoost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !manualBoostListingId) {
      addToast('Please select an active listing to boost.', 'error');
      return;
    }
    const targetAd = listings.find((l) => l.id === manualBoostListingId);
    if (!targetAd) {
      addToast('Selected listing not found.', 'error');
      return;
    }
    const safeDays = Math.max(1, Math.floor(Number(manualBoostDays) || boostBannerDurationDays || 14));
    setIsBoostingManual(true);
    try {
      const updated = await api.boostListing(
        targetAd,
        {
          feePaidUgx: 0,
          durationDays: safeDays
        },
        currentUser
      );
      setListings((prev) => prev.map((ad) => (ad.id === targetAd.id ? { ...ad, ...updated } : ad)));
      setManualBoostListingId('');
      addToast(`"${targetAd.title}" boosted to homepage banner for ${safeDays} days!`, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to boost listing', 'error');
    } finally {
      setIsBoostingManual(false);
    }
  };

  const handleToggleFreePosting = async (nextEnabled: boolean) => {
    if (!currentUser || isTogglingFreePosting) return;
    setFreePostingEnabled(nextEnabled);
    setIsTogglingFreePosting(true);
    try {
      const saved = await api.updateSettings({ freePostingEnabled: nextEnabled }, currentUser);
      setFreePostingEnabled(Boolean(saved?.freePostingEnabled ?? nextEnabled));
      addToast(
        nextEnabled
          ? 'Free Ad Posting ENABLED: Sellers can now publish advertisements for free (UGX 0) for 30 days.'
          : 'Free Ad Posting DISABLED: Standard listing payment fees now apply.',
        nextEnabled ? 'success' : 'info'
      );
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      setFreePostingEnabled(!nextEnabled);
      addToast(err?.message || 'Failed to update free posting setting', 'error');
    } finally {
      setIsTogglingFreePosting(false);
    }
  };

  const handleToggleFreeRenewal = async (nextEnabled: boolean) => {
    if (!currentUser || isTogglingFreeRenewal) return;
    const safeLimit = Math.max(1, Math.floor(Number(freeRenewalLimitPerUser) || 1));
    setFreeRenewalEnabled(nextEnabled);
    setFreeRenewalLimitPerUser(safeLimit);
    setIsTogglingFreeRenewal(true);
    try {
      const saved = await api.updateSettings(
        {
          freeRenewalEnabled: nextEnabled,
          freeRenewalLimitPerUser: safeLimit,
          freeRenewalPromoId: freeRenewalPromoId || 'promo_1'
        },
        currentUser
      );
      setFreeRenewalEnabled(Boolean(saved?.freeRenewalEnabled ?? nextEnabled));
      setFreeRenewalLimitPerUser(Number(saved?.freeRenewalLimitPerUser ?? safeLimit));
      addToast(
        nextEnabled
          ? `Free Renewal Promotion ENABLED: Users can claim free 30-day renewal for up to ${safeLimit} product(s).`
          : 'Free Renewal Promotion DISABLED: Normal renewal fee now applies.',
        nextEnabled ? 'success' : 'info'
      );
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      setFreeRenewalEnabled(!nextEnabled);
      addToast(err?.message || 'Failed to update free renewal promotion', 'error');
    } finally {
      setIsTogglingFreeRenewal(false);
    }
  };

  const handleSaveFreeRenewalLimit = async () => {
    if (!currentUser || isTogglingFreeRenewal) return;
    const safeLimit = Math.max(1, Math.floor(Number(freeRenewalLimitPerUser) || 1));
    setFreeRenewalLimitPerUser(safeLimit);
    setIsTogglingFreeRenewal(true);
    try {
      const saved = await api.updateSettings(
        {
          freeRenewalEnabled,
          freeRenewalLimitPerUser: safeLimit,
          freeRenewalPromoId
        },
        currentUser
      );
      setFreeRenewalLimitPerUser(Number(saved?.freeRenewalLimitPerUser ?? safeLimit));
      addToast(`Updated free renewal allowance to ${safeLimit} product(s) per user!`, 'success');
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update renewal allowance', 'error');
    } finally {
      setIsTogglingFreeRenewal(false);
    }
  };

  const handleStartNewRenewalPromoRound = async () => {
    if (!currentUser || isTogglingFreeRenewal) return;
    const nextPromoId = `promo_${Date.now()}`;
    const safeLimit = Math.max(1, Math.floor(Number(freeRenewalLimitPerUser) || 1));
    setIsTogglingFreeRenewal(true);
    try {
      await api.updateSettings(
        {
          freeRenewalEnabled: true,
          freeRenewalLimitPerUser: safeLimit,
          freeRenewalPromoId: nextPromoId
        },
        currentUser
      );
      setFreeRenewalEnabled(true);
      setFreeRenewalPromoId(nextPromoId);
      setFreeRenewalCampaignClaims(0);
      addToast(`Started new Free Renewal Promotion round! Every user can now claim up to ${safeLimit} free 30-day renewal(s).`, 'success');
      refreshSettings();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to start new promotion round', 'error');
    } finally {
      setIsTogglingFreeRenewal(false);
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

  const handleUpdateCategoryFee = async (id: string) => {
    if (!currentUser) return;
    try {
      await api.updateCategory(id, { listingFeeUgx: Number(editingCatFee) }, currentUser);
      addToast('Category fee updated and saved permanently!', 'success');
      setEditingCatId(null);
      refreshCategories();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err.message || 'Failed to update category fee', 'error');
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = passcodeInput.trim();
    if (!candidate) {
      setUnlockError('Please enter an admin passcode.');
      return;
    }
    setIsUnlocking(true);
    setUnlockError(null);
    try {
      await api.verifyAdminPasscode(candidate);
      setPasscodeInput('');
      setShowPasscodeText(false);
      setIsPanelUnlocked(true);
      addToast('Admin Console unlocked.', 'success');
    } catch (err: any) {
      setUnlockError(err?.message || 'Incorrect admin passcode.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleInitialSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = setupLabel.trim() || 'Primary Admin Passcode';
    const pass = setupPasscode.trim();
    const conf = setupConfirm.trim();
    if (pass.length < 4) {
      setUnlockError('Passcode must be at least 4 characters.');
      return;
    }
    if (pass !== conf) {
      setUnlockError('Passcodes do not match. Please re-enter.');
      return;
    }
    setIsUnlocking(true);
    setUnlockError(null);
    try {
      const res = await api.createAdminPasscode(label, pass);
      setSetupPasscode('');
      setSetupConfirm('');
      setHasPasscode(true);
      if (res.unlocked) {
        setIsPanelUnlocked(true);
      }
      addToast('Initial Admin Passcode created and Console unlocked.', 'success');
    } catch (err: any) {
      setUnlockError(err?.message || 'Could not create admin passcode.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleLockAdminPanel = () => {
    api.lockAdminPanel();
    setIsPanelUnlocked(false);
    setPasscodeInput('');
    setStats(null);
    setUsers([]);
    setListings([]);
    setReports([]);
    setPayments([]);
    setAuditLogs([]);
    setPrivacyRequests([]);
    setPasscodesList([]);
    addToast('Admin Console locked.', 'info');
    void checkAdminPasscodeGate();
  };

  const handleCreateAdditionalPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newPasscodeLabel.trim();
    const pass = newPasscodeSecret.trim();
    const conf = newPasscodeConfirm.trim();
    if (!label) {
      addToast('Enter a descriptive label for this passcode.', 'error');
      return;
    }
    if (pass.length < 4) {
      addToast('Passcode must be at least 4 characters.', 'error');
      return;
    }
    if (pass !== conf) {
      addToast('New passcode and confirmation do not match.', 'error');
      return;
    }
    setIsCreatingPasscode(true);
    try {
      await api.createAdminPasscode(label, pass);
      setNewPasscodeLabel('');
      setNewPasscodeSecret('');
      setNewPasscodeConfirm('');
      setShowNewPasscodeText(false);
      await loadAdminPasscodes();
      addToast(`Admin passcode "${label}" added.`, 'success');
    } catch (err: any) {
      if (err?.code === 'PASSCODE_REQUIRED') {
        handleLockAdminPanel();
      }
      addToast(err?.message || 'Failed to add passcode.', 'error');
    } finally {
      setIsCreatingPasscode(false);
    }
  };

  const handleTogglePasscode = async (item: AdminPasscodeInfo) => {
    setTogglingPasscodeId(item.id);
    try {
      const updated = await api.toggleAdminPasscode(item.id, !item.isActive);
      setPasscodesList((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
      addToast(`Passcode "${item.label}" ${updated.isActive ? 'enabled' : 'disabled'}.`, 'success');
    } catch (err: any) {
      if (err?.code === 'PASSCODE_REQUIRED') {
        handleLockAdminPanel();
      }
      addToast(err?.message || 'Could not update passcode.', 'error');
    } finally {
      setTogglingPasscodeId(null);
    }
  };

  const handleConfirmDeletePasscode = async () => {
    if (!deletePasscodeTarget) return;
    const target = deletePasscodeTarget;
    setIsDeletingPasscodeId(target.id);
    try {
      await api.deleteAdminPasscode(target.id);
      const remaining = passcodesList.filter((p) => p.id !== target.id);
      setPasscodesList(remaining);
      setDeletePasscodeTarget(null);
      addToast(`Passcode "${target.label}" deleted.`, 'success');
      if (remaining.length === 0 && !envPasscodeConfigured) {
        setHasPasscode(false);
        api.lockAdminPanel();
        setIsPanelUnlocked(false);
      }
    } catch (err: any) {
      if (err?.code === 'PASSCODE_REQUIRED') {
        handleLockAdminPanel();
      }
      addToast(err?.message || 'Failed to delete passcode.', 'error');
    } finally {
      setIsDeletingPasscodeId(null);
    }
  };

  const copyTextMobileSafe = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyWorkerCode = async (target: 'account' | 'public') => {
    setWorkerCodeBusy(`copy:${target}`);
    try {
      const bundle = await api.getWorkerBundleCode(target);
      const copied = await copyTextMobileSafe(bundle.code);
      if (copied) {
        setCopiedWorkerTarget(target);
        setTimeout(() => setCopiedWorkerTarget((prev) => (prev === target ? null : prev)), 4000);
        addToast(`Copied full ${bundle.filename} code (${Math.round(bundle.sizeBytes / 1024)} KB) to clipboard!`, 'success');
      } else {
        addToast(`Clipboard blocked — use Download ${bundle.filename} instead.`, 'error');
      }
    } catch (err: any) {
      addToast(err?.message || 'Could not load worker code from server.', 'error');
    } finally {
      setWorkerCodeBusy(null);
    }
  };

  const handleDownloadWorkerCode = async (target: 'account' | 'public') => {
    setWorkerCodeBusy(`download:${target}`);
    try {
      const bundle = await api.getWorkerBundleCode(target);
      const blob = new Blob([bundle.code], { type: 'application/javascript;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = bundle.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      addToast(`Downloaded ${bundle.filename}`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not download worker file.', 'error');
    } finally {
      setWorkerCodeBusy(null);
    }
  };

  const ADMIN_EMAIL = 'saviorquest3@gmail.com';
  const isAdmin = Boolean(currentUser && currentUser.email?.toLowerCase().trim() === ADMIN_EMAIL);
  if (!isAdmin) {
    return (
      <div className="max-w-sm mx-auto my-8 p-5 bg-white rounded-xl border border-slate-200 text-center space-y-3">
        <ShieldCheck className="w-9 h-9 text-slate-300 mx-auto" />
        <div>
          <h2 className="text-sm font-bold text-slate-900">Administrator Access Required</h2>
          <p className="text-[11px] text-slate-500 mt-1">
            This portal is restricted to authorized platform administrators. Please sign in with an administrator account.
          </p>
        </div>
        <button
          type="button"
          onClick={openLoginModal}
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
        >
          Sign In as Admin
        </button>
      </div>
    );
  }

  if (passcodeStatusLoading) {
    return (
      <div className="max-w-sm mx-auto my-8 p-5 bg-white rounded-xl border border-slate-200 shadow-xs text-center space-y-2">
        <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center mx-auto">
          <Lock className="w-4 h-4 animate-pulse" />
        </div>
        <h2 className="text-sm font-bold text-slate-900">Verifying Admin Console Security</h2>
        <p className="text-[11px] text-slate-500">Checking server-enforced passcode lock status...</p>
      </div>
    );
  }

  if (!isPanelUnlocked) {
    return (
      <div className="max-w-md mx-auto my-4 sm:my-6 px-3">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              {hasPasscode ? <Lock className="w-4 h-4" /> : <KeyRound className="w-4 h-4" />}
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-tight">
                {hasPasscode ? 'Admin Console Locked' : 'Create Initial Admin Passcode'}
              </h1>
              <p className="text-[10.5px] text-slate-300 leading-tight mt-0.5">
                {hasPasscode
                  ? 'Enter an active admin passcode to unlock platform controls.'
                  : 'Protect your Admin Console with a server-verified passcode.'}
              </p>
            </div>
          </div>

          <div className="p-3.5 space-y-3">
            <div className="flex items-center justify-between text-[10.5px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <span className="text-slate-500 font-medium">Signed-in Admin</span>
              <span className="font-mono font-bold text-slate-800 truncate max-w-[220px]">{currentUser?.email}</span>
            </div>

            {unlockError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-medium space-y-2">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p>{unlockError}</p>
                  </div>
                </div>
                {(!firebaseUid || unlockError.toLowerCase().includes('authentication required') || unlockError.toLowerCase().includes('sign in')) && (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      openLoginModal();
                    }}
                    className="w-full min-h-[30px] rounded-md bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Sign In with Admin Account
                  </button>
                )}
              </div>
            )}

            {hasPasscode ? (
              <form onSubmit={handleUnlockSubmit} className="space-y-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Admin Passcode</label>
                  <div className="relative">
                    <input
                      type={showPasscodeText ? 'text' : 'password'}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      autoComplete="off"
                      autoFocus
                      placeholder="Enter any active admin passcode"
                      className="w-full min-h-[34px] bg-white border border-slate-300 rounded-lg pl-2.5 pr-9 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscodeText((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label={showPasscodeText ? 'Hide passcode' : 'Show passcode'}
                    >
                      {showPasscodeText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full min-h-[34px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isUnlocking ? 'Verifying...' : 'Unlock Admin Console'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void checkAdminPasscodeGate()}
                  disabled={isUnlocking}
                  className="w-full min-h-[30px] rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-[10.5px] font-semibold cursor-pointer"
                >
                  Refresh Lock Status
                </button>
              </form>
            ) : (
              <form onSubmit={handleInitialSetupSubmit} className="space-y-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Passcode Label</label>
                  <input
                    type="text"
                    value={setupLabel}
                    onChange={(e) => setSetupLabel(e.target.value)}
                    maxLength={60}
                    placeholder="e.g. Primary Admin Passcode"
                    className="w-full min-h-[32px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">New Passcode (min 4 chars)</label>
                  <div className="relative">
                    <input
                      type={showPasscodeText ? 'text' : 'password'}
                      value={setupPasscode}
                      onChange={(e) => setSetupPasscode(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Enter new passcode"
                      className="w-full min-h-[32px] bg-white border border-slate-300 rounded-lg pl-2.5 pr-9 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscodeText((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPasscodeText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Confirm Passcode</label>
                  <input
                    type={showPasscodeText ? 'text' : 'password'}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter passcode"
                    className="w-full min-h-[32px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isUnlocking ? 'Saving...' : 'Create Passcode & Unlock Console'}</span>
                </button>
              </form>
            )}

            <div className="pt-2.5 border-t border-slate-200 space-y-2">
              <div>
                <p className="text-[10.5px] font-bold text-slate-800">
                  Cloudflare Worker Code (1-Tap Copy / Download)
                </p>
                <p className="text-[10px] text-slate-500">
                  Tap Copy or Download to paste into Cloudflare Workers.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold text-slate-800">1. Private Account Worker</span>
                    <span className="text-[9.5px] font-mono text-slate-500">account-worker.js</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyWorkerCode('account')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[30px] px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWorkerTarget === 'account' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{workerCodeBusy === 'copy:account' ? 'Copying...' : copiedWorkerTarget === 'account' ? 'Copied!' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorkerCode('account')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[30px] px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>{workerCodeBusy === 'download:account' ? 'Saving...' : 'Download .js'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold text-slate-800">2. Public Marketplace Worker</span>
                    <span className="text-[9.5px] font-mono text-slate-500">worker.js</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyWorkerCode('public')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[30px] px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWorkerTarget === 'public' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{workerCodeBusy === 'copy:public' ? 'Copying...' : copiedWorkerTarget === 'public' ? 'Copied!' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorkerCode('public')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[30px] px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>{workerCodeBusy === 'download:public' ? 'Saving...' : 'Download .js'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="w-full min-w-0 px-1.5 sm:px-3 md:px-4 py-1.5 sm:py-2 space-y-1.5 sm:space-y-2">
      {/* Top Banner */}
      <div
        ref={bannerRef}
        className="sticky z-30 bg-slate-900 text-white rounded-lg px-2 sm:px-2.5 py-1 sm:py-1.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0"
        style={{
          top: `${stickyOffsets.bannerTop}px`,
          boxShadow: '0 -10px 0 0 #e9eef4, 0 8px 0 0 #e9eef4, 0 1px 2px 0 rgba(15, 23, 42, 0.06)'
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center font-black shrink-0">
            <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[clamp(10.5px,1.1vw,12px)] font-bold text-white leading-tight truncate">Kumpi Market Uganda - Admin Console</h1>
            <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-400 leading-tight truncate">
              Moderation, dynamic fee configurations, financial ledger, passcodes, and audit logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap min-w-0 max-w-full">
          <button
            type="button"
            onClick={openSupportContact}
            className="text-[clamp(8.5px,0.8vw,10px)] px-1.5 sm:px-2 py-0.5 min-h-[22px] sm:min-h-[24px] rounded bg-slate-800 text-emerald-400 font-mono flex items-center gap-1 border border-slate-700 hover:border-emerald-500 transition-colors cursor-pointer min-w-0 max-w-full"
            title="Click to copy email & open options"
          >
            <Mail className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400 shrink-0" />
            <span className="truncate max-w-[140px] sm:max-w-none">support@kumpimarketuganda.com</span>
          </button>
          <span className="text-[clamp(8.5px,0.8vw,10px)] px-1.5 sm:px-2 py-0.5 min-h-[22px] sm:min-h-[24px] inline-flex items-center rounded bg-slate-800 text-slate-300 font-mono shrink-0">
            {settings?.sandboxMode ? 'MoMo Sandbox' : 'Live Production'}
          </span>
          <button
            type="button"
            onClick={handleLockAdminPanel}
            className="text-[clamp(8.5px,0.8vw,10px)] px-1.5 sm:px-2 py-0.5 min-h-[22px] sm:min-h-[24px] rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold flex items-center gap-1 border border-amber-400/30 transition-colors cursor-pointer shrink-0"
          >
            <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
            <span>Lock Panel</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div
        ref={kpiRef}
        className="sticky z-[29] bg-[#e9eef4] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1 sm:gap-1.5"
        style={{
          top: `${stickyOffsets.kpiTop}px`,
          boxShadow: '0 -8px 0 0 #e9eef4, 0 8px 0 0 #e9eef4'
        }}
      >
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Total Revenue</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-emerald-700 tabular-nums mt-0.5 block leading-tight truncate">
            UGX {stats?.totalRevenueUgx.toLocaleString() || '0'}
          </span>
        </div>
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Active Listings</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-slate-900 tabular-nums mt-0.5 block leading-tight truncate">
            {stats?.activeListingsCount || 0}
          </span>
        </div>
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Paid Listings</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-slate-900 tabular-nums mt-0.5 block leading-tight truncate">
            {stats?.paidListingsCount || 0}
          </span>
        </div>
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Pending Review</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-amber-600 tabular-nums mt-0.5 block leading-tight truncate">
            {stats?.pendingReviewCount || 0}
          </span>
        </div>
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Reports Queue</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-rose-600 tabular-nums mt-0.5 block leading-tight truncate">
            {stats?.reportedListingsCount || 0}
          </span>
        </div>
        <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[clamp(7px,0.68vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Wanted Leads</span>
          <span className="text-[clamp(10px,1.05vw,12px)] font-black text-blue-600 tabular-nums mt-0.5 block leading-tight truncate">
            {stats?.totalWantedCount || 0}
          </span>
        </div>
      </div>

      {/* 3. Main Dashboard Layout: Left-Hand Sidebar Navigation + Right-Hand Active Page Content */}
      <div className="flex flex-col md:flex-row gap-1.5 sm:gap-2.5 items-stretch w-full min-w-0">
        {/* Left-Hand Sidebar Navigation Panel */}
        <aside className="w-full md:w-36 lg:w-44 xl:w-48 shrink-0 min-w-0">
          <div
            className="bg-white rounded-xl border border-slate-200 p-1 sm:p-1.5 shadow-xs grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-col gap-0.5 md:sticky z-20"
            style={{ top: `${stickyOffsets.sidebarTop}px` }}
          >
            <div className="col-span-full px-1.5 sm:px-2 py-0.5 text-[clamp(7.5px,0.72vw,8.5px)] font-black uppercase tracking-wider text-slate-400">
              Admin Navigation
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'overview' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Activity className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Analytics &amp; Logs</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'users' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Accounts &amp; KYC</span>
              <span className={`px-1 py-0.2 rounded-full text-[8px] font-bold shrink-0 ${
                activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
              }`}>
                {users.length}
              </span>
              {users.filter((u) => u.verificationStatus === 'pending').length > 0 && (
                <span className="px-1 py-0.2 bg-amber-400 text-slate-950 rounded-full text-[8px] font-black shrink-0" title="Pending KYC">
                  {users.filter((u) => u.verificationStatus === 'pending').length}
                </span>
              )}
              {users.filter((u) => u.appealStatus === 'pending').length > 0 && (
                <span className="px-1 py-0.2 bg-indigo-600 text-white rounded-full text-[8px] font-black shrink-0" title="Pending Appeals">
                  {users.filter((u) => u.appealStatus === 'pending').length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('moderation')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'moderation' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Moderation</span>
              <span className="px-1 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[8px] shrink-0">
                {listings.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('banners')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'banners' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Flame className={`w-3 h-3 shrink-0 ${activeTab === 'banners' ? 'text-amber-400 fill-amber-400' : 'text-amber-600'}`} />
              <span className="flex-1 truncate">Boosted Banners</span>
              <span className={`px-1 py-0.2 rounded-full text-[8px] font-bold shrink-0 ${
                activeTab === 'banners' ? 'bg-amber-500 text-slate-950' : 'bg-amber-100 text-amber-800'
              }`}>
                {listings.filter((ad) => {
                  if (!ad.isBoosted || ad.status !== 'active' || ad.isBannerActive === false) return false;
                  const now = Date.now();
                  if (ad.boostExpiresAt && new Date(ad.boostExpiresAt).getTime() <= now) return false;
                  if (ad.expiresAt && new Date(ad.expiresAt).getTime() <= now) return false;
                  return true;
                }).length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'pricing' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Settings className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Pricing &amp; Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('subscriptions')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'subscriptions' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Crown className={`w-3 h-3 shrink-0 ${activeTab === 'subscriptions' ? 'text-amber-400' : 'text-amber-600'}`} />
              <span className="flex-1 truncate">Subscriptions</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'categories' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Categories</span>
              <span className="px-1 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[8px] shrink-0">
                {categories.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'payments' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <CreditCard className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Ledger</span>
              <span className="px-1 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[8px] shrink-0">
                {payments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'privacy' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldAlert className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Privacy &amp; Deletion</span>
              {privacyRequests.filter((r) => r.status === 'pending').length > 0 && (
                <span className="px-1 py-0.2 bg-rose-500 text-white rounded-full text-[8px] font-black shrink-0">
                  {privacyRequests.filter((r) => r.status === 'pending').length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'audit' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Audit Logs</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`w-full text-left justify-start px-1.5 sm:px-2 py-1 min-h-[24px] sm:min-h-[28px] text-[clamp(9px,0.85vw,10.5px)] font-bold rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer min-w-0 ${
                activeTab === 'security' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Panel Passcodes</span>
              <span className={`px-1 py-0.2 rounded-full text-[8px] font-bold shrink-0 ${
                activeTab === 'security' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
              }`}>
                {passcodesList.length}
              </span>
            </button>
          </div>
        </aside>

        {/* Right-Hand Active Page Content */}
        <section className="flex-1 min-w-0 w-full space-y-1.5">

      {/* TAB 1B: REGISTERED ACCOUNTS, KYC VERIFICATION, BADGES & PERMISSIONS */}
      {activeTab === 'users' && (() => {
        const q = userSearch.trim().toLowerCase();
        const isFeatureRestrictedUser = (u: User) =>
          u.permissions?.canPostAds === false ||
          u.permissions?.canMessage === false ||
          u.permissions?.canPostWanted === false ||
          u.permissions?.canContactSellers === false;

        const filteredUsers = users.filter((u) => {
          if (userFilter === 'pending' && u.verificationStatus !== 'pending') return false;
          if (userFilter === 'approved' && u.verificationStatus !== 'approved') return false;
          if (userFilter === 'rejected' && u.verificationStatus !== 'rejected') return false;
          if (userFilter === 'suspended' && u.accountStatus !== 'suspended') return false;
          if (userFilter === 'banned_suspended' && u.accountStatus !== 'banned' && u.accountStatus !== 'suspended') return false;
          if (userFilter === 'restricted' && !isFeatureRestrictedUser(u)) return false;
          if (userFilter === 'appeals_pending' && u.appealStatus !== 'pending') return false;
          if (userFilter === 'business' && u.accountType !== 'business') return false;
          if (userFilter === 'regular' && u.accountType === 'business') return false;
          if (!q) return true;
          return (
            (u.name || '').toLowerCase().includes(q) ||
            (u.businessName || '').toLowerCase().includes(q) ||
            (u.ownerFullName || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u.phone || '').toLowerCase().includes(q) ||
            (u.district || '').toLowerCase().includes(q)
          );
        });

        const pendingCount = users.filter((u) => u.verificationStatus === 'pending').length;
        const verifiedBusinessesCount = users.filter((u) => u.accountType === 'business' && u.isVerified).length;
        const bannedSuspendedCount = users.filter((u) => u.accountStatus === 'banned' || u.accountStatus === 'suspended').length;
        const restrictedCount = users.filter(isFeatureRestrictedUser).length;
        const appealsPendingCount = users.filter((u) => u.appealStatus === 'pending').length;

        const totalUsersPages = Math.max(1, Math.ceil(filteredUsers.length / ADMIN_PAGE_SIZE));
        const currentUsersPage = Math.min(usersPage, totalUsersPages);
        const pagedUsers = filteredUsers.slice((currentUsersPage - 1) * ADMIN_PAGE_SIZE, currentUsersPage * ADMIN_PAGE_SIZE);

        return (
          <div className="space-y-1.5">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 sm:gap-1.5">
              <div className="bg-white px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Registered Accounts</span>
                <span className="text-xs font-black text-slate-900 tabular-nums">{users.length}</span>
              </div>
              <div className="bg-amber-50/70 px-2 py-1 rounded-lg border border-amber-200 shadow-2xs min-w-0">
                <span className="text-[8px] font-bold text-amber-700 uppercase tracking-wider block leading-tight truncate">Pending KYC</span>
                <span className="text-xs font-black text-amber-900 tabular-nums">{pendingCount}</span>
              </div>
              <div className="bg-emerald-50/70 px-2 py-1 rounded-lg border border-emerald-200 shadow-2xs min-w-0">
                <span className="text-[8px] font-bold text-emerald-700 uppercase tracking-wider block leading-tight truncate">Verified Businesses</span>
                <span className="text-xs font-black text-emerald-900 tabular-nums">{verifiedBusinessesCount}</span>
              </div>
              <div className={`px-2 py-1 rounded-lg border shadow-2xs min-w-0 ${appealsPendingCount > 0 ? 'bg-indigo-50 border-indigo-300' : 'bg-white border-slate-200'}`}>
                <span className={`text-[8px] font-bold uppercase tracking-wider block leading-tight truncate ${appealsPendingCount > 0 ? 'text-indigo-700' : 'text-slate-400'}`}>Appeals Pending</span>
                <span className={`text-xs font-black tabular-nums ${appealsPendingCount > 0 ? 'text-indigo-900' : 'text-slate-900'}`}>{appealsPendingCount}</span>
              </div>
              <div className="bg-rose-50/70 px-2 py-1 rounded-lg border border-rose-200 shadow-2xs min-w-0 col-span-2 sm:col-span-1">
                <span className="text-[8px] font-bold text-rose-700 uppercase tracking-wider block leading-tight truncate">Banned / Restricted</span>
                <span className="text-xs font-black text-rose-900 tabular-nums">{bannedSuspendedCount} / {restrictedCount}</span>
              </div>
            </div>

            {/* Search & Filter Controls */}
            <div className="bg-white p-1.5 sm:p-2 rounded-lg border border-slate-200 shadow-xs space-y-1.5 min-w-0">
              <div className="flex flex-col sm:flex-row gap-1.5 sm:items-center justify-between min-w-0">
                <div className="relative flex-1 min-w-0 sm:max-w-md">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => { setUserSearch(e.target.value); setUsersPage(1); }}
                    placeholder="Search by name, business, email, phone, or district..."
                    className="w-full min-h-[24px] bg-slate-50 border border-slate-300 rounded-md pl-7 pr-2 py-0.5 text-[10px] font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                  Showing {filteredUsers.length} of {users.length} accounts
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {([
                  { id: 'all', label: 'All Accounts' },
                  { id: 'appeals_pending', label: `Appeals Pending (${appealsPendingCount})` },
                  { id: 'banned_suspended', label: `Banned / Suspended (${bannedSuspendedCount})` },
                  { id: 'restricted', label: `Feature Restricted (${restrictedCount})` },
                  { id: 'pending', label: `Pending Review (${pendingCount})` },
                  { id: 'approved', label: 'Verified / Approved' },
                  { id: 'rejected', label: 'Rejected KYC' },
                  { id: 'business', label: 'Business Accounts' },
                  { id: 'regular', label: 'Regular Accounts' }
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => { setUserFilter(f.id); setUsersPage(1); }}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold transition-colors cursor-pointer ${
                      userFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : f.id === 'appeals_pending' && appealsPendingCount > 0
                          ? 'bg-indigo-100 text-indigo-900 hover:bg-indigo-200 border border-indigo-300'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Registered Accounts Table */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-[clamp(9px,0.85vw,10px)] table-auto">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 text-[8.5px]">
                    <tr>
                      <th className="px-1.5 sm:px-2 py-1">Account &amp; Owner</th>
                      <th className="hidden md:table-cell px-2 py-1">Type</th>
                      <th className="hidden sm:table-cell px-2 py-1">Contact &amp; District</th>
                      <th className="hidden lg:table-cell px-2 py-1">Verification &amp; Badge</th>
                      <th className="hidden sm:table-cell px-2 py-1">Status &amp; Permissions</th>
                      <th className="px-1.5 sm:px-2 py-1 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-3 text-center text-slate-500">
                          No registered accounts match your current filter.
                        </td>
                      </tr>
                    ) : (
                      pagedUsers.map((u) => {
                        const isTargetAdmin = u.role === 'admin' || u.email?.toLowerCase().trim() === ADMIN_EMAIL;
                        return (
                          <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-1.5 sm:px-2 py-1 min-w-0 max-w-[180px] sm:max-w-[220px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[9px] overflow-hidden shrink-0">
                                  <ProtectedKycImage
                                    src={u.avatarUrl}
                                    alt={u.name}
                                    className="w-full h-full object-cover"
                                    fallback={<span>{(u.businessName || u.name || 'U').charAt(0).toUpperCase()}</span>}
                                  />
                                </div>
                                <div className="min-w-0 flex-1 leading-tight">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span className="font-bold text-slate-900 truncate">
                                      {u.businessName || u.name}
                                    </span>
                                    {u.isVerified && (
                                      <span title="Verified Badge Active" className="inline-flex shrink-0">
                                        <BadgeCheck className="w-2.5 h-2.5 text-emerald-600" />
                                      </span>
                                    )}
                                    {isTargetAdmin && (
                                      <span className="text-[8px] font-black uppercase bg-indigo-100 text-indigo-800 px-1 rounded shrink-0">
                                        Admin
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[8.5px] sm:text-[9px] text-slate-500 truncate">
                                    {u.accountType === 'business' && u.ownerFullName ? `${u.ownerFullName} · ` : ''}{u.email}
                                  </p>
                                  <p className="lg:hidden text-[8px] text-slate-500 truncate mt-0.5">
                                    <span className="uppercase font-semibold">{u.accountType === 'business' ? 'Biz' : 'Reg'}</span>
                                    <span className="sm:hidden"> · {u.phone || 'No phone'} · {u.accountStatus === 'banned' ? 'Banned' : u.accountStatus === 'suspended' ? 'Suspended' : u.onboardingCompleted ? 'Active' : 'Pending'}</span>
                                    <span> · KYC: {u.verificationStatus || 'unsubmitted'}</span>
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="hidden md:table-cell px-2 py-1">
                              <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase ${
                                u.accountType === 'business'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}>
                                {u.accountType === 'business' ? <Building2 className="w-2.5 h-2.5" /> : <UserIcon className="w-2.5 h-2.5" />}
                                {u.accountType === 'business' ? 'Business' : 'Regular'}
                              </span>
                            </td>
                            <td className="hidden sm:table-cell px-2 py-1 leading-tight min-w-0 max-w-[140px]">
                              <p className="font-semibold text-slate-800 truncate">{u.phone || '—'}</p>
                              <p className="text-[9px] text-slate-500 truncate">
                                {u.region ? `${u.region} • ` : ''}{u.district || 'Not set'}
                              </p>
                            </td>
                            <td className="hidden lg:table-cell px-2 py-1 leading-tight">
                              <div className="flex flex-col items-start gap-0.5">
                                <span className={`px-1 py-0.2 rounded text-[8px] font-bold uppercase tracking-wider ${
                                  u.verificationStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                                  u.verificationStatus === 'pending' ? 'bg-amber-100 text-amber-800' :
                                  u.verificationStatus === 'rejected' ? 'bg-rose-100 text-rose-800' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                  KYC: {u.verificationStatus || 'unsubmitted'}
                                </span>
                                <span className="text-[9px] text-slate-500">
                                  {u.nationalIdUrl ? 'ID Submitted' : 'Optional'} · {u.isVerified ? 'Badge' : 'No Badge'}
                                </span>
                              </div>
                            </td>
                            <td className="hidden sm:table-cell px-2 py-1 leading-tight">
                              <div className="flex flex-col items-start gap-0.5">
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className={`px-1 py-0.2 rounded text-[8px] font-bold uppercase tracking-wider ${
                                    u.accountStatus === 'banned' ? 'bg-rose-800 text-white' :
                                    u.accountStatus === 'suspended' ? 'bg-rose-600 text-white' :
                                    u.accountStatus === 'pending_onboarding' ? 'bg-amber-100 text-amber-800' :
                                    'bg-emerald-100 text-emerald-800'
                                  }`}>
                                    {u.accountStatus === 'banned'
                                      ? 'Banned'
                                      : u.accountStatus === 'suspended'
                                        ? 'Suspended'
                                        : u.onboardingCompleted
                                          ? 'Active'
                                          : 'Pending'}
                                  </span>
                                  {u.appealStatus === 'pending' && (
                                    <span className="px-1 rounded bg-indigo-600 text-white text-[8px] font-bold">
                                      Appealed
                                    </span>
                                  )}
                                  {u.deletionRequestedAt && (
                                    <span className="px-1 rounded bg-rose-100 text-rose-800 text-[8px] font-bold">
                                      Deletion Req
                                    </span>
                                  )}
                                </div>
                                <span className="text-[9px] text-slate-500 truncate max-w-[160px]">
                                  {isTargetAdmin ? (
                                    <>Role: <strong className="text-indigo-700">Admin</strong></>
                                  ) : (
                                    <>Account: <strong className="text-slate-700">{u.accountType === 'business' ? 'Business' : 'Regular'}</strong></>
                                  )}
                                  {u.permissions?.canPostAds === false ? ' · No Ads' : ''}
                                  {u.permissions?.canMessage === false ? ' · No Chat' : ''}
                                  {u.permissions?.canPostWanted === false ? ' · No Wanted' : ''}
                                  {u.permissions?.canContactSellers === false ? ' · No Calls' : ''}
                                </span>
                              </div>
                            </td>
                            <td className="px-1.5 sm:px-2 py-1 text-right">
                              <button
                                type="button"
                                onClick={() => openUserReview(u)}
                                className="px-1.5 sm:px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-[9px] sm:text-[9.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Eye className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                                <span>Review</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalUsersPages > 1 && (
                <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-600 font-semibold tabular-nums">
                    Showing <strong>{((currentUsersPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentUsersPage * ADMIN_PAGE_SIZE, filteredUsers.length)}</strong> of <strong>{filteredUsers.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={currentUsersPage <= 1}
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <ChevronLeft className="w-2.5 h-2.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-1 font-bold tabular-nums text-slate-800">
                      {currentUsersPage} / {totalUsersPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentUsersPage >= totalUsersPages}
                      onClick={() => setUsersPage((p) => Math.min(totalUsersPages, p + 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 1: OVERVIEW & SEARCH ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 sm:gap-2 min-w-0">
          {/* Revenue By Package */}
          <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-xs space-y-1 min-w-0">
            <h3 className="text-[10px] font-bold text-slate-900 uppercase tracking-wider truncate">
              Revenue by Visibility Package
            </h3>
            <div className="space-y-0.5">
              {stats?.revenueByPackage && stats.revenueByPackage.length > 0 ? (
                stats.revenueByPackage.map((p) => (
                  <div key={p.packageName} className="flex justify-between items-center gap-2 text-[10px] min-w-0">
                    <span className="font-semibold text-slate-700 truncate">{p.packageName} ({p.count} sales)</span>
                    <span className="font-extrabold text-slate-900 tabular-nums shrink-0">
                      UGX {p.amountUgx.toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-slate-400">No package payments recorded yet.</p>
              )}
            </div>
          </div>

          {/* Zero Result Searches Tracker (Requirement: Track zero-result searches) */}
          <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-xs space-y-1 min-w-0">
            <div className="min-w-0">
              <h3 className="text-[10px] font-bold text-slate-900 uppercase tracking-wider truncate">
                Unfulfilled Buyer Demand (Zero-Result Searches)
              </h3>
              <p className="text-[9.5px] text-slate-500 mt-0.5 leading-tight">
                Identifies what buyers are actively searching for but cannot currently find on the platform.
              </p>
            </div>

            <div className="space-y-0.5">
              {stats?.recentZeroResultSearches && stats.recentZeroResultSearches.length > 0 ? (
                stats.recentZeroResultSearches.slice(0, 5).map((z, idx) => (
                  <div key={idx} className="flex items-center justify-between px-1.5 py-0.5 rounded bg-slate-50 text-[10px] min-w-0 gap-2">
                    <span className="font-semibold text-slate-800 truncate min-w-0">"{z.query}"</span>
                    <span className="text-[9px] text-slate-400 shrink-0">{new Date(z.date).toLocaleDateString()}</span>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-slate-400">No unfulfilled queries logged recently.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MODERATION & ALL LISTINGS */}
      {activeTab === 'moderation' && (
        <div className="space-y-1.5 min-w-0">
          {/* Top Tools Grid: Side-by-side to fit vertically without scrolling */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-1.5 items-stretch min-w-0">
            {/* Dedicated Admin Manual Deletion Tool */}
            <div className="lg:col-span-5 bg-gradient-to-r from-rose-950 via-slate-900 to-slate-900 text-white rounded-lg p-2 shadow-xs border border-rose-900/40 flex flex-col justify-between gap-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-5 h-5 rounded bg-rose-600/30 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                    <Trash2 className="w-3 h-3 text-rose-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[10.5px] font-black text-white leading-tight truncate">
                      Deletion &amp; Auto-Cleanup
                    </h3>
                    <p className="text-[9px] text-rose-200 leading-tight truncate">
                      Purge posts or sweep expired ads
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunAutoPurge}
                  disabled={isPurgingExpired}
                  className="px-2 py-0.5 min-h-[24px] bg-rose-600/80 hover:bg-rose-600 text-white rounded text-[9.5px] font-bold border border-rose-500/50 cursor-pointer shrink-0 transition-colors flex items-center gap-1 shadow-xs disabled:opacity-50"
                  title="Automatically purge all expired ads"
                >
                  {isPurgingExpired ? (
                    <>
                      <div className="w-2.5 h-2.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Sweeping...</span>
                    </>
                  ) : (
                    <>
                      <RotateCw className="w-2.5 h-2.5 text-rose-200" />
                      <span>Auto-Sweep</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex gap-1">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                  <input
                    type="text"
                    value={manualDeleteInput}
                    onChange={(e) => setManualDeleteInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleManualSearch(); }}
                    placeholder="Listing ID or title/phone..."
                    className="w-full min-h-[24px] bg-slate-800/90 border border-slate-700 rounded pl-6 pr-2 py-0.5 text-[10px] text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleManualSearch}
                  className="px-2 py-0.5 min-h-[24px] bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold border border-slate-700 cursor-pointer shrink-0 transition-colors"
                >
                  Find
                </button>
              </div>

              {/* Found Listing Preview with 1-Click Delete */}
              {manualFoundListing && (
                <div className="p-1.5 rounded bg-slate-800/90 border border-rose-500/50 flex flex-wrap items-center justify-between gap-1.5 animate-fade-in">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] font-black text-white truncate max-w-[140px]">{manualFoundListing.title}</span>
                      <span className="text-[8.5px] font-mono bg-slate-900 px-1 rounded text-rose-300 border border-rose-800/40">{manualFoundListing.id}</span>
                    </div>
                    <p className="text-[9px] text-slate-300 truncate">
                      {manualFoundListing.sellerName} • UGX {manualFoundListing.price?.toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setManualFoundListing(null)}
                      className="px-1.5 py-0.5 text-[9.5px] font-bold text-slate-400 hover:text-white cursor-pointer"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => setDeleteTarget({ id: manualFoundListing.id, title: manualFoundListing.title })}
                      disabled={isDeletingId === manualFoundListing.id}
                      className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[9.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bulk Price Editing by Category Panel */}
            <div className="lg:col-span-7 bg-white rounded-lg border border-emerald-200 shadow-xs overflow-hidden min-w-0">
              <div className="bg-emerald-950 text-white px-2.5 py-1 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sliders className="w-3 h-3 text-emerald-400 shrink-0" />
                  <h3 className="text-[10.5px] font-bold text-white leading-tight truncate">
                    Bulk Price Editor by Category
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="px-1.5 py-0.2 rounded bg-emerald-800/80 border border-emerald-700 text-[9px] font-bold text-emerald-100">
                    {selectedListingIds.length} Selected
                  </span>
                  {selectedListingIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedListingIds([])}
                      className="px-1.5 py-0.2 rounded bg-slate-800 hover:bg-slate-700 text-[9px] font-semibold text-slate-200 cursor-pointer transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="p-2 bg-emerald-50/40 space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end">
                  <div className="sm:col-span-5">
                    <label className="text-[9px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                      <Filter className="w-2.5 h-2.5 text-emerald-700" />
                      <span>Category</span>
                    </label>
                    <select
                      value={bulkCategoryFilter}
                      onChange={(e) => { setBulkCategoryFilter(e.target.value); setModerationPage(1); }}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="all">All Categories ({listings.length})</option>
                      {categories.map((cat) => {
                        const count = listings.filter((l) => l.categoryId === cat.id).length;
                        return (
                          <option key={cat.id} value={cat.id}>
                            {cat.name} ({count})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="sm:col-span-7 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => selectOnlyCategory(bulkCategoryFilter)}
                      className="px-2 py-0.5 min-h-[24px] bg-emerald-700 hover:bg-emerald-800 text-white rounded text-[9.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <CheckSquare className="w-2.5 h-2.5" />
                      <span>
                        Select {bulkCategoryFilter === 'all' ? 'All' : (categories.find(c => c.id === bulkCategoryFilter)?.name || 'Cat')} ({filteredListings.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleSelectAllFiltered}
                      className="px-2 py-0.5 min-h-[24px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-[9.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {isAllFilteredSelected ? <CheckSquare className="w-2.5 h-2.5 text-emerald-600" /> : <Square className="w-2.5 h-2.5 text-slate-400" />}
                      <span>{isAllFilteredSelected ? 'Deselect' : 'Toggle'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-emerald-200/70 grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end">
                  <div className="sm:col-span-4">
                    <label className="text-[9px] font-bold text-slate-700 mb-0.5 block">Mode</label>
                    <select
                      value={bulkPriceMode}
                      onChange={(e) => setBulkPriceMode(e.target.value as 'fixed' | 'percent' | 'flat')}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="fixed">Fixed Price (UGX)</option>
                      <option value="percent">Percent (+/- %)</option>
                      <option value="flat">Flat (+/- UGX)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="text-[9px] font-bold text-slate-700 mb-0.5 flex items-center justify-between">
                      <span>
                        {bulkPriceMode === 'fixed'
                          ? 'Fixed Price'
                          : bulkPriceMode === 'percent'
                          ? 'Percent (%)'
                          : 'Flat (+/-)'}
                      </span>
                      {bulkPriceMode === 'percent' && <Percent className="w-2.5 h-2.5 text-emerald-700" />}
                    </label>
                    <input
                      type="number"
                      value={bulkPriceValue}
                      onChange={(e) => setBulkPriceValue(e.target.value)}
                      placeholder={bulkPriceMode === 'fixed' ? '150000' : bulkPriceMode === 'percent' ? '10 or -10' : '5000'}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <button
                      type="button"
                      disabled={isApplyingBulkPrice || selectedListingIds.length === 0 || bulkPriceValue.trim() === ''}
                      onClick={handleExecuteBulkPriceUpdate}
                      className="w-full min-h-[24px] py-0.5 px-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Save className={`w-2.5 h-2.5 ${isApplyingBulkPrice ? 'animate-spin' : 'text-emerald-400'}`} />
                      <span>
                        {isApplyingBulkPrice ? 'Updating...' : `Apply (${selectedListingIds.length})`}
                      </span>
                    </button>
                  </div>
                </div>

                {previewItem && previewNewPrice !== null && (
                  <div className="px-2 py-1 rounded bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-1.5 text-[9.5px]">
                    <div className="flex items-center gap-1 text-slate-700 min-w-0">
                      <span className="font-bold text-emerald-800 shrink-0">Preview:</span>
                      <span className="truncate font-semibold max-w-[160px]">&ldquo;{previewItem.title}&rdquo;</span>
                    </div>
                    <div className="flex items-center gap-1 tabular-nums">
                      <span className="text-slate-500 line-through">UGX {previewOriginalPrice.toLocaleString()}</span>
                      <span className="text-slate-400">&rarr;</span>
                      <span className="font-black text-emerald-700">UGX {previewNewPrice.toLocaleString()}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Moderation Queue Table */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-2.5 py-1 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[10.5px] font-bold text-slate-900">
                Marketplace Advertisements ({filteredListings.length}{bulkCategoryFilter !== 'all' ? ` of ${listings.length}` : ''})
              </h3>
              <span className="text-[9.5px] text-slate-500 font-medium">
                Select checkboxes for bulk pricing or click pencil to edit price
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-[clamp(9px,0.85vw,10px)] table-auto">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 text-[8.5px]">
                  <tr>
                    <th className="px-1.5 sm:px-2 py-1 w-6 sm:w-7 text-center">
                      <input
                        type="checkbox"
                        checked={isAllFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        title="Select or deselect all visible listings"
                        className="w-3 h-3 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </th>
                    <th className="px-1.5 sm:px-2 py-1">Listing Title</th>
                    <th className="hidden lg:table-cell px-2 py-1">Seller</th>
                    <th className="hidden xl:table-cell px-2 py-1">Category</th>
                    <th className="px-1.5 sm:px-2 py-1">
                      <div className="flex items-center gap-1">
                        <span>Price</span>
                        <span className="hidden sm:inline text-[8px] text-emerald-700 bg-emerald-100/80 px-1 rounded font-bold lowercase">edit</span>
                      </div>
                    </th>
                    <th className="hidden sm:table-cell px-2 py-1">Status</th>
                    <th className="hidden md:table-cell px-2 py-1">Package</th>
                    <th className="px-1.5 sm:px-2 py-1 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const totalListingPages = Math.max(1, Math.ceil(filteredListings.length / ADMIN_PAGE_SIZE));
                    const currentListingPage = Math.min(moderationPage, totalListingPages);
                    const pagedListings = filteredListings.slice((currentListingPage - 1) * ADMIN_PAGE_SIZE, currentListingPage * ADMIN_PAGE_SIZE);

                    if (filteredListings.length === 0) {
                      return (
                        <tr>
                          <td colSpan={8} className="p-3 text-center text-slate-500">
                            No advertisements found in the selected category.
                          </td>
                        </tr>
                      );
                    }

                    return pagedListings.map((ad) => {
                      const isSelected = selectedListingIds.includes(ad.id);
                      return (
                        <tr
                          key={ad.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-emerald-50/70 hover:bg-emerald-100/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-1.5 sm:px-2 py-1 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectListing(ad.id)}
                              aria-label={`Select ${ad.title}`}
                              className="w-3 h-3 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          </td>
                          <td className="px-1.5 sm:px-2 py-1 min-w-0 max-w-[160px] sm:max-w-[200px]">
                            <p className="font-bold text-slate-900 truncate">{ad.title}</p>
                            <p className="xl:hidden text-[8px] text-slate-500 truncate">
                              {ad.sellerName} · {ad.categoryName}
                              <span className="md:hidden"> · {ad.packageId}</span>
                              <span className="sm:hidden"> · {ad.status.replace('_', ' ')}</span>
                            </p>
                          </td>
                          <td className="hidden lg:table-cell px-2 py-1 text-slate-600 truncate max-w-[95px]">{ad.sellerName}</td>
                          <td className="hidden xl:table-cell px-2 py-1 text-slate-600 truncate max-w-[95px]">{ad.categoryName}</td>
                          <td className="px-1.5 sm:px-2 py-1 tabular-nums">
                            {editingAdPriceId === ad.id ? (
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="text-[9px] text-slate-400 font-bold">UGX</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1000"
                                  value={editingAdPriceVal}
                                  onChange={(e) => setEditingAdPriceVal(Number(e.target.value))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleUpdateAdPrice(ad.id);
                                    if (e.key === 'Escape') setEditingAdPriceId(null);
                                  }}
                                  className="w-16 bg-white border border-emerald-500 rounded px-1 py-0.5 text-[10px] font-black text-slate-900 focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  disabled={isSavingAdPrice}
                                  onClick={() => handleUpdateAdPrice(ad.id)}
                                  className="px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded text-[9px] font-bold cursor-pointer"
                                  title="Save updated price"
                                >
                                  {isSavingAdPrice ? '...' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSavingAdPrice}
                                  onClick={() => setEditingAdPriceId(null)}
                                  className="p-0.5 text-slate-400 hover:text-slate-700 text-[9px] cursor-pointer"
                                  title="Cancel"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-0.5 sm:gap-1 group">
                                <span className="font-extrabold text-slate-900 whitespace-nowrap">
                                  UGX {ad.price ? Number(ad.price).toLocaleString() : '0'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAdPriceId(ad.id);
                                    setEditingAdPriceVal(Number(ad.price || 0));
                                  }}
                                  className="p-0.5 rounded text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                                  title="Admin: Edit price of this advertisement"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="hidden sm:table-cell px-2 py-1">
                            <span className={`px-1 py-0.2 rounded text-[8px] font-bold uppercase tracking-wider whitespace-nowrap ${
                              ad.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                              ad.status === 'pending_moderation' ? 'bg-amber-100 text-amber-800' :
                              ad.status === 'awaiting_payment' ? 'bg-blue-100 text-blue-800' :
                              ad.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {ad.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="hidden md:table-cell px-2 py-1 capitalize text-slate-700 font-medium">{ad.packageId}</td>
                          <td className="px-1.5 sm:px-2 py-1 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              {ad.status !== 'active' && (
                                <button
                                  onClick={() => handleModerate(ad.id, 'approve')}
                                  className="px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[8.5px] sm:text-[9px] cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {ad.status !== 'rejected' && (
                                <button
                                  onClick={() => handleModerate(ad.id, 'reject', 'Policy violation')}
                                  className="px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold text-[8.5px] sm:text-[9px] cursor-pointer"
                                >
                                  Reject
                                </button>
                              )}
                              <button
                                onClick={() => setDeleteTarget({ id: ad.id, title: ad.title })}
                                className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold text-[8.5px] sm:text-[9px] cursor-pointer"
                                title="Permanently delete listing"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>

            {Math.ceil(filteredListings.length / ADMIN_PAGE_SIZE) > 1 && (() => {
              const totalListingPages = Math.ceil(filteredListings.length / ADMIN_PAGE_SIZE);
              const currentListingPage = Math.min(moderationPage, totalListingPages);
              return (
                <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-600 font-semibold tabular-nums">
                    Showing <strong>{((currentListingPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentListingPage * ADMIN_PAGE_SIZE, filteredListings.length)}</strong> of <strong>{filteredListings.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={currentListingPage <= 1}
                      onClick={() => setModerationPage((p) => Math.max(1, p - 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <ChevronLeft className="w-2.5 h-2.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-1 font-bold tabular-nums text-slate-800">
                      {currentListingPage} / {totalListingPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentListingPage >= totalListingPages}
                      onClick={() => setModerationPage((p) => Math.min(totalListingPages, p + 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 2B: BOOSTED PROMOTIONAL BANNERS MANAGER */}
      {activeTab === 'banners' && (() => {
        const now = Date.now();
        const isExpiredBoost = (ad: Advertisement) => {
          if (ad.boostExpiresAt && new Date(ad.boostExpiresAt).getTime() <= now) return true;
          if (ad.expiresAt && new Date(ad.expiresAt).getTime() <= now) return true;
          return false;
        };
        const isLiveOnBanner = (ad: Advertisement) =>
          Boolean(ad.isBoosted) && ad.status === 'active' && ad.isBannerActive !== false && !isExpiredBoost(ad);

        const allBoosted = listings.filter((ad) => Boolean(ad.isBoosted));
        const activeBannerCount = allBoosted.filter(isLiveOnBanner).length;
        const pausedBannerCount = allBoosted.filter((ad) => ad.isBannerActive === false && !isExpiredBoost(ad)).length;
        const expiredBannerCount = allBoosted.filter((ad) => isExpiredBoost(ad)).length;
        const totalBannerViews = allBoosted.reduce((sum, ad) => sum + Number(ad.bannerViewCount || 0), 0);
        const totalBannerClicks = allBoosted.reduce((sum, ad) => sum + Number(ad.bannerClickCount || 0), 0);

        const eligibleNonBoosted = listings.filter(
          (ad) => ad.status === 'active' && !isLiveOnBanner(ad) && (!ad.expiresAt || new Date(ad.expiresAt).getTime() > now)
        );

        const q = bannerSearch.trim().toLowerCase();
        const filteredBoosted = allBoosted.filter((ad) => {
          const expired = isExpiredBoost(ad);
          const paused = ad.isBannerActive === false;
          const live = isLiveOnBanner(ad);
          if (bannerFilter === 'active' && !live) return false;
          if (bannerFilter === 'paused' && (!paused || expired)) return false;
          if (bannerFilter === 'expired' && !expired) return false;
          if (!q) return true;
          return (
            ad.title.toLowerCase().includes(q) ||
            (ad.sellerName || '').toLowerCase().includes(q) ||
            (ad.district || '').toLowerCase().includes(q) ||
            ad.id.toLowerCase().includes(q)
          );
        });

        const totalBannerPages = Math.max(1, Math.ceil(filteredBoosted.length / ADMIN_PAGE_SIZE));
        const currentBannerPage = Math.min(bannersPage, totalBannerPages);
        const pagedBoosted = filteredBoosted.slice((currentBannerPage - 1) * ADMIN_PAGE_SIZE, currentBannerPage * ADMIN_PAGE_SIZE);

        return (
          <div className="space-y-1.5 min-w-0">
            {/* Banner KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1 sm:gap-1.5">
              <div className="bg-amber-50/80 px-1.5 sm:px-2 py-1 rounded-lg border border-amber-200 shadow-2xs min-w-0">
                <span className="text-[clamp(7px,0.7vw,8px)] font-bold text-amber-800 uppercase tracking-wider block leading-tight truncate">Live on Banner</span>
                <span className="text-[clamp(10px,1.05vw,12px)] font-black text-amber-950 tabular-nums truncate block">{activeBannerCount}</span>
              </div>
              <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
                <span className="text-[clamp(7px,0.7vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Paused by Admin</span>
                <span className="text-[clamp(10px,1.05vw,12px)] font-black text-slate-800 tabular-nums truncate block">{pausedBannerCount}</span>
              </div>
              <div className="bg-rose-50/70 px-1.5 sm:px-2 py-1 rounded-lg border border-rose-200 shadow-2xs min-w-0">
                <span className="text-[clamp(7px,0.7vw,8px)] font-bold text-rose-700 uppercase tracking-wider block leading-tight truncate">Expired Boosts</span>
                <span className="text-[clamp(10px,1.05vw,12px)] font-black text-rose-900 tabular-nums truncate block">{expiredBannerCount}</span>
              </div>
              <div className="bg-white px-1.5 sm:px-2 py-1 rounded-lg border border-slate-200 shadow-2xs min-w-0">
                <span className="text-[clamp(7px,0.7vw,8px)] font-bold text-slate-400 uppercase tracking-wider block leading-tight truncate">Total Banner Views</span>
                <span className="text-[clamp(10px,1.05vw,12px)] font-black text-slate-900 tabular-nums truncate block">{totalBannerViews.toLocaleString()}</span>
              </div>
              <div className="col-span-2 sm:col-span-1 bg-emerald-50/70 px-1.5 sm:px-2 py-1 rounded-lg border border-emerald-200 shadow-2xs min-w-0">
                <span className="text-[clamp(7px,0.7vw,8px)] font-bold text-emerald-700 uppercase tracking-wider block leading-tight truncate">Banner Clicks</span>
                <span className="text-[clamp(10px,1.05vw,12px)] font-black text-emerald-900 tabular-nums truncate block">{totalBannerClicks.toLocaleString()}</span>
              </div>
            </div>

            {/* Banner Configuration & Manual Boost Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5 min-w-0">
              {/* Banner Pricing, Free Toggle & Timing Controls */}
              <div className="bg-white rounded-lg border border-amber-200 p-1.5 sm:p-2 shadow-xs space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="w-5 h-5 rounded bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <Clock className="w-3 h-3" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900 leading-tight truncate">
                        Boost Pricing, Duration &amp; Rotation
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isTogglingFreeBoost}
                    onClick={() => handleToggleFreeBoost(!freeBoostEnabled)}
                    className={`px-2 py-0.5 min-h-[22px] rounded text-[clamp(8.5px,0.8vw,9.5px)] font-black cursor-pointer transition-colors shrink-0 disabled:opacity-50 ${
                      freeBoostEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isTogglingFreeBoost ? '...' : freeBoostEnabled ? 'Free ON (UGX 0)' : 'Enable Free Boost'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 sm:gap-1.5 items-end">
                  <div className="min-w-0">
                    <label className="text-[8.5px] font-bold text-slate-700 block mb-0.5 truncate">Price (UGX)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={globalBoostPriceUgx}
                      onChange={(e) => setGlobalBoostPriceUgx(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                      className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-[clamp(9px,0.85vw,10px)] font-black text-slate-900 tabular-nums focus:ring-1 focus:ring-amber-500 focus:bg-white"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="text-[8.5px] font-bold text-slate-700 block mb-0.5 truncate">Days</label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={boostBannerDurationDays}
                      onChange={(e) => setBoostBannerDurationDays(Math.max(1, parseInt(e.target.value || '14', 10) || 14))}
                      className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-[clamp(9px,0.85vw,10px)] font-black text-slate-900 tabular-nums focus:ring-1 focus:ring-amber-500 focus:bg-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <label className="text-[8.5px] font-bold text-slate-700 block mb-0.5 truncate">Rotate (s)</label>
                    <div className="flex gap-1 min-w-0">
                      <input
                        type="number"
                        min="3"
                        max="60"
                        value={boostBannerRotationSeconds}
                        onChange={(e) => setBoostBannerRotationSeconds(Math.max(3, parseInt(e.target.value || '5', 10) || 5))}
                        className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-[clamp(9px,0.85vw,10px)] font-black text-slate-900 tabular-nums focus:ring-1 focus:ring-amber-500 focus:bg-white"
                      />
                      <button
                        type="button"
                        disabled={isSavingBannerSettings}
                        onClick={handleSaveBannerSettings}
                        className="px-2 py-0.5 min-h-[24px] bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded text-[9.5px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Save className={`w-2.5 h-2.5 text-amber-400 ${isSavingBannerSettings ? 'animate-spin' : ''}`} />
                        <span>{isSavingBannerSettings ? '...' : 'Save'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Manual Admin Boost Any Active Listing */}
              <form onSubmit={handleManualAdminBoost} className="bg-white rounded-lg border border-slate-200 p-1.5 sm:p-2 shadow-xs space-y-1.5 flex flex-col justify-between min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-5 h-5 rounded bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                    <Sparkles className="w-3 h-3" />
                  </div>
                  <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900 leading-tight truncate">
                    Manually Feature Product on Banner ({eligibleNonBoosted.length} eligible)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end min-w-0">
                  <div className="sm:col-span-7 min-w-0">
                    <label className="text-[8.5px] font-bold text-slate-700 block mb-0.5">Active Listing</label>
                    <select
                      value={manualBoostListingId}
                      onChange={(e) => setManualBoostListingId(e.target.value)}
                      className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-[clamp(9px,0.85vw,10px)] font-semibold text-slate-900 focus:ring-1 focus:ring-amber-500"
                    >
                      <option value="">-- Choose active listing --</option>
                      {eligibleNonBoosted.map((ad) => (
                        <option key={ad.id} value={ad.id}>
                          {ad.title} — UGX {Number(ad.price || 0).toLocaleString()} ({ad.sellerName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 min-w-0">
                    <label className="text-[8.5px] font-bold text-slate-700 block mb-0.5">Days</label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={manualBoostDays}
                      onChange={(e) => setManualBoostDays(Math.max(1, parseInt(e.target.value || '14', 10) || 14))}
                      className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-[clamp(9px,0.85vw,10px)] font-black text-slate-900 tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-3 min-w-0">
                    <button
                      type="submit"
                      disabled={isBoostingManual || !manualBoostListingId}
                      className="w-full px-2 py-0.5 min-h-[24px] bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white rounded text-[clamp(9px,0.85vw,10px)] font-black flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Flame className={`w-2.5 h-2.5 ${isBoostingManual ? 'animate-spin' : 'fill-white'}`} />
                      <span>{isBoostingManual ? '...' : 'Boost'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Boosted Banner Advertisements Management List */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
              <div className="p-1.5 sm:p-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
                  <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 mr-1">
                    Banner Queue ({filteredBoosted.length}/{allBoosted.length})
                  </h3>
                  {([
                    { id: 'all', label: `All (${allBoosted.length})` },
                    { id: 'active', label: `Live (${activeBannerCount})` },
                    { id: 'paused', label: `Paused (${pausedBannerCount})` },
                    { id: 'expired', label: `Expired (${expiredBannerCount})` }
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => { setBannerFilter(f.id); setBannersPage(1); }}
                      className={`px-1.5 py-0.5 rounded text-[clamp(8.5px,0.8vw,9.5px)] font-bold transition-colors cursor-pointer ${
                        bannerFilter === f.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-44 md:w-48 min-w-0">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                  <input
                    type="text"
                    value={bannerSearch}
                    onChange={(e) => { setBannerSearch(e.target.value); setBannersPage(1); }}
                    placeholder="Search boosted ads..."
                    className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded pl-6 pr-2 py-0.5 text-[clamp(9px,0.85vw,10px)] text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-[clamp(8.5px,0.85vw,10px)] table-auto">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 text-[8.5px]">
                    <tr>
                      <th className="px-1.5 sm:px-2 py-1">Product</th>
                      <th className="hidden sm:table-cell px-2 py-1">Seller &amp; Location</th>
                      <th className="px-1.5 sm:px-2 py-1">Price</th>
                      <th className="hidden sm:table-cell px-2 py-1">Status</th>
                      <th className="hidden md:table-cell px-2 py-1">Engagement</th>
                      <th className="hidden lg:table-cell px-2 py-1">Expiry</th>
                      <th className="px-1.5 sm:px-2 py-1 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBoosted.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-3 text-center text-slate-500">
                          No boosted banner advertisements match your current filter.
                        </td>
                      </tr>
                    ) : (
                      pagedBoosted.map((ad) => {
                        const expired = isExpiredBoost(ad);
                        const live = isLiveOnBanner(ad);
                        const paused = ad.isBannerActive === false;
                        const busy = isManagingBannerId === ad.id;
                        const imgSrc = ad.images?.[0] || '/assets/images/hero_marketplace_uganda_1792597314940.jpg';

                        return (
                          <tr key={ad.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-1.5 sm:px-2 py-1 min-w-0 max-w-[160px] sm:max-w-[200px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <img
                                  src={imgSrc}
                                  alt={ad.title}
                                  className="w-5 h-5 sm:w-6 sm:h-6 rounded object-cover border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 leading-tight">
                                  <p className="font-bold text-slate-900 truncate">{ad.title}</p>
                                  <span className="text-[8px] font-mono text-slate-500 uppercase truncate block">
                                    {ad.packageId} · {ad.categoryName}
                                  </span>
                                  <span className="lg:hidden text-[8px] text-slate-500 truncate block">
                                    <span className="sm:hidden">{ad.sellerName} · {expired ? 'Expired' : live ? 'Live' : paused ? 'Paused' : ad.status} · </span>
                                    <span className="md:hidden">{Number(ad.bannerViewCount || 0)}v/{Number(ad.bannerClickCount || 0)}c</span>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="hidden sm:table-cell px-2 py-1 leading-tight min-w-0 max-w-[120px]">
                              <p className="font-semibold text-slate-800 truncate">{ad.sellerName}</p>
                              <p className="text-[8.5px] text-slate-500 truncate">{ad.district}</p>
                            </td>
                            <td className="px-1.5 sm:px-2 py-1 font-extrabold text-slate-900 tabular-nums">
                              {ad.priceType === 'contact_for_price'
                                ? 'Contact'
                                : `UGX ${Number(ad.price || 0).toLocaleString()}`}
                            </td>
                            <td className="hidden sm:table-cell px-2 py-1">
                              {expired ? (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[8px] font-bold uppercase">
                                  Expired
                                </span>
                              ) : live ? (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[8px] font-bold uppercase">
                                  <Flame className="w-2.5 h-2.5 fill-emerald-700" />
                                  Live
                                </span>
                              ) : paused ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[8px] font-bold uppercase">
                                  Paused
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[8px] font-bold uppercase">
                                  {ad.status}
                                </span>
                              )}
                            </td>
                            <td className="hidden md:table-cell px-2 py-1 tabular-nums leading-tight">
                              <div className="text-[9px] font-semibold text-slate-800">
                                {Number(ad.bannerViewCount || 0).toLocaleString()} views
                              </div>
                              <div className="text-[8.5px] text-emerald-700 font-bold">
                                {Number(ad.bannerClickCount || 0).toLocaleString()} clicks
                              </div>
                            </td>
                            <td className="hidden lg:table-cell px-2 py-1">
                              <span className={`text-[9px] font-semibold ${expired ? 'text-rose-700' : 'text-slate-700'}`}>
                                {ad.boostExpiresAt
                                  ? new Date(ad.boostExpiresAt).toLocaleDateString()
                                  : ad.expiresAt
                                    ? new Date(ad.expiresAt).toLocaleDateString()
                                    : 'Active'}
                              </span>
                            </td>
                            <td className="px-1.5 sm:px-2 py-1 text-right">
                              <div className="flex flex-wrap items-center justify-end gap-0.5 sm:gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedListingId(ad.id)}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[8.5px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                  title="Preview listing"
                                >
                                  <ArrowUpRight className="w-2.5 h-2.5" />
                                  <span>View</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleAdminBannerAction(
                                      ad.id,
                                      { isBannerActive: !live && paused ? true : ad.isBannerActive === false },
                                      ad.isBannerActive === false
                                        ? `"${ad.title}" re-activated on homepage banner.`
                                        : `"${ad.title}" paused from homepage banner.`
                                    )
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-50 ${
                                    ad.isBannerActive === false
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                      : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                                  }`}
                                >
                                  {ad.isBannerActive === false ? (
                                    <>
                                      <Play className="w-2.5 h-2.5" />
                                      <span>Activate</span>
                                    </>
                                  ) : (
                                    <>
                                      <Pause className="w-2.5 h-2.5" />
                                      <span>Pause</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleAdminBannerAction(
                                      ad.id,
                                      { isBannerActive: true, durationDays: boostBannerDurationDays },
                                      `Extended "${ad.title}" boost for ${boostBannerDurationDays} days from today.`
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[8.5px] font-bold cursor-pointer disabled:opacity-50"
                                  title={`Reset/extend boost by ${boostBannerDurationDays} days`}
                                >
                                  +{boostBannerDurationDays}d
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    handleAdminBannerAction(
                                      ad.id,
                                      { removeBoost: true },
                                      `Removed "${ad.title}" from boosted promotional banner.`
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[8.5px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalBannerPages > 1 && (
                <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-600 font-semibold tabular-nums">
                    Showing <strong>{((currentBannerPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentBannerPage * ADMIN_PAGE_SIZE, filteredBoosted.length)}</strong> of <strong>{filteredBoosted.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={currentBannerPage <= 1}
                      onClick={() => setBannersPage((p) => Math.max(1, p - 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <ChevronLeft className="w-2.5 h-2.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-1 font-bold tabular-nums text-slate-800">
                      {currentBannerPage} / {totalBannerPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentBannerPage >= totalBannerPages}
                      onClick={() => setBannersPage((p) => Math.min(totalBannerPages, p + 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}


      {/* TAB 3: PRICING & SETTINGS CONFIGURATION (Admin Publishing & Subscription Controls) */}
      {activeTab === 'pricing' && (
        <div className="bg-white rounded-lg border border-slate-200 p-1.5 sm:p-2.5 shadow-xs space-y-1.5 sm:space-y-2 w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              <h3 className="text-[clamp(10px,1vw,11px)] font-bold text-slate-900 truncate">
                Marketplace Fee Configuration &amp; Policy Settings
              </h3>
              <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-500 truncate">
                Configure publishing and renewal fees for Jjuma Pay checkouts and new listings.
              </p>
            </div>
            <button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="px-2.5 sm:px-3 py-1 min-h-[24px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded text-[clamp(9px,0.85vw,10px)] font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <Save className={`w-3 h-3 ${isSaving ? 'animate-spin' : ''}`} />
              <span>{isSaving ? 'Saving...' : 'Save Pricing & Settings'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 min-w-0">
            {/* Admin Toggle: Allow Free Ad Posting */}
            <div
              className={`p-1.5 sm:p-2 rounded-lg border transition-all shadow-2xs flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 min-w-0 ${
                freePostingEnabled
                  ? 'bg-emerald-50 border-emerald-500'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-1 flex-wrap">
                  <h4 className="text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900">
                    Allow Free Ad Posting (UGX 0)
                  </h4>
                  <span
                    className={`text-[8px] font-black px-1 py-0.2 rounded uppercase tracking-wider ${
                      freePostingEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {freePostingEnabled ? 'Free ON' : 'Paid'}
                  </span>
                </div>
                <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-600 leading-tight truncate">
                  Publish ads free with zero Mobile Money payment required.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={freePostingEnabled}
                disabled={isTogglingFreePosting}
                onClick={() => handleToggleFreePosting(!freePostingEnabled)}
                className={`shrink-0 min-h-[24px] px-2 py-0.5 rounded text-[clamp(9px,0.85vw,10px)] font-extrabold transition-all shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                  freePostingEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <span
                  className={`w-5 h-3 rounded-full relative inline-flex items-center transition-colors p-0.5 ${
                    freePostingEnabled ? 'bg-emerald-900/50 justify-end' : 'bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-white shadow-xs block" />
                </span>
                <span>
                  {isTogglingFreePosting
                    ? '...'
                    : freePostingEnabled
                      ? 'Enabled'
                      : 'Enable'}
                </span>
              </button>
            </div>

            {/* Admin Toggle & Quota: Promotional Free Ad Renewal (+30 Days) */}
            <div
              className={`p-1.5 sm:p-2 rounded-lg border transition-all shadow-2xs space-y-1.5 min-w-0 ${
                freeRenewalEnabled
                  ? 'bg-teal-50 border-teal-500'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <h4 className="text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900">
                      Free Ad Renewal (+30 Days)
                    </h4>
                    <span
                      className={`text-[8px] font-black px-1 py-0.2 rounded uppercase tracking-wider ${
                        freeRenewalEnabled
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {freeRenewalEnabled ? 'Free ON' : 'Paid'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={freeRenewalEnabled}
                  disabled={isTogglingFreeRenewal}
                  onClick={() => handleToggleFreeRenewal(!freeRenewalEnabled)}
                  className={`shrink-0 min-h-[24px] px-2 py-0.5 rounded text-[clamp(9px,0.85vw,10px)] font-extrabold transition-all shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                    freeRenewalEnabled
                      ? 'bg-teal-600 hover:bg-teal-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <span
                    className={`w-5 h-3 rounded-full relative inline-flex items-center transition-colors p-0.5 ${
                      freeRenewalEnabled ? 'bg-teal-900/50 justify-end' : 'bg-slate-600 justify-start'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white shadow-xs block" />
                  </span>
                  <span>
                    {isTogglingFreeRenewal
                      ? '...'
                      : freeRenewalEnabled
                        ? 'Enabled'
                        : 'Enable'}
                  </span>
                </button>
              </div>

              <div className="pt-1 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1">
                  <label className="text-[9px] font-bold text-slate-800">Max/User:</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={freeRenewalLimitPerUser}
                    onChange={(e) => setFreeRenewalLimitPerUser(Math.max(1, parseInt(e.target.value || '1', 10) || 1))}
                    className="w-11 sm:w-12 min-h-[22px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black text-slate-900 tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={isTogglingFreeRenewal}
                    onClick={handleSaveFreeRenewalLimit}
                    className="px-2 py-0.5 min-h-[22px] bg-slate-900 hover:bg-slate-800 text-white text-[9px] font-bold rounded cursor-pointer disabled:opacity-60"
                  >
                    Apply
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-bold text-slate-700 bg-white border border-slate-200 px-1.5 py-0.5 min-h-[22px] inline-flex items-center rounded">
                    Claims: <strong className="text-teal-700 ml-1">{freeRenewalCampaignClaims}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={isTogglingFreeRenewal}
                    onClick={handleStartNewRenewalPromoRound}
                    className="px-2 py-0.5 min-h-[22px] bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 text-[9px] font-bold rounded cursor-pointer disabled:opacity-60"
                    title="Start a fresh promotion round so users can claim up to the limit again"
                  >
                    New Round
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Core Administrator Fee Controls (Publishing & Subscription Fees) */}
          <div className="p-1.5 sm:p-2 rounded-lg bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border border-emerald-500/30 shadow-2xs min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 min-w-0">
              <div className="bg-white px-2 py-1.5 rounded border border-emerald-200 flex items-center justify-between gap-2 min-w-0">
                <label className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-800 truncate min-w-0">
                  New Ad Fee (UGX)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={standardListingFeeUgx}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setStandardListingFeeUgx(val);
                    setEditedPackages((prev: any) => ({
                      ...prev,
                      standard: { ...(prev?.standard || {}), feeUgx: val }
                    }));
                  }}
                  className="w-20 sm:w-28 min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 sm:px-2 py-0.5 text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900 tabular-nums focus:ring-1 focus:ring-emerald-500 focus:bg-white text-right shrink-0"
                />
              </div>

              <div className="bg-white px-2 py-1.5 rounded border border-teal-200 flex items-center justify-between gap-2 min-w-0">
                <label className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-800 truncate min-w-0">
                  Renewal Fee (UGX)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={renewalFeeUgx}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setRenewalFeeUgx(val);
                  }}
                  className="w-20 sm:w-28 min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-1.5 sm:px-2 py-0.5 text-[clamp(9.5px,0.9vw,10.5px)] font-black text-slate-900 tabular-nums focus:ring-1 focus:ring-emerald-500 focus:bg-white text-right shrink-0"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Packages Configuration */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div>
                <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                  Dynamic Listing Packages &amp; Slots (Website &amp; APK)
                </h4>
                <p className="text-[9px] text-slate-500">
                  Edit listing slot limits (Qty), pricing, and visibility days. Synced live immediately across the entire marketplace.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[9.5px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                  {Object.entries(editedPackages || {}).filter(([k, p]: [string, any]) => k !== 'renew' && !p?.isRenewal).length} Packages
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddPkgForm((v) => !v)}
                  className="px-2 py-0.5 min-h-[22px] rounded bg-slate-900 hover:bg-slate-800 text-white text-[9.5px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>{showAddPkgForm ? 'Close' : 'Add Package'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={isSaving}
                  className="px-2.5 py-0.5 min-h-[22px] rounded bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-[9.5px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Save className={`w-2.5 h-2.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span>{isSaving ? 'Saving...' : 'Save Packages & Slots'}</span>
                </button>
              </div>
            </div>

            {showAddPkgForm && (
              <div className="p-2 rounded-lg border border-emerald-300 bg-emerald-50/40 space-y-1.5">
                <h5 className="text-[10px] font-black text-slate-900">Create New Listing Package</h5>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Name *</label>
                    <input
                      type="text"
                      value={newPkgName}
                      onChange={(e) => setNewPkgName(e.target.value)}
                      placeholder="Platinum"
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Badge</label>
                    <input
                      type="text"
                      value={newPkgBadge}
                      onChange={(e) => setNewPkgBadge(e.target.value)}
                      placeholder="Platinum"
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px]"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Access</label>
                    <select
                      value={newPkgScope}
                      onChange={(e) => setNewPkgScope(e.target.value as 'all' | 'regular' | 'business')}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold"
                    >
                      <option value="all">All</option>
                      <option value="business">Business</option>
                      <option value="regular">Regular</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Fee</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgFee}
                      onChange={(e) => setNewPkgFee(e.target.value)}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Days</label>
                    <input
                      type="number"
                      min="1"
                      value={newPkgDays}
                      onChange={(e) => setNewPkgDays(e.target.value)}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={newPkgQty}
                      onChange={(e) => setNewPkgQty(e.target.value)}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5 items-end">
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Boost Add-on</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgBoostPrice}
                      onChange={(e) => setNewPkgBoostPrice(e.target.value)}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black text-amber-800 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Featured Add-on</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgFeaturedPrice}
                      onChange={(e) => setNewPkgFeaturedPrice(e.target.value)}
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Tagline</label>
                    <input
                      type="text"
                      value={newPkgTagline}
                      onChange={(e) => setNewPkgTagline(e.target.value)}
                      placeholder="Short card description"
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px]"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-bold text-slate-600 uppercase block mb-0.5">Features</label>
                    <input
                      type="text"
                      value={newPkgFeatures}
                      onChange={(e) => setNewPkgFeatures(e.target.value)}
                      placeholder="Homepage highlight"
                      className="w-full min-h-[24px] bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateCustomPackage}
                    className="px-2.5 py-0.5 min-h-[24px] rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Add Package
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-1.5 min-w-0">
              {editedPackages &&
                Object.entries(editedPackages)
                  .filter(([key, pkg]: [string, any]) => key !== 'renew' && !pkg?.isRenewal)
                  .map(([key, pkg]: [string, any]) => (
                  <div key={key} className={`p-1.5 rounded-lg border space-y-1 shadow-2xs flex flex-col justify-between min-w-0 ${pkg.isActive === false ? 'border-slate-200 bg-slate-100/80 opacity-75' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <span className="text-[8.5px] font-mono font-bold text-slate-500 uppercase truncate">{key}</span>
                        <label className="flex items-center gap-1 text-[9px] font-bold text-slate-700 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={pkg.isActive !== false}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], isActive: e.target.checked }
                              }))
                            }
                            className="w-2.5 h-2.5 rounded text-emerald-600"
                          />
                          <span>Active</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1 min-w-0">
                        <div className="min-w-0">
                          <label className="text-[8px] font-bold text-slate-500 uppercase block">Name</label>
                          <input
                            type="text"
                            value={pkg.name || ''}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], name: e.target.value }
                              }))
                            }
                            className="w-full min-w-0 min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900"
                          />
                        </div>
                        <div className="min-w-0">
                          <label className="text-[8px] font-bold text-slate-500 uppercase block">Scope</label>
                          <select
                            value={pkg.allowedAccountTypes || 'all'}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], allowedAccountTypes: e.target.value }
                              }))
                            }
                            className="w-full min-w-0 min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[9.5px] font-bold text-slate-800"
                          >
                            <option value="all">All</option>
                            <option value="regular">Regular</option>
                            <option value="business">Business</option>
                          </select>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Tagline</label>
                        <input
                          type="text"
                          value={pkg.tagline || ''}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], tagline: e.target.value }
                            }))
                          }
                          className="w-full min-w-0 min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[9.5px] text-slate-700"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 pt-1 border-t border-slate-200/70 min-w-0">
                      <div>
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Fee</label>
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={pkg.feeUgx}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], feeUgx: val }
                            }));
                            if (key === 'standard') setStandardListingFeeUgx(val);
                          }}
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-slate-900 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Renew</label>
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={pkg.renewalFeeUgx ?? 2000}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], renewalFeeUgx: val }
                            }));
                          }}
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Days</label>
                        <input
                          type="number"
                          min="1"
                          value={pkg.durationDays}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], durationDays: Math.max(1, Number(e.target.value) || 1) }
                            }))
                          }
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-slate-900 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-black text-emerald-800 uppercase block" title="Maximum active product listing slots allowed">Slots (Qty)</label>
                        <input
                          type="number"
                          min="1"
                          value={pkg.listingQuantity || 1}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], listingQuantity: Math.max(1, Number(e.target.value) || 1) }
                            }))
                          }
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-slate-900 tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-200/70">
                      <div>
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Boost</label>
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={pkg.boostPriceUgx ?? 5000}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], boostPriceUgx: val }
                            }));
                          }}
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-amber-800 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-slate-500 uppercase block">Featured</label>
                        <input
                          type="number"
                          step="500"
                          min="0"
                          value={pkg.featuredPriceUgx ?? 10000}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], featuredPriceUgx: val }
                            }));
                          }}
                          className="w-full min-h-[22px] bg-white border border-slate-300 rounded px-1 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Platform Settings Toggles + Announcement */}
          <div className="pt-2 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-1.5 sm:gap-2 items-center min-w-0">
            <div className="flex flex-wrap gap-2 sm:gap-3 min-w-0">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApprove}
                  onChange={(e) => setAutoApprove(e.target.checked)}
                  className="w-3 h-3 text-emerald-600 rounded"
                />
                <span className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900">
                  Auto-publish paid ads
                </span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sandboxMode}
                  onChange={(e) => setSandboxMode(e.target.checked)}
                  className="w-3 h-3 text-emerald-600 rounded"
                />
                <span className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900">
                  Mobile Money Sandbox Mode
                </span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <label className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-800 shrink-0">
                Notice:
              </label>
              <input
                type="text"
                value={heroNotice}
                onChange={(e) => setHeroNotice(e.target.value)}
                placeholder="Marketplace announcement banner..."
                className="flex-1 min-w-0 min-h-[24px] bg-slate-50 border border-slate-300 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] text-slate-800 font-medium focus:ring-1 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3B: PREMIUM PACKAGE SUBSCRIPTIONS & 4-TIER TRACKING */}
      {activeTab === 'subscriptions' && currentUser && (
        <AdminSubscriptionsTab
          currentUser={currentUser}
          users={users}
          settings={settings}
          onSettingsUpdated={() => {
            void refreshSettings();
          }}
          onDataChanged={() => {
            void loadAdminData();
            triggerDataRefresh();
          }}
          addToast={addToast}
        />
      )}

      {/* TAB 4: CATEGORY MANAGER */}
      {activeTab === 'categories' && (() => {
        const totalCatPages = Math.max(1, Math.ceil(categories.length / ADMIN_PAGE_SIZE));
        const currentCatPage = Math.min(categoriesPage, totalCatPages);
        const pagedCategories = categories.slice((currentCatPage - 1) * ADMIN_PAGE_SIZE, currentCatPage * ADMIN_PAGE_SIZE);

        return (
          <div className="space-y-1.5 min-w-0">
            {/* Add Category Form */}
            <form onSubmit={handleCreateCategory} className="bg-white p-1.5 sm:p-2 rounded-lg border border-slate-200 shadow-xs space-y-1.5 min-w-0">
              <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">Add New Marketplace Category</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 items-center min-w-0">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category Name (e.g. Solar Energy)"
                  className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] font-medium"
                />
                <input
                  type="number"
                  value={newCatFee}
                  onChange={(e) => setNewCatFee(e.target.value)}
                  placeholder="Base Fee (UGX)"
                  className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] font-bold tabular-nums"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Short Description"
                  className="w-full min-w-0 min-h-[24px] bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] font-medium"
                />
                <button
                  type="submit"
                  className="w-full px-2.5 py-0.5 min-h-[24px] bg-slate-900 hover:bg-slate-800 text-white rounded text-[clamp(9px,0.85vw,10px)] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Category</span>
                </button>
              </div>
            </form>

            {/* Existing Categories Table */}
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-[clamp(8.5px,0.85vw,10px)] table-auto">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 text-[8.5px]">
                    <tr>
                      <th className="px-1.5 sm:px-2 py-1">Category Name</th>
                      <th className="hidden md:table-cell px-2 py-1">Slug</th>
                      <th className="px-1.5 sm:px-2 py-1">Listing Fee (UGX)</th>
                      <th className="hidden sm:table-cell px-2 py-1">Subcategories</th>
                      <th className="px-1.5 sm:px-2 py-1 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedCategories.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-1.5 sm:px-2 py-1 font-bold text-slate-900 min-w-0 max-w-[160px] sm:max-w-none">
                          <span className="truncate block">{c.name}</span>
                          <span className="md:hidden text-[8px] font-mono text-slate-500 truncate block">{c.slug}</span>
                        </td>
                        <td className="hidden md:table-cell px-2 py-1 font-mono text-slate-500">{c.slug}</td>
                        <td className="px-1.5 sm:px-2 py-1 font-bold text-slate-800 tabular-nums">
                          {editingCatId === c.id ? (
                            <div className="flex flex-wrap items-center gap-1">
                              <input
                                type="number"
                                step="500"
                                min="0"
                                value={editingCatFee}
                                onChange={(e) => setEditingCatFee(Number(e.target.value))}
                                className="w-16 bg-white border border-emerald-500 rounded px-1 py-0.5 text-[10px] font-bold text-slate-900"
                              />
                              <button
                                onClick={() => handleUpdateCategoryFee(c.id)}
                                className="px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingCatId(null)}
                                className="px-1 py-0.5 text-slate-500 hover:text-slate-700 text-[9px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                              <span>UGX {c.listingFeeUgx.toLocaleString()}</span>
                              <button
                                onClick={() => {
                                  setEditingCatId(c.id);
                                  setEditingCatFee(c.listingFeeUgx);
                                }}
                                className="inline-flex items-center gap-0.5 text-[8.5px] text-emerald-700 hover:text-emerald-800 font-bold bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded cursor-pointer"
                                title="Edit Category Fee"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                <span>Edit</span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="hidden sm:table-cell px-2 py-1 text-slate-500 truncate max-w-[140px] lg:max-w-[260px]">{Array.isArray(c.subcategories) ? c.subcategories.join(', ') : 'None'}</td>
                        <td className="px-1.5 sm:px-2 py-1 text-right">
                          <button
                            onClick={async () => {
                              if (!currentUser) return;
                              if (confirm(`Are you sure you want to delete category "${c.name}"?`)) {
                                try {
                                  await api.deleteCategory(c.id, currentUser);
                                  addToast(`Category "${c.name}" deleted successfully`, 'success');
                                  refreshCategories();
                                  triggerDataRefresh();
                                } catch (err: any) {
                                  addToast(err?.message || 'Failed to delete category', 'error');
                                }
                              }
                            }}
                            className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[9px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title="Delete Category"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalCatPages > 1 && (
                <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[clamp(8.5px,0.85vw,10px)]">
                  <span className="text-slate-600 font-semibold tabular-nums">
                    Showing <strong>{((currentCatPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentCatPage * ADMIN_PAGE_SIZE, categories.length)}</strong> of <strong>{categories.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={currentCatPage <= 1}
                      onClick={() => setCategoriesPage((p) => Math.max(1, p - 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <ChevronLeft className="w-2.5 h-2.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-1 font-bold tabular-nums text-slate-800">
                      {currentCatPage} / {totalCatPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentCatPage >= totalCatPages}
                      onClick={() => setCategoriesPage((p) => Math.min(totalCatPages, p + 1))}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 5: PAYMENT TRANSACTIONS LEDGER */}
      {activeTab === 'payments' && (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
          <div className="px-2 sm:px-2.5 py-1.5 border-b border-slate-200 min-w-0">
            <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">
              Official Payment Ledger &amp; Audit Trail
            </h3>
            <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-500 truncate">
              All payment transactions across MTN Mobile Money, Airtel Money, and Cards with idempotency keys.
            </p>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-[clamp(8.5px,0.85vw,10px)] table-auto">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200 text-[8.5px]">
                <tr>
                  <th className="hidden sm:table-cell px-2 py-1">Date</th>
                  <th className="hidden md:table-cell px-2 py-1">Reference</th>
                  <th className="px-1.5 sm:px-2 py-1">Receipt #</th>
                  <th className="hidden lg:table-cell px-2 py-1">Seller</th>
                  <th className="hidden xl:table-cell px-2 py-1">Listing</th>
                  <th className="hidden md:table-cell px-2 py-1">Provider</th>
                  <th className="px-1.5 sm:px-2 py-1">Amount</th>
                  <th className="px-1.5 sm:px-2 py-1">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  const totalPaymentPages = Math.max(1, Math.ceil(payments.length / ADMIN_PAGE_SIZE));
                  const currentPaymentPage = Math.min(paymentsPage, totalPaymentPages);
                  const pagedPayments = payments.slice((currentPaymentPage - 1) * ADMIN_PAGE_SIZE, currentPaymentPage * ADMIN_PAGE_SIZE);

                  if (payments.length === 0) {
                    return (
                      <tr>
                        <td colSpan={8} className="p-3 text-center text-slate-500">
                          No payment transactions recorded yet.
                        </td>
                      </tr>
                    );
                  }

                  return pagedPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="hidden sm:table-cell px-2 py-1 text-slate-500 whitespace-nowrap">{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td className="hidden md:table-cell px-2 py-1 font-mono text-slate-700 truncate max-w-[100px]">{p.reference}</td>
                      <td className="px-1.5 sm:px-2 py-1 font-mono font-bold text-slate-900 min-w-0 max-w-[150px] sm:max-w-none">
                        <span className="truncate block">{p.receiptNumber}</span>
                        <span className="lg:hidden font-sans font-normal text-[8px] text-slate-500 truncate block">
                          <span className="sm:hidden">{new Date(p.createdAt).toLocaleDateString()} · </span>
                          <span className="md:hidden">{p.provider?.toUpperCase()} · </span>
                          {p.sellerName}
                        </span>
                      </td>
                      <td className="hidden lg:table-cell px-2 py-1 font-semibold text-slate-800 truncate max-w-[100px]">{p.sellerName}</td>
                      <td className="hidden xl:table-cell px-2 py-1 text-slate-600 max-w-[140px] truncate">{p.listingTitle}</td>
                      <td className="hidden md:table-cell px-2 py-1 uppercase font-semibold text-slate-700 whitespace-nowrap">{p.provider}</td>
                      <td className="px-1.5 sm:px-2 py-1 font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                        UGX {p.amountUgx.toLocaleString()}
                      </td>
                      <td className="px-1.5 sm:px-2 py-1">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                          p.status === 'successful' ? 'bg-emerald-100 text-emerald-800' :
                          p.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>

          {Math.ceil(payments.length / ADMIN_PAGE_SIZE) > 1 && (() => {
            const totalPaymentPages = Math.ceil(payments.length / ADMIN_PAGE_SIZE);
            const currentPaymentPage = Math.min(paymentsPage, totalPaymentPages);
            return (
              <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="text-slate-600 font-semibold tabular-nums">
                  Showing <strong>{((currentPaymentPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentPaymentPage * ADMIN_PAGE_SIZE, payments.length)}</strong> of <strong>{payments.length}</strong>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPaymentPage <= 1}
                    onClick={() => setPaymentsPage((prev) => Math.max(1, prev - 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <ChevronLeft className="w-2.5 h-2.5" />
                    <span>Prev</span>
                  </button>
                  <span className="px-1 font-bold tabular-nums text-slate-800">
                    {currentPaymentPage} / {totalPaymentPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPaymentPage >= totalPaymentPages}
                    onClick={() => setPaymentsPage((prev) => Math.min(totalPaymentPages, prev + 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 5B: PRIVACY, DATA & ACCOUNT DELETION REQUESTS */}
      {activeTab === 'privacy' && (() => {
        const totalPrivacyPages = Math.max(1, Math.ceil(privacyRequests.length / ADMIN_PAGE_SIZE));
        const currentPrivacyPage = Math.min(privacyPage, totalPrivacyPages);
        const pagedPrivacy = privacyRequests.slice((currentPrivacyPage - 1) * ADMIN_PAGE_SIZE, currentPrivacyPage * ADMIN_PAGE_SIZE);

        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
            <div className="px-2 sm:px-2.5 py-1.5 border-b border-slate-200 flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">
                  Privacy Complaints &amp; Account Deletion Requests ({privacyRequests.length})
                </h3>
                <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-500 truncate">
                  Review and resolve user deletion requests, data requests, and privacy complaints.
                </p>
              </div>
            </div>

            {privacyRequests.length === 0 ? (
              <div className="p-3 text-center text-[10px] text-slate-500">
                No privacy or account deletion requests submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pagedPrivacy.map((reqItem) => {
                  const isBusy = isUpdatingPrivacyId === reqItem.id;
                  return (
                    <div key={reqItem.id} className="p-1.5 sm:p-2 space-y-1 text-[clamp(9px,0.85vw,10px)] min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-1 min-w-0">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span className={`px-1 py-0.2 rounded text-[8px] font-black uppercase ${
                            reqItem.type === 'deletion'
                              ? 'bg-rose-100 text-rose-800'
                              : reqItem.type === 'complaint'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                          }`}>
                            {reqItem.type.replace('_', ' ')}
                          </span>
                          <span className="font-bold text-slate-900 break-words">{reqItem.subject}</span>
                          <span className={`px-1 py-0.2 rounded text-[8px] font-bold uppercase ${
                            reqItem.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                            reqItem.status === 'rejected' ? 'bg-slate-200 text-slate-700' :
                            reqItem.status === 'in_review' ? 'bg-indigo-100 text-indigo-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {reqItem.status.replace('_', ' ')}
                          </span>
                          <span className="text-[8.5px] text-slate-500 break-all">
                            · {reqItem.name || 'User'} ({reqItem.email}) · {new Date(reqItem.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <p className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-slate-800 text-[clamp(9px,0.85vw,10px)] line-clamp-2 break-words">
                        {reqItem.message}
                      </p>

                      <div className="flex flex-col sm:flex-row gap-1 items-stretch sm:items-center min-w-0">
                        <input
                          type="text"
                          value={privacyNotesMap[reqItem.id] !== undefined ? privacyNotesMap[reqItem.id] : (reqItem.adminNotes || '')}
                          onChange={(e) => setPrivacyNotesMap((m) => ({ ...m, [reqItem.id]: e.target.value }))}
                          placeholder="Optional admin resolution note..."
                          className="flex-1 min-w-0 min-h-[24px] px-2 py-0.5 bg-white border border-slate-300 rounded text-[clamp(9px,0.85vw,10px)]"
                        />
                        <div className="flex flex-wrap gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdatePrivacyRequest(reqItem, 'in_review')}
                            className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[9px] cursor-pointer"
                          >
                            In Review
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdatePrivacyRequest(reqItem, 'resolved')}
                            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[9px] cursor-pointer"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdatePrivacyRequest(reqItem, 'rejected')}
                            className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-800 font-bold text-[9px] cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {totalPrivacyPages > 1 && (
              <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[clamp(8.5px,0.85vw,10px)]">
                <span className="text-slate-600 font-semibold tabular-nums">
                  Showing <strong>{((currentPrivacyPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentPrivacyPage * ADMIN_PAGE_SIZE, privacyRequests.length)}</strong> of <strong>{privacyRequests.length}</strong>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPrivacyPage <= 1}
                    onClick={() => setPrivacyPage((p) => Math.max(1, p - 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <ChevronLeft className="w-2.5 h-2.5" />
                    <span>Prev</span>
                  </button>
                  <span className="px-1 font-bold tabular-nums text-slate-800">
                    {currentPrivacyPage} / {totalPrivacyPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPrivacyPage >= totalPrivacyPages}
                    onClick={() => setPrivacyPage((p) => Math.min(totalPrivacyPages, p + 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 6: AUDIT LOGS */}
      {activeTab === 'audit' && (() => {
        const totalAuditPages = Math.max(1, Math.ceil(auditLogs.length / ADMIN_PAGE_SIZE));
        const currentAuditPage = Math.min(auditPage, totalAuditPages);
        const pagedAudit = auditLogs.slice((currentAuditPage - 1) * ADMIN_PAGE_SIZE, currentAuditPage * ADMIN_PAGE_SIZE);

        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
            <div className="px-2 sm:px-2.5 py-1.5 border-b border-slate-200 min-w-0">
              <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">Platform Security &amp; Audit Trail</h3>
              <p className="text-[clamp(8.5px,0.8vw,9.5px)] text-slate-500 truncate">
                Immutable chronological records of admin actions, payments, and moderation events.
              </p>
            </div>

            {auditLogs.length === 0 ? (
              <div className="p-3 text-center text-[10px] text-slate-500">No audit logs recorded yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 text-[clamp(9px,0.85vw,10px)]">
                {pagedAudit.map((log) => (
                  <div key={log.id} className="px-2 sm:px-2.5 py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 hover:bg-slate-50 min-w-0">
                    <div className="min-w-0 leading-tight flex-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="font-bold text-slate-900 font-mono text-[9px]">{log.action}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 text-[9px] truncate">{log.actorName} ({log.actorRole})</span>
                      </div>
                      <p className="text-slate-700 mt-0.5 text-[clamp(9px,0.85vw,10px)] truncate">{log.details}</p>
                    </div>
                    <span className="text-[8.5px] text-slate-400 font-mono shrink-0">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {totalAuditPages > 1 && (
              <div className="px-2 py-1 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[clamp(8.5px,0.85vw,10px)]">
                <span className="text-slate-600 font-semibold tabular-nums">
                  Showing <strong>{((currentAuditPage - 1) * ADMIN_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentAuditPage * ADMIN_PAGE_SIZE, auditLogs.length)}</strong> of <strong>{auditLogs.length}</strong>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentAuditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <ChevronLeft className="w-2.5 h-2.5" />
                    <span>Prev</span>
                  </button>
                  <span className="px-1 font-bold tabular-nums text-slate-800">
                    {currentAuditPage} / {totalAuditPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentAuditPage >= totalAuditPages}
                    onClick={() => setAuditPage((p) => Math.min(totalAuditPages, p + 1))}
                    className="px-1.5 py-0.5 bg-white border border-slate-300 rounded font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-0.5 cursor-pointer text-[9.5px]"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 7: ADMIN PANEL PASSCODES (UNLIMITED) */}
      {activeTab === 'security' && (
        <div className="space-y-1.5 min-w-0">
          <div className="bg-white rounded-lg border border-slate-200 p-1.5 sm:p-2 shadow-xs space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <KeyRound className="w-3 h-3 text-emerald-700 shrink-0" />
                <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">
                  Create New Admin Panel Passcode
                </h3>
              </div>
              {envPasscodeConfigured && (
                <span className="text-[8.5px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold shrink-0">
                  Master Env Passcode Active
                </span>
              )}
            </div>

            <form onSubmit={handleCreateAdditionalPasscode} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 items-end min-w-0">
              <div className="min-w-0">
                <label className="block text-[8.5px] font-bold text-slate-700 mb-0.5">Label / Device</label>
                <input
                  type="text"
                  value={newPasscodeLabel}
                  onChange={(e) => setNewPasscodeLabel(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Office Laptop"
                  className="w-full min-w-0 min-h-[24px] bg-white border border-slate-300 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-[8.5px] font-bold text-slate-700 mb-0.5">Passcode (min 4)</label>
                <div className="relative min-w-0">
                  <input
                    type={showNewPasscodeText ? 'text' : 'password'}
                    value={newPasscodeSecret}
                    onChange={(e) => setNewPasscodeSecret(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Enter passcode"
                    className="w-full min-w-0 min-h-[24px] bg-white border border-slate-300 rounded pl-2 pr-7 py-0.5 text-[clamp(9px,0.85vw,10px)] text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPasscodeText((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showNewPasscodeText ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                  </button>
                </div>
              </div>
              <div className="min-w-0">
                <label className="block text-[8.5px] font-bold text-slate-700 mb-0.5">Confirm</label>
                <input
                  type={showNewPasscodeText ? 'text' : 'password'}
                  value={newPasscodeConfirm}
                  onChange={(e) => setNewPasscodeConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter"
                  className="w-full min-w-0 min-h-[24px] bg-white border border-slate-300 rounded px-2 py-0.5 text-[clamp(9px,0.85vw,10px)] text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <button
                type="submit"
                disabled={isCreatingPasscode}
                className="w-full min-h-[24px] px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[clamp(9px,0.85vw,10px)] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>{isCreatingPasscode ? 'Saving...' : 'Add Passcode'}</span>
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-1.5 items-start min-w-0">
            <div className="xl:col-span-7 bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs min-w-0">
              <div className="px-2 sm:px-2.5 py-1.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 min-w-0">
                <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">
                  Saved Admin Passcodes ({passcodesList.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void loadAdminPasscodes()}
                  disabled={isLoadingPasscodes}
                  className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[9px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCw className={`w-2.5 h-2.5 ${isLoadingPasscodes ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {isLoadingPasscodes && passcodesList.length === 0 ? (
                <div className="p-3 text-center text-[10px] text-slate-500">Loading saved passcodes...</div>
              ) : passcodesList.length === 0 ? (
                <div className="p-3 text-center text-[10px] text-slate-500">
                  No passcodes saved yet. Use the form above to add one.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {passcodesList.map((item) => {
                    const toggling = togglingPasscodeId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="px-2 sm:px-2.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 hover:bg-slate-50 min-w-0"
                      >
                        <div className="min-w-0 leading-tight flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900 truncate">{item.label}</span>
                            <span
                              className={`px-1 py-0.2 rounded-full text-[8px] font-bold ${
                                item.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {item.isActive ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <div className="text-[8.5px] text-slate-500 tabular-nums truncate">
                            Created: {new Date(item.createdAt).toLocaleDateString()} · Last: {item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleDateString() : 'Never'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={toggling}
                            onClick={() => void handleTogglePasscode(item)}
                            className={`px-2 py-0.5 min-h-[22px] rounded border text-[9px] font-bold cursor-pointer disabled:opacity-50 ${
                              item.isActive
                                ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                                : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {toggling ? '...' : item.isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletePasscodeTarget(item)}
                            className="px-2 py-0.5 min-h-[22px] rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[9px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="xl:col-span-5 bg-white rounded-lg border border-slate-200 p-1.5 sm:p-2 shadow-xs space-y-1.5 min-w-0">
              <h3 className="text-[clamp(9.5px,0.9vw,10.5px)] font-bold text-slate-900 truncate">Cloudflare Worker Bundles</h3>
              <div className="space-y-1.5 min-w-0">
                <div className="p-1.5 rounded bg-slate-50 border border-slate-200 space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900 truncate">Private Account Worker</span>
                    <span className="text-[8.5px] font-mono text-slate-500 shrink-0">account-worker.js</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyWorkerCode('account')}
                      disabled={Boolean(workerCodeBusy)}
                      className="flex-1 min-h-[24px] px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWorkerTarget === 'account' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{workerCodeBusy === 'copy:account' ? 'Copying...' : copiedWorkerTarget === 'account' ? 'Copied!' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorkerCode('account')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[24px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-2.5 h-2.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>

                <div className="p-1.5 rounded bg-slate-50 border border-slate-200 space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-[clamp(9px,0.85vw,10px)] font-bold text-slate-900 truncate">Public Marketplace Worker</span>
                    <span className="text-[8.5px] font-mono text-slate-500 shrink-0">worker.js</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyWorkerCode('public')}
                      disabled={Boolean(workerCodeBusy)}
                      className="flex-1 min-h-[24px] px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedWorkerTarget === 'public' ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{workerCodeBusy === 'copy:public' ? 'Copying...' : copiedWorkerTarget === 'public' ? 'Copied!' : 'Copy Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWorkerCode('public')}
                      disabled={Boolean(workerCodeBusy)}
                      className="min-h-[24px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-800 text-[9px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download className="w-2.5 h-2.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
        </section>
      </div>

      {/* User KYC Review, Verification Badge, Suspension & Permissions Modal */}
      {reviewingUser && (() => {
        const isTargetAdmin = reviewingUser.role === 'admin' || reviewingUser.email?.toLowerCase().trim() === ADMIN_EMAIL;
        const busy = isUpdatingUserId === reviewingUser.id;

        return (
          <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
            <div className="bg-white rounded-xl max-w-2xl w-full shadow-2xl border border-slate-200 my-auto max-h-[82dvh] overflow-y-auto">
              {/* Header */}
              <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-bold text-xs text-white overflow-hidden shrink-0 border border-white/20">
                    <ProtectedKycImage
                      src={reviewingUser.avatarUrl}
                      alt={reviewingUser.name}
                      className="w-full h-full object-cover"
                      fallback={<span>{(reviewingUser.businessName || reviewingUser.name || 'U').charAt(0).toUpperCase()}</span>}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-xs sm:text-sm font-bold truncate">
                        {reviewingUser.businessName || reviewingUser.name}
                      </h3>
                      {reviewingUser.isVerified && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold">
                          <BadgeCheck className="w-3 h-3" /> Verified Badge
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-slate-300 truncate">{reviewingUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewingUser(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-3 max-h-[82vh] overflow-y-auto">
                {/* Account Details & National ID Side-by-Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-[11px]">
                    <h4 className="font-black text-slate-900 uppercase tracking-wider text-[10px]">
                      Registered Profile Details
                    </h4>
                    <div className="grid grid-cols-2 gap-y-1 gap-x-2">
                      <span className="text-slate-500">Account Type:</span>
                      <span className="font-bold text-slate-900 capitalize">{reviewingUser.accountType || 'regular'}</span>

                      {reviewingUser.accountType === 'business' && (
                        <>
                          <span className="text-slate-500">Business Name:</span>
                          <span className="font-bold text-slate-900">{reviewingUser.businessName || reviewingUser.name}</span>
                        </>
                      )}

                      <span className="text-slate-500">Owner / Legal Name:</span>
                      <span className="font-bold text-slate-900">{reviewingUser.ownerFullName || reviewingUser.name}</span>

                      <span className="text-slate-500">Phone:</span>
                      <span className="font-bold text-slate-900">{reviewingUser.phone || '—'}</span>

                      <span className="text-slate-500">WhatsApp:</span>
                      <span className="font-bold text-slate-900">{reviewingUser.whatsapp || '—'}</span>

                      <span className="text-slate-500">Region &amp; District:</span>
                      <span className="font-bold text-slate-900">
                        {reviewingUser.region ? `${reviewingUser.region} • ` : ''}{reviewingUser.district || '—'}
                      </span>

                      {reviewingUser.nationalIdNumber && (
                        <>
                          <span className="text-slate-500">National ID / NIN:</span>
                          <span className="font-mono font-bold text-slate-900">{reviewingUser.nationalIdNumber}</span>
                        </>
                      )}

                      <span className="text-slate-500">KYC Status:</span>
                      <span className="font-bold uppercase text-slate-900">{reviewingUser.verificationStatus || 'unsubmitted'}</span>

                      <span className="text-slate-500">Account Status:</span>
                      <span className={`font-bold uppercase ${reviewingUser.accountStatus === 'banned' || reviewingUser.accountStatus === 'suspended' ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {reviewingUser.accountStatus || (reviewingUser.onboardingCompleted ? 'active' : 'pending_onboarding')}
                      </span>

                      <span className="text-slate-500">Appeal Status:</span>
                      <span className="font-bold uppercase text-indigo-800">
                        {reviewingUser.appealStatus || 'none'} {reviewingUser.canAppeal === false ? '(Closed)' : '(Allowed)'}
                      </span>

                      <span className="text-slate-500">ID Re-upload:</span>
                      <span className="font-bold text-slate-800">
                        {reviewingUser.allowDocumentUpdate ? 'Allowed by Admin' : 'Locked'}
                      </span>

                      <span className="text-slate-500">Submitted At:</span>
                      <span className="font-medium text-slate-700">
                        {reviewingUser.documentsSubmittedAt
                          ? new Date(reviewingUser.documentsSubmittedAt).toLocaleString()
                          : 'Optional — not submitted'}
                      </span>
                    </div>
                  </div>

                  {/* Protected National ID Viewer */}
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 uppercase tracking-wider text-[10px] flex items-center gap-1">
                        <FileCheck className="w-3 h-3 text-emerald-700" />
                        <span>Optional National ID (KYC)</span>
                      </h4>
                      <span className="text-[9.5px] font-semibold text-slate-500">Private • Admin Only</span>
                    </div>
                    {reviewingUser.nationalIdUrl ? (
                      <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-slate-300 bg-white">
                        <ProtectedKycImage
                          src={reviewingUser.nationalIdUrl}
                          alt={`National ID for ${reviewingUser.ownerFullName || reviewingUser.name}`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[16/10] w-full rounded-lg border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center p-3 text-center">
                        <ShieldAlert className="w-5 h-5 text-slate-400 mb-1" />
                        <p className="text-[11px] font-bold text-slate-700">No Verification Submitted</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          National ID is optional and only submitted by Business or Regular accounts requesting a Verified Badge.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 1: Account Verification, Badge & ID Re-upload Control */}
                <div className="p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1.5">
                    <h4 className="text-[10.5px] font-black text-slate-900 uppercase tracking-wider">
                      1. Account Verification, Badge &amp; Document Re-upload
                    </h4>
                    <span className="text-[10px] font-bold text-slate-700">
                      Current Badge: {reviewingUser.isVerified ? 'Awarded' : 'Not Awarded'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                      Verification Decision Note (visible to user)
                    </label>
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="e.g. National ID verified for account badge."
                      className="w-full min-h-[30px] bg-white border border-slate-300 rounded-md px-2.5 py-1 text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAdminUserUpdate(
                          reviewingUser,
                          {
                            verificationStatus: 'approved',
                            isVerified: true,
                            allowDocumentUpdate: false,
                            verificationNote: reviewNote.trim() || 'Documents verified by Kumpi Market Admin.'
                          },
                          'ADMIN_APPROVE_VERIFICATION',
                          `Approved verification & awarded badge to ${reviewingUser.email}`,
                          'Verification approved and badge awarded!'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Approve &amp; Award Badge</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAdminUserUpdate(
                          reviewingUser,
                          {
                            verificationStatus: 'rejected',
                            isVerified: false,
                            allowDocumentUpdate: true,
                            verificationNote: reviewNote.trim() || 'Submitted National ID document could not be verified.'
                          },
                          'ADMIN_REJECT_VERIFICATION',
                          `Rejected verification for ${reviewingUser.email}`,
                          'Verification marked as rejected (re-upload enabled).'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>Reject Verification</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAdminUserUpdate(
                          reviewingUser,
                          {
                            isVerified: !reviewingUser.isVerified,
                            verificationNote: reviewNote.trim() || reviewingUser.verificationNote
                          },
                          reviewingUser.isVerified ? 'ADMIN_REVOKE_BADGE' : 'ADMIN_AWARD_BADGE',
                          `${reviewingUser.isVerified ? 'Revoked' : 'Awarded'} verification badge for ${reviewingUser.email}`,
                          reviewingUser.isVerified ? 'Verification badge revoked.' : 'Verification badge awarded!'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 text-slate-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BadgeCheck className="w-3 h-3 text-emerald-600" />
                      <span>{reviewingUser.isVerified ? 'Revoke Badge Only' : 'Award Badge Only'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAdminUserUpdate(
                          reviewingUser,
                          {
                            allowDocumentUpdate: !reviewingUser.allowDocumentUpdate
                          },
                          'ADMIN_TOGGLE_DOC_UPDATE',
                          `${!reviewingUser.allowDocumentUpdate ? 'Enabled' : 'Locked'} ID re-upload for ${reviewingUser.email}`,
                          !reviewingUser.allowDocumentUpdate
                            ? 'Account allowed to update/re-upload National ID.'
                            : 'Account ID upload locked.'
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 text-slate-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3 h-3 text-indigo-600" />
                      <span>{reviewingUser.allowDocumentUpdate ? 'Lock ID Re-upload' : 'Allow ID Re-upload'}</span>
                    </button>
                  </div>
                </div>

                {/* Section 2: Account Ban, Suspension, Appeals & Restoration */}
                {!isTargetAdmin && (
                  <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50/40 space-y-2.5">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <h4 className="text-[10.5px] font-black text-slate-900 uppercase tracking-wider">
                        2. Account Ban, Suspension &amp; Appeal Controls
                      </h4>
                      <span className="text-[10px] font-bold text-slate-700">
                        Status:{' '}
                        <strong className={reviewingUser.accountStatus === 'banned' || reviewingUser.accountStatus === 'suspended' ? 'text-rose-700 uppercase' : 'text-emerald-700 uppercase'}>
                          {reviewingUser.accountStatus || 'active'}
                        </strong>
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={suspensionReasonInput}
                        onChange={(e) => setSuspensionReasonInput(e.target.value)}
                        placeholder="Reason for banning or suspending account (shown to user)..."
                        className="w-full min-h-[30px] bg-white border border-slate-300 rounded-md px-2.5 py-1 text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editCanAppeal}
                            onChange={(e) => {
                              const nextVal = e.target.checked;
                              setEditCanAppeal(nextVal);
                              void handleAdminUserUpdate(
                                reviewingUser,
                                { canAppeal: nextVal },
                                'ADMIN_TOGGLE_APPEAL',
                                `${nextVal ? 'Enabled' : 'Disabled'} appeals for ${reviewingUser.email}`,
                                nextVal ? 'User is now allowed to submit an appeal.' : 'Appeal button disabled for this user.'
                              );
                            }}
                            disabled={busy}
                            className="w-3.5 h-3.5 rounded text-indigo-600"
                          />
                          <span>Allow User to Submit Appeal (shows Appeal button when restricted/banned)</span>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(reviewingUser.accountStatus === 'banned' || reviewingUser.accountStatus === 'suspended') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const restoredStatus =
                                reviewingUser.onboardingCompleted || (reviewingUser.phone && reviewingUser.district)
                                  ? 'active'
                                  : 'pending_onboarding';
                              void handleAdminUserUpdate(
                                reviewingUser,
                                {
                                  accountStatus: restoredStatus,
                                  suspensionReason: '',
                                  canAppeal: true,
                                  appealStatus: reviewingUser.appealStatus === 'pending' ? 'approved' : (reviewingUser.appealStatus || 'none'),
                                  appealDecisionNote: adminDecisionNote.trim() || 'Account restored by administrator.',
                                  permissions: {
                                    canPostAds: true,
                                    canMessage: true,
                                    canPostWanted: true,
                                    canContactSellers: true
                                  }
                                },
                                'ADMIN_RESTORE_ACCOUNT',
                                `Restored account and all permissions for ${reviewingUser.email}`,
                                'Account & all marketplace features restored!'
                              );
                            }}
                            className="px-3 py-1 min-h-[30px] rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>Restore Account &amp; Features</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdminUserUpdate(
                              reviewingUser,
                              {
                                accountStatus: 'banned',
                                suspensionReason: suspensionReasonInput.trim() || 'Banned by platform administrator.',
                                canAppeal: editCanAppeal
                              },
                              'ADMIN_BAN_USER',
                              `Banned account ${reviewingUser.email} (canAppeal=${editCanAppeal})`,
                              reviewingUser.accountStatus === 'banned'
                                ? 'Ban details updated.'
                                : `Account banned${editCanAppeal ? ' (appeals enabled).' : ' (appeals disabled).'}`
                            )
                          }
                          className="px-3 py-1 min-h-[30px] rounded-lg bg-rose-800 hover:bg-rose-900 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" />
                          <span>{reviewingUser.accountStatus === 'banned' ? 'Update Ban Reason' : 'Ban Account (Total Lockout)'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdminUserUpdate(
                              reviewingUser,
                              {
                                accountStatus: 'suspended',
                                suspensionReason: suspensionReasonInput.trim() || 'Suspended by platform administrator.',
                                canAppeal: editCanAppeal
                              },
                              'ADMIN_SUSPEND_USER',
                              `Suspended account ${reviewingUser.email} (canAppeal=${editCanAppeal})`,
                              reviewingUser.accountStatus === 'suspended' ? 'Suspension details updated.' : 'Account suspended.'
                            )
                          }
                          className="px-3 py-1 min-h-[30px] rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" />
                          <span>{reviewingUser.accountStatus === 'suspended' ? 'Update Suspension Reason' : 'Suspend Account'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Appeal Review Box */}
                    {(reviewingUser.appealStatus === 'pending' || Boolean(reviewingUser.appealMessage)) && (
                      <div className="p-2.5 rounded-lg bg-indigo-50/90 border border-indigo-200 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-900">
                            User Appeal Submission ({reviewingUser.appealStatus || 'pending'})
                          </span>
                          {reviewingUser.appealSubmittedAt && (
                            <span className="text-[9.5px] font-semibold text-indigo-700">
                              Submitted: {new Date(reviewingUser.appealSubmittedAt).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-900 bg-white border border-indigo-200 rounded-md p-2 whitespace-pre-wrap leading-relaxed">
                          {reviewingUser.appealMessage || 'No appeal message attached.'}
                        </p>
                        <input
                          type="text"
                          value={adminDecisionNote}
                          onChange={(e) => setAdminDecisionNote(e.target.value)}
                          placeholder="Decision note for user (optional)..."
                          className="w-full min-h-[30px] bg-white border border-indigo-200 rounded-md px-2.5 py-1 text-[11px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const restoredStatus =
                                reviewingUser.onboardingCompleted || (reviewingUser.phone && reviewingUser.district)
                                  ? 'active'
                                  : 'pending_onboarding';
                              void handleAdminUserUpdate(
                                reviewingUser,
                                {
                                  accountStatus: restoredStatus,
                                  suspensionReason: '',
                                  appealStatus: 'approved',
                                  appealDecisionNote: adminDecisionNote.trim() || 'Appeal approved and full account access restored.',
                                  canAppeal: true,
                                  permissions: {
                                    canPostAds: true,
                                    canMessage: true,
                                    canPostWanted: true,
                                    canContactSellers: true
                                  }
                                },
                                'ADMIN_APPROVE_APPEAL',
                                `Approved appeal & restored account for ${reviewingUser.email}`,
                                'Appeal approved! User account & features restored in real time.'
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve Appeal &amp; Restore Account</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAdminUserUpdate(
                                reviewingUser,
                                {
                                  appealStatus: 'rejected',
                                  canAppeal: true,
                                  appealDecisionNote: adminDecisionNote.trim() || 'Appeal rejected. You may submit an updated appeal if needed.'
                                },
                                'ADMIN_REJECT_APPEAL',
                                `Rejected appeal (re-appeal allowed) for ${reviewingUser.email}`,
                                'Appeal rejected (user can submit a new appeal).'
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject (Allow Re-appeal)</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAdminUserUpdate(
                                reviewingUser,
                                {
                                  appealStatus: 'rejected',
                                  canAppeal: false,
                                  appealDecisionNote: adminDecisionNote.trim() || 'Appeal permanently denied. Appeals closed.'
                                },
                                'ADMIN_CLOSE_APPEAL',
                                `Rejected appeal & closed future appeals for ${reviewingUser.email}`,
                                'Appeal rejected and future appeals closed.'
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Reject &amp; Close Appeals</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Section 3: Account Type & Marketplace Permissions */}
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <h4 className="text-[10.5px] font-black text-slate-900 uppercase tracking-wider">
                    3. Account Type &amp; Feature Permissions
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-700">
                        Account Type (Business or Regular)
                      </label>
                      <select
                        value={editAccountType}
                        onChange={(e) => setEditAccountType(e.target.value as 'regular' | 'business')}
                        className="w-full min-h-[32px] bg-white border border-slate-300 rounded-md px-2 py-1 text-[11px] font-bold text-slate-900"
                      >
                        <option value="regular">Regular Account</option>
                        <option value="business">Business Account</option>
                      </select>
                      {isTargetAdmin && (
                        <span className="inline-block px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase">
                          Platform Administrator
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col justify-center gap-1">
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canPostAds}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canPostAds: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded text-emerald-600"
                        />
                        <span>Allow Posting &amp; Boosting Ads</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canMessage}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canMessage: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded text-emerald-600"
                        />
                        <span>Allow Direct Chat</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canPostWanted}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canPostWanted: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded text-emerald-600"
                        />
                        <span>Allow Wanted Leads</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canContactSellers}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canContactSellers: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded text-emerald-600"
                        />
                        <span>Allow Call / WhatsApp Sellers</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-1.5">
                    {(!editPermissions.canPostAds ||
                      !editPermissions.canMessage ||
                      !editPermissions.canPostWanted ||
                      !editPermissions.canContactSellers) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const allAllowed = {
                            canPostAds: true,
                            canMessage: true,
                            canPostWanted: true,
                            canContactSellers: true
                          };
                          setEditPermissions(allAllowed);
                          setSuspensionReasonInput('');
                          void handleAdminUserUpdate(
                            reviewingUser,
                            {
                              permissions: allAllowed,
                              ...(reviewingUser.accountStatus !== 'banned' && reviewingUser.accountStatus !== 'suspended'
                                ? { suspensionReason: '' }
                                : {}),
                              appealStatus: reviewingUser.appealStatus === 'pending' ? 'approved' : reviewingUser.appealStatus,
                              appealDecisionNote: adminDecisionNote.trim() || 'All marketplace features restored.'
                            },
                            'ADMIN_RESTORE_FEATURES',
                            `Restored all feature permissions for ${reviewingUser.email}`,
                            'All feature permissions restored in real time!'
                          );
                        }}
                        className="px-3 py-1 min-h-[28px] rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3" />
                        <span>Restore All Features</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const hasFeatureRestrictions =
                          !editPermissions.canPostAds ||
                          !editPermissions.canMessage ||
                          !editPermissions.canPostWanted ||
                          !editPermissions.canContactSellers;
                        const trimmedReason = suspensionReasonInput.trim();
                        const isAccountActive =
                          reviewingUser.accountStatus !== 'banned' && reviewingUser.accountStatus !== 'suspended';
                        void handleAdminUserUpdate(
                          reviewingUser,
                          {
                            accountType: editAccountType,
                            permissions: editPermissions,
                            ...(hasFeatureRestrictions && trimmedReason
                              ? { suspensionReason: trimmedReason, canAppeal: editCanAppeal }
                              : !hasFeatureRestrictions && isAccountActive
                              ? { suspensionReason: '' }
                              : {}),
                          },
                          'ADMIN_UPDATE_PERMISSIONS',
                          `Updated accountType (${editAccountType}) & permissions for ${reviewingUser.email}`,
                          'Account settings & permissions saved in real time!'
                        );
                      }}
                      className="px-3 py-1 min-h-[28px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3 h-3 text-emerald-400" />
                      <span>{busy ? 'Saving...' : 'Save Account Settings'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* In-App Confirmation Modal (Does not use window.confirm which is blocked in iframes) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-2.5 text-rose-600 mb-2">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600" />
              </div>
              <div>
                <h3 className="text-xs font-black text-slate-900">Confirm Permanent Deletion</h3>
                <p className="text-[10.5px] text-slate-500 font-medium">Listing &amp; Media Removal</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed mb-3">
              Are you sure you want to permanently delete <strong className="text-slate-900">"{deleteTarget.title}"</strong> (ID: <code className="text-[9.5px] bg-slate-100 px-1 py-0.5 rounded text-rose-700 font-mono">{deleteTarget.id}</code>)?
              <br /><br />
              This will immediately remove the listing and its images and cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(isDeletingId)}
                className="px-3 py-1.5 min-h-[30px] rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-[11px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeDeleteListing(deleteTarget.id, deleteTarget.title)}
                disabled={Boolean(isDeletingId)}
                className="px-3 py-1.5 min-h-[30px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isDeletingId === deleteTarget.id ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3 h-3" />
                    <span>Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Confirmation Modal for Passcode Deletion */}
      {deletePasscodeTarget && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-2.5 text-rose-600 mb-2">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600" />
              </div>
              <div>
                <h3 className="text-xs font-black text-slate-900">Delete Admin Passcode</h3>
                <p className="text-[10.5px] text-slate-500 font-medium">Admin Console Security</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed mb-3">
              Are you sure you want to permanently delete passcode <strong className="text-slate-900">"{deletePasscodeTarget.label}"</strong>?
              {passcodesList.length <= 1 && !envPasscodeConfigured && (
                <>
                  <br /><br />
                  This is your last saved passcode. Deleting it will lock the Admin Console and require creating a new initial passcode on next visit.
                </>
              )}
            </p>
            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletePasscodeTarget(null)}
                disabled={Boolean(isDeletingPasscodeId)}
                className="px-3 py-1.5 min-h-[30px] rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-[11px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeletePasscode()}
                disabled={Boolean(isDeletingPasscodeId)}
                className="px-3 py-1.5 min-h-[30px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isDeletingPasscodeId ? 'Deleting...' : 'Delete Passcode'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
