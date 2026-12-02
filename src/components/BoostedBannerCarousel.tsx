import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import {
  Flame,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Tag
} from 'lucide-react';

interface BoostedBannerCarouselProps {
  listings: Advertisement[];
  onSelectListing?: (id: string) => void;
}

export const BoostedBannerCarousel: React.FC<BoostedBannerCarouselProps> = ({
  listings,
  onSelectListing
}) => {
  const { settings, setSelectedListingId, setIsPostingAd } = useApp();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const recordedViewsRef = useRef<Set<string>>(new Set());

  // 1. Strict Filter for Qualified Boosted Products
  // Requirements:
  // - Must be active
  // - Must be explicitly boosted (isBoosted === true)
  // - Must not be deactivated by admin (isBannerActive !== false)
  // - Must not be expired (boostExpiresAt > now)
  // - Standard and Featured packages without boosting MUST NOT qualify
  const boostedListings = useMemo(() => {
    const now = Date.now();
    return listings.filter((ad) => {
      if (!ad || ad.status !== 'active') return false;
      if (!ad.isBoosted) return false;
      if (ad.isBannerActive === false) return false;

      if (ad.boostExpiresAt) {
        const boostExpMs = new Date(ad.boostExpiresAt).getTime();
        if (!isNaN(boostExpMs) && boostExpMs <= now) {
          return false;
        }
      }

      if (ad.expiresAt) {
        const overallExpMs = new Date(ad.expiresAt).getTime();
        if (!isNaN(overallExpMs) && overallExpMs <= now) {
          return false;
        }
      }

      return true;
    });
  }, [listings]);

  // Keep currentIndex bounded if boostedListings count changes
  useEffect(() => {
    if (currentIndex >= boostedListings.length && boostedListings.length > 0) {
      setCurrentIndex(0);
    }
  }, [boostedListings.length, currentIndex]);

  // Rotation timing: default 5 seconds (5000ms) or admin-configured
  const rotationSeconds = settings?.boostBannerRotationSeconds || 5;
  const rotationMs = Math.max(3000, rotationSeconds * 1000);

  // Auto-rotation timer
  useEffect(() => {
    if (boostedListings.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % boostedListings.length);
    }, rotationMs);

    return () => clearInterval(timer);
  }, [boostedListings.length, isPaused, rotationMs]);

  // Record impression / view when a slide comes into view
  const currentAd = boostedListings[currentIndex];
  useEffect(() => {
    if (!currentAd) return;
    if (recordedViewsRef.current.has(currentAd.id)) return;
    recordedViewsRef.current.add(currentAd.id);

    // Call API non-blockingly
    api.recordBannerInteraction(currentAd.id, 'view').catch(() => {});
  }, [currentAd?.id]);

  const handleNext = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (boostedListings.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % boostedListings.length);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (boostedListings.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + boostedListings.length) % boostedListings.length);
  };

  const handleCardClick = (listing: Advertisement) => {
    api.recordBannerInteraction(listing.id, 'click').catch(() => {});
    if (onSelectListing) {
      onSelectListing(listing.id);
    } else {
      setSelectedListingId(listing.id);
    }
  };

  // If no products are currently boosted, show an engaging seller boost promotional banner
  if (boostedListings.length === 0) {
    return (
      <div className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white p-4 sm:p-6 shadow-md border border-amber-500/30">
          <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1.5 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold uppercase tracking-wider text-amber-100">
                <Flame className="w-3.5 h-3.5 text-amber-200 fill-amber-200" />
                Featured Promotional Space
              </div>
              <h3 className="text-lg sm:text-2xl font-black tracking-tight">
                Boost Your Product to Uganda's Homepage Banner
              </h3>
              <p className="text-xs sm:text-sm text-amber-100/90 max-w-xl">
                Get up to 5x more buyer calls & direct WhatsApp orders with Kumpi Boost. Rotating every 5 seconds on the homepage.
              </p>
            </div>
            <button
              onClick={() => setIsPostingAd(true)}
              className="shrink-0 px-5 py-2.5 bg-white text-orange-700 hover:bg-amber-50 active:scale-95 font-black text-sm rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-orange-600" />
              <span>Boost Your Ad Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const listing = currentAd;
  const primaryImage =
    listing.images && listing.images.length > 0
      ? listing.images[0]
      : '/assets/images/hero_marketplace_uganda_1792597314940.jpg';

  // Format price
  const formattedPrice =
    listing.priceType === 'contact_for_price'
      ? 'Contact for Price'
      : `UGX ${Number(listing.price || 0).toLocaleString()}`;

  return (
    <section
      aria-label="Promotional Boosted Banner"
      className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Banner Container */}
      <div
        onClick={() => handleCardClick(listing)}
        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 text-white shadow-xl border border-amber-500/30 transition-all hover:border-amber-400/60 hover:shadow-2xl"
      >
        {/* Ambient Glows */}
        <div className="absolute -left-20 -top-20 w-72 h-72 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -right-20 -bottom-20 w-72 h-72 bg-orange-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6 p-4 sm:p-6 lg:p-7 min-h-[200px] sm:min-h-[240px]">
          {/* Left Column: Product Info & CTA */}
          <div className="flex-1 space-y-2.5 sm:space-y-3.5 w-full min-w-0">
            {/* Top Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-sm animate-pulse">
                <Flame className="w-3.5 h-3.5 fill-slate-950" />
                Boosted Deal
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 backdrop-blur-md text-[11px] text-amber-200 font-medium">
                <Tag className="w-3 h-3" />
                {listing.categoryName || 'Marketplace'}
              </span>
              {listing.sellerVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Seller
                </span>
              )}
            </div>

            {/* Title */}
            <h2 className="text-lg sm:text-2xl lg:text-3xl font-black text-white tracking-tight line-clamp-2 group-hover:text-amber-300 transition-colors">
              {listing.title}
            </h2>

            {/* Price & Location */}
            <div className="flex flex-wrap items-baseline gap-3 sm:gap-4">
              <span className="text-xl sm:text-2xl lg:text-3xl font-black text-amber-400 tabular-nums">
                {formattedPrice}
              </span>
              {listing.district && (
                <div className="flex items-center gap-1 text-xs sm:text-sm text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{listing.district}</span>
                </div>
              )}
            </div>

            {/* Seller & CTA Button */}
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick(listing);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <span>View Product</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-400 hidden sm:inline">
                Sold by <span className="text-slate-200 font-semibold">{listing.sellerName}</span>
              </span>
            </div>
          </div>

          {/* Right Column: High-Res Product Image */}
          <div className="relative w-full md:w-72 lg:w-96 shrink-0 aspect-[16/10] sm:aspect-[4/3] md:aspect-[16/10] overflow-hidden rounded-xl bg-slate-950/60 border border-white/10 shadow-inner">
            <img
              src={primaryImage}
              alt={listing.title}
              loading="eager"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
              }}
            />
            {/* Condition overlay pill */}
            {listing.condition && (
              <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[10px] sm:text-xs font-bold text-white uppercase tracking-wider">
                {listing.condition.replace(/_/g, ' ')}
              </div>
            )}
          </div>
        </div>

        {/* Carousel Navigation Controls (Visible if more than 1 boosted ad) */}
        {boostedListings.length > 1 && (
          <>
            {/* Prev Arrow */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous boosted product"
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/50 hover:bg-black/80 backdrop-blur-sm text-white flex items-center justify-center opacity-80 hover:opacity-100 transition-opacity z-20 cursor-pointer shadow-md"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Next Arrow */}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next boosted product"
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/50 hover:bg-black/80 backdrop-blur-sm text-white flex items-center justify-center opacity-80 hover:opacity-100 transition-opacity z-20 cursor-pointer shadow-md"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Progress Dots */}
            <div
              className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm"
              onClick={(e) => e.stopPropagation()}
            >
              {boostedListings.map((b, idx) => (
                <button
                  key={b.id || idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentIndex ? 'w-6 bg-amber-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
