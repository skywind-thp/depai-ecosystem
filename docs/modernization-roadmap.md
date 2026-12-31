# DePAI Ecosystem — Modernization Execution Plan

**Priority:** High  
**Execution model:** Analyze → Plan → Implement → Verify → Review  
**Working branch:** `project/architecture-modernization-plan`  
**Baseline branch:** `refactor/architecture-ui-hardening` (`9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06`, retrieved 2026-12-31)  
**PR #6 scope:** Phase 1 documentation only (architecture audit, roadmap, and `BE-001` task specification). No runtime code changes or deployments.

## Phase status and acceptance boundaries

| Phase | Scope | Current status (2026-12-31) | Acceptance boundary |
|---|---|---|---|
| Phase 0 | PR baseline & change-stream control | Baseline SHAs & CI recorded in `docs/architecture-audit.md`; merge sequence pending approval | Reproducible PR SHAs, CI evidence, and approved merge plan |
| Phase 1 | Architecture audit & technical specification | **In review (PR #6)** | Audit, evidence-backed inventory, roadmap, and `BE-001` specification only — no runtime code |
| Phase 2 (`BE-001`) | Backend modularization (`server/` + root `server.js`) | **Not started** (specification only in `docs/tasks/BE-001-backend-modularization.md`) | Begins only when an implementation PR with passing test evidence is opened and verified |
| Phases 3–7 | Frontend modularization, Page Builder review, UI/UX, QE, RC | **Not started** | Separate reviewable PRs with CI and acceptance evidence |

## Phase 0 — Repository and change-stream control

**Objective:** Establish a safe, reproducible baseline.

Tasks:
- Refresh branch heads, PR status, review comments and CI runs (exact SHAs and workflow run URLs recorded in `docs/architecture-audit.md` §3).
- Preserve PR #1 through PR #4 and PR #6; do not force-push or merge automatically.
- Reconcile the PR dependency graph: PR #1 (`9e92a11a`) is the base for PR #2 (`61453eb6`) and PR #6; PR #3 (`e72e7d3b`) and PR #4 (`9554668b`) are based on `main` (`472e335b`, while live `main` is `5bb5cc40`).
- Identify overlapping files and test scripts before integrating changes.
- Confirm no production deployment is part of this work.

Exit criteria:
- Every active PR has a recorded base/head SHA and CI status.
- A merge sequence and conflict plan are approved.
- No unreviewed change is applied to `main`.

## Phase 1 — Architecture audit and technical specification

**Objective:** Convert the repository findings into an actionable, file-level plan.

Tasks:
- Document current frontend, backend, Firebase and deployment boundaries with concrete source paths.
- Inventory API routes, Firestore collections, auth gates and page routes (labeling unverified runtime/infrastructure items as **Pending verification**).
- Define standardized target module ownership (`server/` with root `server.js` as thin entry point), dependency direction and test boundaries.
- Classify refactoring as extraction, behaviour-preserving change or functional change.
- Record risks, rollback points and acceptance criteria.

Exit criteria:
- Architecture audit, evidence-backed inventory, modernization plan and `BE-001` task specification are committed and reviewed.
- Every implementation task has a bounded scope and acceptance test.
- Phase 1 acceptance covers documentation/specification only; it does not claim Phase 2 implementation or runtime test execution.

## Phase 2 — Backend modularization

**Status:** **Not started** — `docs/tasks/BE-001-backend-modularization.md` is a task specification, not an implementation result.

**Objective:** Decouple Express app composition from process startup and domain logic using the standardized `server/` layout while keeping root `server.js` as the thin process entry point.

Tasks:
- Extract an Express app factory (`server/app.js`) and explicit server startup (`server/start.js` invoked by root `server.js`).
- Separate Firebase Admin configuration (`server/config/`), authentication, rate limiting and error handling (`server/middleware/`).
- Extract route handlers (`server/routes/`), validators/sanitizers (`server/validators/`) and domain services (`server/services/`) incrementally.
- Preserve current API paths, status codes and response contracts.
- Add request validation and integration tests without live Firebase credentials.
- Verify Cloud Run proxy trust configuration and Firestore TTL operational requirements.

Exit criteria:
- An implementation PR exists with passing CI/test evidence on its exact head SHA.
- Tests can create an app (`server/app.js`) without binding a fixed port.
- Existing API contracts remain compatible.
- API tests cover authentication, validation, authorization, persistence and failure paths.

## Phase 3 — Frontend modularization

**Objective:** Establish feature boundaries without changing user-visible behaviour unnecessarily.

Tasks:
- Separate application shell and route composition.
- Move auth, Academy, Partner/Admin and RobotOS logic into feature modules.
- Retain shared navigation, modal, dock and footer components as shared UI.
- Introduce typed design tokens and shared responsive primitives.
- Keep Firebase access behind existing client adapters.

Exit criteria:
- No circular feature dependencies.
- Route and authentication regression tests pass.
- Shared UI primitives are used consistently by migrated pages.

## Phase 4 — Page Builder integration and security review

**Objective:** Complete the Puck and GrapesJS authoring architecture.

Tasks:
- Review PR #2 against its exact base and current dependencies.
- Validate Puck component registry and data-schema boundaries.
- Test GrapesJS HTML/CSS sanitization and sandboxed rendering.
- Add API integration tests for save, preview, publish, versions and restore.
- Test admin custom-claim enforcement and public published-page access.
- Verify Firestore document/version consistency and failure handling.

Exit criteria:
- Both editors remain isolated and page engine cannot be silently changed after creation.
- Only authorized administrators can author and publish.
- Public routes expose published content only.
- Security and regression tests pass.

## Phase 5 — UI/UX and Design System

**Objective:** Apply a consistent, responsive product interface.

Tasks:
- Establish typography, colour, spacing, grid, surface and interaction tokens.
- Redesign global navigation, footer, dock and shared page frame.
- Redesign Corporate, Technology, Roadmap, About, RobotOS and Academy.
- Validate mobile, tablet and desktop layouts.
- Preserve demo-data disclosures and avoid representing simulated telemetry as live data.
- Align implementation with the Figma design source when the design file is available.

Exit criteria:
- Shared visual language across all public routes.
- No critical responsive, accessibility or navigation regressions.
- UI changes are reviewed separately from backend security changes.

## Phase 6 — Quality engineering and operational readiness

**Objective:** Make releases reproducible and observable.

Tasks:
- Consolidate test scripts and CI workflows.
- Add Firestore Emulator rules tests.
- Add API integration and frontend route/component tests.
- Add dependency and secret scanning where supported by repository policy.
- Verify build artefacts, Cloud Run configuration, Firebase Auth domains, indexes and TTL.
- Define deployment approval, smoke tests and rollback procedure.

Exit criteria:
- A single CI check validates typecheck, tests and production build.
- Security rules and critical API paths have automated regression coverage.
- Deployment readiness is documented and independently reviewable.

## Phase 7 — Final review and release candidate

**Objective:** Produce a release candidate without bypassing approval gates.

Tasks:
- Review complete diff and dependency changes.
- Run full CI on exact release candidate SHA.
- Run staging smoke and end-to-end tests.
- Review security findings and residual risks.
- Prepare release notes and rollback plan.
- Request explicit approval before production deployment or PR merge.

Exit criteria:
- All blocking findings closed or formally accepted.
- Required CI and staging checks passed.
- Release owner approves the candidate.

## AI role allocation

| Agent | Responsibility | Output |
|---|---|---|
| ChatGPT | Principal architect, coordinator, security/quality review | Audit, task specs, review findings, acceptance decision |
| Antigravity | Lead implementation agent | Code changes, tests, implementation report |
| GitHub Copilot | Pair programmer and code reviewer | Focused patches, test suggestions, review feedback |
| GitHub | Source of truth | Branches, commits, PRs and CI evidence |
| Figma | Design source of truth | Approved design system and page specifications |

## Mandatory task handoff format

Every task must include:
- Task ID and phase
- Objective and scope
- Responsible agent
- Base branch and working branch
- Files expected to change
- Behaviour that must not change
- Acceptance criteria
- Tests to run
- Risks and rollback notes

No agent may merge to main, deploy production or modify production data without explicit approval.
