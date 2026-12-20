type PagesContext = {
  request: Request;
  next: () => Promise<Response>;
};

const escapeMeta = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const pages: Record<string, { title: string; description: string }> = {
  '/information-centre': { title: 'Kumpi Market Uganda Information Centre | Help, Safety & Support', description: 'Official Kumpi Market Uganda help centre. Learn how the marketplace works, buy and sell safely, understand payments, accounts, business verification and support.' },
  '/information-centre/about': { title: 'About Kumpi Market Uganda | Information Centre', description: 'Learn what Kumpi Market Uganda is, how it connects buyers and sellers, and what the marketplace does and does not promise.' },
  '/information-centre/how-it-works': { title: 'How Kumpi Market Works | Information Centre', description: 'Understand how to browse listings, contact advertisers, publish advertisements and arrange transactions directly on Kumpi Market Uganda.' },
  '/information-centre/accounts': { title: 'Accounts and Registration | Kumpi Market Uganda', description: 'Information about Regular and Business Accounts, sign-in, account recovery and keeping your Kumpi Market account secure.' },
  '/information-centre/buying': { title: 'Buying Safely | Kumpi Market Uganda', description: 'Practical safety checks for buyers using Kumpi Market Uganda, including checking listings, avoiding scams and agreeing transaction details.' },
  '/information-centre/selling': { title: 'Selling and Managing Listings | Kumpi Market Uganda', description: 'Guidance for creating accurate advertisements, managing listings and following Kumpi Market Uganda Community Guidelines.' },
  '/information-centre/packages': { title: 'Listing Packages and Payments | Kumpi Market Uganda', description: 'Learn where to check current listing package terms and how MTN Mobile Money and Airtel Money payments work on Kumpi Market.' },
  '/information-centre/business-verification': { title: 'Business Account Verification | Kumpi Market Uganda', description: 'How Kumpi Market Uganda reviews Business Accounts and what its Verified Business Badge means—and does not guarantee.' },
  '/information-centre/delivery': { title: 'Delivery and Collection | Kumpi Market Uganda', description: 'Understand that buyers and sellers arrange delivery or collection, method, cost and timing directly on Kumpi Market.' },
  '/information-centre/safety': { title: 'Safety, Scams and Reporting | Kumpi Market Uganda', description: 'Recognise suspicious marketplace activity, protect passwords and mobile-money PINs, and report listings or accounts inside Kumpi Market.' },
  '/information-centre/guidelines': { title: 'Community Guidelines | Kumpi Market Uganda', description: 'Read the standards that apply to advertisements and user activity on Kumpi Market Uganda.' },
  '/information-centre/appeals': { title: 'Listing Removals, Suspensions and Appeals | Kumpi Market Uganda', description: 'Understand listing removals and account suspensions and how to submit an account appeal or request review of a removed listing.' },
  '/information-centre/ambassador': { title: 'Ambassador Programme | Kumpi Market Uganda', description: 'Learn how the Kumpi Market Uganda Ambassador Programme rewards qualifying direct referrals and how wallet withdrawals are handled.' },
  '/information-centre/privacy': { title: 'Privacy and Account Requests | Kumpi Market Uganda', description: 'How to contact Kumpi Market Uganda about privacy concerns, personal information and account requests.' },
  '/information-centre/contact': { title: 'Contact Kumpi Market Uganda Support', description: 'Official Kumpi Market Uganda support email, phone and WhatsApp contacts, with estimated response times.' },
  '/information-centre/article/about-kumpi-market-uganda': { title: 'About Kumpi Market Uganda | Official Information', description: 'What Kumpi Market Uganda is, what it helps buyers and sellers do, and what the marketplace does not claim or guarantee.' },
  '/information-centre/article/how-kumpi-works': { title: 'How Kumpi Market Works | Buyer and Seller Guide', description: 'A clear guide to browsing listings, contacting advertisers, publishing advertisements and arranging direct transactions.' },
  '/information-centre/article/accounts-and-registration': { title: 'Accounts and Registration | Kumpi Market Uganda', description: 'Understand Regular and Business Accounts, sign-in, account recovery and essential account security.' },
  '/information-centre/article/buying-safely': { title: 'Buying Safely on Kumpi | Buyer Safety Guide', description: 'Check offers, protect your money and personal information, and agree transaction details before buying.' },
  '/information-centre/article/selling-and-managing-listings': { title: 'Selling and Managing Listings | Seller Guide', description: 'Create accurate advertisements, manage listings and understand listing package conditions and Community Guidelines.' },
  '/information-centre/article/listing-packages-and-payments': { title: 'Listing Packages and Payments | Kumpi Market', description: 'Check current package details in the platform and learn about MTN Mobile Money and Airtel Money payments.' },
  '/information-centre/article/business-account-verification': { title: 'Business Account Verification | Kumpi Market', description: 'How Kumpi verifies Business Accounts and what the Verified Business Badge represents.' },
  '/information-centre/article/delivery-and-collection': { title: 'Delivery and Collection | Kumpi Market Uganda', description: 'Who arranges delivery, collection, delivery costs and timing when buyers and sellers connect on Kumpi.' },
  '/information-centre/article/safety-scams-and-reporting': { title: 'Safety, Scams and Reporting | Kumpi Market', description: 'Spot common scam warning signs, protect account credentials and report suspicious marketplace activity.' },
  '/information-centre/article/community-guidelines': { title: 'Community Guidelines | Kumpi Market Uganda', description: 'Understand the rules for listings and activity on Kumpi Market Uganda.' },
  '/information-centre/article/listing-removals-suspensions-and-appeals': { title: 'Listing Removals and Account Appeals | Kumpi Market', description: 'Learn why listings or accounts may be restricted and how to use Kumpi’s appeal and review processes.' },
  '/information-centre/article/ambassador-programme': { title: 'Ambassador Programme | Kumpi Market Uganda', description: 'How the one-level direct referral commission arrangement and ambassador wallet work.' },
  '/information-centre/article/privacy-and-account-requests': { title: 'Privacy and Account Requests | Kumpi Market', description: 'How to submit privacy, personal information and account requests to Kumpi Market Uganda.' },
  '/information-centre/article/contact-support': { title: 'Contact Support | Kumpi Market Uganda', description: 'Official support email, phone and WhatsApp details and realistic response-time estimates.' }
};

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const request = context.request;
  const url = new URL(request.url);
  // The static .html target is the terminal asset for the 200 rewrites in public/_redirects.
  // Return it directly before calling next() again to avoid a rewrite loop.
  if (url.pathname.endsWith('.html')) return context.next();

  const response = await context.next();
  if ((request.method !== 'GET' && request.method !== 'HEAD') || !response.ok ||
      !(response.headers.get('content-type') || '').includes('text/html')) {
    return response;
  }

  const pathname = url.pathname.replace(/\/+$/, '') || '/information-centre';
  const page = pages[pathname] || pages['/information-centre'];
  const canonical = 'https://www.kumpimarketuganda.com' + pathname;
  const html = await response.text();
  let updated = html;
  const replacements: Array<[RegExp, string]> = [
    [/<title>[\s\S]*?<\/title>/i, '<title>' + escapeMeta(page.title) + '</title>'],
    [/<meta\s+name=["']description["'][^>]*>/i, '<meta name="description" content="' + escapeMeta(page.description) + '" />'],
    [/<link\s+rel=["']canonical["'][^>]*>/i, '<link rel="canonical" href="' + escapeMeta(canonical) + '" />'],
    [/<meta\s+property=["']og:title["'][^>]*>/i, '<meta property="og:title" content="' + escapeMeta(page.title) + '" />'],
    [/<meta\s+property=["']og:description["'][^>]*>/i, '<meta property="og:description" content="' + escapeMeta(page.description) + '" />'],
    [/<meta\s+property=["']og:url["'][^>]*>/i, '<meta property="og:url" content="' + escapeMeta(canonical) + '" />'],
    [/<meta\s+name=["']twitter:title["'][^>]*>/i, '<meta name="twitter:title" content="' + escapeMeta(page.title) + '" />'],
    [/<meta\s+name=["']twitter:description["'][^>]*>/i, '<meta name="twitter:description" content="' + escapeMeta(page.description) + '" />'],
    [/<meta\s+name=["']twitter:url["'][^>]*>/i, '<meta name="twitter:url" content="' + escapeMeta(canonical) + '" />']
  ];

  for (const [pattern, replacement] of replacements) {
    if (pattern.test(updated)) updated = updated.replace(pattern, replacement);
    else updated = updated.replace('</head>', replacement + '</head>');
  }

  const headers = new Headers(response.headers);
  headers.delete('Content-Length');
  headers.delete('Content-Encoding');
  headers.delete('ETag');
  headers.set('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
  return new Response(request.method === 'HEAD' ? null : updated, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
};
