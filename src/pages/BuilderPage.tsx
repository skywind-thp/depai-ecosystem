import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Puck } from '@puckeditor/core';
import type { Editor as GrapesEditor } from 'grapesjs';
import grapesjs from 'grapesjs';
import '@puckeditor/core/puck.css';
import 'grapesjs/dist/css/grapes.min.css';
import { useAuth } from '../context/AuthContext';

type BuilderMode = 'puck' | 'grapesjs';
type AccessState = 'checking' | 'allowed' | 'denied' | 'error';

const PUCK_STORAGE_KEY = 'depai:builder:puck:draft:v1';
const GRAPES_STORAGE_KEY = 'depai:builder:grapesjs:draft:v1';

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

const defaultPuckData = {
  content: [
    {
      type: 'Hero',
      props: {
        id: 'Hero-1',
        title: 'Build the DePAI experience',
        body: 'Compose responsive React pages from reusable, governed components.',
        cta: 'Explore the ecosystem',
      },
    },
    {
      type: 'Feature',
      props: {
        id: 'Feature-1',
        title: 'Component-driven design',
        body: 'Use consistent sections and content blocks across the DePAI website.',
      },
    },
  ],
  root: { props: { title: 'DePAI page draft' } },
};

function readPuckDraft() {
  try {
    const raw = window.localStorage.getItem(PUCK_STORAGE_KEY);
    if (!raw) return defaultPuckData;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { content?: unknown }).content)) {
      return parsed as typeof defaultPuckData;
    }
  } catch {
    // Ignore an invalid local draft and fall back to the starter page.
  }
  return defaultPuckData;
}

function readGrapesDraft() {
  try {
    const raw = window.localStorage.getItem(GRAPES_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export const BuilderPage: React.FC = () => {
  const { user } = useAuth();
  const [access, setAccess] = useState<AccessState>('checking');
  const [mode, setMode] = useState<BuilderMode>('puck');
  const [notice, setNotice] = useState('');
  const [puckData, setPuckData] = useState(readPuckDraft);
  const grapesHostRef = useRef<HTMLDivElement | null>(null);
  const grapesEditorRef = useRef<GrapesEditor | null>(null);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAccess('denied');
      return () => { active = false; };
    }

    setAccess('checking');
    user.getIdToken().then((token) => fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })).then((response) => {
      if (active) setAccess(response.ok ? 'allowed' : response.status === 403 || response.status === 401 ? 'denied' : 'error');
    }).catch(() => {
      if (active) setAccess('error');
    });

    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (access !== 'allowed' || mode !== 'grapesjs' || !grapesHostRef.current || grapesEditorRef.current) return;

    const editor = grapesjs.init({
      container: grapesHostRef.current,
      height: '640px',
      width: 'auto',
      fromElement: false,
      storageManager: false,
      noticeOnUnload: false,
      components: '<main class="depa-landing"><section class="depa-hero"><p>DEPAI ECOSYSTEM</p><h1>Build your next experience</h1><p>Drag blocks into the canvas and customize the layout.</p><a href="#features">Explore</a></section><section id="features"><h2>Composable pages</h2><p>Create HTML and CSS layouts for campaign and landing pages.</p></section></main>',
      style: '.depa-landing{font-family:Arial,sans-serif;color:#e2e8f0;background:#07111d;padding:48px}.depa-hero{max-width:900px;margin:0 auto;padding:64px 24px;text-align:center}.depa-hero h1{font-size:42px;color:#fff}.depa-hero p{line-height:1.7}.depa-hero a{display:inline-block;margin-top:18px;padding:12px 20px;background:#69d9c4;color:#06201d;text-decoration:none;border-radius:8px}#features{max-width:900px;margin:0 auto;padding:32px;border:1px solid #294052;border-radius:16px}',
    });

    const saved = readGrapesDraft();
    if (saved) {
      try {
        editor.loadProjectData(saved as Parameters<GrapesEditor['loadProjectData']>[0]);
      } catch {
        setNotice('Không thể đọc bản nháp GrapesJS; đã khởi tạo trang mẫu.');
      }
    }

    editor.BlockManager.add('depa-section', {
      label: 'DePAI section',
      category: 'DePAI',
      content: '<section style="padding:32px;background:#102235;color:#e2e8f0"><h2>New section</h2><p>Add your content here.</p></section>',
    });
    editor.BlockManager.add('depa-button', {
      label: 'CTA button',
      category: 'DePAI',
      content: '<a href="#" style="display:inline-block;padding:12px 18px;background:#69d9c4;color:#06201d;border-radius:8px;text-decoration:none">Call to action</a>',
    });

    grapesEditorRef.current = editor;
    return () => {
      editor.destroy();
      grapesEditorRef.current = null;
    };
  }, [access, mode]);

  const saveGrapesDraft = useCallback(() => {
    const editor = grapesEditorRef.current;
    if (!editor) return;
    try {
      window.localStorage.setItem(GRAPES_STORAGE_KEY, JSON.stringify(editor.getProjectData()));
      setNotice('Đã lưu bản nháp GrapesJS trên trình duyệt này.');
    } catch {
      setNotice('Không thể lưu bản nháp. Kiểm tra dung lượng lưu trữ của trình duyệt.');
    }
  }, []);

  const savePuckDraft = useCallback((data: unknown) => {
    try {
      window.localStorage.setItem(PUCK_STORAGE_KEY, JSON.stringify(data));
      setPuckData(data as typeof defaultPuckData);
      setNotice('Đã lưu bản nháp Puck trên trình duyệt này.');
    } catch {
      setNotice('Không thể lưu bản nháp Puck trên trình duyệt này.');
    }
  }, []);

  if (access !== 'allowed') {
    const message = access === 'checking'
      ? 'Đang xác minh quyền quản trị...'
      : access === 'denied'
        ? 'Bạn cần đăng nhập bằng tài khoản có quyền admin để truy cập Page Builder.'
        : 'Không thể xác minh quyền quản trị. Vui lòng thử lại.';
    return (
      <section className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 text-center">
        <p className="page-kicker">DEPAI CMS</p>
        <h1 className="mt-3 text-2xl font-semibold text-white">Visual Page Builder</h1>
        <p role={access === 'checking' ? 'status' : 'alert'} className="mt-3 text-sm text-slate-400">{message}</p>
        {access === 'denied' && <a href="#/admin" className="button-primary mt-6">Mở cổng quản trị</a>}
        {access === 'error' && <button type="button" onClick={() => window.location.reload()} className="button-secondary mt-6">Thử lại</button>}
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="page-kicker">DEPAI CMS / PAGE BUILDER</p>
          <h1 className="mt-2 text-3xl font-semibold text-white">Visual Page Builder</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Chọn công cụ theo loại nội dung. Puck tạo trang React theo component; GrapesJS tạo bố cục HTML/CSS tự do.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { setMode('puck'); setNotice(''); }} aria-pressed={mode === 'puck'} className={mode === 'puck' ? 'button-primary' : 'button-secondary'}>Puck · React</button>
          <button type="button" onClick={() => { setMode('grapesjs'); setNotice(''); }} aria-pressed={mode === 'grapesjs'} className={mode === 'grapesjs' ? 'button-primary' : 'button-secondary'}>GrapesJS · HTML/CSS</button>
          {mode === 'grapesjs' && <button type="button" onClick={saveGrapesDraft} className="button-secondary">Lưu bản nháp</button>}
        </div>
      </div>

      {notice && <p role="status" className="mb-4 rounded-lg border border-teal-300/20 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">{notice}</p>}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white">
        {mode === 'puck' ? (
          <div className="depa-puck-editor min-h-[720px]">
            <Puck config={puckConfig} data={puckData} onPublish={savePuckDraft} />
          </div>
        ) : (
          <div className="depa-grapes-editor">
            <div ref={grapesHostRef} />
          </div>
        )}
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <div className="cyber-card p-4">
          <h2 className="text-sm font-semibold text-white">Lưu trữ bản nháp</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">Hiện tại bản nháp được lưu cục bộ trên trình duyệt và thiết bị đang sử dụng. Chưa đồng bộ Firestore hoặc xuất bản ra website.</p>
        </div>
        <div className="cyber-card p-4">
          <h2 className="text-sm font-semibold text-white">Kiểm soát xuất bản</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">Chưa có chức năng publish. Nội dung HTML/CSS phải được kiểm tra và làm sạch phía máy chủ trước khi cho phép hiển thị công khai.</p>
        </div>
      </div>
    </section>
  );
};
