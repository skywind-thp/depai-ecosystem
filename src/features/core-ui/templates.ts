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
