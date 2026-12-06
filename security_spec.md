# Portfolio Security Rules Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Draft Privacy Invariant**: `/portfolio/draft` and `/portfolio_media/draft_portrait` may only be read or written by the verified owner account (`request.auth != null`, `request.auth.token.email_verified == true`, owner email or trusted `/admins/{uid}` document).
2. **Public Read Scope**: Anonymous visitors may only `get` `/portfolio/published`, `/portfolio_media/published_portrait`, and `/test/connection`. Collection `list` queries are disabled across all collections.
3. **Owner Identity & Anti-Escalation**: Only the bootstrapped owner email (`mohanrathod7486@gmail.com`) with `email_verified == true` may create or update `/admins/{uid}` matching `request.auth.uid`.
4. **Schema & Payload Bounds**: Every write validates exact key sets (`hasAll` + `hasOnly`), field types, string max lengths, bounded array lengths (projects <= 16, timeline <= 12, skills <= 12, metrics <= 4), safe URL/data-image schemes, immutable `ownerId` and `createdAt`, and server `request.time` timestamps.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Draft Read**: `get('/portfolio/draft')` as anonymous user -> DENIED.
2. **Non-Owner Signed-In Draft Read**: `get('/portfolio/draft')` as `other@gmail.com` -> DENIED.
3. **Unverified Email Admin Spoof**: `get('/portfolio/draft')` with `email: 'mohanrathod7486@gmail.com'` and `email_verified: false` -> DENIED.
4. **Admin Self-Escalation**: Non-owner writes `/admins/<attackerUid>` -> DENIED.
5. **Unauthenticated Publish Overwrite**: Anonymous user sets `/portfolio/published` -> DENIED.
6. **Shadow Ghost Field Injection**: Owner adds `{ isVerifiedAdmin: true }` alongside valid portfolio fields -> DENIED by `hasOnly(...)`.
7. **Collection Scraping List Query**: Visitor runs `list` on `/portfolio` or `/portfolio_media` -> DENIED (`allow list: if false`).
8. **ID Poisoning**: Read or write `/portfolio/<200-char-junk-id>` -> DENIED by `isValidId()` and strict docId allowlist.
9. **XSS / `javascript:` URL Injection**: Owner payload sets `contact.githubUrl = "javascript:alert(1)"` or `photoUrl = "javascript:..."` -> DENIED by URL regex guard.
10. **Denial-of-Wallet Oversized String**: Owner or attacker sends 300KB `profile.tagline` or 50 projects -> DENIED by `.size()` bounds.
11. **OwnerId Immutability Bypass**: Update payload changes `ownerId` from creator UID -> DENIED.
12. **Timestamp Spoofing**: Update sets `updatedAt` to a client-forged past timestamp instead of `request.time`, or alters `createdAt` -> DENIED.
