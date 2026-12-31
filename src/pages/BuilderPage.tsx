import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Puck } from '@puckeditor/core';
import type { Editor as GrapesEditor } from 'grapesjs';
import grapesjs from 'grapesjs';
import '@puckeditor/core/puck.css';
import 'grapesjs/dist/css/grapes.min.css';
import { useAuth } from '../context/AuthContext';
import { defaultPuckData, puckConfig, PuckPageRenderer } from '../features/page-builder/puck';
import type { PuckPageData } from '../features/page-builder/puck';
import {
  DEFAULT_GRAPES_CSS,
  DEFAULT_GRAPES_HTML,
  exportGrapesProject,
  GRAPES_CUSTOM_BLOCKS,
  GrapesPageRenderer,
} from '../features/page-builder/grapesjs';
import type { GrapesPageSnapshot } from '../features/page-builder/grapesjs';
import { CORE_PAGE_TEMPLATES, getCoreRoutePuckData } from '../features/core-ui';
import type { CoreContentRoute } from '../features/core-ui/route-slot';
import { useAdminAccess } from '../shared/hooks/useAdminAccess';
import { useApiClient } from '../shared/hooks/useApiClient';
import { isValidSlug } from '../shared/utils/slug';
import { AccessStateView } from '../app/RouteGuards';

type BuilderMode = 'puck' | 'grapesjs';
type PageSummary = { slug: string; title: string; engine: BuilderMode; status: string; version: number; updatedAt: string };
type VersionEntry = { version: number; title: string; engine: BuilderMode; createdAt: string; createdBy: string; action: string; restoredFrom?: number };
type PageSnapshot = { slug: string; title: string; engine: BuilderMode; draft: { data?: PuckPageData; html?: string; css?: string }; status: string; version: number };

export const BuilderPage: React.FC = () => {
  const { user } = useAuth();
  const access = useAdminAccess(user);
  const apiRequest = useApiClient(user);
  const [mode, setMode] = useState<BuilderMode>('puck');
  const [title, setTitle] = useState('DePAI core page');
  const [slug, setSlug] = useState('depa-page');
  const [puckData, setPuckData] = useState<PuckPageData>(defaultPuckData);
  const [puckEditorKey, setPuckEditorKey] = useState(0);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [activePage, setActivePage] = useState<PageSnapshot | null>(null);
  const [preview, setPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewCss, setPreviewCss] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const grapesHostRef = useRef<HTMLDivElement | null>(null);
  const grapesEditorRef = useRef<GrapesEditor | null>(null);
  const pendingGrapesDataRef = useRef<GrapesPageSnapshot | null>(null);
  const resetGrapesOnUnmountRef = useRef(false);

  const request = useCallback(
    (path: string, init: RequestInit = {}) => apiRequest(path, { ...init, requireAuth: true }),
    [apiRequest]
  );

  const loadPages = useCallback(async () => {
    setPagesLoading(true);
    try {
      const result = await request('/api/page-builder/pages');
      setPages((result.pages as PageSummary[]) || []);
    } finally {
      setPagesLoading(false);
    }
  }, [request]);

  useEffect(() => {
    if (access !== 'allowed') return;
    loadPages().catch((error) => setNotice(error.message));
  }, [access, loadPages]);

  useEffect(() => {
    if (access !== 'allowed' || mode !== 'grapesjs' || !grapesHostRef.current || grapesEditorRef.current) return;
    const editor = grapesjs.init({
      container: grapesHostRef.current,
      height: '680px',
      width: 'auto',
      fromElement: false,
      storageManager: false,
      noticeOnUnload: false,
      components: DEFAULT_GRAPES_HTML,
      style: DEFAULT_GRAPES_CSS,
    });
    if (pendingGrapesDataRef.current) {
      try {
        editor.setComponents(pendingGrapesDataRef.current.html);
        editor.setStyle(pendingGrapesDataRef.current.css);
      }
      catch { setNotice('Không thể nạp dữ liệu GrapesJS của trang.'); }
      pendingGrapesDataRef.current = null;
    }
    resetGrapesOnUnmountRef.current = false;
    for (const block of GRAPES_CUSTOM_BLOCKS) {
      editor.BlockManager.add(block.id, {
        label: block.label,
        category: block.category,
        content: block.content,
      });
    }
    grapesEditorRef.current = editor;
    return () => {
      if (resetGrapesOnUnmountRef.current) {
        resetGrapesOnUnmountRef.current = false;
      } else {
        pendingGrapesDataRef.current = { html: editor.getHtml(), css: editor.getCss() ?? '' };
      }
      editor.destroy();
      grapesEditorRef.current = null;
    };
  }, [access, mode]);

  useEffect(() => {
    if (!preview && mode === 'grapesjs') grapesEditorRef.current?.refresh();
  }, [preview, mode]);

  const currentPayload = useCallback(() => {
    if (mode === 'puck') return { slug, title, engine: mode, data: puckData };
    const editor = grapesEditorRef.current;
    if (!editor) throw new Error('GrapesJS editor chưa sẵn sàng.');
    return { slug, title, engine: mode, ...exportGrapesProject(editor) };
  }, [mode, slug, title, puckData]);

  const loadVersions = useCallback(async (pageSlug: string) => {
    try {
      const result = await request(`/api/page-builder/pages/${pageSlug}/versions`);
      setVersions((result.versions as VersionEntry[]) || []);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Không thể tải lịch sử phiên bản.'); }
  }, [request]);

  const save = useCallback(async (publish = false, overridePuckData?: PuckPageData) => {
    if (!isValidSlug(slug)) { setNotice('Slug chỉ được chứa chữ thường, số và dấu gạch ngang.'); return; }
    setBusy(true);
    try {
      const payload = mode === 'puck' && overridePuckData
        ? { slug, title, engine: mode, data: overridePuckData }
        : currentPayload();
      const result = await request(`/api/page-builder/pages/${slug}/${publish ? 'publish' : 'save'}`, {
        method: 'POST', body: JSON.stringify(payload),
      });
      const savedVersion = typeof result.version === 'number' ? result.version : 1;
      const savedStatus = typeof result.status === 'string' ? result.status : publish ? 'published' : 'draft';
      setActivePage({
        slug, title, engine: mode,
        draft: mode === 'puck' ? { data: overridePuckData || puckData } : { html: 'html' in payload ? payload.html : '', css: 'css' in payload ? payload.css : '' },
        status: savedStatus, version: savedVersion,
      });
      setNotice(publish ? `Đã publish phiên bản ${savedVersion}. Trang công khai: #/page?slug=${slug}` : `Đã lưu bản nháp phiên bản ${savedVersion}.`);
      await loadPages();
      await loadVersions(slug);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không thể lưu trang.');
    } finally { setBusy(false); }
  }, [slug, title, mode, currentPayload, request, loadPages, loadVersions]);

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
      if (page.engine === 'puck') {
        resetGrapesOnUnmountRef.current = true;
        pendingGrapesDataRef.current = null;
        setPuckData(page.draft.data as PuckPageData);
        setPuckEditorKey((key) => key + 1);
      }
      else {
        const nextGrapesData = { html: page.draft.html || '', css: page.draft.css || '' };
        pendingGrapesDataRef.current = nextGrapesData;
        if (grapesEditorRef.current) {
          grapesEditorRef.current.setComponents(nextGrapesData.html);
          grapesEditorRef.current.setStyle(nextGrapesData.css);
          pendingGrapesDataRef.current = null;
        }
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
      setPreviewHtml(typeof result.html === 'string' ? result.html : '');
      setPreviewCss(typeof result.css === 'string' ? result.css : '');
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
    return <AccessStateView access={access} />;
  }

  return (
    <section className="mx-auto w-full max-w-[1700px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div><p className="page-kicker">DEPAI CMS / PAGE BUILDER</p><h1 className="mt-2 text-3xl font-semibold text-white">Visual Page Builder</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Puck là editor chính cho giao diện DePAI và các trang React dùng chung design system. GrapesJS dành riêng cho landing page, microsite và trang chiến dịch cần bố cục HTML/CSS tự do. Hai engine có schema, dữ liệu và renderer độc lập.</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setMode('puck'); setPreview(false); }} disabled={!!activePage && activePage.engine !== 'puck'} aria-pressed={mode === 'puck'} className={mode === 'puck' ? 'button-primary' : 'button-secondary'}>Puck · Core DePAI UI</button>
          <button type="button" onClick={() => { setMode('grapesjs'); setPreview(false); }} disabled={!!activePage && activePage.engine !== 'grapesjs'} aria-pressed={mode === 'grapesjs'} className={mode === 'grapesjs' ? 'button-primary' : 'button-secondary'}>GrapesJS · Landing/Campaign</button>
        </div>
      </div>

      {mode === 'puck' && !activePage && (
        <div className="mb-5 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.04] p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-white">DePAI Core page templates</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">Bắt đầu từ một trang hiện hữu. Template sử dụng trusted React route slot; logic và tương tác của trang gốc không bị chuyển thành HTML có thể chỉnh sửa.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {CORE_PAGE_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => {
                  setPuckData(getCoreRoutePuckData(template.route as CoreContentRoute));
                  setTitle(template.label);
                  setSlug(template.id);
                  setPuckEditorKey((key) => key + 1);
                  setPreview(false);
                }}
                className="rounded-xl border border-white/10 bg-slate-950/50 px-3 py-3 text-left transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.06]"
              >
                <span className="block text-sm font-semibold text-slate-100">{template.label}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-400">{template.purpose}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {notice && <p role="status" aria-live="polite" className="mb-4 rounded-lg border border-teal-300/20 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">{notice}</p>}
      {busy && <p role="status" className="mb-4 text-xs text-slate-400">Đang xử lý yêu cầu…</p>}

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="cyber-card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-white">Trang đã lưu</h2>
            <button type="button" onClick={() => { resetGrapesOnUnmountRef.current = true; setActivePage(null); setSlug('new-page'); setTitle('DePAI core page'); setMode('puck'); setPuckData(defaultPuckData); setPuckEditorKey((key) => key + 1); pendingGrapesDataRef.current = null; setPreview(false); setVersions([]); }} className="button-primary w-full">+ Tạo trang mới</button>
            <div className="space-y-2" aria-live="polite">{pagesLoading ? <p role="status" className="text-xs text-slate-400">Đang tải danh sách trang…</p> : pageOptions.length ? pageOptions : <p className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-xs leading-5 text-slate-500">Chưa có trang nào được lưu. Tạo trang mới hoặc chọn template để bắt đầu.</p>}</div>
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
              <button type="button" disabled={busy} onClick={() => save(false)} className="button-secondary disabled:opacity-50">{busy ? 'Processing…' : 'Save Draft'}</button>
              <button type="button" disabled={busy} onClick={showPreview} className="button-secondary disabled:opacity-50">Preview</button>
              <button type="button" disabled={busy} onClick={() => save(true)} className="button-primary disabled:opacity-50">Publish</button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white">
            <div className={preview ? 'hidden' : 'block'}>
              {mode === 'puck' ? (
                <div className="depa-puck-editor min-h-[720px]"><Puck key={puckEditorKey} config={puckConfig as never} data={puckData as never} onChange={(next: unknown) => setPuckData(next as PuckPageData)} onPublish={(next: unknown) => save(true, next as PuckPageData)} /></div>
              ) : <div className="depa-grapes-editor"><div ref={grapesHostRef}/></div>}
            </div>
            {preview && (
              <div className="min-h-[680px]">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><span className="text-sm font-semibold text-slate-800">Preview · {title}</span><button type="button" onClick={() => setPreview(false)} className="text-sm text-slate-600 hover:text-slate-950">Quay lại Editor</button></div>
                {mode === 'puck' ? <div className="min-h-[640px] bg-white p-6"><PuckPageRenderer data={puckData}/></div> : <GrapesPageRenderer html={previewHtml} css={previewCss}/>}
              </div>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="cyber-card p-4"><h2 className="text-sm font-semibold text-white">Phân vai editor</h2><p className="mt-1 text-xs leading-5 text-slate-400">Puck là lựa chọn mặc định cho giao diện chính, trang nội dung và các màn hình cần component nhất quán. GrapesJS dùng cho landing page, microsite và campaign page cần tự do về bố cục. Mỗi trang đã lưu được cố định với một engine.</p></div>
            <div className="cyber-card p-4"><h2 className="text-sm font-semibold text-white">Publish security</h2><p className="mt-1 text-xs leading-5 text-slate-400">API yêu cầu Firebase Admin custom claim admin=true. HTML loại bỏ script, event handler và URL nguy hiểm; CSS chỉ cho phép property/value trong allowlist.</p></div>
          </div>
        </div>
      </div>
    </section>
  );
};
