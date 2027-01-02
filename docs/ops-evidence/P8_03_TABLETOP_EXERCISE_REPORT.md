# P8-03 Step 3.2 — Non-Destructive Tabletop Exercise Report

- **Status:** **`STEP 3.2 CLOSED — PO APPROVED (PAPER/CHAT SIMULATION ONLY; ZERO GCP / GITHUB / PRODUCTION MUTATIONS AT EXERCISE TIME)`**
- **Notice:** **ALL timestamps, alerts, logs, and decisions below are `SIMULATED` for exercise purposes only. They MUST NOT be presented as real production evidence.**
- **Baseline Referenced (Unchanged):** `depai-00006-dip` = `100%` | `depai-00001-5db` = `0%` (`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`) | `P8-02` = `CLOSED (WITH EVIDENCE LIMITATIONS)`
- **Constraints honored:** At the time of the tabletop exercise, zero GCP/GitHub API mutations, zero error injection, zero real emails/notifications, zero rollbacks/deployments, and zero branches/commits/PRs were performed. Subsequent documentation-only **Draft PR #46** (`docs/p8-03-incident-response-package`) was created later after separate Step 3.3 authorization (not created by the tabletop exercise itself); **PR #46 remains Draft and unmerged pending ChatGPT review (ChatGPT holds delegated authority to merge once accepted)**. Role and approval checkpoints below are aligned to the current PO → ChatGPT delegation model while preserving all `SIMULATED` timestamps, signals, and evidence limitations.

---

## Scenario 1 — `SEV-1` (`SIMULATED`: `A1` Multi-Region Uptime + `A2-Critical` 5xx `>= 5%`)

### 1.1 Simulated Timeline (UTC — `SIMULATED`)
| Time (`SIMULATED`) | Step | Actor | Action / Decision |
| --- | --- | --- | --- |
| `2027-01-03T02:00:00Z` | **1. Detection** | Monitoring (`SIMULATED`) | `A1` (`17089148741018057761`: `>=2` regions failing) & `A2-Critical` (`6858254716027805975`: 5xx `>=5%`) trigger. *(Because live email delivery is `NOT TESTED LIVE`, assume detected via manual check or simulated alert.)* |
| `2027-01-03T02:04:00Z` | **2. Evidence & Impact** | Ops (`Antigravity` — scoped task) | Read-only triage: `GET /` → `503`, `GET /api/health` → `503`, 5xx ratio `18%` (`>= 10` req/5m), active revision `depai-00006-dip` = `100%`, GCP Status Dashboard shows **no** regional outage. Core app unavailable for most users. |
| `2027-01-03T02:06:00Z` | **3. Propose & Confirm `SEV-1`** | Delegated IC / TL → **ChatGPT (Delegated Operator)** | Delegated IC proposes **`SEV-1`** based on **broad user impact + sustained 5xx**. **Governance checkpoint:** **ChatGPT** (Principal Architect / Delegated Operator) confirms `SEV-1` within standing PO delegation (no repeated per-action PO approval required inside scope) and notifies **PO** promptly. **Stop/escalation rule:** if an action exceeds delegated scope, requires a major architectural change, or lacks real credentials/tools, stop and escalate to **PO** without assuming execution. *(In simulation: ChatGPT confirms `SEV-1` at `02:09Z` and notifies PO — **SIMULATED only; does not prove real-world reachability or response time.**)* |
| `2027-01-03T02:10:00Z` | **4. Role Assignment** | **ChatGPT (Delegated Operator)** | **PO** = principal delegator & owner (retains authority to adjust/revoke delegation and approve out-of-scope/major-architecture actions); **ChatGPT** = **Principal Architect / Delegated Operator** within standing PO delegation; Technical Lead / Delegated IC = triage & root-cause coordination; **Antigravity** = executes only specific scoped tasks assigned by ChatGPT. |
| `2027-01-03T02:11:00Z` | **5. CI/CD Freeze** | **ChatGPT (Delegated Operator)** | ChatGPT approves operational freeze within delegation (halt PR merges and `deploy-cloud-run.yml` dispatches; zero unapproved GitHub permission edits). Active runs = `0`. |
| `2027-01-03T02:14:00Z` | **6. Code vs Platform** | TL + Ops | Redacted `stderr` logs show uncaught startup/request crash introduced only on a simulated new path — **not** Firestore/Auth platform outage. |
| `2027-01-03T02:18:00Z` | **7. Rollback Evaluation** | TL / Delegated IC → **ChatGPT (Delegated Operator)** | Execute production gate (`preflight → scope/risk decision → authority/tool check → execute → post-check → evidence/audit → rollback/escalation`) for `depai-00001-5db` (`asia-southeast1-docker.pkg.dev/poetic-abacus-499707-m2/cloud-run-source-deploy/depai@sha256:9f1b9640e631b7aa085cf7c673ffcb64dddceb24f15c483c1a7ee9cb87377aab`): (a) confirm image exists in AR `cloud-run-source-deploy`, (b) confirm Firestore `(default)` schema/Rules compatibility, (c) note **`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`**, (d) verify actual CLI/credential availability (never conflate delegation with technical capability). **ChatGPT approves within delegation** and assigns scoped task `--to-revisions=depai-00001-5db=100` (`SIMULATED`). |
| `2027-01-03T02:22:00Z` | **8. Recovery Verification** | Ops + TL | **Multi-signal verification** *(NOT `/api/health` alone)*: `GET /` `200`, `GET /api/health` `200 status:"ok"`, core user flow & Auth/Firestore checked, **proposed operational target** `5xx < 1%` for `15 min`, Uptime Check returns `True` once `300s` sampling catches up. |
| `2027-01-03T02:55:00Z` | **9. Closure & PIR** | Delegated IC → **ChatGPT (Delegated Operator)** | After `>= 30 min` proposed stability target, Delegated IC submits PIR draft & audit evidence; **ChatGPT approves closure within delegation, lifts freeze, and sends PIR summary to PO**. |

### 1.2 Scenario 1 Checkpoints & Evidence Checklist
- **Governance & approval checkpoints respected (`SIMULATED`):** Production execution gate followed (`preflight → scope/risk decision → authority/tool check → execute → post-check → evidence/audit → rollback/escalation`); `SEV-1` confirmation, CI/CD freeze, rollback authorization, and freeze release/closure executed under **ChatGPT** delegated authority with **PO** notification (out-of-scope/missing-tool escalations reserved for PO).
- **Simulated Communication:** Initial Notice (`INC-20270103-01`, `SEV-1`, `INVESTIGATING`) at `02:10Z` → Resolution Notice at `02:55Z` (redacted, zero tokens/PII).
- **Evidence checklist:** UTC timeline, before/after traffic snapshot, revision digests, redacted `stderr` snippet, AR image existence check, multi-signal recovery verification, delegated authorization / audit record.

---

## Scenario 2 — `SEV-2` (`SIMULATED`: `A3` Firestore `PERMISSION_DENIED` Degrading Core Function)

### 2.1 Simulated Timeline (UTC — `SIMULATED`)
| Time (`SIMULATED`) | Step | Actor | Action / Decision |
| --- | --- | --- | --- |
| `2027-01-03T04:00:00Z` | **1. Detection** | Monitoring (`SIMULATED`) | `A3` (`6858254716027806460`) fires on `depai_firestore_error_count >= 3` in `5m`. *(Simulation assumes detected; live metric increment is still `NOT TESTED LIVE`.)* |
| `2027-01-03T04:05:00Z` | **2. Scope & Impact** | Ops (`Antigravity` — scoped task) | Read-only triage: `GET /` & `/api/health` still `HTTP 200` (`dependencies.firestore: "configured"` — **does NOT prove live DB access!**). Redacted app logs show `PERMISSION_DENIED` only on one core Firestore write path; static pages & Auth still work. |
| `2027-01-03T04:08:00Z` | **3. Propose & Confirm `SEV-2`** | Delegated IC / TL → **ChatGPT (Delegated Operator)** | Delegated IC proposes **`SEV-2`** (partial core degradation, not total outage; **does not auto-escalate to `SEV-1`**). **ChatGPT confirms `SEV-2`** at `04:12Z` within standing PO delegation and notifies **PO**. *(Escalates to `SEV-1` if unmitigated `> 30 min` or spreads to all core flows.)* |
| `2027-01-03T04:16:00Z` | **4. Config Assessment** | TL + Ops | Read-only audit: (a) Runtime SA `depai-cloud-run-runtime@...` IAM bindings, (b) Firestore `(default)` Rules release vs baseline `firestore.rules`, (c) application collection/path query change. **Strict rule: NEVER grant broad IAM roles (`roles/editor`/`roles/owner`) or disable Rules!** |
| `2027-01-03T04:22:00Z` | **5. Containment & Remediation Options** | TL | Request ChatGPT-approved operational freeze on non-urgent deploys (within PO delegation). Present options: **(A)** targeted least-privilege Rule/code PR, **(B)** targeted Runtime SA IAM fix (if missing specific permission). **No unapproved or out-of-scope edits.** |
| `2027-01-03T04:28:00Z` | **6. Delegated Approval & Scoped Execution** | **ChatGPT (Delegated Operator)** | **ChatGPT** reviews Technical Lead remediation plan, runs `preflight → scope/risk decision → authority/tool check`, and approves Option A within standing PO delegation (no repeated per-action PO approval required inside scope): PR fix → CI Quality Gates + `QE-001` Emulator Suite → scoped task to **Antigravity** for `CANARY_ONLY` (`promote_traffic=false`) → health & functional post-checks → **explicit ChatGPT promotion step** to shift traffic *(escalate to **PO** only if out-of-scope, major architectural change, or credentials/tools missing)*. |
| `2027-01-03T04:55:00Z` | **7. Recovery Verification** | Ops + TL | Confirm zero new `PERMISSION_DENIED` errors in **raw `stdout`/`stderr` logs** (not relying on `depai_firestore_error_count == 0` alone — **`TT-R01`**) for **`>= 30 min`** (proposed operational target), confirm affected core user flow works cleanly (**`TT-R02`**), confirm `GET /` & `/api/health` remain `200`, and verify metric availability alongside log check. |
| `2027-01-03T05:30:00Z` | **8. Closure & Follow-Up** | Delegated IC → **ChatGPT (Delegated Operator)** | ChatGPT approves closure within delegation and notifies PO; log follow-up issue to consider a lightweight read-only Firestore connectivity check (future instrumentation). |

---

## 3. Gaps & Lessons Learned Discovered During Tabletop

| ID | Gap / Observation | Impact | Recommended Follow-Up (Delegated / Scoped Gate) |
| --- | --- | --- | --- |
| **TT-01** | **Out-of-scope / missing-credential escalation or PO-unreachable scenario** blocks actions outside ChatGPT's delegation or technical access (and solo email contact has no secondary pager) | Extended downtime for out-of-scope/major-architecture decisions or if required credentials/tools are unavailable | Define optional backup human contact / secondary alert channel outside email and verify tool/credential readiness beforehand |
| **TT-02** | **Email channel verification** (`17461402021141669859`) still `NOT EVIDENCED` & delivery `NOT TESTED LIVE` | Real `A1`/`A2`/`A3` alerts may not reach PO | Complete `Step 3.1` email verification in Cloud Monitoring Console |
| **TT-03** | **Manual rollback** (`depai-00001-5db`) `NOT TESTED LIVE`; AR image presence must be verified at incident time | Uncertainty in actual recovery time | Track under `P8-04` (any live test requires explicit **ChatGPT** delegated execution gate and verified tool/credential access) |
| **TT-04** | `/api/health` shows `"firestore": "configured"` even during a simulated `PERMISSION_DENIED` outage | False confidence if checked alone | Always inspect app logs + core flow during triage (as documented in `P8-03`) |
| **TT-05** | `depai_firestore_error_count` live increment is `NOT TESTED LIVE` | Relying solely on `A3` carries detection lag risk | Retain periodic manual log review until naturally verified |

---

## 4. Exercise Conclusion & Sign-Off Status
- **Both scenarios (`SEV-1` & `SEV-2`) completed** cleanly on paper/chat (`SIMULATED` only).
- **Zero unauthorized actions assumed**; all governance checkpoints and delegation boundaries respected (updated to reflect standing PO → ChatGPT delegation while preserving simulation-only exercise history).
- **PO Sign-off:** **`APPROVED — STEP 3.2 CLOSED (SIMULATION ONLY)`**.
- **STOP (Historical & Current Status):** The exercise STOP (*do not create branch, commit, or PR until explicitly authorized*) applied at **Step 3.2** exercise completion, with zero GCP/GitHub/production mutations performed during the exercise. Subsequently, the documentation-only **Step 3.3 Draft PR #46** (`docs/p8-03-incident-response-package`) was **separately authorized and opened** (not created by the tabletop exercise itself). **PR #46 remains Draft and unmerged pending ChatGPT review (ChatGPT holds delegated authority to merge PR #46 once accepted; Antigravity does not merge or mutate production without an explicit scoped task).** Production remains unchanged (`depai-00006-dip` = `100%`, `depai-00001-5db` = `0%`).
