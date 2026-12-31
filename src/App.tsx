import React, { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { GlobalModals } from './components/GlobalModals';
import { Navbar } from './components/Navbar';
import { ModalType, SuperAppDock } from './components/SuperAppDock';
import { Lang, RoutePath } from './data/siteData';
import { AboutPage } from './pages/AboutPage';
import { AcademyPage } from './pages/AcademyPage';
import { AdminGatePage, PartnerGatePage } from './pages/AuthGatePages';
import { CorporatePage } from './pages/CorporatePage';
import { RoadmapPage } from './pages/RoadmapPage';
import { RobotOSPage } from './pages/RobotOSPage';
import { TechPage } from './pages/TechPage';

const VALID_ROUTES: RoutePath[] = [
  '/corporate',
  '/tech',
  '/roadmap',
  '/about',
  '/os',
  '/academy',
  '/partner',
  '/admin',
];

function parseHash(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/corporate';
  return VALID_ROUTES.includes(raw as RoutePath) ? (raw as RoutePath) : '/corporate';
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(parseHash);
  const [lang, setLang] = useState<Lang>('VI');
  const [modal, setModal] = useState<ModalType>('none');
  const [dualMode, setDualMode] = useState(false);

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = '#/corporate';
    }
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModal((m) => (m === 'command' ? 'none' : 'command'));
      }
      if (e.key === 'Escape') {
        setModal('none');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (to: RoutePath) => {
    window.location.hash = `#${to}`;
    setRoute(to);
  };

  const renderPage = (r: RoutePath) => {
    switch (r) {
      case '/tech':
        return <TechPage />;
      case '/roadmap':
        return <RoadmapPage navigate={navigate} />;
      case '/about':
        return <AboutPage navigate={navigate} />;
      case '/os':
        return <RobotOSPage navigate={navigate} />;
      case '/academy':
        return <AcademyPage />;
      case '/partner':
        return <PartnerGatePage />;
      case '/admin':
        return <AdminGatePage />;
      case '/corporate':
      default:
        return <CorporatePage navigate={navigate} lang={lang} />;
    }
  };

  const isOs = route === '/os';

  return (
    <div className="min-h-screen bg-[#030811] text-slate-100 flex flex-col">
      {!isOs && <Navbar route={route} navigate={navigate} lang={lang} setLang={setLang} />}

      {dualMode ? (
        <div className="flex-1 grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-cyan-500/25">
          <div className="overflow-y-auto max-h-[calc(100vh-4rem)]">{renderPage(route)}</div>
          <div className="overflow-y-auto max-h-[calc(100vh-4rem)] bg-[#02060d]">
            <AcademyPage />
          </div>
        </div>
      ) : (
        <div className="flex-1">{renderPage(route)}</div>
      )}

      {!isOs && !dualMode && <Footer navigate={navigate} lang={lang} />}

      <SuperAppDock
        route={route}
        navigate={navigate}
        openModal={setModal}
        dualMode={dualMode}
        setDualMode={setDualMode}
      />

      <GlobalModals modal={modal} close={() => setModal('none')} navigate={navigate} />
    </div>
  );
}
