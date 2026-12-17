import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Advertisement } from '../types';
import { useApp } from '../context/AppContext';
import { api, getAlternateImageUrl, normalizeImageUrl } from '../lib/api';
import {
  Flame,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag
} from 'lucide-react';

interface BoostedBannerCarouselProps {
  listings: Advertisement[];
  onSelectListing?: (id: string) => void;
}

const BANNER_VIEW_SESSION_KEY = 'kmu_banner_views_seen';
const FALLBACK_BANNER_IMAGE = '/assets/images/hero_marketplace_uganda_1792597314940.jpg';

const BannerArtworkBackdrop: React.FC<{ variant?: 'dark' | 'warm' }> = ({ variant = 'dark' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 900 160"
    preserveAspectRatio="none"
    className="absolute inset-0 w-full h-full pointer-events-none select-none"
  >
    <defs>
      <pattern id={`kmu-weave-${variant}`} width="28" height="28" patternUnits="userSpaceOnUse">
        <path
          d="M14 2 L26 14 L14 26 L2 14 Z"
          fill="none"
          stroke={variant === 'dark' ? '#fbbf24' : '#ffffff'}
          strokeWidth="1"
          strokeOpacity={variant === 'dark' ? '0.09' : '0.12'}
        />
        <circle
          cx="14"
          cy="14"
          r="1.4"
          fill={variant === 'dark' ? '#34d399' : '#fef3c7'}
          fillOpacity={variant === 'dark' ? '0.16' : '0.2'}
        />
      </pattern>
      <linearGradient id={`kmu-wave-gold-${variant}`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor={variant === 'dark' ? '#f59e0b' : '#ffffff'} stopOpacity="0.06" />
        <stop offset="55%" stopColor={variant === 'dark' ? '#fbbf24' : '#fde68a'} stopOpacity="0.22" />
        <stop offset="100%" stopColor={variant === 'dark' ? '#ea580c' : '#ffffff'} stopOpacity="0.14" />
      </linearGradient>
      <linearGradient id={`kmu-wave-emerald-${variant}`} x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
        <stop offset="60%" stopColor="#059669" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.04" />
      </linearGradient>
    </defs>

    {/* Geometric craft diamond pattern */}
    <rect width="900" height="160" fill={`url(#kmu-weave-${variant})`} />

    {/* Sweeping emerald & golden wave ribbons */}
    <path
      d="M0,125 C170,70 330,155 540,95 C690,52 790,90 900,45 L900,160 L0,160 Z"
      fill={`url(#kmu-wave-emerald-${variant})`}
    />
    <path
      d="M0,142 C210,110 380,45 610,108 C735,142 825,112 900,82 L900,160 L0,160 Z"
      fill={`url(#kmu-wave-gold-${variant})`}
    />

    {/* Crisp decorative accent arcs */}
    <path
      d="M-20,30 C180,-10 340,75 560,25 C710,-8 820,24 920,4"
      fill="none"
      stroke={variant === 'dark' ? '#fbbf24' : '#ffffff'}
      strokeOpacity={variant === 'dark' ? '0.18' : '0.24'}
      strokeWidth="1.5"
    />
    <circle
      cx="660"
      cy="34"
      r="46"
      fill="none"
      stroke={variant === 'dark' ? '#fbbf24' : '#ffffff'}
      strokeOpacity={variant === 'dark' ? '0.12' : '0.16'}
      strokeWidth="1.2"
    />
    <circle
      cx="660"
      cy="34"
      r="24"
      fill="none"
      stroke={variant === 'dark' ? '#34d399' : '#fef3c7'}
      strokeOpacity={variant === 'dark' ? '0.16' : '0.22'}
      strokeWidth="1.2"
    />
  </svg>
);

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
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isViewportVisible, setIsViewportVisible] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const containerRef = useRef<HTMLElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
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

  const currentAd = boostedListings[currentIndex];

  // Reset image fallback index when slide changes
  useEffect(() => {
    setCandidateIdx(0);
  }, [currentAd?.id]);

  const imageCandidates = useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    const rawList = Array.isArray(currentAd?.images) ? currentAd.images : [];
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
    if (!seen.has(FALLBACK_BANNER_IMAGE)) {
      out.push(FALLBACK_BANNER_IMAGE);
    }
    return out;
  }, [currentAd?.images]);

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
  useEffect(() => {
    if (!currentAd || !isViewportVisible || !isPageVisible) return;
    if (recordedViewsRef.current.has(currentAd.id) || hasSeenBannerInSession(currentAd.id)) return;
    recordedViewsRef.current.add(currentAd.id);
    markBannerSeenInSession(currentAd.id);

    api.recordBannerInteraction(currentAd.id, 'view').catch(() => {});
  }, [currentAd?.id, isViewportVisible, isPageVisible]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null || boostedListings.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const diff = startX - endX;
    if (Math.abs(diff) < 36) return;
    if (diff > 0) {
      setCurrentIndex((prev) => (prev + 1) % boostedListings.length);
    } else {
      setCurrentIndex((prev) => (prev - 1 + boostedListings.length) % boostedListings.length);
    }
  };

  const handleCardClick = (listing: Advertisement) => {
    api.recordBannerInteraction(listing.id, 'click').catch(() => {});
    if (onSelectListing) {
      onSelectListing(listing.id);
    } else {
      setSelectedListingId(listing.id);
    }
  };

  // If no products are currently boosted, show a slim single-row seller boost promotional strip
  if (boostedListings.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#b45309] via-[#ea580c] to-[#047857] text-white px-4 py-2.5 sm:px-6 sm:py-3 shadow-sm border border-amber-300/40">
          <BannerArtworkBackdrop variant="warm" />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-100 leading-none mb-1">
                <Flame className="w-3 h-3 text-amber-200 fill-amber-200 shrink-0" />
                <span className="truncate">Homepage Banner Space</span>
              </div>
              <h3 className="text-xs sm:text-base font-black tracking-tight truncate leading-tight">
                Boost Your Product to Uganda&apos;s Homepage Banner
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                void openUploadFlow();
              }}
              className="shrink-0 h-8 sm:h-9 px-3.5 sm:px-4 bg-white text-orange-800 hover:bg-amber-50 active:scale-95 font-extrabold text-[11px] sm:text-xs rounded-full shadow-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span>Boost Ad</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const listing = currentAd;
  const primaryImage = imageCandidates[candidateIdx] || FALLBACK_BANNER_IMAGE;

  const formattedPrice =
    listing.priceType === 'contact_for_price'
      ? 'Contact for Price'
      : `UGX ${Number(listing.price || 0).toLocaleString()}`;

  return (
    <section
      ref={containerRef}
      aria-label="Promotional Boosted Banner"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Slim Horizontal Rotating Banner with Soft Rounded Corners & Framed Product Showcase */}
      <div
        onClick={() => handleCardClick(listing)}
        className="group relative cursor-pointer overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#062119] via-[#0c2d22] to-[#2e1607] text-white shadow-md border border-amber-400/45 hover:border-amber-300/85 transition-colors h-[108px] sm:h-[120px] flex flex-row items-stretch"
      >
        <BannerArtworkBackdrop variant="dark" />

        {/* Left & Center Info Panel */}
        <div className="relative z-10 flex-1 min-w-0 pl-3.5 pr-2 py-2 sm:pl-6 sm:pr-4 sm:py-2.5 flex flex-col justify-between overflow-hidden">
          {/* Row 1: Smooth Pill Badges + District */}
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shrink-0 leading-none shadow-xs">
              <Flame className="w-2.5 h-2.5 fill-slate-950 shrink-0" />
              <span>Boosted</span>
            </span>
            {listing.categoryName && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/12 text-[10px] text-amber-200 font-semibold min-w-0 truncate leading-none max-w-[200px]">
                <Tag className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{listing.categoryName}</span>
              </span>
            )}
            {listing.district && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-200 min-w-0 truncate leading-none">
                <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{listing.district}</span>
              </span>
            )}
            {listing.sellerVerified && (
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold border border-emerald-400/35 shrink-0 leading-none">
                <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                <span>Verified</span>
              </span>
            )}
          </div>

          {/* Row 2: Product Title & Price */}
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-3 min-w-0">
            <h2 className="text-[13px] sm:text-base md:text-lg leading-tight font-extrabold text-white tracking-tight truncate group-hover:text-amber-300 transition-colors">
              {listing.title}
            </h2>
            <span className="text-sm sm:text-base md:text-lg font-black text-amber-400 tabular-nums leading-tight whitespace-nowrap shrink-0">
              {formattedPrice}
            </span>
          </div>

          {/* Row 3: Rounded CTA Button + Slide Indicator Pills */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick(listing);
                }}
                className="inline-flex items-center gap-1 h-7 sm:h-8 px-3.5 sm:px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] sm:text-xs rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
              >
                <span className="sm:hidden">View Deal</span>
                <span className="hidden sm:inline">View Product</span>
              </button>
              {listing.sellerName && (
                <span className="text-[11px] text-slate-200 hidden md:inline truncate min-w-0">
                  by <span className="text-white font-semibold">{listing.sellerName}</span>
                </span>
              )}
            </div>

            {boostedListings.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1.5 shrink-0 py-1 px-2 rounded-full bg-black/25 max-w-[115px] sm:max-w-none overflow-x-auto"
                role="tablist"
                aria-label="Boosted product slides"
              >
                {boostedListings.map((b, idx) => (
                  <button
                    key={b.id || idx}
                    type="button"
                    role="tab"
                    aria-selected={idx === currentIndex}
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer shrink-0 ${
                      idx === currentIndex
                        ? 'w-5 bg-amber-400'
                        : 'w-2 bg-white/40 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Softly Rounded Product Photo Showcase */}
        <div className="relative z-10 shrink-0 p-1.5 sm:p-2 flex items-center justify-center">
          {/* Warm Spotlight Glow Behind Photo Card */}
          <div className="absolute inset-2 rounded-2xl bg-amber-400/20 blur-md pointer-events-none" />

          {/* Secondary Back-Layer Card Accent for Depth */}
          <div className="relative w-[122px] xs:w-[136px] sm:w-[162px] md:w-[186px] h-full">
            <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-xl sm:rounded-2xl bg-amber-300/20 border border-amber-300/30 pointer-events-none" />

            {/* Main Rounded Photo Frame (Zero Sharp Corners) */}
            <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-white shadow-md ring-2 ring-amber-300/70 group-hover:ring-amber-300 transition-all">
              <img
                src={primaryImage}
                alt={listing.title}
                width={320}
                height={240}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                onError={() => {
                  if (candidateIdx + 1 < imageCandidates.length) {
                    setCandidateIdx((prev) => prev + 1);
                  }
                }}
              />
              {/* Subtle Bottom Gloss Highlight */}
              <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-slate-950/25 to-transparent pointer-events-none" />

              {listing.condition && (
                <div className="hidden sm:block absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-950/80 text-[9px] font-bold text-white uppercase tracking-wider pointer-events-none">
                  {listing.condition.replace(/_/g, ' ')}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

