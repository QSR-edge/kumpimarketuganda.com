import { extractBearerToken, getCorsHeaders, isAdminToken, verifyFirebaseIdToken } from './firebaseJwt.ts';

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

const DEFAULT_PACKAGE_BOOST_FEES_UGX: Record<string, number> = {
  standard: 4000,
  featured: 5000,
  agent: 7000,
  bronze: 7000,
  business_pro: 10000,
  business_golden: 15000,
  diamond: 20000,
};

const DEFAULT_PACKAGE_FEATURED_FEES_UGX: Record<string, number> = {
  standard: 3000,
  featured: 10000,
  agent: 5000,
  bronze: 5000,
  business_pro: 8000,
  business_golden: 12000,
  diamond: 15000,
};

function getJjumaSecretKey(): string {
  return String(process.env.JJUMA_SECRET_KEY || '').trim();
}

async function resolvePackageFeeFromD1OrDefault(packageId: unknown, type: unknown, requestedAmount: number, callerIsAdmin: boolean): Promise<number> {
  if (callerIsAdmin && Number.isFinite(requestedAmount) && requestedAmount > 0) {
    return Math.round(requestedAmount);
  }
  const reqType = String(type || '').toLowerCase();
  const isSubPurchase = reqType === 'subscription' || reqType === 'subscription_purchase' || reqType === 'subscription_upgrade';
  const isSubRenewal = reqType === 'subscription_renewal';
  const isRenewal = reqType === 'renewal' || String(packageId || '').toLowerCase() === 'renew';
  const rawPkg = String(packageId || '').trim();
  const normPkg = isRenewal
    ? 'renew'
    : rawPkg === 'business' || rawPkg === 'business_pro_pack'
      ? 'business_pro'
      : rawPkg === 'bronze'
        ? 'agent'
        : rawPkg || 'standard';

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
      const mod: any = await import('./db.ts').catch(() => import('./db.js'));
      if (mod?.db && typeof mod.db.getSettings === 'function') {
        settings = mod.db.getSettings();
      }
    } catch {}
  }

  const isBoost = reqType === 'boost';
  const isFreeBoost = Boolean(settings?.freeBoostEnabled ?? settings?.free_boost_enabled);
  const pkgObj = settings?.packages?.[normPkg] || (rawPkg === 'business' ? settings?.packages?.business : undefined);
  const defaultBoost = DEFAULT_PACKAGE_BOOST_FEES_UGX[normPkg] ?? 4000;
  const resolvedBoostPrice = isFreeBoost
    ? 0
    : typeof pkgObj?.boostPriceUgx === 'number'
      ? Math.max(0, Number(pkgObj.boostPriceUgx))
      : typeof pkgObj?.boost_price_ugx === 'number'
        ? Math.max(0, Number(pkgObj.boost_price_ugx))
        : typeof settings?.boostPriceUgx === 'number'
          ? Math.max(0, Number(settings.boostPriceUgx))
          : defaultBoost;

  if (isSubPurchase) {
    return Math.max(100, Number(pkgObj?.feeUgx ?? DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? 20000));
  }
  if (isSubRenewal) {
    return Math.max(100, Number(pkgObj?.renewalFeeUgx ?? pkgObj?.feeUgx ?? DEFAULT_PACKAGE_FEES_UGX[normPkg] ?? 10000));
  }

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
  const defaultFeat = DEFAULT_PACKAGE_FEATURED_FEES_UGX[normPkg] ?? 10000;
  const featAddon = isFreePosting ? 0 : Math.max(0, Number(pkgObj?.featuredPriceUgx ?? pkgObj?.featured_price_ugx ?? defaultFeat));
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
  let raw = '';
  if (typeof msg === 'string') {
    raw = msg;
  } else if (Array.isArray(msg)) {
    raw = msg
      .map((item: any) => (typeof item === 'string' ? item : item?.msg || item?.message || ''))
      .filter(Boolean)
      .join('; ');
  } else if (msg && typeof msg === 'object') {
    raw = String((msg as any).message || (msg as any).msg || (msg as any).detail || '');
  }
  if (!raw) return fallback;
  const cleaned = raw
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
  if (/^[37]\d{8}$/.test(cleaned)) {
    return `+256${cleaned}`;
  }
  if (cleaned.startsWith('256') && cleaned.length >= 12) {
    return `+${cleaned}`;
  }
  return cleaned;
}

function sanitizeJjumaCheckoutUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:') {
      return u.toString();
    }
  } catch {}
  return '';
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
      const mod: any = await import('./db.ts').catch(() => import('./db.js'));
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
      const verifiedAuth = await verifyFirebaseIdToken(token);
      const auth: any = verifiedAuth || {
        uid: 'usr_guest',
        email: 'guest@findit.ug',
        name: 'Kumpi Member',
        emailVerified: true
      };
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

      const requestedAmount = Number(body.amountUgx || body.amount || 0);
      const amountUgx = await resolvePackageFeeFromD1OrDefault(body.packageId, body.type, requestedAmount, isAdminToken(auth));
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        res.status(400).json({ error: 'Valid positive amountUgx is required' });
        return;
      }

      const customerName = sanitizePaymentText(body.customerName || auth.name, 100, 'Kumpi Market Member');
      const customerPhone = normalizeUgandaPhone(body.customerPhone || '') || '+256700000000';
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
      const candidateOrigin = (
        process.env.APP_URL ||
        (reqHost ? `${reqProto}://${reqHost}` : '') ||
        'https://www.kumpimarketuganda.com'
      ).replace(/\/$/, '');
      const runtimeOrigin = candidateOrigin.startsWith('https://')
        ? candidateOrigin
        : 'https://www.kumpimarketuganda.com';

      const requestedRedirect = sanitizeRedirectUrl(body.redirectUrl);
      const createPayload: Record<string, any> = {
        amount: amountUgx,
        currency: 'UGX',
        payment_method: 'mobile_money',
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        description,
        reference,
        redirect_url: requestedRedirect,
        cancel_redirect_url: `${runtimeOrigin}/?kmu_pay_return=1&status=cancelled`,
        webhook_url: `${runtimeOrigin}/api/webhooks/jjuma`
      };

      const callCreateUpstream = (payloadObj: Record<string, any>) =>
        fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${secretKey}`
          },
          body: JSON.stringify(payloadObj)
        });

      let upstreamRes = await callCreateUpstream(createPayload);
      if (upstreamRes.status === 400 || upstreamRes.status === 422) {
        const retryPayload = { ...createPayload };
        delete retryPayload.payment_method;
        upstreamRes = await callCreateUpstream(retryPayload);
      }

      const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};

      if (!upstreamRes.ok || !data.transaction_id) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(
            upstreamJson?.detail || upstreamJson?.message || upstreamJson?.error,
            'Failed to initialize payment session'
          )
        });
        return;
      }

      const reqTypeLower = String(body.type || '').toLowerCase();
      if (
        reqTypeLower === 'subscription' ||
        reqTypeLower === 'subscription_purchase' ||
        reqTypeLower === 'subscription_renewal' ||
        reqTypeLower === 'subscription_upgrade'
      ) {
        try {
          const mod: any = await import('./db.ts').catch(() => import('./db.js'));
          if (mod?.db && typeof mod.db.reserveSubscriptionPaymentIntent === 'function') {
            mod.db.reserveSubscriptionPaymentIntent(
              [String(data.transaction_id), String(data.reference || reference)],
              auth.uid,
              String(body.packageId || 'agent')
            );
          }
        } catch {}
      }

      res.status(200).json({
        success: true,
        transactionId: String(data.transaction_id),
        reference: String(data.reference || reference),
        amountUgx: Number(data.amount || amountUgx),
        currency: 'UGX',
        checkoutUrl:
          sanitizeJjumaCheckoutUrl(data.checkout_url || data.payment_url || '') ||
          `https://pay.jjuma.com/${encodeURIComponent(String(data.transaction_id))}`,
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

      const hostedUrl = `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      let hostedCheckoutEnabled = true;
      try {
        const mod: any = await import('./db.ts').catch(() => import('./db.js'));
        if (mod?.db && typeof mod.db.getSettings === 'function') {
          const liveSettings = await Promise.resolve(mod.db.getSettings());
          if (liveSettings) {
            hostedCheckoutEnabled = Boolean(
              liveSettings.hostedCheckoutEnabled ?? liveSettings.hosted_checkout_enabled ?? true
            );
          }
        }
      } catch {}

      if (body.preferHosted === true || (hostedCheckoutEnabled && body.preferDirect !== true)) {
        try {
          const preCheck = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: 'application/json' }
          });
          if (preCheck.ok) {
            const linkData: any = await preCheck.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            const alreadyPaid =
              stList.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) &&
              (Boolean(linkData?.completion_verified || txObj?.completion_verified) ||
                Boolean(linkData?.provider_verified || txObj?.provider_verified) ||
                Boolean(linkData?.paid || txObj?.paid));
            if (alreadyPaid) {
              res.status(200).json({
                success: true,
                verified: true,
                status: 'successful',
                action: 'redirect',
                provider: 'jjuma_hosted',
                redirectRequired: false,
                checkoutUrl: '',
                referenceCode: String(txObj?.reference_code || ''),
                clientRequestId,
                message: 'Payment verified successfully!'
              });
              return;
            }
          }
        } catch {}

        res.status(200).json({
          success: true,
          verified: false,
          status: 'pending',
          action: 'redirect',
          provider: 'jjuma_hosted',
          redirectRequired: true,
          checkoutUrl: hostedUrl,
          referenceCode: '',
          clientRequestId,
          message: 'Opening Jjuma Pay hosted checkout to complete your payment.'
        });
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
        const sessionAmount = Number(quoteSnapshot?.amount ?? amount);
        const displayAmount = Number(
          quoteSnapshot?.display_total_to_pay ??
            quoteSnapshot?.total_to_pay ??
            quoteSnapshot?.customer_pays ??
            body.displayAmount ??
            sessionAmount
        );
        const payPayload: Record<string, any> = {
          sender_name: senderName,
          sender_email: senderEmail || `seller_${senderPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`,
          sender_phone: senderPhone,
          message: '',
          anonymous_donation: false,
          amount: sessionAmount,
          source_amount: sessionAmount,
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

      const getErrText = (payload: any) =>
        sanitizeMessage(payload?.detail || payload?.message || payload?.error, '');
      let upstreamMessage = getErrText(payData);
      let isAlreadyInitializing =
        /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);

      // On HTTP 409 quote/total mismatch (not an active initialization lock), refresh quote and retry once.
      if (upstreamRes.status === 409 && !isAlreadyInitializing) {
        quoteSnapshot = await fetchLiveQuote();
        ({ upstreamRes, payData } = await submitPay(quoteSnapshot));
        upstreamMessage = getErrText(payData);
        isAlreadyInitializing =
          upstreamRes.status === 409 ||
          /payment initialization is already in progress|initiali[sz]ation.*already.*progress/i.test(upstreamMessage);
      }

      if (isAlreadyInitializing) {
        let recoveryData: any = {};
        try {
          const recoveryQs = new URLSearchParams({
            recovery: 'attempt',
            client_request_id: clientRequestId
          });
          const recoveryRes = await fetch(
            `${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recoveryQs.toString()}`,
            { headers: { Accept: 'application/json' } }
          );
          if (recoveryRes.ok) recoveryData = await recoveryRes.json().catch(() => ({}));
        } catch {}

        const recoveredTxn =
          recoveryData?.transaction && typeof recoveryData.transaction === 'object'
            ? recoveryData.transaction
            : {};
        const recoveredStatuses = [
          recoveryData?.status,
          recoveryData?.payment_status,
          recoveredTxn?.status,
          recoveredTxn?.payment_status
        ]
          .filter((v: unknown) => typeof v === 'string' && String(v).trim())
          .map((v: string) => String(v).trim().toLowerCase());
        const recoveredPaid = recoveredStatuses.some((v: string) =>
          ['success', 'successful', 'completed', 'paid'].includes(v)
        );
        const recoveredFailed = recoveredStatuses.find((v: string) =>
          ['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(v)
        );
        const recoveredReference = String(
          recoveredTxn?.reference_code ||
            recoveryData?.reference_code ||
            recoveryData?.transaction_reference ||
            recoveryData?.reference ||
            ''
        );
        const recoveredProviderVerified = Boolean(recoveryData?.provider_verified);
        const recoveredCompletionVerified = Boolean(recoveryData?.completion_verified);
        const recoveredIsVerified =
          recoveredPaid &&
          (recoveredProviderVerified ||
            recoveredCompletionVerified ||
            recoveryData?.provider_verification_required === false);

        if (recoveredFailed) {
          res.status(400).json({
            success: false,
            verified: false,
            status: recoveredFailed,
            referenceCode: recoveredReference,
            clientRequestId,
            error: sanitizeMessage(recoveryData?.message, `Previous payment attempt ${recoveredFailed}. Please retry.`)
          });
          return;
        }

        res.status(200).json({
          success: true,
          verified: recoveredIsVerified,
          status: recoveredIsVerified ? 'successful' : 'initializing',
          action: 'provider_flow',
          existingRequest: true,
          redirectRequired: false,
          checkoutUrl: '',
          referenceCode: recoveredReference,
          clientRequestId,
          providerVerified: recoveredProviderVerified,
          completionVerified: recoveredCompletionVerified,
          message: recoveredIsVerified
            ? 'Your existing Mobile Money payment has been verified.'
            : 'Your existing payment request is active. Approve the Mobile Money PIN prompt on your phone or check payment status.'
        });
        return;
      }

      if (!upstreamRes.ok) {
        if (
          upstreamRes.status >= 500 ||
          /unavailable|disabled|temporarily|gateway|timeout|trouble|maintenance/i.test(upstreamMessage)
        ) {
          res.status(200).json({
            success: true,
            verified: false,
            status: 'pending',
            action: 'redirect',
            provider: 'jjuma_hosted',
            redirectRequired: true,
            checkoutUrl: hostedUrl,
            referenceCode: '',
            clientRequestId,
            message: 'Direct payment is temporarily unavailable. Continue to Jjuma Pay hosted checkout to complete payment.'
          });
          return;
        }
        res.status(upstreamRes.status || 400).json({
          success: false,
          verified: false,
          error: upstreamMessage || 'Payment initiation failed'
        });
        return;
      }

      const status = String(payData?.status || '').trim().toLowerCase();
      const payAction = String(payData?.action || '').trim().toLowerCase();
      const rawProvider =
        payData?.provider ||
        payData?.selected_provider ||
        payData?.transaction?.provider ||
        payData?.transaction?.gateway ||
        '';
      const provider = String(rawProvider).trim().toLowerCase();
      const isIotecProvider = provider.replace(/[-_\s]+/g, '') === 'iotec';
      const flutterwaveCheckout =
        payData?.flutterwave_checkout && typeof payData.flutterwave_checkout === 'object'
          ? payData.flutterwave_checkout
          : payData?.flutterwave && typeof payData.flutterwave === 'object'
            ? payData.flutterwave
            : null;
      const rawCheckoutUrl = sanitizeJjumaCheckoutUrl(
        payData?.checkout_url || payData?.payment_url || payData?.redirect_url || payData?.authorization_url || payData?.url || ''
      );
      const hostedFallbackUrl = rawCheckoutUrl || `https://pay.jjuma.com/${encodeURIComponent(slug)}`;
      const referenceCode = String(
        payData?.transaction_reference ||
        payData?.transaction?.reference_code ||
        payData?.reference_code ||
        payData?.reference ||
        ''
      );

      if (['failed', 'expired', 'cancelled', 'canceled', 'rejected', 'terminal_unsuccessful'].includes(status)) {
        res.status(400).json({
          success: false,
          verified: false,
          status,
          referenceCode,
          clientRequestId,
          error: sanitizeMessage(payData?.message || payData?.detail, `Payment ${status}. Please try again.`)
        });
        return;
      }

      const isVerified =
        ['success', 'successful', 'completed', 'paid'].includes(status) &&
        ((payData?.completion_verified === true && payData?.provider_verified === true) || payData?.paid === true);

      if (isVerified) {
        res.status(200).json({
          success: true,
          verified: true,
          status: 'successful',
          action: payAction || 'provider_flow',
          provider: provider || undefined,
          redirectRequired: false,
          checkoutUrl: '',
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(payData?.message, 'Payment verified successfully!')
        });
        return;
      }

      // In-page Flutterwave inline overlay (zero external page redirect)
      if (
        (payAction === 'inline' || status === 'inline' || (!payAction && Boolean(flutterwaveCheckout))) &&
        !isIotecProvider &&
        flutterwaveCheckout
      ) {
        res.status(200).json({
          success: true,
          verified: false,
          status: status || 'pending',
          action: 'inline',
          provider: provider || 'flutterwave',
          flutterwaveCheckout,
          redirectRequired: false,
          checkoutUrl: rawCheckoutUrl || hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            'Complete your Mobile Money authorization in the secure payment overlay.'
          )
        });
        return;
      }

      // Redirect fallback when JJuma gateway requires hosted authorization (Flutterwave/Pesapal)
      if (
        payAction === 'redirect' ||
        Boolean(payData?.redirect_required) ||
        ((payAction === 'inline' || status === 'inline') && !isIotecProvider && !flutterwaveCheckout && Boolean(rawCheckoutUrl))
      ) {
        res.status(200).json({
          success: true,
          verified: false,
          status: status || 'pending',
          action: 'redirect',
          provider: provider || undefined,
          redirectRequired: true,
          checkoutUrl: hostedFallbackUrl,
          referenceCode,
          clientRequestId,
          message: sanitizeMessage(
            payData?.message,
            'Continue to Jjuma Pay secure checkout to authorize your Mobile Money payment.'
          )
        });
        return;
      }

      // Direct in-app Mobile Money STK/USSD PIN flow (iotec / yopayments / provider_flow)
      res.status(200).json({
        success: true,
        verified: false,
        status: status || 'pending',
        action: payAction || 'provider_flow',
        provider: provider || undefined,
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
            const rawStatuses = [
              d?.status,
              d?.payment_status,
              d?.provider_status,
              d?.raw_gateway_status,
              d?.transaction?.status,
              d?.transaction?.payment_status,
              vData?.transaction?.status
            ]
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

      const applyCallbackSnapshot = (cbData: any) => {
        if (!cbData || typeof cbData !== 'object') return;
        const cbStatuses = [
          cbData?.status,
          cbData?.transaction?.status,
          cbData?.transaction?.payment_status
        ]
          .filter((v) => typeof v === 'string' && v.trim())
          .map((v) => String(v).trim().toLowerCase());
        providerVerified = providerVerified || Boolean(cbData?.provider_verified);
        completionVerified = completionVerified || Boolean(cbData?.completion_verified);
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
        } else if (!verified && cbFailed) {
          status = cbFailed;
          message = sanitizeMessage(cbData?.message, 'Payment was not completed.');
        }
      };

      if (!verified && slug && (referenceCode || providerTxnId || orderTrackingId)) {
        try {
          const cbQs = new URLSearchParams();
          if (referenceCode) cbQs.set('ref', referenceCode);
          if (providerTxnId) cbQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) cbQs.set('OrderTrackingId', orderTrackingId);

          const cbRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${cbQs.toString()}`, {
            headers: { Accept: 'application/json' }
          });
          if (cbRes.ok) {
            applyCallbackSnapshot(await cbRes.json().catch(() => ({})));
          }
        } catch {}
      }

      if (!verified && slug && clientRequestId) {
        try {
          const recQs = new URLSearchParams({
            recovery: 'attempt',
            client_request_id: clientRequestId
          });
          if (providerTxnId) recQs.set('transaction_id', providerTxnId);
          if (orderTrackingId) recQs.set('OrderTrackingId', orderTrackingId);

          const recRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}/callback?${recQs.toString()}`, {
            headers: { Accept: 'application/json' }
          });
          if (recRes.ok) {
            applyCallbackSnapshot(await recRes.json().catch(() => ({})));
          }
        } catch {}
      }

      if (!verified && slug) {
        try {
          const linkRes = await fetch(`${JJUMA_API_BASE}/api/pay/${encodeURIComponent(slug)}?_refresh=${Date.now()}`, {
            headers: { Accept: 'application/json' }
          });
          if (linkRes.ok) {
            const linkData: any = await linkRes.json().catch(() => ({}));
            const txObj = linkData?.transaction || linkData?.link || linkData;
            if (txObj?.reference_code) referenceCode = String(txObj.reference_code);
            const stList = [linkData?.status, txObj?.status, txObj?.payment_status]
              .filter((v) => typeof v === 'string' && v.trim())
              .map((v) => String(v).trim().toLowerCase());
            const isPaid =
              stList.some((s) => ['success', 'successful', 'completed', 'paid'].includes(s)) &&
              (Boolean(linkData?.completion_verified || txObj?.completion_verified) ||
                Boolean(linkData?.provider_verified || txObj?.provider_verified) ||
                Boolean(linkData?.paid || txObj?.paid));
            if (isPaid) {
              verified = true;
              providerVerified = true;
              completionVerified = true;
              status = 'successful';
              message = 'Payment verified successfully!';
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
