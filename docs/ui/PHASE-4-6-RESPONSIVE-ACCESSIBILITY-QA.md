# Phase 4.6 – Responsive, Accessibility and Regression QA

## Objective
Validate the Phase 4 UI changes across viewport sizes, keyboard interaction, assistive-technology semantics and critical user journeys. This phase is a QA gate; it does not alter backend contracts, Firebase authorization, published content behavior, or the independent Puck/GrapesJS schemas and persistence paths.

## Test Environment
- **Date:** 2026-12-31
- **OS:** Linux (Ubuntu 24.04 remote VM)
- **Browser:** Google Chrome `158.0.8127.36` via Python Playwright (headless)
- **Base URL:** `http://127.0.0.1:4173` (production Vite preview build from `dist/`)
- **Branch:** `phase-4-6-responsive-accessibility` (PR #16, base `phase-4-5-admin-builder-ui`)
- **Automated script:** [`scripts/qa-phase-4-6.py`](../../scripts/qa-phase-4-6.py)
- **Machine-readable report:** [`docs/ui/evidence/qa-phase-4-6-report.json`](evidence/qa-phase-4-6-report.json)

## Required Browser Matrix Results

| Viewport | Routes checked | Horizontal overflow | Screenshot evidence | Status |
|---|---|---|---|---|
| 375 × 812 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`375 / 375`) | [`corporate-375x812.png`](evidence/corporate-375x812.png), [`mobile-menu-375x812.png`](evidence/mobile-menu-375x812.png) | PASS |
| 430 × 932 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`430 / 430`) | [`corporate-430x932.png`](evidence/corporate-430x932.png) | PASS |
| 768 × 1024 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`768 / 768`) | [`corporate-768x1024.png`](evidence/corporate-768x1024.png) | PASS |
| 1366 × 768 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`1366 / 1366`) | [`corporate-1366x768.png`](evidence/corporate-1366x768.png), [`about-1366x768.png`](evidence/about-1366x768.png), [`os-1366x768.png`](evidence/os-1366x768.png), [`academy-1366x768.png`](evidence/academy-1366x768.png), [`admin-1366x768.png`](evidence/admin-1366x768.png), [`builder-1366x768.png`](evidence/builder-1366x768.png), [`command-palette-1366x768.png`](evidence/command-palette-1366x768.png) | PASS |
| 1920 × 1080 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`1920 / 1920`) | [`corporate-1920x1080.png`](evidence/corporate-1920x1080.png) | PASS |

## Project-Specific Automated DOM Accessibility Audit
> **Scope disclosure:** These automated checks are a **project-specific automated DOM audit** run in Playwright/Chrome (no `axe-core` package added). They do **not** constitute a complete WCAG 2.2 AA conformance assessment; manual desktop screen-reader testing remains a separate pre-merge gate.

| Check | Result | Notes |
|---|---|---|
| Accessible names & form labels | PASS | 0 missing accessible names or unlabeled inputs on `/corporate`, `/about`, `/admin`, `/builder` |
| Landmark & ARIA roles | PASS | Fixed `SuperAppDock` `<div aria-label>` → `<nav aria-label>` (`DEF-002`) |
| `aria-controls` live DOM targets | PASS | Kept `#mobile-navigation` mounted with `hidden={!mobileOpen}` (`DEF-003`) |
| Visible focus indicator | PASS | Removed `outline: none` override on `.ds-field__control:focus` (`DEF-004`) |
| Command Palette focus management | PASS | `#command-search` focused on open, `Shift+Tab` trapped, `Escape` closes and restores focus to trigger |
| About page tabs keyboard navigation | PASS | 4 tabs support `ArrowRight`, `Home`, `End`, and valid `aria-selected` / `tabpanel` associations |
| FAQ disclosure & search | PASS | `#corporate-faq-search` filters results (`ZKP` → 1 result); accordion toggles `aria-expanded` cleanly |
| Color contrast (automated luminance check) | PASS | 0 low-contrast flags on `/corporate`, `/about`, `/admin`, `/builder` |
| Duplicate IDs | PASS | 0 duplicate IDs across audited routes |
| Reduced motion preference | PASS | `prefers-reduced-motion: reduce` media query verified active |
| Touch targets (WCAG 2.5.8 ≥ 24×24px) | PASS | **0 small targets** on `/corporate`, `/about`, `/admin`, `/builder` after fixing language switch, footer links, and the two FAQ inline CTA buttons (`DEF-005`) |
| Screen-reader manual verification (NVDA/VoiceOver) | BLOCKED | Not available in headless Linux remote container (required pre-merge gate) |

## Functional Regression Results

| Journey | Status | Evidence / Notes |
|---|---|---|
| 1. Public Corporate rendering | PASS | Screenshot + 0 overflow across 5 viewports |
| 2. DEF-001 runtime: `/#/about` | PASS | `rendered: true`, `hasH1: true`, `markerFound: true` (`ABOUT US`), `textLength: 1585`, `noUncaughtPageErrors: true` ([`about-1366x768.png`](evidence/about-1366x768.png)) |
| 3. DEF-001 runtime: `/#/os` | PASS | `rendered: true`, `hasH1: true` (`THIENPHONG [DePAI_OS] SIMULATION BUILD`), `markerFound: true` (`DePAI_OS`), `textLength: 1194`, `noUncaughtPageErrors: true` ([`os-1366x768.png`](evidence/os-1366x768.png)) |
| 4. DEF-001 runtime: `/#/academy` | PASS | `rendered: true`, `hasH1: true`, `markerFound: true` (`Học Viện Kỹ Sư`), `textLength: 1236`, `noUncaughtPageErrors: true` ([`academy-1366x768.png`](evidence/academy-1366x768.png)) |
| 5. FAQ search & accordion toggle | PASS | `scripts/qa-phase-4-6.py` verified filter (`ZKP`) and `aria-expanded` toggle |
| 6. About tab navigation (keyboard) | PASS | `ArrowRight`, `End`, `Home` verified across 4 tabs |
| 7. Contact form submission | PASS | Mocked `POST /api/contact` returned ticket `DEPAI-QA-001`, displayed cleanly |
| 8. Unauthenticated user → Admin / Builder | PASS | `/#/admin` prompts Google Sign-In; `/#/builder` denies access |
| 9. Authenticated non-admin → Admin | BLOCKED | Requires live Firebase Auth user token or Firebase Auth Emulator wired without altering `src/lib/firebase.ts` |
| 10. Admin Puck & GrapesJS create / save draft / reopen / preview / publish / version restore | BLOCKED (browser E2E) / PASS (API unit tests) | Live authenticated browser E2E requires Firebase Auth admin custom claim (`admin=true`). Backend persistence, engine immutability, versioning, restore, and isolation pass in `test/page-builder.test.mjs`. |
| 11. Public rendering excludes drafts | PASS | Mocked `/#/page?slug=demo-published` rendered published content; `/#/page?slug=draft-only` returned expected 404 (`unexpectedConsoleErrors: []`) |
| 12. Unknown hash route handling | PASS | `/#/nonexistent-qa-route` renders `NotFoundView` |
| 13. Unexpected console/network 404 check | PASS | `unexpectedConsoleErrors: []`, `pageErrors: []`; the sole 404 recorded is the intentional negative test `GET /api/public/pages/draft-only` (`expected: true`) |

## Defects Identified and Fixed

| ID | Severity | Component | Issue | Fix | Retest |
|---|---|---|---|---|---|
| DEF-001 | **P0** | `src/features/page-builder/puck/schema.tsx` | `getCoreRoutePuckData()` emits `type: 'CoreRoute'` for `/about`, `/os`, `/academy`, but `CoreRoute` was missing from `puckConfig.components`, causing completely blank pages. | Registered `CoreRoute` component rendering `<CoreRouteSlot route={route} />`. Added regression test in `test/frontend-modules.test.mjs` and per-route runtime Playwright assertions + screenshots for `/#/about`, `/#/os`, `/#/academy`. | PASS |
| DEF-002 | **P2** | `src/components/SuperAppDock.tsx` | `<div className="quick-dock" aria-label="Truy cập nhanh">` violated `aria-prohibited-attr`. | Changed outer wrapper from `<div>` to semantic `<nav>`. | PASS |
| DEF-003 | **P2** | `src/components/Navbar.tsx` | Mobile menu toggle had `aria-controls="mobile-navigation"` while `#mobile-navigation` was unmounted when closed. | Kept `#mobile-navigation` mounted with `hidden={!mobileOpen}` so `aria-controls` always targets a live element. | PASS |
| DEF-004 | **P2** | `src/design-system/components/components.css` | `.ds-field__control:focus { outline: none; }` overrode `.ds-field__control:focus-visible`. | Removed `outline: none;` from `:focus` rule. | PASS |
| DEF-005 | **P2** | `src/index.css`, `src/components/Footer.tsx`, `src/pages/CorporatePage.tsx` | Language switch buttons (`34×21px`), footer links (`16–17px`), and two FAQ inline CTA buttons (`188×16px`) were below WCAG 2.5.8 `24px` height minimum. | Added `min-height: 24px` / `inline-flex min-h-[24px] items-center` to all affected controls. | PASS (`smallTargets: []` on all 4 audited routes) |
| DEF-006 | **P3** | `src/pages/AboutPage.tsx` | Stray literal `\n` string rendered above `<DataNotice />` on line 58. | Replaced literal `\n` with actual newline. | PASS (`about-1366x768.png`) |
| DEF-007 | **P3** | `src/pages/RobotOSPage.tsx` | RobotOS cockpit bar used `<span>` instead of semantic `<h1>` heading. | Changed to `<h1>` keeping identical typography classes. | PASS (`hasH1: true`) |

## Remaining Issues / Pre-Merge Gates
- **BLOCKED – Firebase Auth Browser E2E (environment + constraint):** This remote Linux container has no `firebase.json`, no configured Firebase Auth Emulator wiring, and no non-production Google Sign-In credentials. Under Phase 4.6 constraints (*no backend/Firebase auth code modifications*), `src/lib/firebase.ts` was not modified to inject emulator hooks. Must be executed against isolated staging or a dedicated Auth Emulator test branch:
  - [ ] Unauthenticated & authenticated non-admin users denied admin-only operations
  - [ ] Admin custom-claim user (`admin=true`) accesses `/#/admin` and `/#/builder`
  - [ ] Puck: create, save draft, reopen, preview, publish, version history, restore
  - [ ] GrapesJS: create, save draft, reopen, preview, publish, version history, restore
  - [ ] Engine immutability and independent Puck/GrapesJS persistence verified
  - [ ] Public `/#/page?slug=...` exposes published content only
- **BLOCKED – Manual Desktop Screen-Reader Verification (environment):** Headless Linux VM does not provide macOS VoiceOver or Windows NVDA. Must be executed on desktop before merge:
  - [ ] Landmarks (`header`, `nav`, `main`, `footer`, quick dock `nav`)
  - [ ] Heading hierarchy (`h1` on `/corporate`, `/about`, `/os`, `/academy`, `/admin`, `/builder`)
  - [ ] About tablist semantics (`ArrowLeft`/`ArrowRight`/`Home`/`End`, `aria-selected`)
  - [ ] Contact form labels, required state, and live status/error announcements
  - [ ] Command Palette dialog focus trap, `Escape` dismissal, and focus restoration

## Constraints Confirmed
- No production deployment performed.
- No merge of PR #15 or PR #16 performed.
- No backend API, Firebase auth, Firestore rules, or editor schema contracts changed.
- Puck and GrapesJS remain strictly independent.
