import React from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { Phone, MessageCircle, Heart, CheckCircle2, MapPin, Share2, Trash2, ImageOff } from 'lucide-react';
import { api, getAlternateImageUrl, normalizeImageUrl } from '../lib/api';
import { isSameDistrict } from '../lib/location';

export const ListingCard: React.FC<{ listing: Advertisement; compact?: boolean }> = React.memo(({ listing }) => {
  const { setSelectedListingId, toggleFavorite, isFavorite, addToast, userLocation, currentUser, triggerDataRefresh } = useApp();
  const favorite = isFavorite(listing.id);
  const isNearUser = userLocation ? isSameDistrict(listing.district, userLocation) : false;
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);
  const [candidateIdx, setCandidateIdx] = React.useState(0);
  const [imgFailed, setImgFailed] = React.useState(false);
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
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kumpimarketuganda.com';
    const url = `${origin}/?ad=${listing.id}`;
    const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
    const titleText = listing.title || 'Listing';
    const districtText = listing.district || 'Uganda';
    const rawImages = Array.isArray(listing.images) ? listing.images : [];
    const imageUrl = rawImages.length > 0 ? normalizeImageUrl(rawImages[0]) : '';
    const text = `Check out this listing on Kumpi Market Uganda:\n*${titleText}*\nPrice: UGX ${priceDisplay} (${districtText})\n${imageUrl ? `📷 Image: ${imageUrl}\n` : ''}\n🌐 Website Link:\n${url}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: titleText,
        text,
        url
      }).catch(() => {});
    } else {
      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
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
      className="group relative bg-white border border-slate-300 overflow-hidden hover:border-emerald-700 hover:shadow-sm transition-colors flex flex-col justify-between cursor-pointer w-full min-w-0 max-w-full h-full select-none rounded-lg"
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
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 text-[11px] font-semibold gap-1">
            <ImageOff className="w-4 h-4 text-slate-400" />
            <span>{imgFailed ? 'Photo unavailable' : 'No image'}</span>
          </div>
        )}

        {/* Top-Right Compact Controls */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
          {canDelete && (
            <button
              onClick={handleDeleteClick}
              disabled={isDeleting}
              aria-label={isConfirmingDelete ? 'Confirm delete' : 'Delete listing'}
              title={isConfirmingDelete ? 'Tap again to delete' : 'Delete listing'}
              className={`rounded-md transition-colors cursor-pointer flex items-center justify-center shrink-0 ${
                isConfirmingDelete
                  ? 'bg-rose-700 text-white px-1.5 h-6 text-[10px] font-bold border border-rose-800'
                  : 'w-6 h-6 bg-rose-600/95 text-white hover:bg-rose-700 border border-rose-700'
              }`}
            >
              {isDeleting ? (
                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
              ) : isConfirmingDelete ? (
                <span>Confirm?</span>
              ) : (
                <Trash2 className="w-3 h-3 text-white" />
              )}
            </button>
          )}

          <button
            onClick={handleShare}
            aria-label="Share listing"
            title="Share listing"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-white/95 text-slate-700 hover:text-emerald-700 border border-slate-300 transition-colors cursor-pointer flex items-center justify-center"
          >
            <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            onClick={handleToggleFav}
            aria-label="Save to favorites"
            title="Save to favorites"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-white/95 text-slate-700 hover:text-rose-600 border border-slate-300 transition-colors cursor-pointer flex items-center justify-center"
          >
            <Heart className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Single Crisp Corner Badge */}
        {badgeLabel && (
          <span
            className={`absolute top-1.5 left-1.5 max-w-[44%] truncate font-extrabold uppercase tracking-wide rounded px-1.5 py-0.5 text-[9px] leading-none ${badgeLabel.cls}`}
          >
            {badgeLabel.text}
          </span>
        )}
      </div>

      {/* Card Body */}
      <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between min-w-0">
        <div className="min-w-0">
          {/* Unboxed location · status metadata line */}
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-slate-600 min-w-0 truncate">
            <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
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
          <h3 className="mt-1 font-bold text-slate-900 group-hover:text-emerald-800 transition-colors break-words min-w-0 text-xs sm:text-[13px] line-clamp-2 leading-snug">
            {listing.title || 'Untitled Listing'}
          </h3>

          {/* Tabular Price */}
          <div className="mt-1 flex items-baseline justify-between gap-1 min-w-0">
            <span className="font-extrabold text-slate-950 tabular-nums truncate text-xs sm:text-[13.5px]">
              {formatPrice(listing.price)}
            </span>
            {listing.priceType === 'negotiable' && (
              <span className="text-[10px] text-slate-500 font-semibold shrink-0">Neg.</span>
            )}
            {listing.priceType === 'contact_for_price' && (
              <span className="text-[10px] text-slate-500 font-semibold shrink-0">Contact</span>
            )}
          </div>
        </div>

        {/* Footer: Seller & Compact Direct Buttons */}
        <div className="mt-2 pt-1.5 border-t border-slate-200/80 flex items-center justify-between gap-1.5 min-w-0">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <span className="text-[10.5px] sm:text-[11px] text-slate-700 truncate font-semibold">
              {listing.sellerName || 'Verified'}
            </span>
            {listing.sellerVerified && (
              <span title="Verified Seller" className="inline-flex shrink-0">
                <img src="/assets/aistudio/image_4af1c5f2.png" alt="Verified" width={14} height={14} loading="lazy" decoding="async" className="w-3.5 h-3.5 object-contain" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {listing.sellerWhatsapp && (
              <button
                onClick={handleWhatsApp}
                aria-label="Contact seller on WhatsApp"
                title={canContactSellers ? 'Direct WhatsApp' : 'Contacting sellers is restricted'}
                className={`w-7 h-7 rounded-md border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                  canContactSellers
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
                }`}
              >
                <MessageCircle className={`w-3.5 h-3.5 ${canContactSellers ? 'text-emerald-700' : 'text-slate-400'}`} />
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
              className={`w-7 h-7 rounded-md border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                canContactSellers
                  ? 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                  : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60'
              }`}
            >
              <Phone className={`w-3.5 h-3.5 ${canContactSellers ? 'text-slate-700' : 'text-slate-400'}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
ListingCard.displayName = 'ListingCard';
