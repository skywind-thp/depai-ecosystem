import { fileURLToPath } from 'node:url';

export const PROJECT_ID = 'poetic-abacus-499707-m2';
export const PROJECT_NUMBER = '94404530590';
export const FIREBASE_PROJECT_ID = 'upbeat-antonym-t3zd3';
export const DEPLOY_SA = `github-depai-deploy@${PROJECT_ID}.iam.gserviceaccount.com`;
export const BUILD_SA = `depai-cloud-build@${PROJECT_ID}.iam.gserviceaccount.com`;
export const RUNTIME_SA = `depai-cloud-run-runtime@${PROJECT_ID}.iam.gserviceaccount.com`;
export const WIF_PROVIDER = `projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github-actions/providers/github`;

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
    resource: `projects/${FIREBASE_PROJECT_ID}/databases/depai-ecosystem-db`,
    action: 'datastore.entities.get / datastore.entities.create',
    expectedResult: 'DENIED',
    verificationMethod: 'IAM policy inspection on upbeat-antonym-t3zd3 + impersonated read probe',
    checkType: 'live-probe',
    executionPhase: 'P7-10',
    blockedBy: 'BLOCKED / NOT RUN — requires IAM read access on upbeat-antonym-t3zd3.',
  },
  {
    id: 'NEG-06',
    principal: BUILD_SA,
    resource: `projects/${PROJECT_ID}/locations/asia-southeast1/services/depai`,
    action: 'run.services.update / run.services.setIamPolicy',
    expectedResult: 'DENIED',
    verificationMethod: 'Static project IAM policy check (Build SA holds only roles/run.builder)',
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
    verificationMethod: 'Static project IAM policy check (no roles/run.*)',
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
    verificationMethod: 'Static project IAM policy check (no roles/artifactregistry.*)',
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
    verificationMethod: 'Static project IAM policy check (no roles/cloudbuild.*)',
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
    verificationMethod: 'Verify only roles/firebaseauth.viewer (never admin/editor) on upbeat-antonym-t3zd3',
    checkType: 'live-probe',
    executionPhase: 'P7-10',
    blockedBy: 'BLOCKED / NOT RUN — requires IAM read access on upbeat-antonym-t3zd3.',
  },
  {
    id: 'NEG-11',
    principal: 'GitHub OIDC token (other repository)',
    resource: WIF_PROVIDER,
    action: 'sts.googleapis.com token exchange',
    expectedResult: 'DENIED',
    verificationMethod: 'Static WIF attributeCondition inspection (assertion.repository lock)',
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

function rolesFor(bindings, saEmail) {
  const member = `serviceAccount:${saEmail}`;
  return bindings.filter((b) => b.member === member).map((b) => b.role);
}

/**
 * Evaluates static policy checks against captured read-only IAM/WIF evidence.
 * Performs ZERO GCP or network calls.
 */
export function evaluateStaticNegativeChecks(evidence) {
  const bindings = Array.isArray(evidence?.projectBindings) ? evidence.projectBindings : null;
  const wifCondition = evidence?.wifAttributeCondition ?? null;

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
      if (!wifCondition) {
        return { id: spec.id, executionPhase: spec.executionPhase, checkType: spec.checkType, expectedResult: spec.expectedResult, status: 'NOT RUN', reason: 'No WIF attributeCondition evidence supplied.' };
      }
      const locked = wifCondition.includes("assertion.repository=='skywind-thp/depai-ecosystem'");
      return {
        id: spec.id,
        executionPhase: spec.executionPhase,
        checkType: spec.checkType,
        expectedResult: spec.expectedResult,
        status: locked ? 'PASS' : 'FAIL',
        reason: locked
          ? 'WIF attributeCondition locks repository to skywind-thp/depai-ecosystem.'
          : `WIF attributeCondition does not lock repository: ${wifCondition}`,
      };
    }

    if (!bindings) {
      return { id: spec.id, executionPhase: spec.executionPhase, checkType: spec.checkType, expectedResult: spec.expectedResult, status: 'NOT RUN', reason: 'No project IAM bindings evidence supplied.' };
    }

    const deployRoles = rolesFor(bindings, DEPLOY_SA);
    const buildRoles = rolesFor(bindings, BUILD_SA);
    const runtimeRoles = rolesFor(bindings, RUNTIME_SA);

    let forbidden = [];
    let observed = [];
    if (spec.id === 'NEG-04') {
      observed = deployRoles;
      forbidden = deployRoles.filter((r) =>
        ['roles/owner', 'roles/editor', 'roles/resourcemanager.projectIamAdmin', 'roles/iam.securityAdmin'].includes(r),
      );
    } else if (spec.id === 'NEG-06') {
      observed = buildRoles;
      forbidden = buildRoles.filter((r) =>
        ['roles/run.developer', 'roles/run.admin', 'roles/run.sourceDeveloper', 'roles/iam.securityAdmin'].includes(r),
      );
    } else if (spec.id === 'NEG-07') {
      observed = runtimeRoles;
      forbidden = runtimeRoles.filter((r) => r.startsWith('roles/run.'));
    } else if (spec.id === 'NEG-08') {
      observed = runtimeRoles;
      forbidden = runtimeRoles.filter((r) => r.startsWith('roles/artifactregistry.'));
    } else if (spec.id === 'NEG-09') {
      observed = runtimeRoles;
      forbidden = runtimeRoles.filter((r) => r.startsWith('roles/cloudbuild.'));
    }

    const passed = forbidden.length === 0;
    return {
      id: spec.id,
      executionPhase: spec.executionPhase,
      checkType: spec.checkType,
      expectedResult: spec.expectedResult,
      status: passed ? 'PASS' : 'FAIL',
      observedRoles: observed,
      reason: passed
        ? 'Static IAM policy contains no forbidden role granting this action.'
        : `Forbidden role(s) present: ${forbidden.join(', ')}`,
    };
  });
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
  const results = evaluateStaticNegativeChecks(null);
  console.log(
    JSON.stringify(
      {
        task: 'P7-10 C-03',
        mode: 'repository-only',
        gcpMutationPerformed: false,
        totalTests: NEGATIVE_AUTHZ_TESTS.length,
        results,
      },
      null,
      2,
    ),
  );
}
