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
