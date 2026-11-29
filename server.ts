import 'dotenv/config';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { db } from './server/db.ts';
import {
  ADMIN_EMAIL,
  extractBearerToken,
  getCorsHeaders,
  isAdminToken,
  verifyFirebaseIdToken,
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
import { User, Advertisement } from './src/types.ts';
import jjumaHandler from './server/jjumaHandler.ts';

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

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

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
    const auth = bearer ? await verifyFirebaseIdToken(bearer) : null;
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
        const obj = await getObjectFromR2(key);
        if (obj) {
          res.setHeader('Content-Type', obj.contentType);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
          res.setHeader(
            'Cache-Control',
            isPrivateObject ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable'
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
            res.setHeader('Cache-Control', isPrivateObject ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable');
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
  app.get('/api/settings', async (_req: Request, res: Response) => {
    const d1Set = getD1Config().configured ? await getSettingsFromD1().catch(() => null) : null;
    const base = d1Set || db.getSettings();
    const pkgs = normalizePackagesMap(base?.packages, base);
    res.json({
      ...base,
      packages: pkgs,
      packages_json: JSON.stringify(pkgs),
      standardListingFeeUgx: Number(base.standardListingFeeUgx ?? pkgs.standard?.feeUgx ?? 5000),
      standard_listing_fee_ugx: Number(base.standardListingFeeUgx ?? pkgs.standard?.feeUgx ?? 5000),
      renewalFeeUgx: Number(base.renewalFeeUgx ?? pkgs.renew?.feeUgx ?? 2000),
      renewal_fee_ugx: Number(base.renewalFeeUgx ?? pkgs.renew?.feeUgx ?? 2000),
    });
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
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const reqSellerId = typeof sellerId === 'string' ? sellerId.trim() : '';
    const reqStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
    const isOwnerScope = Boolean(reqSellerId && auth && (reqSellerId === actor.id || reqSellerId === auth.uid));
    const effectiveStatus = (callerIsAdmin || isOwnerScope) ? (status as string | undefined) : 'active';
    const effectiveNearDistrict = (nearDistrict as string) || (actor.role !== 'guest' ? actor.district : undefined);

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
        if ((l as any).sellerSuspended === true || u?.accountStatus === 'suspended') return false;
        return true;
      });
    }

    void purgeExpiredListingsAll(false);
    res.json(listings);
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

  app.get('/api/listings/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    const listing = db.getListing(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    if (listing.status !== 'active' && !callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth?.uid) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }
    db.incrementListingViews(id);

    const similar = db.getListings({ category: listing.categoryId })
      .filter(l => l.id !== listing.id && l.status === 'active')
      .slice(0, 4);

    const sellerListings = db.getListings({ sellerId: listing.sellerId })
      .filter(l => l.id !== listing.id && l.status === 'active')
      .slice(0, 4);

    res.json({
      listing,
      similar,
      sellerListings
    });
  });

  app.post('/api/listings', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    const callerIsAdmin = isAdminToken(auth);
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (!callerIsAdmin && actor.accountStatus === 'suspended') {
      res.status(403).json({ error: 'Your account is currently suspended from posting ads.' });
      return;
    }
    const body = req.body;

    if (!body.title || !body.categoryId || body.price === undefined || !body.district) {
      res.status(400).json({ error: 'Missing required listing fields (title, category, price, district)' });
      return;
    }

    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);
    const requestedPkgId = String(body.packageId || 'standard') === 'business' ? 'business_pro' : String(body.packageId || 'standard');
    const chosenPkg = pkgMap[requestedPkgId] || pkgMap.standard;
    if (!callerIsAdmin) {
      if (chosenPkg?.isActive === false) {
        res.status(400).json({ error: `The package "${chosenPkg.name}" is currently inactive.` });
        return;
      }
      if (chosenPkg?.allowedAccountTypes === 'business' && actor.accountType !== 'business') {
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
    const isAuthorizedFreePost = isFreePostingAllowed && wantsFreePost;

    let feePaidUgx = isAuthorizedFreePost ? 0 : requiredFee;
    let status = isAuthorizedFreePost
      ? currentSettings.autoApprovePaidListings === false
        ? 'pending_moderation'
        : 'active'
      : (callerIsAdmin ? (body.status || 'active') : (currentSettings.autoApprovePaidListings === false ? 'pending_moderation' : 'active'));

    if (!callerIsAdmin && !isAuthorizedFreePost) {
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

    const newAd = db.createListing({
      sellerId: callerIsAdmin ? (body.sellerId || actor.id) : actor.id,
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
      packageId: requestedPkgId as any,
      feePaidUgx,
      isFreeListing: isAuthorizedFreePost,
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

    const patchBody = { ...req.body };
    if (!callerIsAdmin) {
      delete patchBody.sellerId;
      delete patchBody.sellerVerified;
      delete patchBody.sellerSuspended;
      delete patchBody.rejectionReason;
      delete patchBody.feePaidUgx;
      delete patchBody.isFreeListing;
      delete patchBody.isPromoted;
      delete patchBody.packageId;
      delete patchBody.expiresAt;
      if (['rejected', 'pending_moderation', 'awaiting_payment', 'expired'].includes(String(existing.status || '').toLowerCase())) {
        delete patchBody.status;
      } else if (patchBody.status && !['active', 'paused', 'sold'].includes(String(patchBody.status).toLowerCase())) {
        delete patchBody.status;
      }
    }

    if (Array.isArray(patchBody.images)) {
      const up = await storeImagesCloudflareOrFallback(patchBody.images, 'ad', { allowLocalDiskFallback: true, ownerUid: auth.uid });
      if (up.error) {
        res.status(400).json({ error: up.error });
        return;
      }
      patchBody.images = up.urls;
    }

    const updated = db.updateListing(id, patchBody);

    if (updated) {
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

  async function deleteListingImagesAndRecord(existing: any) {
    if (!existing) return;
    const images = Array.isArray(existing.images) ? existing.images : [];
    for (const imgUrl of images) {
      const k = extractR2KeyFromUrl(String(imgUrl || ''));
      if (k) {
        try {
          await deleteObjectFromR2(k);
        } catch {}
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

    if (!callerIsAdmin && actor.id !== existing.sellerId && auth.uid !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to delete this advertisement' });
      return;
    }

    await deleteListingImagesAndRecord(existing);
    if (existingLocal) {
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
      if (!callerIsAdmin && ['rejected', 'pending_moderation', 'awaiting_payment', 'expired'].includes(String(existing.status || '').toLowerCase())) {
        res.status(403).json({ error: 'This advertisement cannot be resumed directly in its current status.' });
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
    const { type } = req.body;
    if (['phone', 'whatsapp', 'favorite', 'share'].includes(type)) {
      db.recordContactInteraction(id, type as any);
      res.json({ success: true, tracked: type });
    } else {
      res.status(400).json({ error: 'Invalid interaction type' });
    }
  });

  // --- Jjuma Pay Hardened API Gateway Configuration & Dynamic Pricing (Env-Only Secrets) ---
  const JJUMA_CONFIG = {
    apiBase: (process.env.JJUMA_API_BASE || 'https://api.jjuma.com').trim(),
    publicKey: (process.env.JJUMA_PUBLIC_KEY || '').trim(),
    secretKey: (process.env.JJUMA_SECRET_KEY || '').trim(),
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

  async function verifyJjumaUpstreamExpress(
    identifiers: string[],
    minAmountUgx: number,
    sellerId?: string,
    targetListingId?: string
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
          const paidAmount = Number(d?.source_amount ?? d?.amount ?? 0);
          if (isPaid && paidAmount >= minFee) {
            return {
              verified: true,
              amountUgx: paidAmount,
              transactionId: String(d?.transaction_id || vid),
              reference: String(d?.reference_code || d?.transaction_reference || d?.reference || vid)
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
    const { id } = req.params;
    const phoneHint = (req.body?.phone as string) || actor.phone;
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
    if (actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { listingId, packageId, provider, accountOrPhone, idempotencyKey } = req.body;

    const listing = db.getListing(listingId);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    if (actor.role !== 'admin' && listing.sellerId !== actor.id) {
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
    const { listingId, draftListing, type = 'posting', packageId, packageName, amountUgx: requestedAmount, customerName, customerEmail, customerPhone } = req.body;
    const { postingFeeUgx, renewalFeeUgx } = getJjumaFees();
    const currentSettings = db.getSettings();
    const pkgMap = normalizePackagesMap(currentSettings.packages, currentSettings);

    const isRenewal = type === 'renewal';
    const targetPkgKey = String(packageId || draftListing?.packageId || (isRenewal && listingId ? (db.getListing(listingId)?.packageId) : '') || 'standard');
    const resolvedPackageId = targetPkgKey === 'business' ? 'business_pro' : targetPkgKey;
    const matchedPkg = pkgMap[resolvedPackageId] || pkgMap.standard;
    const pkgFee = Number(matchedPkg?.feeUgx) > 0 ? Number(matchedPkg.feeUgx) : postingFeeUgx;
    const pkgRenewalFee = Number(matchedPkg?.renewalFeeUgx) > 0 ? Number(matchedPkg.renewalFeeUgx) : (pkgMap.renew?.renewalFeeUgx ?? pkgMap.renew?.feeUgx ?? renewalFeeUgx);
    const resolvedPackageName = String(
      packageName || matchedPkg?.name || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad')
    );
    const parsedRequested = Number(requestedAmount);
    const authoritativeFee = isRenewal ? pkgRenewalFee : pkgFee;
    const amountUgx = callerIsAdmin && Number.isFinite(parsedRequested) && parsedRequested > 0
      ? Math.round(parsedRequested)
      : authoritativeFee;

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

  app.post('/api/webhooks/jjuma', (req: Request, res: Response) => {
    if (!JJUMA_CONFIG.secretSigningKey) {
      res.status(503).json({ error: 'JJUMA_WEBHOOK_SECRET is not configured on the server.' });
      return;
    }
    const sigRaw = String(req.headers['x-jjuma-signature'] || req.headers['x-signature'] || '').trim();
    if (!sigRaw) {
      res.status(401).json({ error: 'Missing webhook signature' });
      return;
    }

    const rawBuf: Buffer = Buffer.isBuffer((req as any).rawBody)
      ? (req as any).rawBody
      : Buffer.from(JSON.stringify(req.body || {}), 'utf8');
    const computedHex = crypto
      .createHmac('sha256', JJUMA_CONFIG.secretSigningKey)
      .update(rawBuf)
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
          console.log('[Jjuma Webhook] Verified payment processed. Ad activated for 30 days.');
        }).catch(() => {});
      }
    }

    res.status(200).json({ status: 'ok', received: true });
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
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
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
    const auth = (req as any).firebaseAuth as VerifiedFirebaseToken | null;
    if (!auth || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const { id } = req.params;
    const { text } = req.body;

    if (!text) {
      res.status(400).json({ error: 'Text is required' });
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
      const cleanListing = { ...(data as Advertisement) };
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
        if (wantsFree) {
          if (!liveSettings.freePostingEnabled) {
            res.status(402).json({ error: 'Free posting is currently disabled by administrator.' });
            return;
          }
          cleanListing.feePaidUgx = 0;
          cleanListing.isFreeListing = true;
        } else {
          const reqFee = Math.max(100, Number(chosenPkg.feeUgx || liveSettings.standardListingFeeUgx || 5000));
          const payCheck = await verifyJjumaUpstreamExpress([
            String((cleanListing as any).jjumaTransactionId || ''),
            String((cleanListing as any).jjumaReference || ''),
          ], reqFee, actor.id, cleanListing.id);
          if (!payCheck.verified) {
            res.status(payCheck.replayed ? 409 : 402).json({ error: payCheck.error || 'Verified payment required.' });
            return;
          }
          cleanListing.feePaidUgx = payCheck.amountUgx;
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
      const w = callerIsAdmin ? data : { ...data, buyerId: actor.id };
      stored = db.upsertWantedRequestFromSync(w);
      pushedToD1 = await syncWantedToD1(w);
    } else if (type === 'report') {
      const r = { ...data, reporterId: actor.id };
      stored = db.upsertReportFromSync(r);
      pushedToD1 = await syncReportToD1(r);
    } else if (type === 'settings' && callerIsAdmin) {
      stored = db.upsertSettingsFromSync(data);
      pushedToD1 = await syncSettingsToD1(data);
    } else if (type === 'user' && (callerIsAdmin || data.id === actor.id || data.id === auth.uid)) {
      const existing = db.getUser(String(data.id));
      const safeUser = callerIsAdmin
        ? data
        : {
            ...(existing || {}),
            ...data,
            id: existing?.id || auth.uid,
            email: existing?.email || auth.email || '',
            role: existing?.role || 'seller',
            accountType: existing?.accountType || 'regular',
            isVerified: existing ? Boolean(existing.isVerified) : false,
            accountStatus: existing?.accountStatus || 'active',
            permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
          };
      db.upsertUserRecord(safeUser);
      pushedToD1 = await syncUserToD1(safeUser);
      stored = true;
    } else if (type === 'conversation') {
      if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
        res.status(403).json({ error: 'Access denied to this conversation' });
        return;
      }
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
    const callerIsAdmin = isAdminToken(auth);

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
      const rawListings = cfg.configured ? await getListingsFromD1() : db.getAllListingsRaw();
      const listings = rawListings.filter((ad: any) => {
        if (!sellerFilter && !callerIsAdmin) {
          if (String(ad.status || '').toLowerCase() !== 'active') return false;
          const u = ad.sellerId ? db.getUser(ad.sellerId) : undefined;
          if (ad.sellerSuspended === true || u?.accountStatus === 'suspended') return false;
        } else {
          if (statusFilter && statusFilter !== 'all' && String(ad.status || '').toLowerCase() !== statusFilter) return false;
        }
        if (categoryFilter && String(ad.categoryId || '') !== categoryFilter) return false;
        if (sellerFilter && String(ad.sellerId || '') !== sellerFilter) return false;
        return true;
      });
      res.json({ success: true, configured: cfg.configured, listings });
      return;
    }

    if (action === 'listing') {
      const id = String(req.query.id || '').trim();
      const listing = cfg.configured ? await getListingByIdFromD1(id) : (db.getListing(id) || null);
      if (listing && listing.status !== 'active') {
        if (!auth || (!callerIsAdmin && listing.sellerId !== actor.id && listing.sellerId !== auth.uid)) {
          res.status(404).json({ success: false, error: 'Listing not publicly available' });
          return;
        }
      }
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
      let normalizedSettings = settings;
      if (settings) {
        const normalizedPkgs = normalizePackagesMap(settings.packages, settings);
        const stdFee = Number(settings.standardListingFeeUgx ?? (settings as any).standard_listing_fee_ugx ?? normalizedPkgs.standard?.feeUgx ?? 5000);
        const renFee = Number(settings.renewalFeeUgx ?? (settings as any).renewal_fee_ugx ?? normalizedPkgs.renew?.feeUgx ?? normalizedPkgs.renew?.renewalFeeUgx ?? 2000);
        const featFee = Number((settings as any).featuredListingFeeUgx ?? (settings as any).featured_listing_fee_ugx ?? normalizedPkgs.featured?.feeUgx ?? 15000);
        const boostFee = Number((settings as any).boostedListingFeeUgx ?? normalizedPkgs.boosted?.feeUgx ?? 10000);
        const agentFee = Number((settings as any).agentListingFeeUgx ?? normalizedPkgs.agent?.feeUgx ?? 20000);
        const bizFee = Number((settings as any).businessListingFeeUgx ?? normalizedPkgs.business_pro?.feeUgx ?? 35000);
        const bizGoldFee = Number((settings as any).businessGoldenFeeUgx ?? normalizedPkgs.business_golden?.feeUgx ?? 65000);
        const diamFee = Number((settings as any).diamondListingFeeUgx ?? normalizedPkgs.diamond?.feeUgx ?? 100000);
        const durationDays = Number(settings.standardDurationDays ?? (settings as any).standard_duration_days ?? 30);
        const freePost = Boolean(settings.freePostingEnabled ?? (settings as any).free_posting_enabled ?? false);
        const freeRen = Boolean(settings.freeRenewalEnabled ?? (settings as any).free_renewal_enabled ?? false);
        const heroNotice = String(settings.heroNotice ?? (settings as any).hero_notice ?? '');

        normalizedSettings = {
          ...settings,
          siteName: String(settings.siteName || (settings as any).site_name || 'Kumpi Market Uganda'),
          site_name: String(settings.siteName || (settings as any).site_name || 'Kumpi Market Uganda'),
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
          heroNotice: heroNotice,
          hero_notice: heroNotice,
          packages: normalizedPkgs,
          packages_json: JSON.stringify(normalizedPkgs),
        } as PlatformSettings;
      }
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
      const existingW = db.getAllWantedRequestsRaw().find((w) => w.id === id);
      if (existingW && !callerIsAdmin && existingW.buyerId !== actor.id && existingW.buyerId !== auth.uid) {
        res.status(403).json({ success: false, error: 'You can only delete your own wanted request.' });
        return;
      }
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
    const callerIsAdmin = isAdminToken(auth);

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

      const nextAccountType =
        callerIsAdmin && (body.accountType === 'business' || body.accountType === 'regular')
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
      if (!callerIsAdmin) {
        if (!chosenPkg) {
          res.status(400).json({ success: false, error: 'Selected listing package is invalid.' });
          return;
        }
        if (chosenPkg.isActive === false) {
          res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
          return;
        }
        if (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business') {
          res.status(403).json({
            success: false,
            error: `Package "${chosenPkg.name}" is available for Business Accounts only.`,
          });
          return;
        }
      }

      const sellerId = callerIsAdmin ? String(raw.sellerId || auth.uid) : actor.id;
      const listing = { ...(raw as any), packageId: requestedPkgId, sellerId };
      const isPromotedTier = ['featured', 'boosted', 'agent', 'business_pro', 'business_golden', 'diamond'].includes(requestedPkgId);
      const durationDays = Math.max(1, Number(chosenPkg?.durationDays || liveSettings?.standardDurationDays || 30));

      if (!callerIsAdmin) {
        listing.sellerVerified = Boolean(actor.isVerified);
        delete listing.sellerSuspended;
        delete listing.rejectionReason;
        const requestedStatus = String(raw.status || 'active').toLowerCase();
        if (requestedStatus === 'awaiting_payment') {
          listing.status = 'awaiting_payment';
          listing.feePaidUgx = 0;
          listing.isFreeListing = false;
          listing.isPromoted = false;
        } else {
          const wantsFree = raw.isFreeListing === true || raw.paymentProvider === 'free_posting' || Number(raw.feePaidUgx ?? 0) === 0;
          if (wantsFree) {
            if (!liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: 'Free posting is currently disabled. Mobile Money payment is required.' });
              return;
            }
            listing.feePaidUgx = 0;
            listing.isFreeListing = true;
            listing.isPromoted = isPromotedTier;
            listing.paymentProvider = 'free_posting';
            listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
          } else {
            const requiredFee = Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000));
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
            listing.isFreeListing = false;
            listing.isPromoted = isPromotedTier;
            listing.jjumaTransactionId = payCheck.transactionId;
            listing.jjumaReference = payCheck.reference;
            listing.status = liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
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
      const nextPatch: Record<string, any> = { ...patch };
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
        const targetPkgId = String(nextPatch.packageId || existing.packageId || 'standard') === 'business'
          ? 'business_pro'
          : String(nextPatch.packageId || existing.packageId || 'standard');
        const chosenPkg = pkgMap[targetPkgId];
        const changingPackage = Boolean(nextPatch.packageId && targetPkgId !== String(existing.packageId || 'standard'));

        if ((activatingDraft || changingPackage) && chosenPkg) {
          if (chosenPkg.isActive === false) {
            res.status(400).json({ success: false, error: `The package "${chosenPkg.name}" is currently inactive.` });
            return;
          }
          if (chosenPkg.allowedAccountTypes === 'business' && actor.accountType !== 'business') {
            res.status(403).json({ success: false, error: `Package "${chosenPkg.name}" is available for Business Accounts only.` });
            return;
          }
        }

        if (activatingDraft || extendingExpiry || changingPackage) {
          const wantsFree = nextPatch.isFreeListing === true || nextPatch.paymentProvider === 'free_posting' || nextPatch.paymentProvider === 'free_renewal' || Number(nextPatch.feePaidUgx ?? 1) === 0;
          if (activatingDraft && wantsFree) {
            if (!liveSettings?.freePostingEnabled) {
              res.status(402).json({ success: false, error: 'Free posting is disabled. Payment verification is required.' });
              return;
            }
            nextPatch.feePaidUgx = 0;
            nextPatch.isFreeListing = true;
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
            const baseRenewalFee = Math.max(100, Number(pkgMap.renew?.renewalFeeUgx ?? pkgMap.renew?.feeUgx ?? liveSettings?.renewalFeeUgx ?? 2000));
            const pkgRenewalFee = Number(chosenPkg?.renewalFeeUgx || 0);
            const requiredFee = activatingDraft || changingPackage
              ? Math.max(100, Number(chosenPkg?.feeUgx ?? liveSettings?.standardListingFeeUgx ?? 5000))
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
            nextPatch.isFreeListing = false;
            nextPatch.isPromoted = ['featured', 'boosted', 'agent', 'business_pro', 'business_golden', 'diamond'].includes(targetPkgId);
            nextPatch.jjumaTransactionId = payCheck.transactionId;
            nextPatch.jjumaReference = payCheck.reference;
            nextPatch.status = activatingDraft && liveSettings?.autoApprovePaidListings === false ? 'pending_moderation' : 'active';
          }
        } else {
          delete nextPatch.feePaidUgx;
          delete nextPatch.isFreeListing;
          delete nextPatch.isPromoted;
          if (['rejected', 'pending_moderation', 'awaiting_payment'].includes(existingStatus)) {
            delete nextPatch.status;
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
        const existing = db.getUser(String(data.id));
        const safeUser = callerIsAdmin
          ? data
          : {
              ...(existing || {}),
              ...data,
              id: existing?.id || auth.uid,
              email: existing?.email || auth.email || '',
              role: existing?.role || 'seller',
              accountType: existing?.accountType || 'regular',
              isVerified: existing ? Boolean(existing.isVerified) : false,
              accountStatus: existing?.accountStatus || 'active',
              permissions: existing?.permissions || { canPostAds: true, canMessage: true, canPostWanted: true },
            };
        db.upsertUserRecord(safeUser);
        ok = await syncUserToD1(safeUser);
      } else if (type === 'wanted_request') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.permissions?.canPostWanted === false)) {
          res.status(403).json({ success: false, error: 'Account cannot post wanted requests right now.' });
          return;
        }
        const w = callerIsAdmin ? data : { ...data, buyerId: actor.id };
        db.upsertWantedRequestFromSync(w);
        ok = await syncWantedToD1(w);
      } else if (type === 'report') {
        const r = { ...data, reporterId: actor.id };
        db.upsertReportFromSync(r);
        ok = await syncReportToD1(r);
      } else if (type === 'conversation') {
        if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.permissions?.canMessage === false)) {
          res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
          return;
        }
        if (!callerIsAdmin && data.buyerId !== actor.id && data.sellerId !== actor.id && data.buyerId !== auth.uid && data.sellerId !== auth.uid) {
          res.status(403).json({ success: false, error: 'Access denied to this conversation.' });
          return;
        }
        ok = await syncConversationToD1(data);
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
        } else {
          ok = await syncPaymentToD1(data);
        }
      }
      res.json({ success: true, synced: ok, configured: cfg.configured });
      return;
    }

    if (action === 'send-message') {
      if (!callerIsAdmin && (actor.accountStatus === 'suspended' || actor.permissions?.canMessage === false)) {
        res.status(403).json({ success: false, error: 'Messaging is currently disabled for your account.' });
        return;
      }
      const conversationId = String(body.conversationId || body.id || '').trim();
      const text = String(body.text || '').trim();
      if (!conversationId || !text) {
        res.status(400).json({ success: false, error: 'conversationId and text are required.' });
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
        targetConv = {
          id: conversationId,
          listingId: String(body.listingId || ''),
          listingTitle: String(body.listingTitle || 'Listing Inquiry'),
          listingPrice: Number(body.listingPrice || 0),
          buyerId: String(body.buyerId || actor.id),
          buyerName: String(body.buyerName || actor.name || 'Buyer'),
          sellerId: String(body.sellerId || 'seller'),
          sellerName: String(body.sellerName || 'Seller'),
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
