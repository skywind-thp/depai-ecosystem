import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public landing page discloses demo data and labels FAQ search', () => {
  const corporate = read('../src/pages/CorporatePage.tsx');
  const notice = read('../src/components/DataNotice.tsx');
  assert.match(corporate, /<DataNotice\\s*\\/>/);
  assert.match(corporate, /htmlFor="corporate-faq-search"/);
  assert.match(corporate, /id="corporate-faq-search"/);
  assert.match(notice, /dữ liệu minh họa/);
  assert.match(notice, /không phải dữ liệu vận hành trực tiếp/);
});

test('FAQ filters and accordion controls expose accessible state', () => {
  const corporate = read('../src/pages/CorporatePage.tsx');
  assert.match(corporate, /aria-pressed=\\{faqCategory === cat\\}/);
  assert.match(corporate, /aria-expanded=\\{isOpen\\}/);
  assert.match(corporate, /aria-controls=\\{`corporate-faq-panel-/);
  assert.match(corporate, /role="region"/);
  assert.match(corporate, /role="status"/);
  assert.match(corporate, /filteredFaqs\\.map/);
});

test('About page tabs provide tab semantics and keyboard navigation', () => {
  const about = read('../src/pages/AboutPage.tsx');
  assert.match(about, /role="tablist"/);
  assert.match(about, /role="tab"/);
  assert.match(about, /aria-selected=\\{tab === t\\.id\\}/);
  assert.match(about, /role="tabpanel"/);
  assert.match(about, /ArrowRight/);
  assert.match(about, /ArrowLeft/);
  assert.match(about, /event\\.key === 'Home'/);
  assert.match(about, /event\\.key === 'End'/);
});

test('contact form controls have explicit label associations and autocomplete', () => {
  const about = read('../src/pages/AboutPage.tsx');
  for (const field of ['name', 'email', 'phone', 'topic', 'message']) {
    assert.match(about, new RegExp('id="contact-' + field + '"'));
    assert.match(about, new RegExp('htmlFor="contact-' + field + '"'));
  }
  assert.match(about, /autoComplete="name"/);
  assert.match(about, /autoComplete="email"/);
  assert.match(about, /autoComplete="tel"/);
});