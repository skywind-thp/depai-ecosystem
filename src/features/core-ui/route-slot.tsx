import React from 'react';
import type { RoutePath } from '../../data/siteData';
import { useCoreRoute } from './route-context';
import { CorporatePage, type CorporateSection } from '../../pages/CorporatePage';
import { TechPage } from '../../pages/TechPage';
import { RoadmapPage } from '../../pages/RoadmapPage';
import { AboutPage } from '../../pages/AboutPage';
import { RobotOSPage } from '../../pages/RobotOSPage';
import { AcademyPage } from '../../pages/AcademyPage';

export type CoreContentRoute = Extract<RoutePath, '/corporate' | '/tech' | '/roadmap' | '/about' | '/os' | '/academy'>;

export const CoreRouteSlot: React.FC<{ route: CoreContentRoute; section?: CorporateSection }> = ({ route, section }) => {
  const { navigate, lang } = useCoreRoute();
  switch (route) {
    case '/corporate': return <CorporatePage navigate={navigate} lang={lang} section={section} />;
    case '/tech': return <TechPage />;
    case '/roadmap': return <RoadmapPage navigate={navigate} />;
    case '/about': return <AboutPage navigate={navigate} />;
    case '/os': return <RobotOSPage navigate={navigate} />;
    case '/academy': return <AcademyPage />;
    default: return null;
  }
};
