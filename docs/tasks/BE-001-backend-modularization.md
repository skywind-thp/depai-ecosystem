# Task BE-001 — Backend modularization

**Priority:** High  
**Phase:** 2 — Backend modularization  
**Status:** Specification only — **Phase 2 not started** (not an implementation result; begins only when an implementation PR with passing test evidence is opened)  
**Implementation agent:** Google Antigravity  
**Architecture owner/reviewer:** ChatGPT  
**Code review support:** GitHub Copilot  
**Target baseline (retrieved 2026-12-31):** `feature/grapesjs-puck-page-builder` (PR #2 head @ `61453eb6b753a27c8af737b0f893526ac59fb294`, based on PR #1 `refactor/architecture-ui-hardening` @ `9e92a11a862d3961b3abb5ec76dd0c2e5a7e1c06` — refresh live heads before starting implementation)  
**Suggested working branch:** `refactor/backend-modules`

## Objective

Extract the Express backend from the root `server.js` into small, testable ESM modules under the standardized `server/` directory (matching `docs/architecture-audit.md` §6 and `docs/modernization-roadmap.md` Phase 2) while keeping root `server.js` as the thin process entry point and preserving all existing API behaviour, Firebase authorization rules, rate limiting and Cloud Run startup behaviour.

This is a behaviour-preserving refactor. Do not redesign endpoints or alter the Firestore data model in this task.

## Scope

1. Introduce an Express app factory that can be imported by tests without opening a network port.
2. Keep the root `server.js` as a thin process entry point that loads configuration and starts listening.
3. Separate Firebase Admin initialization/configuration from route registration.
4. Extract shared middleware:
   - Firebase ID-token verification and admin-claim authorization;
   - distributed Firestore rate limiting;
   - request/error handling.
5. Extract route modules for:
   - health;
   - contact;
   - progress (must remain disabled with HTTP 410);
   - partner requests and my requests;
   - admin identity;
   - Page Builder authoring, versioning and public published-page reads.
6. Move Page Builder payload validation and GrapesJS HTML/CSS sanitization into dedicated modules.
7. Add integration tests using injected dependencies or a deterministic test harness. Do not bind a fixed port and do not require live Firebase credentials for unit tests.
8. Preserve the existing package manager, Node ESM conventions and dependency versions. Do not add dependencies unless a concrete requirement is approved.

## Candidate structure

```text
server.js
server/
  app.js
  start.js
  config/
    firebase-admin.js
  middleware/
    auth.js
    rate-limit.js
    error-handler.js
  routes/
    health.js
    contact.js
    progress.js
    partner-requests.js
    admin.js
    page-builder.js
    public-pages.js
  services/
    page-builder-service.js
  validators/
    page-builder.js
    grapesjs-sanitizer.js
  shared/
    constants.js
```

The exact structure may be adjusted to fit the existing code, but route modules must not import and start the server as a side effect.

## Behaviour that must remain unchanged

- Existing route paths, methods, status codes and response contracts.
- Firebase ID-token verification, including revoked-token checking where currently used.
- Admin-only Page Builder APIs must require `decoded.admin === true` on the server.
- Partner requests must require verified email.
- `POST /api/progress` must continue returning HTTP 410; do not restore XP/quiz/lab writes.
- Rate limiting must remain shared across Cloud Run instances and fail closed when its backing service is unavailable.
- Puck and GrapesJS data must remain separate; a page's engine cannot be silently changed after creation.
- GrapesJS HTML/CSS must be sanitized server-side and rendered in a sandboxed iframe.
- Public page reads must return published content only.
- Static Vite build serving and SPA fallback must continue to work.

## Required tests

- Importing the app module does not listen on a port.
- Health route returns only the intended non-sensitive service status.
- Contact route validates input, handles persistence failure and rate limits.
- Protected routes reject missing, invalid and revoked tokens as applicable.
- Partner route rejects unverified email and invalid Node IDs.
- Admin and Page Builder routes reject non-admin users.
- Puck payload validation rejects malformed, oversized and deeply nested data.
- GrapesJS sanitizer removes unsafe tags, attributes, URL schemes and CSS constructs.
- Save, publish, version listing and restore preserve engine and version invariants.
- Public route does not expose drafts or unpublished pages.
- Progress route remains HTTP 410.
- Error middleware returns safe responses without leaking stack traces or secrets.

## Acceptance criteria

- `npm run check` passes on the task branch.
- API integration tests run without live Firebase services.
- No endpoint contract changes unless separately approved.
- No unrelated frontend changes.
- No production data changes or deployment.
- Git diff is reviewed for accidental config, secret or lockfile changes.
- PR targets the agreed integration branch and includes test evidence.

## Handoff report

```text
TASK ID: BE-001
IMPLEMENTATION AGENT:
BASE SHA:
WORKING BRANCH:
FILES CHANGED:
API CONTRACTS PRESERVED:
TESTS EXECUTED:
RESULT:
KNOWN RISKS:
FOLLOW-UP:
```
