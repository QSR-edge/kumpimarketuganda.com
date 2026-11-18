const JJUMA_API_BASE = 'https://api.jjuma.com';
const JJUMA_SECRET_KEY =
  process.env.JJUMA_SECRET_KEY ||
  'bp_live_sec_23203d0262738c547833cd832f1f23f6d54bb4d39b47c15a';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-user-id, x-user-email, x-user-role');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawId = Array.isArray(req.query?.identifier)
    ? req.query.identifier[0]
    : req.query?.identifier;
  const identifier = typeof rawId === 'string' ? rawId.trim() : '';

  if (!identifier) {
    return res.status(400).json({ error: 'Payment identifier is required' });
  }

  try {
    const upstreamRes = await fetch(
      `${JJUMA_API_BASE}/api/v1/payments/verify/${encodeURIComponent(identifier)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${JJUMA_SECRET_KEY}`
        }
      }
    );

    if (upstreamRes.ok) {
      const upstreamDetails: any = await upstreamRes.json();
      const dataObj = upstreamDetails?.data || upstreamDetails || {};
      const status = String(dataObj.status || upstreamDetails?.status || '').toLowerCase();
      const isPaid =
        status === 'success' ||
        status === 'completed' ||
        status === 'paid' ||
        dataObj.paid === true;

      if (isPaid) {
        return res.status(200).json({
          success: true,
          verified: true,
          status: 'successful',
          transactionId: dataObj.transaction_id || identifier,
          reference: dataObj.reference || identifier,
          amountUgx: Number(dataObj.amount || 0) || undefined,
          message: 'Payment verified and confirmed by Jjuma Pay!'
        });
      }
    }

    return res.status(200).json({
      success: false,
      verified: false,
      status: 'pending',
      message: 'Payment verification pending. Please complete confirmation on your phone.'
    });
  } catch {
    return res.status(200).json({
      success: false,
      verified: false,
      status: 'pending',
      message: 'Unable to reach Jjuma Pay verification right now. Retrying...'
    });
  }
}
