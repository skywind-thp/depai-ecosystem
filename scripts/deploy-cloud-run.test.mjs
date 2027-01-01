import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const WORKFLOW_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '.github',
  'workflows',
  'deploy-cloud-run.yml',
);

const workflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');

function extractTrafficPythonSnippet() {
  const match = workflow.match(/ROLLBACK_SPEC="\$\(printf '%s' "\$\{SVC_JSON\}" \| python3 -c '([\s\S]*?)'\)"/);
  assert.ok(match, 'Could not extract ROLLBACK_SPEC python3 snippet from deploy-cloud-run.yml');
  const lines = match[1].replace(/^\n/, '').split('\n');
  const minIndent = Math.min(
    ...lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^\s*/)[0].length),
  );
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

function extractHealthCheckPythonSnippet(stepId) {
  const stepIdx = workflow.indexOf(`id: ${stepId}`);
  assert.ok(stepIdx > 0, `Could not find step id: ${stepId}`);
  const slice = workflow.slice(stepIdx);
  const match = slice.match(/CHECK_RES="\$\(python3 -c '([\s\S]*?)' "\$\{CODE\}"/);
  assert.ok(match, `Could not extract health-check python3 snippet for ${stepId}`);
  const lines = match[1].replace(/^\n/, '').split('\n');
  const minIndent = Math.min(
    ...lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^\s*/)[0].length),
  );
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

function extractRollbackShellScript() {
  const match = workflow.match(/id: rollback[\s\S]*?run: \|\n([\s\S]*?)\n\s+- name: Write deployment summary/);
  assert.ok(match, 'Could not extract rollback run script from deploy-cloud-run.yml');
  const lines = match[1].split('\n');
  const minIndent = Math.min(
    ...lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^\s*/)[0].length),
  );
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

function extractSummaryShellScript() {
  const match = workflow.match(/- name: Write deployment summary[\s\S]*?run: \|\n([\s\S]*)$/);
  assert.ok(match, 'Could not extract summary run script from deploy-cloud-run.yml');
  const lines = match[1].split('\n');
  const minIndent = Math.min(
    ...lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^\s*/)[0].length),
  );
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

function runTrafficParser(stdinText) {
  const pyCode = extractTrafficPythonSnippet();
  return spawnSync('python3', ['-c', pyCode], { input: stdinText, encoding: 'utf8' });
}

function runHealthChecker(stepId, httpCode, bodyText) {
  const pyCode = extractHealthCheckPythonSnippet(stepId);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'health-check-test-'));
  const filePath = path.join(dir, 'health.json');
  try {
    fs.writeFileSync(filePath, bodyText, 'utf8');
    return spawnSync('python3', ['-c', pyCode, httpCode, filePath], { encoding: 'utf8' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('deploy-cloud-run.yml locks trigger, target, permissions, and pinned 40-char Action SHAs', () => {
  assert.match(workflow, /on:\s*\n\s*workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s*(push|pull_request):/m);

  assert.match(workflow, /GCP_PROJECT_ID:\s*poetic-abacus-499707-m2/);
  assert.match(workflow, /CLOUD_RUN_REGION:\s*asia-southeast1/);
  assert.match(workflow, /CLOUD_RUN_SERVICE:\s*depai/);

  assert.match(workflow, /contents:\s*read/);
  assert.match(workflow, /id-token:\s*write/);
  assert.match(workflow, /cancel-in-progress:\s*false/);

  const usesMatches = [...workflow.matchAll(/uses:\s*([^\s#]+)/g)].map((m) => m[1]);
  assert.equal(usesMatches.length, 3, 'Expected exactly 3 actions');
  for (const ref of usesMatches) {
    assert.match(ref, /@[0-9a-f]{40}$/, `Action must be pinned to 40-char SHA: ${ref}`);
  }
});

test('deploy-cloud-run.yml deploys with --no-traffic before smoke test and rolls back on failure', () => {
  assert.match(workflow, /--no-traffic/);
  assert.match(workflow, /--tag="\$\{CANARY_TAG\}"/);
  assert.match(workflow, /canary_smoke/);
  assert.match(workflow, /live_smoke/);
  assert.match(workflow, /if:\s*failure\(\)\s*&&\s*steps\.prev_traffic\.outputs\.has_previous\s*==\s*'true'/);
  assert.match(workflow, /gcloud run services update-traffic "\$\{CLOUD_RUN_SERVICE\}"/);
  assert.match(workflow, /--project="\$\{GCP_PROJECT_ID\}"/);
  assert.match(workflow, /--region="\$\{CLOUD_RUN_REGION\}"/);
  assert.match(workflow, /--to-revisions="\$\{ROLLBACK_SPEC\}"/);

  const deployIdx = workflow.indexOf('id: deploy');
  const canaryIdx = workflow.indexOf('id: canary_smoke');
  const promoteIdx = workflow.indexOf('id: promote');
  const liveIdx = workflow.indexOf('id: live_smoke');
  const rollbackIdx = workflow.indexOf('id: rollback');
  assert.ok(deployIdx > 0 && deployIdx < canaryIdx && canaryIdx < promoteIdx && promoteIdx < liveIdx && liveIdx < rollbackIdx);
});

test('OBS-01/OBS-02 & R2-C01: exact workflow Python traffic parser normalizes, sorts, and validates', () => {
  const single = runTrafficParser(
    JSON.stringify({ status: { traffic: [{ revisionName: 'depai-00001', percent: 100 }] } }),
  );
  assert.equal(single.status, 0, single.stderr);
  assert.equal(single.stdout.trim(), 'depai-00001=100');

  // Unsorted input must produce sorted deterministic output (R2-C01)
  const splitUnsorted = runTrafficParser(
    JSON.stringify({
      status: {
        traffic: [
          { revisionName: 'depai-00002', percent: 20 },
          { revisionName: 'depai-00003', percent: 0, tag: 'canary-abc123' },
          { revisionName: 'depai-00001', percent: 80 },
        ],
      },
    }),
  );
  assert.equal(splitUnsorted.status, 0, splitUnsorted.stderr);
  assert.equal(splitUnsorted.stdout.trim(), 'depai-00001=80,depai-00002=20');

  const empty = runTrafficParser(JSON.stringify({ status: { traffic: [] } }));
  assert.equal(empty.status, 0, empty.stderr);
  assert.equal(empty.stdout.trim(), '');

  const malformed = runTrafficParser('{not valid json');
  assert.notEqual(malformed.status, 0);

  const badPercent = runTrafficParser(
    JSON.stringify({ status: { traffic: [{ revisionName: 'depai-00001', percent: 'abc' }] } }),
  );
  assert.notEqual(badPercent.status, 0);
});

test('OBS-03: rollback script calls scoped gcloud update-traffic, verifies restored traffic, and handles failure', () => {
  const rollbackScript = extractRollbackShellScript();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-rb-test-'));
  const binDir = path.join(dir, 'bin');
  fs.mkdirSync(binDir);
  const gcloudPath = path.join(binDir, 'gcloud');
  const argsLog = path.join(dir, 'gcloud-args.log');
  const summaryPath = path.join(dir, 'summary.md');

  const mockGcloud = `#!/usr/bin/env bash
set -e
echo "$*" >> "${argsLog}"
if [ "$1 $2 $3" = "run services update-traffic" ]; then
  if [ "\${MOCK_UPDATE_EXIT:-0}" != "0" ]; then
    exit "\${MOCK_UPDATE_EXIT}"
  fi
  exit 0
fi
if [ "$1 $2 $3" = "run services describe" ]; then
  echo "\${MOCK_DESCRIBE_JSON}"
  exit 0
fi
exit 2
`;
  fs.writeFileSync(gcloudPath, mockGcloud, { mode: 0o755 });

  const baseEnv = {
    ...process.env,
    PATH: `${binDir}${path.delimiter}${process.env.PATH || ''}`,
    GCP_PROJECT_ID: 'poetic-abacus-499707-m2',
    CLOUD_RUN_REGION: 'asia-southeast1',
    CLOUD_RUN_SERVICE: 'depai',
    ROLLBACK_SPEC: 'depai-00001=80,depai-00002=20',
    CANARY_TAG: 'canary-deadbeef1234',
    GITHUB_STEP_SUMMARY: summaryPath,
  };

  try {
    // 1. Rollback succeeds even when describe returns unsorted traffic entries (R2-C01)
    fs.writeFileSync(argsLog, '');
    fs.writeFileSync(summaryPath, '');
    const okRes = spawnSync('bash', ['-c', rollbackScript], {
      env: {
        ...baseEnv,
        TRAFFIC_ATTEMPTED: 'true',
        MOCK_UPDATE_EXIT: '0',
        MOCK_DESCRIBE_JSON: JSON.stringify({
          status: {
            traffic: [
              { revisionName: 'depai-00002', percent: 20 },
              { revisionName: 'depai-00001', percent: 80 },
            ],
          },
        }),
      },
      encoding: 'utf8',
    });
    assert.equal(okRes.status, 0, okRes.stderr || okRes.stdout);
    const okArgs = fs.readFileSync(argsLog, 'utf8');
    assert.match(okArgs, /run services update-traffic depai --project=poetic-abacus-499707-m2 --region=asia-southeast1 --to-revisions=depai-00001=80,depai-00002=20 --quiet/);
    const okSummary = fs.readFileSync(summaryPath, 'utf8');
    assert.match(okSummary, /Observed Post-Rollback Traffic:.*depai-00001=80,depai-00002=20/);
    assert.match(okSummary, /Rollback Exit Code:.*`0`/);

    // 2. Rollback fails when gcloud update-traffic exits non-zero
    fs.writeFileSync(argsLog, '');
    fs.writeFileSync(summaryPath, '');
    const failRes = spawnSync('bash', ['-c', rollbackScript], {
      env: {
        ...baseEnv,
        TRAFFIC_ATTEMPTED: 'true',
        MOCK_UPDATE_EXIT: '1',
      },
      encoding: 'utf8',
    });
    assert.equal(failRes.status, 1);
    assert.match(fs.readFileSync(summaryPath, 'utf8'), /Rollback Exit Code:.*`1`/);

    // 3. Rollback detects post-rollback traffic mismatch and fails closed
    fs.writeFileSync(argsLog, '');
    fs.writeFileSync(summaryPath, '');
    const mismatchRes = spawnSync('bash', ['-c', rollbackScript], {
      env: {
        ...baseEnv,
        TRAFFIC_ATTEMPTED: 'true',
        MOCK_UPDATE_EXIT: '0',
        MOCK_DESCRIBE_JSON: JSON.stringify({
          status: { traffic: [{ revisionName: 'depai-bad', percent: 100 }] },
        }),
      },
      encoding: 'utf8',
    });
    assert.equal(mismatchRes.status, 1);
    assert.match(fs.readFileSync(summaryPath, 'utf8'), /Rollback Exit Code:.*`1`/);

    // 4. Pre-promotion / CANARY_ONLY failure does NOT invoke gcloud update-traffic
    fs.writeFileSync(argsLog, '');
    fs.writeFileSync(summaryPath, '');
    const preRes = spawnSync('bash', ['-c', rollbackScript], {
      env: {
        ...baseEnv,
        TRAFFIC_ATTEMPTED: '',
      },
      encoding: 'utf8',
    });
    assert.equal(preRes.status, 0, preRes.stderr || preRes.stdout);
    assert.equal(fs.readFileSync(argsLog, 'utf8').trim(), '');
    assert.match(fs.readFileSync(summaryPath, 'utf8'), /Live Traffic Shifted:.*`false`/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('P7-09: workflow aligns GCP_PROJECT_ID with WIF/Deployment SA project and removes old project ID', () => {
  const TARGET_PROJECT = 'poetic-abacus-499707-m2';
  assert.doesNotMatch(workflow, /upbeat-antonym-t3zd3/);
  assert.match(workflow, new RegExp(`GCP_PROJECT_ID:\\s*${TARGET_PROJECT}`));
  assert.match(
    workflow,
    new RegExp(`"\\$\\{GCP_PROJECT_ID\\}" != "${TARGET_PROJECT}"`),
  );
  assert.match(
    workflow,
    new RegExp(`scoped to depai / asia-southeast1 / ${TARGET_PROJECT}`),
  );
});

test('P7-10 C-01: deploy-cloud-run.yml uses distinct Build SA and Runtime SA flags', () => {
  const buildMatch = workflow.match(/--build-service-account="([^"]+)"/);
  const runtimeMatch = workflow.match(/--service-account="([^"]+)"/);
  assert.ok(buildMatch, 'Missing --build-service-account flag');
  assert.ok(runtimeMatch, 'Missing --service-account flag');

  const buildSa = buildMatch[1];
  const runtimeSa = runtimeMatch[1];
  const deploySa = 'github-depai-deploy@poetic-abacus-499707-m2.iam.gserviceaccount.com';

  assert.equal(buildSa, 'projects/poetic-abacus-499707-m2/serviceAccounts/depai-cloud-build@poetic-abacus-499707-m2.iam.gserviceaccount.com');
  assert.match(buildSa, /^projects\/poetic-abacus-499707-m2\/serviceAccounts\/[^\/]+\.iam\.gserviceaccount\.com$/);
  assert.equal(runtimeSa, 'depai-cloud-run-runtime@poetic-abacus-499707-m2.iam.gserviceaccount.com');
  const buildSaEmail = buildSa.split('/').pop();
  assert.notEqual(buildSaEmail, runtimeSa);
  assert.notEqual(buildSaEmail, deploySa);
  assert.notEqual(runtimeSa, deploySa);
});

test('H-06: header IAM comment reflects B-06 two-role least-privilege model instead of roles/run.developer', () => {
  assert.match(workflow, /depaiCloudRunServiceEditor/);
  assert.match(workflow, /depaiCloudRunLocationOps/);
  assert.doesNotMatch(workflow, /roles\/run\.developer/);
});

test('H-02/H-03/H-04 & R2-C02: promote_traffic defaults false, canary isolation & 60s readiness deadline enforced', () => {
  assert.match(workflow, /promote_traffic:[\s\S]*?type:\s*boolean[\s\S]*?default:\s*false/);
  assert.match(workflow, /id:\s*promote\s*\n\s*if:\s*inputs\.promote_traffic\s*==\s*true/);
  assert.match(workflow, /id:\s*live_smoke\s*\n\s*if:\s*inputs\.promote_traffic\s*==\s*true/);

  // Canary URL isolation & full traffic equality against ROLLBACK_SPEC
  assert.match(workflow, /\[\[ "\$\{CANARY_URL\}" != https:\/\/\* \]\]/);
  assert.match(workflow, /\[ "\$\{CANARY_URL\}" = "\$\{SERVICE_URL\}" \]/);
  assert.match(workflow, /\[ "\$\{CANDIDATE_PCT\}" != "0" \] \|\| \[ "\$\{POST_CANARY_SPEC\}" != "\$\{ROLLBACK_SPEC\}" \]/);

  // 60s total wall-clock readiness deadline handling True / False / Unknown / Missing + timeout
  assert.match(workflow, /READINESS_TIMEOUT_SECS="\$\{READINESS_TIMEOUT_SECS:-60\}"/);
  assert.match(workflow, /DEADLINE=\$\(\( \$\(date \+%s\) \+ READINESS_TIMEOUT_SECS \)\)/);
  assert.match(workflow, /timeout "\$\{REMAINING\}" gcloud run revisions describe "\$\{NEW_REV\}"/);
  assert.match(workflow, /if \[ "\$\{NOW_AFTER\}" -ge "\$\{DEADLINE\}" \]/);
  assert.match(workflow, /if \[ "\$\{READY_STATE\}" = "True" \]/);
  assert.match(workflow, /if \[ "\$\{READY_STATE\}" = "False" \]/);

  // Post-promotion normalized traffic equality check
  assert.match(workflow, /EXPECTED_SPEC="\$\{NEW_REV\}=100"/);
  assert.match(workflow, /\[ "\$\{POST_PROMOTE_SPEC\}" != "\$\{EXPECTED_SPEC\}" \]/);
});

test('H-03/R2-C02: executable readiness polling enforces deadline, timeout, and rejects late Ready=True', () => {
  const match = workflow.match(/(# R2-C02: Total 60s wall-clock deadline[\s\S]*?done)\n\n\s+echo "revision=/);
  assert.ok(match, 'Could not extract readiness polling block from deploy-cloud-run.yml');
  const lines = match[1].split('\n');
  const minIndent = Math.min(
    ...lines.filter((l) => l.trim().length > 0).map((l) => l.match(/^\s*/)[0].length),
  );
  const pollScript = `set -euo pipefail\n${lines.map((l) => l.slice(minIndent)).join('\n')}`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-poll-test-'));
  const binDir = path.join(dir, 'bin');
  fs.mkdirSync(binDir);
  const gcloudPath = path.join(binDir, 'gcloud');
  const countFile = path.join(dir, 'count.txt');

  const mockGcloud = `#!/usr/bin/env bash
COUNT=0
if [ -f "${countFile}" ]; then COUNT=$(cat "${countFile}"); fi
COUNT=$(( COUNT + 1 ))
echo "$COUNT" > "${countFile}"
if [ -n "\${MOCK_SLEEP:-}" ]; then sleep "\${MOCK_SLEEP}"; fi
echo "\${MOCK_REV_JSON}"
exit 0
`;
  fs.writeFileSync(gcloudPath, mockGcloud, { mode: 0o755 });

  const baseEnv = {
    ...process.env,
    PATH: `${binDir}${path.delimiter}${process.env.PATH || ''}`,
    GCP_PROJECT_ID: 'poetic-abacus-499707-m2',
    CLOUD_RUN_REGION: 'asia-southeast1',
    NEW_REV: 'depai-00002-abc',
  };

  try {
    // 1. Ready=True before deadline -> PASS
    fs.writeFileSync(countFile, '0');
    const passRes = spawnSync('bash', ['-c', pollScript], {
      env: {
        ...baseEnv,
        READINESS_TIMEOUT_SECS: '5',
        MOCK_REV_JSON: JSON.stringify({ status: { conditions: [{ type: 'Ready', status: 'True' }] } }),
      },
      encoding: 'utf8',
    });
    assert.equal(passRes.status, 0, passRes.stderr || passRes.stdout);
    assert.equal(fs.readFileSync(countFile, 'utf8').trim(), '1');

    // 2. Ready=False -> FAIL immediately (1 poll only)
    fs.writeFileSync(countFile, '0');
    const falseRes = spawnSync('bash', ['-c', pollScript], {
      env: {
        ...baseEnv,
        READINESS_TIMEOUT_SECS: '10',
        MOCK_REV_JSON: JSON.stringify({ status: { conditions: [{ type: 'Ready', status: 'False' }] } }),
      },
      encoding: 'utf8',
    });
    assert.equal(falseRes.status, 1);
    assert.equal(fs.readFileSync(countFile, 'utf8').trim(), '1');

    // 3. Unknown/missing until deadline -> FAIL
    fs.writeFileSync(countFile, '0');
    const unknownRes = spawnSync('bash', ['-c', pollScript], {
      env: {
        ...baseEnv,
        READINESS_TIMEOUT_SECS: '1',
        MOCK_REV_JSON: JSON.stringify({ status: { conditions: [{ type: 'Ready', status: 'Unknown' }] } }),
      },
      encoding: 'utf8',
    });
    assert.equal(unknownRes.status, 1);

    // 4. gcloud hangs past remaining deadline -> terminated by timeout & FAIL
    fs.writeFileSync(countFile, '0');
    const startedAt = Date.now();
    const hangRes = spawnSync('bash', ['-c', pollScript], {
      env: {
        ...baseEnv,
        READINESS_TIMEOUT_SECS: '1',
        MOCK_SLEEP: '10',
        MOCK_REV_JSON: JSON.stringify({ status: { conditions: [{ type: 'Ready', status: 'True' }] } }),
      },
      encoding: 'utf8',
    });
    const elapsedMs = Date.now() - startedAt;
    assert.equal(hangRes.status, 1);
    assert.ok(elapsedMs < 6000, `Expected timeout termination well under 10s, took ${elapsedMs}ms`);

    // 5. Ready=True returned after deadline expires (deterministic mock date + timeout) -> FAIL via NOW_AFTER >= DEADLINE branch
    const detBinDir = path.join(dir, 'det-bin');
    fs.mkdirSync(detBinDir);
    const dateCountFile = path.join(dir, 'date-count.txt');
    fs.writeFileSync(dateCountFile, '0');
    const mockDate = `#!/usr/bin/env bash
C=$(cat "${dateCountFile}")
C=$(( C + 1 ))
echo "$C" > "${dateCountFile}"
if [ "$C" -le 2 ]; then
  echo 1000
else
  echo 1005
fi
`;
    const mockTimeout = `#!/usr/bin/env bash
shift
exec "$@"
`;
    fs.writeFileSync(path.join(detBinDir, 'date'), mockDate, { mode: 0o755 });
    fs.writeFileSync(path.join(detBinDir, 'timeout'), mockTimeout, { mode: 0o755 });
    fs.writeFileSync(countFile, '0');
    const lateRes = spawnSync('bash', ['-c', pollScript], {
      env: {
        ...baseEnv,
        PATH: `${detBinDir}${path.delimiter}${baseEnv.PATH}`,
        READINESS_TIMEOUT_SECS: '2',
        MOCK_SLEEP: '',
        MOCK_REV_JSON: JSON.stringify({ status: { conditions: [{ type: 'Ready', status: 'True' }] } }),
      },
      encoding: 'utf8',
    });
    assert.equal(lateRes.status, 1, 'Expected late Ready=True to be rejected');
    assert.match(
      `${lateRes.stdout}\n${lateRes.stderr}`,
      /exceeded 2s deadline \(state ignored after deadline\)/,
      'Must fail specifically via NOW_AFTER >= DEADLINE branch (not timeout exit 124)',
    );
    assert.equal(fs.readFileSync(countFile, 'utf8').trim(), '1');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-C03: canary_smoke and live_smoke require HTTP 200 AND JSON status=="ok" with redacted logs', () => {
  for (const stepId of ['canary_smoke', 'live_smoke']) {
    const pass = runHealthChecker(stepId, '200', JSON.stringify({ status: 'ok', service: 'depai-ecosystem' }));
    assert.equal(pass.status, 0, pass.stderr);
    assert.equal(pass.stdout.trim(), 'PASS:ok');

    const degraded = runHealthChecker(stepId, '200', JSON.stringify({ status: 'degraded' }));
    assert.notEqual(degraded.status, 0);
    assert.equal(degraded.stdout.trim(), 'FAIL:status_not_ok');

    const missingStatus = runHealthChecker(stepId, '200', JSON.stringify({ service: 'depai-ecosystem' }));
    assert.notEqual(missingStatus.status, 0);
    assert.equal(missingStatus.stdout.trim(), 'FAIL:status_not_ok');

    const notObject = runHealthChecker(stepId, '200', JSON.stringify(['ok']));
    assert.notEqual(notObject.status, 0);
    assert.equal(notObject.stdout.trim(), 'FAIL:not_object');

    const badJson = runHealthChecker(stepId, '200', '{not json');
    assert.notEqual(badJson.status, 0);
    assert.equal(badJson.stdout.trim(), 'FAIL:invalid_json');

    const badHttp = runHealthChecker(stepId, '503', JSON.stringify({ status: 'ok' }));
    assert.notEqual(badHttp.status, 0);
    assert.equal(badHttp.stdout.trim(), 'FAIL:http_503');
  }
  assert.doesNotMatch(workflow, /cat \/tmp\/(canary|live)-health\.json/);
});

test('H-01/H-05: deployment summary separates CANARY_ONLY from PROMOTED without claiming 100% traffic', () => {
  const summaryScript = extractSummaryShellScript();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-summary-test-'));
  const summaryPath = path.join(dir, 'summary.md');

  const baseEnv = {
    ...process.env,
    GCP_PROJECT_ID: 'poetic-abacus-499707-m2',
    CLOUD_RUN_REGION: 'asia-southeast1',
    CLOUD_RUN_SERVICE: 'depai',
    DEPLOY_SHA: '87e3647166de861e454285c38691dc5ee841cf6c',
    NEW_REV: 'depai-00002-abc',
    CANARY_URL: 'https://canary-87e3647166de---depai-srl3upyfwq-as.a.run.app',
    SERVICE_URL: 'https://depai-srl3upyfwq-as.a.run.app',
    ROLLBACK_SPEC: 'depai-00001-5db=100',
    GITHUB_STEP_SUMMARY: summaryPath,
  };

  try {
    // CANARY_ONLY mode
    fs.writeFileSync(summaryPath, '');
    const canaryRes = spawnSync('bash', ['-c', summaryScript], {
      env: { ...baseEnv, PROMOTE_TRAFFIC: 'false' },
      encoding: 'utf8',
    });
    assert.equal(canaryRes.status, 0, canaryRes.stderr || canaryRes.stdout);
    const canaryText = fs.readFileSync(summaryPath, 'utf8');
    assert.match(canaryText, /CANARY_ONLY/);
    assert.match(canaryText, /0% live traffic/);
    assert.match(canaryText, /Production Traffic Unchanged:.*depai-00001-5db=100/);
    assert.doesNotMatch(canaryText, /PROMOTED/);
    assert.doesNotMatch(canaryText, /New Active Revision.*100%/);
    assert.doesNotMatch(canaryText, /VERIFIED HEALTHY/);

    // PROMOTED mode
    fs.writeFileSync(summaryPath, '');
    const promotedRes = spawnSync('bash', ['-c', summaryScript], {
      env: { ...baseEnv, PROMOTE_TRAFFIC: 'true' },
      encoding: 'utf8',
    });
    assert.equal(promotedRes.status, 0, promotedRes.stderr || promotedRes.stdout);
    const promotedText = fs.readFileSync(summaryPath, 'utf8');
    assert.match(promotedText, /PROMOTED/);
    assert.match(promotedText, /New Active Revision:.*depai-00002-abc.*100% traffic/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
