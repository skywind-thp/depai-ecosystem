import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { withTestServer } from './helpers/http-test.mjs';
import { createMockAuth, createMockFirestore, silentLogger } from './helpers/mock-firebase.mjs';

const TOKENS = {
  'valid-verified': {
    claims: { uid: 'user-1', email: 'partner@depai.vn', email_verified: true },
  },
  'valid-unverified': {
    claims: { uid: 'user-2', email: 'unverified@depai.vn', email_verified: false },
  },
  'valid-admin': {
    claims: { uid: 'admin-1', email: 'admin@depai.vn', email_verified: true, admin: true },
  },
  'revoked-token': {
    revoked: true,
    claims: { uid: 'user-revoked', email: 'revoked@depai.vn', email_verified: true, admin: true },
  },
  'expired-token': {
    expired: true,
    claims: { uid: 'user-expired', email: 'expired@depai.vn', email_verified: true },
  },
};

test('POST /api/contact validates fields, persists anonymous/authenticated inquiries, and handles DB failure', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);
  const app = createApp({ adminDb, adminAuth, logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const missing = await request('/api/contact', {
      method: 'POST',
      body: { name: 'Alice', email: 'invalid-email', message: 'Hello' },
    });
    assert.equal(missing.status, 400);
    assert.deepEqual(missing.json, { error: 'Please provide a valid name, email and message.' });

    const anonRes = await request('/api/contact', {
      method: 'POST',
      body: {
        name: '  Nguyen Van A  ',
        email: '  Alice@Example.COM ',
        phone: ' +84901234567 ',
        topic: 'Partnership',
        message: 'Interested in DePAI nodes.',
      },
    });
    assert.equal(anonRes.status, 201);
    assert.equal(anonRes.json.ok, true);
    assert.equal(anonRes.json.persisted, true);
    assert.match(anonRes.json.ticketId, /^DEPAI-[A-Z0-9]+-[A-F0-9]{8}$/);

    const savedAnon = adminDb.store.get(`contact_inquiries/${anonRes.json.ticketId}`);
    assert.equal(savedAnon.ownerId, 'server-api');
    assert.equal(savedAnon.email, 'alice@example.com');
    assert.equal(savedAnon.status, 'OPEN');

    const authRes = await request('/api/contact', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-verified' },
      body: {
        name: 'Partner User',
        email: 'partner@depai.vn',
        message: 'Authenticated inquiry',
      },
    });
    assert.equal(authRes.status, 201);
    const savedAuth = adminDb.store.get(`contact_inquiries/${authRes.json.ticketId}`);
    assert.equal(savedAuth.ownerId, 'user-1');
    assert.equal(savedAuth.topic, 'General');
  });

  // Firestore write failure returns safe 500 without leaking internal error message
  const failingDb = createMockFirestore({ failOn: { create: 'contact_inquiries/' } });
  const failingApp = createApp({ adminDb: failingDb, adminAuth, logger: silentLogger });
  await withTestServer(failingApp, async ({ request }) => {
    const res = await request('/api/contact', {
      method: 'POST',
      body: { name: 'Bob', email: 'bob@depai.vn', message: 'Test failure path' },
    });
    assert.equal(res.status, 500);
    assert.deepEqual(res.json, { error: 'Unable to save your request. Please try again.' });
    assert.doesNotMatch(res.text, /Simulated Firestore failure/);
  });
});

test('POST /api/partner-requests enforces token revocation check, verified email, and nodeId format', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);
  const app = createApp({ adminDb, adminAuth, logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const noToken = await request('/api/partner-requests', {
      method: 'POST',
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(noToken.status, 401);
    assert.deepEqual(noToken.json, { error: 'A valid Firebase ID token is required.' });

    const invalidToken = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer unknown-token' },
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(invalidToken.status, 401);

    const revokedToken = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer revoked-token' },
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(revokedToken.status, 401);
    assert.equal(
      adminAuth.calls.some((call) => call.token === 'revoked-token' && call.checkRevoked === true),
      true,
      'verifyIdToken must be called with checkRevoked=true',
    );

    const expiredToken = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer expired-token' },
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(expiredToken.status, 401);

    const unverified = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-unverified' },
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(unverified.status, 403);
    assert.deepEqual(unverified.json, { error: 'Verified email is required.' });

    const badNodeId = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-verified' },
      body: { nodeId: 'NODE 01 / invalid!' },
    });
    assert.equal(badNodeId.status, 400);
    assert.deepEqual(badNodeId.json, { error: 'Invalid Node ID.' });

    const ok = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-verified' },
      body: { nodeId: 'VN-HN-01.cluster_a', organization: 'ThienPhong Lab' },
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.ok, true);
    assert.equal(ok.json.ownerId, 'user-1');
    assert.equal(ok.json.nodeId, 'VN-HN-01.cluster_a');
    assert.equal(ok.json.organization, 'ThienPhong Lab');
    assert.equal(ok.json.email, 'partner@depai.vn');
    assert.equal(ok.json.status, 'PENDING');
    assert.ok(ok.json.id);
  });
});

test('GET /api/my-requests returns only the authenticated user records and enforces auth', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);

  // Seed documents for user-1 and user-2
  await adminDb.collection('contact_inquiries').doc('DEPAI-U1').create({
    ticketId: 'DEPAI-U1',
    ownerId: 'user-1',
    name: 'User 1',
    email: 'partner@depai.vn',
    topic: 'General',
    message: 'Mine',
    status: 'OPEN',
    createdAt: '2026-12-31T10:00:00.000Z',
  });
  await adminDb.collection('contact_inquiries').doc('DEPAI-U2').create({
    ticketId: 'DEPAI-U2',
    ownerId: 'user-2',
    name: 'User 2',
    email: 'other@depai.vn',
    topic: 'General',
    message: 'Not yours',
    status: 'OPEN',
    createdAt: '2026-12-31T10:01:00.000Z',
  });
  await adminDb.collection('partner_requests').add({
    ownerId: 'user-1',
    nodeId: 'NODE-U1',
    organization: 'Org 1',
    email: 'partner@depai.vn',
    status: 'PENDING',
    createdAt: '2026-12-31T10:02:00.000Z',
  });
  await adminDb.collection('partner_requests').add({
    ownerId: 'user-2',
    nodeId: 'NODE-U2',
    organization: 'Org 2',
    email: 'other@depai.vn',
    status: 'PENDING',
    createdAt: '2026-12-31T10:03:00.000Z',
  });

  const app = createApp({ adminDb, adminAuth, logger: silentLogger });
  await withTestServer(app, async ({ request }) => {
    const unauth = await request('/api/my-requests');
    assert.equal(unauth.status, 401);

    const revoked = await request('/api/my-requests', {
      headers: { authorization: 'Bearer revoked-token' },
    });
    assert.equal(revoked.status, 401);

    const res = await request('/api/my-requests', {
      headers: { authorization: 'Bearer valid-verified' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.tickets.length, 1);
    assert.equal(res.json.tickets[0].id, 'DEPAI-U1');
    assert.equal(res.json.partnerRequests.length, 1);
    assert.equal(res.json.partnerRequests[0].nodeId, 'NODE-U1');
  });
});

test('GET /api/admin/me rejects unauthenticated, revoked, and non-admin tokens and accepts admin claim', async () => {
  const adminDb = createMockFirestore();
  const adminAuth = createMockAuth(TOKENS);
  const app = createApp({ adminDb, adminAuth, logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const noAuth = await request('/api/admin/me');
    assert.equal(noAuth.status, 401);
    assert.deepEqual(noAuth.json, { error: 'Authentication required.' });

    const revoked = await request('/api/admin/me', {
      headers: { authorization: 'Bearer revoked-token' },
    });
    assert.equal(revoked.status, 401);

    const nonAdmin = await request('/api/admin/me', {
      headers: { authorization: 'Bearer valid-verified' },
    });
    assert.equal(nonAdmin.status, 403);
    assert.deepEqual(nonAdmin.json, { error: 'Administrator access required.' });

    const admin = await request('/api/admin/me', {
      headers: { authorization: 'Bearer valid-admin' },
    });
    assert.equal(admin.status, 200);
    assert.deepEqual(admin.json, { ok: true, uid: 'admin-1' });
  });
});

test('transient Firebase Auth network errors return HTTP 503 instead of downgrading contact ownership', async () => {
  const adminDb = createMockFirestore();
  const networkFailingAuth = {
    async verifyIdToken() {
      const err = new Error('Error while making request: ECONNREFUSED');
      err.code = 'app/network-error';
      throw err;
    },
  };
  const app = createApp({ adminDb, adminAuth: networkFailingAuth, logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const contactRes = await request('/api/contact', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-user-token' },
      body: { name: 'Alice', email: 'alice@depai.vn', message: 'Hello' },
    });
    assert.equal(contactRes.status, 503);
    assert.deepEqual(contactRes.json, {
      error: 'Authentication service is temporarily unavailable.',
    });
    const storedContacts = [...adminDb.store.keys()].filter((k) => k.startsWith('contact_inquiries/'));
    assert.equal(storedContacts.length, 0);

    const adminRes = await request('/api/admin/me', {
      headers: { authorization: 'Bearer valid-admin-token' },
    });
    assert.equal(adminRes.status, 503);

    const partnerRes = await request('/api/partner-requests', {
      method: 'POST',
      headers: { authorization: 'Bearer valid-user-token' },
      body: { nodeId: 'NODE-01' },
    });
    assert.equal(partnerRes.status, 503);

    const myReqRes = await request('/api/my-requests', {
      headers: { authorization: 'Bearer valid-user-token' },
    });
    assert.equal(myReqRes.status, 503);

    const pbRes = await request('/api/page-builder/pages', {
      headers: { authorization: 'Bearer valid-admin-token' },
    });
    assert.equal(pbRes.status, 503);
  });
});
