import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Puck, Render } from '@puckeditor/core';
import type { Editor as GrapesEditor } from 'grapesjs';
import grapesjs from 'grapesjs';
import '@puckeditor/core/puck.css';
import 'grapesjs/dist/css/grapes.min.css';
import { useAuth } from '../context/AuthContext';

type BuilderMode = 'puck' | 'grapesjs';
type AccessState = 'checking' | 'allowed' | 'denied' | 'error';
type PageSummary = { slug: string; title: string; engine: BuilderMode; status: string; version: number; updatedAt: string };
type VersionEntry = { version: number; title: string; engine: BuilderMode; createdAt: string; createdBy: string; action: string; restoredFrom?: number };
type PuckPageData = { content: Array<{ type: string; props: Record<string, unknown> }>; root: { props: Record<string, unknown> }; [key: string]: unknown };
type GrapesProjectData = Record<string, unknown>;
type PageSnapshot = { slug: string; title: string; engine: BuilderMode; draft: { data: PuckPageData | GrapesProjectData; html?: string; css?: string }; status: string; version: number };

const defaultPuckData: PuckPageData = {
  content: [
    { type: 'Hero', props: { id: 'Hero-1', title: 'Build the DePAI experience', body: 'Compose responsive React pages from reusable, governed components.', cta: 'Explore the ecosystem' } },
    { type: 'Feature', props: { id: 'Feature-1', title: 'Component-driven design', body: 'Use consistent sections and content blocks across the DePAI website.' } },
  ],
  root: { props: { title: 'DePAI page draft' } },
};

const puckConfig = {
  components: {
    Hero: {
      label: 'Hero section',
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Mô tả' },
        cta: { type: 'text' as const, label: 'Nhãn nút' },
      },
      render: ({ title, body, cta }: { title: string; body: string; cta: string }) => (
        <section className="rounded-2xl border border-teal-300/20 bg-slate-900 px-8 py-14 text-center text-white">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-teal-300">DePAI Ecosystem</p>
          <h1 className="text-3xl font-bold sm:text-5xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-300">{body}</p>
          {cta && <span className="mt-7 inline-flex rounded-lg bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950">{cta}</span>}
        </section>
      ),
    },
    Feature: {
      label: 'Feature card',
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Nội dung' },
      },
      render: ({ title, body }: { title: string; body: string }) => (
        <article className="rounded-xl border border-white/10 bg-slate-900 p-6 text-white">
          <h2 className="text-lg font-semibold text-teal-200">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">{body}</p>
        </article>
      ),
    },
  },
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BuilderPage: React.FC = () => {
  const { user } = useAuth();
  const [access, setAccess] = useState<AccessState>('checking');
  const [mode, setMode] = useState<BuilderMode>('puck');
  const [title, setTitle] = useState('DePAI page');
  const [slug, setSlug] = useState('depa-page');
  const [puckData, setPuckData] = useState<PuckPageData>(defaultPuckData);
  const [grapesData, setGrapesData] = useState<GrapesProjectData | null>(null);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [activePage, setActivePage] = useState<PageSnapshot | null>(null);
  const [preview, setPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const grapesHostRef = useRef<HTMLDivElement | null>(null);
  const grapesEditorRef = useRef<GrapesEditor | null>(null);
  const pendingGrapesDataRef = useRef<GrapesProjectData | null>(null);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    if (!user) throw new Error('Phiên đăng nhập không hợp lệ.');
    const token = await user.getIdToken();
    const response = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
      cache: 'no-store',
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAccess('denied');
      return () => { active = false; };
    }
    user.getIdToken().then((token) => fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
    })).then((response) => {
      if (active) setAccess(response.ok ? 'allowed' : response.status === 401 || response.status === 403 ? 'denied' : 'error');
    }).catch(() => { if (active) setAccess('error'); });
    return () => { active = false; };
  }, [user]);

  const loadPages = useCallback(async () => {
    const result = await request('/api/page-builder/pages');
    setPages(result.pages || []);
  }, [request]);

  useEffect(() => {
    if (access !== 'allowed') return;
    loadPages().catch((error) => setNotice(error.message));
  }, [access, loadPages]);

  useEffect(() => {
    if (access !== 'allowed' || mode !== 'grapesjs' || preview || !grapesHostRef.current || grapesEditorRef.current) return;
    const editor = grapesjs.init({
      container: grapesHostRef.current,
      height: '680px',
      width: 'auto',
      fromElement: false,
      storageManager: false,
      noticeOnUnload: false,
      components: '<main class="depa-landing"><section class="depa-hero"><p>DEPAI ECOSYSTEM</p><h1>Build your next experience</h1><p>Drag blocks into the canvas and customize the layout.</p><a href="#features">Explore</a></section><section id="features"><h2>Composable pages</h2><p>Create HTML and CSS layouts for campaign and landing pages.</p></section></main>',
      style: '.depa-landing{font-family:Arial,sans-serif;color:#e2e8f0;background:#07111d;padding:48px}.depa-hero{max-width:900px;margin:0 auto;padding:64px 24px;text-align:center}.depa-hero h1{font-size:42px;color:#fff}.depa-hero p{line-height:1.7}.depa-hero a{display:inline-block;margin-top:18px;padding:12px 20px;background:#69d9c4;color:#06201d;text-decoration:none;border-radius:8px}#features{max-width:900px;margin:0 auto;padding:32px;border:1px solid #294052;border-radius:16px}',
    });
    if (pendingGrapesDataRef.current) {
      try { editor.loadProjectData(pendingGrapesDataRef.current as Parameters<GrapesEditor['loadProjectData']>[0]); }
      catch { setNotice('Không thể nạp dữ liệu GrapesJS của trang.'); }
      pendingGrapesDataRef.current = null;
    }
    editor.BlockManager.add('depa-section', {
      label: 'DePAI section', category: 'DePAI',
      content: '<section style="padding:32px;background:#102235;color:#e2e8f0"><h2>New section</h2><p>Add your content here.</p></section>',
    });
    editor.BlockManager.add('depa-button', {
      label: 'CTA button', category: 'DePAI',
      content: '<a href="#" style="display:inline-block;padding:12px 18px;background:#69d9c4;color:#06201d;border-radius:8px;text-decoration:none">Call to action</a>',
    });
    grapesEditorRef.current = editor;
    return () => { editor.destroy(); grapesEditorRef.current = null; };
  }, [access, mode, preview]);

  const currentPayload = useCallback(() => {
    if (mode === 'puck') return { slug, title, engine: mode, data: puckData };
    const editor = grapesEditorRef.current;
    const data = editor ? editor.getProjectData() as GrapesProjectData : grapesData;
    if (!data) throw new Error('GrapesJS editor chưa sẵn sàng.');
    return { slug, title, engine: mode, data, html: editor?.getHtml() || '', css: editor?.getCss() || '' };
  }, [mode, slug, title, puckData, grapesData]);

  const save = useCallback(async (publish = false) => {
    if (!slugPattern.test(slug)) { setNotice('Slug chỉ được chứa chữ thường, số và dấu gạch ngang.'); return; }
    setBusy(true);
    try {
      const payload = currentPayload();
      const result = await request(`/api/page-builder/pages/${slug}/${publish ? 'publish' : 'save'}`, {
        method: 'POST', body: JSON.stringify(payload),
      });
      setNotice(publish ? `Đã publish phiên bản ${result.version}.` : `Đã lưu bản nháp phiên bản ${result.version}.`);
      await loadPages();
      await loadVersions(slug);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể lưu trang.');
    } finally { setBusy(false); }
  }, [slug, currentPayload, request, loadPages]);

  const loadVersions = useCallback(async (pageSlug: string) => {
    try {
      const result = await request(`/api/page-builder/pages/${pageSlug}/versions`);
      setVersions(result.versions || []);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Không thể tải lịch sử phiên bản.'); }
  }, [request]);

  const openPage = useCallback(async (pageSlug: string) => {
    setBusy(true);
    try {
      const result = await request(`/api/page-builder/pages/${pageSlug}`);
      const page = result.page as PageSnapshot;
      setActivePage(page);
      setSlug(page.slug);
      setTitle(page.title);
      setMode(page.engine);
      setPreview(false);
      if (page.engine === 'puck') setPuckData(page.draft.data as PuckPageData);
      else {
        pendingGrapesDataRef.current = page.draft.data as GrapesProjectData;
        setGrapesData(page.draft.data as GrapesProjectData);
      }
      await loadVersions(pageSlug);
      setNotice(`Đã mở trang “${page.title}”.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể mở trang.');
    } finally { setBusy(false); }
  }, [request, loadVersions]);

  const restoreVersion = useCallback(async (version: number) => {
    setBusy(true);
    try {
      await request(`/api/page-builder/pages/${slug}/restore/${version}`, { method: 'POST', body: '{}' });
      await openPage(slug);
      setNotice(`Đã khôi phục phiên bản ${version} thành bản nháp mới.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Không thể khôi phục phiên bản.'); }
    finally { setBusy(false); }
  }, [request, slug, openPage]);

  const showPreview = useCallback(async () => {
    setBusy(true);
    try {
      if (mode === 'puck') {
        setPreview(true);
        return;
      }
      const payload = currentPayload();
      const result = await request('/api/page-builder/preview', { method: 'POST', body: JSON.stringify(payload) });
      setPreviewHtml(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial,sans-serif}${result.css}</style></head><body>${result.html}</body></html>`);
      setPreview(true);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể tạo bản xem trước.');
    } finally { setBusy(false); }
  }, [mode, currentPayload, request]);

  const pageOptions = useMemo(() => pages.map((page) => (
    <button key={page.slug} type="button" onClick={() => openPage(page.slug)} className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-left hover:border-teal-300/40">
      <span className="block truncate text-sm font-medium text-white">{page.title}</span>
      <span className="mt-1 block text-[11px] text-slate-400">{page.engine} · v{page.version} · {page.status}</span>
    </button>
  )), [pages, openPage]);

  if (access !== 'allowed') {
    const message = access === 'checking' ? 'Đang xác minh quyền quản trị...' : access === 'denied' ? 'Bạn cần đăng nhập bằng tài khoản có quyền admin.' : 'Không thể xác minh quyền quản trị.';
    return <section className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 text-center"><p className="page-kicker">DEPAI CMS</p><h1 className="mt-3 text-2xl font-semibold text-white">Visual Page Builder</h1><p role={access === 'checking' ? 'status' : 'alert'} className="mt-3 text-sm text-slate-400">{message}</p><a href="#/admin" className="button-secondary mt-6">Mở cổng quản trị</a></section>;
  }

  return (
    <section className="mx-auto w-full max-w-[1700px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div><p className="page-kicker">DEPAI CMS / PAGE BUILDER</p><h1 className="mt-2 text-3xl font-semibold text-white">Visual Page Builder</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Puck quản lý các trang React theo component; GrapesJS thiết kế HTML/CSS tự do. Hai engine có schema, dữ liệu và renderer độc lập.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setMode('puck'); setPreview(false); }} aria-pressed={mode === 'puck'} className={mode === 'puck' ? 'button-primary' : 'button-secondary'}>Puck · React</button>
          <button type="button" onClick={() => { setMode('grapesjs'); setPreview(false); }} aria-pressed={mode === 'grapesjs'} className={mode === 'grapesjs' ? 'button-primary' : 'button-secondary'}>GrapesJS · HTML/CSS</button>
        </div>
      </div>

      {notice && <p role="status" className="mb-4 rounded-lg border border-teal-300/20 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">{notice}</p>}

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="cyber-card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-white">Trang đã lưu</h2>
            <button type="button" onClick={() => { setActivePage(null); setSlug('new-page'); setTitle('New page'); setMode('puck'); setPuckData(defaultPuckData); setGrapesData(null); pendingGrapesDataRef.current = null; setPreview(false); setVersions([]); }} className="button-primary w-full">+ Tạo trang mới</button>
            <div className="space-y-2">{pageOptions.length ? pageOptions : <p className="text-xs text-slate-500">Chưa có trang nào được lưu.</p>}</div>
          </div>
          <div className="cyber-card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-white">Version History</h2>
            {versions.length ? versions.map((entry) => (
              <div key={entry.version} className="rounded-lg border border-white/10 p-2.5">
                <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-white">Version {entry.version}</span><span className="text-[10px] text-slate-400">{entry.action}</span></div>
                <p className="mt-1 text-[10px] text-slate-500">{new Date(entry.createdAt).toLocaleString()}</p>
                <button type="button" disabled={busy} onClick={() => restoreVersion(entry.version)} className="mt-2 text-xs text-teal-300 hover:underline disabled:opacity-50">Khôi phục thành draft</button>
              </div>
            )) : <p className="text-xs text-slate-500">Chọn trang đã lưu để xem lịch sử.</p>}
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="cyber-card flex flex-col gap-3 p-4 md:flex-row">
            <label className="min-w-0 flex-1"><span className="mb-1 block text-xs text-slate-400">Tên trang</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"/></label>
            <label className="min-w-0 flex-1"><span className="mb-1 block text-xs text-slate-400">Slug (không đổi engine sau khi tạo)</span><input value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase())} maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"/></label>
            <div className="flex flex-wrap items-end gap-2">
              <button type="button" disabled={busy} onClick={() => save(false)} className="button-secondary disabled:opacity-50">Save Draft</button>
              <button type="button" disabled={busy} onClick={showPreview} className="button-secondary disabled:opacity-50">Preview</button>
              <button type="button" disabled={busy} onClick={() => save(true)} className="button-primary disabled:opacity-50">Publish</button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white">
            {preview ? (
              <div className="min-h-[680px]">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><span className="text-sm font-semibold text-slate-800">Preview · {title}</span><button type="button" onClick={() => setPreview(false)} className="text-sm text-slate-600 hover:text-slate-950">Quay lại Editor</button></div>
                {mode === 'puck' ? <div className="min-h-[640px] bg-white p-6"><Render config={puckConfig} data={puckData as Parameters<typeof Render>[0]['data']} /></div> : <iframe title="GrapesJS sanitized preview" sandbox="allow-same-origin" srcDoc={previewHtml} className="h-[680px] w-full border-0"/>}
              </div>
            ) : mode === 'puck' ? (
              <div className="depa-puck-editor min-h-[720px]"><Puck config={puckConfig} data={puckData as Parameters<typeof Puck>[0]['data']} onChange={(next) => setPuckData(next as PuckPageData)} onPublish={(next) => { setPuckData(next as PuckPageData); void save(false); }} /></div>
            ) : <div className="depa-grapes-editor"><div ref={grapesHostRef}/></div>}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="cyber-card p-4"><h2 className="text-sm font-semibold text-white">Storage isolation</h2><p className="mt-1 text-xs leading-5 text-slate-400">Puck lưu component data; GrapesJS lưu project data cùng HTML/CSS đã qua bộ lọc server. Mỗi page chỉ được gắn với một engine.</p></div>
            <div className="cyber-card p-4"><h2 className="text-sm font-semibold text-white">Publish security</h2><p className="mt-1 text-xs leading-5 text-slate-400">API yêu cầu Firebase Admin custom claim admin=true. HTML loại bỏ script, event handler và URL nguy hiểm; CSS chỉ cho phép property/value trong allowlist.</p></div>
          </div>
        </div>
      </div>
    </section>
  );
};
