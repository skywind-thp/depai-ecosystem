import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithCustomToken } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { initializeApp as initAdminApp, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { buildProvenanceFromEnv } from './validate-qe-evidence.mjs';

const rootDir = process.cwd();
const evidenceDir = path.join(rootDir, 'docs', 'qe', 'evidence');
fs.mkdirSync(evidenceDir, { recursive: true });

// QE-17-02: Fixed synthetic demo-* project ID; never loads production config or credentials.
const DEMO_PROJECT_ID = 'demo-depai-qe-001';
const DEMO_CLIENT_CONFIG = {
  projectId: DEMO_PROJECT_ID,
  apiKey: 'demo-api-key',
  authDomain: `${DEMO_PROJECT_ID}.firebaseapp.com`,
};
const AUTH_EMULATOR_HOST = '127.0.0.1';
const AUTH_EMULATOR_PORT = 9099;
const FIRESTORE_EMULATOR_HOST = '127.0.0.1';
const FIRESTORE_EMULATOR_PORT = 8080;

process.env.FIREBASE_AUTH_EMULATOR_HOST = `${AUTH_EMULATOR_HOST}:${AUTH_EMULATOR_PORT}`;
process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_EMULATOR_HOST}:${FIRESTORE_EMULATOR_PORT}`;

const STARTUP_TIMEOUT_MS = (() => {
  const raw = Number(process.env.QE_001_STARTUP_TIMEOUT_MS);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 60000;
})();

export function isProcessGroupAlive(pid) {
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

export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 400) {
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

export async function waitForPortsClosed(ports, host = '127.0.0.1', timeoutMs = 5000, pollMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const states = await Promise.all(ports.map((port) => isPortOpen(port, host)));
    if (states.every((open) => !open)) {
      return { allClosed: true, openPorts: [] };
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
  const finalStates = await Promise.all(ports.map(async (port) => ({ port, open: await isPortOpen(port, host) })));
  const openPorts = finalStates.filter((s) => s.open).map((s) => s.port);
  return { allClosed: openPorts.length === 0, openPorts };
}

async function waitForPort(url, proc = null, timeoutMs = STARTUP_TIMEOUT_MS) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (proc && proc.exitCode !== null) {
      throw new Error(`Emulator process exited early with code ${proc.exitCode} while waiting for ${url}`);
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

function isDeniedError(err) {
  const code = err?.code || '';
  const msg = err?.message || '';
  return (
    code === 'permission-denied' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions')
  );
}

// QE-17-04: Terminate the entire detached emulator process group cleanly (SIGTERM -> SIGKILL fallback).
// Intentionally does NOT bail out when proc.exitCode !== null because detached descendants
// (e.g. Java Firestore emulator) can outlive the direct npx wrapper process.
export async function terminateProcessGroup(proc, { graceMs = 4000, forceWaitMs = 2000, pollMs = 100 } = {}) {
  const pgid = proc?.pid ?? null;
  const directChildAlreadyExited = proc?.exitCode !== null && proc?.exitCode !== undefined;
  if (!pgid) {
    return {
      pgid: null,
      directChildAlreadyExited,
      groupAliveAfterCleanup: false,
      escalatedToSigkill: false,
      signalSent: false,
    };
  }

  if (process.platform === 'win32') {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/PID', String(pgid), '/T', '/F'], { stdio: 'ignore' });
      killer.once('exit', () => resolve());
      killer.once('error', () => resolve());
    });
    return {
      pgid,
      directChildAlreadyExited,
      groupAliveAfterCleanup: isProcessGroupAlive(pgid),
      escalatedToSigkill: true,
      signalSent: true,
    };
  }

  let signalSent = false;
  try {
    process.kill(-pgid, 'SIGTERM');
    signalSent = true;
  } catch (err) {
    if (err?.code === 'ESRCH') {
      return {
        pgid,
        directChildAlreadyExited,
        groupAliveAfterCleanup: false,
        escalatedToSigkill: false,
        signalSent: false,
      };
    }
  }

  const waitUntilGroupGone = async (maxWaitMs) => {
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() < deadline) {
      if (!isProcessGroupAlive(pgid)) return true;
      await new Promise((r) => setTimeout(r, pollMs));
    }
    return !isProcessGroupAlive(pgid);
  };

  let gone = await waitUntilGroupGone(graceMs);
  let escalatedToSigkill = false;

  if (!gone) {
    escalatedToSigkill = true;
    try {
      process.kill(-pgid, 'SIGKILL');
      signalSent = true;
    } catch (err) {
      if (err?.code !== 'ESRCH') {
        console.warn(`[QE-001] Failed to send SIGKILL to process group -${pgid}: ${err?.message || err}`);
      }
    }
    gone = await waitUntilGroupGone(forceWaitMs);
  }

  return {
    pgid,
    directChildAlreadyExited,
    groupAliveAfterCleanup: !gone,
    escalatedToSigkill,
    signalSent,
  };
}

async function main() {
  console.log(`[QE-001] Starting isolated Auth + Firestore Emulators (project=${DEMO_PROJECT_ID})...`);
  const emulatorProc = spawn(
    'npx',
    [
      '-y',
      'firebase-tools@14',
      'emulators:start',
      '--config',
      'firebase.rules-emulator.json',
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

  let cleanedUp = false;
  let adminApp = null;
  const clientApps = [];
  const results = [];
  const observations = [];

  const cleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    await Promise.allSettled(clientApps.map((app) => deleteApp(app)));
    if (adminApp) {
      await deleteAdminApp(adminApp).catch(() => {});
    }
    const teardown = await terminateProcessGroup(emulatorProc);
    const portCheck = await waitForPortsClosed([AUTH_EMULATOR_PORT, FIRESTORE_EMULATOR_PORT], AUTH_EMULATOR_HOST, 5000);
    console.log(
      `[QE-001] Cleanup complete: pgid=${teardown.pgid} directExited=${teardown.directChildAlreadyExited} groupAlive=${teardown.groupAliveAfterCleanup} sigkill=${teardown.escalatedToSigkill} portsClosed=${portCheck.allClosed}`,
    );
    if (teardown.groupAliveAfterCleanup || !portCheck.allClosed) {
      console.error(
        `[QE-001] Cleanup warning: groupAlive=${teardown.groupAliveAfterCleanup}, openPorts=${JSON.stringify(portCheck.openPorts)}`,
      );
    }
    for (const f of ['firestore-debug.log', 'firebase-debug.log', 'ui-debug.log']) {
      fs.rmSync(path.join(rootDir, f), { force: true });
    }
  };

  const onSignal = (signal) => {
    const exitCode = signal === 'SIGTERM' ? 143 : 130;
    console.warn(`[QE-001] Caught ${signal}, shutting down emulators...`);
    cleanup().finally(() => process.exit(exitCode));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);

  async function createClient(name, customToken = null) {
    const app = initializeApp(
      DEMO_CLIENT_CONFIG,
      `qe001-${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    );
    clientApps.push(app);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, FIRESTORE_EMULATOR_HOST, FIRESTORE_EMULATOR_PORT);
    const auth = getAuth(app);
    connectAuthEmulator(auth, `http://${AUTH_EMULATOR_HOST}:${AUTH_EMULATOR_PORT}`, {
      disableWarnings: true,
    });
    if (customToken) {
      await signInWithCustomToken(auth, customToken);
    }
    return { app, db, auth };
  }

  async function runCase(id, collectionName, description, expected, fn) {
    let actual = 'ALLOW';
    let errorCode = null;
    try {
      await fn();
    } catch (err) {
      if (isDeniedError(err)) {
        actual = 'DENY';
        errorCode = err?.code || 'permission-denied';
      } else {
        actual = `ERROR:${err?.code || err?.message || String(err)}`;
        errorCode = err?.code || 'unexpected';
      }
    }
    const pass = actual === expected;
    results.push({ id, collection: collectionName, description, expected, actual, pass, errorCode });
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${id}: ${description} (expected=${expected}, actual=${actual})`);
  }

  try {
    await waitForPort(`http://${AUTH_EMULATOR_HOST}:${AUTH_EMULATOR_PORT}/`, emulatorProc);
    await waitForPort(`http://${FIRESTORE_EMULATOR_HOST}:${FIRESTORE_EMULATOR_PORT}/`, emulatorProc);
    console.log('[QE-001] Emulators ready.');

    adminApp = initAdminApp({ projectId: DEMO_PROJECT_ID }, `qe001-admin-${Date.now()}`);
    const adminAuth = getAdminAuth(adminApp);

    const users = [
      { uid: 'qe-alice', email: 'alice@depai.test', emailVerified: true, displayName: 'Alice Verified' },
      { uid: 'qe-bob', email: 'bob@depai.test', emailVerified: true, displayName: 'Bob Verified' },
      { uid: 'qe-unverified', email: 'unverified@depai.test', emailVerified: false, displayName: 'Unverified User' },
      { uid: 'qe-admin', email: 'admin@depai.test', emailVerified: true, displayName: 'Admin Claim' },
    ];
    for (const u of users) {
      try {
        await adminAuth.deleteUser(u.uid);
      } catch {}
      try {
        const byEmail = await adminAuth.getUserByEmail(u.email);
        await adminAuth.deleteUser(byEmail.uid);
      } catch {}
      await adminAuth.createUser(u);
    }
    await adminAuth.setCustomUserClaims('qe-admin', { admin: true });

    const aliceToken = await adminAuth.createCustomToken('qe-alice', {
      email: 'alice@depai.test',
      email_verified: true,
    });
    const bobToken = await adminAuth.createCustomToken('qe-bob', {
      email: 'bob@depai.test',
      email_verified: true,
    });
    const unverifiedToken = await adminAuth.createCustomToken('qe-unverified', {
      email: 'unverified@depai.test',
      email_verified: false,
    });
    const adminToken = await adminAuth.createCustomToken('qe-admin', {
      email: 'admin@depai.test',
      email_verified: true,
      admin: true,
    });

    const unauth = await createClient('unauth');
    const alice = await createClient('alice', aliceToken);
    const bob = await createClient('bob', bobToken);
    const unverified = await createClient('unverified', unverifiedToken);
    const adminClient = await createClient('admin', adminToken);

    const validTs = '2026-12-31T12:00:00.000Z';

    // ===================== users/{userId} =====================
    await runCase('USR-01', 'users', 'Unauthenticated read users/qe-alice denied', 'DENY', () =>
      getDoc(doc(unauth.db, 'users', 'qe-alice')),
    );
    await runCase('USR-02', 'users', 'Unauthenticated create users/qe-alice denied', 'DENY', () =>
      setDoc(doc(unauth.db, 'users', 'qe-alice'), {
        uid: 'qe-alice',
        xp: 0,
        quizScore: 0,
        completedLabs: [],
        updatedAt: validTs,
      }),
    );
    await runCase('USR-03', 'users', 'Owner create valid profile with zero scores allowed', 'ALLOW', () =>
      setDoc(doc(alice.db, 'users', 'qe-alice'), {
        uid: 'qe-alice',
        email: 'alice@depai.test',
        displayName: 'Alice',
        photoURL: 'https://example.com/alice.png',
        xp: 0,
        quizScore: 0,
        completedLabs: [],
        updatedAt: validTs,
      }),
    );
    await runCase('USR-04', 'users', 'Owner create with non-zero xp denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 100,
        quizScore: 0,
        completedLabs: [],
        updatedAt: validTs,
      }),
    );
    await runCase('USR-05', 'users', 'Owner create with non-zero quizScore denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 0,
        quizScore: 5,
        completedLabs: [],
        updatedAt: validTs,
      }),
    );
    await runCase('USR-06', 'users', 'Owner create with non-empty completedLabs denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 0,
        quizScore: 0,
        completedLabs: ['lab-1'],
        updatedAt: validTs,
      }),
    );
    await runCase('USR-07', 'users', 'Owner create with extra unknown field denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 0,
        quizScore: 0,
        updatedAt: validTs,
        role: 'admin',
      }),
    );
    await runCase('USR-08', 'users', 'Owner create with javascript: photoURL denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 0,
        quizScore: 0,
        updatedAt: validTs,
        photoURL: 'javascript:alert(1)',
      }),
    );
    await runCase('USR-09', 'users', 'Owner create with invalid non-ISO updatedAt denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        xp: 0,
        quizScore: 0,
        updatedAt: 'not-a-date',
      }),
    );
    await runCase('USR-10', 'users', 'Owner create with mismatched uid field denied', 'DENY', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-alice',
        xp: 0,
        quizScore: 0,
        updatedAt: validTs,
      }),
    );
    await runCase('USR-11', 'users', 'Owner read own profile allowed', 'ALLOW', () =>
      getDoc(doc(alice.db, 'users', 'qe-alice')),
    );
    await runCase('USR-12', 'users', 'Cross-user read (Bob -> Alice) denied', 'DENY', () =>
      getDoc(doc(bob.db, 'users', 'qe-alice')),
    );
    await runCase('USR-13', 'users', 'Owner update displayName keeping scoring fields immutable allowed', 'ALLOW', () =>
      updateDoc(doc(alice.db, 'users', 'qe-alice'), { displayName: 'Alice Updated', updatedAt: validTs }),
    );
    await runCase('USR-14', 'users', 'Owner update attempting xp tampering denied', 'DENY', () =>
      updateDoc(doc(alice.db, 'users', 'qe-alice'), { xp: 500, updatedAt: validTs }),
    );
    await runCase('USR-15', 'users', 'Owner update attempting quizScore tampering denied', 'DENY', () =>
      updateDoc(doc(alice.db, 'users', 'qe-alice'), { quizScore: 100, updatedAt: validTs }),
    );
    await runCase('USR-16', 'users', 'Owner update attempting completedLabs tampering denied', 'DENY', () =>
      updateDoc(doc(alice.db, 'users', 'qe-alice'), { completedLabs: ['lab-hack'], updatedAt: validTs }),
    );
    await runCase('USR-17', 'users', 'Cross-user update (Bob -> Alice) denied', 'DENY', () =>
      updateDoc(doc(bob.db, 'users', 'qe-alice'), { displayName: 'Hacked', updatedAt: validTs }),
    );
    await runCase('USR-18', 'users', 'Cross-user delete (Bob -> Alice) denied', 'DENY', () =>
      deleteDoc(doc(bob.db, 'users', 'qe-alice')),
    );
    await runCase('USR-19', 'users', 'Observation: owner create with forged email different from token.email', 'ALLOW', () =>
      setDoc(doc(bob.db, 'users', 'qe-bob'), {
        uid: 'qe-bob',
        email: 'forged@evil.test',
        xp: 0,
        quizScore: 0,
        completedLabs: [],
        updatedAt: validTs,
      }),
    );
    // QE-17-03: Distinct owner-update assertion matching OBS-01 claim.
    await runCase('USR-19B', 'users', 'Observation: owner update with forged email different from token.email', 'ALLOW', () =>
      updateDoc(doc(bob.db, 'users', 'qe-bob'), {
        email: 'forged-update@evil.test',
        updatedAt: validTs,
      }),
    );
    observations.push({
      id: 'OBS-01',
      category: 'hardening-proposal',
      collection: 'users',
      detail: 'users/{userId} allows setting email different from request.auth.token.email on both create (USR-19) and update (USR-19B).',
    });
    await runCase('USR-20', 'users', 'Observation: owner delete own profile currently allowed (enables self-reset)', 'ALLOW', () =>
      deleteDoc(doc(bob.db, 'users', 'qe-bob')),
    );
    observations.push({
      id: 'OBS-02',
      category: 'business-requirement-review',
      collection: 'users',
      detail: 'users/{userId} allow delete: if isOwner(userId) allows a user to delete and recreate their profile to reset XP/quizScore/completedLabs (verified by USR-20). Confirm whether GDPR self-delete or immutable progress is desired.',
    });

    // ===================== contact_inquiries/{inquiryId} =====================
    await runCase('CON-01', 'contact_inquiries', 'Unauthenticated create denied', 'DENY', () =>
      setDoc(doc(unauth.db, 'contact_inquiries', 'inq-unauth'), {
        ticketId: 'DEPAI-1234', ownerId: 'anon', name: 'Anon', email: 'a@b.com', topic: 'Test', message: 'Hi', status: 'OPEN', createdAt: validTs,
      }),
    );
    await runCase('CON-02', 'contact_inquiries', 'Authenticated create valid inquiry allowed', 'ALLOW', () =>
      setDoc(doc(alice.db, 'contact_inquiries', 'inq-alice-1'), {
        ticketId: 'DEPAI-0001', ownerId: 'qe-alice', name: 'Alice', email: 'alice@depai.test', phone: '0123456789', topic: 'Node', message: 'Hello', status: 'OPEN', createdAt: validTs,
      }),
    );
    await runCase('CON-03', 'contact_inquiries', 'Authenticated create with forged ownerId denied', 'DENY', () =>
      setDoc(doc(bob.db, 'contact_inquiries', 'inq-forged'), {
        ticketId: 'DEPAI-0002', ownerId: 'qe-alice', name: 'Bob', email: 'bob@depai.test', topic: 'Node', message: 'Spoof', status: 'OPEN', createdAt: validTs,
      }),
    );
    await runCase('CON-04', 'contact_inquiries', 'Authenticated create with non-OPEN status denied', 'DENY', () =>
      setDoc(doc(bob.db, 'contact_inquiries', 'inq-status'), {
        ticketId: 'DEPAI-0003', ownerId: 'qe-bob', name: 'Bob', email: 'bob@depai.test', topic: 'Node', message: 'Spoof', status: 'RESOLVED', createdAt: validTs,
      }),
    );
    await runCase('CON-05', 'contact_inquiries', 'Authenticated create with invalid email denied', 'DENY', () =>
      setDoc(doc(bob.db, 'contact_inquiries', 'inq-email'), {
        ticketId: 'DEPAI-0004', ownerId: 'qe-bob', name: 'Bob', email: 'not-an-email', topic: 'Node', message: 'Bad', status: 'OPEN', createdAt: validTs,
      }),
    );
    await runCase('CON-06', 'contact_inquiries', 'Owner read own inquiry allowed', 'ALLOW', () =>
      getDoc(doc(alice.db, 'contact_inquiries', 'inq-alice-1')),
    );
    await runCase('CON-07', 'contact_inquiries', 'Cross-user read (Bob -> Alice inquiry) denied', 'DENY', () =>
      getDoc(doc(bob.db, 'contact_inquiries', 'inq-alice-1')),
    );
    await runCase('CON-08', 'contact_inquiries', 'Owner update inquiry denied', 'DENY', () =>
      updateDoc(doc(alice.db, 'contact_inquiries', 'inq-alice-1'), { status: 'CLOSED' }),
    );
    await runCase('CON-09', 'contact_inquiries', 'Owner delete inquiry denied', 'DENY', () =>
      deleteDoc(doc(alice.db, 'contact_inquiries', 'inq-alice-1')),
    );
    await runCase('CON-10', 'contact_inquiries', 'Observation: arbitrary ticketId format accepted on client create', 'ALLOW', () =>
      setDoc(doc(alice.db, 'contact_inquiries', 'inq-ticket-obs'), {
        ticketId: 'ARBITRARY', ownerId: 'qe-alice', name: 'Alice', email: 'alice@depai.test', topic: 'Node', message: 'Obs', status: 'OPEN', createdAt: validTs,
      }),
    );
    observations.push({
      id: 'OBS-03',
      category: 'hardening-proposal',
      collection: 'contact_inquiries',
      detail: 'contact_inquiries allows any 1..64 char ticketId on client create (verified by CON-10). Production UI submits via POST /api/contact (Admin SDK).',
    });

    // ===================== partner_requests/{requestId} =====================
    await runCase('PRT-01', 'partner_requests', 'Unauthenticated create denied', 'DENY', () =>
      setDoc(doc(unauth.db, 'partner_requests', 'req-unauth'), {
        ownerId: 'anon', nodeId: 'HL-NODE-01', status: 'PENDING', createdAt: validTs,
      }),
    );
    await runCase('PRT-02', 'partner_requests', 'Unverified email user create denied', 'DENY', () =>
      setDoc(doc(unverified.db, 'partner_requests', 'req-unverified'), {
        ownerId: 'qe-unverified', nodeId: 'HL-NODE-01', email: 'unverified@depai.test', status: 'PENDING', createdAt: validTs,
      }),
    );
    await runCase('PRT-03', 'partner_requests', 'Verified email user create valid partner request allowed', 'ALLOW', () =>
      setDoc(doc(alice.db, 'partner_requests', 'req-alice-1'), {
        ownerId: 'qe-alice', nodeId: 'HL-CLUSTER-08', organization: 'ThienPhong Lab', email: 'alice@depai.test', status: 'PENDING', createdAt: validTs,
      }),
    );
    await runCase('PRT-04', 'partner_requests', 'Verified user create with forged email denied', 'DENY', () =>
      setDoc(doc(alice.db, 'partner_requests', 'req-forged-email'), {
        ownerId: 'qe-alice', nodeId: 'HL-CLUSTER-09', email: 'bob@depai.test', status: 'PENDING', createdAt: validTs,
      }),
    );
    await runCase('PRT-05', 'partner_requests', 'Verified user create with invalid nodeId (space/slash) denied', 'DENY', () =>
      setDoc(doc(alice.db, 'partner_requests', 'req-bad-node'), {
        ownerId: 'qe-alice', nodeId: 'BAD NODE/01', email: 'alice@depai.test', status: 'PENDING', createdAt: validTs,
      }),
    );
    await runCase('PRT-06', 'partner_requests', 'Verified user create with APPROVED status denied', 'DENY', () =>
      setDoc(doc(alice.db, 'partner_requests', 'req-status'), {
        ownerId: 'qe-alice', nodeId: 'HL-CLUSTER-10', email: 'alice@depai.test', status: 'APPROVED', createdAt: validTs,
      }),
    );
    await runCase('PRT-07', 'partner_requests', 'Owner read own partner request allowed', 'ALLOW', () =>
      getDoc(doc(alice.db, 'partner_requests', 'req-alice-1')),
    );
    await runCase('PRT-08', 'partner_requests', 'Cross-user read (Bob -> Alice request) denied', 'DENY', () =>
      getDoc(doc(bob.db, 'partner_requests', 'req-alice-1')),
    );
    await runCase('PRT-09', 'partner_requests', 'Owner update partner request denied', 'DENY', () =>
      updateDoc(doc(alice.db, 'partner_requests', 'req-alice-1'), { status: 'APPROVED' }),
    );
    await runCase('PRT-10', 'partner_requests', 'Owner delete partner request denied', 'DENY', () =>
      deleteDoc(doc(alice.db, 'partner_requests', 'req-alice-1')),
    );

    // ===================== Default Deny / Server-Only Collections =====================
    for (const [id, col, docId] of [
      ['DEF-01', '_api_rate_limits', 'test-bucket'],
      ['DEF-02', 'page_builder_pages', 'test-slug'],
      ['DEF-03', 'published_pages', 'test-slug'],
      ['DEF-04', 'unmatched_collection', 'doc-1'],
    ]) {
      await runCase(`${id}-READ-UNAUTH`, col, `Unauthenticated read ${col}/${docId} denied`, 'DENY', () =>
        getDoc(doc(unauth.db, col, docId)),
      );
      await runCase(`${id}-READ-ADMIN-CLIENT`, col, `Admin custom-claim client read ${col}/${docId} denied (server-only)`, 'DENY', () =>
        getDoc(doc(adminClient.db, col, docId)),
      );
      await runCase(`${id}-WRITE-ADMIN-CLIENT`, col, `Admin custom-claim client write ${col}/${docId} denied (server-only)`, 'DENY', () =>
        setDoc(doc(adminClient.db, col, docId), { test: true }),
      );
    }

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass).length;
    const report = {
      taskId: 'QE-001',
      executedAt: new Date().toISOString(),
      ...buildProvenanceFromEnv(),
      projectId: DEMO_PROJECT_ID,
      environment: `Firebase Auth Emulator (${AUTH_EMULATOR_HOST}:${AUTH_EMULATOR_PORT}) + Firestore Emulator (${FIRESTORE_EMULATOR_HOST}:${FIRESTORE_EMULATOR_PORT}) with firestore.rules AS-IS`,
      rulesModified: false,
      summary: { total: results.length, passed, failed },
      results,
      observations,
    };

    const reportPath = path.join(evidenceDir, 'qe-001-firestore-rules-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`[QE-001] Wrote report: ${reportPath} (${passed}/${results.length} passed, ${failed} failed)`);

    assert.equal(failed, 0, `QE-001 had ${failed} failed rule assertions`);
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await cleanup();
  }
}

const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error('[QE-001] FAILED:', err);
    process.exit(1);
  });
}
