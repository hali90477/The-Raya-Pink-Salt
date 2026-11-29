# THE RAYA — Firestore Security Architecture & TDD Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path defaults to `allow read, write: if false;` unless explicitly permitted.
2. **Identity & Email Verification**: All standard write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Escalation Prevention**: Admin privileges are determined strictly by server-trusted `/admins/{uid}` document existence or verified runtime admin email (`rajalihassan59@gmail.com` with `email_verified == true`). Users cannot create or mutate `/admins/{uid}` or assign themselves elevated roles.
4. **PII Isolation**: User emails and WhatsApp numbers are isolated in `/users/{userId}/private/{docId}`, strictly accessible only to `isOwner(userId)` or `isAdmin()`.
5. **Owner-Scoped Inquiries**: Authenticated buyers can create `/inquiries/{inquiryId}` only with `ownerUid == request.auth.uid`, `status == 'New'`, `createdAt == request.time`, and `updatedAt == request.time`, and can only read/list inquiries where `resource.data.ownerUid == request.auth.uid || isAdmin()`.
6. **Terminal State Locking**: Once an inquiry reaches `'Won'` or `'Lost'` (or a quotation reaches `'Accepted'` or `'Expired'`), non-admin writes are blocked.
7. **Temporal & Immutable Integrity**: `createdAt`, `ownerUid`, and `referenceCode` cannot be modified after creation (`incoming().field == existing().field`), and `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Write**: Creating `/inquiries/inq-1` without `request.auth`.
2. **Unverified Email Write**: Creating `/inquiries/inq-2` with `email_verified: false`.
3. **Admin Privilege Escalation**: Signed-in non-admin writing `/admins/{theirUid}`.
4. **Email Spoof Attack**: Token has `email: "rajalihassan59@gmail.com"` but `email_verified: false`.
5. **Identity Spoofing on Inquiry**: Buyer A creating `/inquiries/inq-3` with `ownerUid: "buyer-B-uid"`.
6. **Shadow / Ghost Field Injection**: Creating `/inquiries/inq-4` with extra key `isApproved: true`.
7. **Status Shortcutting**: Buyer creating `/inquiries/inq-5` with `status: "Won"` instead of `"New"`.
8. **Client-Forged Timestamp**: Buyer creating `/inquiries/inq-6` with backdated `createdAt` not equal to `request.time`.
9. **ID Poisoning / Resource Exhaustion**: Writing `/inquiries/` with a 2,000-character document ID or invalid characters (`../hack`).
10. **PII Cross-User Read**: Buyer A calling `get` or `list` on `/users/buyerB/private/contact` or `/inquiries` without matching `ownerUid`.
11. **Terminal State Tampering**: Non-admin attempting to update an inquiry whose existing `status` is `'Won'`.
12. **Catalog Poisoning**: Non-admin attempting to create or modify `/products/salt-1` or `/siteConfig/main`.
