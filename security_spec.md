# Security Specification — Gains Jour Firestore Rules

## 1. Data Invariants
1. **Owner-Only Isolation**: Every document in `/users/{userId}`, `/listings/{listingId}`, `/missions/{missionId}`, and `/gains/{gainId}` belongs strictly to a single authenticated and email-verified user (`request.auth.uid` with `request.auth.token.email_verified == true`).
2. **No PII Leakage**: `/users/{userId}` contains `email` and is readable (`get`) only by the owner. `allow list` on `/users` is denied (`false`).
3. **Immutable Ownership & Timestamps**: `ownerId` (or `uid`), and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Terminal State Locking**:
   - Once a `listing` reaches `status == "vendue"`, no further updates are permitted.
   - Once a `mission` transitions from `"active"` to `"completed"` or `"skipped"`, no further updates are permitted.
5. **Bounded Payload & Strict Keys**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), field types, string max lengths, numeric ranges, and ID regex (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read/list** on `/listings` or `/gains`.
2. **Unverified email write** (`email_verified: false`) creating a user profile or listing.
3. **IDOR Get** on `/users/otherUserUid` by authenticated user `userA`.
4. **User Directory Scraping** (`list` on `/users`).
5. **Identity Spoofing** creating `/listings/l1` with `ownerId: "victimUid"`.
6. **Shadow Ghost Field Injection** creating `/users/userA` with extra field `isAdmin: true`.
7. **Timestamp Forgery** creating `/gains/g1` with client-supplied `createdAt` != `request.time`.
8. **Immutable Field Tampering** updating `/listings/l1` to change `ownerId` or `createdAt`.
9. **Terminal State Bypass** updating a `/listings/l1` whose `status == "vendue"` back to `"publiee"`.
10. **ID Poisoning** creating `/listings/invalid$id!with*bad#chars` or 1.5KB ID string.
11. **Value Poisoning / Type Mismatch** updating `/listings/l1` `suggestedPrice` to `"free"` or `-50` or `currency: "BTC"`.
12. **Unbounded Array / String Exhaustion** creating `/missions/m1` with `steps` array > 6 items or `copyMessage` > 1500 chars.
