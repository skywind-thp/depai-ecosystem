import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Puck } from '@puckeditor/core';
import type { Editor as GrapesEditor } from 'grapesjs';
import grapesjs from 'grapesjs';
import '@puckeditor/core/puck.css';
import 'grapesjs/dist/css/grapes.min.css';
import { useAuth } from '../context/AuthContext';
import { defaultPuckData, puckConfig } from '../features/page-builder/puck/schema';
import type { PuckPageData } from '../features/page-builder/puck/schema';
import { PuckPageRenderer } from '../features/page-builder/puck/renderer';
import { GrapesPageRenderer } from '../features/page-builder/grapesjs/renderer';
import { exportGrapesProject } from '../features/page-builder/grapesjs/storage';
import { CORE_PAGE_TEMPLATES, getCoreRoutePuckData } from '../features/core-ui';
import type { CoreContentRoute } from '../features/core-ui/route-slot';

type BuilderMode = 'puck' | 'grapesjs';
type AccessState = 'checking' | 'allowed' | 'denied' | 'error';
type PageSummary = { slug: string; title: string; engine: BuilderMode; status: string; version: number; updatedAt: string };
type VersionEntry = { version: number; title: string; engine: BuilderMode; createdAt: string; createdBy: string; action: string; restoredFrom?: number };
type PageSnapshot = { slug: string; title: string; engine: BuilderMode; draft: { data?: PuckPageData; html?: string; css?: string }; status: string; version: number };
type GrapesSnapshot = { html: string; css: string };
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BuilderPage: React.FC = () => {
  const { user } = useAuth();
  const [access, setAccess] = useState<AccessState>('checking');
  const [mode, setMode] = useState<BuilderMode>('puck');
  const [title, setTitle] = useState('DePAI core page');
  const [slug, setSlug] = useState('depa-page');
  const [puckData, setPuckData] = useState<PuckPageData>(defaultPuckData);
  const [puckEditorKey, setPuckEditorKey] = useState(0);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [versions, setVersions] = useState<VersionEntry[]>([]);
  const [activePage, setActivePage] = useState<PageSnapshot | null>(null);
  const [preview, setPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewCss, setPreviewCss] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const grapesHostRef = useRef<HTMLDivElement | null>(null);
  const grapesEditorRef = useRef<GrapesEditor | null>(null);
  const pendingGrapesDataRef = useRef<GrapesSnapshot | null>(null);
  const resetGrapesOnUnmountRef = useRef(false);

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
    if (access !== 'allowed' || mode !== 'grapesjs' || !grapesHostRef.current || grapesEditorRef.current) return;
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
      try {
        editor.setComponents(pendingGrapesDataRef.current.html);
        editor.setStyle(pendingGrapesDataRef.current.css);
      }
      catch { setNotice('Không thể nạp dữ liệu GrapesJS của trang.'); }
      pendingGrapesDataRef.current = null;
    }
    resetGrapesOnUnmountRef.current = false;
    editor.BlockManager.add('depa-section', {
      label: 'DePAI section', category: 'DePAI',
      content: '<section style="padding:32px;background:#102235;color:#e2e8f0"><h2>New section</h2><p>Add your content here.</p></section>',
    });
    editor.BlockManager.add('depa-button', {
      label: 'CTA button', category: 'DePAI',
      content: '<a href="#" style="display:inline-block;padding:12px 18px;background:#69d9c4;color:#06201d;border-radius:8px;text-decoration:none">Call to action</a>',
    });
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
      setVersions(result.versions || []);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Không thể tải lịch sử phiên bản.'); }
  }, [request]);

  const save = useCallback(async (publish = false, overridePuckData?: PuckPageData) => {
    if (!slugPattern.test(slug)) { setNotice('Slug chỉ được chứa chữ thường, số và dấu gạch ngang.'); return; }
    setBusy(true);
    try {
      const payload = mode === 'puck' && overridePuckData
        ? { slug, title, engine: mode, data: overridePuckData }
        : currentPayload();
      const result = await request(`/api/page-builder/pages/${slug}/${publish ? 'publish' : 'save'}`, {
        method: 'POST', body: JSON.stringify(payload),
      });
      setActivePage({
        slug, title, engine: mode,
        draft: mode === 'puck' ? { data: overridePuckData || puckData } : { html: 'html' in payload ? payload.html : '', css: 'css' in payload ? payload.css : '' },
        status: result.status || (publish ? 'published' : 'draft'), version: result.version,
      });
      setNotice(publish ? `Đã publish phiên bản ${result.version}. Trang công khai: #/page?slug=${slug}` : `Đã lưu bản nháp phiên bản ${result.version}.`);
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
      setPreviewHtml(result.html || '');
      setPreviewCss(result.css || '');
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

      {notice && <p role="status" className="mb-4 rounded-lg border border-teal-300/20 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">{notice}</p>}

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="cyber-card space-y-3 p-4">
            <h2 className="text-sm font-semibold text-white">Trang đã lưu</h2>
            <button type="button" onClick={() => { resetGrapesOnUnmountRef.current = true; setActivePage(null); setSlug('new-page'); setTitle('DePAI core page'); setMode('puck'); setPuckData(defaultPuckData); setPuckEditorKey((key) => key + 1); pendingGrapesDataRef.current = null; setPreview(false); setVersions([]); }} className="button-primary w-full">+ Tạo trang mới</button>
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
