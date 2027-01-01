import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHA40_RE = /^[0-9a-f]{40}$/;
export const DIGITS_RE = /^\d+$/;
export const CI_EVENTS = new Set(['pull_request', 'workflow_dispatch', 'push']);
export const ALLOWED_SUITES = new Set(['qe-001', 'qe-002', 'qe-004']);

function makeError(code, message) {
  const err = new Error(`[${code}] ${message}`);
  err.code = code;
  return err;
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function assertOwnKey(obj, key, code, label) {
  if (!Object.hasOwn(obj, key)) {
    throw makeError(code, `Missing required field: ${label}.${key}`);
  }
}

function assertOwnBoolean(obj, key, code, label, expectedValue = undefined) {
  assertOwnKey(obj, key, code, label);
  if (typeof obj[key] !== 'boolean') {
    throw makeError(code, `Field ${label}.${key} must be boolean (got ${typeof obj[key]})`);
  }
  if (expectedValue !== undefined && obj[key] !== expectedValue) {
    throw makeError(code, `Field ${label}.${key} must be ${expectedValue} (got ${obj[key]})`);
  }
}

function assertOwnOpenPortsEmpty(obj, code, label) {
  assertOwnKey(obj, 'openPorts', code, label);
  if (!Array.isArray(obj.openPorts)) {
    throw makeError(code, `Field ${label}.openPorts must be an array`);
  }
  if (obj.openPorts.length !== 0) {
    throw makeError(code, `Field ${label}.openPorts must be empty (got ${JSON.stringify(obj.openPorts)})`);
  }
}

/**
 * Builds { testedSha, provenance } for QE report writers from CI runner env vars.
 * In CI (CI=true), strictly fails closed if verify_sha outputs or GitHub provenance env vars are missing/malformed.
 */
export function buildProvenanceFromEnv(env = process.env) {
  const isCi = env.CI === 'true';
  const event = env.GITHUB_EVENT_NAME || (isCi ? '' : 'local');
  const ref = env.GITHUB_REF || (isCi ? '' : 'local');
  const githubEventSha = env.GITHUB_EVENT_SHA || '';
  const rawPrHead = env.PR_HEAD_SHA;
  const prHeadSha = rawPrHead === undefined || rawPrHead === '' ? null : rawPrHead;
  const expectedSha = env.EXPECTED_SHA || '';
  const testedSha = env.TESTED_SHA || '';
  const runId = env.GITHUB_RUN_ID || (isCi ? '' : '0');
  const runUrl = env.GITHUB_RUN_URL || (isCi ? '' : 'https://localhost/local-run');

  if (isCi) {
    if (!SHA40_RE.test(expectedSha)) {
      throw makeError('INVALID_PROVENANCE', `EXPECTED_SHA must be 40-char lowercase hex in CI (got '${expectedSha}')`);
    }
    if (!SHA40_RE.test(testedSha)) {
      throw makeError('INVALID_TESTED_SHA', `TESTED_SHA must be 40-char lowercase hex in CI (got '${testedSha}')`);
    }
    if (testedSha !== expectedSha) {
      throw makeError('SHA_MISMATCH', `TESTED_SHA (${testedSha}) != EXPECTED_SHA (${expectedSha})`);
    }
    if (!CI_EVENTS.has(event)) {
      throw makeError('INVALID_PROVENANCE', `Unsupported GITHUB_EVENT_NAME in CI: '${event}'`);
    }
    if (!ref || typeof ref !== 'string') {
      throw makeError('INVALID_PROVENANCE', `GITHUB_REF must be non-empty in CI`);
    }
    if (!SHA40_RE.test(githubEventSha)) {
      throw makeError('INVALID_PROVENANCE', `GITHUB_EVENT_SHA must be 40-char lowercase hex in CI (got '${githubEventSha}')`);
    }
    if (event === 'pull_request') {
      if (typeof prHeadSha !== 'string' || !SHA40_RE.test(prHeadSha)) {
        throw makeError('INVALID_PROVENANCE', `PR_HEAD_SHA must be 40-char lowercase hex on pull_request (got '${prHeadSha}')`);
      }
    } else if (prHeadSha !== null) {
      throw makeError('INVALID_PROVENANCE', `PR_HEAD_SHA must be empty/null outside pull_request (got '${prHeadSha}')`);
    }
    if (!DIGITS_RE.test(runId)) {
      throw makeError('INVALID_PROVENANCE', `GITHUB_RUN_ID must be numeric digits in CI (got '${runId}')`);
    }
    if (typeof runUrl !== 'string' || !runUrl.startsWith('https://')) {
      throw makeError('INVALID_PROVENANCE', `GITHUB_RUN_URL must start with https:// in CI (got '${runUrl}')`);
    }
  }

  return {
    testedSha: testedSha || null,
    provenance: {
      event,
      ref,
      githubEventSha: githubEventSha || null,
      prHeadSha,
      expectedSha: expectedSha || null,
      testedSha: testedSha || null,
      runId,
      runUrl,
    },
  };
}

function readJsonReport(reportPath, label) {
  if (!reportPath || !fs.existsSync(reportPath)) {
    throw makeError('MISSING_REPORT', `${label} not found: ${reportPath}`);
  }
  let raw;
  try {
    raw = fs.readFileSync(reportPath, 'utf8');
  } catch (err) {
    throw makeError('MISSING_REPORT', `Unable to read ${label} (${reportPath}): ${err.message}`);
  }
  if (!raw.trim()) {
    throw makeError('INVALID_JSON', `${label} is empty: ${reportPath}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw makeError('INVALID_JSON', `${label} is malformed JSON (${reportPath}): ${err.message}`);
  }
  if (!isPlainObject(parsed)) {
    throw makeError('INVALID_JSON', `${label} root must be a JSON object`);
  }
  return parsed;
}

function validateEnvelopeAndProvenance(doc, env, label) {
  const expectedSha = env.EXPECTED_SHA;
  const testedShaEnv = env.TESTED_SHA;
  const expectedEvent = env.EVENT_NAME ?? env.GITHUB_EVENT_NAME;
  const expectedRef = env.EVENT_REF ?? env.GITHUB_REF;
  const expectedEventSha = env.EVENT_SHA ?? env.GITHUB_EVENT_SHA;
  const rawPrHeadEnv = env.PR_HEAD_SHA;
  const expectedPrHeadSha = rawPrHeadEnv === undefined || rawPrHeadEnv === '' ? null : rawPrHeadEnv;
  const expectedRunId = env.GITHUB_RUN_ID;
  const expectedRunUrl = env.GITHUB_RUN_URL;

  if (typeof expectedSha !== 'string' || !SHA40_RE.test(expectedSha)) {
    throw makeError('INVALID_PROVENANCE', `${label}: env.EXPECTED_SHA must be 40-char lowercase hex (got '${expectedSha}')`);
  }
  if (typeof testedShaEnv !== 'string' || !SHA40_RE.test(testedShaEnv)) {
    throw makeError('INVALID_TESTED_SHA', `${label}: env.TESTED_SHA must be 40-char lowercase hex (got '${testedShaEnv}')`);
  }
  if (testedShaEnv !== expectedSha) {
    throw makeError('SHA_MISMATCH', `${label}: env.TESTED_SHA (${testedShaEnv}) != env.EXPECTED_SHA (${expectedSha})`);
  }

  // 1. Top-level testedSha
  assertOwnKey(doc, 'testedSha', 'INVALID_TESTED_SHA', label);
  if (typeof doc.testedSha !== 'string' || !SHA40_RE.test(doc.testedSha)) {
    throw makeError('INVALID_TESTED_SHA', `${label}: top-level testedSha must be 40-char lowercase hex (got ${JSON.stringify(doc.testedSha)})`);
  }
  if (doc.testedSha !== expectedSha || doc.testedSha !== testedShaEnv) {
    throw makeError('SHA_MISMATCH', `${label}: top-level testedSha (${doc.testedSha}) != expectedSha (${expectedSha})`);
  }

  // 2. Provenance object and all 8 required keys
  assertOwnKey(doc, 'provenance', 'INVALID_PROVENANCE', label);
  if (!isPlainObject(doc.provenance)) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance must be a JSON object`);
  }
  const p = doc.provenance;
  const requiredKeys = ['event', 'ref', 'githubEventSha', 'prHeadSha', 'expectedSha', 'testedSha', 'runId', 'runUrl'];
  for (const key of requiredKeys) {
    assertOwnKey(p, key, 'INVALID_PROVENANCE', `${label}.provenance`);
  }

  if (typeof p.event !== 'string' || !CI_EVENTS.has(p.event)) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.event invalid (${JSON.stringify(p.event)})`);
  }
  if (typeof expectedEvent !== 'string' || !CI_EVENTS.has(expectedEvent)) {
    throw makeError('INVALID_PROVENANCE', `${label}: env EVENT_NAME invalid (${JSON.stringify(expectedEvent)})`);
  }
  if (p.event !== expectedEvent) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.event (${p.event}) != env EVENT_NAME (${expectedEvent})`);
  }

  if (typeof p.ref !== 'string' || p.ref.trim() === '') {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.ref must be a non-empty string`);
  }
  if (p.ref !== expectedRef) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.ref (${p.ref}) != env EVENT_REF (${expectedRef})`);
  }

  if (typeof p.githubEventSha !== 'string' || !SHA40_RE.test(p.githubEventSha)) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.githubEventSha must be 40-char lowercase hex`);
  }
  if (p.githubEventSha !== expectedEventSha) {
    throw makeError('SHA_MISMATCH', `${label}: provenance.githubEventSha (${p.githubEventSha}) != env EVENT_SHA (${expectedEventSha})`);
  }

  if (p.event === 'pull_request') {
    if (typeof p.prHeadSha !== 'string' || !SHA40_RE.test(p.prHeadSha)) {
      throw makeError('INVALID_PROVENANCE', `${label}: provenance.prHeadSha must be 40-char lowercase hex on pull_request`);
    }
    if (p.prHeadSha !== expectedPrHeadSha) {
      throw makeError('SHA_MISMATCH', `${label}: provenance.prHeadSha (${p.prHeadSha}) != env PR_HEAD_SHA (${expectedPrHeadSha})`);
    }
  } else if (p.prHeadSha !== null) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.prHeadSha must be strictly null outside pull_request (got ${JSON.stringify(p.prHeadSha)})`);
  }

  if (typeof p.expectedSha !== 'string' || !SHA40_RE.test(p.expectedSha)) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.expectedSha must be 40-char lowercase hex`);
  }
  if (p.expectedSha !== expectedSha) {
    throw makeError('SHA_MISMATCH', `${label}: provenance.expectedSha (${p.expectedSha}) != env.EXPECTED_SHA (${expectedSha})`);
  }

  if (typeof p.testedSha !== 'string' || !SHA40_RE.test(p.testedSha)) {
    throw makeError('INVALID_TESTED_SHA', `${label}: provenance.testedSha must be 40-char lowercase hex`);
  }
  if (p.testedSha !== doc.testedSha || p.testedSha !== expectedSha || p.testedSha !== p.expectedSha) {
    throw makeError('SHA_MISMATCH', `${label}: provenance.testedSha (${p.testedSha}) does not match top-level/expected SHA (${expectedSha})`);
  }

  if (typeof p.runId !== 'string' || !DIGITS_RE.test(p.runId)) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.runId must be a digit string (got ${JSON.stringify(p.runId)})`);
  }
  if (p.runId !== expectedRunId) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.runId (${p.runId}) != env.GITHUB_RUN_ID (${expectedRunId})`);
  }

  if (typeof p.runUrl !== 'string' || !p.runUrl.startsWith('https://')) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.runUrl must be an https:// URL (got ${JSON.stringify(p.runUrl)})`);
  }
  if (p.runUrl !== expectedRunUrl) {
    throw makeError('INVALID_PROVENANCE', `${label}: provenance.runUrl (${p.runUrl}) != env.GITHUB_RUN_URL (${expectedRunUrl})`);
  }

  // 3. Summary
  assertOwnKey(doc, 'summary', 'SUMMARY_FAILED', label);
  if (!isPlainObject(doc.summary)) {
    throw makeError('SUMMARY_FAILED', `${label}: summary must be a JSON object`);
  }
  const s = doc.summary;
  for (const key of ['total', 'passed', 'failed']) {
    assertOwnKey(s, key, 'SUMMARY_FAILED', `${label}.summary`);
    if (typeof s[key] !== 'number' || !Number.isInteger(s[key]) || s[key] < 0) {
      throw makeError('SUMMARY_FAILED', `${label}: summary.${key} must be a non-negative integer (got ${JSON.stringify(s[key])})`);
    }
  }
  if (s.total <= 0) {
    throw makeError('SUMMARY_FAILED', `${label}: summary.total must be > 0 (got ${s.total})`);
  }
  if (s.failed !== 0) {
    throw makeError('SUMMARY_FAILED', `${label}: summary.failed must be 0 (got ${s.failed})`);
  }
  if (s.passed !== s.total) {
    throw makeError('SUMMARY_FAILED', `${label}: summary.passed (${s.passed}) must equal summary.total (${s.total})`);
  }
}

function validateQe001Cleanup(cleanupDoc, label) {
  assertOwnKey(cleanupDoc, 'scenarios', 'CLEANUP_FAILED', label);
  if (!Array.isArray(cleanupDoc.scenarios)) {
    throw makeError('CLEANUP_FAILED', `${label}: scenarios must be an array`);
  }
  const cln01 = cleanupDoc.scenarios.find((s) => isPlainObject(s) && s.id === 'CLN-01');
  if (!cln01) {
    throw makeError('CLEANUP_FAILED', `${label}: missing CLN-01 scenario`);
  }
  assertOwnKey(cln01, 'id', 'CLEANUP_FAILED', `${label}.CLN-01`);
  if (cln01.id !== 'CLN-01') {
    throw makeError('CLEANUP_FAILED', `${label}.CLN-01.id must be strictly 'CLN-01'`);
  }
  assertOwnBoolean(cln01, 'pass', 'CLEANUP_FAILED', `${label}.CLN-01`, true);
  assertOwnBoolean(cln01, 'portsClosedAfterCleanup', 'CLEANUP_FAILED', `${label}.CLN-01`, true);
  assertOwnOpenPortsEmpty(cln01, 'CLEANUP_FAILED', `${label}.CLN-01`);
}

function validateEmulatorCleanupObject(doc, label, { requireSignalSent }) {
  assertOwnKey(doc, 'cleanup', 'CLEANUP_FAILED', label);
  if (!isPlainObject(doc.cleanup)) {
    throw makeError('CLEANUP_FAILED', `${label}: cleanup must be a JSON object`);
  }
  const c = doc.cleanup;
  assertOwnKey(c, 'pgid', 'CLEANUP_FAILED', `${label}.cleanup`);
  if (typeof c.pgid !== 'number' || !Number.isInteger(c.pgid) || c.pgid <= 0) {
    throw makeError('CLEANUP_FAILED', `${label}.cleanup.pgid must be a positive integer (got ${JSON.stringify(c.pgid)})`);
  }
  assertOwnBoolean(c, 'directChildAlreadyExited', 'CLEANUP_FAILED', `${label}.cleanup`);
  assertOwnBoolean(c, 'groupAliveAfterCleanup', 'CLEANUP_FAILED', `${label}.cleanup`, false);
  assertOwnBoolean(c, 'escalatedToSigkill', 'CLEANUP_FAILED', `${label}.cleanup`);
  if (requireSignalSent) {
    assertOwnBoolean(c, 'signalSent', 'CLEANUP_FAILED', `${label}.cleanup`);
  }
  assertOwnBoolean(c, 'portsClosed', 'CLEANUP_FAILED', `${label}.cleanup`, true);
  assertOwnOpenPortsEmpty(c, 'CLEANUP_FAILED', `${label}.cleanup`);
}

function validateTaskId(doc, expectedTaskId, label) {
  assertOwnKey(doc, 'taskId', 'INVALID_TASK_ID', label);
  if (typeof doc.taskId !== 'string' || doc.taskId !== expectedTaskId) {
    throw makeError('INVALID_TASK_ID', `${label}: taskId must be '${expectedTaskId}' (got ${JSON.stringify(doc.taskId)})`);
  }
}

function validateOutcomeCollection(doc, fieldName, mode, label) {
  assertOwnKey(doc, fieldName, 'INVALID_OUTCOMES', label);
  const items = doc[fieldName];
  if (!Array.isArray(items) || items.length === 0) {
    throw makeError('INVALID_OUTCOMES', `${label}: ${fieldName} must be a non-empty array`);
  }
  let passedCount = 0;
  let failedCount = 0;
  for (let i = 0; i < items.length; i += 1) {
    const entry = items[i];
    if (!isPlainObject(entry)) {
      throw makeError('INVALID_OUTCOMES', `${label}: ${fieldName}[${i}] must be a JSON object`);
    }
    if (mode === 'pass-bool') {
      if (!Object.hasOwn(entry, 'pass') || typeof entry.pass !== 'boolean') {
        throw makeError('INVALID_OUTCOMES', `${label}: ${fieldName}[${i}].pass must be boolean`);
      }
      if (entry.pass === true) {
        passedCount += 1;
      } else {
        failedCount += 1;
      }
    } else if (mode === 'status-pass') {
      if (!Object.hasOwn(entry, 'status') || typeof entry.status !== 'string') {
        throw makeError('INVALID_OUTCOMES', `${label}: ${fieldName}[${i}].status must be string`);
      }
      if (entry.status === 'PASS') {
        passedCount += 1;
      } else {
        failedCount += 1;
      }
    }
  }
  if (failedCount > 0) {
    throw makeError('INVALID_OUTCOMES', `${label}: ${fieldName} contains ${failedCount} non-passing entr${failedCount === 1 ? 'y' : 'ies'}`);
  }
  if (items.length !== doc.summary.total || passedCount !== doc.summary.passed || failedCount !== doc.summary.failed) {
    throw makeError(
      'INVALID_OUTCOMES',
      `${label}: ${fieldName} counts (total=${items.length}, passed=${passedCount}, failed=${failedCount}) do not match summary (total=${doc.summary.total}, passed=${doc.summary.passed}, failed=${doc.summary.failed})`,
    );
  }
}

export function validateEvidenceReport({ suite, reportPath, cleanupReportPath = null, env = process.env }) {
  if (!ALLOWED_SUITES.has(suite)) {
    throw makeError('INVALID_ARGS', `Unsupported --suite '${suite}' (expected qe-001, qe-002, or qe-004)`);
  }

  const reportDoc = readJsonReport(reportPath, `${suite} report`);
  validateEnvelopeAndProvenance(reportDoc, env, `${suite} report`);

  if (suite === 'qe-001') {
    if (!cleanupReportPath) {
      throw makeError('INVALID_ARGS', `qe-001 requires --cleanup-report`);
    }
    validateTaskId(reportDoc, 'QE-001', 'qe-001 report');
    validateOutcomeCollection(reportDoc, 'results', 'pass-bool', 'qe-001 report');

    const cleanupDoc = readJsonReport(cleanupReportPath, 'qe-001 cleanup report');
    validateEnvelopeAndProvenance(cleanupDoc, env, 'qe-001 cleanup report');
    validateTaskId(cleanupDoc, 'QE-17-04', 'qe-001 cleanup report');
    validateOutcomeCollection(cleanupDoc, 'scenarios', 'pass-bool', 'qe-001 cleanup report');
    validateQe001Cleanup(cleanupDoc, 'qe-001 cleanup report');
  } else if (suite === 'qe-002') {
    validateTaskId(reportDoc, 'QE-002', 'qe-002 report');
    validateOutcomeCollection(reportDoc, 'results', 'pass-bool', 'qe-002 report');
    validateEmulatorCleanupObject(reportDoc, 'qe-002 report', { requireSignalSent: true });
  } else if (suite === 'qe-004') {
    validateTaskId(reportDoc, 'QE-004', 'qe-004 report');
    validateOutcomeCollection(reportDoc, 'testCases', 'status-pass', 'qe-004 report');
    validateEmulatorCleanupObject(reportDoc, 'qe-004 report', { requireSignalSent: false });
  }

  return { ok: true, suite, testedSha: reportDoc.testedSha };
}

function parseCliArgs(argv) {
  const out = { suite: null, reportPath: null, cleanupReportPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--suite') {
      out.suite = argv[++i] ?? null;
    } else if (arg === '--report') {
      out.reportPath = argv[++i] ?? null;
    } else if (arg === '--cleanup-report') {
      out.cleanupReportPath = argv[++i] ?? null;
    } else {
      throw makeError('INVALID_ARGS', `Unknown CLI argument: ${arg}`);
    }
  }
  return out;
}

const isDirectRun = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  try {
    const args = parseCliArgs(process.argv.slice(2));
    const res = validateEvidenceReport({
      suite: args.suite,
      reportPath: args.reportPath,
      cleanupReportPath: args.cleanupReportPath,
      env: process.env,
    });
    console.log(`[QE-EVIDENCE-VALIDATOR] PASS suite=${res.suite} testedSha=${res.testedSha}`);
  } catch (err) {
    const code = err?.code || 'VALIDATION_ERROR';
    console.error(`[QE-EVIDENCE-VALIDATOR] FAIL ${code}: ${err.message}`);
    process.exit(1);
  }
}
