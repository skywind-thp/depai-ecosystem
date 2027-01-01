# QE-003 – CI/CD Quality Gates (Phase 6)

**Baseline:** `feature/grapesjs-puck-page-builder` (`ccb5ef559a6a84db487c79254b7b0f2032d08690`)  
**Scope:** CI workflows and quality-gate governance documentation only. No production code (`server/**`, `src/**`), `firestore.rules`, `package.json`, or `package-lock.json` changes. No automatic mutation of GitHub branch protection rules.

## Baseline Gaps Addressed

1. **Fragmented PR triggers (`quality.yml`):** Now runs on all `pull_request` events (`opened`, `synchronize`, `reopened`, `ready_for_review`), pushes to `main`, `refactor/**`, `feature/**`, `qe/**`, and `workflow_dispatch`.
2. **Exact PR head SHA verification (`QE3-01`):** Explicitly checks out `github.event.pull_request.head.sha || github.sha`, hard-fails if `git rev-parse HEAD` does not match, and records `prHeadSha`, `githubEventSha`, and `testedSha` separately in `docs/qe/evidence/qe-003-quality-summary.json`.
3. **Node runtime assumption (`QE3-02`):** No `Dockerfile`, `.nvmrc`, `.node-version`, `cloudbuild.yaml`, `apphosting.yaml`, or `package.json#engines` exists in the repository. **Node `22` is used solely as a proposed CI baseline** — not claimed as verified for production Cloud Run. Repository-owner confirmation of the deployed Cloud Run runtime remains an operational follow-up.
4. **Duplicate workflow retired (`QE3-03`):** Deleted `.github/workflows/page-builder-validation.yml` (which previously used `permissions: contents: write`, overrode `github.head_ref`, regenerated `package-lock.json`, and pushed auto-commits). `quality.yml` is the single canonical check: `Typecheck, smoke tests and production build`.
5. **Supply-chain hardening:** Third-party actions in `quality.yml` are pinned to verified full 40-character commit SHAs:
   - `actions/checkout@11d5960a326750d5838078e36cf38b85af677262` (`v4`)
   - `actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020` (`v4`)
   - `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02` (`v4`)
   - `npm audit --omit=dev --json` is read-only / report-only until a vulnerability severity/SLA policy is approved.
6. **Evidence retention:** Always uploads `qe-003-quality-evidence` (`retention-days: 30`), capturing `jobStatus` so failed/incomplete runs are never confused with successful runs.

## Required Checks & Branch Protection Sequencing (`QE3-04`, Manual Repo-Admin Step)

Both `main` and `feature/grapesjs-puck-page-builder` are currently unprotected (`HTTP 404`). Do **not** enable QE-001 or QE-002 as required checks until their workflow files are merged onto the protected target branch **and** have passed there.

| Required Check Name | Workflow | Enablement Condition |
| --- | --- | --- |
| `Typecheck, smoke tests and production build` | `.github/workflows/quality.yml` | After PR #20 merges |
| `Firestore Rules Emulator Tests (QE-001)` | `.github/workflows/qe-firestore-rules.yml` (PR #17) | After PR #17 merges AND `pull_request.paths` removed or always-running aggregator added |
| `API Integration Tests (QE-002)` | `.github/workflows/qe-api-integration.yml` (PR #19) | After PR #19 merges AND `pull_request.paths` removed or always-running aggregator added |

Recommended manual branch-protection settings:
- Require pull request before merging (≥1 approval), dismiss stale approvals, require branches up to date, block force pushes and branch deletions.
- Keep **PR head validation** (`prHeadSha`) distinct from **synthetic merge-result validation** (`githubEventSha`).
