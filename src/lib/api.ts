import {
  Advertisement,
  AdvertisementStatus,
  Category,
  PlatformSettings,
  PaymentTransaction,
  WantedRequest,
  Conversation,
  ListingReport,
  AuditLog,
  AdminStats,
  User,
  PromotionPackage,
  PrivacyRequest,
  AdminPasscodeInfo,
  AdminPasscodeStatus
} from '../types';
import { INITIAL_LISTINGS, INITIAL_SETTINGS, INITIAL_CATEGORIES, INITIAL_WANTED_REQUESTS } from '../data/initialData';
import { getFirebaseIdToken } from './firebase';
import { normalizePackagesMap } from './packages';
import { isSafeMediaUrl, sanitizeAttributesRecord, sanitizePhoneInput, sanitizePlainText } from './sanitize';

export const ACCOUNT_WORKER_BASE = (
  import.meta.env.VITE_ACCOUNT_WORKER_URL || 'https://kumpimarketaccountworker.saviorquest3.workers.dev'
)
  .trim()
  .replace(/\/+$/, '');

export const PUBLIC_MEDIA_ORIGIN = (
  import.meta.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com'
)
  .trim()
  .replace(/\/+$/, '');

function shouldPreferRemoteMediaOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  const host = window.location.hostname.toLowerCase();
  return (
    proto === 'file:' ||
    proto === 'capacitor:' ||
    proto === 'ionic:' ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.github.io') ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('KumpiMarketApp'))
  );
}

export function normalizeImageUrl(url: string | undefined): string {
  const clean = typeof url === 'string' ? url.trim() : '';
  if (!clean || clean === 'null' || clean === 'undefined' || !isSafeMediaUrl(clean)) {
    return '/assets/images/hero_marketplace_uganda_1792597314940.jpg';
  }
  if (clean.startsWith('data:image/') || clean.startsWith('blob:')) {
    return clean;
  }
  if (clean.startsWith('/src/assets/')) {
    return clean.replace('/src/assets/', '/assets/');
  }
  if (
    clean.startsWith(ACCOUNT_WORKER_BASE) ||
    clean.includes('kumpimarketaccountworker.saviorquest3.workers.dev/')
  ) {
    return clean.startsWith('http://') ? `https://${clean.slice('http://'.length)}` : clean;
  }
  const uploadsQueryIdx = clean.indexOf('/api/uploads?key=');
  if (uploadsQueryIdx !== -1) {
    const suffix = clean.slice(uploadsQueryIdx);
    const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
    if (rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) {
      return `${ACCOUNT_WORKER_BASE}${suffix}`;
    }
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      try {
        const parsed = new URL(clean);
        const host = parsed.hostname.toLowerCase();
        if (host === 'kumpimarketuganda.com' || host === 'www.kumpimarketuganda.com') {
          return `${PUBLIC_MEDIA_ORIGIN}${suffix}`;
        }
        return parsed.protocol === 'http:' ? `https://${clean.slice('http://'.length)}` : clean;
      } catch {
        return `${PUBLIC_MEDIA_ORIGIN}${suffix}`;
      }
    }
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${suffix}` : suffix;
  }
  if (clean.startsWith('kyc/') || clean.startsWith('avatars/')) {
    return `${ACCOUNT_WORKER_BASE}/api/uploads?key=${encodeURIComponent(clean)}`;
  }
  if (clean.startsWith('api/uploads')) {
    const rel = `/${clean}`;
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${rel}` : rel;
  }
  if (clean.startsWith('/api/uploads')) {
    return shouldPreferRemoteMediaOrigin() ? `${PUBLIC_MEDIA_ORIGIN}${clean}` : clean;