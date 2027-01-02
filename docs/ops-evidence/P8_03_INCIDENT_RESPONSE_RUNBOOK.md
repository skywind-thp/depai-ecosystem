# P8-03 — Incident Response Operationalization (Read-Only Preflight & Design)

- **Status:** **`DRAFT PR #46 OPEN (UNMERGED) — STEP 3.2 CLOSED (PO APPROVED, SIMULATION ONLY); STEP 3.3 PENDING INDEPENDENT REVIEW — ZERO GCP / PRODUCTION MUTATIONS`**
- **Repository / Baseline:** `skywind-thp/depai-ecosystem` @ `19f6a4084e0e957fd20c1c746b6b21804d56d61c`
- **Production Service:** `depai` (`poetic-abacus-499707-m2` / `asia-southeast1`)
- **Active / Rollback Revisions:** `depai-00006-dip` = `100%` | `depai-00001-5db` = `0%` (`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`)
- **Upstream Dependency:** `P8-02` = **`CLOSED — ACCEPTED WITH EVIDENCE LIMITATIONS`**

---

## 1. Current-State Assessment

| Capability | Current Status | Evidence / Limitation |
| --- | --- | --- |
| Uptime Detection (`A1`) | **CONFIGURED & PASSING (`3/3` regions)** | `depai-prod-health-uptime--9U_U_Twyws` (`usa-oregon`, `eur-belgium`, `apac-singapore`) |
| 5xx / Latency / Error Alerting (`A2`–`A4`) | **CONFIGURED (`6/6` `enabled: true`)** | Alert policies created & read back; **no real incident has fired yet** |
| Notification Channel (`email`) | **CREATED — `NOT EVIDENCED` VERIFIED** | `17461402021141669859` (`phonghd90.thp@gmail.com`); **`end-to-end alert email delivery = NOT TESTED LIVE`** |
| Dashboard (`Depai Production Overview`) | **CONFIGURED (`7` widgets)** | `projects/94404530590/dashboards/36c5898d-da43-4399-9435-3234aca9a4ce` |
| Log-based Error Metrics (`2`) | **CONFIGURED — `NOT TESTED LIVE`** | `depai_app_error_count`, `depai_firestore_error_count` (syntax verified; no real errors ingested yet) |
| Manual Rollback (`depai-00001-5db`) | **`CONDITIONALLY AVAILABLE`** | **`NOT TESTED LIVE`**; automated rollback also **`NOT TESTED LIVE`** |
| Dedicated On-Call / Pager | **NOT CONFIGURED** | Solo Project Owner model (email only, no SMS/PagerDuty) |
| Incident Runbooks / Tabletop Exercise | **`COMPLETED — PO APPROVED (SIMULATION ONLY)`** | Paper/chat walkthrough (`SEV-1` & `SEV-2`) accepted; live incident response **not** yet validated |

> **Key reality check:** Created Alert Policies do **not** prove end-to-end incident response works. Until email channel verification and delivery are confirmed, **manual/scheduled checks** remain the backup detection path.

---

## 2. Incident Response Workflow

```mermaid
flowchart LR
  D["1. Detection (P8-02 alert or manual report)"] --> T["2. Triage & Declare SEV-1/2/3"]
  T --> E["3. Escalate & Assign Roles"]
  E --> C["4. Containment (Freeze deploys / isolate)"]
  C --> R["5. Recovery (Approved rollback or hotfix PR)"]
  R --> V["6. Verify (/ , /api/health, 5xx, auth)"]
  V --> P["7. Evidence Archive & Closure / PIR"]
```

---

## 3. RACI Matrix (`R01` — Resolved, Zero Conflicting R/A)

*(Project Owner is the **sole final authority** for all production/GCP decisions and designates the actual Incident Commander (IC) when a real incident occurs. **ChatGPT** is strictly an **Advisory / Architecture Review** role — **not IC, not an independently available on-call operator, and not an operational approver**. **Antigravity** executes only explicitly authorized tasks inside approved scope.)*

| Activity | ChatGPT (Advisory / Architecture Review) | PO-designated IC / Technical Lead | Ops / Antigravity | Project Owner (PO) |
| --- | :---: | :---: | :---: | :---: |
| Detect & collect read-only evidence | **C** | **C** | **R** | **I** |
| Propose SEV classification | **C** | **R** | **C** | **A** |
| Confirm `SEV-1` declaration | **C** | **C** | **C** | **A** |
| Root-cause analysis | **C** | **R** | **C** | **I** |
| Propose remediation plan | **C** | **R** | **C** | **A** |
| Approve production / GCP / freeze changes | **C** | **C** | **I** | **A** |
| Execute explicitly approved task | **I** | **C** | **R** | **A** |
| Review & close incident | **C** | **R** | **C** | **A** |

---

## 4. Impact-Based SEV Classification & Escalation Matrix (`R02` + `R05`)

> **Important (`R02`):** Alert Policies are **triage signals only**, **not** automatic severity declarations. Actual `SEV` is determined by **service/user impact, scope, duration, and recovery capability**. Alerts `A1`, `A3`, and `A4` do **not** automatically establish `SEV-1`.

| Severity | Impact-Based Criteria (Authoritative) | Typical Detection Signal *(Triage Only)* | Response Target | Escalation / Update Cadence |
| --- | --- | --- | :---: | :---: |
| **`SEV-1`** (Critical Outage) | Production unavailable or core flow broken for **all/most users**, sustained outage, or uncontained security/auth failure | **P8-02 Configured:** `A1` (`17089148741018057761`), `A2-Critical` (`6858254716027805975`) — **must be confirmed by live triage** | **`<= 15 min`** | Immediate **PO** notification; updates every **`30 min`** |
| **`SEV-2`** (Core Degraded) | Partial outage, degraded core functionality, elevated error rate or severe latency affecting a meaningful subset of users | **P8-02 Configured:** `A2-Warning` (`18262505957078949656`), `A3` (`6858254716027806460`), `A4-Critical` (`1945830701537205105`) | **`<= 30 min`** | Notify **PO** `<= 30 min`; escalate to `SEV-1` if worsening `> 30 min`; updates every **`2 hr`** |
| **`SEV-3`** (Minor / Non-critical) | Localized or non-critical issue; system remains usable with minimal impact | **P8-02 Configured:** `A4-Warning` (`10305211437728848375`). **Manual check only (NOT monitored by P8-02):** `dependencies.firestore` config drift, isolated UI bug. **Future instrumentation:** dedicated Firestore connectivity probe / config-drift alert | **Next business day** | Log GitHub issue; daily update |

---

## 5. Response Checklists by Severity

### CI/CD Freeze Governance (`R04`)
- **Who requests:** Any IC/TL/Ops may *request* a freeze during `SEV-1`/`SEV-2`.
- **Who approves:** **Project Owner only** (no automatic GitHub/workflow/branch-protection changes).
- **Who executes:** PO (or Antigravity only under explicit separate authorization) — operational freeze means **agreeing not to merge PRs or approve GitHub Environment `production` dispatches**; **no** GitHub permission or branch-protection edits.
- **How to confirm active:** Record UTC freeze announcement + confirm zero active `deploy-cloud-run.yml` runs.
- **Release condition:** Recovery targets met and **PO explicitly declares freeze lifted**.

### `SEV-1` Checklist (`R03` — Proposed Operational Targets, NOT Established SLOs)
- [ ] Confirm alert reflects real user impact (check `GET /`, `GET /api/health`, Dashboard `36c5898d...`, GCP Status Dashboard).
- [ ] Snapshot current Cloud Run traffic & active revision (`depai-00006-dip`).
- [ ] Propose `SEV-1`; **PO confirms declaration**, record UTC start timestamp.
- [ ] Request **PO-approved CI/CD freeze** (see governance above).
- [ ] Send **Initial Notice** (redacted).
- [ ] Determine whether cause is **code/revision** vs **platform/Firestore/Auth**.
- [ ] If code/revision: request **PO approval** for manual rollback to `depai-00001-5db` (**`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`** — revalidate Artifact Registry image existence and Firestore schema/Rules compatibility at incident time before executing!).
- [ ] Never grant broad IAM roles or disable Firestore Delete Protection / Rules.
- [ ] Verify recovery against **proposed operational targets** *(not established SLOs — `5xx < 1%` alone is **not** sufficient)*: verify **core user flow works**, **Firestore access via live activity + raw logs**, **Authentication if affected**, `GET /` & `/api/health` (`HTTP 200`, `status: "ok"`), target `5xx < 1%` over `15 min`, and Uptime Check regions as `300s` sampling intervals complete *(do not demand instant 3/3 before sampling catches up)*.
- [ ] Record timeline, root cause, CAPA, and obtain **PO closure sign-off** (proposed target: `>= 30 min` stable).

### `SEV-2` Checklist (`R06` — Strict Recovery Authorization Boundaries)
- [ ] Confirm breach window, actual user impact, and affected endpoint/revision from logs.
- [ ] Propose `SEV-2`; **PO confirms declaration**, record UTC timestamp (`<= 30 min`).
- [ ] Request **PO-approved** freeze of non-urgent deploys; collect redacted stack trace / metric snapshot.
- [ ] Escalate to `SEV-1` if user impact widens or stays degraded `> 30 min`.
- [ ] Recovery authorization boundary: **ChatGPT** provides advisory technical review of the fix plan (non-operational) → **PO** separately approves each production action (hotfix PR merge, canary deploy, traffic promotion, or rollback) → **Antigravity** executes **only** the approved scope. **`CANARY_ONLY` (`promote_traffic=false`) does NOT grant permission to promote traffic.**
- [ ] Verify baseline restored against proposed operational target (`>= 30 min`) and file short incident report + follow-up issue.

### `SEV-3` Checklist (`R05` — Configured vs Manual vs Future Signals)
- [ ] Check **`P8-02` configured signals** (`A4-Warning` `p95 3–8s`) against `startup_latencies` (cold start vs steady-state regression).
- [ ] Perform **manual checks** *(NOT currently monitored by P8-02 alerts)*: inspect `dependencies.firestore` config field or isolated UI reports.
- [ ] Log future instrumentation needs separately (do not claim Firestore config drift is alerted today).
- [ ] Open GitHub tracking issue with UTC timestamp and redacted snippet; fix in normal PR cycle.

---

## 6. Redacted Communication Templates

### A. Initial Incident Notice
```text
[INCIDENT] INC-YYYYMMDD-NN | SEV-<1|2|3> | STATUS: INVESTIGATING
Time (UTC): YYYY-MM-DDTHH:MM:SSZ
Service: depai (poetic-abacus-499707-m2 / asia-southeast1)
Active Revision: <revision> (100% traffic)
Trigger: <policy ID / manual report>
Impact: <brief non-sensitive summary>
Actions Underway: <triage / deploy freeze>
Next Update: <UTC timestamp>
```

### B. Status Update / Recovery Notice
```text
[UPDATE] INC-YYYYMMDD-NN | SEV-<1|2|3> | STATUS: <MITIGATING | RESOLVED>
Time (UTC): YYYY-MM-DDTHH:MM:SSZ
Action Taken: <rollback / hotfix / platform wait>
Verification: GET /=<HTTP>, /api/health=<HTTP + status>, 5xx=<pct>, Uptime=<regions passing>
Next Step: <monitoring 30m / PIR scheduled>
```
*(Strict rule: **NEVER** include tokens, OAuth codes, cookies, secrets, or user PII.)*

---

## 7. Evidence Collection & Preservation Checklist
- [ ] Exact incident ID (`INC-YYYYMMDD-NN`) and UTC timestamps for every milestone.
- [ ] Before/after Cloud Run traffic snapshot & revision digests.
- [ ] Redacted log excerpts (`textPayload` / `jsonPayload` — scrubbed of secrets/tokens/PII).
- [ ] Alert policy ID(s) that fired (or manual detection source if alerts did not fire).
- [ ] Exact recovery command(s), PR/commit SHA, and PO approval record.
- [ ] Post-recovery verification outputs (`GET /`, `/api/health`, uptime `3/3` regions).
- [ ] Classification of evidence (`executor-provided` vs `independently verified`).
- [ ] Retention target: **`24 months`** under `docs/ops-evidence/incidents/` (per `P8-05`).

---

## 8. Gap Analysis (Current Capabilities vs Operational Requirements)

| ID | Gap | Severity | Impact |
| --- | --- | :---: | --- |
| **G-01** | Email Notification Channel `verificationStatus = NOT EVIDENCED`; delivery `NOT TESTED LIVE` | **High** | Alerts may fail to reach PO during a real outage |
| **G-02** | Single human contact (no backup on-call / secondary email / SMS) | **Medium** | Delayed response if PO is unavailable |
| **G-03** | Both manual & automated rollback are `NOT TESTED LIVE` | **High** | Recovery time & compatibility of `depai-00001-5db` unproven under incident pressure |
| **G-04** | Log-based metrics have not yet incremented on real production errors | **Low** | `A3` detection remains unverified end-to-end |
| **G-05** | Tabletop exercise completed and accepted by Project Owner. Live incident response has not been validated. | **Low** | Retain lessons learned (`TT-R01`–`TT-R03`); re-evaluate after any real incident |
| **G-06** | The two P8-03 documents are present in Draft PR #46 (`docs/p8-03-incident-response-package`) but **not yet merged into `main`** | **Low** | Merge requires independent review and separate PO authorization |

---

## 9. Recommended Implementation Plan (Requires Separate Approval)

1. **Step 3.1 — Verify Email Channel (Human Action, Zero Code):** **`NOT EVIDENCED` (Pending PO)** — confirm `phonghd90.thp@gmail.com` status in Cloud Monitoring Console / inbox verification.
2. **Step 3.2 — Non-Destructive Tabletop Exercise (Zero GCP Mutations):** **`CLOSED — PO APPROVED (SIMULATION ONLY)`**.
3. **Step 3.3 — Documentation Draft PR (Reviewed Before Merge):** **`Draft PR #46 created`** (`docs/p8-03-incident-response-package`); independent review/corrections pending; **merge not authorized**.
4. **Acceptance Criteria for `GATE P8-03`:**
   - Complete RACI, SEV/Escalation matrix, checklists, and templates reviewed & accepted by ChatGPT.
   - Tabletop exercise executed & signed off by Project Owner with documented lessons learned.
   - Zero production incidents injected, zero GCP/IAM/traffic mutations.

---

## 10. Explicit Change Log (`R01`–`R06` & `TT-R01`–`TT-R03`)

| ID | Revision 2 / Final Runbook Change |
| --- | --- |
| **`R01`** | Removed conflicting `R/A` assignments in RACI (zero `R`/`A` for **ChatGPT** — `C`/`I` advisory/architecture review only, not IC/on-call/operational approver); assigned `R` for `Propose SEV classification` and `Review & close incident` to **PO-designated IC / Technical Lead** with **Project Owner** as sole `A`; **Antigravity** executes only explicitly authorized tasks. |
| **`R02`** | Rebased `SEV-1/2/3` classification on actual impact, scope, duration, and recovery capability; clarified Alert Policies (`A1`/`A3`/`A4`) are triage signals only, not automatic `SEV-1` declarations. |
| **`R03`** | Labeled `5xx < 1%`, `15 min` observation, and `30 min` stability as **proposed operational targets** (not established SLOs); accounted for `300s` Uptime Check sampling lag. |
| **`R04`** | Added explicit **CI/CD Freeze Governance** (request, PO approval, operational execution without GitHub permission edits, verification, and release condition). |
| **`R05`** | Separated `P8-02` configured signals from manual checks (`dependencies.firestore` config drift) and future instrumentation needs. |
| **`R06`** | Clarified recovery authorization boundaries for hotfix, canary, promotion, and rollback; preserved `CANARY_ONLY` (`promote_traffic=false`) and `depai-00001-5db` = `CONDITIONALLY AVAILABLE — NOT TESTED LIVE`. |
| **`TT-R01`** | `depai_firestore_error_count == 0` alone does **not** prove zero errors if the metric has no time series or no ingested data in the window — always cross-check raw Cloud Logging (`stdout`/`stderr`) and metric availability before closing an incident. |
| **`TT-R02`** | `/api/health` returning `"firestore": "configured"` indicates configuration only, **not** live DB connectivity or IAM permissions — always verify affected core user flows and Firestore logs during triage & recovery. |
| **`TT-R03`** | Verifying Artifact Registry image existence and Firestore schema/Rules compatibility **at rollback time** is mandatory — never treat an old revision as rollback-ready solely because it still exists in Cloud Run. |

---

**STOP:** Draft PR #46 (`docs/p8-03-incident-response-package`) is **OPEN, Draft, and unmerged**; documentation status and RACI wording updated per independent review. **No GCP, IAM, WIF, Firebase Auth, Firestore, Cloud Run, traffic, revision, or production mutations were performed.** Merge is **not** authorized — awaiting **ChatGPT** independent review and **PO** next instruction.
