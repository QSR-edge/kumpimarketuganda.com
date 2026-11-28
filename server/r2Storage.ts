import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
  endpointHost: string;
  configured: boolean;
}

export function getR2Config(): R2Config {
  const accountId = (
    process.env.R2_ACCOUNT_ID ||
    process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    ''
  ).trim();
  const accessKeyId = (
    process.env.R2_ACCESS_KEY_ID ||
    process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ||
    ''
  ).trim();
  const secretAccessKey = (
    process.env.R2_SECRET_ACCESS_KEY ||
    process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
    ''
  ).trim();
  const bucketName = (
    process.env.R2_BUCKET_NAME ||
    process.env.CLOUDFLARE_R2_BUCKET ||
    process.env.R2_BUCKET ||
    ''
  ).trim();
  const publicUrl = (
    process.env.R2_PUBLIC_URL ||
    process.env.CLOUDFLARE_R2_PUBLIC_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const customEndpoint = (process.env.R2_S3_ENDPOINT || process.env.R2_ENDPOINT || '').trim();
  let endpointHost = '';
  if (customEndpoint) {
    endpointHost = customEndpoint.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  } else if (accountId) {
    endpointHost = `${accountId}.r2.cloudflarestorage.com`;
  }

  const configured = Boolean(endpointHost && accessKeyId && secretAccessKey && bucketName);
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    endpointHost,
    configured,
  };
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeKeyPath(key: string): string {
  return key
    .split('/')
    .filter((s) => s.length > 0)
    .map((s) => encodeRfc3986(s))
    .join('/');
}

function getAmzTimestamps(now = new Date()): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso, // YYYYMMDDTHHMMSSZ
    dateStamp: iso.slice(0, 8), // YYYYMMDD
  };
}

function getSigningKey(secretAccessKey: string, dateStamp: string, region = 'auto', service = 's3'): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function buildSigV4Headers(
  cfg: R2Config,
  method: 'GET' | 'PUT' | 'DELETE' | 'HEAD',
  objectKey: string,
  payloadHash: string
): { url: string; headers: Record<string, string> } {
  const { amzDate, dateStamp } = getAmzTimestamps();
  const region = 'auto';
  const service = 's3';
  const cleanKey = objectKey.replace(/^\/+/, '');
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeKeyPath(cleanKey)}`;
  const canonicalHeaders =
    `host:${cfg.endpointHost}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, region, service);
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');
  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `https://${cfg.endpointHost}${canonicalUri}`,
    headers: {
      Host: cfg.endpointHost,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      Authorization: authorization,
    },
  };
}

export function createR2PresignedPutUrl(
  objectKey: string,
  expiresSeconds = 300
): { uploadUrl: string; publicUrl: string; key: string } | null {
  const cfg = getR2Config();
  if (!cfg.configured) return null;

  const { amzDate, dateStamp } = getAmzTimestamps();
  const region = 'auto';
  const service = 's3';
  const cleanKey = objectKey.replace(/^\/+/, '');
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeKeyPath(cleanKey)}`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${cfg.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(Math.max(60, Math.min(3600, expiresSeconds)))],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));
  const canonicalQuery = queryParams.map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`).join('&');

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQuery,
    `host:${cfg.endpointHost}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, region, service);
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');

  const uploadUrl = `https://${cfg.endpointHost}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  const publicUrl = resolveR2ObjectUrl(cleanKey, cfg);
  return { uploadUrl, publicUrl, key: cleanKey };
}

export function resolveR2ObjectUrl(objectKey: string, cfg = getR2Config(), options?: { forceProtectedProxy?: boolean }): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  const isPrivateKyc = cleanKey.startsWith('kyc/') || Boolean(options?.forceProtectedProxy);
  if (cfg.publicUrl && !isPrivateKyc) {
    return `${cfg.publicUrl}/${cleanKey}`;
  }
  return `/api/uploads?key=${encodeURIComponent(cleanKey)}`;
}

export async function uploadBufferToR2(
  objectKey: string,
  buffer: Buffer,
  contentType = 'image/jpeg'
): Promise<string | null> {
  const cfg = getR2Config();
  if (!cfg.configured) return null;

  const isPrivateKyc = objectKey.replace(/^\/+/, '').startsWith('kyc/');
  const payloadHash = sha256Hex(buffer);
  const { url, headers } = buildSigV4Headers(cfg, 'PUT', objectKey, payloadHash);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': contentType,
      'Content-Length': String(buffer.length),
      'Cache-Control': isPrivateKyc ? 'private, no-store, max-age=0' : 'public, max-age=31536000, immutable',
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cloudflare R2 PUT failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return resolveR2ObjectUrl(objectKey, cfg, { forceProtectedProxy: isPrivateKyc });
}

export async function getObjectFromR2(
  objectKey: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const cfg = getR2Config();
  if (!cfg.configured) return null;

  const payloadHash = sha256Hex('');
  const { url, headers } = buildSigV4Headers(cfg, 'GET', objectKey, payloadHash);
  const res = await fetch(url, { method: 'GET', headers });
  if (!res.ok) return null;
  const arrBuf = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrBuf),
    contentType: res.headers.get('content-type') || 'application/octet-stream',
  };
}

export async function deleteObjectFromR2(objectKey: string): Promise<boolean> {
  const cfg = getR2Config();
  if (!cfg.configured || !objectKey) return false;

  const payloadHash = sha256Hex('');
  const { url, headers } = buildSigV4Headers(cfg, 'DELETE', objectKey, payloadHash);
  const res = await fetch(url, { method: 'DELETE', headers });
  return res.ok || res.status === 404;
}

export function extractR2KeyFromUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const cfg = getR2Config();
  if (cfg.publicUrl && url.startsWith(cfg.publicUrl + '/')) {
    return url.slice(cfg.publicUrl.length + 1);
  }
  const idx = url.indexOf('/api/uploads?key=');
  if (idx !== -1) {
    try {
      const parsed = new URL(url.startsWith('http') ? url : `https://local${url}`);
      return parsed.searchParams.get('key');
    } catch {
      return null;
    }
  }
  return null;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MIN_IMAGE_BYTES = 100;
const MIN_DIMENSION_PX = 16;
const MAX_DIMENSION_PX = 8192;

const SUSPICIOUS_MARKUP_RE =
  /<\s*(?:script|iframe|object|embed|svg|foreignobject|html|body|meta|link|style)\b|javascript:|vbscript:|onload\s*=|onerror\s*=|<\?php/i;

function containsSuspiciousMarkup(bytes: Uint8Array): boolean {
  try {
    const latin = Buffer.from(bytes).toString('latin1');
    return SUSPICIOUS_MARKUP_RE.test(latin);
  } catch {
    return true;
  }
}

function readU16BE(b: Uint8Array, i: number): number {
  return (b[i] << 8) | b[i + 1];
}

function readU16LE(b: Uint8Array, i: number): number {
  return b[i] | (b[i + 1] << 8);
}

function readU32BE(b: Uint8Array, i: number): number {
  return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
}

function inspectPngDimensions(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 33) return { ok: false };
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (!isPng) return { ok: false };
  const chunkType = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  if (chunkType !== 'IHDR') return { ok: false };
  const width = readU32BE(bytes, 16);
  const height = readU32BE(bytes, 20);
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  return { ok: true, width, height };
}

function stripPngMetadataChunks(bytes: Uint8Array): Buffer | null {
  if (bytes.length < 33) return null;
  const allowedCriticalAndColor = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB']);
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let pos = 8;
  let sawIend = false;

  while (pos + 12 <= bytes.length) {
    const length = readU32BE(bytes, pos);
    const totalChunkLen = 12 + length;
    if (length > 64 * 1024 * 1024 || pos + totalChunkLen > bytes.length) return null;
    const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
    if (allowedCriticalAndColor.has(type)) {
      chunks.push(bytes.subarray(pos, pos + totalChunkLen));
    }
    pos += totalChunkLen;
    if (type === 'IEND') {
      sawIend = true;
      break;
    }
  }
  if (!sawIend || pos < bytes.length - 64) return null;
  return Buffer.concat(chunks);
}

function parseJpegAndStripMetadata(bytes: Uint8Array): { ok: boolean; stripped?: Buffer; width?: number; height?: number } {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { ok: false };
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let pos = 2;
  let width: number | undefined;
  let height: number | undefined;
  let sawSos = false;
  let eoiIndex = -1;

  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) return { ok: false };
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) return { ok: false };
    const marker = bytes[pos++];

    if (marker === 0xd8 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9) {
      parts.push(new Uint8Array([0xff, 0xd9]));
      eoiIndex = pos;
      break;
    }
    if (pos + 2 > bytes.length) return { ok: false };
    const segLen = readU16BE(bytes, pos);
    if (segLen < 2 || pos + segLen > bytes.length) return { ok: false };

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && segLen >= 7) {
      height = readU16BE(bytes, pos + 3);
      width = readU16BE(bytes, pos + 5);
    }

    const isMetadataMarker = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (marker === 0xda) {
      sawSos = true;
      parts.push(bytes.subarray(pos - 2));
      for (let i = pos + segLen; i + 1 < bytes.length; i++) {
        if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
          eoiIndex = i + 2;
        }
      }
      break;
    }
    if (!isMetadataMarker) {
      parts.push(bytes.subarray(pos - 2, pos + segLen));
    }
    pos += segLen;
  }

  if (!sawSos || eoiIndex === -1 || eoiIndex < bytes.length - 64) return { ok: false };
  if (
    !width ||
    !height ||
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  return { ok: true, stripped: Buffer.concat(parts), width, height };
}

function inspectWebp(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 30) return { ok: false };
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || webp !== 'WEBP') return { ok: false };
  const riffSize = bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24);
  if (riffSize + 8 > bytes.length + 64 || riffSize < 20) return { ok: false };

  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  let width = 0;
  let height = 0;
  if (chunk === 'VP8 ' && bytes.length >= 30) {
    width = readU16LE(bytes, 26) & 0x3fff;
    height = readU16LE(bytes, 28) & 0x3fff;
  } else if (chunk === 'VP8L' && bytes.length >= 25) {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunk === 'VP8X' && bytes.length >= 30) {
    width = (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)) + 1;
    height = (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) + 1;
  }
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  return { ok: true, width, height };
}

function inspectGif(bytes: Uint8Array): { ok: boolean; width?: number; height?: number } {
  if (bytes.length < 14) return { ok: false };
  const hdr = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  if (hdr !== 'GIF87a' && hdr !== 'GIF89a') return { ok: false };
  const width = readU16LE(bytes, 6);
  const height = readU16LE(bytes, 8);
  if (
    width < MIN_DIMENSION_PX ||
    height < MIN_DIMENSION_PX ||
    width > MAX_DIMENSION_PX ||
    height > MAX_DIMENSION_PX
  ) {
    return { ok: false };
  }
  if (bytes[bytes.length - 1] !== 0x3b) return { ok: false };
  return { ok: true, width, height };
}

export function scanAndStripImageBuffer(
  rawBuffer: Buffer,
  declaredMime?: string
): { safe: boolean; reason?: string; buffer?: Buffer; mimeType?: string; ext?: string; width?: number; height?: number } {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length < MIN_IMAGE_BYTES || rawBuffer.length > MAX_IMAGE_BYTES) {
    return { safe: false, reason: 'Image size must be between 100 bytes and 8 MB.' };
  }
  if (declaredMime && /svg|html|xml|script/i.test(declaredMime)) {
    return { safe: false, reason: 'SVG, HTML, and XML payloads are blocked.' };
  }

  const bytes = new Uint8Array(rawBuffer);
  if (containsSuspiciousMarkup(bytes)) {
    return { safe: false, reason: 'Image failed security scan: embedded markup or script detected.' };
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const jpg = parseJpegAndStripMetadata(bytes);
    if (!jpg.ok || !jpg.stripped) {
      return { safe: false, reason: 'Malformed JPEG file or invalid dimensions.' };
    }
    return { safe: true, buffer: jpg.stripped, mimeType: 'image/jpeg', ext: 'jpg', width: jpg.width, height: jpg.height };
  }

  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const pngInfo = inspectPngDimensions(bytes);
    const stripped = pngInfo.ok ? stripPngMetadataChunks(bytes) : null;
    if (!pngInfo.ok || !stripped) {
      return { safe: false, reason: 'Malformed PNG file or invalid dimensions.' };
    }
    return { safe: true, buffer: stripped, mimeType: 'image/png', ext: 'png', width: pngInfo.width, height: pngInfo.height };
  }

  const webpInfo = inspectWebp(bytes);
  if (webpInfo.ok) {
    return { safe: true, buffer: rawBuffer, mimeType: 'image/webp', ext: 'webp', width: webpInfo.width, height: webpInfo.height };
  }

  const gifInfo = inspectGif(bytes);
  if (gifInfo.ok) {
    return { safe: true, buffer: rawBuffer, mimeType: 'image/gif', ext: 'gif', width: gifInfo.width, height: gifInfo.height };
  }

  return { safe: false, reason: 'Unsupported or corrupted image binary. Only verified JPEG, PNG, WebP, or GIF images are permitted.' };
}

const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

const LOCAL_KYC_DIR = path.resolve(process.cwd(), 'data', 'private_kyc');

export async function storeImagesCloudflareOrFallback(
  images: string[] | undefined,
  prefix = 'ad',
  options: { allowLocalDiskFallback?: boolean; publicOrigin?: string; ownerUid?: string } = {}
): Promise<{ urls: string[]; provider: 'cloudflare_r2' | 'local_disk' | 'inline'; error?: string }> {
  if (!Array.isArray(images) || images.length === 0) {
    return { urls: [], provider: getR2Config().configured ? 'cloudflare_r2' : 'inline' };
  }

  const cfg = getR2Config();
  const allowLocal = options.allowLocalDiskFallback === true;
  let usedProvider: 'cloudflare_r2' | 'local_disk' | 'inline' = cfg.configured ? 'cloudflare_r2' : 'inline';
  const dateFolder = new Date().toISOString().slice(0, 7); // YYYY-MM
  const cleanPrefix = String(prefix || 'ad').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const cleanOwnerUid = String(options.ownerUid || 'anonymous').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'anonymous';
  const isKyc = cleanPrefix === 'kyc' || cleanPrefix.startsWith('kyc_');
  const isAvatar = cleanPrefix === 'avatar' || cleanPrefix.startsWith('avatar_');

  const urls: string[] = [];
  for (const img of images) {
    if (!img || typeof img !== 'string') continue;
    const match = img.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) {
      if (img.startsWith('data:')) {
        return { urls, provider: usedProvider, error: 'Unsupported or malformed data URI image.' };
      }
      urls.push(img);
      continue;
    }

    const declaredMime = match[1].toLowerCase().trim();
    const b64Clean = match[2].replace(/[\r\n\s]/g, '');
    const approxBytes = Math.floor((b64Clean.length * 3) / 4);
    if (approxBytes < MIN_IMAGE_BYTES || approxBytes > MAX_IMAGE_BYTES) {
      return { urls, provider: usedProvider, error: 'Image size must be between 100 bytes and 8 MB.' };
    }

    const rawBuffer = Buffer.from(b64Clean, 'base64');
    const scan = scanAndStripImageBuffer(rawBuffer, declaredMime);
    if (!scan.safe || !scan.buffer || !scan.mimeType || !scan.ext) {
      return { urls, provider: usedProvider, error: scan.reason || 'Image failed security validation.' };
    }

    const cleanBuf = scan.buffer;
    const hash = sha256Hex(cleanBuf).slice(0, 20);
    const filename =
      isKyc || isAvatar
        ? `${cleanPrefix}_${hash}.${scan.ext}`
        : `${cleanOwnerUid}_${cleanPrefix}_${hash}.${scan.ext}`;
    const objectKey = isKyc
      ? `kyc/${cleanOwnerUid}/${filename}`
      : isAvatar
      ? `avatars/${cleanOwnerUid}/${filename}`
      : `listings/${dateFolder}/${filename}`;

    let storedUrl: string | null = null;
    if (cfg.configured) {
      try {
        const uploadedUrl = await uploadBufferToR2(objectKey, cleanBuf, scan.mimeType);
        if (uploadedUrl) {
          usedProvider = 'cloudflare_r2';
          storedUrl =
            uploadedUrl.startsWith('/') && options.publicOrigin
              ? `${options.publicOrigin.replace(/\/+$/, '')}${uploadedUrl}`
              : uploadedUrl;
        }
      } catch (r2Err: any) {
        console.warn('[Cloudflare R2] Upload fallback notice:', r2Err?.message || r2Err);
      }
    }

    if (!storedUrl && allowLocal) {
      if (isKyc) {
        const userKycDir = path.join(LOCAL_KYC_DIR, cleanOwnerUid);
        if (!fs.existsSync(userKycDir)) {
          fs.mkdirSync(userKycDir, { recursive: true });
        }
        const filepath = path.join(userKycDir, filename);
        if (!fs.existsSync(filepath)) {
          fs.writeFileSync(filepath, cleanBuf);
        }
        usedProvider = 'local_disk';
        storedUrl = `/api/uploads?key=${encodeURIComponent(objectKey)}`;
      } else {
        if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
          fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
        }
        const filepath = path.join(LOCAL_UPLOADS_DIR, filename);
        if (!fs.existsSync(filepath)) {
          fs.writeFileSync(filepath, cleanBuf);
        }
        usedProvider = 'local_disk';
        storedUrl = `/uploads/${filename}`;
      }
    }

    if (!storedUrl) {
      return { urls, provider: usedProvider, error: 'Image storage is not configured on this server.' };
    }
    urls.push(storedUrl);
  }

  return { urls, provider: usedProvider };
}
