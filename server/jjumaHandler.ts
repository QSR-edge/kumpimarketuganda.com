import { extractBearerToken, getCorsHeaders, isAdminToken, verifyFirebaseIdToken } from './firebaseJwt.js';

const JJUMA_API_BASE = 'https://api.jjuma.com';

const DEFAULT_PACKAGE_FEES_UGX: Record<string, number> = {
  standard: 5000,
  featured: 15000,
  agent: 20000,
  bronze: 20000,
  business_pro: 35000,
  business_golden: 65000,
  diamond: 100000,
  renew: 2000,
};

function getJjumaSecretKey(): string {
  return String(process.env.JJUMA_SECRET_KEY || '').trim();
}

async function resolveVideoAdPackageFeeUgx(packageId: string): Promise<{ feeUgx: number; error?: string }> {
  const pkgId = String(packageId || '').trim();
  if (!pkgId) {
    return { feeUgx: 0, error: 'Advertising package selection is required.' };
  }
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const dbId = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  if (accountId && apiToken && dbId) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sql: `SELECT price_ugx, is_active, raw_json FROM advertising_packages WHERE id = ? LIMIT 1`,
          params: [pkgId],
        }),
      });
      if (r.ok) {
        const j: any = await r.json().catch(() => null);
        const row = j?.result?.[0]?.results?.[0];
        if (row) {
          let isActive = Number(row.is_active) !== 0;
          let priceUgx = Number(row.price_ugx || 0);
          if (row.raw_json) {
            try {
              const parsed = JSON.parse(row.raw_json);
              if (typeof parsed.isActive === 'boolean') isActive = parsed.isActive;
              if (typeof parsed.priceUgx === 'number') priceUgx = parsed.priceUgx;
            } catch {}
          }
          if (!isActive) return { feeUgx: 0, error: 'Selected advertising package is currently disabled.' };
          if (priceUgx > 0) return { feeUgx: Math.round(priceUgx) };
        }
      }
    } catch {}
  }
  try {
    const mod: any = await import('./db.js');
    if (mod?.db && typeof mod.db.getAdvertisingPackage === 'function') {
      const pkg = mod.db.getAdvertisingPackage(pkgId);
      if (!pkg) return { feeUgx: 0, error: 'Advertising package not found.' };
      if (pkg.isActive === false) return { feeUgx: 0, error: 'Selected advertising package is currently disabled.' };
      return { feeUgx: Math.max(0, Math.round(Number(pkg.priceUgx || 0))) };
    }
  } catch {}
  return { feeUgx: 0, error: 'Advertising package could not be verified.' };
}

async function resolvePackageFeeFromD1OrDefault(packageId: unknown, type: unknown, requestedAmount: number, callerIsAdmin: boolean): Promise<number> {
  if (callerIsAdmin && Number.isFinite(requestedAmount) && requestedAmount > 0) {
    return Math.round(requestedAmount);
  }
  const isRenewal = String(type || '').toLowerCase() === 'renewal' || String(packageId || '').toLowerCase() === 'renew';
  const rawPkg = String(packageId || '').trim();
  const normPkg = isRenewal ? 'renew' : (rawPkg === 'business' ? 'business_pro' : rawPkg || 'standard');

  let settings: any = null;
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const dbId = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  if (accountId && apiToken && dbId) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${dbId}/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: `SELECT raw_json FROM settings WHERE id = 'platform' LIMIT 1`, params: [] }),
      });
      if (r.ok) {
        const j: any = await r.json().catch(() => null);
        const rawJson = j?.result?.[0]?.results?.[0]?.raw_json;
        if (rawJson) {
          settings = JSON.parse(rawJson);
        }
      }
    } catch {}
  }
  if (!settings) {
    try {
      const mod: any = await import('./db.js');
      if (mod?.db && typeof mod.db.getSettings === 'function') {
        settings = mod.db.getSettings();
      }
    } catch {}
  }

  const isBoost = String(type || '').toLowerCase() === 'boost';
  const isFreeBoost = Boolean(settings?.freeBoostEnabled ?? settings?.free_boost_enabled);
  const pkgObj = settings?.packages?.[normPkg];
  const resolvedBoostPrice = isFreeBoost
    ? 0
    : typeof pkgObj?.boostPriceUgx === 'number'
      ? Math.max(0, Number(pkgObj.boostPriceUgx))
      : typeof settings?.boostPriceUgx === 'number'
        ? Math.max(0, Number(settings.boostPriceUgx))
        : 5000;

  if (isBoost) {
    return resolvedBoostPrice;
  }

  if (isRenewal) {
    if (rawPkg && rawPkg !== 'renew' && typeof pkgObj?.renewalFeeUgx === 'number' && pkgObj.renewalFeeUgx >= 0) {
      return Math.max(100, Number(pkgObj.renewalFeeUgx));
    }
    if (typeof settings?.renewalFeeUgx === 'number') {
      return Math.max(100, Number(settings.renewalFeeUgx));
    }
    if (typeof settings?.packages?.renew?.feeUgx === 'number') {
      return Math.max(100, Number(settings.packages.renew.feeUgx));
    }
    return DEFAULT_PACKAGE_FEES_UGX.renew;
  }

  const isFreePosting = Boolean(settings?.freePostingEnabled ?? settings?.free_posting_enabled);
  const baseFee = isFreePosting
    ? 0
    : pkgObj?.feeUgx
      ? Math.max(100, Number(pkgObj.feeUgx))
      : (normPkg === 'standard' && typeof settings?.standardListingFeeUgx === 'number')
        ? Math.max(100, Number(settings.standardListingFeeUgx))
        : (DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? DEFAULT_PACKAGE_FEES_UGX.standard);

  const boostAddon = resolvedBoostPrice;
  const featAddon = isFreePosting ? 0 : Math.max(0, Number(pkgObj?.featuredPriceUgx ?? 10000));
  const roundedReq = Number.isFinite(requestedAmount) ? Math.round(requestedAmount) : 0;
  if (
    roundedReq > baseFee &&
    (roundedReq === baseFee + boostAddon ||
      roundedReq === baseFee + featAddon ||
      roundedReq === baseFee + boostAddon + featAddon)
  ) {
    return roundedReq;
  }
  return baseFee;
}

function sanitizeMessage(msg: unknown, fallback = ''): string {
  if (typeof msg !== 'string') return fallback;
  const cleaned = msg
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/haggai\s*tidol\s*ebong/gi, 'Kumpi Market Uganda')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

function sanitizePaymentText(raw: unknown, maxLength: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

function isValidJjumaSlug(slug: string): boolean {
  return Boolean(slug) && /^[A-Za-z0-9_.-]{2,120}$/.test(slug);
}

function sanitizeRedirectUrl(raw: unknown): string {
  const fallback = 'https://www.kumpimarketuganda.com/';
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return fallback;
    const host = u.hostname.toLowerCase();
    if (
      host === 'kumpimarketuganda.com' ||
      host.endsWith('.kumpimarketuganda.com') ||
      host.endsWith('.pages.dev')
    ) {
      return u.toString();
    }
  } catch {}
  return fallback;
}

function normalizeUgandaPhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `+256${cleaned.slice(1)}`;
  }
  if (cleaned.startsWith('256') && cleaned.length >= 12) {
    return `+${cleaned}`;
  }
  return cleaned;
}

function parseJsonBody(body: any): Record<string, any> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body;
  return {};
}

async function checkJjumaCallerEnforcement(auth: { uid: string; email?: string }): Promise<{ allowed: boolean; error?: string }> {
  try {
    let userRec: any = null;
    try {
      const mod: any = await import('./db.js');
      if (mod?.db) {
        userRec = mod.db.getUser(auth.uid) || (auth.email ? mod.db.getUserByEmail(auth.email) : null);
      }
    } catch {}
    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
    const usersDbId = (process.env.CLOUDFLARE_USERS_D1_DATABASE_ID || process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
    if (!userRec && accountId && apiToken && usersDbId) {
      try {
        const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${usersDbId}/query`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sql: `SELECT raw_json FROM users WHERE id = ? OR LOWER(email) = LOWER(?) LIMIT 1`,
            params: [auth.uid, auth.email || ''],
          }),
        });
        if (r.ok) {
          const j: any = await r.json().catch(() => null);
          const rawJson = j?.result?.[0]?.results?.[0]?.raw_json;
          if (rawJson) userRec = JSON.parse(rawJson);
        }
      } catch {}
    }
    if (userRec?.accountStatus === 'banned' || userRec?.accountStatus === 'suspended') {
      return { allowed: false, error: 'Suspended or banned accounts cannot initiate payments.' };
    }
    if (userRec?.permissions?.canPostAds === false) {
      return { allowed: false, error: 'Ad posting permission is currently disabled for your account.' };
    }
  } catch {}
  return { allowed: true };
}

export default async function jjumaHandler(req: any, res: any) {
  const cors = getCorsHeaders(req.headers?.origin, 'GET, POST, OPTIONS');
  for (const [k, v] of Object.entries(cors)) {
    res.setHeader(k, v);
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const secretKey = getJjumaSecretKey();
  const query = req.query || {};
  const body = parseJsonBody(req.body);
  const action = String(query.action || body.action || '').toLowerCase();

  try {
    if (action === 'create') {
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
      }
      const token = extractBearerToken(req.headers?.authorization);
      const auth = await verifyFirebaseIdToken(token);
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
        return;
      }
      if (!isAdminToken(auth)) {
        const check = await checkJjumaCallerEnforcement(auth);
        if (!check.allowed) {
          res.status(403).json({ success: false, error: check.error || 'Account restricted from payments.' });
          return;
        }
      }
      if (!secretKey) {
        res.status(503).json({ success: false, error: 'JJUMA_SECRET_KEY is not configured on the server.' });
        return;
      }

      const requestedType = String(body.type || '').trim().toLowerCase();
      const requestedAmount = Number(body.amountUgx || body.amount || 0);
      let amountUgx = 0;
      if (requestedType === 'video_ad') {
        const clientTag = String(req.headers?.['x-kumpi-client'] || '').toLowerCase();
        const ua = String(req.headers?.['user-agent'] || '');
        if (clientTag === 'apk' || ua.includes('KumpiMarketApp')) {
          res.status(403).json({
            success: false,
            error: 'Video advertisement submissions and payments are only available on the website.',
          });
          return;
        }
        const adPkgId = String(body.advertisingPackageId || body.packageId || '').trim();
        const resolvedAdFee = await resolveVideoAdPackageFeeUgx(adPkgId);
        if (resolvedAdFee.error || resolvedAdFee.feeUgx <= 0) {
          res.status(400).json({ success: false, error: resolvedAdFee.error || 'Valid advertising package price required.' });
          return;
        }
        amountUgx = resolvedAdFee.feeUgx;
      } else {
        amountUgx = await resolvePackageFeeFromD1OrDefault(body.packageId, body.type, requestedAmount, isAdminToken(auth));
      }
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        res.status(400).json({ error: 'Valid positive amountUgx is required' });
        return;
      }

      const customerName = sanitizePaymentText(body.customerName || auth.name, 100, 'Kumpi Market Seller');
      const customerPhone = normalizeUgandaPhone(body.customerPhone || '');
      const rawEmail = String(auth.email || body.customerEmail || '').trim().slice(0, 150);
      const customerEmail =
        rawEmail && !rawEmail.includes('guest@')
          ? rawEmail
          : `seller_${customerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;
      const description = sanitizePaymentText(body.description, 120, 'Kumpi Market Uganda Ad Checkout');
      const reference = sanitizePaymentText(
        body.reference,
        80,
        `KMU-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`
      );

      const reqHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
      const reqProto = req.headers?.['x-forwarded-proto'] || 'https';
      const runtimeOrigin = (
        process.env.APP_URL ||
        (reqHost ? `${reqProto}://${reqHost}` : '') ||
        'https://www.kumpimarketuganda.com'
      ).replace(/\/$/, '');

      const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${secretKey}`
        },
        body: JSON.stringify({
          amount: amountUgx,
          currency: 'UGX',
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          description,
          reference,
          webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
        })
      });

      const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};

      if (!upstreamRes.ok || !data.transaction_id) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(upstreamJson?.detail || upstreamJson?.message, 'Failed to initialize payment session')
        });
        return;
      }

      res.status(200).json({
        success: true,
        transactionId: String(data.transaction_id),
        reference: String(data.reference || reference),
        amountUgx: Number(data.amount || amountUgx),
        currency: 'UGX',
        merchantName: 'Kumpi Market Uganda'
      });
      return;
    }

    if (action === 'quote') {
      const slug = String(query.slug || body.slug || '').trim();
      const amount = Number(query.amount || body.amount || 0);
      if (!isValidJjumaSlug(slug) || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Valid slug and positive amount are required' });
        return;
      }

      const qs = new URLSearchParams({
        amount: String(amount),
        source_amount: String(amount),
        source_currency: 'UGX',
        currency: 'UGX',
        provider: 'auto'
      });

      const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qs.toString()}`, {
        headers: { Accept: 'application/json' }
      });

      const quoteData: any = await upstreamRes.json().catch(() => ({}));
      if (!upstreamRes.ok) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(quoteData?.detail || quoteData?.message, 'Unable to fetch fee quote')
        });
        return;
      }

      res.status(200).json({
        success: true,
        amount: Number(quoteData.amount ?? amount),
        processingFee: Number(quoteData.processing_fee ?? quoteData.fee ?? 0),
        totalToPay: Number(quoteData.total_to_pay ?? quoteData.customer_pays ?? amount),
        feePolicyVersion: quoteData.fee_policy_version,
        feePayer: String(quoteData.fee_payer || 'customer'),
        currency: String(quoteData.currency || 'UGX')
      });
      return;
    }

    if (action === 'pay') {
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
      }
      const token = extractBearerToken(req.headers?.authorization);
      const auth = await verifyFirebaseIdToken(token);
      if (!auth) {
        res.status(401).json({ success: false, error: 'Authentication required. Please sign in.' });
        return;
      }
      if (!isAdminToken(auth)) {
        const check = await checkJjumaCallerEnforcement(auth);
        if (!check.allowed) {
          res.status(403).json({ success: false, error: check.error || 'Account restricted from payments.' });
          return;
        }
      }

      const slug = String(body.slug || body.transactionId || '').trim();
      const senderName = sanitizePaymentText(body.senderName || body.customerName || auth.name, 100);
      const senderEmail = String(auth.email || body.senderEmail || body.customerEmail || '').trim().slice(0, 150);
      const senderPhone = normalizeUgandaPhone(body.senderPhone || body.customerPhone || '');
      const amount = Number(body.amount || body.amountUgx || 0);
      const clientRequestId = sanitizePaymentText(body.clientRequestId, 80, `kmu-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
      const redirectUrl = sanitizeRedirectUrl(body.redirectUrl);

      if (!isValidJjumaSlug(slug) || !senderName || !senderPhone || !Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Locked checkout details are incomplete. Go back to verify form details.' });
        return;
      }

      const fetchLiveQuote = async () => {
        const qParams = new URLSearchParams({
          amount: String(amount),
          source_amount: String(amount),
          source_currency: 'UGX',
          currency: 'UGX',
          provider: 'auto'
        });
        try {
          const qRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/quote?${qParams.toString()}`, {
            headers: { Accept: 'application/json' }
          });
          if (qRes.ok) {
            return await qRes.json().catch(() => null);
          }
        } catch {}
        return null;
      };

      const submitPay = async (quoteSnapshot: any) => {
        const displayAmount = Number(
          quoteSnapshot?.display_total_to_pay ??
            quoteSnapshot?.total_to_pay ??
            quoteSnapshot?.customer_pays ??
            body.displayAmount ??
            amount
        );
        const payPayload: Record<string, any> = {
          sender_name: senderName,
          sender_email: senderEmail || `seller_${senderPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`,
          sender_phone: senderPhone,
          message: '',
          anonymous_donation: false,
          amount,
          source_amount: amount,
          source_currency: 'UGX',
          currency: 'UGX',
          display_amount: displayAmount,
          redirect_url: redirectUrl,
          provider: 'auto',
          client_request_id: clientRequestId
        };
        if (quoteSnapshot?.fee_policy_version !== undefined) {
          payPayload.fee_policy_version = quoteSnapshot.fee_policy_version;
        }
        const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify(payPayload)
        });
        const payData: any = await upstreamRes.json().catch(() => ({}));
        return { upstreamRes, payData, displayAmount };
      };

      let quoteSnapshot = await fetchLiveQuote();
      let { upstreamRes, payData } = await submitPay(quoteSnapshot);

      if (upstreamRes.status === 409) {
        quoteSnapshot = await fetchLiveQuote();
        ({ upstreamRes, payData } = await submitPay(quoteSnapshot));
      }

      if (!upstreamRes.ok) {
        res.status(upstreamRes.status || 400).json({
          success: false,
          verified: false,
          error: sanitizeMessage(payData?.detail || payData?.message || payData?.error, 'Payment initiation failed')
        });
        return;
      }

      const status = String(payData?.status || '').trim().toLowerCase();
      const payAction = String(payData?.action || '').trim().toLowerCase();
      const redirectRequired = Boolean(payData?.redirect_required);
      if (payAction === 'redirect' || redirectRequired) {
        res.status(400).json({
          success: false,
          verified: false,
          error: 'External payment redirects are disabled. Please use a valid Uganda MTN MoMo or Airtel Money phone number (e.g. 0772123456) to receive the direct PIN prompt on your phone.'
        });
        return;
      }
      const referenceCode = String(
        payData?.transaction_reference ||
        payData?.transaction?.reference_code ||
        payData?.reference_code ||
        ''
      );
      const isVerified =
        ['success', 'successful'].includes(status) &&
        payData?.completion_verified === true &&
        payData?.provider_verified === true;

      res.status(200).json({
        success: true,
        verified: isVerified,
        status: status || 'pending',
        action: payAction || 'provider_flow',
        redirectRequired: false,
        checkoutUrl: '',
        referenceCode,
        clientRequestId,
        message: sanitizeMessage(
          payData?.message,
          'Payment prompt sent! Enter your Mobile Money PIN on your phone to confirm.'
        )
      });
      return;
    }

    if (action === 'status') {
      const slug = String(query.slug || body.slug || query.transactionId || '').trim();
      const refParam = String(query.ref || body.ref || '').trim();
      const clientRequestId = String(query.clientRequestId || body.clientRequestId || '').trim();
      const providerTxnId = String(query.providerTxnId || body.providerTxnId || '').trim();
      const orderTrackingId = String(query.orderTrackingId || body.orderTrackingId || '').trim();

      if (!slug && !refParam) {
        res.status(400).json({ error: 'slug or ref is required' });
        return;
      }

      let verified = false;
      let status = 'pending';
      let providerVerified = false;
      let completionVerified = false;
      let referenceCode = refParam;
      let message = 'Awaiting payment confirmation.';

      const verifyIds = Array.from(new Set([slug, refParam].filter(Boolean)));
      for (const vid of verifyIds) {
        if (verified || !secretKey) break;
        try {
          const vRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(vid)}`, {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${secretKey}`
            }
          });
          if (vRes.ok) {
            const vData: any = await vRes.json().catch(() => ({}));
            const d = vData?.data && typeof vData.data === 'object' ? vData.data : vData;
            if (d?.reference_code && !referenceCode) {
              referenceCode = String(d.reference_code);
            } else if (d?.transaction_reference && !referenceCode) {
              referenceCode = String(d.transaction_reference);
            } else if (d?.reference && !referenceCode) {
              referenceCode = String(d.reference);
            }
            const rawStatuses = [d?.status, d?.payment_status, d?.provider_status, d?.raw_gateway_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            const isPaid =
              rawStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) ||
              d?.paid === true ||
              d?.credited === true;
            const failedStatus = rawStatuses.find((s) =>
              ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(s)
            );
            if (isPaid) {
              verified = true;
              providerVerified = true;
              completionVerified = true;
              status = 'successful';
              message = 'Payment verified successfully!';
            } else if (failedStatus) {
              status = failedStatus;
              message = sanitizeMessage(d?.gateway_message || d?.message, `Payment ${failedStatus}.`);
            }
          }
        } catch {}
      }

      if (!verified && slug && (referenceCode || clientRequestId || providerTxnId || orderTrackingId)) {
        try {
          const cbQs = new URLSearchParams();
          if (referenceCode) {
            cbQs.set('ref', referenceCode);
          } else if (clientRequestId) {
            cbQs.set('recovery', 'attempt');
            cbQs.set('client_request_id', clientRequestId);
          }
          if (providerTxnId) cbQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) cbQs.set('OrderTrackingId', orderTrackingId);

          const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${cbQs.toString()}`, {
            headers: { Accept: 'application/json' }
          });
          if (cbRes.ok) {
            const cbData: any = await cbRes.json().catch(() => ({}));
            const cbStatuses = [
              cbData?.status,
              cbData?.transaction?.status,
              cbData?.transaction?.payment_status
            ]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            providerVerified = Boolean(cbData?.provider_verified);
            completionVerified = Boolean(cbData?.completion_verified);
            if (cbData?.transaction?.reference_code) {
              referenceCode = String(cbData.transaction.reference_code);
            }
            const cbPaid = cbStatuses.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s));
            const cbFailed = cbStatuses.find((s) =>
              ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(s)
            );
            if (cbPaid && (providerVerified || completionVerified || cbData?.provider_verification_required === false)) {
              verified = true;
              status = 'successful';
              message = 'Payment verified successfully!';
            } else if (cbFailed) {
              status = cbFailed;
              message = sanitizeMessage(cbData?.message, 'Payment was not completed.');
            }
          }
        } catch {}
      }

      res.status(200).json({
        success: true,
        verified,
        status,
        providerVerified,
        completionVerified,
        referenceCode,
        message
      });
      return;
    }

    res.status(400).json({ error: 'Unknown action. Expected create, quote, pay, or status.' });
  } catch {
    res.status(500).json({
      success: false,
      error: 'Payment service temporarily unavailable.'
    });
  }
}
