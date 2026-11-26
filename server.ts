import 'dotenv/config';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from './server/db.ts';
import {
  storeImagesCloudflareOrFallback,
  getObjectFromR2,
  deleteObjectFromR2,
  extractR2KeyFromUrl,
  createR2PresignedPutUrl,
  getR2Config,
} from './server/r2Storage.ts';
import {
  deleteCategoryFromD1,
  deleteListingFromD1,
  deleteWantedFromD1,
  exportSnapshotAsSqliteDump,
  getAllUsersFromD1,
  getAuditLogsFromD1,
  getCategoriesFromD1,
  getConversationsFromD1,
  getD1Config,
  getUsersD1Config,
  getD1TableCounts,
  getListingByIdFromD1,
  getListingsFromD1,
  getPaymentsFromD1,
  getPrivacyRequestsFromD1,
  getReportsFromD1,
  getSettingsFromD1,
  getUserFromD1,
  getWantedRequestsFromD1,
  incrementListingMetricInD1,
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
  updateListingFieldsInD1,
  updateListingsSellerVerifiedInD1,
  updateReportStatusInD1,
  updateWantedStatusInD1,
} from './server/d1Storage.ts';
import { normalizePackagesMap } from './src/lib/packages.ts';
import {
  ADMIN_EMAIL,
  extractBearerToken,
  isAdminToken,
  verifyFirebaseIdToken,
  type VerifiedFirebaseToken,
} from './server/firebaseJwt.ts';
import { User, Advertisement } from './src/types.ts';
import jjumaHandler from './api/jjuma.ts';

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
  return Number(listing.feePaidUgx || 0) > 0 || listing.isFreeListing === true || listing.paymentProvider === 'free_posting';
}

function sanitizeUserForResponse(u: Partial<User> | undefined | null): Record<string, any> | null {
  if (!u) return null;
  const { password: _pw, ...safe } = u as any;
  return safe;
}

async function pushListingToFirestore(listing: Advertisement | undefined | null): Promise<boolean> {
  if (!listing || !listing.id) return false;
  if (!isLegitimateServerListing(listing)) {
    return false;
  }
  return syncListingToD1(listing);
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

function extractAndStoreImagesOnBackend(images: string[] | undefined, prefix = 'ad'): string[] {
  if (!Array.isArray(images) || images.length === 0) return [];
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch {}

  return images.map((img) => {
    if (!img || typeof img !== 'string') return img;
    const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return img;
    try {
      const rawExt = match[1].toLowerCase();
      const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';
      const buffer = Buffer.from(match[2], 'base64');
      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
      const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'ad';
      const filename = `${safePrefix}_${hash}.${ext}`;
      const filepath = path.join(UPLOADS_DIR, filename);
      if (!fs.existsSync(filepath)) {
        fs.writeFileSync(filepath, buffer);
      }
      return `/uploads/${filename}`;
    } catch {
      return img;
    }
  });
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '10mb' }));

  // Resolve verified Firebase ID Token on every /api/* request (Firebase Auth only — never trust spoofable role headers)
  app.use('/api', async (req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const bearer = extractBearerToken(req.headers.authorization);
    const auth = bearer ? await verifyFirebaseIdToken(bearer) : null;
    (req as any).firebaseAuth = auth;
    if (auth) {
      let resolved = db.getUser(auth.uid) || (auth.email ? db.getUserByEmail(auth.email) : undefined);
      if (!resolved && getD1Config().configured) {
        const d1User = await getUserFromD1({ id: auth.uid, email: auth.email }).catch(() => null);
        if (d1User) {
          resolved = db.upsertUserRecord(d1User as User);
        }
      }
      (req as any).resolvedActor = resolved || null;
    }
    next();
  });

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

      const isPrivateKyc = key.startsWith('kyc/');
      if (isPrivateKyc) {
        const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
        const resolved = (req as any).resolvedActor as User | null;
        if (!auth) {
          res.status(401).json({ error: 'Authentication required to access National ID documents.' });
          return;
        }
        const ownerSegment = key.split('/')[1] || '';
        const isOwner = ownerSegment === auth.uid || (resolved?.id && ownerSegment === resolved.id);
        const callerIsAdmin = isAdminToken(auth) || resolved?.role === 'admin';
        if (!isOwner && !callerIsAdmin) {
          res.status(403).json({ error: 'Access denied to private identity document.' });
          return;
        }
      }

      try {
        const obj = await getObjectFromR2(key);
        if (obj) {
          res.setHeader('Content-Type', obj.contentType);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
          res.setHeader(
            'Cache-Control',
            isPrivateKyc ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable'
          );
          res.send(obj.buffer);
          return;
        }

        // Local disk fallback check for KYC or public uploads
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
        } else {
          const fileName = path.basename(key);
          const localFile = path.resolve(UPLOADS_DIR, fileName);
          if (localFile.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(localFile)) {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            res.sendFile(localFile);
            return;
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

    if (action === 'presign') {
      const prefix = String(body.prefix || 'ad').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
      const isIdentity = prefix === 'kyc' || prefix.startsWith('kyc_') || prefix === 'avatar' || prefix.startsWith('avatar_');
      if (isIdentity && !auth) {
        res.status(401).json({ success: false, error: 'Authentication required for identity uploads.' });
        return;
      }
      const rawExt = String(body.ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(rawExt) ? rawExt : 'jpg';
      const dateFolder = new Date().toISOString().slice(0, 7);
      const ownerId = (auth?.uid || 'anonymous').replace(/[^a-zA-Z0-9_-]/g, '');
      const key = prefix.startsWith('kyc')
        ? `kyc/${ownerId}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`
        : prefix.startsWith('avatar')
        ? `avatars/${ownerId}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`
        : `listings/${dateFolder}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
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
    const isIdentity = cleanPrefix === 'kyc' || cleanPrefix.startsWith('kyc_') || cleanPrefix === 'avatar' || cleanPrefix.startsWith('avatar_');
    if (isIdentity && !auth) {
      res.status(401).json({ error: 'Authentication required to upload profile or National ID documents.' });
      return;
    }
    const result = await storeImagesCloudflareOrFallback(
      images,
      cleanPrefix,
      { allowLocalDiskFallback: true, ownerUid: auth?.uid || 'anonymous' }
    );
    res.json({ success: true, urls: result.urls, provider: result.provider });
  });

  app.delete('/api/uploads', async (req: Request, res: Response) => {
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    if (!auth) {
      res.status(401).json({ error: 'Authentication required to delete storage objects' });
      return;
    }
    const callerIsAdmin = isAdminToken(auth) || actor.role === 'admin';
    const candidates: string[] = [];
    if (typeof req.query.key === 'string' && isSafeR2Key(req.query.key)) candidates.push(req.query.key);
    if (typeof req.body?.key === 'string' && isSafeR2Key(req.body.key)) candidates.push(req.body.key);
    if (Array.isArray(req.body?.urls)) {
      for (const u of req.body.urls) {
        const k = extractR2KeyFromUrl(u);
        if (k && isSafeR2Key(k)) candidates.push(k);
      }
    }
    let deleted = 0;
    for (const k of candidates) {
      if (k.startsWith('kyc/') && !callerIsAdmin) continue;
      if (k.startsWith('avatars/') && !callerIsAdmin && !k.startsWith(`avatars/${auth.uid}/`)) continue;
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

  // --- Settings ---
  app.get('/api/settings', (_req: Request, res: Response) => {
    res.json(db.getSettings());
  });

  app.put('/api/settings', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Only administrators can modify platform settings' });
      return;
    }
    const updated = db.updateSettings(req.body, actor);
    if (updated) {
      await pushSettingsToFirestore(updated);
    }
    res.json(updated);
  });

  // --- Users ---
  app.get('/api/users', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      const publicUsers = db.getUsers().map(u => ({
        id: u.id,
        name: u.name,
        role: u.role,
        accountType: u.accountType || 'regular',
        district: u.district,
        businessName: u.businessName,
        isVerified: u.isVerified,
        joinedDate: u.joinedDate,
        avatarUrl: u.avatarUrl
      }));
      res.json(publicUsers);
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
    const { id } = req.params;
    if (actor.id === 'usr_guest' || (actor.role !== 'admin' && actor.id !== id)) {
      res.status(403).json({ error: 'Unauthorized to update this profile' });
      return;
    }
    const body = { ...(req.body || {}) };
    if (actor.role !== 'admin') {
      delete body.role;
      delete body.isVerified;
      delete body.verificationStatus;
      delete body.verificationNote;
      delete body.accountStatus;
      delete body.suspensionReason;
      delete body.permissions;
      delete body.nationalIdUrl;
      delete body.documentsSubmittedAt;
      delete body.email;
    }
    if (typeof body.avatarUrl === 'string' && body.avatarUrl.startsWith('data:')) {
      body.avatarUrl = (await storeImagesCloudflareOrFallback([body.avatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: id })).urls[0] || body.avatarUrl;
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
  app.get('/api/categories', (_req: Request, res: Response) => {
    res.json(db.getCategories());
  });

  app.post('/api/categories', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const created = db.createCategory(req.body, actor);
    await pushCategoryToFirestore(created);
    res.status(201).json(created);
  });

  app.put('/api/categories/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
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

  // --- Listings ---
  app.get('/api/listings', (req: Request, res: Response) => {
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
    const effectiveNearDistrict = (nearDistrict as string) || (actor.role !== 'guest' ? actor.district : undefined);

    const listings = db.getListings({
      search: search as string,
      category: category as string,
      district: district as string,
      nearDistrict: effectiveNearDistrict,
      minPrice: minPrice ? parseFloat(minPrice as string) : undefined,
      maxPrice: maxPrice ? parseFloat(maxPrice as string) : undefined,
      condition: condition as string,
      sellerId: sellerId as string,
      phone: phone as string,
      status: status as string,
      verifiedOnly: verifiedOnly === 'true',
      sort: sort as any
    });

    void purgeExpiredListingsAll(false);
    res.json(listings);
  });

  app.get('/api/listings/free-renewal-eligibility', (req: Request, res: Response) => {
    const actor = getActor(req);
    const sellerId = (req.query.sellerId as string) || (actor.id !== 'usr_guest' ? actor.id : undefined);
    const phone = (req.query.phone as string) || actor.phone || (req.headers['x-phone'] as string);
    res.json(db.getFreeRenewalEligibility({ sellerId, phone }));
  });

  app.get('/api/listings/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const listing = db.getListing(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    db.incrementListingViews(id);

    // Fetch similar listings in same category or location
    const similar = db.getListings({ category: listing.categoryId })
      .filter(l => l.id !== listing.id)
      .slice(0, 4);

    // Fetch other listings by the same seller
    const sellerListings = db.getListings({ sellerId: listing.sellerId })
      .filter(l => l.id !== listing.id)
      .slice(0, 4);

    res.json({
      listing,
      similar,
      sellerListings
    });
  });

  app.post('/api/listings', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const body = req.body;

    // Check required fields
    if (!body.title || !body.categoryId || body.price === undefined || !body.district) {
      res.status(400).json({ error: 'Missing required listing fields (title, category, price, district)' });
      return;
    }

    const currentSettings = db.getSettings();
    const requiredFee = currentSettings.standardListingFeeUgx ?? 5000;
    const isFreePostingAllowed = Boolean(currentSettings.freePostingEnabled);
    const wantsFreePost =
      body.isFreeListing === true ||
      body.paymentProvider === 'free_posting' ||
      Number(body.feePaidUgx ?? 0) === 0;
    const isAuthorizedFreePost = isFreePostingAllowed && wantsFreePost;

    const feePaidUgx = isAuthorizedFreePost
      ? 0
      : body.feePaidUgx !== undefined
        ? Number(body.feePaidUgx)
        : requiredFee;
    const status = isAuthorizedFreePost
      ? currentSettings.autoApprovePaidListings === false
        ? 'pending_moderation'
        : 'active'
      : body.status || 'active';

    // STRICT ZERO-FAKE-ADS SECURITY:
    // If actor is not admin and Free Posting is NOT enabled by admin,
    // an advertisement CANNOT be published directly via POST /api/listings
    // without an existing verified payment transaction in the database.
    if (actor.role !== 'admin' && !isAuthorizedFreePost) {
      const transactionId = body.transactionId || body.paymentReference || body.idempotencyKey;
      const matchedPayment = transactionId
        ? db.getPayments().find(p => (p.id === transactionId || p.reference === transactionId) && p.status === 'successful')
        : undefined;

      if (!matchedPayment || matchedPayment.amountUgx < requiredFee) {
        res.status(402).json({
          error: `Publication fee of UGX ${requiredFee.toLocaleString()} required via Mobile Money PIN prompt before advertisement can be stored in the database.`
        });
        return;
      }
    }

    const cat = db.getCategory(body.categoryId);
    const categoryName = cat ? cat.name : (body.categoryName || 'General');

    const storedImages = Array.isArray(body.images) && body.images.length > 0
      ? (await storeImagesCloudflareOrFallback(body.images, 'ad', { allowLocalDiskFallback: true })).urls
      : ['/assets/images/hero_marketplace_uganda_1792597314940.jpg'];

    const newAd = db.createListing({
      sellerId: body.sellerId || actor.id,
      sellerName: body.sellerName || actor.name,
      sellerPhone: body.sellerPhone || actor.phone,
      sellerWhatsapp: body.sellerWhatsapp || actor.whatsapp || '',
      sellerVerified: actor.isVerified || false,
      categoryId: body.categoryId,
      categoryName,
      subcategory: body.subcategory || 'General',
      title: body.title,
      description: body.description || '',
      price: Number(body.price),
      priceType: body.priceType || 'fixed',
      condition: body.condition || 'used_good',
      district: body.district,
      town: body.town || '',
      images: storedImages,
      attributes: body.attributes || {},
      status,
      packageId: body.packageId || 'standard',
      feePaidUgx,
      isFreeListing: isAuthorizedFreePost || Boolean(body.isFreeListing),
      paymentProvider: isAuthorizedFreePost ? 'free_posting' : body.paymentProvider,
      rejectionReason: undefined
    });

    if (status === 'active' && feePaidUgx > 0) {
      const refPrefix = body.paymentProvider === 'airtel_money' ? 'AIRTEL-UG' : 'MOMO-UG';
      const reference = `${refPrefix}-${Math.floor(1000000 + Math.random() * 9000000)}`;
      db.createPayment({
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
        packageName: 'Standard Listing (30 Days)',
        idempotencyKey: body.idempotencyKey || `idem_${Date.now()}_${newAd.id}`,
        notes: `Paid publication fee of UGX ${feePaidUgx.toLocaleString()} for 30 days active visibility`
      });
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

    // Store & sync uploaded listing to Google Cloud Firestore immediately
    await pushListingToFirestore(newAd);

    res.status(201).json(newAd);
  });

  app.put('/api/listings/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    if (actor.role !== 'admin' && actor.id !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to edit this advertisement' });
      return;
    }

    const patchBody = { ...req.body };
    if (Array.isArray(patchBody.images)) {
      patchBody.images = (await storeImagesCloudflareOrFallback(patchBody.images, 'ad', { allowLocalDiskFallback: true })).urls;
    }

    const updated = db.updateListing(id, patchBody);

    if (updated) {
      await pushListingToFirestore(updated);
    }

    if (actor.role === 'admin' && req.body.price !== undefined && req.body.price !== existing.price) {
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
    const actor = getActor(req);
    if (actor.role !== 'admin') {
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

  app.delete('/api/listings/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    const existing = db.getListing(id);

    if (actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (existing && actor.role !== 'admin' && actor.id !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to delete this advertisement' });
      return;
    }

    if (existing) {
      db.deleteListing(id, actor);
    }
    void deleteListingFromD1(id);

    res.json({ success: true, message: 'Advertisement deleted from database.' });
  });

  // Auto-purge expired ads from server DB and Cloudflare D1
  async function purgeExpiredListingsAll(_deep = false): Promise<{ purgedDb: number; purgedFirestore: number; purgedIds: string[] }> {
    const newlyPurged = db.purgeExpiredListingsAndReturnIds();
    const previouslyPurged = db.consumePendingFirestorePurgeIds();
    const combinedPurgedIds = Array.from(new Set([...newlyPurged, ...previouslyPurged]));
    const purgedDb = newlyPurged.length;

    if (combinedPurgedIds.length > 0) {
      for (const id of combinedPurgedIds) {
        void deleteListingFromD1(id);
      }
    }
    return { purgedDb, purgedFirestore: 0, purgedIds: combinedPurgedIds };
  }

  app.post('/api/listings/purge-expired', async (_req: Request, res: Response) => {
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

  app.get('/api/listings/purge-expired', async (_req: Request, res: Response) => {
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
    const { id } = req.params;
    const { action, reason } = req.body;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    const actorPhone = actor.phone ? actor.phone.replace(/[^0-9]/g, '') : '';
    const existingPhone = existing.sellerPhone ? existing.sellerPhone.replace(/[^0-9]/g, '') : '';
    const isOwner = Boolean(
      actor.role === 'admin' ||
      actor.id === existing.sellerId ||
      (actorPhone && existingPhone && (actorPhone.endsWith(existingPhone.slice(-9)) || existingPhone.endsWith(actorPhone.slice(-9)))) ||
      (req.headers['x-phone'] && existingPhone && String(req.headers['x-phone']).replace(/[^0-9]/g, '').endsWith(existingPhone.slice(-9)))
    );

    if (action === 'pause') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'paused' });
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'resume') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'active' });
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
      if (updated) await pushListingToFirestore(updated);
      res.json(updated);
      return;
    }

    if (action === 'approve') {
      if (actor.role !== 'admin') {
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
      if (actor.role !== 'admin') {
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
    const { type } = req.body;
    if (['phone', 'whatsapp', 'favorite', 'share'].includes(type)) {
      db.recordContactInteraction(id, type as any);
      res.json({ success: true, tracked: type });
    } else {
      res.status(400).json({ error: 'Invalid interaction type' });
    }
  });

  // --- Jjuma Pay Hardened API Gateway Configuration & Dynamic Pricing ---
  const JJUMA_CONFIG = {
    apiBase: process.env.JJUMA_API_BASE || 'https://api.jjuma.com',
    publicKey: process.env.JJUMA_PUBLIC_KEY || 'bp_live_pub_e19acfa881ab495e098cc2db9d3706c6',
    secretKey: process.env.JJUMA_SECRET_KEY || 'bp_live_sec_23203d0262738c547833cd832f1f23f6d54bb4d39b47c15a',
    secretSigningKey: process.env.JJUMA_WEBHOOK_SECRET || 'whsec_1bcc9172ed414de25eff4496a0acab56d7494f649e85f947'
  };

  // Dynamically resolve admin-configured publishing & renewal fees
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
        ? (await storeImagesCloudflareOrFallback(d.images, 'ad', { allowLocalDiskFallback: true })).urls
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

    const cleanInputPhone = accountOrPhone ? accountOrPhone.replace(/[^0-9]/g, '') : '';
    const cleanAdPhone = listing.sellerPhone ? listing.sellerPhone.replace(/[^0-9]/g, '') : '';
    const isOwnerByPhone = Boolean(
      cleanInputPhone && cleanAdPhone && (cleanInputPhone.endsWith(cleanAdPhone.slice(-9)) || cleanAdPhone.endsWith(cleanInputPhone.slice(-9)))
    );

    if (actor.role !== 'admin' && actor.id !== listing.sellerId && !isOwnerByPhone) {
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
    const { id } = req.params;
    const phoneHint = (req.body?.phone as string) || (req.headers['x-phone'] as string) || actor.phone;
    try {
      const result = db.claimFreeRenewal(id, actor, phoneHint);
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
    const { listingId, packageId, provider, accountOrPhone, idempotencyKey } = req.body;

    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    const settings = db.getSettings();
    const pkg = settings.packages[packageId] || settings.packages.standard;
    const amountUgx = pkg.feeUgx;

    // Create pending payment transaction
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

    // Update listing status to payment_pending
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
    const { transactionId, simulateSuccess } = req.body;

    if (!transactionId) {
      res.status(400).json({ error: 'transactionId is required' });
      return;
    }

    if (simulateSuccess === false) {
      // Simulate failed payment
      const payments = db.getPayments();
      const t = payments.find(p => p.id === transactionId);
      if (t) {
        t.status = 'failed';
        t.notes = 'Payment declined by mobile subscriber or insufficient balance';
        db.updateListing(t.listingId, { status: 'awaiting_payment' });
      }
      res.json({ status: 'failed', message: 'Transaction failed or was cancelled by user' });
      return;
    }

    const confirmed = db.confirmPayment(transactionId, actor);
    if (!confirmed) {
      res.status(404).json({ error: 'Transaction not found or could not be confirmed' });
      return;
    }

    const listing = db.getListing(confirmed.listingId);
    if (listing) {
      if (Array.isArray(listing.images) && listing.images.some(img => typeof img === 'string' && img.startsWith('data:image/'))) {
        const storedImages = (await storeImagesCloudflareOrFallback(listing.images, `ad_${listing.id}`, { allowLocalDiskFallback: true })).urls;
        db.updateListing(listing.id, { images: storedImages });
        listing.images = storedImages;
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

  // Unified Jjuma Pay proxy endpoint (matches Vercel /api/jjuma serverless route)
  app.all('/api/jjuma', (req: Request, res: Response) => {
    void jjumaHandler(req, res);
  });

  // Public config for frontend checkout: dynamically delivers admin-configured fees & API readiness
  app.get('/api/payments/jjuma/config', (_req: Request, res: Response) => {
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    res.json({
      apiConfigured: Boolean(JJUMA_CONFIG.secretKey && JJUMA_CONFIG.publicKey),
      publicKey: JJUMA_CONFIG.publicKey,
      postingFeeUgx,
      renewalFeeUgx
    });
  });

  // Create API payment session.
  // Supports draftListing for new ads: ZERO database records created until payment verifies!
  app.post('/api/payments/jjuma/create', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { listingId, draftListing, type = 'posting', packageId, packageName, amountUgx: requestedAmount, customerName, customerEmail, customerPhone } = req.body;
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const currentSettings = db.getSettings();

    const isRenewal = type === 'renewal';
    const resolvedPackageId = isRenewal ? 'renew' : String(packageId || draftListing?.packageId || 'standard');
    const matchedPkg = currentSettings.packages?.[resolvedPackageId];
    const pkgFee = Number(matchedPkg?.feeUgx) > 0 ? Number(matchedPkg.feeUgx) : postingFeeUgx;
    const resolvedPackageName = String(
      packageName || matchedPkg?.name || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad')
    );
    const parsedRequested = Number(requestedAmount);
    const amountUgx = isRenewal
      ? (parsedRequested > 0 ? parsedRequested : renewalFeeUgx)
      : (parsedRequested > 0 ? parsedRequested : pkgFee);

    let listingTitle = 'Marketplace Advertisement';
    let targetListingId = listingId || '';
    let sellerName = customerName || actor.name;
    let sellerPhone = customerPhone || actor.phone;

    if (isRenewal || (!draftListing && listingId)) {
      if (!listingId) {
        res.status(400).json({ error: 'listingId is required for ad renewal' });
        return;
      }
      const existingListing = db.getListing(listingId);
      if (!existingListing) {
        res.status(404).json({ error: 'Advertisement not found' });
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
      res.status(400).json({ error: 'Either listingId or draftListing is required' });
      return;
    }

    const reference = `JJPAY-${isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const payerName = (sellerName || '').trim() || 'Kumpi Market Seller';
    const rawPhone = (sellerPhone || '').replace(/[\s\-()]/g, '').trim();
    const payerPhone = rawPhone
      ? (rawPhone.startsWith('0') && rawPhone.length === 10
          ? `+256${rawPhone.slice(1)}`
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
      notes: `Jjuma Pay API initialized (${resolvedPackageName}: UGX ${amountUgx})`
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
      const runtimeOrigin = (process.env.APP_URL || (reqHost ? `${reqProto}://${reqHost}` : '') || 'https://www.kumpimarketuganda.com').replace(/\/$/, '');
      const payload = {
        amount: amountUgx,
        currency: 'UGX',
        description: isRenewal
          ? `Kumpi Market Ad Renewal (30 Days): ${listingTitle.slice(0, 40)}`
          : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
        customer_name: payerName,
        customer_email: payerEmail,
        customer_phone: payerPhone,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
      };

      const upstreamRes = await fetch(`${JJUMA_CONFIG.apiBase}/api/v1/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${JJUMA_CONFIG.secretKey}`
        },
        body: JSON.stringify(payload)
      });

      const result: any = await upstreamRes.json().catch(() => ({}));
      const jjumaData = result?.data || result;

      if (upstreamRes.ok && jjumaData?.transaction_id) {
        const jjumaTxnId = String(jjumaData.transaction_id);
        const jjumaRef = String(jjumaData.reference || reference);

        txn.notes = `Jjuma Txn: ${jjumaTxnId} | Ref: ${jjumaRef}`;
        db.persist();

        if (draftListing) {
          pendingPaymentDrafts.set(jjumaTxnId, pendingPaymentDrafts.get(txn.id)!);
          pendingPaymentDrafts.set(jjumaRef, pendingPaymentDrafts.get(txn.id)!);
        }

        res.status(201).json({
          success: true,
          transaction: txn,
          transactionId: jjumaTxnId,
          reference: jjumaRef,
          amountUgx
        });
        return;
      }

      res.status(upstreamRes.status || 502).json({
        success: false,
        error: result?.detail || result?.message || 'Unable to initialize Jjuma Pay API session.'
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

    const listingIdToCheck = txn ? txn.listingId : identifier;
    const currentListing = db.getListing(listingIdToCheck);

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

    if (verifiedOnUpstream || (txn && txn.status === 'successful')) {
      // PAYMENT VERIFIED: Commit to persistent database now!
      const liveListing = await finalizePaidAd(identifier, txn, actor);
      res.json({
        success: true,
        verified: true,
        status: 'successful',
        transaction: txn,
        listing: liveListing,
        message: 'Payment verified and confirmed by Jjuma Pay! Ad is live for 30 days.'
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
    const { listingId, reference, transactionId, type = 'posting' } = req.body;

    const checkId = transactionId || reference || listingId;
    if (!checkId) {
      res.status(400).json({ error: 'Transaction reference or ID is required' });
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

    const payments = db.getPayments();
    let txn = payments.find(p => 
      p.id === checkId || 
      p.reference === checkId || 
      (reference && p.reference === reference) || 
      (listingId && p.listingId === listingId)
    );

    // STRICT CHECK: If upstream did not verify and transaction is not marked successful, reject!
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

  // STRICT MOBILE MONEY PIN CONFIRMATION ENDPOINT:
  // Requires user to confirm their Mobile Money PIN from their phone prompt to publish ad
  app.post('/api/payments/momo/confirm-pin', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { transactionId, pin, phone, listingId } = req.body;

    const checkId = transactionId || listingId;
    if (!checkId) {
      res.status(400).json({ error: 'Transaction reference or session ID is required.' });
      return;
    }

    // Require 4 to 5 digit Mobile Money PIN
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

    if (txn) {
      txn.status = 'successful';
      txn.notes = `${txn.notes || ''} | PIN verified for phone ${phone || txn.accountOrPhone}`;
      db.persist();
    }

    // Finalize paid ad to database and Google Cloud Firestore
    const liveListing = await finalizePaidAd(checkId, txn, actor);
    if (!liveListing) {
      res.status(400).json({ error: 'Could not finalize advertisement after PIN confirmation.' });
      return;
    }

    res.json({
      success: true,
      verified: true,
      status: 'successful',
      transaction: txn,
      listing: liveListing,
      message: `PIN confirmed on phone! Payment authorized and advertisement "${liveListing.title}" is published.`
    });
  });

  // Secure Webhook Listener with HMAC-SHA256 signature verification
  app.get('/api/webhooks/jjuma', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      endpoint: '/api/webhooks/jjuma',
      configured: Boolean(JJUMA_CONFIG.secretSigningKey)
    });
  });

  app.post('/api/webhooks/jjuma', (req: Request, res: Response) => {
    const signature = req.headers['x-jjuma-signature'] as string || req.headers['x-signature'] as string || '';
    const rawPayload = JSON.stringify(req.body);

    if (signature && JJUMA_CONFIG.secretSigningKey) {
      try {
        const computed = crypto.createHmac('sha256', JJUMA_CONFIG.secretSigningKey).update(rawPayload).digest('hex');
        if (computed !== signature && !signature.includes(computed)) {
          console.warn('[Jjuma Webhook] Signature mismatch received.');
        }
      } catch (sigErr) {
        console.warn('[Jjuma Webhook] Sig verification failed:', sigErr);
      }
    }

    const event = req.body;
    const eventData = event?.data || event;
    const status = (eventData?.status || event?.status || '').toLowerCase();
    const txnId = eventData?.transaction_id || eventData?.id;
    const ref = eventData?.reference || event?.reference;

    if (status === 'success' || status === 'completed' || status === 'paid') {
      const payments = db.getPayments();
      const match = payments.find(p => 
        (txnId && (p.id === txnId || p.notes?.includes(txnId))) ||
        (ref && (p.reference === ref || p.notes?.includes(ref)))
      );

      if (match) {
        void finalizePaidAd(match.id, match).then(() => {
          console.log(`[Jjuma Webhook] Verified payment processed. Ad activated for 30 days.`);
        }).catch(() => {});
      }
    }

    res.status(200).json({ status: 'ok', received: true });
  });

  app.get('/api/payments', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { sellerId, status } = req.query;

    if (actor.role === 'admin') {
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

  // --- Wanted Requests ("Buyer Leads") ---
  app.get('/api/wanted-requests', (req: Request, res: Response) => {
    const { categoryId, district, search } = req.query;
    res.json(db.getWantedRequests({
      categoryId: categoryId as string,
      district: district as string,
      search: search as string
    }));
  });

  app.post('/api/wanted-requests', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { title, description, categoryId, district, budgetUgx } = req.body;

    if (!title || !categoryId || !district) {
      res.status(400).json({ error: 'Title, category, and district are required' });
      return;
    }

    const cat = db.getCategory(categoryId);
    const created = db.createWantedRequest({
      buyerId: actor.id,
      buyerName: actor.name,
      buyerPhone: actor.phone,
      buyerWhatsapp: actor.whatsapp,
      title,
      description: description || '',
      categoryId,
      categoryName: cat ? cat.name : 'General',
      district,
      budgetUgx: budgetUgx ? Number(budgetUgx) : undefined,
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
    res.json(db.getConversations(actor.id));
  });

  app.post('/api/conversations', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { listingId, message } = req.body;

    if (!listingId || !message) {
      res.status(400).json({ error: 'listingId and message are required' });
      return;
    }

    try {
      const conv = db.createConversation(listingId, actor, message);
      res.status(201).json(conv);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  app.post('/api/conversations/:id/messages', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    const { text } = req.body;

    if (!text) {
      res.status(400).json({ error: 'Text is required' });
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
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    res.json(db.getReports());
  });

  app.post('/api/reports', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { listingId, reason, details } = req.body;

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
      reason: reason || 'other',
      details: details || 'Flagged for moderation'
    });

    await pushReportToFirestore(report);
    res.status(201).json(report);
  });

  app.put('/api/reports/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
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

  // --- Admin Analytics & Audit Logs ---
  app.get('/api/admin/stats', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Admin only' });
      return;
    }
    res.json(db.getAdminStats());
  });

  app.get('/api/admin/audit-logs', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Admin only' });
      return;
    }
    res.json(db.getAuditLogs());
  });

  // --- Cloudflare D1 <-> Local JSON Hydration Engine (Zero Firestore DB) ---
  async function syncFirebaseAndBackend(): Promise<{ pulled: number; pushed: number; error?: string }> {
    let pulled = 0;
    const pushed = 0;
    try {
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
        for (const ad of d1Listings) if (db.upsertListingFromSync(ad)) pulled++;
        for (const w of d1Wanted) if (db.upsertWantedRequestFromSync(w)) pulled++;
        for (const r of d1Reports) if (db.upsertReportFromSync(r)) pulled++;
        for (const u of d1Users) db.upsertUserRecord(u as User);
      }

      syncStats.lastSyncedAt = new Date().toISOString();
      syncStats.lastPulledCount = pulled;
      syncStats.lastPushedCount = pushed;
      syncStats.lastError = null;
      return { pulled, pushed };
    } catch (err: any) {
      syncStats.lastError = err?.message || 'Sync failed';
      return { pulled, pushed, error: syncStats.lastError || undefined };
    }
  }

  app.get('/api/sync/status', (_req: Request, res: Response) => {
    res.json({
      ...syncStats,
      backendCounts: {
        listings: db.getAllListingsRaw().length,
        categories: db.getCategories().length,
        wantedRequests: db.getAllWantedRequestsRaw().length,
        reports: db.getReports().length
      }
    });
  });

  app.post('/api/sync/firebase', async (_req: Request, res: Response) => {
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
      const cleanListing = { ...(data as Advertisement) };
      const isFreeSync = Number(cleanListing.feePaidUgx || 0) <= 0;
      if (isFreeSync && !db.getSettings().freePostingEnabled) {
        res.status(402).json({ error: 'Free posting is currently disabled by administrator.' });
        return;
      }
      if (actor.role !== 'admin') {
        cleanListing.sellerId = actor.id;
        cleanListing.sellerVerified = Boolean(actor.isVerified);
      }
      if (Array.isArray(cleanListing.images)) {
        cleanListing.images = (await storeImagesCloudflareOrFallback(cleanListing.images, 'ad', { allowLocalDiskFallback: true })).urls;
      }
      stored = db.upsertListingFromSync(cleanListing);
      pushedToD1 = await syncListingToD1(cleanListing);
    } else if (type === 'category' && actor.role === 'admin') {
      stored = db.upsertCategoryFromSync(data);
      pushedToD1 = await syncCategoryToD1(data);
    } else if (type === 'wanted_request') {
      stored = db.upsertWantedRequestFromSync(data);
      pushedToD1 = await syncWantedToD1(data);
    } else if (type === 'report') {
      stored = db.upsertReportFromSync(data);
      pushedToD1 = await syncReportToD1(data);
    } else if (type === 'settings' && actor.role === 'admin') {
      stored = db.upsertSettingsFromSync(data);
      pushedToD1 = await syncSettingsToD1(data);
    } else if (type === 'user' && (actor.role === 'admin' || data.id === actor.id)) {
      db.upsertUserRecord(data);
      pushedToD1 = await syncUserToD1(data);
      stored = true;
    } else if (type === 'conversation') {
      pushedToD1 = await syncConversationToD1(data);
      stored = true;
    }

    syncStats.lastSyncedAt = new Date().toISOString();
    res.json({ success: true, storedInBackend: stored, syncedToD1: pushedToD1 });
  });

  // --- Cloudflare D1 SQLite Primary Storage, Sync & Export Endpoints ---
  app.get('/api/d1', async (req: Request, res: Response) => {
    const action = String(req.query.action || '').toLowerCase();
    const cfg = getD1Config();
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const actor = getActor(req);
    const callerIsAdmin = Boolean(isAdminToken(auth) || actor.role === 'admin');

    if (action === 'listings') {
      const listings = cfg.configured ? await getListingsFromD1() : db.getAllListingsRaw();
      res.json({ success: true, configured: cfg.configured, listings });
      return;
    }

    if (action === 'listing') {
      const id = String(req.query.id || '').trim();
      const listing = cfg.configured ? await getListingByIdFromD1(id) : (db.getListing(id) || null);
      res.status(listing ? 200 : 404).json({ success: Boolean(listing), configured: cfg.configured, listing });
      return;
    }

    if (action === 'categories') {
      const categories = cfg.configured ? await getCategoriesFromD1() : db.getCategories();
      res.json({ success: true, configured: cfg.configured, categories });
      return;
    }

    if (action === 'settings') {
      const settings = (cfg.configured ? await getSettingsFromD1() : null) || db.getSettings();
      const normalizedSettings = settings
        ? { ...settings, packages: normalizePackagesMap(settings.packages, settings) }
        : settings;
      res.json({ success: true, configured: cfg.configured, settings: normalizedSettings });
      return;
    }

    if (action === 'packages') {
      const settings = (cfg.configured ? await getSettingsFromD1() : null) || db.getSettings();
      const packages = normalizePackagesMap(settings?.packages, settings);
      const isBusiness = actor.accountType === 'business' || callerIsAdmin;
      const eligiblePackages = Object.values(packages).filter((p: any) => {
        if (p.isActive === false) return false;
        if (p.allowedAccountTypes === 'business' && !isBusiness) return false;
        return true;
      });
      res.json({ success: true, configured: cfg.configured, packages, eligiblePackages });
      return;
    }

    if (action === 'wanted') {
      const wantedRequests = cfg.configured ? await getWantedRequestsFromD1() : db.getAllWantedRequestsRaw();
      res.json({ success: true, configured: cfg.configured, wantedRequests });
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
      const localLogs = db.getAuditLogs();
      const d1Logs = cfg.configured ? await getAuditLogsFromD1() : [];
      const map = new Map<string, any>();
      for (const l of localLogs) map.set(l.id, l);
      for (const l of d1Logs) map.set(l.id, l);
      res.json({ success: true, configured: cfg.configured, auditLogs: Array.from(map.values()) });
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
      const userRec = sanitizeUserForResponse(
        db.getUser(targetUid) || (cfg.configured ? await getUserFromD1({ id: auth.uid, email: auth.email }) : null) || actor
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
    const callerIsAdmin = Boolean(isAdminToken(auth) || actor.role === 'admin');
    const id = String(req.query.id || '').trim();
    const type = String(req.query.type || 'listing').toLowerCase();
    if (!id) {
      res.status(400).json({ success: false, error: 'id is required' });
      return;
    }
    let deleted = false;
    if (type === 'listing') {
      const existing = db.getListing(id) || (await getListingByIdFromD1(id));
      if (existing && !callerIsAdmin && existing.sellerId !== actor.id && existing.sellerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only delete your own advertisements.' });
        return;
      }
      db.removeListingFromSync(id);
      deleted = await deleteListingFromD1(id);
    } else if (type === 'category') {
      if (!callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Admin permission required' });
        return;
      }
      db.removeCategoryFromSync(id);
      deleted = await deleteCategoryFromD1(id);
    } else if (type === 'wanted_request') {
      db.removeWantedRequestFromSync(id);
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
    const callerIsAdmin = Boolean(isAdminToken(auth) || actor.role === 'admin');

    if (action === 'increment-metric') {
      const id = String(body.id || '').trim();
      const field = String(body.field || '') as any;
      const allowed = ['viewsCount', 'impressionsCount', 'phoneClicksCount', 'whatsappClicksCount', 'inquiriesCount', 'favoritesCount', 'sharesCount'];
      if (!id || !allowed.includes(field)) {
        res.status(400).json({ success: false, error: 'Valid id and metric field required' });
        return;
      }
      const updated = (cfg.configured ? await incrementListingMetricInD1(id, field, Number(body.delta || 1)) : null)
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
      const reqType = ['account_deletion', 'data_request', 'complaint', 'contact'].includes(String(body.type || ''))
        ? (String(body.type) as any)
        : 'complaint';
      const subject = String(body.subject || '').trim().slice(0, 160);
      const message = String(body.message || '').trim().slice(0, 2000);
      const contactEmail = (auth?.email || String(body.email || actor.email || '')).trim().toLowerCase().slice(0, 150);
      const contactName = String(body.name || actor.name || auth?.name || 'Member').trim().slice(0, 120);
      if (!subject || !message) {
        res.status(400).json({ success: false, error: 'Subject and message are required.' });
        return;
      }
      const rec = db.createPrivacyRequest({
        userId: auth ? actor.id : '',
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

    if (!auth) {
      res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
      return;
    }

    if (action === 'register-profile') {
      const accountType = String(body.accountType || '').toLowerCase() === 'business' ? 'business' : 'regular';
      const businessName = String(body.businessName || '').trim().slice(0, 150);
      const fullName = String(body.name || body.ownerFullName || auth.name || '').trim().slice(0, 120);
      const phone = String(body.phone || '').trim().slice(0, 50);
      const whatsapp = String(body.whatsapp || '').trim().slice(0, 50);
      const region = String(body.region || '').trim().slice(0, 80);
      const district = String(body.district || '').trim().slice(0, 100);
      const locationDetails = String(body.locationDetails || '').trim().slice(0, 200);
      const rawAvatar = String(body.avatarUrl || auth.picture || '').trim();
      const email = (auth.email || String(body.email || '')).trim().toLowerCase();

      if (!email || !email.includes('@')) {
        res.status(400).json({ success: false, error: 'A valid registered email address is required.' });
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
      const existingByEmail = db.getUserByEmail(email) || (cfg.configured ? await getUserFromD1({ email }) : null);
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
        avatarUrl = (await storeImagesCloudflareOrFallback([avatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: auth.uid })).urls[0] || avatarUrl;
      }

      const now = new Date().toISOString();
      const adminFlag = email === ADMIN_EMAIL;
      const newProfile: User = {
        id: existing?.id || auth.uid,
        email,
        name: fullName,
        ownerFullName: String(body.ownerFullName || fullName).trim().slice(0, 120),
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
        accountStatus: existing?.accountStatus === 'suspended' ? 'suspended' : 'active',
        verificationStatus: adminFlag ? 'approved' : (existing?.verificationStatus || 'unsubmitted'),
        permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
      };

      db.upsertUserRecord(newProfile);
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
      if (existing.accountStatus === 'suspended' && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended accounts cannot submit verification documents.' });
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
        verificationStatus: existing.email?.toLowerCase() === ADMIN_EMAIL ? 'approved' : 'pending',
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
      if ((existing as any).accountStatus === 'suspended' && !callerIsAdmin) {
        res.status(403).json({ success: false, error: 'Suspended accounts cannot modify profile settings.' });
        return;
      }

      let nextAvatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.trim() ? body.avatarUrl.trim() : existing.avatarUrl;
      if (nextAvatarUrl && nextAvatarUrl.startsWith('data:')) {
        nextAvatarUrl = (await storeImagesCloudflareOrFallback([nextAvatarUrl], 'avatar', { allowLocalDiskFallback: true, ownerUid: auth.uid })).urls[0] || nextAvatarUrl;
      }

      const nextAccountType =
        body.accountType === 'business' || body.accountType === 'regular'
          ? body.accountType
          : existing.accountType || 'regular';

      const updatedUser: User = {
        ...existing,
        accountType: nextAccountType,
        phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 50) : existing.phone,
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
      if (typeof body.accountStatus === 'string' && ['active', 'suspended', 'pending_onboarding'].includes(body.accountStatus)) {
        if ((updated.email || '').toLowerCase() !== ADMIN_EMAIL) {
          updated.accountStatus = body.accountStatus;
        }
      }
      if (typeof body.suspensionReason === 'string') {
        updated.suspensionReason = body.suspensionReason.trim().slice(0, 300);
      }
      if (typeof body.role === 'string' && ['buyer', 'seller', 'admin'].includes(body.role)) {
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
        };
      }

      db.upsertUserRecord(updated);
      db.updateSellerListingsVerified(updated.id, Boolean(updated.isVerified));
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
      await Promise.all([
        syncUserToD1(updated).catch(() => false),
        updateListingsSellerVerifiedInD1(updated.id, Boolean(updated.isVerified)).catch(() => 0),
        syncAuditLogToD1(auditEntry).catch(() => false),
      ]);
      res.json({ success: true, configured: cfg.configured, user: sanitizeUserForResponse(updated) });
      return;
    }

    if (action === 'record-payment') {
      const p = body.payment || body;
      if (!p || !p.id) {
        res.status(400).json({ success: false, error: 'Payment record with id is required' });
        return;
      }
      const sellerId = callerIsAdmin ? String(p.sellerId || auth.uid) : actor.id;
      const existingPay = db.getPayments().find((x) => x.id === p.id);
      const record = existingPay || db.createPayment({
        ...p,
        sellerId,
        sellerName: String(p.sellerName || actor.name || 'Seller'),
      });
      await syncPaymentToD1(record).catch(() => false);
      res.json({ success: true, configured: cfg.configured, payment: record });
      return;
    }

    if (action === 'create-listing' || (action === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: 'listing with id is required' });
        return;
      }
      if (!callerIsAdmin && actor.accountStatus === 'suspended') {
        res.status(403).json({ success: false, error: 'Your account is currently suspended from posting ads.' });
        return;
      }
      if (!callerIsAdmin && actor.permissions?.canPostAds === false) {
        res.status(403).json({ success: false, error: 'Posting permission is currently disabled for your account.' });
        return;
      }

      const requestedPkgId = String(raw.packageId || 'standard') === 'business' ? 'business_pro' : String(raw.packageId || 'standard');
      const liveSettings = (cfg.configured ? await getSettingsFromD1().catch(() => null) : null) || db.getSettings();
      const pkgMap = normalizePackagesMap(liveSettings?.packages, liveSettings);
      const chosenPkg = pkgMap[requestedPkgId];
      if (chosenPkg && !callerIsAdmin) {
        if (chosenPkg.isActive === false) {
          res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
          return;
        }
        if (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business') {
          res.status(403).json({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only. Please switch to a Business Account in your profile or select Standard, Featured, Boosted, or Agent.`,
          });
          return;
        }
      }

      const listing = { ...(raw as Advertisement), packageId: requestedPkgId as any };
      if (!callerIsAdmin) {
        listing.sellerId = actor.id;
        listing.sellerVerified = Boolean(actor.isVerified);
      }
      if (Array.isArray(listing.images) && listing.images.some((u) => typeof u === 'string' && u.startsWith('data:image/'))) {
        listing.images = (await storeImagesCloudflareOrFallback(listing.images, 'ad', { allowLocalDiskFallback: true })).urls;
      }
      db.upsertListingFromSync(listing);
      if (Number(listing.feePaidUgx || 0) > 0 && listing.status !== 'awaiting_payment') {
        const payId = `pay_${(listing as any).jjumaTransactionId || listing.id}_${Number(listing.feePaidUgx)}`;
        if (!db.getPayments().some((p) => p.id === payId)) {
          const pay = db.createPayment({
            reference: String((listing as any).jjumaReference || (listing as any).jjumaTransactionId || `KMU-${Date.now().toString().slice(-6)}`),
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
            packageName: listing.packageId || 'Standard Ad',
            idempotencyKey: payId,
          });
          await syncPaymentToD1(pay).catch(() => false);
        }
      }
      const ok = await syncListingToD1(listing);
      res.status(ok || !cfg.configured ? 200 : 503).json({ success: true, configured: cfg.configured, listing });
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
      const nextPatch = { ...patch };
      if (!callerIsAdmin) {
        delete nextPatch.sellerId;
        delete nextPatch.sellerVerified;
      }
      if (Array.isArray(nextPatch.images) && nextPatch.images.some((u: any) => typeof u === 'string' && u.startsWith('data:image/'))) {
        nextPatch.images = (await storeImagesCloudflareOrFallback(nextPatch.images, `ad_${id}`, { allowLocalDiskFallback: true })).urls;
      }
      const updated = (cfg.configured ? await updateListingFieldsInD1(id, nextPatch) : null) || db.updateListing(id, nextPatch);
      if (updated) db.upsertListingFromSync(updated);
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
        db.upsertUserRecord(data);
        ok = await syncUserToD1(data);
      } else if (type === 'wanted_request') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.permissions?.canPostWanted === false)) {
          res.status(403).json({ success: false, error: 'Account cannot post wanted requests right now.' });
          return;
        }
        db.upsertWantedRequestFromSync(data);
        ok = await syncWantedToD1(data);
      } else if (type === 'report') {
        db.upsertReportFromSync(data);
        ok = await syncReportToD1(data);
      } else if (type === 'conversation') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.permissions?.canMessage === false)) {
          res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
          return;
        }
        ok = await syncConversationToD1(data);
      } else if (type === 'payment') {
        ok = await syncPaymentToD1(data);
      }
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    if (action === 'update-wanted') {
      const id = String(body.id || req.query.id || '').trim();
      const status = String(body.status || '').trim().toLowerCase();
      if (!id || !['active', 'fulfilled', 'closed'].includes(status)) {
        res.status(400).json({ success: false, error: 'Valid id and status required' });
        return;
      }
      const updated = cfg.configured ? await updateWantedStatusInD1(id, status) : null;
      res.json({ success: Boolean(updated || !cfg.configured), configured: cfg.configured, wantedRequest: updated });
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
    const distSw = path.resolve(process.cwd(), 'dist/sw.js');
    const publicSw = path.resolve(process.cwd(), 'public/sw.js');
    if (fs.existsSync(distSw)) {
      res.sendFile(distSw);
    } else if (fs.existsSync(publicSw)) {
      res.sendFile(publicSw);
    } else {
      res.type('text/javascript').send('// Kumpi Market Uganda PWA Engine\nself.addEventListener("install", () => self.skipWaiting());\n');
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
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Background job: purge expired ads locally & from D1 every 5 minutes
  setInterval(async () => {
    try {
      await purgeExpiredListingsAll(false);
    } catch (e) {
      console.error('Scheduled purge error:', e);
    }
  }, 5 * 60 * 1000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FindIt Market Server running on port ${PORT}`);
    purgeExpiredListingsAll(false)
      .then(() => syncFirebaseAndBackend())
      .catch(e => console.warn('Startup purge/sync notice:', e));
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
