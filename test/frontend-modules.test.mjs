import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcRoot = path.join(root, 'src');

function collectSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function resolveRelativeImport(fromFile, specifier) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) || null;
}

function extractRelativeImports(source) {
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  const specifiers = [];
  let match;
  while ((match = regex.exec(source)) !== null) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

test('FE-001: src/ module graph has no circular dependencies', () => {
  const files = collectSourceFiles(srcRoot);
  const graph = new Map();

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const deps = extractRelativeImports(source)
      .map((spec) => resolveRelativeImport(file, spec))
      .filter(Boolean);
    graph.set(file, deps);
  }

  const visited = new Set();
  const inStack = new Set();
  const cycles = [];

  function dfs(node, trail) {
    visited.add(node);
    inStack.add(node);
    for (const dep of graph.get(node) || []) {
      if (!visited.has(dep)) {
        dfs(dep, [...trail, dep]);
      } else if (inStack.has(dep)) {
        const start = trail.indexOf(dep);
        cycles.push([...trail.slice(start), dep].map((p) => path.relative(root, p)).join(' -> '));
      }
    }
    inStack.delete(node);
  }

  for (const file of files) {
    if (!visited.has(file)) dfs(file, [file]);
  }

  assert.deepEqual(cycles, [], `Circular dependencies detected:\n${cycles.join('\n')}`);
});

test('FE-001: App.tsx delegates routes, error boundary, and not-found view to src/app/', () => {
  const app = fs.readFileSync(path.join(srcRoot, 'App.tsx'), 'utf8');
  assert.match(app, /from '\.\/app\/routes'/);
  assert.match(app, /from '\.\/app\/RouteErrorBoundary'/);
  assert.match(app, /from '\.\/app\/NotFoundView'/);
  assert.match(app, /hashchange/);
  assert.doesNotMatch(app, /class RouteErrorBoundary/);
});

test('FE-002: centralized route configuration covers all existing application routes', () => {
  const routesSource = fs.readFileSync(path.join(srcRoot, 'app/routes.ts'), 'utf8');
  for (const route of [
    '/corporate',
    '/tech',
    '/roadmap',
    '/about',
    '/os',
    '/academy',
    '/partner',
    '/admin',
    '/builder',
    '/page',
  ]) {
    assert.ok(routesSource.includes(`'${route}'`), `Missing route definition for ${route}`);
  }
  assert.match(routesSource, /parseHashRoute/);
  assert.match(routesSource, /isNotFound:\s*true/);
  assert.match(routesSource, /requiresAuth:\s*true/);
  assert.match(routesSource, /requiresAdmin:\s*true/);
});

test('FE-002: navigation chrome consumes centralized route definitions', () => {
  for (const [file, symbol] of [
    ['components/Navbar.tsx', 'PRIMARY_NAV_ROUTES'],
    ['components/Footer.tsx', 'FOOTER_ROUTES'],
    ['components/SuperAppDock.tsx', 'DOCK_ROUTES'],
    ['components/GlobalModals.tsx', 'COMMAND_ROUTES'],
  ]) {
    const source = fs.readFileSync(path.join(srcRoot, file), 'utf8');
    assert.match(source, new RegExp(symbol), `${file} must consume ${symbol}`);
  }
});

test('FE-003: required feature boundaries exist and Puck/GrapesJS stay independent', () => {
  for (const barrel of [
    'features/corporate/index.ts',
    'features/technology/index.ts',
    'features/roadmap/index.ts',
    'features/academy/index.ts',
    'features/admin/index.ts',
    'features/page-builder/puck/index.ts',
    'features/page-builder/grapesjs/index.ts',
  ]) {
    assert.ok(fs.existsSync(path.join(srcRoot, barrel)), `Missing feature barrel: ${barrel}`);
  }

  for (const file of collectSourceFiles(path.join(srcRoot, 'features/page-builder/puck'))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /grapesjs/, `${file} must not import from grapesjs`);
  }
  for (const file of collectSourceFiles(path.join(srcRoot, 'features/page-builder/grapesjs'))) {
    const source = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /puck/, `${file} must not import from puck`);
  }
});

test('FE-004: shared hooks and utilities eliminate duplicated admin check and slug regex', () => {
  const adminHook = fs.readFileSync(path.join(srcRoot, 'shared/hooks/useAdminAccess.ts'), 'utf8');
  assert.match(adminHook, /\/api\/admin\/me/);

  const authGate = fs.readFileSync(path.join(srcRoot, 'pages/AuthGatePages.tsx'), 'utf8');
  const builderPage = fs.readFileSync(path.join(srcRoot, 'pages/BuilderPage.tsx'), 'utf8');
  const publishedPage = fs.readFileSync(path.join(srcRoot, 'pages/PublishedPage.tsx'), 'utf8');

  assert.match(authGate, /useAdminAccess/);
  assert.doesNotMatch(authGate, /\/api\/admin\/me/);
  assert.match(builderPage, /useAdminAccess/);
  assert.match(builderPage, /useApiClient/);
  assert.match(builderPage, /isValidSlug/);
  assert.match(builderPage, /AccessStateView/);
  assert.doesNotMatch(builderPage, /\/api\/admin\/me/);
  assert.match(publishedPage, /isValidSlug/);
  assert.match(publishedPage, /getHashQueryParam/);

  const globalModals = fs.readFileSync(path.join(srcRoot, 'components/GlobalModals.tsx'), 'utf8');
  assert.doesNotMatch(globalModals, /from '\.\/SuperAppDock'/);
});

test('FE-005: existing backend API paths remain unchanged in frontend callers', () => {
  const authContext = fs.readFileSync(path.join(srcRoot, 'context/AuthContext.tsx'), 'utf8');
  const aboutPage = fs.readFileSync(path.join(srcRoot, 'pages/AboutPage.tsx'), 'utf8');
  const authGate = fs.readFileSync(path.join(srcRoot, 'pages/AuthGatePages.tsx'), 'utf8');
  const builderPage = fs.readFileSync(path.join(srcRoot, 'pages/BuilderPage.tsx'), 'utf8');
  const publishedPage = fs.readFileSync(path.join(srcRoot, 'pages/PublishedPage.tsx'), 'utf8');

  assert.match(authContext, /\/api\/progress/);
  assert.match(aboutPage, /\/api\/contact/);
  assert.match(authGate, /\/api\/partner-requests/);
  assert.match(builderPage, /\/api\/page-builder\/pages/);
  assert.match(builderPage, /\/api\/page-builder\/preview/);
  assert.match(publishedPage, /\/api\/public\/pages\//);
});

test('Phase 4.6 regression: puckConfig registers CoreRoute for trusted core route slots', () => {
  const puckSchema = fs.readFileSync(path.join(srcRoot, 'features/page-builder/puck/schema.tsx'), 'utf8');
  assert.match(puckSchema, /\bCoreRoute:\s*\{/);
  assert.match(puckSchema, /<CoreRouteSlot route=\{route\} \/>/);
});

test('Phase 4.6 regression: AboutPage has no stray literal newline and SuperAppDock uses nav landmark', () => {
  const aboutPage = fs.readFileSync(path.join(srcRoot, 'pages/AboutPage.tsx'), 'utf8');
  assert.doesNotMatch(aboutPage, />\\n\s*<DataNotice/);
  const dock = fs.readFileSync(path.join(srcRoot, 'components/SuperAppDock.tsx'), 'utf8');
  assert.match(dock, /<nav[^>]*aria-label="Truy cập nhanh"/);
  const navbar = fs.readFileSync(path.join(srcRoot, 'components/Navbar.tsx'), 'utf8');
  assert.match(navbar, /id="mobile-navigation" hidden=\{!mobileOpen\}/);
  const componentsCss = fs.readFileSync(path.join(srcRoot, 'design-system/components/components.css'), 'utf8');
  assert.doesNotMatch(componentsCss, /\.ds-field__control:focus\s*\{[^}]*outline:\s*none/);
});

test('A11Y-001 & A11Y-003 regression: contact confirmation has live region and command dialog recovers outside focus', () => {
  const aboutPage = fs.readFileSync(path.join(srcRoot, 'pages/AboutPage.tsx'), 'utf8');
  assert.match(aboutPage, /role="status"\s+aria-live="polite"\s+aria-atomic="true"/);

  const globalModals = fs.readFileSync(path.join(srcRoot, 'components/GlobalModals.tsx'), 'utf8');
  assert.match(globalModals, /getClientRects\(\)\.length > 0/);
  assert.match(globalModals, /!dialogRef\.current\.contains\(active\)/);
});
