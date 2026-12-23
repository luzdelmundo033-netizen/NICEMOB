# NICEMOB Security Specification

## 1. Data Invariants
- Visitors browse `apps`, `appStats`, and `reviews` in read-only mode for catalog publishing.
- Publishing, editing, deleting `apps`, and moderating/deleting `reviews` requires either a verified admin email (`guevaraleonlisbeth@gmail.com`) or an atomic `publishProofs/{targetId}` write in the same batch whose `token` matches the SHA-256 digest checked in rules.
- `publishProofs` documents are strictly write-only (`allow read: if false;`) so no visitor can ever read or list the token.
- `reports` documents are only readable by the verified admin account.
- Public `appStats` increments may only advance `extraDownloads` by `+1` or `extraReviews` by `+1` with `extraRatingSum` between `+1` and `+5`.
- Every `review` must have an integer/numeric `rating` in `[1, 5]`, non-empty bounded strings, and server timestamp `request.time`.

## 2. Dirty Dozen Payloads
1. Create `apps/hacked` with no `publishProofs/hacked` doc -> PERMISSION_DENIED.
2. Create `apps/hacked` with wrong token `"00000000"` in `publishProofs/hacked` -> PERMISSION_DENIED.
3. Read `publishProofs/app-001` as any user -> PERMISSION_DENIED.
4. Create `apps/hacked` with extra shadow field `{ isVerified: true }` -> PERMISSION_DENIED.
5. Create `apps/hacked` with client-forged `createdAt` timestamp -> PERMISSION_DENIED.
6. Create `apps/invalid_id$12345` with poisoned path ID -> PERMISSION_DENIED.
7. Update `appStats/app-001` jumping `extraDownloads` by `+99999` -> PERMISSION_DENIED.
8. Create `reviews/r1` with `rating: 10` -> PERMISSION_DENIED.
9. Create `reviews/r1` with `reported: true` -> PERMISSION_DENIED.
10. Update `reviews/r1` rewriting `comment` text without publish proof -> PERMISSION_DENIED.
11. List `reports` as an unauthenticated visitor -> PERMISSION_DENIED.
12. Create `apps/hacked` with `screenshots` list exceeding 6 items -> PERMISSION_DENIED.
