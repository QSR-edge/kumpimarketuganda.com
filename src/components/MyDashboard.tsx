import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Advertisement, PaymentTransaction, Conversation } from '../types';
import {
  api,
  buildJjumaReturnUrl,
  clearJjumaRequestId,
  getAlternateImageUrl,
  getOrCreateJjumaRequestId,
  isTerminalPaymentFailure,
  launchJjumaInlineCheckout,
  navigateToJjumaCheckout,
  normalizeImageUrl,
  setActiveCheckoutContext
} from '../lib/api';
import { ProtectedKycImage } from './ProtectedKycImage';
import { AmbassadorDashboard } from './AmbassadorDashboard';
import { UGANDA_REGIONS, ALL_DISTRICTS } from '../data/districts';
import { inferRegionFromDistrict } from '../lib/packages';
import {
  scanAndStandardizeImageFile,
  STANDARD_IMAGE_WIDTH,
  STANDARD_IMAGE_HEIGHT
} from '../lib/imageStandard';
import {
  Eye,
  Phone,
  MessageCircle,
  ArrowLeft,
  Search,
  TrendingUp,
  PlusCircle,
  Pause,
  Play,
  CheckCircle,
  Receipt,
  Clock,
  Send,
  CreditCard,
  X,
  AlertTriangle,
  LogIn,
  RotateCw,
  Trash2,
  ExternalLink,
  ShieldCheck,
  ShoppingBag,
  Lock,
  User as UserIcon,
  IdCard,
  Camera,
  Save,
  BadgeCheck,
  Ban,
  Upload,
  Download,
  Shield,
  FileText,
  Mail,
  Flame,
  Award,
  ChevronLeft,
  ChevronRight,
  Edit3,
  RefreshCw,
  Menu,
  Crown,
  History,
  Wallet
} from 'lucide-react';
import { BoostListingModal } from './BoostListingModal';
import { RestrictionAppealBanner } from './RestrictionAppealBanner';
import { MySubscriptionPanel } from './MySubscriptionPanel';

export const MyDashboard: React.FC = () => {
  const {
    currentUser,
    setCurrentView,
    needsOnboarding,
    updateOwnProfile,
    submitSellerVerification,
    refreshCurrentUser,
    openPrivacySafety,
    setSelectedListingId,
    setIsPostingAd,
    addToast,
    refreshDataCounter,
    triggerDataRefresh,
    openLoginModal,
    openRegisterModal,
    setAuthModalMode,
    setIsAuthModalOpen,
    dashboardTab,
    setDashboardTab,
    settings,
    userSubscription,
    refreshUserSubscription,
    openUploadFlow,
    setEditingListing,
    setReplacingListing
  } = useApp();

  const renewalFeeUgx = settings?.renewalFeeUgx ?? 2000;
  const publishingFeeUgx = settings?.standardListingFeeUgx || settings?.packages?.standard?.feeUgx || 5000;
  const isFreePosting = Boolean(settings?.freePostingEnabled);

  const [listings, setListings] = useState<Advertisement[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const activeTab = dashboardTab || 'overview';
  const setActiveTab = setDashboardTab;
  const [listingsPage, setListingsPage] = useState(1);
  const [receiptsPage, setReceiptsPage] = useState(1);
  const SELLER_PAGE_SIZE = 8;
  const [listingFilter, setListingFilter] = useState<'all' | 'active' | 'pending' | 'expired'>('all');
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [conversationSeenAt, setConversationSeenAt] = useState<Record<string, string>>({});
  const [conversationSearch, setConversationSearch] = useState('');

  const seenStorageKey = currentUser?.id ? `kumpi_conversation_seen_${currentUser.id}` : '';

  useEffect(() => {
    if (!seenStorageKey) {
      setConversationSeenAt({});
      return;
    }
    try {
      const saved = localStorage.getItem(seenStorageKey);
      setConversationSeenAt(saved ? JSON.parse(saved) : {});
    } catch {
      setConversationSeenAt({});
    }
  }, [seenStorageKey]);

  const markConversationSeen = (conversation: Conversation) => {
    if (!seenStorageKey || !currentUser) return;
    const latestIncoming = (conversation.messages || [])
      .filter((message) => message.senderId !== currentUser.id)
      .reduce((latest, message) => {
        const timestamp = Date.parse(message.timestamp) || 0;
        return timestamp > latest ? timestamp : latest;
      }, 0);
    const seenAt = new Date(Math.max(Date.now(), latestIncoming)).toISOString();
    setConversationSeenAt((previous) => {
      const next = { ...previous, [conversation.id]: seenAt };
      try { localStorage.setItem(seenStorageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Messages arriving while a conversation is open are treated as seen.
  useEffect(() => {
    if (activeTab !== 'inquiries' || !selectedConversation || !currentUser) return;
    markConversationSeen(selectedConversation);
  }, [activeTab, selectedConversation?.id, selectedConversation?.messages?.length]);

  // Establish a baseline for existing conversations so old messages are not
  // incorrectly displayed as new the first time the inbox is opened.
  useEffect(() => {
    if (!currentUser || !seenStorageKey || conversations.length === 0) return;
    setConversationSeenAt((previous) => {
      const next = { ...previous };
      let changed = false;
      for (const conversation of conversations) {
        if (next[conversation.id]) continue;
        const latestIncoming = (conversation.messages || [])
          .filter((message) => message.senderId !== currentUser.id)
          .reduce((latest, message) => {
            const timestamp = Date.parse(message.timestamp) || 0;
            return timestamp > latest ? timestamp : latest;
          }, 0);
        next[conversation.id] = new Date(latestIncoming || Date.now()).toISOString();
        changed = true;
      }
      if (changed) {
        try { localStorage.setItem(seenStorageKey, JSON.stringify(next)); } catch {}
      }
      return changed ? next : previous;
    });
  }, [currentUser?.id, seenStorageKey, conversations]);
  const [draggedConversationId, setDraggedConversationId] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === 'inquiries' && selectedConversation) closeDashboardDrawer();
  }, [activeTab, selectedConversation?.id]);

  // Lock the page behind an open conversation on phones. Only the chat message
  // pane should scroll; the dashboard must not move with touch gestures.
  useEffect(() => {
    const lockPage = activeTab === 'inquiries';
    if (!lockPage) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyPosition = document.body.style.position;
    const previousBodyWidth = document.body.style.width;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.position = previousBodyPosition;
      document.body.style.width = previousBodyWidth;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [activeTab, selectedConversation?.id]);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentTransaction | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const closeDashboardDrawer = () => {
    setIsNavDrawerOpen(false);
    if (!(window as any).__kumpiBackIsDismissing) {
      (window as any).__kumpiSkipNextPop = true;
      window.history.back();
    }
  };

  useEffect(() => {
    if (isNavDrawerOpen) {
      window.history.pushState({ kumpiDashboardDrawer: true }, '', window.location.href);
    }
  }, [isNavDrawerOpen]);

  // Keep the phone's system/browser Back gesture inside dashboard navigation.
  // The first dashboard page (Overview) remains the app's exit boundary.
  const dashboardBackStack = React.useRef<Array<{ tab: string; conversationId: string | null }>>([
    { tab: 'overview', conversationId: null }
  ]);
  const skipBackStackRecord = React.useRef(false);
  const currentBackKey = `${activeTab}:${selectedConversation?.id || ''}`;

  useEffect(() => {
    const stack = dashboardBackStack.current;
    const last = stack[stack.length - 1];
    const lastKey = `${last?.tab || 'overview'}:${last?.conversationId || ''}`;
    if (skipBackStackRecord.current) {
      skipBackStackRecord.current = false;
      return;
    }
    if (currentBackKey !== lastKey) {
      stack.push({ tab: activeTab, conversationId: selectedConversation?.id || null });
      window.history.pushState({ kumpiDashboard: true }, '', window.location.href);
    }
  }, [currentBackKey, activeTab, selectedConversation?.id]);

  useEffect(() => {
    const handlePhoneBack = () => {
      const stack = dashboardBackStack.current;
      if (stack.length <= 1) {
        setCurrentView('home');
        return;
      }
      stack.pop();
      const previous = stack[stack.length - 1];
      skipBackStackRecord.current = true;
      setActiveTab((previous?.tab || 'overview') as any);
      setSelectedConversation(
        previous?.conversationId
          ? conversations.find((item) => item.id === previous.conversationId) || null
          : null
      );
      window.history.pushState({ kumpiDashboard: true }, '', window.location.href);
    };
    window.addEventListener('popstate', handlePhoneBack);
    return () => window.removeEventListener('popstate', handlePhoneBack);
  }, [conversations, setActiveTab]);
  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isNavDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDashboardDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNavDrawerOpen]);

  // Pending Payment Verification Modal & PIN Auto-detection State
  const [verifyingPendingAd, setVerifyingPendingAd] = useState<Advertisement | null>(null);
  const [isVerifyingPendingPin, setIsVerifyingPendingPin] = useState(false);
  const [listingToDelete, setListingToDelete] = useState<Advertisement | null>(null);
  const [isDeletingListing, setIsDeletingListing] = useState(false);
  const [repostingListingId, setRepostingListingId] = useState<string | null>(null);

  // Profile Editor State (changeable fields only, without creating a new account)
  const [editAccountType, setEditAccountType] = useState<'regular' | 'business'>(currentUser?.accountType || 'regular');
  const [editName, setEditName] = useState<string>(currentUser?.name || '');
  const [editBusinessName, setEditBusinessName] = useState<string>(currentUser?.businessName || '');
  const [editOwnerFullName, setEditOwnerFullName] = useState<string>(currentUser?.ownerFullName || currentUser?.name || '');
  const [editPhone, setEditPhone] = useState<string>(currentUser?.phone || '');
  const [editWhatsapp, setEditWhatsapp] = useState<string>(currentUser?.whatsapp || '');
  const [editRegion, setEditRegion] = useState<string>(
    currentUser?.region || inferRegionFromDistrict(currentUser?.district || 'Kampala Capital City')
  );
  const [editDistrict, setEditDistrict] = useState<string>(currentUser?.district || 'Kampala Capital City');
  const [editLocationDetails, setEditLocationDetails] = useState<string>(currentUser?.locationDetails || '');
  const [editAvatarPreview, setEditAvatarPreview] = useState<string>(currentUser?.avatarUrl || '');
  const [isProcessingProfilePhoto, setIsProcessingProfilePhoto] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Optional Seller Identity Verification state
  const [kycIdNumber, setKycIdNumber] = useState<string>(currentUser?.nationalIdNumber || '');
  const [kycPhotoDataUrl, setKycPhotoDataUrl] = useState<string>('');
  const [isProcessingKycPhoto, setIsProcessingKycPhoto] = useState(false);
  const [isSubmittingKyc, setIsSubmittingKyc] = useState(false);

  // Privacy & Data Controls state
  const [isExportingData, setIsExportingData] = useState(false);
  const [showDeleteAccountBox, setShowDeleteAccountBox] = useState(false);
  const [deleteAccountReason, setDeleteAccountReason] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setEditAccountType(currentUser.accountType || 'regular');
      setEditName(currentUser.name || '');
      setEditBusinessName(currentUser.businessName || '');
      setEditOwnerFullName(currentUser.ownerFullName || currentUser.name || '');
      setEditPhone(currentUser.phone || '');
      setEditWhatsapp(currentUser.whatsapp || '');
      const dist = currentUser.district || 'Kampala Capital City';
      setEditDistrict(dist);
      setEditRegion(currentUser.region || inferRegionFromDistrict(dist));
      setEditLocationDetails(currentUser.locationDetails || '');
      setEditAvatarPreview(currentUser.avatarUrl || '');
      setKycIdNumber(currentUser.nationalIdNumber || '');
    }
  }, [currentUser]);

  // Boost to Homepage Banner State
  const [boostingAd, setBoostingAd] = useState<Advertisement | null>(null);

  // Re-subscription / Renewal State (UGX 2,000 for 30 days)
  const [renewingAd, setRenewingAd] = useState<Advertisement | null>(null);
  const [renewProvider, setRenewProvider] = useState<'jjuma_pay' | 'mtn_momo' | 'airtel_money'>('jjuma_pay');
  const [renewPhone, setRenewPhone] = useState<string>('');
  const [renewName, setRenewName] = useState<string>('');
  const [renewEmail, setRenewEmail] = useState<string>('');
  const [renewRefInput, setRenewRefInput] = useState<string>('');
  const [isProcessingRenew, setIsProcessingRenew] = useState<boolean>(false);
  const [isVerifyingJjumaRenew, setIsVerifyingJjumaRenew] = useState<boolean>(false);
  const [isInitiatingJjumaRenew, setIsInitiatingJjumaRenew] = useState<boolean>(false);
  const [renewTxSlug, setRenewTxSlug] = useState<string>('');
  const [renewTxRef, setRenewTxRef] = useState<string>('');
  const [renewQuote, setRenewQuote] = useState<{ amount: number; processingFee: number; totalToPay: number } | null>(null);
  const [renewPayInfo, setRenewPayInfo] = useState<{
    action?: string;
    redirectRequired?: boolean;
    checkoutUrl?: string;
    clientRequestId?: string;
    referenceCode?: string;
    message?: string;
  } | null>(null);
  const [claimingFreeRenewId, setClaimingFreeRenewId] = useState<string | null>(null);
  const [freeRenewalEligibility, setFreeRenewalEligibility] = useState<{
    enabled: boolean;
    promoId: string;
    limit: number;
    used: number;
    remaining: number;
    claimedListingIds: string[];
  }>({
    enabled: Boolean(settings?.freeRenewalEnabled),
    promoId: settings?.freeRenewalPromoId || 'promo_1',
    limit: Number(settings?.freeRenewalLimitPerUser ?? 1),
    used: 0,
    remaining: settings?.freeRenewalEnabled ? Number(settings?.freeRenewalLimitPerUser ?? 1) : 0,
    claimedListingIds: []
  });

  const getPackageFeeForAd = (ad: Advertisement | null | undefined): number => {
    if (!ad) return publishingFeeUgx;
    if (ad.feePaidUgx && Number(ad.feePaidUgx) > 0) return Number(ad.feePaidUgx);
    const pkgId = ad.packageId || 'standard';
    if (pkgId === 'standard') return publishingFeeUgx;
    const pkgFee = settings?.packages?.[pkgId]?.feeUgx;
    return pkgFee && Number(pkgFee) > 0 ? Number(pkgFee) : publishingFeeUgx;
  };

  const effectivePhone = currentUser?.phone || '';

  const loadDashboardData = async () => {
    if (!currentUser?.id) {
      setListings([]);
      setPayments([]);
      setConversations([]);
      setIsLoading(false);
      return;
    }

    // Subscription screens have their own single-purpose D1 sync in AppContext.
    // Do not load dashboard listings, receipts, messages or promo data there.
    if (activeTab === 'subscription' || activeTab === 'subscriptionHistory') return;

    const userId = currentUser.id;
    const cacheKey = `kmu_dashboard_listings_${encodeURIComponent(userId)}`;

    // Render this seller's last known listings immediately, then reconcile with D1.
    // The cache is user-scoped and never used as proof of subscription/payment status.
    if (listings.length === 0) {
      try {
        const rawCache = localStorage.getItem(cacheKey);
        if (rawCache) {
          const cached = JSON.parse(rawCache);
          if (Array.isArray(cached?.items)) {
            const safeItems = cached.items.filter((item: any) => item?.sellerId === userId);
            if (safeItems.length) {
              setListings(safeItems);
              setIsLoading(false);
            }
          }
        }
      } catch {}
    }

    if (listings.length === 0) setIsLoading(true);

    const listingsRequest = api.getListings({ sellerId: userId }, currentUser)
      .then((allListingsRaw) => {
        if (currentUser?.id !== userId) return;
        const allListings = (allListingsRaw || []).filter(l => l.sellerId === userId);

        let pendingDrafts: Advertisement[] = [];
        try {
          const storedDraftsStr = localStorage.getItem('findit_pending_drafts');
          if (storedDraftsStr) {
            const parsed = JSON.parse(storedDraftsStr);
            if (Array.isArray(parsed)) {
              pendingDrafts = parsed
                .filter((d: any) => d && d.sellerId === userId)
                .map((d: any) => ({ ...d, status: 'awaiting_payment' as const }));
            }
          }
        } catch {}

        const activeIds = new Set(allListings.map(l => l.id));
        const activeTitles = new Set(allListings.map(l => l.title));
        const filteredPendingDrafts = pendingDrafts.filter(d => !activeIds.has(d.id) && !activeTitles.has(d.title));
        const nextListings = [...filteredPendingDrafts, ...allListings];
        setListings(nextListings);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), items: allListings }));
        } catch {}
      })
      .catch(() => {})
      .finally(() => {
        if (currentUser?.id === userId) setIsLoading(false);
      });

    // Only fetch receipts when the user opens Receipts. This removes a full
    // authenticated D1 request from the critical Overview load on slow data.
    const paymentsRequest = activeTab === 'receipts'
      ? api.getPayments({}, currentUser)
          .then((items) => {
            if (currentUser?.id === userId) setPayments((items || []).filter(p => p.sellerId === userId));
          }).catch(() => {})
      : Promise.resolve();

    // Keep the unread/messages badge current on Overview; load full conversations
    // when the inbox is opened. Never let this request block the listings render.
    const conversationsRequest = (activeTab === 'overview' || activeTab === 'inquiries')
      ? api.getConversations(currentUser)
          .then((items) => {
            if (currentUser?.id === userId) setConversations(items || []);
          }).catch(() => {})
      : Promise.resolve();

    // Promotion eligibility is only needed on the seller's Listings screen.
    const eligibilityRequest = activeTab === 'listings'
      ? api.getFreeRenewalEligibility(
          { sellerId: userId, phone: currentUser.phone }, currentUser
        ).then((freeElig) => {
          if (currentUser?.id !== userId) return;
          if (freeElig) setFreeRenewalEligibility(freeElig);
        }).catch(() => {})
      : Promise.resolve();

    await Promise.allSettled([listingsRequest, paymentsRequest, conversationsRequest, eligibilityRequest]);
  };

  useEffect(() => {
    void loadDashboardData();
  }, [currentUser?.id, activeTab, refreshDataCounter, settings?.freeRenewalEnabled, settings?.freeRenewalLimitPerUser, settings?.freeRenewalPromoId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [selectedConversation?.id, selectedConversation?.messages?.length]);

  // Fast live polling while user is in Messages or Profile tab
  useEffect(() => {
    if (!currentUser?.id) return;
    if (activeTab !== 'inquiries' && activeTab !== 'profile') return;
    let cancelled = false;

    const refreshThreadFast = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (activeTab === 'inquiries' && selectedConversation?.id) {
        const latest = await api.getConversationById(selectedConversation.id, currentUser);
        if (!cancelled && latest) {
          setSelectedConversation((prev) => {
            if (!prev || prev.id !== latest.id) return prev;
            const map = new Map<string, typeof latest.messages[number]>();
            for (const m of prev.messages || []) map.set(m.id, m);
            for (const m of latest.messages || []) map.set(m.id, m);
            const merged = Array.from(map.values()).sort(
              (a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0)
            );
            if (merged.length === prev.messages.length && prev.updatedAt === latest.updatedAt) {
              return prev;
            }
            return { ...latest, messages: merged };
          });
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== latest.id) return c;
              const map = new Map<string, typeof latest.messages[number]>();
              for (const m of c.messages || []) map.set(m.id, m);
              for (const m of latest.messages || []) map.set(m.id, m);
              const merged = Array.from(map.values()).sort(
                (a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0)
              );
              return { ...latest, messages: merged };
            })
          );
        }
      }
    };

    const refreshListFast = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const list = await api.getConversations(currentUser);
        if (!cancelled && Array.isArray(list)) {
          setConversations(list);
        }
      } catch {}
    };

    const threadTimer = window.setInterval(() => {
      void refreshThreadFast();
    }, 2000);
    const listTimer = window.setInterval(() => {
      void refreshListFast();
    }, 6000);

    return () => {
      cancelled = true;
      clearInterval(threadTimer);
      clearInterval(listTimer);
    };
  }, [currentUser?.id, activeTab, selectedConversation?.id]);

  // Auto-detect payment completion for pending payment draft using its real Jjuma TXN/reference
  useEffect(() => {
    if (!verifyingPendingAd) return;

    let isMounted = true;
    const txSlug = (verifyingPendingAd as any).jjumaTransactionId || verifyingPendingAd.id;
    const txRef = (verifyingPendingAd as any).jjumaReference || '';

    const interval = setInterval(async () => {
      try {
        const res = await api.jjumaProxyStatus({
          slug: txSlug,
          ref: txRef || undefined
        });
        if (res?.verified) {
          if (!isMounted) return;
          clearInterval(interval);
          const fee = getPackageFeeForAd(verifyingPendingAd);
          await api.activateVerifiedDraftListing(verifyingPendingAd, fee, 30);
          setVerifyingPendingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          addToast(`Payment confirmed! "${verifyingPendingAd.title}" is now active and live across Uganda for 30 days!`, 'success');
          return;
        }
      } catch {
        // silent polling
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [verifyingPendingAd, currentUser]);

  // Auto-detect payment completion during ad renewal using real Jjuma TXN/reference
  useEffect(() => {
    if (!renewingAd || (!renewTxSlug && !renewTxRef)) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const res = await api.jjumaProxyStatus({
          slug: renewTxSlug || undefined,
          ref: renewPayInfo?.referenceCode || renewTxRef || undefined,
          clientRequestId: renewPayInfo?.clientRequestId
        });
        if (res?.verified) {
          if (!isMounted) return;
          clearInterval(interval);
          clearJjumaRequestId(renewTxSlug);
          await api.activateVerifiedRenewal(renewingAd, renewalFeeUgx, {
            jjumaTransactionId: renewTxSlug || undefined,
            jjumaReference: res.referenceCode || renewPayInfo?.referenceCode || renewTxRef || undefined,
            clientRequestId: renewPayInfo?.clientRequestId
          });
          setRenewingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          addToast('Renewal payment verified! Ad is active for another 30 days.', 'success');
          return;
        } else if (isTerminalPaymentFailure(res?.status) && isMounted) {
          clearInterval(interval);
          clearJjumaRequestId(renewTxSlug);
          setRenewPayInfo(null);
          addToast(res?.message || `Renewal payment ${res?.status}. Please try again.`, 'error');
        }
      } catch {
        // silent polling
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [renewingAd, renewTxSlug, renewTxRef, renewPayInfo, renewalFeeUgx]);

  // Aggregate metrics
  const totalViews = listings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
  const totalPhoneClicks = listings.reduce((sum, l) => sum + (l.phoneClicksCount || 0), 0);
  const totalWhatsAppClicks = listings.reduce((sum, l) => sum + (l.whatsappClicksCount || 0), 0);
  const totalInquiries = listings.reduce((sum, l) => sum + (l.inquiriesCount || 0), 0);
  const pendingPaymentCount = listings.filter(l => l.status === 'awaiting_payment' || l.status === 'payment_pending').length;
  const activeCount = listings.filter(l => l.status === 'active').length;
  const expiredCount = listings.filter(l => l.status === 'expired').length;

  const handleProfilePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingProfilePhoto(true);
    try {
      const standardized = await scanAndStandardizeImageFile(file);
      setEditAvatarPreview(standardized.dataUrl);
      addToast(`Profile photo scanned & standardized (${STANDARD_IMAGE_WIDTH}×${STANDARD_IMAGE_HEIGHT} JPEG). Click Save Changes to apply.`, 'info');
    } catch (err: any) {
      addToast(err?.message || 'Blocked invalid photo. Please choose a genuine JPG, PNG, or WebP photo.', 'error');
    } finally {
      setIsProcessingProfilePhoto(false);
    }
  };

  const handleSaveProfileChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const cleanPhone = editPhone.trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 15) {
      addToast('Please enter a valid registered phone number (at least 9 digits).', 'error');
      return;
    }
    setIsSavingProfile(true);
    try {
      const isAdmin = currentUser.role === 'admin';
      const resolvedRegion = editRegion || inferRegionFromDistrict(editDistrict);
      const effectiveAccountType = isAdmin ? editAccountType : (currentUser.accountType || 'regular');
      await updateOwnProfile({
        ...(isAdmin ? { accountType: editAccountType } : {}),
        phone: cleanPhone,
        whatsapp: editWhatsapp.trim(),
        region: resolvedRegion,
        district: editDistrict,
        locationDetails: editLocationDetails.trim(),
        businessName: effectiveAccountType === 'business' ? editBusinessName.trim() : undefined,
        ownerFullName: editOwnerFullName.trim() || editName.trim(),
        name: editName.trim(),
        avatarUrl: editAvatarPreview && editAvatarPreview !== currentUser.avatarUrl ? editAvatarPreview : undefined
      });
      addToast('Profile updated permanently without creating a new account.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not update profile.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };


  const handleKycPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingKycPhoto(true);
    try {
      const standardized = await scanAndStandardizeImageFile(file);
      setKycPhotoDataUrl(standardized.dataUrl);
      addToast('National ID scanned & ready for private upload.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not process National ID image. Choose a genuine JPG, PNG, or WebP photo.', 'error');
    } finally {
      setIsProcessingKycPhoto(false);
    }
  };

  const handleSubmitOptionalVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kycPhotoDataUrl) {
      addToast('Please select your National ID photo first.', 'error');
      return;
    }
    setIsSubmittingKyc(true);
    try {
      await submitSellerVerification(kycPhotoDataUrl, kycIdNumber.trim() || undefined);
      setKycPhotoDataUrl('');
      addToast('National ID submitted privately for admin verification.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to submit National ID.', 'error');
    } finally {
      setIsSubmittingKyc(false);
    }
  };

  const handleDownloadMyData = async () => {
    if (!currentUser?.id) return;
    setIsExportingData(true);
    try {
      const data = await api.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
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
      addToast(err?.message || 'Could not export account data.', 'error');
    } finally {
      setIsExportingData(false);
    }
  };

  const handleRequestAccountDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDeletingAccount(true);
    try {
      await api.requestAccountDeletion(deleteAccountReason.trim() || 'User requested account deletion from Dashboard');
      await refreshCurrentUser();
      setShowDeleteAccountBox(false);
      setDeleteAccountReason('');
      addToast('Account deletion request logged. Our team will process it shortly.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Could not submit deletion request.', 'error');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleAction = async (listingId: string, action: string) => {
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Listing management actions are currently restricted on your account.', 'error');
      return;
    }
    try {
      await api.performListingAction(listingId, action, undefined, currentUser || undefined);
      addToast(`Listing updated: ${action}`, 'success');
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Action failed', 'error');
    }
  };

  const handleDeleteListing = (ad: Advertisement) => {
    setListingToDelete(ad);
  };

  const handleConfirmDeleteListing = async () => {
    if (!listingToDelete || isDeletingListing) return;
    setIsDeletingListing(true);
    try {
      await api.deleteListing(listingToDelete.id, currentUser || { id: 'guest', name: 'Seller' } as any);
      addToast(`Advertisement "${listingToDelete.title}" deleted successfully.`, 'success');
      setListingToDelete(null);
      await refreshUserSubscription();
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err.message || 'Failed to delete listing', 'error');
    } finally {
      setIsDeletingListing(false);
    }
  };

  const handleRepostWithSubscription = async (ad: Advertisement) => {
    if (!currentUser || repostingListingId) return;
    setRepostingListingId(ad.id);
    try {
      await api.repostSubscriptionListing(ad.id, currentUser);
      addToast(`"${ad.title}" reposted for free under your active subscription!`, 'success');
      await refreshUserSubscription();
      triggerDataRefresh();
      loadDashboardData();
    } catch (err: any) {
      addToast(err?.message || 'Unable to repost product right now.', 'error');
    } finally {
      setRepostingListingId(null);
    }
  };

  const handleDeletePendingDraft = (draftId: string) => {
    try {
      const stored = localStorage.getItem('findit_pending_drafts');
      if (stored) {
        const drafts: any[] = JSON.parse(stored);
        const filtered = drafts.filter(d => d.id !== draftId);
        localStorage.setItem('findit_pending_drafts', JSON.stringify(filtered));
      }
      setListings(prev => prev.filter(l => l.id !== draftId));
      if (verifyingPendingAd?.id === draftId) {
        setVerifyingPendingAd(null);
      }
      addToast('Pending draft removed.', 'info');
      loadDashboardData();
    } catch {}
  };

  const handleConfirmPendingPin = async () => {
    if (!verifyingPendingAd) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Publishing or activating ads is restricted on your account.', 'error');
      return;
    }
    setIsVerifyingPendingPin(true);
    try {
      const txSlug = (verifyingPendingAd as any).jjumaTransactionId || verifyingPendingAd.id;
      const txRef = (verifyingPendingAd as any).jjumaReference || '';
      const res = await api.jjumaProxyStatus({
        slug: txSlug,
        ref: txRef || undefined
      });
      if (res?.verified) {
        const fee = getPackageFeeForAd(verifyingPendingAd);
        await api.activateVerifiedDraftListing(verifyingPendingAd, fee, 30);
        setVerifyingPendingAd(null);
        loadDashboardData();
        triggerDataRefresh();
        addToast(`Payment verified! "${verifyingPendingAd.title}" is now active and live across Uganda for 30 days.`, 'success');
      } else {
        addToast(res?.message || 'Payment is still awaiting confirmation. Complete payment on your phone or gateway first.', 'info');
      }
    } catch (err: any) {
      addToast(err.message || 'Verification failed. Please retry.', 'error');
    } finally {
      setIsVerifyingPendingPin(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = replyText.trim();
    if (!selectedConversation || !cleanText || !currentUser) return;
    if (
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canMessage === false)
    ) {
      addToast('Messaging has been restricted on your account.', 'error');
      return;
    }

    const targetConvId = selectedConversation.id;
    const convSnapshot = selectedConversation;
    const clientMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      id: clientMsgId,
      senderId: currentUser.id,
      senderName: currentUser.businessName || currentUser.name || 'You',
      text: cleanText,
      timestamp: new Date().toISOString()
    };

    // Instant optimistic UI update (0ms delivery feel)
    setReplyText('');
    setSelectedConversation((prev) =>
      prev && prev.id === targetConvId
        ? { ...prev, updatedAt: optimisticMsg.timestamp, messages: [...(prev.messages || []), optimisticMsg] }
        : prev
    );
    setConversations((prev) => {
      const target = prev.find((c) => c.id === targetConvId) || convSnapshot;
      const updatedLocal: Conversation = {
        ...target,
        updatedAt: optimisticMsg.timestamp,
        messages: [...(target.messages || []), optimisticMsg]
      };
      return [updatedLocal, ...prev.filter((c) => c.id !== targetConvId)];
    });

    setIsSendingReply(true);
    try {
      const updated = await api.sendMessage(targetConvId, cleanText, currentUser, convSnapshot, clientMsgId);
      setSelectedConversation((prev) => {
        if (!prev || prev.id !== updated.id) return prev;
        const map = new Map<string, typeof updated.messages[number]>();
        for (const m of prev.messages || []) map.set(m.id, m);
        for (const m of updated.messages || []) map.set(m.id, m);
        const merged = Array.from(map.values()).sort(
          (a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0)
        );
        return { ...updated, messages: merged };
      });
      setConversations((prev) => [updated, ...prev.filter((c) => c.id !== updated.id)]);
    } catch (err: any) {
      addToast(err.message || 'Failed to send reply', 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleClaimFreeRenewal = async (ad: Advertisement) => {
    if (!ad || claimingFreeRenewId) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Ad renewal is restricted on your account.', 'error');
      return;
    }
    setClaimingFreeRenewId(ad.id);
    try {
      const res = await api.claimFreeRenewal(ad, currentUser, effectivePhone);
      if (res?.eligibility) {
        setFreeRenewalEligibility(res.eligibility);
      }
      if (renewingAd?.id === ad.id) {
        setRenewingAd(null);
      }
      addToast(
        `Free renewal claimed! "${ad.title}" is now active for 30 more days. (${res?.eligibility?.remaining ?? 0} free claim(s) left)`,
        'success'
      );
      await loadDashboardData();
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Unable to claim free renewal', 'error');
    } finally {
      setClaimingFreeRenewId(null);
    }
  };

  const openRenewModal = (ad: Advertisement) => {
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Ad renewal is restricted on your account.', 'error');
      return;
    }
    setRenewingAd(ad);
    setRenewProvider('jjuma_pay');
    const phone = (currentUser?.phone || currentUser?.whatsapp || ad.sellerPhone || '').trim();
    const payerName = (currentUser?.name || ad.sellerName || '').trim() || 'Kumpi Market Seller';
    const payerEmail =
      currentUser?.email && !currentUser.email.includes('guest@') ? currentUser.email.trim() : '';

    setRenewPhone(phone);
    setRenewName(payerName);
    setRenewEmail(payerEmail);
    setRenewRefInput('');
    setRenewTxSlug('');
    setRenewTxRef('');
    setRenewQuote(null);
    setRenewPayInfo(null);

    api
      .jjumaProxyCreate({
        packageId: 'renew',
        type: 'renewal',
        amountUgx: renewalFeeUgx,
        customerName: payerName,
        customerEmail: payerEmail,
        customerPhone: phone || currentUser?.phone,
        description: `Kumpi Market Ad Renewal (30 Days): ${ad.title.slice(0, 45)}`,
        redirectUrl: buildJjumaReturnUrl()
      })
      .then((res) => {
        setRenewTxSlug(res.transactionId);
        setRenewTxRef(res.reference);
        setActiveCheckoutContext({
          type: 'renewal',
          slug: res.transactionId,
          reference: res.reference,
          renewalListing: ad,
          feePaidUgx: res.amountUgx || renewalFeeUgx,
          durationDays: 30
        });
        api
          .jjumaProxyQuote(res.transactionId, res.amountUgx || renewalFeeUgx)
          .then((q) => setRenewQuote({ amount: q.amount, processingFee: q.processingFee, totalToPay: q.totalToPay }))
          .catch(() => {});
      })
      .catch(() => {
        api
          .createJjumaPayment(
            {
              listingId: ad.id,
              type: 'renewal',
              packageId: 'renew',
              packageName: 'Ad Re-subscription',
              amountUgx: renewalFeeUgx,
              customerName: payerName,
              customerEmail: payerEmail,
              customerPhone: phone || currentUser?.phone
            },
            currentUser || undefined
          )
          .then((res) => {
            if (res?.transactionId) setRenewTxSlug(res.transactionId);
            if (res?.reference) setRenewTxRef(res.reference);
            setActiveCheckoutContext({
              type: 'renewal',
              slug: res?.transactionId || res?.reference || ad.id,
              reference: res?.reference || '',
              renewalListing: ad,
              feePaidUgx: renewalFeeUgx,
              durationDays: 30
            });
          })
          .catch(() => {});
      });
  };

  const handleStartJjumaRenewalPay = async () => {
    if (!renewingAd) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Ad renewal is restricted on your account.', 'error');
      return;
    }
    const cleanPhone = (renewPhone.trim() || currentUser?.phone || currentUser?.whatsapp || renewingAd.sellerPhone || '').trim();
    if (!cleanPhone || cleanPhone.length < 8) {
      addToast('Please enter a valid Mobile Money phone number.', 'error');
      return;
    }
    setIsInitiatingJjumaRenew(true);
    try {
      let activeSlug = renewTxSlug;
      let activeRef = renewTxRef;
      if (!activeSlug) {
        const created = await api.jjumaProxyCreate({
          packageId: 'renew',
          type: 'renewal',
          amountUgx: renewalFeeUgx,
          customerName: renewName.trim() || renewingAd.sellerName || 'Kumpi Market Seller',
          customerEmail: renewEmail.trim() || undefined,
          customerPhone: cleanPhone,
          description: `Kumpi Market Ad Renewal (30 Days): ${renewingAd.title.slice(0, 45)}`,
          redirectUrl: buildJjumaReturnUrl()
        });
        activeSlug = created.transactionId;
        activeRef = created.reference;
        setRenewTxSlug(activeSlug);
        setRenewTxRef(activeRef);
      }
      const clientRequestId = getOrCreateJjumaRequestId(activeSlug, 'kmu-ren');
      const returnUrl = buildJjumaReturnUrl(activeSlug, activeRef);

      const payRes = await api.jjumaProxyPay({
        slug: activeSlug,
        senderName: renewName.trim() || renewingAd.sellerName || 'Kumpi Market Seller',
        senderEmail: renewEmail.trim() || undefined,
        senderPhone: cleanPhone,
        amount: renewalFeeUgx,
        displayAmount: renewQuote?.totalToPay || renewalFeeUgx,
        clientRequestId,
        redirectUrl: returnUrl
      });

      const resolvedRefCode = payRes.referenceCode || activeRef;
      const resolvedReqId = payRes.clientRequestId || clientRequestId;

      setActiveCheckoutContext({
        type: 'renewal',
        slug: activeSlug,
        reference: activeRef,
        referenceCode: resolvedRefCode,
        clientRequestId: resolvedReqId,
        renewalListing: renewingAd,
        feePaidUgx: renewalFeeUgx,
        durationDays: 30
      });

      setRenewPayInfo({
        action: payRes.action,
        redirectRequired: payRes.redirectRequired,
        checkoutUrl: payRes.checkoutUrl,
        clientRequestId: resolvedReqId,
        referenceCode: resolvedRefCode,
        message: payRes.message
      });

      if (payRes.verified) {
        clearJjumaRequestId(activeSlug);
        await api.activateVerifiedRenewal(renewingAd, renewalFeeUgx, {
          jjumaTransactionId: activeSlug,
          jjumaReference: resolvedRefCode,
          clientRequestId: resolvedReqId
        });
        addToast('Ad re-subscribed successfully via Jjuma Pay! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
        return;
      }

      if (payRes.action === 'inline' && payRes.flutterwaveCheckout) {
        const inlineOutcome = await launchJjumaInlineCheckout(payRes.flutterwaveCheckout, {
          onComplete: (resp: any) => {
            const rawId = resp?.transaction_id ?? resp?.id;
            const txnId = rawId ? String(rawId) : undefined;
            void handleConfirmJjumaRenewal(undefined, txnId);
          },
          onClose: () => {
            addToast('Payment window closed. Tap "Verify" if you completed authorization.', 'info');
          }
        });
        if (inlineOutcome === 'opened') {
          addToast(payRes.message || 'Complete Mobile Money payment in the secure payment overlay.', 'info');
          return;
        }
        if (payRes.checkoutUrl) {
          setRenewPayInfo(prev => (prev ? { ...prev, action: 'redirect', redirectRequired: true, checkoutUrl: payRes.checkoutUrl } : prev));
          if (navigateToJjumaCheckout(payRes.checkoutUrl)) {
            addToast('Redirecting to Jjuma Pay secure checkout...', 'info');
            return;
          }
          addToast('Tap "Continue to Jjuma Pay Secure Checkout" below to complete payment.', 'info');
          return;
        }
      }

      if (payRes.redirectRequired && payRes.checkoutUrl) {
        if (navigateToJjumaCheckout(payRes.checkoutUrl)) {
          addToast('Redirecting to Jjuma Pay secure checkout...', 'info');
          return;
        }
        addToast(payRes.message || 'Tap "Continue to Jjuma Pay Secure Checkout" below to complete payment.', 'info');
        return;
      }

      addToast(
        payRes.message || `Payment prompt sent to ${cleanPhone}! Approve with your Mobile Money PIN.`,
        'info'
      );
    } catch (err: any) {
      if (renewTxSlug) clearJjumaRequestId(renewTxSlug);
      addToast(err?.message || 'Unable to initiate Mobile Money prompt. Please check your phone number and try again.', 'error');
    } finally {
      setIsInitiatingJjumaRenew(false);
    }
  };

  const handleConfirmJjumaRenewal = async (referenceParam?: string, providerTxnId?: string) => {
    if (!renewingAd) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Ad renewal is restricted on your account.', 'error');
      return;
    }
    const refToUse = (typeof referenceParam === 'string' ? referenceParam : renewRefInput).trim();
    const safeProviderTxnId = typeof providerTxnId === 'string' && providerTxnId.trim() ? providerTxnId.trim() : undefined;
    setIsVerifyingJjumaRenew(true);
    try {
      const statusRes = await api.jjumaProxyStatus({
        slug: renewTxSlug || undefined,
        ref: refToUse || renewPayInfo?.referenceCode || renewTxRef || undefined,
        clientRequestId: renewPayInfo?.clientRequestId,
        providerTxnId: safeProviderTxnId
      });

      if (statusRes?.verified) {
        clearJjumaRequestId(renewTxSlug);
        await api.activateVerifiedRenewal(renewingAd, renewalFeeUgx, {
          jjumaTransactionId: renewTxSlug || undefined,
          jjumaReference: statusRes.referenceCode || refToUse || renewPayInfo?.referenceCode || renewTxRef || undefined,
          clientRequestId: renewPayInfo?.clientRequestId
        });
        addToast('Ad re-subscribed successfully via Jjuma Pay! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
        return;
      }

      if (isTerminalPaymentFailure(statusRes?.status)) {
        clearJjumaRequestId(renewTxSlug);
        setRenewPayInfo(null);
        addToast(statusRes?.message || `Renewal payment ${statusRes?.status}. Please try again.`, 'error');
        return;
      }

      if (refToUse) {
        const res = await api.confirmJjumaManual(
          {
            listingId: renewingAd.id,
            reference: refToUse,
            type: 'renewal'
          },
          currentUser || ({ id: renewingAd.sellerId, name: renewingAd.sellerName } as any)
        );
        if (res.success && res.listing) {
          addToast('Ad re-subscribed successfully via Jjuma Pay! Visible again for 30 days.', 'success');
          setRenewingAd(null);
          loadDashboardData();
          triggerDataRefresh();
          return;
        }
      }

      addToast(statusRes?.message || 'Verification pending. Complete transaction on your phone or payment page first.', 'info');
    } catch (err: any) {
      addToast(err.message || 'Renewal confirmation failed', 'error');
    } finally {
      setIsVerifyingJjumaRenew(false);
    }
  };

  const handleRenewAd = async () => {
    if (!renewingAd) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' ||
        currentUser.accountStatus === 'suspended' ||
        currentUser.permissions?.canPostAds === false)
    ) {
      addToast('Ad renewal is restricted on your account.', 'error');
      return;
    }

    if (renewProvider === 'jjuma_pay') {
      await handleConfirmJjumaRenewal();
      return;
    }

    if (!renewPhone.trim()) {
      addToast('Please enter your Mobile Money phone number', 'error');
      return;
    }

    setIsProcessingRenew(true);
    try {
      const res = await api.renewListing(
        {
          listingId: renewingAd.id,
          provider: renewProvider,
          accountOrPhone: renewPhone.trim()
        },
        currentUser || { id: renewingAd.sellerId, name: renewingAd.sellerName } as any
      );

      const verifyRes = await api.verifyPayment(
        res.transaction.id,
        true,
        currentUser || { id: renewingAd.sellerId, name: renewingAd.sellerName } as any
      );

      if (verifyRes.success) {
        addToast('Ad re-subscribed successfully! Visible again for 30 days.', 'success');
        setRenewingAd(null);
        loadDashboardData();
        triggerDataRefresh();
      } else {
        addToast('Re-subscription payment failed. Please try again.', 'error');
      }
    } catch (err: any) {
      addToast(err.message || 'Renewal failed', 'error');
    } finally {
      setIsProcessingRenew(false);
    }
  };

  // Helper to calculate days remaining for 30-day visibility
  const getDaysRemaining = (ad: Advertisement) => {
    if (!ad.expiresAt) return 30;
    const diffMs = new Date(ad.expiresAt).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return days;
  };

  if (!currentUser?.id) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-black text-slate-900">Sign In to Access Your Private Dashboard</h1>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              Every Kumpi Market Uganda account is private and protected. Sign in with your registered Google account or Email &amp; Password to restore your listings, payment receipts, messages, and verification status across any device.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={openLoginModal}
              className="px-5 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In to My Account</span>
            </button>
            <button
              type="button"
              onClick={openRegisterModal}
              className="px-5 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <UserIcon className="w-4 h-4 text-slate-600" />
              <span>Create Permanent Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isAccountRestricted = Boolean(
    currentUser.role !== 'admin' &&
      (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')
  );
  const canPostAds = Boolean(
    currentUser.role === 'admin' || (!isAccountRestricted && currentUser.permissions?.canPostAds !== false)
  );
  const canMessage = Boolean(
    currentUser.role === 'admin' || (!isAccountRestricted && currentUser.permissions?.canMessage !== false)
  );

  return (
    <div className="w-full min-w-0 px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">


      {/* Onboarding Banner if user skipped modal */}
      {needsOnboarding && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950">
          <div className="flex items-start gap-3">
            <UserIcon className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-black text-sm">Complete Your Profile Details</p>
              <p>
                Add your full name, phone number, region, district, and account type to unlock full posting features.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAuthModalMode('complete_onboarding');
              setIsAuthModalOpen(true);
            }}
            className="shrink-0 px-4 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Complete Profile
          </button>
        </div>
      )}

        {/* Compact Drawer Trigger & Active View Bar */}
        <div className={`bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between gap-3 ${activeTab === 'inquiries' && selectedConversation ? 'hidden' : ''}`}>
          <button
            type="button"
            onClick={() => setIsNavDrawerOpen(true)}
            aria-label="Open dashboard navigation menu"
            aria-expanded={isNavDrawerOpen}
            className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span>Menu</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-emerald-400 font-bold">
              {activeTab === 'overview'
                ? 'Overview & Stats'
                : activeTab === 'subscription'
                  ? 'My Subscription & Slots'
                  : activeTab === 'subscriptionHistory'
                    ? 'Payment & Renewal History'
                  : activeTab === 'listings'
                    ? 'My Advertisements'
                : activeTab === 'inquiries'
                      ? 'Messages'
                      : activeTab === 'receipts'
                        ? 'Payment Receipts'
                        : activeTab === 'analytics'
                          ? 'Analytics & Leads'
                          : activeTab === 'profile'
                            ? 'Profile & Verification'
                            : activeTab === 'wallet'
                              ? 'My Wallet'
                              : 'Ambassador Program'}
            </span>
          </button>


        </div>


      {activeTab === 'overview' && (
        <div className="w-full min-w-0 space-y-4">
      {/* Quick Menu: direct shortcuts to the dashboard navigation items */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Quick Menu</h3>
            <p className="text-[11px] text-slate-500">Jump directly to any dashboard section.</p>
          </div>
          <Menu className="w-5 h-5 text-emerald-700" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {[
            { label: 'My Subscription', tab: 'subscription', icon: Crown, tone: 'text-amber-700 bg-amber-50' },
            { label: 'Payment History', tab: 'subscriptionHistory', icon: History, tone: 'text-emerald-700 bg-emerald-50' },
            { label: 'My Advertisements', tab: 'listings', icon: ShoppingBag, tone: 'text-blue-700 bg-blue-50' },
            { label: 'Messages', tab: 'inquiries', icon: MessageCircle, tone: 'text-violet-700 bg-violet-50' },
            { label: 'Payment Receipts', tab: 'receipts', icon: Receipt, tone: 'text-cyan-700 bg-cyan-50' },
            { label: 'Analytics & Leads', tab: 'analytics', icon: TrendingUp, tone: 'text-indigo-700 bg-indigo-50' },
            { label: 'Profile & Verification', tab: 'profile', icon: IdCard, tone: 'text-slate-700 bg-slate-100' },
            { label: 'My Wallet', tab: 'wallet', icon: Wallet, tone: 'text-emerald-700 bg-emerald-50' },
            { label: 'Ambassador Program', tab: 'ambassador', icon: Award, tone: 'text-rose-700 bg-rose-50' }
          ].filter((item) => item.tab !== 'inquiries' || Boolean(currentUser))
            .map(({ label, tab, icon: Icon, tone }) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab as any)}
                className="min-w-0 min-h-[64px] flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/50 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center ${tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 text-[11px] sm:text-xs font-bold leading-snug text-slate-800">{label}</span>
                <ChevronRight className="w-3.5 h-3.5 ml-auto shrink-0 text-slate-400" />
              </button>
            ))}
        </div>
      </section>
      {/* 2. KPI Performance Strip */}
      <div className="grid w-full min-w-0 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="min-w-0 min-h-[92px] bg-white p-3 rounded-xl border border-slate-300">
          <span className="text-[10px] sm:text-[10.5px] leading-tight font-bold text-slate-500 uppercase tracking-wider block break-words">Active Ads</span>
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-1">
            <span className="text-lg sm:text-xl font-black text-slate-900 tabular-nums">{activeCount}</span>
            <span className="text-[10.5px] text-emerald-700 font-semibold">30-day live</span>
          </div>
        </div>

        {/* Pending Payment Status Indicator */}
        <div className={`min-w-0 min-h-[92px] p-3 rounded-xl border ${
          pendingPaymentCount > 0
            ? 'bg-amber-50 border-amber-400'
            : 'bg-white border-slate-300'
        }`}>
          <span className={`text-[10px] sm:text-[10.5px] leading-tight font-bold uppercase tracking-wider block break-words ${
            pendingPaymentCount > 0 ? 'text-amber-900 font-extrabold' : 'text-slate-500'
          }`}>
            Pending Payment
          </span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className={`text-lg sm:text-xl font-black tabular-nums ${
              pendingPaymentCount > 0 ? 'text-amber-800' : 'text-slate-900'
            }`}>
              {pendingPaymentCount}
            </span>
            <span className={`text-[10px] font-bold ${
              pendingPaymentCount > 0 ? 'text-amber-700' : 'text-slate-400'
            }`}>
              {pendingPaymentCount > 0 ? 'Awaiting PIN' : 'All Paid'}
            </span>
          </div>
        </div>

        <div className="min-w-0 min-h-[92px] bg-white p-3 rounded-xl border border-slate-300">
          <span className="text-[10px] sm:text-[10.5px] leading-tight font-bold text-slate-500 uppercase tracking-wider block break-words">Expired Ads</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg sm:text-xl font-black text-rose-600 tabular-nums">{expiredCount}</span>
            {expiredCount > 0 && (
              <span className="text-[10px] text-rose-600 font-semibold">Renew UGX 2k</span>
            )}
          </div>
        </div>

        <div className="min-w-0 min-h-[92px] bg-white p-3 rounded-xl border border-slate-300">
          <span className="text-[10px] sm:text-[10.5px] leading-tight font-bold text-slate-500 uppercase tracking-wider block break-words">Total Views</span>
          <span className="text-lg sm:text-xl font-black text-slate-900 tabular-nums mt-1 block">{totalViews}</span>
        </div>

        <div className="min-w-0 min-h-[92px] bg-white p-3 rounded-xl border border-slate-300">
          <span className="text-[10px] sm:text-[10.5px] leading-tight font-bold text-slate-500 uppercase tracking-wider block break-words">Phone Clicks</span>
          <span className="text-lg sm:text-xl font-black text-emerald-700 tabular-nums mt-1 block">{totalPhoneClicks}</span>
        </div>

        <div className="min-w-0 min-h-[92px] bg-white p-3 rounded-xl border border-slate-300">
          <span className="text-[10px] sm:text-[10.5px] leading-tight font-bold text-slate-500 uppercase tracking-wider block break-words">WhatsApp Clicks</span>
          <span className="text-lg sm:text-xl font-black text-emerald-700 tabular-nums mt-1 block">{totalWhatsAppClicks}</span>
        </div>
      </div>
        </div>
      )}

      {activeTab === 'subscription' && (
        <div className="w-full min-w-0">
          <MySubscriptionPanel compact onManageProductsClick={() => setActiveTab('listings')} />
        </div>
      )}

      {activeTab === 'subscriptionHistory' && (
        <div className="w-full min-w-0">
          <MySubscriptionPanel compact historyOnly />
        </div>
      )}

      {/* 3. Main Dashboard Layout: Left-Hand Slider Drawer Navigation + Full-Width Active Page Content */}
      <div className="w-full min-w-0 space-y-4">
        {/* Left-Hand Slider Drawer */}
        <div
          data-kumpi-back-layer={isNavDrawerOpen ? 'dashboard-drawer' : undefined}
          className={`fixed inset-0 z-[75] transition-opacity duration-200 ${
            isNavDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden={!isNavDrawerOpen}
        >
          <div
            data-kumpi-back-close
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => closeDashboardDrawer()}
          />
          <aside
            className={`fixed inset-y-0 left-0 z-[76] w-72 max-w-[85vw] bg-white border-r border-slate-200 shadow-2xl flex flex-col transform transition-transform duration-200 ease-out ${
              isNavDrawerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">Account Navigation</div>
                <div className="text-[11px] text-slate-500 truncate">
                  {currentUser.businessName || currentUser.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeDashboardDrawer()}
                aria-label="Close navigation drawer"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('overview' as any);
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <TrendingUp className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">Overview &amp; Stats</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('subscription' as any);
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'subscription'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Crown className={`w-4 h-4 shrink-0 ${activeTab === 'subscription' ? 'text-amber-400' : 'text-amber-600'}`} />
                <span className="flex-1 truncate">My Subscription &amp; Slots</span>
                {userSubscription?.hasSubscription && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                    {userSubscription.isActive ? `${userSubscription.availableSlots} left` : 'Expired'}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('subscriptionHistory' as any);
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'subscriptionHistory' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <History className={`w-4 h-4 shrink-0 ${activeTab === 'subscriptionHistory' ? 'text-emerald-400' : 'text-emerald-600'}`} />
                <span className="flex-1 truncate">Payment &amp; Renewal History</span>
              </button>

              <div className="pt-2 pb-1 border-t border-slate-100 px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Management
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('listings');
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'listings'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">My Advertisements</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    activeTab === 'listings' ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {listings.length}
                </span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('inquiries');
                    closeDashboardDrawer();
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                    activeTab === 'inquiries'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span className="flex-1 truncate">Messages</span>
                  {conversations.length > 0 && (
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        activeTab === 'inquiries' ? 'text-emerald-400' : 'text-emerald-700'
                      }`}
                    >
                      {conversations.reduce((total, conv) => total + (conv.messages || []).filter((message) => message.senderId !== currentUser?.id && (Date.parse(message.timestamp) || 0) > (Date.parse(conversationSeenAt[conv.id] || '') || 0)).length, 0)}
                    </span>
                  )}
                </button>
              )}

              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('receipts');
                    closeDashboardDrawer();
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                    activeTab === 'receipts'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Receipt className="w-4 h-4 shrink-0" />
                  <span className="flex-1 truncate">Payment Receipts</span>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      activeTab === 'receipts' ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {payments.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveTab('analytics');
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'analytics'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <TrendingUp className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">Analytics &amp; Leads</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('profile');
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <IdCard className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">Profile &amp; Verification</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('wallet' as any);
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'wallet' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Wallet className={`w-4 h-4 shrink-0 ${activeTab === 'wallet' ? 'text-emerald-400' : 'text-emerald-600'}`} />
                <span className="flex-1 truncate">My Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('ambassador');
                  closeDashboardDrawer();
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[40px] text-xs font-semibold rounded-lg transition-colors flex items-center gap-2.5 cursor-pointer ${
                  activeTab === 'ambassador'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Award className={`w-4 h-4 shrink-0 ${activeTab === 'ambassador' ? 'text-emerald-400' : 'text-emerald-600'}`} />
                <span className="flex-1 truncate">Ambassador Program</span>
              </button>
            </nav>


          </aside>
        </div>

        {/* Active Page Content */}
        <section className="w-full min-w-0 space-y-5">

      {/* Tab Content: Ambassador Program */}
      {activeTab === 'ambassador' && <AmbassadorDashboard view="ambassador" />}
      {activeTab === 'wallet' && <AmbassadorDashboard view="wallet" />}

      {/* 4. Tab Content: My Advertisements */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {listings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center max-w-xl mx-auto space-y-4 shadow-xs">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  {!currentUser && !effectivePhone
                    ? 'Manage Your Ads on Kumpi Market'
                    : 'No Advertisements Found'}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {!currentUser && !effectivePhone
                    ? `Enter your phone number above or sign in to load your posted items. If you haven't published an ad yet, post today for only UGX ${publishingFeeUgx.toLocaleString()} for 30 full days of active visibility across Uganda.`
                    : 'You currently have no advertisements listed under this account or phone. Post your first ad today!'}
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => {
                    void openUploadFlow();
                  }}
                  className={`px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer ${
                    canPostAds
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-slate-200 text-slate-600 border border-slate-300'
                  }`}
                >
                  {canPostAds ? <PlusCircle className="w-4 h-4" /> : <Lock className="w-4 h-4 text-rose-500" />}
                  <span>
                    {!canPostAds
                      ? 'Posting Restricted'
                      : userSubscription?.isActive && userSubscription.availableSlots > 0
                        ? `Upload Product (${userSubscription.availableSlots} Free Slots)`
                        : `Post Advertisement (UGX ${publishingFeeUgx.toLocaleString()})`}
                  </span>
                </button>

                {!currentUser && (
                  <button
                    onClick={openLoginModal}
                    className="px-5 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-slate-600" />
                    <span>Log In</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full min-w-0 space-y-3 sm:space-y-4">
              {/* Listings Sub-Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setListingFilter('all')}
                  className={`px-3.5 py-2 min-h-[38px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Ads ({listings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('active')}
                  className={`px-3.5 py-2 min-h-[38px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'active'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Active ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('pending')}
                  className={`px-3.5 py-2 min-h-[38px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    listingFilter === 'pending'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : pendingPaymentCount > 0
                      ? 'bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 font-extrabold'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pending Payment ({pendingPaymentCount})</span>
                  {pendingPaymentCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setListingFilter('expired')}
                  className={`px-3.5 py-2 min-h-[38px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    listingFilter === 'expired'
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Expired ({expiredCount})
                </button>
              </div>

              {Boolean(settings?.freeRenewalEnabled) && (
                <div className="bg-teal-50 border-2 border-teal-400 rounded-xl p-3.5 text-xs text-teal-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
                  <div className="flex items-start gap-2.5">
                    <RotateCw className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    <div className="leading-relaxed">
                      <span className="font-black">Free Renewal Promotion Active! </span>
                      {freeRenewalEligibility.remaining > 0 ? (
                        <span>
                          You can claim a free <strong>30-day extension</strong> for up to{' '}
                          <strong>{freeRenewalEligibility.limit}</strong> expired product(s).
                          Tap <strong>Claim Free Renewal</strong> on an eligible expired listing below.
                        </span>
                      ) : (
                        <span>
                          You have claimed all <strong>{freeRenewalEligibility.limit}</strong> free renewal(s) allowed in this promotion. Additional renewals use standard fee (UGX {renewalFeeUgx.toLocaleString()}).
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-black px-2.5 py-1 rounded-lg bg-white border border-teal-300 text-teal-800">
                    {freeRenewalEligibility.remaining} of {freeRenewalEligibility.limit} Free Claims Left
                  </span>
                </div>
              )}

              <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 text-xs text-amber-950 flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                <div className="font-semibold">
                  Automatic cleanup after expiry and 3-day grace period
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:gap-4 min-w-0">
                {(() => {
                  const currentFilteredListings = listings.filter((ad) => {
                    const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : 0;
                    const isExp = ad.status === 'expired' || (expMs > 0 && expMs <= Date.now());
                    const isPending = ad.status === 'awaiting_payment' || ad.status === 'payment_pending';
                    if (listingFilter === 'pending') return isPending;
                    if (listingFilter === 'active') return ad.status === 'active' && !isExp;
                    if (listingFilter === 'expired') return isExp;
                    return true;
                  });

                  const totalListingPages = Math.max(1, Math.ceil(currentFilteredListings.length / SELLER_PAGE_SIZE));
                  const currentListingPage = Math.min(listingsPage, totalListingPages);
                  const pagedListings = currentFilteredListings.slice(
                    (currentListingPage - 1) * SELLER_PAGE_SIZE,
                    currentListingPage * SELLER_PAGE_SIZE
                  );

                  return (
                    <>
                      {pagedListings.map((ad) => {
                const daysRemaining = getDaysRemaining(ad);
                const nowMs = Date.now();
                const expMs = ad.expiresAt ? new Date(ad.expiresAt).getTime() : 0;
                const isPending = ad.status === 'awaiting_payment' || ad.status === 'payment_pending';
                const isExpired = !isPending && (ad.status === 'expired' || (expMs > 0 && expMs <= nowMs));
                const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
                const autoDeleteAtMs = expMs ? expMs + threeDaysMs : 0;
                const msUntilDelete = autoDeleteAtMs - nowMs;
                const hoursUntilDelete = Math.max(0, Math.ceil(msUntilDelete / (1000 * 60 * 60)));
                const daysUntilDelete = Math.max(0, Math.ceil(msUntilDelete / (1000 * 60 * 60 * 24)));

                return (
                  <div
                    key={ad.id}
                    className={`w-full min-w-0 rounded-xl sm:rounded-2xl border p-3 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 shadow-2xs transition-all ${
                      isPending
                        ? 'bg-amber-50/30 border-amber-300 ring-1 ring-amber-300/40'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Item info */}
                    <div
                      onClick={() => setSelectedListingId(ad.id)}
                      className="flex items-start gap-2.5 sm:gap-4 flex-1 min-w-0 cursor-pointer group"
                    >
                      <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-lg sm:rounded-xl bg-slate-50 overflow-hidden shrink-0 border border-slate-200 relative flex items-center justify-center group-hover:border-emerald-400 transition-colors">
                        {ad.images && ad.images.length > 0 ? (
                          <img
                            src={normalizeImageUrl(ad.images[0])}
                            alt={ad.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              if (!target.dataset.altTried) {
                                const alt = getAlternateImageUrl(target.src);
                                if (alt && alt !== target.src) {
                                  target.dataset.altTried = '1';
                                  target.src = alt;
                                  return;
                                }
                              }
                              target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <ShoppingBag className="w-8 h-8" />
                          </div>
                        )}
                        {isPending && (
                          <span className="absolute top-1 left-1 bg-amber-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-xs">
                            UNPAID
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                          {/* Pending Payment Status Indicator */}
                          {isPending && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 shadow-2xs">
                              <CreditCard className="w-3 h-3 text-amber-700" />
                              Pending Payment • PIN Required
                            </span>
                          )}

                          {/* Active Status Badge */}
                          {ad.status === 'active' && !isExpired && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              Active (Visible)
                            </span>
                          )}

                          {isExpired && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600" />
                              Expired (Invisible)
                            </span>
                          )}

                          {ad.status === 'paused' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Paused
                            </span>
                          )}

                          {ad.status === 'sold' && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                              Marked as Sold
                            </span>
                          )}

                          {/* 30-Day Expiry Indicator & 3-Day Auto-Delete Countdown */}
                          {!isPending && (
                            <span className={`text-[11px] font-semibold flex items-center gap-1 ${
                              isExpired
                                ? 'text-rose-600 font-bold'
                                : daysRemaining <= 5
                                ? 'text-amber-600 font-bold'
                                : 'text-slate-500'
                            }`}>
                              <Clock className="w-3 h-3" />
                              {isExpired
                                ? `Expired • Grace period: ${hoursUntilDelete <= 24 ? `${hoursUntilDelete}h` : `${daysUntilDelete} days`} left before permanent deletion`
                                : expMs > nowMs && expMs - nowMs < 24 * 60 * 60 * 1000
                                ? `${Math.max(1, Math.ceil((expMs - nowMs) / (1000 * 60 * 60)))}h left before expiry`
                                : `${daysRemaining} days left`}
                            </span>
                          )}

                          <span className="text-[11px] text-slate-400">• {ad.district}</span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 hover:text-emerald-700 cursor-pointer line-clamp-1"
                            onClick={() => setSelectedListingId(ad.id)}>
                          {ad.title}
                        </h3>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span className="text-sm font-black text-emerald-800 tabular-nums">
                            UGX {ad.price ? Number(ad.price).toLocaleString() : 'Negotiable'}
                          </span>
                          <span className="text-[11px] text-slate-500 capitalize">
                            {ad.categoryName || 'General'}
                          </span>
                        </div>

                        {/* If pending payment: prominent explanation banner */}
                        {isPending && (
                          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>
                                <strong>Not visible to public yet.</strong> Complete Mobile Money payment on <strong className="font-mono text-slate-900">{ad.paymentPhone || ad.sellerPhone}</strong>.
                              </span>
                            </div>
                            <span className="text-[10px] text-amber-800 font-bold bg-amber-100 px-2 py-0.5 rounded border border-amber-300 shrink-0">
                              Auto-Detects PIN
                            </span>
                          </div>
                        )}

                        {/* Engagement stats (only for active/live listings) */}
                        {!isPending && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] sm:text-[11px] text-slate-500 tabular-nums">
                            <span className="flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5 text-slate-400" />
                              {ad.viewsCount || 0} views
                            </span>
                            <span className="flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5 text-emerald-600" />
                              {ad.phoneClicksCount || 0} phone clicks
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageCircle className="w-3.5 h-3.5 text-blue-500" />
                              {ad.inquiriesCount || 0} inquiries
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="w-full md:w-auto grid grid-cols-2 sm:flex sm:flex-wrap md:flex-col items-stretch md:items-end gap-2 min-w-0 border-t md:border-t-0 pt-2.5 md:pt-0 border-slate-100">
                      {/* If pending: Publish for Free when Free Posting enabled, or Enter PIN / Complete Payment */}
                      {isPending && (
                        isFreePosting ? (
                          <button
                            onClick={async () => {
                              if (!canPostAds) {
                                addToast('Publishing advertisements is restricted on your account.', 'error');
                                return;
                              }
                              try {
                                const actorUser = currentUser || ({
                                  id: ad.sellerId || 'usr_seller',
                                  name: ad.sellerName || 'Seller',
                                  phone: ad.sellerPhone || '',
                                  role: 'seller'
                                } as any);
                                await api.createListing(
                                  {
                                    ...ad,
                                    feePaidUgx: 0,
                                    isFreeListing: true,
                                    paymentProvider: 'free_posting',
                                    status: settings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active'
                                  },
                                  actorUser
                                );
                                try {
                                  const raw = localStorage.getItem('findit_pending_drafts');
                                  if (raw) {
                                    const arr = JSON.parse(raw);
                                    localStorage.setItem(
                                      'findit_pending_drafts',
                                      JSON.stringify(arr.filter((d: any) => d.id !== ad.id))
                                    );
                                  }
                                } catch {}
                                addToast(`"${ad.title}" published for free!`, 'success');
                                loadDashboardData();
                                triggerDataRefresh();
                              } catch (err: any) {
                                addToast(err?.message || 'Could not publish free listing', 'error');
                              }
                            }}
                            className={`w-full min-w-0 justify-center px-2 sm:px-4 py-2 min-h-[38px] text-[10px] sm:text-xs font-black rounded-lg sm:rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer ${
                              canPostAds
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-200 text-slate-500 border border-slate-300'
                            }`}
                          >
                            {canPostAds ? <CheckCircle className="w-4 h-4" /> : <Lock className="w-4 h-4 text-rose-500" />}
                            <span>{canPostAds ? 'Publish for Free (UGX 0)' : 'Publishing Restricted'}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              if (!canPostAds) {
                                addToast('Publishing advertisements is restricted on your account.', 'error');
                                return;
                              }
                              setVerifyingPendingAd(ad);
                            }}
                            className={`w-full min-w-0 justify-center px-2 sm:px-4 py-2 min-h-[38px] text-[10px] sm:text-xs font-black rounded-lg sm:rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer ${
                              canPostAds
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
                                : 'bg-slate-200 text-slate-500 border border-slate-300'
                            }`}
                          >
                            {canPostAds ? <CreditCard className="w-4 h-4" /> : <Lock className="w-4 h-4 text-rose-500" />}
                            <span>
                              {canPostAds
                                ? `Enter PIN / Complete Payment (UGX ${getPackageFeeForAd(ad).toLocaleString()})`
                                : 'Publishing Restricted'}
                            </span>
                          </button>
                        )
                      )}

                      {/* Free Repost with Active Subscription Package */}
                      {!isPending &&
                        (isExpired || ad.status === 'paused' || ad.status === 'sold') &&
                        userSubscription?.isActive &&
                        (userSubscription?.availableSlots ?? 0) > 0 && (
                          <button
                            type="button"
                            disabled={repostingListingId === ad.id}
                            onClick={() => {
                              void handleRepostWithSubscription(ad);
                            }}
                            className="px-3.5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCw className={`w-3.5 h-3.5 ${repostingListingId === ad.id ? 'animate-spin' : ''}`} />
                            <span>
                              {repostingListingId === ad.id
                                ? 'Reposting...'
                                : `Repost Free (${userSubscription.subscription?.packageName})`}
                            </span>
                          </button>
                        )}

                      {/* Renewal / Re-subscription or Promotional Free Renewal Claim (shows only once expired) */}
                      {!isPending && isExpired && !(userSubscription?.isActive && (userSubscription?.availableSlots ?? 0) > 0) && (
                        Boolean(settings?.freeRenewalEnabled) && freeRenewalEligibility.remaining > 0 ? (
                          <div className="flex flex-col items-end gap-1">
                            <button
                              onClick={() => handleClaimFreeRenewal(ad)}
                              disabled={claimingFreeRenewId === ad.id}
                              className="px-3.5 py-2 min-h-[40px] bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-black rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              {claimingFreeRenewId === ad.id ? (
                                <>
                                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  <span>Claiming...</span>
                                </>
                              ) : (
                                <>
                                  <RotateCw className="w-3.5 h-3.5" />
                                  <span>Claim Free Renewal (+30 Days)</span>
                                </>
                              )}
                            </button>
                            <span className="text-[10px] font-bold text-teal-800">
                              Free Promo • {freeRenewalEligibility.remaining} of {freeRenewalEligibility.limit} left
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <button
                              onClick={() => openRenewModal(ad)}
                              className="px-3.5 py-2 min-h-[40px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                              <span>Re-subscribe (UGX {renewalFeeUgx.toLocaleString()})</span>
                            </button>
                            {Boolean(settings?.freeRenewalEnabled) && freeRenewalEligibility.remaining <= 0 && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                Free renewal limit used ({freeRenewalEligibility.used}/{freeRenewalEligibility.limit})
                              </span>
                            )}
                          </div>
                        )
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => setSelectedListingId(ad.id)}
                          className="px-3 py-1.5 min-h-[36px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          title="Preview full advertisement"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>

                        {!isPending && userSubscription?.isActive && canPostAds && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingListing(ad);
                                setIsPostingAd(true);
                              }}
                              className="px-3 py-1.5 min-h-[36px] bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                              title="Edit product details for free under active package"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Free</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplacingListing(ad);
                                setIsPostingAd(true);
                              }}
                              className="px-3 py-1.5 min-h-[36px] bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                              title="Replace this product in the same slot without extra fee"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Replace</span>
                            </button>
                          </>
                        )}

                        {/* Boost to Homepage Banner */}
                        {!isExpired && ad.status === 'active' && (() => {
                          const isBoostLive = Boolean(
                            ad.isBoosted &&
                              ad.isBannerActive !== false &&
                              (!ad.boostExpiresAt || new Date(ad.boostExpiresAt).getTime() > Date.now())
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                if (!canPostAds) {
                                  addToast('Boosting advertisements is restricted on your account.', 'error');
                                  return;
                                }
                                setBoostingAd(ad);
                              }}
                              className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0 border ${
                                !canPostAds
                                  ? 'bg-slate-200 text-slate-500 border-slate-300'
                                  : isBoostLive
                                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                                    : 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700'
                              }`}
                              style={!canPostAds ? undefined : {
                                backgroundColor: isBoostLive ? '#fef3c7' : '#d97706',
                                color: isBoostLive ? '#78350f' : '#ffffff',
                                borderColor: isBoostLive ? '#fcd34d' : '#b45309'
                              }}
                              title={canPostAds ? 'Display on homepage rotating promotional banner' : 'Boosting restricted'}
                            >
                              {!canPostAds ? <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" /> : <Flame className="w-3.5 h-3.5 shrink-0" />}
                              <span>{!canPostAds ? 'Restricted' : isBoostLive ? 'Boosted (Active)' : 'Boost'}</span>
                            </button>
                          );
                        })()}

                        {/* Toggle Sold */}
                        {!isPending && (
                          <button
                            onClick={() => handleAction(ad.id, ad.status === 'sold' ? 'activate' : 'mark_sold')}
                            className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                              ad.status === 'sold'
                                ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {ad.status === 'sold' ? 'Sold' : 'Mark Sold'}
                          </button>
                        )}

                        {/* Pause / Resume */}
                        {!isPending && ad.status !== 'expired' && ad.status !== 'sold' && (
                          <button
                            onClick={() => handleAction(ad.id, ad.status === 'paused' ? 'activate' : 'pause')}
                            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                            title={ad.status === 'paused' ? 'Activate Ad' : 'Pause Ad'}
                          >
                            {ad.status === 'paused' ? (
                              <Play className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Pause className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </button>
                        )}

                        {/* Delete button */}
                        <button
                          onClick={() => isPending ? handleDeletePendingDraft(ad.id) : handleDeleteListing(ad)}
                          className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          title={isPending ? 'Discard Draft' : 'Delete Advertisement'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

                    {totalListingPages > 1 && (
                      <div className="p-3 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs">
                        <span className="text-slate-600 font-semibold tabular-nums">
                          Showing <strong>{((currentListingPage - 1) * SELLER_PAGE_SIZE) + 1}</strong> - <strong>{Math.min(currentListingPage * SELLER_PAGE_SIZE, currentFilteredListings.length)}</strong> of <strong>{currentFilteredListings.length}</strong> ads
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={currentListingPage <= 1}
                            onClick={() => setListingsPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Prev</span>
                          </button>
                          <span className="px-2 font-bold tabular-nums text-slate-800">
                            Page {currentListingPage} of {totalListingPages}
                          </span>
                          <button
                            type="button"
                            disabled={currentListingPage >= totalListingPages}
                            onClick={() => setListingsPage((p) => Math.min(totalListingPages, p + 1))}
                            className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                          >
                            <span>Next</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Tab Content: Fast In-App Messages */}
      {activeTab === 'inquiries' && currentUser && (
        <div className={`fixed inset-0 z-[90] !w-screen !h-[100dvh] !min-h-0 !max-h-none !rounded-none !border-0 bg-white overflow-hidden shadow-xs grid grid-cols-1 md:static md:!w-full md:!rounded-2xl md:!border md:grid-cols-[minmax(250px,340px)_minmax(0,1fr)] ${selectedConversation ? "md:!h-[calc(100dvh-210px)] md:!min-h-[440px] md:!max-h-[780px]" : "md:!h-[calc(100dvh-300px)] md:!min-h-[320px] md:!max-h-[560px]"}`}>
          {/* Conversation list: sidebar on desktop, first screen on mobile */}
          <aside className={`min-h-0 min-w-0 flex flex-col border-r border-slate-200 bg-white ${selectedConversation ? 'hidden md:flex' : 'flex'}`}>
            <div className="bg-emerald-800 text-white px-3 sm:px-4 py-3 sm:py-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => { setActiveTab('overview' as any); closeDashboardDrawer(); }}
                  aria-label="Back to dashboard"
                  className="md:hidden w-9 h-9 shrink-0 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold">Kumpi <span className="text-emerald-200">Market</span></h3>
                <p className="text-[10px] sm:text-xs text-emerald-100 mt-0.5">Your marketplace conversations</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => api.getConversations(currentUser).then(setConversations).catch(() => {})}
                className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                Refresh
              </button>
            </div>
            <div className="p-2.5 border-b border-slate-100">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="search"
                  value={conversationSearch}
                  onChange={(e) => setConversationSearch(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full h-9 pl-9 pr-3 rounded-full bg-slate-100 border border-transparent focus:border-emerald-500 focus:outline-none text-xs"
                />
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {conversations.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No messages yet.</p>
              ) : (
                conversations
                  .filter((conv) => {
                    const isBuyer = conv.buyerId === currentUser.id;
                    const otherName = isBuyer ? (conv.sellerName || 'Seller') : (conv.buyerName || 'Buyer');
                    const q = conversationSearch.trim().toLowerCase();
                    return !q || `${otherName} ${conv.listingTitle || ''} ${conv.messages?.[conv.messages.length - 1]?.text || ''}`.toLowerCase().includes(q);
                  })
                  .map((conv) => {
                    const isBuyer = conv.buyerId === currentUser.id;
                    const otherName = isBuyer ? (conv.sellerName || 'Seller') : (conv.buyerName || 'Buyer');
                    const lastMsg = conv.messages[conv.messages.length - 1];
                    const lastSeenAt = Date.parse(conversationSeenAt[conv.id] || '') || 0;
                    const incomingMessageCount = (conv.messages || []).filter((message) =>
                      message.senderId !== currentUser.id && (Date.parse(message.timestamp) || 0) > lastSeenAt
                    ).length;
                    return (
                      <button
                        key={conv.id}
                        data-conversation-id={conv.id}
                        onClick={() => { markConversationSeen(conv); setSelectedConversation(conv); }}
                        onDragOver={(e) => { if (draggedConversationId) e.preventDefault(); }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (!draggedConversationId || draggedConversationId === conv.id) return;
                          setConversations((prev) => {
                            const from = prev.findIndex((item) => item.id === draggedConversationId);
                            const to = prev.findIndex((item) => item.id === conv.id);
                            if (from < 0 || to < 0) return prev;
                            const reordered = [...prev];
                            const [moved] = reordered.splice(from, 1);
                            reordered.splice(to, 0, moved);
                            return reordered;
                          });
                          setDraggedConversationId(null);
                        }}
                        className={`w-full min-w-0 text-left p-3 rounded-xl transition-colors cursor-pointer border ${draggedConversationId === conv.id ? 'opacity-50' : ''} ${selectedConversation?.id === conv.id ? 'bg-emerald-50 border-emerald-200' : 'border-transparent hover:bg-slate-50'}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
                            {(otherName || '?').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <p draggable onDragStart={(e) => { e.stopPropagation(); setDraggedConversationId(conv.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', conv.id); }} onDragEnd={() => setDraggedConversationId(null)} onClick={(e) => e.stopPropagation()} className="font-bold text-xs text-slate-900 truncate cursor-grab active:cursor-grabbing select-none touch-none min-w-0" title="Drag this account name to reorder conversations">{otherName}</p>
                                {incomingMessageCount > 0 && <span aria-label={`${incomingMessageCount} new messages`} className="ml-auto min-w-[19px] h-[19px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">{incomingMessageCount > 99 ? '99+' : incomingMessageCount}</span>}
                              </div>
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">{isBuyer ? 'Seller' : 'Buyer'}</span>
                            </div>
                            <p className="text-[10px] text-emerald-700 font-semibold truncate">{conv.listingTitle}</p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{lastMsg?.text || 'No message yet'}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })
              )}
            </div>
          </aside>

          {/* Chat panel: beside the list on desktop, full-screen on mobile */}
          <section className={`min-h-0 min-w-0 h-full w-full flex-col bg-[#f7faf8] ${selectedConversation ? 'flex' : 'hidden md:flex'}`}>
            {selectedConversation ? (
              <>
                <header className="shrink-0 px-3 sm:px-5 py-3 border-b border-slate-200 bg-white flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedConversation(null)}
                    aria-label="Back to conversations"
                    className="w-9 h-9 shrink-0 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 text-2xl cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
                    {((selectedConversation.buyerId === currentUser.id ? selectedConversation.sellerName : selectedConversation.buyerName) || '?').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm text-slate-900 truncate">
                      {selectedConversation.buyerId === currentUser.id
                        ? (selectedConversation.sellerName || 'Seller')
                        : (selectedConversation.buyerName || 'Buyer')}
                    </h4>
                    <p className="text-[10px] sm:text-xs text-slate-500 truncate">Regarding: {selectedConversation.listingTitle}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
                  </span>
                </header>
                <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain space-y-3 p-3 sm:p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {selectedConversation.messages.map((m) => {
                    const isMe = m.senderId === currentUser.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm break-words shadow-xs ${isMe ? 'bg-emerald-700 text-white rounded-br-sm' : 'bg-white text-slate-900 rounded-bl-sm border border-slate-100'}`}>
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1">
                          {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {!canMessage ? (
                  <div className="shrink-0 p-3 bg-rose-50 border-t border-rose-200 text-xs text-rose-900 flex items-center gap-2 font-semibold">
                    <Lock className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Messaging is restricted on your account. Use the restriction banner at the top of your dashboard to appeal.</span>
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} className="shrink-0 flex gap-2 p-2.5 sm:p-3 border-t border-slate-200 bg-white">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 min-w-0 h-10 sm:h-11 px-4 text-xs sm:text-sm border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || isSendingReply}
                      className="shrink-0 h-10 sm:h-11 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingReply ? 'Sending' : 'Send'}</span>
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="hidden md:flex flex-1 min-h-0 w-full h-full items-center justify-center p-4 text-center">
                <div className="w-full max-w-xs flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <MessageCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs font-bold text-slate-700">Your messages</h3>
                    <p className="text-[11px] leading-4 text-slate-400">Select an account from the list to open the conversation and start chatting.</p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 6. Tab Content: Payment Receipts */}
      {activeTab === 'receipts' && currentUser && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Official Mobile Money & Card Receipts</h3>
              <p className="text-xs text-slate-500">Publication and re-subscription fee receipts</p>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No payment records found.</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px]">
                      <th className="py-2.5">Date</th>
                      <th className="py-2.5">Receipt #</th>
                      <th className="py-2.5">Listing Title</th>
                      <th className="py-2.5">Type</th>
                      <th className="py-2.5">Amount</th>
                      <th className="py-2.5">Provider</th>
                      <th className="py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const totalReceiptPages = Math.max(1, Math.ceil(payments.length / SELLER_PAGE_SIZE));
                      const currentReceiptPage = Math.min(receiptsPage, totalReceiptPages);
                      const pagedPayments = payments.slice((currentReceiptPage - 1) * SELLER_PAGE_SIZE, currentReceiptPage * SELLER_PAGE_SIZE);

                      return pagedPayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                          <td className="py-3 font-mono font-bold text-slate-700">{p.receiptNumber || p.reference}</td>
                          <td className="py-3 font-semibold text-slate-900 truncate max-w-[200px]">{p.listingTitle}</td>
                          <td className="py-3 text-slate-600 capitalize">{p.packageName}</td>
                          <td className="py-3 font-bold text-emerald-700 tabular-nums">UGX {p.amountUgx.toLocaleString()}</td>
                          <td className="py-3 uppercase text-[10px] text-slate-500">{p.provider.replace('_', ' ')}</td>
                          <td className="py-3">
                            <button
                              onClick={() => setSelectedReceipt(p)}
                              className="px-3 py-1.5 min-h-[34px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              View Receipt
                            </button>
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>

              {Math.ceil(payments.length / SELLER_PAGE_SIZE) > 1 && (() => {
                const totalReceiptPages = Math.ceil(payments.length / SELLER_PAGE_SIZE);
                const currentReceiptPage = Math.min(receiptsPage, totalReceiptPages);
                return (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 font-semibold tabular-nums">
                      Page <strong>{currentReceiptPage}</strong> of <strong>{totalReceiptPages}</strong> ({payments.length} receipts)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={currentReceiptPage <= 1}
                        onClick={() => setReceiptsPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        disabled={currentReceiptPage >= totalReceiptPages}
                        onClick={() => setReceiptsPage((p) => Math.min(totalReceiptPages, p + 1))}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}


      {/* 7. Tab Content: Analytics & Leads */}
      {activeTab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Ad Impressions</span>
              <p className="text-3xl font-black text-slate-900 tabular-nums">{totalViews * 4 + 120}</p>
              <p className="text-xs text-slate-500">Searches and category browse appearances</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone Call Inquiries</span>
              <p className="text-3xl font-black text-emerald-700 tabular-nums">{totalPhoneClicks}</p>
              <p className="text-xs text-slate-500">Direct mobile callers reaching out</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">WhatsApp Leads</span>
              <p className="text-3xl font-black text-emerald-600 tabular-nums">{totalWhatsAppClicks}</p>
              <p className="text-xs text-slate-500">Instant WhatsApp chats started</p>
            </div>
          </div>
        </div>
      )}

      {/* 7B. Tab Content: Profile, Optional Seller Verification & Privacy Controls */}
      {activeTab === 'profile' && (() => {
        const regionGroup = UGANDA_REGIONS.find((g) => g.region === editRegion) || UGANDA_REGIONS[0];
        const regionDistricts = regionGroup?.districts || ALL_DISTRICTS;
        const canUploadNationalId = Boolean(
          !currentUser.nationalIdUrl ||
          currentUser.verificationStatus === 'rejected' ||
          currentUser.allowDocumentUpdate === true
        );

        return (
          <div className="space-y-6">
            {/* In-App Messages Shortcut & Inbox inside Profile */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Messages ({conversations.length})</h3>
                    <p className="text-xs text-slate-500">Fast in-app marketplace chats</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('inquiries')}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Open Messages</span>
                </button>
              </div>

              {conversations.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  No conversations yet. Open any listing and send an inquiry to start chatting.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {conversations.slice(0, 6).map((conv) => {
                    const isBuyer = conv.buyerId === currentUser.id;
                    const otherName = isBuyer ? (conv.sellerName || 'Seller') : (conv.buyerName || 'Buyer');
                    const lastMsg = conv.messages[conv.messages.length - 1];
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => {
                          markConversationSeen(conv);
                          setSelectedConversation(conv);
                          setActiveTab('inquiries');
                        }}
                        className="text-left p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-slate-900 truncate">{otherName}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {new Date(conv.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-emerald-700 truncate">{conv.listingTitle}</p>
                        <p className="text-[11px] text-slate-600 truncate mt-0.5">{lastMsg?.text || 'Tap to chat'}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-300 p-4 sm:p-5">
              <div className="flex items-center gap-3 min-w-0">
                        <ProtectedKycImage
                          src={currentUser.avatarUrl}
                          alt={currentUser.name}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-slate-300 shrink-0 bg-slate-100"
                          fallback={
                            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-emerald-700 text-white font-black text-lg sm:text-xl flex items-center justify-center shrink-0">
                              {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'M'}
                            </div>
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight truncate">
                              {currentUser.accountType === 'business' && currentUser.businessName
                                ? currentUser.businessName
                                : currentUser.name}
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {currentUser.accountType === 'business' ? 'Business Account' : 'Regular Account'}
                            </span>
                            {currentUser.isVerified && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-blue-50 text-blue-900 border border-blue-200">
                                <img src="/assets/aistudio/image_4af1c5f2.png" alt="Verified" className="w-3.5 h-3.5 object-contain" />
                                <span>Verified Badge</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            <strong className="text-slate-800">{currentUser.email}</strong>
                            {currentUser.phone && ` · ${currentUser.phone}`}
                            {currentUser.district && ` · ${currentUser.district}`}
                          </p>
                        </div>
                      </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Changeable Account Details */}
              <form onSubmit={handleSaveProfileChanges} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-sm font-black text-slate-900">Update My Information</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your phone number, WhatsApp, location, and profile photo directly. Your profile phone number is also used as your fixed withdrawal number.
                  </p>
                </div>

                <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <ProtectedKycImage
                    src={editAvatarPreview}
                    alt="Profile photo"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-300 shrink-0 bg-white"
                    fallback={
                      <div className="w-16 h-16 rounded-xl bg-emerald-600 text-white font-black text-xl flex items-center justify-center shrink-0">
                        {currentUser.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                    }
                  />
                  <div className="space-y-1.5">
                    <label className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-800 transition-colors ${isProcessingProfilePhoto ? 'opacity-60' : 'cursor-pointer'}`}>
                      {isProcessingProfilePhoto ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                          <span>Scanning Photo...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Change Profile Photo (Optional)</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isProcessingProfilePhoto}
                        onChange={handleProfilePhotoChange}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10px] text-slate-500">
                      Optional • Standardized automatically to {STANDARD_IMAGE_WIDTH}×{STANDARD_IMAGE_HEIGHT} JPEG.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account Type</label>
                    <select
                      value={editAccountType}
                      disabled={currentUser?.role !== 'admin'}
                      onChange={(e) => setEditAccountType(e.target.value as 'regular' | 'business')}
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-semibold disabled:opacity-65 disabled:cursor-not-allowed"
                    >
                      <option value="regular">Regular Account</option>
                      <option value="business">Business Account (Unlocks Pro/Golden/Diamond)</option>
                    </select>
                    {currentUser?.role !== 'admin' && (
                      <p className="text-[10px] text-slate-500 mt-1">
                        Switching between Regular and Business requires admin approval.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={e => {
                        setEditName(e.target.value);
                        setEditOwnerFullName(e.target.value);
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {editAccountType === 'business' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Shop Name</label>
                    <input
                      type="text"
                      value={editBusinessName}
                      onChange={e => setEditBusinessName(e.target.value)}
                      placeholder="e.g. Kampala Gadget Masters Ltd"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={editPhone}
                      onChange={e => setEditPhone(e.target.value)}
                      placeholder="Enter your MTN or Airtel number"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                    <input
                      type="tel"
                      value={editWhatsapp}
                      onChange={e => setEditWhatsapp(e.target.value)}
                      placeholder="Optional"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Region</label>
                    <select
                      value={editRegion}
                      onChange={(e) => {
                        const nextReg = e.target.value;
                        setEditRegion(nextReg);
                        const grp = UGANDA_REGIONS.find((g) => g.region === nextReg);
                        if (grp && grp.districts.length > 0 && !grp.districts.includes(editDistrict)) {
                          setEditDistrict(grp.districts[0]);
                        }
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      {UGANDA_REGIONS.map((grp) => (
                        <option key={grp.region} value={grp.region}>
                          {grp.region}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                    <select
                      value={editDistrict}
                      onChange={e => setEditDistrict(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      {regionDistricts.map(d => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                      {!regionDistricts.includes(editDistrict) && editDistrict && (
                        <option value={editDistrict}>{editDistrict}</option>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Town / Area Details (Optional)</label>
                  <input
                    type="text"
                    value={editLocationDetails}
                    onChange={(e) => setEditLocationDetails(e.target.value)}
                    placeholder="e.g. Ntinda Complex, Ground Floor"
                    className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingProfile || isProcessingProfilePhoto}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Save className={`w-4 h-4 ${isSavingProfile ? 'animate-spin' : ''}`} />
                  <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                </button>
              </form>

              {/* Optional Account Identity Verification */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Optional Account Verification</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Business and Regular accounts wanting a Verified Badge may optionally submit verification details for private administrator review.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                      currentUser.verificationStatus === 'approved' || currentUser.isVerified
                        ? 'bg-emerald-100 text-emerald-800'
                        : currentUser.verificationStatus === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : currentUser.verificationStatus === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {currentUser.isVerified
                      ? 'Verified Badge'
                      : (currentUser.verificationStatus || 'unsubmitted').replace('_', ' ')}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-200/70">
                    <span className="text-slate-500">Registered Email:</span>
                    <span className="font-bold text-slate-900">{currentUser.email}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-200/70">
                    <span className="text-slate-500">Account Type:</span>
                    <span className="font-bold text-slate-900 capitalize">
                      {currentUser.accountType || 'regular'} Account
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-slate-200/70">
                    <span className="text-slate-500">Region &amp; District:</span>
                    <span className="font-bold text-slate-900">
                      {currentUser.region || inferRegionFromDistrict(currentUser.district)} • {currentUser.district}
                    </span>
                  </div>
                  {currentUser.nationalIdNumber && (
                    <div className="flex justify-between gap-2 py-1 border-b border-slate-200/70">
                      <span className="text-slate-500">National ID / NIN:</span>
                      <span className="font-mono font-bold text-slate-800">{currentUser.nationalIdNumber}</span>
                    </div>
                  )}
                  {currentUser.documentsSubmittedAt && (
                    <div className="flex justify-between gap-2 py-1">
                      <span className="text-slate-500">Verification Submitted On:</span>
                      <span className="font-semibold text-slate-700">
                        {new Date(currentUser.documentsSubmittedAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>

                {currentUser.verificationNote && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                    <strong>Admin Review Note:</strong> {currentUser.verificationNote}
                  </div>
                )}

                {currentUser.nationalIdUrl && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Private National ID Record</span>
                      </span>
                      <span className="text-[10px] text-slate-400">Encrypted • Admin Only</span>
                    </div>
                    <div className="aspect-[4/3] max-h-48 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <ProtectedKycImage
                        src={currentUser.nationalIdUrl}
                        alt="Submitted National ID"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                )}

                {canUploadNationalId ? (
                  <form onSubmit={handleSubmitOptionalVerification} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <IdCard className="w-4 h-4 text-emerald-700" />
                        <span>
                          {currentUser.nationalIdUrl ? 'Re-upload National ID' : 'Apply for Verified Badge (Optional)'}
                        </span>
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        National ID Number / NIN (Optional)
                      </label>
                      <input
                        type="text"
                        value={kycIdNumber}
                        onChange={(e) => setKycIdNumber(e.target.value)}
                        placeholder="e.g. CM90012345678X"
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    {kycPhotoDataUrl ? (
                      <div className="relative aspect-[4/3] max-h-44 rounded-lg overflow-hidden border border-emerald-300 bg-white">
                        <img src={kycPhotoDataUrl} alt="National ID preview" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => setKycPhotoDataUrl('')}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shadow"
                          title="Remove selected file"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <label className={`flex flex-col items-center justify-center py-4 px-3 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-white text-center transition-colors ${isProcessingKycPhoto ? 'opacity-60' : 'cursor-pointer'}`}>
                        {isProcessingKycPhoto ? (
                          <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mb-1" />
                        ) : (
                          <Upload className="w-5 h-5 text-emerald-600 mb-1" />
                        )}
                        <span className="text-xs font-bold text-slate-700">
                          {isProcessingKycPhoto ? 'Scanning National ID...' : 'Select National ID Photo'}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Stored privately for manual admin approval • Never shown publicly
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isProcessingKycPhoto}
                          onChange={handleKycPhotoChange}
                          className="hidden"
                        />
                      </label>
                    )}

                    <button
                      type="submit"
                      disabled={!kycPhotoDataUrl || isSubmittingKyc || isProcessingKycPhoto}
                      className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{isSubmittingKyc ? 'Uploading Privately...' : 'Submit for Verified Badge'}</span>
                    </button>
                  </form>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
                    Your submitted verification document is locked for security. Contact an administrator if you need to re-upload your National ID.
                  </div>
                )}
              </div>
            </div>

            {/* Privacy, Data Export & Safety Controls Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <span>Privacy, Data &amp; Account Safety Controls</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review Kumpi Market policies, download a copy of your account data, submit privacy inquiries, or request account deletion.
                  </p>
                </div>
                {currentUser.deletionRequestedAt && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                    Account Deletion Pending
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => openPrivacySafety('privacy')}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Privacy Policy</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPrivacySafety('terms')}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Terms &amp; Conditions</span>
                </button>
                <button
                  type="button"
                  disabled={isExportingData}
                  onClick={handleDownloadMyData}
                  className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left text-xs font-bold text-emerald-900 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{isExportingData ? 'Exporting...' : 'Request My Data'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPrivacySafety('contact')}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Privacy Complaints</span>
                </button>
              </div>

              {/* Request Account Deletion */}
              <div className="pt-2 border-t border-slate-100">
                {currentUser.deletionRequestedAt ? (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Account deletion requested on <strong>{new Date(currentUser.deletionRequestedAt).toLocaleDateString()}</strong>. Our team is reviewing your request.
                  </p>
                ) : showDeleteAccountBox ? (
                  <form onSubmit={handleRequestAccountDeletion} className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5">
                    <p className="text-xs font-bold text-rose-900">Request Permanent Account Deletion</p>
                    <textarea
                      value={deleteAccountReason}
                      onChange={(e) => setDeleteAccountReason(e.target.value)}
                      rows={2}
                      placeholder="Optional reason for leaving..."
                      className="w-full px-3 py-2 text-xs bg-white border border-rose-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDeleteAccountBox(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isDeletingAccount}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        {isDeletingAccount ? 'Submitting...' : 'Confirm Deletion Request'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowDeleteAccountBox(true)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Request Account Deletion</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
        </section>
      </div>

      {/* Renewal / Re-subscription Modal (UGX 2,000 for 30 days) */}
      {renewingAd && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-[365px] sm:max-w-[390px] w-full p-3.5 sm:p-4 shadow-2xl border border-slate-200 space-y-3 animate-scale-up max-h-[76dvh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <RotateCw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Re-subscribe Advertisement</h3>
                  <p className="text-xs text-slate-500">30 Days Renewable Visibility</p>
                </div>
              </div>
              <button
                onClick={() => setRenewingAd(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {Boolean(settings?.freeRenewalEnabled) && freeRenewalEligibility.remaining > 0 ? (
              <div className="p-3.5 bg-teal-50 border-2 border-teal-400 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-teal-950">Free Renewal Promotion Active</span>
                  <span className="text-xs font-black text-teal-800 bg-white px-2 py-0.5 rounded border border-teal-300">
                    FREE ({freeRenewalEligibility.remaining} of {freeRenewalEligibility.limit} left)
                  </span>
                </div>
                <p className="text-[11px] text-teal-900 leading-tight">
                  Claim your promotional free renewal now to extend this ad by <strong>30 more days</strong> with zero payment!
                </p>
                <button
                  type="button"
                  disabled={claimingFreeRenewId === renewingAd.id}
                  onClick={() => handleClaimFreeRenewal(renewingAd)}
                  className="w-full py-2.5 px-4 min-h-[42px] bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>
                    {claimingFreeRenewId === renewingAd.id
                      ? 'Claiming Free Renewal...'
                      : 'Claim Free Renewal (+30 Days)'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900">Ad Re-subscription Fee:</span>
                  <span className="text-base font-black text-emerald-800 tabular-nums">UGX {renewalFeeUgx.toLocaleString()}</span>
                </div>
                <p className="text-[11px] text-emerald-700 leading-tight">
                  Your ad will become publicly visible again for the next <strong>30 days</strong>. You keep all your existing views and past buyer inquiries!
                </p>
              </div>
            )}

            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-700 block">Listing:</span>
              <p className="text-xs text-slate-900 font-semibold line-clamp-1">{renewingAd.title}</p>
              <p className="text-[11px] text-slate-500">District: {renewingAd.district}</p>
            </div>

            {/* Provider Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">Payment Method (UGX {renewalFeeUgx.toLocaleString()} for 30 Days)</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setRenewProvider('jjuma_pay')}
                  className="p-3 min-h-[44px] rounded-xl border border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400 text-xs font-bold flex flex-col justify-between cursor-pointer transition-all text-left"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-5 h-5 rounded-md bg-emerald-700 text-white font-black text-[10px] flex items-center justify-center shrink-0">JP</span>
                    <span className="font-extrabold text-xs">Jjuma Pay (Direct Payment API)</span>
                  </div>
                  <div className="text-[10px] text-slate-600 font-normal">Direct MTN MoMo & Airtel Money STK/PIN prompt</div>
                </button>
              </div>
            </div>

            {/* Jjuma Pay Native In-App Renewal Checkout */}
            {renewProvider === 'jjuma_pay' ? (
              <div className="space-y-3 pt-1">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Money Number</label>
                    <input
                      type="tel"
                      value={renewPhone}
                      onChange={(e) => setRenewPhone(e.target.value)}
                      placeholder="e.g. 0772 123 456"
                      className="w-full px-3 py-2.5 min-h-[42px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold text-slate-900"
                    />
                  </div>
                </div>

                {renewPayInfo ? (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-[11px] text-amber-900 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                      <span>
                        {renewPayInfo.redirectRequired
                          ? 'Complete Jjuma Pay Authorization'
                          : 'Waiting for Mobile Money PIN Confirmation'}
                      </span>
                    </div>
                    <p>{renewPayInfo.message || `Check ${renewPhone} and enter your Mobile Money PIN. This modal auto-detects confirmation.`}</p>
                    {renewPayInfo.redirectRequired && renewPayInfo.checkoutUrl && (
                      <a
                        href={renewPayInfo.checkoutUrl}
                        target={typeof window !== 'undefined' && window.self === window.top ? '_self' : '_blank'}
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold"
                      >
                        <span>Continue to Jjuma Pay Secure Checkout</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ) : null}

                <button
                  type="button"
                  disabled={isInitiatingJjumaRenew}
                  onClick={handleStartJjumaRenewalPay}
                  className="w-full py-2.5 px-4 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  {isInitiatingJjumaRenew ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Connecting to Jjuma Pay...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>
                        Pay UGX {(renewQuote?.totalToPay || renewalFeeUgx).toLocaleString()} Now
                      </span>
                    </>
                  )}
                </button>

                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Verify Renewal Status (or enter Jjuma reference)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={renewRefInput}
                      onChange={(e) => setRenewRefInput(e.target.value)}
                      placeholder="Optional: TXN-... or reference"
                      className="flex-1 min-h-[42px] px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono bg-white"
                    />
                    <button
                      type="button"
                      disabled={isVerifyingJjumaRenew}
                      onClick={() => handleConfirmJjumaRenewal()}
                      className="px-4 py-2 min-h-[42px] bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                    >
                      {isVerifyingJjumaRenew ? (
                        <>
                          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Your ad will be immediately activated for 30 days once payment is confirmed.
                  </p>
                </div>
              </div>
            ) : (
              /* Phone Number for Direct USSD */
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Mobile Money Phone Number (MTN / Airtel)
                </label>
                <input
                  type="text"
                  value={renewPhone}
                  onChange={(e) => setRenewPhone(e.target.value)}
                  placeholder="e.g. 0772 123 456 or +256..."
                  className="w-full min-h-[42px] px-4 py-2.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRenewingAd(null)}
                className="px-4 py-2 min-h-[42px] text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Close
              </button>
              {renewProvider !== 'jjuma_pay' && (
                <button
                  type="button"
                  disabled={isProcessingRenew || !renewPhone.trim()}
                  onClick={handleRenewAd}
                  className="px-5 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{isProcessingRenew ? 'Processing Renewal...' : `Pay UGX ${renewalFeeUgx.toLocaleString()} via MoMo`}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official Payment Receipt Modal */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-[360px] sm:max-w-[385px] w-full p-4 shadow-2xl border border-slate-200 space-y-3 max-h-[76dvh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-sm text-slate-900">Official Payment Receipt</h3>
              </div>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Receipt Number:</span>
                <span className="font-mono font-bold text-slate-900">{selectedReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Reference:</span>
                <span className="font-mono text-slate-700">{selectedReceipt.reference}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Item:</span>
                <span className="font-semibold text-slate-900 truncate max-w-[200px]">{selectedReceipt.listingTitle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Package:</span>
                <span className="capitalize font-semibold text-slate-800">{selectedReceipt.packageName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Provider:</span>
                <span className="uppercase text-slate-700">{selectedReceipt.provider.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Amount Paid:</span>
                <span className="text-base font-black text-emerald-700 tabular-nums">
                  UGX {selectedReceipt.amountUgx.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Date & Time:</span>
                <span className="text-slate-700">{new Date(selectedReceipt.createdAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="pt-3">
              <button
                onClick={() => setSelectedReceipt(null)}
                className="w-full py-2.5 min-h-[42px] bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Pending Payment & PIN Auto-Detection Modal */}
      {verifyingPendingAd && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-[365px] sm:max-w-[390px] w-full p-4 shadow-2xl border border-slate-200 space-y-3 animate-scale-up text-slate-800 max-h-[76dvh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                  <CreditCard className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900">Pending Payment Verification</h3>
                  <p className="text-xs text-slate-500">Auto-Detecting Mobile Money PIN</p>
                </div>
              </div>
              <button
                onClick={() => setVerifyingPendingAd(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ad summary */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Advertisement:</span>
                <span className="font-black text-slate-900 truncate max-w-[220px]">
                  {verifyingPendingAd.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Posting Fee (30 Days):</span>
                <span className="font-black text-emerald-700 tabular-nums">
                  UGX {getPackageFeeForAd(verifyingPendingAd).toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-500">Payment Phone:</span>
                <span className="font-mono font-bold text-slate-900">
                  {verifyingPendingAd.paymentPhone || verifyingPendingAd.sellerPhone || 'MTN / Airtel'}
                </span>
              </div>
            </div>

            {/* Live Auto-Detection Radar Box */}
            <div className="p-4 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex items-center justify-center w-5 h-5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-600"></span>
                </div>
                <h4 className="text-xs font-black text-amber-950 uppercase tracking-wider">
                  Listening for PIN Entry on Your Phone...
                </h4>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                A Mobile Money authorization prompt has been dispatched to <strong className="font-mono font-bold text-slate-900">{verifyingPendingAd.paymentPhone || verifyingPendingAd.sellerPhone}</strong>. Check your phone screen, enter your PIN, and the system will automatically activate your ad without waiting.
              </p>
              <div className="text-[11px] text-amber-900 bg-amber-100/70 p-2 rounded-lg border border-amber-200/80 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>Strict Isolation: This ad is hidden from public view until PIN is confirmed.</span>
              </div>
            </div>

            {/* Manual confirm button if user already tapped PIN on their handset */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={isVerifyingPendingPin}
                onClick={handleConfirmPendingPin}
                className="w-full py-3 min-h-[44px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isVerifyingPendingPin ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Detecting PIN Entry...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    <span>I Have Entered My PIN / Verify Now</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setVerifyingPendingAd(null)}
                  className="min-h-[38px] px-2 text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                >
                  Close & Pay Later
                </button>

                <button
                  type="button"
                  onClick={() => handleDeletePendingDraft(verifyingPendingAd.id)}
                  className="min-h-[38px] px-2 text-rose-600 hover:text-rose-700 font-semibold cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Discard Draft</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Delete Confirmation Modal (In-App Dialog, No window.confirm) */}
      {listingToDelete && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 shadow-2xl border border-rose-200 space-y-3 animate-scale-up text-slate-800 my-auto">
            <div className="flex items-center gap-2.5 text-rose-600 font-bold text-sm">
              <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-rose-600" />
              </div>
              <span>Delete Advertisement</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to permanently delete <strong>"{listingToDelete.title}"</strong>? This will remove it from all buyer feeds and searches.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setListingToDelete(null)}
                disabled={isDeletingListing}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteListing}
                disabled={isDeletingListing}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {isDeletingListing ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boost Listing Modal */}
      {boostingAd && (
        <BoostListingModal
          listing={boostingAd}
          onClose={() => setBoostingAd(null)}
          onSuccess={() => {
            setBoostingAd(null);
            loadDashboardData();
          }}
        />
      )}
    </div>
  );
};
