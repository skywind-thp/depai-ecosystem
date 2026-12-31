# DEPai Ecosystem — Architecture Audit

**Audit date:** 2026-12-31  
**Repository:** https://github.com/skywind-thp/depai-ecosystem  
**Baseline:** `main` plus review of open PR branches  
**Status:** Initial repository audit; not a production security certification.

## 1. Executive summary

DePAI Ecosystem is a React single-page application backed by an Express API and Firebase services. The existing stack is suitable for the current product scope. A wholesale framework replacement or immediate microservice split is not justified.

The recommended direction is incremental modularization:
- retain React 19, TypeScript, Vite 6 and Tailwind CSS 4;
- retain Express and Firebase Admin SDK;
- separate backend composition, routes, middleware and domain services;
- organize frontend code by feature while preserving shared UI primitives;
- keep Puck and GrapesJS isolated by schema, renderer and persistence adapter;
- establish repeatable automated tests and deployment gates before production changes.

No change to `main` or production deployment is part of this audit.

## 2. Current technology and architecture

| Layer | Current implementation |
|---|---|
| Frontend | React 19, TypeScript, Vite 6 |
| Styling | Tailwind CSS 4 |
| Routing | Hash-based route resolution in `src/App.tsx` |
| Authentication | Firebase Authentication |
| Client data | Cloud Firestore SDK |
| Backend | Express 4 in root `server.js` |
| Server data/auth | Firebase Admin SDK |
| Hosting/runtime | Google Cloud Run |
| Page authoring | Puck and GrapesJS are proposed in PR #2 |

The frontend is primarily organized into `src/pages`, `src/components`, `src/context`, `src/lib` and `src/data`. The backend API, Firebase initialization, rate limiting, validation and static-file serving are currently composed in one server entry file.

## 3. Existing change streams

| PR | Scope | Current observed status | Dependency |
|---|---|---|---|
| #1 | Application shell, API hardening, demo-data disclosure, quality gates | Open; mergeable; Quality gates passed for reviewed head | Base refactor |
| #2 | Puck + GrapesJS page builder and Core UI composition | Open draft; mergeable; validation passed for reviewed head | Targets PR #1 branch |
| #3 | Multi-AI development rules in AGENTS.md | Open; mergeable | Documentation |
| #4 | Node API tests and test script | Open; mergeable | Based on main; test strategy overlaps PR #1 |

PR state and CI are time-sensitive and must be refreshed before merge. PR #4 must not be merged independently without reconciling its package scripts and test harness with PR #1. PR #2 must be reviewed against the exact PR #1 base and tested as an integrated change.

## 4. Findings

### High priority

1. **Backend composition is concentrated in `server.js`.** Firebase initialization, HTTP middleware, rate limiting, request validation, route handlers and static hosting are coupled. This increases test setup cost and makes route-level ownership unclear.
2. **Server startup is a module side effect.** Importing the server starts listening immediately. Introduce an app factory and an explicit startup entry point so tests can instantiate the app without binding a production port.
3. **Test strategy is fragmented across PRs.** PR #1 adds repository smoke tests and quality gates. PR #4 adds API tests using Node's experimental module mocking. These need one documented test command and stable port injection.
4. **Firestore rules lack demonstrated emulator-based regression coverage.** Static source assertions are not equivalent to evaluating allow/deny behaviour against the Firestore Rules runtime.
5. **Rate-limit client identity depends on proxy configuration.** The PR #1 implementation uses an opt-in `TRUST_PROXY` setting. The Cloud Run ingress path and trusted-hop configuration must be verified before relying on IP-based limits.

### Medium priority

6. **Frontend organization is page-centric.** Shared layout and feature-specific logic are mixed across pages. Move incrementally to domain/feature modules without broad rewrites.
7. **Design tokens and shared visual primitives are incomplete.** The PR #2 Core UI package is a useful foundation, but it should be the single source for spacing, typography, colour, responsive containers and common surfaces.
8. **Page Builder requires independent acceptance testing.** Puck and GrapesJS should retain separate content schemas, renderers and storage paths. Validate authorization, sanitization, preview, publish, restore and public rendering end-to-end.
9. **Operational configuration needs a release checklist.** Confirm Firestore TTL for rate-limit documents, service identity, Firebase custom claims, required indexes, environment settings and rollback procedure.

### Existing positive controls

- PR #1 removes unverified progress writes until a trusted assessment engine exists.
- PR #1 adds distributed Firestore-backed rate limiting and fail-closed behaviour.
- PR #1 removes unverified operational claims from the public health response and introduces demo-data notices.
- PR #2 describes server-side admin-claim checks for Page Builder APIs, constrained Puck components and sanitized GrapesJS output in a sandboxed iframe.
- PR #1 and PR #2 have quality workflows; the latest reviewed commits reported successful runs.

These controls require regression tests and deployment verification; PR descriptions alone are not proof of runtime behaviour.

## 5. Target architecture

### Backend

```text
server.js                  # process entry point only
src-server/
  app.ts                   # Express app composition
  config/                  # environment and Firebase Admin setup
  middleware/              # auth, rate limit, errors, request validation
  routes/
    health/
    contact/
    progress/
    partner-requests/
    admin/
    page-builder/
  services/                # Firestore and domain operations
  validators/              # request and persisted-data validation
  shared/                  # types and small common utilities
```

Use the repository's existing JavaScript/TypeScript runtime conventions. Do not introduce a new transpilation layer solely to obtain this folder structure. A first extraction can remain in JavaScript modules if that reduces deployment risk.

### Frontend

```text
src/
  app/                     # application shell, route composition, providers
  components/              # truly shared UI components
  features/
    auth/
    academy/
    page-builder/
      puck/
      grapesjs/
    partner/
    admin/
    robotos/
  pages/                   # route-level composition only
  design-system/           # tokens and reusable primitives
  data/                    # static content and typed models
  lib/                     # Firebase client and infrastructure adapters
```

Migrate one feature at a time. Avoid moving every file merely to satisfy a directory convention.

## 6. Non-goals and safeguards

- No framework or database replacement.
- No microservice split without measured scaling or isolation requirements.
- No direct commits to `main`.
- No production data mutation or deployment during refactoring.
- No re-enabling client-submitted XP, quiz scores or lab completion.
- No removal of existing user-facing capabilities without an approved replacement.
- No dependency upgrades unless a specific security, compatibility or functional need is demonstrated.
- Preserve the separate Puck and GrapesJS content models.

## 7. Acceptance criteria

- Existing routes and authentication flows remain functional.
- Backend can be imported and tested without opening a network port.
- Unit and integration tests run through one documented command.
- Firestore rules have emulator-backed allow/deny tests.
- Page Builder admin endpoints reject unauthenticated and non-admin requests.
- GrapesJS content is sanitized on the server and rendered in a sandboxed iframe.
- Typecheck, tests and production build pass on the exact PR head.
- Changes are delivered through reviewable PRs; no unapproved production deployment.
