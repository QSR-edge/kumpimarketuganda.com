# Kumpi Market Uganda - Paid Classifieds & Buyer Discovery Platform

Kumpi Market Uganda is a modern, mobile-first web platform connecting sellers, businesses, farmers, and entrepreneurs across Uganda directly with active buyers.

> **Important Platform Model**: This is **NOT** a traditional e-commerce store. The platform does not hold inventory, operate virtual storefronts, or process shopping cart payments between buyers and sellers. Instead, **sellers pay a publication fee to list advertisements**, and **buyers discover listings and contact sellers directly via Phone and WhatsApp** to inspect items in person and complete their own transactions with 0% middleman commission.

---

## 1. Key Features

### A. Paid Advertisement Publishing & Monetization
- **Pre-Publication Payment Requirement**: Ads require paid confirmation before public activation.
- **Configurable Promotion Packages**:
  - **Standard Ad**: UGX 5,000 for 30 days active listing.
  - **Featured Ad**: UGX 15,000 for 30 days (highlighted in carousel & top of category).
  - **Boosted Ad**: UGX 10,000 for 14 days (prioritized discovery rank).
  - **Urgent Ad**: UGX 8,000 for 14 days (urgent deals badge).
  - **Business Pro Pack**: UGX 35,000 for 45 days (verified seller showcase).
- **Ugandan Mobile Money Support**:
  - **MTN Mobile Money Uganda** (*165# push prompts).
  - **Airtel Money Uganda** (*185# USSD prompts).
  - Visa / Mastercard card payments.
  - Sandbox mode with test approvals/rejections and idempotent transaction references.
  - Official printable receipts (`RCP-2026-XXXXX`).

### B. Intelligent Search & Buyer Discovery
- Full-text search with partial keyword and synonym matching.
- Location discovery for major districts: **Kampala, Wakiso, Mukono, Jinja, Mbarara, Gulu, Lira, Masaka, Fort Portal, Entebbe, Arua, Mbale**, etc.
- Multi-attribute filtering: Category, condition (Brand New, Used - Like New, Good, Fair), and price range in UGX.
- Sorting by Relevance & Promoted, Newest, Price Low-to-High, Price High-to-Low, and Most Viewed.
- Saved Searches with automated alert notifications.
- Zero-result search tracking to identify unfulfilled buyer demand.

### C. Buyer Intent & "Wanted" Requests
- Buyers post specific requests (e.g., *"Looking for 50 bags of maize in Lira"* or *"Need used laptop under UGX 800,000 in Kampala"*).
- Distinguishable from seller advertisements, allowing verified sellers to contact buyers directly.

### D. Direct Communication & Trust
- Click-to-call phone reveal.
- Direct WhatsApp deep-link (`https://wa.me/...`) with pre-filled listing inquiries.
- Private on-platform messaging thread associated with specific advertisements.
- Verified seller badges with shop/business profiles.
- Community reporting system for fraudulent, prohibited, or misleading listings.

### E. Seller & Admin Dashboards
- **Seller Dashboard**: Real-time listing performance (impressions, views, phone clicks, WhatsApp clicks, inquiry counts), ad lifecycle management (pause, resume, mark sold, renew), and downloadable tax-compliant receipts.
- **Admin Dashboard**: System KPIs (revenue in UGX, active ads, paid ads, reports queue), moderation queue (approve/reject with reason), dynamic pricing & duration editor, category manager, and audit logs.

---

## 2. Technology Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS, and Lucide Icons.
- **Authentication**: Firebase Authentication with Google Sign-In.
- **Database**: Cloudflare D1 for marketplace and account data.
- **File Storage**: Cloudflare R2 for listing images and private account files.
- **Backend**: Cloudflare Workers for marketplace APIs, account services, and payment processing.
- **Hosting**: Cloudflare Pages.
- **Payments**: JjumaPay for supported mobile money and card payment methods.
- **Android**: Existing native Android application is maintained alongside the web app.

The marketplace is a classifieds platform: buyers contact sellers directly, and Kumpi Market Uganda does not take commission on buyer-seller transactions. Firebase is used for authentication; do not migrate application data to Firestore or Realtime Database.

---

## 3. Environment Variables

Create a `.env` file using `.env.example`:

```env
# Optional Port (defaults to 3000)
PORT=3000

# Application URL
APP_URL="https://your-domain.com"
```

---

## 4. Getting Started

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```
The server will start on `http://localhost:3000`.

### Production Build
```bash
npm run build
npm start
```

---

## 5. Pre-Seeded Demo Personas

Use the Persona Switcher in the top right header to test different user journeys:
1. **Public Guest**: Public browsing without registration.
2. **Sarah Namubiru (Buyer)**: Has saved searches, favorites, and wanted requests.
3. **Dennis Okello (Seller - Kampala Gadget Masters)**: Verified seller with MacBook and RAV4 listings, performance metrics, and WhatsApp leads.
4. **Joseph Mwesigwa (Seller - Western Organic Farms)**: Verified agricultural supplier with organic coffee and solar systems.
5. **Grace Kyomugisha (Admin)**: Full administrative dashboard, moderation queue, pricing editor, and payment audit logs.
