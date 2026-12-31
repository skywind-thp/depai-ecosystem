import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { initFirebaseAdmin, loadFirebaseConfig } from '../server/config/firebase-admin.js';

const rootDir = process.cwd();
const e2eDistDir = path.join(rootDir, 'dist-e2e');

// Force local emulator endpoints (never touches production Firebase).
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

function run(cmd, args, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: rootDir,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function waitForPort(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  console.log('[DEF-008] Building emulator-wired bundle to dist-e2e/...');
  await run('npx', ['vite', 'build', '--outDir', 'dist-e2e'], {
    VITE_USE_FIREBASE_EMULATORS: 'true',
  });

  console.log('[DEF-008] Starting Firebase Auth + Firestore Emulators...');
  const firebaseConfig = loadFirebaseConfig(rootDir);
  if (!firebaseConfig) throw new Error('firebase-applet-config.json missing');

  const emulatorProc = spawn(
    'npx',
    [
      '-y',
      'firebase-tools@14',
      'emulators:start',
      '--config',
      'firebase.emulator.json',
      '--project',
      firebaseConfig.projectId,
      '--only',
      'auth,firestore',
    ],
    { cwd: rootDir, stdio: 'inherit' },
  );

  let server = null;
  try {
    await waitForPort('http://127.0.0.1:9099/');
    await waitForPort('http://127.0.0.1:8080/');
    console.log('[DEF-008] Emulators ready.');

    const { adminDb, adminAuth } = initFirebaseAdmin(firebaseConfig);
    if (!adminDb || !adminAuth) throw new Error('Failed to initialize Firebase Admin against emulators.');

    // Seed isolated emulator identities (no real credentials or production accounts)
    const nonAdminUid = 'e2e-nonadmin-user';
    const adminUid = 'e2e-admin-user';

    for (const u of [
      { uid: nonAdminUid, email: 'nonadmin@depai.test', emailVerified: true, displayName: 'E2E Non-Admin' },
      { uid: adminUid, email: 'admin@depai.test', emailVerified: true, displayName: 'E2E Admin' },
    ]) {
      try {
        await adminAuth.createUser(u);
      } catch {
        await adminAuth.updateUser(u.uid, u);
      }
    }
    await adminAuth.setCustomUserClaims(nonAdminUid, { admin: false });
    await adminAuth.setCustomUserClaims(adminUid, { admin: true });

    const nonAdminCustomToken = await adminAuth.createCustomToken(nonAdminUid, { admin: false });
    const adminCustomToken = await adminAuth.createCustomToken(adminUid, { admin: true });

    const app = createApp({
      distDir: e2eDistDir,
      adminDb,
      adminAuth,
      firebaseConfig,
      trustProxy: false,
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    console.log(`[DEF-008] Express server listening on ${baseUrl}`);

    await run('python3', ['scripts/e2e-def-008-browser.py'], {
      E2E_BASE_URL: baseUrl,
      E2E_NON_ADMIN_CUSTOM_TOKEN: nonAdminCustomToken,
      E2E_ADMIN_CUSTOM_TOKEN: adminCustomToken,
    });
    console.log('[DEF-008] ALL REAL E2E SCENARIOS PASSED.');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    emulatorProc.kill('SIGTERM');
    fs.rmSync(e2eDistDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[DEF-008] FAILED:', err);
  process.exit(1);
});
