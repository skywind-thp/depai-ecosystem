import React, { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { GlobalModals } from './components/GlobalModals';
import { Navbar } from './components/Navbar';
import { SuperAppDock } from './components/SuperAppDock';
import type { Lang, ModalType, RoutePath } from './shared/types/ui';
import { DEFAULT_ROUTE, parseHashRoute, type ParsedRoute } from './app/routes';
import { RouteErrorBoundary } from './app/RouteErrorBoundary';
import { NotFoundView } from './app/NotFoundView';
import { CorporatePage } from './features/corporate';
import { TechPage } from './features/technology';
import { RoadmapPage } from './features/roadmap';
import { AcademyPage } from './features/academy';
import { AdminGatePage, PartnerGatePage } from './features/admin';
import { AboutPage } from './pages/AboutPage';
import { BuilderPage } from './pages/BuilderPage';
import { PublishedPage } from './pages/PublishedPage';
import { RobotOSPage } from './pages/RobotOSPage';
import { getCoreTemplate, getCoreRoutePuckData } from './features/core-ui';
import type { CoreContentRoute } from './features/core-ui/route-slot';
import { PuckPageRenderer } from './features/page-builder/puck';

function renderPage(parsed: ParsedRoute, navigate: (to: RoutePath) => void, lang: Lang) {
  if (parsed.isNotFound || !parsed.route) {
    return <NotFoundView path={parsed.rawPath} navigate={navigate} />;
  }

  const { route } = parsed;
  if (getCoreTemplate(route)) {
    return <PuckPageRenderer data={getCoreRoutePuckData(route as CoreContentRoute)} navigate={navigate} lang={lang} />;
  }

  switch (route) {
    case '/partner': return <PartnerGatePage />;
    case '/admin': return <AdminGatePage />;
    case '/builder': return <BuilderPage />;
    case '/page': return <PublishedPage />;
    case '/tech': return <TechPage />;
    case '/roadmap': return <RoadmapPage navigate={navigate} />;
    case '/about': return <AboutPage navigate={navigate} />;
    case '/os': return <RobotOSPage navigate={navigate} />;
    case '/academy': return <AcademyPage />;
    case '/corporate':
    default: return <CorporatePage navigate={navigate} lang={lang} />;
  }
}

export default function App() {
  const [parsedRoute, setParsedRoute] = useState<ParsedRoute>(() => parseHashRoute(window.location.hash));
  const [lang, setLang] = useState<Lang>('VI');
  const [modal, setModal] = useState<ModalType>('none');
  const activeRoute = parsedRoute.route ?? DEFAULT_ROUTE;

  const navigate = useCallback((to: RoutePath) => {
    if (window.location.hash !== `#${to}`) {
      window.location.hash = to;
    }
    setParsedRoute({ route: to, rawPath: to, isNotFound: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', `#${DEFAULT_ROUTE}`);
    const onHashChange = () => {
      setParsedRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setModal((current) => (current === 'command' ? 'none' : 'command'));
      }
      if (event.key === 'Escape') setModal('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Bỏ qua đến nội dung chính</a>
      <Navbar route={activeRoute} navigate={navigate} lang={lang} setLang={setLang} />
      <main id="main-content" className="app-main" tabIndex={-1}>
        <RouteErrorBoundary key={parsedRoute.rawPath}>
          {renderPage(parsedRoute, navigate, lang)}
        </RouteErrorBoundary>
      </main>
      <Footer navigate={navigate} lang={lang} />
      <SuperAppDock route={activeRoute} navigate={navigate} openModal={setModal} />
      <GlobalModals modal={modal} close={() => setModal('none')} navigate={navigate} />
    </div>
  );
}
