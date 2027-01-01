# OPS-001 – Runtime Readiness Assessment (v3 – Static Repository Evidence)

**Baseline SHA (exact):** `feature/grapesjs-puck-page-builder` @ `ccb5ef559a6a84db487c79254b7b0f2032d08690`  
**Authorization boundary:** Plan & static repository evidence only. **Zero production access, live probing, secret retrieval, application/Rules/workflow/IAM changes, merges, or deployments. OPS-002 remains gated until OPS-001 is accepted and separately approved.**

## Related PR States (All OPEN/Draft, Unmerged — Contextual Evidence Only, NOT Baseline `ccb5ef55`)
| PR | Scope | Head SHA | Status |
| --- | --- | --- | --- |
| [#17](https://github.com/skywind-thp/depai-ecosystem/pull/17) | QE-001 Firestore Rules | `789659af86f2c964de2a45abe1fa8b067597067e` | OPEN/Draft (contextual evidence only) |
| [#19](https://github.com/skywind-thp/depai-ecosystem/pull/19) | QE-002 API Integration | `1d860377dd2900525788f4d815444af1ada5c277` | OPEN/Draft (contextual evidence only) |
| [#20](https://github.com/skywind-thp/depai-ecosystem/pull/20) | QE-003 CI/CD Quality Gates | `06893997ca8b893e2526b66895802d79fdbbf542` | OPEN/Draft (contextual evidence only) |
| [#23](https://github.com/skywind-thp/depai-ecosystem/pull/23) | QE-004 Security Assessment | `6384c5f67568c40ce3f09701b547ad3d926ae994` | OPEN/Draft (contextual evidence only) |

---

## Domain Readiness Matrix (`OPS-01` .. `OPS-08`, Separated Repo vs Runtime Status)

| ID | Domain | Repo / Declaration Status | Deployed / Runtime Status | Evidence IDs (`ccb5ef55`) | Notes / Boundaries |
| --- | --- | --- | --- | --- | --- |
| **`OPS-01`** | Runtime baseline | **`GAP`** | **`NOT ASSESSED`** | `EV-01`, `EV-02A`, `EV-02B` | No matching `Dockerfile`, `.nvmrc`, or `.node-version` path found by `INV-02`, and no `engines` field in `package.json` (`INV-05`). Baseline CI uses Node `24.12.0` (`quality.yml`) and `24` (`page-builder-validation.yml`); unmerged QE PRs propose `22`. Actual Cloud Run Node version unverified. |
| **`OPS-02`** | Configuration | **`OBSERVATION`** | **`NOT ASSESSED`** | `EV-03`, `EV-04`, `EV-05`, `EV-06` | Env vars (names/defaults only): `PORT` (`8080`), `K_SERVICE` (`0.0.0.0` vs `127.0.0.1`), `TRUST_PROXY` (`=== 'true'` → `1` hop, else `false`), `NODE_ENV` (`=== 'production'` → `maxAge: '1h'`, else `0`). `.firebaserc` maps both `default` and `production` to `upbeat-antonym-t3zd3` (no separate staging project declared in this repo; external staging not disproven). `TRUST_PROXY=true` suitability depends on actual Cloud Run proxy chain (`NOT ASSESSED`). |
| **`OPS-03`** | Firebase / Auth | **`OBSERVATION`** | **`NOT ASSESSED`** | `EV-07` | Source uses `adminAuth.verifyIdToken(token, true)` and requires `admin === true` custom claim; `partner-requests` requires `email_verified === true`. Authorized domains, claim provisioning SOP, and service-account identity require separate read-only access. |
| **`OPS-04`** | Firestore operations | **`GAP`** | **`NOT ASSESSED`** | `EV-08`, `INV-02` | Code writes `expiresAt` (`windowStart + windowMs * 2`) to `_api_rate_limits`. No matching `firestore.indexes.json` or `firebase.json` path was found by `INV-02` at baseline (nor any TTL manifest path matching `INV-02`). Absence of matching paths in Git does **not** prove TTL or indexes are missing in live Firestore; live TTL/index/backup status remains **`NOT ASSESSED`**. *(Note: single-field ordering on `versions` uses Firestore's automatic single-field index by default unless exempted, so no composite index claim is made.)* |
| **`OPS-05`** | Cloud Run posture | **`GAP`** *(no matching IaC path / hygiene note)* | **`NOT ASSESSED`** | `EV-03`, `EV-09`, `INV-02` | No matching `service.yaml`, `cloudbuild.yaml`, `apphosting.yaml`, or Terraform path was found by `INV-02` at baseline. `.gcloudignore` does not exclude `docs/`, `scripts/`, `test/`, or emulator JSON configs (deployment-package hygiene observation). IAM, ingress, concurrency, scaling, timeout, region, CPU/RAM remain **`NOT ASSESSED`**. |
| **`OPS-06`** | Observability | **`GAP`** | **`NOT ASSESSED`** | `EV-04`, `EV-10`, `INV-02`, `INV-04` | Logging uses plain `console`; no matching structured-logger package (`INV-04`) or runbook/alert/monitor path (`INV-02`) was found by the search criteria at baseline. Does **not** prove Cloud Logging, alerts, or runbooks are absent in the deployed environment (or stored under unmatched filenames). `/api/health` (`Cache-Control: no-store`) reports `firestore: "configured"` when an Admin SDK handle exists — **not** a live dependency-readiness check. |
| **`OPS-07`** | Availability & recovery | **`GAP`** | **`NOT ASSESSED`** | `EV-03`, `EV-07`, `EV-08`, `INV-03` | No matching `SIGTERM`/`SIGINT`/`server.close`/`graceful` reference was found by `INV-03` in `server/`, `server.js`, or `src/` — a **code-level resilience concern** (in-flight request draining not explicitly controlled), not proof of failed Cloud Run shutdown. Actual termination behavior, rollback posture, PITR/backups, and RTO/RPO remain **`NOT ASSESSED`**. *(Contextual evidence only — NOT baseline evidence: unmerged PR #19 QE-002 @ `1d860377` artifact `18362989936` and PR #23 QE-004 @ `6384c5f6` artifact `18367003356` tested local fail-closed `503` behaviors against emulators/fault-injection mocks.)* |
| **`OPS-08`** | Release controls | **`GAP`** | **`NOT ASSESSED`** | `EV-02A`, `EV-02B` | Baseline `quality.yml` PR trigger targets `main` only; `page-builder-validation.yml` grants `contents: write` and can regenerate/commit/push `package-lock.json`. Branch-protection status is **`NOT ASSESSED`** (requires authorized repository-owner verification). |

---

## Evidence Index (Exact Baseline `ccb5ef559a6a84db487c79254b7b0f2032d08690`)

| Evidence ID | Repository Path & Lines | Permalink | Supports |
| --- | --- | --- | --- |
| **`EV-01`** | `package.json` (no `engines` field) | [package.json](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/package.json) | `OPS-01`, `OPS-GAP-01` |
| **`EV-02A`** | `.github/workflows/quality.yml` | [quality.yml](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/.github/workflows/quality.yml) | `OPS-01`, `OPS-08`, `OPS-GAP-01`, `OPS-GAP-03` |
| **`EV-02B`** | `.github/workflows/page-builder-validation.yml` | [page-builder-validation.yml](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/.github/workflows/page-builder-validation.yml) | `OPS-01`, `OPS-08`, `OPS-GAP-01`, `OPS-GAP-03` |
| **`EV-03`** | `server/start.js#L17-L33` | [server/start.js#L17-L33](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/start.js#L17-L33) | `OPS-02`, `OPS-05`, `OPS-07`, `OPS-GAP-06` |
| **`EV-04`** | `server/app.js#L24-L32`, `#L53`, `#L58` | [server/app.js#L24-L32](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/app.js#L24-L32) | `OPS-02`, `OPS-06`, `OPS-GAP-05` |
| **`EV-05`** | `server/config/firebase-admin.js#L9`, `#L25-L30` | [firebase-admin.js#L9-L30](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/config/firebase-admin.js#L9-L30) | `OPS-02`, `OPS-GAP-04` |
| **`EV-06`** | `.firebaserc` (`default` & `production` → `upbeat-antonym-t3zd3`) | [.firebaserc](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/.firebaserc) | `OPS-02`, `OPS-GAP-04` |
| **`EV-07`** | `server/middleware/auth.js#L47`, `#L54`, `#L69`, `#L74`, `#L78` | [auth.js#L47-L78](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/middleware/auth.js#L47-L78) | `OPS-03`, `OPS-07` |
| **`EV-08`** | `server/middleware/rate-limit.js#L10`, `#L20`, `#L33`, `#L53` | [rate-limit.js#L10-L53](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/middleware/rate-limit.js#L10-L53) | `OPS-04`, `OPS-07`, `OPS-GAP-02` |
| **`EV-09`** | `.gcloudignore` | [.gcloudignore](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/.gcloudignore) | `OPS-05`, `OPS-GAP-07` |
| **`EV-10`** | `server/routes/health.js#L8-L13` | [health.js#L8-L13](https://github.com/skywind-thp/depai-ecosystem/blob/ccb5ef559a6a84db487c79254b7b0f2032d08690/server/routes/health.js#L8-L13) | `OPS-06`, `OPS-GAP-05` |

---

## Gap Register (No Remediation Authorized in OPS-001)

| Gap ID | Domain | Priority | Scope | Risk / Impact | Evidence IDs | Recommended Follow-up / Owner |
| --- | --- | --- | --- | --- | --- | --- |
| `OPS-GAP-01` | `OPS-01` | **P1** | Repo | No matching runtime-version path (`INV-02`) or `engines` field (`INV-05`) found; CI version drift | `EV-01`, `EV-02A`, `EV-02B`, `INV-05` | Owner confirms Cloud Run runtime; separate PR adds `engines.node` & aligns CI |
| `OPS-GAP-02` | `OPS-04` | **P1** | Repo *(live `NOT ASSESSED`)* | No matching Firestore TTL/index declaration path found by `INV-02` for `_api_rate_limits.expiresAt` | `EV-08`, `INV-02` | Verify live TTL/index/backup status under separate read-only auth; codify declarations in repo |
| `OPS-GAP-03` | `OPS-08` | **P1** | Repo *(protection `NOT ASSESSED`)* | Baseline CI trigger gap & `contents: write` lockfile auto-commit; branch protection `NOT ASSESSED` | `EV-02A`, `EV-02B` | Review/merge approved QE PRs sequentially; owner confirms/configures branch protection |
| `OPS-GAP-04` | `OPS-02` | **P2** | Repo *(live `NOT ASSESSED`)* | No separate staging project declared in `.firebaserc`; no env override for Firebase config file | `EV-05`, `EV-06` | Document environment-separation strategy & confirm live project mapping |
| `OPS-GAP-05` | `OPS-06` | **P2** | Repo *(live `NOT ASSESSED`)* | No matching structured-logger package (`INV-04`) or runbook/alert/monitor path (`INV-02`) found; `/api/health` is handle-presence only | `EV-04`, `EV-10`, `INV-02`, `INV-04` | Define structured logging/alerting/runbook & confirm Cloud Monitoring setup |
| `OPS-GAP-06` | `OPS-07` | **P2** | Repo *(live `NOT ASSESSED`)* | No matching `SIGTERM`/`server.close` handler found by `INV-03`; no matching rollback/RTO/RPO path found by `INV-02` | `EV-03`, `INV-02`, `INV-03` | Document rollback/DR runbook & evaluate graceful shutdown in a separate PR |
| `OPS-GAP-07` | `OPS-05` | **P3** | Repo hygiene | `.gcloudignore` omits `docs/`, `scripts/`, `test/`, and emulator JSON configs | `EV-09` | Exclude non-runtime files in separate hygiene PR (after confirming deploy build context) |

---

## Reproducible Repository Inventory (`ccb5ef559a6a84db487c79254b7b0f2032d08690`)

Executed read-only against the exact baseline tree (`git ls-tree` and `git grep`):

| Check ID | Command / Method | Exact Result | Supports |
| --- | --- | --- | --- |
| **`INV-01`** | `git ls-tree -r --name-only ccb5ef559a6a84db487c79254b7b0f2032d08690` | `TOTAL_TRACKED_FILES=73` | Baseline scope snapshot |
| **`INV-02`** | Regex filter on tracked paths: `(^|/)(\.nvmrc|\.node-version|Dockerfile.*|docker-compose.*|cloudbuild.*|apphosting.*|firebase\.json|firestore\.indexes\.json|service\.ya?ml|terraform.*|\.tf$|runbook.*|alert.*|monitor.*|ops/.*|slo.*|rto.*|rpo.*)$` | `MATCH_COUNT=0` | `OPS-01`, `OPS-04`, `OPS-05`, `OPS-06`, `OPS-07` |
| **`INV-03`** | `git grep -n -E "SIGTERM|SIGINT|server\.close|graceful" ccb5ef559a6a84db487c79254b7b0f2032d08690 -- server/ server.js src/` | `MATCH_COUNT=0` | `OPS-07`, `OPS-GAP-06` |
| **`INV-04`** | `git grep -n -E "winston|pino|bunyan|log4js|@google-cloud/logging" ccb5ef559a6a84db487c79254b7b0f2032d08690 -- package.json server/ server.js` | `MATCH_COUNT=0` | `OPS-06`, `OPS-GAP-05` |
| **`INV-05`** | `git grep -n '"engines"' ccb5ef559a6a84db487c79254b7b0f2032d08690 -- package.json` | `MATCH_COUNT=0` | `OPS-01`, `OPS-GAP-01` |
| **`INV-06`** | Tracked paths matching `.github/workflows/*` | `.github/workflows/page-builder-validation.yml`, `.github/workflows/quality.yml` (2 files) | `OPS-01`, `OPS-08` |
| **`INV-07`** | `git ls-tree --name-only ccb5ef559a6a84db487c79254b7b0f2032d08690` (root entries) | `.firebaserc`, `.gcloudignore`, `.github`, `.gitignore`, `README.md`, `TASKS.md`, `bun.lock`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, `index.html`, `package-lock.json`, `package.json`, `scripts`, `server.js`, `server`, `src`, `test`, `tsconfig.json`, `vite.config.ts` | Baseline inventory |

*Scope limitation:* Absence in `INV-01`..`INV-07` proves absence from Git at `ccb5ef559a6a84db487c79254b7b0f2032d08690` **only**; it does not prove absence of out-of-band Cloud Run, Firestore, IAM, logging, alerting, or runbook controls.

---

## Scope Compliance Statement

- **Baseline SHA preserved:** `ccb5ef559a6a84db487c79254b7b0f2032d08690`.
- **Production / runtime actions:** Zero production data or credentials accessed; zero secret values retrieved; zero live probing performed; zero application, `firestore.rules`, workflow, IAM, or repository-setting changes made; zero merges or deployments performed; OPS-002 has not started.
- **Authorized documentation deliverable:** Branch `ops/ops-001-runtime-readiness` and Draft PR #25 were intentionally created solely to deliver the two OPS-001 documentation/evidence files (`docs/ops/OPS-001-RUNTIME-READINESS.md` and `docs/ops/evidence/ops-001-runtime-readiness.json`).
- **CI status on PR #25:** No CI workflow ran for this docs-only PR head (CI is not claimed as passed).
- All unverified live/deployed facts remain explicitly **`NOT ASSESSED`**.
