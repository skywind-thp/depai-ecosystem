import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('admin workspace exposes verified access and separate editor entry points', () => {
  const admin = read('../src/pages/AuthGatePages.tsx');
  assert.match(admin, /admin-workspace-title/);
  assert.match(admin, /Đã xác minh quyền quản trị phía máy chủ/);
  assert.match(admin, /href="#\/builder"/);
  assert.match(admin, /Puck/);
  assert.match(admin, /GrapesJS/);
});

test('page builder communicates loading and busy states accessibly', () => {
  const builder = read('../src/pages/BuilderPage.tsx');
  assert.match(builder, /pagesLoading/);
  assert.match(builder, /Đang tải danh sách trang/);
  assert.match(builder, /aria-live="polite"/);
  assert.match(builder, /Đang xử lý yêu cầu/);
  assert.match(builder, /disabled={busy}/);
});

test('Puck and GrapesJS retain independent schemas, renderers and storage modules', () => {
  const puck = read('../src/features/page-builder/puck/index.ts');
  const grapes = read('../src/features/page-builder/grapesjs/index.ts');
  assert.match(puck, /puckConfig/);
  assert.match(puck, /PuckPageRenderer/);
  assert.match(puck, /isPuckPageData/);
  assert.match(grapes, /GrapesPageRenderer/);
  assert.match(grapes, /isGrapesPageSnapshot/);
  assert.match(grapes, /exportGrapesProject/);
});
