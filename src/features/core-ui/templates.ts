import type { RoutePath } from '../../data/siteData';

export type CoreTemplateId = 'corporate' | 'technology' | 'roadmap' | 'about' | 'robotos' | 'academy';

export type CorePageTemplate = {
  id: CoreTemplateId;
  route: RoutePath;
  label: string;
  purpose: string;
  width: 'wide' | 'standard' | 'narrow';
  spacing: 'compact' | 'normal' | 'relaxed';
  editable: 'layout-and-approved-content';
  preserves: readonly string[];
};

export const CORE_PAGE_TEMPLATES: readonly CorePageTemplate[] = [
  { id: 'corporate', route: '/corporate', label: 'Corporate overview', purpose: 'Landing page and ecosystem overview', width: 'standard', spacing: 'relaxed', editable: 'layout-and-approved-content', preserves: ['route navigation', 'language switch', 'FAQ filtering', 'global modals'] },
  { id: 'technology', route: '/tech', label: 'Technology', purpose: 'Technical architecture and interactive demonstrations', width: 'wide', spacing: 'relaxed', editable: 'layout-and-approved-content', preserves: ['architecture selector', 'simulation state', 'code tabs', 'copy actions'] },
  { id: 'roadmap', route: '/roadmap', label: 'Roadmap', purpose: 'Milestones and delivery roadmap', width: 'standard', spacing: 'normal', editable: 'layout-and-approved-content', preserves: ['timeline filters', 'phase expansion', 'JSON export', 'route navigation'] },
  { id: 'about', route: '/about', label: 'About', purpose: 'Organization, vision and team information', width: 'standard', spacing: 'normal', editable: 'layout-and-approved-content', preserves: ['interactive tabs', 'route navigation'] },
  { id: 'robotos', route: '/os', label: 'RobotOS', purpose: 'RobotOS cockpit and system demonstrations', width: 'wide', spacing: 'compact', editable: 'layout-and-approved-content', preserves: ['telemetry timers', 'canvas animation', 'CLI', 'simulated transactions', 'oracle interaction'] },
  { id: 'academy', route: '/academy', label: 'Academy', purpose: 'Learning workspaces and assessment demonstrations', width: 'standard', spacing: 'normal', editable: 'layout-and-approved-content', preserves: ['authentication context', 'curriculum filters', 'IDE demo', 'quiz state', 'mentor interaction'] },
] as const;

export const getCoreTemplate = (route: RoutePath): CorePageTemplate | undefined =>
  CORE_PAGE_TEMPLATES.find((template) => template.route === route);

import type { PuckPageData } from '../../shared/types/page-data';
import type { CoreContentRoute } from './route-slot';

const routeTitles: Record<CoreContentRoute, { eyebrow: string; title: string; description: string }> = {
  '/corporate': { eyebrow: 'DEPAI ECOSYSTEM', title: 'Corporate overview', description: 'Main DePAI ecosystem landing experience.' },
  '/tech': { eyebrow: 'TECHNOLOGY', title: 'DePAI technical architecture', description: 'Architecture layers, code examples and technical demonstrations.' },
  '/roadmap': { eyebrow: 'ROADMAP', title: 'Product and engineering roadmap', description: 'Milestones, delivery phases and development priorities.' },
  '/about': { eyebrow: 'ABOUT DEPAI', title: 'Organization and vision', description: 'Company, team and ecosystem information.' },
  '/os': { eyebrow: 'ROBOTOS', title: 'DePAI RobotOS cockpit', description: 'Interactive RobotOS system demonstration.' },
  '/academy': { eyebrow: 'MASTER ACADEMY', title: 'Physical AI engineering academy', description: 'Curriculum, learning workspaces and assessment demonstrations.' },
};

export const getCoreRoutePuckData = (route: CoreContentRoute): PuckPageData => {
  const heading = routeTitles[route];
  const sectionBlocks: Partial<Record<CoreContentRoute, readonly (readonly [string, string])[]>> = {
    '/corporate': [
      ['CorporateHero', 'corporate-hero'],
      ['CorporateKPI', 'corporate-kpi'],
      ['TechnologyPillars', 'technology-pillars'],
      ['RobotOSOverview', 'robotos-overview'],
      ['RDCenters', 'rd-centers'],
      ['CorporateFAQ', 'corporate-faq'],
    ],
    '/tech': [
      ['TechnologyHeader', 'technology-header'],
      ['ArchitectureSelector', 'architecture-selector'],
      ['PurgeSimulator', 'purge-simulator'],
      ['MathematicalModels', 'mathematical-models'],
      ['ArchitectureComparison', 'architecture-comparison'],
      ['CodeExplorer', 'code-explorer'],
    ],
    '/roadmap': [
      ['RoadmapHeader', 'roadmap-header'],
      ['RoadmapProgress', 'roadmap-progress'],
      ['RoadmapWorkspace', 'roadmap-workspace'],
    ],
  };

  const blocks = sectionBlocks[route];
  return {
    root: { props: { title: heading.title } },
    content: blocks
      ? blocks.map(([type, id]) => ({ type, props: { id } }))
      : [{ type: 'CoreRoute', props: { id: `CoreRoute-${route.slice(1)}`, route } }],
  };
};
