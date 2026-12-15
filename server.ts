import 'dotenv/config';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'node:zlib';
import { db, type AdminPasscodeRecord } from './server/db.ts';
import {
  ADMIN_EMAIL,
  GMAIL_ONLY_ERROR,
  constantTimeCompareStrings,
  extractBearerToken,
  getCorsHeaders,
  hashAdminPasscode,
  isAdminToken,
  isAllowedGmailEmail,
  signAdminUnlockToken,
  verifyAdminPasscodeHash,
  verifyAdminUnlockToken,
  verifyFirebaseIdTokenDetailed,
  verifyWalletPinHash,
  type VerifiedFirebaseToken,
} from './server/firebaseJwt.ts';
import {
  scanAndStripImageBuffer,
  storeImagesCloudflareOrFallback,
  getObjectFromR2,
  deleteObjectFromR2,
  extractR2KeyFromUrl,
  createR2PresignedPutUrl,
  getR2Config,
} from './server/r2Storage.ts';
import {
  cleanupPrivateAdminTablesInPublicD1,
  deleteAdminPasscodeFromD1,
  deleteCategoryFromD1,
  deleteListingFromD1,
  deleteWantedFromD1,
  exportSnapshotAsSqliteDump,
  getAdminPasscodesFromD1,
  getAllUsersFromD1,
  getAuditLogsFromD1,
  getCategoriesFromD1,
  getConversationsFromD1,
  getD1Config,
  getUsersD1Config,
  getD1TableCounts,
  getListingByIdFromD1,
  getListingsFromD1,
  getOrCreateAdminHmacSecretFromD1,
  getPaymentsFromD1,
  getPrivacyRequestsFromD1,
  getReportsFromD1,
  getSettingsFromD1,
  getUserFromD1,
  getWantedRequestsFromD1,
  incrementListingMetricInD1,
  insertAdminPasscodeToD1,
  syncAuditLogToD1,
  syncCategoryToD1,
  syncConversationToD1,
  syncListingToD1,
  syncPaymentToD1,
  syncPrivacyRequestToD1,
  syncReportToD1,
  syncSettingsToD1,
  syncSnapshotToD1,
  syncUserToD1,
  syncWantedToD1,
  toggleAdminPasscodeInD1,
  touchAdminPasscodeUsedInD1,
  updateListingFieldsInD1,
  updateListingsSellerVerifiedInD1,
  updateReportStatusInD1,
  updateWantedStatusInD1,
} from './server/d1Storage.ts';
import { getDefaultPrivilegesForTier, isEligibleSubscriptionPackage, normalizePackagesMap, resolveSubscriptionTierId } from './src/lib/packages.ts';
import { User, Advertisement, PlatformSettings } from './src/types.ts';
import { calculateWithdrawalBreakdown } from './src/lib/withdrawalTariff.ts';
import jjumaHandler from './server/jjumaHandler.ts';

const ACCOUNT_WORKER_BASE = (
  process.env.ACCOUNT_WORKER_URL ||
  process.env.VITE_ACCOUNT_WORKER_URL ||
  'https://kumpimarketaccountworker.saviorquest3.workers.dev'
)
  .trim()
  .replace(/\/+$/, '');

async function tryProxyToAccountWorker(
  req: Request,
  res: Response,
  action: string,
  extraQuery?: Record<string, string | undefined>
): Promise<boolean> {
  if (!ACCOUNT_WORKER_BASE.startsWith('https://')) return false;
  try {
    const targetUrl = new URL(`${ACCOUNT_WORKER_BASE}/api/d1`);
    targetUrl.searchParams.set('action', action);
    if (extraQuery) {
      for (const [k, v] of Object.entries(extraQuery)) {
        if (v !== undefined && v !== '') targetUrl.searchParams.set(k, v);
      }
    }
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.trim()) {
      headers['Authorization'] = authHeader.trim();
    }
    const passcodeHeader = req.headers['x-admin-passcode-token'];
    if (typeof passcodeHeader === 'string' && passcodeHeader.trim()) {
      headers['X-Admin-Passcode-Token'] = passcodeHeader.trim();
    }
    const method = req.method.toUpperCase() === 'POST' ? 'POST' : 'GET';
    const upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(req.body || {}) : undefined,
      signal: AbortSignal.timeout(8500),
    });
    const ct = upstream.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return false;
    const data = await upstream.json().catch(() => null);
    if (!data) return false;
    res.status(upstream.status).json(data);
    return true;
  } catch {
    return false;
  }
}

const accountWorkerUserCache = new Map<string, { user: User; fetchedAt: number }>();

function invalidateAccountWorkerUserCache(uid?: string, email?: string) {
  if (uid) accountWorkerUserCache.delete(`uid:${uid}`);
  if (email) accountWorkerUserCache.delete(`email:${email.trim().toLowerCase()}`);
}

async function fetchLiveAccountWorkerUser(
  bearer: string,
  uid: string,
  email?: string,
  forceFresh = false
): Promise<User | null> {
  if (!ACCOUNT_WORKER_BASE.startsWith('https://') || !bearer || !uid) return null;
  const cacheKey = `uid:${uid}`;
  const cached = accountWorkerUserCache.get(cacheKey);
  if (!forceFresh && cached && Date.now() - cached.fetchedAt < 8000) {
    return cached.user;
  }
  try {
    const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=user`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${bearer}`,
      },
      signal: AbortSignal.timeout(forceFresh ? 3500 : 1800),
    });
    if (!upstream.ok) return null;
    const data = (await upstream.json().catch(() => null)) as { user?: User | null } | null;
    if (data?.user && data.user.id) {
      const merged = db.upsertUserRecord(data.user);
      accountWorkerUserCache.set(cacheKey, { user: merged, fetchedAt: Date.now() });
      if (email) {
        accountWorkerUserCache.set(`email:${email.trim().toLowerCase()}`, { user: merged, fetchedAt: Date.now() });
      }
      return merged;
    }
  } catch {
    // Non-fatal fallback to local/D1 user record
  }
  return null;
}

function isListingSellerRestricted(listing: any): boolean {
  if (!listing) return false;
  if (listing.sellerSuspended === true) return true;
  if (listing.sellerId) {
    const seller = db.getUser(String(listing.sellerId));
    if (seller && (seller.accountStatus === 'suspended' || seller.accountStatus === 'banned')) {
      return true;
    }
  }
  return false;
}

async function forwardAuditLogToAccountWorkerExpress(req: Request, logEntry: Record<string, any>): Promise<boolean> {
  if (!ACCOUNT_WORKER_BASE.startsWith('https://') || !logEntry?.id) return false;
  try {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.trim()) return false;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader.trim(),
    };
    const passcodeHeader = req.headers['x-admin-passcode-token'];
    if (typeof passcodeHeader === 'string' && passcodeHeader.trim()) {
      headers['X-Admin-Passcode-Token'] = passcodeHeader.trim();
    }
    const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=audit-log`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ auditLog: logEntry }),
      signal: AbortSignal.timeout(6000),
    });
    return upstream.ok;
  } catch {
    return false;
  }
}

const syncStats = {
  firestoreConnected: false,
  d1Configured: getD1Config().configured,
  realtimeActive: false,
  lastSyncedAt: null as string | null,
  lastPulledCount: 0,
  lastPushedCount: 0,
  lastError: null as string | null
};

function isLegitimateServerListing(listing: Partial<Advertisement> | undefined | null): boolean {
  if (!listing) return false;
  if (listing.status === 'awaiting_payment') return false;
  return (
    Number(listing.feePaidUgx || 0) > 0 ||
    listing.isFreeListing === true ||
    listing.paymentProvider === 'free_posting' ||
    listing.paymentProvider === 'package_subscription' ||
    listing.coveredBySubscription === true ||
    Boolean(listing.subscriptionId)
  );
}

function sanitizeUserForResponse(u: Partial<User> | undefined | null): Record<string, any> | null {
  if (!u) return null;
  const {
    password: _pw,
    tokensValidAfterSec: _tva,
    avatarR2Key: _ak,
    nationalIdR2Key: _nk,
    ...safe
  } = u as any;
  return safe;
}

function sanitizeServerText(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function containsDangerousServerMarkup(raw: unknown): boolean {
  if (typeof raw !== 'string' || !raw) return false;
  return (
    /<\s*(script|iframe|object|embed|meta|link|base|form)\b/i.test(raw) ||
    /<\s*svg\b[^>]*\bon\w+\s*=/i.test(raw) ||
    /\bon(?:error|load|click|mouseover|focus|blur|submit)\s*=/i.test(raw) ||
    /\b(?:javascript|vbscript)\s*:/i.test(raw) ||
    /data\s*:\s*text\/html/i.test(raw)
  );
}

function isSafeServerMediaUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) return true;
  if (/^(?:javascript|vbscript|data):/i.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function maskServerNin(raw: unknown): string {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}${'*'.repeat(Math.max(4, clean.length - 6))}${clean.slice(-4)}`;
}

function sanitizeServerAttributes(attrs: unknown): Record<string, string | number | boolean> {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return {};
  const out: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [k, v] of Object.entries(attrs as Record<string, unknown>)) {
    if (count >= 30) break;
    const key = sanitizeServerText(k, 60);
    if (!key || containsDangerousServerMarkup(key)) continue;
    if (typeof v === 'string') {
      const val = sanitizeServerText(v, 300);
      if (containsDangerousServerMarkup(val)) continue;
      out[key] = val;
      count++;
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = v;
      count++;
    } else if (typeof v === 'boolean') {
      out[key] = v;
      count++;
    }
  }
  return out;
}

const serverRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkServerRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = serverRateBuckets.get(bucketKey);
  if (prev && prev.resetAt > now) {
    if (prev.count >= maxRequests) return false;
    prev.count += 1;
    return true;
  }
  if (serverRateBuckets.size > 5000) {
    for (const [k, v] of serverRateBuckets.entries()) {
      if (v.resetAt <= now) serverRateBuckets.delete(k);
    }
  }
  serverRateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
  return true;
}

function createServerRateLimiter(prefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: express.NextFunction) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const ip =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      'unknown';
    const key = `${prefix}:${auth?.uid || ip}`;
    if (!checkServerRateLimit(key, maxRequests, windowMs)) {
      res.status(429).json({ success: false, error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }
    next();
  };
}

async function pushListingToFirestore(listing: Advertisement | undefined | null): Promise<boolean> {
  if (!listing || !listing.id) return false;
  if (!isLegitimateServerListing(listing)) {
    return false;
  }
  return syncListingToD1(listing);
}

async function resolveListingFromStoreOrRemote(id: string): Promise<Advertisement | null> {
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;
  const local = db.getListing(cleanId);
  if (local) return local;
  const cfg = getD1Config();
  if (cfg.configured) {
    const remoteD1 = await getListingByIdFromD1(cleanId).catch(() => null);
    if (remoteD1) {
      db.upsertListingFromSync(remoteD1);
      return remoteD1;
    }
  }
  try {
    const publicWorkerBase = (process.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com').trim().replace(/\/+$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const r = await fetch(`${publicWorkerBase}/api/d1?action=listing&id=${encodeURIComponent(cleanId)}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (r.ok) {
        const j: any = await r.json().catch(() => null);
        if (j?.listing?.id) {
          db.upsertListingFromSync(j.listing as Advertisement);
          return j.listing as Advertisement;
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {}
  return null;
}

async function pushCategoryToFirestore(category: any): Promise<boolean> {
  if (!category || !category.id) return false;
  return syncCategoryToD1(category);
}

async function pushWantedRequestToFirestore(reqItem: any): Promise<boolean> {
  if (!reqItem || !reqItem.id) return false;
  return syncWantedToD1(reqItem);
}

async function pushReportToFirestore(report: any): Promise<boolean> {
  if (!report || !report.id) return false;
  return syncReportToD1(report);
}

async function pushSettingsToFirestore(settingsObj: any): Promise<boolean> {
  if (!settingsObj) return false;
  return syncSettingsToD1(settingsObj, 'platform');
}

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
const CF_IMAGE_CACHE_DIR = path.resolve(UPLOADS_DIR, 'cf_cache');
const CLOUDFLARE_CACHE_TTL_MS = Math.max(60_000, Number(process.env.CLOUDFLARE_CACHE_TTL_MS || 5 * 60 * 1000));

function extractAndStoreImagesOnBackend(images: string[] | undefined, prefix = 'ad', ownerUid = ''): string[] {
  if (!Array.isArray(images) || images.length === 0) return [];
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {}

  const cleanUid = String(ownerUid || 'anonymous').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'anonymous';
  return images.map((img) => {
    if (!img || typeof img !== 'string') return img;
    const match = img.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) return img;
    const buffer = Buffer.from(match[2].replace(/[\r\n\s]/g, ''), 'base64');
    const scan = scanAndStripImageBuffer(buffer, match[1].toLowerCase().trim());
    if (!scan.safe || !scan.buffer || !scan.ext) {
      throw new Error(scan.reason || 'Blocked unsafe image upload.');
    }
    const cleanBuf = scan.buffer;
    const hash = crypto.createHash('sha256').update(cleanBuf).digest('hex').slice(0, 20);
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'ad';
    const filename = `${cleanUid}_${safePrefix}_${hash}.${scan.ext}`;
    const filepath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(filepath)) {
      fs.writeFileSync(filepath, cleanBuf);
    }
    return `/uploads/${filename}`;
  });
}

const publicApiCache = new Map<string, { epoch: number; jsonBuf: Buffer; gzipBuf: Buffer; etag: string; expires: number }>();
let lastServerPurgeAt = 0;

// Single-flight Cloudflare cache state: pulls once from Cloudflare and serves everything from backend cache
let hasSyncedCloudflareOnce = false;
let lastCloudflarePullAt = 0;
let inFlightCloudflarePull: Promise<{ pulled: number; pushed: number; error?: string }> | null = null;
let ensureCloudflareCachedFn: ((force?: boolean) => Promise<{ pulled: number; pushed: number; error?: string }>) | null = null;

// Coalesced single-fetch R2/upstream image downloads persisted to CF_IMAGE_CACHE_DIR
const inFlightMediaDownloads = new Map<string, Promise<{ buf: Buffer; contentType: string } | null>>();

// Buffered listing interaction metrics (flushed cleanly to disk + D1 periodically instead of per-slide D1 writes)
const bufferedListingMetrics = new Map<string, Record<string, number>>();
const ALLOWED_METRIC_FIELDS = new Set([
  'viewsCount',
  'impressionsCount',
  'phoneClicksCount',
  'whatsappClicksCount',
  'inquiriesCount',
  'favoritesCount',
  'sharesCount',
  'bannerViewCount',
  'bannerClickCount',
]);

function queueBufferedMetric(listingId: string, field: string, delta = 1): boolean {
  const cleanId = String(listingId || '').trim();
  const num = Math.max(0, Math.min(10, Math.round(Number(delta || 1))));
  if (!cleanId || !ALLOWED_METRIC_FIELDS.has(field) || num <= 0) return false;
  let rec = bufferedListingMetrics.get(cleanId);
  if (!rec) {
    rec = {};
    bufferedListingMetrics.set(cleanId, rec);
  }
  rec[field] = (rec[field] || 0) + num;
  return true;
}

function getNormalizedSettingsPayload(baseSettings?: PlatformSettings | null): Record<string, any> {
  const base = baseSettings || db.getSettings();
  const pkgs = normalizePackagesMap(base?.packages, base);
  const stdFee = Number(base.standardListingFeeUgx ?? (base as any).standard_listing_fee_ugx ?? pkgs.standard?.feeUgx ?? 5000);
  const renFee = Number(base.renewalFeeUgx ?? (base as any).renewal_fee_ugx ?? pkgs.renew?.feeUgx ?? pkgs.renew?.renewalFeeUgx ?? 2000);
  const featFee = Number((base as any).featuredListingFeeUgx ?? (base as any).featured_listing_fee_ugx ?? pkgs.featured?.feeUgx ?? 15000);
  const boostFee = Number((base as any).boostedListingFeeUgx ?? pkgs.boosted?.feeUgx ?? 10000);
  const agentFee = Number((base as any).agentListingFeeUgx ?? pkgs.agent?.feeUgx ?? 20000);
  const bizFee = Number((base as any).businessListingFeeUgx ?? pkgs.business_pro?.feeUgx ?? 35000);
  const bizGoldFee = Number((base as any).businessGoldenFeeUgx ?? pkgs.business_golden?.feeUgx ?? 65000);
  const diamFee = Number((base as any).diamondListingFeeUgx ?? pkgs.diamond?.feeUgx ?? 100000);
  const durationDays = Number(base.standardDurationDays ?? (base as any).standard_duration_days ?? 30);
  const freePost = Boolean(base.freePostingEnabled ?? (base as any).free_posting_enabled ?? false);
  const freeRen = Boolean(base.freeRenewalEnabled ?? (base as any).free_renewal_enabled ?? false);
  const freeBoost = Boolean((base as any).freeBoostEnabled ?? (base as any).free_boost_enabled ?? false);
  const rawBoostPrice = (base as any).boostPriceUgx ?? (base as any).boost_price_ugx;
  const boostPriceUgx = typeof rawBoostPrice === 'number' && Number.isFinite(rawBoostPrice) ? Math.max(0, rawBoostPrice) : undefined;
  const heroNotice = String(base.heroNotice ?? (base as any).hero_notice ?? '');

  return {
    ...base,
    siteName: String(base.siteName || (base as any).site_name || 'Kumpi Market Uganda'),
    site_name: String(base.siteName || (base as any).site_name || 'Kumpi Market Uganda'),
    defaultCurrency: 'UGX',
    default_currency: 'UGX',
    standardListingFeeUgx: stdFee,
    standard_listing_fee_ugx: stdFee,
    renewalFeeUgx: renFee,
    renewal_fee_ugx: renFee,
    featuredListingFeeUgx: featFee,
    featured_listing_fee_ugx: featFee,
    boostedListingFeeUgx: boostFee,
    agentListingFeeUgx: agentFee,
    businessListingFeeUgx: bizFee,
    businessGoldenFeeUgx: bizGoldFee,
    diamondListingFeeUgx: diamFee,
    standardDurationDays: durationDays,
    standard_duration_days: durationDays,
    freePostingEnabled: freePost,
    free_posting_enabled: freePost,
    freeRenewalEnabled: freeRen,
    free_renewal_enabled: freeRen,
    freeBoostEnabled: freeBoost,
    free_boost_enabled: freeBoost,
    ...(boostPriceUgx !== undefined ? { boostPriceUgx, boost_price_ugx: boostPriceUgx } : {}),
    heroNotice,
    hero_notice: heroNotice,
    boostBannerDurationDays: Math.max(1, Number(base.boostBannerDurationDays ?? 14)),
    boostBannerRotationSeconds: Math.max(3, Number(base.boostBannerRotationSeconds ?? 5)),
    packages: pkgs,
    packages_json: JSON.stringify(pkgs),
  };
}

function getQualifiedBoostedListingsFromStore(): Advertisement[] {
  const now = Date.now();
  return db
    .getAllListingsRaw()
    .filter((ad) => {
      if (!ad || String(ad.status || '').toLowerCase() !== 'active') return false;
      if (!ad.isBoosted) return false;
      if (ad.isBannerActive === false) return false;
      const u = ad.sellerId ? db.getUser(ad.sellerId) : undefined;
      if ((ad as any).sellerSuspended === true || u?.accountStatus === 'suspended' || u?.accountStatus === 'banned') return false;
      if (ad.boostExpiresAt) {
        const boostExpMs = new Date(ad.boostExpiresAt).getTime();
        if (!isNaN(boostExpMs) && boostExpMs <= now) return false;
      }
      if (ad.expiresAt) {
        const expMs = new Date(ad.expiresAt).getTime();
        if (!isNaN(expMs) && expMs <= now) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aTime = a.boostedAt ? new Date(a.boostedAt).getTime() : 0;
      const bTime = b.boostedAt ? new Date(b.boostedAt).getTime() : 0;
      return bTime - aTime;
    });
}

async function sendFastPublicJson(req: Request, res: Response, cacheKey: string, computeFn: () => any | Promise<any>) {
  if (ensureCloudflareCachedFn) {
    if (!hasSyncedCloudflareOnce) {
      await Promise.race([
        ensureCloudflareCachedFn(false).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 4500)),
      ]);
    } else if (Date.now() - lastCloudflarePullAt >= CLOUDFLARE_CACHE_TTL_MS) {
      void ensureCloudflareCachedFn(false).catch(() => {});
    }
  }

  const currentEpoch = db.getDataVersion();
  const cached = publicApiCache.get(cacheKey);
  const now = Date.now();
  let entry = cached;
  if (!entry || entry.epoch !== currentEpoch || now >= entry.expires) {
    const data = await computeFn();
    const jsonStr = JSON.stringify(data);
    const jsonBuf = Buffer.from(jsonStr, 'utf-8');
    const gzipBuf = zlib.gzipSync(jsonBuf);
    const etag = `W/"kmu-${crypto.createHash('sha1').update(jsonBuf).digest('hex').slice(0, 12)}"`;
    entry = {
      epoch: currentEpoch,
      jsonBuf,
      gzipBuf,
      etag,
      expires: now + CLOUDFLARE_CACHE_TTL_MS
    };
    publicApiCache.set(cacheKey, entry);
  }

  res.setHeader('ETag', entry.etag);
  res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.setHeader('X-Kumpi-Cache', 'backend-store');

  const ifNoneMatch = req.headers['if-none-match'];
  if (ifNoneMatch && ifNoneMatch === entry.etag) {
    res.status(304).end();
    return;
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(entry.gzipBuf);
  } else {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(entry.jsonBuf);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  // Baseline HTTP security headers across static, SPA, and API responses
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=(self "https://checkout.flutterwave.com" "https://checkout-v3.flutterwave.com" "https://pay.jjuma.com")');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    }
  }));

  // Resolve verified Firebase ID Token & enforce strict CORS on /api/*
  app.use('/api', async (req: Request, res: Response, next) => {
    const cors = getCorsHeaders(req.headers.origin, 'GET, POST, PUT, DELETE, OPTIONS');
    for (const [k, v] of Object.entries(cors)) {
      res.setHeader(k, v);
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    const bearer = extractBearerToken(req.headers.authorization);
    const authRes = bearer ? await verifyFirebaseIdTokenDetailed(bearer) : { auth: null, jwkUnavailable: false };
    const auth = authRes.auth;
    (req as any).firebaseAuthJwkUnavailable = authRes.jwkUnavailable;
    if (auth && !isAllowedGmailEmail(auth.email)) {
      res.status(403).json({
        success: false,
        code: 'GMAIL_ONLY_REQUIRED',
        error: GMAIL_ONLY_ERROR,
      });
      return;
    }
    (req as any).firebaseAuth = auth;
    if (auth) {
      const canLookupEmail = Boolean(auth.email && (auth.emailVerified || isAdminToken(auth)));
      let resolved = db.getUser(auth.uid) || (canLookupEmail && auth.email ? db.getUserByEmail(auth.email) : undefined);
      if (!resolved && getD1Config().configured) {
        const d1User = await getUserFromD1({
          id: auth.uid,
          email: canLookupEmail ? auth.email : undefined
        }).catch(() => null);
        if (d1User) {
          resolved = db.upsertUserRecord(d1User as User);
        }
      }
      const isMutationOrAuthCheck =
        req.method.toUpperCase() !== 'GET' ||
        req.path === '/auth/me' ||
        (req.path === '/d1' && String(req.query?.action || '').toLowerCase() === 'user');
      if (bearer && (!resolved || isMutationOrAuthCheck)) {
        const liveUser = await fetchLiveAccountWorkerUser(
          bearer,
          auth.uid,
          canLookupEmail ? auth.email : undefined,
          req.path === '/auth/me' || req.method.toUpperCase() !== 'GET'
        );
        if (liveUser) {
          resolved = liveUser;
        }
      }
      (req as any).resolvedActor = resolved || null;
    }
    next();
  });

  // Apply targeted rate limiting on write-heavy and payment routes
  app.post('/api/uploads', createServerRateLimiter('uploads', 40, 10 * 60 * 1000));
  app.post('/api/payments/*', createServerRateLimiter('payments', 20, 10 * 60 * 1000));
  app.post('/api/jjuma', createServerRateLimiter('jjuma', 20, 10 * 60 * 1000));
  app.post('/api/reports', createServerRateLimiter('reports', 15, 10 * 60 * 1000));
  app.post('/api/conversations*', createServerRateLimiter('conversations', 60, 60 * 1000));
  app.post('/api/wanted-requests', createServerRateLimiter('wanted', 20, 10 * 60 * 1000));

  // Serve uploaded public ad/avatar photos from backend disk with long-term browser caching
  // NOTE: Private KYC National ID images live in data/private_kyc and are NEVER served statically!
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(UPLOADS_DIR, {
    maxAge: '365d',
    immutable: true,
    etag: true
  }));

  const isSafeR2Key = (k: string): boolean =>
    Boolean(k) &&
    (k.startsWith('listings/') || k.startsWith('kyc/') || k.startsWith('avatars/')) &&
    !k.includes('..') &&
    /^[a-zA-Z0-9/_\-.]+$/.test(k);

  app.get('/api/uploads', async (req: Request, res: Response) => {
    const key = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    if (key) {
      if (!isSafeR2Key(key)) {
        res.status(400).json({ error: 'Invalid storage object key' });
        return;
      }

      const isPrivateObject = key.startsWith('kyc/') || key.startsWith('avatars/');
      const isPrivateKyc = key.startsWith('kyc/');
      if (isPrivateObject) {
        const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
        const resolved = (req as any).resolvedActor as User | null;
        if (!auth) {
          res.status(401).json({ error: 'Authentication required to access private identity or avatar documents.' });
          return;
        }
        const ownerSegment = key.split('/')[1] || '';
        const isOwner = ownerSegment === auth.uid || (resolved?.id && ownerSegment === resolved.id);
        const callerIsAdmin = isAdminToken(auth);
        if (!isOwner && !callerIsAdmin) {
          res.status(403).json({ error: 'Access denied to another user file.' });
          return;
        }
      }

      try {
        if (isPrivateObject) {
          const obj = await getObjectFromR2(key);
          if (obj) {
            res.setHeader('Content-Type', obj.contentType);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
            res.setHeader('Cache-Control', 'private, no-store, max-age=0');
            res.send(obj.buffer);
            return;
          }

          // Local disk fallback check for KYC or private avatars
          if (isPrivateKyc) {
            const parts = key.split('/');
            if (parts.length === 3) {
              const kycFile = path.resolve(process.cwd(), 'data', 'private_kyc', parts[1], parts[2]);
              const kycRoot = path.resolve(process.cwd(), 'data', 'private_kyc');
              if (kycFile.startsWith(kycRoot + path.sep) && fs.existsSync(kycFile)) {
                const ext = path.extname(kycFile).toLowerCase();
                const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
                res.setHeader('Content-Type', mime);
                res.setHeader('X-Content-Type-Options', 'nosniff');
                res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
                res.setHeader('Cache-Control', 'private, no-store, max-age=0');
                res.sendFile(kycFile);
                return;
              }
            }
          }
        } else {
          // 1. Always check local disk & persistent cf_cache FIRST before touching Cloudflare R2/Worker
          const nestedLocalFile = path.resolve(UPLOADS_DIR, key);
          const fileName = path.basename(key);
          const flatLocalFile = path.resolve(UPLOADS_DIR, fileName);
          const cfCacheFile = path.resolve(CF_IMAGE_CACHE_DIR, key);
          const localFile =
            cfCacheFile.startsWith(CF_IMAGE_CACHE_DIR + path.sep) && fs.existsSync(cfCacheFile)
              ? cfCacheFile
              : nestedLocalFile.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(nestedLocalFile)
                ? nestedLocalFile
                : flatLocalFile.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(flatLocalFile)
                  ? flatLocalFile
                  : null;
          if (localFile) {
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            res.setHeader('X-Kumpi-Media-Cache', 'disk-hit');
            res.sendFile(localFile);
            return;
          }

          // 2. Fetch ONCE from R2 or Cloudflare upstream, coalesce concurrent visitors, and write to disk
          if (key.startsWith('listings/')) {
            let pending = inFlightMediaDownloads.get(key);
            if (!pending) {
              pending = (async () => {
                try {
                  let resultBuf: Buffer | null = null;
                  let resultCt = '';
                  const obj = await getObjectFromR2(key).catch(() => null);
                  if (obj && obj.buffer?.length > 0 && obj.contentType.toLowerCase().startsWith('image/')) {
                    resultBuf = obj.buffer;
                    resultCt = obj.contentType;
                  } else {
                    const upstreamMediaOrigin = (process.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com').trim().replace(/\/+$/, '');
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 7000);
                    try {
                      const upstreamRes = await fetch(`${upstreamMediaOrigin}/api/uploads?key=${encodeURIComponent(key)}`, {
                        signal: controller.signal,
                      });
                      const ct = upstreamRes.headers.get('content-type') || '';
                      if (upstreamRes.ok && ct.toLowerCase().startsWith('image/')) {
                        const buf = Buffer.from(await upstreamRes.arrayBuffer());
                        if (buf.length > 0 && buf.length <= 15 * 1024 * 1024) {
                          resultBuf = buf;
                          resultCt = ct;
                        }
                      }
                    } finally {
                      clearTimeout(timer);
                    }
                  }

                  if (resultBuf && resultCt && cfCacheFile.startsWith(CF_IMAGE_CACHE_DIR + path.sep)) {
                    try {
                      fs.mkdirSync(path.dirname(cfCacheFile), { recursive: true });
                      fs.writeFileSync(cfCacheFile, resultBuf);
                    } catch {}
                    return { buf: resultBuf, contentType: resultCt };
                  }
                  return null;
                } finally {
                  inFlightMediaDownloads.delete(key);
                }
              })();
              inFlightMediaDownloads.set(key, pending);
            }

            const downloaded = await pending;
            if (downloaded) {
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
              res.setHeader('Content-Type', downloaded.contentType);
              res.setHeader('X-Content-Type-Options', 'nosniff');
              res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
              res.setHeader('X-Kumpi-Media-Cache', 'cf-pulled-and-cached');
              res.send(downloaded.buf);
              return;
            }
          }
        }

        res.status(404).json({ error: 'Object not found in storage' });
        return;
      } catch {
        res.status(502).json({ error: 'Failed to read object from storage' });
        return;
      }
    }
    const cfg = getR2Config();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      success: true,
      configured: cfg.configured,
      provider: cfg.configured ? 'cloudflare_r2' : 'local_disk',
      bucketConfigured: Boolean(cfg.bucketName),
      publicUrlConfigured: Boolean(cfg.publicUrl),
    });
  });

  app.post('/api/uploads', async (req: Request, res: Response) => {
    const body = req.body || {};
    const action = String(req.query.action || body.action || 'upload').toLowerCase();
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
      return;
    }
    const cleanUid = auth.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'user';

    if (action === 'presign') {
      const prefix = String(body.prefix || 'ad').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
      const rawExt = String(body.ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg';
      const dateFolder = new Date().toISOString().slice(0, 7);
      const key = prefix.startsWith('kyc')
        ? `kyc/${cleanUid}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`
        : prefix.startsWith('avatar')
        ? `avatars/${cleanUid}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`
        : `listings/${dateFolder}/${cleanUid}_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
      const signed = createR2PresignedPutUrl(key, 300);
      if (!signed) {
        res.status(503).json({
          success: false,
          error: 'Cloudflare R2 storage is not configured on the server.',
        });
        return;
      }
      res.json({ success: true, ...signed });
      return;
    }

    const { images, prefix } = body;
    if (!Array.isArray(images)) {
      res.status(400).json({ error: 'images array is required' });
      return;
    }
    const cleanPrefix = typeof prefix === 'string' ? prefix : 'ad';
    const isPrivatePrefix = cleanPrefix.startsWith('kyc') || cleanPrefix.startsWith('avatar');
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    if (!getR2Config().configured && !isPrivatePrefix && authHeader) {
      const upstreamMediaOrigin = (process.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com').trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const upstreamRes = await fetch(`${upstreamMediaOrigin}/api/uploads`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: authHeader,
          },
          body: JSON.stringify({ images, prefix: cleanPrefix }),
          signal: controller.signal,
        });
        const upstreamJson = await upstreamRes.json().catch(() => null);
        if (upstreamRes.ok && Array.isArray(upstreamJson?.urls) && upstreamJson.urls.length === images.length) {
          res.json({ success: true, urls: upstreamJson.urls, provider: upstreamJson.provider || 'cloudflare_r2' });
          return;
        }
      } catch {
        // Fall through to local disk fallback if remote storage is unreachable
      } finally {
        clearTimeout(timer);
      }
    }

    const result = await storeImagesCloudflareOrFallback(
      images,
      cleanPrefix,
      { allowLocalDiskFallback: true, ownerUid: cleanUid }
    );
    if (result.error) {
      res.status(result.error.includes('not configured') ? 503 : 400).json({
        success: false,
        error: result.error,
      });
      return;
    }
    res.json({ success: true, urls: result.urls, provider: result.provider });
  });

  app.delete('/api/uploads', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required to delete storage objects' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const cleanUid = auth.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const candidates: string[] = [];
    if (typeof req.query.key === 'string' && isSafeR2Key(req.query.key)) candidates.push(req.query.key);
    if (typeof req.body?.key === 'string' && isSafeR2Key(req.body.key)) candidates.push(req.body.key);
    if (Array.isArray(req.body?.urls)) {
      for (const u of req.body.urls) {
        const k = extractR2KeyFromUrl(u);
        if (k && isSafeR2Key(k)) candidates.push(k);
      }
    }
    if (candidates.length === 0) {
      res.status(400).json({ success: false, error: 'No valid storage key provided.' });
      return;
    }
    const authorizedCandidates: string[] = [];
    const actor = getActor(req);
    for (const k of candidates) {
      if (callerIsAdmin) {
        authorizedCandidates.push(k);
        continue;
      }
      if (k.startsWith('kyc/')) {
        res.status(403).json({ success: false, error: 'Identity verification documents cannot be deleted.' });
        return;
      }
      if (k.startsWith('avatars/')) {
        if (!k.startsWith(`avatars/${cleanUid}/`)) {
          res.status(403).json({ success: false, error: 'Cannot delete another user avatar.' });
          return;
        }
        authorizedCandidates.push(k);
        continue;
      }
      if (k.startsWith('listings/')) {
        const filename = k.split('/').pop() || '';
        const ownedByPrefix = Boolean(cleanUid && filename.startsWith(`${cleanUid}_`));
        const ownedByListing = db.getAllListingsRaw().some((ad) =>
          (ad.sellerId === auth.uid || ad.sellerId === actor.id) &&
          Array.isArray(ad.images) &&
          ad.images.some((u) => typeof u === 'string' && u.includes(filename))
        );
        if (!ownedByPrefix && !ownedByListing) {
          res.status(403).json({ success: false, error: 'Cannot delete another seller listing photo.' });
          return;
        }
        authorizedCandidates.push(k);
      }
    }
    let deleted = 0;
    for (const k of authorizedCandidates) {
      if (await deleteObjectFromR2(k)) deleted++;
    }
    res.json({ success: true, deleted });
  });

  // Extract verified actor from verified Firebase Auth token (fallback to guest)
  function getActor(req: Request): User {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const resolved = (req as any).resolvedActor as User | null;

    if (auth) {
      if (isAdminToken(auth)) {
        const adminUser =
          resolved ||
          db.getUserByEmail(ADMIN_EMAIL) ||
          db.getUser(auth.uid);
        if (adminUser) {
          return { ...adminUser, role: 'admin', isVerified: true };
        }
        return {
          id: auth.uid,
          name: auth.name || 'Savior Quest',
          email: ADMIN_EMAIL,
          role: 'admin',
          phone: '+256 700 123 456',
          district: 'Kampala',
          isVerified: true,
          onboardingCompleted: true,
          accountStatus: 'active',
          joinedDate: '2025-01-01',
        };
      }

      if (resolved) {
        if (resolved.role === 'admin') {
          return { ...resolved, role: 'seller' };
        }
        return resolved;
      }

      return {
        id: auth.uid,
        name: auth.name || (auth.email ? auth.email.split('@')[0] : 'Member'),
        email: auth.email || '',
        role: 'seller',
        phone: '',
        district: 'Kampala',
        isVerified: false,
        onboardingCompleted: false,
        accountStatus: 'pending_onboarding',
        joinedDate: new Date().toISOString().split('T')[0],
      };
    }

    // Default unauthenticated guest visitor
    return {
      id: 'usr_guest',
      name: 'Guest User',
      email: 'guest@findit.ug',
      role: 'guest',
      phone: '+256 700 000 000',
      district: 'Kampala',
      isVerified: false,
      joinedDate: new Date().toISOString()
    };
  }

  const STARTUP_TIME_ID = String(Date.now());
  function getServerBuildId(): string {
    const rev = process.env.K_REVISION || '';
    const distHtml = path.resolve(process.cwd(), 'dist', 'index.html');
    try {
      if (fs.existsSync(distHtml)) {
        const stat = fs.statSync(distHtml);
        return `${rev || 'prod'}_${Math.floor(stat.mtimeMs)}`;
      }
    } catch {}
    return `${rev || 'dev'}_${STARTUP_TIME_ID}`;
  }

  // --- Lightweight Version Check (zero Firestore reads) ---
  app.get('/api/version', (_req: Request, res: Response) => {
    res.json({
      buildId: getServerBuildId(),
      dataVersion: db.getDataVersion()
    });
  });

  // --- Health Check ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'FindIt Market Uganda API', timestamp: new Date().toISOString() });
  });

  // Google Search Console Site Verification
  app.get('/google840ccda15201f04d.html', (_req: Request, res: Response) => {
    res.type('text/html').send('google-site-verification: google840ccda15201f04d.html');
  });

  // --- Settings (served strictly from single-pull backend cache) ---
  app.get('/api/settings', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const forceFresh = callerIsAdmin && String(req.query.fresh || '') === '1';
    if (forceFresh && ensureCloudflareCachedFn) {
      await ensureCloudflareCachedFn(true).catch(() => {});
    }
    if (!callerIsAdmin) {
      await sendFastPublicJson(req, res, 'settings:platform', () => getNormalizedSettingsPayload(db.getSettings()));
      return;
    }
    res.json(getNormalizedSettingsPayload(db.getSettings()));
  });

  app.put('/api/settings', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Only administrators can modify platform settings' });
      return;
    }
    const updated = db.updateSettings(req.body, actor);
    publicApiCache.clear();
    if (updated) {
      await pushSettingsToFirestore(updated);
      if (getD1Config().configured) {
        await syncSettingsToD1(updated).catch(() => false);
      }
    }
    res.json(updated);
  });

  // --- Users ---
  app.get('/api/users', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const d1Users = getD1Config().configured ? await getAllUsersFromD1().catch(() => []) : [];
    const mergedMap = new Map<string, any>();
    for (const u of db.getUsers()) mergedMap.set(u.id, sanitizeUserForResponse(u));
    for (const u of d1Users) mergedMap.set(u.id, sanitizeUserForResponse(u));
    res.json(Array.from(mergedMap.values()));
  });

  // --- Authentication Profile Inspection (Firebase Auth handles credentials) ---
  app.post('/api/auth/register', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'Use Firebase Authentication + /api/d1?action=register-profile to register accounts.' });
  });

  app.post('/api/auth/check-registered', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ registered: false, error: 'Authentication required' });
      return;
    }
    let user: User | undefined = db.getUser(auth.uid) || (auth.email ? db.getUserByEmail(auth.email) : undefined);
    if (!user && getD1Config().configured) {
      const d1User = await getUserFromD1({ id: auth.uid, email: auth.email }).catch(() => null);
      if (d1User) user = d1User as User;
    }
    if (!user) {
      res.json({ registered: false });
      return;
    }
    res.json({ registered: true, user: sanitizeUserForResponse(user) });
  });

  app.post('/api/auth/login', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'Sign in with Firebase Authentication.' });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (!actor || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: sanitizeUserForResponse(actor) });
  });

  app.put('/api/users/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    if (!auth || actor.id === 'usr_guest' || (!callerIsAdmin && actor.id !== id && auth.uid !== id)) {
      res.status(403).json({ error: 'Unauthorized to update this profile' });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Suspended or banned accounts cannot update profile settings.' });
      return;
    }
    const body = { ...(req.body || {}) };
    if (!callerIsAdmin) {
      if (body.accountType === 'business' || body.accountType === 'regular') {
        const currentType = actor.accountType === 'business' ? 'business' : 'regular';
        if (body.accountType !== currentType) {
          res.status(403).json({
            code: 'BUSINESS_APPROVAL_REQUIRED',
            error: 'Account type upgrades require administrator approval. Contact support to switch to a Business account.'
          });
          return;
        }
      }
      delete body.accountType;
      delete body.role;
      delete body.isVerified;
      delete body.verificationStatus;
      delete body.verificationNote;
      delete body.accountStatus;
      delete body.suspensionReason;
      delete body.canAppeal;
      delete body.appealStatus;
      delete body.appealMessage;
      delete body.appealSubmittedAt;
      delete body.appealDecisionNote;
      delete body.appealReviewedAt;
      delete body.permissions;
      delete body.nationalIdUrl;
      delete body.nationalIdR2Key;
      delete body.documentsSubmittedAt;
      delete body.email;
    }
    if (typeof body.avatarUrl === 'string' && body.avatarUrl.startsWith('data:')) {
      const up = await storeImagesCloudflareOrFallback([body.avatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: id });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      body.avatarUrl = up.urls[0] || body.avatarUrl;
    }
    const updated = db.updateUser(id, body);
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    void syncUserToD1(updated);
    res.json(sanitizeUserForResponse(updated));
  });

  // --- Categories ---
  app.get('/api/categories', async (req: Request, res: Response) => {
    await sendFastPublicJson(req, res, 'categories:all', () => db.getCategories());
  });

  app.post('/api/categories', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const created = db.createCategory(req.body, actor);
    await pushCategoryToFirestore(created);
    res.status(201).json(created);
  });

  app.put('/api/categories/:id', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const updated = db.updateCategory(req.params.id, req.body, actor);
    if (!updated) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    await pushCategoryToFirestore(updated);
    res.json(updated);
  });

  app.delete('/api/categories/:id', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const removed = db.removeCategoryFromSync(req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.json({ success: true });
  });

  // --- Listings ---
  app.get('/api/listings', async (req: Request, res: Response) => {
    const {
      search,
      category,
      district,
      nearDistrict,
      minPrice,
      maxPrice,
      condition,
      sellerId,
      phone,
      status,
      verifiedOnly,
      sort
    } = req.query;

    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const reqSellerId = typeof sellerId === 'string' ? sellerId.trim() : '';
    const reqStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
    const isOwnerScope = Boolean(reqSellerId && auth && (reqSellerId === actor.id || reqSellerId === auth.uid));
    const effectiveStatus = (callerIsAdmin || isOwnerScope) ? (status as string | undefined) : 'active';
    const effectiveNearDistrict = (nearDistrict as string) || (actor.role !== 'guest' ? actor.district : undefined);

    const computeListings = () => {
      let listings = db.getListings({
        search: search as string,
        category: category as string,
        district: district as string,
        nearDistrict: effectiveNearDistrict,
        minPrice: minPrice ? parseFloat(minPrice as string) : undefined,
        maxPrice: maxPrice ? parseFloat(maxPrice as string) : undefined,
        condition: condition as string,
        sellerId: reqSellerId || undefined,
        phone: phone as string,
        status: effectiveStatus,
        verifiedOnly: verifiedOnly === 'true',
        sort: sort as any
      });

      if (!callerIsAdmin && !isOwnerScope) {
        listings = listings.filter((l) => {
          const s = String(l.status || '').toLowerCase();
          if (s !== 'active' && !reqStatus) return false;
          if (s !== 'active' && reqStatus === 'active') return false;
          const u = l.sellerId ? db.getUser(l.sellerId) : undefined;
          if ((l as any).sellerSuspended === true || u?.accountStatus === 'suspended' || u?.accountStatus === 'banned') return false;
          return true;
        });
      }
      return listings;
    };

    if (!callerIsAdmin && !isOwnerScope && (!reqStatus || reqStatus === 'active')) {
      const cacheKey = `listings:${search || ''}:${category || ''}:${district || ''}:${nearDistrict || ''}:${minPrice || ''}:${maxPrice || ''}:${condition || ''}:${verifiedOnly || ''}:${sort || ''}`;
      await sendFastPublicJson(req, res, cacheKey, computeListings);
    } else {
      res.json(computeListings());
    }

    if (Date.now() - lastServerPurgeAt > 60000) {
      lastServerPurgeAt = Date.now();
      void purgeExpiredListingsAll(false);
    }
  });

  // Dedicated cached endpoint for Homepage Rotating Boosted Banner
  app.get('/api/banner/boosted', async (req: Request, res: Response) => {
    await sendFastPublicJson(req, res, 'banner:boosted', () => getQualifiedBoostedListingsFromStore());
  });

  app.get('/api/listings/free-renewal-eligibility', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const sellerId = (req.query.sellerId as string) || actor.id;
    const phone = actor.phone;
    res.json(db.getFreeRenewalEligibility({ sellerId, phone }));
  });

  app.get('/api/listings/:id', async (req: Request, res: Response) => {
    const { id } = req.params;
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);

    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    const sellerRestricted = isListingSellerRestricted(listing);
    const listingExpiryMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : NaN;
    const packageLinked = Boolean(
      listing.subscriptionId || listing.coveredBySubscription || listing.paymentProvider === 'package_subscription'
    );
    const packageExpired = packageLinked && Number.isFinite(listingExpiryMs) && listingExpiryMs <= Date.now();
    if (
      (listing.status !== 'active' || sellerRestricted || packageExpired) &&
      !callerIsAdmin &&
      listing.sellerId !== actor.id &&
      listing.sellerId !== auth?.uid
    ) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    const computeDetail = () => {
      db.incrementListingViews(id);
      const similar = db.getListings({ category: listing.categoryId })
        .filter(l => l.id !== listing.id && l.status === 'active' && !isListingSellerRestricted(l))
        .slice(0, 4);

      const sellerListings = db.getListings({ sellerId: listing.sellerId })
        .filter(l => l.id !== listing.id && l.status === 'active' && !isListingSellerRestricted(l))
        .slice(0, 4);

      return { listing, similar, sellerListings };
    };

    if (listing.status === 'active' && !sellerRestricted && !callerIsAdmin) {
      await sendFastPublicJson(req, res, `listing:${id}`, computeDetail);
    } else {
      res.json(computeDetail());
    }
  });

  app.post('/api/listings', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Your account is currently suspended or banned from posting ads.' });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: 'Posting permission is currently disabled for your account.' });
      return;
    }
    const body = req.body || {};

    const cleanTitle = sanitizeServerText(body.title, 180);
    const cleanDesc = sanitizeServerText(body.description, 5000);
    const cleanDistrict = sanitizeServerText(body.district, 100);
    const cleanTown = sanitizeServerText(body.town, 120);
    const cleanSellerName = sanitizeServerText(body.sellerName || actor.name, 120);
    const parsedPrice = Number(body.price);

    if (!cleanTitle || cleanTitle.length < 3 || !body.categoryId || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
      res.status(400).json({ error: 'Valid listing fields (title, category, non-negative price, district) are required' });
      return;
    }
    if (
      containsDangerousServerMarkup(cleanTitle) ||
      containsDangerousServerMarkup(cleanDesc) ||
      containsDangerousServerMarkup(cleanDistrict) ||
      containsDangerousServerMarkup(cleanTown) ||
      containsDangerousServerMarkup(cleanSellerName)
    ) {
      res.status(400).json({ error: 'Invalid characters or markup detected in listing fields.' });
      return;
    }
    if (Array.isArray(body.images)) {
      if (body.images.length > 15) {
        res.status(400).json({ error: 'Maximum 15 images allowed per listing.' });
        return;
      }
      for (const img of body.images) {
        if (typeof img !== 'string' || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ error: 'Invalid listing image reference.' });
          return;
        }
      }
    }

    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);
    const rawPkgId = String(body.packageId || 'standard').trim();
    const requestedPkgId =
      rawPkgId === 'business' || rawPkgId === 'business_pro_pack'
        ? 'business_pro'
        : rawPkgId === 'bronze'
          ? 'agent'
          : rawPkgId;
    const chosenPkg = pkgMap[requestedPkgId] || pkgMap.standard;
    const resolvedSubTier = resolveSubscriptionTierId(requestedPkgId, chosenPkg);
    if (!callerIsAdmin) {
      if (chosenPkg?.isActive === false) {
        res.status(400).json({ error: `The package "${chosenPkg.name}" is currently inactive.` });
        return;
      }
      if (chosenPkg?.allowedAccountTypes === 'business' && actor.accountType !== 'business' && !resolvedSubTier) {
        res.status(403).json({ error: `Package "${chosenPkg.name}" is available for Business Accounts only.` });
        return;
      }
    }

    const requiredFee = Math.max(100, Number(chosenPkg?.feeUgx ?? currentSettings.standardListingFeeUgx ?? 5000));
    const isFreePostingAllowed = Boolean(currentSettings.freePostingEnabled);
    const wantsFreePost =
      body.isFreeListing === true ||
      body.paymentProvider === 'free_posting' ||
      Number(body.feePaidUgx ?? 0) === 0;
    const wantsSubCoverage =
      body.coveredBySubscription === true ||
      body.paymentProvider === 'package_subscription' ||
      (resolvedSubTier !== null && wantsFreePost && !isFreePostingAllowed);
    const isAuthorizedFreePost = isFreePostingAllowed && wantsFreePost && !wantsSubCoverage;

    let feePaidUgx = isAuthorizedFreePost || wantsSubCoverage ? 0 : requiredFee;
    let status = isAuthorizedFreePost || wantsSubCoverage
      ? currentSettings.autoApprovePaidListings === false
        ? 'pending_moderation'
        : 'active'
      : (callerIsAdmin ? (body.status || 'active') : (currentSettings.autoApprovePaidListings === false ? 'pending_moderation' : 'active'));
    let activeSubscriptionId: string | undefined;
    let activeSubscriptionPkgId: string | undefined;
    let activatedSub = false;

    if (!callerIsAdmin && wantsSubCoverage) {
      const subSummary = db.computeUserSubscriptionSummary(actor.id);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
          error: subSummary.isExpired
            ? 'Your subscription package has expired. Please renew or upgrade to upload new products.'
            : 'An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required to upload under a package.',
        });
        return;
      }
      if (subSummary.availableSlots <= 0) {
        res.status(403).json({
          code: 'LISTING_LIMIT_REACHED',
          error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for ${subSummary.subscription.packageName}. Delete or replace an existing product or upgrade.`,
        });
        return;
      }
      activeSubscriptionId = subSummary.subscription.id;
      activeSubscriptionPkgId = subSummary.subscription.packageId;
    } else if (!callerIsAdmin && !isAuthorizedFreePost) {
      const transactionId = body.jjumaTransactionId || body.transactionId || body.jjumaReference || body.paymentReference || body.idempotencyKey;
      const matchedPayment = transactionId
        ? db.getPayments().find(p =>
            (p.id === transactionId || p.reference === transactionId) &&
            p.status === 'successful' &&
            (!p.sellerId || p.sellerId === actor.id || p.sellerId === auth.uid) &&
            (!p.listingId || p.listingId === body.id)
          )
        : undefined;

      if (!matchedPayment || matchedPayment.amountUgx < requiredFee) {
        res.status(402).json({
          error: `Publication fee of UGX ${requiredFee.toLocaleString()} required via Mobile Money PIN prompt before advertisement can be stored in the database.`
        });
        return;
      }
      feePaidUgx = Number(matchedPayment.amountUgx);
      if (resolvedSubTier) {
        const subAct = db.activateOrUpdateSubscription({
          userId: actor.id,
          userEmail: actor.email,
          userName: cleanSellerName,
          userPhone: actor.phone,
          packageId: requestedPkgId,
          mode: 'purchase',
          paymentReference: matchedPayment.reference,
          transactionId: matchedPayment.id,
          amountUgx: feePaidUgx,
          actorId: actor.id,
          actorName: cleanSellerName,
          actorRole: 'seller',
        });
        if (!subAct.ok && subAct.conflictError) {
          res.status(409).json({ error: subAct.conflictError });
          return;
        }
        if (subAct.subscription) {
          activeSubscriptionId = subAct.subscription.id;
          activeSubscriptionPkgId = subAct.subscription.packageId;
          activatedSub = true;
        }
      }
    } else if (callerIsAdmin && body.feePaidUgx !== undefined) {
      feePaidUgx = Number(body.feePaidUgx);
    }

    const cat = db.getCategory(body.categoryId);
    const categoryName = cat ? cat.name : (body.categoryName || 'General');

    let storedImages: string[] = ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'];
    if (Array.isArray(body.images) && body.images.length > 0) {
      const up = await storeImagesCloudflareOrFallback(body.images, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      storedImages = up.urls;
    }

    const isSubLinked = Boolean(activeSubscriptionId || wantsSubCoverage || activatedSub);
    const newAd = db.createListing({
      sellerId: callerIsAdmin ? (body.sellerId || actor.id) : actor.id,
      sellerName: cleanSellerName,
      sellerPhone: sanitizeServerText(body.sellerPhone || actor.phone, 40),
      sellerWhatsapp: sanitizeServerText(body.sellerWhatsapp || actor.whatsapp || '', 40),
      sellerVerified: actor.isVerified || false,
      categoryId: String(body.categoryId),
      categoryName: sanitizeServerText(categoryName, 80) || 'General',
      subcategory: sanitizeServerText(body.subcategory || 'General', 80) || 'General',
      title: cleanTitle,
      description: cleanDesc,
      price: parsedPrice,
      priceType: body.priceType || 'fixed',
      condition: body.condition || 'used_good',
      district: cleanDistrict,
      town: cleanTown,
      images: storedImages,
      attributes: sanitizeServerAttributes(body.attributes),
      status,
      packageId: (activeSubscriptionPkgId || requestedPkgId) as any,
      feePaidUgx,
      isFreeListing: isAuthorizedFreePost,
      coveredBySubscription: isSubLinked,
      subscriptionId: activeSubscriptionId,
      subscriptionPackageId: activeSubscriptionPkgId,
      paymentProvider: wantsSubCoverage ? 'package_subscription' : isAuthorizedFreePost ? 'free_posting' : body.paymentProvider,
      rejectionReason: undefined
    });

    if (isSubLinked) {
      const latestSub = db.getUserPackageSubscriptions(newAd.sellerId).find((s) => s.id === activeSubscriptionId);
      if (latestSub?.expiresAt) {
        db.updateListing(newAd.id, { expiresAt: latestSub.expiresAt });
        newAd.expiresAt = latestSub.expiresAt;
      }
      db.recordSubscriptionActivity(newAd.sellerId, 'uploads', activeSubscriptionId);
    }

    if (status === 'active' && feePaidUgx > 0) {
      const refPrefix = body.paymentProvider === 'airtel_money' ? 'AIRTEL-UG' : 'MOMO-UG';
      const reference = `${refPrefix}-${Math.floor(1000000 + Math.random() * 9000000)}`;
      const payRec = db.createPayment({
        reference,
        listingId: newAd.id,
        listingTitle: newAd.title,
        sellerId: newAd.sellerId,
        sellerName: newAd.sellerName,
        amountUgx: feePaidUgx,
        currency: 'UGX',
        provider: body.paymentProvider || 'mtn_momo',
        accountOrPhone: body.paymentPhone || newAd.sellerPhone,
        status: 'successful',
        packageId: newAd.packageId,
        packageName: chosenPkg?.name || 'Standard Listing (30 Days)',
        idempotencyKey: body.idempotencyKey || `idem_${Date.now()}_${newAd.id}`,
        notes: `Paid publication fee of UGX ${feePaidUgx.toLocaleString()} for active visibility`
      });
      if (!isSubLinked) {
        db.recordAmbassadorCommission({
          buyerId: newAd.sellerId,
          buyerName: newAd.sellerName,
          paymentId: payRec.id,
          packageId: String(newAd.packageId || 'standard'),
          packageName: payRec.packageName,
          amountUgx: feePaidUgx,
        });
      }
    }

    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: status === 'active' ? 'PUBLISH_LISTING' : 'CREATE_LISTING_DRAFT',
      targetType: 'listing',
      targetId: newAd.id,
      details: `Published ad: ${newAd.title} (Status: ${status})`
    });

    await pushListingToFirestore(newAd);

    res.status(201).json(newAd);
  });

  app.put('/api/listings/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    if (!callerIsAdmin && actor.id !== existing.sellerId && auth.uid !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to edit this advertisement' });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Suspended or banned accounts cannot edit advertisements.' });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: 'Ad posting permission is currently disabled for your account.' });
      return;
    }

    const patchBody = { ...req.body };
    if (typeof patchBody.title === 'string') patchBody.title = sanitizeServerText(patchBody.title, 180);
    if (typeof patchBody.description === 'string') patchBody.description = sanitizeServerText(patchBody.description, 5000);
    if (typeof patchBody.district === 'string') patchBody.district = sanitizeServerText(patchBody.district, 100);
    if (typeof patchBody.town === 'string') patchBody.town = sanitizeServerText(patchBody.town, 120);
    if (typeof patchBody.sellerName === 'string') patchBody.sellerName = sanitizeServerText(patchBody.sellerName, 120);
    if (patchBody.attributes !== undefined) patchBody.attributes = sanitizeServerAttributes(patchBody.attributes);
    if (patchBody.price !== undefined) {
      const pNum = Number(patchBody.price);
      if (!Number.isFinite(pNum) || pNum < 0) {
        res.status(400).json({ error: 'Valid non-negative price is required.' });
        return;
      }
      patchBody.price = pNum;
    }
    if (
      containsDangerousServerMarkup(patchBody.title) ||
      containsDangerousServerMarkup(patchBody.description) ||
      containsDangerousServerMarkup(patchBody.district) ||
      containsDangerousServerMarkup(patchBody.town)
    ) {
      res.status(400).json({ error: 'Invalid characters or markup detected in listing fields.' });
      return;
    }
    if (!callerIsAdmin) {
      delete patchBody.sellerId;
      delete patchBody.sellerVerified;
      delete patchBody.sellerSuspended;
      delete patchBody.rejectionReason;
      delete patchBody.feePaidUgx;
      delete patchBody.isFreeListing;
      delete patchBody.isPromoted;
      delete patchBody.isBoosted;
      delete patchBody.boostedAt;
      delete patchBody.boostExpiresAt;
      delete patchBody.boostDurationDays;
      delete patchBody.isBannerActive;
      delete patchBody.bannerClickCount;
      delete patchBody.bannerViewCount;
      delete patchBody.packageId;
      delete patchBody.expiresAt;
      delete patchBody.subscriptionId;
      delete patchBody.coveredBySubscription;
      delete patchBody.subscriptionPackageId;
      if (['rejected', 'pending_moderation', 'awaiting_payment', 'expired'].includes(String(existing.status || '').toLowerCase())) {
        delete patchBody.status;
      } else if (patchBody.status && !['active', 'paused', 'sold'].includes(String(patchBody.status).toLowerCase())) {
        delete patchBody.status;
      }
    }

    if (Array.isArray(patchBody.images)) {
      patchBody.images = patchBody.images.slice(0, 15);
      for (const img of patchBody.images) {
        if (typeof img !== 'string' || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ error: 'Invalid listing image reference.' });
          return;
        }
      }
      const up = await storeImagesCloudflareOrFallback(patchBody.images, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      patchBody.images = up.urls;
    }

    const updated = db.updateListing(id, patchBody);

    if (updated) {
      if (existing.subscriptionId || existing.coveredBySubscription) {
        db.recordSubscriptionActivity(String(existing.sellerId || actor.id), 'edits', existing.subscriptionId);
      }
      publicApiCache.clear();
      await pushListingToFirestore(updated);
    }

    if (callerIsAdmin && req.body.price !== undefined && req.body.price !== existing.price) {
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_UPDATE_PRICE',
        targetType: 'listing',
        targetId: id,
        details: `Admin updated listing price from UGX ${existing.price?.toLocaleString() || '0'} to UGX ${Number(req.body.price).toLocaleString()} for "${existing.title}"`
      });
    }

    res.json(updated);
  });

  // --- Admin Bulk Price Update by Category & Selection ---
  app.post('/api/admin/listings/bulk-price-update', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Only platform administrators can perform bulk price updates' });
      return;
    }

    const { listingIds, updateType, value, categoryId } = req.body;
    if (!Array.isArray(listingIds) || listingIds.length === 0) {
      res.status(400).json({ error: 'Please provide at least one listing ID to update' });
      return;
    }

    const numVal = Number(value);
    if (isNaN(numVal)) {
      res.status(400).json({ error: 'Valid price value is required' });
      return;
    }

    const updatedListings: Advertisement[] = [];
    const allListings = db.getListings({});

    for (const id of listingIds) {
      const existing = allListings.find(l => l.id === id);
      if (!existing) continue;

      let newPrice = existing.price || 0;
      if (updateType === 'fixed') {
        newPrice = Math.max(0, Math.round(numVal));
      } else if (updateType === 'percent') {
        // e.g. value = 10 for +10%, value = -15 for -15%
        newPrice = Math.max(0, Math.round(existing.price * (1 + numVal / 100)));
      } else if (updateType === 'flat') {
        // e.g. value = +5000 or -5000
        newPrice = Math.max(0, Math.round(existing.price + numVal));
      }

      const updated = db.updateListing(id, { price: newPrice });
      if (updated) {
        updatedListings.push(updated);
        await pushListingToFirestore(updated);
      }
    }

    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'ADMIN_BULK_PRICE_UPDATE',
      targetType: 'listing',
      targetId: `batch_${updatedListings.length}`,
      details: `Bulk updated prices for ${updatedListings.length} listing(s) [Mode: ${updateType}, Value: ${numVal}${categoryId ? `, Category: ${categoryId}` : ''}]`
    });

    res.json({
      success: true,
      updatedCount: updatedListings.length,
      listings: updatedListings,
      message: `Successfully updated prices for ${updatedListings.length} listing(s) simultaneously.`
    });
  });

  async function deleteListingImagesAndRecord(existing: any) {
    if (!existing) return;
    const images = Array.isArray(existing.images) ? existing.images : [];
    for (const imgUrl of images) {
      const k = extractR2KeyFromUrl(String(imgUrl || ''));
      if (k) {
        try {
          await deleteObjectFromR2(k);
        } catch {}
        if (k.startsWith('listings/')) {
          try {
            const cachedFile = path.resolve(CF_IMAGE_CACHE_DIR, k);
            if (cachedFile.startsWith(CF_IMAGE_CACHE_DIR + path.sep) && fs.existsSync(cachedFile)) {
              fs.unlinkSync(cachedFile);
            }
          } catch {}
        }
      }
    }
  }

  app.delete('/api/listings/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const existingLocal = db.getListing(id);
    const existingRemote = existingLocal ? null : await getListingByIdFromD1(id);
    const existing = existingLocal || existingRemote;

    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Suspended or banned accounts cannot delete advertisements.' });
      return;
    }

    if (!callerIsAdmin && actor.id !== existing.sellerId && auth.uid !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to delete this advertisement' });
      return;
    }

    await deleteListingImagesAndRecord(existing);
    if (existingLocal) {
      db.deleteListing(id, actor);
    }
    if (existing?.sellerId) {
      db.recordSubscriptionActivity(String(existing.sellerId), 'deletes', existing.subscriptionId);
    }
    publicApiCache.clear();
    await deleteListingFromD1(id).catch(() => false);
    const subscriptionSummary = existing?.sellerId ? db.computeUserSubscriptionSummary(String(existing.sellerId)) : undefined;

    res.json({ success: true, message: 'Advertisement deleted from database.', subscriptionSummary });
  });

  // Auto-purge expired ads from server DB and Cloudflare D1
  async function purgeExpiredListingsAll(_deep = false): Promise<{ purgedDb: number; purgedFirestore: number; purgedIds: string[] }> {
    db.enforceSubscriptionExpiry();
    const newlyPurged = db.purgeExpiredListingsAndReturnIds();
    const previouslyPurged = db.consumePendingFirestorePurgeIds();
    const combinedPurgedIds = Array.from(new Set([...newlyPurged, ...previouslyPurged]));
    const purgedDb = newlyPurged.length;

    if (combinedPurgedIds.length > 0) {
      for (const id of combinedPurgedIds) {
        const ex = db.getListing(id) || (await getListingByIdFromD1(id));
        await deleteListingImagesAndRecord(ex);
        void deleteListingFromD1(id);
      }
    }
    return { purgedDb, purgedFirestore: 0, purgedIds: combinedPurgedIds };
  }

  app.post('/api/listings/purge-expired', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    const { purgedDb, purgedIds } = await purgeExpiredListingsAll(false);
    res.json({
      success: true,
      purgedCount: purgedDb,
      purgedDb,
      purgedFirestore: 0,
      purgedIds,
      message: `Auto-purged ${purgedDb} expired listing(s) from database.`
    });
  });

  app.get('/api/listings/purge-expired', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    const { purgedDb, purgedIds } = await purgeExpiredListingsAll(false);
    res.json({
      success: true,
      purgedCount: purgedDb,
      purgedDb,
      purgedFirestore: 0,
      purgedIds,
      message: `Auto-purged ${purgedDb} expired listing(s) from database.`
    });
  });

  app.post('/api/listings/:id/action', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const { id } = req.params;
    const { action, reason } = req.body;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    const isOwner = Boolean(
      auth && (callerIsAdmin || actor.id === existing.sellerId || auth.uid === existing.sellerId)
    );
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostAds === false)) {
      res.status(403).json({ error: 'Ad posting and management is currently restricted for your account.' });
      return;
    }

    if (action === 'pause') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'paused' });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'resume' || action === 'activate') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      if (!callerIsAdmin && ['rejected', 'pending_moderation', 'awaiting_payment', 'expired'].includes(String(existing.status || '').toLowerCase())) {
        res.status(403).json({ error: 'This advertisement cannot be resumed directly in its current status.' });
        return;
      }
      const updated = db.updateListing(id, { status: 'active' });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'mark_sold') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'sold' });
      publicApiCache.clear();
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'approve') {
      if (!callerIsAdmin) {
        res.status(403).json({ error: 'Admin only' });
        return;
      }
      const updated = db.updateListing(id, { status: 'active', rejectionReason: undefined });
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_APPROVE_LISTING',
        targetType: 'listing',
        targetId: id,
        details: `Approved listing ${existing.title}`
      });
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'reject') {
      if (!callerIsAdmin) {
        res.status(403).json({ error: 'Admin only' });
        return;
      }
      const updated = db.updateListing(id, { status: 'rejected', rejectionReason: reason || 'Listing guidelines violation' });
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_REJECT_LISTING',
        targetType: 'listing',
        targetId: id,
        details: `Rejected listing ${existing.title} for: ${reason}`
      });
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    res.status(400).json({ error: `Unknown action: ${action}` });
  });

  app.post('/api/listings/:id/track-contact', (req: Request, res: Response) => {
    const { id } = req.params;
    const { type } = req.body || {};
    const callerIp =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      'unknown';
    if (!checkServerRateLimit(`contact_int:${callerIp}`, 120, 60 * 1000)) {
      res.status(429).json({ success: false, error: 'Too many requests' });
      return;
    }
    if (['phone', 'whatsapp', 'favorite', 'share'].includes(type)) {
      db.recordContactInteraction(id, type as any);
      res.json({ success: true, tracked: type });
    } else {
      res.status(400).json({ error: 'Invalid interaction type' });
    }
  });

  app.post('/api/listings/:id/banner-interaction', (req: Request, res: Response) => {
    const { id } = req.params;
    const { type } = req.body || {};
    const callerIp =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      'unknown';
    if (!checkServerRateLimit(`banner_int:${callerIp}`, 120, 60 * 1000)) {
      res.status(429).json({ success: false, error: 'Too many requests' });
      return;
    }
    if (type === 'view' || type === 'click') {
      const field = type === 'view' ? 'bannerViewCount' : 'bannerClickCount';
      queueBufferedMetric(id, field, 1);
      res.json({ success: true, tracked: type, buffered: true });
    } else {
      res.status(400).json({ error: 'Invalid banner interaction type' });
    }
  });

  app.post('/api/listings/:id/boost', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { id } = req.params;
    const cfg = getD1Config();
    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    if (!callerIsAdmin && actor.id !== listing.sellerId && auth.uid !== listing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to boost this advertisement' });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Suspended or banned accounts cannot boost advertisements.' });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ error: 'Ad posting and boosting permission is currently disabled for your account.' });
      return;
    }

    const currentSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings?.packages, currentSettings);
    const rawListingPkg = String(listing.packageId || 'standard').trim();
    const normListingPkg = rawListingPkg === 'business' ? 'business_pro' : rawListingPkg;
    const chosenPkg = pkgMap[normListingPkg] || pkgMap.standard;
    const isFreeBoost = Boolean((currentSettings as any)?.freeBoostEnabled);
    const rawBoostPrice = typeof chosenPkg?.boostPriceUgx === 'number'
      ? chosenPkg.boostPriceUgx
      : ((currentSettings as any)?.boostPriceUgx ?? 4000);
    const boostPriceUgx = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));

    const durationDays = callerIsAdmin && Number(req.body.durationDays) > 0
      ? Number(req.body.durationDays)
      : Math.max(1, Number(currentSettings?.boostBannerDurationDays || 14));

    let verifiedFeeUgx = 0;
    let verifiedTxnId = '';
    let verifiedRef = '';

    if (!callerIsAdmin && !isFreeBoost && boostPriceUgx > 0) {
      const identifiers = [
        String(req.body?.jjumaTransactionId || ''),
        String(req.body?.jjumaReference || ''),
        String(req.body?.transactionId || ''),
        String(req.body?.reference || ''),
      ].filter(Boolean);

      const payCheck = await verifyJjumaUpstreamExpress(
        identifiers,
        boostPriceUgx,
        String(listing.sellerId || actor.id),
        listing.id,
        {
          clientRequestId: String(req.body?.clientRequestId || ''),
          referenceCode: String(req.body?.jjumaReference || req.body?.reference || ''),
        }
      );

      if (!payCheck.verified) {
        res.status(payCheck.replayed ? 409 : 402).json({
          error: payCheck.error || `Verified JJuma Pay payment of UGX ${boostPriceUgx.toLocaleString()} required to boost to homepage banner.`
        });
        return;
      }
      verifiedFeeUgx = payCheck.amountUgx;
      verifiedTxnId = payCheck.transactionId;
      verifiedRef = payCheck.reference;
    } else if (callerIsAdmin) {
      verifiedFeeUgx = Number(req.body?.feePaidUgx) || 0;
    }

    const now = new Date();
    const baseMs = listing.boostExpiresAt && new Date(listing.boostExpiresAt).getTime() > now.getTime()
      ? new Date(listing.boostExpiresAt).getTime()
      : now.getTime();
    const boostExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();

    const patch: Partial<Advertisement> = {
      isBoosted: true,
      boostedAt: listing.boostedAt || now.toISOString(),
      boostDurationDays: durationDays,
      boostExpiresAt,
      isBannerActive: true,
      feePaidUgx: (Number(listing.feePaidUgx) || 0) + verifiedFeeUgx
    };

    const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
    if (updated) {
      db.upsertListingFromSync(updated);
      publicApiCache.clear();
      if (cfg.configured) await syncListingToD1(updated).catch(() => false);
      await pushListingToFirestore(updated);

      if (verifiedFeeUgx > 0 && verifiedTxnId) {
        const payId = `pay_boost_${verifiedTxnId}`;
        if (!db.getPayments().some((p) => p.id === payId)) {
          const pay = db.createPayment({
            reference: verifiedRef || verifiedTxnId,
            listingId: listing.id,
            listingTitle: listing.title,
            sellerId: listing.sellerId,
            sellerName: listing.sellerName || actor.name,
            amountUgx: verifiedFeeUgx,
            currency: 'UGX',
            provider: 'jjuma_pay',
            accountOrPhone: listing.paymentPhone || listing.sellerPhone || '',
            status: 'successful',
            packageId: normListingPkg || 'standard',
            packageName: `Banner Boost (${durationDays} Days)`,
            idempotencyKey: payId,
            notes: `Banner Boost for ${durationDays} days`
          });
          await syncPaymentToD1(pay).catch(() => false);
        }
        db.recordAmbassadorCommission({
          buyerId: listing.sellerId,
          buyerName: listing.sellerName || actor.name,
          paymentId: verifiedTxnId,
          packageId: 'boosted',
          packageName: `Banner Boost (${durationDays} Days)`,
          amountUgx: verifiedFeeUgx,
        });
      }

      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'BOOST_LISTING_BANNER',
        targetType: 'listing',
        targetId: id,
        details: `Boosted listing "${listing.title}" for ${durationDays} days on homepage promotional banner`
      });
    }

    res.json({ success: true, listing: updated });
  });

  app.post('/api/admin/banner/toggle', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Administrator access required' });
      return;
    }
    const { id, isBannerActive, durationDays, removeBoost } = req.body;
    const cfg = getD1Config();
    const listing = await resolveListingFromStoreOrRemote(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    let patch: Partial<Advertisement> = {};
    if (removeBoost) {
      patch = {
        isBoosted: false,
        isBannerActive: false,
        boostExpiresAt: undefined
      };
    } else {
      patch.isBannerActive = isBannerActive !== undefined ? Boolean(isBannerActive) : !listing.isBannerActive;
      if (Number(durationDays) > 0) {
        const baseMs = listing.boostExpiresAt && new Date(listing.boostExpiresAt).getTime() > Date.now()
          ? new Date(listing.boostExpiresAt).getTime()
          : Date.now();
        patch.boostExpiresAt = new Date(baseMs + Number(durationDays) * 24 * 60 * 60 * 1000).toISOString();
        patch.boostedAt = listing.boostedAt || new Date().toISOString();
        patch.boostDurationDays = Number(durationDays);
        patch.isBoosted = true;
      }
    }

    const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
    if (updated) {
      db.upsertListingFromSync(updated);
      publicApiCache.clear();
      if (cfg.configured) await syncListingToD1(updated).catch(() => false);
      await pushListingToFirestore(updated);
      db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_MANAGE_BANNER',
        targetType: 'listing',
        targetId: id,
        details: `Admin updated banner status for "${listing.title}": ${JSON.stringify(patch)}`
      });
    }

    res.json({ success: true, listing: updated });
  });

  // --- Jjuma Pay Hardened API Gateway Configuration & Dynamic Pricing (Env-Only Secrets) ---
  const JJUMA_CONFIG = {
    apiBase: (process.env.JJUMA_API_BASE || 'https://api.jjuma.com').trim(),
    payoutsApiBase: (process.env.JJUMA_PAYOUTS_API_BASE || process.env.JJUMA_API_BASE || 'https://api.jjuma.com').trim().replace(/\/+$/, ''),
    publicKey: (process.env.JJUMA_PUBLIC_KEY || '').trim(),
    secretKey: (process.env.JJUMA_SECRET_KEY || '').trim(),
    payoutSecretKey: (process.env.JJUMA_PAYOUT_SECRET_KEY || process.env.JJUMA_SECRET_KEY || '').trim(),
    secretSigningKey: (process.env.JJUMA_WEBHOOK_SECRET || '').trim()
  };

  function getJjumaFees() {
    const s = db.getSettings();
    const postingFeeUgx = typeof s.standardListingFeeUgx === 'number' && s.standardListingFeeUgx > 0
      ? s.standardListingFeeUgx
      : 5000;
    const renewalFeeUgx = typeof s.renewalFeeUgx === 'number' && s.renewalFeeUgx > 0
      ? s.renewalFeeUgx
      : 2000;
    return { postingFeeUgx, renewalFeeUgx };
  }

  function toExpressJjumaNetwork(network: unknown): 'MTN' | 'AIRTEL' {
    return String(network || '').toLowerCase() === 'airtel_money' ? 'AIRTEL' : 'MTN';
  }

  function sanitizeExpressIdempotencyKey(raw: unknown, fallbackId: string): string {
    const cleaned = String(raw || '').replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 100);
    if (cleaned.length >= 8) return cleaned;
    const fb = `kmu_wdr_${String(fallbackId || Date.now()).replace(/[^A-Za-z0-9._:-]/g, '_')}`.slice(0, 100);
    return fb.length >= 8 ? fb : `kmu_wdr_${Date.now()}`;
  }

  function normalizeExpressUgPhone(raw: unknown): string {
    const clean = String(raw || '').replace(/[\s\-()]/g, '').trim();
    if (!clean) return '';
    if (clean.startsWith('0') && clean.length === 10) return `+256${clean.slice(1)}`;
    if (/^[37]\d{8}$/.test(clean)) return `+256${clean}`;
    if (clean.startsWith('256') && clean.length >= 12) return `+${clean}`;
    return clean;
  }

  function mapExpressJjumaPayoutStatus(
    rawStatus: unknown,
    providerConfirmed?: unknown,
    payoutStatus?: unknown
  ): 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed' | 'cancelled' {
    const st = String(rawStatus || '').trim().toLowerCase();
    const ps = String(payoutStatus || '').trim().toLowerCase();
    if (
      ['failed', 'fail', 'declined', 'error', 'expired', 'reversed', 'timeout'].includes(st) ||
      ['failed', 'fail', 'declined', 'error', 'expired', 'reversed', 'timeout'].includes(ps)
    ) {
      return 'failed';
    }
    if (st === 'rejected' || ps === 'rejected') return 'rejected';
    if (st === 'cancelled' || st === 'canceled' || ps === 'cancelled' || ps === 'canceled') return 'cancelled';
    if (
      providerConfirmed === false ||
      ['processing', 'in_progress', 'outcome_unknown', 'queued', 'pending'].includes(ps) ||
      ['processing', 'in_progress', 'queued'].includes(st)
    ) {
      return 'processing';
    }
    if (
      ['paid', 'completed', 'successful', 'success', 'settled', 'disbursed'].includes(st) ||
      ['paid', 'completed', 'successful', 'success', 'settled', 'disbursed'].includes(ps)
    ) {
      return 'paid';
    }
    if (st === 'approved') return 'approved';
    return 'pending';
  }

  async function fetchExpressJjumaMobileNetworks() {
    if (!JJUMA_CONFIG.payoutSecretKey) return { ok: false, error: 'JjumaPay payout secret key not configured' };
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts/mobile-networks?country=UG`, {
        headers: { Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`, Accept: 'application/json' },
      });
      const j: any = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, error: String(j?.message || j?.error || `HTTP ${r.status}`) };
      const items = Array.isArray(j?.data) ? j.data : Array.isArray(j?.networks) ? j.networks : [];
      const networks = items.map((n: any) => String(typeof n === 'string' ? n : n?.code || n?.network || '').toUpperCase()).filter(Boolean);
      return { ok: true, networks };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error' };
    }
  }

  async function fetchExpressJjumaPayoutQuote(params: { amount: number; network: 'MTN' | 'AIRTEL'; phone: string; name?: string }) {
    if (!JJUMA_CONFIG.payoutSecretKey) return { ok: false, statusCode: 503, error: 'JjumaPay payout secret key not configured' };
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts/quote`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          amount: Math.floor(params.amount),
          currency: 'UGX',
          narration: 'Kumpi Market Ambassador Commission Payout',
          recipient: {
            type: 'mobile_money',
            country: 'UG',
            network: params.network,
            phone: params.phone,
            name: params.name || 'Kumpi Ambassador',
          },
        }),
      });
      const j: any = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, statusCode: r.status, error: String(j?.message || j?.error || `Quote failed (${r.status})`) };
      return { ok: true, statusCode: r.status, data: j?.data || j };
    } catch (err: any) {
      return { ok: false, statusCode: 502, error: err?.message || 'Unable to reach JjumaPay quote endpoint' };
    }
  }

  async function createExpressJjumaPayout(params: {
    idempotencyKey: string;
    amount: number;
    merchantReference: string;
    narration?: string;
    metadata?: Record<string, any>;
    network: 'MTN' | 'AIRTEL';
    phone: string;
    name: string;
  }) {
    if (!JJUMA_CONFIG.payoutSecretKey) {
      return { ok: false, statusCode: 503, error: 'JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured on the server.' };
    }
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/payouts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Idempotency-Key': params.idempotencyKey,
        },
        body: JSON.stringify({
          amount: Math.floor(params.amount),
          currency: 'UGX',
          merchant_reference: params.merchantReference,
          narration: params.narration || 'Kumpi Market Ambassador Commission Payout',
          metadata: params.metadata || {},
          recipient: {
            type: 'mobile_money',
            country: 'UG',
            network: params.network,
            phone: params.phone,
            name: params.name || 'Kumpi Ambassador',
          },
        }),
      });
      const j: any = await r.json().catch(() => ({}));
      const d = j?.data || j;
      const isTestMode = Boolean(j?.test_mode === true || d?.test_mode === true || String(d?.status || j?.status || '').toLowerCase() === 'validated');
      const isUnknown = Boolean(
        j?.request_unconfirmed === true ||
        d?.request_unconfirmed === true ||
        String(d?.payout_status || '').toLowerCase() === 'outcome_unknown'
      );
      if (!r.ok || j?.success === false) {
        return {
          ok: false,
          statusCode: !r.ok ? r.status : 400,
          outcomeUnknown: isUnknown,
          code: String(j?.code || ''),
          error: String(j?.message || j?.error || d?.failure_reason || `JjumaPay payout failed (${r.status})`),
          data: d,
          raw: j,
        };
      }
      return { ok: true, statusCode: r.status, outcomeUnknown: isUnknown, testMode: isTestMode, data: d, raw: j };
    } catch (err: any) {
      return {
        ok: false,
        statusCode: 504,
        outcomeUnknown: true,
        error: err?.message || 'Network timeout while contacting JjumaPay payouts API',
      };
    }
  }

  async function lookupExpressJjumaPayout(lookupId: string, kind: 'payout' | 'withdrawal' = 'payout') {
    if (!JJUMA_CONFIG.payoutSecretKey || !lookupId) return { ok: false, statusCode: 400, error: 'Missing secret key or lookup reference' };
    const path = kind === 'withdrawal' ? 'withdrawals' : 'payouts';
    try {
      const r = await fetch(`${JJUMA_CONFIG.payoutsApiBase}/api/v1/${path}/${encodeURIComponent(lookupId)}`, {
        headers: { Authorization: `Bearer ${JJUMA_CONFIG.payoutSecretKey}`, Accept: 'application/json' },
      });
      const j: any = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, statusCode: r.status, error: String(j?.message || j?.error || `Lookup failed (${r.status})`) };
      return { ok: true, statusCode: r.status, data: j?.data || j };
    } catch (err: any) {
      return { ok: false, statusCode: 502, error: err?.message || 'Lookup network error' };
    }
  }

  async function autoSyncActiveExpressJjumaWithdrawals(userId?: string, maxItems = 3) {
    if (!JJUMA_CONFIG.payoutSecretKey) return;
    try {
      const active = db.getActiveJjumaWithdrawals(userId).slice(0, maxItems);
      for (const w of active) {
        const candidates = Array.from(
          new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || '').trim()).filter(Boolean))
        );
        let lookup: Awaited<ReturnType<typeof lookupExpressJjumaPayout>> | null = null;
        for (const cid of candidates) {
          lookup = await lookupExpressJjumaPayout(cid, 'payout');
          if (lookup.ok && lookup.data) break;
        }
        if (!lookup?.ok || !lookup.data) continue;
        const d = lookup.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureRaw =
          d.failure_reason ||
          d.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : '');
        const nextRef = String(d.id || d.reference || w.jjumaReference || '');
        const nextPayoutSt = String(d.payout_status || w.payoutStatus || '');
        if (
          nextSt !== w.status ||
          (nextRef && nextRef !== w.jjumaReference) ||
          (failureRaw && !w.jjumaFailureReason) ||
          (nextPayoutSt && nextPayoutSt !== w.payoutStatus)
        ) {
          db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: nextSt,
            payoutStatus: nextPayoutSt,
            jjumaReference: nextRef,
            jjumaFailureReason: failureRaw ? sanitizeServerText(failureRaw, 280) : undefined,
            jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
            adminNote: failureRaw
              ? sanitizeServerText(failureRaw, 280)
              : sanitizeServerText(d.message || w.adminNote || '', 280),
            actorId: 'system_jjuma_sync',
            actorName: 'JjumaPay Auto Sync',
          });
        }
      }
    } catch {}
  }

  async function verifyJjumaUpstreamExpress(
    identifiers: string[],
    minAmountUgx: number,
    sellerId?: string,
    targetListingId?: string,
    options?: { clientRequestId?: string; referenceCode?: string }
  ): Promise<{ verified: boolean; replayed?: boolean; amountUgx: number; transactionId: string; reference: string; error?: string }> {
    const cleanIds = Array.from(new Set(identifiers.map((v) => String(v || '').trim()).filter(Boolean)));
    const minFee = Math.max(100, Number(minAmountUgx || 0));
    if (cleanIds.length === 0) {
      return { verified: false, amountUgx: 0, transactionId: '', reference: '', error: `Verified payment receipt is required (minimum UGX ${minFee.toLocaleString()}).` };
    }

    for (const cid of cleanIds) {
      const local = db.getPayments().find((p) => (p.id === cid || p.reference === cid || (p.notes && p.notes.includes(cid))) && p.status === 'successful');
      if (local) {
        if (targetListingId && local.listingId && !local.listingId.startsWith('draft_') && local.listingId !== targetListingId) {
          return { verified: false, replayed: true, amountUgx: 0, transactionId: cid, reference: local.reference, error: 'Payment transaction was already applied to another listing.' };
        }
        if (sellerId && local.sellerId && local.sellerId !== sellerId) {
          return { verified: false, replayed: true, amountUgx: 0, transactionId: cid, reference: local.reference, error: 'Payment transaction belongs to another seller.' };
        }
        if (Number(local.amountUgx || 0) >= minFee) {
          return { verified: true, amountUgx: Number(local.amountUgx), transactionId: local.id, reference: local.reference };
        }
      }
    }

    if (!JJUMA_CONFIG.secretKey) {
      return { verified: false, amountUgx: 0, transactionId: cleanIds[0], reference: cleanIds[0], error: 'JJUMA_SECRET_KEY is not configured on the server.' };
    }

    for (const vid of cleanIds) {
      try {
        const resUp = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${JJUMA_CONFIG.secretKey}` }
        });
        if (resUp.ok) {
          const vData: any = await resUp.json().catch(() => ({}));
          const d = vData?.data && typeof vData.data === 'object' ? vData.data : vData;
          const rawStatuses = [d?.status, d?.payment_status, d?.provider_status, d?.raw_gateway_status]
            .filter((v) => typeof v === 'string' && v.trim())
            .map((v) => String(v).trim().toLowerCase());
          const isPaid = rawStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) || d?.paid === true || d?.credited === true;
          const paidAmount = Number(
            d?.source_amount ?? d?.amount ?? d?.transaction?.source_amount ?? d?.transaction?.amount ?? 0
          );
          if (isPaid && paidAmount >= minFee) {
            return {
              verified: true,
              amountUgx: paidAmount,
              transactionId: String(d?.transaction_id || vid),
              reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid)
            };
          }
          if (isPaid && paidAmount > 0 && paidAmount < minFee) {
            return {
              verified: false,
              amountUgx: paidAmount,
              transactionId: String(d?.transaction_id || vid),
              reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid),
              error: `Paid amount (UGX ${paidAmount.toLocaleString()}) is less than required UGX ${minFee.toLocaleString()}.`
            };
          }
        }
      } catch {}
    }

    const primarySlug = cleanIds[0];
    const refCode = String(options?.referenceCode || '').trim();
    const reqId = String(options?.clientRequestId || '').trim();
    if (primarySlug && (refCode || reqId)) {
      try {
        const cbQs = new URLSearchParams();
        if (refCode) cbQs.set('ref', refCode);
        else if (reqId) {
          cbQs.set('recovery', 'attempt');
          cbQs.set('client_request_id', reqId);
        }
        const cbRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/pay/${encodeURIComponent(primarySlug)}/callback?${cbQs.toString()}`, {
          headers: { Accept: 'application/json' }
        });
        if (cbRes.ok) {
          const cbData: any = await cbRes.json().catch(() => ({}));
          const cbStatuses = [cbData?.status, cbData?.transaction?.status, cbData?.transaction?.payment_status]
            .filter((v) => typeof v === 'string' && v.trim())
            .map((v) => String(v).trim().toLowerCase());
          const cbPaid = cbStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s));
          const providerVerified = Boolean(cbData?.provider_verified);
          const completionVerified = Boolean(cbData?.completion_verified);
          const cbAmount = Number(
            cbData?.transaction?.source_amount ?? cbData?.transaction?.amount ?? cbData?.source_amount ?? cbData?.amount ?? 0
          );
          if (
            cbPaid &&
            (providerVerified || completionVerified || cbData?.provider_verification_required === false) &&
            cbAmount >= minFee
          ) {
            return {
              verified: true,
              amountUgx: cbAmount,
              transactionId: primarySlug,
              reference: String(cbData?.transaction?.reference_code || refCode || primarySlug)
            };
          }
        }
      } catch {}
    }

    return { verified: false, amountUgx: 0, transactionId: cleanIds[0], reference: cleanIds[0], error: `Payment verification not confirmed for UGX ${minFee.toLocaleString()}.` };
  }

  // STRICT ZERO-STORAGE WASTE ARCHITECTURE:
  // Pending advertisements waiting for payment are kept ONLY in temporary volatile memory.
  // Neither database.json nor Google Cloud Firestore will ever store un-paid listings!
  interface PendingDraftRecord {
    draftListing: any;
    actor: User;
    createdAt: number;
    amountUgx: number;
  }
  const pendingPaymentDrafts = new Map<string, PendingDraftRecord>();

  // Cleanup abandoned drafts older than 2 hours to keep memory spotless
  setInterval(() => {
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    for (const [key, draft] of pendingPaymentDrafts.entries()) {
      if (draft.createdAt < twoHoursAgo) {
        pendingPaymentDrafts.delete(key);
      }
    }
  }, 15 * 60 * 1000);

  // Helper to commit verified paid ads to the persistent database
  async function finalizePaidAd(identifier: string, txn?: any, actor?: User) {
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const effectiveActor = actor || (txn ? db.getUser(txn.sellerId) : undefined) || {
      id: 'usr_seller',
      name: 'Seller',
      role: 'seller' as const,
      email: 'seller@findit.ug',
      phone: '+256700000000',
      district: 'Kampala',
      isVerified: false,
      joinedDate: new Date().toISOString()
    };

    // 1. Check if this is a pending draft in memory awaiting its initial publication
    const draftRecord = pendingPaymentDrafts.get(identifier) ||
      (txn ? (pendingPaymentDrafts.get(txn.id) || pendingPaymentDrafts.get(txn.reference) || pendingPaymentDrafts.get(txn.listingId)) : undefined);

    if (draftRecord) {
      const d = draftRecord.draftListing;
      const cat = db.getCategory(d.categoryId);
      const categoryName = cat ? cat.name : (d.categoryName || 'General');

      const storedImages = Array.isArray(d.images) && d.images.length > 0
        ? (await storeImagesCloudflareOrFallback(d.images, 'ad', { allowLocalDiskFallback: true, ownerUid: effectiveActor.id })).urls
        : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'];

      // CRITICAL: Now and only now upon verified payment, write to persistent database!
      const createdAd = db.createListing({
        sellerId: d.sellerId || effectiveActor.id,
        sellerName: d.sellerName || effectiveActor.name,
        sellerPhone: d.sellerPhone || effectiveActor.phone,
        sellerWhatsapp: d.sellerWhatsapp || effectiveActor.whatsapp || '',
        sellerVerified: effectiveActor.isVerified || false,
        categoryId: d.categoryId,
        categoryName,
        subcategory: d.subcategory || 'General',
        title: d.title,
        description: d.description || '',
        price: Number(d.price),
        priceType: d.priceType || 'fixed',
        condition: d.condition || 'used_good',
        district: d.district,
        town: d.town || '',
        images: storedImages,
        attributes: d.attributes || {},
        status: 'active',
        packageId: d.packageId || (txn ? txn.packageId : 'standard'),
        feePaidUgx: draftRecord.amountUgx || (txn ? txn.amountUgx : postingFeeUgx),
        rejectionReason: undefined
      });

      pushListingToFirestore(createdAd).catch(() => {});

      if (txn) {
        txn.listingId = createdAd.id;
        txn.listingTitle = createdAd.title;
        txn.status = 'successful';
        txn.amountUgx = draftRecord.amountUgx || txn.amountUgx || postingFeeUgx;
        db.confirmPayment(txn.id, effectiveActor);
      }

      if (Number(createdAd.feePaidUgx || 0) > 0) {
        db.recordAmbassadorCommission({
          buyerId: createdAd.sellerId,
          buyerName: createdAd.sellerName,
          paymentId: String(txn?.id || txn?.reference || createdAd.id),
          packageId: String(createdAd.packageId || 'standard'),
          packageName: txn?.packageName,
          amountUgx: Number(createdAd.feePaidUgx),
        });
      }

      // Remove from memory
      pendingPaymentDrafts.delete(identifier);
      if (txn) {
        pendingPaymentDrafts.delete(txn.id);
        pendingPaymentDrafts.delete(txn.reference);
      }

      return createdAd;
    }

    // 2. Otherwise, check if this is an existing listing (e.g. ad re-subscription / renewal)
    const listingId = txn?.listingId || identifier;
    const existingListing = db.getListing(listingId);
    if (existingListing) {
      const isRenewal = txn?.packageId === 'renew';
      const fee = isRenewal ? renewalFeeUgx : postingFeeUgx;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const updated = db.updateListing(existingListing.id, {
        status: 'active',
        expiresAt,
        feePaidUgx: (existingListing.feePaidUgx || 0) + fee,
        rejectionReason: undefined
      });
      if (txn) {
        db.confirmPayment(txn.id, effectiveActor);
      }
      if (fee > 0) {
        db.recordAmbassadorCommission({
          buyerId: existingListing.sellerId,
          buyerName: existingListing.sellerName,
          paymentId: String(txn?.id || txn?.reference || `${existingListing.id}_${now.getTime()}`),
          packageId: String(txn?.packageId || existingListing.packageId || 'standard'),
          packageName: txn?.packageName,
          amountUgx: fee,
        });
      }
      if (updated) {
        pushListingToFirestore(updated).catch(() => {});
      }
      return updated;
    }

    return null;
  }

  // --- Ad Re-subscription / Renewal ---
  app.post('/api/listings/:id/renew', (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { id } = req.params;
    const { provider, accountOrPhone } = req.body;

    const listing = db.getListing(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    const expMs = listing.expiresAt ? new Date(listing.expiresAt).getTime() : 0;
    const isExpired = listing.status === 'expired' || (expMs > 0 && expMs <= Date.now());
    if (!isExpired) {
      res.status(400).json({ error: 'Renewal is only available after the advertisement expires.' });
      return;
    }

    if (!callerIsAdmin && actor.id !== listing.sellerId && auth.uid !== listing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to renew this advertisement' });
      return;
    }

    const { renewalFeeUgx } = getJjumaFees();
    const refPrefix = provider === 'jjuma_pay'
      ? 'JJUMA-RENEW'
      : provider === 'mtn_momo'
      ? 'MOMO-RENEW'
      : provider === 'airtel_money'
      ? 'AIRTEL-RENEW'
      : 'CARD-RENEW';
    const reference = `${refPrefix}-${Math.floor(1000000 + Math.random() * 9000000)}`;

    const txn = db.createPayment({
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: actor.id,
      sellerName: actor.name,
      amountUgx: renewalFeeUgx,
      currency: 'UGX',
      provider: provider || 'jjuma_pay',
      accountOrPhone: accountOrPhone || actor.phone,
      status: 'pending',
      packageId: 'renew',
      packageName: 'Ad Re-subscription (30 Days)',
      idempotencyKey: `idem_renew_${listing.id}_${Date.now()}`,
      notes: provider === 'jjuma_pay'
        ? `Jjuma Pay API Ad Renewal (UGX ${renewalFeeUgx})`
        : `Re-subscription of listing ${listing.title} for 30 days`
    });

    res.status(201).json({
      transaction: txn,
      amountUgx: renewalFeeUgx,
      instruction: provider === 'jjuma_pay'
        ? `Jjuma Pay API renewal session ready for UGX ${renewalFeeUgx.toLocaleString()} (30 Days).`
        : provider === 'mtn_momo'
        ? `A push prompt of UGX ${renewalFeeUgx.toLocaleString()} sent to ${accountOrPhone}. Enter your MoMo PIN to make your ad visible again for 30 days.`
        : provider === 'airtel_money'
        ? `Airtel Money USSD request of UGX ${renewalFeeUgx.toLocaleString()} sent to ${accountOrPhone}. Approve on your phone to make your ad visible again for 30 days.`
        : `Payment initialized for UGX ${renewalFeeUgx.toLocaleString()}. Verify to re-activate your ad for 30 days.`
    });
  });

  // --- Promotional Free Ad Renewal Claim (+30 Days, Admin-Configured Per-User Limit) ---
  app.post('/api/listings/:id/claim-free-renewal', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (
      !isAdminToken(auth) &&
      (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostAds === false)
    ) {
      res.status(403).json({ error: 'Your account is currently restricted from renewing or posting advertisements.' });
      return;
    }
    const { id } = req.params;
    const phoneHint = (req.body?.phone as string) || actor.phone;
    try {
      const result = db.claimFreeRenewal(id, actor, phoneHint);
      publicApiCache.clear();
      await pushListingToFirestore(result.listing);
      res.json({
        success: true,
        listing: result.listing,
        eligibility: result.eligibility,
        message: `"${result.listing.title}" renewed for free for 30 more days!`
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to claim free renewal';
      const status = msg.includes('not found') ? 404 : msg.includes('permission') ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // --- Payments (MTN MoMo, Airtel Money, Card) ---
  app.post('/api/payments/initiate', (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { listingId, packageId, provider, accountOrPhone, idempotencyKey } = req.body;

    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    if (!callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Unauthorized to initiate payment for this listing' });
      return;
    }

    const settings = db.getSettings();
    const pkg = settings.packages[packageId] || settings.packages.standard;
    const amountUgx = pkg.feeUgx;

    const refPrefix = provider === 'mtn_momo' ? 'MOMO-UG' : provider === 'airtel_money' ? 'AIRTEL-UG' : 'CARD-UG';
    const reference = `${refPrefix}-${Math.floor(1000000 + Math.random() * 9000000)}`;

    const txn = db.createPayment({
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: actor.id,
      sellerName: actor.name,
      amountUgx,
      currency: 'UGX',
      provider: provider || 'mtn_momo',
      accountOrPhone: accountOrPhone || actor.phone,
      status: 'pending',
      packageId: pkg.id,
      packageName: pkg.name,
      idempotencyKey: idempotencyKey || `idem_${Date.now()}_${listing.id}`,
      notes: `Initiated payment via ${provider} for package ${pkg.name}`
    });

    db.updateListing(listing.id, { status: 'payment_pending' });

    res.status(201).json({
      transaction: txn,
      instruction: provider === 'mtn_momo'
        ? `A push prompt of UGX ${amountUgx.toLocaleString()} has been sent to ${accountOrPhone}. Enter your MTN MoMo PIN on your phone to complete.`
        : provider === 'airtel_money'
        ? `Airtel Money USSD request of UGX ${amountUgx.toLocaleString()} generated for ${accountOrPhone}. Check your phone to approve.`
        : `Card processing initialized for UGX ${amountUgx.toLocaleString()}. Click verify to finalize.`
    });
  });

  app.post('/api/payments/verify', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { transactionId, simulateSuccess } = req.body;

    if (!transactionId) {
      res.status(400).json({ error: 'transactionId is required' });
      return;
    }

    const payments = db.getPayments();
    const existingTxn = payments.find(p => p.id === transactionId || p.reference === transactionId);
    if (!existingTxn) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    if (!callerIsAdmin && existingTxn.sellerId !== actor.id && existingTxn.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Access denied to this payment transaction' });
      return;
    }

    if (simulateSuccess === false) {
      existingTxn.status = 'failed';
      existingTxn.notes = 'Payment declined by mobile subscriber or insufficient balance';
      db.updateListing(existingTxn.listingId, { status: 'awaiting_payment' });
      res.json({ status: 'failed', message: 'Transaction failed or was cancelled by user' });
      return;
    }

    if (!callerIsAdmin) {
      const check = await verifyJjumaUpstreamExpress([transactionId, existingTxn.reference], existingTxn.amountUgx, actor.id, existingTxn.listingId);
      if (!check.verified) {
        res.status(402).json({ error: check.error || 'Payment could not be verified with gateway.' });
        return;
      }
    }

    const confirmed = db.confirmPayment(existingTxn.id, actor);
    if (!confirmed) {
      res.status(404).json({ error: 'Transaction not found or could not be confirmed' });
      return;
    }

    const listing = db.getListing(confirmed.listingId);
    if (listing) {
      if (Array.isArray(listing.images) && listing.images.some(img => typeof img === 'string' && img.startsWith('data:image/'))) {
        const up = await storeImagesCloudflareOrFallback(listing.images, `ad_${listing.id}`, { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (!up.error) {
          db.updateListing(listing.id, { images: up.urls });
          listing.images = up.urls;
        }
      }
      void pushListingToFirestore(listing);
    }
    res.json({
      success: true,
      transaction: confirmed,
      listing,
      message: `Payment of UGX ${confirmed.amountUgx.toLocaleString()} verified successfully! Advertisement is now active.`
    });
  });

  // --- JJUMA PAY HARDENED GATEWAY ROUTES ---

  app.all('/api/jjuma', (req: Request, res: Response) => {
    void jjumaHandler(req, res);
  });

  app.get('/api/payments/jjuma/config', (_req: Request, res: Response) => {
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    res.json({
      apiConfigured: Boolean(JJUMA_CONFIG.secretKey),
      publicKey: JJUMA_CONFIG.publicKey,
      postingFeeUgx,
      renewalFeeUgx
    });
  });

  app.post('/api/payments/jjuma/create', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
      return;
    }
    if (!JJUMA_CONFIG.secretKey) {
      res.status(503).json({ success: false, error: 'JJUMA_SECRET_KEY is not configured on the server.' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot initiate payments.' });
      return;
    }
    if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
      res.status(403).json({ success: false, error: 'Ad posting permission is currently disabled for your account.' });
      return;
    }
    const { listingId, draftListing, type = 'posting', packageId, packageName, amountUgx: requestedAmount, customerName, customerEmail, customerPhone } = req.body;
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);

    const reqTypeLower = String(type || '').toLowerCase();
    const isSubPurchase = reqTypeLower === 'subscription' || reqTypeLower === 'subscription_purchase' || reqTypeLower === 'subscription_upgrade';
    const isSubRenewal = reqTypeLower === 'subscription_renewal';
    const isSubscriptionPayment = isSubPurchase || isSubRenewal;
    const isRenewal = reqTypeLower === 'renewal';
    const isBoost = reqTypeLower === 'boost';
    const targetPkgKey = String(packageId || draftListing?.packageId || ((isRenewal || isBoost) && listingId ? (db.getListing(listingId)?.packageId) : '') || 'standard');
    const resolvedPackageId =
      targetPkgKey === 'business' || targetPkgKey === 'business_pro_pack'
        ? 'business_pro'
        : targetPkgKey === 'bronze'
          ? 'agent'
          : targetPkgKey;
    const matchedPkg = pkgMap[resolvedPackageId] || pkgMap.standard;
    const isFreePosting = Boolean(currentSettings?.freePostingEnabled);
    const isFreeBoost = Boolean((currentSettings as any)?.freeBoostEnabled);
    const pkgFee = isSubscriptionPayment
      ? Math.max(100, Number(matchedPkg?.feeUgx ?? 20000))
      : isFreePosting
        ? 0
        : (Number(matchedPkg?.feeUgx) > 0 ? Number(matchedPkg.feeUgx) : postingFeeUgx);
    const pkgBoostFee = isFreeBoost ? 0 : Math.max(0, Number(matchedPkg?.boostPriceUgx ?? (currentSettings as any)?.boostPriceUgx ?? 4000));
    const pkgRenewalFee = Number(matchedPkg?.renewalFeeUgx) > 0 ? Number(matchedPkg.renewalFeeUgx) : (currentSettings?.renewalFeeUgx ?? renewalFeeUgx);
    const resolvedPackageName = String(
      packageName || (isBoost ? `Banner Boost (${matchedPkg?.name || 'Standard'})` : matchedPkg?.name) || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad')
    );
    const parsedRequested = Number(requestedAmount);
    const authoritativeFee = isSubPurchase ? pkgFee : isSubRenewal ? pkgRenewalFee : isBoost ? pkgBoostFee : isRenewal ? pkgRenewalFee : pkgFee;
    const amountUgx = callerIsAdmin && Number.isFinite(parsedRequested) && parsedRequested > 0
      ? Math.round(parsedRequested)
      : authoritativeFee;

    let listingTitle = 'Marketplace Advertisement';
    let targetListingId = listingId || '';
    let sellerName = customerName || actor.name;
    let sellerPhone = customerPhone || actor.phone;

    if (isSubscriptionPayment) {
      if (!isEligibleSubscriptionPackage(resolvedPackageId, matchedPkg)) {
        res.status(400).json({ error: 'Subscriptions are only available for Bronze, Business Pro Pack, Business Golden, and Diamond.' });
        return;
      }
      listingTitle = `${resolvedPackageName} Subscription`;
      targetListingId = `sub_intent_${resolvedPackageId}_${Date.now()}`;
    } else if (isRenewal || isBoost || (!draftListing && listingId)) {
      if (!listingId) {
        res.status(400).json({ error: `listingId is required for ${isBoost ? 'banner boost' : 'ad renewal'}` });
        return;
      }
      const existingListing = await resolveListingFromStoreOrRemote(listingId);
      if (!existingListing) {
        res.status(404).json({ error: 'Advertisement not found' });
        return;
      }
      if (!callerIsAdmin && existingListing.sellerId !== actor.id && existingListing.sellerId !== auth.uid) {
        res.status(403).json({ error: 'You can only pay for your own advertisements.' });
        return;
      }
      if (isRenewal) {
        const expMs = existingListing.expiresAt ? new Date(existingListing.expiresAt).getTime() : 0;
        const isExpired = existingListing.status === 'expired' || (expMs > 0 && expMs <= Date.now());
        if (!isExpired) {
          res.status(400).json({ error: 'Renewal is only available after the advertisement expires.' });
          return;
        }
      }
      listingTitle = existingListing.title;
      targetListingId = existingListing.id;
      sellerName = sellerName || existingListing.sellerName;
      sellerPhone = sellerPhone || existingListing.sellerPhone;
    } else if (draftListing) {
      // Validate draft fields without touching database storage
      if (!draftListing.title || !draftListing.categoryId || draftListing.price === undefined || !draftListing.district) {
        res.status(400).json({ error: 'Missing required listing fields in draft ad' });
        return;
      }
      listingTitle = draftListing.title;
      targetListingId = `draft_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      sellerName = sellerName || draftListing.sellerName || actor.name;
      sellerPhone = sellerPhone || draftListing.sellerPhone || actor.phone;
    } else {
      res.status(400).json({ error: 'Either listingId, draftListing, or subscription packageId is required' });
      return;
    }

    const reference = `JJPAY-${isSubscriptionPayment ? 'SUB' : isBoost ? 'BOOST' : isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const payerName = (sellerName || '').trim() || 'Kumpi Market Seller';
    const rawPhone = (sellerPhone || '').replace(/[\s\-()]/g, '').trim();
    const payerPhone = rawPhone
      ? (rawPhone.startsWith('0') && rawPhone.length === 10
          ? `+256${rawPhone.slice(1)}`
          : /^[37]\d{8}$/.test(rawPhone)
            ? `+256${rawPhone}`
            : rawPhone.startsWith('256') && rawPhone.length >= 12
              ? `+${rawPhone}`
              : rawPhone)
      : '+256700000000';
    const rawCustomerEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
    const actorEmail = (actor.email && !actor.email.includes('guest@')) ? actor.email.trim() : '';
    const payerEmail = rawCustomerEmail || actorEmail || `seller_${payerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;

    // Create pending internal transaction record
    const txn = db.createPayment({
      reference,
      listingId: targetListingId,
      listingTitle,
      sellerId: actor.id,
      sellerName: payerName,
      amountUgx,
      currency: 'UGX',
      provider: 'jjuma_pay',
      accountOrPhone: payerPhone,
      status: 'pending',
      packageId: resolvedPackageId,
      packageName: resolvedPackageName,
      idempotencyKey: `idem_jjuma_${targetListingId}_${Date.now()}`,
      notes: `${isSubscriptionPayment ? `SubMode:${reqTypeLower === 'subscription_renewal' ? 'renewal' : reqTypeLower === 'subscription_upgrade' ? 'upgrade' : 'purchase'} | ` : ''}Jjuma Pay API initialized (${resolvedPackageName}: UGX ${amountUgx})`
    });

    // If this is a draft listing, store ONLY in memory so zero storage is wasted on unpaid drafts
    if (draftListing) {
      const draftRecord: PendingDraftRecord = {
        draftListing,
        actor,
        createdAt: Date.now(),
        amountUgx
      };
      pendingPaymentDrafts.set(txn.id, draftRecord);
      pendingPaymentDrafts.set(reference, draftRecord);
      pendingPaymentDrafts.set(targetListingId, draftRecord);
    }

    // Call upstream Jjuma Pay API
    try {
      const reqHost = req.get('x-forwarded-host') || req.get('host');
      const reqProto = req.get('x-forwarded-proto') || req.protocol || 'https';
      const candidateOrigin = (process.env.APP_URL || (reqHost ? `${reqProto}://${reqHost}` : '') || 'https://www.kumpimarketuganda.com').replace(/\/$/, '');
      const runtimeOrigin = candidateOrigin.startsWith('https://') ? candidateOrigin : 'https://www.kumpimarketuganda.com';
      const payload: Record<string, any> = {
        amount: amountUgx,
        currency: 'UGX',
        payment_method: 'mobile_money',
        description: isSubscriptionPayment
          ? `Kumpi Market ${resolvedPackageName} Subscription`
          : isBoost
            ? `Kumpi Market Banner Boost: ${listingTitle.slice(0, 40)}`
            : isRenewal
              ? `Kumpi Market Ad Renewal (30 Days): ${listingTitle.slice(0, 40)}`
              : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
        customer_name: payerName,
        customer_email: payerEmail,
        customer_phone: payerPhone,
        redirect_url: `${runtimeOrigin}/?kmu_pay_return=1`,
        cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
      };

      const callUpstreamCreate = (bodyObj: Record<string, any>) =>
        fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Bearer ${JJUMA_CONFIG.secretKey}`
          },
          body: JSON.stringify(bodyObj)
        });

      let upstreamRes = await callUpstreamCreate(payload);
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const retryPayload = { ...payload };
        delete retryPayload.payment_method;
        upstreamRes = await callUpstreamCreate(retryPayload);
      }

      const result: any = await upstreamRes.json().catch(() => ({}));
      const jjumaData = result?.data || result;

      if (upstreamRes.ok && jjumaData?.transaction_id) {
        const jjumaTxnId = String(jjumaData.transaction_id);
        const jjumaRef = String(jjumaData.reference || reference);

        txn.notes = `${txn.notes || ''} | Jjuma Txn: ${jjumaTxnId} | Ref: ${jjumaRef}`;
        db.persist();

        if (isSubscriptionPayment) {
          db.reserveSubscriptionPaymentIntent([jjumaTxnId, jjumaRef, reference], actor.id, resolvedPackageId);
        }

        if (draftListing) {
          pendingPaymentDrafts.set(jjumaTxnId, pendingPaymentDrafts.get(txn.id)!);
          pendingPaymentDrafts.set(jjumaRef, pendingPaymentDrafts.get(txn.id)!);
        }

        const rawCheckoutUrl = String(jjumaData.checkout_url || jjumaData.payment_url || '');
        const safeCheckoutUrl = rawCheckoutUrl.startsWith('https://') ? rawCheckoutUrl : '';

        res.status(201).json({
          success: true,
          transaction: txn,
          transactionId: jjumaTxnId,
          reference: jjumaRef,
          amountUgx,
          checkoutUrl: safeCheckoutUrl
        });
        return;
      }

      const rawErr = result?.detail ?? result?.message ?? result?.error;
      const errMsg = Array.isArray(rawErr)
        ? rawErr.map((e: any) => (typeof e === 'string' ? e : e?.msg || e?.message || '')).filter(Boolean).join('; ')
        : typeof rawErr === 'string'
          ? rawErr
          : '';
      res.status(upstreamRes.status || 502).json({
        success: false,
        error: errMsg || 'Unable to initialize Jjuma Pay API session.'
      });
      return;
    } catch (apiErr: any) {
      console.error('[Jjuma Pay] API create error:', apiErr);
      res.status(502).json({
        success: false,
        error: 'Unable to reach Jjuma Pay API. Please check your internet connection and try again.'
      });
      return;
    }
  });

  // Verify transaction status via upstream Jjuma Pay or internal record.
  // UPLOADS/CREATES LISTING IN DATABASE ONLY AFTER PAYMENT IS VERIFIED!
  app.get('/api/payments/jjuma/verify/:identifier', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { identifier } = req.params;

    if (!identifier) {
      res.status(400).json({ error: 'Payment identifier is required' });
      return;
    }

    const payments = db.getPayments();
    const txn = payments.find(p => 
      p.id === identifier || 
      p.reference === identifier || 
      p.listingId === identifier ||
      (p.notes && p.notes.includes(identifier))
    );
    if (txn && !callerIsAdmin && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Access denied to this payment transaction' });
      return;
    }

    const listingIdToCheck = txn ? txn.listingId : identifier;
    const currentListing = db.getListing(listingIdToCheck);
    if (currentListing && !callerIsAdmin && currentListing.sellerId !== actor.id && currentListing.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Access denied to this listing payment' });
      return;
    }

    // If listing is already in the database and active, return success immediately
    if (currentListing && currentListing.status === 'active' && (currentListing.feePaidUgx || 0) > 0) {
      res.json({
        success: true,
        verified: true,
        status: 'successful',
        transaction: txn,
        listing: currentListing,
        message: 'Payment verified and confirmed! Ad is active.'
      });
      return;
    }

    let verifiedOnUpstream = false;
    let upstreamDetails: any = null;

    let checkUpstreamId = identifier;
    if (txn && txn.notes) {
      const matchTxn = txn.notes.match(/Jjuma Txn:\s*([^\s|]+)/);
      if (matchTxn && matchTxn[1]) {
        checkUpstreamId = matchTxn[1];
      }
    }

    if (!JJUMA_CONFIG.secretKey && !(txn && txn.status === 'successful')) {
      res.status(503).json({ error: 'JJUMA_SECRET_KEY is not configured on the server.' });
      return;
    }

    if (JJUMA_CONFIG.secretKey) {
      try {
        const upstreamRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(checkUpstreamId)}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${JJUMA_CONFIG.secretKey}`
          }
        });

        if (upstreamRes.ok) {
          upstreamDetails = await upstreamRes.json();
          const status = (upstreamDetails?.data?.status || upstreamDetails?.status || '').toLowerCase();
          if (status === 'success' || status === 'completed' || status === 'paid' || upstreamDetails?.data?.paid === true) {
            verifiedOnUpstream = true;
          }
        }
      } catch (e) {
        console.warn('[Jjuma Pay] Verify check error:', e);
      }
    }

    if (verifiedOnUpstream || (txn && txn.status === 'successful')) {
      if (txn && String(txn.listingId || '').startsWith('sub_intent_')) {
        const modeMatch = String(txn.notes || '').match(/SubMode:(purchase|renewal|upgrade)/i);
        const subMode = (modeMatch ? modeMatch[1].toLowerCase() : 'purchase') as 'purchase' | 'renewal' | 'upgrade';
        const activated = db.activateOrUpdateSubscription({
          userId: txn.sellerId || actor.id,
          userEmail: actor.email,
          userName: txn.sellerName || actor.name,
          userPhone: txn.accountOrPhone || actor.phone,
          packageId: txn.packageId || 'agent',
          mode: subMode,
          paymentReference: txn.reference || checkUpstreamId,
          transactionId: checkUpstreamId,
          amountUgx: Number(txn.amountUgx || 0),
          actorId: actor.id,
          actorName: actor.name,
          actorRole: 'seller',
        });
        txn.status = 'successful';
        txn.completedAt = txn.completedAt || new Date().toISOString();
        db.persist();
        if (activated.ok && !activated.alreadyActivated && Number(txn.amountUgx || 0) > 0) {
          db.recordAmbassadorCommission({
            buyerUser: actor,
            buyerId: txn.sellerId || actor.id,
            buyerName: txn.sellerName || actor.name,
            paymentId: checkUpstreamId || txn.id,
            packageId: txn.packageId || 'agent',
            packageName: txn.packageName,
            amountUgx: Number(txn.amountUgx),
          });
        }
        const subscriptionSummary = db.computeUserSubscriptionSummary(txn.sellerId || actor.id);
        res.json({
          success: activated.ok,
          verified: true,
          status: 'successful',
          transaction: txn,
          subscription: activated.subscription,
          subscriptionSummary,
          message: `${txn.packageName || 'Package'} subscription verified and activated!`,
        });
        return;
      }

      // PAYMENT VERIFIED: Commit to persistent database now!
      const liveListing = await finalizePaidAd(identifier, txn, actor);
      res.json({
        success: true,
        verified: true,
        status: 'successful',
        transaction: txn,
        listing: liveListing,
        message: 'Payment verified and confirmed by Jjuma Pay! Ad is live.'
      });
      return;
    }

    // Payment not yet successful: DO NOT upload anything to the database!
    res.json({
      success: false,
      verified: false,
      status: 'pending',
      transaction: txn,
      message: 'Payment verification pending. If you just entered your PIN, please wait a moment while the network confirms.'
    });
  });

  // Manual payment confirmation for hosted checkout payers
  app.post('/api/payments/jjuma/confirm-manual', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth);
    const { listingId, reference, transactionId } = req.body;

    const checkId = transactionId || reference || listingId;
    if (!checkId) {
      res.status(400).json({ error: 'Transaction reference or ID is required' });
      return;
    }

    if (!JJUMA_CONFIG.secretKey) {
      res.status(503).json({ error: 'JJUMA_SECRET_KEY is not configured on the server.' });
      return;
    }

    const payments = db.getPayments();
    let txn = payments.find(p =>
      p.id === checkId ||
      p.reference === checkId ||
      (reference && p.reference === reference) ||
      (listingId && p.listingId === listingId)
    );
    if (txn && !callerIsAdmin && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Access denied to this payment transaction' });
      return;
    }

    let isUpstreamVerified = false;
    try {
      const checkRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/verify/${encodeURIComponent(checkId)}`, {
        headers: {
          'Accept': 'application/json',
          'Authorization': `Bearer ${JJUMA_CONFIG.secretKey}`
        }
      });
      if (checkRes.ok) {
        const checkData: any = await checkRes.json();
        const status = (checkData?.data?.status || checkData?.status || '').toLowerCase();
        if (status === 'success' || status === 'completed' || status === 'paid' || checkData?.data?.paid === true) {
          isUpstreamVerified = true;
        }
      }
    } catch (err) {
      console.warn('[Jjuma Pay] Upstream manual check error:', err);
    }

    if (!isUpstreamVerified && (!txn || txn.status !== 'successful')) {
      res.status(402).json({
        error: 'Mobile Money payment not yet verified by the payment gateway. Please confirm the prompt PIN on your phone.'
      });
      return;
    }

    const liveListing = await finalizePaidAd(checkId, txn, actor);
    if (!liveListing) {
      res.status(404).json({ error: 'Could not find pending advertisement draft or active listing to confirm.' });
      return;
    }

    res.json({
      success: true,
      verified: true,
      transaction: txn,
      listing: liveListing,
      message: `Payment confirmed! Listing "${liveListing.title}" is active and visible for 30 days.`
    });
  });

  // Confirm Mobile Money PIN against real gateway status (never trusts local blind confirmation)
  app.post('/api/payments/momo/confirm-pin', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { transactionId, pin, listingId } = req.body;

    const checkId = transactionId || listingId;
    if (!checkId) {
      res.status(400).json({ error: 'Transaction reference or session ID is required.' });
      return;
    }

    const cleanedPin = typeof pin === 'string' ? pin.trim() : '';
    if (!cleanedPin || !/^\d{4,5}$/.test(cleanedPin)) {
      res.status(400).json({
        error: 'Invalid PIN. Please enter your 4-digit or 5-digit Mobile Money PIN to authorize payment.'
      });
      return;
    }

    const payments = db.getPayments();
    let txn = payments.find(p =>
      p.id === checkId ||
      p.reference === checkId ||
      p.listingId === checkId ||
      (p.notes && p.notes.includes(checkId))
    );

    const draftRecord = pendingPaymentDrafts.get(checkId);
    if (!txn && !draftRecord) {
      res.status(404).json({ error: 'No active Mobile Money payment prompt found for this session.' });
      return;
    }
    if (txn && !isAdminToken(auth) && txn.sellerId && txn.sellerId !== actor.id && txn.sellerId !== auth.uid) {
      res.status(403).json({ error: 'Unauthorized to confirm this payment session.' });
      return;
    }

    const minAmount = Number(draftRecord?.amountUgx || txn?.amountUgx || getJjumaFees().postingFeeUgx);
    const payCheck = await verifyJjumaUpstreamExpress([String(transactionId || ''), String(txn?.reference || ''), String(checkId)], minAmount, actor.id, txn?.listingId);
    if (!payCheck.verified) {
      res.status(402).json({
        error: payCheck.error || 'Mobile Money transaction has not settled on the payment gateway yet. Complete the prompt on your phone and retry.'
      });
      return;
    }

    if (txn) {
      txn.status = 'successful';
      txn.notes = `${txn.notes || ''} | Verified upstream (${payCheck.transactionId})`;
      db.persist();
    }

    const liveListing = await finalizePaidAd(checkId, txn, actor);
    if (!liveListing) {
      res.status(400).json({ error: 'Could not finalize advertisement after gateway verification.' });
      return;
    }

    res.json({
      success: true,
      verified: true,
      status: 'successful',
      transaction: txn,
      listing: liveListing,
      message: `Payment authorized and advertisement "${liveListing.title}" is published.`
    });
  });

  // Fail-closed HMAC-SHA256 Webhook Listener using raw wire bytes & timingSafeEqual
  app.get('/api/webhooks/jjuma', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      endpoint: '/api/webhooks/jjuma',
      configured: Boolean(JJUMA_CONFIG.secretSigningKey)
    });
  });

  app.post('/api/webhooks/jjuma', async (req: Request, res: Response) => {
    if (!JJUMA_CONFIG.secretSigningKey) {
      res.status(503).json({ error: 'JJUMA_WEBHOOK_SECRET is not configured on the server.' });
      return;
    }
    const sigRaw = String(req.headers['x-jjuma-signature'] || req.headers['x-signature'] || '').trim();
    if (!sigRaw) {
      res.status(401).json({ error: 'Missing webhook signature' });
      return;
    }

    const timestampHeader = String(req.headers['x-jjuma-timestamp'] || '').trim();
    if (timestampHeader) {
      const tsMs = Date.parse(timestampHeader);
      if (Number.isNaN(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
        res.status(401).json({ error: 'Stale or invalid webhook timestamp' });
        return;
      }
    }

    const rawBuf: Buffer = Buffer.isBuffer((req as any).rawBody)
      ? (req as any).rawBody
      : Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    const signedPayload = timestampHeader ? `${timestampHeader}.${rawBuf.toString('utf8')}` : rawBuf;
    const computedHex = crypto
      .createHmac('sha256', JJUMA_CONFIG.secretSigningKey)
      .update(signedPayload)
      .digest('hex');
    const suppliedHex = sigRaw.replace(/^sha256=/i, '').trim().toLowerCase();
    const expectedBuf = Buffer.from(computedHex, 'hex');
    const suppliedBuf = /^[0-9a-f]+$/.test(suppliedHex) && suppliedHex.length === computedHex.length
      ? Buffer.from(suppliedHex, 'hex')
      : null;

    if (!suppliedBuf || !crypto.timingSafeEqual(expectedBuf, suppliedBuf)) {
      res.status(401).json({ error: 'Invalid webhook signature' });
      return;
    }

    const event = req.body;
    const eventName = String(req.headers['x-jjuma-event'] || event?.event || '').trim().toLowerCase();
    const eventId = String(event?.event_id || req.headers['x-jjuma-delivery-id'] || '').trim();
    const eventData = event?.data || event;

    if (eventName === 'webhook.test') {
      res.status(200).json({ status: 'ok', received: true, test: true, signatureVerified: true });
      return;
    }

    if (eventId && db.hasProcessedWebhookEvent(eventId)) {
      res.status(200).json({ status: 'ok', duplicate: true, eventId });
      return;
    }

    const dataType = String(eventData?.type || '').toLowerCase();
    const isWithdrawalEvent =
      eventName.startsWith('withdrawal.') ||
      eventName.startsWith('payout.') ||
      eventName.startsWith('transfer.') ||
      dataType === 'third_party_payout' ||
      dataType === 'withdrawal' ||
      dataType === 'payout' ||
      Boolean(eventData?.payout_status);

    if (isWithdrawalEvent) {
      const jjumaId = String(eventData?.id || '').trim();
      const merchantRef = String(eventData?.merchant_reference || eventData?.reference || '').trim();
      const idemKey = String(eventData?.idempotency_key || '').trim();
      const matched =
        db.findAmbassadorWithdrawalByReference(jjumaId) ||
        db.findAmbassadorWithdrawalByReference(merchantRef) ||
        db.findAmbassadorWithdrawalByReference(idemKey);

      if (matched) {
        let authData = eventData;
        const verifyTarget = jjumaId || merchantRef || idemKey || matched.jjumaReference || matched.transactionRef || matched.id;
        if (JJUMA_CONFIG.payoutSecretKey && verifyTarget) {
          const verified = await lookupExpressJjumaPayout(verifyTarget, dataType === 'withdrawal' ? 'withdrawal' : 'payout');
          if (verified.ok && verified.data) {
            authData = verified.data;
          }
        }
        const nextStatus = mapExpressJjumaPayoutStatus(
          authData?.status || eventData?.status,
          authData?.provider_confirmed ?? eventData?.provider_confirmed,
          authData?.payout_status || eventData?.payout_status
        );
        const failureReasonRaw =
          authData?.failure_reason ||
          eventData?.failure_reason ||
          authData?.reason ||
          eventData?.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextStatus)
            ? (authData?.message || eventData?.message || authData?.error || eventData?.error || 'Payout failed at JjumaPay')
            : '');
        db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: matched.id,
          nextStatus,
          payoutStatus: String(authData?.payout_status || eventData?.payout_status || ''),
          jjumaReference: String(authData?.id || jjumaId || matched.jjumaReference || ''),
          jjumaFailureReason: failureReasonRaw ? sanitizeServerText(failureReasonRaw, 280) : undefined,
          jjumaFeeUgx: typeof authData?.total_fee === 'number' ? authData.total_fee : matched.jjumaFeeUgx,
          adminNote: sanitizeServerText(
            failureReasonRaw || matched.adminNote || `Webhook ${eventName || 'update'}: ${nextStatus}`,
            280
          ),
          actorId: 'webhook_jjuma',
          actorName: `JjumaPay Webhook (${eventName || 'payout'})`,
        });
      }

      if (eventId) db.recordProcessedWebhookEvent(eventId);
      res.status(200).json({ status: 'ok', received: true, signatureVerified: true, event: eventName });
      return;
    }

    const status = (eventData?.status || event?.status || '').toLowerCase();
    const txnId = eventData?.transaction_id || eventData?.id;
    const ref = eventData?.reference || event?.reference;

    if (status === 'success' || status === 'successful' || status === 'completed' || status === 'paid') {
      const payments = db.getPayments();
      const match = payments.find(p =>
        (txnId && (p.id === txnId || p.notes?.includes(txnId))) ||
        (ref && (p.reference === ref || p.notes?.includes(ref)))
      );

      if (match) {
        if (String(match.listingId || '').startsWith('sub_intent_')) {
          const modeMatch = String(match.notes || '').match(/SubMode:(purchase|renewal|upgrade)/i);
          const subMode = (modeMatch ? modeMatch[1].toLowerCase() : 'purchase') as 'purchase' | 'renewal' | 'upgrade';
          const actSub = db.activateOrUpdateSubscription({
            userId: match.sellerId,
            userName: match.sellerName,
            userPhone: match.accountOrPhone,
            packageId: match.packageId,
            mode: subMode,
            paymentReference: String(ref || match.reference || txnId),
            transactionId: String(txnId || match.id),
            amountUgx: Number(match.amountUgx || 0),
          });
          if (actSub.ok && !actSub.alreadyActivated && Number(match.amountUgx || 0) > 0) {
            db.recordAmbassadorCommission({
              buyerId: match.sellerId,
              buyerName: match.sellerName,
              paymentId: String(txnId || match.id),
              packageId: match.packageId || 'agent',
              packageName: match.packageName,
              amountUgx: Number(match.amountUgx),
            });
          }
          match.status = 'successful';
          match.completedAt = match.completedAt || new Date().toISOString();
          db.persist();
          void syncPaymentToD1({ ...match, status: 'successful' }).catch(() => false);
        } else {
          void finalizePaidAd(match.id, match)
            .then(() => syncPaymentToD1({ ...match, status: 'successful' }).catch(() => false))
            .catch(() => {});
        }
      } else {
        const pendingLock = db.getPendingSubscriptionLock([String(txnId || ''), String(ref || '')]);
        if (pendingLock && pendingLock.subscriptionId.startsWith('pending_intent_')) {
          const lockUser = db.getUser(pendingLock.userId);
          const payAmt = Number(eventData?.source_amount ?? eventData?.amount ?? 0);
          const actPendingSub = db.activateOrUpdateSubscription({
            userId: pendingLock.userId,
            userEmail: lockUser?.email,
            userName: lockUser?.businessName || lockUser?.name || 'Subscriber',
            userPhone: lockUser?.phone || '',
            packageId: pendingLock.packageId,
            mode: 'purchase',
            paymentReference: String(ref || txnId),
            transactionId: String(txnId || ''),
            amountUgx: Number.isFinite(payAmt) && payAmt > 0 ? payAmt : 0,
          });
          if (actPendingSub.ok && !actPendingSub.alreadyActivated && Number.isFinite(payAmt) && payAmt > 0) {
            db.recordAmbassadorCommission({
              buyerUser: lockUser,
              buyerId: pendingLock.userId,
              buyerName: lockUser?.name || 'Subscriber',
              paymentId: String(txnId || ref || pendingLock.subscriptionId),
              packageId: pendingLock.packageId || 'agent',
              amountUgx: payAmt,
            });
          }
        } else if (txnId && getD1Config().configured) {
          const payAmt = Number(eventData?.source_amount ?? eventData?.amount ?? 0);
          void syncPaymentToD1({
            id: `webhook_${String(txnId)}`,
            reference: String(ref || txnId),
            amountUgx: Number.isFinite(payAmt) && payAmt > 0 ? payAmt : 0,
            currency: 'UGX',
            provider: 'jjuma_pay',
            status: 'successful',
            webhookVerified: true,
            createdAt: new Date().toISOString(),
          }).catch(() => false);
        }
      }
    }

    if (eventId) db.recordProcessedWebhookEvent(eventId);
    res.status(200).json({ status: 'ok', received: true, signatureVerified: true });
  });

  app.get('/api/payments', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { sellerId, status } = req.query;

    if (isAdminToken(auth)) {
      const localPayments = db.getPayments({ sellerId: sellerId as string, status: status as string });
      const d1Payments = getD1Config().configured ? await getPaymentsFromD1().catch(() => []) : [];
      const map = new Map<string, any>();
      for (const p of localPayments) map.set(p.id, p);
      for (const p of d1Payments) map.set(p.id, p);
      res.json(Array.from(map.values()));
    } else {
      const localPayments = db.getPayments({ sellerId: actor.id, status: status as string });
      const d1Payments = getD1Config().configured ? await getPaymentsFromD1(actor.id).catch(() => []) : [];
      const map = new Map<string, any>();
      for (const p of localPayments) map.set(p.id, p);
      for (const p of d1Payments) map.set(p.id, p);
      res.json(Array.from(map.values()));
    }
  });

  // --- Wanted Requests ("Buyer Leads", served from single-pull backend cache) ---
  app.get('/api/wanted-requests', async (req: Request, res: Response) => {
    const { categoryId, district, search } = req.query;
    const cacheKey = `wanted:${String(categoryId || '')}:${String(district || '')}:${String(search || '')}`;
    await sendFastPublicJson(req, res, cacheKey, () =>
      db.getWantedRequests({
        categoryId: categoryId as string,
        district: district as string,
        search: search as string
      })
    );
  });

  app.post('/api/wanted-requests', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostWanted === false)) {
      res.status(403).json({ error: 'Posting wanted requests is currently disabled for your account.' });
      return;
    }
    const { title, description, categoryId, district, budgetUgx } = req.body || {};
    const cleanTitle = sanitizeServerText(title, 180);
    const cleanDesc = sanitizeServerText(description, 2000);
    const cleanDistrict = sanitizeServerText(district, 100);

    if (!cleanTitle || !categoryId || !cleanDistrict) {
      res.status(400).json({ error: 'Title, category, and district are required' });
      return;
    }
    if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc)) {
      res.status(400).json({ error: 'Invalid characters or markup detected in wanted request.' });
      return;
    }

    const cat = db.getCategory(categoryId);
    const created = db.createWantedRequest({
      buyerId: actor.id,
      buyerName: actor.name,
      buyerPhone: actor.phone,
      buyerWhatsapp: actor.whatsapp,
      title: cleanTitle,
      description: cleanDesc,
      categoryId,
      categoryName: cat ? cat.name : 'General',
      district: cleanDistrict,
      budgetUgx: budgetUgx && Number.isFinite(Number(budgetUgx)) ? Math.max(0, Number(budgetUgx)) : undefined,
      status: 'active'
    });

    db.addAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'CREATE_WANTED_REQUEST',
      targetType: 'listing',
      targetId: created.id,
      details: `Created buyer wanted request: ${created.title}`
    });

    await pushWantedRequestToFirestore(created);

    res.status(201).json(created);
  });

  // --- Conversations & Direct Inquiries ---
  app.get('/api/conversations', (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    res.json(db.getConversations(actor.id));
  });

  app.post('/api/conversations', (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canMessage === false)) {
      res.status(403).json({ error: 'Messaging is currently disabled for your account.' });
      return;
    }
    const listingId = String(req.body?.listingId || '').trim();
    const message = sanitizeServerText(req.body?.message, 2000);

    if (!listingId || !message) {
      res.status(400).json({ error: 'listingId and message are required' });
      return;
    }
    if (containsDangerousServerMarkup(message)) {
      res.status(400).json({ error: 'Invalid characters or markup detected in message.' });
      return;
    }

    try {
      const conv = db.createConversation(listingId, actor, message);
      res.status(201).json(conv);
    } catch {
      res.status(400).json({ error: 'Unable to start conversation for this listing.' });
    }
  });

  app.post('/api/conversations/:id/messages', (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canMessage === false)) {
      res.status(403).json({ error: 'Messaging is currently disabled for your account.' });
      return;
    }
    const { id } = req.params;
    const text = sanitizeServerText(req.body?.text, 2000);

    if (!text) {
      res.status(400).json({ error: 'Text is required' });
      return;
    }
    if (containsDangerousServerMarkup(text)) {
      res.status(400).json({ error: 'Invalid characters or markup detected in message.' });
      return;
    }

    const convList = db.getConversations(actor.id);
    const existingConv = convList.find(c => c.id === id);
    if (!existingConv && !isAdminToken(auth)) {
      res.status(403).json({ error: 'Access denied to this conversation' });
      return;
    }

    const updated = db.addMessage(id, actor, text);
    if (!updated) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json(updated);
  });

  // --- Reports & Moderation ---
  app.get('/api/reports', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    res.json(db.getReports());
  });

  app.post('/api/reports', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth) && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ error: 'Suspended or banned accounts cannot submit listing reports.' });
      return;
    }
    const listingId = String(req.body?.listingId || '').trim();
    const rawReason = sanitizeServerText(req.body?.reason, 120) || 'other';
    const ALLOWED_REPORT_REASONS = [
      'fraud',
      'inappropriate',
      'misleading_price',
      'other',
      'prohibited',
      'spam_duplicate',
    ] as const;
    type AllowedReportReason = (typeof ALLOWED_REPORT_REASONS)[number];
    const reason: AllowedReportReason = (ALLOWED_REPORT_REASONS as readonly string[]).includes(rawReason)
      ? (rawReason as AllowedReportReason)
      : 'other';
    const details = sanitizeServerText(req.body?.details, 1500) || 'Flagged for moderation';
    if (containsDangerousServerMarkup(rawReason) || containsDangerousServerMarkup(details)) {
      res.status(400).json({ error: 'Invalid characters or markup detected in report.' });
      return;
    }

    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    const report = db.createReport({
      listingId,
      listingTitle: listing.title,
      reporterId: actor.id,
      reporterName: actor.name,
      reason,
      details
    });

    await pushReportToFirestore(report);
    res.status(201).json(report);
  });

  app.put('/api/reports/:id', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin only' });
      return;
    }
    const updated = db.updateReport(req.params.id, req.body, actor);
    if (!updated) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    await pushReportToFirestore(updated);
    res.json(updated);
  });

  // --- Subscription Management REST Routes ---
  const resolveSubscriptionLookupIds = (
    auth: VerifiedFirebaseToken,
    actor: User,
    reqUserId: string,
    callerIsAdmin: boolean
  ): string[] => {
    if (callerIsAdmin && reqUserId) return [reqUserId];
    const emailsToMatch = new Set<string>();
    if ((auth.emailVerified || callerIsAdmin) && auth.email) {
      emailsToMatch.add(auth.email.trim().toLowerCase());
    }
    if (actor.email) {
      emailsToMatch.add(actor.email.trim().toLowerCase());
    }
    const emailMatchedIds = emailsToMatch.size > 0
      ? db
          .getPackageSubscriptions()
          .filter((s) => s.userEmail && emailsToMatch.has(String(s.userEmail).trim().toLowerCase()))
          .map((s) => String(s.userId || '').trim())
          .filter(Boolean)
      : [];
    return Array.from(
      new Set([actor.id, auth.uid, ...emailMatchedIds].map((v) => String(v || '').trim()).filter(Boolean))
    );
  };

  app.get('/api/subscriptions/me', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const authJwkUnavailable = Boolean((req as any).firebaseAuthJwkUnavailable);
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (authJwkUnavailable) {
      res.status(503).json({
        success: false,
        configured: true,
        code: 'TOKEN_VERIFICATION_UNAVAILABLE',
        error: 'Authentication verification service is temporarily unavailable. Please retry.',
      });
      return;
    }
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    const reqUserId = String(req.query.userId || '').trim();
    const targetIds = resolveSubscriptionLookupIds(auth, actor, reqUserId, callerIsAdmin);
    const summary = db.computeUserSubscriptionSummary(targetIds);
    res.setHeader('Cache-Control', 'private, no-store, no-cache, max-age=0, must-revalidate');
    res.json({ success: true, configured: true, summary });
  });

  app.post('/api/subscriptions/activate', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot purchase subscriptions.' });
      return;
    }
    const body = req.body || {};
    const liveSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(liveSettings.packages, liveSettings);
    const rawPkg = String(body.packageId || '').trim();
    const normPkgKey =
      rawPkg === 'business' || rawPkg === 'business_pro_pack'
        ? 'business_pro'
        : rawPkg === 'bronze'
          ? 'agent'
          : rawPkg;
    const pkg = pkgMap[normPkgKey];
    if (!pkg || !isEligibleSubscriptionPackage(pkg.id, pkg)) {
      res.status(400).json({ success: false, error: 'Subscription is only available for Bronze, Business Pro Pack, Business Golden, and Diamond.' });
      return;
    }
    if (pkg.isActive === false && !callerIsAdmin) {
      res.status(400).json({ success: false, error: `Package "${pkg.name}" is currently inactive.` });
      return;
    }
    const mode = body.mode === 'renewal' || body.mode === 'upgrade' ? body.mode : 'purchase';
    const requiredFee = mode === 'renewal'
      ? Math.max(100, Number(pkg.renewalFeeUgx ?? pkg.feeUgx ?? 10000))
      : Math.max(100, Number(pkg.feeUgx ?? 20000));

    let verifiedAmount = requiredFee;
    let verifiedTxnId = String(body.transactionId || body.jjumaTransactionId || '').trim();
    let verifiedRef = String(body.paymentReference || body.jjumaReference || verifiedTxnId || '').trim();

    if (!callerIsAdmin) {
      const payCheck = await verifyJjumaUpstreamExpress(
        [verifiedTxnId, verifiedRef],
        requiredFee,
        actor.id,
        undefined,
        { clientRequestId: body.clientRequestId, referenceCode: body.referenceCode }
      );
      if (!payCheck.verified) {
        res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Verified JjumaPay payment is required.' });
        return;
      }
      verifiedAmount = payCheck.amountUgx;
      verifiedTxnId = payCheck.transactionId || verifiedTxnId;
      verifiedRef = payCheck.reference || verifiedRef || verifiedTxnId;
    } else if (!verifiedRef) {
      verifiedRef = `ADMIN-SUB-${Date.now()}`;
    }

    const targetUserId = callerIsAdmin && body.userId ? String(body.userId).trim() : actor.id;
    const result = db.activateOrUpdateSubscription({
      userId: targetUserId,
      userEmail: String(body.userEmail || actor.email || ''),
      userName: String(body.userName || actor.businessName || actor.name || 'Subscriber'),
      userPhone: String(body.userPhone || actor.phone || ''),
      packageId: pkg.id,
      mode,
      paymentReference: verifiedRef,
      transactionId: verifiedTxnId,
      amountUgx: verifiedAmount,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: callerIsAdmin ? 'admin' : 'seller',
    });
    if (!result.ok) {
      res.status(409).json({ success: false, error: result.conflictError || 'Duplicate payment reference.' });
      return;
    }
    const payId = `pay_sub_${verifiedTxnId || verifiedRef}_${verifiedAmount}`;
    if (verifiedAmount > 0 && !db.getPayments().some((p) => p.id === payId)) {
      db.createPayment({
        reference: verifiedRef,
        listingId: result.subscription!.id,
        listingTitle: `${pkg.name} Subscription`,
        sellerId: targetUserId,
        sellerName: String(body.userName || actor.businessName || actor.name || 'Subscriber'),
        amountUgx: verifiedAmount,
        currency: 'UGX',
        provider: 'jjuma_pay',
        accountOrPhone: String(body.userPhone || actor.phone || ''),
        status: 'successful',
        packageId: pkg.id,
        packageName: pkg.name,
        idempotencyKey: payId,
      });
    }
    publicApiCache.clear();
    const summary = db.computeUserSubscriptionSummary(targetUserId);
    res.json({
      success: true,
      alreadyActivated: Boolean(result.alreadyActivated),
      subscription: result.subscription,
      summary,
    });
  });

  app.post('/api/subscriptions/repost', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    const listingId = String(req.body?.listingId || req.body?.id || '').trim();
    if (!listingId) {
      res.status(400).json({ success: false, error: 'listingId is required' });
      return;
    }
    const existing = db.getListing(listingId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Listing not found.' });
      return;
    }
    if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
      res.status(403).json({ success: false, error: 'You can only repost your own products.' });
      return;
    }
    const ownerId = String(existing.sellerId || actor.id);
    const subSummary = db.computeUserSubscriptionSummary(ownerId);
    if (!subSummary.isActive || !subSummary.subscription) {
      res.status(403).json({
        success: false,
        code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
        error: 'An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required to repost free.',
      });
      return;
    }
    const alreadyActiveSlot = subSummary.activeListingIds.includes(existing.id);
    if (!alreadyActiveSlot && subSummary.availableSlots <= 0) {
      res.status(403).json({
        success: false,
        code: 'LISTING_LIMIT_REACHED',
        error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}) for ${subSummary.subscription.packageName}. Delete or replace an existing product first.`,
      });
      return;
    }
    const activeSub = subSummary.subscription;
    const priv = subSummary.privileges || {};
    const updated = db.updateListing(existing.id, {
      status: 'active',
      packageId: activeSub.packageId as any,
      subscriptionId: activeSub.id,
      subscriptionPackageId: activeSub.packageId,
      coveredBySubscription: true,
      feePaidUgx: 0,
      isFreeListing: false,
      paymentProvider: 'package_subscription',
      isPromoted: Boolean(priv.priorityPlacement ?? true),
      isFeatured: Boolean(priv.featuredBadge),
      expiresAt: activeSub.expiresAt,
      rejectionReason: undefined,
    });
    db.recordSubscriptionActivity(ownerId, 'reposts', activeSub.id);
    publicApiCache.clear();
    if (updated) await pushListingToFirestore(updated).catch(() => {});
    const summary = db.computeUserSubscriptionSummary(ownerId);
    res.json({ success: true, listing: updated, summary });
  });

  app.post('/api/subscriptions/replace', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    const targetListingId = String(req.body?.targetListingId || req.body?.replaceListingId || '').trim();
    const rawNew = req.body?.newListing || req.body?.listing || req.body || {};
    if (!targetListingId) {
      res.status(400).json({ success: false, error: 'targetListingId is required' });
      return;
    }
    const existing = db.getListing(targetListingId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Target listing to replace was not found.' });
      return;
    }
    if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
      res.status(403).json({ success: false, error: 'You can only replace your own products.' });
      return;
    }
    const ownerId = String(existing.sellerId || actor.id);
    const subSummary = db.computeUserSubscriptionSummary(ownerId);
    if (!subSummary.isActive || !subSummary.subscription) {
      res.status(403).json({
        success: false,
        code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
        error: 'An active subscription package is required to replace products.',
      });
      return;
    }
    const cleanTitle = sanitizeServerText(rawNew.title, 180);
    const cleanDesc = sanitizeServerText(rawNew.description, 5000);
    const cleanDistrict = sanitizeServerText(rawNew.district, 100);
    const cleanTown = sanitizeServerText(rawNew.town, 120);
    const parsedPrice = Number(rawNew.price);
    if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
      res.status(400).json({ success: false, error: 'Valid replacement product title, price, and district are required.' });
      return;
    }
    if (containsDangerousServerMarkup(cleanTitle) || containsDangerousServerMarkup(cleanDesc) || containsDangerousServerMarkup(cleanDistrict)) {
      res.status(400).json({ success: false, error: 'Invalid characters detected.' });
      return;
    }
    let nextImages = Array.isArray(rawNew.images) && rawNew.images.length > 0 ? rawNew.images.slice(0, 15) : existing.images;
    if (nextImages.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
      const up = await storeImagesCloudflareOrFallback(nextImages, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ success: false, error: up.error });
        return;
      }
      nextImages = up.urls;
    }
    const activeSub = subSummary.subscription;
    const priv = subSummary.privileges || {};
    const cat = db.getCategory(String(rawNew.categoryId || existing.categoryId));

    await deleteListingImagesAndRecord(existing);
    db.deleteListing(existing.id, actor);
    void deleteListingFromD1(existing.id).catch(() => false);

    const replacement = db.createListing({
      sellerId: ownerId,
      sellerName: sanitizeServerText(rawNew.sellerName || existing.sellerName || actor.name, 120),
      sellerPhone: sanitizeServerText(rawNew.sellerPhone || existing.sellerPhone || actor.phone, 40),
      sellerWhatsapp: sanitizeServerText(rawNew.sellerWhatsapp || existing.sellerWhatsapp || '', 40),
      sellerVerified: actor.isVerified || existing.sellerVerified || false,
      categoryId: String(rawNew.categoryId || existing.categoryId),
      categoryName: sanitizeServerText(cat?.name || rawNew.categoryName || existing.categoryName || 'General', 80),
      subcategory: sanitizeServerText(rawNew.subcategory || existing.subcategory || 'General', 80),
      title: cleanTitle,
      description: cleanDesc,
      price: parsedPrice,
      priceType: rawNew.priceType || 'fixed',
      condition: rawNew.condition || 'used_good',
      district: cleanDistrict,
      town: cleanTown,
      images: nextImages,
      attributes: sanitizeServerAttributes(rawNew.attributes),
      status: 'active',
      packageId: activeSub.packageId as any,
      feePaidUgx: 0,
      isFreeListing: false,
      coveredBySubscription: true,
      subscriptionId: activeSub.id,
      subscriptionPackageId: activeSub.packageId,
      paymentProvider: 'package_subscription',
      isPromoted: Boolean(priv.priorityPlacement ?? true),
      isFeatured: Boolean(priv.featuredBadge),
    });
    db.updateListing(replacement.id, { expiresAt: activeSub.expiresAt });
    replacement.expiresAt = activeSub.expiresAt;
    db.recordSubscriptionActivity(ownerId, 'replaces', activeSub.id);
    publicApiCache.clear();
    await pushListingToFirestore(replacement).catch(() => {});
    const summary = db.computeUserSubscriptionSummary(ownerId);
    res.json({ success: true, replacedId: existing.id, listing: replacement, summary });
  });

  app.get('/api/admin/subscriptions', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: 'Admin permission required' });
      return;
    }
    const overview = db.getAdminSubscriptionOverview();
    res.json({ success: true, configured: true, overview });
  });

  app.post('/api/admin/subscriptions/manage', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: 'Admin permission required' });
      return;
    }
    const result = db.adminManageSubscription({
      actionType: String(req.body?.actionType || '').trim() as any,
      subscriptionId: String(req.body?.subscriptionId || '').trim(),
      userId: String(req.body?.userId || '').trim(),
      packageId: req.body?.packageId ? String(req.body.packageId).trim() : undefined,
      extendDays: req.body?.extendDays ? Number(req.body.extendDays) : undefined,
      listingLimit: req.body?.listingLimit ? Number(req.body.listingLimit) : undefined,
      status: req.body?.status,
      note: req.body?.note ? sanitizeServerText(req.body.note, 200) : undefined,
      actor,
    });
    if (!result.ok) {
      res.status(400).json({ success: false, error: result.error });
      return;
    }
    publicApiCache.clear();
    res.json({ success: true, subscription: result.subscription });
  });

  // --- Admin Analytics & Audit Logs ---
  app.get('/api/admin/stats', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin only' });
      return;
    }
    res.json(db.getAdminStats());
  });

  app.get('/api/admin/audit-logs', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin only' });
      return;
    }
    const ucfg = getUsersD1Config();
    if (!ucfg.configured) {
      if (ACCOUNT_WORKER_BASE.startsWith('https://') && typeof req.headers.authorization === 'string' && req.headers.authorization.trim()) {
        try {
          const upstream = await fetch(`${ACCOUNT_WORKER_BASE}/api/d1?action=audit-logs`, {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              Authorization: req.headers.authorization.trim(),
            },
            signal: AbortSignal.timeout(7000),
          });
          if (upstream.ok) {
            const data: any = await upstream.json().catch(() => null);
            if (Array.isArray(data?.auditLogs)) {
              const map = new Map<string, any>();
              for (const l of db.getAuditLogs()) map.set(l.id, l);
              for (const l of data.auditLogs) if (l?.id) map.set(l.id, l);
              res.json(Array.from(map.values()));
              return;
            }
          }
        } catch {}
      }
      res.json(db.getAuditLogs());
      return;
    }
    const d1Logs = await getAuditLogsFromD1().catch(() => []);
    const map = new Map<string, any>();
    for (const l of db.getAuditLogs()) map.set(l.id, l);
    for (const l of d1Logs) if (l?.id) map.set(l.id, l);
    res.json(Array.from(map.values()));
  });

  app.get('/api/admin/worker-code', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || !isAdminToken(auth)) {
      res.status(403).json({ success: false, error: 'Verified administrator token required.' });
      return;
    }
    const target = String(req.query.target || 'account').trim().toLowerCase();
    const allowedTargets: Record<string, { relPath: string; filename: string }> = {
      account: { relPath: 'cloudflare/account-worker.js', filename: 'account-worker.js' },
      public: { relPath: 'cloudflare/worker.js', filename: 'worker.js' },
    };
    const spec = allowedTargets[target];
    if (!spec) {
      res.status(400).json({ success: false, error: 'Target must be "account" or "public".' });
      return;
    }
    const absPath = path.resolve(process.cwd(), spec.relPath);
    if (!fs.existsSync(absPath)) {
      res.status(404).json({ success: false, error: `Bundle file ${spec.filename} is not built yet.` });
      return;
    }
    const code = fs.readFileSync(absPath, 'utf-8');
    if (String(req.query.download || '') === '1') {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${spec.filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(code);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      filename: spec.filename,
      sizeBytes: Buffer.byteLength(code, 'utf-8'),
      code,
    });
  });

  // Flush accumulated in-memory listing/banner metrics cleanly in one batch
  async function flushBufferedMetricsToStoreAndD1(): Promise<number> {
    if (bufferedListingMetrics.size === 0) return 0;
    const snapshot: Record<string, Record<string, number>> = {};
    for (const [id, rec] of bufferedListingMetrics.entries()) {
      snapshot[id] = { ...rec };
    }
    bufferedListingMetrics.clear();

    const updatedAds = db.applyBufferedListingMetrics(snapshot);
    if (updatedAds.length > 0 && getD1Config().configured) {
      for (const ad of updatedAds) {
        await syncListingToD1(ad).catch(() => false);
      }
    }
    return updatedAds.length;
  }

  // --- Single-Flight Cloudflare Pull <-> Persistent Backend Cache Engine ---
  async function syncFirebaseAndBackend(force = false): Promise<{ pulled: number; pushed: number; error?: string }> {
    if (inFlightCloudflarePull) {
      return inFlightCloudflarePull;
    }
    const now = Date.now();
    if (!force && hasSyncedCloudflareOnce && now - lastCloudflarePullAt < CLOUDFLARE_CACHE_TTL_MS) {
      return { pulled: 0, pushed: 0 };
    }

    inFlightCloudflarePull = (async () => {
      let pulled = 0;
      const pushed = 0;
      try {
        await flushBufferedMetricsToStoreAndD1().catch(() => 0);

        let authoritativeListingIds: Set<string> | null = null;
        if (getD1Config().configured) {
          const [d1Settings, d1Cats, d1Listings, d1Wanted, d1Reports, d1Users] = await Promise.all([
            getSettingsFromD1().catch(() => null),
            getCategoriesFromD1().catch(() => []),
            getListingsFromD1().catch(() => []),
            getWantedRequestsFromD1().catch(() => []),
            getReportsFromD1().catch(() => []),
            getAllUsersFromD1().catch(() => []),
          ]);
          if (d1Settings && db.upsertSettingsFromSync(d1Settings as any)) pulled++;
          for (const c of d1Cats) if (db.upsertCategoryFromSync(c)) pulled++;
          if (d1Listings.length > 0) {
            authoritativeListingIds = new Set(d1Listings.map((a) => a.id));
          }
          for (const ad of d1Listings) if (db.upsertListingFromSync(ad)) pulled++;
          for (const w of d1Wanted) if (db.upsertWantedRequestFromSync(w)) pulled++;
          for (const r of d1Reports) if (db.upsertReportFromSync(r)) pulled++;
          for (const u of d1Users) db.upsertUserRecord(u as User);
        } else {
          const publicWorkerBase = (process.env.VITE_MEDIA_ORIGIN || 'https://www.kumpimarketuganda.com').trim().replace(/\/+$/, '');
          const fetchPublicJson = async (action: string) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 6500);
            try {
              const r = await fetch(`${publicWorkerBase}/api/d1?action=${encodeURIComponent(action)}&fresh=1`, {
                headers: { Accept: 'application/json' },
                signal: controller.signal,
              });
              if (!r.ok) return null;
              return await r.json().catch(() => null);
            } catch {
              return null;
            } finally {
              clearTimeout(timer);
            }
          };
          const [pubSettings, pubCats, pubListings, pubWanted] = await Promise.all([
            fetchPublicJson('settings'),
            fetchPublicJson('categories'),
            fetchPublicJson('listings'),
            fetchPublicJson('wanted'),
          ]);
          if (pubSettings?.settings && db.upsertSettingsFromSync(pubSettings.settings)) pulled++;
          if (Array.isArray(pubCats?.categories)) {
            for (const c of pubCats.categories) if (db.upsertCategoryFromSync(c)) pulled++;
          }
          if (pubListings?.success && Array.isArray(pubListings?.listings)) {
            authoritativeListingIds = new Set(pubListings.listings.map((a: Advertisement) => a.id));
            for (const ad of pubListings.listings) if (db.upsertListingFromSync(ad)) pulled++;
          }
          if (Array.isArray(pubWanted?.wantedRequests)) {
            for (const w of pubWanted.wantedRequests) if (db.upsertWantedRequestFromSync(w)) pulled++;
          }
        }

        // Prune stale listings removed from D1 whose images are not stored locally on disk
        if (authoritativeListingIds && authoritativeListingIds.size > 0) {
          for (const existing of db.getAllListingsRaw()) {
            if (!existing?.id || authoritativeListingIds.has(existing.id)) continue;
            const hasLocalFile = Array.isArray(existing.images) && existing.images.some((u) => {
              if (typeof u !== 'string') return false;
              if (u.startsWith('/uploads/')) {
                const p = path.resolve(UPLOADS_DIR, path.basename(u));
                return p.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(p);
              }
              return false;
            });
            if (!hasLocalFile) {
              db.removeListingFromSync(existing.id);
            }
          }
        }

        hasSyncedCloudflareOnce = true;
        lastCloudflarePullAt = Date.now();
        if (pulled > 0 || force) {
          publicApiCache.clear();
        }
        syncStats.lastSyncedAt = new Date().toISOString();
        syncStats.lastPulledCount = pulled;
        syncStats.lastPushedCount = pushed;
        syncStats.lastError = null;
        return { pulled, pushed };
      } catch (err: any) {
        syncStats.lastError = err?.message || 'Sync failed';
        return { pulled, pushed, error: syncStats.lastError || undefined };
      } finally {
        inFlightCloudflarePull = null;
      }
    })();

    return inFlightCloudflarePull;
  }

  ensureCloudflareCachedFn = syncFirebaseAndBackend;

  app.get('/api/cache/status', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    res.json({
      success: true,
      hasSyncedCloudflareOnce,
      lastCloudflarePullAt: lastCloudflarePullAt ? new Date(lastCloudflarePullAt).toISOString() : null,
      cacheTtlMs: CLOUDFLARE_CACHE_TTL_MS,
      ramCacheEntries: publicApiCache.size,
      bufferedMetricListings: bufferedListingMetrics.size,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        boostedListings: getQualifiedBoostedListingsFromStore().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
      }
    });
  });

  app.post('/api/cache/refresh', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    publicApiCache.clear();
    const result = await syncFirebaseAndBackend(true);
    res.json({
      success: !result.error,
      ...result,
      refreshedAt: new Date().toISOString(),
      boostedCount: getQualifiedBoostedListingsFromStore().length,
      listingsCount: db.getAllListingsRaw().length,
    });
  });

  app.get('/api/sync/status', (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    res.json({
      ...syncStats,
      hasSyncedCloudflareOnce,
      cacheTtlMs: CLOUDFLARE_CACHE_TTL_MS,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
        reports: db.getReports().length
      }
    });
  });

  app.post('/api/sync/firebase', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!isAdminToken(auth)) {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    const result = await syncFirebaseAndBackend();
    res.json({
      success: !result.error,
      ...result,
      ...syncStats,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
        reports: db.getReports().length
      }
    });
  });

  // Client -> Backend & Cloudflare D1 record sync
  app.post(['/api/sync/push-item', '/api/listings/sync'], async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const body = req.body || {};
    const type = body.type || 'listing';
    const data = body.data || (body.id ? body : null);

    if (!data) {
      res.status(400).json({ error: 'Sync payload data is required' });
      return;
    }

    let stored = false;
    let pushedToD1 = false;

    if (type === 'listing') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostAds === false)) {
        res.status(403).json({ error: 'Your account is restricted from posting or editing advertisements.' });
        return;
      }
      const cleanListing = { ...(data as Advertisement) };
      if (cleanListing.id) {
        const existingListing = db.getListing(String(cleanListing.id)) || (getD1Config().configured ? await getListingByIdFromD1(String(cleanListing.id)) : null);
        if (existingListing && !callerIsAdmin && existingListing.sellerId !== actor.id && existingListing.sellerId !== auth.uid) {
          res.status(403).json({ error: 'Access denied to modify another seller listing' });
          return;
        }
      }
      if (!callerIsAdmin) {
        const liveSettings = db.getSettings();
        const pkgMap = normalizePackagesMap(liveSettings.packages, liveSettings);
        const pkgId = String(cleanListing.packageId || 'standard') === 'business' ? 'business_pro' : String(cleanListing.packageId || 'standard');
        const chosenPkg = pkgMap[pkgId];
        if (!chosenPkg || chosenPkg.isActive === false || (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business')) {
          res.status(403).json({ error: 'Selected package is not available for your account.' });
          return;
        }
        const wantsFree = cleanListing.isFreeListing === true || cleanListing.paymentProvider === 'free_posting' || Number(cleanListing.feePaidUgx || 0) === 0;
        const boostDays = Math.max(1, Number(liveSettings.boostBannerDurationDays || 14));
        const isFreeBoost = Boolean((liveSettings as any).freeBoostEnabled);
        const boostAddon = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg.boostPriceUgx ?? (liveSettings as any).boostPriceUgx ?? 5000));
        const featAddon = liveSettings.freePostingEnabled ? 0 : Math.max(0, Number(chosenPkg.featuredPriceUgx ?? 10000));
        const wantsBoost = Boolean(cleanListing.isBoosted);
        const wantsFeat = Boolean(cleanListing.isFeatured);
        if (wantsFree && (!wantsBoost || boostAddon === 0)) {
          if (!liveSettings.freePostingEnabled) {
            res.status(402).json({ error: 'Free posting is currently disabled by administrator.' });
            return;
          }
          cleanListing.feePaidUgx = 0;
          cleanListing.isFreeListing = true;
          cleanListing.isBoosted = wantsBoost;
          cleanListing.isBannerActive = wantsBoost;
          if (wantsBoost) {
            cleanListing.boostedAt = cleanListing.boostedAt || new Date().toISOString();
            cleanListing.boostDurationDays = boostDays;
            cleanListing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
          }
        } else {
          if (wantsFree && !liveSettings.freePostingEnabled) {
            res.status(402).json({ error: 'Free posting is currently disabled by administrator.' });
            return;
          }
          const baseFee = liveSettings.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg.feeUgx || liveSettings.standardListingFeeUgx || 5000));
          const reqFee = baseFee + (wantsBoost ? boostAddon : 0) + (wantsFeat && actor.accountType === 'business' ? featAddon : 0);
          const payCheck = await verifyJjumaUpstreamExpress([
            String((cleanListing as any).jjumaTransactionId || ''),
            String((cleanListing as any).jjumaReference || ''),
          ], reqFee, actor.id, cleanListing.id);
          if (!payCheck.verified) {
            res.status(payCheck.replayed ? 409 : 402).json({ error: payCheck.error || 'Verified payment required.' });
            return;
          }
          cleanListing.feePaidUgx = payCheck.amountUgx;
          cleanListing.isBoosted = wantsBoost && payCheck.amountUgx >= baseFee + boostAddon;
          cleanListing.isBannerActive = cleanListing.isBoosted;
          if (cleanListing.isBoosted) {
            cleanListing.boostedAt = cleanListing.boostedAt || new Date().toISOString();
            cleanListing.boostDurationDays = boostDays;
            cleanListing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
          }
        }
        cleanListing.sellerId = actor.id;
        cleanListing.sellerVerified = Boolean(actor.isVerified);
      }
      if (Array.isArray(cleanListing.images)) {
        const up = await storeImagesCloudflareOrFallback(cleanListing.images, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ error: up.error });
          return;
        }
        cleanListing.images = up.urls;
      }
      stored = db.upsertListingFromSync(cleanListing);
      pushedToD1 = await syncListingToD1(cleanListing);
    } else if (type === 'category' && callerIsAdmin) {
      stored = db.upsertCategoryFromSync(data);
      pushedToD1 = await syncCategoryToD1(data);
    } else if (type === 'wanted_request') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostWanted === false)) {
        res.status(403).json({ error: 'Account cannot post wanted requests right now.' });
        return;
      }
      if (data.id) {
        const existingWanted = db.getAllWantedRequestsRaw().find((x) => x.id === String(data.id));
        if (existingWanted && !callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
          res.status(403).json({ error: 'Access denied to modify another buyer wanted request' });
          return;
        }
      }
      const w = callerIsAdmin ? data : { ...data, buyerId: actor.id };
      stored = db.upsertWantedRequestFromSync(w);
      pushedToD1 = await syncWantedToD1(w);
    } else if (type === 'report') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ error: 'Suspended or banned accounts cannot submit reports.' });
        return;
      }
      if (data.id) {
        const existingReport = db.getReports().find((x) => x.id === String(data.id));
        if (existingReport && !callerIsAdmin && existingReport.reporterId !== actor.id && existingReport.reporterId !== auth.uid) {
          res.status(403).json({ error: 'Access denied to modify another user report' });
          return;
        }
      }
      const r = { ...data, reporterId: actor.id };
      stored = db.upsertReportFromSync(r);
      pushedToD1 = await syncReportToD1(r);
    } else if (type === 'settings' && callerIsAdmin) {
      stored = db.upsertSettingsFromSync(data);
      pushedToD1 = await syncSettingsToD1(data);
    } else if (type === 'user' && (callerIsAdmin || data.id === actor.id || data.id === auth.uid)) {
      const existing = db.getUser(String(data.id));
      if (!callerIsAdmin && (existing?.accountStatus === 'suspended' || existing?.accountStatus === 'banned')) {
        res.status(403).json({ error: 'Suspended or banned accounts cannot modify profile settings.' });
        return;
      }
      const nextName = sanitizeServerText(data.name, 120);
      const nextOwnerName = sanitizeServerText(data.ownerFullName, 120);
      const nextBusinessName = sanitizeServerText(data.businessName, 150);
      const nextLocationDetails = sanitizeServerText(data.locationDetails, 200);
      if (
        containsDangerousServerMarkup(nextName) ||
        containsDangerousServerMarkup(nextOwnerName) ||
        containsDangerousServerMarkup(nextBusinessName) ||
        containsDangerousServerMarkup(nextLocationDetails)
      ) {
        res.status(400).json({ error: 'Invalid characters or markup detected in profile fields.' });
        return;
      }
      const rawAv = typeof data.avatarUrl === 'string' ? data.avatarUrl.trim() : '';
      const safeAv = rawAv && isSafeServerMediaUrl(rawAv) ? rawAv : (existing?.avatarUrl || '');
      const safeUser = callerIsAdmin
        ? data
        : {
            ...(existing || {}),
            id: existing?.id || auth.uid,
            email: existing?.email || auth.email || '',
            name: nextName || existing?.name || '',
            ownerFullName: nextOwnerName || existing?.ownerFullName || '',
            phone: sanitizeServerText(data.phone, 50) || existing?.phone || '',
            whatsapp: sanitizeServerText(data.whatsapp, 50) || existing?.whatsapp || '',
            region: sanitizeServerText(data.region, 80) || existing?.region || '',
            district: sanitizeServerText(data.district, 100) || existing?.district || '',
            locationDetails: nextLocationDetails || existing?.locationDetails || '',
            businessName: existing?.accountType === 'business' ? (nextBusinessName || existing?.businessName || '') : '',
            avatarUrl: safeAv,
            role: existing?.role || 'seller',
            accountType: existing?.accountType || 'regular',
            isVerified: existing ? Boolean(existing.isVerified) : false,
            accountStatus: existing?.accountStatus || 'active',
            permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
          };
      db.upsertUserRecord(safeUser);
      pushedToD1 = await syncUserToD1(safeUser);
      stored = true;
    } else if (type === 'conversation') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canMessage === false)) {
        res.status(403).json({ error: 'Messaging is currently disabled for your account.' });
        return;
      }
      const convId = String(data.id || '').trim();
      const existingConv = convId ? db.getConversation(convId) : undefined;
      if (existingConv) {
        const isExistingParticipant =
          callerIsAdmin ||
          existingConv.buyerId === actor.id ||
          existingConv.sellerId === actor.id ||
          existingConv.buyerId === auth.uid ||
          existingConv.sellerId === auth.uid;
        if (!isExistingParticipant) {
          res.status(403).json({ error: 'Access denied to this conversation' });
          return;
        }
      } else if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
        res.status(403).json({ error: 'Access denied to this conversation' });
        return;
      }
      const safeConv = existingConv && !callerIsAdmin
        ? { ...data, buyerId: existingConv.buyerId, sellerId: existingConv.sellerId, listingId: existingConv.listingId }
        : data;
      pushedToD1 = await syncConversationToD1(safeConv);
      stored = true;
    }

    syncStats.lastSyncedAt = new Date().toISOString();
    res.json({ success: true, storedInBackend: stored, syncedToD1: pushedToD1 });
  });

  async function resolveServerAdminHmacSecret(): Promise<string> {
    const envSecret = String(process.env.ADMIN_PANEL_TOKEN_SECRET || '').trim();
    if (envSecret.length >= 16) return envSecret;
    const d1Secret = await getOrCreateAdminHmacSecretFromD1().catch(() => null);
    if (d1Secret && d1Secret.length >= 32) return d1Secret;
    return db.getOrCreateAdminPanelHmacSecret();
  }

  async function loadServerAdminPasscodes(): Promise<AdminPasscodeRecord[]> {
    const d1List = await getAdminPasscodesFromD1().catch(() => null);
    if (Array.isArray(d1List)) return d1List;
    return db.getAdminPasscodesRaw();
  }

  function toSafeAdminPasscodeList(records: AdminPasscodeRecord[]) {
    return records.map(({ passcodeHash: _h, salt: _s, ...safe }) => safe);
  }

  // --- Cloudflare D1 SQLite Primary Storage, Sync & Export Endpoints ---
  app.get('/api/d1', async (req: Request, res: Response) => {
    const action = String(req.query.action || '').toLowerCase();
    const cfg = getD1Config();
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);

    const forceFresh = callerIsAdmin && String(req.query.fresh || '') === '1';
    if (forceFresh && ensureCloudflareCachedFn) {
      await syncFirebaseAndBackend(true).catch(() => {});
    }

    if (action === 'boosted-banner') {
      await sendFastPublicJson(req, res, 'd1:boosted-banner', () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        listings: getQualifiedBoostedListingsFromStore(),
      }));
      return;
    }

    if (action === 'listings') {
      const statusFilter = String(req.query.status || '').trim().toLowerCase();
      const categoryFilter = String(req.query.categoryId || '').trim();
      const sellerFilter = String(req.query.sellerId || '').trim();
      const requiresAuthScope = Boolean(sellerFilter) || (Boolean(statusFilter) && statusFilter !== 'active');
      if (requiresAuthScope) {
        if (!auth) {
          res.status(401).json({ success: false, error: 'Authentication required' });
          return;
        }
        if (sellerFilter && !callerIsAdmin && sellerFilter !== actor.id && sellerFilter !== auth.uid) {
          res.status(403).json({ success: false, error: 'Access denied to another seller dashboard' });
          return;
        }
        if (!sellerFilter && statusFilter && statusFilter !== 'active' && !callerIsAdmin) {
          res.status(403).json({ success: false, error: 'Admin permission required' });
          return;
        }
      }

      const computeD1Listings = () => {
        const rawListings = db.getAllListingsRaw();
        const listings = rawListings.filter((ad: any) => {
          if (!sellerFilter && !callerIsAdmin) {
            if (String(ad.status || '').toLowerCase() !== 'active') return false;
            const u = ad.sellerId ? db.getUser(ad.sellerId) : undefined;
            if (ad.sellerSuspended === true || u?.accountStatus === 'suspended' || u?.accountStatus === 'banned') return false;
          } else {
            if (statusFilter && statusFilter !== 'all' && String(ad.status || '').toLowerCase() !== statusFilter) return false;
          }
          if (categoryFilter && String(ad.categoryId || '') !== categoryFilter) return false;
          if (sellerFilter && String(ad.sellerId || '') !== sellerFilter) return false;
          return true;
        });
        return { success: true, configured: cfg.configured, cached: true, listings };
      };

      if (!sellerFilter && !callerIsAdmin && (!statusFilter || statusFilter === 'active')) {
        await sendFastPublicJson(req, res, `d1:listings:${categoryFilter || 'all'}`, computeD1Listings);
        return;
      }
      res.json(computeD1Listings());
      return;
    }

    if (action === 'listing') {
      const id = String(req.query.id || '').trim();
      const listing = await resolveListingFromStoreOrRemote(id);
      if (listing && (listing.status !== 'active' || isListingSellerRestricted(listing))) {
        if (!auth || (!callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth.uid)) {
          res.status(404).json({ success: false, error: 'Listing not publicly available' });
          return;
        }
      }
      res.status(listing ? 200 : 404).json({ success: Boolean(listing), configured: cfg.configured, listing });
      return;
    }

    if (action === 'categories') {
      await sendFastPublicJson(req, res, 'd1:categories', () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        categories: db.getCategories(),
      }));
      return;
    }

    if (action === 'settings') {
      await sendFastPublicJson(req, res, 'd1:settings', () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        settings: getNormalizedSettingsPayload(db.getSettings()),
      }));
      return;
    }

    if (action === 'packages') {
      const computePackages = () => {
        const settings = db.getSettings();
        const packages = normalizePackagesMap(settings?.packages, settings);
        const isBusiness = actor.accountType === 'business' || callerIsAdmin;
        const eligiblePackages = Object.values(packages).filter((p: any) => {
          if (p.isActive === false) return false;
          if (p.isRenewal || p.id === 'renew') return false;
          if (p.allowedAccountTypes === 'business' && !isBusiness && !isEligibleSubscriptionPackage(p.id, p)) return false;
          return true;
        });
        return { success: true, configured: cfg.configured, cached: true, packages, eligiblePackages };
      };
      if (!callerIsAdmin && actor.accountType !== 'business') {
        await sendFastPublicJson(req, res, 'd1:packages:public', computePackages);
        return;
      }
      res.json(computePackages());
      return;
    }

    if (action === 'user-subscription') {
      const authJwkUnavailable = Boolean((req as any).firebaseAuthJwkUnavailable);
      if (authJwkUnavailable) {
        res.status(503).json({
          success: false,
          configured: cfg.configured,
          code: 'TOKEN_VERIFICATION_UNAVAILABLE',
          error: 'Authentication verification service is temporarily unavailable. Please retry.',
        });
        return;
      }
      if (!auth || actor.id === 'usr_guest') {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const reqUid = String(req.query.userId || '').trim();
      if (reqUid && !callerIsAdmin && reqUid !== actor.id && reqUid !== auth.uid) {
        res.status(403).json({ success: false, error: 'Access denied to another user subscription.' });
        return;
      }
      const targetIds = resolveSubscriptionLookupIds(auth, actor, reqUid, callerIsAdmin);
      const summary = db.computeUserSubscriptionSummary(targetIds);
      res.setHeader('Cache-Control', 'private, no-store, no-cache, max-age=0, must-revalidate');
      res.json({ success: true, configured: cfg.configured, summary });
      return;
    }

    if (action === 'admin-subscriptions') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const overview = db.getAdminSubscriptionOverview();
      res.json({ success: true, configured: cfg.configured, overview });
      return;
    }

    if (action === 'ambassador-dashboard') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const reqUid = String(req.query.userId || '').trim();
      const targetUserId = callerIsAdmin && reqUid ? reqUid : actor.id;
      if (actor.id === targetUserId && actor.referredBy) {
        db.ensureAmbassadorReferral(actor);
      }
      await autoSyncActiveExpressJjumaWithdrawals(targetUserId, 3);
      const data = db.getAmbassadorDashboard(targetUserId);
      res.json({
        success: true,
        configured: cfg.configured,
        ...data,
      });
      return;
    }

    if (action === 'ambassador-payout-quote') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const netParam = toExpressJjumaNetwork(req.query.network);
      const amtParam = Math.floor(Number(req.query.amountUgx || 0));
      const phoneParam = normalizeExpressUgPhone(req.query.phone || actor.phone || '');
      const networksRes = await fetchExpressJjumaMobileNetworks();
      let quoteRes: any = null;
      if (amtParam > 0 && phoneParam.replace(/\D/g, '').length >= 9) {
        quoteRes = await fetchExpressJjumaPayoutQuote({
          amount: amtParam,
          network: netParam,
          phone: phoneParam,
          name: actor.name || auth.name || 'Kumpi Ambassador',
        });
      }
      res.json({
        success: true,
        configured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        supportedNetworks: networksRes.ok ? networksRes.networks : ['MTN', 'AIRTEL'],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : undefined,
      });
      return;
    }

    if (action === 'admin-ambassador-overview') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required' });
        return;
      }
      await autoSyncActiveExpressJjumaWithdrawals(undefined, 5);
      const overview = db.getAdminAmbassadorOverview();
      res.json({
        success: true,
        configured: cfg.configured,
        jjumaWithdrawalConfigured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        overview,
      });
      return;
    }

    if (action === 'wanted') {
      await sendFastPublicJson(req, res, 'd1:wanted', () => ({
        success: true,
        configured: cfg.configured,
        cached: true,
        wantedRequests: db.getAllWantedRequestsRaw(),
      }));
      return;
    }

    if (action === 'user') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const reqId = String(req.query.id || '').trim();
      const reqEmail = String(req.query.email || '').trim().toLowerCase();
      if (!callerIsAdmin) {
        if (reqId && reqId !== auth.uid && actor.id !== reqId) {
          res.status(403).json({ success: false, error: 'Access denied to another user profile.' });
          return;
        }
        if (reqEmail && auth.email && reqEmail !== auth.email.toLowerCase()) {
          res.status(403).json({ success: false, error: 'Access denied to another user profile.' });
          return;
        }
      }
      const lookupId = callerIsAdmin ? reqId || auth.uid : reqId || auth.uid;
      const lookupEmail = callerIsAdmin ? reqEmail || undefined : auth.email;
      let user: any = cfg.configured ? await getUserFromD1({ id: lookupId, email: lookupEmail }) : null;
      if (!user) {
        user =
          (lookupId ? db.getUser(lookupId) : undefined) ||
          (lookupEmail ? db.getUserByEmail(lookupEmail) : undefined) ||
          null;
      }
      user = sanitizeUserForResponse(user);
      if (user && user.email?.toLowerCase() === ADMIN_EMAIL) {
        user.role = 'admin';
      }
      res.status(user ? 200 : 404).json({ success: Boolean(user), configured: cfg.configured, user });
      return;
    }

    if (action === 'users') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const d1Users = cfg.configured ? await getAllUsersFromD1() : [];
      const merged = new Map<string, any>();
      for (const u of db.getUsers()) merged.set(u.id, sanitizeUserForResponse(u));
      for (const u of d1Users) merged.set(u.id, sanitizeUserForResponse(u));
      res.json({ success: true, configured: cfg.configured, users: Array.from(merged.values()) });
      return;
    }

    if (action === 'payments') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const local = callerIsAdmin ? db.getPayments() : db.getPayments({ sellerId: actor.id });
      const d1List = cfg.configured ? await getPaymentsFromD1(callerIsAdmin ? undefined : actor.id) : [];
      const map = new Map<string, any>();
      for (const p of local) map.set(p.id, p);
      for (const p of d1List) map.set(p.id, p);
      res.json({ success: true, configured: cfg.configured, payments: Array.from(map.values()) });
      return;
    }

    if (action === 'reports') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const reports = cfg.configured ? await getReportsFromD1() : db.getReports();
      res.json({ success: true, configured: cfg.configured, reports });
      return;
    }

    if (action === 'audit-logs') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'audit-logs')) return;
      }
      const localLogs = db.getAuditLogs();
      const d1Logs = ucfg.configured ? await getAuditLogsFromD1().catch(() => []) : [];
      const map = new Map<string, any>();
      for (const l of localLogs) map.set(l.id, l);
      for (const l of d1Logs) map.set(l.id, l);
      res.json({ success: true, configured: ucfg.configured, auditLogs: Array.from(map.values()) });
      return;
    }

    if (action === 'admin-stats') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const stats = db.getAdminStats();
      res.json({ success: true, configured: cfg.configured, stats });
      return;
    }

    if (action === 'privacy-requests') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (req.query.all === '1' && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const targetUid = callerIsAdmin && req.query.all === '1' ? undefined : actor.id;
      const localList = db.getPrivacyRequests(targetUid);
      const d1List = cfg.configured ? await getPrivacyRequestsFromD1(targetUid).catch(() => []) : [];
      const map = new Map<string, any>();
      for (const r of localList) map.set(r.id, r);
      for (const r of d1List) map.set(r.id, r);
      res.json({ success: true, configured: cfg.configured, privacyRequests: Array.from(map.values()) });
      return;
    }

    if (action === 'export-my-data') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const targetUid = actor.id;
      const rawUserRec =
        db.getUser(targetUid) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null) || actor;
      const userRec = sanitizeUserForResponse(
        rawUserRec ? { ...rawUserRec, nationalIdNumber: maskServerNin((rawUserRec as any).nationalIdNumber) } : null
      );
      const myListings = db.getAllListingsRaw().filter((l) => l.sellerId === targetUid || l.sellerId === auth.uid);
      const myWanted = db.getAllWantedRequestsRaw().filter((w) => w.buyerId === targetUid || w.buyerId === auth.uid);
      const myPayments = db.getPayments({ sellerId: targetUid });
      const myConvs = db.getConversations(targetUid);
      const myPrivacy = db.getPrivacyRequests(targetUid);
      res.json({
        success: true,
        configured: cfg.configured,
        exportedAt: new Date().toISOString(),
        account: userRec,
        listings: myListings,
        wantedRequests: myWanted,
        payments: myPayments,
        conversations: myConvs,
        privacyRequests: myPrivacy,
      });
      return;
    }

    if (action === 'conversation') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const convId = String(req.query.id || req.query.conversationId || '').trim();
      if (!convId) {
        res.status(400).json({ success: false, error: 'conversation id is required' });
        return;
      }
      const d1Convs = cfg.configured ? await getConversationsFromD1(callerIsAdmin ? '' : actor.id) : [];
      const localConvs = callerIsAdmin ? db.getConversations('') : db.getConversations(actor.id);
      const found = d1Convs.find(c => c.id === convId) || localConvs.find(c => c.id === convId);
      if (!found) {
        res.status(404).json({ success: false, configured: cfg.configured, error: 'Conversation not found' });
        return;
      }
      const isParticipant =
        callerIsAdmin ||
        found.buyerId === actor.id ||
        found.buyerId === auth.uid ||
        found.sellerId === actor.id ||
        found.sellerId === auth.uid;
      if (!isParticipant) {
        res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
        return;
      }
      res.json({ success: true, configured: cfg.configured, conversation: found });
      return;
    }

    if (action === 'conversations') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const d1Convs = cfg.configured
        ? await getConversationsFromD1(callerIsAdmin && req.query.all === '1' ? '' : actor.id)
        : [];
      const localConvs = callerIsAdmin && req.query.all === '1'
        ? db.getConversations('')
        : db.getConversations(actor.id);
      const map = new Map<string, any>();
      for (const c of localConvs) map.set(c.id, c);
      for (const c of d1Convs) map.set(c.id, c);
      res.json({ success: true, configured: cfg.configured, conversations: Array.from(map.values()) });
      return;
    }

    if (action === 'admin-passcode-status') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcode-status')) return;
      }
      const envPasscode = String(process.env.ADMIN_PANEL_PASSCODE || '').trim();
      const envPasscodeConfigured = envPasscode.length > 0;
      const list = await loadServerAdminPasscodes();
      const activeCount = list.filter((p) => p.isActive).length;
      const hasPasscode = envPasscodeConfigured || list.length > 0;
      const hmacSecret = await resolveServerAdminHmacSecret();
      const unlocked = verifyAdminUnlockToken(req.headers['x-admin-passcode-token'], auth, hmacSecret);
      res.json({
        success: true,
        configured: true,
        hasPasscode,
        passcodeCount: list.length,
        activeCount,
        envPasscodeConfigured,
        unlocked,
      });
      return;
    }

    if (action === 'admin-passcodes') {
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcodes')) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers['x-admin-passcode-token'], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel passcode verification required.' });
        return;
      }
      const list = await loadServerAdminPasscodes();
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      res.json({
        success: true,
        configured: true,
        passcodes: toSafeAdminPasscodeList(list),
        envPasscodeConfigured,
      });
      return;
    }

    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers().map((u) => sanitizeUserForResponse(u) as User | null).filter((u): u is User => Boolean(u)),
      wantedRequests: db.getAllWantedRequestsRaw(),
      reports: db.getReports(),
    };
    if (action === 'export-sql') {
      if (!auth || !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const sql = exportSnapshotAsSqliteDump(snapshot);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="kumpi_market_d1.sql"');
      res.status(200).send(sql);
      return;
    }
    const tables = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    const ucfg = getUsersD1Config();
    res.json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
      usersDbConfigured: Boolean(ucfg.usersDbDedicated && ucfg.configured),
      usersDatabaseId: ucfg.usersDatabaseId || null,
      tables,
      localSnapshotCounts: {
        settings: 1,
        categories: snapshot.categories.length,
        listings: snapshot.listings.length,
        users: snapshot.users.length,
        wanted_requests: snapshot.wantedRequests.length,
        reports: snapshot.reports.length,
      },
    });
  });

  app.delete('/api/d1', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);
    const id = String(req.query.id || '').trim();
    const type = String(req.query.type || 'listing').toLowerCase();
    if (!id) {
      res.status(400).json({ success: false, error: 'id is required' });
      return;
    }
    let deleted = false;
    if (!callerIsAdmin && (type === 'listing' || type === 'wanted_request') && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
      res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot delete content.' });
      return;
    }
    if (type === 'listing') {
      const existing = db.getListing(id) || (await getListingByIdFromD1(id));
      if (existing && !callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only delete your own advertisements.' });
        return;
      }
      db.removeListingFromSync(id);
      if (existing?.sellerId) {
        db.recordSubscriptionActivity(String(existing.sellerId), 'deletes', existing.subscriptionId);
      }
      publicApiCache.clear();
      deleted = await deleteListingFromD1(id);
    } else if (type === 'category') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      db.removeCategoryFromSync(id);
      publicApiCache.clear();
      deleted = await deleteCategoryFromD1(id);
    } else if (type === 'wanted_request') {
      const existingW = db.getAllWantedRequestsRaw().find((w) => w.id === id);
      if (existingW && !callerIsAdmin && existingW.buyerId !== actor.id && existingW.buyerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only delete your own wanted request.' });
        return;
      }
      db.removeWantedRequestFromSync(id);
      publicApiCache.clear();
      deleted = await deleteWantedFromD1(id);
    }
    res.json({ success: true, deleted, configured: getD1Config().configured });
  });

  app.post('/api/d1', async (req: Request, res: Response) => {
    const body = req.body || {};
    const action = String(req.query.action || body.action || 'sync').toLowerCase();
    const cfg = getD1Config();
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = isAdminToken(auth);

    const callerIp =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.ip ||
      'unknown';

    if (action === 'increment-metric') {
      if (!checkServerRateLimit(`metric:${callerIp}`, 90, 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many requests. Please slow down.' });
        return;
      }
      const id = String(body.id || '').trim();
      const field = String(body.field || '') as any;
      if (!id || !ALLOWED_METRIC_FIELDS.has(field)) {
        res.status(400).json({ success: false, error: 'Valid id and metric field required' });
        return;
      }
      const delta = Math.max(0, Math.min(5, Number(body.delta || 1)));
      if (field === 'bannerViewCount' || field === 'impressionsCount' || field === 'viewsCount') {
        queueBufferedMetric(id, field, delta);
        res.json({ success: true, configured: cfg.configured, buffered: true, listing: db.getListing(id) || null });
        return;
      }
      const updated = (cfg.configured ? await incrementListingMetricInD1(id, field, delta) : null)
        || db.updateListing(id, {});
      if (updated) db.upsertListingFromSync(updated);
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }

    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
      return;
    }

    if (action === 'privacy-complaint') {
      if (!checkServerRateLimit(`priv:${auth.uid}:${callerIp}`, 5, 10 * 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many privacy requests submitted recently. Please wait.' });
        return;
      }
      const reqType = ['account_deletion', 'data_request', 'complaint', 'contact'].includes(String(body.type || ''))
        ? (String(body.type) as any)
        : 'complaint';
      const subject = sanitizeServerText(body.subject, 160);
      const message = sanitizeServerText(body.message, 2000);
      const contactEmail = sanitizeServerText(auth.email || body.email || actor.email || '', 150).toLowerCase();
      const contactName = sanitizeServerText(body.name || actor.name || auth.name || 'Member', 120) || 'Member';
      if (!subject || !message) {
        res.status(400).json({ success: false, error: 'Subject and message are required.' });
        return;
      }
      if (
        containsDangerousServerMarkup(subject) ||
        containsDangerousServerMarkup(message) ||
        containsDangerousServerMarkup(contactName)
      ) {
        res.status(400).json({ success: false, error: 'Invalid characters or markup detected in request.' });
        return;
      }
      if (contactEmail && !isAllowedGmailEmail(contactEmail)) {
        res.status(400).json({ success: false, error: GMAIL_ONLY_ERROR });
        return;
      }
      const rec = db.createPrivacyRequest({
        userId: actor.id,
        name: contactName,
        email: contactEmail,
        type: reqType,
        subject,
        message,
      });
      await syncPrivacyRequestToD1(rec).catch(() => false);
      res.status(201).json({ success: true, persisted: true, configured: cfg.configured, privacyRequest: rec });
      return;
    }

    if (action === 'register-profile') {
      if (!checkServerRateLimit(`reg:${auth.uid}:${callerIp}`, 15, 10 * 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many registration attempts. Please try again later.' });
        return;
      }
      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = sanitizeServerText(body.businessName, 150);
      const fullName = sanitizeServerText(body.name || body.ownerFullName || auth.name, 120);
      const ownerFullName = sanitizeServerText(body.ownerFullName || fullName, 120);
      const phone = sanitizeServerText(body.phone, 50);
      const whatsapp = sanitizeServerText(body.whatsapp, 50);
      const region = sanitizeServerText(body.region, 80);
      const district = sanitizeServerText(body.district, 100);
      const locationDetails = sanitizeServerText(body.locationDetails, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (
        containsDangerousServerMarkup(fullName) ||
        containsDangerousServerMarkup(ownerFullName) ||
        containsDangerousServerMarkup(businessName) ||
        containsDangerousServerMarkup(locationDetails)
      ) {
        res.status(400).json({ success: false, error: 'Invalid characters or markup detected in profile fields.' });
        return;
      }
      if (!email || !isAllowedGmailEmail(email)) {
        res.status(400).json({ success: false, error: GMAIL_ONLY_ERROR });
        return;
      }
      if (!fullName || fullName.length < 2) {
        res.status(400).json({ success: false, error: 'Full name is required.' });
        return;
      }
      if (phone.replace(/\D/g, '').length < 8) {
        res.status(400).json({ success: false, error: 'Valid phone number is required.' });
        return;
      }
      if (!region) {
        res.status(400).json({ success: false, error: 'Region is required.' });
        return;
      }
      if (!district) {
        res.status(400).json({ success: false, error: 'District is required.' });
        return;
      }

      const existingByUid = db.getUser(auth.uid) || (cfg.configured ? await getUserFromD1({ id: auth.uid }) : null);
      const existingByEmail = auth.emailVerified
        ? db.getUserByEmail(email) || (cfg.configured ? await getUserFromD1({ email }) : null)
        : null;
      if (existingByEmail && existingByUid && existingByEmail.id !== existingByUid.id) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_EMAIL',
          error: 'An account with this registered email already exists.',
        });
        return;
      }
      const existing: any = existingByUid || existingByEmail;
      if (existing && existing.onboardingCompleted && existing.phone && existing.district) {
        res.status(409).json({
          success: false,
          code: 'ALREADY_ONBOARDED',
          error: 'This account is already registered. Returning you to your existing account.',
          user: sanitizeUserForResponse(existing),
        });
        return;
      }

      let avatarUrl = rawAvatar;
      if (avatarUrl.startsWith('data:')) {
        const up = await storeImagesCloudflareOrFallback([avatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        avatarUrl = up.urls[0] || '';
      } else if (avatarUrl && !isSafeServerMediaUrl(avatarUrl)) {
        avatarUrl = '';
      }

      const now = new Date().toISOString();
      const adminFlag = Boolean(auth.emailVerified && email === ADMIN_EMAIL);
      const rawReferredBy = sanitizeServerText(body.referredBy || '', 128);
      let validatedReferredBy = existing?.referredBy ? String(existing.referredBy).trim() : '';
      if (!validatedReferredBy && rawReferredBy && rawReferredBy !== auth.uid && rawReferredBy !== existing?.id) {
        const refUser: any = db.getUser(rawReferredBy) || (cfg.configured ? await getUserFromD1({ id: rawReferredBy }).catch(() => null) : null);
        const refEmail = String(refUser?.email || '').trim().toLowerCase();
        const refPhoneDigits = String(refUser?.phone || '').replace(/\D/g, '');
        const userPhoneDigits = phone.replace(/\D/g, '');
        const isSelfReferral =
          (refEmail && refEmail === email) ||
          (refPhoneDigits.length >= 9 && userPhoneDigits.length >= 9 && refPhoneDigits.slice(-9) === userPhoneDigits.slice(-9));
        if (!isSelfReferral && refUser?.accountStatus !== 'banned') {
          validatedReferredBy = rawReferredBy;
        }
      }

      const newProfile: User = {
        id: existing?.id || auth.uid,
        email,
        name: fullName,
        ownerFullName: ownerFullName || fullName,
        role: adminFlag ? 'admin' : 'seller',
        accountType,
        phone,
        whatsapp: whatsapp || phone.replace(/[^0-9]/g, ''),
        region,
        district,
        locationDetails,
        businessName: accountType === 'business' ? businessName : '',
        isVerified: adminFlag ? true : Boolean(existing?.isVerified),
        joinedDate: existing?.joinedDate || now.split('T')[0],
        avatarUrl,
        avatarR2Key: extractR2KeyFromUrl(avatarUrl) || existing?.avatarR2Key || '',
        nationalIdUrl: existing?.nationalIdUrl || '',
        nationalIdR2Key: existing?.nationalIdR2Key || '',
        nationalIdNumber: existing?.nationalIdNumber || '',
        onboardingCompleted: true,
        documentsSubmittedAt: existing?.documentsSubmittedAt || '',
        allowDocumentUpdate: Boolean(existing?.allowDocumentUpdate),
        accountStatus:
          existing?.accountStatus === 'suspended' || existing?.accountStatus === 'banned'
            ? existing.accountStatus
            : 'active',
        suspensionReason: existing?.suspensionReason || '',
        canAppeal: existing?.canAppeal !== false,
        appealStatus: existing?.appealStatus || 'none',
        appealMessage: existing?.appealMessage || '',
        appealSubmittedAt: existing?.appealSubmittedAt || '',
        appealDecisionNote: existing?.appealDecisionNote || '',
        appealReviewedAt: existing?.appealReviewedAt || '',
        verificationStatus: adminFlag ? 'approved' : (existing?.verificationStatus || 'unsubmitted'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
        ...(validatedReferredBy ? { referredBy: validatedReferredBy } : {}),
        ambassadorSuspended: Boolean(existing?.ambassadorSuspended),
      };

      db.upsertUserRecord(newProfile);
      if (validatedReferredBy) {
        db.ensureAmbassadorReferral(newProfile);
      }
      await syncUserToD1(newProfile).catch(() => false);
      res.status(201).json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(newProfile) });
      return;
    }

    if (action === 'submit-verification') {
      const existing = (db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null)) as User | null;
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found. Complete registration first.' });
        return;
      }
      if ((existing.accountStatus === 'suspended' || existing.accountStatus === 'banned') && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot submit verification documents.' });
        return;
      }
      const canResubmit =
        !existing.nationalIdUrl ||
        existing.verificationStatus === 'rejected' ||
        existing.verificationStatus === 'unsubmitted' ||
        existing.allowDocumentUpdate === true;
      if (!canResubmit && !callerIsAdmin) {
        res.status(409).json({
          success: false,
          error: 'Your National ID verification was already submitted. Contact an administrator if you need to update it.',
        });
        return;
      }

      const rawNationalId = String(body.nationalIdUrl || '').trim();
      const nationalIdNumber = String(body.nationalIdNumber || existing.nationalIdNumber || '').trim().slice(0, 40);
      if (!rawNationalId) {
        res.status(400).json({ success: false, error: 'Please select a National ID photo to upload for seller verification.' });
        return;
      }

      let nationalIdUrl = rawNationalId;
      if (nationalIdUrl.startsWith('data:')) {
        nationalIdUrl = (await storeImagesCloudflareOrFallback([nationalIdUrl], 'kyc', { allowLocalDiskFallback: true, ownerUid: existing.id || auth.uid })).urls[0] || nationalIdUrl;
      }

      const now = new Date().toISOString();
      const updatedUser: User = {
        ...existing,
        nationalIdUrl,
        nationalIdR2Key: extractR2KeyFromUrl(nationalIdUrl) || existing.nationalIdR2Key || '',
        nationalIdNumber,
        documentsSubmittedAt: now,
        verificationStatus: isAdminToken(auth) ? 'approved' : 'pending',
        verificationNote: '',
        allowDocumentUpdate: false,
      };
      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }

    if (action === 'update-profile') {
      const existing = (db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null)) as User | null;
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found. Complete registration first.' });
        return;
      }
      if (((existing as any).accountStatus === 'suspended' || (existing as any).accountStatus === 'banned') && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot modify profile settings.' });
        return;
      }

      if (!callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')) {
        const currentType = existing.accountType === 'business' ? 'business' : 'regular';
        if (body.accountType !== currentType) {
          res.status(403).json({
            success: false,
            code: 'BUSINESS_APPROVAL_REQUIRED',
            error: 'Account type upgrades require administrator approval. Contact support to switch to a Business account.',
          });
          return;
        }
      }

      let nextAvatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith('data:')) {
        const up = await storeImagesCloudflareOrFallback([nextAvatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextAvatarUrl = up.urls[0] || nextAvatarUrl;
      }

      let nextPhone = String(existing.phone || '');
      let nextPhoneChangedAt = (existing as any).phoneChangedAt;
      if (typeof body.phone === 'string' && body.phone.trim()) {
        const candidatePhone = body.phone.trim().slice(0, 50);
        const phoneDigits = candidatePhone.replace(/\D/g, '');
        if (phoneDigits.length < 9 || phoneDigits.length > 15) {
          res.status(400).json({ success: false, error: 'Please enter a valid phone number (at least 9 digits).' });
          return;
        }
        if (candidatePhone !== nextPhone) {
          nextPhone = candidatePhone;
          nextPhoneChangedAt = new Date().toISOString();
        }
      }

      const nextAccountType =
        callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')
          ? body.accountType
          : existing.accountType || 'regular';

      const updatedUser: User = {
        ...existing,
        accountType: nextAccountType,
        phone: nextPhone,
        ...(nextPhoneChangedAt ? { phoneChangedAt: nextPhoneChangedAt } : {}),
        whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp.trim().slice(0, 50) : existing.whatsapp,
        region: typeof body.region === 'string' && body.region.trim() ? body.region.trim().slice(0, 80) : (existing.region || ''),
        district: typeof body.district === 'string' && body.district.trim() ? body.district.trim().slice(0, 100) : existing.district,
        locationDetails: typeof body.locationDetails === 'string' ? body.locationDetails.trim().slice(0, 200) : (existing.locationDetails || ''),
        businessName:
          nextAccountType === 'business' && typeof body.businessName === 'string'
            ? body.businessName.trim().slice(0, 150)
            : (nextAccountType === 'regular' ? '' : existing.businessName),
        name:
          typeof body.name === 'string' && body.name.trim()
            ? body.name.trim().slice(0, 120)
            : existing.name,
        ownerFullName:
          typeof body.ownerFullName === 'string' && body.ownerFullName.trim()
            ? body.ownerFullName.trim().slice(0, 120)
            : (existing.ownerFullName || existing.name),
        avatarUrl: nextAvatarUrl || existing.avatarUrl || '',
        avatarR2Key: extractR2KeyFromUrl(nextAvatarUrl || '') || existing.avatarR2Key || '',
      };

      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }

    if (action === 'request-account-deletion') {
      const existing = (db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null)) as User | null;
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found.' });
        return;
      }
      const reason = String(body.reason || 'User requested account & personal data deletion').trim().slice(0, 600);
      const now = new Date().toISOString();
      const updatedUser: User = {
        ...existing,
        deletionRequestedAt: now,
        deletionReason: reason,
      };
      db.upsertUserRecord(updatedUser);
      const reqRec = db.createPrivacyRequest({
        userId: existing.id,
        name: existing.name || '',
        email: existing.email || auth.email || '',
        type: 'account_deletion',
        subject: 'Account Deletion Request',
        message: reason,
      });
      await Promise.all([
        syncUserToD1(updatedUser).catch(() => false),
        syncPrivacyRequestToD1(reqRec).catch(() => false),
      ]);
      res.json({
        success: true,
        configured: cfg.configured,
        user: sanitizeUserForResponse(updatedUser),
        privacyRequest: reqRec,
      });
      return;
    }

    if (action === 'admin-update-privacy-request') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim() as any;
      if (!id || !['pending', 'in_review', 'completed', 'dismissed'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required.' });
        return;
      }
      const updated = db.updatePrivacyRequest(id, {
        status,
        adminNote: typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 400) : undefined,
      });
      if (!updated) {
        res.status(404).json({ success: false, error: 'Privacy request not found.' });
        return;
      }
      await syncPrivacyRequestToD1(updated).catch(() => false);
      res.json({ success: true, configured: cfg.configured, privacyRequest: updated });
      return;
    }

    if (action === 'submit-appeal') {
      if (!checkServerRateLimit(`appeal:${auth.uid}`, 5, 60 * 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many appeal submissions. Please wait before trying again.' });
        return;
      }
      const existing: any = db.getUser(actor.id) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Account not found.' });
        return;
      }
      const isBannedOrSuspended = existing.accountStatus === 'banned' || existing.accountStatus === 'suspended';
      const p = existing.permissions || {};
      const hasRestrictedPerm = p.canPostAds === false || p.canMessage === false || p.canPostWanted === false || p.canContactSellers === false;
      if (!isBannedOrSuspended && !hasRestrictedPerm) {
        res.status(400).json({ success: false, error: 'Your account has no active ban, suspension, or feature restriction to appeal.' });
        return;
      }
      if (existing.canAppeal === false) {
        res.status(403).json({ success: false, error: 'Appeals are not enabled for this enforcement action.' });
        return;
      }
      if (existing.appealStatus === 'pending') {
        res.status(409).json({ success: false, error: 'Your appeal is already pending administrator review.' });
        return;
      }
      const rawMsg = body.appealMessage ?? body.message ?? '';
      if (containsDangerousServerMarkup(rawMsg)) {
        res.status(400).json({ success: false, error: 'Invalid markup content rejected.' });
        return;
      }
      const appealMessage = sanitizeServerText(rawMsg, 1500);
      if (appealMessage.length < 10) {
        res.status(400).json({ success: false, error: 'Please provide an appeal explanation of at least 10 characters.' });
        return;
      }
      const updatedUser: any = {
        ...existing,
        appealStatus: 'pending',
        appealMessage,
        appealSubmittedAt: new Date().toISOString(),
        appealDecisionNote: '',
        appealReviewedAt: '',
      };
      db.upsertUserRecord(updatedUser);
      await syncUserToD1(updatedUser).catch(() => false);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updatedUser) });
      return;
    }

    if (action === 'admin-update-user') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const targetId = String(body.userId || body.id || '').trim();
      if (!targetId) {
        res.status(400).json({ success: false, error: 'userId is required' });
        return;
      }
      const target: any = db.getUser(targetId) || (cfg.configured ? await getUserFromD1({ id: targetId }) : null);
      if (!target) {
        res.status(404).json({ success: false, error: 'User not found' });
        return;
      }
      const updated = { ...target };

      if (typeof body.verificationStatus === 'string' && ['unsubmitted', 'pending', 'approved', 'rejected'].includes(body.verificationStatus)) {
        updated.verificationStatus = body.verificationStatus;
        if (body.verificationStatus === 'approved') updated.isVerified = true;
        if (body.verificationStatus === 'rejected') updated.isVerified = false;
      }
      if (typeof body.isVerified === 'boolean') {
        updated.isVerified = body.isVerified;
        if (body.isVerified && updated.verificationStatus !== 'approved') {
          updated.verificationStatus = 'approved';
        }
      }
      if (typeof body.allowDocumentUpdate === 'boolean') {
        updated.allowDocumentUpdate = body.allowDocumentUpdate;
      }
      if (typeof body.verificationNote === 'string') {
        updated.verificationNote = body.verificationNote.trim().slice(0, 400);
      }
      if (typeof body.accountStatus === 'string' && ['active', 'suspended', 'banned', 'pending_onboarding'].includes(body.accountStatus)) {
        if ((updated.email || '').toLowerCase() === ADMIN_EMAIL && (body.accountStatus === 'suspended' || body.accountStatus === 'banned')) {
          res.status(403).json({ success: false, error: 'Protected administrator account cannot be banned or suspended.' });
          return;
        }
        if ((updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
          const prevStatus = updated.accountStatus;
          updated.accountStatus = body.accountStatus;
          if (body.accountStatus === 'active') {
            if (body.suspensionReason === undefined) updated.suspensionReason = '';
            if (!body.permissions && (prevStatus === 'banned' || prevStatus === 'suspended')) {
              updated.permissions = { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true };
            }
            if (updated.appealStatus === 'pending' && body.appealStatus === undefined) {
              updated.appealStatus = 'approved';
              updated.appealReviewedAt = new Date().toISOString();
            }
          } else if (body.accountStatus === 'banned' || body.accountStatus === 'suspended') {
            if (typeof body.canAppeal !== 'boolean' && updated.canAppeal === undefined) {
              updated.canAppeal = true;
            }
          }
        }
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = sanitizeServerText(body.suspensionReason, 300);
      }
      if (typeof body.canAppeal === 'boolean' && (updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
        updated.canAppeal = body.canAppeal;
      }
      if (typeof body.appealStatus === 'string' && ['none', 'pending', 'approved', 'rejected'].includes(body.appealStatus) && (updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
        updated.appealStatus = body.appealStatus;
        if (body.appealStatus === 'approved' || body.appealStatus === 'rejected') {
          updated.appealReviewedAt = new Date().toISOString();
        }
        if (body.appealStatus === 'approved') {
          updated.accountStatus = 'active';
          if (body.suspensionReason === undefined) updated.suspensionReason = '';
          if (!body.permissions) {
            updated.permissions = { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true };
          }
        }
      }
      if (typeof body.appealDecisionNote === 'string') {
        updated.appealDecisionNote = sanitizeServerText(body.appealDecisionNote, 500);
      }
      if (typeof body.role === 'string' && ['buyer', 'seller', 'admin'].includes(body.role)) {
        if (body.role === 'admin' && (updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
          res.status(403).json({ success: false, error: 'Administrator role can only be assigned to allowlisted administrator emails.' });
          return;
        }
        if ((updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
          updated.role = body.role;
        }
      }
      if (body.accountType === 'regular' || body.accountType === 'business') {
        updated.accountType = body.accountType;
      }
      if (body.permissions && typeof body.permissions === 'object') {
        updated.permissions = {
          canPostAds: body.permissions.canPostAds !== false,
          canMessage: body.permissions.canMessage !== false,
          canPostWanted: body.permissions.canPostWanted !== false,
          canContactSellers: body.permissions.canContactSellers !== false,
        };
      }
      if (typeof body.ambassadorSuspended === 'boolean' && (updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
        updated.ambassadorSuspended = body.ambassadorSuspended;
      }

      const isUserHidden = updated.accountStatus === 'suspended' || updated.accountStatus === 'banned';
      db.upsertUserRecord(updated);
      db.updateSellerListingsVerified(updated.id, Boolean(updated.isVerified), isUserHidden);
      invalidateAccountWorkerUserCache(updated.id, updated.email);
      publicApiCache.clear();
      const auditEntry = db.addAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        actorRole: 'admin',
        action: String(body.auditAction || 'ADMIN_USER_UPDATE'),
        targetType: 'user',
        targetId: updated.id,
        details: String(
          body.auditDetails ||
            `Updated ${updated.email || updated.name}: verified=${updated.isVerified}, status=${updated.accountStatus}, verification=${updated.verificationStatus}`
        ),
      });
      const ucfg = getUsersD1Config();
      await Promise.all([
        syncUserToD1(updated).catch(() => false),
        updateListingsSellerVerifiedInD1(updated.id, Boolean(updated.isVerified), isUserHidden).catch(() => 0),
        ucfg.configured
          ? syncAuditLogToD1(auditEntry).catch(() => false)
          : forwardAuditLogToAccountWorkerExpress(req, auditEntry).catch(() => false),
      ]);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updated) });
      return;
    }

    if (action === 'sync-seller-badge') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const sellerId = String(body.sellerId || '').trim();
      if (!sellerId) {
        res.status(400).json({ success: false, error: 'sellerId is required.' });
        return;
      }
      const targetUser = db.getUser(sellerId);
      const verified = typeof body.isVerified === 'boolean' ? body.isVerified : Boolean(targetUser?.isVerified);
      const hasStatus = typeof body.accountStatus === 'string';
      const sellerSuspended = hasStatus
        ? body.accountStatus === 'suspended' || body.accountStatus === 'banned'
        : undefined;

      if (targetUser && hasStatus && ['active', 'suspended', 'banned', 'pending_onboarding'].includes(body.accountStatus)) {
        db.upsertUserRecord({
          ...targetUser,
          isVerified: verified,
          accountStatus: body.accountStatus,
        });
      }
      invalidateAccountWorkerUserCache(sellerId, targetUser?.email);
      const updatedCount = db.updateSellerListingsVerified(sellerId, verified, sellerSuspended);
      publicApiCache.clear();
      await updateListingsSellerVerifiedInD1(sellerId, verified, sellerSuspended).catch(() => 0);
      res.json({ success: true, updatedCount, configured: cfg.configured });
      return;
    }

    if (action === 'record-payment') {
      const p = body.payment || body;
      if (!p || (!p.id && !p.transactionId && !p.reference)) {
        res.status(400).json({ success: false, error: 'Payment record with id or reference is required' });
        return;
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : actor.id;
      let verifiedAmount = Number(p.amountUgx || 0);
      let verifiedTxnId = String(p.id || p.transactionId || '');
      let verifiedRef = String(p.reference || verifiedTxnId || '');
      if (!callerIsAdmin) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [String(p.transactionId || ''), String(p.id || ''), String(p.reference || '')],
          Math.max(100, verifiedAmount || 1000),
          sellerId,
          p.listingId ? String(p.listingId) : undefined
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Payment could not be verified.' });
          return;
        }
        verifiedAmount = payCheck.amountUgx;
        verifiedTxnId = String(p.id || payCheck.transactionId);
        verifiedRef = payCheck.reference;
      }
      const existingPay = db.getPayments().find((x) => x.id === verifiedTxnId);
      if (existingPay && !callerIsAdmin && existingPay.sellerId !== actor.id && existingPay.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'Payment record belongs to another seller.' });
        return;
      }
      const record = existingPay || db.createPayment({
        ...p,
        id: verifiedTxnId,
        reference: verifiedRef,
        amountUgx: verifiedAmount,
        status: callerIsAdmin ? String(p.status || 'successful') : 'successful',
        sellerId,
        sellerName: String(p.sellerName || actor.name || 'Seller'),
      });
      await syncPaymentToD1(record).catch(() => false);
      if (!existingPay && Number(record.amountUgx || 0) > 0 && record.status === 'successful') {
        db.recordAmbassadorCommission({
          buyerUser: actor.id === sellerId ? actor : undefined,
          buyerId: sellerId,
          buyerName: record.sellerName,
          paymentId: record.id,
          packageId: String(record.packageId || 'standard'),
          packageName: record.packageName,
          amountUgx: Number(record.amountUgx),
        });
      }
      res.json({ success: true, configured: cfg.configured, payment: record });
      return;
    }

    if (action === 'create-listing' || (action === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      if (!checkServerRateLimit(`ad:${auth.uid}`, 25, 10 * 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many listing submissions. Please wait a few minutes.' });
        return;
      }
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: 'listing with id is required' });
        return;
      }
      const existingOwnerCheck = db.getListing(String(raw.id)) || (cfg.configured ? await getListingByIdFromD1(String(raw.id)) : null);
      if (existingOwnerCheck && !callerIsAdmin && existingOwnerCheck.sellerId !== actor.id && existingOwnerCheck.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You cannot overwrite another seller advertisement.' });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ success: false, error: 'Your account is currently suspended or banned from posting ads.' });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: 'Posting permission is currently disabled for your account.' });
        return;
      }
      const cleanTitle = sanitizeServerText(raw.title, 180);
      const cleanDesc = sanitizeServerText(raw.description, 5000);
      const cleanDistrict = sanitizeServerText(raw.district, 100);
      const cleanTown = sanitizeServerText(raw.town, 120);
      const cleanSellerName = sanitizeServerText(raw.sellerName || actor.name, 120);
      const parsedPrice = Number(raw.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        res.status(400).json({ success: false, error: 'Valid title, non-negative price, and district are required.' });
        return;
      }
      if (
        containsDangerousServerMarkup(cleanTitle) ||
        containsDangerousServerMarkup(cleanDesc) ||
        containsDangerousServerMarkup(cleanDistrict) ||
        containsDangerousServerMarkup(cleanTown) ||
        containsDangerousServerMarkup(cleanSellerName)
      ) {
        res.status(400).json({ success: false, error: 'Invalid characters or markup detected in listing fields.' });
        return;
      }
      const rawImages = Array.isArray(raw.images) ? raw.images.slice(0, 15) : [];
      for (const img of rawImages) {
        if (typeof img !== 'string' || !isSafeServerMediaUrl(img)) {
          res.status(400).json({ success: false, error: 'Invalid listing image reference.' });
          return;
        }
      }

      const rawPkgStr = String(raw.packageId || 'standard').trim();
      const requestedPkgId =
        rawPkgStr === 'business' || rawPkgStr === 'business_pro_pack'
          ? 'business_pro'
          : rawPkgStr === 'bronze'
            ? 'agent'
            : rawPkgStr;
      const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
      const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
      const chosenPkg = pkgMap[requestedPkgId];
      const resolvedSubTier = resolveSubscriptionTierId(requestedPkgId, chosenPkg);
      if (!callerIsAdmin) {
        if (!chosenPkg) {
          res.status(400).json({ success: false, error: 'Selected listing package is invalid.' });
          return;
        }
        if (chosenPkg.isActive === false) {
          res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
          return;
        }
        if (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business' && !resolvedSubTier) {
          res.status(403).json({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only.`,
          });
          return;
        }
      }

      const sellerId = callerIsAdmin ? String(raw.sellerId || auth.uid) : actor.id;
      const listing = {
        ...(raw as any),
        title: cleanTitle,
        description: cleanDesc,
        district: cleanDistrict,
        town: cleanTown,
        sellerName: cleanSellerName,
        price: parsedPrice,
        images: rawImages,
        attributes: sanitizeServerAttributes(raw.attributes),
        packageId: requestedPkgId,
        sellerId,
      };
      const isPromotedTier = ['featured', 'boosted', 'agent', 'business_pro', 'business_golden', 'diamond'].includes(requestedPkgId);
      const durationDays = Math.max(1, Number(chosenPkg?.durationDays || liveSettings?.standardDurationDays || 30));
      let activatedSubRecord: any = null;
      let usedActiveSubscriptionSlot = false;

      if (!callerIsAdmin) {
        listing.sellerVerified = Boolean(actor.isVerified);
        delete listing.sellerSuspended;
        delete listing.rejectionReason;
        const requestedStatus = String(raw.status || 'active').toLowerCase();
        const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
        const isFreeBoost = Boolean((liveSettings as any)?.freeBoostEnabled);
        const boostAddOnFee = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? (liveSettings as any)?.boostPriceUgx ?? 5000));
        const featAddOnFee = liveSettings?.freePostingEnabled ? 0 : Math.max(0, Number(chosenPkg?.featuredPriceUgx ?? 10000));
        const wantsBoost = Boolean(raw.isBoosted);
        const wantsFeat = Boolean(raw.isFeatured) && (actor.accountType === 'business' || Boolean(resolvedSubTier));
        const wantsFree = raw.isFreeListing === true || raw.paymentProvider === 'free_posting' || Number(raw.feePaidUgx ?? 0) === 0;
        const wantsSubscriptionCoverage =
          raw.coveredBySubscription === true ||
          raw.paymentProvider === 'package_subscription' ||
          (resolvedSubTier !== null && wantsFree && !liveSettings?.freePostingEnabled);

        if (requestedStatus === 'awaiting_payment') {
          listing.status = 'awaiting_payment';
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.isPromoted = false;
          listing.isBoosted = false;
          listing.isBannerActive = false;
        } else if (wantsSubscriptionCoverage) {
          const subSummary = db.computeUserSubscriptionSummary(sellerId);
          if (!subSummary.isActive || !subSummary.subscription) {
            res.status(403).json({
              success: false,
              code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
              error: subSummary.isExpired
                ? 'Your subscription package has expired. Please renew or upgrade to upload products.'
                : 'An active Bronze, Business Pro Pack, Business Golden, or Diamond subscription is required.',
            });
            return;
          }
          if (subSummary.availableSlots <= 0) {
            res.status(403).json({
              success: false,
              code: 'LISTING_LIMIT_REACHED',
              error: `You have reached all ${subSummary.maxSlots} active product slots for ${subSummary.subscription.packageName}. Delete or replace an existing product or upgrade.`,
            });
            return;
          }
          const activeSub = subSummary.subscription;
          const subPriv = subSummary.privileges || {};
          listing.packageId = String(activeSub.packageId);
          listing.subscriptionId = activeSub.id;
          listing.subscriptionPackageId = activeSub.packageId;
          listing.coveredBySubscription = true;
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.paymentProvider = 'package_subscription';
          listing.isPromoted = Boolean(subPriv.priorityPlacement ?? true);
          listing.isFeatured = Boolean(subPriv.featuredBadge) || wantsFeat;
          listing.isBoosted = wantsBoost && isFreeBoost;
          listing.isBannerActive = listing.isBoosted;
          listing.expiresAt = activeSub.expiresAt;
          listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
          usedActiveSubscriptionSlot = true;
        } else {
          if (wantsFree && (!wantsBoost || boostAddOnFee === 0)) {
            if (!liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: 'Free posting is currently disabled. Mobile Money payment is required.' });
              return;
            }
            listing.feePaidUgx = 0;
            listing.isFreeListing = true;
            listing.isPromoted = isPromotedTier;
            listing.isBoosted = wantsBoost;
            listing.isBannerActive = wantsBoost;
            if (wantsBoost) {
              listing.boostedAt = listing.boostedAt || new Date().toISOString();
              listing.boostDurationDays = boostDays;
              listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
            }
            listing.paymentProvider = 'free_posting';
            listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
          } else {
            if (wantsFree && !liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: 'Free posting is currently disabled. Mobile Money payment is required.' });
              return;
            }
            const baseFee = liveSettings?.freePostingEnabled ? 0 : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
            const requiredFee = baseFee + (wantsBoost ? boostAddOnFee : 0) + (wantsFeat ? featAddOnFee : 0);
            const payCheck = await verifyJjumaUpstreamExpress(
              [String(raw.jjumaTransactionId || body.jjumaTransactionId || ''), String(raw.jjumaReference || body.jjumaReference || ''), String(raw.transactionId || '')],
              requiredFee,
              sellerId,
              String(raw.id)
            );
            if (!payCheck.verified) {
              res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Verified payment required.' });
              return;
            }
            listing.feePaidUgx = payCheck.amountUgx;
            listing.isFreeListing = Boolean(liveSettings?.freePostingEnabled);
            listing.isPromoted = isPromotedTier;
            listing.isBoosted = wantsBoost && payCheck.amountUgx >= baseFee + boostAddOnFee;
            listing.isBannerActive = listing.isBoosted;
            if (listing.isBoosted) {
              listing.boostedAt = listing.boostedAt || new Date().toISOString();
              listing.boostDurationDays = boostDays;
              listing.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
            }
            listing.jjumaTransactionId = payCheck.transactionId;
            listing.jjumaReference = payCheck.reference;
            listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';

            if (resolvedSubTier && baseFee > 0) {
              const subActivation = db.activateOrUpdateSubscription({
                userId: sellerId,
                userEmail: actor.email,
                userName: cleanSellerName,
                userPhone: actor.phone,
                packageId: requestedPkgId,
                mode: 'purchase',
                paymentReference: payCheck.reference,
                transactionId: payCheck.transactionId,
                amountUgx: baseFee,
                actorId: actor.id,
                actorName: cleanSellerName,
                actorRole: 'seller',
              });
              if (!subActivation.ok && subActivation.conflictError) {
                res.status(409).json({ success: false, error: subActivation.conflictError });
                return;
              }
              if (subActivation.subscription) {
                activatedSubRecord = subActivation.subscription;
                listing.subscriptionId = activatedSubRecord.id;
                listing.subscriptionPackageId = activatedSubRecord.packageId;
                listing.coveredBySubscription = true;
                listing.expiresAt = activatedSubRecord.expiresAt;
                listing.isFeatured = Boolean(activatedSubRecord.privileges?.featuredBadge) || listing.isFeatured;
              }
            }
          }
          if (!listing.expiresAt) {
            listing.expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
          }
        }
      }
      if (Array.isArray(listing.images) && listing.images.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
        const up = await storeImagesCloudflareOrFallback(listing.images, 'ad', { allowLocalDiskFallback: true, ownerUid: sellerId });
        if (up.error) {
          res.status(400).json({ success: false, configured: cfg.configured, error: up.error });
          return;
        }
        listing.images = up.urls;
      }
      db.upsertListingFromSync(listing);
      if (usedActiveSubscriptionSlot || activatedSubRecord) {
        db.recordSubscriptionActivity(sellerId, 'uploads', activatedSubRecord?.id || listing.subscriptionId);
      }
      if (Number(listing.feePaidUgx || 0) > 0 && listing.status !== 'awaiting_payment') {
        const payId = `pay_${listing.jjumaTransactionId || listing.id}_${Number(listing.feePaidUgx)}`;
        if (!db.getPayments().some((p) => p.id === payId)) {
          const pay = db.createPayment({
            reference: String(listing.jjumaReference || listing.jjumaTransactionId || `KMU-${Date.now().toString().slice(-6)}`),
            listingId: listing.id,
            listingTitle: listing.title,
            sellerId: listing.sellerId,
            sellerName: listing.sellerName || actor.name || 'Seller',
            amountUgx: Number(listing.feePaidUgx),
            currency: 'UGX',
            provider: (listing.paymentProvider as any) || 'jjuma_pay',
            accountOrPhone: listing.paymentPhone || listing.sellerPhone || '',
            status: 'successful',
            packageId: listing.packageId || 'standard',
            packageName: chosenPkg?.name || listing.packageId || 'Standard Ad',
            idempotencyKey: payId,
          });
          await syncPaymentToD1(pay).catch(() => false);
        }
        if (!usedActiveSubscriptionSlot) {
          db.recordAmbassadorCommission({
            buyerUser: actor.id === sellerId ? actor : undefined,
            buyerId: sellerId,
            buyerName: listing.sellerName || actor.name,
            paymentId: String(listing.jjumaTransactionId || listing.jjumaReference || payId),
            packageId: String(listing.packageId || 'standard'),
            packageName: chosenPkg?.name || listing.packageId || 'Standard Ad',
            amountUgx: Number(listing.feePaidUgx),
          });
        }
      }
      const ok = await syncListingToD1(listing);
      const subscriptionSummary = listing.coveredBySubscription ? db.computeUserSubscriptionSummary(sellerId) : undefined;
      res.status(ok || !cfg.configured ? 200 : 503).json({ success: true, configured: cfg.configured, listing, subscriptionSummary });
      return;
    }

    if (action === 'update-listing') {
      const id = String(body.id || req.query.id || '').trim();
      const patch = body.patch || body.data || body;
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const existing = db.getListing(id) || (cfg.configured ? await getListingByIdFromD1(id) : null);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Listing not found' });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only modify your own advertisements.' });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot modify advertisements.' });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: 'Ad posting permission is currently disabled for your account.' });
        return;
      }
      const nextPatch: Record<string, any> = { ...patch };
      if (typeof nextPatch.title === 'string') nextPatch.title = sanitizeServerText(nextPatch.title, 180);
      if (typeof nextPatch.description === 'string') nextPatch.description = sanitizeServerText(nextPatch.description, 5000);
      if (typeof nextPatch.district === 'string') nextPatch.district = sanitizeServerText(nextPatch.district, 100);
      if (typeof nextPatch.town === 'string') nextPatch.town = sanitizeServerText(nextPatch.town, 120);
      if (typeof nextPatch.sellerName === 'string') nextPatch.sellerName = sanitizeServerText(nextPatch.sellerName, 120);
      if (nextPatch.attributes !== undefined) nextPatch.attributes = sanitizeServerAttributes(nextPatch.attributes);
      if (nextPatch.price !== undefined) {
        const pNum = Number(nextPatch.price);
        if (!Number.isFinite(pNum) || pNum < 0) {
          res.status(400).json({ success: false, error: 'Valid non-negative price is required.' });
          return;
        }
        nextPatch.price = pNum;
      }
      if (
        containsDangerousServerMarkup(nextPatch.title) ||
        containsDangerousServerMarkup(nextPatch.description) ||
        containsDangerousServerMarkup(nextPatch.district) ||
        containsDangerousServerMarkup(nextPatch.town)
      ) {
        res.status(400).json({ success: false, error: 'Invalid characters or markup detected in listing fields.' });
        return;
      }
      if (Array.isArray(nextPatch.images)) {
        nextPatch.images = nextPatch.images.slice(0, 15);
        for (const img of nextPatch.images) {
          if (typeof img !== 'string' || !isSafeServerMediaUrl(img)) {
            res.status(400).json({ success: false, error: 'Invalid listing image reference.' });
            return;
          }
        }
      }
      const ownerSellerId = String(existing.sellerId || actor.id);
      let didSubAct = false;
      let didSubEdit = false;

      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
        delete nextPatch.sellerSuspended;
        delete nextPatch.rejectionReason;

        const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
        const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
        const existingStatus = String(existing.status || '').toLowerCase();
        const nextStatus = nextPatch.status ? String(nextPatch.status).toLowerCase() : existingStatus;
        const activatingDraft = existingStatus === 'awaiting_payment' && ['active', 'pending_moderation'].includes(nextStatus);
        const existingExpMs = existing.expiresAt ? new Date(existing.expiresAt).getTime() : 0;
        const nextExpMs = nextPatch.expiresAt ? new Date(nextPatch.expiresAt).getTime() : existingExpMs;
        const extendingExpiry = Number.isFinite(nextExpMs) && nextExpMs > existingExpMs + 60 * 60 * 1000;
        const rawNextPkg = String(nextPatch.packageId || existing.packageId || 'standard').trim();
        const targetPkgId =
          rawNextPkg === 'business' || rawNextPkg === 'business_pro_pack'
            ? 'business_pro'
            : rawNextPkg === 'bronze'
              ? 'agent'
              : rawNextPkg;
        const chosenPkg = pkgMap[targetPkgId];
        const targetTier = resolveSubscriptionTierId(targetPkgId, chosenPkg);
        const changingPackage = Boolean(nextPatch.packageId && targetPkgId !== String(existing.packageId || 'standard'));

        if ((activatingDraft || changingPackage) && chosenPkg) {
          if (chosenPkg.isActive === false) {
            res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
            return;
          }
          if (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business' && !targetTier) {
            res.status(403).json({ success: false, error: `Package "${chosenPkg.name}" is available for Business Accounts only.` });
            return;
          }
        }

        if (activatingDraft || extendingExpiry || changingPackage) {
          const wantsSubCoverage =
            nextPatch.paymentProvider === 'package_subscription' ||
            nextPatch.coveredBySubscription === true ||
            (Boolean(existing.coveredBySubscription) && Number(nextPatch.feePaidUgx ?? 0) === 0 && !nextPatch.jjumaTransactionId && !nextPatch.jjumaReference);

          if (wantsSubCoverage) {
            const subSummary = db.computeUserSubscriptionSummary(ownerSellerId);
            if (!subSummary.isActive || !subSummary.subscription) {
              res.status(403).json({
                success: false,
                code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
                error: 'Your subscription has expired. Please renew or upgrade your package.',
              });
              return;
            }
            const alreadyActiveSlot = subSummary.activeListingIds.includes(existing.id);
            if (!alreadyActiveSlot && subSummary.availableSlots <= 0) {
              res.status(403).json({
                success: false,
                code: 'LISTING_LIMIT_REACHED',
                error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}). Delete or replace an existing product first.`,
              });
              return;
            }
            const activeSub = subSummary.subscription;
            const subPriv = subSummary.privileges || {};
            nextPatch.packageId = String(activeSub.packageId);
            nextPatch.subscriptionId = activeSub.id;
            nextPatch.subscriptionPackageId = activeSub.packageId;
            nextPatch.coveredBySubscription = true;
            nextPatch.feePaidUgx = 0;
            nextPatch.isFreeListing = false;
            nextPatch.paymentProvider = 'package_subscription';
            nextPatch.isPromoted = Boolean(subPriv.priorityPlacement ?? true);
            nextPatch.isFeatured = Boolean(subPriv.featuredBadge);
            nextPatch.expiresAt = activeSub.expiresAt;
            nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            didSubAct = true;
          } else {
            const wantsFree = nextPatch.isFreeListing === true || nextPatch.paymentProvider === 'free_posting' || nextPatch.paymentProvider === 'free_renewal' || Number(nextPatch.feePaidUgx ?? 1) === 0;
            const isBizUpd = callerIsAdmin || String(actor.accountType || '').toLowerCase() === 'business';
            const wantsBoost = Boolean(nextPatch.isBoosted ?? existing.isBoosted);
            const wantsFeat = isBizUpd && Boolean(nextPatch.isFeatured ?? existing.isFeatured);
            const isFreeBoost = Boolean((liveSettings as any)?.freeBoostEnabled);
            const boostAddOnFee = isFreeBoost ? 0 : Math.max(0, Number(chosenPkg?.boostPriceUgx ?? (liveSettings as any)?.boostPriceUgx ?? 5000));
            const featAddOnFee = liveSettings?.freePostingEnabled ? 0 : Number(chosenPkg?.featuredPriceUgx ?? 10000);
            const boostDays = Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));
            if (activatingDraft && wantsFree && (!wantsBoost || boostAddOnFee === 0)) {
              if (!liveSettings?.freePostingEnabled) {
                res.status(402).json({ success: false, error: 'Free posting is disabled. Payment verification is required.' });
                return;
              }
              nextPatch.feePaidUgx = 0;
              nextPatch.isFreeListing = true;
              nextPatch.isBoosted = wantsBoost;
              nextPatch.isBannerActive = wantsBoost;
              if (wantsBoost) {
                nextPatch.boostedAt = existing.boostedAt || new Date().toISOString();
                nextPatch.boostDurationDays = boostDays;
                nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
              }
              nextPatch.paymentProvider = 'free_posting';
              nextPatch.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
            } else if (extendingExpiry && !activatingDraft && wantsFree) {
              if (!liveSettings?.freeRenewalEnabled) {
                res.status(402).json({ success: false, error: 'Free renewal is disabled. Payment verification is required.' });
                return;
              }
              nextPatch.feePaidUgx = existing.feePaidUgx || 0;
              nextPatch.paymentProvider = 'free_renewal';
              nextPatch.status = 'active';
              nextPatch.freeRenewalCount = Number(existing.freeRenewalCount || 0) + 1;
            } else {
              const baseRenewalFee = Math.max(100, Number(liveSettings?.renewalFeeUgx ?? 2000));
              const pkgRenewalFee = Number(chosenPkg?.renewalFeeUgx || 0);
              const basePkgFee = (activatingDraft && liveSettings?.freePostingEnabled)
                ? 0
                : Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
              const requiredFee = activatingDraft || changingPackage
                ? basePkgFee + (activatingDraft && wantsBoost ? boostAddOnFee : 0) + (activatingDraft && wantsFeat ? featAddOnFee : 0)
                : Math.min(pkgRenewalFee > 0 ? pkgRenewalFee : baseRenewalFee, baseRenewalFee);
              const payCheck = await verifyJjumaUpstreamExpress(
                [String(nextPatch.jjumaTransactionId || body.jjumaTransactionId || ''), String(nextPatch.jjumaReference || body.jjumaReference || ''), String(nextPatch.transactionId || '')],
                requiredFee,
                String(existing.sellerId || actor.id),
                existing.id
              );
              if (!payCheck.verified) {
                res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Verified payment required.' });
                return;
              }
              nextPatch.feePaidUgx = activatingDraft ? payCheck.amountUgx : Number(existing.feePaidUgx || 0) + payCheck.amountUgx;
              nextPatch.isFreeListing = Boolean(activatingDraft && liveSettings?.freePostingEnabled);
              nextPatch.isPromoted = ['featured', 'boosted', 'agent', 'business_pro', 'business_golden', 'diamond'].includes(targetPkgId);
              if (activatingDraft) {
                nextPatch.isFeatured = targetPkgId === 'featured' || (isBizUpd && wantsFeat && payCheck.amountUgx >= basePkgFee + featAddOnFee);
                nextPatch.isBoosted = wantsBoost && payCheck.amountUgx >= basePkgFee + boostAddOnFee;
                nextPatch.isBannerActive = nextPatch.isBoosted;
                if (nextPatch.isBoosted) {
                  nextPatch.boostedAt = existing.boostedAt || new Date().toISOString();
                  nextPatch.boostDurationDays = boostDays;
                  nextPatch.boostExpiresAt = new Date(Date.now() + boostDays * 24 * 60 * 60 * 1000).toISOString();
                }
              }
              nextPatch.jjumaTransactionId = payCheck.transactionId;
              nextPatch.jjumaReference = payCheck.reference;
              nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
              (nextPatch as any).__ambassadorPayInfo = {
                paymentId: String(payCheck.transactionId || payCheck.reference || `${existing.id}_${Date.now()}`),
                packageId: activatingDraft || changingPackage ? targetPkgId : 'renew',
                packageName: activatingDraft || changingPackage ? (chosenPkg?.name || targetPkgId) : 'Listing Renewal (30 Days)',
                amountUgx: Number(payCheck.amountUgx || requiredFee),
              };
            }
          }
        } else {
          delete nextPatch.feePaidUgx;
          delete nextPatch.isFreeListing;
          delete nextPatch.isPromoted;
          delete nextPatch.isBoosted;
          delete nextPatch.boostedAt;
          delete nextPatch.boostExpiresAt;
          delete nextPatch.boostDurationDays;
          delete nextPatch.isBannerActive;
          delete nextPatch.bannerClickCount;
          delete nextPatch.bannerViewCount;
          delete nextPatch.subscriptionId;
          delete nextPatch.coveredBySubscription;
          delete nextPatch.subscriptionPackageId;
          if (['rejected', 'pending_moderation', 'awaiting_payment'].includes(existingStatus)) {
            delete nextPatch.status;
          }
          if (existing.subscriptionId || existing.coveredBySubscription) {
            didSubEdit = true;
          }
        }
      }
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
        const up = await storeImagesCloudflareOrFallback(nextPatch.images, `ad_${id}`, { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextPatch.images = up.urls;
      }
      const updAmbPayInfo = (nextPatch as any).__ambassadorPayInfo;
      delete (nextPatch as any).__ambassadorPayInfo;
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, nextPatch) : null) || db.updateListing(id, nextPatch);
      if (updated) {
        db.upsertListingFromSync(updated);
        if (didSubEdit || didSubAct) {
          db.recordSubscriptionActivity(ownerSellerId, didSubAct ? 'reposts' : 'edits', updated.subscriptionId);
        }
        if (updAmbPayInfo && updAmbPayInfo.amountUgx > 0) {
          db.recordAmbassadorCommission({
            buyerUser: actor.id === ownerSellerId ? actor : undefined,
            buyerId: ownerSellerId,
            buyerName: updated.sellerName || actor.name,
            paymentId: updAmbPayInfo.paymentId,
            packageId: updAmbPayInfo.packageId,
            packageName: updAmbPayInfo.packageName,
            amountUgx: updAmbPayInfo.amountUgx,
          });
        }
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }

    if (action === 'activate-subscription') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot purchase subscriptions.' });
        return;
      }
      const settings = db.getSettings();
      const pkgMap = normalizePackagesMap(settings.packages, settings);
      const rawPkg = String(body.packageId || '').trim();
      const normKey = rawPkg === 'business' || rawPkg === 'business_pro_pack' ? 'business_pro' : rawPkg === 'bronze' ? 'agent' : rawPkg;
      const pkg = pkgMap[normKey];
      if (!pkg || !isEligibleSubscriptionPackage(pkg.id, pkg)) {
        res.status(400).json({ success: false, error: 'Subscription is only available for Bronze, Business Pro Pack, Business Golden, and Diamond.' });
        return;
      }
      if (pkg.isActive === false && !callerIsAdmin) {
        res.status(400).json({ success: false, error: `Package "${pkg.name}" is currently inactive.` });
        return;
      }
      const mode = body.mode === 'renewal' || body.mode === 'upgrade' ? body.mode : 'purchase';
      const requiredFee = mode === 'renewal'
        ? Math.max(100, Number(pkg.renewalFeeUgx ?? pkg.feeUgx ?? 10000))
        : Math.max(100, Number(pkg.feeUgx ?? 20000));
      let verifiedAmount = requiredFee;
      let verifiedTxnId = String(body.transactionId || body.jjumaTransactionId || '').trim();
      let verifiedRef = String(body.paymentReference || body.jjumaReference || verifiedTxnId || '').trim();
      if (!callerIsAdmin) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [verifiedTxnId, verifiedRef],
          requiredFee,
          actor.id,
          undefined,
          { clientRequestId: body.clientRequestId, referenceCode: body.referenceCode }
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Verified JjumaPay payment is required.' });
          return;
        }
        verifiedAmount = payCheck.amountUgx;
        verifiedTxnId = payCheck.transactionId || verifiedTxnId;
        verifiedRef = payCheck.reference || verifiedRef || verifiedTxnId;
      } else if (!verifiedRef) {
        verifiedRef = `ADMIN-SUB-${Date.now()}`;
      }
      const targetUserId = callerIsAdmin && body.userId ? String(body.userId).trim() : actor.id;
      const result = db.activateOrUpdateSubscription({
        userId: targetUserId,
        userEmail: String(body.userEmail || actor.email || ''),
        userName: String(body.userName || actor.businessName || actor.name || 'Subscriber'),
        userPhone: String(body.userPhone || actor.phone || ''),
        packageId: pkg.id,
        mode,
        paymentReference: verifiedRef,
        transactionId: verifiedTxnId,
        amountUgx: verifiedAmount,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: callerIsAdmin ? 'admin' : 'seller',
      });
      if (!result.ok) {
        res.status(409).json({ success: false, error: result.conflictError });
        return;
      }
      if (result.ok && !result.alreadyActivated && verifiedAmount > 0) {
        db.recordAmbassadorCommission({
          buyerUser: actor.id === targetUserId ? actor : undefined,
          buyerId: targetUserId,
          buyerName: String(body.userName || actor.name || 'Subscriber'),
          paymentId: verifiedTxnId || verifiedRef,
          packageId: pkg.id,
          packageName: pkg.name,
          amountUgx: verifiedAmount,
        });
      }
      const summary = db.computeUserSubscriptionSummary(targetUserId);
      res.json({ success: true, configured: cfg.configured, subscription: result.subscription, summary });
      return;
    }

    if (action === 'repost-subscription-listing') {
      const listingId = String(body.listingId || body.id || '').trim();
      if (!listingId) {
        res.status(400).json({ success: false, error: 'listingId is required' });
        return;
      }
      const existing = db.getListing(listingId);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Listing not found.' });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only repost your own products.' });
        return;
      }
      const ownerId = String(existing.sellerId || actor.id);
      const subSummary = db.computeUserSubscriptionSummary(ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          success: false,
          code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
          error: 'An active subscription is required to repost free.',
        });
        return;
      }
      const alreadyActive = subSummary.activeListingIds.includes(existing.id);
      if (!alreadyActive && subSummary.availableSlots <= 0) {
        res.status(403).json({
          success: false,
          code: 'LISTING_LIMIT_REACHED',
          error: `Listing slot limit reached (${subSummary.usedSlots}/${subSummary.maxSlots}).`,
        });
        return;
      }
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const updated = db.updateListing(existing.id, {
        status: 'active',
        packageId: activeSub.packageId as any,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        coveredBySubscription: true,
        feePaidUgx: 0,
        isFreeListing: false,
        paymentProvider: 'package_subscription',
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge),
        expiresAt: activeSub.expiresAt,
        rejectionReason: undefined,
      });
      db.recordSubscriptionActivity(ownerId, 'reposts', activeSub.id);
      publicApiCache.clear();
      if (updated) await syncListingToD1(updated).catch(() => false);
      const summary = db.computeUserSubscriptionSummary(ownerId);
      res.json({ success: true, configured: cfg.configured, listing: updated, summary });
      return;
    }

    if (action === 'replace-subscription-listing') {
      const targetListingId = String(body.targetListingId || body.replaceListingId || '').trim();
      const rawNew = body.newListing || body.listing || body;
      if (!targetListingId) {
        res.status(400).json({ success: false, error: 'targetListingId is required.' });
        return;
      }
      const existing = db.getListing(targetListingId);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Target listing not found.' });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only replace your own products.' });
        return;
      }
      const ownerId = String(existing.sellerId || actor.id);
      const subSummary = db.computeUserSubscriptionSummary(ownerId);
      if (!subSummary.isActive || !subSummary.subscription) {
        res.status(403).json({
          success: false,
          code: subSummary.isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_REQUIRED',
          error: 'An active subscription is required to replace products.',
        });
        return;
      }
      const cleanTitle = sanitizeServerText(rawNew.title, 180);
      const cleanDesc = sanitizeServerText(rawNew.description, 5000);
      const cleanDistrict = sanitizeServerText(rawNew.district, 100);
      const cleanTown = sanitizeServerText(rawNew.town, 120);
      const parsedPrice = Number(rawNew.price);
      if (!cleanTitle || cleanTitle.length < 3 || !Number.isFinite(parsedPrice) || parsedPrice < 0 || !cleanDistrict) {
        res.status(400).json({ success: false, error: 'Valid replacement product title, price, and district are required.' });
        return;
      }
      let nextImages = Array.isArray(rawNew.images) && rawNew.images.length > 0 ? rawNew.images.slice(0, 15) : existing.images;
      if (nextImages.some((u: any) => typeof u === 'string' && u.startsWith('data:'))) {
        const up = await storeImagesCloudflareOrFallback(nextImages, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
        if (up.error) {
          res.status(400).json({ success: false, error: up.error });
          return;
        }
        nextImages = up.urls;
      }
      const activeSub = subSummary.subscription;
      const priv = subSummary.privileges || {};
      const cat = db.getCategory(String(rawNew.categoryId || existing.categoryId));
      await deleteListingImagesAndRecord(existing);
      db.deleteListing(existing.id, actor);
      void deleteListingFromD1(existing.id).catch(() => false);
      const replacement = db.createListing({
        sellerId: ownerId,
        sellerName: sanitizeServerText(rawNew.sellerName || existing.sellerName || actor.name, 120),
        sellerPhone: sanitizeServerText(rawNew.sellerPhone || existing.sellerPhone || actor.phone, 40),
        sellerWhatsapp: sanitizeServerText(rawNew.sellerWhatsapp || existing.sellerWhatsapp || '', 40),
        sellerVerified: actor.isVerified || existing.sellerVerified || false,
        categoryId: String(rawNew.categoryId || existing.categoryId),
        categoryName: sanitizeServerText(cat?.name || rawNew.categoryName || existing.categoryName || 'General', 80),
        subcategory: sanitizeServerText(rawNew.subcategory || existing.subcategory || 'General', 80),
        title: cleanTitle,
        description: cleanDesc,
        price: parsedPrice,
        priceType: rawNew.priceType || 'fixed',
        condition: rawNew.condition || 'used_good',
        district: cleanDistrict,
        town: cleanTown,
        images: nextImages,
        attributes: sanitizeServerAttributes(rawNew.attributes),
        status: 'active',
        packageId: activeSub.packageId as any,
        feePaidUgx: 0,
        isFreeListing: false,
        coveredBySubscription: true,
        subscriptionId: activeSub.id,
        subscriptionPackageId: activeSub.packageId,
        paymentProvider: 'package_subscription',
        isPromoted: Boolean(priv.priorityPlacement ?? true),
        isFeatured: Boolean(priv.featuredBadge),
      });
      db.updateListing(replacement.id, { expiresAt: activeSub.expiresAt });
      replacement.expiresAt = activeSub.expiresAt;
      db.recordSubscriptionActivity(ownerId, 'replaces', activeSub.id);
      publicApiCache.clear();
      await pushListingToFirestore(replacement).catch(() => {});
      const summary = db.computeUserSubscriptionSummary(ownerId);
      res.json({ success: true, configured: cfg.configured, replacedId: existing.id, listing: replacement, summary });
      return;
    }

    if (action === 'admin-manage-subscription') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required.' });
        return;
      }
      const result = db.adminManageSubscription({
        actionType: String(body.actionType || '').trim() as any,
        subscriptionId: String(body.subscriptionId || '').trim(),
        userId: String(body.userId || '').trim(),
        packageId: body.packageId ? String(body.packageId).trim() : undefined,
        extendDays: body.extendDays ? Number(body.extendDays) : undefined,
        listingLimit: body.listingLimit ? Number(body.listingLimit) : undefined,
        status: body.status,
        note: body.note ? sanitizeServerText(body.note, 200) : undefined,
        actor,
      });
      if (!result.ok) {
        res.status(400).json({ success: false, error: result.error });
        return;
      }
      publicApiCache.clear();
      res.json({ success: true, configured: cfg.configured, subscription: result.subscription });
      return;
    }

    if (action === 'boost-listing') {
      const id = String(body.id || req.query.id || '').trim();
      const existing = await resolveListingFromStoreOrRemote(id);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Listing not found' });
        return;
      }
      if (!callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'Unauthorized to boost this listing' });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot boost advertisements.' });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: 'Ad posting and boosting permission is currently disabled for your account.' });
        return;
      }
      const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
      const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
      const rawExistingPkg = String(existing.packageId || 'standard').trim();
      const normExistingPkg = rawExistingPkg === 'business' ? 'business_pro' : rawExistingPkg;
      const chosenPkg = pkgMap[normExistingPkg] || pkgMap.standard;
      const isFreeBoost = Boolean((liveSettings as any)?.freeBoostEnabled);
      const rawBoostPrice = typeof chosenPkg?.boostPriceUgx === 'number'
        ? chosenPkg.boostPriceUgx
        : ((liveSettings as any)?.boostPriceUgx ?? 4000);
      const boostPriceUgx = isFreeBoost ? 0 : Math.max(0, Number(rawBoostPrice));
      const durationDays = callerIsAdmin && Number(body.durationDays) > 0
        ? Number(body.durationDays)
        : Math.max(1, Number(liveSettings?.boostBannerDurationDays || 14));

      let verifiedFeeUgx = 0;
      let verifiedTxnId = '';
      let verifiedRef = '';
      if (!callerIsAdmin && !isFreeBoost && boostPriceUgx > 0) {
        const payCheck = await verifyJjumaUpstreamExpress(
          [
            String(body.jjumaTransactionId || ''),
            String(body.jjumaReference || ''),
            String(body.transactionId || ''),
            String(body.reference || ''),
          ],
          boostPriceUgx,
          String(existing.sellerId || actor.id),
          existing.id,
          {
            clientRequestId: String(body.clientRequestId || ''),
            referenceCode: String(body.jjumaReference || body.reference || ''),
          }
        );
        if (!payCheck.verified) {
          res.status(payCheck.replayed ? 409 : 402).json({
            success: false,
            error: payCheck.error || `Verified payment of UGX ${boostPriceUgx.toLocaleString()} required.`
          });
          return;
        }
        verifiedFeeUgx = payCheck.amountUgx;
        verifiedTxnId = payCheck.transactionId;
        verifiedRef = payCheck.reference;
      } else if (callerIsAdmin) {
        verifiedFeeUgx = Number(body.feePaidUgx) || 0;
      }

      const now = new Date();
      const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > now.getTime()
        ? new Date(existing.boostExpiresAt).getTime()
        : now.getTime();
      const boostExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
      const patch: Partial<Advertisement> = {
        isBoosted: true,
        boostedAt: existing.boostedAt || now.toISOString(),
        boostDurationDays: durationDays,
        boostExpiresAt,
        isBannerActive: true,
        feePaidUgx: (Number(existing.feePaidUgx) || 0) + verifiedFeeUgx
      };
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
      if (updated) {
        db.upsertListingFromSync(updated);
        publicApiCache.clear();
        if (cfg.configured) await syncListingToD1(updated).catch(() => false);
        await pushListingToFirestore(updated);
        if (verifiedFeeUgx > 0 && verifiedTxnId) {
          const payId = `pay_boost_${verifiedTxnId}`;
          if (!db.getPayments().some((p) => p.id === payId)) {
            const pay = db.createPayment({
              reference: verifiedRef || verifiedTxnId,
              listingId: existing.id,
              listingTitle: existing.title,
              sellerId: existing.sellerId,
              sellerName: existing.sellerName || actor.name,
              amountUgx: verifiedFeeUgx,
              currency: 'UGX',
              provider: 'jjuma_pay',
              accountOrPhone: existing.paymentPhone || existing.sellerPhone || '',
              status: 'successful',
              packageId: normExistingPkg || 'standard',
              packageName: `Banner Boost (${durationDays} Days)`,
              idempotencyKey: payId,
              notes: `Banner Boost for ${durationDays} days`
            });
            await syncPaymentToD1(pay).catch(() => false);
          }
          db.recordAmbassadorCommission({
            buyerId: existing.sellerId,
            buyerName: existing.sellerName || actor.name,
            paymentId: verifiedTxnId,
            packageId: 'boosted',
            packageName: `Banner Boost (${durationDays} Days)`,
            amountUgx: verifiedFeeUgx,
          });
        }
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }

    if (action === 'admin-banner-toggle') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator access required' });
        return;
      }
      const id = String(body.id || req.query.id || '').trim();
      const existing = await resolveListingFromStoreOrRemote(id);
      if (!existing) {
        res.status(404).json({ success: false, error: 'Listing not found' });
        return;
      }
      let patch: Partial<Advertisement> = {};
      if (body.removeBoost) {
        patch = { isBoosted: false, isBannerActive: false, boostExpiresAt: undefined };
      } else {
        patch.isBannerActive = body.isBannerActive !== undefined ? Boolean(body.isBannerActive) : !existing.isBannerActive;
        if (Number(body.durationDays) > 0) {
          const baseMs = existing.boostExpiresAt && new Date(existing.boostExpiresAt).getTime() > Date.now()
            ? new Date(existing.boostExpiresAt).getTime()
            : Date.now();
          patch.boostExpiresAt = new Date(baseMs + Number(body.durationDays) * 24 * 60 * 60 * 1000).toISOString();
          patch.boostedAt = existing.boostedAt || new Date().toISOString();
          patch.boostDurationDays = Number(body.durationDays);
          patch.isBoosted = true;
        }
      }
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, patch) : null) || db.updateListing(id, patch);
      if (updated) {
        db.upsertListingFromSync(updated);
        publicApiCache.clear();
        if (cfg.configured) await syncListingToD1(updated).catch(() => false);
        await pushListingToFirestore(updated);
      }
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
      return;
    }

    if (action === 'delete-listing') {
      const id = String(body.id || req.query.id || '').trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const existing = db.getListing(id) || (cfg.configured ? await getListingByIdFromD1(id) : null);
      if (existing && !callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only delete your own advertisements.' });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot delete advertisements.' });
        return;
      }
      db.removeListingFromSync(id);
      const ok = await deleteListingFromD1(id);
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    if (action === 'push-item') {
      const type = String(body.type || '').toLowerCase();
      const data = body.data;
      if (!data) {
        res.status(400).json({ success: false, error: 'data is required' });
        return;
      }
      let ok = false;
      if (type === 'category') {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: 'Admin permission required' });
          return;
        }
        db.upsertCategoryFromSync(data);
        ok = await syncCategoryToD1(data);
      } else if (type === 'settings') {
        if (!callerIsAdmin) {
          res.status(403).json({ success: false, error: 'Admin permission required' });
          return;
        }
        db.upsertSettingsFromSync(data);
        ok = await syncSettingsToD1(data);
      } else if (type === 'user') {
        if (!callerIsAdmin && data.id !== actor.id && data.id !== auth.uid) {
          res.status(403).json({ success: false, error: 'Access denied' });
          return;
        }
        const existing = db.getUser(String(data.id));
        if (!callerIsAdmin && ((existing as any)?.accountStatus === 'suspended' || (existing as any)?.accountStatus === 'banned')) {
          res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot modify profile settings.' });
          return;
        }
        if (!callerIsAdmin) {
          const forbiddenSelfKeys = [
            'role',
            'isVerified',
            'verificationStatus',
            'verificationNote',
            'accountStatus',
            'suspensionReason',
            'canAppeal',
            'appealStatus',
            'appealMessage',
            'appealSubmittedAt',
            'appealDecisionNote',
            'appealReviewedAt',
            'permissions',
            'tokensValidAfterSec',
            'avatarR2Key',
            'nationalIdR2Key',
            'allowDocumentUpdate',
            'accountType',
            'referredBy',
            'referred_by',
            'ambassadorSuspended',
            'ambassador_suspended',
            'ambassadorBalance',
            'ambassadorPendingBalance',
            'ambassadorTotalEarned',
          ];
          const attemptedForbidden = forbiddenSelfKeys.find(
            (k) => data[k] !== undefined && JSON.stringify(data[k]) !== JSON.stringify((existing as any)?.[k])
          );
          if (attemptedForbidden) {
            res.status(403).json({ success: false, error: `Forbidden profile field modification: ${attemptedForbidden}` });
            return;
          }
        }
        const nextName = sanitizeServerText(data.name, 120);
        const nextOwnerName = sanitizeServerText(data.ownerFullName, 120);
        const nextBusinessName = sanitizeServerText(data.businessName, 150);
        const nextLocationDetails = sanitizeServerText(data.locationDetails, 200);
        if (
          containsDangerousServerMarkup(nextName) ||
          containsDangerousServerMarkup(nextOwnerName) ||
          containsDangerousServerMarkup(nextBusinessName) ||
          containsDangerousServerMarkup(nextLocationDetails)
        ) {
          res.status(400).json({ success: false, error: 'Invalid characters or markup detected in profile fields.' });
          return;
        }
        const rawPushAvatar = typeof data.avatarUrl === 'string' ? data.avatarUrl.trim() : '';
        const safePushAvatar = rawPushAvatar && isSafeServerMediaUrl(rawPushAvatar) ? rawPushAvatar : (existing?.avatarUrl || '');
        const safeUser = callerIsAdmin
          ? data
          : {
              ...(existing || {}),
              id: existing?.id || auth.uid,
              email: existing?.email || auth.email || '',
              name: nextName || existing?.name || '',
              ownerFullName: nextOwnerName || existing?.ownerFullName || '',
              phone: sanitizeServerText(data.phone, 50) || existing?.phone || '',
              whatsapp: sanitizeServerText(data.whatsapp, 50) || existing?.whatsapp || '',
              region: sanitizeServerText(data.region, 80) || existing?.region || '',
              district: sanitizeServerText(data.district, 100) || existing?.district || '',
              locationDetails: nextLocationDetails || existing?.locationDetails || '',
              businessName: existing?.accountType === 'business' ? (nextBusinessName || existing?.businessName || '') : '',
              avatarUrl: safePushAvatar,
              role: existing?.role || 'seller',
              accountType: existing?.accountType || 'regular',
              isVerified: existing ? Boolean(existing.isVerified) : false,
              accountStatus: existing?.accountStatus || 'active',
              permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true, canContactSellers: true },
              referredBy: existing?.referredBy,
              ambassadorSuspended: existing?.ambassadorSuspended,
            };
        db.upsertUserRecord(safeUser);
        ok = await syncUserToD1(safeUser);
      } else if (type === 'wanted_request') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostWanted === false)) {
          res.status(403).json({ success: false, error: 'Account cannot post wanted requests right now.' });
          return;
        }
        if (data.id) {
          const existingWanted = db.getAllWantedRequestsRaw().find((x) => x.id === String(data.id));
          if (existingWanted && !callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
            res.status(403).json({ success: false, error: 'Access denied to modify another buyer wanted request.' });
            return;
          }
        }
        const wTitle = sanitizeServerText(data.title, 180);
        const wDesc = sanitizeServerText(data.description, 2000);
        if (!wTitle || containsDangerousServerMarkup(wTitle) || containsDangerousServerMarkup(wDesc)) {
          res.status(400).json({ success: false, error: 'Valid wanted request title and safe text are required.' });
          return;
        }
        const w = {
          ...data,
          title: wTitle,
          description: wDesc,
          district: sanitizeServerText(data.district, 100),
          buyerName: sanitizeServerText(data.buyerName || actor.name, 120),
          buyerId: callerIsAdmin ? String(data.buyerId || actor.id) : actor.id,
        };
        db.upsertWantedRequestFromSync(w);
        ok = await syncWantedToD1(w);
      } else if (type === 'report') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned')) {
          res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot submit reports.' });
          return;
        }
        if (data.id) {
          const existingReport = db.getReports().find((x) => x.id === String(data.id));
          if (existingReport && !callerIsAdmin && existingReport.reporterId !== actor.id && existingReport.reporterId !== auth.uid) {
            res.status(403).json({ success: false, error: 'Access denied to modify another user report.' });
            return;
          }
        }
        const repReason = sanitizeServerText(data.reason, 120) || 'other';
        const repDetails = sanitizeServerText(data.details, 1500);
        if (containsDangerousServerMarkup(repReason) || containsDangerousServerMarkup(repDetails)) {
          res.status(400).json({ success: false, error: 'Invalid characters detected in report.' });
          return;
        }
        const r = {
          ...data,
          reason: repReason,
          details: repDetails,
          reporterName: sanitizeServerText(data.reporterName || actor.name, 120),
          reporterId: actor.id,
        };
        db.upsertReportFromSync(r);
        ok = await syncReportToD1(r);
      } else if (type === 'conversation') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canMessage === false)) {
          res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
          return;
        }
        const convId = String(data.id || '').trim();
        const existingConv = convId ? db.getConversation(convId) : undefined;
        if (existingConv) {
          const isExistingParticipant =
            callerIsAdmin ||
            existingConv.buyerId === actor.id ||
            existingConv.sellerId === actor.id ||
            existingConv.buyerId === auth.uid ||
            existingConv.sellerId === auth.uid;
          if (!isExistingParticipant) {
            res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
            return;
          }
        } else if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
          res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
          return;
        }
        const safeConv = existingConv && !callerIsAdmin
          ? { ...data, buyerId: existingConv.buyerId, sellerId: existingConv.sellerId, listingId: existingConv.listingId }
          : data;
        ok = await syncConversationToD1(safeConv);
      } else if (type === 'payment') {
        if (!callerIsAdmin) {
          const payCheck = await verifyJjumaUpstreamExpress(
            [String(data.transactionId || ''), String(data.id || ''), String(data.reference || '')],
            Math.max(100, Number(data.amountUgx || 1000)),
            actor.id,
            data.listingId ? String(data.listingId) : undefined
          );
          if (!payCheck.verified) {
            res.status(payCheck.replayed ? 409 : 402).json({ success: false, error: payCheck.error || 'Payment verification failed.' });
            return;
          }
          ok = await syncPaymentToD1({ ...data, sellerId: actor.id, amountUgx: payCheck.amountUgx, status: 'successful', reference: payCheck.reference });
          if (payCheck.amountUgx > 0) {
            db.recordAmbassadorCommission({
              buyerUser: actor,
              buyerId: actor.id,
              buyerName: actor.name,
              paymentId: payCheck.transactionId || String(data.id || payCheck.reference),
              packageId: String(data.packageId || 'standard'),
              packageName: data.packageName,
              amountUgx: payCheck.amountUgx,
            });
          }
        } else {
          ok = await syncPaymentToD1(data);
        }
      }
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    if (action === 'send-message') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canMessage === false)) {
        res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
        return;
      }
      if (!checkServerRateLimit(`msg:${auth.uid}`, 60, 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Message rate limit exceeded. Please slow down.' });
        return;
      }
      const conversationId = String(body.conversationId || body.id || '').trim().slice(0, 128);
      const text = sanitizeServerText(body.text, 2000);
      if (!conversationId || !text) {
        res.status(400).json({ success: false, error: 'conversationId and text are required.' });
        return;
      }
      if (containsDangerousServerMarkup(text)) {
        res.status(400).json({ success: false, error: 'Invalid characters or markup detected in message.' });
        return;
      }
      const existingLocal = db.getConversations('').find(c => c.id === conversationId);
      const d1List = cfg.configured ? await getConversationsFromD1(callerIsAdmin ? '' : actor.id) : [];
      const existing = d1List.find(c => c.id === conversationId) || existingLocal;
      const now = new Date().toISOString();
      const msgId = String(body.messageId || body.clientMessageId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();
      const newMsg = {
        id: msgId,
        senderId: actor.id,
        senderName: actor.businessName || actor.name || 'User',
        text,
        timestamp: now,
      };
      let targetConv: any;
      if (existing) {
        if (!callerIsAdmin && existing.buyerId !== actor.id && existing.sellerId !== actor.id && existing.buyerId !== auth.uid && existing.sellerId !== auth.uid) {
          res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
          return;
        }
        const prevMsgs = Array.isArray(existing.messages) ? existing.messages : [];
        const hasMsg = prevMsgs.some((m: any) => m?.id === msgId);
        targetConv = {
          ...existing,
          updatedAt: now,
          messages: hasMsg ? prevMsgs : [...prevMsgs, newMsg],
        };
      } else {
        const listingId = String(body.listingId || '').trim();
        let listingTitle = sanitizeServerText(body.listingTitle, 180) || 'Listing Inquiry';
        let listingPrice = Number(body.listingPrice || 0);
        let sellerId = String(body.sellerId || '').trim();
        let sellerName = sanitizeServerText(body.sellerName, 120) || 'Seller';
        if (listingId) {
          const listingObj = db.getListing(listingId) || (cfg.configured ? await getListingByIdFromD1(listingId) : null);
          if (listingObj) {
            if (listingObj.title) listingTitle = String(listingObj.title);
            if (typeof listingObj.price === 'number') listingPrice = Number(listingObj.price);
            if (listingObj.sellerId) sellerId = String(listingObj.sellerId);
            if (listingObj.sellerName) sellerName = String(listingObj.sellerName);
          }
        }
        const buyerId = String(body.buyerId || actor.id).trim() || actor.id;
        const buyerName = sanitizeServerText(body.buyerName || actor.name, 120) || 'Buyer';
        const isParticipant =
          callerIsAdmin ||
          buyerId === actor.id ||
          buyerId === auth.uid ||
          sellerId === actor.id ||
          sellerId === auth.uid;
        if (!isParticipant) {
          res.status(403).json({ success: false, error: 'Access denied to create this conversation.' });
          return;
        }
        targetConv = {
          id: conversationId,
          listingId,
          listingTitle,
          listingPrice,
          buyerId,
          buyerName,
          sellerId: sellerId || 'seller',
          sellerName,
          updatedAt: now,
          messages: [newMsg],
        };
      }
      db.addMessage(conversationId, actor, text);
      if (cfg.configured) {
        await syncConversationToD1(targetConv);
      }
      res.json({ success: true, configured: cfg.configured, conversation: targetConv, message: newMsg });
      return;
    }

    if (action === 'update-wanted') {
      const id = String(body.id || req.query.id || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['active', 'fulfilled', 'closed'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required' });
        return;
      }
      const wantedList = cfg.configured ? await getWantedRequestsFromD1().catch(() => []) : db.getAllWantedRequestsRaw();
      const existingWanted = wantedList.find((w: any) => w?.id === id) || db.getAllWantedRequestsRaw().find((w) => w.id === id);
      if (!existingWanted) {
        res.status(404).json({ success: false, error: 'Wanted request not found' });
        return;
      }
      if (!callerIsAdmin && existingWanted.buyerId !== actor.id && existingWanted.buyerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only update your own wanted request.' });
        return;
      }
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned' || actor.permissions?.canPostWanted === false)) {
        res.status(403).json({ success: false, error: 'Account cannot modify wanted requests right now.' });
        return;
      }
      const updated = (cfg.configured ? await updateWantedStatusInD1(id, status) : null) || { ...existingWanted, status };
      res.json({ success: true, configured: cfg.configured, wantedRequest: updated });
      return;
    }

    if (action === 'update-report') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      const id = String(body.id || req.query.id || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['pending', 'dismissed', 'action_taken', 'resolved'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required' });
        return;
      }
      const updated = cfg.configured ? await updateReportStatusInD1(id, status) : null;
      res.json({ success: Boolean(updated || !cfg.configured), configured: cfg.configured, report: updated });
      return;
    }

    if (action === 'admin-passcode-verify') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcode-verify')) return;
      }
      if (!checkServerRateLimit(`admpass:${auth.uid}:${callerIp}`, 5, 300_000)) {
        res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          retryAfterSec: 300,
          error: 'Too many incorrect passcode attempts. Please wait 5 minutes before trying again.',
        });
        return;
      }
      const candidate = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!candidate || candidate.length > 128) {
        res.status(400).json({ success: false, error: 'Passcode is required.' });
        return;
      }
      const envPasscode = String(process.env.ADMIN_PANEL_PASSCODE || '').trim();
      const list = await loadServerAdminPasscodes();
      let matchedId: string | null = null;
      let matched = false;
      if (envPasscode && constantTimeCompareStrings(candidate, envPasscode)) {
        matched = true;
      } else {
        for (const rec of list) {
          if (!rec.isActive) continue;
          if (verifyAdminPasscodeHash(candidate, rec.passcodeHash)) {
            matched = true;
            matchedId = rec.id;
            break;
          }
        }
      }
      if (!matched) {
        res.status(403).json({ success: false, code: 'INVALID_PASSCODE', error: 'Incorrect admin passcode. Please try again.' });
        return;
      }
      if (matchedId) {
        db.touchAdminPasscodeUsed(matchedId);
        void touchAdminPasscodeUsedInD1(matchedId).catch(() => {});
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      const issued = signAdminUnlockToken(auth, hmacSecret);
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: 'admin',
        action: 'ADMIN_PANEL_UNLOCKED',
        targetType: 'setting',
        targetId: matchedId || 'env_master',
        details: matchedId ? `Unlocked Admin Console using passcode ID ${matchedId}` : 'Unlocked Admin Console using environment passcode',
      });
      void (ucfg.configured
        ? syncAuditLogToD1(logEntry)
        : forwardAuditLogToAccountWorkerExpress(req, logEntry)
      ).catch(() => {});
      res.json({
        success: true,
        configured: true,
        unlockToken: issued.unlockToken,
        expiresAt: issued.expiresAt,
      });
      return;
    }

    if (action === 'admin-passcode-create') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcode-create')) return;
      }
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const existingList = await loadServerAdminPasscodes();
      const isBootstrap = existingList.length === 0 && !envPasscodeConfigured;
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!isBootstrap && !verifyAdminUnlockToken(req.headers['x-admin-passcode-token'], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: 'PASSCODE_REQUIRED', error: 'Unlock the Admin Console with an active passcode before creating additional passcodes.' });
        return;
      }
      const label = sanitizeServerText(body.label || 'Primary Admin Passcode', 60);
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (!label || containsDangerousServerMarkup(label)) {
        res.status(400).json({ success: false, error: 'Valid passcode label (1-60 characters) is required.' });
        return;
      }
      if (passcode.length < 4 || passcode.length > 128) {
        res.status(400).json({ success: false, error: 'Passcode must be between 4 and 128 characters.' });
        return;
      }
      const { passcodeHash, salt } = hashAdminPasscode(passcode);
      const now = new Date().toISOString();
      const record: AdminPasscodeRecord = {
        id: `apc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        label,
        passcodeHash,
        salt,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        createdBy: auth.email,
      };
      if (ucfg.configured) {
        const d1Ok = await insertAdminPasscodeToD1(record);
        if (!d1Ok) {
          res.status(502).json({ success: false, error: 'Failed to save admin passcode to Private Users Cloudflare D1.' });
          return;
        }
        db.upsertAdminPasscodeFromD1(record);
      } else {
        db.createAdminPasscode(record);
      }
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: 'admin',
        action: 'ADMIN_PASSCODE_CREATED',
        targetType: 'setting',
        targetId: record.id,
        details: `Created admin passcode "${label}"`,
      });
      void (ucfg.configured
        ? syncAuditLogToD1(logEntry)
        : forwardAuditLogToAccountWorkerExpress(req, logEntry)
      ).catch(() => {});
      const { passcodeHash: _h, salt: _s, ...safeRecord } = record;
      const issued = isBootstrap ? signAdminUnlockToken(auth, hmacSecret) : null;
      res.status(201).json({
        success: true,
        configured: true,
        passcode: safeRecord,
        ...(issued ? { unlockToken: issued.unlockToken, expiresAt: issued.expiresAt } : {}),
      });
      return;
    }

    if (action === 'admin-passcode-toggle') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcode-toggle')) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers['x-admin-passcode-token'], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' });
        return;
      }
      const id = String(body.id || '').trim();
      if (!id || typeof body.isActive !== 'boolean') {
        res.status(400).json({ success: false, error: 'Valid passcode id and isActive flag are required.' });
        return;
      }
      const list = await loadServerAdminPasscodes();
      const target = list.find((p) => p.id === id);
      if (!target) {
        res.status(404).json({ success: false, error: 'Passcode not found.' });
        return;
      }
      const envPasscodeConfigured = String(process.env.ADMIN_PANEL_PASSCODE || '').trim().length > 0;
      const activeCount = list.filter((p) => p.isActive).length;
      if (!body.isActive && target.isActive && activeCount <= 1 && !envPasscodeConfigured) {
        res.status(400).json({
          success: false,
          error: 'Cannot disable the only active passcode. Create another passcode first or delete this one.',
        });
        return;
      }
      if (ucfg.configured) {
        const ok = await toggleAdminPasscodeInD1(id, body.isActive);
        if (!ok) {
          res.status(502).json({ success: false, error: 'Failed to update passcode in Private Users Cloudflare D1.' });
          return;
        }
      }
      const updated = db.toggleAdminPasscode(id, body.isActive) || { ...target, isActive: body.isActive, updatedAt: new Date().toISOString() };
      const { passcodeHash: _h, salt: _s, ...safe } = updated;
      res.json({ success: true, configured: true, passcode: safe });
      return;
    }

    if (action === 'admin-passcode-delete') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const ucfg = getUsersD1Config();
      if (!ucfg.configured) {
        if (await tryProxyToAccountWorker(req, res, 'admin-passcode-delete')) return;
      }
      const hmacSecret = await resolveServerAdminHmacSecret();
      if (!verifyAdminUnlockToken(req.headers['x-admin-passcode-token'], auth, hmacSecret)) {
        res.status(403).json({ success: false, code: 'PASSCODE_REQUIRED', error: 'Admin panel unlock session expired or invalid.' });
        return;
      }
      const id = String(body.id || req.query.id || '').trim();
      if (!id) {
        res.status(400).json({ success: false, error: 'Passcode id is required.' });
        return;
      }
      if (ucfg.configured) {
        const ok = await deleteAdminPasscodeFromD1(id);
        if (!ok) {
          res.status(502).json({ success: false, error: 'Failed to delete passcode from Private Users Cloudflare D1.' });
          return;
        }
      }
      db.deleteAdminPasscode(id);
      const logEntry = db.addAuditLog({
        actorId: auth.uid,
        actorName: actor.name || auth.email,
        actorRole: 'admin',
        action: 'ADMIN_PASSCODE_DELETED',
        targetType: 'setting',
        targetId: id,
        details: `Deleted admin passcode ${id}`,
      });
      void (ucfg.configured
        ? syncAuditLogToD1(logEntry)
        : forwardAuditLogToAccountWorkerExpress(req, logEntry)
      ).catch(() => {});
      res.json({ success: true, configured: true, deletedId: id });
      return;
    }

    if (action === 'cleanup-public-d1-private-tables') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const result = await cleanupPrivateAdminTablesInPublicD1();
      res.status(result.success || !result.configured ? 200 : 502).json(result);
      return;
    }

    if (action === 'ambassador-sync-referral') {
      const userId = actor.id;
      let refRec = null;
      if (actor.referredBy) {
        refRec = db.ensureAmbassadorReferral(actor);
      }
      res.json({
        success: true,
        configured: cfg.configured,
        referred: Boolean(refRec || db.getAdminAmbassadorOverview().referrals.some((r) => r.referredUserId === userId)),
      });
      return;
    }

    if (action === 'ambassador-payout-quote') {
      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = toExpressJjumaNetwork(body.network);
      const userPhone = normalizeExpressUgPhone(actor.phone || '');
      const networksRes = await fetchExpressJjumaMobileNetworks();
      let quoteRes: any = null;
      if (amountUgx > 0 && userPhone.replace(/\D/g, '').length >= 9) {
        quoteRes = await fetchExpressJjumaPayoutQuote({
          amount: amountUgx,
          network,
          phone: userPhone,
          name: actor.name || auth.name || 'Kumpi Ambassador',
        });
      }
      res.json({
        success: true,
        configured: Boolean(JJUMA_CONFIG.payoutSecretKey),
        supportedNetworks: networksRes.ok ? networksRes.networks : ['MTN', 'AIRTEL'],
        networksCheckedLive: Boolean(networksRes.ok),
        quote: quoteRes?.ok ? quoteRes.data : null,
        quoteError: quoteRes && !quoteRes.ok ? quoteRes.error : undefined,
      });
      return;
    }

    if (action === 'ambassador-withdraw') {
      if (!checkServerRateLimit(`amb_with:${actor.id}`, 5, 5 * 60 * 1000)) {
        res.status(429).json({ success: false, error: 'Too many withdrawal attempts. Please wait a few minutes.' });
        return;
      }
      if (actor.accountStatus === 'suspended' || actor.accountStatus === 'banned') {
        res.status(403).json({ success: false, error: 'Suspended or banned accounts cannot request withdrawals.' });
        return;
      }
      const userPhone = normalizeExpressUgPhone(actor.phone || '');
      const userPhoneDigits = userPhone.replace(/\D/g, '');
      if (!userPhone || userPhoneDigits.length < 9) {
        res.status(400).json({
          success: false,
          code: 'REGISTERED_PHONE_REQUIRED',
          error: 'Add a valid registered phone number to your Kumpi account before requesting a withdrawal.',
        });
        return;
      }
      const requestedWithdrawalPhone = String(body.userPhone || body.phone || '').trim();
      if (requestedWithdrawalPhone) {
        const reqDigits = normalizeExpressUgPhone(requestedWithdrawalPhone).replace(/\D/g, '');
        if (!reqDigits || reqDigits.slice(-9) !== userPhoneDigits.slice(-9)) {
          res.status(400).json({
            success: false,
            code: 'WITHDRAWAL_PHONE_MISMATCH',
            error: 'Withdrawal phone number must match your registered profile phone number and cannot be edited on the withdrawal page.',
          });
          return;
        }
      }

      const amountUgx = Math.floor(Number(body.amountUgx || 0));
      const network = body.network === 'airtel_money' ? 'airtel_money' : 'mtn_momo';
      const fallbackMerchantRef = `amb_with_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const idempotencyKey = sanitizeExpressIdempotencyKey(body.idempotencyKey, fallbackMerchantRef);

      const settings = db.getSettings();
      const actorPinHash = (actor as any).walletPinHash;
      if (actorPinHash) {
        const pin = String(body.walletPin || '').trim();
        if (!pin || !verifyWalletPinHash(pin, actorPinHash)) {
          res.status(403).json({ success: false, error: 'Incorrect or missing Wallet PIN.' });
          return;
        }
      }

      const breakdown = calculateWithdrawalBreakdown(
        amountUgx,
        settings.withdrawalTariffBands,
        settings.withdrawalMarkupPercent
      );
      if (!breakdown.valid) {
        res.status(400).json({ success: false, error: breakdown.reason || 'Invalid withdrawal amount or tariff band.' });
        return;
      }

      const feeUgx = breakdown.totalFeeUgx;
      const netAmountUgx = breakdown.netAmountUgx;
      const requireManualApproval = settings.ambassadorRequireManualApproval !== false;
      const payoutSecretKey = JJUMA_CONFIG.payoutSecretKey;

      let nextStatus: 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed' | 'cancelled' = 'pending';
      let payoutStatus = '';
      let jjumaReference = '';
      let jjumaFailureReason = '';
      let jjumaFeeUgx: number | undefined;
      let jjumaTestMode = false;
      let adminNote = '';
      let instantFailureStatusCode = 0;
      let instantFailureCode = '';

      if (!payoutSecretKey) {
        adminNote = requireManualApproval
          ? 'Awaiting administrator approval. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts.'
          : 'Queued as pending payout. Configure JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY to enable JjumaPay Third-Party Payouts.';
      } else if (requireManualApproval) {
        adminNote = 'Awaiting administrator approval before JjumaPay payout disbursement.';
      } else {
        const preCheck = db.getAmbassadorDashboard(actor.id);
        if (settings.ambassadorProgramEnabled === false) {
          res.status(403).json({ success: false, error: 'The Ambassador Program is currently disabled by administrator.' });
          return;
        }
        if (preCheck.ambassadorSuspended) {
          res.status(403).json({ success: false, error: 'Your ambassador account has been suspended by an administrator.' });
          return;
        }
        const minW = Math.max(500, Number(settings.ambassadorMinWithdrawalUgx ?? 10000));
        if (
          breakdown.amountUgx >= minW &&
          breakdown.netAmountUgx > 0 &&
          breakdown.amountUgx <= preCheck.stats.availableBalanceUgx &&
          !preCheck.withdrawals.some((w) => ['pending', 'approved', 'processing'].includes(w.status)) &&
          !preCheck.withdrawals.some((w) => w.transactionRef === idempotencyKey)
        ) {
          const payoutResult = await createExpressJjumaPayout({
            idempotencyKey,
            amount: netAmountUgx,
            merchantReference: fallbackMerchantRef,
            narration: 'Kumpi Market Ambassador Commission Payout',
            metadata: {
              user_id: actor.id,
              gross_amount_ugx: amountUgx,
              platform_fee_ugx: feeUgx,
            },
            network: toExpressJjumaNetwork(network),
            phone: userPhone,
            name: actor.name || auth.name || 'Kumpi Ambassador',
          });

          if (payoutResult.outcomeUnknown) {
            nextStatus = 'processing';
            payoutStatus = 'outcome_unknown';
            jjumaReference = String(payoutResult.data?.id || payoutResult.data?.reference || '');
            adminNote =
              'JjumaPay payout outcome unconfirmed due to network/gateway timeout. Funds remain safely reserved — check status using the same reference before retrying.';
          } else if (!payoutResult.ok) {
            const d = payoutResult.data || {};
            nextStatus = 'failed';
            payoutStatus = String(d.payout_status || 'failed');
            jjumaReference = String(d.id || d.reference || d.merchant_reference || '');
            jjumaFailureReason = sanitizeServerText(
              payoutResult.error || d.failure_reason || d.message || 'JjumaPay declined the payout request. Your wallet balance has been returned.',
              280
            );
            adminNote = jjumaFailureReason;
            instantFailureStatusCode =
              payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502;
            instantFailureCode = String(payoutResult.code || '');
          } else if (payoutResult.testMode) {
            nextStatus = 'pending';
            payoutStatus = 'validated_test_mode';
            jjumaTestMode = true;
            const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
            if (Number.isFinite(qFee)) jjumaFeeUgx = qFee;
            adminNote = 'Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.';
          } else {
            const d = payoutResult.data || {};
            const mapped = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
            jjumaReference = String(d.id || d.reference || d.merchant_reference || '');
            payoutStatus = String(d.payout_status || '');
            if (typeof d.total_fee === 'number') jjumaFeeUgx = d.total_fee;
            if (['failed', 'rejected', 'cancelled'].includes(mapped)) {
              nextStatus = mapped;
              jjumaFailureReason = sanitizeServerText(
                d.failure_reason || d.reason || d.message || d.error || 'JjumaPay rejected this payout. Your wallet balance has been returned.',
                280
              );
              adminNote = jjumaFailureReason;
              instantFailureStatusCode = 400;
            } else {
              nextStatus = mapped;
              if (nextStatus !== 'paid') {
                adminNote = sanitizeServerText(
                  d.message || payoutResult.raw?.message || `Submitted to JjumaPay (${d.status || 'processing'}). Final confirmation follows by webhook.`,
                  280
                );
              }
            }
          }
        }
      }

      const result = db.requestAmbassadorWithdrawal({
        userId: actor.id,
        userName: actor.name || auth.name || 'Ambassador',
        userPhone,
        network,
        amountUgx,
        idempotencyKey,
        walletPin: body.walletPin ? String(body.walletPin) : undefined,
        status: nextStatus,
        payoutStatus,
        jjumaReference,
        jjumaFailureReason,
        jjumaFeeUgx,
        jjumaTestMode,
        adminNote,
      });
      if (!result.ok) {
        res.status(result.statusCode || 400).json({ success: false, error: result.error });
        return;
      }
      if (instantFailureStatusCode > 0) {
        res.status(instantFailureStatusCode).json({
          success: false,
          error: jjumaFailureReason || 'JjumaPay declined the payout request. Your wallet balance has been returned.',
          code: instantFailureCode || undefined,
          fundsRestored: true,
          withdrawal: result.withdrawal,
          ...(result.dashboard || {}),
        });
        return;
      }
      res.status(201).json({
        success: true,
        configured: cfg.configured,
        withdrawal: result.withdrawal,
        ...(result.dashboard || {}),
      });
      return;
    }

    if (action === 'admin-ambassador-manage') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Administrator permission required.' });
        return;
      }
      const operation = String(body.operation || body.actionType || '').trim().toLowerCase();

      if (operation === 'disburse_jjuma') {
        const withdrawalId = String(body.withdrawalId || '').trim();
        if (!withdrawalId) {
          res.status(400).json({ success: false, error: 'withdrawalId is required.' });
          return;
        }
        const w = db.getAmbassadorWithdrawalById(withdrawalId);
        if (!w) {
          res.status(404).json({ success: false, error: 'Withdrawal request not found.' });
          return;
        }
        if (!['pending', 'approved'].includes(w.status)) {
          res.status(409).json({ success: false, error: `Cannot initiate JjumaPay payout for withdrawal in "${w.status}" status.` });
          return;
        }
        if (!JJUMA_CONFIG.payoutSecretKey) {
          res.status(503).json({ success: false, error: 'JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured on the server.' });
          return;
        }
        const idempotencyKey = sanitizeExpressIdempotencyKey(w.transactionRef, w.id);
        const netAmt = Math.max(0, Number(w.netAmountUgx ?? (w.amountUgx - (w.feeUgx ?? 0))));
        const payoutResult = await createExpressJjumaPayout({
          idempotencyKey,
          amount: netAmt,
          merchantReference: w.id,
          narration: sanitizeServerText(body.adminNote || 'Kumpi Market Ambassador Commission Payout', 140),
          metadata: { withdrawal_id: w.id, user_id: w.userId, approved_by: actor.id },
          network: toExpressJjumaNetwork(w.network),
          phone: normalizeExpressUgPhone(w.userPhone),
          name: w.userName || 'Kumpi Ambassador',
        });

        if (payoutResult.outcomeUnknown) {
          const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: 'processing',
            payoutStatus: 'outcome_unknown',
            jjumaReference: String(payoutResult.data?.id || payoutResult.data?.reference || w.jjumaReference || ''),
            adminNote: 'JjumaPay payout outcome unconfirmed after dispatch. Click "Check Jjuma Status" to verify before taking further action.',
            actorId: actor.id,
            actorName: actor.name || auth.email || 'Admin',
          });
          res.json({ success: rec.ok, withdrawal: rec.withdrawal, outcomeUnknown: true, configured: cfg.configured });
          return;
        }
        if (!payoutResult.ok) {
          const d = payoutResult.data || {};
          const failReason = sanitizeServerText(
            payoutResult.error || d.failure_reason || d.message || 'JjumaPay declined the payout disbursement.',
            280
          );
          const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: 'failed',
            payoutStatus: String(d.payout_status || 'failed'),
            jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
            jjumaFailureReason: failReason,
            adminNote: failReason,
            actorId: actor.id,
            actorName: actor.name || auth.email || 'Admin',
          });
          res.status(payoutResult.statusCode >= 400 && payoutResult.statusCode < 500 ? payoutResult.statusCode : 502).json({
            success: false,
            error: failReason,
            code: payoutResult.code,
            fundsRestored: true,
            withdrawal: rec.withdrawal,
          });
          return;
        }
        if (payoutResult.testMode) {
          const qFee = Number(payoutResult.raw?.quote?.total_fee ?? payoutResult.data?.total_fee);
          const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
            withdrawalId: w.id,
            nextStatus: 'approved',
            payoutStatus: 'validated_test_mode',
            jjumaFeeUgx: Number.isFinite(qFee) ? qFee : w.jjumaFeeUgx,
            adminNote: 'Validated with JjumaPay test key (test_mode=true). No live Mobile Money transfer was executed.',
            actorId: actor.id,
            actorName: actor.name || auth.email || 'Admin',
          });
          res.json({ success: rec.ok, withdrawal: rec.withdrawal, testMode: true, configured: cfg.configured });
          return;
        }
        const d = payoutResult.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureReason =
          d.failure_reason ||
          d.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : undefined);
        const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: w.id,
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ''),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
          jjumaFailureReason: failureReason ? sanitizeServerText(failureReason, 280) : undefined,
          jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeServerText(failureReason || body.adminNote || d.message || payoutResult.raw?.message || w.adminNote || '', 280),
          actorId: actor.id,
          actorName: actor.name || auth.email || 'Admin',
        });
        res.json({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          fundsRestored: ['failed', 'rejected', 'cancelled'].includes(nextSt),
          configured: cfg.configured,
        });
        return;
      }

      if (operation === 'sync_withdrawal_status') {
        const withdrawalId = String(body.withdrawalId || '').trim();
        if (!withdrawalId) {
          res.status(400).json({ success: false, error: 'withdrawalId is required.' });
          return;
        }
        const w = db.getAmbassadorWithdrawalById(withdrawalId);
        if (!w) {
          res.status(404).json({ success: false, error: 'Withdrawal request not found.' });
          return;
        }
        if (!JJUMA_CONFIG.payoutSecretKey) {
          res.status(503).json({ success: false, error: 'JJUMA_SECRET_KEY / JJUMA_PAYOUT_SECRET_KEY is not configured.' });
          return;
        }
        const candidates = Array.from(
          new Set([w.jjumaReference, w.id, w.transactionRef].map((v) => String(v || '').trim()).filter(Boolean))
        );
        let lookup = await lookupExpressJjumaPayout(candidates[0] || w.id, 'payout');
        for (let i = 1; i < candidates.length && !lookup.ok; i++) {
          lookup = await lookupExpressJjumaPayout(candidates[i], 'payout');
        }
        if (!lookup.ok) {
          res.status(502).json({ success: false, error: lookup.error || 'Could not retrieve payout status from JjumaPay.' });
          return;
        }
        const d = lookup.data || {};
        const nextSt = mapExpressJjumaPayoutStatus(d.status, d.provider_confirmed, d.payout_status);
        const failureReason =
          d.failure_reason ||
          d.reason ||
          (['failed', 'rejected', 'cancelled'].includes(nextSt) ? (d.message || d.error || 'Payout failed at JjumaPay') : undefined);
        const rec = db.reconcileAmbassadorWithdrawalFromJjuma({
          withdrawalId: w.id,
          nextStatus: nextSt,
          payoutStatus: String(d.payout_status || ''),
          jjumaReference: String(d.id || d.reference || w.jjumaReference || ''),
          jjumaFailureReason: failureReason ? sanitizeServerText(failureReason, 280) : undefined,
          jjumaFeeUgx: typeof d.total_fee === 'number' ? d.total_fee : w.jjumaFeeUgx,
          adminNote: sanitizeServerText(failureReason || d.message || w.adminNote || '', 280),
          actorId: actor.id,
          actorName: actor.name || auth.email || 'Admin',
        });
        res.json({
          success: rec.ok,
          withdrawal: rec.withdrawal,
          ignored: rec.ignored,
          fundsRestored: ['failed', 'rejected', 'cancelled'].includes(nextSt),
          configured: cfg.configured,
        });
        return;
      }

      const result = db.adminManageAmbassador({
        operation,
        actorId: actor.id,
        actorName: actor.name || auth.email || 'Admin',
        userId: body.userId ? String(body.userId) : undefined,
        commissionId: body.commissionId ? String(body.commissionId) : undefined,
        withdrawalId: body.withdrawalId ? String(body.withdrawalId) : undefined,
        reason: body.reason ? sanitizeServerText(body.reason, 300) : undefined,
        adminNote: body.adminNote ? sanitizeServerText(body.adminNote, 300) : undefined,
        jjumaReference: body.jjumaReference || body.transactionRef ? sanitizeServerText(body.jjumaReference || body.transactionRef, 120) : undefined,
      });
      if (!result.ok) {
        res.status(result.statusCode || 400).json({ success: false, error: result.error });
        return;
      }
      if (result.userId && typeof result.ambassadorSuspended === 'boolean') {
        const u = db.getUser(String(result.userId));
        if (u) await syncUserToD1(u).catch(() => false);
      }
      res.json({ ...result, configured: cfg.configured });
      return;
    }

    if (!callerIsAdmin) {
      res.status(403).json({ success: false, error: 'Admin permission required for snapshot sync.' });
      return;
    }

    if (action === 'sync') {
      await syncFirebaseAndBackend();
    }

    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers().map(sanitizeUserForResponse),
      wantedRequests: db.getAllWantedRequestsRaw(),
      reports: db.getReports(),
      ...(body.snapshot || {}),
    };

    if (action === 'export-sql') {
      const sql = exportSnapshotAsSqliteDump(snapshot);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.status(200).send(sql);
      return;
    }

    const result = await syncSnapshotToD1(snapshot);
    res.status(result.success || !result.configured ? 200 : 502).json(result);
  });

  // Catch-all for unhandled /api/* routes
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Explicit PWA Service Worker & Manifest routes to ensure correct MIME types
  app.get('/sw.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const publicSw = path.resolve(process.cwd(), 'public/sw.js');
    const distSw = path.resolve(process.cwd(), 'dist/sw.js');
    if (process.env.NODE_ENV !== 'production' && fs.existsSync(publicSw)) {
      res.sendFile(publicSw);
    } else if (fs.existsSync(distSw)) {
      res.sendFile(distSw);
    } else if (fs.existsSync(publicSw)) {
      res.sendFile(publicSw);
    } else {
      res.type('text/javascript').send('self.addEventListener("install", () => self.skipWaiting());\nself.addEventListener("activate", (e) => e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => self.registration.unregister())));\n');
    }
  });

  app.get(['/manifest.webmanifest', '/manifest.json'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.sendFile(path.resolve(process.cwd(), 'public/manifest.webmanifest'));
  });

  app.get(['/kumpi-market.apk', '/KumpiMarketUganda.apk'], (_req: Request, res: Response) => {
    const publicPrimary = path.resolve(process.cwd(), 'public/KumpiMarketUganda.apk');
    const publicAlias = path.resolve(process.cwd(), 'public/kumpi-market.apk');
    const distPrimary = path.resolve(process.cwd(), 'dist/KumpiMarketUganda.apk');
    const apkPath = fs.existsSync(publicPrimary)
      ? publicPrimary
      : fs.existsSync(distPrimary)
        ? distPrimary
        : publicAlias;
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="KumpiMarketUganda.apk"');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(apkPath);
  });

  // --- Vite Dev Middleware or Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      maxAge: '1y',
      immutable: true,
      etag: true,
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('.webmanifest') ||
          filePath.endsWith('manifest.json') ||
          filePath.endsWith('version.json') ||
          filePath.endsWith('.apk')
        ) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      }
    }));
    app.get('*', async (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      const adId = typeof req.query.ad === 'string' ? req.query.ad.trim() : '';
      let htmlPath = path.join(distPath, 'index.html');
      if (!fs.existsSync(htmlPath)) {
        htmlPath = path.resolve(process.cwd(), 'index.html');
      }

      try {
        let html = fs.readFileSync(htmlPath, 'utf8');
        if (adId) {
          let listing: any = null;
          try {
            listing = await resolveListingFromStoreOrRemote(adId);
          } catch {}
          if (listing && String(listing.status || '').toLowerCase() === 'active' && !isListingSellerRestricted(listing)) {
            const priceDisplay = listing.price ? Number(listing.price).toLocaleString() : 'Negotiable';
            const title = `${listing.title} - UGX ${priceDisplay} | Kumpi Market Uganda`;
            const description = `Buy ${listing.title} for UGX ${priceDisplay} (${listing.priceType || 'negotiable'}) in ${listing.district || 'Uganda'}. Connect directly with verified sellers on Kumpi Market Uganda.`;
            const canonicalOrigin = 'https://www.kumpimarketuganda.com';
            const fallbackImage = `${canonicalOrigin}/assets/aistudio/Gradient_Circular_Commerce_Emblem_8bbda444.png`;
            const resolveServerShareImageUrl = (rawVal: unknown): string => {
              if (typeof rawVal !== 'string') return '';
              const trimmed = rawVal.trim();
              if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';
              if (/^(?:data|blob|javascript|vbscript):/i.test(trimmed)) return '';
              const uploadsIdx = trimmed.indexOf('/api/uploads?key=');
              if (uploadsIdx !== -1) {
                const suffix = trimmed.slice(uploadsIdx);
                const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
                if (!rawKey || rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) return '';
                return `${canonicalOrigin}${suffix}`;
              }
              if (trimmed.startsWith('kyc/') || trimmed.startsWith('avatars/')) return '';
              if (trimmed.startsWith('listings/')) {
                return `${canonicalOrigin}/api/uploads?key=${encodeURIComponent(trimmed)}`;
              }
              if (trimmed.startsWith('api/uploads')) {
                return `${canonicalOrigin}/${trimmed}`;
              }
              if (trimmed.startsWith('/')) {
                return trimmed.startsWith('//') ? '' : `${canonicalOrigin}${trimmed}`;
              }
              if (!isSafeServerMediaUrl(trimmed)) return '';
              try {
                const parsed = new URL(trimmed);
                const host = parsed.hostname.toLowerCase();
                if (host === 'kumpimarketuganda.com' || host === 'www.kumpimarketuganda.com') {
                  return `${canonicalOrigin}${parsed.pathname}${parsed.search}`;
                }
                return parsed.protocol === 'http:' ? `https://${parsed.host}${parsed.pathname}${parsed.search}` : parsed.toString();
              } catch {
                return '';
              }
            };

            const images = Array.isArray(listing.images) ? listing.images : [];
            let resolvedImg = '';
            for (const candidate of images) {
              resolvedImg = resolveServerShareImageUrl(candidate);
              if (resolvedImg) break;
            }
            const isListingPhoto = Boolean(resolvedImg);
            const image = resolvedImg || fallbackImage;
            const lowerImg = image.toLowerCase();
            const imageMime = lowerImg.includes('.png')
              ? 'image/png'
              : lowerImg.includes('.webp')
                ? 'image/webp'
                : lowerImg.includes('.gif')
                  ? 'image/gif'
                  : 'image/jpeg';
            const imageWidth = isListingPhoto ? '1080' : '1254';
            const imageHeight = isListingPhoto ? '810' : '1254';
            const url = `${canonicalOrigin}/?ad=${encodeURIComponent(adId)}`;

            const esc = (s: string) =>
              String(s || '')
                .replace(/&/g, '&amp;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            const titleText = String(listing.title || 'Kumpi Market Uganda');

            html = html
              .replace(/<title>.*?<\/title>/i, `<title>${esc(title)}</title>`)
              .replace(/<meta name="description" content=".*?"\s*\/?>/i, `<meta name="description" content="${esc(description)}" />`)
              .replace(/<link rel="canonical" href=".*?"\s*\/?>/i, `<link rel="canonical" href="${esc(url)}" />`)
              .replace(/<meta property="og:title" content=".*?"\s*\/?>/i, `<meta property="og:title" content="${esc(title)}" />`)
              .replace(/<meta property="og:description" content=".*?"\s*\/?>/i, `<meta property="og:description" content="${esc(description)}" />`)
              .replace(/<meta property="og:type" content=".*?"\s*\/?>/i, `<meta property="og:type" content="product" />`)
              .replace(/<meta property="og:image" content=".*?"\s*\/?>/i, `<meta property="og:image" content="${esc(image)}" />`)
              .replace(/<meta property="og:image:secure_url" content=".*?"\s*\/?>/i, `<meta property="og:image:secure_url" content="${esc(image)}" />`)
              .replace(/<meta property="og:image:type" content=".*?"\s*\/?>/i, `<meta property="og:image:type" content="${esc(imageMime)}" />`)
              .replace(/<meta property="og:image:width" content=".*?"\s*\/?>/i, `<meta property="og:image:width" content="${esc(imageWidth)}" />`)
              .replace(/<meta property="og:image:height" content=".*?"\s*\/?>/i, `<meta property="og:image:height" content="${esc(imageHeight)}" />`)
              .replace(/<meta property="og:image:alt" content=".*?"\s*\/?>/i, `<meta property="og:image:alt" content="${esc(titleText)}" />`)
              .replace(/<meta property="og:url" content=".*?"\s*\/?>/i, `<meta property="og:url" content="${esc(url)}" />`)
              .replace(/<meta name="twitter:url" content=".*?"\s*\/?>/i, `<meta name="twitter:url" content="${esc(url)}" />`)
              .replace(/<meta name="twitter:title" content=".*?"\s*\/?>/i, `<meta name="twitter:title" content="${esc(title)}" />`)
              .replace(/<meta name="twitter:description" content=".*?"\s*\/?>/i, `<meta name="twitter:description" content="${esc(description)}" />`)
              .replace(/<meta name="twitter:image" content=".*?"\s*\/?>/i, `<meta name="twitter:image" content="${esc(image)}" />`)
              .replace(/<meta name="twitter:image:alt" content=".*?"\s*\/?>/i, `<meta name="twitter:image:alt" content="${esc(titleText)}" />`);
          }
        }
        res.send(html);
      } catch {
        res.sendFile(htmlPath);
      }
    });
  }

  // Flush buffered listing/banner interaction metrics cleanly every 2 minutes
  setInterval(() => {
    void flushBufferedMetricsToStoreAndD1().catch(() => {});
  }, 2 * 60 * 1000);

  // Background job: purge expired ads and refresh single-pull Cloudflare cache every 5 minutes
  setInterval(async () => {
    try {
      await purgeExpiredListingsAll(false);
      await syncFirebaseAndBackend(false);
    } catch (e) {
      console.error('Scheduled purge error:', e);
    }
  }, CLOUDFLARE_CACHE_TTL_MS);

  // Global error handler — prevents stack trace or internal path leakage
  app.use((err: any, _req: Request, res: Response, _next: any) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ success: false, error: 'Request payload too large.' });
      return;
    }
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      res.status(400).json({ success: false, error: 'Malformed JSON request body.' });
      return;
    }
    res.status(500).json({ success: false, error: 'Internal server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FindIt Market Server running on port ${PORT}`);
    purgeExpiredListingsAll(false)
      .then(() => syncFirebaseAndBackend(true))
      .catch(e => console.warn('Startup purge/sync notice:', e));
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
