# PHASE7_FINAL_VERIFICATION_EVIDENCE

- **Role:** Antigravity — Implementation & Verification Engineer
- **Reviewer:** ChatGPT — Principal Software Architect
- **Repository:** `skywind-thp/depai-ecosystem` (`main` @ `101ef9ef53194ee15b81858665b8c3e8b4e5b5f2`)
- **Overall Status:** **`PHASE 7 — CLOSED (WITH DOCUMENTED EVIDENCE LIMITATIONS)`**
- **Closeout Attribution:** `PHASE 7 — CLOSED (WITH DOCUMENTED EVIDENCE LIMITATIONS)` reflects the **final acceptance decision issued by ChatGPT (Principal Software Architect)**, not a unilateral declaration by Antigravity.

---

## 1. Executive Summary

- **Production baseline preserved (read-only verified):** `depai-00006-dip` = **`100%`** traffic (`https://depai-srl3upyfwq-as.a.run.app`), `depai-00001-5db` = **`0%`** (preserved as manual rollback target). Zero GCP, IAM, WIF, Auth, Firestore, traffic, or GitHub mutations were performed.
- **`F-06` (Google Sign-In):** `F06-A` = **`PASS`** (live HTTP `200`). `F06-B` = **`PASS — USER-VERIFIED`** (Project Owner confirmed popup/redirect opened normally with **no** `auth/unauthorized-domain`). `F06-C` = **`PASS — USER-VERIFIED`** (accepted in Final Phase 7 Closeout Report per Project Owner direct confirmation; no browser automation evidence collected).
- **`Gate 4 — NEG-11-LIVE`:** **EXECUTED LIVE (`PASS` — STS explicitly rejected unauthorized secondary repository `skywind-thp/depai-os` even with `environment: "production"`!)**. Run: [`53259313466`](https://github.com/skywind-thp/depai-os/actions/runs/53259313466), Job: `164934459096`, commit `72923db49025f2ffc01ae10225650c9e5bd84989`. *(Note: workflow script exited `1` only because it checked `err_code == "invalid_grant"`, while Google STS returned `HTTP 400`, `error: "unauthorized_client"`, `error_description: "The given credential is rejected by the attribute condition."`.)* Existing repo workflow `.github/workflows/verify-wif-negative-p7-12-fu.yml` tests **`NEG-12a`** (same repo, missing `environment` claim), **not** `NEG-11`.

---

## 2. Verification Environment & Timestamp (UTC)

- **Preflight Timestamp (UTC):** `2027-01-02T06:12:17Z`
- **OS / Shell:** Windows, PowerShell 5.1
- **GCP Project:** `poetic-abacus-499707-m2` (`94404530590`), region `asia-southeast1`
- **Active `gcloud` account:** `phonghd90.thp@gmail.com` (read-only calls only; `CLOUDSDK_METRICS_ENVIRONMENT=datacloud.antigravity`)
- **Chrome `DevToolsActivePort` path:** `C:\Users\hopho\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` → **`EXISTS = False`**
- **No tokens, OAuth access tokens, ID tokens, cookies, or credentials were printed or saved.**

---

## 3. F-06 — Google Sign-In Browser Verification Results

| ID | Tiêu chí | Status | Evidence / Notes |
| --- | --- | --- | --- |
| **`F06-A`** | Production page loads (`HTTP 200`) | **`PASS`** | `GET https://depai-srl3upyfwq-as.a.run.app/` → **`HTTP 200`** (`1232` bytes). `GET /api/health` → **`HTTP 200`**, `{"status":"ok","service":"depai-ecosystem","version":"5.1.0","dependencies":{"firestore":"configured"},"timestamp":"2027-01-02T06:12:26.950Z"}`. |
| **`F06-B`** | Google Sign-In popup/redirect works, no `auth/unauthorized-domain` | **`PASS`** *(user-verified)* | Confirmed manually by Project Owner in browser on `https://depai-srl3upyfwq-as.a.run.app` (`2027-01-02T06:31Z`): Google Sign-In popup/redirect opened normally with **no** `auth/unauthorized-domain` error. *(No tokens/cookies collected.)* |
| **`F06-C`** | Interactive login succeeds & session established | **`PASS`** *(user-verified)* | Accepted by ChatGPT Final Phase 7 Closeout Report based on Project Owner direct confirmation. No browser automation evidence, tokens, or cookies collected. |

---

## 4. Gate 4 — NEG-11-LIVE Read-Only Preflight & Results

### Live WIF Configuration (Read-Only Snapshot — Unchanged)
- **Pool:** `projects/94404530590/locations/global/workloadIdentityPools/github-actions` (`STATE: ACTIVE`)
- **Provider:** `.../providers/github` (`STATE: ACTIVE`)
- **Issuer URI:** `https://token.actions.githubusercontent.com`
- **`attributeCondition`:**
  ```text
  assertion.repository=='skywind-thp/depai-ecosystem' && assertion.environment=='production'
  ```
- **`attributeMapping`:** `attribute.actor`, `attribute.repository`, `attribute.repository_owner`, `google.subject`
- **Deployment SA IAM binding (`etag: BwZj_cWHG3c=`):**
  `roles/iam.workloadIdentityUser` granted strictly to:
  `principalSet://iam.googleapis.com/projects/94404530590/locations/global/workloadIdentityPools/github-actions/attribute.repository/skywind-thp/depai-ecosystem`
- **Expected denial for any secondary repository (`owner/repo != skywind-thp/depai-ecosystem`):** Google STS `POST https://sts.googleapis.com/v1/token` rejects exchange with **`HTTP 400`**, `error: "unauthorized_client"`, citing `attribute condition` (`"The given credential is rejected by the attribute condition."`).

### Existing Repository Workflows & Files (`main` @ `101ef9ef53194ee15b81858665b8c3e8b4e5b5f2`)
- Workflows present: `deploy-cloud-run.yml`, `qe-api-integration.yml`, `qe-firestore-rules.yml`, `qe-security-assessment.yml`, `quality.yml`, `verify-wif-negative-p7-12-fu.yml`, `verify-wif-oidc.yml`.
- **Important finding:** `verify-wif-negative-p7-12-fu.yml` implements **`NEG-12a`** (same repo `skywind-thp/depai-ecosystem` without `environment` claim), **not** `NEG-11` (unauthorized secondary repository).
- References to `NEG-11` exist in: `scripts/p7-10-negative-authz-matrix.mjs` and `scripts/p7-10-negative-authz-matrix.test.mjs`.

### Live `NEG-11-LIVE` Execution Evidence (`skywind-thp/depai-os`)
- **Designated secondary repository (Project Owner approved):** `skywind-thp/depai-os` (**private**, dedicated test repo, `environment: production` with **0** secrets)
- **Commit SHA (`main`):** `72923db49025f2ffc01ae10225650c9e5bd84989`
- **Workflow Run ID / URL:** [`53259313466`](https://github.com/skywind-thp/depai-os/actions/runs/53259313466) (Job ID: `164934459096`)
- **Timestamps (UTC):** created `2027-01-02T06:19:31Z`, started `06:19:38Z`, completed `06:19:43Z`
- **Exact redacted step logs (`06:19:40Z`):**
  ```text
  Observed non-sensitive OIDC claims: {"iss": "https://token.actions.githubusercontent.com", "repository": "skywind-thp/depai-os", "environment": "production", "ref": "refs/heads/main"}
  STS HTTP status: 400
  STS error: unauthorized_client
  STS error_description: The given credential is rejected by the attribute condition.
  ```
- **Why script conclusion was `failure` (exit `1`):** **Test harness assertion mismatch.** The Python assertion checked `err_code == "invalid_grant"`, whereas Google STS returns `HTTP 400`, `err_code == "unauthorized_client"`, and `"The given credential is rejected by the attribute condition."` (zero token issued). GitHub Actions run **`53259313466`** retains conclusion **`failure`** and is recorded as a test harness defect — **no workflow edit/PR or re-run required**.
- **Important isolation proof:** Because `environment` claim was **`"production"`**, this test isolates **`assertion.repository`** cleanly (unlike `NEG-12a` which omits `environment`).

| ID | Tiêu chí | Status | Evidence / Notes |
| --- | --- | --- | --- |
| **`NEG11-A`** | Secondary repository designated by Project Owner | **`PASS`** | Explicitly approved & created: `skywind-thp/depai-os` (private). |
| **`NEG11-B`** | OIDC authorization rejected | **`PASS — WITH EVIDENCE LIMITATION`** | Issued JWT carried `repository: "skywind-thp/depai-os"` & `environment: "production"`; authorization rejected by WIF provider. |
| **`NEG11-C`** | STS token exchange rejected | **`PASS — WITH EVIDENCE LIMITATION`** | `POST https://sts.googleapis.com/v1/token` → **`HTTP 400`**, `error: "unauthorized_client"`, **`"The given credential is rejected by the attribute condition."`** (zero token issued). *(Run `53259313466` conclusion: `failure` due to test harness assertion mismatch.)* |
| **`NEG11-D`** | Authorized repository unaffected | **`BASELINE VERIFIED — LIVE POSITIVE TEST NOT REPEATED`** | `skywind-thp/depai-ecosystem` workflow/IAM (`etag: BwZj_cWHG3c=`) untouched; `depai-00006-dip` remains `100%`. |
| **`NEG11-E`** | WIF condition unchanged | **`ACCEPTED — WITH EVIDENCE LIMITATION`** | Live `attributeCondition` unchanged: `assertion.repository=='skywind-thp/depai-ecosystem' && assertion.environment=='production'`. |

---

## 5. GitHub Workflow Run IDs & Commit SHAs
- **Authorized repo `skywind-thp/depai-ecosystem` `main` SHA:** `101ef9ef53194ee15b81858665b8c3e8b4e5b5f2`
- **Secondary repo `skywind-thp/depai-os` `main` SHA:** `72923db49025f2ffc01ae10225650c9e5bd84989`
- **`NEG-11-LIVE` workflow run ID:** [`53259313466`](https://github.com/skywind-thp/depai-os/actions/runs/53259313466) (Job ID: `164934459096`)

---

## 6. Evidence References (Redacted / Zero Secrets)
- Production traffic & revision baseline: `gcloud run services describe depai` (`2027-01-02T06:12:17Z`)
- HTTP checks: `Invoke-WebRequest` on `/` (`HTTP 200`, `1232` bytes) and `/api/health` (`HTTP 200`, `status: "ok"`)
- Firebase Auth config: `GET /admin/v2/projects/poetic-abacus-499707-m2/config` (read-only)
- WIF config: `gcloud iam workload-identity-pools providers describe github` (read-only)
- Deploy SA IAM policy: `gcloud iam service-accounts get-iam-policy github-depai-deploy@...` (`etag: BwZj_cWHG3c=`)
- Prior related artifacts: [production-promotion-evidence-report.md](file:///C:/Users/hopho/.gemini/antigravity/brain/f75bb51c-dd57-4d40-a375-7a3e0b4129b5/production-promotion-evidence-report.md), [gate-2-execution-evidence-report.md](file:///C:/Users/hopho/.gemini/antigravity/brain/f75bb51c-dd57-4d40-a375-7a3e0b4129b5/gate-2-execution-evidence-report.md)

---

## 7. Scope Compliance Statement
- Zero GCP resource mutations.
- Zero IAM, role, binding, or Service Account changes.
- Zero WIF provider, attribute mapping, or attribute condition changes.
- Zero Firebase Auth Authorized Domains or Firestore Rules/data changes.
- Zero deployments, traffic updates, or rollbacks (`depai-00006-dip` = `100%`, `depai-00001-5db` = `0%` preserved).
- Zero GitHub PRs, commits, merges, Secrets, Variables, or Environment changes.
- Zero tokens, cookies, credentials, or secrets exposed.
- Automated failure rollback remains **`NOT TESTED LIVE`**.

---

## 8. Remaining Blockers & Final Closeout Status
- **`NO OPEN BLOCKERS — PHASE 7 CLOSED (WITH DOCUMENTED EVIDENCE LIMITATIONS)`.**
- **Final Acceptance:** Accepted and closed by **ChatGPT (Principal Software Architect)** — `FINAL ACCEPTANCE — APPROVED`.
- **Archived Evidence Limitations (retained permanently):**
  1. `Automated failure rollback`: `NOT TESTED LIVE`.
  2. `NEG-11 authorized repository positive test`: `BASELINE VERIFIED — LIVE POSITIVE TEST NOT REPEATED`.
  3. `NEG-11` workflow run [`53259313466`](https://github.com/skywind-thp/depai-os/actions/runs/53259313466): GitHub conclusion `failure` due to test harness assertion mismatch (`invalid_grant` vs `unauthorized_client`); STS denial accepted from actual response.
  4. `F06-B` / `F06-C`: `USER-VERIFIED` by Project Owner (no independent browser automation evidence).
- **Production baseline preserved:** `depai-00006-dip` = `100%`, `depai-00001-5db` = `0%` (manual rollback target). No further GCP, IAM, WIF, GitHub, or traffic changes required.
