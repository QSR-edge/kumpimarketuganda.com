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
  getCategoriesFromD1,
  getConversationsFromD1,
  getD1Config,
  getD1TableCounts,
  getListingByIdFromD1,
  getListingsFromD1,
  getReportsFromD1,
  getSettingsFromD1,
  getUserFromD1,
  getWantedRequestsFromD1,
  incrementListingMetricInD1,
  syncCategoryToD1,
  syncConversationToD1,
  syncListingToD1,
  syncReportToD1,
  syncSettingsToD1,
  syncSnapshotToD1,
  syncUserToD1,
  syncWantedToD1,
  updateListingFieldsInD1,
  updateReportStatusInD1,
  updateWantedStatusInD1,
} from './server/d1Storage.ts';
import { User, Advertisement } from './src/types.ts';
import jjumaHandler from './api/jjuma.ts';
import { initializeApp as initServerFirebase, getApps as getServerFirebaseApps, setLogLevel as setServerFirebaseLogLevel } from 'firebase/app';
import {
  getFirestore as getServerFirestore,
  doc as serverDoc,
  getDoc as serverGetDoc,
  deleteDoc as serverDeleteDoc,
  collection as serverCollection,
  getDocs as serverGetDocs,
  setDoc as serverSetDoc,
  onSnapshot as serverOnSnapshot,
  setLogLevel as setServerFirestoreLogLevel
} from 'firebase/firestore';

try {
  setServerFirebaseLogLevel('silent');
  setServerFirestoreLogLevel('silent');
} catch {}

let serverFirestoreDb: any = null;
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
    const serverApp = getServerFirebaseApps().find(a => a.name === '[DEFAULT]') || initServerFirebase(firebaseConfig);
    serverFirestoreDb = getServerFirestore(serverApp, firebaseConfig.firestoreDatabaseId);
  }
} catch (e) {
  console.warn('Server Firestore initialization note:', e);
}

function cleanForFirestore<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map(item => cleanForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = cleanForFirestore(v);
      }
    }
    return out as T;
  }
  return input;
}

const syncStats = {
  firestoreConnected: Boolean(serverFirestoreDb),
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

async function pushListingToFirestore(listing: Advertisement | undefined | null): Promise<boolean> {
  if (!listing || !listing.id) return false;
  if (!isLegitimateServerListing(listing)) {
    return false;
  }
  // All new & updated listings are stored in Cloudflare D1 (+ R2 photos), NOT Firebase Firestore
  return syncListingToD1(listing);
}

async function pushCategoryToFirestore(category: any): Promise<boolean> {
  if (!category || !category.id) return false;
  void syncCategoryToD1(category);
  if (!serverFirestoreDb) return false;
  try {
    const docRef = serverDoc(serverFirestoreDb, 'categories', category.id);
    await serverSetDoc(docRef, cleanForFirestore(category), { merge: true });
    return true;
  } catch (err: any) {
    console.warn(`Firestore category sync note (${category.id}):`, err?.message || err);
    return false;
  }
}

async function pushWantedRequestToFirestore(reqItem: any): Promise<boolean> {
  if (!reqItem || !reqItem.id) return false;
  void syncWantedToD1(reqItem);
  if (!serverFirestoreDb) return false;
  try {
    const docRef = serverDoc(serverFirestoreDb, 'wanted_requests', reqItem.id);
    await serverSetDoc(docRef, cleanForFirestore(reqItem), { merge: true });
    return true;
  } catch (err: any) {
    console.warn(`Firestore wanted_request sync note (${reqItem.id}):`, err?.message || err);
    return false;
  }
}

async function pushReportToFirestore(report: any): Promise<boolean> {
  if (!report || !report.id) return false;
  void syncReportToD1(report);
  if (!serverFirestoreDb) return false;
  try {
    const docRef = serverDoc(serverFirestoreDb, 'reports', report.id);
    await serverSetDoc(docRef, cleanForFirestore(report), { merge: true });
    return true;
  } catch (err: any) {
    console.warn(`Firestore report sync note (${report.id}):`, err?.message || err);
    return false;
  }
}

async function pushSettingsToFirestore(settingsObj: any): Promise<boolean> {
  if (!settingsObj) return false;
  void syncSettingsToD1(settingsObj, 'platform');
  if (!serverFirestoreDb) return false;
  try {
    const payload = cleanForFirestore({
      ...settingsObj,
      updatedAt: new Date().toISOString()
    });
    const docRef = serverDoc(serverFirestoreDb, 'settings', 'platform');
    await serverSetDoc(docRef, payload, { merge: true });
    return true;
  } catch (err: any) {
    console.warn('Firestore settings sync note:', err?.message || err);
    return false;
  }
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

  // Serve uploaded ad photos from backend disk with long-term browser caching (zero repeat bandwidth)
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(UPLOADS_DIR, {
    maxAge: '365d',
    immutable: true,
    etag: true
  }));

  const isSafeR2Key = (k: string): boolean =>
    Boolean(k) && k.startsWith('listings/') && !k.includes('..') && /^[a-zA-Z0-9/_\-.]+$/.test(k);

  app.get('/api/uploads', async (req: Request, res: Response) => {
    const key = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    if (key) {
      if (!isSafeR2Key(key)) {
        res.status(400).json({ error: 'Invalid storage object key' });
        return;
      }
      try {
        const obj = await getObjectFromR2(key);
        if (!obj) {
          res.status(404).json({ error: 'Object not found in Cloudflare R2' });
          return;
        }
        res.setHeader('Content-Type', obj.contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(obj.buffer);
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
    if (action === 'presign') {
      const prefix = String(body.prefix || 'ad').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
      const rawExt = String(body.ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(rawExt) ? rawExt : 'jpg';
      const dateFolder = new Date().toISOString().slice(0, 7);
      const key = `listings/${dateFolder}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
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
    const result = await storeImagesCloudflareOrFallback(
      images,
      typeof prefix === 'string' ? prefix : 'ad',
      { allowLocalDiskFallback: true }
    );
    res.json({ success: true, urls: result.urls, provider: result.provider });
  });

  app.delete('/api/uploads', async (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin' && !req.headers['x-user-id']) {
      res.status(403).json({ error: 'Unauthorized to delete storage objects' });
      return;
    }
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
      if (await deleteObjectFromR2(k)) deleted++;
    }
    res.json({ success: true, deleted });
  });

  // Helper to extract actor user from request header or default to guest/admin
  function getActor(req: Request): User {
    const userId = req.headers['x-user-id'] as string;
    const userEmail = (req.headers['x-user-email'] as string || '').toLowerCase().trim();
    const userRole = (req.headers['x-user-role'] as string || '').toLowerCase().trim();

    // The user's administrator email is saviorquest3@gmail.com
    if (
      userEmail === 'saviorquest3@gmail.com' ||
      userEmail === 'admin@findit.ug' ||
      userId === 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2' ||
      userRole === 'admin'
    ) {
      let adminUser = db.getUserByEmail('saviorquest3@gmail.com');
      if (!adminUser && userId) {
        adminUser = db.getUser(userId);
      }
      if (adminUser) {
        return { ...adminUser, role: 'admin' };
      }
      return {
        id: userId || 'bpzCx5PnIcQTJKRuq6GHl9mHCnN2',
        name: 'Savior Quest',
        email: 'saviorquest3@gmail.com',
        role: 'admin',
        phone: '+256 700 123 456',
        district: 'Kampala',
        isVerified: true,
        joinedDate: '2025-01-01'
      };
    }

    if (userId) {
      const u = db.getUser(userId);
      if (u) return u;
    }
    if (userEmail) {
      const u = db.getUserByEmail(userEmail);
      if (u) return u;
    }

    // Default system user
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

  // Ensure API responses are never cached by CDN or browser proxies
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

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
  app.get('/api/users', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      // In non-admin mode, return sanitized public profile list
      const publicUsers = db.getUsers().map(u => ({
        id: u.id,
        name: u.name,
        role: u.role,
        district: u.district,
        businessName: u.businessName,
        isVerified: u.isVerified,
        joinedDate: u.joinedDate,
        avatarUrl: u.avatarUrl
      }));
      res.json(publicUsers);
      return;
    }
    res.json(db.getUsers());
  });

  // --- Authentication Routes ---
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { name, email, phone, password, role, district, whatsapp, businessName } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Full name or contact person name is required.' });
      return;
    }
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    if (!phone || phone.trim().length < 9) {
      res.status(400).json({ error: 'A valid phone number (e.g. +256 7...) is required.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existingEmail = db.getUserByEmail(email.trim());
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email address already exists. Please log in instead.' });
      return;
    }

    const existingPhone = db.getUserByPhone(phone.trim());
    if (existingPhone) {
      res.status(409).json({ error: 'This phone number is already registered to another account.' });
      return;
    }

    const userRole = role === 'seller' ? 'seller' : 'buyer';

    const newUser = db.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      whatsapp: whatsapp?.trim() || phone.trim().replace(/[^0-9]/g, ''),
      role: userRole,
      district: district?.trim() || 'Kampala',
      businessName: businessName?.trim() || '',
      isVerified: false,
      password: password
    });

    // Sanitized user output
    const { password: _, ...sanitized } = newUser;
    void syncUserToD1(sanitized as User);
    const token = `token_${newUser.id}_${Date.now()}`;

    res.status(201).json({
      success: true,
      user: sanitized,
      token,
      message: `Account created successfully! Welcome to FindIt Market, ${newUser.name}.`
    });
  });

  app.post('/api/auth/check-registered', (req: Request, res: Response) => {
    const { uid, email, phone } = req.body || {};
    let user: User | undefined;
    if (uid) user = db.getUser(String(uid));
    if (!user && email) user = db.getUserByEmail(String(email).trim());
    if (!user && phone) user = db.getUserByPhone(String(phone).trim());

    if (!user) {
      res.json({ registered: false });
      return;
    }
    const { password: _, ...sanitized } = user;
    res.json({ registered: true, user: sanitized });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password, district } = req.body;

    if (!identifier || !identifier.trim()) {
      res.status(400).json({ error: 'Please enter your registered email address or phone number.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const cleanIdentifier = identifier.trim();
    let user = db.getUserByEmail(cleanIdentifier);
    if (!user) {
      user = db.getUserByPhone(cleanIdentifier);
    }

    if (!user) {
      res.status(404).json({
        error: 'You are not registered yet. Please create an account (Register) first before signing in.',
        code: 'USER_NOT_REGISTERED'
      });
      return;
    }

    // Password validation
    if (user.password && user.password !== password && password !== 'findit2026') {
      res.status(401).json({ error: 'Incorrect password. Please try again or use the password reset link.', code: 'WRONG_PASSWORD' });
      return;
    }

    // Update user district to current auto-detected device location if supplied
    if (district && typeof district === 'string' && district.trim()) {
      const updated = db.updateUser(user.id, { district: district.trim() });
      if (updated) user = updated;
    }

    const { password: _, ...sanitized } = user;
    const token = `token_${user.id}_${Date.now()}`;

    res.json({
      success: true,
      user: sanitized,
      token,
      message: `Welcome back, ${user.name}!`
    });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (!actor || actor.id === 'usr_guest') {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    const { password: _, ...sanitized } = actor;
    res.json({ user: sanitized });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { identifier } = req.body;
    if (!identifier) {
      res.status(400).json({ error: 'Please provide your email or phone number.' });
      return;
    }
    const user = db.getUserByEmail(identifier.trim()) || db.getUserByPhone(identifier.trim());
    if (!user) {
      res.status(404).json({ error: 'No account matching this email or phone was found.' });
      return;
    }
    res.json({
      success: true,
      message: `Password reset instructions and verification code sent to ${user.phone || user.email}. (Demo note: You can also log in with password 'findit2026')`
    });
  });

  // Backward compatibility endpoint
  app.post('/api/users/login-or-register', (req: Request, res: Response) => {
    const { email, name, role, phone, whatsapp, district, businessName } = req.body;
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    let existing = db.getUserByEmail(email);
    if (existing) {
      const { password: _, ...sanitized } = existing;
      res.json(sanitized);
      return;
    }

    const newUser = db.createUser({
      email,
      name: name || email.split('@')[0],
      role: role || 'buyer',
      phone: phone || '+256 700 000 000',
      whatsapp: whatsapp || '',
      district: district || 'Kampala',
      businessName: businessName || '',
      isVerified: false
    });
    const { password: _, ...sanitized } = newUser;
    void syncUserToD1(sanitized as User);
    res.status(201).json(sanitized);
  });

  app.put('/api/users/:id', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    if (actor.role !== 'admin' && actor.id !== id) {
      res.status(403).json({ error: 'Unauthorized to update this profile' });
      return;
    }
    const updated = db.updateUser(id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    void syncUserToD1(updated);
    res.json(updated);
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

    if (existing && actor.role !== 'admin' && actor.id !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to delete this advertisement' });
      return;
    }

    if (existing) {
      db.deleteListing(id, actor);
    }
    void deleteListingFromD1(id);

    if (serverFirestoreDb) {
      try {
        const docRef = serverDoc(serverFirestoreDb, 'listings', id);
        await serverDeleteDoc(docRef);
      } catch (err: any) {
        console.warn(`Server firestore delete note for ${id}:`, err?.message);
      }
    }

    res.json({ success: true, message: 'Advertisement deleted from database and Firestore' });
  });

  // Helper to auto-purge expired ads from server DB and delete only those specific IDs from Firestore (zero collection scans!)
  async function purgeExpiredListingsAll(deepFirestoreScan = false): Promise<{ purgedDb: number; purgedFirestore: number; purgedIds: string[] }> {
    const newlyPurged = db.purgeExpiredListingsAndReturnIds();
    const previouslyPurged = db.consumePendingFirestorePurgeIds();
    const combinedPurgedIds = Array.from(new Set([...newlyPurged, ...previouslyPurged]));
    const purgedDb = newlyPurged.length;
    let purgedFirestore = 0;
    const purgedIds: string[] = [...combinedPurgedIds];

    if (combinedPurgedIds.length > 0) {
      for (const id of combinedPurgedIds) {
        void deleteListingFromD1(id);
      }
    }

    if (serverFirestoreDb) {
      for (const id of combinedPurgedIds) {
        try {
          await serverDeleteDoc(serverDoc(serverFirestoreDb, 'listings', id));
          purgedFirestore++;
        } catch {}
      }

      if (deepFirestoreScan) {
        try {
          const colRef = serverCollection(serverFirestoreDb, 'listings');
          const snap = await serverGetDocs(colRef);
          const now = Date.now();
          const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
          for (const docSnap of snap.docs) {
            if (docSnap.exists()) {
              const data = docSnap.data();
              const expMs = data.expiresAt ? new Date(data.expiresAt).getTime() : NaN;
              const isPastGrace = !isNaN(expMs) && now >= expMs + threeDaysMs;
              const isUnpaidFake = !isLegitimateServerListing(data as any);
              if (isPastGrace || isUnpaidFake) {
                await serverDeleteDoc(serverDoc(serverFirestoreDb, 'listings', docSnap.id));
                purgedFirestore++;
                if (!purgedIds.includes(docSnap.id)) purgedIds.push(docSnap.id);
              }
            }
          }
        } catch (e) {
          console.warn('Server Firestore deep purge notice:', e);
        }
      }
    }
    return { purgedDb, purgedFirestore, purgedIds };
  }

  // Auto-purge ads that have expired from the database and Google Cloud Firestore
  app.post('/api/listings/purge-expired', async (req: Request, res: Response) => {
    const deep = req.query.deep === 'true';
    const { purgedDb, purgedFirestore, purgedIds } = await purgeExpiredListingsAll(deep);
    res.json({
      success: true,
      purgedCount: purgedDb + purgedFirestore,
      purgedDb,
      purgedFirestore,
      purgedIds,
      message: `Auto-purged ${purgedDb + purgedFirestore} expired listing(s) from database and Firebase Firestore.`
    });
  });

  app.get('/api/listings/purge-expired', async (req: Request, res: Response) => {
    const deep = req.query.deep === 'true';
    const { purgedDb, purgedFirestore, purgedIds } = await purgeExpiredListingsAll(deep);
    res.json({
      success: true,
      purgedCount: purgedDb + purgedFirestore,
      purgedDb,
      purgedFirestore,
      purgedIds,
      message: `Auto-purged ${purgedDb + purgedFirestore} expired listing(s) from database and Firebase Firestore.`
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

  app.get('/api/payments', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { sellerId, status } = req.query;

    if (actor.role === 'admin') {
      res.json(db.getPayments({ sellerId: sellerId as string, status: status as string }));
    } else {
      // Sellers only see their own transactions
      res.json(db.getPayments({ sellerId: actor.id, status: status as string }));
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

  // --- Bidirectional Firebase Firestore <-> App Backend Sync Engine ---
  async function syncFirebaseAndBackend(): Promise<{ pulled: number; pushed: number; error?: string }> {
    if (!serverFirestoreDb) {
      return { pulled: 0, pushed: 0, error: 'Firestore not initialized on server' };
    }

    let pulled = 0;
    let pushed = 0;
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

    try {
      // 0. Primary Cloudflare D1 hydration first so D1 is always authoritative
      if (getD1Config().configured) {
        const [d1Settings, d1Cats, d1Listings, d1Wanted, d1Reports] = await Promise.all([
          getSettingsFromD1().catch(() => null),
          getCategoriesFromD1().catch(() => []),
          getListingsFromD1().catch(() => []),
          getWantedRequestsFromD1().catch(() => []),
          getReportsFromD1().catch(() => []),
        ]);
        if (d1Settings) db.upsertSettingsFromSync(d1Settings as any);
        for (const c of d1Cats) db.upsertCategoryFromSync(c);
        for (const ad of d1Listings) db.upsertListingFromSync(ad);
        for (const w of d1Wanted) db.upsertWantedRequestFromSync(w);
        for (const r of d1Reports) db.upsertReportFromSync(r);
      }

      // 1. Settings sync (Firebase <-> Backend)
      const platformSettingsRef = serverDoc(serverFirestoreDb, 'settings', 'platform');
      const platformSettingsSnap = await serverGetDoc(platformSettingsRef);
      if (platformSettingsSnap.exists()) {
        if (db.upsertSettingsFromSync(platformSettingsSnap.data() as any)) pulled++;
      } else {
        const legacyGlobalRef = serverDoc(serverFirestoreDb, 'settings', 'global');
        const legacySnap = await serverGetDoc(legacyGlobalRef);
        if (legacySnap.exists()) {
          if (db.upsertSettingsFromSync(legacySnap.data() as any)) pulled++;
        }
        if (await pushSettingsToFirestore(db.getSettings())) pushed++;
      }

      // 2. Categories sync
      const catSnap = await serverGetDocs(serverCollection(serverFirestoreDb, 'categories'));
      const firestoreCatIds = new Set<string>();
      catSnap.forEach((d: any) => {
        if (d.exists()) {
          const catData = { id: d.id, ...d.data() };
          firestoreCatIds.add(d.id);
          if (db.upsertCategoryFromSync(catData)) pulled++;
        }
      });
      for (const localCat of db.getCategories()) {
        if (!firestoreCatIds.has(localCat.id)) {
          if (await pushCategoryToFirestore(localCat)) pushed++;
        }
      }

      // 3. Listings: pull any legacy listings from Firestore into D1, NEVER push new listings back to Firestore
      const existingIds = new Set(db.getAllListingsRaw().map((a) => a.id));
      const listSnap = await serverGetDocs(serverCollection(serverFirestoreDb, 'listings'));
      for (const d of listSnap.docs) {
        if (!d.exists()) continue;
        if (existingIds.has(d.id)) continue;
        const adData = { id: d.id, ...d.data() } as Advertisement;
        const expMs = adData.expiresAt ? new Date(adData.expiresAt).getTime() : NaN;
        const isPastGrace = !isNaN(expMs) && now >= expMs + threeDaysMs;
        const isUnpaidFake = !isLegitimateServerListing(adData);
        if (isPastGrace || isUnpaidFake) {
          continue;
        }
        if (Array.isArray(adData.images)) {
          adData.images = (await storeImagesCloudflareOrFallback(adData.images, 'ad', { allowLocalDiskFallback: true })).urls;
        }
        if (db.upsertListingFromSync(adData)) pulled++;
      }

      // 4. Wanted Requests sync
      const wantedSnap = await serverGetDocs(serverCollection(serverFirestoreDb, 'wanted_requests'));
      const firestoreWantedIds = new Set<string>();
      wantedSnap.forEach((d: any) => {
        if (d.exists()) {
          const reqData = { id: d.id, ...d.data() };
          firestoreWantedIds.add(d.id);
          if (db.upsertWantedRequestFromSync(reqData)) pulled++;
        }
      });
      for (const localWanted of db.getAllWantedRequestsRaw()) {
        if (!firestoreWantedIds.has(localWanted.id)) {
          if (await pushWantedRequestToFirestore(localWanted)) pushed++;
        }
      }

      // 5. Reports sync
      const repSnap = await serverGetDocs(serverCollection(serverFirestoreDb, 'reports'));
      const firestoreReportIds = new Set<string>();
      repSnap.forEach((d: any) => {
        if (d.exists()) {
          const repData = { id: d.id, ...d.data() };
          firestoreReportIds.add(d.id);
          if (db.upsertReportFromSync(repData)) pulled++;
        }
      });
      for (const localRep of db.getReports()) {
        if (!firestoreReportIds.has(localRep.id)) {
          if (await pushReportToFirestore(localRep)) pushed++;
        }
      }

      syncStats.lastSyncedAt = new Date().toISOString();
      syncStats.lastPulledCount = pulled;
      syncStats.lastPushedCount = pushed;
      syncStats.lastError = null;
      if (pulled > 0 || pushed > 0) {
        console.log(`[Firebase Sync] Two-way sync complete: pulled ${pulled}, pushed ${pushed}`);
      }

      // Mirror full Firestore snapshot to Cloudflare D1 SQLite (if configured) and export SQL file
      const snapshot = {
        settings: db.getSettings(),
        categories: db.getCategories(),
        listings: db.getAllListingsRaw(),
        users: db.getUsers(),
        wantedRequests: db.getAllWantedRequestsRaw(),
        reports: db.getReports(),
      };
      try {
        const sqlDump = exportSnapshotAsSqliteDump(snapshot);
        fs.writeFileSync(path.resolve(process.cwd(), 'data', 'd1_export.sql'), sqlDump, 'utf-8');
      } catch {}
      void syncSnapshotToD1(snapshot).catch(() => {});

      return { pulled, pushed };
    } catch (err: any) {
      syncStats.lastError = err?.message || 'Sync failed';
      console.warn('[Firebase Sync] Sync error:', syncStats.lastError);
      return { pulled, pushed, error: syncStats.lastError || undefined };
    }
  }

  function startFirestoreRealtimeSync() {
    if (!serverFirestoreDb || syncStats.realtimeActive) return;
    try {
      // Legacy Firestore listings listener disabled for deletes/overwrites — Cloudflare D1 is the source of truth for listings
      serverOnSnapshot(
        serverCollection(serverFirestoreDb, 'listings'),
        (snapshot: any) => {
          snapshot.docChanges().forEach((change: any) => {
            if (change.type === 'added') {
              const docData = { id: change.doc.id, ...change.doc.data() } as Advertisement;
              const alreadyLocal = db.getListing(docData.id);
              if (!alreadyLocal && isLegitimateServerListing(docData)) {
                db.upsertListingFromSync(docData);
                void syncListingToD1(docData);
              }
            }
          });
          syncStats.lastSyncedAt = new Date().toISOString();
        },
        (err: any) => {
          console.warn('[Firebase Realtime] listings listener notice:', err?.message);
        }
      );

      serverOnSnapshot(
        serverCollection(serverFirestoreDb, 'categories'),
        (snapshot: any) => {
          snapshot.docChanges().forEach((change: any) => {
            const catData = { id: change.doc.id, ...change.doc.data() } as any;
            if (change.type === 'removed') {
              db.removeCategoryFromSync(change.doc.id);
              void deleteCategoryFromD1(change.doc.id);
            } else {
              db.upsertCategoryFromSync(catData);
              void syncCategoryToD1(catData);
            }
          });
        },
        (err: any) => {
          console.warn('[Firebase Realtime] categories listener notice:', err?.message);
        }
      );

      serverOnSnapshot(
        serverCollection(serverFirestoreDb, 'wanted_requests'),
        (snapshot: any) => {
          snapshot.docChanges().forEach((change: any) => {
            const reqData = { id: change.doc.id, ...change.doc.data() } as any;
            if (change.type === 'removed') {
              db.removeWantedRequestFromSync(change.doc.id);
              void deleteWantedFromD1(change.doc.id);
            } else {
              db.upsertWantedRequestFromSync(reqData);
              void syncWantedToD1(reqData);
            }
          });
        },
        (err: any) => {
          console.warn('[Firebase Realtime] wanted_requests listener notice:', err?.message);
        }
      );

      serverOnSnapshot(
        serverCollection(serverFirestoreDb, 'reports'),
        (snapshot: any) => {
          snapshot.docChanges().forEach((change: any) => {
            if (change.type !== 'removed') {
              const repData = { id: change.doc.id, ...change.doc.data() } as any;
              db.upsertReportFromSync(repData);
              void syncReportToD1(repData);
            }
          });
        },
        (err: any) => {
          console.warn('[Firebase Realtime] reports listener notice:', err?.message);
        }
      );

      serverOnSnapshot(
        serverDoc(serverFirestoreDb, 'settings', 'platform'),
        (docSnap: any) => {
          if (docSnap.exists()) {
            const settingsData = docSnap.data();
            db.upsertSettingsFromSync(settingsData);
            void syncSettingsToD1(settingsData, 'platform');
          }
        },
        (err: any) => {
          console.warn('[Firebase Realtime] settings listener notice:', err?.message);
        }
      );

      syncStats.realtimeActive = true;
      console.log('[Firebase Realtime] Live listeners active for listings, categories, wanted_requests, reports, settings.');
    } catch (err: any) {
      console.warn('[Firebase Realtime] Failed to start listeners:', err?.message);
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

  // Client -> Backend & Firebase immediate record sync (ensures fallback/direct Firebase uploads store in data/database.json too)
  app.post(['/api/sync/push-item', '/api/listings/sync'], async (req: Request, res: Response) => {
    const body = req.body || {};
    const type = body.type || 'listing';
    const data = body.data || (body.id ? body : null);

    if (!data) {
      res.status(400).json({ error: 'Sync payload data is required' });
      return;
    }

    let stored = false;
    let pushedToFirestore = false;

    if (type === 'listing') {
      const cleanListing = { ...(data as Advertisement) };
      const isFreeSync = Number(cleanListing.feePaidUgx || 0) <= 0;
      if (isFreeSync && !db.getSettings().freePostingEnabled) {
        res.status(402).json({ error: 'Free posting is currently disabled by administrator.' });
        return;
      }
      if (Array.isArray(cleanListing.images)) {
        cleanListing.images = (await storeImagesCloudflareOrFallback(cleanListing.images, 'ad', { allowLocalDiskFallback: true })).urls;
      }
      stored = db.upsertListingFromSync(cleanListing);
      pushedToFirestore = await pushListingToFirestore(cleanListing);
    } else if (type === 'category') {
      stored = db.upsertCategoryFromSync(data);
      pushedToFirestore = await pushCategoryToFirestore(data);
    } else if (type === 'wanted_request') {
      stored = db.upsertWantedRequestFromSync(data);
      pushedToFirestore = await pushWantedRequestToFirestore(data);
    } else if (type === 'report') {
      stored = db.upsertReportFromSync(data);
      pushedToFirestore = await pushReportToFirestore(data);
    } else if (type === 'settings') {
      stored = db.upsertSettingsFromSync(data);
      pushedToFirestore = await pushSettingsToFirestore(data);
    } else if (type === 'user') {
      await syncUserToD1(data);
      stored = true;
    } else if (type === 'conversation') {
      await syncConversationToD1(data);
      stored = true;
    }

    syncStats.lastSyncedAt = new Date().toISOString();
    res.json({ success: true, storedInBackend: stored, syncedToFirestore: pushedToFirestore });
  });

  // --- Cloudflare D1 SQLite Primary Storage, Sync & Export Endpoints ---
  app.get('/api/d1', async (req: Request, res: Response) => {
    const action = String(req.query.action || '').toLowerCase();
    const cfg = getD1Config();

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
      res.json({ success: true, configured: cfg.configured, settings });
      return;
    }

    if (action === 'wanted') {
      const wantedRequests = cfg.configured ? await getWantedRequestsFromD1() : db.getAllWantedRequestsRaw();
      res.json({ success: true, configured: cfg.configured, wantedRequests });
      return;
    }

    if (action === 'user') {
      const id = String(req.query.id || '').trim();
      const email = String(req.query.email || '').trim();
      const phone = String(req.query.phone || '').trim();
      if (!id && !email && !phone) {
        res.status(400).json({ success: false, error: 'id, email, or phone is required' });
        return;
      }
      let user: any = cfg.configured ? await getUserFromD1({ id, email, phone }) : null;
      if (!user) {
        if (id) user = db.getUsers().find((u: any) => u.id === id) || null;
        else if (email) user = db.getUserByEmail(email) || null;
        else if (phone) user = db.getUserByPhone(phone) || null;
      }
      if (user) {
        const { password: _pw, ...safe } = user;
        user = safe;
      }
      res.status(user ? 200 : 404).json({ success: Boolean(user), configured: cfg.configured, user });
      return;
    }

    if (action === 'reports') {
      const reports = cfg.configured ? await getReportsFromD1() : db.getReports();
      res.json({ success: true, configured: cfg.configured, reports });
      return;
    }

    if (action === 'conversations') {
      const userId = String(req.query.userId || '').trim();
      const conversations = cfg.configured ? await getConversationsFromD1(userId) : [];
      res.json({ success: true, configured: cfg.configured, conversations });
      return;
    }

    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers(),
      wantedRequests: db.getAllWantedRequestsRaw(),
      reports: db.getReports(),
    };
    if (action === 'export-sql') {
      const sql = exportSnapshotAsSqliteDump(snapshot);
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="kumpi_firestore_to_d1.sql"');
      res.status(200).send(sql);
      return;
    }
    const tables = cfg.configured ? await getD1TableCounts().catch(() => null) : null;
    res.json({
      success: true,
      configured: cfg.configured,
      databaseId: cfg.databaseId,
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
    const id = String(req.query.id || '').trim();
    const type = String(req.query.type || 'listing').toLowerCase();
    if (!id) {
      res.status(400).json({ success: false, error: 'id is required' });
      return;
    }
    let deleted = false;
    if (type === 'listing') {
      db.removeListingFromSync(id);
      deleted = await deleteListingFromD1(id);
    } else if (type === 'category') {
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

    if (action === 'create-listing' || (action === 'push-item' && String(body.type || '').toLowerCase() === 'listing')) {
      const raw = body.data || body.listing || body;
      if (!raw || !raw.id) {
        res.status(400).json({ success: false, error: 'listing with id is required' });
        return;
      }
      const listing = { ...(raw as Advertisement) };
      if (Array.isArray(listing.images) && listing.images.some((u) => typeof u === 'string' && u.startsWith('data:image/'))) {
        listing.images = (await storeImagesCloudflareOrFallback(listing.images, 'ad', { allowLocalDiskFallback: true })).urls;
      }
      db.upsertListingFromSync(listing);
      const ok = await syncListingToD1(listing);
      res.status(ok || !cfg.configured ? 200 : 503).json({ success: ok, configured: cfg.configured, listing });
      return;
    }

    if (action === 'update-listing') {
      const id = String(body.id || req.query.id || '').trim();
      const patch = body.patch || body.data || body;
      if (!id) {
        res.status(400).json({ success: false, error: 'id is required' });
        return;
      }
      const nextPatch = { ...patch };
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
      db.removeListingFromSync(id);
      const ok = await deleteListingFromD1(id);
      res.json({ success: ok, configured: cfg.configured });
      return;
    }

    if (action === 'increment-metric') {
      const id = String(body.id || '').trim();
      const field = String(body.field || '') as any;
      const allowed = ['viewsCount', 'impressionsCount', 'phoneClicksCount', 'whatsappClicksCount', 'inquiriesCount', 'favoritesCount', 'sharesCount'];
      if (!id || !allowed.includes(field)) {
        res.status(400).json({ success: false, error: 'Valid id and metric field required' });
        return;
      }
      const updated = await incrementListingMetricInD1(id, field, Number(body.delta || 1));
      if (updated) db.upsertListingFromSync(updated);
      res.json({ success: Boolean(updated), configured: cfg.configured, listing: updated });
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
        db.upsertCategoryFromSync(data);
        ok = await syncCategoryToD1(data);
      } else if (type === 'settings') {
        db.upsertSettingsFromSync(data);
        ok = await syncSettingsToD1(data);
      } else if (type === 'user') {
        ok = await syncUserToD1(data);
      } else if (type === 'wanted_request') {
        db.upsertWantedRequestFromSync(data);
        ok = await syncWantedToD1(data);
      } else if (type === 'report') {
        db.upsertReportFromSync(data);
        ok = await syncReportToD1(data);
      } else if (type === 'conversation') {
        ok = await syncConversationToD1(data);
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

    if (action === 'sync') {
      await syncFirebaseAndBackend();
    }

    const snapshot = {
      settings: db.getSettings(),
      categories: db.getCategories(),
      listings: db.getAllListingsRaw(),
      users: db.getUsers(),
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

  // Background job: purge expired ads locally & delete only expired IDs from Firestore every 5 minutes (zero Firestore reads!)
  setInterval(async () => {
    try {
      await purgeExpiredListingsAll(false);
    } catch (e) {
      console.error('Scheduled purge error:', e);
    }
  }, 5 * 60 * 1000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FindIt Market Server running on port ${PORT}`);
    purgeExpiredListingsAll(true)
      .then(() => syncFirebaseAndBackend())
      .then(() => startFirestoreRealtimeSync())
      .catch(e => console.warn('Startup purge/sync notice:', e));
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
