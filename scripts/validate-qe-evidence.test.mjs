import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildProvenanceFromEnv, validateEvidenceReport } from './validate-qe-evidence.mjs';

const VALID_SHA = '1fe92c7ecce8237485b7001ad8715235279aea4b';
const OTHER_SHA = '0000000000000000000000000000000000000000';
const VALID_RUN_ID = '53063899573';
const VALID_RUN_URL = `https://github.com/skywind-thp/depai-ecosystem/actions/runs/${VALID_RUN_ID}`;
const VALIDATOR_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'validate-qe-evidence.mjs');

function makeEnv(overrides = {}) {
  return {
    CI: 'true',
    EVENT_NAME: 'pull_request',
    GITHUB_EVENT_NAME: 'pull_request',
    EVENT_REF: 'refs/pull/31/merge',
    GITHUB_REF: 'refs/pull/31/merge',
    EVENT_SHA: OTHER_SHA,
    GITHUB_EVENT_SHA: OTHER_SHA,
    PR_HEAD_SHA: VALID_SHA,
    EXPECTED_SHA: VALID_SHA,
    TESTED_SHA: VALID_SHA,
    GITHUB_RUN_ID: VALID_RUN_ID,
    GITHUB_RUN_URL: VALID_RUN_URL,
    ...overrides,
  };
}

function makeProvenance(env = makeEnv()) {
  const event = env.EVENT_NAME ?? env.GITHUB_EVENT_NAME;
  return {
    event,
    ref: env.EVENT_REF ?? env.GITHUB_REF,
    githubEventSha: env.EVENT_SHA ?? env.GITHUB_EVENT_SHA,
    prHeadSha: event === 'pull_request' ? env.PR_HEAD_SHA : null,
    expectedSha: env.EXPECTED_SHA,
    testedSha: env.TESTED_SHA,
    runId: env.GITHUB_RUN_ID,
    runUrl: env.GITHUB_RUN_URL,
  };
}

function makeValidReport(env = makeEnv(), extra = {}) {
  const base = {
    taskId: 'QE-002',
    testedSha: env.TESTED_SHA,
    provenance: makeProvenance(env),
    summary: { total: 1, passed: 1, failed: 0 },
    results: [{ id: 'T-01', pass: true }],
    ...extra,
  };
  return base;
}

function makeValidQe001Report(env = makeEnv(), extra = {}) {
  return makeValidReport(env, {
    taskId: 'QE-001',
    results: [{ id: 'USR-01', pass: true }],
    ...extra,
  });
}

function makeValidQe004Report(env = makeEnv(), extra = {}) {
  const doc = makeValidReport(env, {
    taskId: 'QE-004',
    testCases: [{ id: 'SEC-01', status: 'PASS' }],
    cleanup: makeValidQe004Cleanup(),
    ...extra,
  });
  delete doc.results;
  return doc;
}

function makeValidQe001Cleanup(env = makeEnv()) {
  const doc = makeValidReport(env, {
    taskId: 'QE-17-04',
    summary: { total: 1, passed: 1, failed: 0 },
    scenarios: [
      {
        id: 'CLN-01',
        name: 'Normal completion post-check',
        portsClosedAfterCleanup: true,
        openPorts: [],
        pass: true,
      },
    ],
  });
  delete doc.results;
  return doc;
}

function makeValidQe002Cleanup() {
  return {
    pgid: 12345,
    directChildAlreadyExited: false,
    groupAliveAfterCleanup: false,
    escalatedToSigkill: false,
    signalSent: true,
    portsClosed: true,
    openPorts: [],
  };
}

function makeValidQe004Cleanup() {
  return {
    pgid: 12345,
    directChildAlreadyExited: false,
    groupAliveAfterCleanup: false,
    escalatedToSigkill: false,
    portsClosed: true,
    openPorts: [],
  };
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qe-validator-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeJson(dir, name, obj) {
  const p = path.join(dir, name);
  fs.writeFileSync(p, JSON.stringify(obj, null, 2));
  return p;
}

function assertFailsWithCode(fn, expectedCode, msg) {
  assert.throws(
    fn,
    (err) => {
      assert.equal(err?.code, expectedCode, `${msg}: expected code ${expectedCode}, got ${err?.code} (${err?.message})`);
      return true;
    },
    msg,
  );
}

test('Positive: valid QE-001, QE-002, QE-004 reports pass on pull_request, workflow_dispatch, and push', () => {
  const events = [
    makeEnv({ EVENT_NAME: 'pull_request', GITHUB_EVENT_NAME: 'pull_request', PR_HEAD_SHA: VALID_SHA, EVENT_SHA: OTHER_SHA, GITHUB_EVENT_SHA: OTHER_SHA }),
    makeEnv({ EVENT_NAME: 'workflow_dispatch', GITHUB_EVENT_NAME: 'workflow_dispatch', PR_HEAD_SHA: '', EVENT_REF: 'refs/heads/main', GITHUB_REF: 'refs/heads/main', EVENT_SHA: VALID_SHA, GITHUB_EVENT_SHA: VALID_SHA }),
    makeEnv({ EVENT_NAME: 'push', GITHUB_EVENT_NAME: 'push', PR_HEAD_SHA: '', EVENT_REF: 'refs/heads/qe/test', GITHUB_REF: 'refs/heads/qe/test', EVENT_SHA: VALID_SHA, GITHUB_EVENT_SHA: VALID_SHA }),
  ];

  for (const env of events) {
    withTempDir((dir) => {
      const built = buildProvenanceFromEnv(env);
      assert.equal(built.testedSha, VALID_SHA);
      if (env.EVENT_NAME === 'pull_request') {
        assert.equal(built.provenance.prHeadSha, VALID_SHA);
      } else {
        assert.equal(built.provenance.prHeadSha, null);
      }

      const qe1 = writeJson(dir, 'qe1.json', makeValidQe001Report(env));
      const qe1c = writeJson(dir, 'qe1c.json', makeValidQe001Cleanup(env));
      assert.equal(validateEvidenceReport({ suite: 'qe-001', reportPath: qe1, cleanupReportPath: qe1c, env }).ok, true);

      const qe2 = writeJson(dir, 'qe2.json', makeValidReport(env, { cleanup: makeValidQe002Cleanup() }));
      assert.equal(validateEvidenceReport({ suite: 'qe-002', reportPath: qe2, env }).ok, true);

      const qe4 = writeJson(dir, 'qe4.json', makeValidQe004Report(env));
      assert.equal(validateEvidenceReport({ suite: 'qe-004', reportPath: qe4, env }).ok, true);
    });
  }
});

test('NT-01: missing report file fails with MISSING_REPORT', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    assertFailsWithCode(
      () => validateEvidenceReport({ suite: 'qe-002', reportPath: path.join(dir, 'missing.json'), env }),
      'MISSING_REPORT',
      'missing report',
    );
  });
});

test('NT-02: malformed or empty JSON fails with INVALID_JSON', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const empty = path.join(dir, 'empty.json');
    const bad = path.join(dir, 'bad.json');
    fs.writeFileSync(empty, '   ');
    fs.writeFileSync(bad, '{not valid json');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: empty, env }), 'INVALID_JSON', 'empty json');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: bad, env }), 'INVALID_JSON', 'malformed json');
  });
});

test('NT-03: missing or non-40-hex top-level testedSha fails with INVALID_TESTED_SHA', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const missing = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
    delete missing.testedSha;
    const shortSha = makeValidReport(env, { testedSha: 'abc123', cleanup: makeValidQe002Cleanup() });
    const upperSha = makeValidReport(env, { testedSha: VALID_SHA.toUpperCase(), cleanup: makeValidQe002Cleanup() });
    for (const [label, doc] of [['missing', missing], ['short', shortSha], ['upper', upperSha]]) {
      const p = writeJson(dir, `${label}.json`, doc);
      assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p, env }), 'INVALID_TESTED_SHA', label);
    }
  });
});

test('NT-04: testedSha or provenance.expectedSha mismatch fails with SHA_MISMATCH', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const badTop = makeValidReport(env, { testedSha: OTHER_SHA, cleanup: makeValidQe002Cleanup() });
    const badProvExpected = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
    badProvExpected.provenance.expectedSha = OTHER_SHA;
    const p1 = writeJson(dir, 'bad-top.json', badTop);
    const p2 = writeJson(dir, 'bad-prov-exp.json', badProvExpected);
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p1, env }), 'SHA_MISMATCH', 'top mismatch');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p2, env }), 'SHA_MISMATCH', 'provenance.expectedSha mismatch');
  });
});

test('NT-05: missing/wrong-type provenance fields or prHeadSha === "" outside PR fails with INVALID_PROVENANCE', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    for (const key of ['event', 'ref', 'githubEventSha', 'prHeadSha', 'expectedSha', 'testedSha', 'runId', 'runUrl']) {
      const doc = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
      delete doc.provenance[key];
      const p = writeJson(dir, `missing-${key}.json`, doc);
      assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p, env }), 'INVALID_PROVENANCE', `missing ${key}`);
    }

    const pushEnv = makeEnv({
      EVENT_NAME: 'push',
      GITHUB_EVENT_NAME: 'push',
      PR_HEAD_SHA: '',
      EVENT_SHA: VALID_SHA,
      GITHUB_EVENT_SHA: VALID_SHA,
    });
    const emptyPrHead = makeValidReport(pushEnv, { cleanup: makeValidQe002Cleanup() });
    emptyPrHead.provenance.prHeadSha = '';
    const p = writeJson(dir, 'empty-pr-head.json', emptyPrHead);
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p, env: pushEnv }), 'INVALID_PROVENANCE', 'prHeadSha empty string');
  });
});

test('NT-06: summary.failed > 0, passed !== total, or total === 0 fails with SUMMARY_FAILED', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const cases = [
      ['failed-1', { total: 5, passed: 4, failed: 1 }],
      ['mismatch', { total: 5, passed: 4, failed: 0 }],
      ['zero', { total: 0, passed: 0, failed: 0 }],
    ];
    for (const [name, summary] of cases) {
      const p = writeJson(dir, `${name}.json`, makeValidReport(env, { summary, cleanup: makeValidQe002Cleanup() }));
      assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p, env }), 'SUMMARY_FAILED', name);
    }
  });
});

test('NT-07: QE-001 cleanup rejects missing CLN-01 or missing/false/wrong-type CLN-01 fields', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const qe1 = writeJson(dir, 'qe1.json', makeValidQe001Report(env));
    const mutations = [
      ['missing-scenarios', (d) => delete d.scenarios],
      ['missing-cln01', (d) => { d.scenarios = []; }],
      ['missing-pass', (d) => delete d.scenarios[0].pass],
      ['false-pass', (d) => { d.scenarios[0].pass = false; }],
      ['string-pass', (d) => { d.scenarios[0].pass = 'true'; }],
      ['missing-portsClosed', (d) => delete d.scenarios[0].portsClosedAfterCleanup],
      ['false-portsClosed', (d) => { d.scenarios[0].portsClosedAfterCleanup = false; }],
      ['num-portsClosed', (d) => { d.scenarios[0].portsClosedAfterCleanup = 1; }],
      ['missing-openPorts', (d) => delete d.scenarios[0].openPorts],
      ['nonempty-openPorts', (d) => { d.scenarios[0].openPorts = [8080]; }],
      ['wrongtype-openPorts', (d) => { d.scenarios[0].openPorts = '[]'; }],
    ];
    for (const [name, mutate] of mutations) {
      const doc = makeValidQe001Cleanup(env);
      mutate(doc);
      const cp = writeJson(dir, `cln-${name}.json`, doc);
      const expectedCode = ['missing-scenarios', 'missing-cln01', 'missing-pass', 'false-pass', 'string-pass'].includes(name)
        ? 'INVALID_OUTCOMES'
        : 'CLEANUP_FAILED';
      assertFailsWithCode(
        () => validateEvidenceReport({ suite: 'qe-001', reportPath: qe1, cleanupReportPath: cp, env }),
        expectedCode,
        `qe-001 ${name}`,
      );
    }
  });
});

test('NT-08: QE-002 and QE-004 cleanup reject missing/wrong-type/invalid values for every required field', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const qe2Mutations = [
      ['missing-cleanup', (d) => delete d.cleanup],
      ['missing-pgid', (d) => delete d.cleanup.pgid],
      ['zero-pgid', (d) => { d.cleanup.pgid = 0; }],
      ['neg-pgid', (d) => { d.cleanup.pgid = -5; }],
      ['float-pgid', (d) => { d.cleanup.pgid = 12.5; }],
      ['string-pgid', (d) => { d.cleanup.pgid = '123'; }],
      ['missing-directChildAlreadyExited', (d) => delete d.cleanup.directChildAlreadyExited],
      ['string-directChildAlreadyExited', (d) => { d.cleanup.directChildAlreadyExited = 'false'; }],
      ['missing-groupAliveAfterCleanup', (d) => delete d.cleanup.groupAliveAfterCleanup],
      ['undefined-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = undefined; }],
      ['true-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = true; }],
      ['string-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = 'false'; }],
      ['zero-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = 0; }],
      ['missing-escalatedToSigkill', (d) => delete d.cleanup.escalatedToSigkill],
      ['num-escalatedToSigkill', (d) => { d.cleanup.escalatedToSigkill = 0; }],
      ['missing-signalSent', (d) => delete d.cleanup.signalSent],
      ['string-signalSent', (d) => { d.cleanup.signalSent = 'true'; }],
      ['missing-portsClosed', (d) => delete d.cleanup.portsClosed],
      ['false-portsClosed', (d) => { d.cleanup.portsClosed = false; }],
      ['string-portsClosed', (d) => { d.cleanup.portsClosed = 'true'; }],
      ['one-portsClosed', (d) => { d.cleanup.portsClosed = 1; }],
      ['missing-openPorts', (d) => delete d.cleanup.openPorts],
      ['nonempty-openPorts', (d) => { d.cleanup.openPorts = [8180]; }],
      ['wrongtype-openPorts', (d) => { d.cleanup.openPorts = {}; }],
    ];

    for (const [name, mutate] of qe2Mutations) {
      const doc = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
      mutate(doc);
      const p = writeJson(dir, `qe2-${name}.json`, doc);
      assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: p, env }), 'CLEANUP_FAILED', `qe-002 ${name}`);
    }

    // QE-004 must pass without signalSent, and independently reject every invalid cleanup field.
    const validQe4 = writeJson(dir, 'qe4-valid.json', makeValidQe004Report(env));
    assert.equal(validateEvidenceReport({ suite: 'qe-004', reportPath: validQe4, env }).ok, true);

    const qe4Mutations = [
      ['missing-cleanup', (d) => delete d.cleanup],
      ['missing-pgid', (d) => delete d.cleanup.pgid],
      ['wrongtype-pgid', (d) => { d.cleanup.pgid = '123'; }],
      ['zero-pgid', (d) => { d.cleanup.pgid = 0; }],
      ['neg-pgid', (d) => { d.cleanup.pgid = -5; }],
      ['nonint-pgid', (d) => { d.cleanup.pgid = 12.5; }],
      ['missing-directChildAlreadyExited', (d) => delete d.cleanup.directChildAlreadyExited],
      ['wrongtype-directChildAlreadyExited', (d) => { d.cleanup.directChildAlreadyExited = 'false'; }],
      ['missing-groupAliveAfterCleanup', (d) => delete d.cleanup.groupAliveAfterCleanup],
      ['wrongtype-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = 'false'; }],
      ['true-groupAliveAfterCleanup', (d) => { d.cleanup.groupAliveAfterCleanup = true; }],
      ['missing-escalatedToSigkill', (d) => delete d.cleanup.escalatedToSigkill],
      ['wrongtype-escalatedToSigkill', (d) => { d.cleanup.escalatedToSigkill = 0; }],
      ['missing-portsClosed', (d) => delete d.cleanup.portsClosed],
      ['wrongtype-portsClosed', (d) => { d.cleanup.portsClosed = 'true'; }],
      ['false-portsClosed', (d) => { d.cleanup.portsClosed = false; }],
      ['missing-openPorts', (d) => delete d.cleanup.openPorts],
      ['wrongtype-openPorts', (d) => { d.cleanup.openPorts = {}; }],
      ['nonempty-openPorts', (d) => { d.cleanup.openPorts = [8280]; }],
    ];

    for (const [name, mutate] of qe4Mutations) {
      const doc = makeValidQe004Report(env);
      mutate(doc);
      const p4 = writeJson(dir, `qe4-${name}.json`, doc);
      assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: p4, env }), 'CLEANUP_FAILED', `qe-004 ${name}`);
    }
  });
});

test('NT-10: taskId validation rejects missing or mismatched taskId across all suites', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const qe1 = writeJson(dir, 'qe1-ok.json', makeValidQe001Report(env));
    const qe1cOk = writeJson(dir, 'qe1c-ok.json', makeValidQe001Cleanup(env));

    const qe1NoTask = makeValidQe001Report(env); delete qe1NoTask.taskId;
    const qe1BadTask = makeValidQe001Report(env, { taskId: 'QE-002' });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-no.json', qe1NoTask), cleanupReportPath: qe1cOk, env }), 'INVALID_TASK_ID', 'qe-001 missing taskId');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-bad.json', qe1BadTask), cleanupReportPath: qe1cOk, env }), 'INVALID_TASK_ID', 'qe-001 wrong taskId');

    const qe1cNoTask = makeValidQe001Cleanup(env); delete qe1cNoTask.taskId;
    const qe1cBadTask = makeValidQe001Cleanup(env); qe1cBadTask.taskId = 'QE-001';
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: qe1, cleanupReportPath: writeJson(dir, 'qe1c-no.json', qe1cNoTask), env }), 'INVALID_TASK_ID', 'cleanup missing taskId');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: qe1, cleanupReportPath: writeJson(dir, 'qe1c-bad.json', qe1cBadTask), env }), 'INVALID_TASK_ID', 'cleanup wrong taskId');

    const qe2NoTask = makeValidReport(env, { cleanup: makeValidQe002Cleanup() }); delete qe2NoTask.taskId;
    const qe2BadTask = makeValidReport(env, { taskId: 'QE-001', cleanup: makeValidQe002Cleanup() });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-no.json', qe2NoTask), env }), 'INVALID_TASK_ID', 'qe-002 missing taskId');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-bad.json', qe2BadTask), env }), 'INVALID_TASK_ID', 'qe-002 wrong taskId');

    const qe4NoTask = makeValidQe004Report(env); delete qe4NoTask.taskId;
    const qe4BadTask = makeValidQe004Report(env, { taskId: 'QE-002' });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-no.json', qe4NoTask), env }), 'INVALID_TASK_ID', 'qe-004 missing taskId');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-bad.json', qe4BadTask), env }), 'INVALID_TASK_ID', 'qe-004 wrong taskId');
  });
});

test('NT-11: outcome collections must exist, be non-empty, pass every well-formed entry, and match summary counts', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    const qe1cOk = writeJson(dir, 'qe1c-ok.json', makeValidQe001Cleanup(env));

    // QE-001 main report outcome mutations
    const qe1Missing = makeValidQe001Report(env); delete qe1Missing.results;
    const qe1Empty = makeValidQe001Report(env, { results: [] });
    const qe1Failed = makeValidQe001Report(env, { results: [{ id: 'USR-01', pass: false }] });
    const qe1Malformed = makeValidQe001Report(env, { results: [null] });
    const qe1CountMismatch = makeValidQe001Report(env, { summary: { total: 2, passed: 2, failed: 0 }, results: [{ id: 'USR-01', pass: true }] });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-miss.json', qe1Missing), cleanupReportPath: qe1cOk, env }), 'INVALID_OUTCOMES', 'qe-001 missing results');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-empty.json', qe1Empty), cleanupReportPath: qe1cOk, env }), 'INVALID_OUTCOMES', 'qe-001 empty results');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-fail.json', qe1Failed), cleanupReportPath: qe1cOk, env }), 'INVALID_OUTCOMES', 'qe-001 failing entry');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-malformed.json', qe1Malformed), cleanupReportPath: qe1cOk, env }), 'INVALID_OUTCOMES', 'qe-001 malformed entry');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-cnt.json', qe1CountMismatch), cleanupReportPath: qe1cOk, env }), 'INVALID_OUTCOMES', 'qe-001 count mismatch');

    // QE-002 outcome mutations
    const qe2Missing = makeValidReport(env, { cleanup: makeValidQe002Cleanup() }); delete qe2Missing.results;
    const qe2Empty = makeValidReport(env, { cleanup: makeValidQe002Cleanup(), results: [] });
    const qe2Failed = makeValidReport(env, { cleanup: makeValidQe002Cleanup(), results: [{ id: 'T-01', pass: false }] });
    const qe2WrongTypePass = makeValidReport(env, { cleanup: makeValidQe002Cleanup(), results: [{ id: 'T-01', pass: 'true' }] });
    const qe2CountMismatch = makeValidReport(env, { cleanup: makeValidQe002Cleanup(), summary: { total: 2, passed: 2, failed: 0 }, results: [{ id: 'T-01', pass: true }] });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-miss.json', qe2Missing), env }), 'INVALID_OUTCOMES', 'qe-002 missing results');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-empty.json', qe2Empty), env }), 'INVALID_OUTCOMES', 'qe-002 empty results');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-fail.json', qe2Failed), env }), 'INVALID_OUTCOMES', 'qe-002 failing entry');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-badpass.json', qe2WrongTypePass), env }), 'INVALID_OUTCOMES', 'qe-002 non-boolean pass');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-cnt.json', qe2CountMismatch), env }), 'INVALID_OUTCOMES', 'qe-002 count mismatch');

    // QE-004 outcome mutations
    const qe4Missing = makeValidQe004Report(env); delete qe4Missing.testCases;
    const qe4Empty = makeValidQe004Report(env, { testCases: [] });
    const qe4Failed = makeValidQe004Report(env, { testCases: [{ id: 'SEC-01', status: 'FAIL' }] });
    const qe4MalformedStatus = makeValidQe004Report(env, { testCases: [{ id: 'SEC-01', status: true }] });
    const qe4CountMismatch = makeValidQe004Report(env, { summary: { total: 2, passed: 2, failed: 0 }, testCases: [{ id: 'SEC-01', status: 'PASS' }] });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-miss.json', qe4Missing), env }), 'INVALID_OUTCOMES', 'qe-004 missing testCases');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-empty.json', qe4Empty), env }), 'INVALID_OUTCOMES', 'qe-004 empty testCases');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-fail.json', qe4Failed), env }), 'INVALID_OUTCOMES', 'qe-004 failing testCase');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-badstatus.json', qe4MalformedStatus), env }), 'INVALID_OUTCOMES', 'qe-004 non-string status');
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-004', reportPath: writeJson(dir, 'qe4-cnt.json', qe4CountMismatch), env }), 'INVALID_OUTCOMES', 'qe-004 count mismatch');

    const qe1Ok = writeJson(dir, 'qe1-ok.json', makeValidQe001Report(env));
    const qe1cExtraFail = makeValidQe001Cleanup(env);
    qe1cExtraFail.summary = { total: 2, passed: 2, failed: 0 };
    qe1cExtraFail.scenarios.push({ id: 'CLN-02', pass: false });
    assertFailsWithCode(() => validateEvidenceReport({ suite: 'qe-001', reportPath: qe1Ok, cleanupReportPath: writeJson(dir, 'qe1c-fail.json', qe1cExtraFail), env }), 'INVALID_OUTCOMES', 'cleanup failing non-CLN-01 scenario');
  });
});

test('NT-12: stale evidence report from a previous run or missing provenance is rejected (AC-06)', () => {
  withTempDir((dir) => {
    const env = makeEnv();
    // Mimics stale git-tracked QE-001 report (artifact 18372537946): summary 53/53 PASS, no testedSha/provenance.
    const staleTracked = {
      taskId: 'QE-001',
      executedAt: '2026-12-31T19:37:19.763Z',
      summary: { total: 1, passed: 1, failed: 0 },
      results: [{ id: 'USR-01', pass: true }],
    };
    const qe1cOk = writeJson(dir, 'qe1c-ok.json', makeValidQe001Cleanup(env));
    assertFailsWithCode(
      () => validateEvidenceReport({ suite: 'qe-001', reportPath: writeJson(dir, 'qe1-stale.json', staleTracked), cleanupReportPath: qe1cOk, env }),
      'INVALID_TESTED_SHA',
      'stale tracked QE-001 report without testedSha',
    );

    const wrongRunId = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
    wrongRunId.provenance.runId = '99999999999';
    assertFailsWithCode(
      () => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-wrong-run.json', wrongRunId), env }),
      'INVALID_PROVENANCE',
      'stale report wrong runId',
    );

    const wrongRunUrl = makeValidReport(env, { cleanup: makeValidQe002Cleanup() });
    wrongRunUrl.provenance.runUrl = 'https://github.com/skywind-thp/depai-ecosystem/actions/runs/99999999999';
    assertFailsWithCode(
      () => validateEvidenceReport({ suite: 'qe-002', reportPath: writeJson(dir, 'qe2-wrong-url.json', wrongRunUrl), env }),
      'INVALID_PROVENANCE',
      'stale report wrong runUrl',
    );
  });
});

test('NT-13: QE workflows remove stale evidence immediately after checkout and gate upload on prepare_evidence success', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const workflows = [
    {
      file: '.github/workflows/qe-firestore-rules.yml',
      evidencePaths: [
        'docs/qe/evidence/qe-001-firestore-rules-report.json',
        'docs/qe/evidence/qe-17-04-cleanup-report.json',
      ],
    },
    {
      file: '.github/workflows/qe-api-integration.yml',
      evidencePaths: ['docs/qe/evidence/qe-002-api-integration-report.json'],
    },
    {
      file: '.github/workflows/qe-security-assessment.yml',
      evidencePaths: ['docs/security/evidence/qe-004-security-report.json'],
    },
  ];

  for (const wf of workflows) {
    const content = fs.readFileSync(path.join(repoRoot, wf.file), 'utf8');
    const checkoutIdx = content.indexOf('actions/checkout@');
    const prepareIdx = content.indexOf('id: prepare_evidence');
    const verifyShaIdx = content.indexOf('id: verify_sha');
    const npmCiIdx = content.indexOf('run: npm ci');
    const uploadIdx = content.indexOf('actions/upload-artifact@');

    assert.ok(checkoutIdx >= 0, `${wf.file}: missing actions/checkout`);
    assert.ok(prepareIdx > checkoutIdx, `${wf.file}: prepare_evidence must run after checkout`);
    assert.ok(verifyShaIdx > prepareIdx, `${wf.file}: prepare_evidence must run before verify_sha so SHA failure cannot upload stale evidence`);
    assert.ok(npmCiIdx > prepareIdx, `${wf.file}: prepare_evidence must run before npm ci`);
    assert.ok(uploadIdx > verifyShaIdx, `${wf.file}: missing actions/upload-artifact`);

    const prepareBlock = content.slice(prepareIdx, verifyShaIdx);
    for (const p of wf.evidencePaths) {
      assert.ok(prepareBlock.includes(`rm -f`) && prepareBlock.includes(p), `${wf.file}: prepare_evidence must rm -f ${p}`);
    }

    const uploadSection = content.slice(Math.max(0, uploadIdx - 200), uploadIdx);
    assert.match(
      uploadSection,
      /if:\s*always\(\)\s*&&\s*steps\.prepare_evidence\.outcome\s*==\s*'success'/,
      `${wf.file}: upload-artifact must be gated on steps.prepare_evidence.outcome == 'success'`,
    );
  }
});

test('CLI exits non-zero on invalid report and 0 on valid report', () => {
  withTempDir((dir) => {
    const env = { ...process.env, ...makeEnv() };
    const good = writeJson(dir, 'good.json', makeValidReport(env, { cleanup: makeValidQe002Cleanup() }));
    const resOk = spawnSync(process.execPath, [VALIDATOR_PATH, '--suite', 'qe-002', '--report', good], { env, encoding: 'utf8' });
    assert.equal(resOk.status, 0, resOk.stderr || resOk.stdout);

    const bad = writeJson(dir, 'bad.json', makeValidReport(env));
    const resFail = spawnSync(process.execPath, [VALIDATOR_PATH, '--suite', 'qe-002', '--report', bad], { env, encoding: 'utf8' });
    assert.equal(resFail.status, 1);
    assert.match(resFail.stderr, /CLEANUP_FAILED/);
  });
});
