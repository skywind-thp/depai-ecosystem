import React, { useEffect, useState } from 'react';
import { Footer } from '../components/Footer';
import { GlobalModals } from '../components/GlobalModals';
import { Navbar } from '../components/Navbar';
import { SuperAppDock } from '../components/SuperAppDock';
import type { Lang, RoutePath } from '../shared/types/ui';

interface ApplicationShellProps {
  route: RoutePath;
  navigate: (to: RoutePath) => void;
  lang: Lang;
  setLang: (language: Lang) => void;
  children: React.ReactNode;
}

/**
 * Owns global navigation chrome and overlays. Route rendering remains in App,
 * while page-level data and authorization remain inside their feature modules.
 */
export const ApplicationShell: React.FC<ApplicationShellProps> = ({
  route,
  navigate,
  lang,
  setLang,
  children,
}) => {
  const [modal, setModal] = useState<'none' | 'command'>('none');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setModal((current) => (current === 'command' ? 'none' : 'command'));
      } else if (event.key === 'Escape') {
        setModal('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">Bỏ qua đến nội dung chính</a>
      <Navbar route={route} navigate={navigate} lang={lang} setLang={setLang} />
      <main id="main-content" className="app-main" tabIndex={-1}>
        {children}
      </main>
      <Footer navigate={navigate} lang={lang} />
      <SuperAppDock route={route} navigate={navigate} openModal={setModal} />
      <GlobalModals modal={modal} close={() => setModal('none')} navigate={navigate} />
    </div>
  );
};
