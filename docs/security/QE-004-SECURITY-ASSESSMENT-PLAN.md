# QE-004 – Security Assessment Plan (v2 – Approved & Executed)

**Baseline commit SHA (exact):** `feature/grapesjs-puck-page-builder` @ `ccb5ef559a6a84db487c79254b7b0f2032d08690`  
*(Any future baseline change will be explicitly recorded with the new SHA and reason.)*

**Related unmerged QE PRs (NOT part of baseline `ccb5ef55`):**
- PR #17 (`qe/qe-001-firestore-rules-tests` @ `789659af86f2c964de2a45abe1fa8b067597067e`, OPEN/Draft)
- PR #19 (`qe/qe-002-api-integration-tests` @ `1d860377dd2900525788f4d815444af1ada5c277`, OPEN/Draft)
- PR #20 (`qe/qe-003-ci-quality-gates` @ `06893997ca8b893e2526b66895802d79fdbbf542`, OPEN/Draft)

**Status / History:**
- **Plan v2 approved:** [Issue #22 comment #8267925016](https://github.com/skywind-thp/depai-ecosystem/issues/22#issuecomment-8267925016) (with `SEC-04-A` clarification reflected in [comment #8267932563](https://github.com/skywind-thp/depai-ecosystem/issues/22#issuecomment-8267932563)).
- **Assessment execution authorized:** Separate user approval after Plan v2 acceptance; executed as **assessment-only** in Draft PR #23 — see execution report [`docs/security/QE-004-SECURITY-ASSESSMENT.md`](./QE-004-SECURITY-ASSESSMENT.md).
- **Still prohibited:** No production code changes, `firestore.rules` edits, remediation PRs, Cloud Run/IAM changes, merges, or deployments.

---

## 1. Threat Model & Attack Surface Inventory

### Trust Boundaries
1. **Untrusted Public Client → Express API (`server/app.js`):** Anonymous, authenticated non-admin, and admin custom-claim callers over HTTP/HTTPS.
2. **Untrusted Client SDK → Cloud Firestore (`firestore.rules`):** Direct Web SDK operations enforced by `firestore.rules`.
3. **Express API (Admin SDK) → Cloud Firestore & Firebase Auth:** Privileged server context **bypassing `firestore.rules`**. Passing client-SDK Rules tests does **not** prove backend authorization is secure.
4. **Admin Page Builder Content → Public Browser Renderers:** Puck JSON schema and GrapesJS HTML/CSS persisted in `page_builder_pages` and rendered independently in the browser.
5. **CI/CD Pipeline → Repository & Dependencies:** Workflows, lockfile integrity, and direct/transitive npm dependencies.

### Attack Surface Inventory (Baseline `ccb5ef55`)
| Surface | Exact Routes / Files | Auth / Trust Level | Scope Status |
| --- | --- | --- | --- |
| Health & fallback | `GET /api/health`, `/api/*` (`server/routes/health.js`, `error-handler.js`) | Public | Reuses QE-002 where covered; new log checks `Not Yet Tested` |
| Contact submission | `POST /api/contact` (`server/routes/contact.js`) | Optional auth (`ownerId: 'server-api'` fallback) | Policy/contract observation `OBS-API-02` |
| Partner requests | `POST /api/partner-requests` (`server/routes/partner-requests.js`) | Verified email ID token | AuthN/AuthZ/spoofing checks |
| User requests | `GET /api/my-requests` (`server/routes/partner-requests.js`) | Authenticated ID token | IDOR / cross-user isolation |
| Disabled progress | `POST /api/progress` (`server/routes/progress.js`) | Disabled (`HTTP 410`) | Bypass check |
| Admin identity | `GET /api/admin/me` (`server/routes/admin.js`) | `admin === true` custom claim | Privilege escalation & revocation |
| Page Builder admin (all 7 routes, explicit) | `GET /api/page-builder/pages`, `GET /api/page-builder/pages/:slug`, `POST /api/page-builder/preview`, `POST /api/page-builder/pages/:slug/save`, `POST /api/page-builder/pages/:slug/publish`, `GET /api/page-builder/pages/:slug/versions`, `POST /api/page-builder/pages/:slug/restore/:version` | `admin === true` custom claim | **Every route & HTTP method tested individually** |
| Public page read | `GET /api/public/pages/:slug` (`server/routes/public-pages.js`) | Public | Draft leakage + browser render XSS check |
| Direct Firestore client | `users`, `contact_inquiries`, `partner_requests`, `_api_rate_limits`, `page_builder_pages`, `published_pages`, unmatched (`firestore.rules`) | Client SDK Rules | Separate from Admin SDK tests |
| Deployment & CI | `.github/workflows/quality.yml`, `page-builder-validation.yml`, `.gcloudignore`, `firebase-applet-config.json` | Source/CI *(Cloud Run/IAM NOT assessed)* | Source-only; PR #20 NOT assumed merged |

---

## 2. Security Test Matrix (8 Domains, Complete Test-Case Schema)

Every case records: `objective`, `preconditions`, `environment`, `safeProcedure`, `expectedResult`, `actualResult`, `evidenceRef`, `status` (`PASS` / `FAIL` / `NOT YET TESTED`), and `baselineSha`.

| ID | Domain | Exact Target | Objective & Safe Procedure | Preconditions / Environment | Expected Result | Evidence / Reuse Status |
| --- | --- | --- | --- | --- | --- | --- |
| `SEC-01-A` | Authentication | Every protected route | Send missing, malformed, invalid, expired, and revoked tokens (`revokeRefreshTokens` + `verifyIdToken(token, true)`) | Auth Emulator (`demo-*`, loopback) | **`401`** only (never `200`, `403`, or anonymous fallback) | Reuses QE-002 `AUTH-01/02` for covered routes; per-route expansion `NOT YET TESTED` |
| `SEC-01-B` | Authentication | `GET /api/admin/me`, `POST /api/contact`, `POST /api/partner-requests`, `GET /api/my-requests`, all 7 PB routes | Fault-inject transient Auth outage (`auth/unavailable`, `ECONNREFUSED`) | Local Express + labeled fault-injection mock | **`503`** only (never downgraded to anonymous, `401`, or `403`) | **Executed (`PASS`):** QE-002 `AUTH-05`/`CON-06` + QE-004 `SEC-01-B-ALL` |
| `SEC-01-C` | Authentication | `POST /api/contact` | Characterize optional-auth behavior: missing header vs invalid Bearer token | Auth + Firestore Emulator | Record AS-IS (`201`, `ownerId: 'server-api'`) as **policy/contract observation** (`OBS-API-02`), NOT a pass/fail fix | **Executed (observation):** QE-002 `CON-07` |
| `SEC-02-A` | Authorization | **All 7** `/api/page-builder/**` routes + `GET /api/admin/me` | Call each route & HTTP method with valid non-admin token (`admin` claim absent/`false`) | Auth + Firestore Emulator | **`403`** on **every** route/method individually (no single-endpoint inference) | **Executed (`PASS`):** QE-002 `AUTH-03`, `PB-01` + QE-004 `SEC-02-B-SPOOF` |
| `SEC-02-B` | Authorization | `POST /api/partner-requests`, `GET /api/my-requests`, `POST /api/page-builder/pages/:slug/*` | Attempt privilege escalation & IDOR: unverified email, spoof `ownerId`, `userId`, `admin: true` in body/query, substitute `:slug`/`:version` across users | Auth + Firestore Emulator (Alice, Bob, Unverified, Admin) | Unverified → `403`; spoofed IDs ignored (`ownerId === decoded.uid`); Bob never reads Alice's records | **Partial (`PASS` for unverified/spoof/my-requests):** QE-004 `SEC-02-B-SPOOF`. *Cross-user `:slug`/`:version` substitution by an authorized caller marked **`NOT TESTED`** (Page Builder pages are admin-only/global without per-user ownership).* |
| `SEC-03-A` | Firestore Rules *(client SDK only)* | `users`, `contact_inquiries`, `partner_requests`, server-only collections, unmatched | Run client SDK Rules tests including `admin: true` claim on server-only collections | Auth + Firestore Emulator (`firestore.rules` AS-IS) | Deny unauthorized reads/writes/deletes; **explicitly note Admin SDK bypasses Rules** | **Executed (`PASS`):** QE-001 (53/53) |
| `SEC-03-B` | Firestore Rules triage | `users`, `contact_inquiries` | Review `OBS-01` (email mismatch), `OBS-02` (self-delete/recreate progress reset), `OBS-03` (caller-supplied `ticketId`) | Documentation/policy review only | Classified as observations / policy decisions — no automatic rule edits | Reuses QE-001 evidence; policy decision pending |
| `SEC-04-A` | API Security | `server/app.js`, `error-handler.js`, all routes | Send malformed JSON, `>1mb` JSON, invalid slugs/emails/`nodeId`, disabled `POST /api/progress` | Local Express + Emulator | Malformed JSON (`400`) & oversized body (`413`) assert exact generic `{ error: 'Invalid request.' }` with no parser/stack details; route-level `400` validation (invalid slug/email/`nodeId`/etc.) asserts each endpoint's own documented/observed safe message (not `{ error: 'Invalid request.' }`) and is not flagged as info disclosure without evidence; `/api/progress` → `410` | **Executed (`PASS`):** QE-002 `SYS-03..05`, `PRG-01/02`, `CON-03`, `PRT-03`, `PB-02/03` + QE-004 `SEC-04-A-CONTRACTS` |
| `SEC-04-B` | API Security | `server/middleware/rate-limit.js` | Window count, clock reset, 12 concurrent requests (`max=8`), payload change, distinct `:slug` variation (`OBS-API-03`), `runTransaction` failure | Firestore Emulator + labeled tx fault mock | `8` allowed / `4` rejected `429` (`RateLimit-*`, `Retry-After`); tx failure → `503` fail-closed; slug fragmentation recorded | **Executed (`PASS`):** QE-002 `RL-01..08` |
| `SEC-05-A` | XSS / Content Security (GrapesJS) | `grapesjs-sanitizer.js`, `POST /api/page-builder/preview`, `save`, `publish`, `GET /api/public/pages/:slug`, `grapesjs/renderer.tsx` | Test stored HTML/CSS payloads (`<script>`, inline event handlers, `javascript:`/`data:`, protocol-relative URLs, `@import`, `expression()`, `url()`). Specify **sanitize vs reject** per payload, **read back stored doc**, and verify **actual browser render** + `<iframe sandbox="" referrerPolicy="no-referrer">` isolation | Local Express + Emulator + isolated local browser (no prod) | Prohibited CSS → **`400` reject**; disallowed HTML tags/attrs/schemes → **stripped** (exact post-sanitization invariant asserted); **zero script execution** in browser render; sandbox attribute blocks script/same-origin access | **Partial (`PASS` API + stored read-back):** QE-002 `PB-04/11` + QE-004 `SEC-05-A-GRAPESJS`. *Browser render & live iframe sandbox: **`NOT TESTED`**.* |
| `SEC-05-B` | XSS / Content Security (Puck) | `validators/page-builder.js`, `puck/renderer.tsx` | Independent Puck schema tests: depth `>12`, array/key caps, `__proto__`/`prototype`/`constructor`, `>450KB`, cross-engine rejection (`409` save/publish vs `400` restore), read-back & browser render check | Local Express + Emulator + isolated local browser | Invalid schema → **`400` reject**; prototype keys rejected; independent schema/renderer/persistence verified | **Partial (`PASS` depth/proto/size + read-back):** QE-002 `PB-10/12` + QE-004 `SEC-05-B-PUCK`. *Browser render: **`NOT TESTED`**.* |
| `SEC-06-A` | Secrets & Config | Repo files, `server/app.js`, `.gcloudignore`, `firebase-applet-config.json` | Static scan for secrets/private keys; observe Express security headers (`CSP`, `nosniff`, `X-Frame-Options`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`), CORS (`Origin: https://evil.example` on tested routes), `TRUST_PROXY` (1 hop right-to-left) | Local Express + static scan *(no Cloud Run/IAM access)* | Separate **source-level findings**, **locally verified runtime headers/TRUST_PROXY**, and **deployment posture NOT ASSESSED** (Cloud Run/IAM requires authorized infra evidence) | **Executed (observation-only):** QE-004 `SEC-06-A-HEADERS`. *Cloud Run/IAM & full CORS topology: **`NOT ASSESSED`**.* |
| `SEC-07-A` | Supply Chain | `package.json`, `package-lock.json`, baseline `.github/workflows/**` | Inspect `npm audit --omit=dev --json` (strict parser; severity, direct vs transitive), `npm ci` lockfile integrity, workflow permissions & action pinning. **Evaluate baseline `ccb5ef55` separately from unmerged PR #20.** | Read-only static + CI audit | Fail on CLI/network/JSON errors (no false zeros). Report exact baseline workflow risks (`contents: write`, unpinned `@v4`) separately from PR #20 | **Executed (`PASS`):** QE-004 `SEC-07-A-SUPPLY-CHAIN` |
| `SEC-08-A` | Logging & Data Exposure | `server/middleware/*.js`, `server/routes/*.js`, `server/services/*.js` | Static review **plus safe local runtime capture** of logs and HTTP error responses using synthetic ID tokens, Bearer headers, PII (`alice@depai.test`, phone, message marker), and forced DB errors | Local Express + Emulator (synthetic data only) | Zero ID tokens, `Authorization`/`Bearer`, tested synthetic PII, stack traces, or internal DB errors in logs or HTTP error bodies | **Executed (`PASS`, scoped to tested routes):** QE-004 `SEC-08-A-LOGS`. *Broader PII/credential paths: **`NOT TESTED`**.* |

---

## 3. Classification Separation (No Premature "Vulnerability" Labels)

1. **Verified Security/Contract Observations (evidence exists):**
   - `OBS-01` (QE-001 `USR-19`/`19B`): email mismatch allowed on `users/{userId}` create/update *(hardening candidate; policy confirm needed when Auth email absent/changed)*.
   - `OBS-02` (QE-001 `USR-20`): owner self-delete/recreate resets progress fields *(product/data-lifecycle decision, not auto-classified as vulnerability)*.
   - `OBS-03` (QE-001 `CON-10`): client-created `contact_inquiries` allows caller-supplied `ticketId` *(hardening candidate; verify if direct client creates are supported)*.
   - `OBS-API-01` (QE-002 `CON-04`): `rateLimit()` runs before auth/validation; `adminDb: null` returns `503`.
   - `OBS-API-02` (QE-002 `CON-07`): optional-auth `POST /api/contact` invalid Bearer token falls back to `201` / `ownerId: 'server-api'` *(policy/contract decision)*.
   - `OBS-API-03` (QE-002 `RL-08`): rate-limit key hashes `${ip}:${req.baseUrl}${req.path}` (per-slug bucket fragmentation).
   - `OBS-API-04` (QE-002 `PB-12`): `restoreVersion` returns `400` on engine mismatch vs `409` on save/publish.
   - `OBS-API-05` (QE-002 `SYS-04/05`): `400` and `413` share identical generic body `{ error: 'Invalid request.' }`.
   - Baseline `quality.yml` uses `@v4` tags and `page-builder-validation.yml` has `contents: write` + lockfile auto-commit on `ccb5ef55` *(PR #20 addresses these but is NOT merged yet)*.
   - Baseline `server/app.js` sets only `x-powered-by` disabled; no CSP/HSTS/nosniff/X-Frame-Options/Referrer-Policy headers *(runtime impact not yet tested against browser rendering)*.
   - Baseline `.gcloudignore` does not exclude `docs/`, `scripts/`, `test/`, or emulator JSON configs *(deployment hygiene observation)*.
2. **Hypotheses / Not Yet Assessed:**
   - Whether any cross-origin frontend calls this API (CORS posture confirmation required).
   - Actual production Cloud Run runtime Node version, IAM least-privilege roles, ingress/proxy trust chain, and API key HTTP referrer restrictions (**not assessed; no production access authorized**).
   - Direct vs transitive dependency exploitability/reachability triage for future advisories.

---

## 4. Findings Register Template

```markdown
### <FINDING-ID>: <Short Title>
- **Baseline SHA:** `ccb5ef559a6a84db487c79254b7b0f2032d08690` (or updated SHA + reason)
- **Domain:** SEC-01 .. SEC-08
- **Classification:** Verified Finding | Hypothesis | Informational Observation | Product-Policy Decision
- **Severity:** Critical | High | Medium | Low | Info | N/A (policy decision) *(only assign severity once security impact is demonstrated)*
- **Verification Layer:** Static Source | Local Runtime / Emulator | Browser Render | Infrastructure (Not Assessed)
- **Affected Files / Lines:** `path/to/file.js#L10-L25`
- **Reproducible Evidence:** Test ID / CI run URL / redacted synthetic output
- **Security Impact:** Concrete demonstrated impact (separate from product preference)
- **Recommended Remediation:** Minimal defensive change (separate PR, requires explicit authorization)
- **Status:** Pass | Fail | Not Yet Tested
```

---

## 5. Safety Constraints & Acceptance Criteria

- **Strict local/emulator boundary:** Synthetic `demo-*` IDs and loopback bindings (`127.0.0.1`) only. Zero production penetration testing, credentials, Cloud Run/IAM access, or real user data.
- **Honest review attribution:** Never claim GitHub Copilot review unless independently visible in GitHub PR reviews/comments.
- **Plan-review completion criteria:**
  - All 8 domains mapped to exact components/endpoints with full test-case schema and clear `reuse` vs `NOT YET TESTED` markers.
  - Clear separation between client-SDK Rules (`SEC-03`) and Admin SDK API AuthZ (`SEC-02`), between `401`/`403`/`503` (`SEC-01`), between source/runtime/unassessed-cloud (`SEC-06`), and between verified findings/hypotheses/observations/policy decisions.
  - Independent Puck and GrapesJS read-back + browser-render + iframe sandbox checks planned (`SEC-05`).
  - Safe local runtime log-capture test planned (`SEC-08`).
  - Baseline `ccb5ef55` explicitly separated from unmerged PRs `#17`, `#19`, `#20`.

**Execution status:** Assessment-only execution recorded in Draft PR #23 (`docs/security/QE-004-SECURITY-ASSESSMENT.md`). No remediation, production code change, merge, or deployment is authorized.
