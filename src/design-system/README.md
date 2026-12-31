# DePAI Design System

A lightweight first-party UI layer built on React, TypeScript, CSS custom properties and the existing Tailwind CSS 4 setup. No additional runtime dependency is required.

## Structure

- `tokens/`: semantic color, typography, spacing, radius and effect tokens.
- `components/`: reusable primitives and their shared styles.
- `components/index.ts`: public component exports.

## Components

```tsx
import {
  Badge,
  Button,
  Card,
  SectionHeading,
  StatusNotice,
  Tabs,
  TextField,
} from './design-system/components';

<SectionHeading
  eyebrow="Platform"
  title="System overview"
  description="A concise description of this section."
  actions={<Button>Open workspace</Button>}
/>

<Card variant="interactive">
  <Badge tone="success">Operational</Badge>
  <p>Reusable content container.</p>
</Card>

<TextField label="Project name" placeholder="Enter a name" />
<StatusNotice tone="info" title="Information">Status detail.</StatusNotice>
```

## Component conventions

- Components do not own application data or API calls.
- Buttons default to `type="button"` to avoid accidental form submission.
- IconButton requires an accessible `aria-label`.
- TextField and SelectField require visible labels and associate hint/error text.
- Tabs supports ArrowLeft, ArrowRight, Home and End navigation.
- Use feature-specific components when a generic primitive would weaken domain semantics (RobotOS telemetry, Puck canvas and GrapesJS editor controls).

## Token policy

Existing brand values remain the baseline. New components should use `--ds-*` semantic tokens rather than introducing new hard-coded colors. Feature-specific visualizations may define local values where required by their data encoding.

## Adoption

This phase introduces the library and CSS foundation. Existing pages are not mass-migrated in this change; migration is staged to reduce visual and behavioral regressions.
