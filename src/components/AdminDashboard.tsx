import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { AdminStats, Advertisement, ListingReport, PaymentTransaction, AuditLog, Category, User, PrivacyRequest, AdminPasscodeInfo } from '../types';
import { api } from '../lib/api';
import { normalizePackagesMap } from '../lib/packages';
import { ProtectedKycImage } from './ProtectedKycImage';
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
  ArrowUpRight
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

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'moderation' | 'banners' | 'pricing' | 'categories' | 'payments' | 'privacy' | 'audit' | 'security'>('overview');

  // Boosted Promotional Banner Admin State
  const [bannerFilter, setBannerFilter] = useState<'all' | 'active' | 'paused' | 'expired'>('all');
  const [bannerSearch, setBannerSearch] = useState('');
  const [manualBoostListingId, setManualBoostListingId] = useState('');
  const [manualBoostDays, setManualBoostDays] = useState<number>(settings?.boostBannerDurationDays ?? 14);
  const [isManagingBannerId, setIsManagingBannerId] = useState<string | null>(null);
  const [isBoostingManual, setIsBoostingManual] = useState(false);

  // Accounts & KYC Management State
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'suspended' | 'business' | 'regular'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [reviewingUser, setReviewingUser] = useState<User | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [suspensionReasonInput, setSuspensionReasonInput] = useState('');
  const [editRole, setEditRole] = useState<'buyer' | 'seller' | 'admin'>('seller');
  const [editAccountType, setEditAccountType] = useState<'regular' | 'business'>('regular');
  const [editPermissions, setEditPermissions] = useState({
    canPostAds: true,
    canMessage: true,
    canPostWanted: true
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
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    if (isPanelUnlocked) {
      void loadAdminData();
      void loadAdminPasscodes();
    }
  }, [isPanelUnlocked, currentUser?.id, refreshDataCounter]);

  const openUserReview = (u: User) => {
    setReviewingUser(u);
    setReviewNote(u.verificationNote || '');
    setSuspensionReasonInput(u.suspensionReason || '');
    setEditRole(u.role === 'guest' ? 'buyer' : u.role);
    setEditAccountType(u.accountType === 'business' ? 'business' : 'regular');
    setEditPermissions({
      canPostAds: u.permissions?.canPostAds !== false,
      canMessage: u.permissions?.canMessage !== false,
      canPostWanted: u.permissions?.canPostWanted !== false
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
      accountStatus?: 'active' | 'suspended' | 'pending_onboarding';
      suspensionReason?: string;
      role?: 'buyer' | 'seller' | 'admin';
      permissions?: { canPostAds?: boolean; canMessage?: boolean; canPostWanted?: boolean };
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
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      if (reviewingUser?.id === updated.id) {
        setReviewingUser(updated);
        setReviewNote(updated.verificationNote || '');
        setSuspensionReasonInput(updated.suspensionReason || '');
        setEditRole(updated.role === 'guest' ? 'buyer' : updated.role);
        setEditAccountType(updated.accountType === 'business' ? 'business' : 'regular');
        setEditPermissions({
          canPostAds: updated.permissions?.canPostAds !== false,
          canMessage: updated.permissions?.canMessage !== false,
          canPostWanted: updated.permissions?.canPostWanted !== false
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

  if (passcodeStatusLoading) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 shadow-xs text-center space-y-3">
        <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5 animate-pulse" />
        </div>
        <h2 className="text-base font-bold text-slate-900">Verifying Admin Console Security</h2>
        <p className="text-xs text-slate-500">Checking server-enforced passcode lock status...</p>
      </div>
    );
  }

  if (!isPanelUnlocked) {
    return (
      <div className="max-w-md mx-auto my-10 sm:my-16 px-3">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-900 text-white p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              {hasPasscode ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-base font-bold text-white">
                {hasPasscode ? 'Admin Console Locked' : 'Create Initial Admin Passcode'}
              </h1>
              <p className="text-[11px] text-slate-300">
                {hasPasscode
                  ? 'Enter an active admin passcode to unlock platform controls.'
                  : 'Protect your Admin Console with a server-verified passcode. You can add unlimited passcodes later.'}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <span className="text-slate-500 font-medium">Signed-in Admin</span>
              <span className="font-mono font-bold text-slate-800 truncate max-w-[220px]">{currentUser?.email}</span>
            </div>

            {unlockError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p>{unlockError}</p>
                </div>
              </div>
            )}

            {hasPasscode ? (
              <form onSubmit={handleUnlockSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Admin Passcode</label>
                  <div className="relative">
                    <input
                      type={showPasscodeText ? 'text' : 'password'}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      autoComplete="off"
                      autoFocus
                      placeholder="Enter any active admin passcode"
                      className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl pl-3 pr-10 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscodeText((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label={showPasscodeText ? 'Hide passcode' : 'Show passcode'}
                    >
                      {showPasscodeText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Unlock className="w-4 h-4 text-emerald-400" />
                  <span>{isUnlocking ? 'Verifying...' : 'Unlock Admin Console'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void checkAdminPasscodeGate()}
                  disabled={isUnlocking}
                  className="w-full min-h-[36px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-semibold cursor-pointer"
                >
                  Refresh Lock Status
                </button>
              </form>
            ) : (
              <form onSubmit={handleInitialSetupSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Passcode Label</label>
                  <input
                    type="text"
                    value={setupLabel}
                    onChange={(e) => setSetupLabel(e.target.value)}
                    maxLength={60}
                    placeholder="e.g. Primary Admin Passcode"
                    className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">New Passcode (min 4 chars)</label>
                  <div className="relative">
                    <input
                      type={showPasscodeText ? 'text' : 'password'}
                      value={setupPasscode}
                      onChange={(e) => setSetupPasscode(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Enter new passcode"
                      className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-3 pr-10 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscodeText((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPasscodeText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Passcode</label>
                  <input
                    type={showPasscodeText ? 'text' : 'password'}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter passcode"
                    className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="w-full min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isUnlocking ? 'Saving...' : 'Create Passcode & Unlock Console'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 sm:space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-black shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white">Kumpi Market Uganda - Admin Console</h1>
            <p className="text-[11px] text-slate-400">
              Moderation, dynamic fee configurations, financial ledger, passcodes, and audit logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={openSupportContact}
            className="text-[11px] px-3 py-1.5 min-h-[34px] rounded bg-slate-800 text-emerald-400 font-mono flex items-center gap-1.5 border border-slate-700 hover:border-emerald-500 transition-colors cursor-pointer"
            title="Click to copy email & open options"
          >
            <Mail className="w-3 h-3 text-emerald-400" />
            <span>support@kumpimarketuganda.com</span>
          </button>
          <span className="text-[11px] px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-mono">
            {settings?.sandboxMode ? 'MoMo Sandbox' : 'Live Production'}
          </span>
          <button
            type="button"
            onClick={handleLockAdminPanel}
            className="text-[11px] px-3 py-1.5 min-h-[34px] rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold flex items-center gap-1.5 border border-amber-400/30 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Panel</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Total Revenue</span>
          <span className="text-base sm:text-lg font-black text-emerald-700 tabular-nums mt-0.5 block">
            UGX {stats?.totalRevenueUgx.toLocaleString() || '0'}
          </span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Active Listings</span>
          <span className="text-base sm:text-lg font-black text-slate-900 tabular-nums mt-0.5 block">
            {stats?.activeListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Paid Listings</span>
          <span className="text-base sm:text-lg font-black text-slate-900 tabular-nums mt-0.5 block">
            {stats?.paidListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Pending Review</span>
          <span className="text-base sm:text-lg font-black text-amber-600 tabular-nums mt-0.5 block">
            {stats?.pendingReviewCount || 0}
          </span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Reports Queue</span>
          <span className="text-base sm:text-lg font-black text-rose-600 tabular-nums mt-0.5 block">
            {stats?.reportedListingsCount || 0}
          </span>
        </div>
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Wanted Leads</span>
          <span className="text-base sm:text-lg font-black text-blue-600 tabular-nums mt-0.5 block">
            {stats?.totalWantedCount || 0}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'overview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Analytics &amp; Logs
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'users' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Accounts &amp; KYC</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
            activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
          }`}>
            {users.length}
          </span>
          {users.filter((u) => u.verificationStatus === 'pending').length > 0 && (
            <span className="px-1.5 py-0.2 bg-amber-400 text-slate-950 rounded-full text-[9px] font-black">
              {users.filter((u) => u.verificationStatus === 'pending').length} pending
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('moderation')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
            activeTab === 'moderation' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <span>Moderation</span>
          <span className="px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded-full text-[9px]">
            {listings.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('banners')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'banners' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Flame className={`w-3.5 h-3.5 ${activeTab === 'banners' ? 'text-amber-400 fill-amber-400' : 'text-amber-600'}`} />
          <span>Boosted Banners</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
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
          onClick={() => setActiveTab('pricing')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
            activeTab === 'pricing' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Pricing &amp; Settings</span>
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
            activeTab === 'categories' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Categories ({categories.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
            activeTab === 'payments' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Ledger ({payments.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('privacy')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'privacy' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Privacy &amp; Deletion</span>
          {privacyRequests.filter((r) => r.status === 'pending').length > 0 && (
            <span className="px-1.5 py-0.2 bg-rose-500 text-white rounded-full text-[9px] font-black">
              {privacyRequests.filter((r) => r.status === 'pending').length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
            activeTab === 'audit' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Audit Logs</span>
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`px-3.5 py-2 min-h-[40px] text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'security' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Panel Passcodes</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
            activeTab === 'security' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-800'
          }`}>
            {passcodesList.length}
          </span>
        </button>
      </div>

      {/* TAB 1B: REGISTERED ACCOUNTS, KYC VERIFICATION, BADGES & PERMISSIONS */}
      {activeTab === 'users' && (() => {
        const q = userSearch.trim().toLowerCase();
        const filteredUsers = users.filter((u) => {
          if (userFilter === 'pending' && u.verificationStatus !== 'pending') return false;
          if (userFilter === 'approved' && u.verificationStatus !== 'approved') return false;
          if (userFilter === 'rejected' && u.verificationStatus !== 'rejected') return false;
          if (userFilter === 'suspended' && u.accountStatus !== 'suspended') return false;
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
        const suspendedCount = users.filter((u) => u.accountStatus === 'suspended').length;

        return (
          <div className="space-y-4">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registered Accounts</span>
                <span className="text-lg font-black text-slate-900 tabular-nums">{users.length}</span>
              </div>
              <div className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-200 shadow-2xs">
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Pending KYC Review</span>
                <span className="text-lg font-black text-amber-900 tabular-nums">{pendingCount}</span>
              </div>
              <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 shadow-2xs">
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Verified Businesses</span>
                <span className="text-lg font-black text-emerald-900 tabular-nums">{verifiedBusinessesCount}</span>
              </div>
              <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 shadow-2xs">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">Suspended Accounts</span>
                <span className="text-lg font-black text-rose-900 tabular-nums">{suspendedCount}</span>
              </div>
            </div>

            {/* Search & Filter Controls */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search by name, business, email, phone, or district..."
                    className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Showing {filteredUsers.length} of {users.length} accounts
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: 'All Accounts' },
                  { id: 'pending', label: `Pending Review (${pendingCount})` },
                  { id: 'approved', label: 'Verified / Approved' },
                  { id: 'rejected', label: 'Rejected KYC' },
                  { id: 'business', label: 'Business Accounts' },
                  { id: 'regular', label: 'Regular Accounts' },
                  { id: 'suspended', label: `Suspended (${suspendedCount})` }
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      userFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Registered Accounts Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[820px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Account &amp; Owner</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Contact &amp; District</th>
                      <th className="p-3">Verification &amp; Badge</th>
                      <th className="p-3">Status &amp; Permissions</th>
                      <th className="p-3 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500">
                          No registered accounts match your current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const isTargetAdmin = u.role === 'admin' || u.email?.toLowerCase().trim() === ADMIN_EMAIL;
                        return (
                          <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold overflow-hidden shrink-0">
                                  <ProtectedKycImage
                                    src={u.avatarUrl}
                                    alt={u.name}
                                    className="w-full h-full object-cover"
                                    fallback={<span>{(u.businessName || u.name || 'U').charAt(0).toUpperCase()}</span>}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-slate-900 truncate max-w-[180px]">
                                      {u.businessName || u.name}
                                    </span>
                                    {u.isVerified && (
                                      <span title="Verified Badge Active" className="inline-flex shrink-0">
                                        <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                                      </span>
                                    )}
                                    {isTargetAdmin && (
                                      <span className="text-[9px] font-black uppercase bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded">
                                        Admin
                                      </span>
                                    )}
                                  </div>
                                  {u.accountType === 'business' && u.ownerFullName && (
                                    <p className="text-[10px] text-slate-600 truncate">Owner: {u.ownerFullName}</p>
                                  )}
                                  <p className="text-[10px] text-slate-500 truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                u.accountType === 'business'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}>
                                {u.accountType === 'business' ? <Building2 className="w-3 h-3" /> : <UserIcon className="w-3 h-3" />}
                                {u.accountType === 'business' ? 'Business' : 'Regular'}
                              </span>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <p className="font-semibold text-slate-800">{u.phone || '—'}</p>
                              <p className="text-[10px] text-slate-500">
                                {u.region ? `${u.region} • ` : ''}{u.district || 'Not set'}
                              </p>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                  u.verificationStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                                  u.verificationStatus === 'pending' ? 'bg-amber-100 text-amber-800' :
                                  u.verificationStatus === 'rejected' ? 'bg-rose-100 text-rose-800' :
                                  'bg-slate-100 text-slate-600'
                                }`}>
                                  KYC: {u.verificationStatus || 'unsubmitted'}
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  {u.nationalIdUrl ? 'ID Submitted' : 'Optional (Not sent)'} · {u.isVerified ? 'Badge Awarded' : 'No Badge'}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                  u.accountStatus === 'suspended' ? 'bg-rose-600 text-white' :
                                  u.accountStatus === 'pending_onboarding' ? 'bg-amber-100 text-amber-800' :
                                  'bg-emerald-100 text-emerald-800'
                                }`}>
                                  {u.accountStatus === 'suspended'
                                    ? 'Suspended'
                                    : u.onboardingCompleted
                                      ? 'Active'
                                      : 'Pending Profile'}
                                </span>
                                {u.deletionRequestedAt && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 text-[9px] font-bold">
                                    Deletion Requested
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-500">
                                  Role: <strong className="capitalize text-slate-700">{u.role}</strong>
                                  {u.permissions?.canPostAds === false ? ' · No Ads' : ''}
                                  {u.permissions?.canMessage === false ? ' · No Chat' : ''}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openUserReview(u)}
                                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Review KYC &amp; Access</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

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
        <div className="space-y-4">
          {/* Dedicated Admin Manual Deletion Tool */}
          <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-rose-900/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-600/30 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                  <Trash2 className="w-4 h-4 text-rose-400" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-white">
                    Admin Deletion &amp; Auto-Cleanup Tools
                  </h3>
                  <p className="text-[10px] text-rose-200">
                    Purge specific posts or sweep all expired ads
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunAutoPurge}
                disabled={isPurgingExpired}
                className="px-3.5 py-2 min-h-[40px] bg-rose-600/80 hover:bg-rose-600 text-white rounded-xl text-xs font-bold border border-rose-500/50 cursor-pointer shrink-0 transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                title="Automatically purge all expired ads"
              >
                {isPurgingExpired ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Running Sweep...</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="w-3.5 h-3.5 text-rose-200" />
                    <span>Run Auto-Deletion Sweep</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={manualDeleteInput}
                  onChange={(e) => setManualDeleteInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleManualSearch(); }}
                  placeholder="Paste Listing ID (e.g. ad_1793266041358_mxhi) or search title/phone..."
                  className="w-full min-h-[42px] bg-slate-800/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
                />
              </div>
              <button
                type="button"
                onClick={handleManualSearch}
                className="px-4 py-2 min-h-[42px] bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold border border-slate-700 cursor-pointer shrink-0 transition-colors"
              >
                Find Listing
              </button>
            </div>

            {/* Found Listing Preview with 1-Click Delete */}
            {manualFoundListing && (
              <div className="mt-3 p-3 rounded-xl bg-slate-800/90 border border-rose-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-white truncate max-w-xs">{manualFoundListing.title}</span>
                    <span className="text-[9px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-rose-300 border border-rose-800/40">{manualFoundListing.id}</span>
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300">{manualFoundListing.status}</span>
                  </div>
                  <p className="text-[10px] text-slate-300 mt-0.5">
                    Seller: <strong className="text-white">{manualFoundListing.sellerName}</strong> • {manualFoundListing.district} • UGX {manualFoundListing.price?.toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setManualFoundListing(null)}
                    className="px-2.5 py-1 text-[10px] font-bold text-slate-400 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ id: manualFoundListing.id, title: manualFoundListing.title })}
                    disabled={isDeletingId === manualFoundListing.id}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bulk Price Editing by Category Panel */}
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
            <div className="bg-emerald-950 text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    Bulk Price Editor by Category
                  </h3>
                  <p className="text-[10.5px] text-emerald-200/90">
                    Filter by category, select multiple listings, and update prices simultaneously.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-800/80 border border-emerald-700 text-[11px] font-bold text-emerald-100">
                  {selectedListingIds.length} Selected
                </span>
                {selectedListingIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedListingIds([])}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 bg-emerald-50/40 space-y-3">
              {/* Row 1: Category Filter & Quick Select All in Category */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-5">
                  <label className="text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-emerald-700" />
                    <span>1. Filter &amp; Select by Category</span>
                  </label>
                  <select
                    value={bulkCategoryFilter}
                    onChange={(e) => setBulkCategoryFilter(e.target.value)}
                    className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="all">All Categories ({listings.length} listings)</option>
                    {categories.map((cat) => {
                      const count = listings.filter((l) => l.categoryId === cat.id).length;
                      return (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({count} {count === 1 ? 'listing' : 'listings'})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="md:col-span-7 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectOnlyCategory(bulkCategoryFilter)}
                    className="px-3.5 py-2 min-h-[42px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>
                      Select All in {bulkCategoryFilter === 'all' ? 'All Categories' : (categories.find(c => c.id === bulkCategoryFilter)?.name || 'Category')} ({filteredListings.length})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="px-3.5 py-2 min-h-[42px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isAllFilteredSelected ? <CheckSquare className="w-3.5 h-3.5 text-emerald-600" /> : <Square className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{isAllFilteredSelected ? 'Deselect Visible' : 'Toggle Visible'}</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Price Update Mode, Value Input, Live Preview & Apply */}
              <div className="pt-3 border-t border-emerald-200/70 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <label className="text-[11px] font-bold text-slate-700 mb-1 block">
                    2. Price Adjustment Mode
                  </label>
                  <select
                    value={bulkPriceMode}
                    onChange={(e) => setBulkPriceMode(e.target.value as 'fixed' | 'percent' | 'flat')}
                    className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="fixed">Set Fixed Price (UGX)</option>
                    <option value="percent">Adjust by Percentage (+/- %)</option>
                    <option value="flat">Adjust Flat Amount (+/- UGX)</option>
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="text-[11px] font-bold text-slate-700 mb-1 flex items-center justify-between">
                    <span>
                      {bulkPriceMode === 'fixed'
                        ? 'New Fixed Price (UGX)'
                        : bulkPriceMode === 'percent'
                        ? 'Percentage (e.g. 10 or -15)'
                        : 'Flat Change (e.g. 5000 or -5000)'}
                    </span>
                    {bulkPriceMode === 'percent' && <Percent className="w-3 h-3 text-emerald-700" />}
                  </label>
                  <input
                    type="number"
                    value={bulkPriceValue}
                    onChange={(e) => setBulkPriceValue(e.target.value)}
                    placeholder={
                      bulkPriceMode === 'fixed'
                        ? 'e.g. 150000'
                        : bulkPriceMode === 'percent'
                        ? 'e.g. 10 for +10% or -10 for -10%'
                        : 'e.g. 5000 or -5000'
                    }
                    className="w-full min-h-[42px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="md:col-span-4">
                  <button
                    type="button"
                    disabled={isApplyingBulkPrice || selectedListingIds.length === 0 || bulkPriceValue.trim() === ''}
                    onClick={handleExecuteBulkPriceUpdate}
                    className="w-full min-h-[42px] py-2 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                  >
                    <Save className={`w-3.5 h-3.5 ${isApplyingBulkPrice ? 'animate-spin' : 'text-emerald-400'}`} />
                    <span>
                      {isApplyingBulkPrice
                        ? 'Updating Prices...'
                        : `Apply Bulk Price to ${selectedListingIds.length} Listing${selectedListingIds.length === 1 ? '' : 's'}`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Live Sample Preview */}
              {previewItem && previewNewPrice !== null && (
                <div className="p-2.5 rounded-xl bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-slate-700 min-w-0">
                    <span className="font-bold text-emerald-800 shrink-0">Preview:</span>
                    <span className="truncate font-semibold max-w-[200px]">&ldquo;{previewItem.title}&rdquo;</span>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-slate-500 line-through">UGX {previewOriginalPrice.toLocaleString()}</span>
                    <span className="text-slate-400">&rarr;</span>
                    <span className="font-black text-emerald-700">UGX {previewNewPrice.toLocaleString()}</span>
                    <span className="text-[10px] text-slate-500">({selectedListingIds.length} total selected)</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Moderation Queue Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Marketplace Advertisements ({filteredListings.length}{bulkCategoryFilter !== 'all' ? ` of ${listings.length}` : ''})
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                Select checkboxes for bulk pricing, or click pencil to edit individually
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[720px]">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5 w-9 text-center">
                      <input
                        type="checkbox"
                        checked={isAllFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        title="Select or deselect all visible listings"
                        className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </th>
                    <th className="p-2.5">Listing Title</th>
                    <th className="p-2.5">Seller</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">
                      <div className="flex items-center gap-1">
                        <span>Price (UGX)</span>
                        <span className="text-[9px] text-emerald-700 bg-emerald-100/80 px-1.5 py-0.2 rounded font-bold lowercase">editable</span>
                      </div>
                    </th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Package</th>
                    <th className="p-2.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredListings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-500">
                        No advertisements found in the selected category.
                      </td>
                    </tr>
                  ) : (
                    filteredListings.map((ad) => {
                      const isSelected = selectedListingIds.includes(ad.id);
                      return (
                        <tr
                          key={ad.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-emerald-50/70 hover:bg-emerald-100/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectListing(ad.id)}
                              aria-label={`Select ${ad.title}`}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                          </td>
                          <td className="p-2.5 font-bold text-slate-900 max-w-[200px] truncate">{ad.title}</td>
                          <td className="p-2.5 text-slate-600 truncate max-w-[120px]">{ad.sellerName}</td>
                          <td className="p-2.5 text-slate-600 truncate">{ad.categoryName}</td>
                          <td className="p-2.5 tabular-nums whitespace-nowrap">
                            {editingAdPriceId === ad.id ? (
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400 font-bold">UGX</span>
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
                                  className="w-24 bg-white border border-emerald-500 rounded px-1.5 py-0.5 text-xs font-black text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  disabled={isSavingAdPrice}
                                  onClick={() => handleUpdateAdPrice(ad.id)}
                                  className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded text-[10px] font-bold cursor-pointer"
                                  title="Save updated price"
                                >
                                  {isSavingAdPrice ? '...' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSavingAdPrice}
                                  onClick={() => setEditingAdPriceId(null)}
                                  className="p-1 text-slate-400 hover:text-slate-700 text-[10px] cursor-pointer"
                                  title="Cancel"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 group">
                                <span className="font-extrabold text-slate-900">
                                  UGX {ad.price ? Number(ad.price).toLocaleString() : '0'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAdPriceId(ad.id);
                                    setEditingAdPriceVal(Number(ad.price || 0));
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  title="Admin: Edit price of this advertisement"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="p-2.5 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              ad.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                              ad.status === 'pending_moderation' ? 'bg-amber-100 text-amber-800' :
                              ad.status === 'awaiting_payment' ? 'bg-blue-100 text-blue-800' :
                              ad.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {ad.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="p-2.5 capitalize text-slate-700 font-medium whitespace-nowrap">{ad.packageId}</td>
                          <td className="p-2.5 text-right space-x-1 whitespace-nowrap">
                            {ad.status !== 'active' && (
                              <button
                                onClick={() => handleModerate(ad.id, 'approve')}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[10px] cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {ad.status !== 'rejected' && (
                              <button
                                onClick={() => handleModerate(ad.id, 'reject', 'Policy violation')}
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold text-[10px] cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              onClick={() => setDeleteTarget({ id: ad.id, title: ad.title })}
                              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold text-[10px] cursor-pointer"
                              title="Permanently delete listing"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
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

        return (
          <div className="space-y-5">
            {/* Banner KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-200 shadow-2xs">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Live on Banner</span>
                <span className="text-xl font-black text-amber-950 tabular-nums">{activeBannerCount}</span>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Paused by Admin</span>
                <span className="text-xl font-black text-slate-800 tabular-nums">{pausedBannerCount}</span>
              </div>
              <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 shadow-2xs">
                <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">Expired Boosts</span>
                <span className="text-xl font-black text-rose-900 tabular-nums">{expiredBannerCount}</span>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Banner Views</span>
                <span className="text-xl font-black text-slate-900 tabular-nums">{totalBannerViews.toLocaleString()}</span>
              </div>
              <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 shadow-2xs">
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Banner Clicks</span>
                <span className="text-xl font-black text-emerald-900 tabular-nums">{totalBannerClicks.toLocaleString()}</span>
              </div>
            </div>

            {/* Banner Configuration & Manual Boost Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Banner Pricing, Free Toggle & Timing Controls */}
              <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-slate-900">
                        Boost Pricing, Duration &amp; Rotation Timing
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Set Boost to Free or any custom UGX price, plus banner duration &amp; slide speed for both Website and APK.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Free Boost Toggle */}
                <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${freeBoostEnabled ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900">Free Banner Boost (UGX 0)</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${freeBoostEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                        {freeBoostEnabled ? 'FREE ACTIVE' : 'PAID'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      When enabled, sellers can boost any listing onto the homepage banner for free.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isTogglingFreeBoost}
                    onClick={() => handleToggleFreeBoost(!freeBoostEnabled)}
                    className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-black cursor-pointer transition-colors shrink-0 disabled:opacity-50 ${
                      freeBoostEnabled
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isTogglingFreeBoost ? 'Updating...' : freeBoostEnabled ? 'Disable Free Boost' : 'Enable Free Boost'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Boost Price (UGX)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={globalBoostPriceUgx}
                      onChange={(e) => setGlobalBoostPriceUgx(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                      className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-amber-500 focus:bg-white"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {freeBoostEnabled ? 'Overridden by Free Boost toggle (UGX 0)' : 'Set 0 for free or any UGX price'}
                    </span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Boost Stay Duration (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={boostBannerDurationDays}
                      onChange={(e) => setBoostBannerDurationDays(Math.max(1, parseInt(e.target.value || '14', 10) || 14))}
                      className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-amber-500 focus:bg-white"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Default: 14 days per boost</span>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Slide Rotation (Seconds)
                    </label>
                    <input
                      type="number"
                      min="3"
                      max="60"
                      value={boostBannerRotationSeconds}
                      onChange={(e) => setBoostBannerRotationSeconds(Math.max(3, parseInt(e.target.value || '5', 10) || 5))}
                      className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-amber-500 focus:bg-white"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Default: 5 seconds (min 3s)</span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isSavingBannerSettings}
                    onClick={handleSaveBannerSettings}
                    className="px-4 py-2 min-h-[38px] bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Save className={`w-3.5 h-3.5 text-amber-400 ${isSavingBannerSettings ? 'animate-spin' : ''}`} />
                    <span>{isSavingBannerSettings ? 'Saving...' : 'Save Boost Pricing & Timing'}</span>
                  </button>
                </div>
              </div>

              {/* Manual Admin Boost Any Active Listing */}
              <form onSubmit={handleManualAdminBoost} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900">
                      Manually Feature Product on Boosted Banner
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Add any active marketplace listing directly to the homepage rotating banner (admin override).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-8">
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Select Active Listing ({eligibleNonBoosted.length} available)
                    </label>
                    <select
                      value={manualBoostListingId}
                      onChange={(e) => setManualBoostListingId(e.target.value)}
                      className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">-- Choose an active listing to boost --</option>
                      {eligibleNonBoosted.map((ad) => (
                        <option key={ad.id} value={ad.id}>
                          {ad.title} — UGX {Number(ad.price || 0).toLocaleString()} ({ad.sellerName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Days
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={manualBoostDays}
                      onChange={(e) => setManualBoostDays(Math.max(1, parseInt(e.target.value || '14', 10) || 14))}
                      className="w-full min-h-[40px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-black text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isBoostingManual || !manualBoostListingId}
                    className="px-4 py-2 min-h-[38px] bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                  >
                    <Flame className={`w-3.5 h-3.5 ${isBoostingManual ? 'animate-spin' : 'fill-white'}`} />
                    <span>{isBoostingManual ? 'Boosting...' : 'Add to Homepage Banner'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Boosted Banner Advertisements Management List */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Boosted Promotional Banner Queue ({filteredBoosted.length} of {allBoosted.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Only verified paid Boosted ads (or admin-boosted items) rotate on the homepage banner. Expired boosts drop off automatically.
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={bannerSearch}
                      onChange={(e) => setBannerSearch(e.target.value)}
                      placeholder="Search boosted ads..."
                      className="w-full min-h-[36px] bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'all', label: `All Boosted (${allBoosted.length})` },
                    { id: 'active', label: `Live on Banner (${activeBannerCount})` },
                    { id: 'paused', label: `Paused (${pausedBannerCount})` },
                    { id: 'expired', label: `Expired (${expiredBannerCount})` }
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setBannerFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        bannerFilter === f.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[820px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">Seller &amp; Location</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Banner Status</th>
                      <th className="p-3">Engagement</th>
                      <th className="p-3">Boost Expiry</th>
                      <th className="p-3 text-right">Admin Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBoosted.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-500">
                          No boosted banner advertisements match your current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredBoosted.map((ad) => {
                        const expired = isExpiredBoost(ad);
                        const live = isLiveOnBanner(ad);
                        const paused = ad.isBannerActive === false;
                        const busy = isManagingBannerId === ad.id;
                        const imgSrc = ad.images?.[0] || '/assets/images/hero_marketplace_uganda_1792597314940.jpg';

                        return (
                          <tr key={ad.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={imgSrc}
                                  alt={ad.title}
                                  className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-900 truncate max-w-[200px]">{ad.title}</p>
                                  <span className="text-[10px] font-mono text-slate-500 uppercase">
                                    {ad.packageId} • {ad.categoryName}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="p-3">
                              <p className="font-semibold text-slate-800 truncate max-w-[140px]">{ad.sellerName}</p>
                              <p className="text-[10px] text-slate-500">{ad.district}</p>
                            </td>
                            <td className="p-3 font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                              {ad.priceType === 'contact_for_price'
                                ? 'Contact'
                                : `UGX ${Number(ad.price || 0).toLocaleString()}`}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {expired ? (
                                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                                  Expired
                                </span>
                              ) : live ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                                  <Flame className="w-3 h-3 fill-emerald-700" />
                                  Live on Banner
                                </span>
                              ) : paused ? (
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                                  Paused
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                                  {ad.status}
                                </span>
                              )}
                            </td>
                            <td className="p-3 whitespace-nowrap tabular-nums">
                              <div className="text-[11px] font-semibold text-slate-800">
                                {Number(ad.bannerViewCount || 0).toLocaleString()} views
                              </div>
                              <div className="text-[10px] text-emerald-700 font-bold">
                                {Number(ad.bannerClickCount || 0).toLocaleString()} clicks
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <span className={`text-[11px] font-semibold ${expired ? 'text-rose-700' : 'text-slate-700'}`}>
                                {ad.boostExpiresAt
                                  ? new Date(ad.boostExpiresAt).toLocaleDateString()
                                  : ad.expiresAt
                                    ? new Date(ad.expiresAt).toLocaleDateString()
                                    : 'Active'}
                              </span>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() => setSelectedListingId(ad.id)}
                                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                title="Preview listing"
                              >
                                <ArrowUpRight className="w-3 h-3" />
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
                                className={`px-2 py-1 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  ad.isBannerActive === false
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                                }`}
                              >
                                {ad.isBannerActive === false ? (
                                  <>
                                    <Play className="w-3 h-3" />
                                    <span>Activate</span>
                                  </>
                                ) : (
                                  <>
                                    <Pause className="w-3 h-3" />
                                    <span>Deactivate</span>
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
                                className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10px] font-bold cursor-pointer disabled:opacity-50"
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
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 3: PRICING & SETTINGS CONFIGURATION (Admin Publishing & Subscription Controls) */}
      {activeTab === 'pricing' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6 max-w-4xl">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Marketplace Fee Configuration & Policy Settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Administrators configure the exact publishing and renewal fees. Changes immediately govern all Jjuma Pay checkouts and new listings.
            </p>
          </div>

          {/* Admin Toggle: Allow Free Ad Posting */}
          <div
            className={`p-5 rounded-2xl border-2 transition-all shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              freePostingEnabled
                ? 'bg-emerald-50 border-emerald-500'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-black text-slate-900">
                  Allow People to Post Ads for Free (UGX 0)
                </h4>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                    freePostingEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {freePostingEnabled ? 'Free Posting ON' : 'Paid Posting Required'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                When enabled, anyone can publish advertisements completely free with zero Mobile Money payment required. Turn this off anytime to resume collecting the configured package fees below.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={freePostingEnabled}
              disabled={isTogglingFreePosting}
              onClick={() => handleToggleFreePosting(!freePostingEnabled)}
              className={`shrink-0 min-h-[42px] px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                freePostingEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <span
                className={`w-8 h-4.5 rounded-full relative inline-flex items-center transition-colors p-0.5 ${
                  freePostingEnabled ? 'bg-emerald-900/50 justify-end' : 'bg-slate-600 justify-start'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
              </span>
              <span>
                {isTogglingFreePosting
                  ? 'Updating...'
                  : freePostingEnabled
                    ? 'Enabled — Click to Turn Off'
                    : 'Enable Free Posting'}
              </span>
            </button>
          </div>

          {/* Admin Toggle & Quota: Promotional Free Ad Renewal (+30 Days) */}
          <div
            className={`p-4 sm:p-5 rounded-2xl border-2 transition-all shadow-xs space-y-4 ${
              freeRenewalEnabled
                ? 'bg-teal-50 border-teal-500'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-black text-slate-900">
                    Promotional Free Ad Renewal (+30 Days Extension)
                  </h4>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                      freeRenewalEnabled
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {freeRenewalEnabled ? 'Free Renewal ON' : 'Paid Renewal Required'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                  All ads stay active for 30 days. When running a promotion, enable Free Renewal so users with expired or expiring ads see a <strong>Claim</strong> button to extend their post by 30 more days — limited to the number of products you allow below.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={freeRenewalEnabled}
                disabled={isTogglingFreeRenewal}
                onClick={() => handleToggleFreeRenewal(!freeRenewalEnabled)}
                className={`shrink-0 min-h-[42px] px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                  freeRenewalEnabled
                    ? 'bg-teal-600 hover:bg-teal-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <span
                  className={`w-8 h-4.5 rounded-full relative inline-flex items-center transition-colors p-0.5 ${
                    freeRenewalEnabled ? 'bg-teal-900/50 justify-end' : 'bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
                </span>
                <span>
                  {isTogglingFreeRenewal
                    ? 'Updating...'
                    : freeRenewalEnabled
                      ? 'Enabled — Click to Turn Off'
                      : 'Enable Free Renewal'}
                </span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1 flex-1 max-w-xs">
                <label className="text-xs font-bold text-slate-800 block">
                  Max Products Per User Allowed for Free Renewal
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={freeRenewalLimitPerUser}
                    onChange={(e) => setFreeRenewalLimitPerUser(Math.max(1, parseInt(e.target.value || '1', 10) || 1))}
                    className="w-28 min-h-[40px] bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    disabled={isTogglingFreeRenewal}
                    onClick={handleSaveFreeRenewalLimit}
                    className="px-3.5 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    Apply Limit
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Each seller can claim free 30-day renewal for up to this many expired ads during the active promotion.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-3 py-2 min-h-[38px] inline-flex items-center rounded-lg">
                  Claims in current promo: <strong className="text-teal-700 ml-1">{freeRenewalCampaignClaims}</strong>
                </span>
                <button
                  type="button"
                  disabled={isTogglingFreeRenewal}
                  onClick={handleStartNewRenewalPromoRound}
                  className="px-3.5 py-2 min-h-[38px] bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-60"
                  title="Start a fresh promotion round so users can claim up to the limit again"
                >
                  Start New Promo Round
                </button>
              </div>
            </div>
          </div>

          {/* Core Administrator Fee Controls (Publishing & Subscription Fees) */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border-2 border-emerald-500/30 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                  Publishing Fee & Subscription Fee Configuration
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  The admin sets both fees below. Unpaid ads are prevented from publishing until payment is verified.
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
                  <span className="absolute left-3 top-3 text-xs font-bold text-slate-400">UGX</span>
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
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-lg pl-12 pr-3 py-2 text-base font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Charged via Jjuma Pay API when a seller publishes a new ad.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-teal-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Ad Re-subscription / Renewal Fee (UGX)
                  </label>
                  <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-teal-100 text-teal-800">
                    Renewal API
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-3 text-xs font-bold text-slate-400">UGX</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={renewalFeeUgx}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setRenewalFeeUgx(val);
                    }}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-300 rounded-lg pl-12 pr-3 py-2 text-base font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Charged via Jjuma Pay API when an expired ad is renewed for 30 days.
                </p>
              </div>
            </div>
          </div>

          {/* Dynamic Packages Configuration */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Dynamic Listing Packages (Regular &amp; Business Tiers)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Create new packages or edit names, prices, item quantities, durations, and account access (Regular vs Business). Changes sync to Website and Android APK.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                  {Object.entries(editedPackages || {}).filter(([k, p]: [string, any]) => k !== 'renew' && !p?.isRenewal).length} Packages
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddPkgForm((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddPkgForm ? 'Close' : 'Add Package'}</span>
                </button>
              </div>
            </div>

            {showAddPkgForm && (
              <div className="p-4 rounded-xl border-2 border-emerald-300 bg-emerald-50/40 space-y-3">
                <h5 className="text-xs font-black text-slate-900">Create New Listing Package</h5>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Package Name *</label>
                    <input
                      type="text"
                      value={newPkgName}
                      onChange={(e) => setNewPkgName(e.target.value)}
                      placeholder="e.g. Platinum"
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Badge Label</label>
                    <input
                      type="text"
                      value={newPkgBadge}
                      onChange={(e) => setNewPkgBadge(e.target.value)}
                      placeholder="e.g. Platinum"
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Account Access</label>
                    <select
                      value={newPkgScope}
                      onChange={(e) => setNewPkgScope(e.target.value as 'all' | 'regular' | 'business')}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="all">All Accounts (Regular + Business)</option>
                      <option value="business">Business Accounts Only</option>
                      <option value="regular">Regular Accounts Only</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Fee (UGX)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgFee}
                      onChange={(e) => setNewPkgFee(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min="1"
                      value={newPkgDays}
                      onChange={(e) => setNewPkgDays(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Listing Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={newPkgQty}
                      onChange={(e) => setNewPkgQty(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Boost Add-on (UGX)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgBoostPrice}
                      onChange={(e) => setNewPkgBoostPrice(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-amber-800 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Featured Add-on (UGX)</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={newPkgFeaturedPrice}
                      onChange={(e) => setNewPkgFeaturedPrice(e.target.value)}
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-emerald-800 tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Tagline / Description</label>
                  <input
                    type="text"
                    value={newPkgTagline}
                    onChange={(e) => setNewPkgTagline(e.target.value)}
                    placeholder="Short description shown on pricing card"
                    className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 uppercase block mb-1">Features (one per line)</label>
                  <textarea
                    rows={2}
                    value={newPkgFeatures}
                    onChange={(e) => setNewPkgFeatures(e.target.value)}
                    placeholder="Homepage highlight&#10;Priority buyer inquiries"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs resize-none"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCreateCustomPackage}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Add to Packages List
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {editedPackages &&
                Object.entries(editedPackages)
                  .filter(([key, pkg]: [string, any]) => key !== 'renew' && !pkg?.isRenewal)
                  .map(([key, pkg]: [string, any]) => (
                  <div key={key} className={`p-4 rounded-xl border space-y-3 shadow-2xs flex flex-col justify-between ${pkg.isActive === false ? 'border-slate-200 bg-slate-100/80 opacity-75' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">{key}</span>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pkg.isActive !== false}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], isActive: e.target.checked }
                              }))
                            }
                            className="w-3.5 h-3.5 rounded text-emerald-600"
                          />
                          <span>Active</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Name</label>
                          <input
                            type="text"
                            value={pkg.name || ''}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], name: e.target.value }
                              }))
                            }
                            className="w-full min-h-[34px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Account Scope</label>
                          <select
                            value={pkg.allowedAccountTypes || 'all'}
                            onChange={(e) =>
                              setEditedPackages((prev: any) => ({
                                ...prev,
                                [key]: { ...prev[key], allowedAccountTypes: e.target.value }
                              }))
                            }
                            className="w-full min-h-[34px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800"
                          >
                            <option value="all">All Accounts</option>
                            <option value="regular">Regular Only</option>
                            <option value="business">Business Only</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Tagline</label>
                        <input
                          type="text"
                          value={pkg.tagline || ''}
                          onChange={(e) =>
                            setEditedPackages((prev: any) => ({
                              ...prev,
                              [key]: { ...prev[key], tagline: e.target.value }
                            }))
                          }
                          className="w-full min-h-[32px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] text-slate-700"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/70">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Fee (UGX)</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Renewal (UGX)</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-emerald-800 tabular-nums focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Days</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Qty</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-slate-900 tabular-nums focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Boost Add-on (UGX)</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-amber-800 tabular-nums focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Featured Add-on (UGX)</label>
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
                          className="w-full min-h-[36px] bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-black text-emerald-800 tabular-nums focus:ring-2 focus:ring-emerald-500"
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

            {/* Platform Announcement / Hero Notice */}
            <div className="pt-2">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Marketplace Announcement Banner / Notice
              </label>
              <textarea
                value={heroNotice}
                onChange={(e) => setHeroNotice(e.target.value)}
                rows={2}
                placeholder="Notice displayed at the top of the marketplace..."
                className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 focus:bg-white resize-none"
              />
              <p className="text-[11px] text-slate-500 mt-0.5">
                Displayed to all visitors on the marketplace homepage banner.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="px-6 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Save className={`w-4 h-4 ${isSaving ? 'animate-spin' : ''}`} />
              <span>{isSaving ? 'Saving Settings...' : 'Save Pricing & Settings'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: CATEGORY MANAGER */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          {/* Add Category Form */}
          <form onSubmit={handleCreateCategory} className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Add New Marketplace Category</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category Name (e.g. Solar & Renewable Energy)"
                className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
              />
              <input
                type="number"
                value={newCatFee}
                onChange={(e) => setNewCatFee(e.target.value)}
                placeholder="Base Listing Fee (UGX)"
                className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold tabular-nums"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short Description"
                className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
                      {editingCatId === c.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="500"
                            min="0"
                            value={editingCatFee}
                            onChange={(e) => setEditingCatFee(Number(e.target.value))}
                            className="w-24 bg-white border border-emerald-500 rounded px-2 py-1 text-xs font-bold text-slate-900"
                          />
                          <button
                            onClick={() => handleUpdateCategoryFee(c.id)}
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingCatId(null)}
                            className="px-1.5 py-1 text-slate-500 hover:text-slate-700 text-[10px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span>UGX {c.listingFeeUgx.toLocaleString()}</span>
                          <button
                            onClick={() => {
                              setEditingCatId(c.id);
                              setEditingCatFee(c.listingFeeUgx);
                            }}
                            className="inline-flex items-center gap-1 text-[10px] text-emerald-700 hover:text-emerald-800 font-bold bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded cursor-pointer"
                            title="Edit Category Fee"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="p-3.5 text-slate-500">{Array.isArray(c.subcategories) ? c.subcategories.join(', ') : 'None'}</td>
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

      {/* TAB 5B: PRIVACY, DATA & ACCOUNT DELETION REQUESTS */}
      {activeTab === 'privacy' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Privacy Complaints &amp; Account Deletion Requests ({privacyRequests.length})
              </h3>
              <p className="text-xs text-slate-500">
                Review and resolve user deletion requests, data requests, and privacy complaints.
              </p>
            </div>
          </div>

          {privacyRequests.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No privacy or account deletion requests submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {privacyRequests.map((reqItem) => {
                const isBusy = isUpdatingPrivacyId === reqItem.id;
                return (
                  <div key={reqItem.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            reqItem.type === 'deletion'
                              ? 'bg-rose-100 text-rose-800'
                              : reqItem.type === 'complaint'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                          }`}>
                            {reqItem.type.replace('_', ' ')}
                          </span>
                          <span className="font-bold text-slate-900">{reqItem.subject}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            reqItem.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                            reqItem.status === 'rejected' ? 'bg-slate-200 text-slate-700' :
                            reqItem.status === 'in_review' ? 'bg-indigo-100 text-indigo-800' :
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {reqItem.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          From: <strong>{reqItem.name || 'User'}</strong> ({reqItem.email}{reqItem.phone ? ` • ${reqItem.phone}` : ''}) • {new Date(reqItem.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 whitespace-pre-wrap">
                      {reqItem.message}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        value={privacyNotesMap[reqItem.id] !== undefined ? privacyNotesMap[reqItem.id] : (reqItem.adminNotes || '')}
                        onChange={(e) => setPrivacyNotesMap((m) => ({ ...m, [reqItem.id]: e.target.value }))}
                        placeholder="Optional admin resolution note..."
                        className="flex-1 min-h-[36px] px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdatePrivacyRequest(reqItem, 'in_review')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-[11px] cursor-pointer"
                        >
                          In Review
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdatePrivacyRequest(reqItem, 'resolved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[11px] cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdatePrivacyRequest(reqItem, 'rejected')}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-50 text-slate-800 font-bold text-[11px] cursor-pointer"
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

      {/* TAB 7: ADMIN PANEL PASSCODES (UNLIMITED) */}
      {activeTab === 'security' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-emerald-700" />
                  <span>Create New Admin Panel Passcode</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create as many passcodes as you need across your Website &amp; Android APK. Passcodes are salted &amp; PBKDF2-hashed on the server and never stored in plain text.
                </p>
              </div>
              {envPasscodeConfigured && (
                <span className="text-[11px] px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold shrink-0">
                  Master Env Passcode Active
                </span>
              )}
            </div>

            <form onSubmit={handleCreateAdditionalPasscode} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Label / Device Name</label>
                <input
                  type="text"
                  value={newPasscodeLabel}
                  onChange={(e) => setNewPasscodeLabel(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Office Laptop, Backup Phone"
                  className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Passcode (min 4 chars)</label>
                <div className="relative">
                  <input
                    type={showNewPasscodeText ? 'text' : 'password'}
                    value={newPasscodeSecret}
                    onChange={(e) => setNewPasscodeSecret(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Enter passcode"
                    className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl pl-3 pr-9 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPasscodeText((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showNewPasscodeText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Confirm Passcode</label>
                <input
                  type={showNewPasscodeText ? 'text' : 'password'}
                  value={newPasscodeConfirm}
                  onChange={(e) => setNewPasscodeConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Re-enter passcode"
                  className="w-full min-h-[40px] bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <button
                type="submit"
                disabled={isCreatingPasscode}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{isCreatingPasscode ? 'Saving...' : 'Add Passcode'}</span>
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Saved Admin Passcodes ({passcodesList.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Any enabled passcode unlocks the Admin Console on both Website and Android APK.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadAdminPasscodes()}
                disabled={isLoadingPasscodes}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isLoadingPasscodes ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {isLoadingPasscodes && passcodesList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading saved passcodes...</div>
            ) : passcodesList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No passcodes saved yet. Use the form above to add one or more passcodes.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {passcodesList.map((item) => {
                  const toggling = togglingPasscodeId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900">{item.label}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {item.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                          <span>Created: {new Date(item.createdAt).toLocaleString()}</span>
                          <span>
                            Last Used: {item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString() : 'Never used'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={toggling}
                          onClick={() => void handleTogglePasscode(item)}
                          className={`px-3 py-1.5 min-h-[34px] rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                            item.isActive
                              ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {toggling ? 'Updating...' : item.isActive ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePasscodeTarget(item)}
                          className="px-3 py-1.5 min-h-[34px] rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* User KYC Review, Verification Badge, Suspension & Permissions Modal */}
      {reviewingUser && (() => {
        const isTargetAdmin = reviewingUser.role === 'admin' || reviewingUser.email?.toLowerCase().trim() === ADMIN_EMAIL;
        const busy = isUpdatingUserId === reviewingUser.id;

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 my-6 overflow-hidden">
              {/* Header */}
              <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center font-bold text-white overflow-hidden shrink-0 border border-white/20">
                    <ProtectedKycImage
                      src={reviewingUser.avatarUrl}
                      alt={reviewingUser.name}
                      className="w-full h-full object-cover"
                      fallback={<span>{(reviewingUser.businessName || reviewingUser.name || 'U').charAt(0).toUpperCase()}</span>}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-bold truncate">
                        {reviewingUser.businessName || reviewingUser.name}
                      </h3>
                      {reviewingUser.isVerified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          <BadgeCheck className="w-3 h-3" /> Verified Badge
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 truncate">{reviewingUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewingUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
                {/* Account Details & National ID Side-by-Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <h4 className="font-black text-slate-900 uppercase tracking-wider text-[11px]">
                      Registered Profile Details
                    </h4>
                    <div className="grid grid-cols-2 gap-y-1.5 gap-x-2">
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
                      <span className={`font-bold uppercase ${reviewingUser.accountStatus === 'suspended' ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {reviewingUser.accountStatus || (reviewingUser.onboardingCompleted ? 'active' : 'pending_onboarding')}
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
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <FileCheck className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Optional Seller National ID</span>
                      </h4>
                      <span className="text-[10px] font-semibold text-slate-500">Private • Admin Only</span>
                    </div>
                    {reviewingUser.nationalIdUrl ? (
                      <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-300 bg-white">
                        <ProtectedKycImage
                          src={reviewingUser.nationalIdUrl}
                          alt={`National ID for ${reviewingUser.ownerFullName || reviewingUser.name}`}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] w-full rounded-xl border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center p-4 text-center">
                        <ShieldAlert className="w-7 h-7 text-slate-400 mb-1.5" />
                        <p className="text-xs font-bold text-slate-700">No Seller Verification Submitted</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          National ID is optional and only submitted by sellers requesting a Verified Badge.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Section 1: Seller Verification, Badge & ID Re-upload Control */}
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      1. Seller Verification, Badge &amp; Document Re-upload
                    </h4>
                    <span className="text-[11px] font-bold text-slate-700">
                      Current Badge: {reviewingUser.isVerified ? 'Awarded' : 'Not Awarded'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Verification Decision Note (visible to user)
                    </label>
                    <input
                      type="text"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="e.g. National ID verified for seller badge."
                      className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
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
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve Verification &amp; Award Badge</span>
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
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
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
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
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
                            ? 'Seller allowed to update/re-upload National ID.'
                            : 'Seller ID upload locked.'
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-indigo-600" />
                      <span>{reviewingUser.allowDocumentUpdate ? 'Lock ID Re-upload' : 'Allow Seller ID Re-upload'}</span>
                    </button>
                  </div>
                </div>

                {/* Section 2: Account Suspension & Reactivation */}
                {!isTargetAdmin && (
                  <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 space-y-3">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      2. Account Suspension &amp; Security Controls
                    </h4>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Suspension Reason
                      </label>
                      <input
                        type="text"
                        value={suspensionReasonInput}
                        onChange={(e) => setSuspensionReasonInput(e.target.value)}
                        placeholder="Reason for suspending account (e.g. Suspected fraudulent listings)..."
                        className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {reviewingUser.accountStatus === 'suspended' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdminUserUpdate(
                              reviewingUser,
                              {
                                accountStatus: reviewingUser.onboardingCompleted ? 'active' : 'pending_onboarding',
                                suspensionReason: ''
                              },
                              'ADMIN_REACTIVATE_USER',
                              `Reactivated account ${reviewingUser.email}`,
                              'Account reactivated!'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Reactivate Account</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleAdminUserUpdate(
                              reviewingUser,
                              {
                                accountStatus: 'suspended',
                                suspensionReason: suspensionReasonInput.trim() || 'Suspended by platform administrator.'
                              },
                              'ADMIN_SUSPEND_USER',
                              `Suspended account ${reviewingUser.email}`,
                              'Account suspended.'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Suspend Account</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Section 3: Account Type, Role & Marketplace Permissions */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    3. Account Type, Role &amp; Feature Permissions
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Account Type</label>
                      <select
                        value={editAccountType}
                        onChange={(e) => setEditAccountType(e.target.value as 'regular' | 'business')}
                        className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900"
                      >
                        <option value="regular">Regular Account</option>
                        <option value="business">Business Account</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Account Role</label>
                      <select
                        value={editRole}
                        disabled={isTargetAdmin}
                        onChange={(e) => setEditRole(e.target.value as 'buyer' | 'seller' | 'admin')}
                        className="w-full min-h-[38px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 disabled:opacity-60"
                      >
                        <option value="seller">Seller</option>
                        <option value="buyer">Buyer</option>
                        {isTargetAdmin && <option value="admin">Admin</option>}
                      </select>
                    </div>

                    <div className="flex flex-col justify-center gap-2 pt-1">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canPostAds}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canPostAds: e.target.checked }))}
                          className="w-4 h-4 rounded text-emerald-600"
                        />
                        <span>Allow Posting &amp; Managing Ads</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canMessage}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canMessage: e.target.checked }))}
                          className="w-4 h-4 rounded text-emerald-600"
                        />
                        <span>Allow Direct Marketplace Messaging</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editPermissions.canPostWanted}
                          onChange={(e) => setEditPermissions((p) => ({ ...p, canPostWanted: e.target.checked }))}
                          className="w-4 h-4 rounded text-emerald-600"
                        />
                        <span>Allow Posting Buyer Wanted Requests</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAdminUserUpdate(
                          reviewingUser,
                          {
                            accountType: editAccountType,
                            ...(isTargetAdmin ? {} : { role: editRole }),
                            permissions: editPermissions
                          },
                          'ADMIN_UPDATE_PERMISSIONS',
                          `Updated accountType (${editAccountType}), role & permissions for ${reviewingUser.email}`,
                          'Account settings & permissions saved!'
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-emerald-400" />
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Confirm Permanent Deletion</h3>
                <p className="text-[11px] text-slate-500 font-medium">Listing &amp; Media Removal</p>
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed mb-4">
              Are you sure you want to permanently delete <strong className="text-slate-900">"{deleteTarget.title}"</strong> (ID: <code className="text-[10px] bg-slate-100 px-1 py-0.5 rounded text-rose-700 font-mono">{deleteTarget.id}</code>)?
              <br /><br />
              This will immediately remove the listing and its images and cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(isDeletingId)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeDeleteListing(deleteTarget.id, deleteTarget.title)}
                disabled={Boolean(isDeletingId)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isDeletingId === deleteTarget.id ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Delete Admin Passcode</h3>
                <p className="text-[11px] text-slate-500 font-medium">Admin Console Security</p>
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed mb-4">
              Are you sure you want to permanently delete passcode <strong className="text-slate-900">"{deletePasscodeTarget.label}"</strong>?
              {passcodesList.length <= 1 && !envPasscodeConfigured && (
                <>
                  <br /><br />
                  This is your last saved passcode. Deleting it will lock the Admin Console and require creating a new initial passcode on next visit.
                </>
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletePasscodeTarget(null)}
                disabled={Boolean(isDeletingPasscodeId)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeletePasscode()}
                disabled={Boolean(isDeletingPasscodeId)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingPasscodeId ? 'Deleting...' : 'Delete Passcode'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
