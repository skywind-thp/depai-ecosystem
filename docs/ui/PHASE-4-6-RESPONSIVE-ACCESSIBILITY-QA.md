# Phase 4.6 – Responsive, Accessibility and Regression QA

## Objective
Validate the Phase 4 UI changes across viewport sizes, keyboard interaction, assistive-technology semantics and critical user journeys. This phase is a QA gate; it must not alter backend contracts, Firebase authorization, published content behavior, or the independent Puck/GrapesJS schemas and persistence paths.

## Required browser matrix

| Viewport | Required checks |
|---|---|
| 375 × 812 | No horizontal overflow; navigation, cards, forms and builder controls remain usable |
| 430 × 932 | Mobile layout, touch target spacing, modal and dock behavior |
| 768 × 1024 | Tablet navigation, two-column transitions, editor workspace |
| 1366 × 768 | Desktop shell, content width, builder workspace and editor controls |
| 1920 × 1080 | Maximum-width behavior, alignment and excessive whitespace |

Capture screenshots for each viewport and record browser, OS, commit SHA and test date. Screenshots must be produced from an actual browser session; source-level tests are not substitutes.

## Accessibility checks
- Keyboard-only navigation through global navigation, command palette, tabs, FAQ controls, forms and builder controls.
- Visible focus indicator and logical focus order.
- Command palette opens with Ctrl/⌘+K, traps focus while open, closes with Escape and restores focus to its trigger.
- Tabs support ArrowLeft/ArrowRight, Home and End, with correct tab/tabpanel associations.
- Interactive controls have accessible names, labels and appropriate roles/states.
- Status and error messages are announced without duplicate or excessively noisy live regions.
- Verify contrast for text, controls, focus indicators and disabled states against WCAG 2.2 AA criteria.
- Check reduced-motion preference and safe-area behavior on mobile.

## Regression journeys
1. Public user opens corporate/about pages, searches FAQ, switches tabs and submits the contact form.
2. Unauthenticated user cannot access admin-only functions.
3. Authenticated non-admin user is denied admin access.
4. Authorized admin opens the builder and loads saved pages.
5. Create, save draft, reopen, preview and publish a Puck page.
6. Create, save draft, reopen, preview and publish a GrapesJS page.
7. Confirm a page cannot silently change editor engine after creation.
8. Review version history and restore a prior version as a new draft.
9. Confirm public page rendering exposes published content only and does not expose drafts.
10. Verify mobile navigation, command palette, global modals and dock.

## Evidence and acceptance criteria
- Attach screenshots for all five viewports.
- Provide a test log with pass/fail, browser/device, build SHA and evidence reference.
- Record accessibility findings with severity, reproduction steps and affected component.
- All critical/high defects must be fixed and retested.
- No horizontal overflow or inaccessible critical journey at supported viewport sizes.
- Puck and GrapesJS remain independent.
- TypeScript validation, repository smoke tests and production build pass.
- Browser QA and assistive-technology evidence are mandatory; CI source-level tests alone do not establish visual or accessibility acceptance.

## Constraints
- No production deployment.
- No merge of preceding draft PRs as part of this QA phase.
- No API, Firebase, authorization, persistence or editor-schema changes unless separately scoped and reviewed.
