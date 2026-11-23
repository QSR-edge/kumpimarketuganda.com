import crypto from 'crypto';

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
  endpointHost: string;
  configured: boolean;
}

function getR2Config(): R2Config {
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
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function getSigningKey(secretAccessKey: string, dateStamp: string, region = 'auto', service = 's3'): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function resolveR2ObjectUrl(objectKey: string, cfg = getR2Config(), publicOrigin = ''): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  if (cfg.publicUrl) {
    return `${cfg.publicUrl}/${cleanKey}`;
  }
  const rel = `/api/uploads?key=${encodeURIComponent(cleanKey)}`;
  return publicOrigin ? `${publicOrigin.replace(/\/+$/, '')}${rel}` : rel;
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

function createR2PresignedPutUrl(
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

async function uploadBufferToR2(
  objectKey: string,
  buffer: Buffer,
  contentType = 'image/jpeg',
  publicOrigin = ''
): Promise<string | null> {
  const cfg = getR2Config();
  if (!cfg.configured) return null;

  const payloadHash = sha256Hex(buffer);
  const { url, headers } = buildSigV4Headers(cfg, 'PUT', objectKey, payloadHash);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': contentType,
      'Content-Length': String(buffer.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Cloudflare R2 PUT failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return resolveR2ObjectUrl(objectKey, cfg, publicOrigin);
}

async function getObjectFromR2(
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

async function deleteObjectFromR2(objectKey: string): Promise<boolean> {
  const cfg = getR2Config();
  if (!cfg.configured) return false;

  const payloadHash = sha256Hex('');
  const { url, headers } = buildSigV4Headers(cfg, 'DELETE', objectKey, payloadHash);
  const res = await fetch(url, { method: 'DELETE', headers });
  return res.ok || res.status === 204 || res.status === 404;
}

function extractR2KeyFromUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const qIdx = rawUrl.indexOf('/api/uploads?key=');
    if (qIdx !== -1) {
      const val = rawUrl.slice(qIdx + '/api/uploads?key='.length).split('&')[0];
      return decodeURIComponent(val);
    }
    const cfg = getR2Config();
    if (cfg.publicUrl && rawUrl.startsWith(cfg.publicUrl)) {
      return rawUrl.slice(cfg.publicUrl.length).replace(/^\/+/, '');
    }
  } catch {}
  return null;
}

async function storeImagesCloudflare(
  images: string[],
  prefix = 'ad',
  publicOrigin = ''
): Promise<{ urls: string[]; provider: 'cloudflare_r2' | 'inline_fallback' }> {
  if (!Array.isArray(images) || images.length === 0) {
    return { urls: [], provider: 'inline_fallback' };
  }

  const r2Cfg = getR2Config();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
  const dateFolder = new Date().toISOString().slice(0, 7);
  let usedR2 = false;

  const urls = await Promise.all(
    images.map(async (img) => {
      if (!img || typeof img !== 'string') return img;
      const match = img.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return img;

      const rawExt = match[1].toLowerCase();
      const ext =
        rawExt === 'jpeg'
          ? 'jpg'
          : rawExt === 'svg+xml'
            ? 'svg'
            : rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';
      const contentType = rawExt === 'svg+xml' ? 'image/svg+xml' : `image/${rawExt === 'jpg' ? 'jpeg' : rawExt}`;
      const buffer = Buffer.from(match[2], 'base64');
      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 20);
      const filename = `${safePrefix}_${hash}.${ext}`;
      const objectKey = `listings/${dateFolder}/${filename}`;

      if (r2Cfg.configured) {
        try {
          const r2Url = await uploadBufferToR2(objectKey, buffer, contentType, publicOrigin);
          if (r2Url) {
            usedR2 = true;
            return r2Url;
          }
        } catch (err: any) {
          console.warn('Cloudflare R2 upload notice:', err?.message || err);
        }
      }

      return img;
    })
  );

  return {
    urls,
    provider: usedR2 ? 'cloudflare_r2' : 'inline_fallback',
  };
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

function isSafeListingsKey(key: string): boolean {
  return (
    Boolean(key) &&
    key.startsWith('listings/') &&
    !key.includes('..') &&
    /^[a-zA-Z0-9/_\-.]+$/.test(key)
  );
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, x-user-id, x-user-email, x-user-role'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const query = req.query || {};

  if (req.method === 'GET') {
    const key = typeof query.key === 'string' ? query.key.trim() : '';
    if (key) {
      if (!isSafeListingsKey(key)) {
        res.status(400).json({ error: 'Invalid storage object key' });
        return;
      }
      try {
        const obj = await getObjectFromR2(key);
        if (!obj) {
          res.status(404).json({ error: 'Object not found in Cloudflare R2' });
          return;
        }
        res.setHeader('Content-Type', obj.contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.status(200).send(obj.buffer);
        return;
      } catch {
        res.status(502).json({ error: 'Failed to read object from storage' });
        return;
      }
    }

    const cfg = getR2Config();
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(200).json({
      success: true,
      configured: cfg.configured,
      provider: cfg.configured ? 'cloudflare_r2' : 'inline_fallback',
      bucketConfigured: Boolean(cfg.bucketName),
      publicUrlConfigured: Boolean(cfg.publicUrl),
    });
    return;
  }

  if (req.method === 'POST') {
    try {
      const body = parseJsonBody(req.body);
      const action = String(query.action || body.action || 'upload').toLowerCase();

      if (action === 'presign') {
        const prefix = String(body.prefix || 'ad').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'ad';
        const rawExt = String(body.ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'].includes(rawExt) ? rawExt : 'jpg';
        const dateFolder = new Date().toISOString().slice(0, 7);
        const key = `listings/${dateFolder}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
        const signed = createR2PresignedPutUrl(key, 300);
        if (!signed) {
          res.status(503).json({
            success: false,
            error: 'Cloudflare R2 storage is not configured on the server.',
          });
          return;
        }
        res.status(200).json({ success: true, ...signed });
        return;
      }

      const { images, prefix } = body;
      if (!Array.isArray(images)) {
        res.status(400).json({ error: 'images array is required' });
        return;
      }

      const reqHost = req.headers?.['x-forwarded-host'] || req.headers?.host;
      const reqProto = req.headers?.['x-forwarded-proto'] || 'https';
      const origin = reqHost ? `${reqProto}://${reqHost}` : '';

      const result = await storeImagesCloudflare(
        images,
        typeof prefix === 'string' ? prefix : 'ad',
        origin
      );

      res.status(200).json({
        success: true,
        urls: result.urls,
        provider: result.provider,
      });
      return;
    } catch {
      res.status(500).json({
        success: false,
        error: 'Image upload failed',
      });
      return;
    }
  }

  if (req.method === 'DELETE') {
    const userEmail = String(req.headers?.['x-user-email'] || '').toLowerCase().trim();
    const userRole = String(req.headers?.['x-user-role'] || '').toLowerCase().trim();
    const userId = String(req.headers?.['x-user-id'] || '').trim();
    if (!userId && userRole !== 'admin' && userEmail !== 'saviorquest3@gmail.com') {
      res.status(403).json({ error: 'Unauthorized to delete storage objects' });
      return;
    }

    try {
      const body = parseJsonBody(req.body);
      const candidates: string[] = [];
      if (typeof query.key === 'string' && isSafeListingsKey(query.key)) candidates.push(query.key);
      if (typeof body.key === 'string' && isSafeListingsKey(body.key)) candidates.push(body.key);
      if (Array.isArray(body.urls)) {
        for (const u of body.urls) {
          const k = extractR2KeyFromUrl(u);
          if (k && isSafeListingsKey(k)) candidates.push(k);
        }
      }
      let deleted = 0;
      for (const k of candidates) {
        if (await deleteObjectFromR2(k)) deleted++;
      }
      res.status(200).json({ success: true, deleted });
      return;
    } catch {
      res.status(500).json({ success: false, error: 'Delete failed' });
      return;
    }
  }

  res.status(405).json({ error: 'Method not allowed' });
}
