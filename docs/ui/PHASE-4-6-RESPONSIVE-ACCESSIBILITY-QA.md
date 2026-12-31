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
| 1366 × 768 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`1366 / 1366`) | [`corporate-1366x768.png`](evidence/corporate-1366x768.png), [`about-1366x768.png`](evidence/about-1366x768.png), [`admin-1366x768.png`](evidence/admin-1366x768.png), [`builder-1366x768.png`](evidence/builder-1366x768.png), [`command-palette-1366x768.png`](evidence/command-palette-1366x768.png) | PASS |
| 1920 × 1080 | `/corporate`, `/tech`, `/roadmap`, `/about`, `/academy`, `/partner`, `/admin`, `/builder` | None (`1920 / 1920`) | [`corporate-1920x1080.png`](evidence/corporate-1920x1080.png) | PASS |

## Accessibility Audit Results (WCAG 2.2 AA)

| Check | Result | Notes |
|---|---|---|
| Accessible names & form labels | PASS | 0 missing accessible names or unlabeled inputs on `/corporate`, `/about`, `/admin`, `/builder` |
| Landmark & ARIA roles | PASS | Fixed `SuperAppDock` `<div aria-label>` → `<nav aria-label>` (`DEF-002`) |
| `aria-controls` live DOM targets | PASS | Fixed `#mobile-navigation` to stay mounted with `hidden={!mobileOpen}` (`DEF-003`) |
| Visible focus indicator | PASS | Removed `outline: none` override on `.ds-field__control:focus` (`DEF-004`) |
| Command Palette focus management | PASS | `#command-search` focused on open, `Shift+Tab` trapped, `Escape` closes and restores focus to trigger |
| About page tabs keyboard navigation | PASS | 4 tabs support `ArrowRight`, `Home`, `End`, and valid `aria-selected` / `tabpanel` associations |
| FAQ disclosure & search | PASS | `#corporate-faq-search` filters results (`ZKP` → 1 result); accordion toggles `aria-expanded` cleanly |
| Color contrast (automated luminance check) | PASS | 0 low-contrast flags on `/corporate`, `/about`, `/admin`, `/builder` |
| Duplicate IDs | PASS | 0 duplicate IDs across audited routes |
| Reduced motion preference | PASS | `prefers-reduced-motion: reduce` media query verified active |
| Touch targets (WCAG 2.5.8 ≥ 24×24px) | PASS (with 2 minor inline link notes) | Fixed language switch buttons and footer links to `min-height: 24px` (`DEF-005`). Two inline CTA text links on `/corporate` (`Xem Tài Liệu Kỹ Thuật L1 →`, `Liên Hệ Tư Vấn Trực Tiếp →`) remain `188 × 16px` (P3 inline text spacing). |
| Screen-reader manual verification (NVDA/VoiceOver) | BLOCKED | Not available in headless Linux remote container |

## Functional Regression Results

| Journey | Status | Evidence / Notes |
|---|---|---|
| 1. Public Corporate & About rendering | PASS | Fixed P0 blank page on `/about`, `/os`, `/academy` (`DEF-001`) |
| 2. FAQ search & accordion toggle | PASS | `scripts/qa-phase-4-6.py` verified filter (`ZKP`) and `aria-expanded` toggle |
| 3. About tab navigation (keyboard) | PASS | `ArrowRight`, `End`, `Home` verified across 4 tabs |
| 4. Contact form submission | PASS | Mocked `POST /api/contact` returned ticket `DEPAI-QA-001`, displayed cleanly |
| 5. Unauthenticated user → Admin / Builder | PASS | `/#/admin` prompts Google Sign-In; `/#/builder` denies access |
| 6. Authenticated non-admin → Admin | BLOCKED | Requires live Firebase Auth user token or Firebase Auth Emulator (no production creds used) |
| 7–13. Admin Puck & GrapesJS create / save draft / reopen / preview / publish / version restore | BLOCKED (browser E2E) / PASS (API unit tests) | Live authenticated browser E2E requires Firebase Auth admin custom claim (`admin=true`). Backend persistence, engine immutability, versioning, restore, and isolation are covered by `test/page-builder.test.mjs` (PASS). |
| 14. Public rendering excludes drafts | PASS | Mocked `/#/page?slug=demo-published` rendered published content; `/#/page?slug=draft-only` returned 404 message |
| 15. Unknown hash route handling | PASS | `/#/nonexistent-qa-route` renders `NotFoundView` |

## Defects Identified and Fixed

| ID | Severity | Component | Issue | Fix | Retest |
|---|---|---|---|---|---|
| DEF-001 | **P0** | `src/features/page-builder/puck/schema.tsx` | `getCoreRoutePuckData()` emits `type: 'CoreRoute'` for `/about`, `/os`, `/academy`, but `CoreRoute` was missing from `puckConfig.components`, causing completely blank pages. | Registered `CoreRoute` component rendering `<CoreRouteSlot route={route} />`. Added regression test in `test/frontend-modules.test.mjs`. | PASS (Playwright + screenshot) |
| DEF-002 | **P2** | `src/components/SuperAppDock.tsx` | `<div className="quick-dock" aria-label="Truy cập nhanh">` violated `aria-prohibited-attr` (generic element with `aria-label` and no role). | Changed outer wrapper from `<div>` to semantic `<nav>`. | PASS (0 ARIA issues) |
| DEF-003 | **P2** | `src/components/Navbar.tsx` | Mobile menu toggle had `aria-controls="mobile-navigation"` while `#mobile-navigation` was unmounted when closed. | Kept `#mobile-navigation` mounted with `hidden={!mobileOpen}` so `aria-controls` always targets a live element. | PASS (0 ARIA issues) |
| DEF-004 | **P2** | `src/design-system/components/components.css` | `.ds-field__control:focus { outline: none; }` overrode `.ds-field__control:focus-visible` outline rule. | Removed `outline: none;` from `:focus` rule. | PASS (regression test) |
| DEF-005 | **P2** | `src/index.css`, `src/components/Footer.tsx` | Language switch buttons (`34×21px`) and footer links (`16–17px` tall) were below WCAG 2.5.8 24px height minimum. | Added `min-height: 24px` to `.language-switch button` and `min-h-[24px]` to footer links/buttons. | PASS (0 small targets on `/about`, `/admin`, `/builder`) |
| DEF-006 | **P3** | `src/pages/AboutPage.tsx` | Stray literal `\n` string rendered above `<DataNotice />` on line 58. | Replaced literal `\n` with actual newline. | PASS (regression test) |

## Remaining Issues / Blockers
- **P3 minor:** Two inline text links on `/corporate` (`188 × 16px` bounding box) — non-blocking, inline text exception applies under WCAG 2.5.8, can be padded in a future polish pass.
- **BLOCKED (environment):** Live authenticated browser E2E for non-admin denial, admin Puck/GrapesJS authoring, version restore, and manual screen-reader checks (VoiceOver/NVDA) require a Firebase Auth Emulator / test admin account and interactive desktop assistive technology. Backend API enforcement for all of these flows passes in `test/auth-and-routes.test.mjs` and `test/page-builder.test.mjs`.
- **Note:** Automated accessibility checks used a custom Playwright WCAG 2.2 AA DOM audit script (not the `axe-core` npm package) to avoid adding unapproved dependencies.

## Constraints Confirmed
- No production deployment performed.
- No merge of PR #15 or PR #16 performed.
- No backend API, Firebase auth, Firestore rules, or editor schema contracts changed.
- Puck and GrapesJS remain strictly independent.
