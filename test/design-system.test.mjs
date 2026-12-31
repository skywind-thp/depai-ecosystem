import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('global stylesheet loads design-system tokens and component styles', () => {
  const css = read('../src/index.css');
  assert.match(css, /design-system\/tokens\/index\.css/);
  assert.match(css, /design-system\/components\/components\.css/);
});

test('design tokens preserve the existing brand palette', () => {
  const colors = read('../src/design-system/tokens/colors.css');
  assert.match(colors, /#07111d/);
  assert.match(colors, /#0c1a29/);
  assert.match(colors, /#5dd6c1/);
  assert.match(colors, /--ds-color-focus/);
});

test('public component barrel exports the shared primitives', () => {
  const barrel = read('../src/design-system/components/index.ts');
  for (const name of ['Badge', 'Button', 'Card', 'IconButton', 'SectionHeading', 'SelectField', 'Skeleton', 'StatusNotice', 'Tabs', 'TextField']) {
    assert.match(barrel, new RegExp(`export \\* from './${name}'`));
    assert.ok(existsSync(new URL(`../src/design-system/components/${name}.tsx`, import.meta.url)), `${name} source exists`);
  }
});

test('form controls associate labels and validation messages', () => {
  const input = read('../src/design-system/components/TextField.tsx');
  const select = read('../src/design-system/components/SelectField.tsx');
  for (const source of [input, select]) {
    assert.match(source, /htmlFor=\{fieldId\}/);
    assert.match(source, /aria-invalid/);
    assert.match(source, /aria-describedby/);
  }
});

test('tabs expose tab semantics and keyboard navigation', () => {
  const tabs = read('../src/design-system/components/Tabs.tsx');
  assert.match(tabs, /role="tablist"/);
  assert.match(tabs, /role="tab"/);
  assert.match(tabs, /aria-selected/);
  assert.match(tabs, /ArrowRight/);
  assert.match(tabs, /ArrowLeft/);
  assert.match(tabs, /Home/);
  assert.match(tabs, /End/);
});

test('component motion respects reduced-motion preference', () => {
  const css = read('../src/design-system/components/components.css');
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
