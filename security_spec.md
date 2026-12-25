# Security Specification — Prakash Chauhan Portfolio

## 1. Data Invariants
1. **Verified Owner Identity**: Only an authenticated Google user whose `request.auth.token.email_verified == true` and whose email is `cp4472304@gmail.com` (or whose UID exists in `/admins/{uid}`) can create, update, or delete `/portfolios/{portfolioId}`, `/portfolios/{portfolioId}/projects/{projectId}`, or `/portfolios/{portfolioId}/certificates/{certId}`.
2. **Public Showcase Read, Zero Public Write**: Unauthenticated visitors and non-owner signed-in users may read `/portfolios/main`, its `projects` subcollection, and its `certificates` subcollection, but every write attempt without verified owner credentials MUST be rejected with `PERMISSION_DENIED`.
3. **Owner UID Integrity & Immutability**: Every portfolio, project, and certificate document MUST record `ownerUid == request.auth.uid` on creation, and `ownerUid` MUST remain immutable (`incoming().ownerUid == existing().ownerUid`) on update.
4. **Master Gate Relational Sync**: Every write to `/portfolios/{portfolioId}/projects/{projectId}` or `/portfolios/{portfolioId}/certificates/{certId}` MUST verify via `getAfter()`/`get()` that the parent `/portfolios/{portfolioId}` document exists and belongs to the same verified owner.
5. **Strict Schema & No Ghost Fields**: Every document write MUST satisfy `keys().hasAll(...)` and `keys().hasOnly(...)` and pass explicit type, length, and array-bound checks on both `create` and `update`.
6. **Temporal Integrity**: `updatedAt` (on portfolio, project, and certificate docs) and `createdAt` (on inquiries) MUST strictly equal `request.time` (server timestamp).
7. **PII Isolation on Visitor Inquiries**: `/inquiries/{inquiryId}` accepts validated `create` operations from visitors (contact form & AI assistant), forbids `update`, and restricts `get`, `list`, and `delete` strictly to the verified owner (`isOwner()`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Anonymous Portfolio Hijack**: Unauthenticated `update` on `/portfolios/main` attempting to change `headline` or `email`. -> Expected: `PERMISSION_DENIED`.
2. **Non-Owner Signed-In Edit**: Authenticated visitor (`attacker@gmail.com`, `email_verified: true`) attempting to `set`/`update` `/portfolios/main`. -> Expected: `PERMISSION_DENIED`.
3. **Email Spoofing Without Verification**: Authenticated user claiming `cp4472304@gmail.com` with `email_verified: false` attempting to write `/portfolios/main`. -> Expected: `PERMISSION_DENIED`.
4. **Unauthorized Subcollection Project Injection**: Non-owner attempting to `create` `/portfolios/main/projects/p-evil`. -> Expected: `PERMISSION_DENIED`.
5. **Unauthorized Certificate Deletion**: Non-owner attempting to `delete` `/portfolios/main/certificates/cert-1`. -> Expected: `PERMISSION_DENIED`.
6. **Public Inquiry Inbox Scraping (PII Leak)**: Unauthenticated user or non-owner signed-in user attempting `get` or `list` on `/inquiries`. -> Expected: `PERMISSION_DENIED`.
7. **Ghost / Shadow Field Injection**: Owner (or user) sending `{ ..., isAdmin: true }` or `{ ..., role: 'superadmin' }` in `/portfolios/main` or `/inquiries/{id}`. -> Expected: `PERMISSION_DENIED`.
8. **Owner UID Spoofing**: Signed-in user creating `/portfolios/main` with `ownerUid: "someone-else-uid"`. -> Expected: `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: Owner creating a project or visitor creating an inquiry with a manual `Date` instead of `serverTimestamp()` (`request.time`). -> Expected: `PERMISSION_DENIED`.
10. **Oversized String / Resource Exhaustion**: Sending a 1,500-character document ID or a 500,000-character `headline` or `message`. -> Expected: `PERMISSION_DENIED`.
11. **Inquiry Tampering After Submission**: Any user (even owner or visitor) attempting to `update` an existing `/inquiries/{id}` document. -> Expected: `PERMISSION_DENIED`.
12. **Malformed / Empty Inquiry Bypass**: Visitor creating `/inquiries/bad-1` with invalid email format (`not-an-email`), empty `message`, or invalid `source: "spoofed"`. -> Expected: `PERMISSION_DENIED`.
