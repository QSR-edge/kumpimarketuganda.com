import type { Env } from '../../cloudflare/worker';

type FeedbackContext = {
  request: Request;
  env: Env;
};

const json = (data: Record<string, unknown>, status: number, headers: Headers) =>
  new Response(JSON.stringify(data), { status, headers });

export const onRequest = async ({ request, env }: FeedbackContext): Promise<Response> => {
  const origin = request.headers.get('Origin') || '';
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

  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  if (originAllowed) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }

  if (request.method === 'OPTIONS') {
    if (!originAllowed) return json({ success: false, error: 'Origin not allowed' }, 403, headers);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405, headers);
  if (!originAllowed) return json({ success: false, error: 'Origin not allowed' }, 403, headers);
  if (!env.DB) return json({ success: false, error: 'Feedback is temporarily unavailable.' }, 503, headers);

  try {
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > 4096) return json({ success: false, error: 'Feedback is too long.' }, 413, headers);
    const rawBody = await request.text();
    if (rawBody.length > 4096) return json({ success: false, error: 'Feedback is too long.' }, 413, headers);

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
      return json({ success: false, error: 'Invalid feedback.' }, 400, headers);
    }

    const comment = typeof payload.comment === 'string'
      ? payload.comment.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 1000)
      : '';
    const now = new Date();
    const nowIso = now.toISOString();
    const nowEpoch = Math.floor(now.getTime() / 1000);
    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clientIp + ':' + nowIso.slice(0, 10)));
    const bucketHash = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
    const resetAt = nowEpoch + 86400;

    await env.DB.batch([
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS information_centre_feedback (
        id TEXT PRIMARY KEY,
        article_slug TEXT NOT NULL,
        helpful INTEGER NOT NULL,
        comment TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`),
      env.DB.prepare(`CREATE TABLE IF NOT EXISTS information_centre_feedback_limits (
        bucket_hash TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_at INTEGER NOT NULL
      )`),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_information_feedback_created ON information_centre_feedback(created_at)')
    ]);

    const limitRow = await env.DB.prepare(`INSERT INTO information_centre_feedback_limits (bucket_hash, count, reset_at)
      VALUES (?, 1, ?)
      ON CONFLICT(bucket_hash) DO UPDATE SET
        count = CASE WHEN information_centre_feedback_limits.reset_at <= ? THEN 1 ELSE information_centre_feedback_limits.count + 1 END,
        reset_at = CASE WHEN information_centre_feedback_limits.reset_at <= ? THEN excluded.reset_at ELSE information_centre_feedback_limits.reset_at END
      RETURNING count`)
      .bind(bucketHash, resetAt, nowEpoch, nowEpoch)
      .first<{ count: number }>();

    if (!limitRow || Number(limitRow.count) > 5) {
      return json({ success: false, error: 'You have sent the maximum number of feedback messages for today.' }, 429, headers);
    }

    await env.DB.prepare('INSERT INTO information_centre_feedback (id, article_slug, helpful, comment, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), articleSlug, helpful ? 1 : 0, comment, nowIso)
      .run();
    await env.DB.prepare('DELETE FROM information_centre_feedback_limits WHERE reset_at < ?')
      .bind(nowEpoch - 86400)
      .run();
    // Keep optional feedback comments only as long as they remain operationally useful.
    const retentionCutoff = new Date(now.getTime() - 180 * 86400 * 1000).toISOString();
    await env.DB.prepare('DELETE FROM information_centre_feedback WHERE created_at < ?')
      .bind(retentionCutoff)
      .run();

    return json({ success: true }, 201, headers);
  } catch {
    return json({ success: false, error: 'Feedback could not be saved. Please try again later.' }, 503, headers);
  }
};
