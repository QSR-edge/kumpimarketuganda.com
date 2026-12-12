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

const safeImageUrl = (value: string): string => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
};

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const response = await context.next();
  const url = new URL(context.request.url);
  const adId = url.searchParams.get('ad');

  if (
    context.request.method !== 'GET' ||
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
    const image = safeImageUrl(images[0] || '');
    const titleText = String(row.title || raw.title || 'Advertisement');
    const price = Number(row.price || raw.price || 0);
    const priceText = price > 0 ? 'UGX ' + price.toLocaleString('en-UG') : 'Negotiable';
    const district = String(row.district || raw.district || 'Uganda');
    const descriptionText = String(row.description || raw.description || ('View ' + titleText + ' on Kumpi Market Uganda.'));
    const title = titleText + ' - ' + priceText + ' | Kumpi Market Uganda';
    const description = (descriptionText + ' Location: ' + district + '. Connect directly with sellers on Kumpi Market Uganda.').slice(0, 300);
    const shareUrl = 'https://www.kumpimarketuganda.com/?ad=' + encodeURIComponent(String(row.id || adId));

    const html = await response.text();
    const replacements: Array<[RegExp, string]> = [
      [/<title>.*?<\/title>/i, '<title>' + escapeHtml(title) + '</title>'],
      [/<meta name="description" content=".*?"\s*\/?\s*>/i, '<meta name="description" content="' + escapeHtml(description) + '" />'],
      [/<meta property="og:title" content=".*?"\s*\/?\s*>/i, '<meta property="og:title" content="' + escapeHtml(title) + '" />'],
      [/<meta property="og:description" content=".*?"\s*\/?\s*>/i, '<meta property="og:description" content="' + escapeHtml(description) + '" />'],
      [/<meta property="og:url" content=".*?"\s*\/?\s*>/i, '<meta property="og:url" content="' + escapeHtml(shareUrl) + '" />'],
      [/<meta property="og:type" content=".*?"\s*\/?\s*>/i, '<meta property="og:type" content="product" />'],
      [/<meta property="og:image" content=".*?"\s*\/?\s*>/i, '<meta property="og:image" content="' + escapeHtml(image || 'https://www.kumpimarketuganda.com/pwa-512x512.png') + '" />'],
      [/<meta name="twitter:card" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:card" content="summary_large_image" />'],
      [/<meta name="twitter:title" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:title" content="' + escapeHtml(title) + '" />'],
      [/<meta name="twitter:description" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:description" content="' + escapeHtml(description) + '" />'],
      [/<meta name="twitter:image" content=".*?"\s*\/?\s*>/i, '<meta name="twitter:image" content="' + escapeHtml(image || 'https://www.kumpimarketuganda.com/pwa-512x512.png') + '" />']
    ];

    let updatedHtml = html;
    for (const [pattern, replacement] of replacements) {
      updatedHtml = updatedHtml.replace(pattern, replacement);
    }

    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
    headers.set('Vary', 'Accept');
    return new Response(updatedHtml, { status: response.status, statusText: response.statusText, headers });
  } catch {
    return response;
  }
};
