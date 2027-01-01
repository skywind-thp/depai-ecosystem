import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { initializeApp as initAdminApp, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { createApp } from '../server/app.js';
import { buildProvenanceFromEnv } from './validate-qe-evidence.mjs';

const rootDir = process.cwd();
const evidenceDir = path.join(rootDir, 'docs', 'security', 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

// Isolated synthetic demo-* project ID and dedicated loopback ports (never touches production).
const DEMO_PROJECT_ID = 'demo-depai-qe-004';
const AUTH_HOST = '127.0.0.1';
const AUTH_PORT = 9299;
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8280;
const FIREBASE_TOOLS_VERSION = '14.27.0';
const BASELINE_SHA = 'ccb5ef559a6a84db487c79254b7b0f2032d08690';

process.env.FIREBASE_AUTH_EMULATOR_HOST = `${AUTH_HOST}:${AUTH_PORT}`;
process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;

function isProcessGroupAlive(pid) {
  if (!pid || pid <= 0) return false;
  if (process.platform === 'win32') {
    try {
      process.kill(pid, 0);
      return true;
    } catch (err) {
      return err?.code !== 'ESRCH';
    }
  }
  try {
    process.kill(-pid, 0);
    return true;
  } catch (err) {
    return err?.code !== 'ESRCH';
  }
}

function isPortOpen(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
    socket.connect(port, host);
  });
}

async function waitForPortsClosed(ports, host = '127.0.0.1', timeoutMs = 5000, pollMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const states = await Promise.all(ports.map((p) => isPortOpen(p, host)));
    if (states.every((open) => !open)) return { allClosed: true, openPorts: [] };
    await new Promise((r) => setTimeout(r, pollMs));
  }
  const finalStates = await Promise.all(
    ports.map(async (p) => ({ port: p, open: await isPortOpen(p, host) })),
  );
  const openPorts = finalStates.filter((s) => s.open).map((s) => s.port);
  return { allClosed: openPorts.length === 0, openPorts };
}

async function waitForPort(url, proc, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`Emulator exited early (${proc.exitCode}) while waiting for ${url}`);
    }
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function terminateProcessGroup(proc, graceMs = 4000, forceWaitMs = 2000) {
  const pgid = proc?.pid ?? null;
  const directChildAlreadyExited = proc?.exitCode !== null && proc?.exitCode !== undefined;
  if (!pgid) {
    return { pgid: null, directChildAlreadyExited, groupAliveAfterCleanup: false, escalatedToSigkill: false };
  }
  if (process.platform === 'win32') {
    await new Promise((resolve) => {
      const k = spawn('taskkill', ['/PID', String(pgid), '/T', '/F'], { stdio: 'ignore' });
      k.once('exit', resolve);
      k.once('error', resolve);
    });
    return { pgid, directChildAlreadyExited, groupAliveAfterCleanup: isProcessGroupAlive(pgid), escalatedToSigkill: true };
  }
  try {
    process.kill(-pgid, 'SIGTERM');
  } catch (err) {
    if (err?.code === 'ESRCH') {
      return { pgid, directChildAlreadyExited, groupAliveAfterCleanup: false, escalatedToSigkill: false };
    }
  }
  const waitGone = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (!isProcessGroupAlive(pgid)) return true;
      await new Promise((r) => setTimeout(r, 100));
    }
    return !isProcessGroupAlive(pgid);
  };
  let gone = await waitGone(graceMs);
  let escalatedToSigkill = false;
  if (!gone) {
    escalatedToSigkill = true;
    try { process.kill(-pgid, 'SIGKILL'); } catch {}
    gone = await waitGone(forceWaitMs);
  }
  return { pgid, directChildAlreadyExited, groupAliveAfterCleanup: !gone, escalatedToSigkill };
}

async function startServer(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
    server.once('error', reject);
  });
}

async function closeServer(server) {
  if (!server) return;
  await new Promise((resolve) => server.close(() => resolve()));
}

async function exchangeCustomToken(customToken) {
  const url = `http://${AUTH_HOST}:${AUTH_PORT}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-api-key`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  });
  const body = await res.json();
  if (!res.ok || !body.idToken) {
    throw new Error(`Token exchange failed: HTTP ${res.status}`);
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
  try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, headers: res.headers, json, text };
}

function makeFakeDistDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qe004-dist-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body>QE-004</body></html>');
  return dir;
}

function buildDeepObject(depth) {
  let obj = { leaf: 'ok' };
  for (let i = 0; i < depth; i++) {
    obj = { nested: obj };
  }
  return obj;
}

async function main() {
  console.log(`[QE-004] Starting isolated Auth (${AUTH_PORT}) + Firestore (${FIRESTORE_PORT}) Emulators (project=${DEMO_PROJECT_ID})...`);
  const emulatorProc = spawn(
    'npx',
    [
      '-y',
      `firebase-tools@${FIREBASE_TOOLS_VERSION}`,
      'emulators:start',
      '--config',
      'firebase.security-emulator.json',
      '--project',
      DEMO_PROJECT_ID,
      '--only',
      'auth,firestore',
    ],
    { cwd: rootDir, stdio: 'inherit', detached: true },
  );

  const distDir = makeFakeDistDir();
  const servers = [];
  const testCases = [];
  const capturedLogs = [];
  const captureLogger = {
    log: (...args) => capturedLogs.push(args.map(String).join(' ')),
    info: (...args) => capturedLogs.push(args.map(String).join(' ')),
    warn: (...args) => capturedLogs.push(args.map(String).join(' ')),
    error: (...args) => capturedLogs.push(args.map(String).join(' ')),
  };

  let adminApp = null;
  let cleanedUp = false;
  let cleanupSummary = null;
  let headersObserved = null;
  let supplyChainAudit = null;

  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    await Promise.allSettled(servers.map((s) => closeServer(s)));
    if (adminApp) await deleteAdminApp(adminApp).catch(() => {});
    const teardown = await terminateProcessGroup(emulatorProc);
    const portCheck = await waitForPortsClosed([AUTH_PORT, FIRESTORE_PORT], AUTH_HOST, 5000);
    cleanupSummary = { ...teardown, portsClosed: portCheck.allClosed, openPorts: portCheck.openPorts };
    console.log(
      `[QE-004] Cleanup complete: pgid=${teardown.pgid} directExited=${teardown.directChildAlreadyExited} groupAlive=${teardown.groupAliveAfterCleanup} sigkill=${teardown.escalatedToSigkill} portsClosed=${portCheck.allClosed}`,
    );
    fs.rmSync(distDir, { recursive: true, force: true });
    for (const f of ['firestore-debug.log', 'firebase-debug.log', 'ui-debug.log']) {
      fs.rmSync(path.join(rootDir, f), { force: true });
    }
  };

  const onSignal = (signal) => {
    const code = signal === 'SIGTERM' ? 143 : 130;
    cleanup().finally(() => process.exit(code));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  async function runCase(meta, fn) {
    let status = 'PASS';
    let actualResult = null;
    let error = null;
    try {
      actualResult = await fn();
    } catch (err) {
      status = 'FAIL';
      error = err?.message || String(err);
    }
    testCases.push({
      id: meta.id,
      domain: meta.domain,
      baselineSha: BASELINE_SHA,
      objective: meta.objective,
      preconditions: meta.preconditions || 'Local Express + isolated Auth/Firestore Emulators',
      environment: meta.environment || `${DEMO_PROJECT_ID} (127.0.0.1:${AUTH_PORT}/${FIRESTORE_PORT})`,
      safeProcedure: meta.safeProcedure || `scripts/run-qe-004-security-assessment.mjs::${meta.id}`,
      expectedResult: meta.expectedResult,
      actualResult,
      evidenceRef: meta.evidenceRef || `qe-004-evidence:docs/security/evidence/qe-004-security-report.json#${meta.id}`,
      status,
      error,
    });
    console.log(`[${status}] ${meta.id} (${meta.domain}): ${meta.objective}`);
  }

  try {
    await waitForPort(`http://${AUTH_HOST}:${AUTH_PORT}/`, emulatorProc);
    await waitForPort(`http://${FIRESTORE_HOST}:${FIRESTORE_PORT}/`, emulatorProc);
    console.log('[QE-004] Emulators ready.');

    adminApp = initAdminApp({ projectId: DEMO_PROJECT_ID }, `qe004-admin-${Date.now()}`);
    const adminAuth = getAdminAuth(adminApp);
    const adminDb = getAdminFirestore(adminApp);

    const users = [
      { uid: 'qe4-alice', email: 'alice@depai.test', emailVerified: true, displayName: 'Alice' },
      { uid: 'qe4-bob', email: 'bob@depai.test', emailVerified: true, displayName: 'Bob' },
      { uid: 'qe4-unverified', email: 'unverified@depai.test', emailVerified: false, displayName: 'Unverified' },
      { uid: 'qe4-admin', email: 'admin@depai.test', emailVerified: true, displayName: 'Admin' },
    ];
    for (const u of users) {
      try { await adminAuth.deleteUser(u.uid); } catch {}
      try {
        const byEmail = await adminAuth.getUserByEmail(u.email);
        await adminAuth.deleteUser(byEmail.uid);
      } catch {}
      await adminAuth.createUser(u);
    }
    await adminAuth.setCustomUserClaims('qe4-admin', { admin: true });

    const aliceToken = await exchangeCustomToken(
      await adminAuth.createCustomToken('qe4-alice', { email: 'alice@depai.test', email_verified: true }),
    );
    const bobToken = await exchangeCustomToken(
      await adminAuth.createCustomToken('qe4-bob', { email: 'bob@depai.test', email_verified: true }),
    );
    const unverifiedToken = await exchangeCustomToken(
      await adminAuth.createCustomToken('qe4-unverified', { email: 'unverified@depai.test', email_verified: false }),
    );
    const adminToken = await exchangeCustomToken(
      await adminAuth.createCustomToken('qe4-admin', { email: 'admin@depai.test', email_verified: true, admin: true }),
    );
    const bearer = (t) => ({ Authorization: `Bearer ${t}` });

    let clockMs = Date.parse('2027-01-01T00:00:00.000Z');
    const advanceClock = (ms) => { clockMs += ms; };

    const primary = await startServer(
      createApp({
        adminDb,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: captureLogger,
      }),
    );
    servers.push(primary.server);

    const authOutage = await startServer(
      createApp({
        adminDb,
        adminAuth: {
          verifyIdToken: async () => {
            const e = new Error('Simulated Auth outage');
            e.code = 'auth/unavailable';
            throw e;
          },
        },
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: captureLogger,
      }),
    );
    servers.push(authOutage.server);

    const failingDb = {
      collection: (name) => {
        if (name === '_api_rate_limits') return adminDb.collection(name);
        return {
          doc: () => ({
            create: async () => { throw new Error('SECRET_DB_INTERNAL_ERR'); },
            get: async () => { throw new Error('SECRET_DB_INTERNAL_ERR'); },
          }),
          add: async () => { throw new Error('SECRET_DB_INTERNAL_ERR'); },
          where: () => ({ limit: () => ({ get: async () => { throw new Error('SECRET_DB_INTERNAL_ERR'); } }) }),
        };
      },
      runTransaction: async (fn) => adminDb.runTransaction(fn),
    };
    const dbFail = await startServer(
      createApp({
        adminDb: failingDb,
        adminAuth,
        distDir,
        trustProxy: false,
        isProduction: true,
        now: () => clockMs,
        logger: captureLogger,
      }),
    );
    servers.push(dbFail.server);

    // ===================== SEC-01-B: All 11 Auth-dependent routes outage =====================
    await runCase(
      {
        id: 'SEC-01-B-ALL',
        domain: 'SEC-01',
        objective: 'Transient Auth outage returns 503 across all 11 Auth-dependent routes (contact, admin/me, partner-requests, my-requests, and all 7 Page Builder routes)',
        safeProcedure: 'Call each of the 11 Auth-dependent routes with a synthetic Bearer token against local Express configured with a fault-injection adminAuth throwing auth/unavailable, asserting HTTP 503 on every route.',
        environment: 'Local Express + fault-injection mock (auth/unavailable)',
        expectedResult: 'HTTP 503 on all 11 Auth-dependent routes (never 401/403/anonymous)',
      },
      async () => {
        const routes = [
          ['POST', '/api/contact', { name: 'Alice', email: 'alice@depai.test', message: 'Auth outage test' }],
          ['GET', '/api/admin/me'],
          ['POST', '/api/partner-requests', { nodeId: 'HL-NODE-01' }],
          ['GET', '/api/my-requests'],
          ['GET', '/api/page-builder/pages'],
          ['GET', '/api/page-builder/pages/test-slug'],
          ['POST', '/api/page-builder/preview', {}],
          ['POST', '/api/page-builder/pages/test-slug/save', {}],
          ['POST', '/api/page-builder/pages/test-slug/publish', {}],
          ['GET', '/api/page-builder/pages/test-slug/versions'],
          ['POST', '/api/page-builder/pages/test-slug/restore/1', {}],
        ];
        const statuses = [];
        for (const [method, urlPath, body] of routes) {
          const r = await httpJson(`${authOutage.baseUrl}${urlPath}`, {
            method,
            headers: bearer(adminToken),
            body,
          });
          assert.equal(r.status, 503, `Expected 503 for ${method} ${urlPath}, got ${r.status}`);
          statuses.push({ route: `${method} ${urlPath}`, status: r.status });
        }
        assert.equal(statuses.length, 11, `Expected 11 endpoints in SEC-01-B-ALL, got ${statuses.length}`);
        return statuses;
      },
    );

    // ===================== SEC-02-B: Spoofing & IDOR (every protected route/method) =====================
    advanceClock(120_000);
    await runCase(
      {
        id: 'SEC-02-B-SPOOF',
        domain: 'SEC-02',
        objective: 'Unverified email denied (403); body/query spoofing of ownerId, userId, and admin flag is ignored; non-admin gets 403 on ALL 7 Page Builder routes individually',
        safeProcedure: 'Send POST /api/partner-requests as unverified user (expect 403) and as Alice with spoofed ownerId/userId/admin (expect token uid); GET /api/my-requests?ownerId=qe4-alice as Bob (expect empty); send all 7 Page Builder routes and GET /api/admin/me as non-admin Alice with spoofed admin/role (expect 403 each).',
        expectedResult: 'unverified -> 403; ownerId derived from verified token; Bob query ownerId ignored; non-admin with spoofed admin:true gets 403 on every Page Builder route/method',
      },
      async () => {
        const unverifiedPr = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(unverifiedToken),
          body: { nodeId: 'HL-SEC-UNVERIFIED', ownerId: 'qe4-alice', admin: true },
        });
        assert.equal(unverifiedPr.status, 403);

        const pr = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(aliceToken),
          body: { nodeId: 'HL-SEC-01', ownerId: 'qe4-admin', userId: 'qe4-admin', admin: true },
        });
        assert.equal(pr.status, 201);
        assert.equal(pr.json.ownerId, 'qe4-alice');

        const bobIdor = await httpJson(`${primary.baseUrl}/api/my-requests?ownerId=qe4-alice&userId=qe4-alice`, {
          headers: bearer(bobToken),
        });
        assert.equal(bobIdor.status, 200);
        assert.deepEqual(bobIdor.json.tickets, []);
        assert.deepEqual(bobIdor.json.partnerRequests, []);

        const pbRoutes = [
          ['GET', '/api/page-builder/pages'],
          ['GET', '/api/page-builder/pages/sec-esc?ownerId=qe4-admin'],
          ['POST', '/api/page-builder/preview', { slug: 'sec-esc', title: 'Esc', engine: 'grapesjs', html: '<p>x</p>', css: '', admin: true }],
          ['POST', '/api/page-builder/pages/sec-esc/save', { title: 'Esc', engine: 'puck', data: { content: [], root: {} }, admin: true, role: 'admin' }],
          ['POST', '/api/page-builder/pages/sec-esc/publish', { title: 'Esc', engine: 'puck', data: { content: [], root: {} }, admin: true, role: 'admin' }],
          ['GET', '/api/page-builder/pages/sec-esc/versions'],
          ['POST', '/api/page-builder/pages/sec-esc/restore/1', { admin: true, role: 'admin' }],
        ];
        const pbResults = [];
        for (const [method, urlPath, body] of pbRoutes) {
          const r = await httpJson(`${primary.baseUrl}${urlPath}`, {
            method,
            headers: bearer(aliceToken),
            body,
          });
          assert.equal(r.status, 403, `Expected 403 for non-admin ${method} ${urlPath}, got ${r.status}`);
          pbResults.push({ route: `${method} ${urlPath}`, status: r.status });
        }

        const adminMeSpoof = await httpJson(`${primary.baseUrl}/api/admin/me?admin=true&role=admin`, {
          headers: bearer(aliceToken),
        });
        assert.equal(adminMeSpoof.status, 403);
        return {
          unverifiedPartnerStatus: unverifiedPr.status,
          partnerOwnerId: pr.json.ownerId,
          bobPartnerCount: bobIdor.json.partnerRequests.length,
          adminMeSpoofStatus: adminMeSpoof.status,
          pageBuilderRoutes: pbResults,
        };
      },
    );

    // ===================== SEC-04-A: Per-route 400 validation contracts =====================
    advanceClock(120_000);
    await runCase(
      {
        id: 'SEC-04-A-CONTRACTS',
        domain: 'SEC-04',
        objective: 'Malformed/oversized JSON return exact generic body; route-level 400 returns safe endpoint-specific contract',
        expectedResult: '400/413 parser errors match { error: "Invalid request." }; route 400 errors match documented safe messages without leaks',
      },
      async () => {
        const rMalformed = await httpJson(`${primary.baseUrl}/api/contact`, { method: 'POST', rawBody: '{bad' });
        const rOversized = await httpJson(`${primary.baseUrl}/api/contact`, {
          method: 'POST',
          rawBody: JSON.stringify({ message: 'x'.repeat(1024 * 1024 + 2048) }),
        });
        const rContact = await httpJson(`${primary.baseUrl}/api/contact`, {
          method: 'POST',
          body: { name: 'A', email: 'not-email', message: 'hi' },
        });
        const rPartner = await httpJson(`${primary.baseUrl}/api/partner-requests`, {
          method: 'POST',
          headers: bearer(aliceToken),
          body: { nodeId: 'INVALID/NODE' },
        });
        const rSlug = await httpJson(`${primary.baseUrl}/api/public/pages/INVALID_SLUG!`);

        assert.equal(rMalformed.status, 400);
        assert.deepEqual(rMalformed.json, { error: 'Invalid request.' });
        assert.equal(rOversized.status, 413);
        assert.deepEqual(rOversized.json, { error: 'Invalid request.' });
        assert.equal(rContact.status, 400);
        assert.equal(rContact.json.error, 'Please provide a valid name, email and message.');
        assert.equal(rPartner.status, 400);
        assert.equal(rPartner.json.error, 'Invalid Node ID.');
        assert.equal(rSlug.status, 400);
        assert.equal(rSlug.json.error, 'Invalid page slug.');
        return {
          malformed400: rMalformed.json,
          oversized413: rOversized.json,
          contact400: rContact.json,
          partner400: rPartner.json,
          slug400: rSlug.json,
        };
      },
    );

    // ===================== SEC-05-A: GrapesJS sanitize vs reject + stored read-back =====================
    advanceClock(120_000);
    await runCase(
      {
        id: 'SEC-05-A-GRAPESJS',
        domain: 'SEC-05',
        objective: 'GrapesJS rejects prohibited CSS (400), sanitizes unsafe HTML, and enforces invariant on persisted read-back',
        expectedResult: 'CSS @import/expression()/url() rejected 400; script/onclick/javascript:/protocol-relative stripped; rel="noopener noreferrer" enforced on stored read-back',
      },
      async () => {
        for (const badCss of ['@import url(https://evil.test/x.css);', 'div{width:expression(alert(1))}', 'div{background:url(https://evil.test/a.png)}']) {
          const r = await httpJson(`${primary.baseUrl}/api/page-builder/preview`, {
            method: 'POST',
            headers: bearer(adminToken),
            body: { slug: 'sec-g-bad', title: 'Bad CSS', engine: 'grapesjs', html: '<p>ok</p>', css: badCss },
          });
          assert.equal(r.status, 400, `Expected 400 for prohibited CSS: ${badCss}`);
        }

        const dirtyHtml = '<section><h1 onclick="alert(1)">Title</h1><script>alert(2)</script><a href="javascript:alert(3)" target="_blank">BadLink</a><img src="//evil.test/tracker.png" alt="x"><a href="https://example.com" target="_blank">Safe</a></section>';
        const pub = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-grapes-stored/publish`, {
          method: 'POST',
          headers: bearer(adminToken),
          body: { slug: 'sec-grapes-stored', title: 'Sec Grapes', engine: 'grapesjs', html: dirtyHtml, css: 'h1 { color: #112233; }' },
        });
        assert.equal(pub.status, 200);

        const adminRead = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-grapes-stored`, { headers: bearer(adminToken) });
        const publicRead = await httpJson(`${primary.baseUrl}/api/public/pages/sec-grapes-stored`);
        assert.equal(adminRead.status, 200);
        assert.equal(publicRead.status, 200);
        const storedHtml = publicRead.json.page.content.html;
        assert.equal(/<script|onclick=|javascript:|\/\/evil\.test/i.test(storedHtml), false, `Unsafe HTML persisted: ${storedHtml}`);
        assert.equal(storedHtml.includes('rel="noopener noreferrer"'), true, `Missing rel="noopener noreferrer" in: ${storedHtml}`);
        return { storedHtml };
      },
    );

    // ===================== SEC-05-B: Puck schema security + stored read-back =====================
    advanceClock(120_000);
    await runCase(
      {
        id: 'SEC-05-B-PUCK',
        domain: 'SEC-05',
        objective: 'Puck rejects excessive nesting (>12), prototype-pollution keys, and >450KB payloads; stored read-back keeps independent schema',
        expectedResult: 'All invalid Puck schemas rejected 400; valid Puck page read back with engine==="puck" and no html/css fields',
      },
      async () => {
        const rDeep = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-puck-deep/save`, {
          method: 'POST',
          headers: bearer(adminToken),
          body: { title: 'Deep', engine: 'puck', data: { content: [buildDeepObject(14)], root: {} } },
        });
        const protoRaw = JSON.stringify({ title: 'Proto', engine: 'puck', data: { content: [], root: {} } }).replace('"root":{}', '"root":{"__proto__":{"polluted":true}}');
        const rProto = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-puck-proto/save`, {
          method: 'POST',
          headers: bearer(adminToken),
          rawBody: protoRaw,
        });
        const rBig = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-puck-big/save`, {
          method: 'POST',
          headers: bearer(adminToken),
          body: { title: 'Big', engine: 'puck', data: { content: Array.from({ length: 50 }, (_, i) => ({ type: 'T', props: { id: String(i), text: 'a'.repeat(10000) } })), root: {} } },
        });
        assert.equal(rDeep.status, 400);
        assert.equal(rProto.status, 400);
        assert.equal(rBig.status, 400);

        const rValid = await httpJson(`${primary.baseUrl}/api/page-builder/pages/sec-puck-ok/publish`, {
          method: 'POST',
          headers: bearer(adminToken),
          body: { title: 'Valid Puck', engine: 'puck', data: { content: [{ type: 'Hero', props: { id: 'h1', title: 'Safe' } }], root: { props: {} } } },
        });
        assert.equal(rValid.status, 200);
        const pubRead = await httpJson(`${primary.baseUrl}/api/public/pages/sec-puck-ok`);
        assert.equal(pubRead.status, 200);
        assert.equal(pubRead.json.page.engine, 'puck');
        assert.equal('html' in pubRead.json.page.content, false);
        return { deepStatus: rDeep.status, protoStatus: rProto.status, bigStatus: rBig.status, engine: pubRead.json.page.engine };
      },
    );

    // ===================== SEC-06-A: Runtime security headers & CORS observation =====================
    await runCase(
      {
        id: 'SEC-06-A-HEADERS',
        domain: 'SEC-06',
        objective: 'Observe actual Express security headers (x-powered-by disabled; other headers recorded as observations) and cross-origin ACAO header on tested routes',
        expectedResult: 'x-powered-by absent; missing recommended headers & CORS ACAO presence recorded explicitly (observation-only, not broader compliance PASS)',
      },
      async () => {
        const apiRes = await httpJson(`${primary.baseUrl}/api/health`, {
          headers: { Origin: 'https://evil.example' },
        });
        const spaRes = await httpJson(`${primary.baseUrl}/`, {
          headers: { Origin: 'https://evil.example' },
        });
        const headerNames = [
          'content-security-policy',
          'x-content-type-options',
          'x-frame-options',
          'strict-transport-security',
          'referrer-policy',
          'permissions-policy',
        ];
        const pick = (hdrs) => {
          const out = {
            'x-powered-by': hdrs.get('x-powered-by'),
            'access-control-allow-origin': hdrs.get('access-control-allow-origin'),
          };
          for (const h of headerNames) out[h] = hdrs.get(h);
          return out;
        };
        const apiHeaders = pick(apiRes.headers);
        const spaHeaders = pick(spaRes.headers);
        const missingRecommended = {
          apiHealth: headerNames.filter((h) => !apiHeaders[h]),
          spaRoot: headerNames.filter((h) => !spaHeaders[h]),
        };
        headersObserved = {
          classification: 'observation-only',
          note: 'Only x-powered-by absence is asserted. Missing defense-in-depth headers are recorded as hardening observation SEC-09. CORS observation covers only tested GET /api/health and GET / with Origin: https://evil.example.',
          apiHealth: apiHeaders,
          spaRoot: spaHeaders,
          missingRecommended,
        };
        assert.equal(apiRes.headers.get('x-powered-by'), null);
        assert.equal(spaRes.headers.get('x-powered-by'), null);
        return headersObserved;
      },
    );

    // ===================== SEC-07-A: Supply-chain audit summary (strict, no false zeros) =====================
    await runCase(
      {
        id: 'SEC-07-A-SUPPLY-CHAIN',
        domain: 'SEC-07',
        objective: 'Capture valid production npm audit JSON (severity, direct vs transitive); fail strictly if audit CLI/network/JSON fails',
        expectedResult: 'Valid npm auditReportVersion/metadata.vulnerabilities object returned without lockfile changes (zero false-zero PASS on CLI/network errors)',
      },
      async () => {
        let raw = '';
        let exitCode = 0;
        let stderr = '';
        try {
          raw = execSync('npm audit --omit=dev --json', {
            cwd: rootDir,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
          });
        } catch (err) {
          exitCode = typeof err?.status === 'number' ? err.status : 1;
          raw = typeof err?.stdout === 'string' ? err.stdout : '';
          stderr = typeof err?.stderr === 'string' ? err.stderr : String(err?.message || err);
        }
        assert.ok(raw.trim().length > 0, `npm audit produced empty stdout (exit=${exitCode}): ${stderr.slice(0, 300)}`);
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch (parseErr) {
          assert.fail(`npm audit returned invalid JSON (exit=${exitCode}): ${parseErr.message}`);
        }
        assert.equal(Boolean(parsed?.error), false, `npm audit returned error payload: ${JSON.stringify(parsed?.error)}`);
        const metaVulns = parsed?.metadata?.vulnerabilities;
        assert.ok(
          metaVulns &&
            typeof metaVulns === 'object' &&
            typeof metaVulns.total === 'number' &&
            typeof metaVulns.critical === 'number' &&
            typeof metaVulns.high === 'number',
          'npm audit JSON missing valid metadata.vulnerabilities counts',
        );
        const vulns = parsed.vulnerabilities || {};
        const directCount = Object.values(vulns).filter((v) => v.isDirect).length;
        const transitiveCount = Object.values(vulns).filter((v) => !v.isDirect).length;
        supplyChainAudit = {
          auditReportVersion: parsed.auditReportVersion || null,
          exitCode,
          metadata: metaVulns,
          directVulnerabilities: directCount,
          transitiveVulnerabilities: transitiveCount,
          firebaseToolsPinned: FIREBASE_TOOLS_VERSION,
          baselineSha: BASELINE_SHA,
          note: 'Report-only vulnerability triage. PR #20 (QE-003) workflow hardening is unmerged and NOT treated as part of baseline ccb5ef55.',
        };
        return supplyChainAudit;
      },
    );

    // ===================== SEC-08-A: Runtime log capture & error disclosure =====================
    advanceClock(120_000);
    await runCase(
      {
        id: 'SEC-08-A-LOGS',
        domain: 'SEC-08',
        objective: 'Verify runtime logs and HTTP error bodies do not expose synthetic tokens, Authorization/Bearer, PII (email/phone/message), internal DB errors, or stack traces',
        expectedResult: 'Zero occurrences of synthetic secrets/PII/internal markers in captured logs AND HTTP error response bodies for tested failure paths',
      },
      async () => {
        const syntheticPhone = '+84-900-000-123';
        const syntheticMsg = 'SYNTHETIC_SECRET_MSG_991';
        const err1 = await httpJson(`${dbFail.baseUrl}/api/contact`, {
          method: 'POST',
          headers: bearer(aliceToken),
          body: { name: 'Alice Synthetic', email: 'alice@depai.test', phone: syntheticPhone, message: syntheticMsg },
        });
        const err2 = await httpJson(`${dbFail.baseUrl}/api/my-requests`, { headers: bearer(aliceToken) });
        const err3 = await httpJson(`${authOutage.baseUrl}/api/admin/me`, { headers: bearer(adminToken) });

        assert.equal(err1.status, 500);
        assert.equal(err2.status, 500);
        assert.equal(err3.status, 503);

        const joinedLogs = capturedLogs.join('\n');
        const joinedBodies = [err1.text, err2.text, err3.text].join('\n');
        const tokenSnippet = aliceToken.slice(0, 32);
        const adminSnippet = adminToken.slice(0, 32);

        const checks = {
          tokenInLogs: joinedLogs.includes(tokenSnippet) || joinedLogs.includes(adminSnippet),
          bearerOrAuthHeaderInLogs: /\bBearer\s+|\bAuthorization\b/i.test(joinedLogs),
          piiEmailInLogs: joinedLogs.includes('alice@depai.test'),
          piiPhoneInLogs: joinedLogs.includes(syntheticPhone),
          piiMessageInLogs: joinedLogs.includes(syntheticMsg),
          stackInLogs: /\bat\s+\S+\s+\(.*:\d+:\d+\)/.test(joinedLogs),
          tokenInBodies: joinedBodies.includes(tokenSnippet) || joinedBodies.includes(adminSnippet),
          bearerInBodies: /\bBearer\s+/i.test(joinedBodies),
          piiEmailInBodies: joinedBodies.includes('alice@depai.test'),
          piiPhoneInBodies: joinedBodies.includes(syntheticPhone),
          piiMessageInBodies: joinedBodies.includes(syntheticMsg),
          secretDbInBodies: joinedBodies.includes('SECRET_DB_INTERNAL_ERR'),
          stackInBodies: /\bat\s+\S+\s+\(.*:\d+:\d+\)/.test(joinedBodies),
          capturedLogCount: capturedLogs.length,
        };
        for (const [k, v] of Object.entries(checks)) {
          if (k === 'capturedLogCount') continue;
          assert.equal(v, false, `SEC-08 leak detected: ${k} === true`);
        }
        return checks;
      },
    );

    const passed = testCases.filter((t) => t.status === 'PASS').length;
    const failed = testCases.filter((t) => t.status === 'FAIL').length;
    const report = {
      taskId: 'QE-004',
      executedAt: new Date().toISOString(),
      ...buildProvenanceFromEnv(),
      baselineSha: BASELINE_SHA,
      projectId: DEMO_PROJECT_ID,
      environment: {
        nodeVersion: process.version,
        firebaseToolsVersion: FIREBASE_TOOLS_VERSION,
        platform: process.platform,
        authEmulator: `${AUTH_HOST}:${AUTH_PORT}`,
        firestoreEmulator: `${FIRESTORE_HOST}:${FIRESTORE_PORT}`,
      },
      scopeNote: '8/8 reflects the 8 automated assessment groups executed in this runner; it does NOT claim completion of the entire Plan v2 matrix (see notYetTested).',
      notYetTested: [
        'SEC-02 cross-user :slug/:version resource substitution by an authorized caller (Page Builder resources are admin-only/global without per-user ownership; not inferred from non-admin 403)',
        'SEC-05-A/B browser-rendered visual XSS and live iframe sandbox interaction (requires headless browser E2E)',
        'SEC-06 Cloud Run/IAM production posture, ingress proxy trust chain, API key HTTP referrer restrictions, and full cross-origin CORS topology (no production access authorized)',
        'SEC-08 broader PII/credential coverage beyond the tested synthetic email, phone, message, token, and error routes',
      ],
      summary: { total: testCases.length, passed, failed },
      headersObserved,
      supplyChainAudit,
      testCases,
    };

    const reportPath = path.join(evidenceDir, 'qe-004-security-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`[QE-004] Wrote report: ${reportPath} (${passed}/${testCases.length} passed, ${failed} failed)`);
    assert.equal(failed, 0, `QE-004 had ${failed} failed security assessment checks`);
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await cleanup();
    if (cleanupSummary) {
      const reportPath = path.join(evidenceDir, 'qe-004-security-report.json');
      if (fs.existsSync(reportPath)) {
        const existing = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
        existing.cleanup = cleanupSummary;
        fs.writeFileSync(reportPath, JSON.stringify(existing, null, 2));
      }
      if (cleanupSummary.groupAliveAfterCleanup || !cleanupSummary.portsClosed) {
        console.error(
          `[QE-004] Cleanup failed: groupAlive=${cleanupSummary.groupAliveAfterCleanup}, openPorts=${JSON.stringify(cleanupSummary.openPorts)}`,
        );
        process.exitCode = 1;
      }
    }
  }
}

main().catch((err) => {
  console.error('[QE-004] FAILED:', err);
  process.exit(1);
});
