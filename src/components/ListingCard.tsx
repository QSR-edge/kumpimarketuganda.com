import React from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { Phone, MessageCircle, Heart, CheckCircle2, MapPin, Share2 } from 'lucide-react';
import { api } from '../lib/api';
import { isSameDistrict } from '../lib/location';

export const ListingCard: React.FC<{ listing: Advertisement; compact?: boolean }> = ({ listing, compact = false }) => {
  const { setSelectedListingId, toggleFavorite, isFavorite, addToast, userLocation } = useApp();
  const favorite = isFavorite(listing.id);
  const isNearUser = userLocation ? isSameDistrict(listing.district, userLocation) : false;

  const formatPrice = (amount?: number) => {
    const num = Number(amount);
    if (amount === undefined || amount === null || isNaN(num)) {
      return 'UGX Negotiable';
    }
    return `UGX ${num.toLocaleString()}`;
  };

  const handleCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'phone').catch(() => {});
    if (listing.sellerPhone) {
      window.location.href = `tel:${listing.sellerPhone}`;
    }
  };

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const rawPhone = listing.sellerWhatsapp || listing.sellerPhone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const titleText = listing.title || 'Listing';
    const text = encodeURIComponent(`Hello, I saw your advertisement "${titleText}" on FindIt Market Uganda and would like to inquire about it.`);
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleToggleFav = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(listing.id);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'share').catch(() => {});
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kumpimarket.ug';
    const url = `${origin}/?ad=${listing.id}`;
    const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
    const titleText = listing.title || 'Listing';
    const districtText = listing.district || 'Uganda';
    const text = `Check out this listing on Kumpi Market Uganda:\n*${titleText}*\nPrice: UGX ${priceDisplay} (${districtText})\n${url}`;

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

  return (
    <div
      onClick={() => setSelectedListingId(listing.id)}
      className={`group relative bg-white border border-slate-200 overflow-hidden hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer w-full min-w-0 max-w-full h-full select-none ${
        compact ? 'rounded-lg' : 'rounded-xl'
      }`}
    >
      {/* Listing Image Container */}
      <div className={`relative w-full min-w-0 bg-slate-100 overflow-hidden shrink-0 ${
        compact ? 'aspect-[16/10] max-h-28 sm:max-h-32' : 'aspect-[4/3] max-h-36 sm:max-h-40'
      }`}>
        {listing.images && listing.images.length > 0 ? (
          <img
            src={listing.images[0]}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              if (!target.dataset.triedFallback) {
                target.dataset.triedFallback = 'true';
                target.src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
              }
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400 text-xs font-medium">
            No image available
          </div>
        )}

        {/* Top-Right Action Buttons: Share & Favorite */}
        <div className="absolute top-1 right-1 flex items-center gap-1 z-10">
          <button
            onClick={handleShare}
            aria-label="Share listing"
            title="Share listing"
            className="w-5.5 h-5.5 rounded-full bg-white/90 backdrop-blur-xs text-slate-600 hover:text-emerald-600 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
          >
            <Share2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </button>

          <button
            onClick={handleToggleFav}
            aria-label="Save to favorites"
            title="Save to favorites"
            className="w-5.5 h-5.5 rounded-full bg-white/90 backdrop-blur-xs text-slate-600 hover:text-rose-500 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
          >
            <Heart className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Package Badges */}
        {listing.packageId === 'featured' && (
          <span className="absolute top-1 left-1 font-bold uppercase tracking-tight text-amber-950 bg-amber-400/95 rounded-xs shadow-2xs px-1 py-0.2 text-[7.5px] sm:text-[8px]">
            Featured
          </span>
        )}
        {listing.packageId === 'urgent' && (
          <span className="absolute top-1 left-1 font-bold uppercase tracking-tight text-white bg-rose-600 rounded-xs shadow-2xs px-1 py-0.2 text-[7.5px] sm:text-[8px]">
            Urgent
          </span>
        )}
        {listing.packageId === 'boosted' && (
          <span className="absolute top-1 left-1 font-bold uppercase tracking-tight text-white bg-indigo-600 rounded-xs shadow-2xs px-1 py-0.2 text-[7.5px] sm:text-[8px]">
            Boosted
          </span>
        )}
        {listing.packageId === 'business' && (
          <span className="absolute top-1 left-1 font-bold uppercase tracking-tight text-white bg-emerald-700 rounded-xs shadow-2xs px-1 py-0.2 text-[7.5px] sm:text-[8px]">
            Business
          </span>
        )}
      </div>

      {/* Card Content */}
      <div className={`${compact ? 'p-1.5' : 'p-2 sm:p-2.5'} flex-1 flex flex-col justify-between min-w-0`}>
        <div>
          {/* Metadata line: Location and Subcategory / Near you */}
          <div className="flex items-center justify-between gap-1 text-[9.5px] text-slate-500 font-medium min-w-0">
            <span className="flex items-center gap-0.5 truncate min-w-0">
              <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              <span className="truncate">{listing.district || 'Uganda'}</span>
            </span>
            {isNearUser ? (
              <span className="px-1 py-0.2 rounded text-[7.5px] font-bold text-emerald-800 bg-emerald-100 shrink-0">
                Near you
              </span>
            ) : (
              <span className="truncate text-[8.5px] text-slate-400 shrink-0 max-w-[70px]">
                {listing.subcategory || 'General'}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className={`mt-0.5 font-bold text-slate-900 group-hover:text-emerald-700 transition-colors break-words min-w-0 ${
            compact ? 'text-[11px] line-clamp-1 leading-tight' : 'text-xs line-clamp-1 sm:line-clamp-2 leading-snug'
          }`}>
            {listing.title || 'Untitled Listing'}
          </h3>

          {/* Price with Tabular Numerals */}
          <div className="mt-0.5 flex items-baseline justify-between gap-1 min-w-0">
            <span className={`font-extrabold text-slate-900 tabular-nums truncate ${
              compact ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-[13px]'
            }`}>
              {formatPrice(listing.price)}
            </span>
            {listing.priceType === 'negotiable' && (
              <span className="text-[8.5px] text-slate-500 font-medium shrink-0">Neg.</span>
            )}
            {listing.priceType === 'contact_for_price' && (
              <span className="text-[8.5px] text-slate-500 font-medium shrink-0">Contact</span>
            )}
          </div>
        </div>

        {/* Footer: Seller name & Direct Quick Contact Buttons */}
        <div className={`border-t border-slate-100 flex items-center justify-between gap-1 min-w-0 ${
          compact ? 'mt-1 pt-1' : 'mt-1.5 pt-1.5'
        }`}>
          <div className="flex items-center gap-0.5 min-w-0 flex-1">
            <span className="text-[9.5px] text-slate-600 truncate font-medium">
              {listing.sellerName || 'Verified Seller'}
            </span>
            {listing.sellerVerified && (
              <span title="Verified Seller" className="inline-flex shrink-0">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {listing.sellerWhatsapp && (
              <button
                onClick={handleWhatsApp}
                title="Direct WhatsApp"
                className="p-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-3 h-3 text-emerald-600" />
              </button>
            )}
            <button
              onClick={handleCall}
              title={listing.sellerPhone ? `Call ${listing.sellerPhone}` : 'Call Seller'}
              className="p-1 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors shrink-0 cursor-pointer"
            >
              <Phone className="w-3 h-3 text-slate-600" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
