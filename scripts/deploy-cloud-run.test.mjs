import assert from 'node:assert/strict';
import fs from 'node:fs';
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

/**
 * Deterministic model of the workflow's traffic migration & rollback state machine.
 */
function simulateDeployFlow({ shaMatches, prevTraffic, canaryHealthOk, promoteOk, liveHealthOk }) {
  const actions = [];
  if (!shaMatches) {
    return { status: 'failure', stage: 'preflight', liveTraffic: prevTraffic, rolledBack: false, actions };
  }
  actions.push('deploy-no-traffic');
  if (!canaryHealthOk) {
    actions.push('record-canary-retained-prev');
    return { status: 'failure', stage: 'canary_smoke', liveTraffic: prevTraffic, rolledBack: false, actions };
  }
  actions.push('promote-100');
  if (!promoteOk) {
    actions.push('rollback-prev-traffic');
    return { status: 'failure', stage: 'promote', liveTraffic: prevTraffic, rolledBack: true, actions };
  }
  if (!liveHealthOk) {
    actions.push('rollback-prev-traffic');
    return { status: 'failure', stage: 'live_smoke', liveTraffic: prevTraffic, rolledBack: true, actions };
  }
  actions.push('write-verified-summary');
  return { status: 'success', stage: 'complete', liveTraffic: 'new-rev=100', rolledBack: false, actions };
}

test('deploy-cloud-run.yml locks trigger, target, permissions, and pinned 40-char Action SHAs', () => {
  assert.match(workflow, /on:\s*\n\s*workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s*(push|pull_request):/m);

  assert.match(workflow, /GCP_PROJECT_ID:\s*upbeat-antonym-t3zd3/);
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

test('deploy flow state machine covers success, SHA mismatch, canary failure, and post-promotion rollback', () => {
  const prev = 'depai-00001=100';

  const ok = simulateDeployFlow({ shaMatches: true, prevTraffic: prev, canaryHealthOk: true, promoteOk: true, liveHealthOk: true });
  assert.equal(ok.status, 'success');
  assert.equal(ok.liveTraffic, 'new-rev=100');
  assert.equal(ok.rolledBack, false);

  const badSha = simulateDeployFlow({ shaMatches: false, prevTraffic: prev, canaryHealthOk: true, promoteOk: true, liveHealthOk: true });
  assert.equal(badSha.status, 'failure');
  assert.equal(badSha.stage, 'preflight');
  assert.deepEqual(badSha.actions, []);

  const badCanary = simulateDeployFlow({ shaMatches: true, prevTraffic: prev, canaryHealthOk: false, promoteOk: true, liveHealthOk: true });
  assert.equal(badCanary.status, 'failure');
  assert.equal(badCanary.stage, 'canary_smoke');
  assert.equal(badCanary.liveTraffic, prev);
  assert.equal(badCanary.rolledBack, false);
  assert.ok(!badCanary.actions.includes('promote-100'));

  const badLive = simulateDeployFlow({ shaMatches: true, prevTraffic: prev, canaryHealthOk: true, promoteOk: true, liveHealthOk: false });
  assert.equal(badLive.status, 'failure');
  assert.equal(badLive.stage, 'live_smoke');
  assert.equal(badLive.liveTraffic, prev);
  assert.equal(badLive.rolledBack, true);
  assert.ok(badLive.actions.includes('rollback-prev-traffic'));
});
