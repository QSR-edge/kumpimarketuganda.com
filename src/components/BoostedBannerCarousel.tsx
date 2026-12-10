import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { api, normalizeImageUrl } from '../lib/api';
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

const BANNER_VIEW_SESSION_KEY = 'kmu_banner_views_seen';

function hasSeenBannerInSession(id: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(BANNER_VIEW_SESSION_KEY);
    if (!raw) return false;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.includes(id);
  } catch {
    return false;
  }
}

function markBannerSeenInSession(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(BANNER_VIEW_SESSION_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr) || arr.includes(id)) return;
    const next = [...arr.slice(-100), id];
    sessionStorage.setItem(BANNER_VIEW_SESSION_KEY, JSON.stringify(next));
  } catch {}
}

export const BoostedBannerCarousel: React.FC<BoostedBannerCarouselProps> = ({
  listings,
  onSelectListing
}) => {
  const { settings, setSelectedListingId, openUploadFlow } = useApp();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isViewportVisible, setIsViewportVisible] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const containerRef = useRef<HTMLElement | null>(null);
  const recordedViewsRef = useRef<Set<string>>(new Set());
  const preloadedImagesRef = useRef<Set<string>>(new Set());

  // 1. Strict Filter for Qualified Boosted Products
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

  // Pause rotation & view tracking when browser tab is backgrounded
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisChange = () => setIsPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  // Pause rotation & view tracking when banner is scrolled out of view
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setIsViewportVisible(entries[0].isIntersecting);
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [boostedListings.length]);

  // Preload boosted banner images once in browser cache so 5s slide transitions cause zero fetches
  useEffect(() => {
    if (typeof window === 'undefined' || boostedListings.length === 0) return;
    for (const ad of boostedListings) {
      const src = normalizeImageUrl(ad.images?.[0]);
      if (!src || preloadedImagesRef.current.has(src)) continue;
      preloadedImagesRef.current.add(src);
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    }
  }, [boostedListings]);

  // Keep currentIndex bounded if boostedListings count changes
  useEffect(() => {
    if (currentIndex >= boostedListings.length && boostedListings.length > 0) {
      setCurrentIndex(0);
    }
  }, [boostedListings.length, currentIndex]);

  // Rotation timing: default 5 seconds (5000ms) or admin-configured
  const rotationSeconds = settings?.boostBannerRotationSeconds || 5;
  const rotationMs = Math.max(3000, rotationSeconds * 1000);

  // Auto-rotation timer (only active while visible in viewport and foreground tab)
  useEffect(() => {
    if (boostedListings.length <= 1 || isPaused || !isViewportVisible || !isPageVisible) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % boostedListings.length);
    }, rotationMs);

    return () => clearInterval(timer);
  }, [boostedListings.length, isPaused, isViewportVisible, isPageVisible, rotationMs]);

  // Record impression / view at most once per browser session when actually visible
  const currentAd = boostedListings[currentIndex];
  useEffect(() => {
    if (!currentAd || !isViewportVisible || !isPageVisible) return;
    if (recordedViewsRef.current.has(currentAd.id) || hasSeenBannerInSession(currentAd.id)) return;
    recordedViewsRef.current.add(currentAd.id);
    markBannerSeenInSession(currentAd.id);

    // Call API non-blockingly (buffered on app backend)
    api.recordBannerInteraction(currentAd.id, 'view').catch(() => {});
  }, [currentAd?.id, isViewportVisible, isPageVisible]);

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

  // If no products are currently boosted, show a compact seller boost promotional strip
  if (boostedListings.length === 0) {
    return (
      <div className="max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 w-full">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-3.5 py-2.5 sm:px-5 sm:py-3 shadow-sm border border-amber-500/30">
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
            <div className="space-y-0.5 text-center sm:text-left min-w-0">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold uppercase tracking-wider text-amber-100">
                <Flame className="w-3 h-3 text-amber-200 fill-amber-200" />
                Featured Promotional Space
              </div>
              <h3 className="text-sm sm:text-base font-black tracking-tight truncate">
                Boost Your Product to Uganda's Homepage Banner
              </h3>
              <p className="text-[11px] sm:text-xs text-amber-100/90 max-w-xl truncate">
                Get more buyer calls &amp; direct WhatsApp orders. Rotating every 5 seconds.
              </p>
            </div>
            <button
              onClick={() => {
                void openUploadFlow();
              }}
              className="shrink-0 px-3.5 py-1.5 bg-white text-orange-700 hover:bg-amber-50 active:scale-95 font-extrabold text-xs rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600" />
              <span>Boost Your Ad Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const listing = currentAd;
  const primaryImage =
    listing.images && listing.images.length > 0
      ? normalizeImageUrl(listing.images[0])
      : '/assets/images/hero_marketplace_uganda_1792597314940.jpg';

  // Format price
  const formattedPrice =
    listing.priceType === 'contact_for_price'
      ? 'Contact for Price'
      : `UGX ${Number(listing.price || 0).toLocaleString()}`;

  return (
    <section
      ref={containerRef}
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
        className="group relative cursor-pointer overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 text-white shadow-md border border-amber-500/30 transition-all hover:border-amber-400/60"
      >
        {/* Ambient Glows */}
        <div className="absolute -left-16 -top-16 w-44 h-44 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 w-44 h-44 bg-orange-600/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-row items-center justify-between gap-[clamp(0.6rem,1.6vw,1.5rem)] px-[clamp(1.75rem,3vw,2.75rem)] py-[clamp(0.6rem,1.25vw,1.1rem)] min-h-[clamp(104px,14vw,160px)]">
          {/* Left Column: Product Info & CTA */}
          <div className="flex-1 space-y-[clamp(0.2rem,0.6vw,0.45rem)] min-w-0">
            {/* Top Badges */}
            <div className="flex flex-wrap items-center gap-[clamp(0.25rem,0.7vw,0.45rem)]">
              <span className="inline-flex items-center gap-1 px-[clamp(0.35rem,0.8vw,0.55rem)] py-0.5 rounded bg-amber-500 text-slate-950 text-[clamp(8.5px,1vw,10.5px)] font-black uppercase tracking-wider shadow-xs">
                <Flame className="w-[clamp(9.5px,1.1vw,12px)] h-[clamp(9.5px,1.1vw,12px)] fill-slate-950" />
                Boosted Deal
              </span>
              <span className="inline-flex items-center gap-1 px-[clamp(0.35rem,0.7vw,0.5rem)] py-0.5 rounded bg-white/10 text-[clamp(8.5px,1vw,10.5px)] text-amber-200 font-medium truncate max-w-[clamp(85px,20vw,210px)]">
                <Tag className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{listing.categoryName || 'Marketplace'}</span>
              </span>
              {listing.sellerVerified && (
                <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[clamp(9px,0.95vw,10.5px)] font-semibold border border-emerald-500/30">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  Verified Seller
                </span>
              )}
            </div>

            {/* Title */}
            <h2 className="text-[clamp(0.8rem,1.6vw,1.25rem)] leading-tight font-extrabold text-white tracking-tight line-clamp-1 sm:line-clamp-2 group-hover:text-amber-300 transition-colors">
              {listing.title}
            </h2>

            {/* Price & Location */}
            <div className="flex flex-wrap items-baseline gap-[clamp(0.4rem,1.1vw,0.85rem)]">
              <span className="text-[clamp(0.85rem,1.75vw,1.35rem)] font-black text-amber-400 tabular-nums leading-tight">
                {formattedPrice}
              </span>
              {listing.district && (
                <div className="flex items-center gap-1 text-[clamp(10px,1.1vw,12px)] text-slate-300 min-w-0">
                  <MapPin className="w-[clamp(10.5px,1.15vw,13px)] h-[clamp(10.5px,1.15vw,13px)] text-amber-400 shrink-0" />
                  <span className="truncate">{listing.district}</span>
                </div>
              )}
            </div>

            {/* Seller & CTA Button */}
            <div className="pt-[clamp(0.125rem,0.4vw,0.25rem)] flex flex-wrap items-center gap-[clamp(0.4rem,1vw,0.75rem)]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick(listing);
                }}
                className="inline-flex items-center gap-1.5 px-[clamp(0.55rem,1.25vw,0.95rem)] py-[clamp(0.3rem,0.65vw,0.5rem)] bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-[clamp(10px,1.1vw,12.5px)] rounded-lg shadow-sm transition-transform active:scale-95 cursor-pointer"
              >
                <span>View Product</span>
                <ArrowRight className="w-[clamp(11.5px,1.2vw,14px)] h-[clamp(11.5px,1.2vw,14px)]" />
              </button>
              <span className="text-[clamp(10px,1.05vw,12px)] text-slate-400 hidden sm:inline truncate">
                Sold by <span className="text-slate-200 font-semibold">{listing.sellerName}</span>
              </span>
            </div>
          </div>

          {/* Right Column: Balanced Responsive Product Thumbnail */}
          <div className="relative w-[clamp(112px,25vw,280px)] aspect-[4/3] sm:aspect-[16/10] shrink-0 overflow-hidden rounded-lg bg-slate-950/60 border border-white/15 shadow-inner">
            <img
              src={primaryImage}
              alt={listing.title}
              width={320}
              height={240}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
              }}
            />
            {listing.condition && (
              <div className="hidden sm:block absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[clamp(8px,0.8vw,9.5px)] font-bold text-white uppercase tracking-wider">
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
              className="absolute left-1.5 sm:left-2 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition-opacity z-20 cursor-pointer shadow-sm"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Next Arrow */}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next boosted product"
              className="absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition-opacity z-20 cursor-pointer shadow-sm"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Progress Dots */}
            <div
              className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20 px-2 py-0.5 rounded-full bg-black/45"
              onClick={(e) => e.stopPropagation()}
            >
              {boostedListings.map((b, idx) => (
                <button
                  key={b.id || idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    idx === currentIndex ? 'w-4 bg-amber-400' : 'w-1 bg-white/40 hover:bg-white/70'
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
