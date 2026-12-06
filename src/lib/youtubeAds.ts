import { sanitizePlainText } from './sanitize';

export interface ParsedYouTubeLink {
  valid: boolean;
  videoId?: string;
  canonicalUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  error?: string;
}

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

/**
 * Strictly validates that the provided URL is an official YouTube video URL
 * (watch, shorts, live, embed, or youtu.be) with an 11-character video ID.
 */
export function parseYouTubeVideoUrl(rawUrl: unknown): ParsedYouTubeLink {
  if (typeof rawUrl !== 'string') {
    return { valid: false, error: 'Please paste a valid YouTube video URL.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    return { valid: false, error: 'Please paste a valid YouTube video URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Malformed URL. Paste a complete https://www.youtube.com/... or https://youtu.be/... link.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP or HTTPS YouTube links are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URL credentials are not permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return {
      valid: false,
      error: 'Only YouTube video links (youtube.com or youtu.be) are allowed for video advertisements.',
    };
  }

  let videoId = '';
  const pathSegments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = pathSegments[0] || '';
  } else {
    if (parsed.pathname === '/watch' || parsed.pathname === '/watch/') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (
      pathSegments.length >= 2 &&
      ['shorts', 'embed', 'live', 'v'].includes(pathSegments[0].toLowerCase())
    ) {
      videoId = pathSegments[1] || '';
    } else if (parsed.searchParams.get('v')) {
      videoId = parsed.searchParams.get('v') || '';
    }
  }

  videoId = videoId.trim();
  if (!YOUTUBE_ID_RE.test(videoId)) {
    return {
      valid: false,
      error: 'Could not recognize a valid YouTube video ID. Use a standard watch, Shorts, or youtu.be video link.',
    };
  }

  return {
    valid: true,
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: buildCleanYouTubeEmbedUrl(videoId),
    thumbnailUrl: getYouTubeThumbnailUrl(videoId),
  };
}

export function buildCleanYouTubeEmbedUrl(videoId: string, origin?: string): string {
  const safeId = YOUTUBE_ID_RE.test(videoId) ? videoId : '';
  if (!safeId) return '';
  const params = new URLSearchParams({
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
  if (origin && origin.startsWith('http')) {
    params.set('origin', origin);
  }
  return `https://www.youtube.com/embed/${safeId}?${params.toString()}`;
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  if (!YOUTUBE_ID_RE.test(videoId)) return '';
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function isBlockedHostString(host: string): boolean {
  const lower = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.arpa')
  ) {
    return true;
  }
  // IPv4 literal check
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    ) {
      return true;
    }
  }
  // Private/ULA/link-local IPv6
  if (lower.includes(':') && (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80') || lower === '::')) {
    return true;
  }
  return false;
}

/**
 * Validates an optional advertiser destination website URL.
 * Rejects malformed, local/private network addresses, credentials, and unsafe protocols.
 */
export function validatePublicWebsiteUrl(rawUrl: unknown): {
  valid: boolean;
  normalizedUrl?: string;
  hostname?: string;
  error?: string;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: true, normalizedUrl: '' };
  }
  const trimmed = sanitizePlainText(rawUrl, 500);
  if (!trimmed) return { valid: true, normalizedUrl: '' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Website URL is malformed. Include https:// (e.g. https://yourbusiness.ug).' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only public HTTP and HTTPS website URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs containing usernames or passwords are not permitted.' };
  }
  if (isBlockedHostString(parsed.hostname) || !parsed.hostname.includes('.')) {
    return { valid: false, error: 'Private, local, or internal network addresses cannot be used.' };
  }
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostname: parsed.hostname.toLowerCase(),
  };
}

/**
 * Returns true when running inside the Kumpi Market Uganda Android APK WebView/wrapper.
 * Video ad submission is restricted strictly to the website; APK renders live ads only.
 */
export function isApkRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const proto = window.location.protocol;
    const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (params.get('apk') === '1' || params.get('app_mode') === 'apk') return true;
    return (
      ua.includes('kumpimarketapp') ||
      proto === 'file:' ||
      proto === 'capacitor:' ||
      proto === 'ionic:'
    );
  } catch {
    return false;
  }
}

export function launchExternalBrowserUrl(rawUrl: string): void {
  const safe = String(rawUrl || '').trim();
  if (!safe || (!safe.startsWith('https://') && !safe.startsWith('http://'))) return;
  try {
    // Anchor click with target=_blank rel=noopener noreferrer handles standard browsers + Android WebView external intent listeners reliably
    const a = document.createElement('a');
    a.href = safe;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {}
}
