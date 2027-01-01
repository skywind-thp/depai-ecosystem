import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeApp as initAdminApp, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { createApp } from '../server/app.js';
import {
  terminateProcessGroup,
  waitForPort,
  waitForPortsClosed,
} from './lib/emulator-harness.mjs';
import { buildProvenanceFromEnv } from './validate-qe-evidence.mjs';

const rootDir = process.cwd();
const evidenceDir = path.join(rootDir, 'docs', 'qe', 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

// Fixed synthetic demo-* project ID and isolated loopback emulator ports (never touches production).
const DEMO_PROJECT_ID = 'demo-depai-qe-002';
const AUTH_HOST = '127.0.0.1';
const AUTH_PORT = 9199;
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8180;
const STARTUP_TIMEOUT_MS = (() => {
  const raw = Number(process.env.QE_002_STARTUP_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 60000;
})();

process.env.FIREBASE_AUTH_EMULATOR_HOST = `${AUTH_HOST}:${AUTH_PORT}`;
process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;

const silentLogger = {
  log: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};

async function startHttpServer(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
    server.once('error', reject);
  });
}

async function closeHttpServer(server) {
  if (!server) return;
  await new Promise((resolve) => server.close(() => resolve()));
}

async function exchangeCustomTokenForIdToken(customToken) {
  const url = `http://${AUTH_HOST}:${AUTH_PORT}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-api-key`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  });
  const body = await res.json();
  if (!res.ok || !body.idToken) {
    throw new Error(`Failed to exchange custom token: HTTP ${res.status} ${JSON.stringify(body)}`);
  }
  return body.idToken;
}

async function httpJson(url, { method = 'GET', headers = {}, body = undefined, rawBody = undefined } = {}) {
  const finalHeaders = { ...headers };
  let payload;
  if (rawBody !== undefined) {
    payload = rawBody;
    if (!finalHeaders['content-type']) finalHeaders['content-type'] = 'application/json';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    finalHeaders['content-type'] = 'application/json';
  }
  const res = await fetch(url, { method, headers: finalHeaders, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

function makeFakeDistDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qe002-dist-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body>QE-002</body></html>');
  return dir;
}

async function main() {
  console.log(`[QE-002] Starting isolated Auth (${AUTH_PORT}) + Firestore (${FIRESTORE_PORT}) Emulators (project=${DEMO_PROJECT_ID})...`);
  const emulatorProc = spawn(
    'npx',
    [
      '-y',
      'firebase-tools@14',
      'emulators:start',
      '--config',
      'firebase.api-emulator.json',
      '--project',
      DEMO_PROJECT_ID,
      '--only',
      'auth,firestore',
    ],
    {
      cwd: rootDir,
      stdio: 'inherit',
      detached: true,
    },
  );

  const distDir = makeFakeDistDir();
  const servers = [];
  const results = [];
  const observations = [];
  let adminApp = null;
  let cleanedUp = false;
  let cleanupSummary = null;

  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    await Promise.allSettled(servers.map((s) => closeHttpServer(s)));
    if (adminApp) {
      await deleteAdminApp(adminApp).catch(() => {});
    }
    const teardown = await terminateProcessGroup(emulatorProc);
    const portCheck = await waitForPortsClosed([AUTH_PORT, FIRESTORE_PORT], AUTH_HOST, 5000);
    cleanupSummary = { ...teardown, portsClosed: portCheck.allClosed, openPorts: portCheck.openPorts };
    console.log(
      `[QE-002] Cleanup complete: pgid=${teardown.pgid} directExited=${teardown.directChildAlreadyExited} groupAlive=${teardown.groupAliveAfterCleanup} sigkill=${teardown.escalatedToSigkill} portsClosed=${portCheck.allClosed}`,
    );
    fs.rmSync(distDir, { recursive: true, force: true });
    for (const f of ['firestore-debug.log', 'firebase-debug.log', 'ui-debug.log']) {
      fs.rmSync(path.join(rootDir, f), { force: true });
    }
  };

  const onSignal = (signal) => {
    const exitCode = signal === 'SIGTERM' ? 143 : 130;
    console.warn(`[QE-002] Caught ${signal}, shutting down emulators...`);
    cleanup().finally(() => process.exit(exitCode));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  async function runCase(meta, fn) {
    let pass = false;
    let actualStatus = null;
    let error = null;
    try {
      actualStatus = await fn();
      pass = true;
    } catch (err) {
      error = err?.message || String(err);
      if (typeof err?.actual === 'number') actualStatus = err.actual;
    }
    results.push({
      id: meta.id,
      route: meta.route,
      method: meta.method,
      role: meta.role || 'public',
      harnessMode: meta.harnessMode || 'real-emulator',
      expectedStatus: meta.expectedStatus,
      actualStatus,
      description: meta.description,
      pass,
      error,
    });
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${meta.id} (${meta.harnessMode || 'real-emulator'}): ${meta.description}`);
  }

  try {
    await waitForPort(`http://${AUTH_HOST}:${AUTH_PORT}/`, emulatorProc, STARTUP_TIMEOUT_MS);
    await waitForPort(`http://${FIRESTORE_HOST}:${FIRESTORE_PORT}/`, emulatorProc, STARTUP_TIMEOUT_MS);
    console.log('[QE-002] Emulators ready.');

    adminApp = initAdminApp({ projectId: DEMO_PROJECT_ID }, `qe002-admin-${Date.now()}`);
    const adminAuth = getAdminAuth(adminApp);
    const adminDb = getAdminFirestore(adminApp);

    // Seed deterministic users
    const users = [
      { uid: 'qe2-alice', email: 'alice@depai.test', emailVerified: true, displayName: 'Alice' },
      { uid: 'qe2-bob', email: 'bob@depai.test', emailVerified: true, displayName: 'Bob' },
      { uid: 'qe2-unverified', email: 'unverified@depai.test', emailVerified: false, displayName: 'Unverified' },
      { uid: 'qe2-admin', email: 'admin@depai.test', emailVerified: true, displayName: 'Admin' },
      { uid: 'qe2-revoked', email: 'revoked@depai.test', emailVerified: true, displayName: 'Revoked' },
    ];
    for (const u of users) {
      try { await adminAuth.deleteUser(u.uid); } catch {}
      try {
        const byEmail = await adminAuth.getUserByEmail(u.email);
        await adminAuth.deleteUser(byEmail.uid);
      } catch {}
      await adminAuth.createUser(u);
    }
    await adminAuth.setCustomUserClaims('qe2-admin', { admin: true });

    const aliceIdToken = await exchangeCustomTokenForIdToken(
      await adminAuth.createCustomToken('qe2-alice', { email: 'alice@depai.test', email_verified: true }),
    );
    const bobIdToken = await exchangeCustomTokenForIdToken(
      await adminAuth.createCustomToken('qe2-bob', { email: 'bob@depai.test', email_verified: true }),
    );
    const unverifiedIdToken = await exchangeCustomTokenForIdToken(
      await adminAuth.createCustomToken('qe2-unverified', { email: 'unverified@depai.test', email_verified: false }),
    );
    const adminIdToken = await exchangeCustomTokenForIdToken(
      await adminAuth.createCustomToken('qe2-admin', { email: 'admin@depai.test', email_verified: true, admin: true }),
    );
    const revokedIdToken = await exchangeCustomTokenForIdToken(
      await adminAuth.createCustomToken('qe2-revoked', { email: 'revoked@depai.test', email_verified: true }),
    );

    const bearer = (tok) => ({ Authorization: `Bearer ${tok}` });

    // Deterministic clock for primary app instance
    let clockMs = Date.parse('2026-12-31T12:00:00.000Z');
    const advanceClock = (ms) => { clockMs += ms; };

    const primary = await startHttpServer(
      createApp({
        adminDb,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(primary.server);

    const noDb = await startHttpServer(
      createApp({
        adminDb: null,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(noDb.server);

    const proxyApp = await startHttpServer(
      createApp({
        adminDb,
        adminAuth,
        distDir,
        trustProxy: true,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(proxyApp.server);

    // Fault-injection Auth outage app
    const authOutageAuth = {
      verifyIdToken: async () => {
        const err = new Error('Simulated Auth outage');
        err.code = 'auth/unavailable';
        throw err;
      },
    };
    const authOutage = await startHttpServer(
      createApp({
        adminDb,
        adminAuth: authOutageAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(authOutage.server);

    // Fault-injection Firestore failure app (rate limiter transaction passes via real adminDb; collection writes/reads fail, or separate tx fail)
    const failingRateLimitDb = {
      collection: () => ({
        doc: () => ({}),
      }),
      runTransaction: async () => {
        throw new Error('SIMULATED_FIRESTORE_TX_FAILURE');
      },
    };
    const rlFail = await startHttpServer(
      createApp({
        adminDb: failingRateLimitDb,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(rlFail.server);

    const failingDataDb = {
      collection: (name) => {
        if (name === '_api_rate_limits') return adminDb.collection(name);
        return {
          doc: () => ({
            create: async () => { throw new Error('SECRET_DB_WRITE_ERROR'); },
            get: async () => { throw new Error('SECRET_DB_READ_ERROR'); },
            set: async () => { throw new Error('SECRET_DB_SET_ERROR'); },
            collection: () => ({
              orderBy: () => ({ limit: () => ({ get: async () => { throw new Error('SECRET_DB_LIST_ERROR'); } }) }),
            }),
          }),
          add: async () => { throw new Error('SECRET_DB_ADD_ERROR'); },
          where: () => ({ limit: () => ({ get: async () => { throw new Error('SECRET_DB_QUERY_ERROR'); } }) }),
          orderBy: () => ({ limit: () => ({ get: async () => { throw new Error('SECRET_DB_ORDER_ERROR'); } }) }),
        };
      },
      runTransaction: async (fn) => adminDb.runTransaction(fn),
    };
    const dbFail = await startHttpServer(
      createApp({
        adminDb: failingDataDb,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: silentLogger,
      }),
    );
    servers.push(dbFail.server);

    // ===================== SYS: Health & Error Handling =====================
    await runCase(
      { id: 'SYS-01', route: '/api/health', method: 'GET', expectedStatus: 200, description: 'Health returns ok, no-store, configured firestore, deterministic timestamp' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/health`);
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('cache-control'), 'no-store');
        assert.equal(res.json.status, 'ok');
        assert.equal(res.json.dependencies.firestore, 'configured');
        assert.equal(res.json.timestamp, new Date(clockMs).toISOString());
        return res.status;
      },
    );
    await runCase(
      { id: 'SYS-02', route: '/api/health', method: 'GET', expectedStatus: 200, description: 'Health reports unconfigured firestore when adminDb is null' },
      async () => {
        const res = await httpJson(`${noDb.baseUrl}/api/health`);
        assert.equal(res.status, 200);
        assert.equal(res.json.dependencies.firestore, 'unconfigured');
        return res.status;
      },
    );
    await runCase(
      { id: 'SYS-03', route: '/api/does-not-exist', method: 'GET', expectedStatus: 404, description: 'Unknown API endpoint returns 404 JSON' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/does-not-exist`);
        assert.equal(res.status, 404);
        assert.equal(res.json.error, 'API endpoint not found.');
        return res.status;
      },
    );
    let malformedJson400Body = null;
    await runCase(
      { id: 'SYS-04', route: '/api/contact', method: 'POST', expectedStatus: 400, description: 'Malformed JSON body returns 400 with exact generic body and no parser/stack details' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', rawBody: '{not-valid-json' });
        assert.equal(res.status, 400);
        assert.deepEqual(res.json, { error: 'Invalid request.' });
        assert.equal(res.text.includes('SyntaxError'), false);
        assert.equal(res.text.includes('entity.parse.failed'), false);
        malformedJson400Body = res.json;
        return res.status;
      },
    );
    await runCase(
      { id: 'SYS-05', route: '/api/contact', method: 'POST', expectedStatus: 413, description: 'Oversized JSON body (>1mb) returns 413 matching exact 400 generic body without parser/stack details' },
      async () => {
        const big = JSON.stringify({ name: 'A', email: 'a@b.co', message: 'x'.repeat(1024 * 1024 + 5000) });
        const res = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', rawBody: big });
        assert.equal(res.status, 413);
        assert.deepEqual(res.json, { error: 'Invalid request.' });
        assert.deepEqual(res.json, malformedJson400Body);
        assert.equal(res.text.includes('PayloadTooLargeError'), false);
        assert.equal(res.text.includes('entity.too.large'), false);
        observations.push({
          id: 'OBS-API-05',
          category: 'api-contract',
          route: 'POST /api/contact',
          note: 'Oversized payload (413) and malformed JSON (400) share identical generic body {"error":"Invalid request."} with no stack/parser details.',
          evidence: {
            status400Body: malformedJson400Body,
            status413Body: res.json,
            bodiesIdentical: JSON.stringify(malformedJson400Body) === JSON.stringify(res.json),
          },
        });
        return res.status;
      },
    );
    await runCase(
      { id: 'SYS-06', route: '/api/health', method: 'GET', expectedStatus: 200, description: 'x-powered-by header is disabled' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/health`);
        assert.equal(res.headers.get('x-powered-by'), null);
        return res.status;
      },
    );

    // ===================== PRG: Disabled Progress Write =====================
    await runCase(
      { id: 'PRG-01', route: '/api/progress', method: 'POST', role: 'public', expectedStatus: 410, description: 'POST /api/progress unauthenticated returns 410 PROGRESS_VERIFICATION_UNAVAILABLE' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/progress`, { method: 'POST', body: { xp: 9999 } });
        assert.equal(res.status, 410);
        assert.equal(res.headers.get('cache-control'), 'no-store');
        assert.equal(res.json.code, 'PROGRESS_VERIFICATION_UNAVAILABLE');
        return res.status;
      },
    );
    await runCase(
      { id: 'PRG-02', route: '/api/progress', method: 'POST', role: 'admin', expectedStatus: 410, description: 'POST /api/progress with admin token still returns 410 PROGRESS_VERIFICATION_UNAVAILABLE' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/progress`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { quizScore: 100 },
        });
        assert.equal(res.status, 410);
        assert.equal(res.json.code, 'PROGRESS_VERIFICATION_UNAVAILABLE');
        return res.status;
      },
    );

    // ===================== AUTH: AuthN / AuthZ Matrix =====================
    await runCase(
      { id: 'AUTH-01', route: '/api/admin/me', method: 'GET', role: 'unauth/invalid', expectedStatus: 401, description: 'Missing, malformed, and invalid Bearer tokens return 401' },
      async () => {
        const r1 = await httpJson(`${primary.baseUrl}/api/admin/me`);
        const r2 = await httpJson(`${primary.baseUrl}/api/admin/me`, { headers: { Authorization: 'Basic abc' } });
        const r3 = await httpJson(`${primary.baseUrl}/api/admin/me`, { headers: bearer('not-a-jwt-token') });
        assert.equal(r1.status, 401);
        assert.equal(r2.status, 401);
        assert.equal(r3.status, 401);
        return r3.status;
      },
    );
    await runCase(
      { id: 'AUTH-02', route: '/api/my-requests', method: 'GET', role: 'revoked', expectedStatus: 401, description: 'Pre-revocation ID token works (200), then same token fails verifyIdToken(token, true) with 401 after revokeRefreshTokens()' },
      async () => {
        const beforeRes = await httpJson(`${primary.baseUrl}/api/my-requests`, { headers: bearer(revokedIdToken) });
        assert.equal(beforeRes.status, 200, `Expected pre-revocation token to succeed with 200, got ${beforeRes.status}`);
        await new Promise((r) => setTimeout(r, 1200));
        await adminAuth.revokeRefreshTokens('qe2-revoked');
        const afterRes = await httpJson(`${primary.baseUrl}/api/my-requests`, { headers: bearer(revokedIdToken) });
        if (afterRes.status !== 401) {
          observations.push({
            id: 'OBS-API-AUTH-REVOCATION',
            category: 'emulator-behavior',
            route: 'GET /api/my-requests',
            note: `Firebase Auth Emulator returned HTTP ${afterRes.status} after revokeRefreshTokens(); emulator may not enforce revocation timestamps strictly.`,
          });
          assert.fail(`Expected 401 after revokeRefreshTokens, got ${afterRes.status}`);
        }
        return afterRes.status;
      },
    );
    await runCase(
      { id: 'AUTH-03', route: '/api/admin/me', method: 'GET', role: 'verified-user', expectedStatus: 403, description: 'Valid non-admin user gets 403 on GET /api/admin/me' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/admin/me`, { headers: bearer(aliceIdToken) });
        assert.equal(res.status, 403);
        return res.status;
      },
    );
    await runCase(
      { id: 'AUTH-04', route: '/api/admin/me', method: 'GET', role: 'admin', expectedStatus: 200, description: 'Valid admin custom claim gets 200 { ok: true, uid } on GET /api/admin/me' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/admin/me`, { headers: bearer(adminIdToken) });
        assert.equal(res.status, 200);
        assert.equal(res.json.ok, true);
        assert.equal(res.json.uid, 'qe2-admin');
        return res.status;
      },
    );
    await runCase(
      { id: 'AUTH-05', route: '/api/admin/me', method: 'GET', role: 'fault-injection', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Transient Auth outage returns 503 (not 401/403)' },
      async () => {
        const res = await httpJson(`${authOutage.baseUrl}/api/admin/me`, { headers: bearer(adminIdToken) });
        assert.equal(res.status, 503);
        return res.status;
      },
    );

    // ===================== CON: Contact Inquiries =====================
    advanceClock(120_000);
    await runCase(
      { id: 'CON-01', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 201, description: 'Valid anonymous contact persists with ownerId server-api' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: 'Anon Visitor', email: 'anon@depai.test', message: 'Hello DePAI' },
        });
        assert.equal(res.status, 201);
        assert.equal(res.json.ok, true);
        assert.equal(res.json.persisted, true);
        assert.ok(res.json.ticketId);
        const snap = await adminDb.collection('contact_inquiries').doc(res.json.ticketId).get();
        assert.equal(snap.exists, true);
        assert.equal(snap.data().ownerId, 'server-api');
        assert.equal(snap.data().status, 'OPEN');
        return res.status;
      },
    );
    await runCase(
      { id: 'CON-02', route: '/api/contact', method: 'POST', role: 'verified-user', expectedStatus: 201, description: 'Valid authenticated contact persists with ownerId === decoded.uid' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/contact`, {
          method: 'POST',
          headers: bearer(aliceIdToken),
          body: { name: 'Alice', email: 'alice@depai.test', message: 'Need enterprise demo' },
        });
        assert.equal(res.status, 201);
        const snap = await adminDb.collection('contact_inquiries').doc(res.json.ticketId).get();
        assert.equal(snap.data().ownerId, 'qe2-alice');
        return res.status;
      },
    );
    await runCase(
      { id: 'CON-03', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 400, description: 'Invalid/missing name, email or message returns 400' },
      async () => {
        const r1 = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', body: { name: '', email: 'a@b.co', message: 'Hi' } });
        const r2 = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', body: { name: 'A', email: 'bad-email', message: 'Hi' } });
        const r3 = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', body: { name: 'A', email: 'a@b.co', message: '' } });
        assert.equal(r1.status, 400);
        assert.equal(r2.status, 400);
        assert.equal(r3.status, 400);
        return r1.status;
      },
    );
    await runCase(
      { id: 'CON-04', route: '/api/contact', method: 'POST', role: 'anonymous', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Missing adminDb returns 503 before auth/validation due to rateLimit() middleware ordering (OBS-API-01)' },
      async () => {
        const resValid = await httpJson(`${noDb.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: 'Anon', email: 'a@b.co', message: 'Hi' },
        });
        const resInvalid = await httpJson(`${noDb.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: '', email: 'not-an-email', message: '' },
        });
        const resAdminUnauth = await httpJson(`${noDb.baseUrl}/api/admin/me`);
        assert.equal(resValid.status, 503);
        assert.equal(resInvalid.status, 503);
        assert.equal(resAdminUnauth.status, 503);
        observations.push({
          id: 'OBS-API-01',
          category: 'middleware-ordering',
          route: 'POST /api/contact, GET /api/admin/me',
          note: 'rateLimit() executes before auth and input validation handlers; when adminDb is null, invalid payloads and unauthenticated protected requests return 503 instead of 400/401.',
          evidence: {
            contactValidNoDb: resValid.status,
            contactInvalidNoDb: resInvalid.status,
            adminMeUnauthNoDb: resAdminUnauth.status,
          },
        });
        return resValid.status;
      },
    );
    await runCase(
      { id: 'CON-05', route: '/api/contact', method: 'POST', role: 'anonymous', harnessMode: 'fault-injection', expectedStatus: 500, description: 'Firestore write failure returns 500 without leaking DB internals' },
      async () => {
        const res = await httpJson(`${dbFail.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: 'Anon', email: 'a@b.co', message: 'Hi' },
        });
        assert.equal(res.status, 500);
        assert.equal(res.text.includes('SECRET_DB'), false);
        return res.status;
      },
    );
    await runCase(
      { id: 'CON-06', route: '/api/contact', method: 'POST', role: 'fault-injection', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Transient Auth outage on POST /api/contact returns 503' },
      async () => {
        const res = await httpJson(`${authOutage.baseUrl}/api/contact`, {
          method: 'POST',
          headers: bearer(aliceIdToken),
          body: { name: 'Alice', email: 'alice@depai.test', message: 'Hi' },
        });
        assert.equal(res.status, 503);
        return res.status;
      },
    );
    await runCase(
      { id: 'CON-07', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 429, description: 'Invalid Bearer token on contact falls back to anonymous (AS-IS observation) and rate limit enforces max=8' },
      async () => {
        advanceClock(120_000);
        const statuses = [];
        for (let i = 0; i < 9; i++) {
          const res = await httpJson(`${primary.baseUrl}/api/contact`, {
            method: 'POST',
            headers: i === 0 ? bearer('invalid-token') : {},
            body: { name: `User ${i}`, email: `u${i}@depai.test`, message: `Msg ${i}` },
          });
          statuses.push(res.status);
          if (i === 0) {
            const snap = await adminDb.collection('contact_inquiries').doc(res.json.ticketId).get();
            assert.equal(snap.data().ownerId, 'server-api');
            observations.push({
              id: 'OBS-API-02',
              category: 'auth-contract',
              route: 'POST /api/contact',
              note: 'Optional-auth POST /api/contact with invalid Bearer token returned 201 and fell back to ownerId=server-api because getVerifiedUser() returns null for invalid/expired/revoked tokens.',
              evidence: { status: res.status, ownerId: snap.data().ownerId },
            });
          }
          if (i === 8) {
            assert.equal(res.status, 429);
            assert.equal(res.headers.get('ratelimit-limit'), '8');
            assert.equal(res.headers.get('ratelimit-remaining'), '0');
            assert.ok(Number(res.headers.get('retry-after')) >= 1);
          }
        }
        assert.deepEqual(statuses, [201, 201, 201, 201, 201, 201, 201, 201, 429]);
        return 429;
      },
    );

    // ===================== PRT: Partner Requests & My Requests =====================
    advanceClock(120_000);
    await runCase(
      { id: 'PRT-01', route: '/api/partner-requests', method: 'POST', role: 'unauth', expectedStatus: 401, description: 'Unauthenticated POST /api/partner-requests returns 401' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/partner-requests`, { method: 'POST', body: { nodeId: 'HL-NODE-01' } });
        assert.equal(res.status, 401);
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-02', route: '/api/partner-requests', method: 'POST', role: 'unverified-user', expectedStatus: 403, description: 'Unverified email user gets 403' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(unverifiedIdToken),
          body: { nodeId: 'HL-NODE-01' },
        });
        assert.equal(res.status, 403);
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-03', route: '/api/partner-requests', method: 'POST', role: 'verified-user', expectedStatus: 400, description: 'Invalid Node ID returns 400' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(aliceIdToken),
          body: { nodeId: 'BAD NODE/01' },
        });
        assert.equal(res.status, 400);
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-04', route: '/api/partner-requests', method: 'POST', role: 'verified-user', expectedStatus: 201, description: 'Valid partner request derives ownerId from verified token, ignoring spoofed body ownerId' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(aliceIdToken),
          body: { nodeId: 'HL-CLUSTER-08', organization: 'ThienPhong Lab', ownerId: 'spoofed-uid' },
        });
        assert.equal(res.status, 201);
        assert.equal(res.json.ownerId, 'qe2-alice');
        assert.equal(res.json.status, 'PENDING');
        const snap = await adminDb.collection('partner_requests').doc(res.json.id).get();
        assert.equal(snap.data().ownerId, 'qe2-alice');
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-05', route: '/api/my-requests', method: 'GET', role: 'unauth', expectedStatus: 401, description: 'Unauthenticated GET /api/my-requests returns 401' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/my-requests`);
        assert.equal(res.status, 401);
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-06', route: '/api/my-requests', method: 'GET', role: 'verified-user', expectedStatus: 200, description: 'GET /api/my-requests enforces cross-user isolation and returns empty arrays for Bob' },
      async () => {
        const aliceRes = await httpJson(`${primary.baseUrl}/api/my-requests`, { headers: bearer(aliceIdToken) });
        const bobRes = await httpJson(`${primary.baseUrl}/api/my-requests`, { headers: bearer(bobIdToken) });
        assert.equal(aliceRes.status, 200);
        assert.ok(aliceRes.json.tickets.length >= 1);
        assert.ok(aliceRes.json.partnerRequests.length >= 1);
        assert.ok(aliceRes.json.tickets.every((t) => t.ownerId === 'qe2-alice'));
        assert.ok(aliceRes.json.partnerRequests.every((p) => p.ownerId === 'qe2-alice'));
        assert.equal(bobRes.status, 200);
        assert.deepEqual(bobRes.json.tickets, []);
        assert.deepEqual(bobRes.json.partnerRequests, []);
        return aliceRes.status;
      },
    );
    await runCase(
      { id: 'PRT-07', route: '/api/partner-requests', method: 'POST', role: 'verified-user', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Missing adminDb returns 503' },
      async () => {
        const res = await httpJson(`${noDb.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(aliceIdToken),
          body: { nodeId: 'HL-NODE-01' },
        });
        assert.equal(res.status, 503);
        return res.status;
      },
    );
    await runCase(
      { id: 'PRT-08', route: '/api/my-requests', method: 'GET', role: 'verified-user', harnessMode: 'fault-injection', expectedStatus: 500, description: 'Firestore query failure returns 500 without leaking DB internals' },
      async () => {
        const res = await httpJson(`${dbFail.baseUrl}/api/my-requests`, { headers: bearer(aliceIdToken) });
        assert.equal(res.status, 500);
        assert.equal(res.text.includes('SECRET_DB'), false);
        return res.status;
      },
    );

    // ===================== PB: Page Builder (Puck & GrapesJS) =====================
    advanceClock(120_000);
    const puckSlug = 'qe2-puck-home';
    const grapesSlug = 'qe2-grapes-promo';
    const puckV1 = { content: [{ type: 'Hero', props: { id: 'h1', title: 'Puck V1' } }], root: { props: {} } };
    const puckV2 = { content: [{ type: 'Hero', props: { id: 'h2', title: 'Puck V2 Published' } }], root: { props: {} } };
    const puckV3 = { content: [{ type: 'Hero', props: { id: 'h3', title: 'Puck V3 Draft' } }], root: { props: {} } };

    await runCase(
      { id: 'PB-01', route: '/api/page-builder/**', method: 'ALL', role: 'unauth/user', expectedStatus: 403, description: 'Non-admin gets 403 and unauth gets 401 across all 7 Page Builder routes' },
      async () => {
        const endpoints = [
          ['GET', '/api/page-builder/pages'],
          ['GET', `/api/page-builder/pages/${puckSlug}`],
          ['POST', '/api/page-builder/preview'],
          ['POST', `/api/page-builder/pages/${puckSlug}/save`],
          ['POST', `/api/page-builder/pages/${puckSlug}/publish`],
          ['GET', `/api/page-builder/pages/${puckSlug}/versions`],
          ['POST', `/api/page-builder/pages/${puckSlug}/restore/1`],
        ];
        for (const [method, urlPath] of endpoints) {
          const rUnauth = await httpJson(`${primary.baseUrl}${urlPath}`, { method, body: method === 'POST' ? {} : undefined });
          const rUser = await httpJson(`${primary.baseUrl}${urlPath}`, {
            method,
            headers: bearer(aliceIdToken),
            body: method === 'POST' ? {} : undefined,
          });
          assert.equal(rUnauth.status, 401, `Expected 401 unauth for ${method} ${urlPath}`);
          assert.equal(rUser.status, 403, `Expected 403 non-admin for ${method} ${urlPath}`);
        }
        return 403;
      },
    );
    await runCase(
      { id: 'PB-02', route: '/api/page-builder/pages/:slug', method: 'GET', role: 'admin', expectedStatus: 400, description: 'Invalid page slug returns 400' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/BAD_SLUG!`, { headers: bearer(adminIdToken) });
        assert.equal(res.status, 400);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-03', route: '/api/page-builder/pages/:slug/save', method: 'POST', role: 'admin', expectedStatus: 400, description: 'Unsupported engine returns 400' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/save`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Bad', engine: 'webflow', data: {} },
        });
        assert.equal(res.status, 400);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-04', route: '/api/page-builder/preview', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Preview sanitizes GrapesJS HTML/CSS and rejects Puck with 400' },
      async () => {
        const gRes = await httpJson(`${primary.baseUrl}/api/page-builder/preview`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: {
            slug: grapesSlug,
            title: 'Preview',
            engine: 'grapesjs',
            html: '<section><h1>Hi</h1><script>alert(1)</script></section>',
            css: 'h1 { color: #00ffcc; }',
          },
        });
        assert.equal(gRes.status, 200);
        assert.equal(gRes.json.html.includes('<script'), false);
        const pRes = await httpJson(`${primary.baseUrl}/api/page-builder/preview`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { slug: puckSlug, title: 'Preview', engine: 'puck', data: puckV1 },
        });
        assert.equal(pRes.status, 400);
        return gRes.status;
      },
    );
    await runCase(
      { id: 'PB-05', route: '/api/page-builder/pages/:slug/save', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Puck save draft v1 stays hidden from public endpoint' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/save`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Puck V1', engine: 'puck', data: puckV1 },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.version, 1);
        assert.equal(res.json.status, 'draft');
        const pub = await httpJson(`${primary.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(pub.status, 404);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-06', route: '/api/page-builder/pages/:slug/publish', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Puck publish v2 is served on public endpoint' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/publish`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Puck V2 Published', engine: 'puck', data: puckV2 },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.version, 2);
        const pub = await httpJson(`${primary.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(pub.status, 200);
        assert.equal(pub.json.page.title, 'Puck V2 Published');
        assert.equal(pub.json.page.engine, 'puck');
        assert.equal(pub.json.page.version, 2);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-07', route: '/api/page-builder/pages/:slug/save', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Subsequent Puck draft v3 does not leak to public endpoint' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/save`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Puck V3 Draft', engine: 'puck', data: puckV3 },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.version, 3);
        assert.equal(res.json.status, 'published');
        const pub = await httpJson(`${primary.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(pub.status, 200);
        assert.equal(pub.json.page.title, 'Puck V2 Published');
        assert.equal(pub.json.page.version, 2);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-08', route: '/api/page-builder/pages/:slug/versions', method: 'GET', role: 'admin', expectedStatus: 200, description: 'List versions returns descending version history' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/versions`, { headers: bearer(adminIdToken) });
        assert.equal(res.status, 200);
        assert.deepEqual(res.json.versions.map((v) => v.version), [3, 2, 1]);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-09', route: '/api/page-builder/pages/:slug/restore/:version', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Restore v1 creates v4 draft without overwriting published v2' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/restore/1`, {
          method: 'POST',
          headers: bearer(adminIdToken),
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.version, 4);
        const pub = await httpJson(`${primary.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(pub.json.page.title, 'Puck V2 Published');
        assert.equal(pub.json.page.version, 2);
        return res.status;
      },
    );
    await runCase(
      { id: 'PB-10', route: '/api/page-builder/pages/:slug/save', method: 'POST', role: 'admin', expectedStatus: 409, description: 'Cross-engine overwrite (grapesjs over puck) rejected with 409 Conflict' },
      async () => {
        const rSave = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/save`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Wrong Engine', engine: 'grapesjs', html: '<p>x</p>', css: '' },
        });
        const rPub = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/publish`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Wrong Engine', engine: 'grapesjs', html: '<p>x</p>', css: '' },
        });
        assert.equal(rSave.status, 409);
        assert.equal(rPub.status, 409);
        return rSave.status;
      },
    );
    await runCase(
      { id: 'PB-11', route: '/api/page-builder/pages/:slug/*', method: 'POST', role: 'admin', expectedStatus: 200, description: 'GrapesJS independent lifecycle (save, publish, versions, restore, XSS sanitization)' },
      async () => {
        const rSave = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${grapesSlug}/save`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Grapes V1', engine: 'grapesjs', html: '<section><p>Hello</p><script>evil()</script></section>', css: 'p{color:red;}' },
        });
        assert.equal(rSave.status, 200);
        assert.equal(rSave.json.version, 1);
        const rPub = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${grapesSlug}/publish`, {
          method: 'POST',
          headers: bearer(adminIdToken),
          body: { title: 'Grapes V2', engine: 'grapesjs', html: '<section><p>Published</p></section>', css: 'p{color:blue;}' },
        });
        assert.equal(rPub.status, 200);
        assert.equal(rPub.json.version, 2);
        const rPubRead = await httpJson(`${primary.baseUrl}/api/public/pages/${grapesSlug}`);
        assert.equal(rPubRead.status, 200);
        assert.equal(rPubRead.json.page.engine, 'grapesjs');
        assert.equal(rPubRead.json.page.content.html.includes('<script'), false);
        const rRestore = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${grapesSlug}/restore/1`, {
          method: 'POST',
          headers: bearer(adminIdToken),
        });
        assert.equal(rRestore.status, 200);
        assert.equal(rRestore.json.version, 3);
        return rRestore.status;
      },
    );
    await runCase(
      { id: 'PB-12', route: '/api/page-builder/pages/:slug/restore/:version', method: 'POST', role: 'admin', expectedStatus: 404, description: 'Invalid restore version returns 400, missing version returns 404, and cross-engine version restore returns 400 (OBS-API-04)' },
      async () => {
        const rBad = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/restore/0`, {
          method: 'POST',
          headers: bearer(adminIdToken),
        });
        const rMiss = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/restore/999`, {
          method: 'POST',
          headers: bearer(adminIdToken),
        });
        // Seed a mismatched-engine version doc directly in Firestore Emulator to characterize restoreVersion contract.
        await adminDb
          .collection('page_builder_pages')
          .doc(puckSlug)
          .collection('versions')
          .doc('00000098')
          .set({
            version: 98,
            title: 'Mismatched GrapesJS Version',
            engine: 'grapesjs',
            snapshot: { html: '<p>x</p>', css: '' },
            createdAt: new Date(clockMs).toISOString(),
            createdBy: 'qe2-admin',
            action: 'save',
          });
        const rMismatch = await httpJson(`${primary.baseUrl}/api/page-builder/pages/${puckSlug}/restore/98`, {
          method: 'POST',
          headers: bearer(adminIdToken),
        });
        assert.equal(rBad.status, 400);
        assert.equal(rMiss.status, 404);
        assert.equal(rMismatch.status, 400);
        assert.equal(rMismatch.json.error, 'Version engine does not match current page.');
        observations.push({
          id: 'OBS-API-04',
          category: 'api-contract',
          route: 'POST /api/page-builder/pages/:slug/restore/:version',
          note: 'restoreVersion returns 400 Bad Request on engine mismatch, whereas saveDraft and publishPage return 409 Conflict.',
          evidence: { restoreMismatchStatus: rMismatch.status, restoreMismatchBody: rMismatch.json },
        });
        return rMiss.status;
      },
    );
    await runCase(
      { id: 'PB-13', route: '/api/page-builder/pages', method: 'GET', role: 'admin', harnessMode: 'fault-injection', expectedStatus: 500, description: 'Page Builder Firestore read failure returns 500 without leaking DB internals' },
      async () => {
        const res = await httpJson(`${dbFail.baseUrl}/api/page-builder/pages`, { headers: bearer(adminIdToken) });
        assert.equal(res.status, 500);
        assert.equal(res.text.includes('SECRET_DB'), false);
        return res.status;
      },
    );

    // ===================== PUB: Public Pages =====================
    await runCase(
      { id: 'PUB-01', route: '/api/public/pages/:slug', method: 'GET', role: 'public', expectedStatus: 200, description: 'Published page returns 200 with public Cache-Control header' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(res.status, 200);
        assert.equal(res.headers.get('cache-control'), 'public, max-age=60, stale-while-revalidate=300');
        return res.status;
      },
    );
    await runCase(
      { id: 'PUB-02', route: '/api/public/pages/:slug', method: 'GET', role: 'public', expectedStatus: 404, description: 'Missing page returns 404' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/public/pages/nonexistent-page-qe2`);
        assert.equal(res.status, 404);
        return res.status;
      },
    );
    await runCase(
      { id: 'PUB-03', route: '/api/public/pages/:slug', method: 'GET', role: 'public', expectedStatus: 400, description: 'Invalid public slug returns 400' },
      async () => {
        const res = await httpJson(`${primary.baseUrl}/api/public/pages/INVALID_SLUG!`);
        assert.equal(res.status, 400);
        return res.status;
      },
    );
    await runCase(
      { id: 'PUB-04', route: '/api/public/pages/:slug', method: 'GET', role: 'public', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Public page with adminDb null returns 503' },
      async () => {
        const res = await httpJson(`${noDb.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(res.status, 503);
        return res.status;
      },
    );
    await runCase(
      { id: 'PUB-05', route: '/api/public/pages/:slug', method: 'GET', role: 'public', harnessMode: 'fault-injection', expectedStatus: 500, description: 'Public page Firestore failure returns 500 without leaking DB internals' },
      async () => {
        const res = await httpJson(`${dbFail.baseUrl}/api/public/pages/${puckSlug}`);
        assert.equal(res.status, 500);
        assert.equal(res.text.includes('SECRET_DB'), false);
        return res.status;
      },
    );

    // ===================== RL: Distributed Rate Limiting & TRUST_PROXY =====================
    await runCase(
      { id: 'RL-01', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 429, description: 'Window counting & 429 enforced via Firestore Emulator _api_rate_limits' },
      async () => {
        advanceClock(120_000);
        for (let i = 0; i < 8; i++) {
          const r = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '203.0.113.10' },
            body: { name: 'RL', email: 'rl@depai.test', message: `Payload ${i}` },
          });
          assert.equal(r.status, 201);
        }
        const blocked = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.10' },
          body: { name: 'Different', email: 'diff@depai.test', message: 'Bypass attempt' },
        });
        assert.equal(blocked.status, 429);
        return blocked.status;
      },
    );
    await runCase(
      { id: 'RL-02', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 201, description: 'Advancing deterministic clock past windowMs resets counter' },
      async () => {
        advanceClock(61_000);
        const res = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.10' },
          body: { name: 'Reset', email: 'rl@depai.test', message: 'New window' },
        });
        assert.equal(res.status, 201);
        assert.equal(res.headers.get('ratelimit-remaining'), '7');
        return res.status;
      },
    );
    await runCase(
      { id: 'RL-03', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 429, description: 'Concurrent burst (12 requests, max=8) allows exactly 8 and rejects 4 via Firestore transactions' },
      async () => {
        advanceClock(120_000);
        const reqs = Array.from({ length: 12 }, (_, i) =>
          httpJson(`${proxyApp.baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '203.0.113.50' },
            body: { name: `Burst ${i}`, email: `b${i}@depai.test`, message: 'Concurrent test' },
          }),
        );
        const responses = await Promise.all(reqs);
        const allowed = responses.filter((r) => r.status === 201).length;
        const limited = responses.filter((r) => r.status === 429).length;
        assert.equal(allowed, 8, `Expected exactly 8 allowed, got ${allowed}`);
        assert.equal(limited, 4, `Expected exactly 4 rate-limited, got ${limited}`);
        return 429;
      },
    );
    await runCase(
      { id: 'RL-04', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 429, description: 'Changing request payload cannot bypass shared counter' },
      async () => {
        const res = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.50' },
          body: { name: 'Spoofed', email: 'spoof@depai.test', message: 'Completely different body', extra: 123 },
        });
        assert.equal(res.status, 429);
        return res.status;
      },
    );
    await runCase(
      { id: 'RL-05', route: '/api/contact', method: 'POST', role: 'fault-injection', harnessMode: 'fault-injection', expectedStatus: 503, description: 'Firestore transaction failure fails closed with 503' },
      async () => {
        const res = await httpJson(`${rlFail.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: 'Fail', email: 'fail@depai.test', message: 'Tx fail' },
        });
        assert.equal(res.status, 503);
        return res.status;
      },
    );
    await runCase(
      { id: 'RL-06', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 429, description: 'trustProxy=false ignores spoofed X-Forwarded-For header' },
      async () => {
        advanceClock(120_000);
        for (let i = 0; i < 8; i++) {
          const r = await httpJson(`${primary.baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': `198.51.100.${i + 1}` },
            body: { name: 'NoProxy', email: 'np@depai.test', message: `Msg ${i}` },
          });
          assert.equal(r.status, 201);
        }
        const blocked = await httpJson(`${primary.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '198.51.100.99' },
          body: { name: 'NoProxy', email: 'np@depai.test', message: 'Still blocked' },
        });
        assert.equal(blocked.status, 429);
        return blocked.status;
      },
    );
    await runCase(
      { id: 'RL-07', route: '/api/contact', method: 'POST', role: 'anonymous', expectedStatus: 201, description: 'trustProxy=true (1 hop) resolves first untrusted client IP right-to-left from X-Forwarded-For (local Express only)' },
      async () => {
        advanceClock(120_000);
        for (let i = 0; i < 8; i++) {
          const warmup = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '203.0.113.71' },
            body: { name: 'A', email: 'a@depai.test', message: `Msg ${i}` },
          });
          assert.equal(warmup.status, 201, `Expected RL-07 warmup #${i + 1} to return 201, got ${warmup.status}`);
        }
        const blocked = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.71' },
          body: { name: 'A', email: 'a@depai.test', message: 'Blocked' },
        });
        const otherClient = await httpJson(`${proxyApp.baseUrl}/api/contact`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.72' },
          body: { name: 'B', email: 'b@depai.test', message: 'Allowed' },
        });
        assert.equal(blocked.status, 429);
        assert.equal(otherClient.status, 201);
        return otherClient.status;
      },
    );
    await runCase(
      { id: 'RL-08', route: '/api/page-builder/pages/:slug/publish', method: 'POST', role: 'admin', expectedStatus: 200, description: 'Per-slug rate-limit fragmentation: exhausting slug A leaves slug B with an independent bucket (OBS-API-03)' },
      async () => {
        advanceClock(120_000);
        const slugA = 'qe2-rl-slug-a';
        const slugB = 'qe2-rl-slug-b';
        for (let i = 0; i < 15; i++) {
          const r = await httpJson(`${proxyApp.baseUrl}/api/page-builder/pages/${slugA}/publish`, {
            method: 'POST',
            headers: { ...bearer(adminIdToken), 'X-Forwarded-For': '203.0.113.88' },
            body: { title: `Slug A ${i}`, engine: 'puck', data: puckV1 },
          });
          assert.equal(r.status, 200, `Expected slug A publish #${i + 1} to return 200, got ${r.status}`);
        }
        const slugABlocked = await httpJson(`${proxyApp.baseUrl}/api/page-builder/pages/${slugA}/publish`, {
          method: 'POST',
          headers: { ...bearer(adminIdToken), 'X-Forwarded-For': '203.0.113.88' },
          body: { title: 'Slug A blocked', engine: 'puck', data: puckV1 },
        });
        const slugBAllowed = await httpJson(`${proxyApp.baseUrl}/api/page-builder/pages/${slugB}/publish`, {
          method: 'POST',
          headers: { ...bearer(adminIdToken), 'X-Forwarded-For': '203.0.113.88' },
          body: { title: 'Slug B independent', engine: 'puck', data: puckV1 },
        });
        assert.equal(slugABlocked.status, 429);
        assert.equal(slugBAllowed.status, 200);
        assert.equal(slugBAllowed.headers.get('ratelimit-remaining'), '14');
        observations.push({
          id: 'OBS-API-03',
          category: 'rate-limit',
          route: 'POST /api/page-builder/pages/:slug/publish',
          note: 'rate-limit.js hashes `${ip}:${req.baseUrl}${req.path}`, so distinct dynamic :slug values receive independent rate-limit buckets.',
          evidence: {
            slugA16thStatus: slugABlocked.status,
            slugB1stStatus: slugBAllowed.status,
            slugBRemaining: slugBAllowed.headers.get('ratelimit-remaining'),
          },
        });
        return slugBAllowed.status;
      },
    );

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass).length;
    const report = {
      taskId: 'QE-002',
      executedAt: new Date().toISOString(),
      ...buildProvenanceFromEnv(),
      projectId: DEMO_PROJECT_ID,
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        authEmulator: `${AUTH_HOST}:${AUTH_PORT}`,
        firestoreEmulator: `${FIRESTORE_HOST}:${FIRESTORE_PORT}`,
      },
      summary: { total: results.length, passed, failed },
      results,
      observations,
    };

    const reportPath = path.join(evidenceDir, 'qe-002-api-integration-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`[QE-002] Wrote report: ${reportPath} (${passed}/${results.length} passed, ${failed} failed)`);
    assert.equal(failed, 0, `QE-002 had ${failed} failed integration assertions`);
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await cleanup();
    if (cleanupSummary) {
      const reportPath = path.join(evidenceDir, 'qe-002-api-integration-report.json');
      if (fs.existsSync(reportPath)) {
        const existing = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
        existing.cleanup = cleanupSummary;
        fs.writeFileSync(reportPath, JSON.stringify(existing, null, 2));
      }
      if (cleanupSummary.groupAliveAfterCleanup || !cleanupSummary.portsClosed) {
        console.error(
          `[QE-002] Cleanup failed: groupAlive=${cleanupSummary.groupAliveAfterCleanup}, openPorts=${JSON.stringify(cleanupSummary.openPorts)}`,
        );
        process.exitCode = 1;
      }
    }
  }
}

main().catch((err) => {
  console.error('[QE-002] FAILED:', err);
  process.exit(1);
});
