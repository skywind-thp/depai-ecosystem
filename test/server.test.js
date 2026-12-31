import { test, mock, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// In-memory Firestore/Auth doubles; server.js is imported after mocking.
const store = { users: new Map(), contact_inquiries: new Map(), partner_requests: new Map() };
let failWrites = false;
let nextId = 1;

const USERS = {
  verified: { uid: 'u1', email: 'a@example.com', email_verified: true, name: 'Ann' },
  unverified: { uid: 'u2', email: 'b@example.com', email_verified: false },
};

const col = (name) => ({
  doc: (id) => ({
    id,
    set: async (data) => {
      if (failWrites) throw new Error('boom');
      store[name].set(id, data);
    },
  }),
  add: async (data) => {
    if (failWrites) throw new Error('boom');
    const id = `p${nextId++}`;
    store[name].set(id, data);
    return { id };
  },
  where: (_f, _op, uid) => ({
    limit: () => ({
      get: async () => ({
        docs: [...store[name]].filter(([, v]) => v.ownerId === uid).map(([id, v]) => ({ id, data: () => v })),
      }),
    }),
  }),
});

const db = {
  collection: col,
  runTransaction: async (fn) => {
    if (failWrites) throw new Error('boom');
    return fn({
      get: async (ref) => ({
        exists: store.users.has(ref.id),
        data: () => store.users.get(ref.id),
      }),
      set: (ref, data) => store.users.set(ref.id, data),
    });
  },
};

mock.module('firebase-admin/app', {
  namedExports: { initializeApp: () => ({}), getApps: () => [], getApp: () => ({}) },
});
mock.module('firebase-admin/auth', {
  namedExports: {
    getAuth: () => ({
      verifyIdToken: async (t) => {
        if (USERS[t]) return USERS[t];
        throw new Error('invalid');
      },
    }),
  },
});
mock.module('firebase-admin/firestore', { namedExports: { getFirestore: () => db } });

let base;
let server;

before(async () => {
  process.env.PORT = '0';
  const origListen = http.Server.prototype.listen;
  // Capture the server started by server.js on import.
  http.Server.prototype.listen = function (...args) {
    server = this;
    return origListen.apply(this, args);
  };
  await import('../server.js');
  http.Server.prototype.listen = origListen;
  if (!server.listening) await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server?.close());

const post = (path, body, token) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });

test('/api/contact rejects missing and invalid fields', async () => {
  assert.equal((await post('/api/contact', { name: 'x' })).status, 400);
  const r = await post('/api/contact', { name: 'x', email: 'not-an-email', message: 'hi' });
  assert.equal(r.status, 400);
  assert.equal((await post('/api/contact', { name: '   ', email: 'a@b.co', message: 'hi' })).status, 400);
});

test('/api/contact persists anonymous inquiry with sanitized fields', async () => {
  const r = await post('/api/contact', {
    name: `  ${'n'.repeat(200)} `,
    email: 'a@b.co',
    message: 'hello',
  });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.match(j.ticketId, /^DEPAI-[0-9A-Z]+-[0-9A-F]{6}$/);
  assert.equal(j.persisted, true);
  const rec = store.contact_inquiries.get(j.ticketId);
  assert.equal(rec.name.length, 120);
  assert.equal(rec.ownerId, 'server-api');
  assert.equal(rec.topic, 'General');
});

test('/api/contact binds owner to verified user and survives write failure', async () => {
  const j = await (await post('/api/contact', { name: 'a', email: 'a@b.co', message: 'm' }, 'verified')).json();
  assert.equal(store.contact_inquiries.get(j.ticketId).ownerId, 'u1');
  failWrites = true;
  const r = await post('/api/contact', { name: 'a', email: 'a@b.co', message: 'm' });
  failWrites = false;
  assert.equal(r.status, 200);
  assert.equal((await r.json()).persisted, false);
});

test('/api/progress requires a valid token', async () => {
  assert.equal((await post('/api/progress', {})).status, 401);
  assert.equal((await post('/api/progress', {}, 'garbage')).status, 401);
});

test('/api/progress validates inputs', async () => {
  for (const body of [
    { xpDelta: 51 },
    { xpDelta: -1 },
    { xpDelta: 1.5 },
    { xpDelta: '5' },
    { quizScore: 1001 },
    { quizScore: -1 },
    { completedLab: 5 },
    { completedLab: 'x'.repeat(121) },
  ]) {
    assert.equal((await post('/api/progress', body, 'verified')).status, 400, JSON.stringify(body));
  }
});

test('/api/progress accumulates xp, keeps best quiz score, dedupes labs', async () => {
  store.users.clear();
  await post('/api/progress', { xpDelta: 10, quizScore: 80, completedLab: 'lab1' }, 'verified');
  const r = await post('/api/progress', { xpDelta: 5, quizScore: 40, completedLab: ' lab1 ' }, 'verified');
  const { profile } = await r.json();
  assert.equal(profile.xp, 15);
  assert.equal(profile.quizScore, 80);
  assert.deepEqual(profile.completedLabs, ['lab1']);
  assert.equal(profile.uid, 'u1');
});

test('/api/progress caps labs at 50 and returns 500 on transaction failure', async () => {
  store.users.set('u1', { xp: 0, quizScore: 0, completedLabs: Array.from({ length: 50 }, (_, i) => `l${i}`) });
  const { profile } = await (await post('/api/progress', { completedLab: 'extra' }, 'verified')).json();
  assert.equal(profile.completedLabs.length, 50);
  assert.ok(!profile.completedLabs.includes('extra'));
  failWrites = true;
  const r = await post('/api/progress', { xpDelta: 1 }, 'verified');
  failWrites = false;
  assert.equal(r.status, 500);
});

test('/api/partner-requests enforces auth, verified email and nodeId format', async () => {
  assert.equal((await post('/api/partner-requests', { nodeId: 'n1' })).status, 401);
  assert.equal((await post('/api/partner-requests', { nodeId: 'n1' }, 'unverified')).status, 403);
  assert.equal((await post('/api/partner-requests', { nodeId: 'bad id!' }, 'verified')).status, 400);
  assert.equal((await post('/api/partner-requests', {}, 'verified')).status, 400);
});

test('/api/partner-requests creates a PENDING request owned by caller', async () => {
  const r = await post('/api/partner-requests', { nodeId: 'node-1.a', organization: 'Org' }, 'verified');
  assert.equal(r.status, 201);
  const j = await r.json();
  assert.equal(j.status, 'PENDING');
  assert.equal(j.ownerId, 'u1');
  failWrites = true;
  const f = await post('/api/partner-requests', { nodeId: 'n2' }, 'verified');
  failWrites = false;
  assert.equal(f.status, 500);
});

test("/api/my-requests returns only the caller's records", async () => {
  assert.equal((await fetch(base + '/api/my-requests')).status, 401);
  store.partner_requests.set('other', { ownerId: 'someone-else', nodeId: 'x' });
  const r = await fetch(base + '/api/my-requests', { headers: { authorization: 'Bearer verified' } });
  const j = await r.json();
  assert.ok(j.partnerRequests.length >= 1);
  assert.ok(j.partnerRequests.every((p) => p.ownerId === 'u1'));
  assert.ok(j.tickets.every((t) => t.ownerId === 'u1'));
});
