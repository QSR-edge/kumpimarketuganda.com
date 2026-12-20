# Kumpi Market Uganda — Information Centre Implementation Brief

Status: approved direction and content brief for a review build. This is internal documentation, not a published customer-facing policy. Do not deploy until the owner explicitly approves.

## Product and brand facts

- Brand: Kumpi Market Uganda.
- Website: https://www.kumpimarketuganda.com/
- Slogan: “Buy & Sell. Connect. Grow.”
- Kumpi is an online classified marketplace connecting buyers and sellers in Uganda.
- The project started in 2026 and the public launch year is 2026.
- Do not publish founder identity, physical office address, URSB registration status, pending/planned registration, registration numbers, or unsupported legal-identity claims.
- Current account types are Regular Account and Business Account. Do not advertise a Company account until it exists.

## Confirmed content and operational rules

### Business accounts
- Kumpi Market Uganda performs Business Account verification.
- Supporting business registration documents may be requested where applicable or necessary.
- Only businesses that pass Kumpi's verification may display the Verified Business Badge.
- Never imply every business or seller is verified.

### Packages and payments
- Refer to listing packages generally. Do not publish individual package names.
- Do not publish fixed prices, durations, limits or package benefits as static promises; direct users to the current package details shown inside the platform.
- Current payment methods to mention, where relevant: MTN Mobile Money and Airtel Money.
- Do not mention card payments.
- Do not include refund policy or refund promises in the Information Centre.

### Customer support
- Official support email: support@kumpimarketuganda.com
- Official support phone: +256 794364548
- The same phone number is available on WhatsApp.
- Support is available 24 hours a day.
- Customer response time may range from 24 hours to 3–4 business days. State this as an estimate, not a guarantee.
- Do not apply this response-time estimate to in-platform reports.

### Reporting, moderation and appeals
- Kumpi already has an inbuilt reporting feature. Direct users to report suspicious listings and accounts there immediately.
- Do not state a fixed report-review or resolution timeframe.
- Do not advertise or add a user-blocking feature. The owner deliberately does not want users to be able to block transaction counterparts after trust/payment interactions.
- Kumpi may remove listings that do not meet its guidelines, even when the advertiser has purchased a listing slot. Package purchase does not override platform rules.
- Compliant listings may remain visible according to the applicable package conditions.
- Kumpi notifies users when a listing is removed and communicates the reason.
- Kumpi notifies users when an account is suspended and communicates the reason.
- Suspended users can appeal directly using the existing inbuilt account appeal feature; they do not need to contact support to initiate an appeal.
- An appeal should explain why the user believes the action was incorrect and include relevant account/listing information. Never ask for passwords, wallet PINs or verification codes.
- Users may request a review of a removed listing through customer support.
- The Community Guidelines already have a dedicated public page.
- During registration, users accept the Terms and Conditions, which cover the platform rules. Do not claim a separate mandatory Community Guidelines acceptance is required before each listing.

### Account and privacy requests
- Users may request account deletion through any available in-platform option or by contacting customer support.
- Do not invent a data deletion timeline or retention promise.

### Ambassador Programme
- The programme is active.
- Commission is a fixed percentage configured by Kumpi.
- It is a one-level, lifetime direct-referral arrangement: an ambassador earns the configured commission on qualifying package purchases by a person they directly referred. They do not earn from people referred by that person.
- Explain wallet balance and withdrawal requests without promising instant or unconditional withdrawal.
- Do not invent eligibility, thresholds, approval timing, charges or payout guarantees; point to current in-app terms/settings where applicable.

### Delivery and transactions
- Kumpi does not currently operate, assign or guarantee delivery riders/couriers.
- Buyers and sellers arrange collection or delivery directly, including method, cost and timing.
- Kumpi is a marketplace, not automatically the seller, buyer, delivery provider or guarantor of goods or services.

### Social media
- Facebook: https://www.facebook.com/profile.php?id=61595707753277
- X: https://x.com/KMUgandacom
- Do not invent Instagram, TikTok or other social links.

## Information Centre experience requirements

- Main public route: /information-centre
- Dedicated, permanent, shareable URLs for each category and article.
- Public access without sign-in.
- English, Luganda and Kiswahili available together.
- English is the primary/default language. Respect a visitor's saved language preference, automatically use it on return, and allow switching at any time.
- Translations should cover all published article, FAQ, navigation and support text. Have Luganda and Kiswahili reviewed by competent speakers before treating legal/safety translations as authoritative.
- Responsive on phones, tablets and desktop.
- Search across articles and FAQs.
- Browse by categories.
- FAQ section required and public.
- Popular questions may appear as a simple compact list, never large intrusive blocks, pop-ups or overlays.
- Anonymous article/FAQ feedback: helpful/not helpful, plus optional written comment. No sign-in required. Do not claim feedback is saved until a secure backend endpoint and retention approach are implemented and tested.
- Do not display article last-updated dates.
- Prominent support contacts: email, telephone and WhatsApp.
- Article share actions: WhatsApp, Facebook, native share where supported, and copy link.
- Add images/illustrations only where they explain real current platform workflows. Do not fabricate screenshots or show features that do not exist.
- Short instructional videos only where they genuinely help; never autoplay or block content.
- Keep the interface lightweight. No blocking overlay, forced sign-in, full-screen interstitial or additional loading screen.

## Proposed category and article structure

1. About Kumpi Market Uganda
2. How Kumpi Works
3. Accounts and Registration
   - Regular Account vs Business Account
   - Create an account and sign in
   - Account access and recovery
4. Buying on Kumpi
   - Contacting advertisers
   - Buyer safety and scam prevention
5. Selling on Kumpi
   - Create, edit, renew and delete listings
   - Accurate listings and seller responsibilities
6. Listing Packages and Payments
   - Packages explained generally; live details shown in the app
   - MTN Mobile Money and Airtel Money
   - Package expiry and listing visibility only as described by current platform settings
7. Business Verification
   - Kumpi verification process
   - Supporting documents where applicable or necessary
   - Verified Business Badge eligibility
8. Delivery and Collection
9. Safety, Scams and Reporting
   - Inbuilt reporting feature
   - Report suspicious listings/accounts immediately
   - Never share PINs, passwords or verification codes
10. Community Guidelines and Prohibited Items
    - Link to the existing Community Guidelines page
11. Account Suspensions, Listing Removals and Appeals
12. Ambassador Programme
13. Privacy and Account/Data Requests
14. Contact Support
15. Frequently Asked Questions

## FAQ and trust content principles

- Explain the marketplace model clearly: buyers and sellers contact each other directly.
- Explain that Kumpi may remove a listing that violates its guidelines even if a package was purchased.
- Explain that account suspensions and listing removals are communicated to the affected user with reasons.
- Explain the inbuilt appeal route for suspended accounts and the support review route for removed listings.
- Encourage immediate inbuilt reports for suspected scams.
- Do not promise that all sellers are verified, transactions are guaranteed, delivery is provided, refunds are available, reports are resolved within a specific period, or support replies within a guaranteed time.
- Support availability is 24 hours; response estimates are 24 hours to 3–4 business days.
- Avoid publishing individual package names, fixed prices, durations or refund policies.

## Technical implementation constraints

- Preserve React + Vite, Firebase Authentication, Cloudflare Pages, Cloudflare Workers, D1 and R2.
- Do not migrate hosting, auth, database or storage.
- Preserve existing Cloudflare bindings and existing marketplace/account workflows.
- Keep private dashboards, inbox, posting and admin paths out of search indexing.
- Public article routes need unique titles/descriptions, canonical URLs, crawlable visible content and sitemap entries.
- Sitemap index should reference a dedicated Information Centre sitemap or category/article sitemaps. Validate XML and HTTP status for every URL.
- Feedback must be anonymous but abuse-resistant. Do not place private credentials or sensitive account data in feedback payloads. Add server-side validation, rate limiting and safe retention before enabling submission.
- Do not use localStorage as the only feedback persistence mechanism or display a false “submitted” success state.
- Keep existing inbuilt reporting and account appeal features; link to/explain them rather than duplicating or replacing their flows.
- Run TypeScript/lint and production build, then inspect route and sitemap output.
- No deployment until explicit owner approval.

## Owner review items — only decisions that cannot safely be guessed

1. Final Luganda and Kiswahili translations, ideally checked by fluent speakers.
2. Whether anonymous feedback should be retained in D1 and what retention period applies; implement only after confirming a secure storage path and abuse controls.
3. Any legal wording or prohibited-item category that requires review by a qualified Ugandan legal professional.
4. Final production build/deployment approval.

## Repository inspection notes

- Existing public routes include /community-guidelines, /privacy-policy, /terms, /marketplace, /wanted, /register and /sign-in.
- Existing child sitemaps are in public/sitemaps and are indexed by public/sitemap.xml.
- Existing footer has support contact, social links, policy links and How It Works/package entry points.
- Existing app has CommunityGuidelinesView, PublicLegalPage, ContactSupportModal, AmbassadorDashboard and inbuilt report/appeal components.
- Current support email/phone and official Facebook/X links were verified in repository source.
- This brief is internal and is not customer-facing legal text.
