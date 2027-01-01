import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const SMOKE_COLLECTION = '_ops_smoke_tests';
export const SMOKE_DOC_PREFIX = 'p7_10_';
export const EXPECTED_FIREBASE_PROJECT_ID = 'poetic-abacus-499707-m2';
export const EXPECTED_FIRESTORE_DATABASE_ID = '(default)';
export const LOCKED_FIRESTORE_TARGET = Object.freeze({
  projectId: EXPECTED_FIREBASE_PROJECT_ID,
  databaseId: EXPECTED_FIRESTORE_DATABASE_ID,
});
export const FORBIDDEN_BUSINESS_COLLECTIONS = Object.freeze([
  'contact',
  'contact_messages',
  'partner_requests',
  'page_builder',
  'page_builder_pages',
  'rate_limits',
  'users',
]);

/**
 * R40-02 & R40-08: Validates declared target GCP project ID and Firestore database ID
 * strictly against immutable module constants (`LOCKED_FIRESTORE_TARGET`).
 * Callers CANNOT override expected target. Note: confirms declared config only,
 * not the live Firestore client's underlying connection.
 */
export function validateFirestoreTarget(target) {
  if (!target || typeof target !== 'object') {
    throw new Error('Missing Firestore target configuration (projectId and databaseId required).');
  }
  const { projectId, databaseId } = target;
  if (typeof projectId !== 'string' || projectId.trim().length === 0) {
    throw new Error('Missing or invalid target.projectId.');
  }
  if (typeof databaseId !== 'string' || databaseId.trim().length === 0) {
    throw new Error('Missing or invalid target.databaseId.');
  }
  if (projectId !== LOCKED_FIRESTORE_TARGET.projectId) {
    throw new Error(
      `Target projectId mismatch: expected "${LOCKED_FIRESTORE_TARGET.projectId}", received "${projectId}".`,
    );
  }
  if (databaseId !== LOCKED_FIRESTORE_TARGET.databaseId) {
    throw new Error(
      `Target databaseId mismatch: expected "${LOCKED_FIRESTORE_TARGET.databaseId}", received "${databaseId}".`,
    );
  }
  return { projectId, databaseId };
}

/**
 * Builds and validates an isolated non-business fixture path:
 * `_ops_smoke_tests/p7_10_<run_id>`.
 */
export function buildSmokeFixturePath(runId) {
  if (typeof runId !== 'string' || !/^[a-z0-9][a-z0-9_-]{2,48}$/.test(runId)) {
    throw new Error(
      `Invalid runId "${runId}": must match /^[a-z0-9][a-z0-9_-]{2,48}$/ with no slashes or traversal.`,
    );
  }
  const collection = SMOKE_COLLECTION;
  if (FORBIDDEN_BUSINESS_COLLECTIONS.includes(collection)) {
    throw new Error(`Refusing to target business collection "${collection}".`);
  }
  const docId = `${SMOKE_DOC_PREFIX}${runId}`;
  return { collection, docId, fullPath: `${collection}/${docId}` };
}

/**
 * Guards against accidentally passing a production business collection.
 */
export function assertNotBusinessCollection(collectionName) {
  if (typeof collectionName !== 'string' || collectionName !== SMOKE_COLLECTION) {
    throw new Error(
      `Refusing to run smoke test against collection "${collectionName}". Only "${SMOKE_COLLECTION}" is permitted.`,
    );
  }
}

/**
 * Layer 1: `/api/health` initialization check ONLY.
 * Per `server/routes/health.js`, `/api/health` checks `adminDb ? 'configured' : 'unconfigured'`
 * and does NOT perform any network call or Firestore query.
 */
export async function runHealthInitCheck({ baseUrl, fetchFn = globalThis.fetch }) {
  if (!baseUrl) {
    return {
      layer: 'health_init',
      status: 'NOT RUN',
      reason: 'No baseUrl provided.',
      proves: 'Dependency initialization only (no Firestore RPC).',
    };
  }
  const url = `${baseUrl.replace(/\/+$/, '')}/api/health`;
  const res = await fetchFn(url, { method: 'GET' });
  if (!res.ok) {
    return {
      layer: 'health_init',
      status: 'FAIL',
      httpStatus: res.status,
      reason: `Expected HTTP 200 from ${url}, got ${res.status}.`,
      proves: 'Dependency initialization only (no Firestore RPC).',
    };
  }
  let body;
  try {
    body = await res.json();
  } catch (err) {
    return {
      layer: 'health_init',
      status: 'FAIL',
      reason: `Invalid JSON from ${url}: ${err.message}`,
      proves: 'Dependency initialization only (no Firestore RPC).',
    };
  }
  const ok = body?.status === 'ok' && body?.dependencies?.firestore === 'configured';
  return {
    layer: 'health_init',
    status: ok ? 'PASS' : 'FAIL',
    httpStatus: res.status,
    firestoreDependency: body?.dependencies?.firestore ?? null,
    proves: 'Dependency initialization only (no Firestore RPC).',
  };
}

/**
 * Layer 2: Firestore connectivity READ check on an isolated fixture path.
 */
export async function runFirestoreConnectivityRead({ db, runId, target }) {
  const fixture = buildSmokeFixturePath(runId);
  assertNotBusinessCollection(fixture.collection);
  validateFirestoreTarget(target);

  if (!db) {
    return {
      layer: 'firestore_connectivity_read',
      status: 'BLOCKED',
      fixturePath: fixture.fullPath,
      reason: 'Firestore client not provided (requires authorized Runtime SA & cross-project IAM on poetic-abacus-499707-m2).',
    };
  }
  const docRef = db.collection(fixture.collection).doc(fixture.docId);
  const snap = await docRef.get();
  return {
    layer: 'firestore_connectivity_read',
    status: snap.exists ? 'FAIL' : 'PASS',
    fixturePath: fixture.fullPath,
    existedBeforeWrite: Boolean(snap.exists),
    reason: snap.exists
      ? `Fixture ${fixture.fullPath} already exists; refusing to collide.`
      : 'Read succeeded and isolated fixture slot is clean.',
  };
}

/**
 * Layer 3: Non-destructive 6-step functional READ/WRITE transaction probe.
 * - R40-01: Enforces explicit `allowLiveWrite === true` guard inside this function.
 * - R40-02 / R40-08: Validates declared `target` against immutable `LOCKED_FIRESTORE_TARGET`.
 * - R40-07: Verifies document ownership (`kind`, `runId`, `ownershipToken`) inside a
 *   cleanup transaction before deleting so a concurrent foreign document is NEVER deleted.
 */
export async function runFirestoreTransactionProbe({
  db,
  runId,
  target,
  allowLiveWrite = false,
  now = () => new Date(),
  ttlMs = 3600_000,
  onCleanupWarning = (msg) => console.warn(msg),
}) {
  const fixture = buildSmokeFixturePath(runId);
  assertNotBusinessCollection(fixture.collection);
  validateFirestoreTarget(target);
  // R40-11: Ownership token is always generated internally and never caller-controllable.
  const ownershipToken = randomUUID();

  if (allowLiveWrite !== true) {
    return {
      layer: 'firestore_transaction_probe',
      status: 'BLOCKED',
      fixturePath: fixture.fullPath,
      writeAttempted: false,
      cleanupStatus: 'NOT RUN',
      reason: 'Execution guard active: allowLiveWrite must be explicitly set to true.',
    };
  }

  if (!db) {
    return {
      layer: 'firestore_transaction_probe',
      status: 'BLOCKED',
      fixturePath: fixture.fullPath,
      writeAttempted: false,
      cleanupStatus: 'NOT RUN',
      reason: 'Firestore client not provided (requires explicit live authorization & cross-project IAM on poetic-abacus-499707-m2).',
    };
  }

  const docRef = db.collection(fixture.collection).doc(fixture.docId);
  let writeAttempted = false;
  let cleanupStatus = 'NOT NEEDED';
  let probeError = null;
  let result = null;

  try {
    // Step 1: Pre-write read check
    const before = await docRef.get();
    if (before.exists) {
      throw new Error(`Fixture ${fixture.fullPath} already exists; aborting to stay non-destructive.`);
    }

    // Step 2: Transaction write on isolated fixture with unique ownership token
    const createdAt = now();
    const payload = {
      kind: 'smoke_test',
      runId,
      ownershipToken,
      createdAt: createdAt.toISOString(),
      expiresAt: new Date(createdAt.getTime() + ttlMs).toISOString(),
    };
    writeAttempted = true;
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (snap.exists) {
        throw new Error(`Fixture ${fixture.fullPath} appeared concurrently inside transaction.`);
      }
      tx.set(docRef, payload);
    });

    // Step 3: Readback verification outside transaction (including ownership token)
    const after = await docRef.get();
    const data = after.data ? after.data() : null;
    if (
      !after.exists ||
      data?.runId !== runId ||
      data?.kind !== 'smoke_test' ||
      data?.ownershipToken !== ownershipToken
    ) {
      throw new Error(`Readback verification failed for ${fixture.fullPath}.`);
    }

    result = {
      layer: 'firestore_transaction_probe',
      status: 'PASS',
      fixturePath: fixture.fullPath,
      writeAttempted: true,
      writeVerified: true,
    };
  } catch (err) {
    probeError = err;
  } finally {
    // Step 4 & 5 (R40-07): Ownership-verified transactional cleanup ONLY.
    // Never delete a document whose runId/ownershipToken does not match this run.
    if (writeAttempted) {
      try {
        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          if (!snap.exists) {
            return 'NOT_NEEDED';
          }
          const data = snap.data ? snap.data() : null;
          const isOwned =
            data?.kind === 'smoke_test' &&
            data?.runId === runId &&
            data?.ownershipToken === ownershipToken;
          if (!isOwned) {
            return 'FOREIGN_DOCUMENT';
          }
          tx.delete(docRef);
          return 'DELETED';
        });

        if (outcome === 'NOT_NEEDED') {
          cleanupStatus = 'NOT NEEDED';
        } else if (outcome === 'FOREIGN_DOCUMENT') {
          cleanupStatus = 'SKIPPED_FOREIGN_DOCUMENT';
          onCleanupWarning(
            `[p7-10-smoke] WARNING: refusing to delete ${fixture.fullPath}; ownership token mismatch (foreign document preserved).`,
          );
        } else {
          const postDelete = await docRef.get();
          if (postDelete.exists) {
            cleanupStatus = 'FAILED_RESIDUAL_EXISTS';
            onCleanupWarning(
              `[p7-10-smoke] WARNING: cleanup delete completed but fixture still exists: ${fixture.fullPath}`,
            );
          } else {
            cleanupStatus = 'CLEANED';
          }
        }
      } catch (cleanupErr) {
        cleanupStatus = 'FAILED';
        onCleanupWarning(
          `[p7-10-smoke] WARNING: failed to delete fixture ${fixture.fullPath}: ${cleanupErr.message}`,
        );
      }
    }
  }

  if (probeError) {
    return {
      layer: 'firestore_transaction_probe',
      status: 'FAIL',
      fixturePath: fixture.fullPath,
      writeAttempted,
      cleanupStatus,
      reason: probeError.message,
    };
  }

  return {
    ...result,
    cleanupStatus,
    status: cleanupStatus === 'CLEANED' ? 'PASS' : 'FAIL',
  };
}

export function buildDryRunReport(runId = 'dryrun01') {
  const fixture = buildSmokeFixturePath(runId);
  return {
    task: 'P7-10 C-02',
    mode: 'dry-run',
    target: { ...LOCKED_FIRESTORE_TARGET },
    targetValidationDisclaimer:
      'Validates declared configuration against immutable constants only; does not verify the live Firestore client connection.',
    productionWritePerformed: false,
    fixturePath: fixture.fullPath,
    unitTestExecution: {
      status: 'NOT RUN',
      note: 'Reported separately by test runner (mocked tests do not prove live Firestore access).',
    },
    staticEvidenceEvaluation: {
      status: 'NOT RUN',
      note: 'No live IAM/Firestore evidence evaluated by dry-run CLI.',
    },
    liveAuthorizationProbes: {
      status: 'BLOCKED',
      checks: [
        {
          layer: 'health_init',
          status: 'NOT RUN',
          proves: 'Dependency initialization only (/api/health does not call Firestore).',
        },
        {
          layer: 'firestore_connectivity_read',
          status: 'BLOCKED',
          reason: 'Live Firestore read requires Runtime SA cross-project IAM on poetic-abacus-499707-m2 (not authorized).',
        },
        {
          layer: 'firestore_transaction_probe',
          status: 'BLOCKED',
          reason: 'Live Firestore write forbidden in repository-only P7-10 scope; awaits P7-11 + IAM grant + explicit authorization.',
        },
      ],
    },
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  if (process.argv.includes('--execute-live')) {
    console.error(
      'ERROR: --execute-live is intentionally disabled in repository-only P7-10 scope. No Firestore write performed.',
    );
    process.exit(2);
  }
  console.log(JSON.stringify(buildDryRunReport(), null, 2));
}
