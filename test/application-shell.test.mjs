import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('application shell provides skip navigation and landmark regions', () => {
  const app = read('../src/App.tsx');
  const navbar = read('../src/components/Navbar.tsx');
  const footer = read('../src/components/Footer.tsx');
  const shell = read('../src/app/ApplicationShell.tsx');
  assert.match(shell, /className="skip-link"/);
  assert.match(shell, /<main id="main-content"/);
  assert.match(shell, /<ApplicationShell/);
  assert.match(app, /<ApplicationShell/);
  assert.match(navbar, /<header className="site-header/);
  assert.match(navbar, /aria-label="Điều hướng chính"/);
  assert.match(footer, /<footer className="site-footer">/);
  assert.match(footer, /aria-label="Điều hướng cuối trang"/);
});

test('mobile navigation exposes expanded state and controlled region', () => {
  const navbar = read('../src/components/Navbar.tsx');
  assert.match(navbar, /aria-expanded=\{mobileOpen\}/);
  assert.match(navbar, /aria-controls="mobile-navigation"/);
  assert.match(navbar, /id="mobile-navigation"/);
});

test('command palette traps keyboard focus and restores the prior focus target', () => {
  const modal = read('../src/components/GlobalModals.tsx');
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /containFocus/);
  assert.match(modal, /event\.shiftKey/);
  assert.match(modal, /previousFocusRef\.current\?\.focus\(\)/);
  assert.match(modal, /role="status"/);
  const shell = read('../src/app/ApplicationShell.tsx');
  assert.match(shell, /event\.metaKey \|\| event\.ctrlKey/);
  assert.match(shell, /event\.key === 'Escape'/);
});

test('quick dock remains accessible and supports collapsed state', () => {
  const dock = read('../src/components/SuperAppDock.tsx');
  assert.match(dock, /aria-label="Truy cập nhanh"/);
  assert.match(dock, /aria-current=\{route === path \? 'page' : undefined\}/);
  assert.match(dock, /setCollapsed\(true\)/);
  assert.match(dock, /setCollapsed\(false\)/);
});

test('application shell preserves reduced-motion and mobile safe-area behavior', () => {
  const css = read('../src/index.css');
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /\.quick-dock/);
});
