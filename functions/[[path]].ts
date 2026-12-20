import type { Env } from '../cloudflare/worker';

type PagesContext = {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const parseImages = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
};

const CANONICAL_ORIGIN = 'https://www.kumpimarketuganda.com';
const FALLBACK_SHARE_IMAGE = `${CANONICAL_ORIGIN}/assets/aistudio/Gradient_Circular_Commerce_Emblem_8bbda444.png`;

const resolveShareImageUrl = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';
  if (/^(?:data|blob|javascript|vbscript):/i.test(trimmed)) return '';

  const uploadsIdx = trimmed.indexOf('/api/uploads?key=');
  if (uploadsIdx !== -1) {
    const suffix = trimmed.slice(uploadsIdx);
    const rawKey = decodeURIComponent(suffix.slice('/api/uploads?key='.length).split('&')[0] || '');
    if (!rawKey || rawKey.startsWith('kyc/') || rawKey.startsWith('avatars/')) return '';
    return `${CANONICAL_ORIGIN}${suffix}`;
  }

  if (trimmed.startsWith('kyc/') || trimmed.startsWith('avatars/')) return '';
  if (trimmed.startsWith('listings/')) {
    return `${CANONICAL_ORIGIN}/api/uploads?key=${encodeURIComponent(trimmed)}`;
  }
  if (trimmed.startsWith('api/uploads')) {
    return `${CANONICAL_ORIGIN}/${trimmed}`;
  }
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : `${CANONICAL_ORIGIN}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host === 'kumpimarketuganda.com' || host === 'www.kumpimarketuganda.com') {
      return `${CANONICAL_ORIGIN}${parsed.pathname}${parsed.search}`;
    }
    return parsed.protocol === 'http:' ? `https://${parsed.host}${parsed.pathname}${parsed.search}` : parsed.toString();
  } catch {
    return '';
  }
};

const inferImageMeta = (imageUrl: string, isListingPhoto: boolean) => {
  const lower = imageUrl.toLowerCase();
  let mime = 'image/jpeg';
  if (lower.includes('.png')) mime = 'image/png';
  else if (lower.includes('.webp')) mime = 'image/webp';
  else if (lower.includes('.gif')) mime = 'image/gif';
  return {
    mime,
    width: isListingPhoto ? '1080' : '1254',
    height: isListingPhoto ? '810' : '1254',
  };
};

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const response = await context.next();
  const url = new URL(context.request.url);
  const adId = url.searchParams.get('ad');

  if (url.pathname === '/api/information-centre-feedback') {
    const origin = context.request.headers.get('Origin') || '';
    let originAllowed = false;
    try {
      const originUrl = new URL(origin);
      originAllowed =
        originUrl.protocol === 'https:' &&
        (originUrl.hostname === 'kumpimarketuganda.com' ||
          originUrl.hostname === 'www.kumpimarketuganda.com' ||
          originUrl.hostname.endsWith('.kumpimarketuganda.com') ||
          originUrl.hostname === 'kumpimarketuganda-com.pages.dev' ||
          originUrl.hostname.endsWith('.kumpimarketuganda-com.pages.dev'));
    } catch {
      originAllowed = false;
    }

    const feedbackHeaders = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    if (originAllowed) {
      feedbackHeaders.set('Access-Control-Allow-Origin', origin);
      feedbackHeaders.set('Vary', 'Origin');
    }

    if (context.request.method === 'OPTIONS') {
      if (!originAllowed) return new Response(null, { status: 403, headers: feedbackHeaders });
      feedbackHeaders.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      feedbackHeaders.set('Access-Control-Allow-Headers', 'Content-Type');
      feedbackHeaders.set('Access-Control-Max-Age', '86400');
      return new Response(null, { status: 204, headers: feedbackHeaders });
    }
    if (context.request.method !== 'POST') {
      return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), { status: 405, headers: feedbackHeaders });
    }
    if (!originAllowed) {
      return new Response(JSON.stringify({ success: false, error: 'Origin not allowed' }), { status: 403, headers: feedbackHeaders });
    }
    if (!context.env.DB) {
      return new Response(JSON.stringify({ success: false, error: 'Feedback is temporarily unavailable.' }), { status: 503, headers: feedbackHeaders });
    }

    try {
      const contentLength = Number(context.request.headers.get('Content-Length') || 0);
      if (contentLength > 4096) {
        return new Response(JSON.stringify({ success: false, error: 'Feedback is too long.' }), { status: 413, headers: feedbackHeaders });
      }
      const rawBody = await context.request.text();
      if (rawBody.length > 4096) {
        return new Response(JSON.stringify({ success: false, error: 'Feedback is too long.' }), { status: 413, headers: feedbackHeaders });
      }
      const payload = JSON.parse(rawBody) as Record<string, unknown>;
      const articleSlug = typeof payload.articleSlug === 'string' ? payload.articleSlug.trim() : '';
      const helpful = payload.helpful;
      const allowedSlugs = new Set([
        'faq',
        'about-kumpi-market-uganda',
        'how-kumpi-works',
        'accounts-and-registration',
        'buying-safely',
        'selling-and-managing-listings',
        'listing-packages-and-payments',
        'business-account-verification',
        'delivery-and-collection',
        'safety-scams-and-reporting',
        'community-guidelines',
        'listing-removals-suspensions-and-appeals',
        'ambassador-programme',
        'privacy-and-account-requests',
        'contact-support'
      ]);
      if (!allowedSlugs.has(articleSlug) || typeof helpful !== 'boolean') {
        return new Response(JSON.stringify({ success: false, error: 'Invalid feedback.' }), { status: 400, headers: feedbackHeaders });
      }
      const comment = typeof payload.comment === 'string'
        ? payload.comment.replace(/[\\u0000-\\u001F\\u007F]/g, ' ').trim().slice(0, 1000)
        : '';
      const now = new Date();
      const nowIso = now.toISOString();
      const day = nowIso.slice(0, 10);
      const clientIp = context.request.headers.get('CF-Connecting-IP') || 'unknown';
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clientIp + ':' + day));
      const bucketHash = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
      const resetAt = Math.floor(now.getTime() / 1000) + 86400;

      await context.env.DB.batch([
        context.env.DB.prepare(`CREATE TABLE IF NOT EXISTS information_centre_feedback (
          id TEXT PRIMARY KEY,
          article_slug TEXT NOT NULL,
          helpful INTEGER NOT NULL,
          comment TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        )`),
        context.env.DB.prepare(`CREATE TABLE IF NOT EXISTS information_centre_feedback_limits (
          bucket_hash TEXT PRIMARY KEY,
          count INTEGER NOT NULL,
          reset_at INTEGER NOT NULL
        )`),
        context.env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_information_feedback_created ON information_centre_feedback(created_at)')
      ]);

      const limitRow = await context.env.DB.prepare(`INSERT INTO information_centre_feedback_limits (bucket_hash, count, reset_at)
        VALUES (?, 1, ?)
        ON CONFLICT(bucket_hash) DO UPDATE SET
          count = CASE WHEN information_centre_feedback_limits.reset_at <= ? THEN 1 ELSE information_centre_feedback_limits.count + 1 END,
          reset_at = CASE WHEN information_centre_feedback_limits.reset_at <= ? THEN excluded.reset_at ELSE information_centre_feedback_limits.reset_at END
        RETURNING count`)
        .bind(bucketHash, resetAt, Math.floor(now.getTime() / 1000), Math.floor(now.getTime() / 1000))
        .first<{ count: number }>();
      if (!limitRow || Number(limitRow.count) > 5) {
        return new Response(JSON.stringify({ success: false, error: 'You have sent the maximum number of feedback messages for today.' }), { status: 429, headers: feedbackHeaders });
      }

      await context.env.DB.prepare('INSERT INTO information_centre_feedback (id, article_slug, helpful, comment, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), articleSlug, helpful ? 1 : 0, comment, nowIso)
        .run();
      await context.env.DB.prepare('DELETE FROM information_centre_feedback_limits WHERE reset_at < ?')
        .bind(Math.floor(now.getTime() / 1000) - 86400)
        .run();

      return new Response(JSON.stringify({ success: true }), { status: 201, headers: feedbackHeaders });
    } catch {
      return new Response(JSON.stringify({ success: false, error: 'Feedback could not be saved. Please try again later.' }), { status: 503, headers: feedbackHeaders });
    }
  }

  const infoPages: Record<string, { title: string; description: string }> = {
    '/information-centre': { title: 'Kumpi Market Uganda Information Centre | Help, Safety & Support', description: 'Official Kumpi Market Uganda help centre. Learn how the marketplace works, buy and sell safely, understand payments, accounts, business verification and support.' },
    '/information-centre/about': { title: 'About Kumpi Market Uganda | Information Centre', description: 'Learn what Kumpi Market Uganda is, how it connects buyers and sellers, and what the marketplace does and does not promise.' },
    '/information-centre/how-it-works': { title: 'How Kumpi Market Works | Information Centre', description: 'Understand how to browse listings, contact advertisers, publish advertisements and arrange transactions directly on Kumpi Market Uganda.' },
    '/information-centre/accounts': { title: 'Accounts and Registration | Kumpi Market Uganda', description: 'Information about Regular and Business Accounts, sign-in, account recovery and keeping your Kumpi Market account secure.' },
    '/information-centre/buying': { title: 'Buying Safely | Kumpi Market Uganda', description: 'Practical safety checks for buyers using Kumpi Market Uganda, including checking listings, avoiding scams and agreeing transaction details.' },
    '/information-centre/selling': { title: 'Selling and Managing Listings | Kumpi Market Uganda', description: 'Guidance for creating accurate advertisements, managing listings and following Kumpi Market Uganda Community Guidelines.' },
    '/information-centre/packages': { title: 'Listing Packages and Payments | Kumpi Market Uganda', description: 'Learn where to check current listing package terms and how MTN Mobile Money and Airtel Money payments work on Kumpi Market.' },
    '/information-centre/business-verification': { title: 'Business Account Verification | Kumpi Market Uganda', description: 'How Kumpi Market Uganda reviews Business Accounts and what its Verified Business Badge means—and does not guarantee.' },
    '/information-centre/delivery': { title: 'Delivery and Collection | Kumpi Market Uganda', description: 'Understand that buyers and sellers arrange delivery or collection, method, cost and timing directly on Kumpi Market.' },
    '/information-centre/safety': { title: 'Safety, Scams and Reporting | Kumpi Market Uganda', description: 'Recognise suspicious marketplace activity, protect passwords and mobile-money PINs, and report listings or accounts inside Kumpi Market.' },
    '/information-centre/guidelines': { title: 'Community Guidelines | Kumpi Market Uganda', description: 'Read the standards that apply to advertisements and user activity on Kumpi Market Uganda.' },
    '/information-centre/appeals': { title: 'Listing Removals, Suspensions and Appeals | Kumpi Market Uganda', description: 'Understand listing removals and account suspensions and how to submit an account appeal or request review of a removed listing.' },
    '/information-centre/ambassador': { title: 'Ambassador Programme | Kumpi Market Uganda', description: 'Learn how the Kumpi Market Uganda Ambassador Programme rewards qualifying direct referrals and how wallet withdrawals are handled.' },
    '/information-centre/privacy': { title: 'Privacy and Account Requests | Kumpi Market Uganda', description: 'How to contact Kumpi Market Uganda about privacy concerns, personal information and account requests.' },
    '/information-centre/contact': { title: 'Contact Kumpi Market Uganda Support', description: 'Official Kumpi Market Uganda support email, phone and WhatsApp contacts, with estimated response times.' },
    '/information-centre/article/about-kumpi-market-uganda': { title: 'About Kumpi Market Uganda | Official Information', description: 'What Kumpi Market Uganda is, what it helps buyers and sellers do, and what the marketplace does not claim or guarantee.' },
    '/information-centre/article/how-kumpi-works': { title: 'How Kumpi Market Works | Buyer and Seller Guide', description: 'A clear guide to browsing listings, contacting advertisers, publishing advertisements and arranging direct transactions.' },
    '/information-centre/article/accounts-and-registration': { title: 'Accounts and Registration | Kumpi Market Uganda', description: 'Understand Regular and Business Accounts, sign-in, account recovery and essential account security.' },
    '/information-centre/article/buying-safely': { title: 'Buying Safely on Kumpi | Buyer Safety Guide', description: 'Check offers, protect your money and personal information, and agree transaction details before buying.' },
    '/information-centre/article/selling-and-managing-listings': { title: 'Selling and Managing Listings | Seller Guide', description: 'Create accurate advertisements, manage listings and understand listing package conditions and Community Guidelines.' },
    '/information-centre/article/listing-packages-and-payments': { title: 'Listing Packages and Payments | Kumpi Market', description: 'Check current package details in the platform and learn about MTN Mobile Money and Airtel Money payments.' },
    '/information-centre/article/business-account-verification': { title: 'Business Account Verification | Kumpi Market', description: 'How Kumpi verifies Business Accounts and what the Verified Business Badge represents.' },
    '/information-centre/article/delivery-and-collection': { title: 'Delivery and Collection | Kumpi Market Uganda', description: 'Who arranges delivery, collection, delivery costs and timing when buyers and sellers connect on Kumpi.' },
    '/information-centre/article/safety-scams-and-reporting': { title: 'Safety, Scams and Reporting | Kumpi Market', description: 'Spot common scam warning signs, protect account credentials and report suspicious marketplace activity.' },
    '/information-centre/article/community-guidelines': { title: 'Community Guidelines | Kumpi Market Uganda', description: 'Understand the rules for listings and activity on Kumpi Market Uganda.' },
    '/information-centre/article/listing-removals-suspensions-and-appeals': { title: 'Listing Removals and Account Appeals | Kumpi Market', description: 'Learn why listings or accounts may be restricted and how to use Kumpi’s appeal and review processes.' },
    '/information-centre/article/ambassador-programme': { title: 'Ambassador Programme | Kumpi Market Uganda', description: 'How the one-level direct referral commission arrangement and ambassador wallet work.' },
    '/information-centre/article/privacy-and-account-requests': { title: 'Privacy and Account Requests | Kumpi Market', description: 'How to submit privacy, personal information and account requests to Kumpi Market Uganda.' },
    '/information-centre/article/contact-support': { title: 'Contact Support | Kumpi Market Uganda', description: 'Official support email, phone and WhatsApp details and realistic response-time estimates.' }
  };

  const normalizedPath = url.pathname.replace(/\/+$/, '') || '/';
  const infoPage = infoPages[normalizedPath];
  if (
    infoPage &&
    (context.request.method === 'GET' || context.request.method === 'HEAD') &&
    response.ok &&
    (response.headers.get('content-type') || '').includes('text/html')
  ) {
    const html = await response.text();
    let updatedHtml = html;
    const canonical = CANONICAL_ORIGIN + normalizedPath;
    const metaReplacements: Array<[RegExp, string]> = [
      [/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(infoPage.title) + '</title>'],
      [/<meta\s+name=["']description["'][^>]*>/i, '<meta name="description" content="' + escapeHtml(infoPage.description) + '" />'],
      [/<link\s+rel=["']canonical["'][^>]*>/i, '<link rel="canonical" href="' + escapeHtml(canonical) + '" />'],
      [/<meta\s+property=["']og:title["'][^>]*>/i, '<meta property="og:title" content="' + escapeHtml(infoPage.title) + '" />'],
      [/<meta\s+property=["']og:description["'][^>]*>/i, '<meta property="og:description" content="' + escapeHtml(infoPage.description) + '" />'],
      [/<meta\s+property=["']og:url["'][^>]*>/i, '<meta property="og:url" content="' + escapeHtml(canonical) + '" />'],
      [/<meta\s+name=["']twitter:title["'][^>]*>/i, '<meta name="twitter:title" content="' + escapeHtml(infoPage.title) + '" />'],
      [/<meta\s+name=["']twitter:description["'][^>]*>/i, '<meta name="twitter:description" content="' + escapeHtml(infoPage.description) + '" />'],
      [/<meta\s+name=["']twitter:url["'][^>]*>/i, '<meta name="twitter:url" content="' + escapeHtml(canonical) + '" />']
    ];
    for (const [pattern, replacement] of metaReplacements) {
      if (pattern.test(updatedHtml)) updatedHtml = updatedHtml.replace(pattern, replacement);
      else updatedHtml = updatedHtml.replace('</head>', replacement + '</head>');
    }
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    headers.delete('Content-Encoding');
    headers.delete('ETag');
    headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
    return new Response(context.request.method === 'HEAD' ? null : updatedHtml, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  if (
    (context.request.method !== 'GET' && context.request.method !== 'HEAD') ||
    !adId ||
    !response.ok ||
    !(response.headers.get('content-type') || '').includes('text/html') ||
    !context.env.DB
  ) {
    return response;
  }

  try {
    const row = await context.env.DB
      .prepare("SELECT id, title, description, price, price_type, district, town, images_json, raw_json FROM listings WHERE id = ? AND status = 'active' LIMIT 1")
      .bind(adId)
      .first<Record<string, unknown>>();

    if (!row) return response;

    let raw: Record<string, unknown> = {};
    if (typeof row.raw_json === 'string') {
      try {
        raw = JSON.parse(row.raw_json) as Record<string, unknown>;
      } catch {
        raw = {};
      }
    }
    if (raw.sellerSuspended === true) return response;

    const images = parseImages(raw.images || raw.imageUrls || row.images_json);
    let resolvedImage = '';
    for (const candidate of images) {
      resolvedImage = resolveShareImageUrl(candidate);
      if (resolvedImage) break;
    }
    const isListingPhoto = Boolean(resolvedImage);
    const finalImage = resolvedImage || FALLBACK_SHARE_IMAGE;
    const imgMeta = inferImageMeta(finalImage, isListingPhoto);

    const titleText = String(row.title || raw.title || 'Advertisement');
    const price = Number(row.price || raw.price || 0);
    const priceText = price > 0 ? 'UGX ' + price.toLocaleString('en-UG') : 'Negotiable';
    const district = String(row.district || raw.district || 'Uganda');
    const descriptionText = String(row.description || raw.description || ('View ' + titleText + ' on Kumpi Market Uganda.'));
    const title = titleText + ' - ' + priceText + ' | Kumpi Market Uganda';
    const description = (descriptionText + ' Location: ' + district + '. Connect directly with sellers on Kumpi Market Uganda.').slice(0, 300);
    const shareUrl = `${CANONICAL_ORIGIN}/?ad=${encodeURIComponent(String(row.id || adId))}`;

    const html = await response.text();
    const replacements: Array<[RegExp, string]> = [
      [/<title>.*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>'],
      [/<meta name="description" content=".*?"\s*\/?\s*>/i, '<meta name="description" content="' + escapeHtml(description) + '" />'],
      [/<link rel="canonical" href=".*?"\s*\/?\s*>/i, '<link rel="canonical" href="' + escapeHtml(shareUrl) + '" />'],
      [/<meta property="og:title" content=".*?"\s*\/?\s*>/i, '<meta property="og:title" content="' + escapeHtml(title) + '" />'],
      [/<meta property="og:description" content=".*?"\s*\/?\s*>/i, '<meta property="og:description" content="' + escapeHtml(description) + '" />'],
      [/<meta property="og:url" content=".*?"\s*\/?\s*>/i, '<meta property="og:url" content="' + escapeHtml(shareUrl) + '" />'],
      [/<meta property="og:type" content=".*?"\s*\/?\s*>/i, '<meta property="og:type" content="product" />'],
      [/<meta property="og:image" content=".*?"\s*\/?\s*>/i, '<meta property="og:image" content="' + escapeHtml(finalImage) + '" />'],
      [/<meta property="og:image:secure_url" content=".*?"\s*\/?\s*>/i, '<meta property="og:image:secure_url" content="' + escapeHtml(finalImage) + '" />'],
      [/<meta property="og:image:type" content=".*?"\s*\/?\s*>/i, '<meta property="og:image:type" content="' + escapeHtml(imgMeta.mime) + '" />'],
      [/<meta property="og:image:width" content=".*?"\s*\/?\s*>/i, '<meta property="og:image:width" content="' + escapeHtml(imgMeta.width) + '" />'],
      [/<meta property="og:image:height" content=".*?"\s*\/?\s*>/i, '<meta property="og:image:height" content="' + escapeHtml(imgMeta.height) + '" />'],
      [/<meta property="og:image:alt" content=".*?"\s*\/?\s*>/i, '<meta property="og:image:alt" content="' + escapeHtml(titleText) + '" />'],
      [/<meta name="twitter:card" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:card" content="summary_large_image" />'],
      [/<meta name="twitter:url" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:url" content="' + escapeHtml(shareUrl) + '" />'],
      [/<meta name="twitter:title" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:title" content="' + escapeHtml(title) + '" />'],
      [/<meta name="twitter:description" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:description" content="' + escapeHtml(description) + '" />'],
      [/<meta name="twitter:image" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:image" content="' + escapeHtml(finalImage) + '" />'],
      [/<meta name="twitter:image:alt" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:image:alt" content="' + escapeHtml(titleText) + '" />']
    ];

    let updatedHtml = html;
    for (const [pattern, replacement] of replacements) {
      updatedHtml = updatedHtml.replace(pattern, replacement);
    }

    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
    headers.set('Vary', 'Accept');
    return new Response(context.request.method === 'HEAD' ? null : updatedHtml, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return response;
  }
};
