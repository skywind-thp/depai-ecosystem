# DePAI Ecosystem — Architecture Audit

**Audit date:** 2026-12-31  
**Baseline retrieved:** 2026-12-31 (UTC)  
**Repository:** https://github.com/skywind-thp/depai-ecosystem  
**Audit scope & phase boundary:** Phase 1 deliverable — architecture audit and technical specification only. No runtime code changes, merges to `main`, or production deployments are part of this PR. Phase 2 (`BE-001`) remains **not started** until an implementation PR with test evidence is opened and verified.  
**Status:** Evidence-backed Phase 1 audit; not a production security certification.

## 1. Executive summary

DePAI Ecosystem is a React single-page application backed by an Express API and Firebase services. The existing stack is suitable for the current product scope. A wholesale framework replacement or immediate microservice split is not justified.

The recommended direction is incremental modularization:
- retain React 19, TypeScript, Vite 6 and Tailwind CSS 4;
- retain Express 4 and Firebase Admin SDK;
- extract backend composition, routes, middleware, validators and services into `server/` while keeping root `server.js` as a thin process entry point;
- organize frontend code by feature while preserving shared UI primitives;
- keep Puck and GrapesJS isolated by schema, renderer and persistence adapter;
- establish repeatable automated tests (including Firestore Emulator rules tests) and consolidated CI gates before production changes.

No change to `main` or production deployment is part of this audit.

## 2. Current technology and architecture

Verified from repository files on PR #1 head (`refactor/architecture-ui-hardening` @ `9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06`) and PR #2 draft head (`feature/grapesjs-puck-page-builder` @ `61453eb6b753a27c8af737b0f893526ac59fb294`):

| Layer | Verified implementation | Concrete source paths |
|---|---|---|
| Frontend | React 19, TypeScript, Vite 6 (`package.json`, `vite.config.ts`) | `src/main.tsx`, `src/App.tsx`, `src/pages/`, `src/components/`, `src/context/`, `src/data/` |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) | `package.json`, `vite.config.ts`, `src/index.css` |
| Routing | Hash-based route resolution (`window.location.hash`) | `src/App.tsx` |
| Authentication | Firebase Authentication (Google Sign-In popup) | `src/lib/firebase.ts`, `src/context/AuthContext.tsx`, `firebase-applet-config.json` |
| Client data | Cloud Firestore Web SDK | `src/lib/firebase.ts`, `src/context/AuthContext.tsx`, `src/pages/AuthGatePages.tsx` |
| Backend | Express 4 single-file ESM server (`"type": "module"`) | `server.js`, `package.json` |
| Server data/auth | Firebase Admin SDK modular imports (`firebase-admin/app`, `auth`, `firestore`) | `server.js`, `firebase-applet-config.json`, `.firebaserc` |
| Rules & schema | Firestore Security Rules + entity blueprint | `firestore.rules`, `firebase-blueprint.json` |
| Hosting/runtime | Google Cloud Run (`K_SERVICE` / `PORT` binding in `server.js`) | `server.js`, `.firebaserc` (live Cloud Run config: **Pending verification**) |
| Page authoring (proposed) | Puck (`@puckeditor/core`) + GrapesJS (`grapesjs`) in PR #2 | `src/pages/BuilderPage.tsx`, `src/pages/PublishedPage.tsx`, `src/features/page-builder/`, `src/features/core-ui/`, `server.js` (PR #2) |

## 3. Reproducible PR baseline and CI evidence

All branch SHAs, PR states and workflow runs below were retrieved directly from GitHub on **2026-12-31 (UTC)**.
At retrieval time, `origin/main` is at `5bb5cc40791c879f0c8268de4f9734c4ab894b6a` (`Add AI task issue template`), one commit ahead of the `472e335b255293b5cd5c7434715915df97a8bf8d` base recorded on PR #1, PR #3 and PR #4.

| PR | Branch (`head` -> `base`) | State | Base SHA | Head SHA (retrieved 2026-12-31) | CI evidence tied to exact head SHA |
|---|---|---|---|---|---|
| #1 | `refactor/architecture-ui-hardening` -> `main` | Open, mergeable | `472e335b255293b5cd5c7434715915df97a8bf8d` | `9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06` | `Quality gates` (`.github/workflows/quality.yml` — typecheck, repository smoke tests, build): **SUCCESS** on `pull_request` ([run 52992608840](https://github.com/skywind-thp/depai-ecosystem/actions/runs/52992608840)) and `push` ([run 52992604712](https://github.com/skywind-thp/depai-ecosystem/actions/runs/52992604712)) |
| #2 | `feature/grapesjs-puck-page-builder` -> `refactor/architecture-ui-hardening` | Open draft, mergeable | `9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06` | `61453eb6b753a27c8af737b0f893526ac59fb294` | `Page Builder validation` (`.github/workflows/page-builder-validation.yml` — `npm run check`): **SUCCESS** on `pull_request` ([run 52996668272](https://github.com/skywind-thp/depai-ecosystem/actions/runs/52996668272)) and `push` ([run 52996661983](https://github.com/skywind-thp/depai-ecosystem/actions/runs/52996661983)) |
| #3 | `automatic-adventure` -> `main` | Open, mergeable | `472e335b255293b5cd5c7434715915df97a8bf8d` | `e72e7d3bd2edbba5b0e6d46d714095bb0c25d4cb` | No workflow runs (`main` base `472e335b` has no workflow); documentation-only (`AGENTS.md`) |
| #4 | `cautious-adventure` -> `main` | Open, mergeable | `472e335b255293b5cd5c7434715915df97a8bf8d` | `9554668b6f95258bbeff9ec32915e046bb56d46a` | No workflow runs (`main` base `472e335b` has no workflow); modifies `package.json` and adds `test/server.test.js` |
| #6 | `project/architecture-modernization-plan` -> `refactor/architecture-ui-hardening` | Open, mergeable | `9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06` | `b10f98288106cf8a14d428d320c027ee170b7009` (re-reviewed REV-001 head; see live PR #6 head on GitHub for this SHA-table update commit) | **CI not triggered / runtime tests not applicable** (documentation-only; `.github/workflows/quality.yml` only triggers on `push` to `main`/`refactor/**` and `pull_request` to `main`). Do not treat missing CI runs as a passed check. |

**Historical note (PR #6):** The initial reviewed PR #6 head was `3ccd454cb773e236f1c6f1bb3f3bd776f4473498`, superseded by the REV-001 re-reviewed head `b10f98288106cf8a14d428d320c027ee170b7009`. Because a Git commit cannot embed its own future SHA, the live PR #6 head SHA in GitHub PR metadata is authoritative for the commit recording this table update.

PR state and CI evidence are point-in-time snapshots for the exact SHAs above and must be refreshed before any implementation or merge. PR #4 must not be merged independently without reconciling its `package.json` test script and test harness (`test/server.test.js`) with PR #1 (`scripts/repository-smoke.test.mjs`). PR #2 must be re-verified against its exact PR #1 base whenever PR #1 changes.

## 4. Evidence-backed repository inventory

### 4.1 Frontend routes

#### Baseline on PR #1 (`9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06`, `src/App.tsx`)

| Hash route | Component | Source path | Auth / data interaction |
|---|---|---|---|
| `#/corporate` (default fallback) | `CorporatePage` | `src/pages/CorporatePage.tsx` | Public; static/demo data with `DataNotice` |
| `#/tech` | `TechPage` | `src/pages/TechPage.tsx` | Public; static/demo data with `DataNotice` |
| `#/roadmap` | `RoadmapPage` | `src/pages/RoadmapPage.tsx` | Public; static/demo data with `DataNotice` |
| `#/about` | `AboutPage` | `src/pages/AboutPage.tsx` | Public; submits `POST /api/contact` (attaches Firebase Bearer token when signed in) |
| `#/os` | `RobotOSPage` | `src/pages/RobotOSPage.tsx` | Public; simulated/demo telemetry with `DataNotice` |
| `#/academy` | `AcademyPage` | `src/pages/AcademyPage.tsx` | Public; reads `useAuth()` profile; demo interactions do not persist XP/quiz scores |
| `#/partner` | `PartnerGatePage` | `src/pages/AuthGatePages.tsx` | Prompts Google Sign-In; reads own `partner_requests` via Firestore client `onSnapshot`; submits `POST /api/partner-requests` |
| `#/admin` | `AdminGatePage` | `src/pages/AuthGatePages.tsx` | Prompts Google Sign-In; checks server admin claim via `GET /api/admin/me` |

#### Proposed additions in PR #2 (`61453eb6b753a27c8af737b0f893526ac59fb294`, `src/App.tsx`)

| Hash route | Component | Source path | Auth / data interaction |
|---|---|---|---|
| `#/builder` | `BuilderPage` | `src/pages/BuilderPage.tsx` | Admin UI for Puck and GrapesJS; sends Firebase Bearer token to `/api/page-builder/*` |
| `#/page?slug=<slug>` | `PublishedPage` | `src/pages/PublishedPage.tsx` | Public; fetches `GET /api/public/pages/:slug` and renders Puck or sandboxed GrapesJS output |
| Core routes matched by `getCoreTemplate(route)` | `PuckPageRenderer` | `src/App.tsx`, `src/features/core-ui/index.ts`, `src/features/page-builder/puck/renderer.tsx` | Public; composes selected core routes from static Core UI Puck templates |

### 4.2 Backend API routes and methods

#### Baseline on PR #1 (`9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06`, `server.js`)

Global Express middleware: `app.disable('x-powered-by')`, `app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false)`, `express.json({ limit: '32kb', strict: true })`.

| Method & path | Source location | Rate limit | Auth gate | Persistence / response contract |
|---|---|---|---|---|
| `GET /api/health` | `server.js:101-110` | None | Public | `Cache-Control: no-store`; returns `{ status, service, version, dependencies: { firestore }, timestamp }` |
| `POST /api/contact` | `server.js:112-137` | `max: 8 / 60s` (`_api_rate_limits`) | Optional Bearer ID token (`getVerifiedUser`) | Creates `contact_inquiries/{ticketId}` (`ownerId: decoded?.uid \|\| 'server-api'`); `201` on success, `400`/`503`/`500` on validation/availability/write error |
| `POST /api/progress` | `server.js:141-147` | None | Disabled endpoint | `Cache-Control: no-store`; always returns `410` (`PROGRESS_VERIFICATION_UNAVAILABLE`); no Firestore write |
| `POST /api/partner-requests` | `server.js:149-171` | `max: 10 / 60s` (`_api_rate_limits`) | Required Bearer ID token (`401`) + `decoded.email_verified === true` (`403`) | Validates `nodeId` (`^[a-zA-Z0-9._-]{1,80}$`); creates doc in `partner_requests`; `201` on success |
| `GET /api/my-requests` | `server.js:173-190` | `max: 60 / 60s` (`_api_rate_limits`) | Required Bearer ID token (`401`) | Queries `contact_inquiries` and `partner_requests` by `ownerId == decoded.uid` (`limit(20)` each) |
| `GET /api/admin/me` | `server.js:192-197` | `max: 30 / 60s` (`_api_rate_limits`) | Required Bearer ID token (`401`) + `decoded.admin === true` (`403`) | Returns `{ ok: true, uid }` |
| `USE /api` & `GET *` | `server.js:199-203` | None | Public | Unknown `/api/*` returns `404` JSON; static `dist/` + SPA `dist/index.html` fallback |

#### Proposed additions in PR #2 (`61453eb6b753a27c8af737b0f893526ac59fb294`, `server.js`)

In PR #2, `express.json` limit increases from `32kb` to `1mb` (`server.js:38`). Admin Page Builder routes share `pageBuilderAdmin` (`requirePageBuilderAdmin()` at `server.js:337-346`), which enforces non-revoked Firebase ID token (`401`), `decoded.admin === true` (`403`) and `adminDb` availability (`503`).

| Method & path | Source location (PR #2) | Rate limit | Auth gate | Persistence / behaviour |
|---|---|---|---|---|
| `GET /api/page-builder/pages` | `server.js:351` | `max: 60 / 60s` | `pageBuilderAdmin` | Lists up to 100 docs from `page_builder_pages` ordered by `updatedAt desc` |
| `GET /api/page-builder/pages/:slug` | `server.js:364` | `max: 60 / 60s` | `pageBuilderAdmin` | Reads `page_builder_pages/{slug}` (`404` if missing) |
| `POST /api/page-builder/preview` | `server.js:377` | `max: 30 / 60s` | `pageBuilderAdmin` | Sanitizes and returns `grapesjs` `{ html, css }` preview; no Firestore write |
| `POST /api/page-builder/pages/:slug/save` | `server.js:387` | `max: 30 / 60s` | `pageBuilderAdmin` | Transactional draft save to `page_builder_pages/{slug}` + `versions/{paddedVersion}`; returns `409` on engine change |
| `POST /api/page-builder/pages/:slug/publish` | `server.js:422` | `max: 15 / 60s` | `pageBuilderAdmin` | Transactional publish to `page_builder_pages/{slug}` + `versions/{paddedVersion}`; returns `409` on engine change |
| `GET /api/page-builder/pages/:slug/versions` | `server.js:457` | `max: 60 / 60s` | `pageBuilderAdmin` | Reads up to 50 docs from `page_builder_pages/{slug}/versions` ordered by `version desc` |
| `POST /api/page-builder/pages/:slug/restore/:version` | `server.js:469` | `max: 15 / 60s` | `pageBuilderAdmin` | Transactional draft restore from `versions` + appends new `restore` version |
| `GET /api/public/pages/:slug` | `server.js:500` | `max: 60 / 60s` | Public | Reads `page_builder_pages/{slug}`; returns published payload only (`404` for drafts/missing) |

### 4.3 Authentication gates and authorization boundaries

| Gate / control | Concrete source paths | Verified behaviour |
|---|---|---|
| Firebase Google Sign-In | `src/lib/firebase.ts`, `src/context/AuthContext.tsx` | Client popup auth (`signInWithPopup`); initializes `users/{uid}` profile on first sign-in |
| Server ID-token verification | `server.js:84-95` (`getVerifiedUser`) | Parses `Authorization: Bearer <token>` and calls `adminAuth.verifyIdToken(token, true)` (revocation check enabled) |
| Verified-email check | `server.js:152`, `firestore.rules:254` | Required for `POST /api/partner-requests` and client creates on `partner_requests` |
| Server admin custom claim | `server.js:195`, PR #2 `server.js:341`, `src/pages/AuthGatePages.tsx:201` | Requires `decoded.admin === true` on server; frontend `/admin` and PR #2 `/builder` query server rather than trusting client state |
| Shared fail-closed rate limiter | `server.js:40-82` (`rateLimit`) | Firestore transaction on `_api_rate_limits/{sha256(ip:path)}`; returns `503` if Firestore is unconfigured or transaction fails |
| Live Cloud Run `TRUST_PROXY`, Firebase Auth domains, admin custom-claim assignments | Infrastructure / runtime config (outside git) | **Pending verification** |

### 4.4 Firestore collections

| Collection / path | Schema & rules source | Access paths verified in code | Rules & verification notes |
|---|---|---|---|
| `users/{userId}` | `firestore.rules:221-236`, `firebase-blueprint.json` | Client read & initial create in `src/context/AuthContext.tsx:64,118` | Owner-only read/create/update/delete; client `create` locks `xp == 0`, `quizScore == 0`, empty `completedLabs`; client `update` keeps `uid`, `xp`, `quizScore`, `completedLabs` immutable |
| `contact_inquiries/{inquiryId}` | `firestore.rules:240-247`, `firebase-blueprint.json` | Server create (`POST /api/contact`, `server.js:131`); server read (`GET /api/my-requests`, `server.js:179`) | Owner read; authenticated `OPEN` create (`ownerId == request.auth.uid`); client `update`/`delete` denied |
| `partner_requests/{requestId}` | `firestore.rules:251-262`, `firebase-blueprint.json` | Server create (`POST /api/partner-requests`, `server.js:165`); server read (`server.js:180`); client `onSnapshot` (`src/pages/AuthGatePages.tsx:29`) | Owner read; client create requires `email_verified == true` and email match; client `update`/`delete` denied |
| `_api_rate_limits/{key}` | `server.js:52` (no client rule; caught by `firestore.rules:265-267`) | Server Admin SDK transaction in `rateLimit()` (`server.js:52-68`) | Client read/write denied by default catch-all. Live Firestore TTL policy on `expiresAt`: **Pending verification** |
| `page_builder_pages/{slug}` and `page_builder_pages/{slug}/versions/{version}` | PR #2 `server.js:349,409,444,486` | Server Admin SDK only in PR #2 (`server.js`) | Client read/write denied by default catch-all in `firestore.rules`. `firebase-blueprint.json` entry and Firestore index requirements: **Pending verification** |
| Unmatched paths (`/{document=**}`) | `firestore.rules:265-267` | Default deny | `allow read, write: if false;` (emulator execution: **Pending verification**) |

## 5. Findings

### High priority

1. **Backend composition is concentrated in `server.js`.** Firebase initialization, HTTP middleware, rate limiting, request validation, route handlers and static hosting are coupled in a single file (`server.js`, 214 lines on PR #1; 530+ lines on PR #2). This increases test setup cost and makes route-level ownership unclear.
2. **Server startup is a module side effect.** Importing `server.js` invokes `app.listen(PORT, HOST, ...)` immediately (`server.js:211`). Introduce an Express app factory in `server/app.js` and keep `server.js` as a thin startup entry point so tests can instantiate the app without binding a production port.
3. **Test strategy is fragmented across PRs.** PR #1 adds repository smoke tests (`scripts/repository-smoke.test.mjs`) and `.github/workflows/quality.yml`. PR #4 adds API unit tests (`test/server.test.js`) modifying `package.json` against an older `main` base. These need one documented test command and deterministic dependency/port injection.
4. **Firestore rules lack demonstrated emulator-based regression coverage.** Static source assertions in `scripts/repository-smoke.test.mjs` are not equivalent to evaluating allow/deny behaviour against the Firestore Rules runtime (**Pending verification**).
5. **Rate-limit client identity and TTL cleanup depend on live infrastructure configuration.** PR #1 `server.js:37` uses opt-in `TRUST_PROXY === 'true'`, and `_api_rate_limits` relies on Firestore TTL on `expiresAt`. Both Cloud Run ingress hop trust and live TTL policy are **Pending verification**.

### Medium priority

6. **Frontend organization is page-centric.** Shared layout and feature-specific logic are mixed across `src/pages/`. Move incrementally to feature modules under `src/features/` without broad rewrites.
7. **Design tokens and shared visual primitives are incomplete.** The PR #2 `src/features/core-ui/` module is a useful foundation, but it should be audited and aligned with shared tokens before broad migration.
8. **Page Builder requires independent acceptance testing.** PR #2's Puck and GrapesJS paths (`server.js`, `src/features/page-builder/`) should retain separate content schemas, renderers and storage paths, and need end-to-end API/sanitization/authorization tests beyond smoke checks.
9. **Operational configuration needs a release checklist.** Confirm Firestore TTL for `_api_rate_limits`, service identity, Firebase custom claims, required indexes, environment settings and rollback procedure (**Pending verification**).

### Existing positive controls (source-verified; require ongoing test & deployment verification)

- PR #1 disables unverified progress writes (`POST /api/progress` returns HTTP `410` in `server.js:141-147`) and removes `saveProgress` calls from `src/pages/AcademyPage.tsx`.
- PR #1 implements distributed Firestore-backed rate limiting with fail-closed HTTP `503` behaviour (`server.js:40-82`).
- PR #1 restricts `/api/health` to non-sensitive status fields (`server.js:101-110`) and adds `DataNotice` disclosures across demo pages (`scripts/repository-smoke.test.mjs`).
- PR #2 enforces server-side `decoded.admin === true` checks in `requirePageBuilderAdmin()` (`server.js:337-346`), enforces engine immutability (`409`), sanitizes GrapesJS HTML/CSS on the server and renders GrapesJS in `GrapesPageRenderer`.
- PR #1 (`9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06`) and PR #2 (`61453eb6b753a27c8af737b0f893526ac59fb294`) have recorded passing CI runs tied to those exact SHAs (see §3).

Source inspection and smoke tests alone do not prove live runtime behaviour in Cloud Run or Firestore.

## 6. Target architecture

### Backend (standardized `server/` layout)

This layout is standardized across this audit, `docs/modernization-roadmap.md` and `docs/tasks/BE-001-backend-modularization.md`. Root `server.js` remains the process entry point.

```text
server.js                    # thin process entry point only (loads config & starts server)
server/
  app.js                     # Express app factory (importable without listening on a port)
  start.js                   # explicit startup helper
  config/
    firebase-admin.js        # environment and Firebase Admin SDK initialization
  middleware/
    auth.js                  # Firebase ID-token verification and admin-claim guard
    rate-limit.js            # shared Firestore-backed fail-closed rate limiter
    error-handler.js         # safe HTTP error handling
  routes/
    health.js
    contact.js
    progress.js
    partner-requests.js
    admin.js
    page-builder.js          # admin Page Builder routes (when PR #2 is integrated)
    public-pages.js          # public published-page reads (when PR #2 is integrated)
  services/
    page-builder-service.js  # Firestore and domain operations
  validators/
    page-builder.js          # request and persisted-data validation
    grapesjs-sanitizer.js    # server-side GrapesJS HTML/CSS sanitization
  shared/
    constants.js             # shared regexes, limits and small utilities
```

Preserve the repository's existing Node ESM JavaScript runtime (`"type": "module"` in `package.json`). Do not introduce a new backend TypeScript transpilation layer solely to obtain this directory structure.

### Frontend

```text
src/
  app/                       # application shell, route composition, providers
  components/                # truly shared UI components
  features/
    auth/
    academy/
    core-ui/
    page-builder/
      puck/
      grapesjs/
    partner/
    admin/
    robotos/
  pages/                     # route-level composition only
  design-system/             # tokens and reusable primitives
  data/                      # static content and typed models
  lib/                       # Firebase client and infrastructure adapters
```

Migrate one feature at a time. Avoid moving every file merely to satisfy a directory convention.

## 7. Non-goals and safeguards

- No framework or database replacement.
- No microservice split without measured scaling or isolation requirements.
- No direct commits to `main`.
- No production data mutation or deployment during refactoring.
- No re-enabling client-submitted XP, quiz scores or lab completion.
- No removal of existing user-facing capabilities without an approved replacement.
- No dependency upgrades unless a specific security, compatibility or functional need is demonstrated.
- Preserve the separate Puck and GrapesJS content models.

## 8. Acceptance criteria and phase boundary

### Phase 1 acceptance boundary (this PR)

- Phase 1 covers **architecture audit, evidence-backed repository inventory, modernization roadmap and Phase 2 task specification (`BE-001`) only**.
- No runtime code is modified in PR #6, and Phase 2 (`BE-001`) remains **not started** until a separate implementation PR delivers the `server/` modularization and passing test evidence.

### Target modernization acceptance criteria (Phases 2–7)

- Existing routes and authentication flows remain functional.
- Backend (`server/app.js`) can be imported and tested without opening a network port; root `server.js` remains the process entry point.
- Unit and integration tests run through one documented command (`npm run check`).
- Firestore rules have emulator-backed allow/deny tests.
- Page Builder admin endpoints reject unauthenticated and non-admin requests.
- GrapesJS content is sanitized on the server and rendered in a sandboxed iframe.
- Typecheck, tests and production build pass on the exact PR head.
- Changes are delivered through reviewable PRs; no unapproved production deployment.

