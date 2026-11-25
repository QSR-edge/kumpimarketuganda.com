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

const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

const LOCAL_KYC_DIR = path.resolve(process.cwd(), 'data', 'private_kyc');

export async function storeImagesCloudflareOrFallback(
  images: string[] | undefined,
  prefix = 'ad',
  options: { allowLocalDiskFallback?: boolean; publicOrigin?: string; ownerUid?: string } = {}
): Promise<{ urls: string[]; provider: 'cloudflare_r2' | 'local_disk' | 'inline' }> {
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

  const urls = await Promise.all(
    images.map(async (img) => {
      if (!img || typeof img !== 'string') return img;
      const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return img;

      try {
        const rawExt = match[1].toLowerCase();
        const ext = rawExt === 'jpeg' ? 'jpg' : rawExt.replace(/[^a-z0-9]/g, '');
        const allowedExts: Record<string, string> = {
          jpg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          gif: 'image/gif',
          avif: 'image/avif',
        };
        const mimeType = allowedExts[ext];
        if (!mimeType) {
          return img;
        }
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
          return img;
        }
        const hash = sha256Hex(buffer).slice(0, 20);
        const filename = `${cleanPrefix}_${hash}.${ext}`;
        const objectKey = isKyc
          ? `kyc/${cleanOwnerUid}/${filename}`
          : isAvatar
          ? `avatars/${cleanOwnerUid}/${filename}`
          : `listings/${dateFolder}/${filename}`;

        // 1. Primary: Cloudflare R2 Object Storage
        if (cfg.configured) {
          try {
            const uploadedUrl = await uploadBufferToR2(objectKey, buffer, mimeType);
            if (uploadedUrl) {
              usedProvider = 'cloudflare_r2';
              if (uploadedUrl.startsWith('/') && options.publicOrigin) {
                return `${options.publicOrigin.replace(/\/+$/, '')}${uploadedUrl}`;
              }
              return uploadedUrl;
            }
          } catch (r2Err: any) {
            console.warn('[Cloudflare R2] Upload fallback notice:', r2Err?.message || r2Err);
          }
        }

        // 2. Secondary (Express server only): local disk cache
        if (allowLocal) {
          if (isKyc) {
            const userKycDir = path.join(LOCAL_KYC_DIR, cleanOwnerUid);
            if (!fs.existsSync(userKycDir)) {
              fs.mkdirSync(userKycDir, { recursive: true });
            }
            const filepath = path.join(userKycDir, filename);
            if (!fs.existsSync(filepath)) {
              fs.writeFileSync(filepath, buffer);
            }
            usedProvider = 'local_disk';
            return `/api/uploads?key=${encodeURIComponent(objectKey)}`;
          }
          if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
            fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
          }
          const filepath = path.join(LOCAL_UPLOADS_DIR, filename);
          if (!fs.existsSync(filepath)) {
            fs.writeFileSync(filepath, buffer);
          }
          usedProvider = 'local_disk';
          return `/uploads/${filename}`;
        }

        return img;
      } catch {
        return img;
      }
    })
  );

  return { urls, provider: usedProvider };
}
