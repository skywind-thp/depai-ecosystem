import React, { useEffect, useState } from 'react';
import { PuckPageRenderer } from '../features/page-builder/puck/renderer';
import type { PuckPageData } from '../features/page-builder/puck/schema';
import { GrapesPageRenderer } from '../features/page-builder/grapesjs/renderer';

type PublishedPageRecord = {
  slug: string;
  title: string;
  engine: 'puck' | 'grapesjs';
  content: { data: PuckPageData | Record<string, unknown>; html?: string; css?: string };
  publishedAt: string;
  version: number;
};

export const PublishedPage: React.FC = () => {
  const [page, setPage] = useState<PublishedPageRecord | null>(null);
  const [error, setError] = useState('');
  const slug = new URLSearchParams(window.location.hash.split('?')[1] || '').get('slug') || '';

  useEffect(() => {
    let active = true;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setError('Đường dẫn trang không hợp lệ.');
      return () => { active = false; };
    }
    fetch(`/api/public/pages/${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Không thể tải trang.');
        return result.page as PublishedPageRecord;
      })
      .then((record) => { if (active) setPage(record); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Không thể tải trang.'); });
    return () => { active = false; };
  }, [slug]);

  if (error) return <section className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-6 text-center"><div><h1 className="text-2xl font-semibold text-white">Không thể hiển thị trang</h1><p className="mt-3 text-sm text-slate-400">{error}</p><a href="#/corporate" className="button-secondary mt-6 inline-flex">Về trang chủ</a></div></section>;
  if (!page) return <section className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400" role="status">Đang tải nội dung...</section>;

  return (
    <article className="min-h-[70vh] bg-white">
      {page.engine === 'puck'
        ? <div className="mx-auto max-w-7xl px-4 py-8"><PuckPageRenderer data={page.content.data as PuckPageData}/></div>
        : <GrapesPageRenderer html={page.content.html || ''} css={page.content.css || ''}/>}
    </article>
  );
};
