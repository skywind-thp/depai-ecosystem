import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Globe2, Hexagon, LogIn, LogOut, Menu, X } from 'lucide-react';
import { Lang, RoutePath } from '../data/siteData';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  route: RoutePath;
  navigate: (to: RoutePath) => void;
  lang: Lang;
  setLang: (language: Lang) => void;
}

const NAV_ITEMS: { path: RoutePath; vi: string; en: string }[] = [
  { path: '/corporate', vi: 'Tổng quan', en: 'Overview' },
  { path: '/tech', vi: 'Công nghệ', en: 'Technology' },
  { path: '/os', vi: 'RobotOS', en: 'RobotOS' },
  { path: '/academy', vi: 'Học viện', en: 'Academy' },
  { path: '/roadmap', vi: 'Lộ trình', en: 'Roadmap' },
  { path: '/about', vi: 'Giới thiệu', en: 'About' },
];

export const Navbar: React.FC<NavbarProps> = ({ route, navigate, lang, setLang }) => {
  const { user, signInWithGoogle, logout, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [route]);

  const go = (path: RoutePath) => {
    setMobileOpen(false);
    navigate(path);
  };

  const renderLinks = (mobile = false) => NAV_ITEMS.map((item) => {
    const active = route === item.path;
    return (
      <button
        key={item.path}
        type="button"
        onClick={() => go(item.path)}
        aria-current={active ? 'page' : undefined}
        className={`nav-link ${active ? 'nav-link-active' : ''} ${mobile ? 'nav-link-mobile' : ''}`}
      >
        {lang === 'VI' ? item.vi : item.en}
        {item.path === '/os' && <span className="ml-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-amber-300">DEMO</span>}
      </button>
    );
  });

  return (
    <header className="site-header sticky top-0 z-40">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <button type="button" onClick={() => go('/corporate')} className="brand-mark" aria-label="ThienPhong Tech — trang tổng quan">
          <span className="brand-icon"><Hexagon className="h-5 w-5" strokeWidth={1.8} /></span>
          <span className="min-w-0 text-left">
            <span className="block text-sm font-semibold tracking-tight text-white">ThienPhong<span className="text-teal-300">Tech</span></span>
            <span className="hidden text-[9px] font-medium uppercase tracking-[0.2em] text-slate-500 sm:block">DePAI Ecosystem</span>
          </span>
        </button>

        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 xl:flex">
          {renderLinks()}
          <button type="button" onClick={() => go('/partner')} className={`nav-link ${route === '/partner' ? 'nav-link-active' : ''}`} aria-current={route === '/partner' ? 'page' : undefined}>
            Đối tác
          </button>
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <div className="language-switch" role="group" aria-label="Ngôn ngữ">
            <button type="button" onClick={() => setLang('VI')} aria-pressed={lang === 'VI'} className={lang === 'VI' ? 'language-active' : ''}>VI</button>
            <button type="button" onClick={() => setLang('EN')} aria-pressed={lang === 'EN'} className={lang === 'EN' ? 'language-active' : ''}>EN</button>
          </div>
          {user ? (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-2">
              {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full object-cover" /> : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-400/15 text-xs font-semibold text-teal-200">{(user.displayName || user.email || 'U')[0].toUpperCase()}</span>}
              <span className="hidden max-w-28 truncate text-xs text-slate-300 2xl:block">{user.displayName || user.email}</span>
              <button type="button" onClick={() => void logout()} className="icon-button" aria-label={lang === 'VI' ? 'Đăng xuất' : 'Sign out'}><LogOut className="h-4 w-4" /></button>
            </div>
          ) : (
            <button type="button" onClick={() => void signInWithGoogle()} disabled={loading} className="button-primary !px-3 !py-2 text-xs">
              <LogIn className="h-3.5 w-3.5" /> {lang === 'VI' ? 'Đăng nhập' : 'Sign in'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <div className="language-switch compact" role="group" aria-label="Ngôn ngữ">
            <button type="button" onClick={() => setLang('VI')} aria-pressed={lang === 'VI'} className={lang === 'VI' ? 'language-active' : ''}>VI</button>
            <button type="button" onClick={() => setLang('EN')} aria-pressed={lang === 'EN'} className={lang === 'EN' ? 'language-active' : ''}>EN</button>
          </div>
          <button type="button" className="icon-button h-10 w-10" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen} aria-controls="mobile-navigation" aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation" className="border-t border-white/10 bg-slate-950/95 px-4 pb-4 pt-3 shadow-2xl backdrop-blur-xl xl:hidden">
          <nav aria-label="Điều hướng di động" className="mx-auto grid max-w-[1440px] gap-1">
            {renderLinks(true)}
            <button type="button" onClick={() => go('/partner')} className={`nav-link nav-link-mobile ${route === '/partner' ? 'nav-link-active' : ''}`}>Đối tác</button>
            <button type="button" onClick={() => go('/admin')} className={`nav-link nav-link-mobile ${route === '/admin' ? 'nav-link-active' : ''}`}>Quản trị</button>
            {user ? (
              <button type="button" onClick={() => { setMobileOpen(false); void logout(); }} className="nav-link nav-link-mobile mt-2 justify-start text-rose-300"><LogOut className="mr-2 h-4 w-4" /> Đăng xuất</button>
            ) : (
              <button type="button" onClick={() => { setMobileOpen(false); void signInWithGoogle(); }} disabled={loading} className="button-primary mt-2 w-full"><LogIn className="h-4 w-4" /> Đăng nhập</button>
            )}
            <button type="button" onClick={() => go('/admin')} className="mt-2 flex items-center gap-1 text-left text-xs text-slate-500 hover:text-teal-300">Cổng quản trị <ArrowUpRight className="h-3 w-3" /></button>
          </nav>
        </div>
      )}
    </header>
  );
};
