import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ExternalLink } from 'lucide-react';
import { PublicVideoAdvertisement } from '../types';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { launchExternalBrowserUrl } from '../lib/youtubeAds';

function shouldRespectDataOrMotionSaver(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
    const navConn = (navigator as any)?.connection || (navigator as any)?.mozConnection || (navigator as any)?.webkitConnection;
    if (navConn && navConn.saveData === true) {
      return true;
    }
  } catch {}
  return false;
}

export const HeroVideoAdPlayer: React.FC = () => {
  const { refreshDataCounter } = useApp();
  const [ads, setAds] = useState<PublicVideoAdvertisement[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabActive, setIsTabActive] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const [autoplayBlockedOrReduced] = useState(() =>
    shouldRespectDataOrMotionSaver()
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const recordedImpressionsRef = useRef<Set<string>>(new Set());
  const elapsedMsRef = useRef<number>(0);
  const targetDurationSecRef = useRef<number>(25);

  // Fetch active, approved, paid Hero Video Ads
  useEffect(() => {
    let cancelled = false;
    api
      .getLiveVideoAds('hero_video')
      .then((list) => {
        if (cancelled) return;
        const safeList = Array.isArray(list) ? list : [];
        setAds(safeList);
        setCurrentIndex(0);
      })
      .catch(() => {
        if (!cancelled) setAds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshDataCounter]);

  const activeAd = ads.length > 0 ? ads[currentIndex % ads.length] : null;

  // Track intersection visibility so offscreen ads pause rotation
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting && entry.intersectionRatio >= 0.25);
        }
      },
      { threshold: [0, 0.25, 0.5] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ads.length]);

  // Track browser tab active/hidden state
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      setIsTabActive(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const advanceToNextAd = useCallback(() => {
    elapsedMsRef.current = 0;
    if (ads.length > 1) {
      setCurrentIndex((prev) => (prev + 1) % ads.length);
    }
  }, [ads.length]);

  // Record one impression per ad playback cycle
  useEffect(() => {
    if (!activeAd || !isVisible || !isTabActive) return;
    const cycleKey = `${activeAd.id}:${currentIndex}`;
    if (recordedImpressionsRef.current.has(cycleKey)) return;
    recordedImpressionsRef.current.add(cycleKey);
    void api.trackVideoAdEvent(activeAd.id, 'impression', 'hero_video');
  }, [activeAd?.id, currentIndex, isVisible, isTabActive]);

  // Advance rotation according to exact video duration in seconds while visible & active
  useEffect(() => {
    if (!activeAd) return;
    elapsedMsRef.current = 0;
    targetDurationSecRef.current = Math.max(5, Math.min(3600, Number(activeAd.videoDurationSeconds || 20)));

    const tick = setInterval(() => {
      if (!isVisible || !isTabActive) return;
      elapsedMsRef.current += 1000;
      if (elapsedMsRef.current >= targetDurationSecRef.current * 1000) {
        advanceToNextAd();
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [activeAd?.id, isVisible, isTabActive, advanceToNextAd]);

  if (!activeAd) {
    return null;
  }

  const destinationUrl = (activeAd.destinationUrl || activeAd.websiteUrl || activeAd.youtubeUrl || '').trim();
  const hasWebsiteUrl = Boolean(activeAd.websiteUrl && activeAd.websiteUrl.trim().length > 0);
  const fallbackThumb =
    activeAd.previewImageUrl ||
    activeAd.thumbnailUrl ||
    (activeAd.youtubeVideoId ? `https://img.youtube.com/vi/${activeAd.youtubeVideoId}/hqdefault.jpg` : '');

  const handleOpenDestination = (e: React.MouseEvent<HTMLAnchorElement>, targetUrl: string) => {
    if (!targetUrl) {
      e.preventDefault();
      return;
    }
    void api.trackVideoAdEvent(activeAd.id, 'click', 'hero_video');
    // For Android APK WebView / Capacitor wrappers ensure external browser launch
    if (typeof window !== 'undefined' && (window.location.protocol === 'file:' || navigator.userAgent.includes('KumpiMarketApp'))) {
      e.preventDefault();
      launchExternalBrowserUrl(targetUrl);
    }
  };

  const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
    activeAd.youtubeVideoId
  )}?autoplay=1&mute=1&playsinline=1&controls=0&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3&loop=1&playlist=${encodeURIComponent(
    activeAd.youtubeVideoId
  )}`;

  return (
    <div ref={containerRef} className="mt-2 w-full max-w-xl mx-auto">
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-emerald-800/80 shadow-md select-none">
        {/* Embedded Pure Video Layer (always muted, zero YouTube controls, zero source overlays) */}
        {!autoplayBlockedOrReduced ? (
          <iframe
            key={activeAd.id}
            src={embedSrc}
            title={activeAd.title || 'Sponsored Video'}
            loading="lazy"
            allow="autoplay; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 w-full h-full border-0 pointer-events-none"
            aria-hidden="true"
          />
        ) : (
          <img
            src={fallbackThumb}
            alt="Sponsored video advertisement"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Full Click-Capture Overlay: tapping video launches another browser window */}
        <a
          href={destinationUrl || activeAd.youtubeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => handleOpenDestination(e, destinationUrl || activeAd.youtubeUrl)}
          aria-label="Open advertised destination in new browser"
          className="absolute inset-0 z-10 block cursor-pointer"
        />

        {/* Minimal Sponsored Indicator (no video source, no profile, no playback/audio controls) */}
        <span className="pointer-events-none absolute top-2 left-2 z-20 px-1.5 py-0.5 rounded bg-black/60 text-white/90 text-[10px] font-bold tracking-wide uppercase">
          Sponsored
        </span>

        {/* Optional Visit Button shown ONLY when advertiser submitted a website URL */}
        {hasWebsiteUrl && (
          <a
            href={activeAd.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDestination(e, activeAd.websiteUrl || destinationUrl);
            }}
            className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-md border border-emerald-400/50 transition-colors cursor-pointer"
          >
            <span>Visit</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
};
