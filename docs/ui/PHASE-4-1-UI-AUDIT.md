# Phase 4.1 — UI Audit & Design System Baseline

- Repository: `skywind-thp/depai-ecosystem`
- Baseline branch: `refactor/frontend-modules`
- Baseline commit: `78632e2f4998479286712f4587772d338055a0d3`
- Audit branch: `phase-4-1-ui-audit`
- Scope: source-code and architecture audit. A browser-based visual audit across viewport sizes is still required before declaring visual QA complete.

## 1. Executive conclusion

The application already has a recognizable visual direction: dark navy surfaces, teal/cyan accents, Space Grotesk display typography, Inter body typography, and JetBrains Mono for technical labels. The existing visual language should be formalized, not replaced.

The main gap is not the absence of styling. It is the lack of a clearly separated, reusable design-system layer. Global CSS contains tokens and several shared patterns, while page-level JSX independently implements cards, buttons, tabs, badges, inputs, and layout patterns with Tailwind utility combinations. This creates drift and makes global redesign expensive.

Recommended approach: preserve the existing visual identity, extract tokens and high-value primitives incrementally, then migrate application shell and public pages. Do not introduce a second UI framework.

## 2. Current architecture observed

### Application shell
- `src/App.tsx`: route rendering, global state, navigation, footer, quick dock and command modal composition.
- `src/app/routes.ts`: route definitions and route metadata.
- `src/components/Navbar.tsx`, `Footer.tsx`, `SuperAppDock.tsx`, `GlobalModals.tsx`: shared shell and navigation UI.
- `src/app/RouteGuards.tsx`, `RouteErrorBoundary.tsx`, `NotFoundView.tsx`: route access/error states.

### Styling
- `src/index.css`: global reset, root variables, typography, header/navigation, buttons, footer, quick dock, modal, cyber cards/grid, scrollbar and reduced-motion rules.
- Tailwind CSS 4 is used directly in page JSX.
- Existing tokens include `--color-bg: #07111d`, `--color-panel: #0c1a29`, `--color-line`, `--color-text`, `--color-muted`, `--color-accent: #5dd6c1`, `--font-display` and `--font-mono`.

### Feature pages
- Corporate, technology, roadmap, academy and RobotOS pages are feature-specific.
- Some large pages remain in `src/pages` and use dense inline utility classes.
- RobotOS includes a distinct cockpit/simulation visual language and interactive canvas/telemetry UI; it should not be flattened into generic corporate cards.

### Page Builder
- `src/pages/BuilderPage.tsx` integrates Puck and GrapesJS.
- Puck and GrapesJS are separate engines with separate data models/renderers and must remain isolated.
- Builder currently contains substantial page-level layout and editor orchestration. Its visual shell can be modernized without changing editor lifecycle, persistence, API calls, authorization or schemas.

## 3. Audit findings and priority

| ID | Finding | Impact | Priority |
|---|---|---|---|
| UI-01 | Design tokens exist only partially in global CSS; semantic coverage for spacing, radius, elevation, typography scale and component states is incomplete. | Inconsistent styling and costly global changes. | P0 |
| UI-02 | Shared patterns such as cards, buttons, badges, tabs, form fields and section headers are repeated as JSX/Tailwind combinations. | Visual drift and duplicated maintenance. | P0 |
| UI-03 | Application shell styling is mixed between global class names and local Tailwind utilities. | Difficult to evolve shell consistently. | P1 |
| UI-04 | Public pages have different visual density and section patterns; large page files increase the cost of systematic migration. | Inconsistent experience and review complexity. | P1 |
| UI-05 | RobotOS is a specialized simulation/cockpit interface with its own interaction density. | A generic component migration could damage the product's distinctive UI. | P1 |
| UI-06 | Builder UI is embedded in a large page component and mixes editor orchestration with presentation. | Harder to maintain responsive editor chrome and test layout independently. | P1 |
| UI-07 | Existing focus-visible and reduced-motion support is present, but keyboard behavior, contrast and responsive states need browser-level verification. | Accessibility and usability risks. | P1 |
| UI-08 | The source audit cannot establish actual visual quality at mobile/tablet/desktop breakpoints. | Visual regressions may remain undetected. | P0 QA gate |

## 4. Design-system target

Create a lightweight first-party design system under `src/design-system/`. Keep it based on CSS variables and Tailwind CSS 4. Do not add a component framework.

Suggested structure:

```text
src/design-system/
  tokens/
    colors.css
    typography.css
    spacing.css
    effects.css
    index.css
  components/
    Button.tsx
    IconButton.tsx
    Card.tsx
    Badge.tsx
    SectionHeading.tsx
    Tabs.tsx
    TextField.tsx
    SelectField.tsx
    StatusNotice.tsx
    Skeleton.tsx
    index.ts
  patterns/
    PageContainer.tsx
    PageHeader.tsx
    EmptyState.tsx
    LoadingState.tsx
    ConfirmDialog.tsx
```

This is a target structure, not a statement that these files already exist.

### Token rules
1. Preserve current brand values as the initial baseline; do not replace colors based on preference alone.
2. Define semantic tokens for background, surface, elevated surface, border, text, muted text, accent, accent foreground, success, warning, danger and focus.
3. Define typography roles and a small scale; preserve current font families already loaded in `index.html`.
4. Define spacing, radius, border and shadow scales.
5. Define component states: default, hover, active, focus-visible, disabled and loading.
6. Avoid raw color literals in newly migrated shared components unless a value is intentionally local to a visualization.

## 5. Component inventory

### Extract/reuse first
- Button: primary, secondary, subtle/ghost, danger; size variants; disabled/loading states.
- IconButton: accessible label required.
- Card: default, interactive, highlighted; do not force one card style on RobotOS visualizations.
- Badge/StatusBadge: neutral, info, success, warning, danger.
- SectionHeading/PageHeader: title, optional description, eyebrow/kicker and actions.
- Tabs: accessible selected state and keyboard behavior.
- TextField/SelectField: label, hint, error and disabled states.
- StatusNotice: info/success/warning/error.
- PageContainer: consistent max width and responsive gutters.
- EmptyState/LoadingState: consistent system feedback.

### Keep feature-specific
- RobotOS telemetry panels, canvas controls, terminal/log views and simulation-specific visualizations.
- Puck editor canvas, side panels and Puck-native controls.
- GrapesJS editor canvas, block manager and GrapesJS-native controls.
- Data visualizations and diagrams whose interaction/semantics are feature-specific.

## 6. Layout and responsive rules

- Public shell: sticky header, constrained content width, consistent section spacing, footer.
- Admin/Builder shell: dedicated workspace layout; avoid public-site navigation density inside the editor canvas.
- Mobile: no horizontal page overflow; editor chrome may use controlled horizontal/vertical scrolling where necessary.
- Tablet: collapse multi-column layouts before content becomes cramped.
- Desktop: preserve readable content width; do not stretch text-heavy sections across the entire viewport.
- Touch targets: target at least 44 × 44 CSS px for primary interactive controls.
- Keyboard: visible focus, logical tab order, Escape behavior for dialogs, and no keyboard traps.
- Motion: respect `prefers-reduced-motion`.

Suggested visual test widths: 375, 430, 768, 1366 and 1920 CSS px. These are QA test points, not hard-coded breakpoints.

## 7. Implementation sequence

1. **DS-01 — Token extraction:** formalize existing CSS values and add missing semantic tokens without changing rendered appearance.
2. **DS-02 — Primitive components:** implement the small shared component set and component-level tests/examples.
3. **DS-03 — Application shell:** migrate Navbar, Footer, quick dock and command modal to shared primitives.
4. **DS-04 — Public pages:** migrate Corporate, Technology, Roadmap and About incrementally; preserve content, route behavior and feature interactions.
5. **DS-05 — Specialized workspaces:** modernize Academy, RobotOS and Builder with feature-specific patterns.
6. **DS-06 — Visual/accessibility QA:** verify all target widths, keyboard use, contrast, reduced motion and route regressions.

## 8. Non-regression constraints

- Do not modify API contracts, Firebase authentication, authorization, Firestore data structures or backend behavior in the UI workstream.
- Do not change route paths or navigation semantics.
- Do not merge Puck and GrapesJS schemas, persistence or rendering.
- Do not rewrite Puck/GrapesJS editor internals as part of a styling task.
- Do not add paid dependencies or require Figma.
- Do not remove existing functionality to simplify layouts.
- Any visual change must retain responsive behavior and accessible labels/states.

## 9. Acceptance criteria for Phase 4.1

- [x] Baseline branch and commit identified.
- [x] Source-level inventory of application shell, styling, pages and Builder completed.
- [x] Prioritized UI findings recorded.
- [x] Initial design-system target and component inventory specified.
- [ ] Browser visual audit completed at the five target widths.
- [ ] Contrast and keyboard interaction checks completed.
- [ ] Before/after screenshots attached to the implementation PR.

Phase 4.1 is therefore a source-audit baseline, not final visual acceptance. The browser QA items must be completed during implementation before Phase 4.1 is closed.
