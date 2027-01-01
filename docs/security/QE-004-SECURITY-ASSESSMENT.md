# QE-004 – Security Assessment Report

**Baseline SHA:** `feature/grapesjs-puck-page-builder` @ `ccb5ef559a6a84db487c79254b7b0f2032d08690`  
**Scope:** Assessment-only PR. Zero changes to `server/**`, `src/**`, `firestore.rules`, `package.json`, `package-lock.json`, Cloud Run/IAM, or repository settings.  
**Related unmerged PRs (NOT treated as baseline):** PR #17 (QE-001), PR #19 (QE-002), PR #20 (QE-003).  
**Reproducibility:** Pins exact `firebase-tools@14.27.0` (verified from `registry.npmjs.org`) and full 40-char GitHub Action SHAs.

## Methodology & Explicit Coverage Boundaries

- Executed locally/in CI against isolated synthetic project `demo-depai-qe-004` on loopback Firebase Auth (`127.0.0.1:9299`) and Firestore (`127.0.0.1:8280`) emulators.
- **8/8 scope clarification:** Passing `8/8` means the **8 automated assessment groups implemented in this runner** passed — it does **not** claim completion of the entire Plan v2 matrix.
- **Admin SDK bypass limitation:** Firebase Admin SDK bypasses `firestore.rules`; client-SDK Rules coverage (QE-001) does **not** prove backend Express authorization is secure.
- **Not Assessed (no production access authorized):** Production Cloud Run Node runtime, IAM roles, ingress proxy chain, API key HTTP referrer restrictions, and full cross-origin CORS topology.
- **Not Yet Tested in Node runner:**
  - Cross-user `:slug`/`:version` resource substitution by an authorized caller (`SEC-02`; Page Builder pages are admin-only/global without per-user ownership, and resistance is **not** inferred from non-admin `403`).
  - Headless browser rendering & live `<iframe sandbox>` DOM verification (`SEC-05-A/B`).
  - Broader PII/credential paths beyond the tested synthetic inputs (`SEC-08`).

## Automated Runner Groups (`scripts/run-qe-004-security-assessment.mjs`)

| Group ID | Domain | What Is Verified | Status |
| --- | --- | --- | --- |
| `SEC-01-B-ALL` | `SEC-01` | Transient Auth outage returns `503` across **all 11** Auth-dependent routes (`POST /api/contact`, `GET /api/admin/me`, `POST /api/partner-requests`, `GET /api/my-requests`, and all 7 `/api/page-builder/**` routes) | Automated |
| `SEC-02-B-SPOOF` | `SEC-02` | Unverified email denied (`403`); body/query spoofing (`ownerId`, `userId`, `admin: true`) ignored; non-admin gets `403` on `GET /api/admin/me` and **all 7** Page Builder routes/methods individually | Automated *(cross-user `:slug`/`:version` substitution marked `NOT TESTED`)* |
| `SEC-04-A-CONTRACTS` | `SEC-04` | Malformed JSON (`400`) & oversized JSON (`413`) match `{ error: 'Invalid request.' }`; route-level `400` asserts own safe endpoint contracts | Automated |
| `SEC-05-A-GRAPESJS` | `SEC-05` | Prohibited CSS (`@import`, `expression()`, `url()`) rejected `400`; unsafe HTML stripped; `rel="noopener noreferrer"` enforced on stored read-back | Automated (browser render `NOT YET TESTED`) |
| `SEC-05-B-PUCK` | `SEC-05` | Excessive nesting (`>12`), prototype-pollution keys (`__proto__`), and oversized (`>450KB`) payloads rejected `400`; valid Puck read-back keeps independent schema | Automated (browser render `NOT YET TESTED`) |
| `SEC-06-A-HEADERS` | `SEC-06` | Asserts `x-powered-by` absent; records missing defense-in-depth headers & `Access-Control-Allow-Origin` on tested `GET /api/health` and `GET /` with `Origin: https://evil.example` | **Observation-only** (not broader header/CORS compliance) |
| `SEC-07-A-SUPPLY-CHAIN` | `SEC-07` | Strict read-only `npm audit --omit=dev --json` parser (fails on CLI/network/JSON errors; zero false-zero PASS); records direct vs transitive counts | Automated |
| `SEC-08-A-LOGS` | `SEC-08` | Checks captured logs **and** HTTP error bodies for zero synthetic ID tokens, `Bearer`/`Authorization`, PII email/phone/message, `SECRET_DB_INTERNAL_ERR`, and stack traces | Automated (scoped to tested synthetic routes) |

## Findings Register (Separated by Classification)

### Verified Findings / Hardening Candidates (Separate Remediation PRs Required)
- **`SEC-09` (Low–Medium defense-in-depth candidate, Local Runtime Verified):** `server/app.js` disables `x-powered-by` but omits `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Referrer-Policy`, and `Permissions-Policy` on tested `GET /api/health` and `GET /` responses. *Context:* absence reduces defense-in-depth against MIME-sniffing, clickjacking, and XSS escalation; no standalone exploit is claimed without a separate injection vector.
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
- **`SEC-11-CORS`:** `access-control-allow-origin` absent on tested `GET /api/health` and `GET /` with `Origin: https://evil.example` (does not infer untested routes/methods).

### Hypotheses / Not Yet Assessed
- Production Cloud Run runtime Node version, IAM least-privilege roles, proxy trust chain, API key restrictions, and cross-origin frontend topology.
- Headless browser rendering & live `<iframe sandbox>` DOM verification.

## Machine-Readable Evidence

Generated in CI as artifact `qe-004-evidence` (`docs/security/evidence/qe-004-security-report.json`, `retention-days: 30`).
