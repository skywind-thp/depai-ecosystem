import React from 'react';
import type { RoutePath } from '../../data/siteData';
import { useCoreRoute } from './route-context';
import { CorporatePage, type CorporateSection } from '../../pages/CorporatePage';
import { TechPage, type TechSection } from '../../pages/TechPage';
import { RoadmapPage, type RoadmapSection } from '../../pages/RoadmapPage';
import { AboutPage } from '../../pages/AboutPage';
import { RobotOSPage } from '../../pages/RobotOSPage';
import { AcademyPage } from '../../pages/AcademyPage';

export type CoreContentRoute = Extract<RoutePath, '/corporate' | '/tech' | '/roadmap' | '/about' | '/os' | '/academy'>;

export const CoreRouteSlot: React.FC<{
  route: CoreContentRoute;
  section?: CorporateSection | TechSection | RoadmapSection;
}> = ({ route, section }) => {
  const { navigate, lang } = useCoreRoute();
  switch (route) {
    case '/corporate': return <CorporatePage navigate={navigate} lang={lang} section={section as CorporateSection | undefined} />;
    case '/tech': return <TechPage section={section as TechSection | undefined} />;
    case '/roadmap': return <RoadmapPage navigate={navigate} section={section as RoadmapSection | undefined} />;
    case '/about': return <AboutPage navigate={navigate} />;
    case '/os': return <RobotOSPage navigate={navigate} />;
    case '/academy': return <AcademyPage />;
    default: return null;
  }
};
