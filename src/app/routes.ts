import type { Lang, RoutePath } from '../data/siteData';

export interface RouteDefinition {
  path: RoutePath;
  label: Record<Lang, string>;
  description: string;
  requiresAuth?: boolean;
  requiresAdmin?: boolean;
  showInNav?: boolean;
  showInFooter?: boolean;
  showInDock?: boolean;
  showInCommand?: boolean;
  badge?: string;
}

export const DEFAULT_ROUTE: RoutePath = '/corporate';

export const ROUTE_DEFINITIONS: readonly RouteDefinition[] = [
  {
    path: '/corporate',
    label: { VI: 'Tổng quan', EN: 'Overview' },
    description: 'DePAI Ecosystem',
    showInNav: true,
    showInFooter: true,
    showInDock: true,
    showInCommand: true,
  },
  {
    path: '/tech',
    label: { VI: 'Công nghệ', EN: 'Technology' },
    description: 'Các lớp công nghệ và mô phỏng',
    showInNav: true,
    showInFooter: true,
    showInDock: true,
    showInCommand: true,
  },
  {
    path: '/os',
    label: { VI: 'RobotOS', EN: 'RobotOS' },
    description: 'Không gian mô phỏng cục bộ',
    showInNav: true,
    showInFooter: true,
    showInDock: true,
    showInCommand: true,
    badge: 'DEMO',
  },
  {
    path: '/academy',
    label: { VI: 'Học viện', EN: 'Academy' },
    description: 'Chương trình học và bài kiểm tra',
    showInNav: true,
    showInFooter: true,
    showInDock: true,
    showInCommand: true,
  },
  {
    path: '/roadmap',
    label: { VI: 'Lộ trình', EN: 'Roadmap' },
    description: 'Các giai đoạn và mục tiêu',
    showInNav: true,
    showInDock: true,
    showInCommand: true,
  },
  {
    path: '/about',
    label: { VI: 'Giới thiệu', EN: 'About' },
    description: 'Về ThienPhong Tech',
    showInNav: true,
    showInFooter: true,
    showInCommand: true,
  },
  {
    path: '/partner',
    label: { VI: 'Đối tác', EN: 'Partners' },
    description: 'Gửi yêu cầu đăng ký Node',
    requiresAuth: true,
    showInFooter: true,
    showInCommand: true,
  },
  {
    path: '/admin',
    label: { VI: 'Quản trị', EN: 'Admin' },
    description: 'Khu vực xác thực quản trị',
    requiresAuth: true,
    requiresAdmin: true,
    showInCommand: true,
  },
  {
    path: '/builder',
    label: { VI: 'Page Builder', EN: 'Page Builder' },
    description: 'Visual CMS (Puck & GrapesJS)',
    requiresAuth: true,
    requiresAdmin: true,
  },
  {
    path: '/page',
    label: { VI: 'Trang xuất bản', EN: 'Published Page' },
    description: 'Nội dung đã publish từ CMS',
  },
] as const;

export const ROUTES: readonly RoutePath[] = ROUTE_DEFINITIONS.map((route) => route.path);

export const PRIMARY_NAV_ROUTES = ROUTE_DEFINITIONS.filter((route) => route.showInNav);
export const FOOTER_ROUTES = ROUTE_DEFINITIONS.filter((route) => route.showInFooter);
export const DOCK_ROUTES = ROUTE_DEFINITIONS.filter((route) => route.showInDock);
export const COMMAND_ROUTES = ROUTE_DEFINITIONS.filter((route) => route.showInCommand);

export function isKnownRoute(value: string): value is RoutePath {
  return ROUTES.includes(value as RoutePath);
}

export interface ParsedRoute {
  route: RoutePath | null;
  rawPath: string;
  isNotFound: boolean;
}

export function parseHashRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '').split('?')[0].trim();
  if (!cleaned || cleaned === '/') {
    return { route: DEFAULT_ROUTE, rawPath: DEFAULT_ROUTE, isNotFound: false };
  }
  if (isKnownRoute(cleaned)) {
    return { route: cleaned, rawPath: cleaned, isNotFound: false };
  }
  return { route: null, rawPath: cleaned, isNotFound: true };
}

export function parseRoute(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): RoutePath {
  const parsed = parseHashRoute(hash);
  return parsed.route ?? DEFAULT_ROUTE;
}
