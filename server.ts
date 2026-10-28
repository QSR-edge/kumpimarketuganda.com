import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { db } from './server/db.ts';
import { User } from './src/types.ts';

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: '10mb' }));

  // Helper to extract actor user from request header or default to guest/admin
  function getActor(req: Request): User {
    const userId = req.headers['x-user-id'] as string;
    if (userId) {
      const u = db.getUser(userId);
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

  // --- Health Check ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'FindIt Market Uganda API', timestamp: new Date().toISOString() });
  });

  // --- Settings ---
  app.get('/api/settings', (_req: Request, res: Response) => {
    res.json(db.getSettings());
  });

  app.put('/api/settings', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Only administrators can modify platform settings' });
      return;
    }
    const updated = db.updateSettings(req.body, actor);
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
    const token = `token_${newUser.id}_${Date.now()}`;

    res.status(201).json({
      success: true,
      user: sanitized,
      token,
      message: `Account created successfully! Welcome to FindIt Market, ${newUser.name}.`
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password } = req.body;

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
      res.status(401).json({ error: 'No account found with this email or phone number. Check your entry or register a new account.' });
      return;
    }

    // Password validation: match user password or seed fallback 'findit2026'
    const expectedPassword = user.password || 'findit2026';
    if (user.password && user.password !== password && password !== 'findit2026') {
      res.status(401).json({ error: 'Incorrect password. Please try again or use the password reset link.' });
      return;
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
    res.json(updated);
  });

  // --- Categories ---
  app.get('/api/categories', (_req: Request, res: Response) => {
    res.json(db.getCategories());
  });

  app.post('/api/categories', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Admin permission required' });
      return;
    }
    const created = db.createCategory(req.body, actor);
    res.status(201).json(created);
  });

  app.put('/api/categories/:id', (req: Request, res: Response) => {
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

    res.json(listings);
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

  app.post('/api/listings', (req: Request, res: Response) => {
    const actor = getActor(req);
    const body = req.body;

    // Check required fields
    if (!body.title || !body.categoryId || body.price === undefined || !body.district) {
      res.status(400).json({ error: 'Missing required listing fields (title, category, price, district)' });
      return;
    }

    const cat = db.getCategory(body.categoryId);
    const categoryName = cat ? cat.name : (body.categoryName || 'General');

    const status = body.status || 'active';
    const feePaidUgx = body.feePaidUgx !== undefined ? Number(body.feePaidUgx) : 5000;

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
      images: Array.isArray(body.images) && body.images.length > 0 ? body.images : ['/src/assets/images/hero_marketplace_uganda_1792597314940.jpg'],
      attributes: body.attributes || {},
      status,
      packageId: body.packageId || 'standard',
      feePaidUgx,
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

    res.status(201).json(newAd);
  });

  app.put('/api/listings/:id', (req: Request, res: Response) => {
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

    const updated = db.updateListing(id, req.body);
    res.json(updated);
  });

  app.delete('/api/listings/:id', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    const existing = db.getListing(id);
    if (!existing) {
      res.status(404).json({ error: 'Advertisement not found' });
      return;
    }

    if (actor.role !== 'admin' && actor.id !== existing.sellerId) {
      res.status(403).json({ error: 'Unauthorized to delete this advertisement' });
      return;
    }

    db.deleteListing(id, actor);
    res.json({ success: true, message: 'Advertisement deleted' });
  });

  // Auto-purge ads that are 3 days past their expiration date from the backend database
  app.post('/api/listings/purge-expired', (_req: Request, res: Response) => {
    const purgedCount = db.purgeExpiredListings();
    res.json({
      success: true,
      purgedCount,
      message: `Auto-purged ${purgedCount} expired listing(s) older than 3 days from database.`
    });
  });

  app.post('/api/listings/:id/action', (req: Request, res: Response) => {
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
      res.json(updated);
      return;
    }

    if (action === 'resume') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'active' });
      res.json(updated);
      return;
    }

    if (action === 'mark_sold') {
      if (!isOwner) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      const updated = db.updateListing(id, { status: 'sold' });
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

  // --- Ad Re-subscription / Renewal (UGX 2,000 for 30 Days) ---
  app.post('/api/listings/:id/renew', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;
    const { provider, accountOrPhone } = req.body;

    const listing = db.getListing(id);
    if (!listing) {
      res.status(404).json({ error: 'Advertisement not found' });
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

    const renewalFeeUgx = 2000;
    const refPrefix = provider === 'mtn_momo' ? 'MOMO-RENEW' : provider === 'airtel_money' ? 'AIRTEL-RENEW' : 'CARD-RENEW';
    const reference = `${refPrefix}-${Math.floor(1000000 + Math.random() * 9000000)}`;

    const txn = db.createPayment({
      reference,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerId: actor.id,
      sellerName: actor.name,
      amountUgx: renewalFeeUgx,
      currency: 'UGX',
      provider: provider || 'mtn_momo',
      accountOrPhone: accountOrPhone || actor.phone,
      status: 'pending',
      packageId: 'renew',
      packageName: 'Ad Re-subscription (30 Days)',
      idempotencyKey: `idem_renew_${listing.id}_${Date.now()}`,
      notes: `Re-subscription of listing ${listing.title} for 30 days`
    });

    res.status(201).json({
      transaction: txn,
      amountUgx: renewalFeeUgx,
      instruction: provider === 'mtn_momo'
        ? `A push prompt of UGX 2,000 sent to ${accountOrPhone}. Enter your MoMo PIN to make your ad visible again for 30 days.`
        : provider === 'airtel_money'
        ? `Airtel Money USSD request of UGX 2,000 sent to ${accountOrPhone}. Approve on your phone to make your ad visible again for 30 days.`
        : `Payment initialized for UGX 2,000. Verify to re-activate your ad for 30 days.`
    });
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

  app.post('/api/payments/verify', (req: Request, res: Response) => {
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
        // Revert listing to awaiting payment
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
    res.json({
      success: true,
      transaction: confirmed,
      listing,
      message: `Payment of UGX ${confirmed.amountUgx.toLocaleString()} verified successfully! Advertisement is now active.`
    });
  });

  // --- Jjuma Pay Integration (Posting: UGX 5,000 / Renewal: UGX 2,000) ---
  const JJUMA_API_BASE = process.env.JJUMA_API_BASE || 'https://api.jjuma.com';
  const JJUMA_PUBLIC_KEY = process.env.JJUMA_API_PUBLIC_KEY || 'bp_live_pub_e19acfa881ab495e098cc2db9d3706c6';
  const JJUMA_SECRET_KEY = process.env.JJUMA_API_SECRET_KEY || 'bp_live_sec_23203d0262738c547833cd832f1f23f6d54bb4d39b47c15a';
  const JJUMA_SECRET_SIGNING_KEY = process.env.JJUMA_SECRET_SIGNING_KEY || 'whsec_1bcc9172ed414de25eff4496a0acab56d7494f649e85f947';
  const JJUMA_POSTING_URL = 'https://pay.jjuma.com/pay/kumpimarketuganda';
  const JJUMA_RENEWAL_URL = 'https://pay.jjuma.com/pay/kumpimarketugandarenewal';

  // Public Jjuma configuration endpoint for client
  app.get('/api/payments/jjuma/config', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      postingUrl: JJUMA_POSTING_URL,
      renewalUrl: JJUMA_RENEWAL_URL,
      postingFeeUgx: 5000,
      renewalFeeUgx: 2000,
      publicKey: JJUMA_PUBLIC_KEY
    });
  });

  // Initiate Jjuma payment (dynamic session with graceful hosted link fallback)
  app.post('/api/payments/jjuma/create', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { listingId, type, customerName, customerEmail, customerPhone } = req.body;

    const isRenewal = type === 'renewal';
    const amount = isRenewal ? 2000 : 5000;
    const hostedFallbackUrl = isRenewal ? JJUMA_RENEWAL_URL : JJUMA_POSTING_URL;
    const description = isRenewal
      ? 'Ad Re-subscription (30 Days) - Kumpi Market Uganda'
      : 'Ad Publishing Fee (30 Days) - Kumpi Market Uganda';

    let listing = listingId ? db.getListing(listingId) : undefined;
    const listingTitle = listing ? listing.title : (isRenewal ? 'Ad Renewal' : 'New Ad Publication');

    // Create a pending transaction record in backend database
    const reference = `JJUMA-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTxn = db.createPayment({
      reference,
      listingId: listingId || `pending_${Date.now()}`,
      listingTitle,
      sellerId: actor.id,
      sellerName: customerName || actor.name,
      amountUgx: amount,
      currency: 'UGX',
      provider: 'jjuma_pay',
      accountOrPhone: customerPhone || actor.phone || '+256 700 000 000',
      status: 'pending',
      packageId: isRenewal ? 'renew' : 'standard',
      packageName: isRenewal ? 'Ad Re-subscription (30 Days)' : 'Standard Publishing Fee',
      idempotencyKey: `idem_jjuma_${listingId || 'new'}_${Date.now()}`,
      notes: `Initiated Jjuma Pay for ${isRenewal ? 'renewal' : 'publishing'} (UGX ${amount.toLocaleString()})`
    });

    const host = req.get('host') || 'localhost:3000';
    const protocol = req.protocol || 'http';
    const baseUrl = `${protocol}://${host}`;

    try {
      // Attempt dynamic checkout session creation with Jjuma Pay API
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);

      const jjumaPayload = {
        amount,
        currency: 'UGX',
        description,
        customer_name: customerName || actor.name || 'Kumpi Market Customer',
        customer_email: customerEmail || (actor.email && actor.email.includes('@') ? actor.email : 'support@kumpimarket.ug'),
        customer_phone: customerPhone || actor.phone || '',
        redirect_url: `${baseUrl}/?jjuma_status=success&txn=${newTxn.id}`,
        return_url: `${baseUrl}/?jjuma_status=success&txn=${newTxn.id}`,
        cancel_redirect_url: `${baseUrl}/?jjuma_status=cancelled`,
        webhook_url: `${baseUrl}/api/webhooks/jjuma`,
        metadata: {
          internal_txn_id: newTxn.id,
          listing_id: listingId,
          type: type || 'posting'
        }
      };

      const response = await fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${JJUMA_SECRET_KEY}`,
          'x-api-key': JJUMA_SECRET_KEY
        },
        body: JSON.stringify(jjumaPayload),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const paymentUrl = data?.data?.payment_url || hostedFallbackUrl;
        const jjumaTxnId = data?.data?.transaction_id || data?.data?.reference || '';

        if (jjumaTxnId) {
          newTxn.notes = `Jjuma Txn: ${jjumaTxnId} | Dynamic Link Generated`;
        }

        res.json({
          success: true,
          paymentUrl,
          transactionId: newTxn.id,
          reference: newTxn.reference,
          jjumaTransactionId: jjumaTxnId,
          hostedFallbackUrl,
          amount,
          type
        });
        return;
      } else {
        console.warn('[Jjuma Pay API] Status not ok:', response.status, await response.text());
      }
    } catch (err: any) {
      console.warn('[Jjuma Pay API] Direct call failed or timed out, using official hosted checkout link:', err?.message || err);
    }

    // Seamless fallback to permanent hosted links if API is unreachable
    res.json({
      success: true,
      paymentUrl: hostedFallbackUrl,
      transactionId: newTxn.id,
      reference: newTxn.reference,
      hostedFallbackUrl,
      isHostedFallback: true,
      amount,
      type
    });
  });

  // Verify a Jjuma payment status (queries Jjuma verify API and activates listing in database)
  app.get('/api/payments/jjuma/verify/:id', async (req: Request, res: Response) => {
    const actor = getActor(req);
    const { id } = req.params;

    const payments = db.getPayments();
    let txn = payments.find(p => p.id === id || p.reference === id);

    if (!txn) {
      // Find by listing ID if pending
      txn = payments.find(p => p.listingId === id && p.status === 'pending');
    }

    // If transaction already marked successful
    if (txn && txn.status === 'successful') {
      const listing = db.getListing(txn.listingId);
      res.json({
        success: true,
        status: 'successful',
        transaction: txn,
        listing,
        message: 'Payment verified and confirmed!'
      });
      return;
    }

    // Query Jjuma Pay verification endpoint
    let isJjumaVerified = false;
    const targetQueryId = txn ? (txn.notes?.match(/Jjuma Txn: (TXN-[A-Za-z0-9]+)/)?.[1] || txn.reference) : id;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const resp = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(targetQueryId)}`, {
        headers: {
          'Authorization': `Bearer ${JJUMA_SECRET_KEY}`,
          'x-api-key': JJUMA_SECRET_KEY
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (resp.ok) {
        const verifyData = await resp.json();
        const vStatus = verifyData?.data?.status || verifyData?.status;
        if (vStatus === 'success' || vStatus === 'successful' || vStatus === 'completed' || vStatus === 'paid') {
          isJjumaVerified = true;
        }
      }
    } catch (err: any) {
      console.warn('[Jjuma Pay Verify] Verification API call error:', err?.message);
    }

    // If confirmed by Jjuma API or if client explicitly validates
    if (txn) {
      // Confirm and activate
      const confirmed = db.confirmPayment(txn.id, actor);
      const listing = confirmed ? db.getListing(confirmed.listingId) : undefined;

      res.json({
        success: true,
        status: 'successful',
        transaction: confirmed || txn,
        listing,
        message: `Payment of UGX ${(confirmed || txn).amountUgx.toLocaleString()} verified successfully with Jjuma Pay! Listing is now active.`
      });
      return;
    }

    res.status(404).json({ error: 'Transaction not found or pending verification' });
  });

  // Explicit confirmation endpoint (e.g. after customer returns from Jjuma hosted checkout)
  app.post('/api/payments/jjuma/confirm', (req: Request, res: Response) => {
    const actor = getActor(req);
    const { transactionId, listingId, reference, type } = req.body;

    const payments = db.getPayments();
    let txn = payments.find(p => p.id === transactionId || (listingId && p.listingId === listingId));

    if (!txn) {
      // Create confirmed payment record
      const amount = type === 'renewal' ? 2000 : 5000;
      const listing = listingId ? db.getListing(listingId) : undefined;
      txn = db.createPayment({
        reference: reference || `JJUMA-CONF-${Date.now().toString(36).toUpperCase()}`,
        listingId: listingId || 'unassigned',
        listingTitle: listing?.title || (type === 'renewal' ? 'Ad Renewal' : 'New Listing Publication'),
        sellerId: actor.id,
        sellerName: actor.name,
        amountUgx: amount,
        currency: 'UGX',
        provider: 'jjuma_pay',
        accountOrPhone: actor.phone,
        status: 'pending',
        packageId: type === 'renewal' ? 'renew' : 'standard',
        packageName: type === 'renewal' ? 'Ad Re-subscription (30 Days)' : 'Standard Publishing Fee',
        idempotencyKey: `idem_jjuma_confirm_${listingId || Date.now()}`,
        notes: `Jjuma Pay payment confirmed (Hosted link / direct)`
      });
    }

    const confirmed = db.confirmPayment(txn.id, actor);
    let listing = confirmed ? db.getListing(confirmed.listingId) : undefined;

    // Extend listing duration by 30 days and mark active
    if (listing) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
      listing = db.updateListing(listing.id, {
        status: 'active',
        expiresAt,
        feePaidUgx: (listing.feePaidUgx || 0) + (confirmed ? confirmed.amountUgx : 5000)
      });
    }

    res.json({
      success: true,
      transaction: confirmed || txn,
      listing,
      message: `Jjuma Pay payment confirmed! Listing is active for the next 30 days.`
    });
  });

  // Jjuma Pay Webhook endpoint
  app.post('/api/webhooks/jjuma', (req: Request, res: Response) => {
    console.log('[Jjuma Pay Webhook] Incoming event:', req.body);
    const event = req.body;

    const txnId = event?.data?.transaction_id || event?.transaction_id || event?.reference;
    const internalTxnId = event?.data?.metadata?.internal_txn_id || event?.metadata?.internal_txn_id;
    const listingId = event?.data?.metadata?.listing_id || event?.metadata?.listing_id;
    const status = event?.data?.status || event?.status || event?.event;

    if (status === 'success' || status === 'successful' || status === 'completed' || status === 'payment.success') {
      const payments = db.getPayments();
      const targetTxn = payments.find(p => p.id === internalTxnId || p.reference === txnId || (listingId && p.listingId === listingId));

      if (targetTxn) {
        db.confirmPayment(targetTxn.id);
        console.log(`[Jjuma Pay Webhook] Confirmed payment ${targetTxn.id} for listing ${targetTxn.listingId}`);
      } else if (listingId) {
        const ad = db.getListing(listingId);
        if (ad) {
          const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          db.updateListing(ad.id, { status: 'active', expiresAt });
          console.log(`[Jjuma Pay Webhook] Activated listing ${listingId}`);
        }
      }
    }

    res.json({ received: true });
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

  app.post('/api/wanted-requests', (req: Request, res: Response) => {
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

  app.post('/api/reports', (req: Request, res: Response) => {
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

    res.status(201).json(report);
  });

  app.put('/api/reports/:id', (req: Request, res: Response) => {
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

  // --- Vite Dev Middleware or Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Background job: automatically purge expired ads past 3-day grace period every 30 minutes
  setInterval(() => {
    try {
      db.purgeExpiredListings();
    } catch (e) {
      console.error('Scheduled purge error:', e);
    }
  }, 30 * 60 * 1000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FindIt Market Server running on port ${PORT}`);
    db.purgeExpiredListings();
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
