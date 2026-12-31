import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { sanitizePageCss, sanitizePageHtml } from '../server/validators/grapesjs-sanitizer.js';
import { normalizePagePayload, validatePuckData } from '../server/validators/page-builder.js';
import { withTestServer } from './helpers/http-test.mjs';
import { createMockAuth, createMockFirestore, silentLogger } from './helpers/mock-firebase.mjs';

const TOKENS = {
  'admin-token': {
    claims: { uid: 'admin-1', email: 'admin@depai.vn', email_verified: true, admin: true },
  },
  'user-token': {
    claims: { uid: 'user-1', email: 'user@depai.vn', email_verified: true, admin: false },
  },
  'revoked-admin': {
    revoked: true,
    claims: { uid: 'admin-2', email: 'admin2@depai.vn', email_verified: true, admin: true },
  },
};

const VALID_PUCK_DATA = {
  root: { props: { title: 'Corporate Landing' } },
  content: [{ type: 'HeroBlock', props: { id: 'hero-1', heading: 'DePAI Ecosystem' } }],
};

test('Puck validator accepts valid schema and rejects malformed, oversized, deeply nested, and prototype-polluting payloads', () => {
  assert.equal(validatePuckData(VALID_PUCK_DATA), true);

  assert.equal(validatePuckData(null), false);
  assert.equal(validatePuckData([]), false);
  assert.equal(validatePuckData({ content: [] }), false);
  assert.equal(validatePuckData({ root: [], content: [] }), false);
  assert.equal(validatePuckData({ root: {}, content: 'not-array' }), false);

  // Excessive content items (> 300)
  const tooManyItems = {
    root: {},
    content: Array.from({ length: 301 }, (_, i) => ({ type: 'Card', props: { i } })),
  };
  assert.equal(validatePuckData(tooManyItems), false);

  // Deep nesting (> 12 levels)
  let deep = { leaf: true };
  for (let i = 0; i < 14; i += 1) deep = { child: deep };
  assert.equal(validatePuckData({ root: deep, content: [] }), false);

  // Prototype pollution key
  const polluted = JSON.parse('{"root":{"__proto__":{"polluted":true}},"content":[]}');
  assert.equal(validatePuckData(polluted), false);
  assert.equal(validatePuckData({ root: { constructor: 'bad' }, content: [] }), false);
  assert.equal(validatePuckData({ root: { prototype: 'bad' }, content: [] }), false);

  // Circular reference
  const circular = { root: {}, content: [] };
  circular.root.self = circular;
  assert.equal(validatePuckData(circular), false);

  // Oversized payload (> 450 KB) rejected by normalizePagePayload
  assert.throws(
    () =>
      normalizePagePayload({
        slug: 'oversized-puck',
        title: 'Big Page',
        engine: 'puck',
        data: {
          root: {},
          content: Array.from({ length: 60 }, (_, idx) => ({
            type: 'Text',
            props: { id: `t-${idx}`, body: 'x'.repeat(10_000) },
          })),
        },
      }),
    /exceeds the 450 KB limit/,
  );
});

test('GrapesJS HTML sanitizer strips unsafe tags, event handlers, and dangerous URL schemes', () => {
  const dirty = [
    '<section class="hero" onclick="alert(1)">',
    '<script>alert("xss")</script>',
    '<iframe src="https://evil.example"></iframe>',
    '<img src="javascript:alert(1)" onerror="alert(2)" alt="pic" />',
    '<a href="javascript:void(0)" target="_blank">Bad Link</a>',
    '<a href="//evil.example/phish">Protocol Relative</a>',
    '<a href="https://depai.vn/docs" target="_blank">Safe Link</a>',
    '<p style="color: #111; background-image: url(https://evil.example/x.png); font-size: 16px;">Hello</p>',
    '</section>',
  ].join('');

  const clean = sanitizePageHtml(dirty);
  assert.doesNotMatch(clean, /<script/i);
  assert.doesNotMatch(clean, /<iframe/i);
  assert.doesNotMatch(clean, /onclick|onerror/i);
  assert.doesNotMatch(clean, /javascript:/i);
  assert.doesNotMatch(clean, /\/\/evil\.example/i);
  assert.doesNotMatch(clean, /background-image/i);
  assert.match(clean, /<section class="hero">/);
  assert.match(clean, /href="https:\/\/depai\.vn\/docs"/);
  assert.match(clean, /rel="noopener noreferrer"/);
  assert.match(clean, /font-size:16px/);
});

test('GrapesJS CSS sanitizer preserves allowlisted styles and blocks prohibited constructs', () => {
  const validCss = `
    /* Safe comment */
    .hero { color: #0f172a; padding: 16px 24px; border: 1px solid #334155; display: flex; }
    .hero h1 { font-size: 2rem; z-index: 9999; margin: 0 auto !important; }
  `;
  const cleanCss = sanitizePageCss(validCss);
  assert.match(cleanCss, /\.hero\{color:#0f172a;padding:16px 24px;border:1px solid #334155;display:flex\}/);
  assert.match(cleanCss, /\.hero h1\{font-size:2rem\}/);
  assert.doesNotMatch(cleanCss, /z-index/);
  assert.doesNotMatch(cleanCss, /!important/);

  const prohibitedPayloads = [
    '@import url("https://evil.example/a.css");',
    '@charset "utf-8";',
    '@namespace svg url(http://www.w3.org/2000/svg);',
    '.a { background-color: url(https://evil.example/track.png); }',
    '.a { background-color: u/*bypass*/rl(https://evil.example/track.png); }',
    '.a { width: expression(alert(1)); }',
    '.a { color: javascript:alert(1); }',
    '.a { behavior: url(xss.htc); }',
    '.a { -moz-binding: none; }',
  ];

  for (const badCss of prohibitedPayloads) {
    assert.throws(() => sanitizePageCss(badCss), /prohibited construct/i, `Expected rejection for: ${badCss}`);
  }

  const responsiveCss = `
    .card { display: flex; }
    @media (max-width: 768px) {
      .card { display: block; color: #111; }
      .desktop-only { display: none; }
    }
    @supports (display: grid) {
      .should-drop { display: grid; }
    }
  `;
  const cleanResponsive = sanitizePageCss(responsiveCss);
  assert.equal(
    cleanResponsive,
    '.card{display:flex}\n@media (max-width: 768px){.card{display:block;color:#111}.desktop-only{display:none}}',
  );
  assert.doesNotMatch(cleanResponsive, /should-drop/);
});

test('all admin Page Builder endpoints reject unauthenticated, revoked, and non-admin requests', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);
  const app = createApp({ adminDb, adminAuth, logger: silentLogger });

  const endpoints = [
    ['GET', '/api/page-builder/pages'],
    ['GET', '/api/page-builder/pages/demo'],
    ['POST', '/api/page-builder/preview'],
    ['POST', '/api/page-builder/pages/demo/save'],
    ['POST', '/api/page-builder/pages/demo/publish'],
    ['GET', '/api/page-builder/pages/demo/versions'],
    ['POST', '/api/page-builder/pages/demo/restore/1'],
  ];

  await withTestServer(app, async ({ request }) => {
    for (const [method, endpoint] of endpoints) {
      const noAuth = await request(endpoint, { method, body: method === 'POST' ? {} : undefined });
      assert.equal(noAuth.status, 401, `${method} ${endpoint} should require auth`);

      const revoked = await request(endpoint, {
        method,
        headers: { authorization: 'Bearer revoked-admin' },
        body: method === 'POST' ? {} : undefined,
      });
      assert.equal(revoked.status, 401, `${method} ${endpoint} should reject revoked token`);

      const nonAdmin = await request(endpoint, {
        method,
        headers: { authorization: 'Bearer user-token' },
        body: method === 'POST' ? {} : undefined,
      });
      assert.equal(nonAdmin.status, 403, `${method} ${endpoint} should require admin claim`);
    }
  });
});

test('Page Builder save, publish, version history, restore, engine immutability, and public isolation work end-to-end', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);
  let clock = Date.parse('2026-12-31T14:00:00.000Z');
  const nextTick = () => {
    clock += 1000;
    return clock;
  };
  const app = createApp({ adminDb, adminAuth, now: nextTick, logger: silentLogger });
  const adminHeaders = { authorization: 'Bearer admin-token' };

  await withTestServer(app, async ({ request }) => {
    // 1. Preview endpoint works for GrapesJS and rejects Puck
    const grapesPreview = await request('/api/page-builder/preview', {
      method: 'POST',
      headers: adminHeaders,
      body: {
        slug: 'campaign-q1',
        title: 'Campaign Q1',
        engine: 'grapesjs',
        html: '<section><script>alert(1)</script><h1>Launch</h1></section>',
        css: '.hero { color: #111; } @media (max-width: 768px) { .hero { display: block; } }',
      },
    });
    assert.equal(grapesPreview.status, 200);
    assert.equal(grapesPreview.headers.get('cache-control'), 'no-store');
    assert.equal(grapesPreview.json.html, '<section><h1>Launch</h1></section>');
    assert.equal(
      grapesPreview.json.css,
      '.hero{color:#111}\n@media (max-width: 768px){.hero{display:block}}',
    );

    const puckPreview = await request('/api/page-builder/preview', {
      method: 'POST',
      headers: adminHeaders,
      body: { slug: 'corp', title: 'Corp', engine: 'puck', data: VALID_PUCK_DATA },
    });
    assert.equal(puckPreview.status, 400);
    assert.deepEqual(puckPreview.json, { error: 'Server preview is only required for GrapesJS pages.' });

    const prohibitedCssPreview = await request('/api/page-builder/preview', {
      method: 'POST',
      headers: adminHeaders,
      body: {
        slug: 'campaign-q1',
        title: 'Campaign Q1',
        engine: 'grapesjs',
        html: '<p>Hi</p>',
        css: '@import url("https://evil.example/a.css");',
      },
    });
    assert.equal(prohibitedCssPreview.status, 400);
    assert.deepEqual(prohibitedCssPreview.json, { error: 'CSS contains a prohibited construct.' });

    const badPublicSlug = await request('/api/public/pages/INVALID_SLUG!');
    assert.equal(badPublicSlug.status, 400);
    assert.deepEqual(badPublicSlug.json, { error: 'Invalid page slug.' });

    // 2. Save draft (v1) for Puck page — must NOT be visible on public route
    const saveV1 = await request('/api/page-builder/pages/corporate-home/save', {
      method: 'POST',
      headers: adminHeaders,
      body: { title: 'Corporate v1', engine: 'puck', data: VALID_PUCK_DATA },
    });
    assert.equal(saveV1.status, 200);
    assert.equal(saveV1.json.ok, true);
    assert.equal(saveV1.json.version, 1);
    assert.equal(saveV1.json.status, 'draft');

    const publicDraft = await request('/api/public/pages/corporate-home');
    assert.equal(publicDraft.status, 404);
    assert.deepEqual(publicDraft.json, { error: 'Published page not found.' });

    // 3. Engine immutability: attempting to save GrapesJS over existing Puck slug fails with 409
    const engineConflictSave = await request('/api/page-builder/pages/corporate-home/save', {
      method: 'POST',
      headers: adminHeaders,
      body: { title: 'Conflict', engine: 'grapesjs', html: '<p>Hi</p>', css: '' },
    });
    assert.equal(engineConflictSave.status, 409);
    assert.match(engineConflictSave.json.error, /cannot change builder engine after creation/i);

    // 4. Publish (v2) — public route now serves published content with cache header
    const publishedPuckData = {
      root: { props: { title: 'Published Corporate' } },
      content: [{ type: 'HeroBlock', props: { id: 'hero-2', heading: 'Published v2' } }],
    };
    const publishV2 = await request('/api/page-builder/pages/corporate-home/publish', {
      method: 'POST',
      headers: adminHeaders,
      body: { title: 'Corporate v2', engine: 'puck', data: publishedPuckData },
    });
    assert.equal(publishV2.status, 200);
    assert.equal(publishV2.json.status, 'published');
    assert.equal(publishV2.json.version, 2);

    const publicPublished = await request('/api/public/pages/corporate-home');
    assert.equal(publicPublished.status, 200);
    assert.equal(
      publicPublished.headers.get('cache-control'),
      'public, max-age=60, stale-while-revalidate=300',
    );
    assert.equal(publicPublished.json.page.engine, 'puck');
    assert.deepEqual(publicPublished.json.page.content, { data: publishedPuckData });

    // 5. Save new draft (v3) after publish — public route MUST keep serving published v2, NOT draft v3
    const draftV3Data = {
      root: { props: { title: 'Unpublished Draft v3' } },
      content: [{ type: 'HeroBlock', props: { id: 'hero-3', heading: 'Secret Draft v3' } }],
    };
    const saveV3 = await request('/api/page-builder/pages/corporate-home/save', {
      method: 'POST',
      headers: adminHeaders,
      body: { title: 'Corporate v3 draft', engine: 'puck', data: draftV3Data },
    });
    assert.equal(saveV3.status, 200);
    assert.equal(saveV3.json.version, 3);
    assert.equal(saveV3.json.status, 'published');

    const publicStillV2 = await request('/api/public/pages/corporate-home');
    assert.equal(publicStillV2.status, 200);
    assert.equal(publicStillV2.json.page.title, 'Corporate v2');
    assert.equal(publicStillV2.json.page.version, 2);
    assert.deepEqual(publicStillV2.json.page.content, { data: publishedPuckData });
    assert.doesNotMatch(publicStillV2.text, /Secret Draft v3/);

    // 6. Publish engine conflict also returns 409
    const engineConflictPublish = await request('/api/page-builder/pages/corporate-home/publish', {
      method: 'POST',
      headers: adminHeaders,
      body: { title: 'Conflict Publish', engine: 'grapesjs', html: '<p>No</p>', css: '' },
    });
    assert.equal(engineConflictPublish.status, 409);

    // 7. Restore v1 creates v4 draft with action='restore' & restoredFrom=1 without overwriting published
    const restoreV1 = await request('/api/page-builder/pages/corporate-home/restore/1', {
      method: 'POST',
      headers: adminHeaders,
      body: {},
    });
    assert.equal(restoreV1.status, 200);
    assert.equal(restoreV1.json.version, 4);

    const adminPage = await request('/api/page-builder/pages/corporate-home', { headers: adminHeaders });
    assert.equal(adminPage.status, 200);
    assert.equal(adminPage.json.page.title, 'Corporate v1');
    assert.deepEqual(adminPage.json.page.draft, { data: VALID_PUCK_DATA });
    assert.deepEqual(adminPage.json.page.published, { data: publishedPuckData });

    const publicAfterRestore = await request('/api/public/pages/corporate-home');
    assert.equal(publicAfterRestore.status, 200);
    assert.equal(publicAfterRestore.json.page.title, 'Corporate v2');
    assert.equal(publicAfterRestore.json.page.version, 2);
    assert.deepEqual(publicAfterRestore.json.page.content, { data: publishedPuckData });

    // 8. Version history returns versions 4, 3, 2, 1 in descending order
    const versionsRes = await request('/api/page-builder/pages/corporate-home/versions', {
      headers: adminHeaders,
    });
    assert.equal(versionsRes.status, 200);
    assert.deepEqual(
      versionsRes.json.versions.map((v) => [v.version, v.action]),
      [
        [4, 'restore'],
        [3, 'save'],
        [2, 'publish'],
        [1, 'save'],
      ],
    );
    assert.equal(versionsRes.json.versions[0].restoredFrom, 1);
    assert.equal(versionsRes.json.versions[0].title, 'Corporate v1');

    // 9. List pages returns summary
    const listRes = await request('/api/page-builder/pages', { headers: adminHeaders });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.pages.length, 1);
    assert.equal(listRes.json.pages[0].slug, 'corporate-home');
    assert.equal(listRes.json.pages[0].version, 4);

    // 10. Invalid slug / missing version errors
    const badSlug = await request('/api/page-builder/pages/INVALID_SLUG!', { headers: adminHeaders });
    assert.equal(badSlug.status, 400);

    const missingPage = await request('/api/page-builder/pages/nonexistent', { headers: adminHeaders });
    assert.equal(missingPage.status, 404);

    const missingVersion = await request('/api/page-builder/pages/corporate-home/restore/99', {
      method: 'POST',
      headers: adminHeaders,
      body: {},
    });
    assert.equal(missingVersion.status, 404);

    const invalidVersion = await request('/api/page-builder/pages/corporate-home/restore/0', {
      method: 'POST',
      headers: adminHeaders,
      body: {},
    });
    assert.equal(invalidVersion.status, 400);
  });
});
