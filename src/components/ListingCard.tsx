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

  const formatPrice = (amount: number) => {
    return `UGX ${amount.toLocaleString()}`;
  };

  const handleCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'phone').catch(() => {});
    window.location.href = `tel:${listing.sellerPhone}`;
  };

  const handleWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    api.trackContact(listing.id, 'whatsapp').catch(() => {});
    const cleanPhone = (listing.sellerWhatsapp || listing.sellerPhone).replace(/[^0-9]/g, '');
    const text = encodeURIComponent(`Hello, I saw your advertisement "${listing.title}" on FindIt Market Uganda and would like to inquire about it.`);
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
    const text = `Check out this listing on Kumpi Market Uganda:\n*${listing.title}*\nPrice: UGX ${listing.price.toLocaleString()} (${listing.district})\n${url}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: listing.title,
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
        compact ? 'aspect-[16/10] max-h-32 sm:max-h-36' : 'aspect-[4/3]'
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
        <div className={`absolute flex items-center gap-1 z-10 ${
          compact ? 'top-1 right-1' : 'top-1.5 right-1.5'
        }`}>
          <button
            onClick={handleShare}
            aria-label="Share listing to WhatsApp or social media"
            title="Share listing"
            className={`rounded-full bg-white/90 backdrop-blur-xs text-slate-600 hover:text-emerald-600 hover:scale-105 shadow-2xs transition-all cursor-pointer ${
              compact ? 'p-1' : 'p-1.5'
            }`}
          >
            <Share2 className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
          </button>

          <button
            onClick={handleToggleFav}
            aria-label="Save to favorites"
            title="Save to favorites"
            className={`rounded-full bg-white/90 backdrop-blur-xs text-slate-600 hover:text-rose-500 hover:scale-105 shadow-2xs transition-all cursor-pointer ${
              compact ? 'p-1' : 'p-1.5'
            }`}
          >
            <Heart className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${favorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Very Small, Compact Featured Badge */}
        {listing.packageId === 'featured' && (
          <span className={`absolute font-bold uppercase tracking-tight text-amber-950 bg-amber-400/95 rounded-xs shadow-2xs ${
            compact ? 'top-1 left-1 px-1 py-0.2 text-[8px]' : 'top-1.5 left-1.5 px-1.5 py-0.5 text-[8px] sm:text-[9px]'
          }`}>
            Featured
          </span>
        )}
      </div>

      {/* Card Content */}
      <div className={`${compact ? 'p-2' : 'p-3'} flex-1 flex flex-col justify-between min-w-0`}>
        <div>
          {/* Metadata line: Location and Subcategory / Near you */}
          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 font-medium min-w-0">
            <span className="flex items-center gap-0.5 truncate min-w-0">
              <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              <span className="truncate">{listing.district}</span>
            </span>
            {isNearUser ? (
              <span className="px-1 py-0.2 rounded text-[8px] font-bold text-emerald-800 bg-emerald-100 shrink-0">
                Near you
              </span>
            ) : (
              <span className="truncate text-[9px] text-slate-400 shrink-0 max-w-[80px]">
                {listing.subcategory}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className={`mt-1 font-bold text-slate-900 group-hover:text-emerald-700 transition-colors break-words min-w-0 ${
            compact ? 'text-[11px] sm:text-xs line-clamp-1 leading-tight' : 'text-xs sm:text-[13px] line-clamp-2 leading-snug'
          }`}>
            {listing.title}
          </h3>

          {/* Price with Tabular Numerals */}
          <div className="mt-1 flex items-baseline justify-between gap-1 min-w-0">
            <span className={`font-extrabold text-slate-900 tabular-nums truncate ${
              compact ? 'text-xs sm:text-[13px]' : 'text-xs sm:text-sm'
            }`}>
              {formatPrice(listing.price)}
            </span>
            {listing.priceType === 'negotiable' && (
              <span className="text-[9px] text-slate-500 font-medium shrink-0">Neg.</span>
            )}
            {listing.priceType === 'contact_for_price' && (
              <span className="text-[9px] text-slate-500 font-medium shrink-0">Contact</span>
            )}
          </div>
        </div>

        {/* Footer: Seller name & Direct Quick Contact Buttons */}
        <div className={`border-t border-slate-100 flex items-center justify-between gap-1.5 min-w-0 ${
          compact ? 'mt-1.5 pt-1.5' : 'mt-3 pt-2.5'
        }`}>
          <div className="flex items-center gap-0.5 min-w-0 flex-1">
            <span className="text-[10px] text-slate-600 truncate font-medium">
              {listing.sellerName}
            </span>
            {listing.sellerVerified && (
              <span title="Verified Seller" className="inline-flex shrink-0">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {listing.sellerWhatsapp && (
              <button
                onClick={handleWhatsApp}
                title="Direct WhatsApp"
                className={`rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0 cursor-pointer ${
                  compact ? 'p-1' : 'p-1.5'
                }`}
              >
                <MessageCircle className={compact ? 'w-3 h-3 text-emerald-600' : 'w-3.5 h-3.5 text-emerald-600'} />
              </button>
            )}
            <button
              onClick={handleCall}
              title={`Call ${listing.sellerPhone}`}
              className={`rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors shrink-0 cursor-pointer ${
                compact ? 'p-1' : 'p-1.5'
              }`}
            >
              <Phone className={compact ? 'w-3 h-3 text-slate-600' : 'w-3.5 h-3.5 text-slate-600'} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
