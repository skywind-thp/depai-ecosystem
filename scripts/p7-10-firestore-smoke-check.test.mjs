import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertNotBusinessCollection,
  buildDryRunReport,
  buildSmokeFixturePath,
  EXPECTED_FIREBASE_PROJECT_ID,
  EXPECTED_FIRESTORE_DATABASE_ID,
  LOCKED_FIRESTORE_TARGET,
  runFirestoreConnectivityRead,
  runFirestoreTransactionProbe,
  runHealthInitCheck,
  validateFirestoreTarget,
} from './p7-10-firestore-smoke-check.mjs';

const SCRIPT_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'p7-10-firestore-smoke-check.mjs',
);

const VALID_TARGET = {
  projectId: EXPECTED_FIREBASE_PROJECT_ID,
  databaseId: EXPECTED_FIRESTORE_DATABASE_ID,
};

function createMockFirestore({
  failReadback = false,
  failDelete = false,
  injectForeignDocBeforeTx = false,
} = {}) {
  const store = new Map();
  let deleteCalls = 0;
  let collectionCalls = 0;
  let txCalls = 0;

  function makeRef(collection, docId) {
    const key = `${collection}/${docId}`;
    return {
      key,
      async get() {
        if (failReadback && store.has(key)) {
          throw new Error('Simulated readback failure');
        }
        const exists = store.has(key);
        const value = store.get(key);
        return {
          exists,
          data: () => (exists ? structuredClone(value) : undefined),
        };
      },
      async delete() {
        deleteCalls += 1;
        if (failDelete) {
          throw new Error('Simulated delete failure');
        }
        store.delete(key);
      },
    };
  }

  return {
    store,
    getDeleteCalls: () => deleteCalls,
    getCollectionCalls: () => collectionCalls,
    getTxCalls: () => txCalls,
    collection(name) {
      collectionCalls += 1;
      return {
        doc(id) {
          return makeRef(name, id);
        },
      };
    },
    async runTransaction(fn) {
      txCalls += 1;
      if (injectForeignDocBeforeTx && txCalls === 1) {
        // Simulate another process creating the document after pre-write read
        for (const key of ['_ops_smoke_tests/p7_10_concurr01']) {
          store.set(key, {
            kind: 'smoke_test',
            runId: 'other-run',
            ownershipToken: 'foreign-token-999',
          });
        }
      }
      const staged = [];
      const tx = {
        async get(ref) {
          const exists = store.has(ref.key);
          const value = store.get(ref.key);
          return {
            exists,
            data: () => (exists ? structuredClone(value) : undefined),
          };
        },
        set(ref, data) {
          staged.push({ type: 'set', key: ref.key, data });
        },
        delete(ref) {
          staged.push({ type: 'delete', key: ref.key });
        },
      };
      const ret = await fn(tx);
      for (const item of staged) {
        if (item.type === 'set') {
          store.set(item.key, structuredClone(item.data));
        } else if (item.type === 'delete') {
          deleteCalls += 1;
          if (failDelete) {
            throw new Error('Simulated delete failure');
          }
          store.delete(item.key);
        }
      }
      return ret;
    },
  };
}

test('R40-01: direct runFirestoreTransactionProbe invocation without allowLiveWrite performs zero writes', async () => {
  const db = createMockFirestore();

  const defaultRes = await runFirestoreTransactionProbe({
    db,
    runId: 'guardtest1',
    target: VALID_TARGET,
  });
  assert.equal(defaultRes.status, 'BLOCKED');
  assert.equal(defaultRes.writeAttempted, false);
  assert.equal(defaultRes.cleanupStatus, 'NOT RUN');
  assert.equal(db.getCollectionCalls(), 0);
  assert.equal(db.getTxCalls(), 0);
  assert.equal(db.getDeleteCalls(), 0);
  assert.equal(db.store.size, 0);

  const falseRes = await runFirestoreTransactionProbe({
    db,
    runId: 'guardtest2',
    target: VALID_TARGET,
    allowLiveWrite: false,
  });
  assert.equal(falseRes.status, 'BLOCKED');
  assert.equal(db.getTxCalls(), 0);
});

test('R40-02/R40-08: expected target is immutable and cannot be overridden by caller', async () => {
  assert.equal(Object.isFrozen(LOCKED_FIRESTORE_TARGET), true);
  assert.deepEqual(validateFirestoreTarget(VALID_TARGET), VALID_TARGET);
  assert.throws(() => validateFirestoreTarget(undefined));
  assert.throws(() => validateFirestoreTarget({ databaseId: EXPECTED_FIRESTORE_DATABASE_ID }));
  assert.throws(() => validateFirestoreTarget({ projectId: EXPECTED_FIREBASE_PROJECT_ID }));

  // Even if caller passes a matching second arg attempting to override expected target, it MUST fail
  const wrongTarget = {
    projectId: 'poetic-abacus-499707-m2',
    databaseId: EXPECTED_FIRESTORE_DATABASE_ID,
  };
  assert.throws(() => validateFirestoreTarget(wrongTarget, wrongTarget));
  assert.throws(() =>
    validateFirestoreTarget({
      projectId: EXPECTED_FIREBASE_PROJECT_ID,
      databaseId: '(default)',
    }),
  );

  const db = createMockFirestore();
  await assert.rejects(() =>
    runFirestoreConnectivityRead({
      db,
      runId: 'badproj01',
      target: wrongTarget,
      expectedTarget: wrongTarget,
    }),
  );
  await assert.rejects(() =>
    runFirestoreTransactionProbe({
      db,
      runId: 'baddb01',
      target: wrongTarget,
      expectedTarget: wrongTarget,
      allowLiveWrite: true,
    }),
  );
  assert.equal(db.getCollectionCalls(), 0);
  assert.equal(db.getTxCalls(), 0);
});

test('R40-07: concurrent foreign document appearing before transaction is NEVER deleted during cleanup', async () => {
  const warnings = [];
  const db = createMockFirestore({ injectForeignDocBeforeTx: true });

  const res = await runFirestoreTransactionProbe({
    db,
    runId: 'concurr01',
    target: VALID_TARGET,
    allowLiveWrite: true,
    ownershipToken: 'my-own-token-123',
    onCleanupWarning: (msg) => warnings.push(msg),
  });

  assert.equal(res.status, 'FAIL');
  assert.equal(res.cleanupStatus, 'SKIPPED_FOREIGN_DOCUMENT');
  assert.equal(db.getDeleteCalls(), 0);
  assert.equal(db.store.has('_ops_smoke_tests/p7_10_concurr01'), true);
  assert.equal(
    db.store.get('_ops_smoke_tests/p7_10_concurr01').ownershipToken,
    'foreign-token-999',
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /ownership token mismatch/i);
});

test('C-02: buildSmokeFixturePath enforces isolated _ops_smoke_tests/p7_10_<run_id> and blocks business collections', () => {
  const fixture = buildSmokeFixturePath('run-20270101');
  assert.equal(fixture.collection, '_ops_smoke_tests');
  assert.equal(fixture.docId, 'p7_10_run-20270101');
  assert.equal(fixture.fullPath, '_ops_smoke_tests/p7_10_run-20270101');

  assert.throws(() => buildSmokeFixturePath('../contact'));
  assert.throws(() => buildSmokeFixturePath('a/b'));
  assert.throws(() => assertNotBusinessCollection('contact'));
  assert.throws(() => assertNotBusinessCollection('partner_requests'));
  assert.throws(() => assertNotBusinessCollection('rate_limits'));
});

test('C-02: runHealthInitCheck distinguishes init check and validates JSON payload', async () => {
  const ok = await runHealthInitCheck({
    baseUrl: 'https://example.invalid',
    fetchFn: async () => ({
      ok: true,
      status: 200,
      async json() {
        return { status: 'ok', dependencies: { firestore: 'configured' } };
      },
    }),
  });
  assert.equal(ok.status, 'PASS');
  assert.match(ok.proves, /initialization only/i);

  const unconfigured = await runHealthInitCheck({
    baseUrl: 'https://example.invalid',
    fetchFn: async () => ({
      ok: true,
      status: 200,
      async json() {
        return { status: 'ok', dependencies: { firestore: 'unconfigured' } };
      },
    }),
  });
  assert.equal(unconfigured.status, 'FAIL');
});

test('C-02: connectivity read and transaction probe succeed cleanly with explicit flag and valid target', async () => {
  const db = createMockFirestore();

  const readRes = await runFirestoreConnectivityRead({
    db,
    runId: 'conncheck1',
    target: VALID_TARGET,
  });
  assert.equal(readRes.status, 'PASS');
  assert.equal(readRes.existedBeforeWrite, false);

  const txRes = await runFirestoreTransactionProbe({
    db,
    runId: 'txcheck01',
    target: VALID_TARGET,
    allowLiveWrite: true,
    ownershipToken: 'tok-clean-1',
    now: () => new Date('2027-01-01T09:00:00Z'),
  });
  assert.equal(txRes.status, 'PASS');
  assert.equal(txRes.writeAttempted, true);
  assert.equal(txRes.writeVerified, true);
  assert.equal(txRes.cleanupStatus, 'CLEANED');
  assert.equal(db.store.size, 0);
  assert.equal(db.getDeleteCalls(), 1);
});

test('C-02: finally cleanup runs when readback fails and emits warning if delete also fails', async () => {
  const db1 = createMockFirestore({ failReadback: true });
  const failRes = await runFirestoreTransactionProbe({
    db: db1,
    runId: 'failread01',
    target: VALID_TARGET,
    allowLiveWrite: true,
    ownershipToken: 'tok-fail-1',
  });
  assert.equal(failRes.status, 'FAIL');
  assert.equal(failRes.cleanupStatus, 'CLEANED');
  assert.equal(db1.store.size, 0);
  assert.equal(db1.getDeleteCalls(), 1);

  const warnings = [];
  const db2 = createMockFirestore({ failReadback: true, failDelete: true });
  const warnRes = await runFirestoreTransactionProbe({
    db: db2,
    runId: 'faildel01',
    target: VALID_TARGET,
    allowLiveWrite: true,
    ownershipToken: 'tok-fail-2',
    onCleanupWarning: (msg) => warnings.push(msg),
  });
  assert.equal(warnRes.status, 'FAIL');
  assert.equal(warnRes.cleanupStatus, 'FAILED');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /_ops_smoke_tests\/p7_10_faildel01/);
});

test('R40-05/C-02: CLI dry-run separates evidence sections and refuses --execute-live', () => {
  const report = buildDryRunReport('cli001');
  assert.equal(report.productionWritePerformed, false);
  assert.equal(report.unitTestExecution.status, 'NOT RUN');
  assert.equal(report.staticEvidenceEvaluation.status, 'NOT RUN');
  assert.equal(report.liveAuthorizationProbes.status, 'BLOCKED');
  assert.equal(report.liveAuthorizationProbes.checks[0].status, 'NOT RUN');
  assert.equal(report.liveAuthorizationProbes.checks[1].status, 'BLOCKED');
  assert.equal(report.liveAuthorizationProbes.checks[2].status, 'BLOCKED');

  const dryRun = spawnSync(process.execPath, [SCRIPT_PATH], { encoding: 'utf8' });
  assert.equal(dryRun.status, 0, dryRun.stderr);
  const parsed = JSON.parse(dryRun.stdout);
  assert.equal(parsed.productionWritePerformed, false);
  assert.equal(parsed.liveAuthorizationProbes.status, 'BLOCKED');

  const blockedLive = spawnSync(process.execPath, [SCRIPT_PATH, '--execute-live'], {
    encoding: 'utf8',
  });
  assert.equal(blockedLive.status, 2);
});
