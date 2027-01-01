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

function extractRollbackShellScript() {
  const match = workflow.match(/id: rollback[\s\S]*?run: \|\n([\s\S]*?)\n\s+- name: Write deployment summary/);
  assert.ok(match, 'Could not extract rollback run script from deploy-cloud-run.yml');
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

test('OBS-01/OBS-02: exact workflow Python traffic parser handles 100%, split, empty, and invalid JSON', () => {
  // Single revision receiving 100% traffic
  const single = runTrafficParser(
    JSON.stringify({ status: { traffic: [{ revisionName: 'depai-00001', percent: 100 }] } }),
  );
  assert.equal(single.status, 0, single.stderr);
  assert.equal(single.stdout.trim(), 'depai-00001=100');

  // Multiple revisions splitting traffic (plus a 0% canary tag that must be excluded)
  const split = runTrafficParser(
    JSON.stringify({
      status: {
        traffic: [
          { revisionName: 'depai-00001', percent: 80 },
          { revisionName: 'depai-00002', percent: 20 },
          { revisionName: 'depai-00003', percent: 0, tag: 'canary-abc123' },
        ],
      },
    }),
  );
  assert.equal(split.status, 0, split.stderr);
  assert.equal(split.stdout.trim(), 'depai-00001=80,depai-00002=20');

  // No revision receiving traffic
  const empty = runTrafficParser(JSON.stringify({ status: { traffic: [] } }));
  assert.equal(empty.status, 0, empty.stderr);
  assert.equal(empty.stdout.trim(), '');

  // Invalid JSON and non-numeric percent must fail non-zero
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
    // 1. Rollback succeeds and restored traffic matches pre-deployment split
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
              { revisionName: 'depai-00001', percent: 80 },
              { revisionName: 'depai-00002', percent: 20 },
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

    // 4. Pre-promotion failure does NOT invoke gcloud update-traffic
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

  assert.equal(buildSa, 'depai-cloud-build@poetic-abacus-499707-m2.iam.gserviceaccount.com');
  assert.equal(runtimeSa, 'depai-cloud-run-runtime@poetic-abacus-499707-m2.iam.gserviceaccount.com');
  assert.notEqual(buildSa, runtimeSa);
  assert.notEqual(buildSa, deploySa);
  assert.notEqual(runtimeSa, deploySa);
});
