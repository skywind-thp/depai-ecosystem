import { fileURLToPath } from 'node:url';

export const PROJECT_ID = 'poetic-abacus-499707-m2';
export const PROJECT_NUMBER = '94404530590';
export const FIREBASE_PROJECT_ID = 'poetic-abacus-499707-m2';
export const EXPECTED_REPO = 'skywind-thp/depai-ecosystem';
export const DEPLOY_SA = `github-depai-deploy@${PROJECT_ID}.iam.gserviceaccount.com`;
export const BUILD_SA = `depai-cloud-build@${PROJECT_ID}.iam.gserviceaccount.com`;
export const RUNTIME_SA = `depai-cloud-run-runtime@${PROJECT_ID}.iam.gserviceaccount.com`;
export const WIF_PROVIDER = `projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github-actions/providers/github`;

export const BROAD_ADMIN_ROLES = Object.freeze([
  'roles/owner',
  'roles/editor',
  'roles/resourcemanager.projectIamAdmin',
  'roles/iam.securityAdmin',
  'roles/iam.roleAdmin',
  'roles/iam.serviceAccountAdmin',
  'roles/iam.serviceAccountTokenCreator',
]);

// Explicit minimal allowlists for static negative checks (deny-by-default for unknown roles).
const ALLOWED_ROLES_BY_CHECK = Object.freeze({
  'NEG-04': new Set([
    'roles/artifactregistry.writer',
    'roles/cloudbuild.builds.editor',
    'roles/logging.logWriter',
    'roles/run.developer',
    'roles/run.sourceDeveloper',
    'roles/serviceusage.serviceUsageConsumer',
    'roles/storage.objectAdmin',
    'roles/storage.objectViewer',
  ]),
  'NEG-06': new Set([
    'roles/run.builder',
    'roles/logging.logWriter',
    'roles/storage.objectViewer',
    'roles/artifactregistry.writer',
  ]),
  'NEG-07': new Set([
    'roles/logging.logWriter',
    'roles/datastore.user',
    'roles/firebaseauth.viewer',
    'roles/secretmanager.secretAccessor',
  ]),
  'NEG-08': new Set([
    'roles/logging.logWriter',
    'roles/datastore.user',
    'roles/firebaseauth.viewer',
    'roles/secretmanager.secretAccessor',
  ]),
  'NEG-09': new Set([
    'roles/logging.logWriter',
    'roles/datastore.user',
    'roles/firebaseauth.viewer',
    'roles/secretmanager.secretAccessor',
  ]),
});

export const STATIC_IAM_LIMITATIONS = Object.freeze([
  'Caller-supplied completeness flags (projectBindingsComplete, resourceBindingsComplete) are not independently verified.',
  'Does not evaluate IAM bindings granted via Google Groups or Workspace domains.',
  'Does not evaluate inherited permissions from Folder or Organization ancestors.',
  'Does not evaluate IAM Conditions, IAM Deny policies, or Principal Access Boundaries.',
  'Does not resolve permissions inside custom or unrecognized predefined roles (marked INDETERMINATE).',
  'Static snapshot checks do NOT prove effective IAM or live STS denial.',
]);

export const NEGATIVE_AUTHZ_TESTS = Object.freeze([
  {
    id: 'NEG-01',
    principal: DEPLOY_SA,
    resource: `projects/${PROJECT_ID}/serviceAccounts/<unrelated-sa>`,
    action: 'iam.serviceAccounts.actAs',
    expectedResult: 'DENIED',
    verificationMethod: 'Policy Troubleshooter + resource-level get-iam-policy inspection',
    checkType: 'live-probe',
    executionPhase: 'P7-12',
    blockedBy: 'Requires P7-12 live negative probe authorization and unrelated test SA.',
  },
  {
    id: 'NEG-02',
    principal: DEPLOY_SA,
    resource: `projects/${PROJECT_ID}/buckets/<non-build-bucket>`,
    action: 'storage.objects.get / storage.objects.delete',
    expectedResult: 'DENIED',
    verificationMethod: 'Bucket IAM policy check + impersonated gcloud storage negative probe',
    checkType: 'live-probe',
    executionPhase: 'P7-12',
    blockedBy: 'BLOCKED / NOT RUN — depends on P7-12 narrowing project-wide roles/storage.objectAdmin.',
  },
  {
    id: 'NEG-03',
    principal: DEPLOY_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/services/<unrelated-service>`,
    action: 'run.services.update / run.services.delete',
    expectedResult: 'DENIED',
    verificationMethod: 'IAM condition inspection + Policy Troubleshooter',
    checkType: 'live-probe',
    executionPhase: 'P7-12',
    blockedBy: 'BLOCKED / NOT RUN — depends on P7-12 adding service/region IAM condition.',
  },
  {
    id: 'NEG-04',
    principal: DEPLOY_SA,
    resource: `projects/${PROJECT_ID}`,
    action: 'resourcemanager.projects.setIamPolicy',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project IAM policy check (no owner/editor/projectIamAdmin)',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-05',
    principal: BUILD_SA,
    resource: `projects/${FIREBASE_PROJECT_ID}/databases/(default)`,
    action: 'datastore.entities.get / datastore.entities.create',
    expectedResult: 'DENIED',
    verificationMethod: 'IAM policy inspection on poetic-abacus-499707-m2 + impersonated read probe',
    checkType: 'live-probe',
    executionPhase: 'P7-10',
    blockedBy: 'BLOCKED / NOT RUN — requires IAM read access on poetic-abacus-499707-m2.',
  },
  {
    id: 'NEG-06',
    principal: BUILD_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/services/depai`,
    action: 'run.services.update / run.services.setIamPolicy',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project + resource IAM policy check (Build SA holds only roles/run.builder)',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-07',
    principal: RUNTIME_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/services/depai`,
    action: 'run.services.update / run.services.delete',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project + resource IAM policy check (no roles/run.*)',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-08',
    principal: RUNTIME_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/repositories/<repo>`,
    action: 'artifactregistry.repositories.uploadArtifacts',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project + resource IAM policy check (no roles/artifactregistry.*)',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-09',
    principal: RUNTIME_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/builds`,
    action: 'cloudbuild.builds.create',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project + resource IAM policy check (no roles/cloudbuild.*)',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-10',
    principal: RUNTIME_SA,
    resource: `projects/${FIREBASE_PROJECT_ID}/firebaseAuth`,
    action: 'firebaseauth.users.delete / firebaseauth.users.update',
    expectedResult: 'DENIED',
    verificationMethod: 'Verify only roles/firebaseauth.viewer (never admin/editor) on poetic-abacus-499707-m2',
    checkType: 'live-probe',
    executionPhase: 'P7-10',
    blockedBy: 'BLOCKED / NOT RUN — requires IAM read access on poetic-abacus-499707-m2.',
  },
  {
    id: 'NEG-11',
    principal: 'GitHub OIDC token (other repository)',
    resource: WIF_PROVIDER,
    action: 'sts.googleapis.com token exchange',
    expectedResult: 'DENIED',
    verificationMethod:
      'Simplified conjunction-subset validator (NOT a full CEL parser) checking assertion.repository equality lock and absence of OR branches',
    checkType: 'static-policy',
    executionPhase: 'P7-10',
    blockedBy: null,
  },
  {
    id: 'NEG-12',
    principal: 'GitHub OIDC token (non-production environment)',
    resource: WIF_PROVIDER,
    action: 'sts.googleapis.com token exchange',
    expectedResult: 'DENIED',
    verificationMethod: 'WIF attributeCondition check for assertion.environment==\'production\' + live workflow test',
    checkType: 'live-probe',
    executionPhase: 'P7-12',
    blockedBy: 'BLOCKED / NOT RUN — depends on P7-12 adding assertion.environment==\'production\' to WIF condition.',
  },
]);

function isCustomRole(role) {
  return typeof role === 'string' && !role.startsWith('roles/');
}

function rolesFor(bindings, saEmail) {
  const member = `serviceAccount:${saEmail}`;
  return bindings.filter((b) => b?.member === member).map((b) => b.role);
}

/**
 * R40-04 & R40-10: Simplified static validator for WIF attributeCondition.
 * IMPORTANT: This is NOT a full CEL parser. A PASS result only confirms that
 * the expression matches the supported simple conjunction subset containing an
 * exact `assertion.repository == '<expectedRepo>'` check with no detected OR
 * branches. It does NOT prove effective live STS authorization denial.
 */
export function validateWifRepositoryCondition(condition, expectedRepo = EXPECTED_REPO) {
  const validatorScope = 'simplified-expression-subset (not a full CEL parser)';
  const disclaimer =
    'Matches supported conjunction subset only; NOT a full CEL parser and does NOT prove effective WIF/STS denial.';

  if (condition === undefined || condition === null) {
    return {
      status: 'NOT RUN',
      validatorScope,
      disclaimer,
      reason: 'No WIF attributeCondition evidence supplied.',
    };
  }
  if (typeof condition !== 'string' || condition.trim().length === 0) {
    return {
      status: 'NOT RUN',
      validatorScope,
      disclaimer,
      reason: 'WIF attributeCondition is empty.',
    };
  }

  const trimmed = condition.trim();

  if (trimmed.includes('||') || /\bor\b/i.test(trimmed)) {
    return {
      status: 'FAIL',
      validatorScope,
      disclaimer,
      reason: `WIF attributeCondition contains a permissive OR branch: "${trimmed}"`,
    };
  }

  if (trimmed.includes('!=') || /!\s*\(/.test(trimmed)) {
    return {
      status: 'FAIL',
      validatorScope,
      disclaimer,
      reason: `WIF attributeCondition contains negation that cannot guarantee repo lock: "${trimmed}"`,
    };
  }

  const clauses = trimmed.split('&&').map((c) => c.trim());
  if (clauses.some((c) => c.length === 0)) {
    return {
      status: 'INDETERMINATE',
      validatorScope,
      disclaimer,
      reason: `WIF attributeCondition has malformed conjunction: "${trimmed}"`,
    };
  }

  const escapedRepo = expectedRepo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exactRepoClause = new RegExp(`^assertion\\.repository\\s*==\\s*(['"])${escapedRepo}\\1$`);
  const simpleEqClause = /^assertion\.[a-z_]+\s*==\s*(['"])[^'"]+\1$/;

  const matchedExactRepo = clauses.some((c) => exactRepoClause.test(c));
  if (!matchedExactRepo) {
    return {
      status: 'FAIL',
      validatorScope,
      disclaimer,
      reason: `WIF attributeCondition does not contain an exact equality lock assertion.repository=='${expectedRepo}': "${trimmed}"`,
    };
  }

  const hasUnknownClause = clauses.some((c) => !simpleEqClause.test(c));
  if (hasUnknownClause) {
    return {
      status: 'INDETERMINATE',
      validatorScope,
      disclaimer,
      reason: `WIF attributeCondition contains complex/unrecognized clause(s) alongside repo lock: "${trimmed}"`,
    };
  }

  return {
    status: 'PASS',
    validatorScope,
    disclaimer,
    reason: `All conjunction clauses strictly match the supported subset locking repository to ${expectedRepo}.`,
  };
}

/**
 * R40-03 & R40-09: Evaluates static IAM/WIF checks distinguishing project-level
 * bindings, resource-level bindings, custom roles, and explicit snapshot
 * completeness (`projectBindingsComplete`, `resourceBindingsComplete`).
 * Never returns PASS when evidence completeness is not explicitly confirmed.
 */
export function evaluateStaticNegativeChecks(evidence) {
  const projectBindings = Array.isArray(evidence?.projectBindings)
    ? evidence.projectBindings
    : null;
  const resourceBindings = Array.isArray(evidence?.resourceBindings)
    ? evidence.resourceBindings
    : null;
  const projectBindingsComplete = evidence?.projectBindingsComplete === true;
  const resourceBindingsComplete = evidence?.resourceBindingsComplete === true;
  const wifCondition = evidence?.wifAttributeCondition;

  return NEGATIVE_AUTHZ_TESTS.map((spec) => {
    if (spec.checkType !== 'static-policy') {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'BLOCKED',
        reason: spec.blockedBy,
      };
    }

    if (spec.id === 'NEG-11') {
      const wif = validateWifRepositoryCondition(wifCondition);
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: wif.status,
        validatorScope: wif.validatorScope,
        reason: wif.reason,
        disclaimer: wif.disclaimer,
      };
    }

    if (!projectBindings) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'NOT RUN',
        reason: 'Missing projectBindings evidence.',
      };
    }

    if (!projectBindingsComplete) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'INDETERMINATE',
        reason:
          'projectBindings snapshot completeness not confirmed (projectBindingsComplete !== true); empty/partial list cannot establish static DENIED.',
        disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
      };
    }

    const requiresResourceEvidence = ['NEG-06', 'NEG-07', 'NEG-08', 'NEG-09'].includes(spec.id);
    if (requiresResourceEvidence && (!resourceBindings || !resourceBindingsComplete)) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'INDETERMINATE',
        reason:
          'Complete resourceBindings snapshot not confirmed (requires resourceBindings array and resourceBindingsComplete === true).',
        disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
      };
    }

    const combinedBindings = requiresResourceEvidence
      ? [...projectBindings, ...resourceBindings]
      : projectBindings;

    let observed = [];
    let forbiddenPredicate = () => false;

    if (spec.id === 'NEG-04') {
      observed = rolesFor(combinedBindings, DEPLOY_SA);
      forbiddenPredicate = (r) =>
        BROAD_ADMIN_ROLES.includes(r) ||
        r.startsWith('roles/resourcemanager.') ||
        r === 'roles/iam.serviceAccountKeyAdmin';
    } else if (spec.id === 'NEG-06') {
      observed = rolesFor(combinedBindings, BUILD_SA);
      forbiddenPredicate = (r) =>
        BROAD_ADMIN_ROLES.includes(r) ||
        ['roles/run.developer', 'roles/run.admin', 'roles/run.sourceDeveloper'].includes(r);
    } else if (spec.id === 'NEG-07') {
      observed = rolesFor(combinedBindings, RUNTIME_SA);
      forbiddenPredicate = (r) => BROAD_ADMIN_ROLES.includes(r) || r.startsWith('roles/run.');
    } else if (spec.id === 'NEG-08') {
      observed = rolesFor(combinedBindings, RUNTIME_SA);
      forbiddenPredicate = (r) =>
        BROAD_ADMIN_ROLES.includes(r) || r.startsWith('roles/artifactregistry.');
    } else if (spec.id === 'NEG-09') {
      observed = rolesFor(combinedBindings, RUNTIME_SA);
      forbiddenPredicate = (r) =>
        BROAD_ADMIN_ROLES.includes(r) || r.startsWith('roles/cloudbuild.');
    }

    const forbidden = observed.filter(forbiddenPredicate);
    if (forbidden.length > 0) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'FAIL',
        observedRoles: observed,
        reason: `Forbidden role(s) present: ${forbidden.join(', ')}`,
        disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
      };
    }

    const customRoles = observed.filter(isCustomRole);
    if (customRoles.length > 0) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'INDETERMINATE',
        observedRoles: observed,
        reason: `Custom role(s) cannot be conclusively evaluated from role name alone: ${customRoles.join(', ')}`,
        disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
      };
    }

    // R40-12: Deny-by-default for any unrecognized predefined role not in the explicit safe allowlist.
    const allowlist = ALLOWED_ROLES_BY_CHECK[spec.id];
    const unrecognizedRoles = observed.filter((r) => !allowlist.has(r));
    if (unrecognizedRoles.length > 0) {
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: 'INDETERMINATE',
        observedRoles: observed,
        reason: `Unrecognized predefined role(s) not on explicit safe allowlist; cannot establish static DENIED: ${unrecognizedRoles.join(', ')}`,
        disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
      };
    }

    return {
      id: spec.id,
      executionPhase: spec.executionPhase,
      checkType: spec.checkType,
      expectedResult: spec.expectedResult,
      status: 'PASS',
      observedRoles: observed,
      evidenceScope: requiresResourceEvidence
        ? 'project+resource (caller-asserted complete snapshot)'
        : 'project (caller-asserted complete snapshot)',
      reason: 'Supplied snapshot contains only explicitly allowlisted roles and no forbidden or unrecognized roles.',
      disclaimer: 'Static policy evaluation only; does not prove effective IAM denial.',
    };
  });
}

/**
 * R40-05 / R40-09 / R40-10: Separates unit test execution, static IAM/WIF
 * evaluation (with explicit limitations), and live probes.
 */
export function buildSeparatedVerificationReport(evidence = null) {
  const evaluations = evaluateStaticNegativeChecks(evidence);
  const staticResults = evaluations.filter((r) => r.checkType === 'static-policy');
  const liveResults = evaluations.filter((r) => r.checkType === 'live-probe');

  return {
    task: 'P7-10 C-03',
    mode: 'repository-only',
    gcpMutationPerformed: false,
    totalTests: NEGATIVE_AUTHZ_TESTS.length,
    unitTestExecution: {
      status: 'NOT RUN',
      note: 'Populated separately by node:test; mocked success does not imply IAM/WIF compliance.',
    },
    staticEvidenceEvaluation: {
      disclaimer:
        'Static checks inspect supplied snapshots only and do NOT prove effective IAM or live STS denial.',
      limitations: STATIC_IAM_LIMITATIONS,
      counts: {
        PASS: staticResults.filter((r) => r.status === 'PASS').length,
        FAIL: staticResults.filter((r) => r.status === 'FAIL').length,
        INDETERMINATE: staticResults.filter((r) => r.status === 'INDETERMINATE').length,
        'NOT RUN': staticResults.filter((r) => r.status === 'NOT RUN').length,
      },
      results: staticResults,
    },
    liveAuthorizationProbes: {
      status: 'BLOCKED',
      note: 'Live probes require separate authorization and/or P7-11/P7-12 completion.',
      results: liveResults,
    },
  };
}

/**
 * Checks workflow text for consistency with PR #39's C-01 identity flags.
 */
export function checkC01WorkflowConsistency(workflowText) {
  const hasBuildFlag = workflowText.includes(`--build-service-account="${BUILD_SA}"`);
  const hasRuntimeFlag = workflowText.includes(`--service-account="${RUNTIME_SA}"`);
  return {
    hasBuildFlag,
    hasRuntimeFlag,
    consistentWithPr39C01: hasBuildFlag && hasRuntimeFlag,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  console.log(JSON.stringify(buildSeparatedVerificationReport(null), null, 2));
}
