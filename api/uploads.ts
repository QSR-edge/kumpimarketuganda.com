import {
  createR2PresignedPutUrl,
  deleteObjectFromR2,
  extractR2KeyFromUrl,
  getObjectFromR2,
  getR2Config,
  storeImagesCloudflareOrFallback,
} from '../server/r2Storage';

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

  // 1. GET /api/uploads?key=... -> Stream image safely from Cloudflare R2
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

  // 2. POST /api/uploads -> Upload base64 images to Cloudflare R2 (or generate presigned PUT URL)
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

      const result = await storeImagesCloudflareOrFallback(
        images,
        typeof prefix === 'string' ? prefix : 'ad',
        { allowLocalDiskFallback: false, publicOrigin: origin }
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

  // 3. DELETE /api/uploads -> Delete object(s) from Cloudflare R2 (admin or owner only)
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
