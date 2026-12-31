import React from 'react';
import { ArrowUp, ExternalLink, Hexagon, Mail } from 'lucide-react';
import { Lang, RoutePath } from '../data/siteData';

interface FooterProps {
  navigate: (to: RoutePath) => void;
  lang: Lang;
}

export const Footer: React.FC<FooterProps> = ({ navigate, lang }) => {
  const links: { label: string; path: RoutePath }[] = [
    { label: lang === 'VI' ? 'Tổng quan' : 'Overview', path: '/corporate' },
    { label: lang === 'VI' ? 'Công nghệ' : 'Technology', path: '/tech' },
    { label: lang === 'VI' ? 'RobotOS' : 'RobotOS', path: '/os' },
    { label: lang === 'VI' ? 'Học viện' : 'Academy', path: '/academy' },
    { label: lang === 'VI' ? 'Đối tác' : 'Partners', path: '/partner' },
    { label: lang === 'VI' ? 'Giới thiệu' : 'About', path: '/about' },
  ];

  return (
    <footer className="site-footer">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_2fr_1fr] md:items-center lg:px-8">
        <button type="button" onClick={() => navigate('/corporate')} className="flex items-center gap-3 text-left">
          <span className="brand-icon"><Hexagon className="h-5 w-5" /></span>
          <span>
            <span className="block text-sm font-semibold text-white">ThienPhong<span className="text-teal-300">Tech</span></span>
            <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-500">DePAI Ecosystem</span>
          </span>
        </button>

        <nav aria-label="Điều hướng cuối trang" className="flex flex-wrap gap-x-5 gap-y-3 md:justify-center">
          {links.map((link) => (
            <button key={link.path} type="button" onClick={() => navigate(link.path)} className="text-xs text-slate-400 transition hover:text-teal-200">{link.label}</button>
          ))}
        </nav>

        <div className="flex items-center gap-3 md:justify-end">
          <a href="mailto:phonghd90.thp@gmail.com" className="footer-link"><Mail className="h-3.5 w-3.5" /> {lang === 'VI' ? 'Liên hệ' : 'Contact'}</a>
          <a href="https://docs.peaq.network/" target="_blank" rel="noopener noreferrer" className="footer-link">peaq <ExternalLink className="h-3 w-3" /></a>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="icon-button" aria-label={lang === 'VI' ? 'Lên đầu trang' : 'Back to top'}><ArrowUp className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="mx-auto max-w-[1440px] border-t border-white/[0.07] px-4 py-4 text-[11px] text-slate-600 sm:px-6 lg:px-8">
        © {new Date().getFullYear()} ThienPhong Tech. {lang === 'VI' ? 'Thông tin kỹ thuật trên website cần được đối chiếu với tài liệu và triển khai thực tế.' : 'Technical information should be verified against implementation and primary documentation.'}
      </div>
    </footer>
  );
};
