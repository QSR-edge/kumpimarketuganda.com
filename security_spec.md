# Firebase Security Rules Specification & Verification

## 1. Data Invariants
- Each user profile `/users/{userId}` must only be writable and readable by the authenticated user whose `request.auth.uid == userId`.
- User profiles must have `id == userId` matching `request.auth.uid`.
- Users cannot escalate roles to `admin` or arbitrarily flip `isVerified`.
- String fields must adhere to maximum length limits to prevent Denial of Wallet.
- No blanket reads across all users to preserve PII (phone, email, WhatsApp).
- User account emails and authenticated writes must strictly use `@gmail.com` email addresses matching the caller's Firebase token email.
- `/user_enforcement/{userId}` can only be created or have `accountStatus`, `canAppeal`, `canPostAds`, `canMessage`, `canPostWanted`, `canContactSellers`, or `appealDecisionNote` modified by `isAdmin()`.
- Account owners may read their own `/user_enforcement/{userId}` document and submit an appeal update ONLY when `existing().canAppeal == true`, `existing().appealStatus != 'pending'`, and `affectedKeys()` is strictly limited to `['appealStatus', 'appealMessage', 'updatedAt']` with `updatedAt == request.time`.

## 2. The Dirty Dozen Payloads
1. **Unauthenticated Read**: Attempt to read `/users/user123` or `/user_enforcement/user123` with `auth == null`. Expected: DENY.
2. **Unauthenticated Write**: Attempt to write `/users/user123` or `/user_enforcement/user123` with `auth == null`. Expected: DENY.
3. **Cross-User Profile Hijack**: User A (`auth.uid == userA`) attempts to write to `/users/userB` or `/user_enforcement/userB`. Expected: DENY.
4. **Cross-User Profile Read**: User A (`auth.uid == userA`) attempts to read `/users/userB` or `/user_enforcement/userB`. Expected: DENY.
5. **Collection-Wide Scrape**: Authenticated user attempts `list` on `/users` or `/user_enforcement` collection without admin verification. Expected: DENY.
6. **Mismatched ID Payload**: User creates `/users/userA` with `{ id: "userB" }` or admin writes `/user_enforcement/userA` with `{ userId: "userB" }`. Expected: DENY.
7. **Privilege Escalation on Create**: User creates `/users/userA` with `{ role: "admin" }`, or creates `/user_enforcement/userA` as non-admin. Expected: DENY.
8. **Self-Unban / Self-Approve Appeal**: Banned user updates `/user_enforcement/userA` with `{ accountStatus: "active" }`, `{ canPostAds: true }`, or `{ appealStatus: "approved" }`. Expected: DENY.
9. **Non-Appealable Appeal Bypass**: Banned user with `canAppeal: false` attempts to update `/user_enforcement/userA` with `{ appealStatus: "pending" }`. Expected: DENY.
10. **Ghost Field Poisoning**: Inserting unexpected schema properties (shadow fields) or spoofing client timestamps on `updatedAt`. Expected: DENY.
11. **Oversized String Payload**: Inserting 500KB string into name or `appealMessage` field. Expected: DENY.
12. **Immutable ID / Non-Gmail Email Rejection**: User attempts to update `id` or `email` after creation, or create/update using a non-`@gmail.com` address (e.g. `user@yahoo.com` or `user@gmail.com.evil.com`). Expected: DENY.

