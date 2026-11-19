const JJUMA_API_BASE = 'https://api.jjuma.com';
const JJUMA_SECRET_KEY =
  process.env.JJUMA_SECRET_KEY ||
  'bp_live_sec_23203d0262738c547833cd832f1f23f6d54bb4d39b47c15a';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-user-id, x-user-email, x-user-role');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const {
      listingId,
      draftListing,
      type = 'posting',
      packageId,
      packageName,
      amountUgx: requestedAmount,
      customerName,
      customerEmail,
      customerPhone
    } = body;

    const isRenewal = type === 'renewal';
    const parsedRequestedAmount = Number(requestedAmount);
    const amountUgx =
      Number.isFinite(parsedRequestedAmount) && parsedRequestedAmount > 0
        ? Math.round(parsedRequestedAmount)
        : isRenewal
        ? 1000
        : 2000;

    const listingTitle = String(
      draftListing?.title || (isRenewal ? 'Ad Re-subscription' : 'Marketplace Advertisement')
    ).trim();
    const resolvedPackageId = isRenewal
      ? 'renew'
      : String(packageId || draftListing?.packageId || 'standard');
    const resolvedPackageName = String(
      packageName || (isRenewal ? 'Ad Renewal (30 Days)' : 'Standard Ad')
    );

    const payerName =
      String(customerName || draftListing?.sellerName || '').trim() || 'Kumpi Market Seller';
    const rawPhone = String(customerPhone || draftListing?.sellerPhone || '').replace(/[\s\-()]/g, '').trim();
    const payerPhone = rawPhone
      ? (rawPhone.startsWith('0') && rawPhone.length === 10
          ? `+256${rawPhone.slice(1)}`
          : rawPhone.startsWith('256') && rawPhone.length >= 12
          ? `+${rawPhone}`
          : rawPhone)
      : '+256700000000';
    const rawEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
    const payerEmail =
      rawEmail && !rawEmail.includes('guest@')
        ? rawEmail
        : `seller_${payerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;

    const reference = `JJPAY-${isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const upstreamPayload = {
      amount: amountUgx,
      currency: 'UGX',
      description: isRenewal
        ? `Kumpi Market Ad Renewal: ${listingTitle.slice(0, 40)}`
        : `Kumpi Market ${resolvedPackageName}: ${listingTitle.slice(0, 40)}`,
      customer_name: payerName,
      customer_email: payerEmail,
      customer_phone: payerPhone,
      redirect_url: `https://www.kumpimarketuganda.com/?kmu_pay_return=1&payment=success&ref=${encodeURIComponent(reference)}`,
      return_url: `https://www.kumpimarketuganda.com/?kmu_pay_return=1&payment=success&ref=${encodeURIComponent(reference)}`,
      cancel_redirect_url: `https://www.kumpimarketuganda.com/?kmu_pay_return=1&status=cancelled&ref=${encodeURIComponent(reference)}`
    };

    const upstreamRes = await fetch(`${JJUMA_API_BASE}/api/v1/payments/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${JJUMA_SECRET_KEY}`
      },
      body: JSON.stringify(upstreamPayload)
    });

    const upstreamJson: any = await upstreamRes.json().catch(() => ({}));
    const jjumaData = upstreamJson?.data || upstreamJson;

    if (upstreamRes.ok && jjumaData?.transaction_id) {
      const jjumaTxnId = String(jjumaData.transaction_id);
      const jjumaRef = String(jjumaData.reference || reference);

      return res.status(201).json({
        success: true,
        transaction: {
          id: jjumaTxnId,
          reference: jjumaRef,
          listingId: listingId || `draft_${Date.now()}`,
          listingTitle,
          sellerId: draftListing?.sellerId || 'usr_seller',
          sellerName: payerName,
          amountUgx,
          currency: 'UGX',
          provider: 'jjuma_pay',
          accountOrPhone: payerPhone,
          status: 'pending',
          packageId: resolvedPackageId,
          packageName: resolvedPackageName,
          idempotencyKey: `idem_jjuma_${jjumaTxnId}`,
          createdAt: new Date().toISOString(),
          receiptNumber: `REC-${Date.now().toString().slice(-6)}`
        },
        transactionId: jjumaTxnId,
        reference: jjumaRef,
        amountUgx
      });
    }

    return res.status(upstreamRes.status || 502).json({
      success: false,
      error: upstreamJson?.detail || upstreamJson?.message || 'Unable to initialize Jjuma Pay API session.'
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to initialize Jjuma Pay checkout session' });
  }
}
