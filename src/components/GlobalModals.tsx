import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, Search, X } from 'lucide-react';
import { RoutePath } from '../data/siteData';
import { ModalType } from './SuperAppDock';

interface GlobalModalsProps {
  modal: ModalType;
  close: () => void;
  navigate: (to: RoutePath) => void;
}

const COMMANDS: { label: string; description: string; path: RoutePath }[] = [
  { label: 'Tổng quan doanh nghiệp', description: 'DePAI Ecosystem', path: '/corporate' },
  { label: 'Kiến trúc công nghệ', description: 'Các lớp công nghệ và mô phỏng', path: '/tech' },
  { label: 'RobotOS', description: 'Không gian mô phỏng cục bộ', path: '/os' },
  { label: 'Học viện DePAI', description: 'Chương trình học và bài kiểm tra', path: '/academy' },
  { label: 'Lộ trình phát triển', description: 'Các giai đoạn và mục tiêu', path: '/roadmap' },
  { label: 'Thông tin và liên hệ', description: 'Về ThienPhong Tech', path: '/about' },
  { label: 'Cổng đối tác', description: 'Gửi yêu cầu đăng ký Node', path: '/partner' },
  { label: 'Cổng quản trị', description: 'Khu vực xác thực quản trị', path: '/admin' },
];

export const GlobalModals: React.FC<GlobalModalsProps> = ({ modal, close, navigate }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return COMMANDS.filter((item) => !term || `${item.label} ${item.description}`.toLocaleLowerCase().includes(term));
  }, [query]);

  useEffect(() => {
    if (modal === 'command') {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [modal]);

  if (modal !== 'command') return null;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="command-title" className="command-dialog">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-teal-400/10 p-2 text-teal-200"><Command className="h-4 w-4" /></span>
            <div>
              <h2 id="command-title" className="text-sm font-semibold text-white">Bảng điều hướng</h2>
              <p className="text-[11px] text-slate-500">Chọn phân hệ cần mở</p>
            </div>
          </div>
          <button type="button" onClick={close} className="icon-button" aria-label="Đóng"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-4">
          <label htmlFor="command-search" className="sr-only">Tìm phân hệ</label>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3">
            <Search className="h-4 w-4 text-slate-500" />
            <input ref={inputRef} id="command-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm phân hệ..." className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-500" />
            <kbd className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-500">ESC</kbd>
          </div>
          <div className="mt-3 max-h-[min(55vh,420px)] space-y-1 overflow-y-auto">
            {filtered.map((item) => (
              <button key={item.path} type="button" onClick={() => { close(); navigate(item.path); }} className="group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-teal-400/10">
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-200 group-hover:text-white">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{item.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-teal-200" />
              </button>
            ))}
            {filtered.length === 0 && <p className="px-3 py-8 text-center text-sm text-slate-500">Không tìm thấy phân hệ phù hợp.</p>}
          </div>
        </div>
        <div className="border-t border-white/[0.07] px-5 py-3 text-[10px] text-slate-600">Phím tắt: Ctrl/⌘ + K</div>
      </section>
    </div>
  );
};
