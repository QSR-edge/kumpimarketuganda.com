# Firebase Security Rules Specification & Verification

## 1. Data Invariants
- Each user profile `/users/{userId}` must only be writable and readable by the authenticated user whose `request.auth.uid == userId`.
- User profiles must have `id == userId` matching `request.auth.uid`.
- Users cannot escalate roles to `admin` or arbitrarily flip `isVerified`.
- String fields must adhere to maximum length limits to prevent Denial of Wallet.
- No blanket reads across all users to preserve PII (phone, email, WhatsApp).
- User account emails and authenticated writes must strictly use `@gmail.com` email addresses matching the caller's Firebase token email.

## 2. The Dirty Dozen Payloads
1. **Unauthenticated Read**: Attempt to read `/users/user123` with `auth == null`. Expected: DENY.
2. **Unauthenticated Write**: Attempt to write `/users/user123` with `auth == null`. Expected: DENY.
3. **Cross-User Profile Hijack**: User A (`auth.uid == userA`) attempts to write to `/users/userB`. Expected: DENY.
4. **Cross-User Profile Read**: User A (`auth.uid == userA`) attempts to read `/users/userB`. Expected: DENY.
5. **Collection-Wide Scrape**: Authenticated user attempts `list` on `/users` collection without filtering by their own UID. Expected: DENY.
6. **Mismatched ID Payload**: User creates `/users/userA` with `{ id: "userB" }`. Expected: DENY.
7. **Privilege Escalation on Create**: User creates `/users/userA` with `{ role: "admin" }`. Expected: DENY.
8. **Privilege Escalation on Verification**: User updates `/users/userA` flipping `{ isVerified: true }`. Expected: DENY.
9. **Junk ID Injection**: Creating doc with ID exceeding 128 characters or containing illegal characters. Expected: DENY.
10. **Ghost Field Poisoning**: Inserting unexpected schema properties (shadow fields). Expected: DENY.
11. **Oversized String Payload**: Inserting 500KB string into name field. Expected: DENY.
12. **Immutable ID / Non-Gmail Email Rejection**: User attempts to update `id` or `email` after creation, or create/update using a non-`@gmail.com` address (e.g. `user@yahoo.com` or `user@gmail.com.evil.com`). Expected: DENY.
