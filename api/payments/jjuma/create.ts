const JJUMA_API_BASE = 'https://api.jjuma.com';
const JJUMA_SECRET_KEY =
  process.env.JJUMA_SECRET_KEY ||
  'bp_live_sec_23203d0262738c547833cd832f1f23f6d54bb4d39b47c15a';

function appendPrefillParams(
  rawUrl: string,
  info: { name?: string; email?: string; phone?: string; amount?: number }
): string {
  try {
    const parsed = new URL(rawUrl);
    const isDynamicTxn = /\/pay\/TXN-/i.test(parsed.pathname);
    const cleanName = (info.name || '').trim();
    const cleanEmail = (info.email || '').trim();
    const cleanPhone = (info.phone || '').trim();

    if (cleanName && !parsed.searchParams.get('sender_name')) {
      parsed.searchParams.set('sender_name', cleanName);
      parsed.searchParams.set('customer_name', cleanName);
    }
    if (cleanEmail && !parsed.searchParams.get('sender_email')) {
      parsed.searchParams.set('sender_email', cleanEmail);
      parsed.searchParams.set('customer_email', cleanEmail);
    }
    if (cleanPhone && !parsed.searchParams.get('sender_phone')) {
      parsed.searchParams.set('sender_phone', cleanPhone);
      parsed.searchParams.set('customer_phone', cleanPhone);
    }
    if (!isDynamicTxn && info.amount && info.amount > 0 && !parsed.searchParams.get('amount')) {
      parsed.searchParams.set('amount', String(info.amount));
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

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

    const fallbackSlug = isRenewal ? 'kumpimarketugandarenewal' : 'kumpimarketuganda';
    const fallbackHostedUrl = `https://pay.jjuma.com/pay/${fallbackSlug}`;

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
    const payerPhone =
      String(customerPhone || draftListing?.sellerPhone || '').trim() || '+256700000000';
    const rawEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
    const payerEmail =
      rawEmail && !rawEmail.includes('guest@')
        ? rawEmail
        : `seller_${payerPhone.replace(/[^0-9]/g, '') || Date.now()}@kumpimarketuganda.com`;

    const reference = `JJPAY-${isRenewal ? 'REN' : 'POST'}-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const prefilledHostedUrl = appendPrefillParams(fallbackHostedUrl, {
      name: payerName,
      email: payerEmail,
      phone: payerPhone,
      amount: amountUgx
    });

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

    if (upstreamRes.ok) {
      const result: any = await upstreamRes.json();
      const jjumaData = result?.data || result;
      const rawPaymentUrl = jjumaData?.payment_url || jjumaData?.checkout_url || fallbackHostedUrl;
      const paymentUrl = appendPrefillParams(rawPaymentUrl, {
        name: payerName,
        email: payerEmail,
        phone: payerPhone,
        amount: amountUgx
      });
      const jjumaTxnId = jjumaData?.transaction_id || reference;
      const jjumaRef = jjumaData?.reference || reference;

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
        paymentUrl,
        transactionId: jjumaTxnId,
        reference: jjumaRef,
        fallbackUrl: prefilledHostedUrl,
        amountUgx
      });
    }

    return res.status(201).json({
      success: true,
      transaction: {
        id: reference,
        reference,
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
        idempotencyKey: `idem_jjuma_${reference}`,
        createdAt: new Date().toISOString(),
        receiptNumber: `REC-${Date.now().toString().slice(-6)}`
      },
      paymentUrl: prefilledHostedUrl,
      transactionId: reference,
      reference,
      fallbackUrl: prefilledHostedUrl,
      amountUgx,
      isHostedFallback: true
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to initialize Jjuma Pay checkout session' });
  }
}
