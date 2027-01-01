import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BUILD_SA,
  buildSeparatedVerificationReport,
  checkC01WorkflowConsistency,
  DEPLOY_SA,
  evaluateStaticNegativeChecks,
  NEGATIVE_AUTHZ_TESTS,
  RUNTIME_SA,
  validateWifRepositoryCondition,
} from './p7-10-negative-authz-matrix.mjs';

const SCRIPT_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'p7-10-negative-authz-matrix.mjs',
);

const CLEAN_EVIDENCE = {
  wifAttributeCondition: "assertion.repository=='skywind-thp/depai-ecosystem'",
  projectBindingsComplete: true,
  resourceBindingsComplete: true,
  projectBindings: [
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/artifactregistry.writer' },
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/cloudbuild.builds.editor' },
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/logging.logWriter' },
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/run.developer' },
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/serviceusage.serviceUsageConsumer' },
    { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/storage.objectAdmin' },
    { member: `serviceAccount:${BUILD_SA}`, role: 'roles/run.builder' },
  ],
  resourceBindings: [],
};

test('C-03: NEG-01 through NEG-12 are completely defined with required metadata', () => {
  assert.equal(NEGATIVE_AUTHZ_TESTS.length, 12);
  const expectedIds = Array.from({ length: 12 }, (_, i) => `NEG-${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(
    NEGATIVE_AUTHZ_TESTS.map((t) => t.id),
    expectedIds,
  );
  for (const spec of NEGATIVE_AUTHZ_TESTS) {
    assert.ok(spec.principal, `${spec.id} missing principal`);
    assert.ok(spec.resource, `${spec.id} missing resource`);
    assert.ok(spec.action, `${spec.id} missing action`);
    assert.equal(spec.expectedResult, 'DENIED');
    assert.ok(spec.verificationMethod, `${spec.id} missing verificationMethod`);
    assert.ok(['static-policy', 'live-probe'].includes(spec.checkType));
    assert.ok(['P7-10', 'P7-12'].includes(spec.executionPhase));
  }
});

test('R40-03/R40-09: incomplete IAM snapshots or custom roles yield INDETERMINATE (never PASS)', () => {
  // Missing projectBindingsComplete flag (even with non-empty array)
  const unconfirmedProject = {
    wifAttributeCondition: CLEAN_EVIDENCE.wifAttributeCondition,
    projectBindings: CLEAN_EVIDENCE.projectBindings,
    resourceBindings: [],
    resourceBindingsComplete: true,
  };
  const r0 = Object.fromEntries(evaluateStaticNegativeChecks(unconfirmedProject).map((r) => [r.id, r]));
  for (const id of ['NEG-04', 'NEG-06', 'NEG-07', 'NEG-08', 'NEG-09']) {
    assert.equal(r0[id].status, 'INDETERMINATE', `Expected ${id} INDETERMINATE without projectBindingsComplete`);
  }

  // Empty resourceBindings array WITHOUT resourceBindingsComplete: true
  const unconfirmedResource = {
    wifAttributeCondition: CLEAN_EVIDENCE.wifAttributeCondition,
    projectBindings: CLEAN_EVIDENCE.projectBindings,
    projectBindingsComplete: true,
    resourceBindings: [],
  };
  const r1 = Object.fromEntries(evaluateStaticNegativeChecks(unconfirmedResource).map((r) => [r.id, r]));
  assert.equal(r1['NEG-04'].status, 'PASS');
  assert.equal(r1['NEG-11'].status, 'PASS');
  for (const id of ['NEG-06', 'NEG-07', 'NEG-08', 'NEG-09']) {
    assert.equal(r1[id].status, 'INDETERMINATE', `Expected ${id} INDETERMINATE without resourceBindingsComplete`);
  }

  // Custom role
  const withCustomRole = {
    ...CLEAN_EVIDENCE,
    projectBindings: [
      ...CLEAN_EVIDENCE.projectBindings,
      {
        member: `serviceAccount:${RUNTIME_SA}`,
        role: 'projects/poetic-abacus-499707-m2/roles/customDepaiRuntime',
      },
    ],
  };
  const r2 = Object.fromEntries(evaluateStaticNegativeChecks(withCustomRole).map((r) => [r.id, r]));
  for (const id of ['NEG-07', 'NEG-08', 'NEG-09']) {
    assert.equal(r2[id].status, 'INDETERMINATE', `Expected ${id} INDETERMINATE for custom role`);
  }
});

test('R40-04/R40-10: validateWifRepositoryCondition rejects OR/negation/missing and discloses non-CEL-parser scope', () => {
  const pass1 = validateWifRepositoryCondition("assertion.repository=='skywind-thp/depai-ecosystem'");
  assert.equal(pass1.status, 'PASS');
  assert.match(pass1.validatorScope, /not a full CEL parser/i);
  assert.match(pass1.disclaimer, /NOT a full CEL parser/i);

  assert.equal(
    validateWifRepositoryCondition(
      'assertion.repository == "skywind-thp/depai-ecosystem" && assertion.environment == \'production\'',
    ).status,
    'PASS',
  );

  // Permissive OR branches
  assert.equal(
    validateWifRepositoryCondition(
      "assertion.repository=='skywind-thp/depai-ecosystem' || assertion.repository=='evil/repo'",
    ).status,
    'FAIL',
  );
  assert.equal(
    validateWifRepositoryCondition("assertion.repository=='skywind-thp/depai-ecosystem' or true").status,
    'FAIL',
  );

  // Negation / wrong predicate
  assert.equal(
    validateWifRepositoryCondition("assertion.repository != 'skywind-thp/depai-ecosystem'").status,
    'FAIL',
  );
  assert.equal(validateWifRepositoryCondition("assertion.repository_owner=='skywind-thp'").status, 'FAIL');

  // Missing / empty / malformed / complex unknown clause
  assert.equal(validateWifRepositoryCondition(null).status, 'NOT RUN');
  assert.equal(validateWifRepositoryCondition('   ').status, 'NOT RUN');
  assert.equal(
    validateWifRepositoryCondition("assertion.repository=='skywind-thp/depai-ecosystem' &&").status,
    'INDETERMINATE',
  );
  assert.equal(
    validateWifRepositoryCondition("assertion.repository=='skywind-thp/depai-ecosystem' && foo()").status,
    'INDETERMINATE',
  );
});

test('C-03: complete clean evidence passes static checks and detects forbidden role regressions', () => {
  const cleanById = Object.fromEntries(evaluateStaticNegativeChecks(CLEAN_EVIDENCE).map((r) => [r.id, r]));
  for (const id of ['NEG-04', 'NEG-06', 'NEG-07', 'NEG-08', 'NEG-09', 'NEG-11']) {
    assert.equal(cleanById[id].status, 'PASS', `Expected ${id} to PASS`);
  }
  for (const id of ['NEG-01', 'NEG-02', 'NEG-03', 'NEG-05', 'NEG-10', 'NEG-12']) {
    assert.equal(cleanById[id].status, 'BLOCKED', `Expected ${id} to remain BLOCKED`);
  }

  const badEvidence = {
    wifAttributeCondition: "assertion.repository_owner=='skywind-thp'",
    projectBindingsComplete: true,
    resourceBindingsComplete: true,
    projectBindings: [
      { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/resourcemanager.projectIamAdmin' },
      { member: `serviceAccount:${BUILD_SA}`, role: 'roles/run.admin' },
      { member: `serviceAccount:${RUNTIME_SA}`, role: 'roles/run.developer' },
    ],
    resourceBindings: [
      { member: `serviceAccount:${RUNTIME_SA}`, role: 'roles/artifactregistry.writer' },
      { member: `serviceAccount:${RUNTIME_SA}`, role: 'roles/cloudbuild.builds.editor' },
    ],
  };

  const badById = Object.fromEntries(evaluateStaticNegativeChecks(badEvidence).map((r) => [r.id, r]));
  for (const id of ['NEG-04', 'NEG-06', 'NEG-07', 'NEG-08', 'NEG-09', 'NEG-11']) {
    assert.equal(badById[id].status, 'FAIL', `Expected ${id} to FAIL on forbidden role/condition`);
  }
});

test('R40-05/R40-09: buildSeparatedVerificationReport separates sections and lists IAM limitations', () => {
  const report = buildSeparatedVerificationReport(CLEAN_EVIDENCE);
  assert.equal(report.unitTestExecution.status, 'NOT RUN');
  assert.equal(report.staticEvidenceEvaluation.counts.PASS, 6);
  assert.equal(report.staticEvidenceEvaluation.counts.FAIL, 0);
  assert.match(report.staticEvidenceEvaluation.disclaimer, /do NOT prove effective IAM/i);
  assert.ok(report.staticEvidenceEvaluation.limitations.length >= 4);
  assert.equal(report.liveAuthorizationProbes.status, 'BLOCKED');
  assert.equal(report.liveAuthorizationProbes.results.length, 6);

  const cli = spawnSync(process.execPath, [SCRIPT_PATH], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  const parsed = JSON.parse(cli.stdout);
  assert.equal(parsed.gcpMutationPerformed, false);
  assert.equal(parsed.staticEvidenceEvaluation.counts['NOT RUN'], 6);
  assert.equal(parsed.liveAuthorizationProbes.status, 'BLOCKED');
});

test('R40-12: broad predefined roles (editor/owner/iamAdmin) FAIL and unknown predefined roles yield INDETERMINATE', () => {
  for (const broadRole of ['roles/editor', 'roles/owner', 'roles/iam.securityAdmin']) {
    const ev = {
      wifAttributeCondition: CLEAN_EVIDENCE.wifAttributeCondition,
      projectBindingsComplete: true,
      resourceBindingsComplete: true,
      projectBindings: [
        { member: `serviceAccount:${DEPLOY_SA}`, role: broadRole },
        { member: `serviceAccount:${BUILD_SA}`, role: broadRole },
        { member: `serviceAccount:${RUNTIME_SA}`, role: broadRole },
      ],
      resourceBindings: [],
    };
    const byId = Object.fromEntries(evaluateStaticNegativeChecks(ev).map((r) => [r.id, r]));
    for (const id of ['NEG-04', 'NEG-06', 'NEG-07', 'NEG-08', 'NEG-09']) {
      assert.equal(byId[id].status, 'FAIL', `Expected ${id} to FAIL on ${broadRole}`);
    }
  }

  // Unrecognized predefined role must yield INDETERMINATE, never PASS
  const unknownRoleEv = {
    wifAttributeCondition: CLEAN_EVIDENCE.wifAttributeCondition,
    projectBindingsComplete: true,
    resourceBindingsComplete: true,
    projectBindings: [
      { member: `serviceAccount:${DEPLOY_SA}`, role: 'roles/compute.admin' },
      { member: `serviceAccount:${BUILD_SA}`, role: 'roles/compute.admin' },
      { member: `serviceAccount:${RUNTIME_SA}`, role: 'roles/compute.admin' },
    ],
    resourceBindings: [],
  };
  const unknownById = Object.fromEntries(
    evaluateStaticNegativeChecks(unknownRoleEv).map((r) => [r.id, r]),
  );
  for (const id of ['NEG-04', 'NEG-06', 'NEG-07', 'NEG-08', 'NEG-09']) {
    assert.equal(
      unknownById[id].status,
      'INDETERMINATE',
      `Expected ${id} INDETERMINATE for unrecognized predefined role`,
    );
  }
});

test('C-03: checkC01WorkflowConsistency accurately verifies PR #39 Build SA and Runtime SA flags', () => {
  const pr39Snippet = `--build-service-account="${BUILD_SA}" --service-account="${RUNTIME_SA}"`;
  assert.equal(checkC01WorkflowConsistency(pr39Snippet).consistentWithPr39C01, true);
  assert.equal(checkC01WorkflowConsistency('gcloud run deploy depai --source .').consistentWithPr39C01, false);
});
