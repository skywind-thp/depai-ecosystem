# OPS-001 – Runtime Readiness Assessment (v2 – Revised Static Repository Assessment)

**Baseline SHA (exact):** `feature/grapesjs-puck-page-builder` @ `ccb5ef559a6a84db487c79254b7b0f2032d08690`  
**Authorization boundary:** Plan & static repository evidence only. **Zero production access, live probing, configuration/IAM changes, secret retrieval, remediation, branches, commits, PRs, merges, or deployments. OPS-002 remains gated until OPS-001 is closed and separately approved.**

## Related PR States (All OPEN/Draft, Unmerged — NOT Part of Baseline `ccb5ef55`)
| PR | Scope | Head SHA | Status |
| --- | --- | --- | --- |
| [#17](https://github.com/skywind-thp/depai-ecosystem/pull/17) | QE-001 Firestore Rules | `789659af86f2c964de2a45abe1fa8b067597067e` | OPEN/Draft (unmerged — separate evidence only) |
| [#19](https://github.com/skywind-thp/depai-ecosystem/pull/19) | QE-002 API Integration | `1d860377dd2900525788f4d815444af1ada5c277` | OPEN/Draft (unmerged — separate evidence only) |
| [#20](https://github.com/skywind-thp/depai-ecosystem/pull/20) | QE-003 CI/CD Quality Gates | `06893997ca8b893e2526b66895802d79fdbbf542` | OPEN/Draft (unmerged — separate evidence only) |
| [#23](https://github.com/skywind-thp/depai-ecosystem/pull/23) | QE-004 Security Assessment | `6384c5f67568c40ce3f09701b547ad3d926ae994` | OPEN/Draft (unmerged — separate evidence only) |

---

## Domain Readiness Matrix (`OPS-01` .. `OPS-08`, Separated Repo vs Runtime Status — `OPS-R7`)

| ID | Domain | Repo / Declaration Status | Deployed / Runtime Status | Evidence Source & Exact SHA | Notes / Boundaries |
| --- | --- | --- | --- | --- | --- |
| **`OPS-01`** | Runtime baseline | **`GAP`** | **`NOT ASSESSED`** | `package.json`, `.github/workflows/quality.yml` (`24.12.0`), `page-builder-validation.yml` (`24`) @ `ccb5ef55` | No `Dockerfile`, `.nvmrc`, `.node-version`, or `package.json#engines` in baseline. Unmerged QE PRs propose Node `22`. Actual Cloud Run Node version is unverified. |
| **`OPS-02`** | Configuration | **`OBSERVATION`** | **`NOT ASSESSED`** | `server/start.js`, `server/app.js`, `server/config/firebase-admin.js`, `.firebaserc` @ `ccb5ef55` | Env vars (names/defaults only, no secret values): `PORT` (`8080`), `K_SERVICE` (binds `0.0.0.0` vs `127.0.0.1`), `TRUST_PROXY` (`=== 'true'` → `1` trusted hop, else `false`), `NODE_ENV` (`=== 'production'` → `maxAge: '1h'`, else `0`). **`OPS-R6`:** `.firebaserc` maps both `default` and `production` to `upbeat-antonym-t3zd3`, meaning **no separate staging project is declared in this repository**; this does not prove no staging environment exists elsewhere. `TRUST_PROXY=true` suitability depends on actual Cloud Run proxy chain (`NOT ASSESSED`). |
| **`OPS-03`** | Firebase / Auth | **`OBSERVATION`** | **`NOT ASSESSED`** | `server/middleware/auth.js` @ `ccb5ef55` | Source uses `adminAuth.verifyIdToken(token, true)` and requires `admin === true` custom claim; `partner-requests` requires `email_verified === true`. Authorized domains, claim provisioning SOP, and service-account identity require separate read-only access. |
| **`OPS-04`** | Firestore operations | **`GAP`** | **`NOT ASSESSED`** | `server/middleware/rate-limit.js`, `server/services/page-builder-service.js` @ `ccb5ef55` | **`OPS-R2`:** Code writes `expiresAt` (`windowStart + windowMs * 2`) to `_api_rate_limits` and queries `versions` ordered by `version desc`, with no `firestore.indexes.json`, `firebase.json`, or TTL manifest in Git. Absence from Git does **not** prove TTL or indexes are missing in live Firestore; live TTL/index/backup status and collection growth remain **`NOT ASSESSED`**. |
| **`OPS-05`** | Cloud Run posture | **`GAP`** *(no IaC / hygiene note)* | **`NOT ASSESSED`** | `.gcloudignore`, `server/start.js` @ `ccb5ef55` | No `service.yaml`, `cloudbuild.yaml`, `apphosting.yaml`, or Terraform manifest in repo. `.gcloudignore` does not exclude `docs/`, `scripts/`, `test/`, or emulator JSON configs (deployment-package hygiene observation; impact depends on actual deploy method/build context). IAM, ingress, concurrency, scaling, timeout, region, CPU/RAM remain **`NOT ASSESSED`**. |
| **`OPS-06`** | Observability | **`GAP`** | **`NOT ASSESSED`** | `server/routes/health.js`, `server/start.js`, `server/app.js` @ `ccb5ef55` | **`OPS-R4`:** Logging uses plain `console` and no structured JSON logger, alert config, or runbook files exist in the repository. This establishes lack of **repository-defined** observability config — it does **not** prove Cloud Logging, alerts, or runbooks are absent in the deployed environment. `/api/health` (`Cache-Control: no-store`) reports `firestore: "configured"` when an Admin SDK handle exists; this is **not** a live dependency-readiness check. |
| **`OPS-07`** | Availability & recovery | **`GAP`** | **`NOT ASSESSED`** | `server/start.js`, `server/middleware/rate-limit.js`, `server/middleware/auth.js` @ `ccb5ef55` | **`OPS-R3` & `OPS-R5`:** Baseline `server/start.js` has no explicit `SIGTERM` HTTP server close/drain handler — a **code-level resilience concern** (in-flight request draining / connection closure not explicitly controlled), not proof of failed Cloud Run shutdown. Actual termination behavior, rollback posture, PITR/backups, and RTO/RPO remain **`NOT ASSESSED`**. *(Separate unmerged assessment evidence — NOT baseline evidence: PR #19 QE-002 @ `1d860377` and PR #23 QE-004 @ `6384c5f6` tested local fail-closed `503` behaviors against emulators/fault-injection mocks.)* |
| **`OPS-08`** | Release controls | **`GAP`** | **`NOT ASSESSED`** | `.github/workflows/quality.yml`, `.github/workflows/page-builder-validation.yml` @ `ccb5ef55`; GitHub API branch-protection query | Baseline `quality.yml` PR trigger targets `main` only; `page-builder-validation.yml` grants `contents: write` and can regenerate/commit/push `package-lock.json`. **`OPS-R1`:** The branch-protection API returned `HTTP 404` for `main` and `feature/grapesjs-puck-page-builder`, which is **insufficient alone** to assert the branches are unprotected without confirming caller permissions and response semantics; **branch protection status could not be verified through the available API response** (`NOT ASSESSED`). |

---

## Gap Register (No Remediation Authorized in OPS-001)

| Gap ID | Domain | Priority | Scope | Risk / Impact | Evidence Reference (`ccb5ef55`) | Recommended Follow-up / Owner |
| --- | --- | --- | --- | --- | --- | --- |
| `OPS-GAP-01` | `OPS-01` | **P1** | Repo | Undeclared Node runtime and CI version drift | Missing `Dockerfile`/`.nvmrc`/`engines`; `quality.yml` (`24.12.0`) vs `page-builder-validation.yml` (`24`) vs unmerged QE PRs (`22`) | Owner confirms Cloud Run runtime; separate PR adds `engines.node` & aligns CI |
| `OPS-GAP-02` | `OPS-04` | **P1** | Repo *(live `NOT ASSESSED`)* | Missing Git declarations for Firestore TTL (`_api_rate_limits.expiresAt`) and indexes | `server/middleware/rate-limit.js`; absence of `firestore.indexes.json`/`firebase.json` | Verify live TTL/index/backup status under separate read-only auth; codify declarations in repo |
| `OPS-GAP-03` | `OPS-08` | **P1** | Repo *(protection `NOT ASSESSED`)* | Baseline CI trigger gap & `contents: write` lockfile auto-commit; branch protection unverified via API | `.github/workflows/quality.yml`, `page-builder-validation.yml`; PRs `#17/#19/#20/#23` unmerged | Review/merge approved QE PRs sequentially; owner confirms/configures branch protection |
| `OPS-GAP-04` | `OPS-02` | **P2** | Repo *(live `NOT ASSESSED`)* | No separate staging project declared in `.firebaserc`; no env override for Firebase config file | `.firebaserc`, `server/config/firebase-admin.js` | Document environment-separation strategy & confirm live project mapping |
| `OPS-GAP-05` | `OPS-06` | **P2** | Repo *(live `NOT ASSESSED`)* | No repo-defined structured logging, alert rules, or runbooks; `/api/health` is handle-presence only | `server/start.js`, `server/routes/health.js` | Define structured logging/alerting/runbook & confirm Cloud Monitoring setup |
| `OPS-GAP-06` | `OPS-07` | **P2** | Repo *(live `NOT ASSESSED`)* | No explicit `SIGTERM` drain handler; no rollback runbook or documented RTO/RPO targets | `server/start.js` | Document rollback/DR runbook & evaluate graceful shutdown in a separate PR |
| `OPS-GAP-07` | `OPS-05` | **P3** | Repo hygiene | `.gcloudignore` omits `docs/`, `scripts/`, `test/`, and emulator JSON configs | `.gcloudignore` | Exclude non-runtime files in separate hygiene PR (after confirming deploy build context) |

---

## Scope Compliance Statement

- **Baseline SHA preserved:** `ccb5ef559a6a84db487c79254b7b0f2032d08690`.
- Zero production data/credentials accessed; zero secret values retrieved; zero live probing performed.
- Zero application, `firestore.rules`, IAM, CI, or repository-setting changes made.
- Zero branches, commits, PRs, merges, or deployments created.
- All unverified live/deployed facts remain explicitly **`NOT ASSESSED`**.
