import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createApp } from '../server/app.js';
import { createRateLimiter } from '../server/middleware/rate-limit.js';
import { withTestServer } from './helpers/http-test.mjs';
import { createMockAuth, createMockFirestore, silentLogger } from './helpers/mock-firebase.mjs';

test('distributed rate limiter enforces shared Firestore quota across multiple app instances', async () => {
  const sharedDb = createMockFirestore();
  let currentMs = 1_700_000_000_000;
  const now = () => currentMs;

  const instanceA = createApp({ adminDb: sharedDb, now, logger: silentLogger });
  const instanceB = createApp({ adminDb: sharedDb, now, logger: silentLogger });

  const validBody = {
    name: 'Tester',
    email: 'tester@depai.vn',
    message: 'Rate limit test',
  };

  await withTestServer(instanceA, async ({ request: reqA }) => {
    await withTestServer(instanceB, async ({ request: reqB }) => {
      // POST /api/contact has max: 8 per 60s window.
      // Send 4 requests to instance A and 4 requests to instance B.
      for (let i = 1; i <= 4; i += 1) {
        const resA = await reqA('/api/contact', { method: 'POST', body: validBody });
        assert.equal(resA.status, 201);
        assert.equal(resA.headers.get('ratelimit-limit'), '8');
        assert.equal(resA.headers.get('ratelimit-remaining'), String(8 - i));
      }

      for (let i = 5; i <= 8; i += 1) {
        const resB = await reqB('/api/contact', { method: 'POST', body: validBody });
        assert.equal(resB.status, 201);
        assert.equal(resB.headers.get('ratelimit-limit'), '8');
        assert.equal(resB.headers.get('ratelimit-remaining'), String(8 - i));
      }

      // 9th request on instance A must be rejected with 429 + Retry-After
      const blocked = await reqA('/api/contact', { method: 'POST', body: validBody });
      assert.equal(blocked.status, 429);
      assert.equal(blocked.headers.get('ratelimit-limit'), '8');
      assert.equal(blocked.headers.get('ratelimit-remaining'), '0');
      assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
      assert.deepEqual(blocked.json, { error: 'Too many requests. Please try again later.' });

      // Verify Firestore _api_rate_limits document has TTL expiresAt field
      const rateDocs = [...sharedDb.store.entries()].filter(([k]) => k.startsWith('_api_rate_limits/'));
      assert.equal(rateDocs.length, 1);
      const [, rateRecord] = rateDocs[0];
      assert.equal(rateRecord.count, 8);
      assert.ok(rateRecord.expiresAt instanceof Date);
      assert.equal(rateRecord.expiresAt.getTime(), rateRecord.windowStart + 120_000);

      // Advance clock past the 60s window and confirm counter resets cleanly
      currentMs += 60_001;
      const afterReset = await reqB('/api/contact', { method: 'POST', body: validBody });
      assert.equal(afterReset.status, 201);
      assert.equal(afterReset.headers.get('ratelimit-remaining'), '7');
    });
  });
});

test('rate limiter fails closed with HTTP 503 when Firestore is unavailable or transaction throws', async () => {
  const noDbApp = createApp({ adminDb: null, logger: silentLogger });
  await withTestServer(noDbApp, async ({ request }) => {
    const res = await request('/api/contact', {
      method: 'POST',
      body: { name: 'A', email: 'a@depai.vn', message: 'Hi' },
    });
    assert.equal(res.status, 503);
    assert.deepEqual(res.json, {
      error: 'Request protection service is temporarily unavailable.',
    });
  });

  const failingTxDb = createMockFirestore({ failOn: { runTransaction: true } });
  const adminAuth = createMockAuth({
    admin: { claims: { uid: 'a1', admin: true } },
  });
  const failingApp = createApp({ adminDb: failingTxDb, adminAuth, logger: silentLogger });
  await withTestServer(failingApp, async ({ request }) => {
    const res = await request('/api/admin/me', {
      headers: { authorization: 'Bearer admin' },
    });
    assert.equal(res.status, 503);
    assert.deepEqual(res.json, {
      error: 'Request protection service is temporarily unavailable.',
    });
  });
});

test('rate limiter respects trustProxy configuration when deriving client IP key', async () => {
  const buildProbe = (trustProxy) => {
    const db = createMockFirestore();
    const app = express();
    app.set('trust proxy', trustProxy ? 1 : false);
    const rateLimit = createRateLimiter({ adminDb: db, logger: silentLogger });
    app.get('/probe', rateLimit({ max: 1 }), (_req, res) => res.json({ ok: true }));
    return app;
  };

  // Without trustProxy, spoofed X-Forwarded-For shares the same socket IP bucket
  await withTestServer(buildProbe(false), async ({ request }) => {
    const first = await request('/probe', { headers: { 'x-forwarded-for': '1.1.1.1' } });
    assert.equal(first.status, 200);
    const second = await request('/probe', { headers: { 'x-forwarded-for': '2.2.2.2' } });
    assert.equal(second.status, 429);
  });

  // With trustProxy=true (Cloud Run ingress), distinct X-Forwarded-For IPs get distinct buckets
  await withTestServer(buildProbe(true), async ({ request }) => {
    const first = await request('/probe', { headers: { 'x-forwarded-for': '1.1.1.1' } });
    assert.equal(first.status, 200);
    const second = await request('/probe', { headers: { 'x-forwarded-for': '2.2.2.2' } });
    assert.equal(second.status, 200);
    const third = await request('/probe', { headers: { 'x-forwarded-for': '1.1.1.1' } });
    assert.equal(third.status, 429);
  });
});
