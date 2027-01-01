# QE-001 – Firestore Security Rules Emulator Audit

## Objective
Validate the existing [`firestore.rules`](../../firestore.rules) **AS-IS** against a real local Firebase Auth Emulator and Firestore Emulator before proposing any Security Rule changes.

## Environment & Reproduction
- **Branch:** `qe/qe-001-firestore-rules-tests` (base: `feature/grapesjs-puck-page-builder` at `ccb5ef559a6a84db487c79254b7b0f2032d08690`)
- **Project ID:** Fixed synthetic `demo-depai-qe-001` across Firebase CLI, Client SDK, and Admin SDK (never loads `firebase-applet-config.json` or production credentials)
- **Rules modified:** **No** (`firestore.rules` untouched)
- **New npm dependencies added:** **None** (uses existing `firebase`, `firebase-admin`, and `firebase-tools@14` emulator)
- **CI workflow:** [`.github/workflows/qe-firestore-rules.yml`](../../.github/workflows/qe-firestore-rules.yml)
- **Config:** [`firebase.rules-emulator.json`](../../firebase.rules-emulator.json)
- **Test runner:** [`scripts/run-qe-001-firestore-rules.mjs`](../../scripts/run-qe-001-firestore-rules.mjs) (terminates detached emulator process group cleanly on exit/failure/signal; verified ports `9099` and `8080` closed)
- **Machine-readable evidence:** [`docs/qe/evidence/qe-001-firestore-rules-report.json`](evidence/qe-001-firestore-rules-report.json)

```bash
node scripts/run-qe-001-firestore-rules.mjs
```

## Summary Results
- **Total real emulator assertions:** **53**
- **Passed:** **53**
- **Failed:** **0**
- **Actual security rule bugs confirmed:** **0**

| Collection / Scope | Assertions | Result | Key Controls Verified |
|---|---:|---|---|
| `users/{userId}` | 21 | 21/21 PASS | Owner-only read/write, zero initial `xp`/`quizScore`/`completedLabs`, immutable scoring fields & `uid` on update, strict `hasOnly`, `photoURL` scheme check, strict ISO-8601 `updatedAt`, cross-user denial, email mismatch observations on create (`USR-19`) and update (`USR-19B`) |
| `contact_inquiries/{inquiryId}` | 10 | 10/10 PASS | Unauth create denied, forged `ownerId` denied, non-`OPEN` status denied, invalid email denied, owner-only read, client update/delete denied |
| `partner_requests/{requestId}` | 10 | 10/10 PASS | Unauth & unverified-email denied, forged `email` denied, invalid `nodeId` denied, non-`PENDING` status denied, owner-only read, client update/delete denied |
| Server-only & unmatched (`_api_rate_limits`, `page_builder_pages`, `published_pages`, `unmatched_collection`) | 12 | 12/12 PASS | Default-deny blocks unauthenticated AND `admin: true` client SDK reads/writes |

## Findings Classification (No Rule Changes Applied Yet)

| ID | Classification | Collection | Observed Behavior | Evidence | Recommendation |
|---|---|---|---|---|---|
| OBS-01 | **Hardening proposal** | `users` | Authenticated owner can create/update `users/{userId}` with an `email` field different from `request.auth.token.email`. | `USR-19` (`ALLOW`), `USR-19B` (`ALLOW`) | Decide whether to enforce `request.resource.data.email == request.auth.token.email` (or empty) in a follow-up rule PR. Confirm behavior when Auth email is absent or changes. |
| OBS-02 | **Business-requirement review** | `users` | `allow delete: if isOwner(userId)` allows a user to delete and recreate their profile to reset `xp`, `quizScore`, and `completedLabs` to `0`. | `USR-20` (`ALLOW`) | Confirm whether GDPR/account self-deletion is required (move deletion to Admin SDK if progress immutability is required). |
| OBS-03 | **Hardening proposal** | `contact_inquiries` | Client create allows any 1..64 char `ticketId` (e.g., `"ARBITRARY"`). Note: UI currently submits through `POST /api/contact` (Admin SDK). | `CON-10` (`ALLOW`) | Confirm whether any supported client creates `contact_inquiries` directly; if not, consider denying direct client creates in a follow-up rule PR. |

## Constraints Confirmed
- `firestore.rules` was **not** modified.
- No production Firebase project or production data was accessed.
- PR #11–#16 remain completely untouched.
- Note: These tests exercise **client-side Firestore Security Rules** via the emulator `(default)` database, complementing (not replacing) backend Express Admin SDK authorization tests in `test/auth-and-routes.test.mjs` and `test/page-builder.test.mjs`.
