import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { createApp } from '../server/app.js';
import { startServer } from '../server/start.js';
import { createErrorHandler } from '../server/middleware/error-handler.js';
import { withTestServer } from './helpers/http-test.mjs';
import { createMockFirestore, silentLogger } from './helpers/mock-firebase.mjs';

test('startServer starts listening on requested ephemeral port and shuts down cleanly', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'depai-start-'));
  let started;
  try {
    started = startServer({
      rootDir: tmpRoot,
      port: 0,
      host: '127.0.0.1',
      env: {},
      logger: silentLogger,
    });
    await new Promise((resolve) => started.server.once('listening', resolve));
    const { port } = started.server.address();
    assert.ok(port > 0);

    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.dependencies.firestore, 'unconfigured');
  } finally {
    if (started?.server) {
      await new Promise((resolve, reject) =>
        started.server.close((err) => (err ? reject(err) : resolve())),
      );
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('importing server/app.js and creating an app does not bind any network port', () => {
  const handlesBefore = process._getActiveHandles().length;
  const app = createApp({ logger: silentLogger });
  const handlesAfter = process._getActiveHandles().length;

  assert.equal(typeof app, 'function');
  assert.equal(handlesAfter, handlesBefore);
});

test('GET /api/health returns only non-sensitive status fields with no-store cache header', async () => {
  const fixedNow = Date.parse('2026-12-31T12:00:00.000Z');
  const configuredApp = createApp({
    adminDb: createMockFirestore(),
    now: () => fixedNow,
    logger: silentLogger,
  });

  await withTestServer(configuredApp, async ({ request }) => {
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.deepEqual(res.json, {
      status: 'ok',
      service: 'depai-ecosystem',
      version: '5.1.0',
      dependencies: { firestore: 'configured' },
      timestamp: '2026-12-31T12:00:00.000Z',
    });
    assert.equal('projectId' in res.json, false);
    assert.equal('databaseId' in res.json, false);
  });

  const unconfiguredApp = createApp({ adminDb: null, now: () => fixedNow, logger: silentLogger });
  await withTestServer(unconfiguredApp, async ({ request }) => {
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.dependencies.firestore, 'unconfigured');
  });
});

test('POST /api/progress remains permanently disabled with HTTP 410', async () => {
  const app = createApp({ adminDb: createMockFirestore(), logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const res = await request('/api/progress', {
      method: 'POST',
      body: { xpDelta: 50, quizScore: 100, completedLab: 'lab-1' },
    });
    assert.equal(res.status, 410);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(res.json, {
      error: 'Progress sync is disabled until server-side assessment verification is implemented.',
      code: 'PROGRESS_VERIFICATION_UNAVAILABLE',
    });
  });
});

test('unknown /api routes return JSON 404 while non-API routes serve static assets and SPA fallback', async () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'depai-dist-'));
  try {
    fs.writeFileSync(path.join(tmpDist, 'index.html'), '<!doctype html><html><body>DePAI SPA</body></html>');
    fs.writeFileSync(path.join(tmpDist, 'asset.txt'), 'static-asset-ok');

    const app = createApp({ distDir: tmpDist, logger: silentLogger });
    await withTestServer(app, async ({ request }) => {
      const apiMissing = await request('/api/does-not-exist');
      assert.equal(apiMissing.status, 404);
      assert.deepEqual(apiMissing.json, { error: 'API endpoint not found.' });

      const asset = await request('/asset.txt');
      assert.equal(asset.status, 200);
      assert.equal(asset.text, 'static-asset-ok');

      const spa = await request('/technology');
      assert.equal(spa.status, 200);
      assert.match(spa.text, /DePAI SPA/);
    });
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('error middleware handles malformed JSON (400), oversized bodies (413), and internal errors (500) safely', async () => {
  const app = createApp({ adminDb: createMockFirestore(), logger: silentLogger });

  await withTestServer(app, async ({ request }) => {
    const badJson = await request('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"broken": ',
    });
    assert.equal(badJson.status, 400);
    assert.deepEqual(badJson.json, { error: 'Invalid request.' });
    assert.doesNotMatch(badJson.text, /SyntaxError|JSON/i);

    const oversized = await request('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(1024 * 1024 + 512) }),
    });
    assert.equal(oversized.status, 413);
    assert.deepEqual(oversized.json, { error: 'Invalid request.' });
  });

  // Verify unexpected internal errors never leak error messages, stacks, or secrets
  const errorProbeApp = express();
  errorProbeApp.get('/boom', (_req, _res, next) => {
    const err = new Error('SECRET_TOKEN_XYZ leaked from internal stack');
    next(err);
  });
  errorProbeApp.use(createErrorHandler({ logger: silentLogger }));

  await withTestServer(errorProbeApp, async ({ request }) => {
    const res = await request('/boom');
    assert.equal(res.status, 500);
    assert.deepEqual(res.json, { error: 'Internal server error.' });
    assert.doesNotMatch(res.text, /SECRET_TOKEN_XYZ|stack|at /i);
  });

  // When headers are already sent, error middleware MUST delegate to next(error)
  let delegatedError = null;
  const sentRes = {
    headersSent: true,
    status() {
      throw new Error('status() must not be called after headersSent');
    },
    json() {
      throw new Error('json() must not be called after headersSent');
    },
  };
  const postHeaderError = new Error('stream failure');
  createErrorHandler({ logger: silentLogger })(postHeaderError, {}, sentRes, (err) => {
    delegatedError = err;
  });
  assert.equal(delegatedError, postHeaderError);
});
