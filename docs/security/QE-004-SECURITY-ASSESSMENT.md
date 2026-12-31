# QE-004 – Security Assessment Report

**Baseline SHA:** `feature/grapesjs-puck-page-builder` @ `ccb5ef559a6a84db487c79254b7b0f2032d08690`  
**Scope:** Assessment-only PR. Zero changes to `server/**`, `src/**`, `firestore.rules`, `package.json`, `package-lock.json`, Cloud Run/IAM, or repository settings.  
**Related unmerged PRs (NOT treated as baseline):** PR #17 (QE-001), PR #19 (QE-002), PR #20 (QE-003).

## Methodology & Limitations

- Executed locally/in CI against isolated synthetic project `demo-depai-qe-004` on loopback Firebase Auth (`127.0.0.1:9299`) and Firestore (`127.0.0.1:8280`) emulators.
- **Admin SDK bypass limitation:** Firebase Admin SDK bypasses `firestore.rules`; client-SDK Rules coverage (QE-001) does **not** prove backend Express authorization is secure.
- **Not Assessed (no production access authorized):** Production Cloud Run Node runtime, IAM roles, ingress proxy chain, API key HTTP referrer restrictions, and live CORS topology.
- **Not Yet Tested in Node runner:** Headless browser rendering & live `<iframe sandbox>` DOM verification (requires separate browser E2E step).

## Coverage Summary (8 Automated Assessment Groups)

- `SEC-01-B-ALL`: Transient Auth outage returns `503` across `POST /api/partner-requests`, `GET /api/my-requests`, and all 7 `/api/page-builder/**` routes.
- `SEC-02-B-SPOOF`: Body/query spoofing (`ownerId`, `userId`, `admin: true`) ignored; non-admin gets `403`.
- `SEC-04-A-CONTRACTS`: Malformed JSON (`400`) & oversized JSON (`413`) match `{ error: 'Invalid request.' }`; route-level `400` responses assert their own safe contracts.
- `SEC-05-A-GRAPESJS`: Prohibited CSS (`@import`, `expression()`, `url()`) rejected `400`; unsafe HTML stripped; `rel="noopener noreferrer"` enforced on stored read-back.
- `SEC-05-B-PUCK`: Excessive nesting (`>12`), prototype-pollution keys (`__proto__`), and oversized (`>450KB`) payloads rejected `400`; valid Puck read-back preserves independent schema.
- `SEC-06-A-HEADERS`: Records exact Express runtime security headers and CORS posture on `/api/health` and `/`.
- `SEC-07-A-SUPPLY-CHAIN`: Captures read-only `npm audit --omit=dev --json` severity and direct/transitive counts.
- `SEC-08-A-LOGS`: Captures runtime logs & HTTP error bodies using synthetic tokens/PII/DB failures and verifies zero leakage.

## Findings Register (Separated by Classification)

### Verified Findings / Hardening Candidates (Separate Remediation PRs Required)
- **`SEC-09` (Medium, Local Runtime Verified):** `server/app.js` disables `x-powered-by` but does not set `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Referrer-Policy`, or `Permissions-Policy`.
- **`SEC-01-CI` / `SEC-07-CI` (Medium, Static Source Verified on `ccb5ef55`):** Baseline `.github/workflows/page-builder-validation.yml` has `permissions: contents: write` and auto-commits `package-lock.json`; `quality.yml` uses unpinned `@v4` tags. *(Addressed in unmerged Draft PR #20.)*
- **`SEC-05-HYGIENE` (Low, Static Source Verified):** `.gcloudignore` does not exclude `docs/`, `scripts/`, `test/`, or emulator JSON configs.
- **`OBS-API-03` (Low–Medium, QE-002 Verified):** `rate-limit.js` hashes `${ip}:${req.baseUrl}${req.path}`, fragmenting counters per `:slug`/`:version`.
- **`OBS-01` / `OBS-03` (Low–Medium, QE-001 Verified):** `users/{userId}` email mismatch on create/update; caller-supplied `ticketId` on direct client-created `contact_inquiries`.

### Product-Policy Decisions Required (Not Auto-Classified as Vulnerabilities)
- **`OBS-02` (QE-001):** Owner self-delete/recreate on `users/{userId}` resets progress fields (privacy deletion vs immutable Academy progress).
- **`OBS-API-02` (QE-002):** Optional-auth `POST /api/contact` downgrades invalid Bearer token to anonymous (`ownerId: 'server-api'`, `201`).

### Informational Observations
- **`OBS-API-01` (QE-002):** `rateLimit()` executes before auth/validation (`adminDb: null` returns `503`).
- **`OBS-API-04` (QE-002):** `restoreVersion` returns `400` on engine mismatch vs `409` on save/publish.
- **`OBS-API-05` (QE-002):** `400` malformed JSON and `413` oversized JSON share `{ error: 'Invalid request.' }`.
- **`SEC-04-CONFIG`:** `firebase-applet-config.json` holds public Web SDK config (not a private key); requires GCP referrer restrictions.
- **`SEC-11-CORS`:** No CORS middleware configured (safe same-origin default).

### Hypotheses / Not Yet Assessed
- Production Cloud Run runtime Node version, IAM least-privilege roles, proxy trust chain, API key restrictions, and cross-origin frontend topology.
- Headless browser rendering & live `<iframe sandbox>` DOM verification.

## Machine-Readable Evidence

Generated in CI as artifact `qe-004-evidence` (`docs/security/evidence/qe-004-security-report.json`, `retention-days: 30`).
