import { extractBearerToken, getCorsHeaders, isAdminToken, verifyFirebaseIdToken } from './firebaseJwt.ts';

const INTESAPAY_DEFAULT_BASE_URL = 'https://api-test.intesapay.io';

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

function getIntesaPayApiKey(): string {
  return String(process.env.INTESAPAY_API_KEY || '').trim();
}

function getIntesaPayBaseUrl(): string {
  const custom = String(process.env.INTESAPAY_BASE_URL || '').trim().replace(/\/$/, '');
  if (custom) return custom;
  const apiKey = getIntesaPayApiKey();
  if (apiKey.startsWith('intesapay_live_')) {
    return 'https://api.intesapay.io';
  }
  return INTESAPAY_DEFAULT_BASE_URL;
}

function getIntesaPayMerchantId(): string {
  return String(process.env.INTESAPAY_MERCHANT_ID || '').trim() || 'kumpimarketuganda';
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
        if (rawJson) settings = JSON.parse(rawJson);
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
  const defaultBoost = 4000;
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
  return baseFee;
}

function sanitizeMessage(msg: unknown, fallback = ''): string {
  let raw = '';
  if (typeof msg === 'string') {
    raw = msg;
  } else if (Array.isArray(msg)) {
    raw = msg.map((item: any) => (typeof item === 'string' ? item : item?.msg || item?.message || '')).filter(Boolean).join('; ');
  } else if (msg && typeof msg === 'object') {
    raw = String((msg as any).message || (msg as any).msg || (msg as any).detail || '');
  }
  if (!raw) return fallback;
  return raw.replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ').replace(/\s+/g, ' ').trim() || fallback;
}

function sanitizePaymentText(raw: unknown, maxLength: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength) || fallback;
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
    try { return JSON.parse(body); } catch { return {}; }
  }
  if (typeof body === 'object') return body;
  return {};
}

async function checkCallerEnforcement(auth: { uid: string; email?: string }): Promise<{ allowed: boolean; error?: string }> {
  try {
    let userRec: any = null;
    try {
      const mod: any = await import('./db.ts').catch(() => import('./db.js'));
      if (mod?.db) {
        userRec = mod.db.getUser(auth.uid) || (auth.email ? mod.db.getUserByEmail(auth.email) : null);
      }
    } catch {}
    if (userRec?.accountStatus === 'banned' || userRec?.accountStatus === 'suspended') {
      return { allowed: false, error: 'Suspended or banned accounts cannot initiate payments.' };
    }
    if (userRec?.permissions?.canPostAds === false) {
      return { allowed: false, error: 'Ad posting permission is currently disabled for your account.' };
    }
  } catch {}
  return { allowed: true };
}

export default async function intesapayHandler(req: any, res: any) {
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

  const apiKey = getIntesaPayApiKey();
  const baseUrl = getIntesaPayBaseUrl();
  const merchantId = getIntesaPayMerchantId();
  const query = req.query || {};
  const body = parseJsonBody(req.body);
  const action = String(query.action || body.action || '').toLowerCase();

  try {
    if (action === 'config') {
      res.status(200).json({
        success: true,
        apiConfigured: Boolean(apiKey),
        provider: 'intesapay',
        baseUrl,
        merchantId,
      });
      return;
    }

    if (action === 'collect') {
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
        emailVerified: true,
      };
      if (!isAdminToken(auth)) {
        const check = await checkCallerEnforcement(auth);
        if (!check.allowed) {
          res.status(403).json({ success: false, error: check.error || 'Account restricted from payments.' });
          return;
        }
      }
      if (!apiKey) {
        res.status(503).json({ success: false, error: 'INTESAPAY_API_KEY is not configured on the server.' });
        return;
      }

      const requestedAmount = Number(body.amountUgx || body.amount || 0);
      const amountUgx = await resolvePackageFeeFromD1OrDefault(body.packageId, body.type, requestedAmount, isAdminToken(auth));
      if (!Number.isFinite(amountUgx) || amountUgx <= 0) {
        res.status(400).json({ error: 'Valid positive amountUgx is required' });
        return;
      }

      const customerName = sanitizePaymentText(body.customerName || auth.name, 100, 'Kumpi Market Member');
      const msisdn = normalizeUgandaPhone(body.customerPhone || body.msisdn || '') || '+256700000000';
      const description = sanitizePaymentText(body.description, 120, 'Kumpi Market Direct Mobile Money Payment');
      const idempotencyKey = sanitizePaymentText(
        body.reference || body.idempotencyKey,
        80,
        `INTESA-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`
      );

      const upstreamRes = await fetch(`${baseUrl}/api/v1/payments/mobile-money/collect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-API-Key': apiKey,
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          externalMerchantId: merchantId,
          merchantDisplayName: 'Kumpi Market Uganda',
          msisdn,
          amount: amountUgx,
          currency: 'UGX',
          customerName,
          description,
        }),
      });

      const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
      const data = upstreamJson?.data || upstreamJson || {};

      if (!upstreamRes.ok || (!data.reference && !data.id)) {
        res.status(upstreamRes.status || 502).json({
          success: false,
          error: sanitizeMessage(
            upstreamJson?.detail || upstreamJson?.message || upstreamJson?.error,
            'Failed to initiate IntesaPay direct Mobile Money collection'
          ),
        });
        return;
      }

      const transactionReference = String(data.reference || data.id || idempotencyKey);
      const rawStatus = String(data.status || 'PENDING').toUpperCase();

      res.status(200).json({
        success: true,
        transactionId: transactionReference,
        reference: transactionReference,
        amountUgx: Number(data.amount || amountUgx),
        currency: 'UGX',
        status: rawStatus,
        provider: String(data.provider || 'MTN_AIRTEL'),
        message: `Mobile Money PIN prompt sent to ${msisdn}. Please enter your PIN to authorize payment.`,
        merchantName: 'Kumpi Market Uganda',
      });
      return;
    }

    if (action === 'status') {
      const ref = String(query.ref || body.ref || query.transactionId || body.transactionId || '').trim();
      if (!ref) {
        res.status(400).json({ error: 'ref or transactionId is required' });
        return;
      }

      let verified = false;
      let status = 'pending';
      let referenceCode = ref;
      let message = 'Awaiting Mobile Money confirmation.';

      if (apiKey) {
        try {
          const vRes = await fetch(`${baseUrl}/api/v1/payments/${encodeURIComponent(ref)}?sync=true`, {
            headers: {
              Accept: 'application/json',
              'X-API-Key': apiKey,
            },
          });
          if (vRes.ok) {
            const vData: any = await vRes.json().catch(() => ({}));
            const d = vData?.data && typeof vData.data === 'object' ? vData.data : vData;
            if (d?.reference || d?.id) {
              referenceCode = String(d.reference || d.id);
            }
            const st = String(d?.status || '').toUpperCase();
            if (st === 'SUCCESSFUL') {
              verified = true;
              status = 'successful';
              message = 'IntesaPay Mobile Money payment verified successfully!';
            } else if (['FAILED', 'CANCELLED', 'EXPIRED', 'REJECTED'].includes(st)) {
              status = st.toLowerCase();
              message = sanitizeMessage(d?.failureMessage || d?.message, `Payment ${st.toLowerCase()}.`);
            }
          }
        } catch {}
      }

      res.status(200).json({
        success: true,
        verified,
        status,
        referenceCode,
        message,
      });
      return;
    }

    res.status(400).json({ error: 'Unknown action. Expected config, collect, or status.' });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: sanitizeMessage(err?.message, 'IntesaPay service temporarily unavailable.'),
    });
  }
}
