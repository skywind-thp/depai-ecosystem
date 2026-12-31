import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, Search, X } from 'lucide-react';
import type { ModalType, RoutePath } from '../shared/types/ui';
import { COMMAND_ROUTES } from '../app/routes';

interface GlobalModalsProps {
  modal: ModalType;
  close: () => void;
  navigate: (to: RoutePath) => void;
}

const COMMANDS: { label: string; description: string; path: RoutePath }[] = COMMAND_ROUTES.map((route) => ({
  label: route.path === '/corporate'
    ? 'Tổng quan doanh nghiệp'
    : route.path === '/tech'
      ? 'Kiến trúc công nghệ'
      : route.path === '/academy'
        ? 'Học viện DePAI'
        : route.path === '/roadmap'
          ? 'Lộ trình phát triển'
          : route.path === '/about'
            ? 'Thông tin và liên hệ'
            : route.path === '/partner'
              ? 'Cổng đối tác'
              : route.path === '/admin'
                ? 'Cổng quản trị'
                : route.label.VI,
  description: route.description,
  path: route.path,
}));

export const GlobalModals: React.FC<GlobalModalsProps> = ({ modal, close, navigate }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return COMMANDS.filter((item) => !term || `${item.label} ${item.description}`.toLocaleLowerCase().includes(term));
  }, [query]);

  useEffect(() => {
    if (modal !== 'command') {
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    setQuery('');
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 0);

    const containFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )).filter(
        (element) =>
          element.getAttribute('aria-hidden') !== 'true' &&
          element.getClientRects().length > 0 &&
          window.getComputedStyle(element).visibility !== 'hidden',
      );
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!active || !dialogRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', containFocus);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', containFocus);
    };
  }, [modal]);

  if (modal !== 'command') return null;

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="command-title" tabIndex={-1} className="command-dialog">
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
          <div className="mt-3 max-h-[min(55vh,420px)] space-y-1 overflow-y-auto" aria-live="polite">
            {filtered.map((item) => (
              <button key={item.path} type="button" onClick={() => { close(); navigate(item.path); }} className="group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-teal-400/10">
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-200 group-hover:text-white">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{item.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-teal-200" />
              </button>
            ))}
            {filtered.length === 0 && <p role="status" className="px-3 py-8 text-center text-sm text-slate-500">Không tìm thấy phân hệ phù hợp.</p>}
          </div>
        </div>
        <div className="border-t border-white/[0.07] px-5 py-3 text-[10px] text-slate-600">Phím tắt: Ctrl/⌘ + K</div>
      </section>
    </div>
  );
};
