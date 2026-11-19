import crypto from 'crypto';

const JJUMA_WEBHOOK_SECRET =
  process.env.JJUMA_WEBHOOK_SECRET ||
  'whsec_1bcc9172ed414de25eff4496a0acab56d7494f649e85f947';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-jjuma-signature, x-signature');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      endpoint: '/api/webhooks/jjuma',
      configured: Boolean(JJUMA_WEBHOOK_SECRET)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawBody =
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const event =
      typeof req.body === 'string'
        ? JSON.parse(req.body || '{}')
        : req.body || {};

    const signature = String(
      req.headers?.['x-jjuma-signature'] || req.headers?.['x-signature'] || ''
    ).trim();

    let signatureValid = true;
    if (signature && JJUMA_WEBHOOK_SECRET) {
      const computed = crypto
        .createHmac('sha256', JJUMA_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      signatureValid =
        computed === signature || signature.includes(computed);
      if (!signatureValid) {
        return res.status(401).json({ status: 'error', error: 'Invalid webhook signature' });
      }
    }

    const eventData = event?.data || event;
    const status = String(eventData?.status || event?.status || '').toLowerCase();
    const transactionId = String(eventData?.transaction_id || eventData?.id || '');
    const reference = String(
      eventData?.transaction_reference || eventData?.reference || event?.reference || ''
    );

    return res.status(200).json({
      status: 'ok',
      received: true,
      signatureVerified: signatureValid,
      paymentStatus: status || 'unknown',
      transactionId,
      reference
    });
  } catch (err: any) {
    return res.status(400).json({
      status: 'error',
      error: err?.message || 'Malformed webhook payload'
    });
  }
}
