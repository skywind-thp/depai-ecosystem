# QE-003 – CI/CD Quality Gates (Phase 6)

**Baseline:** `feature/grapesjs-puck-page-builder` (`ccb5ef559a6a84db487c79254b7b0f2032d08690`)  
**Scope:** CI workflows and quality-gate governance documentation only. No production code (`server/**`, `src/**`), `firestore.rules`, `package.json`, or `package-lock.json` changes. No automatic mutation of GitHub branch protection rules.

## Baseline Gaps Identified

1. **Fragmented PR triggers:** `.github/workflows/quality.yml` only ran on PRs targeting `main` and pushes to `main`/`refactor/**`, skipping PRs targeting `feature/grapesjs-puck-page-builder`, `phase-4-*`, or `qe/**`.
2. **Unsafe lockfile mutation in CI:** `.github/workflows/page-builder-validation.yml` requested `permissions: contents: write`, checked out `github.head_ref`, regenerated `package-lock.json`, and pushed auto-commits back to the branch — violating exact-commit testing and lockfile determinism.
3. **Node version drift:** `quality.yml` used `24.12.0`, `page-builder-validation.yml` used `24`, while QE-001/QE-002 emulator workflows use Node `22`.
4. **Missing audit artifacts:** No structured JSON summary or `npm audit --omit=dev` report was archived for merge audits.
5. **Unprotected branches:** Read-only API inspection confirmed both `main` and `feature/grapesjs-puck-page-builder` currently return `404 Branch not protected`.

## Changes Implemented in QE-003

- **`.github/workflows/quality.yml`:**
  - Broadened triggers to all `pull_request` events (`opened`, `synchronize`, `reopened`, `ready_for_review`), pushes to `main`, `refactor/**`, `feature/**`, `qe/**`, and `workflow_dispatch`.
  - Enforced `permissions: contents: read` and standardized on Node `22` with strict `npm ci`.
  - Added read-only `npm audit --omit=dev --json` capture (non-blocking reporting pending triage of baseline vulnerabilities).
  - Emits `docs/qe/evidence/qe-003-quality-summary.json` recording `testedSha`, `prHeadSha`, `prBaseRef`, `runUrl`, `nodeVersion`, step outcomes, and vulnerability counts.
  - Uploads `qe-003-quality-evidence` artifact with `retention-days: 30`.
- **`.github/workflows/page-builder-validation.yml`:**
  - Removed `contents: write`, `persist-credentials: true`, `github.head_ref` checkout override, lockfile regeneration, and auto-commit/push steps.
  - Standardized on `permissions: contents: read`, Node `22`, strict `npm ci`, and `npm run check`.

## Recommended Required Status Checks (Manual Repo-Admin Step)

Configure Branch Protection / Rulesets on `main` and `feature/grapesjs-puck-page-builder`:

| Required Check Name | Source Workflow | Trigger Scope |
| --- | --- | --- |
| `Typecheck, smoke tests and production build` | `.github/workflows/quality.yml` | All PRs |
| `Firestore Rules Emulator Tests (QE-001)` | `.github/workflows/qe-firestore-rules.yml` (PR #17) | PRs touching `firestore.rules` or QE-001 files |
| `API Integration Tests (QE-002)` | `.github/workflows/qe-api-integration.yml` (PR #19) | PRs touching `server/**`, `package*.json`, `firestore.rules`, or QE-002 files |

Additional recommended branch-protection settings:
- Require a pull request before merging (minimum 1 approval).
- Require status checks to pass **and** require branches to be up to date before merging.
- Dismiss stale pull request approvals when new commits are pushed.
- Block force pushes and branch deletions.

## Audit & Merge Verification Checklist

Before approving any merge to `main` or integration branches:
1. Confirm CI checks passed on the **exact PR head SHA** (`prHeadSha`).
2. Confirm `qe-003-quality-evidence` (and QE-001/QE-002 artifacts when applicable) are uploaded and linked in the PR.
3. Review `qe-003-npm-audit.json` if new production vulnerabilities appear.
4. Keep PRs Draft until independent review (ChatGPT + GitHub Copilot if enabled) is reconciled.
