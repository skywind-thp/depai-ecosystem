# P8-03 Step 3.2 — Non-Destructive Tabletop Exercise Report

- **Status:** **`STEP 3.2 CLOSED — PO APPROVED (PAPER/CHAT SIMULATION ONLY; ZERO GCP / GITHUB / PRODUCTION MUTATIONS AT EXERCISE TIME)`**
- **Notice:** **ALL timestamps, alerts, logs, and decisions below are `SIMULATED` for exercise purposes only. They MUST NOT be presented as real production evidence.**
- **Baseline Referenced (Unchanged):** `depai-00006-dip` = `100%` | `depai-00001-5db` = `0%` (`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`) | `P8-02` = `CLOSED (WITH EVIDENCE LIMITATIONS)`
- **Constraints honored:** At the time of the tabletop exercise, zero GCP/GitHub API mutations, zero error injection, zero real emails/notifications, zero rollbacks/deployments, and zero branches/commits/PRs were performed. Subsequent documentation-only **Draft PR #46** (`docs/p8-03-incident-response-package`) was created later after separate Step 3.3 authorization (not created by the tabletop exercise itself); **merge is not authorized**.

---

## Scenario 1 — `SEV-1` (`SIMULATED`: `A1` Multi-Region Uptime + `A2-Critical` 5xx `>= 5%`)

### 1.1 Simulated Timeline (UTC — `SIMULATED`)
| Time (`SIMULATED`) | Step | Actor | Action / Decision |
| --- | --- | --- | --- |
| `2027-01-03T02:00:00Z` | **1. Detection** | Monitoring (`SIMULATED`) | `A1` (`17089148741018057761`: `>=2` regions failing) & `A2-Critical` (`6858254716027805975`: 5xx `>=5%`) trigger. *(Because live email delivery is `NOT TESTED LIVE`, assume detected via manual check or simulated alert.)* |
| `2027-01-03T02:04:00Z` | **2. Evidence & Impact** | Ops (`Antigravity`) | Read-only triage: `GET /` → `503`, `GET /api/health` → `503`, 5xx ratio `18%` (`>= 10` req/5m), active revision `depai-00006-dip` = `100%`, GCP Status Dashboard shows **no** regional outage. Core app unavailable for most users. |
| `2027-01-03T02:06:00Z` | **3. Propose & Confirm `SEV-1`** | PO-designated Incident Commander (IC) → **PO** | PO-designated IC proposes **`SEV-1`** based on **broad user impact + sustained 5xx**. **Wait checkpoint:** if PO does *not* respond within the `15 min` target, **no actor (including Advisory/Ops)** may approve rollback or traffic changes — keep collecting read-only evidence and retry notifying PO. *(In simulation: PO responds at `02:09Z` and confirms `SEV-1` — **SIMULATED only; does not prove real-world reachability or response time.**)* |
| `2027-01-03T02:10:00Z` | **4. Role Assignment** | **PO** | **PO** = sole final authority for production decisions and designates the actual Incident Commander (IC); **PO-designated IC** coordinates simulated incident decisions; **ChatGPT** = **Advisory / Architecture Review only** (not IC, not on-call, and not an operational approver); Technical Lead = root-cause review; Antigravity = read-only triage & explicitly authorized execution. |
| `2027-01-03T02:11:00Z` | **5. CI/CD Freeze** | **PO** | PO approves operational freeze (no PR merges, no `deploy-cloud-run.yml` dispatches; zero GitHub permission edits). Active runs = `0`. |
| `2027-01-03T02:14:00Z` | **6. Code vs Platform** | TL + Ops | Redacted `stderr` logs show uncaught startup/request crash introduced only on a simulated new path — **not** Firestore/Auth platform outage. |
| `2027-01-03T02:18:00Z` | **7. Rollback Evaluation** | TL / PO-designated IC → **PO** | Check pre-rollback conditions for `depai-00001-5db` (`asia-southeast1-docker.pkg.dev/poetic-abacus-499707-m2/cloud-run-source-deploy/depai@sha256:9f1b9640e631b7aa085cf7c673ffcb64dddceb24f15c483c1a7ee9cb87377aab`): (a) confirm image exists in AR `cloud-run-source-deploy`, (b) confirm Firestore `(default)` schema/Rules compatibility, (c) note **`CONDITIONALLY AVAILABLE — NOT TESTED LIVE`**. **PO explicitly approves** `--to-revisions=depai-00001-5db=100` (`SIMULATED`). |
| `2027-01-03T02:22:00Z` | **8. Recovery Verification** | Ops + TL | **Multi-signal verification** *(NOT `/api/health` alone)*: `GET /` `200`, `GET /api/health` `200 status:"ok"`, core user flow & Auth/Firestore checked, **proposed operational target** `5xx < 1%` for `15 min`, Uptime Check returns `True` once `300s` sampling catches up. |
| `2027-01-03T02:55:00Z` | **9. Closure & PIR** | PO-designated IC → **PO** | After `>= 30 min` proposed stability target, PO-designated IC submits PIR draft; **PO approves closure & lifts freeze**. |

### 1.2 Scenario 1 Checkpoints & Evidence Checklist
- **Approval checkpoints respected:** SEV-1 confirmation (PO), CI/CD freeze (PO), rollback command (PO), freeze release & closure (PO).
- **Simulated Communication:** Initial Notice (`INC-20270103-01`, `SEV-1`, `INVESTIGATING`) at `02:10Z` → Resolution Notice at `02:55Z` (redacted, zero tokens/PII).
- **Evidence checklist:** UTC timeline, before/after traffic snapshot, revision digests, redacted `stderr` snippet, AR image existence check, multi-signal recovery verification, PO sign-off.

---

## Scenario 2 — `SEV-2` (`SIMULATED`: `A3` Firestore `PERMISSION_DENIED` Degrading Core Function)

### 2.1 Simulated Timeline (UTC — `SIMULATED`)
| Time (`SIMULATED`) | Step | Actor | Action / Decision |
| --- | --- | --- | --- |
| `2027-01-03T04:00:00Z` | **1. Detection** | Monitoring (`SIMULATED`) | `A3` (`6858254716027806460`) fires on `depai_firestore_error_count >= 3` in `5m`. *(Simulation assumes detected; live metric increment is still `NOT TESTED LIVE`.)* |
| `2027-01-03T04:05:00Z` | **2. Scope & Impact** | Ops (`Antigravity`) | Read-only triage: `GET /` & `/api/health` still `HTTP 200` (`dependencies.firestore: "configured"` — **does NOT prove live DB access!**). Redacted app logs show `PERMISSION_DENIED` only on one core Firestore write path; static pages & Auth still work. |
| `2027-01-03T04:08:00Z` | **3. Propose & Confirm `SEV-2`** | PO-designated Incident Commander (IC) → **PO** | PO-designated IC proposes **`SEV-2`** (partial core degradation, not total outage; **does not auto-escalate to `SEV-1`**). **PO confirms `SEV-2`** at `04:12Z`. *(Escalates to `SEV-1` if unmitigated `> 30 min` or spreads to all core flows.)* |
| `2027-01-03T04:16:00Z` | **4. Config Assessment** | TL + Ops | Read-only audit: (a) Runtime SA `depai-cloud-run-runtime@...` IAM bindings, (b) Firestore `(default)` Rules release vs baseline `firestore.rules`, (c) application collection/path query change. **Strict rule: NEVER grant broad IAM roles (`roles/editor`/`roles/owner`) or disable Rules!** |
| `2027-01-03T04:22:00Z` | **5. Containment & Remediation Options** | TL | Request PO operational freeze on non-urgent deploys. Present options: **(A)** targeted least-privilege Rule/code PR, **(B)** targeted Runtime SA IAM fix (if missing specific permission). **No unilateral edits.** |
| `2027-01-03T04:28:00Z` | **6. Explicit PO Approval** | **PO** | **PO reviews Technical Lead remediation plan (with ChatGPT advisory review) and separately approves Option A:** PR fix → CI Quality Gates + `QE-001` Emulator Suite → `CANARY_ONLY` (`promote_traffic=false`) → health & functional check → **separate PO approval** to promote traffic. |
| `2027-01-03T04:55:00Z` | **7. Recovery Verification** | Ops + TL | Confirm zero new `PERMISSION_DENIED` errors in **raw `stdout`/`stderr` logs** (not relying on `depai_firestore_error_count == 0` alone — **`TT-R01`**) for **`>= 30 min`** (proposed operational target), confirm affected core user flow works cleanly (**`TT-R02`**), confirm `GET /` & `/api/health` remain `200`, and verify metric availability alongside log check. |
| `2027-01-03T05:30:00Z` | **8. Closure & Follow-Up** | PO-designated IC → **PO** | PO approves closure; log follow-up issue to consider a lightweight read-only Firestore connectivity check (future instrumentation, separate approval). |

---

## 3. Gaps & Lessons Learned Discovered During Tabletop

| ID | Gap / Observation | Impact | Recommended Follow-Up (Separate Approval) |
| --- | --- | --- | --- |
| **TT-01** | **PO-unresponsive scenario** leaves `SEV-1` recovery blocked (by design — no AI auto-approval) | Extended downtime if PO is asleep/unreachable | Define optional backup human contact / secondary alert channel outside email |
| **TT-02** | **Email channel verification** (`17461402021141669859`) still `NOT EVIDENCED` & delivery `NOT TESTED LIVE` | Real `A1`/`A2`/`A3` alerts may not reach PO | Complete `Step 3.1` email verification in Cloud Monitoring Console |
| **TT-03** | **Manual rollback** (`depai-00001-5db`) `NOT TESTED LIVE`; AR image presence must be verified at incident time | Uncertainty in actual recovery time | Track under `P8-04` (separate approval required for any live test) |
| **TT-04** | `/api/health` shows `"firestore": "configured"` even during a simulated `PERMISSION_DENIED` outage | False confidence if checked alone | Always inspect app logs + core flow during triage (as documented in `P8-03`) |
| **TT-05** | `depai_firestore_error_count` live increment is `NOT TESTED LIVE` | Relying solely on `A3` carries detection lag risk | Retain periodic manual log review until naturally verified |

---

## 4. Exercise Conclusion & Sign-Off Status
- **Both scenarios (`SEV-1` & `SEV-2`) completed** cleanly on paper/chat (`SIMULATED` only).
- **Zero unauthorized actions assumed**; all PO approval checkpoints respected.
- **PO Sign-off:** **`APPROVED — STEP 3.2 CLOSED (SIMULATION ONLY)`**.
- **STOP (Historical & Current Status):** The exercise STOP (*do not create branch, commit, or PR until explicitly authorized*) applied at **Step 3.2** exercise completion, with zero GCP/GitHub/production mutations performed during the exercise. Subsequently, the documentation-only **Step 3.3 Draft PR #46** (`docs/p8-03-incident-response-package`) was **separately authorized and opened** (not created by the tabletop exercise itself). **PR #46 remains Draft and unmerged; no merge is authorized.** Production remains unchanged (`depai-00006-dip` = `100%`, `depai-00001-5db` = `0%`).
