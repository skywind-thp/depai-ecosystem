import React from 'react';
import { ArrowUp, ExternalLink, Hexagon, Mail } from 'lucide-react';
import { Lang, RoutePath } from '../data/siteData';

interface FooterProps {
  navigate: (to: RoutePath) => void;
  lang: Lang;
}

export const Footer: React.FC<FooterProps> = ({ navigate, lang }) => {
  const links: { label: string; path: RoutePath }[] = [
    { label: lang === 'VI' ? 'Doanh Nghiệp' : 'Corporate', path: '/corporate' },
    { label: lang === 'VI' ? 'Công Nghệ L1' : 'Core Tech L1', path: '/tech' },
    { label: lang === 'VI' ? 'Lộ Trình' : 'Roadmap', path: '/roadmap' },
    { label: lang === 'VI' ? 'Đối Tác' : 'Partners', path: '/partner' },
    { label: lang === 'VI' ? 'Đào tạo' : 'Training', path: '/academy' },
    { label: lang === 'VI' ? 'Về Chúng Tôi' : 'About Us', path: '/about' },
  ];

  return (
    <footer className="border-t border-white/10 bg-[#02060d] pb-24 pt-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <button
          onClick={() => navigate('/corporate')}
          className="flex items-center gap-2 text-white font-display font-bold cursor-pointer"
        >
          <Hexagon className="w-5 h-5 text-cyan-400" />
          <span>
            ThienPhong<span className="text-cyan-400">Tech</span>
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-400">
          {links.map((l) => (
            <button
              key={l.path}
              onClick={() => navigate(l.path)}
              className="hover:text-cyan-300 transition cursor-pointer"
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <a
            href="mailto:phonghd90.thp@gmail.com"
            className="flex items-center gap-1 hover:text-cyan-300 transition"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{lang === 'VI' ? 'Liên hệ' : 'Contact'}</span>
          </a>
          <a
            href="https://docs.peaq.network/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 hover:text-cyan-300 transition"
          >
            <span>peaq L1</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title="Lên đầu trang"
            className="p-2 rounded-lg bg-white/5 border border-white/10 hover:border-cyan-400/50 text-cyan-300 transition cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
