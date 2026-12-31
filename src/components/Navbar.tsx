import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Cpu, Globe, GraduationCap, Hexagon, Layers, LogIn, LogOut, Map, Users, Building2 } from 'lucide-react';
import { Lang, RoutePath } from '../data/siteData';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  route: RoutePath;
  navigate: (to: RoutePath) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ route, navigate, lang, setLang }) => {
  const { user, signInWithGoogle, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const ecosystemItems: { path: RoutePath; title: string; badge: string; desc: string; icon: React.ReactNode }[] = [
    {
      path: '/corporate',
      title: lang === 'VI' ? 'Tổng Quan Doanh Nghiệp' : 'Corporate Overview',
      badge: 'Nodes DePIN',
      desc: lang === 'VI' ? 'Mạng lưới Nodes biên & hạ tầng DePIN' : 'Edge Nodes network & DePIN infra',
      icon: <Building2 className="w-4 h-4 text-cyan-400" />,
    },
    {
      path: '/tech',
      title: lang === 'VI' ? 'Công Nghệ Lõi L1 & ZKP' : 'Core Tech L1 & ZKP',
      badge: 'ZKP Snark',
      desc: lang === 'VI' ? 'Substrate peaq L1, mạch SnarkJS Purge-by-default' : 'peaq L1 Substrate & SnarkJS Purge-by-default',
      icon: <Cpu className="w-4 h-4 text-purple-400" />,
    },
    {
      path: '/roadmap',
      title: lang === 'VI' ? 'Lộ Trình Phát Triển 2024-2030' : 'Development Roadmap 2024-2030',
      badge: '5 Horizons',
      desc: lang === 'VI' ? '5 giai đoạn kiến trúc sản phẩm & Simulator' : '5 product architecture phases & Simulator',
      icon: <Map className="w-4 h-4 text-emerald-400" />,
    },
    {
      path: '/partner',
      title: lang === 'VI' ? 'Cổng Kết Nối Đối Tác Node' : 'Node Partner Portal',
      badge: '60 Cụm',
      desc: lang === 'VI' ? 'Quản lý 60 cụm Node công nghiệp phân tán' : 'Manage 60 distributed industrial Node clusters',
      icon: <Layers className="w-4 h-4 text-amber-400" />,
    },
    {
      path: '/about',
      title: lang === 'VI' ? 'Về Chúng Tôi (About Us)' : 'About Us',
      badge: 'Profile',
      desc: lang === 'VI' ? 'Sứ mệnh, Ban sáng lập & 2 trung tâm R&D Hòa Lạc - Đà Nẵng' : 'Mission, Founders & Hoa Lac - Da Nang R&D Centers',
      icon: <Users className="w-4 h-4 text-cyan-300" />,
    },
  ];

  const isEcosystemActive = ['/corporate', '/tech', '/roadmap', '/partner', '/about'].includes(route);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#030811]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          onClick={() => navigate('/corporate')}
          className="flex items-center gap-2.5 group text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.3)] group-hover:border-cyan-300 transition">
            <Hexagon className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="leading-tight">
            <div className="font-display font-bold text-sm sm:text-base tracking-tight text-white">
              ThienPhong<span className="text-cyan-400">Tech</span>
            </div>
            <div className="font-mono text-[10px] tracking-[0.18em] text-cyan-400/80 uppercase">
              DEPAI ECOSYSTEM
            </div>
          </div>
        </button>

        {/* Center Floating Pill Nav */}
        <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/10">
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                isEcosystemActive
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{lang === 'VI' ? 'Hệ Sinh Thái' : 'Ecosystem'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <div className="absolute left-0 mt-2.5 w-[360px] rounded-2xl bg-[#071020]/95 border border-cyan-500/30 shadow-2xl shadow-cyan-950/50 backdrop-blur-xl p-2 z-50">
                <div className="px-3 py-2 flex items-center justify-between border-b border-white/10 mb-1">
                  <span className="font-mono text-[10px] tracking-widest text-cyan-400 uppercase">
                    PHÂN HỆ NỀN TẢNG · 5 PHÂN HỆ
                  </span>
                  <Globe className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <div className="space-y-1">
                  {ecosystemItems.map((item) => (
                    <button
                      key={item.path}
                      onClick={() => {
                        navigate(item.path);
                        setOpen(false);
                      }}
                      className={`w-full flex items-start gap-3 p-2.5 rounded-xl text-left transition cursor-pointer ${
                        route === item.path
                          ? 'bg-cyan-500/15 border border-cyan-400/30'
                          : 'hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="mt-0.5 p-1.5 rounded-lg bg-white/5 border border-white/10">
                        {item.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white truncate">{item.title}</span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 shrink-0">
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{item.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => navigate('/os')}
            className="flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium text-slate-200 hover:text-white hover:bg-white/5 transition cursor-pointer"
          >
            <span>RobotOS 3D</span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 animate-pulse">
              LIVE
            </span>
          </button>

          <button
            onClick={() => navigate('/academy')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
              route === '/academy'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>{lang === 'VI' ? 'Đào tạo' : 'Training'}</span>
          </button>
        </nav>

        {/* Auth & Language Toggle */}
        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-white/5 border border-cyan-500/30 text-xs">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="w-5 h-5 rounded-full" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold text-[10px]">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-slate-200 max-w-[110px] truncate font-mono text-[11px]">
                {user.displayName || user.email?.split('@')[0]}
              </span>
              <button
                onClick={logout}
                title={lang === 'VI' ? 'Đăng xuất' : 'Sign out'}
                className="p-1 rounded-full text-slate-400 hover:text-rose-300 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-xs font-medium transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'VI' ? 'Đăng nhập' : 'Sign in'}</span>
            </button>
          )}
          <div className="flex items-center p-0.5 rounded-full bg-white/5 border border-white/10 font-mono text-xs">
            <button
              onClick={() => setLang('VI')}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                lang === 'VI' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              VI
            </button>
            <button
              onClick={() => setLang('EN')}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                lang === 'EN' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
