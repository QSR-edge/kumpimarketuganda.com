import dns from 'node:dns/promises';
import net from 'node:net';

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function sanitizeAdText(raw: unknown, maxLen = 400): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0 && c === 0) return true;
    if (a === 192 && b === 0 && c === 2) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80') || ip.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

export function parseServerYouTubeUrl(rawUrl: unknown): {
  valid: boolean;
  videoId?: string;
  canonicalUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  error?: string;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || rawUrl.length > 500) {
    return { valid: false, error: 'Please submit a valid YouTube video URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Malformed YouTube URL.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP or HTTPS YouTube URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Credentials inside URLs are blocked.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return {
      valid: false,
      error: 'Only official YouTube video links (youtube.com or youtu.be) are accepted.',
    };
  }
  const segs = parsed.pathname.split('/').filter(Boolean);
  let videoId = '';
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = segs[0] || '';
  } else if (parsed.pathname === '/watch' || parsed.pathname === '/watch/') {
    videoId = parsed.searchParams.get('v') || '';
  } else if (segs.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(segs[0].toLowerCase())) {
    videoId = segs[1] || '';
  } else if (parsed.searchParams.get('v')) {
    videoId = parsed.searchParams.get('v') || '';
  }
  videoId = videoId.trim();
  if (!YOUTUBE_ID_RE.test(videoId)) {
    return { valid: false, error: 'Invalid YouTube video ID.' };
  }
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const embedParams = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    playsinline: '1',
    controls: '0',
    modestbranding: '1',
    rel: '0',
    iv_load_policy: '3',
    fs: '0',
    disablekb: '1',
    enablejsapi: '1',
  });
  return {
    valid: true,
    videoId,
    canonicalUrl,
    embedUrl: `https://www.youtube.com/embed/${videoId}?${embedParams.toString()}`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function validateSafePublicWebsiteUrlServer(rawUrl: unknown): Promise<{
  valid: boolean;
  normalizedUrl: string;
  hostname?: string;
  error?: string;
}> {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: true, normalizedUrl: '' };
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 500) {
    return { valid: false, normalizedUrl: '', error: 'Website URL exceeds maximum length.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: '', error: 'Malformed website URL.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, normalizedUrl: '', error: 'Website URL must use HTTPS or HTTP.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, normalizedUrl: '', error: 'Website URL cannot include embedded credentials.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes('.') ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa') ||
    host === 'metadata.google.internal' ||
    host === 'metadata.goog'
  ) {
    return { valid: false, normalizedUrl: '', error: 'Local or internal hostnames are forbidden.' };
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return { valid: false, normalizedUrl: '', error: 'Private or reserved IP destinations are blocked.' };
    }
  } else {
    try {
      const resolved = await dns.lookup(host, { all: true, verbatim: true });
      if (!resolved || resolved.length === 0) {
        return { valid: false, normalizedUrl: '', error: 'Website hostname could not be resolved.' };
      }
      for (const entry of resolved) {
        if (isPrivateOrReservedIp(entry.address)) {
          return { valid: false, normalizedUrl: '', error: 'Destination resolves to a private/internal network address.' };
        }
      }
    } catch {
      return { valid: false, normalizedUrl: '', error: 'Unable to resolve website domain via DNS.' };
    }
  }
  return { valid: true, normalizedUrl: parsed.toString(), hostname: host };
}

export async function validateWebsiteRedirectChainServer(initialUrl: string): Promise<{ valid: boolean; finalUrl: string; error?: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    const hopCheck = await validateSafePublicWebsiteUrlServer(currentUrl);
    if (!hopCheck.valid) {
      return { valid: false, finalUrl: '', error: hopCheck.error || 'Redirect destination blocked.' };
    }
    try {
      const res = await fetch(hopCheck.normalizedUrl, {
        method: 'HEAD',
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KumpiMarketBot/1.0)' },
        signal: AbortSignal.timeout(3500),
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        currentUrl = new URL(loc, hopCheck.normalizedUrl).toString();
        continue;
      }
      return { valid: true, finalUrl: hopCheck.normalizedUrl };
    } catch {
      return { valid: true, finalUrl: hopCheck.normalizedUrl };
    }
  }
  const finalCheck = await validateSafePublicWebsiteUrlServer(currentUrl);
  return finalCheck.valid
    ? { valid: true, finalUrl: finalCheck.normalizedUrl }
    : { valid: false, finalUrl: '', error: finalCheck.error || 'Unsafe redirect destination.' };
}

async function readBoundedText(res: Response, maxBytes = 512 * 1024): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          chunks.push(value.subarray(0, Math.max(0, maxBytes - (total - value.byteLength))));
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    try { await reader.cancel(); } catch {}
  }
  const out = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(out);
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

export async function fetchYouTubeAdPreviewServer(params: {
  youtubeUrl: string;
  websiteUrl?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  embedUrl?: string;
  websiteUrl?: string;
  websiteDomain?: string;
  title?: string;
  description?: string;
  previewImageUrl?: string;
  videoDurationSeconds?: number;
}> {
  const yt = parseServerYouTubeUrl(params.youtubeUrl);
  if (!yt.valid || !yt.videoId || !yt.canonicalUrl || !yt.embedUrl || !yt.thumbnailUrl) {
    return { ok: false, error: yt.error || 'Invalid YouTube video URL.' };
  }

  let normalizedWebsiteUrl = '';
  let websiteDomain = '';
  if (params.websiteUrl && String(params.websiteUrl).trim()) {
    const webCheck = await validateSafePublicWebsiteUrlServer(params.websiteUrl);
    if (!webCheck.valid) {
      return { ok: false, error: webCheck.error || 'Invalid website URL.' };
    }
    const redirectCheck = await validateWebsiteRedirectChainServer(webCheck.normalizedUrl);
    if (!redirectCheck.valid) {
      return { ok: false, error: redirectCheck.error || 'Website redirect target blocked.' };
    }
    normalizedWebsiteUrl = webCheck.normalizedUrl;
    websiteDomain = webCheck.hostname || '';
  }

  let title = '';
  let description = '';
  let previewImageUrl = yt.thumbnailUrl;
  let videoDurationSeconds = 30;

  // 1. Official YouTube oEmbed endpoint
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(yt.canonicalUrl)}&format=json`;
    const res = await fetch(oembedUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const txt = await readBoundedText(res, 128 * 1024);
      const data = JSON.parse(txt);
      if (data?.title) title = sanitizeAdText(String(data.title), 160);
      if (data?.thumbnail_url && String(data.thumbnail_url).startsWith('https://')) {
        previewImageUrl = String(data.thumbnail_url);
      }
    }
  } catch {}

  // 2. Fetch YouTube public watch page to determine exact video duration in seconds (bounded <= 512KB, zero JS execution)
  try {
    const watchRes = await fetch(yt.canonicalUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; KumpiMarketBot/1.0)',
        Accept: 'text/html',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(5500),
    });
    if (watchRes.ok && (watchRes.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
      const html = await readBoundedText(watchRes, 512 * 1024);
      const durMsMatch = html.match(/"approxDurationMs"\s*:\s*"(\d+)"/);
      const lenSecMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
      const isoDurMatch = html.match(/itemprop=["']duration["'][^>]+content=["']PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?["']/i);
      if (durMsMatch && Number(durMsMatch[1]) > 0) {
        videoDurationSeconds = Math.max(5, Math.min(600, Math.round(Number(durMsMatch[1]) / 1000)));
      } else if (lenSecMatch && Number(lenSecMatch[1]) > 0) {
        videoDurationSeconds = Math.max(5, Math.min(600, Math.round(Number(lenSecMatch[1]))));
      } else if (isoDurMatch) {
        const hrs = Number(isoDurMatch[1] || 0);
        const mins = Number(isoDurMatch[2] || 0);
        const secs = Number(isoDurMatch[3] || 0);
        const total = hrs * 3600 + mins * 60 + secs;
        if (total > 0) videoDurationSeconds = Math.max(5, Math.min(600, total));
      }
      if (!title) {
        const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
        if (ogTitle?.[1]) title = sanitizeAdText(decodeHtmlEntities(ogTitle[1]), 160);
      }
      const ogDesc = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
      if (ogDesc?.[1]) description = sanitizeAdText(decodeHtmlEntities(ogDesc[1]), 320);
    }
  } catch {}

  if (!title) {
    title = `Sponsored Video (${yt.videoId})`;
  }

  return {
    ok: true,
    youtubeUrl: yt.canonicalUrl,
    youtubeVideoId: yt.videoId,
    embedUrl: yt.embedUrl,
    websiteUrl: normalizedWebsiteUrl,
    websiteDomain,
    title,
    description,
    previewImageUrl,
    videoDurationSeconds,
  };
}
