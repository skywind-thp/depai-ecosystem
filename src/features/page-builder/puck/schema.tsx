import React from 'react';
import { CorePageHeading, CoreResponsiveGrid, CoreSection, CoreSurface } from '../../core-ui';
import { CoreRouteSlot, type CoreContentRoute } from '../../core-ui/route-slot';

import type { PuckPageData } from '../../../shared/types/page-data';
export type { PuckPageData };

export const defaultPuckData: PuckPageData = {
  content: [
    { type: 'PageHeading', props: { id: 'PageHeading-1', eyebrow: 'DEPAI ECOSYSTEM', title: 'DePAI core interface', description: 'A responsive, governed page assembled from approved React components.' } },
    { type: 'Section', props: { id: 'Section-1', title: 'Component-driven design', description: 'Keep content structure and shared interface patterns consistent across DePAI.' } },
    { type: 'CardGrid', props: { id: 'CardGrid-1', columns: 3, cards: 'Navigation\nResponsive layout\nTrusted interactions' } },
  ],
  root: { props: { title: 'DePAI core UI draft' } },
};

export const puckConfig = {
  components: {
    CoreRoute: {
      label: 'Core · Trusted route slot',
      defaultProps: { route: '/about' as CoreContentRoute },
      fields: {
        route: {
          type: 'select' as const,
          label: 'Route',
          options: [
            { label: 'About', value: '/about' },
            { label: 'RobotOS', value: '/os' },
            { label: 'Academy', value: '/academy' },
            { label: 'Corporate', value: '/corporate' },
            { label: 'Technology', value: '/tech' },
            { label: 'Roadmap', value: '/roadmap' },
          ],
        },
      },
      render: ({ route }: { route: CoreContentRoute }) => <CoreRouteSlot route={route} />,
    },
    TechnologyHeader: {
      label: 'Technology · Header',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="header" />,
    },
    ArchitectureSelector: {
      label: 'Technology · Architecture selector',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="architecture" />,
    },
    PurgeSimulator: {
      label: 'Technology · Purge simulator',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="simulator" />,
    },
    MathematicalModels: {
      label: 'Technology · Mathematical models',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="math" />,
    },
    ArchitectureComparison: {
      label: 'Technology · Architecture comparison',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="comparison" />,
    },
    CodeExplorer: {
      label: 'Technology · Code explorer',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/tech" section="code" />,
    },
    RoadmapHeader: {
      label: 'Roadmap · Header and navigation',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/roadmap" section="header" />,
    },
    RoadmapProgress: {
      label: 'Roadmap · Progress overview',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/roadmap" section="progress" />,
    },
    RoadmapWorkspace: {
      label: 'Roadmap · Interactive workspace',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/roadmap" section="workspace" />,
    },
    CorporateHero: {
      label: 'Corporate · Hero',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="hero" />,
    },
    CorporateKPI: {
      label: 'Corporate · KPI strip',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="kpi" />,
    },
    TechnologyPillars: {
      label: 'Corporate · Technology pillars',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="pillars" />,
    },
    RobotOSOverview: {
      label: 'Corporate · RobotOS overview',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="robotos" />,
    },
    RDCenters: {
      label: 'Corporate · R&D centers',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="rd-centers" />,
    },
    CorporateFAQ: {
      label: 'Corporate · Interactive FAQ',
      defaultProps: {},
      fields: {},
      render: () => <CoreRouteSlot route="/corporate" section="faq" />,
    },
    PageHeading: {
      label: 'Core · Page heading',
      defaultProps: { eyebrow: 'DEPAI ECOSYSTEM', title: 'Page headline', description: 'Describe this page.' },
      fields: {
        eyebrow: { type: 'text' as const, label: 'Eyebrow' },
        title: { type: 'text' as const, label: 'Tiêu đề' },
        description: { type: 'textarea' as const, label: 'Mô tả' },
      },
      render: ({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) => (
        <CorePageHeading eyebrow={eyebrow} title={title} description={description} />
      ),
    },
    Section: {
      label: 'Core · Section',
      defaultProps: { title: 'Section title', description: 'Section description.' },
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        description: { type: 'textarea' as const, label: 'Mô tả' },
      },
      render: ({ title, description }: { title: string; description: string }) => (
        <CoreSection title={title} description={description}>
          <div className="rounded-xl border border-dashed border-white/15 p-5 text-sm text-slate-400">Add approved components to this section.</div>
        </CoreSection>
      ),
    },
    CardGrid: {
      label: 'Core · Responsive card grid',
      defaultProps: { columns: 3, cards: 'First card\nSecond card\nThird card' },
      fields: {
        columns: { type: 'number' as const, label: 'Số cột (2–4)', min: 2, max: 4 },
        cards: { type: 'textarea' as const, label: 'Nội dung thẻ (mỗi dòng một thẻ)' },
      },
      render: ({ columns, cards }: { columns: number; cards: string }) => {
        const items = cards.split('\n').map((item) => item.trim()).filter(Boolean).slice(0, 12);
        const safeColumns = ([2, 3, 4].includes(columns) ? columns : 3) as 2 | 3 | 4;
        return (
          <CoreResponsiveGrid columns={safeColumns}>
            {items.map((item, index) => <CoreSurface key={index}><p className="text-sm font-medium text-slate-100">{item}</p></CoreSurface>)}
          </CoreResponsiveGrid>
        );
      },
    },
    Hero: {
      label: 'Legacy · Hero section',
      defaultProps: { title: 'Page headline', body: 'Describe this section.', cta: 'Learn more' },
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Mô tả' },
        cta: { type: 'text' as const, label: 'Nhãn nút' },
      },
      render: ({ title, body, cta }: { title: string; body: string; cta: string }) => (
        <section className="rounded-2xl border border-teal-300/20 bg-slate-900 px-8 py-14 text-center text-white">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-teal-300">DePAI Ecosystem</p>
          <h1 className="text-3xl font-bold sm:text-5xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-300">{body}</p>
          {cta && <span className="mt-7 inline-flex rounded-lg bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950">{cta}</span>}
        </section>
      ),
    },
    Feature: {
      label: 'Legacy · Feature card',
      defaultProps: { title: 'Feature title', body: 'Describe this feature.' },
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Nội dung' },
      },
      render: ({ title, body }: { title: string; body: string }) => (
        <CoreSurface><h2 className="text-lg font-semibold text-teal-200">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-300">{body}</p></CoreSurface>
      ),
    },
  },
};
