import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { initFirebaseAdmin, loadFirebaseConfig } from '../server/config/firebase-admin.js';
import { createPageBuilderService } from '../server/services/page-builder-service.js';
import { withTestServer } from './helpers/http-test.mjs';
import { createMockAuth, createMockFirestore, silentLogger } from './helpers/mock-firebase.mjs';

test('loadFirebaseConfig reads valid JSON and handles missing or invalid config gracefully', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depai-fb-cfg-'));
  try {
    assert.equal(loadFirebaseConfig(tmpDir, { logger: silentLogger }), null);

    fs.writeFileSync(
      path.join(tmpDir, 'firebase-applet-config.json'),
      JSON.stringify({ projectId: 'demo-proj', firestoreDatabaseId: 'demo-db' }),
    );
    assert.deepEqual(loadFirebaseConfig(tmpDir, { logger: silentLogger }), {
      projectId: 'demo-proj',
      firestoreDatabaseId: 'demo-db',
    });

    fs.writeFileSync(path.join(tmpDir, 'firebase-applet-config.json'), '{not-json');
    assert.equal(loadFirebaseConfig(tmpDir, { logger: silentLogger }), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('initFirebaseAdmin returns null handles when config is incomplete', () => {
  assert.deepEqual(initFirebaseAdmin(null, { logger: silentLogger }), {
    adminDb: null,
    adminAuth: null,
  });
  assert.deepEqual(initFirebaseAdmin({ projectId: 'only-project' }, { logger: silentLogger }), {
    adminDb: null,
    adminAuth: null,
  });
});

test('Firestore Page Builder transactions roll back atomically on engine mismatch or version conflict', async () => {
  const db = createMockFirestore();
  const service = createPageBuilderService({ adminDb: db, now: () => 1_700_000_000_000 });
  const adminUser = { uid: 'admin-1' };

  await service.saveDraft(
    { slug: 'landing', title: 'Landing', engine: 'grapesjs', html: '<p>V1</p>', css: '' },
    adminUser,
  );
  const snapshotBefore = new Map(db.store);

  await assert.rejects(
    () =>
      service.saveDraft(
        { slug: 'landing', title: 'Switched', engine: 'puck', data: { root: {}, content: [] } },
        adminUser,
      ),
    (error) => error.statusCode === 409,
  );

  // Confirm no partial write or phantom version document was persisted
  assert.equal(db.store.size, snapshotBefore.size);
  assert.equal(db.store.has('page_builder_pages/landing/versions/00000002'), false);
  assert.equal(db.store.get('page_builder_pages/landing').version, 1);

  // Simulate mismatched version engine in stored version subcollection
  db.store.set('page_builder_pages/landing/versions/00000001', {
    ...db.store.get('page_builder_pages/landing/versions/00000001'),
    engine: 'puck',
  });
  await assert.rejects(
    () => service.restoreVersion('landing', 1, adminUser),
    (error) => error.statusCode === 400 && /engine does not match/i.test(error.message),
  );
});

test('Firestore query and persistence errors on Page Builder and request endpoints return safe HTTP 500', async () => {
  const adminAuth = createMockAuth({
    admin: { claims: { uid: 'admin-1', email: 'admin@depai.vn', email_verified: true, admin: true } },
    user: { claims: { uid: 'user-1', email: 'user@depai.vn', email_verified: true } },
  });

  // Fail queries/gets/adds on application collections while allowing _api_rate_limits transactions
  const failingDb = createMockFirestore({
    failOn: {
      query: (p) => {
        if (p !== '_api_rate_limits') throw new Error('INTERNAL_FIRESTORE_SECRET');
      },
      get: (p) => {
        if (!p.startsWith('_api_rate_limits/')) throw new Error('INTERNAL_FIRESTORE_SECRET');
      },
      add: () => {
        throw new Error('INTERNAL_FIRESTORE_SECRET');
      },
      txGet: (p) => {
        if (p.startsWith('page_builder_pages/')) throw new Error('INTERNAL_FIRESTORE_SECRET');
      },
    },
  });

  const app = createApp({ adminDb: failingDb, adminAuth, logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const partnerFail = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer user' },
      body: { nodeId: 'NODE-99', organization: 'Org' },
    });
    assert.equal(partnerFail.status, 500);
    assert.doesNotMatch(partnerFail.text, /INTERNAL_FIRESTORE_SECRET/);

    const myReqFail = await request('/api/my-requests', {
      headers: { authorization: 'Bearer user' },
    });
    assert.equal(myReqFail.status, 500);
    assert.doesNotMatch(myReqFail.text, /INTERNAL_FIRESTORE_SECRET/);

    const listPagesFail = await request('/api/page-builder/pages', {
      headers: { authorization: 'Bearer admin' },
    });
    assert.equal(listPagesFail.status, 500);
    assert.doesNotMatch(listPagesFail.text, /INTERNAL_FIRESTORE_SECRET/);

    const saveFail = await request('/api/page-builder/pages/demo/save', {
      method: 'POST',
      headers: { authorization: 'Bearer admin' },
      body: { title: 'Demo', engine: 'grapesjs', html: '<p>Hi</p>', css: '' },
    });
    assert.equal(saveFail.status, 500);
    assert.deepEqual(saveFail.json, { error: 'Unable to save page.' });
    assert.doesNotMatch(saveFail.text, /INTERNAL_FIRESTORE_SECRET/);

    const publicFail = await request('/api/public/pages/demo');
    assert.equal(publicFail.status, 500);
    assert.deepEqual(publicFail.json, { error: 'Unable to load published page.' });
    assert.doesNotMatch(publicFail.text, /INTERNAL_FIRESTORE_SECRET/);
  });
});

test('firestore.rules enforces owner isolation, immutable scoring fields, verified partner email, and default deny', () => {
  const rules = fs.readFileSync(path.join(process.cwd(), 'firestore.rules'), 'utf8');

  // Users collection: owner-only and immutable scoring fields on update
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /request\.resource\.data\.xp == 0/);
  assert.match(rules, /request\.resource\.data\.quizScore == 0/);
  assert.match(rules, /request\.resource\.data\.xp == resource\.data\.xp/);
  assert.match(rules, /request\.resource\.data\.quizScore == resource\.data\.quizScore/);

  // Contact inquiries & partner requests: immutable client update/delete
  assert.match(rules, /match \/contact_inquiries\/\{inquiryId\}[\s\S]*?allow update, delete: if false;/);
  assert.match(rules, /match \/partner_requests\/\{requestId\}[\s\S]*?request\.auth\.token\.email_verified == true/);
  assert.match(rules, /match \/partner_requests\/\{requestId\}[\s\S]*?allow update, delete: if false;/);

  // Server-only collections (_api_rate_limits, page_builder_pages) are NOT opened to clients
  assert.doesNotMatch(rules, /match \/_api_rate_limits/);
  assert.doesNotMatch(rules, /match \/page_builder_pages/);

  // Catch-all default deny
  assert.match(rules, /match \/\{document=\*\*\}[\s\S]*?allow read, write: if false;/);
});
