import React from 'react';
import type { RoutePath } from '../data/siteData';

interface NotFoundViewProps {
  path: string;
  navigate: (to: RoutePath) => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ path, navigate }) => (
  <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-start justify-center px-5 py-16">
    <p className="page-kicker">404 · NOT FOUND</p>
    <h1 className="mt-3 text-3xl font-semibold text-white">Không tìm thấy trang</h1>
    <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
      Đường dẫn <code className="rounded bg-white/10 px-1.5 py-0.5 text-teal-200">{path}</code> không tồn tại
      trong hệ sinh thái DePAI. Vui lòng quay về trang tổng quan.
    </p>
    <div className="mt-6 flex flex-wrap gap-3">
      <button type="button" className="button-primary" onClick={() => navigate('/corporate')}>
        Về tổng quan
      </button>
      <button type="button" className="button-secondary" onClick={() => navigate('/tech')}>
        Xem công nghệ
      </button>
    </div>
  </section>
);
