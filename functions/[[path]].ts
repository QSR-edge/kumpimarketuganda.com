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
  const url = new URL(context.request.url);
  let response = await context.next();

  // Cloudflare Pages normally serves the SPA fallback for client-side routes.
  // If a deployment or static routing rule returns a genuine 404 instead,
  // retry known public app routes against the built application shell. Keep
  // unknown paths and missing product IDs as real 404s.
  const acceptsHtml = (context.request.headers.get('accept') || '').includes('text/html');
  const publicAppRoutes = new Set([
    '/', '/marketplace', '/wanted', '/search',
    '/community-guidelines', '/privacy-policy', '/terms',
    '/register', '/sign-in'
  ]);
  const isInformationCentreRoute =
    url.pathname === '/information-centre' ||
    url.pathname.startsWith('/information-centre/');
  if (
    response.status === 404 &&
    (context.request.method === 'GET' || context.request.method === 'HEAD') &&
    acceptsHtml &&
    (publicAppRoutes.has(url.pathname.replace(/\\/+$/, '') || '/') || isInformationCentreRoute) &&
    context.env.ASSETS &&
    typeof context.env.ASSETS.fetch === 'function'
  ) {
    const shellUrl = new URL('/index.html', url);
    response = await context.env.ASSETS.fetch(new Request(shellUrl, context.request));
  }
  const productPathMatch = url.pathname.match(/^\/product\/([^/]+)\/?$/);
  let pathAdId: string | null = null;
  if (productPathMatch) {
    try { pathAdId = decodeURIComponent(productPathMatch[1]); } catch { pathAdId = productPathMatch[1]; }
  }
  const adId = url.searchParams.get('ad') || pathAdId;

  // Build the public listing sitemap from active D1 rows. Never expose private user data.
  if (url.pathname.replace(/\/+$/, '') === '/sitemaps/listings.xml' &&
      (context.request.method === 'GET' || context.request.method === 'HEAD')) {
    try {
      if (!context.env.DB) throw new Error('Public listings database binding is unavailable.');
      const result = await context.env.DB
        .prepare("SELECT id, raw_json FROM listings WHERE status = 'active' LIMIT 50000")
        .all<Record<string, unknown>>();
      if (!result.success || !Array.isArray(result.results)) throw new Error('Could not read active listings.');
      const urls = result.results.flatMap((row) => {
        if (row.id === undefined || row.id === null || String(row.id).trim() === '') return [];
        let raw: Record<string, unknown> = {};
        if (typeof row.raw_json === 'string') {
          try { raw = JSON.parse(row.raw_json) as Record<string, unknown>; } catch { raw = {}; }
        }
        if (raw.sellerSuspended === true) return [];
        const loc = CANONICAL_ORIGIN + '/product/' + encodeURIComponent(String(row.id));
        return ['  <url><loc>' + loc.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</loc></url>'];
      });
      const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls.join('\n') + (urls.length ? '\n' : '') + '</urlset>';
      return new Response(context.request.method === 'HEAD' ? null : xml, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=300',
          'X-Content-Type-Options': 'nosniff'
        }
      });
    } catch {
      return new Response(context.request.method === 'HEAD' ? null : 'Listing sitemap temporarily unavailable.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '60' }
      });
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
    const shareUrl = `${CANONICAL_ORIGIN}/product/${encodeURIComponent(String(row.id || adId))}`;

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
