import React, { useState, useEffect, useRef } from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { api, getAlternateImageUrl, normalizeImageUrl } from '../lib/api';
import {
  X,
  Phone,
  MessageCircle,
  Heart,
  Bell,
  Share2,
  Flag,
  CheckCircle2,
  MapPin,
  Calendar,
  Eye,
  Send,
  ShieldAlert,
  ArrowRight,
  Copy,
  Check,
  Trash2,
  Pencil,
  ImageOff,
  Flame
} from 'lucide-react';
import { ListingCard } from './ListingCard';
import { BoostListingModal } from './BoostListingModal';
import { CallbackRequestModal } from './CallbackRequestModal';
import { LiquidLoadingOverlay } from './LiquidLoadingOverlay';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.16 12.04 20.16C10.56 20.16 9.13 19.76 7.89 19.03L7.59 18.85L4.47 19.67L5.3 16.63L5.1 16.31C4.31 15.05 3.8 13.51 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67ZM9.11 7.51C8.94 7.51 8.67 7.57 8.44 7.82C8.21 8.07 7.56 8.68 7.56 9.93C7.56 11.18 8.47 12.39 8.6 12.56C8.73 12.73 10.4 15.3 12.96 16.41C13.57 16.67 14.04 16.83 14.42 16.95C15.03 17.14 15.58 17.11 16.02 17.05C16.51 16.98 17.53 16.43 17.74 15.84C17.95 15.25 17.95 14.75 17.89 14.64C17.83 14.53 17.66 14.47 17.41 14.34C17.16 14.22 15.93 13.61 15.7 13.53C15.47 13.45 15.31 13.41 15.14 13.66C14.97 13.91 14.49 14.47 14.35 14.64C14.2 14.81 14.06 14.83 13.81 14.7C13.56 14.58 12.52 14.24 11.28 13.14C10.32 12.28 9.68 11.22 9.49 10.89C9.3 10.56 9.47 10.38 9.6 10.25C9.71 10.14 9.85 9.96 9.98 9.81C10.11 9.66 10.15 9.56 10.23 9.39C10.31 9.22 10.27 9.07 10.21 8.95C10.15 8.83 9.68 7.68 9.49 7.2C9.3 6.74 9.11 6.8 8.96 6.8C8.82 6.8 8.65 6.79 8.48 6.79L9.11 7.51Z"/>
  </svg>
);

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24V15.563H7.078V12.073H10.125V9.413C10.125 6.388 11.917 4.717 14.658 4.717C15.97 4.717 17.344 4.953 17.344 4.953V7.931H15.83C14.339 7.931 13.875 8.862 13.875 9.819V12.073H17.203L16.671 15.563H13.875V24C19.612 23.094 24 18.1 24 12.073Z"/>
  </svg>
);

const TwitterXIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

export const ListingDetailModal: React.FC = () => {
  const {
    selectedListingId,
    setSelectedListingId,
    toggleFavorite,
    isFavorite,
    addPriceAlert,
    removePriceAlert,
    isPriceAlertActive,
    checkPriceAlerts,
    openPrivacySafety,
    currentUser,
    setReportListingTarget,
    addToast,
    setCurrentView,
    triggerDataRefresh
  } = useApp();

  const [listing, setListing] = useState<Advertisement | null>(null);
  const [similar, setSimilar] = useState<Advertisement[]>([]);
  const [, setSellerListings] = useState<Advertisement[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBoostModalOpen, setIsBoostModalOpen] = useState(false);
  const [showContactOptions, setShowContactOptions] = useState(false);
  const [showCallbackRequest, setShowCallbackRequest] = useState(false);
  const [isStartingInAppChat, setIsStartingInAppChat] = useState(false);
  const [listingRatings, setListingRatings] = useState<any>(null);
  const [productRatingInput, setProductRatingInput] = useState(0);
  const [sellerRatingInput, setSellerRatingInput] = useState(0);
  const [isSavingRating, setIsSavingRating] = useState(false);

  const isAdmin = Boolean(currentUser && (currentUser.role === 'admin' || currentUser.email?.toLowerCase().trim() === 'saviorquest3@gmail.com'));
  const currentUid = (currentUser as any)?.uid;
  const isOwner = Boolean(
    currentUser &&
      listing?.sellerId &&
      (currentUser.id === listing.sellerId || (currentUid && currentUid === listing.sellerId))
  );
  const isAccountLocked = Boolean(
    currentUser &&
      !isAdmin &&
      (currentUser.accountStatus === 'banned' || currentUser.accountStatus === 'suspended')
  );
  const canPostAds = !currentUser || isAdmin || (!isAccountLocked && currentUser.permissions?.canPostAds !== false);
  const canMessageSeller = !currentUser || isAdmin || (!isAccountLocked && currentUser.permissions?.canMessage !== false);
  const canContactSellers = !currentUser || isAdmin || (!isAccountLocked && currentUser.permissions?.canContactSellers !== false);

  const canDelete = isAdmin || isOwner;
  const expMs = listing?.expiresAt ? new Date(listing.expiresAt).getTime() : NaN;
  const isListingExpired = Boolean(Number.isFinite(expMs) && expMs <= Date.now());
  const canBoostListing = Boolean((isAdmin || isOwner) && canPostAds && listing && listing.status === 'active' && !isListingExpired);
  const isAlreadyBoosted = Boolean(
    listing?.isBoosted &&
      listing?.isBannerActive !== false &&
      (!listing?.boostExpiresAt || new Date(listing.boostExpiresAt).getTime() > Date.now())
  );

  const handleExecuteDelete = async () => {
    if (!listing || isDeleting) return;

    setIsDeleting(true);
    try {
      await api.deleteListing(listing.id, currentUser);
      addToast(`Listing "${listing.title}" permanently deleted!`, 'success');
      setSelectedListingId(null);
      setShowDeleteConfirm(false);
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete listing', 'error');
      setIsDeleting(false);
    }
  };
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [mainImgFailed, setMainImgFailed] = useState(false);
  const [mainImgAltTried, setMainImgAltTried] = useState(false);
  const [inquiryText, setInquiryText] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [isPhoneRevealed, setIsPhoneRevealed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setMainImgFailed(false);
    setMainImgAltTried(false);
  }, [listing?.id, activeImageIndex]);

  // Admin price editing state
  const [isAdminEditingPrice, setIsAdminEditingPrice] = useState(false);
  const [adminEditPriceVal, setAdminEditPriceVal] = useState<number>(0);
  const [isSavingDetailPrice, setIsSavingDetailPrice] = useState(false);

  const handleSaveDetailPrice = async () => {
    if (!listing || !currentUser) return;
    setIsSavingDetailPrice(true);
    try {
      await api.updateListing(listing.id, { price: Number(adminEditPriceVal) }, currentUser);
      setListing(prev => prev ? { ...prev, price: Number(adminEditPriceVal) } : null);
      setIsAdminEditingPrice(false);
      addToast(`Listing price updated to UGX ${Number(adminEditPriceVal).toLocaleString()}!`, 'success');
      triggerDataRefresh();
    } catch (err: any) {
      addToast(err?.message || 'Failed to update listing price', 'error');
    } finally {
      setIsSavingDetailPrice(false);
    }
  };

  useEffect(() => {
    if (!selectedListingId) {
      setListing(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);

    // Instantly hydrate from local memory/cache (<1ms)
    let foundInCache = false;
    try {
      const cached = localStorage.getItem('findit_cached_listings');
      if (cached) {
        const list: Advertisement[] = JSON.parse(cached);
        const match = list.find((a: Advertisement) => a && a.id === selectedListingId);
        const viewerIsOwnerOrAdmin = Boolean(
          currentUser && (currentUser.role === 'admin' || (match && match.sellerId === currentUser.id))
        );
        if (match && (((match as any).sellerSuspended !== true && match.status === 'active') || viewerIsOwnerOrAdmin)) {
          foundInCache = true;
          const normMatch = {
            ...match,
            images: Array.isArray(match.images) && match.images.length > 0
              ? match.images.map(normalizeImageUrl)
              : [normalizeImageUrl(undefined)]
          };
          setListing(normMatch);
          const sim = list
            .filter((a: Advertisement) => a && a.id !== match.id && a.categoryId === match.categoryId && a.status === 'active' && (a as any).sellerSuspended !== true)
            .slice(0, 4)
            .map(s => ({
              ...s,
              images: Array.isArray(s.images) && s.images.length > 0 ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
            }));
          const sellerL = list
            .filter((a: Advertisement) => a && a.id !== match.id && a.sellerId === match.sellerId && a.status === 'active' && (a as any).sellerSuspended !== true)
            .slice(0, 4)
            .map(s => ({
              ...s,
              images: Array.isArray(s.images) && s.images.length > 0 ? s.images.map(normalizeImageUrl) : [normalizeImageUrl(undefined)]
            }));
          setSimilar(sim);
          setSellerListings(sellerL);
          setActiveImageIndex(0);
          setIsPhoneRevealed(false);
        }
      }
    } catch {}

    if (!foundInCache) {
      setIsLoading(true);
    }

    api.getListingDetails(selectedListingId, currentUser)
      .then((data) => {
        if (data?.listing) {
          setListing(data.listing);
          if (Array.isArray(data.similar) && data.similar.length > 0) {
            setSimilar(data.similar);
          }
          if (Array.isArray(data.sellerListings) && data.sellerListings.length > 0) {
            setSellerListings(data.sellerListings);
          }
        }
      })
      .catch((err) => {
        const msg = String(err?.message || '').toLowerCase();
        const unavailable = err?.status === 404 || err?.status === 403 || msg.includes('not found') || msg.includes('available');
        if (!foundInCache || unavailable) {
          try {
            const cachedRaw = localStorage.getItem('findit_cached_listings');
            if (cachedRaw) {
              const parsed = JSON.parse(cachedRaw);
              if (Array.isArray(parsed)) {
                localStorage.setItem('findit_cached_listings', JSON.stringify(parsed.filter((l: any) => l?.id !== selectedListingId)));
              }
            }
          } catch {}
          setListing(null);
          addToast(err?.message || 'Listing is no longer available', 'error');
          setSelectedListingId(null);
        }
      })
      .finally(() => setIsLoading(false));
  }, [selectedListingId]);
  
  useEffect(() => {
    if (listing?.id) checkPriceAlerts([listing]);
  }, [listing?.id, listing?.price]);

  useEffect(() => {
    if (!listing?.id) { setListingRatings(null); return; }
    let cancelled = false;
    let initialRatingLoaded = false;
    const refreshRatings = () => {
      api.getListingRatings(listing.id).then((data) => {
        if (cancelled || !data?.success) return;
        setListingRatings(data);
        if (!initialRatingLoaded) {
          setProductRatingInput(Number(data.myRating?.productRating || 0));
          setSellerRatingInput(Number(data.myRating?.sellerRating || 0));
          initialRatingLoaded = true;
        }
      }).catch(() => {});
    };
    refreshRatings();
    // Keep the counts and bars fresh while the product detail is open.
    const refreshTimer = window.setInterval(refreshRatings, 10000);
    return () => { cancelled = true; window.clearInterval(refreshTimer); };
  }, [listing?.id]);


  const handleRateImmediately = async (dimension: 'product' | 'seller', stars: number) => {
    if (!listing || !currentUser) {
      addToast('Please sign in to rate.', 'info');
      return;
    }
    if (isSavingRating) return;
    const previousProduct = productRatingInput;
    const previousSeller = sellerRatingInput;
    if (dimension === 'product') setProductRatingInput(stars);
    else setSellerRatingInput(stars);
    setIsSavingRating(true);
    try {
      await api.submitListingRating({
        listingId: listing.id,
        productRating: dimension === 'product' ? stars : null,
        sellerRating: dimension === 'seller' ? stars : null
      });
      const refreshed = await api.getListingRatings(listing.id);
      if (refreshed?.success) setListingRatings(refreshed);
      addToast('Rating saved.', 'success');
    } catch (err: any) {
      setProductRatingInput(previousProduct);
      setSellerRatingInput(previousSeller);
      addToast(err?.message || 'Unable to save your rating. Please try again.', 'error');
    } finally {
      setIsSavingRating(false);
    }
  };

  // Track whether this detail view was opened from inside the app or by a direct URL.
  const openedFromInAppRef = useRef(false);
  // Keep the existing listing detail modal addressable as a shareable page URL.
  // Closing a direct link falls back to Marketplace; in-app opens return to their previous page.
  useEffect(() => {
    const isProductPath = /^\/product\/[^/]+\/?$/.test(window.location.pathname);
    if (selectedListingId) {
      const nextPath = `/product/${encodeURIComponent(selectedListingId)}`;
      if (window.location.pathname !== nextPath) {
        openedFromInAppRef.current = true;
        window.history.pushState({ ...(window.history.state || {}), kmuProduct: selectedListingId }, '', nextPath);
      }
      return;
    }
    if (isProductPath) {
      if (openedFromInAppRef.current) {
        openedFromInAppRef.current = false;
        window.history.back();
      } else {
        // A product URL opened directly has no in-app page to return to.
        const fallbackState = { ...(window.history.state || {}), kmuApp: true, kmuView: 'recent_ads' };
        window.history.replaceState(fallbackState, document.title, '/marketplace');
        window.dispatchEvent(new PopStateEvent('popstate', { state: fallbackState }));
      }
    }
  }, [selectedListingId]);


  useEffect(() => {
    if (listing) {
      const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
      const title = `${listing.title} - UGX ${priceDisplay} | Kumpi Market Uganda`;
      const description = `Buy ${listing.title} for UGX ${priceDisplay} (${listing.priceType || 'negotiable'}) in ${listing.district || 'Uganda'}. Connect directly with verified sellers on Kumpi Market Uganda.`;
      const rawFirst = Array.isArray(listing.images) ? listing.images.find((u) => typeof u === 'string' && u.trim() && !u.startsWith('data:')) : '';
      const normalized = rawFirst ? normalizeImageUrl(rawFirst) : '';
      const image = normalized
        ? normalized.startsWith('/')
          ? `https://www.kumpimarketuganda.com${normalized}`
          : normalized
        : 'https://www.kumpimarketuganda.com/assets/aistudio/Gradient_Circular_Commerce_Emblem_8bbda444.png';
      const url = `https://www.kumpimarketuganda.com/?ad=${encodeURIComponent(listing.id)}`;

      document.title = title;
      const setMeta = (property: string, content: string, isName = false) => {
        const attr = isName ? `name="${property}"` : `property="${property}"`;
        let el = document.querySelector(`meta[${attr}]`);
        if (!el) {
          el = document.createElement('meta');
          if (isName) el.setAttribute('name', property);
          else el.setAttribute('property', property);
          document.head.appendChild(el);
        }
        el.setAttribute('content', content);
      };

      const canonicalEl = document.querySelector('link[rel="canonical"]');
      if (canonicalEl) canonicalEl.setAttribute('href', url);

      setMeta('description', description, true);
      setMeta('og:title', title);
      setMeta('og:description', description);
      setMeta('og:image', image);
      setMeta('og:image:secure_url', image);
      setMeta('og:image:alt', listing.title || 'Kumpi Market Uganda');
      setMeta('og:url', url);
      setMeta('twitter:url', url, true);
      setMeta('twitter:title', title, true);
      setMeta('twitter:description', description, true);
      setMeta('twitter:image', image, true);
      setMeta('twitter:image:alt', listing.title || 'Kumpi Market Uganda', true);
    }
  }, [listing]);

  if (!selectedListingId) return null;

  const favorite = listing ? isFavorite(listing.id) : false;

  const getShareDetails = () => {
    if (!listing) return { url: '', text: '', title: '' };
    // Always share the canonical production URL so social crawlers reach the
    // Cloudflare Worker that generates this listing's server-side Open Graph tags.
    const url = `https://www.kumpimarketuganda.com/?ad=${encodeURIComponent(listing.id)}`;
    const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
    const title = `${listing.title} - UGX ${priceDisplay}`;
    const text = `Check out this listing on Kumpi Market Uganda:
*${listing.title}*
Price: UGX ${priceDisplay} (${listing.priceType || 'negotiable'})
Location: ${listing.district}${listing.town ? `, ${listing.town}` : ''}

View the full post and pictures:`;
    return { url, text, title };
  };

  const handleCall = () => {
    if (!listing) return;
    if (!canContactSellers) {
      addToast('Calling sellers is currently restricted on your account.', 'error');
      return;
    }
    setIsPhoneRevealed(true);
    api.trackContact(listing.id, 'phone').catch(() => {});
    window.location.href = `tel:${listing.sellerPhone}`;
  };

  const handleWhatsApp = () => {
    if (!listing) return;
    if (!canContactSellers) {
      addToast('Contacting sellers on WhatsApp is currently restricted on your account.', 'error');
      return;
    }
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const rawPhone = listing.sellerWhatsapp || listing.sellerPhone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const seller = listing.sellerName || 'Seller';
    const title = listing.title || 'Listing';
    const text = encodeURIComponent(`Hello ${seller}, I am contacting you regarding your listing "${title}" on Kumpi Market Uganda. Is it still available?`);
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleOpenContactOptions = () => {
    if (!listing) return;
    if (!canContactSellers && !canMessageSeller) {
      addToast('Contacting this seller is restricted on your account.', 'error');
      return;
    }
    setShowContactOptions(true);
  };

  const handleInAppChat = async () => {
    if (!listing) return;
    if (!currentUser) {
      setShowContactOptions(false);
      addToast('Please sign in to chat with the seller.', 'info');
      return;
    }
    if (!canMessageSeller) {
      addToast('Messaging is currently restricted on your account.', 'error');
      return;
    }
    setIsStartingInAppChat(true);
    try {
      const conversation = await api.createConversation(listing.id, `Hello, I am interested in your listing "${listing.title || 'item'}". Is it still available?`, currentUser, listing);
      api.trackContact(listing.id, 'message').catch(() => {});
      setShowContactOptions(false);
      window.history.pushState({ ...(window.history.state || {}), kmuApp: true, kmuView: 'inbox', kmuInbox: true }, '', `/inbox/messages/${encodeURIComponent(conversation.id)}`);
      setCurrentView('inbox');
    } catch (err: any) {
      addToast(err?.message || 'Unable to start the in-app chat. Please try again.', 'error');
    } finally {
      setIsStartingInAppChat(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { text, url } = getShareDetails();
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${text}
${url}`)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    addToast('Opening WhatsApp to share ad...', 'info');
  };

  const handleShareFacebook = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { url, title } = getShareDetails();
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(title)}`;
    window.open(fbUrl, '_blank', 'noopener,noreferrer,width=620,height=520');
    addToast('Opening Facebook to share ad...', 'info');
  };

  const handleShareTwitter = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { url, title } = getShareDetails();
    const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
    window.open(twUrl, '_blank', 'noopener,noreferrer,width=620,height=520');
  };

  const handleShareTelegram = () => {
    if (!listing) return;
    api.trackContact(listing.id, 'share').catch(() => {});
    const { url, title } = getShareDetails();
    const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
    window.open(telegramUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyLink = () => {
    if (!listing) return;
    const { url } = getShareDetails();
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    api.trackContact(listing.id, 'share').catch(() => {});
    addToast('Ad link copied to clipboard!', 'success');
  };

  const handleNativeShare = async () => {
    if (!listing) return;
    const { url, text, title } = getShareDetails();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text,
          url
        });
        api.trackContact(listing.id, 'share').catch(() => {});
        addToast('Shared successfully!', 'success');
        return;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          handleCopyLink();
        }
        return;
      }
    }
    handleCopyLink();
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryText.trim() || !listing) return;

    if (!currentUser) {
      addToast('Please sign in to send a message to the seller', 'info');
      return;
    }
    if (!canMessageSeller) {
      addToast('Messaging is currently restricted on your account.', 'error');
      return;
    }

    const textToSend = inquiryText.trim();
    setInquiryText('');
    setIsSendingMessage(true);
    try {
      await api.createConversation(listing.id, textToSend, currentUser, listing);
      addToast('Message sent! Open Messages in your Profile to view replies.', 'success');
    } catch (err: any) {
      setInquiryText(textToSend);
      addToast(err.message || 'Failed to send inquiry', 'error');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const isDedicatedProductPage =
    typeof window !== 'undefined' && /^\/product\/[^/]+\/?$/.test(window.location.pathname);

  return (
    <div className={isDedicatedProductPage
      ? "fixed inset-x-0 top-14 bottom-0 sm:top-16 z-[80] overflow-y-auto bg-white flex items-start justify-center p-0"
      : "fixed inset-0 z-[80] overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"}>
      <div className={isDedicatedProductPage
        ? "relative bg-white w-full min-h-full max-w-none rounded-none shadow-none border-0 my-0 flex flex-col overflow-hidden text-slate-800"
        : "relative bg-white w-full max-w-3xl rounded-2xl shadow-xl border border-slate-300 my-auto max-h-[88dvh] flex flex-col overflow-hidden text-slate-800"}>
        {/* Top Sticky Bar inside modal */}
        <div className="shrink-0 relative z-20 bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold truncate min-w-0">
            <span className="truncate">{listing?.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate text-slate-500">{listing?.subcategory}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canBoostListing && (
              <button
                type="button"
                onClick={() => setIsBoostModalOpen(true)}
                className={`px-2.5 py-1 text-[11px] font-extrabold rounded-md transition-colors flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs ${
                  isAlreadyBoosted
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
                }`}
                title="Boost onto homepage promotional banner"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{isAlreadyBoosted ? 'Boosted' : 'Boost'}</span>
              </button>
            )}

            {canDelete && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={isDeleting}
                className="px-2 py-1 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-md transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                title="Permanently delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            )}

            <button
              onClick={handleCopyLink}
              className={`w-8 h-8 rounded-md transition-colors cursor-pointer shrink-0 flex items-center justify-center ${
                copiedLink ? 'bg-emerald-100 text-emerald-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Copy direct link"
              aria-label="Copy direct link"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={() => listing && toggleFavorite(listing.id)}
              className="w-8 h-8 text-slate-700 hover:text-rose-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0 flex items-center justify-center"
              title="Save to favorites"
              aria-label="Save to favorites"
            >
              <Heart className={`w-4 h-4 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            {listing && Number(listing.price) > 0 && (
              <button
                type="button"
                onClick={() => isPriceAlertActive(listing.id) ? removePriceAlert(listing.id) : addPriceAlert(listing)}
                className={`w-8 h-8 rounded-md transition-colors cursor-pointer shrink-0 flex items-center justify-center ${isPriceAlertActive(listing.id) ? 'bg-amber-100 text-amber-700' : 'text-slate-700 hover:text-amber-700 hover:bg-slate-100'}`}
                title={isPriceAlertActive(listing.id) ? 'Turn off price alert' : 'Alert me if the price drops'}
                aria-label={isPriceAlertActive(listing.id) ? 'Turn off price alert' : 'Set price drop alert'}
              >
                <Bell className={`w-4 h-4 ${isPriceAlertActive(listing.id) ? 'fill-amber-500' : ''}`} />
              </button>
            )}

            <button
              onClick={() => setSelectedListingId(null)}
              className="w-8 h-8 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0 flex items-center justify-center"
              title={isDedicatedProductPage ? "Back" : "Close"}
              aria-label={isDedicatedProductPage ? "Back to previous page" : "Close modal"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isLoading || !listing ? (
          <LiquidLoadingOverlay />
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto relative z-0 isolate p-4 sm:p-6 space-y-5">
            {/* Split Top Layout: Images left, Main Details right */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
              {/* Left Column: Image Gallery */}
              <div className="md:col-span-6 space-y-2.5">
                <div className="aspect-[4/3] rounded-xl bg-slate-50 overflow-hidden border border-slate-200 relative flex items-center justify-center">
                  {(() => {
                    const primaryMainUrl = listing.images && listing.images.length > 0
                      ? normalizeImageUrl(listing.images[activeImageIndex] || listing.images[0])
                      : '';
                    const altMainUrl = primaryMainUrl ? getAlternateImageUrl(primaryMainUrl) : null;
                    const resolvedMainUrl = mainImgAltTried && altMainUrl ? altMainUrl : primaryMainUrl;
                    return resolvedMainUrl && !mainImgFailed ? (
                      <img
                        src={resolvedMainUrl}
                        alt={listing.title}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                        onError={() => {
                          if (!mainImgAltTried && altMainUrl && altMainUrl !== primaryMainUrl) {
                            setMainImgAltTried(true);
                          } else {
                            setMainImgFailed(true);
                          }
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 text-xs font-semibold gap-1.5">
                        <ImageOff className="w-6 h-6 text-slate-400" />
                        <span>{mainImgFailed ? 'Photo unavailable' : 'No image'}</span>
                      </div>
                    );
                  })()}
                  {listing.packageId === 'featured' && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950 bg-amber-400 rounded shadow-xs">
                      Featured Ad
                    </span>
                  )}
                </div>

                {listing.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {listing.images.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-14 aspect-[4/3] rounded-lg overflow-hidden border bg-slate-50 shrink-0 transition-all cursor-pointer ${
                          activeImageIndex === idx ? 'border-emerald-600 ring-2 ring-emerald-200' : 'border-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={normalizeImageUrl(img)}
                          alt=""
                          width={56}
                          height={42}
                          loading="lazy"
                          decoding="async"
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
                      </button>
                    ))}
                  </div>
                )}

                {/* View count & posting date */}
                <div className="flex items-center justify-between text-[11px] text-slate-700 pt-2 border-t border-slate-200 font-bold">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-600" />
                    <span>Posted {new Date(listing.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <Eye className="w-3.5 h-3.5 text-slate-600" />
                    <span>{listing.viewsCount} views</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Title, Price, Direct Actions */}
              <div className="md:col-span-6 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-700 font-semibold mb-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span className="truncate">{listing.district}{listing.town ? `, ${listing.town}` : ''}</span>
                    </div>
                    {(listing.packageId === 'featured' || Boolean(listing.isFeatured)) && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide bg-amber-400 text-slate-950 shrink-0">
                        Featured
                      </span>
                    )}
                    {listing.packageId === 'urgent' && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide bg-rose-600 text-white shrink-0">
                        Urgent
                      </span>
                    )}
                    {(listing.packageId === 'business' || listing.packageId === 'business_pro') && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide bg-emerald-700 text-white shrink-0">
                        Business
                      </span>
                    )}
                  </div>

                  <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {listing.title}
                  </h1>

                  <div className="mt-2 pb-2.5 border-b border-slate-200">
                    {isAdminEditingPrice ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-500">UGX</span>
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            value={adminEditPriceVal}
                            onChange={(e) => setAdminEditPriceVal(Number(e.target.value))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveDetailPrice();
                              if (e.key === 'Escape') setIsAdminEditingPrice(false);
                            }}
                            className="w-36 min-h-[38px] bg-white border border-emerald-500 rounded-lg px-2.5 py-1.5 text-sm font-black text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={handleSaveDetailPrice}
                            disabled={isSavingDetailPrice}
                            className="min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
                          >
                            {isSavingDetailPrice ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAdminEditingPrice(false)}
                            className="min-h-[38px] px-2.5 py-1.5 text-slate-500 hover:text-slate-800 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <p className="text-[10px] text-emerald-700 font-semibold">
                          Admin price override: updates listing price immediately.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-base sm:text-lg font-black text-slate-900 tabular-nums">
                          UGX {listing.price ? Number(listing.price).toLocaleString() : 'Negotiable'}
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAdminEditingPrice(true);
                              setAdminEditPriceVal(Number(listing.price || 0));
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer"
                            title="Admin: Edit price of this advertisement"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit Price</span>
                          </button>
                        )}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-700 font-semibold mt-0.5 flex items-center justify-between gap-2">
                      <div>
                        {listing.priceType === 'negotiable' && 'Price is negotiable'}
                        {listing.priceType === 'fixed' && 'Fixed price'}
                        {listing.priceType === 'contact_for_price' && 'Contact seller for pricing'}
                      </div>
                      <div className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded text-[11px]">
                        Available: {Number(listing.quantityAvailable || 1)} {Number(listing.quantityAvailable || 1) === 1 ? 'unit' : 'units'}
                      </div>
                    </div>
                  </div>

                  {/* Seller Info Card */}
                  <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm">{listing.sellerName}</span>
                          {listing.sellerVerified && (
                            <span title="Verified Seller">
                              <img src="/assets/aistudio/image_4af1c5f2.png" alt="Verified" className="w-4 h-4 object-contain inline-block" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-700 font-medium">{listing.district}</p>
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                        Seller
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {([{ key: 'seller', label: 'Seller' }, { key: 'product', label: 'Product' }] as const).map((ratingType) => {
                        const summary = listingRatings?.[ratingType.key];
                        const total = Number(summary?.count || 0);
                        const breakdown = Array.isArray(summary?.breakdown) ? summary.breakdown : [0, 0, 0, 0, 0];
                        return (
                          <div key={ratingType.key} className="rounded-lg bg-white border border-slate-200 p-2.5">
                            <p className="text-[10px] font-bold text-slate-500 uppercase">{ratingType.key === 'seller' ? 'Seller reputation' : 'Product rating'}</p>
                            <div className="flex items-baseline gap-1"><p className="text-sm font-extrabold text-slate-900">{total ? Number(summary.average).toFixed(1) : '—'}</p><span className="text-amber-500">★</span><span className="text-[10px] text-slate-500">({total})</span></div>
                            {ratingType.key === 'seller' && <p className="text-[9px] text-slate-500 mt-0.5">Seller feedback across their marketplace listings</p>}
                            <div className="mt-1.5 space-y-1">
                              {[5, 4, 3, 2, 1].map((stars) => {
                                const count = Number(breakdown[stars - 1] || 0);
                                const percent = total && count > 0 ? Math.max(2, (count / total) * 100) : 0;
                                const formattedCount = count >= 1000
                                  ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count)
                                  : String(count);
                                return <div key={stars} className="flex items-center gap-1.5 text-[10px]"><span className="w-3 text-right text-slate-600">{stars}</span><span className="text-amber-500">★</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-[width] duration-500" style={{ width: percent + '%' }} /></div><span className="min-w-[2rem] text-right tabular-nums font-semibold text-slate-700">{formattedCount}</span></div>;
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {listingRatings?.canRate && (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                        <p className="text-xs font-bold text-slate-800">Tap a star to rate immediately</p>
                        {([{ label: 'Product', value: productRatingInput, dimension: 'product' as const }, { label: 'Seller', value: sellerRatingInput, dimension: 'seller' as const }] as const).map((item) => (
                          <div key={item.label} className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700">{item.label}</span><div className="flex items-center gap-1" role="group" aria-label={`${item.label} star rating`}>{[1,2,3,4,5].map((star) => <button key={star} type="button" disabled={isSavingRating} onClick={() => handleRateImmediately(item.dimension, star)} aria-label={`${star} stars for ${item.label.toLowerCase()}`} className={`text-xl leading-none disabled:opacity-60 ${star <= item.value ? 'text-amber-500' : 'text-slate-300'}`}>★</button>)}</div></div>
                        ))}
                        {isSavingRating && <p className="text-[11px] text-slate-500">Saving rating…</p>}
                      </div>
                    )}
                    {/* Direct Contact & Owner Boost Buttons */}
                    <div className="space-y-2 pt-0.5">
                      {canBoostListing && (
                        <button
                          type="button"
                          onClick={() => setIsBoostModalOpen(true)}
                          className={`w-full min-h-[42px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg font-extrabold text-xs transition-all shadow-2xs cursor-pointer ${
                            isAlreadyBoosted
                              ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                              : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
                          }`}
                        >
                          <Flame className="w-4 h-4" />
                          <span>{isAlreadyBoosted ? 'Boosted (Active)' : 'Boost'}</span>
                        </button>
                      )}

                      {canContactSellers ? (
                        <>
                          <button
                            onClick={handleCall}
                            className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg font-bold text-xs text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-2xs cursor-pointer"
                          >
                            <Phone className="w-4 h-4 text-emerald-400" />
                            <span>{isPhoneRevealed ? listing.sellerPhone : 'Call Seller (Show Number)'}</span>
                          </button>

                          {(listing.sellerWhatsapp || canMessageSeller) && (
                            <button
                              onClick={handleOpenContactOptions}
                              className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-2xs cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span>Message Seller</span>
                            </button>
                          )}
                          {!isOwner && (
                            <button type="button" onClick={() => {
                              if (!currentUser) { addToast('Please sign in to request a callback from the seller.', 'info'); return; }
                              if (!canContactSellers) { addToast('Callback requests are restricted on your account.', 'error'); return; }
                              setShowCallbackRequest(true);
                            }} className="w-full min-h-[42px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-extrabold text-xs transition-colors cursor-pointer">
                              <Phone className="w-4 h-4" />
                              <span>Request a Callback</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-bold text-center">
                          Calling &amp; WhatsApp seller contacts are restricted on your account. Submit an appeal from your Dashboard.
                        </div>
                      )}
                    </div>

                    {/* Social Media Share Section */}
                    <div className="pt-2 mt-1 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Share Ad:</span>
                        </span>
                        <span className="text-[10px] text-slate-600 font-semibold">WhatsApp &amp; Facebook</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleShareWhatsApp}
                          className="min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[11px] font-bold text-white bg-[#25D366] hover:bg-[#20ba59] transition-all cursor-pointer active:scale-95"
                          title="Share to WhatsApp"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleShareFacebook}
                          className="min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-[11px] font-bold text-white bg-[#1877F2] hover:bg-[#166fe5] transition-all cursor-pointer active:scale-95"
                          title="Post to Facebook"
                        >
                          <FacebookIcon className="w-3.5 h-3.5" />
                          <span>Facebook</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={handleShareTwitter}
                          className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer flex items-center justify-center"
                          title="Post on X"
                        >
                          <TwitterXIcon className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleShareTelegram}
                          className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-[#229ED9] hover:bg-[#168ac3] text-white transition-colors cursor-pointer flex items-center justify-center"
                          title="Share on Telegram"
                          aria-label="Share on Telegram"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className={`flex-1 min-h-[36px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[11px] font-semibold transition-all border cursor-pointer ${
                            copiedLink
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {copiedLink ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="font-bold">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                          <button
                            type="button"
                            onClick={handleNativeShare}
                            className="min-h-[36px] min-w-[36px] p-2 rounded-lg bg-slate-200/80 hover:bg-slate-300 text-slate-700 transition-colors cursor-pointer flex items-center justify-center"
                            title="More share options"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Safety Warning */}
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="leading-snug">
                    <p><strong>Safety First:</strong> Inspect items in person before paying. Avoid advance payments to unknown sellers.</p>
                    <button type="button" onClick={() => openPrivacySafety('buyer_protection')} className="mt-1 font-extrabold text-amber-900 underline underline-offset-2">Open Buyer Protection &amp; Safety Centre</button>
                  </div>
                </div>
              </div>
            </div>

            {/* Specifications / Category Attributes */}
            {listing.attributes && Object.keys(listing.attributes).length > 0 && (
              <div className="pt-3 border-t border-slate-200">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                  Attributes &amp; Specifications
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(listing.attributes).map(([key, val]) => (
                    <div key={key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-semibold text-slate-600 capitalize block">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <span className="text-xs font-bold text-slate-900 block mt-0.5 truncate">
                        {String(val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                Description
              </h3>
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line font-medium">
                {listing.description}
              </p>
            </div>

            {/* On-Platform Inquiry Form */}
            <div className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-slate-50">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 mb-0.5">
                Send a Message to {listing.sellerName}
              </h3>
              <p className="text-[11px] text-slate-600 font-medium mb-2.5">
                Inquiries are sent directly to the seller's dashboard.
              </p>
              {canMessageSeller ? (
                <form onSubmit={handleSendInquiry} className="flex gap-2">
                  <input
                    type="text"
                    value={inquiryText}
                    onChange={(e) => setInquiryText(e.target.value)}
                    placeholder={`Hi ${listing.sellerName}, is this available? Can we negotiate?`}
                    className="flex-1 min-h-[42px] bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={isSendingMessage || !inquiryText.trim()}
                    className="min-h-[42px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              ) : (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold">
                  Messaging sellers is currently restricted on your account. You can submit an appeal from your Dashboard.
                </div>
              )}

              {/* Report button */}
              <div className="mt-2.5 flex justify-end">
                <button
                  onClick={() => setReportListingTarget(listing)}
                  className="text-[11px] text-slate-600 font-semibold hover:text-rose-600 flex items-center gap-1 py-1 transition-colors cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 text-slate-500" />
                  <span>Report listing</span>
                </button>
              </div>
            </div>

            {/* Admin / Owner Controls Banner */}
            {canDelete && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 block">
                    {isAdmin ? 'Administrator Controls' : 'Author Controls'}
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium block">
                    Boost onto the homepage banner or remove this listing
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {canBoostListing && (
                    <button
                      type="button"
                      onClick={() => setIsBoostModalOpen(true)}
                      className={`min-h-[38px] px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                        isAlreadyBoosted
                          ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                          : 'bg-amber-600 hover:bg-amber-700 text-white'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{isAlreadyBoosted ? 'Boosted (Active)' : 'Boost'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isDeleting}
                    className="min-h-[38px] px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Listing</span>
                  </button>
                </div>
              </div>
            )}

            {/* Similar Listings */}
            {similar.length > 0 && (
              <div className="pt-3 border-t border-slate-200">
                <h3 className="text-xs font-bold text-slate-900 mb-2.5">
                  Similar Listings in {listing.categoryName}
                </h3>
                <div className="listing-grid">
                  {similar.map((ad) => (
                    <ListingCard key={ad.id} listing={ad} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Sticky Bottom Owner/Admin Boost Bar (Always visible without scrolling) */}
        {listing && canBoostListing && (
          <div className="shrink-0 bg-amber-50 border-t border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-amber-950 truncate">
                {isAlreadyBoosted ? 'Active on Homepage Banner' : 'Promote on Homepage Banner'}
              </p>
              <p className="text-[11px] text-amber-800 truncate">
                {isAlreadyBoosted ? 'Extend boost duration on homepage banner' : 'Show this product on the homepage rotating banner'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsBoostModalOpen(true)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-xs ${
                isAlreadyBoosted
                  ? 'bg-amber-200 hover:bg-amber-300 text-amber-950 border border-amber-300'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>{isAlreadyBoosted ? 'Extend Boost' : 'Boost'}</span>
            </button>
          </div>
        )}
      </div>

      {/* In-App Confirmation Modal Dialog (No window.confirm!) */}
      {showDeleteConfirm && listing && (
        <div className="fixed inset-0 z-[85] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 border border-rose-200 shadow-2xl space-y-3">
            <div className="flex items-center gap-2 text-rose-600 font-bold text-sm">
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Confirm Permanent Deletion</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to permanently delete <strong>"{listing.title}"</strong>? This action is irreversible.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isDeleting}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {isDeleting ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Now</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {showContactOptions && listing && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4" onClick={() => !isStartingInAppChat && setShowContactOptions(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="contact-options-title" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 id="contact-options-title" className="text-base font-extrabold text-slate-900">Choose how to contact the seller</h2><p className="mt-1 text-xs text-slate-500">Select your preferred messaging option.</p></div>
              <button type="button" aria-label="Close" onClick={() => setShowContactOptions(false)} disabled={isStartingInAppChat} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">×</button>
            </div>
            {canMessageSeller && <button type="button" onClick={handleInAppChat} disabled={isStartingInAppChat} className="mb-2 flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-orange-300 hover:bg-orange-50 disabled:opacity-60"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-700"><MessageCircle className="h-5 w-5" /></span><span><span className="block text-sm font-bold text-slate-900">{isStartingInAppChat ? 'Opening chat…' : 'In-app chat'}</span><span className="block text-xs text-slate-500">Message the seller inside Kumpi Market Uganda</span></span></button>}
            {canContactSellers && listing.sellerWhatsapp && <button type="button" onClick={() => { setShowContactOptions(false); handleWhatsApp(); }} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-emerald-300 hover:bg-emerald-50"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><WhatsAppIcon className="h-5 w-5" /></span><span><span className="block text-sm font-bold text-slate-900">WhatsApp</span><span className="block text-xs text-slate-500">Continue the conversation in WhatsApp</span></span></button>}
          </div>
        </div>
      )}
      {showCallbackRequest && listing && (
        <CallbackRequestModal listing={listing} currentUser={currentUser} onClose={() => setShowCallbackRequest(false)} onSubmitted={() => { setShowCallbackRequest(false); addToast('Your callback request has been sent to the seller.', 'success'); }} />
      )}
      {/* Boost Modal */}
      {isBoostModalOpen && listing && (
        <BoostListingModal
          listing={listing}
          onClose={() => setIsBoostModalOpen(false)}
          onSuccess={(updated) => {
            setListing(updated);
            setIsBoostModalOpen(false);
            triggerDataRefresh();
          }}
        />
      )}
    </div>
  );
};
