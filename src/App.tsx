import React, { Component, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { GlobalModals } from './components/GlobalModals';
import { Navbar } from './components/Navbar';
import { ModalType, SuperAppDock } from './components/SuperAppDock';
import { Lang, RoutePath } from './data/siteData';
import { AboutPage } from './pages/AboutPage';
import { BuilderPage } from './pages/BuilderPage';
import { PublishedPage } from './pages/PublishedPage';
import { AcademyPage } from './pages/AcademyPage';
import { AdminGatePage, PartnerGatePage } from './pages/AuthGatePages';
import { CorporatePage } from './pages/CorporatePage';
import { RoadmapPage } from './pages/RoadmapPage';
import { RobotOSPage } from './pages/RobotOSPage';
import { TechPage } from './pages/TechPage';
import { getCoreTemplate, getCoreRoutePuckData } from './features/core-ui';
import type { CoreContentRoute } from './features/core-ui/route-slot';
import { PuckPageRenderer } from './features/page-builder/puck/renderer';

const ROUTES: readonly RoutePath[] = [
  '/corporate', '/tech', '/roadmap', '/about', '/os', '/academy', '/partner', '/admin', '/builder', '/page',
];

function parseRoute(): RoutePath {
  const value = window.location.hash.replace(/^#/, '').split('?')[0] || '/corporate';
  return ROUTES.includes(value as RoutePath) ? (value as RoutePath) : '/corporate';
}

class RouteErrorBoundary extends Component<
  React.PropsWithChildren,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Page rendering failed:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-start justify-center px-5 py-16">
          <p className="page-kicker">APPLICATION ERROR</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Không thể hiển thị trang</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Đã xảy ra lỗi khi tải nội dung. Bạn có thể tải lại trang hoặc quay về trang tổng quan.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="button-primary" onClick={() => window.location.reload()}>Tải lại</button>
            <a className="button-secondary" href="#/corporate">Về tổng quan</a>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function renderPage(route: RoutePath, navigate: (to: RoutePath) => void, lang: Lang) {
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
  const [route, setRoute] = useState<RoutePath>(parseRoute);
  const [lang, setLang] = useState<Lang>('VI');
  const [modal, setModal] = useState<ModalType>('none');

  const navigate = useCallback((to: RoutePath) => {
    if (window.location.hash !== `#${to}`) {
      window.location.hash = to;
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', '#/corporate');
    const onHashChange = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setModal((current) => current === 'command' ? 'none' : 'command');
      }
      if (event.key === 'Escape') setModal('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Bỏ qua đến nội dung chính</a>
      <Navbar route={route} navigate={navigate} lang={lang} setLang={setLang} />
      <main id="main-content" className="app-main" tabIndex={-1}>
        <RouteErrorBoundary key={route}>
          {renderPage(route, navigate, lang)}
        </RouteErrorBoundary>
      </main>
      <Footer navigate={navigate} lang={lang} />
      <SuperAppDock route={route} navigate={navigate} openModal={setModal} />
      <GlobalModals modal={modal} close={() => setModal('none')} navigate={navigate} />
    </div>
  );
}
