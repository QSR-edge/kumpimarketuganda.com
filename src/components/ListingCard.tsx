import React from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { Phone, MessageCircle, Heart, CheckCircle2, MapPin, Share2, Trash2, ImageOff } from 'lucide-react';
import { api, getAlternateImageUrl, normalizeImageUrl } from '../lib/api';
import { isSameDistrict } from '../lib/location';

export const ListingCard: React.FC<{ listing: Advertisement; compact?: boolean }> = React.memo(({ listing }) => {
  const { setSelectedListingId, toggleFavorite, isFavorite, addToast, userLocation, currentUser, triggerDataRefresh, setCurrentView } = useApp();
  const favorite = isFavorite(listing.id);
  const isNearUser = userLocation ? isSameDistrict(listing.district, userLocation) : false;
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);
  const [candidateIdx, setCandidateIdx] = React.useState(0);
  const [imgFailed, setImgFailed] = React.useState(false);
  const [showContactOptions, setShowContactOptions] = React.useState(false);
  const [isStartingInAppChat, setIsStartingInAppChat] = React.useState(false);
  const confirmTimeoutRef = React.useRef<any>(null);

  const imageCandidates = React.useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    const rawList = Array.isArray(listing.images) ? listing.images : [];
    for (const raw of rawList) {
      if (!raw) continue;
      const norm = normalizeImageUrl(raw);
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        out.push(norm);
      }
      const alt = getAlternateImageUrl(norm);
      if (alt && !seen.has(alt)) {
        seen.add(alt);
        out.push(alt);
      }
    }
    return out;
  }, [listing.images]);

  const primaryImageSrc = imageCandidates[candidateIdx] || '';

  React.useEffect(() => {
    setCandidateIdx(0);
    setImgFailed(false);
  }, [listing.id, imageCandidates]);

  const isAdmin = Boolean(currentUser && (currentUser.role === 'admin' || currentUser.email?.toLowerCase().trim() === 'saviorquest3@gmail.com'));
  const isOwner = Boolean(currentUser && listing.sellerId && currentUser.id === listing.sellerId);
  const canDelete = isAdmin || isOwner;
  const canContactSellers =
    !currentUser ||
    isAdmin ||
    (currentUser.accountStatus !== 'banned' &&
      currentUser.accountStatus !== 'suspended' &&
      currentUser.permissions?.canContactSellers !== false);

  const handleDeleteClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDeleting) return;

    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
      confirmTimeoutRef.current = setTimeout(() => setIsConfirmingDelete(false), 4000);
      return;
    }

    if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
    setIsConfirmingDelete(false);
    setIsDeleting(true);
    try {
      await api.deleteListing(listing.id, currentUser);
      triggerDataRefresh();
      addToast(`Listing "${listing.title}" permanently deleted.`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete listing', 'error');
      setIsDeleting(false);
    }
  };

  const formatPrice = (amount?: number) => {
    const num = Number(amount);
    if (amount === undefined || amount === null || isNaN(num)) {
      return 'UGX Negotiable';
    }
    return `UGX ${num.toLocaleString()}`;
  };

  const handleCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canContactSellers) {
      addToast('Calling sellers has been restricted on your account.', 'error');
      return;
    }
    api.trackContact(listing.id, 'phone').catch(() => {});
    if (listing.sellerPhone) {
      window.location.href = `tel:${listing.sellerPhone}`;
    }
  };

  const canMessageSeller = !currentUser || isAdmin || (currentUser.accountStatus !== 'banned' && currentUser.accountStatus !== 'suspended' && currentUser.permissions?.canMessage !== false);

  const handleOpenContactOptions = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canContactSellers && !canMessageSeller) {
      addToast('Contacting this seller is restricted on your account.', 'error');
      return;
    }
    setShowContactOptions(true);
  };

  const handleInAppChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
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
      const conversation = await api.createConversation(listing.id, `Hello, I am interested in your listing \"${listing.title || 'item'}\". Is it still available?`, currentUser, listing);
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

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canContactSellers) {
      addToast('Contacting sellers via WhatsApp has been restricted on your account.', 'error');
      return;
    }
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const rawPhone = listing.sellerWhatsapp || listing.sellerPhone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const titleText = listing.title || 'Listing';
    const text = encodeURIComponent(`Hello, I saw your advertisement "${titleText}" on Kumpi Market Uganda and would like to inquire about it.`);
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleToggleFav = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(listing.id);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'share').catch(() => {});
    const url = `https://www.kumpimarketuganda.com/?ad=${encodeURIComponent(listing.id)}`;
    const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
    const titleText = listing.title || 'Listing';
    const districtText = listing.district || 'Uganda';
    const shareBody = `Check out this listing on Kumpi Market Uganda:\n*${titleText}*\nPrice: UGX ${priceDisplay} (${districtText})\n\nView the full post and pictures:`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: `${titleText} - UGX ${priceDisplay}`,
        text: shareBody,
        url
      }).catch(() => {});
    } else {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareBody}\n${url}`)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      addToast('Opening WhatsApp to share ad...', 'info');
    }
  };

  const badgeLabel =
    listing.packageId === 'featured' || Boolean(listing.isFeatured)
      ? { text: 'Featured', cls: 'bg-amber-400 text-slate-950' }
      : listing.packageId === 'urgent'
        ? { text: 'Urgent', cls: 'bg-rose-600 text-white' }
        : listing.packageId === 'agent' || listing.packageId === 'bronze' || listing.subscriptionPackageId === 'agent'
          ? { text: 'Bronze', cls: 'bg-amber-800 text-white' }
          : listing.packageId === 'business' || listing.packageId === 'business_pro' || listing.subscriptionPackageId === 'business_pro'
            ? { text: 'Business Pro', cls: 'bg-emerald-700 text-white' }
            : listing.packageId === 'business_golden' || listing.subscriptionPackageId === 'business_golden'
              ? { text: 'Golden', cls: 'bg-amber-500 text-slate-950' }
              : listing.packageId === 'diamond' || listing.subscriptionPackageId === 'diamond'
                ? { text: 'Diamond', cls: 'bg-emerald-900 text-amber-300' }
                : null;

  return (
    <div
      onClick={() => setSelectedListingId(listing.id)}
      className="group relative bg-white border border-slate-300 overflow-hidden hover:border-emerald-700 hover:shadow-sm transition-colors flex flex-col justify-between cursor-pointer w-full min-w-0 max-w-full h-full select-none rounded-xl"
    >
      {/* Photo Container (4:3 uncropped) */}
      <div className="relative w-full min-w-0 bg-slate-50 border-b border-slate-200 overflow-hidden shrink-0 aspect-[4/3]">
        {primaryImageSrc && !imgFailed ? (
          <img
            src={primaryImageSrc}
            alt={listing.title}
            width={300}
            height={225}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
            onError={() => {
              if (candidateIdx + 1 < imageCandidates.length) {
                setCandidateIdx((prev) => prev + 1);
              } else {
                setImgFailed(true);
              }
            }}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 text-xs font-semibold gap-1.5">
            <ImageOff className="w-5 h-5 text-slate-400" />
            <span>{imgFailed ? 'Photo unavailable' : 'No image'}</span>
          </div>
        )}

        {/* Top-Right Compact Controls */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 z-10">
          {canDelete && (
            <button
              onClick={handleDeleteClick}
              disabled={isDeleting}
              aria-label={isConfirmingDelete ? 'Confirm delete' : 'Delete listing'}
              title={isConfirmingDelete ? 'Tap again to delete' : 'Delete listing'}
              className={`rounded-lg transition-colors cursor-pointer flex items-center justify-center shrink-0 ${
                isConfirmingDelete
                  ? 'bg-rose-700 text-white px-2 h-7 text-[11px] font-bold border border-rose-800'
                  : 'w-7 h-7 sm:w-8 sm:h-8 bg-rose-600/95 text-white hover:bg-rose-700 border border-rose-700'
              }`}
            >
              {isDeleting ? (
                <div className="w-3.5 h-3.5 border border-white border-t-transparent rounded-full animate-spin" />
              ) : isConfirmingDelete ? (
                <span>Confirm?</span>
              ) : (
                <Trash2 className="w-3.5 h-3.5 text-white" />
              )}
            </button>
          )}

          <button
            onClick={handleShare}
            aria-label="Share listing"
            title="Share listing"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/95 text-slate-700 hover:text-emerald-700 border border-slate-300 transition-colors cursor-pointer flex items-center justify-center"
          >
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            onClick={handleToggleFav}
            aria-label="Save to favorites"
            title="Save to favorites"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/95 text-slate-700 hover:text-rose-600 border border-slate-300 transition-colors cursor-pointer flex items-center justify-center"
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Single Crisp Corner Badge */}
        {badgeLabel && (
          <span
            className={`absolute top-2 left-2 max-w-[46%] truncate font-extrabold uppercase tracking-wide rounded-md px-2 py-1 text-[10px] leading-none ${badgeLabel.cls}`}
          >
            {badgeLabel.text}
          </span>
        )}
      </div>

      {/* Card Body */}
      <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between min-w-0">
        <div className="min-w-0">
          {/* Unboxed location · status metadata line */}
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-slate-600 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate">{listing.district || 'Uganda'}</span>
            {isNearUser ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-bold shrink-0">Near you</span>
              </>
            ) : listing.subcategory ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate text-slate-500">{listing.subcategory}</span>
              </>
            ) : null}
          </div>

          {/* Crisp Title */}
          <h3 className="mt-1.5 font-bold text-slate-900 group-hover:text-emerald-800 transition-colors break-words min-w-0 text-[13px] sm:text-sm line-clamp-2 leading-snug">
            {listing.title || 'Untitled Listing'}
          </h3>

          {/* Tabular Price */}
          <div className="mt-1.5 flex items-baseline justify-between gap-1.5 min-w-0">
            <span className="font-extrabold text-slate-950 tabular-nums truncate text-sm sm:text-[15px]">
              {formatPrice(listing.price)}
            </span>
            {listing.priceType === 'negotiable' && (
              <span className="text-[11px] text-slate-500 font-semibold shrink-0">Neg.</span>
            )}
            {listing.priceType === 'contact_for_price' && (
              <span className="text-[11px] text-slate-500 font-semibold shrink-0">Contact</span>
            )}
          </div>
        </div>

        {/* Footer: Seller & Direct Contact Buttons */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="text-[11px] sm:text-xs text-slate-700 truncate font-semibold">
              {listing.sellerName || 'Verified'}
            </span>
            {listing.sellerVerified && (
              <span title="Verified Seller" className="inline-flex shrink-0">
                <img src="/assets/aistudio/image_4af1c5f2.png" alt="Verified" width={14} height={14} loading="lazy" decoding="async" className="w-3.5 h-3.5 object-contain" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(listing.sellerWhatsapp || canMessageSeller) && (
              <button
                onClick={handleOpenContactOptions}
                aria-label="Message seller"
                title={canContactSellers || canMessageSeller ? 'Choose in-app chat or WhatsApp' : 'Contacting sellers is restricted'}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                  canContactSellers
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                }`}
              >
                <MessageCircle className={`w-4 h-4 ${canContactSellers ? 'text-emerald-700' : 'text-slate-400'}`} />
              </button>
            )}
            <button
              onClick={handleCall}
              aria-label="Call seller"
              title={
                !canContactSellers
                  ? 'Calling sellers is restricted'
                  : listing.sellerPhone
                    ? `Call ${listing.sellerPhone}`
                    : 'Call Seller'
              }
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                canContactSellers
                  ? 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                  : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
              }`}
            >
              <Phone className={`w-4 h-4 ${canContactSellers ? 'text-slate-700' : 'text-slate-400'}`} />
            </button>
          </div>
        </div>
      </div>
      {showContactOptions && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 p-4" onClick={(e) => { e.stopPropagation(); if (!isStartingInAppChat) setShowContactOptions(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby={`contact-options-${listing.id}`} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 id={`contact-options-${listing.id}`} className="text-base font-extrabold text-slate-900">Choose how to contact the seller</h2><p className="mt-1 text-xs text-slate-500">{listing.title || 'This listing'}</p></div>
              <button type="button" aria-label="Close" onClick={(e) => { e.stopPropagation(); setShowContactOptions(false); }} disabled={isStartingInAppChat} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">×</button>
            </div>
            {canMessageSeller && <button type="button" onClick={handleInAppChat} disabled={isStartingInAppChat} className="mb-2 flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-orange-300 hover:bg-orange-50 disabled:opacity-60"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-700"><MessageCircle className="h-5 w-5" /></span><span><span className="block text-sm font-bold text-slate-900">{isStartingInAppChat ? 'Opening chat…' : 'In-app chat'}</span><span className="block text-xs text-slate-500">Message the seller inside Kumpi Market</span></span></button>}
            {canContactSellers && listing.sellerWhatsapp && <button type="button" onClick={(e) => { e.stopPropagation(); setShowContactOptions(false); handleWhatsApp(e); }} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left hover:border-emerald-300 hover:bg-emerald-50"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.16 12.04 20.16C10.56 20.16 9.13 19.76 7.89 19.03L7.59 18.85L4.47 19.67L5.3 16.63L5.1 16.31C4.31 15.05 3.8 13.51 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67ZM9.11 7.51C8.94 7.51 8.67 7.57 8.44 7.82C8.21 8.07 7.56 8.68 7.56 9.93C7.56 11.18 8.47 12.39 8.6 12.56C8.73 12.73 10.4 15.3 12.96 16.41C13.57 16.67 14.04 16.83 14.42 16.95C15.03 17.14 15.58 17.11 16.02 17.05C16.51 16.98 17.53 16.43 17.74 15.84C17.95 15.25 17.95 14.75 17.89 14.64C17.83 14.53 17.66 14.47 17.41 14.34C17.16 14.22 15.93 13.61 15.7 13.53C15.47 13.45 15.31 13.41 15.14 13.66C14.97 13.91 14.49 14.47 14.35 14.64C14.2 14.81 13.94 14.81 13.69 14.68C13.44 14.56 12.52 14.24 11.28 13.14C10.32 12.28 9.68 11.22 9.49 10.89C9.3 10.56 9.47 10.38 9.6 10.25C9.71 10.14 9.85 9.96 9.98 9.81C10.11 9.66 10.15 9.56 10.23 9.39C10.31 9.22 10.27 9.07 10.21 8.95C10.15 8.83 9.68 7.68 9.49 7.2C9.3 6.74 9.11 6.8 8.96 6.8C8.82 6.8 8.65 6.79 8.48 6.79L9.11 7.51Z"/></svg></span><span><span className="block text-sm font-bold text-slate-900">WhatsApp</span><span className="block text-xs text-slate-500">Continue the conversation in WhatsApp</span></span></button>}
          </div>
        </div>
      )}
    </div>
  );
});
ListingCard.displayName = 'ListingCard';
