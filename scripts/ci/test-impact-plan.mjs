import { spawnSync } from 'node:child_process';
import { classifyChangedPaths } from './change-impact.mjs';

const CANDIDATE_ROOT = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25';
const EVENT_CORE = CANDIDATE_ROOT + '/apps/event-core';
const EVENT_CORE_SERVER = EVENT_CORE + '/server';
const LOCAL_ADMIN = CANDIDATE_ROOT + '/apps/local-admin';

const SOURCE_TREE_JOBS = [
  'baseline',
  'local-admin-postgres16',
  'event-core-postgres16',
  'event-core-runtime-role-postgres16',
  'event-core-full-runtime-role-postgres16',
  'session-resolver-spike',
  'argon2id-native-runtime',
  'failure-report-validation'
];

const WORKFLOWS = {
  engineeringContract: '.github/workflows/engineering-contract-gate.yml',
  ciTools: '.github/workflows/key-os-ci-tools.yml',
  sourceTree: '.github/workflows/key-os-source-tree-ci.yml',
  localAdmin: '.github/workflows/local-admin-auth-ui.yml',
  firstCrm: '.github/workflows/key-os-first-crm-cycle-integration.yml',
  leadRecordWorkspace: '.github/workflows/key-os-lead-record-workspace.yml',
  leadOperationalStatus: '.github/workflows/lead-operational-status.yml'
};

const SOURCE_TREE_EXTRA_PATHS = new Set([
  'docs/architecture/KEY_OS_NORMALIZED_CANDIDATE_IMPORT_2026-10-31.md',
  'docs/architecture/KEY_OS_RELATIONAL_INTEGRITY_CANDIDATE_IMPORT_2026-10-31.md',
  'docs/audits/KEY_OS_EVENT_CORE_RELATIONAL_INTEGRITY_REVIEW_2026-10-31.md',
  'docs/architecture/KEY_OS_TASK_VISIBILITY_CANDIDATE_IMPORT_2026-10-31.md',
  'docs/architecture/KEY_OS_MANAGER_LEAD_READ_CANDIDATE_IMPORT_2026-10-31.md',
  'docs/architecture/KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md'
]);

const FIRST_CRM_EXTRA_PATHS = new Set([
  EVENT_CORE_SERVER + '/src/crm-repository.mjs',
  EVENT_CORE_SERVER + '/src/repository.mjs'
]);

const TEST_TARGET_RULES = [
  {
    id: 'ci-tooling-contract', suite: 'ci-tooling-contract',
    matches: file => isWithin(file, 'scripts/ci') || isWithin(file, '.agents/skills'),
    testFiles: ['scripts/ci/tests/ci-test-tools.test.mjs','scripts/ci/tests/engineering-contract-gate.test.mjs','scripts/ci/tests/engineering-metrics.test.mjs','scripts/ci/tests/engineering-skills-contract.test.mjs','scripts/ci/tests/summarize-engineering-metrics.test.mjs','scripts/ci/tests/test-impact-plan.test.mjs'],
    reason: 'CI tooling source changes map to the complete focused CI-tooling contract suite.'
  },
  {
    id: 'local-admin-auth-ui', suite: 'local-admin-unit-contract',
    matches: file => [LOCAL_ADMIN + '/public/auth-ui.js',LOCAL_ADMIN + '/src/event-core-auth-proxy.mjs',LOCAL_ADMIN + '/tests/auth-ui-contract.test.mjs',LOCAL_ADMIN + '/tests/auth-proxy-mode.integration.test.mjs',LOCAL_ADMIN + '/tests/event-core-auth-proxy.test.mjs'].includes(file),
    testFiles: ['tests/auth-ui-contract.test.mjs','tests/auth-proxy-mode.integration.test.mjs','tests/event-core-auth-proxy.test.mjs','tests/bff-http-integration.test.mjs'],
    reason: 'Authentication UI and BFF proxy changes map to focused authentication and same-origin integration contracts.'
  },
  {
    id: 'local-admin-lead-workspace', suite: 'local-admin-unit-contract',
    matches: file => [LOCAL_ADMIN + '/public/app.js',LOCAL_ADMIN + '/public/styles.css',LOCAL_ADMIN + '/tests/crm-lead-status-ui-contract.test.mjs',LOCAL_ADMIN + '/tests/crm-record-tab-deep-link.test.mjs',LOCAL_ADMIN + '/tests/crm-ui-request-sequence.test.mjs',LOCAL_ADMIN + '/tests/lead-list-request-sequence.test.mjs',LOCAL_ADMIN + '/tests/lead-reassignment-ui-contract.test.mjs'].includes(file),
    testFiles: ['tests/crm-lead-status-ui-contract.test.mjs','tests/crm-record-tab-deep-link.test.mjs','tests/crm-ui-request-sequence.test.mjs','tests/lead-list-request-sequence.test.mjs','tests/lead-reassignment-ui-contract.test.mjs','tests/event-core-auth-proxy.test.mjs'],
    reason: 'Lead workspace rendering, navigation, request ordering and assignment changes map to the corresponding UI/BFF contracts.'
  },
  {
    id: 'event-core-authz', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/authz.mjs',EVENT_CORE_SERVER + '/tests/authz.test.mjs',EVENT_CORE_SERVER + '/src/employee-credential-authorization.mjs'].includes(file),
    testFiles: ['tests/authz.test.mjs','tests/employee-credential-authorization.test.mjs','tests/employee-login-http.test.mjs','tests/employee-login-service.test.mjs','tests/employee-first-login-http.test.mjs','tests/employee-deactivation-http.test.mjs'],
    reason: 'Authorization and employee-principal changes map to action, login and credential lifecycle contracts.'
  },
  {
    id: 'event-core-crm-http', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/crm-http.mjs',EVENT_CORE_SERVER + '/tests/crm-http.test.mjs',EVENT_CORE_SERVER + '/src/http-server.mjs',EVENT_CORE_SERVER + '/src/server.mjs'].includes(file),
    testFiles: ['tests/crm-http.test.mjs','tests/http-server.test.mjs','tests/server-wiring.test.mjs','tests/first-crm-lifecycle-http-contract.test.mjs'],
    reason: 'CRM route and HTTP composition changes map to route, server wiring and first-slice HTTP contracts.'
  },
  {
    id: 'event-core-runtime-safety', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/runtime-safety.mjs',EVENT_CORE_SERVER + '/src/server.mjs',EVENT_CORE_SERVER + '/tests/runtime-safety.test.mjs'].includes(file),
    testFiles: ['tests/runtime-safety.test.mjs','tests/server-wiring.test.mjs'],
    reason: 'Event Core bind, proxy trust and runtime network-boundary changes map to startup-safety and server-wiring contracts.'
  },
  {
    id: 'event-core-login-rate-limit', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/login-rate-limiter.mjs',
      EVENT_CORE_SERVER + '/src/login-rate-limit-cleanup-scheduler.mjs',
      EVENT_CORE_SERVER + '/tests/login-rate-limiter.test.mjs',
      EVENT_CORE_SERVER + '/tests/login-rate-limit-cleanup-scheduler.test.mjs'].includes(file),
    testFiles: ['tests/login-rate-limiter.test.mjs','tests/login-rate-limit-cleanup-scheduler.test.mjs'],
    reason: 'Login rate-limit enforcement and cleanup lifecycle changes map to atomic bucket and scheduler shutdown contracts.'
  },
  {
    id: 'event-core-object-metadata', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/object-field-metadata-repository.mjs',EVENT_CORE_SERVER + '/tests/object-field-metadata-repository.test.mjs'].includes(file),
    testFiles: ['tests/object-field-metadata-repository.test.mjs'],
    reason: 'Object-field metadata projection and role-visibility changes map to the field metadata authorization contract.'
  },
  {
    id: 'event-core-repositories', suite: 'event-core-unit-contract',
    matches: file => [EVENT_CORE_SERVER + '/src/crm-repository.mjs',EVENT_CORE_SERVER + '/src/repository.mjs',EVENT_CORE_SERVER + '/src/manual-lead-repository.mjs',EVENT_CORE_SERVER + '/src/lead-assignment-repository.mjs',EVENT_CORE_SERVER + '/tests/crm-repository.test.mjs',EVENT_CORE_SERVER + '/tests/repository.test.mjs'].includes(file),
    testFiles: ['tests/crm-repository.test.mjs','tests/repository.test.mjs','tests/manual-lead-repository.test.mjs','tests/lead-assignment-repository.test.mjs','tests/lead-scope-repository.test.mjs'],
    reason: 'CRM and lead repository changes map to persistence, assignment and scope contracts.'
  },
  {
    id: 'event-core-migrations', suite: 'event-core-unit-contract',
    matches: file => isWithin(file, EVENT_CORE_SERVER + '/sql') || [EVENT_CORE_SERVER + '/src/migration-runner.mjs',EVENT_CORE_SERVER + '/tests/migration-runner.test.mjs',EVENT_CORE_SERVER + '/tests/migration-readiness.test.mjs',EVENT_CORE_SERVER + '/tests/schema.test.mjs'].includes(file),
    testFiles: ['tests/migration-runner.test.mjs','tests/migration-readiness.test.mjs','tests/schema.test.mjs'],
    reason: 'SQL and migration-runner changes map to migration ordering, readiness checksum and schema contract tests.'
  }
];

function buildRecommendedTestTargets(paths) {
  const targets = [];
  for (const rule of TEST_TARGET_RULES) {
    const sourcePaths = paths.filter(rule.matches);
    if (!sourcePaths.length) continue;
    const runtimes = rule.suite === 'ci-tooling-contract' ? ['22.23.4'] : ['22.23.4', '24', '26'];
    for (const runtimeLabel of runtimes) targets.push({
      id: rule.id, suite: rule.suite, runtimeLabel, testFiles: rule.testFiles, sourcePaths,
      reason: rule.reason, execution: 'report_only', automatic: false
    });
  }
  return targets.sort((a,b) => (a.suite+'|'+a.runtimeLabel+'|'+a.id).localeCompare(b.suite+'|'+b.runtimeLabel+'|'+b.id));
}

function isWithin(file, directory) {
  return file === directory || file.startsWith(directory + '/');
}

function unique(values) {
  return [...new Set(values)];
}

function addCheck(checks, workflow, job, reason, automatic) {
  const key = workflow + ':' + job;
  if (!checks.some(item => item.key === key)) checks.push({ key, workflow, job, reason, automatic });
}

export function buildTestImpactPlan(paths, baseSha = null) {
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new TypeError('changed paths must be a non-empty array');
  }

  const impact = classifyChangedPaths(paths);
  const normalizedPaths = impact.decisions.map(item => item.path);
  const allDocs = impact.decisions.every(item =>
    ['documentation_only', 'process_documentation'].includes(item.reason)
  );
  const ciToolingChanged = normalizedPaths.some(file => isWithin(file, 'scripts/ci') || isWithin(file, '.agents/skills'));
  const localAdminChanged = normalizedPaths.some(file => isWithin(file, LOCAL_ADMIN));
  const eventCoreChanged = normalizedPaths.some(file => isWithin(file, EVENT_CORE));
  const sqlOrMigrationChanged = normalizedPaths.some(file =>
    isWithin(file, EVENT_CORE_SERVER + '/sql') ||
    /\/(?:sql|migrations)\//.test(file) ||
    /\.sql$/i.test(file)
  );
  const authOrCryptoChanged = normalizedPaths.some(file =>
    /(?:^|\/)(?:auth|authz|session|identity|contact-identity)(?:[./_-]|$)/i.test(file) ||
    /(?:argon2|password|credential|csrf|cookie|principal|permission|authorization|audit|redact|privacy)/i.test(file)
  );
  const authorizationMetadataChanged = normalizedPaths.some(file =>
    /(?:object-field-metadata|field-visibility|role-projection)/i.test(file)
  );
  const networkBoundaryChanged = normalizedPaths.some(file =>
    [EVENT_CORE_SERVER + '/src/runtime-safety.mjs', EVENT_CORE_SERVER + '/src/server.mjs',
      LOCAL_ADMIN + '/src/server.mjs', LOCAL_ADMIN + '/src/event-core-auth-proxy.mjs'].includes(file) ||
    /(?:runtime-safety|auth-proxy|trusted-proxy|network-boundary|ingress)/i.test(file)
  );
  const loginRateLimitChanged = normalizedPaths.some(file =>
    /(?:login-rate-limit|rate-limiter|throttle|brute-force)/i.test(file)
  );
  const sessionSpikeChanged = normalizedPaths.some(file => isWithin(file, 'spikes/postgres-session-resolver'));
  const firstCrmChanged = normalizedPaths.some(file =>
    FIRST_CRM_EXTRA_PATHS.has(file) ||
    isWithin(file, EVENT_CORE_SERVER + '/sql') ||
    isWithin(file, 'spikes/first-crm-cycle-integration') ||
    isWithin(file, 'spikes/lead-assignment') ||
    isWithin(file, 'spikes/contact-identity-review')
  );
  const workflowFiles = normalizedPaths.filter(file => isWithin(file, '.github/workflows'));
  const sourceTreeWorkflowChanged = workflowFiles.includes(WORKFLOWS.sourceTree);
  const localAdminWorkflowChanged = workflowFiles.includes(WORKFLOWS.localAdmin);
  const firstCrmWorkflowChanged = workflowFiles.includes(WORKFLOWS.firstCrm);
  const ciToolsWorkflowChanged = workflowFiles.includes(WORKFLOWS.ciTools);
  const leadRecordWorkspaceTriggered = normalizedPaths.some(file =>
    file === WORKFLOWS.leadRecordWorkspace ||
    [EVENT_CORE_SERVER + '/src/authz.mjs', EVENT_CORE_SERVER + '/src/crm-http.mjs',
      EVENT_CORE_SERVER + '/src/crm-repository.mjs', EVENT_CORE_SERVER + '/tests/authz.test.mjs',
      EVENT_CORE_SERVER + '/tests/crm-http.test.mjs', EVENT_CORE_SERVER + '/tests/crm-repository.test.mjs',
      EVENT_CORE_SERVER + '/tests/postgres-acceptance.mjs', LOCAL_ADMIN + '/public/app.js',
      LOCAL_ADMIN + '/public/styles.css', LOCAL_ADMIN + '/src/event-core-auth-proxy.mjs',
      LOCAL_ADMIN + '/tests/event-core-auth-proxy.test.mjs', LOCAL_ADMIN + '/tests/crm-record-tab-deep-link.test.mjs',
      LOCAL_ADMIN + '/tests/lead-list-request-sequence.test.mjs', LOCAL_ADMIN + '/tests/lead-reassignment-ui-contract.test.mjs'
    ].includes(file)
  );
  const leadOperationalStatusTriggered = normalizedPaths.some(file =>
    file === WORKFLOWS.leadOperationalStatus ||
    [EVENT_CORE_SERVER + '/src/authz.mjs', EVENT_CORE_SERVER + '/src/crm-http.mjs',
      EVENT_CORE_SERVER + '/src/crm-repository.mjs', EVENT_CORE_SERVER + '/src/lead-scope-repository.mjs',
      EVENT_CORE_SERVER + '/src/migration-runner.mjs', EVENT_CORE_SERVER + '/tests/authz.test.mjs',
      EVENT_CORE_SERVER + '/tests/crm-http.test.mjs', EVENT_CORE_SERVER + '/tests/event-core-http-postgres-acceptance.mjs',
      EVENT_CORE_SERVER + '/tests/lead-status-transition.test.mjs', EVENT_CORE_SERVER + '/tests/migration-runner.test.mjs',
      EVENT_CORE_SERVER + '/tests/postgres-acceptance.mjs', LOCAL_ADMIN + '/public/app.js',
      LOCAL_ADMIN + '/src/event-core-auth-proxy.mjs', LOCAL_ADMIN + '/tests/crm-lead-status-ui-contract.test.mjs',
      LOCAL_ADMIN + '/tests/event-core-auth-proxy.test.mjs'
    ].includes(file) || isWithin(file, EVENT_CORE_SERVER + '/sql')
  );

  const sourceTreeTriggered = normalizedPaths.some(file =>
    isWithin(file, 'candidate') ||
    isWithin(file, 'releases/internal') ||
    isWithin(file, 'spikes/postgres-session-resolver') ||
    SOURCE_TREE_EXTRA_PATHS.has(file) ||
    isWithin(file, '.github/workflows')
  );
  const localAdminWorkflowTriggered = localAdminChanged || localAdminWorkflowChanged;
  const ciToolsWorkflowTriggered = ciToolingChanged || ciToolsWorkflowChanged || sourceTreeWorkflowChanged;
  const firstCrmWorkflowTriggered = firstCrmChanged || firstCrmWorkflowChanged;

  const recommendedTestSuites = [];
  const suiteRuntimes = ['22.23.4', '24', '26'];
  const recommendSuite = (suite, reason, automatic) => {
    const runtimes = suite === 'ci-tooling-contract' ? ['22.23.4'] : suiteRuntimes;
    for (const runtimeLabel of runtimes) {
      recommendedTestSuites.push({ suite, runtimeLabel, reason, automatic });
    }
  };
  if (localAdminChanged) {
    recommendSuite('local-admin-unit-contract', 'Changed paths are within the Local Admin application.', sourceTreeTriggered);
  }
  if (eventCoreChanged) {
    recommendSuite('event-core-unit-contract', 'Changed paths are within the Event Core application.', sourceTreeTriggered);
  }
  if (workflowFiles.length > 0) {
    recommendSuite('local-admin-unit-contract', 'Workflow definition changes receive conservative source-tree unit coverage.', sourceTreeTriggered);
    recommendSuite('event-core-unit-contract', 'Workflow definition changes receive conservative source-tree unit coverage.', sourceTreeTriggered);
  }
  if (ciToolingChanged || ciToolsWorkflowChanged || sourceTreeWorkflowChanged) {
    recommendSuite('ci-tooling-contract', 'CI tooling sources or the CI tooling/source-tree workflow changed.', true);
  }
  const uniqueRecommendedTestSuites = [...new Map(
    recommendedTestSuites.map(item => [item.suite + '|' + item.runtimeLabel, item])
  ).values()].sort((a, b) => (a.suite + '|' + a.runtimeLabel).localeCompare(b.suite + '|' + b.runtimeLabel));

  const checks = [];
  addCheck(checks, WORKFLOWS.engineeringContract, 'engineering-contract', 'Every pull request must satisfy the engineering contract gate.', true);

  if (ciToolsWorkflowTriggered) {
    addCheck(checks, WORKFLOWS.ciTools, 'ci-tooling', 'CI tooling sources or their workflow changed.', true);
  }
  if (sourceTreeTriggered || workflowFiles.length > 0 || impact.failClosed) {
    addCheck(checks, WORKFLOWS.sourceTree, 'baseline', 'Conservative source-tree integrity, build and both unit-contract suites.', sourceTreeTriggered);
    if (localAdminChanged || workflowFiles.length > 0 || impact.failClosed) {
      addCheck(checks, WORKFLOWS.sourceTree, 'local-admin-postgres16', 'Local Admin source/database acceptance.', sourceTreeTriggered);
    }
    if (eventCoreChanged || workflowFiles.length > 0 || impact.failClosed) {
      addCheck(checks, WORKFLOWS.sourceTree, 'event-core-postgres16', 'Event Core PostgreSQL 16 acceptance.', sourceTreeTriggered);
    }
    if (sqlOrMigrationChanged || authOrCryptoChanged || authorizationMetadataChanged || networkBoundaryChanged || loginRateLimitChanged || workflowFiles.length > 0 || impact.failClosed) {
      addCheck(checks, WORKFLOWS.sourceTree, 'event-core-runtime-role-postgres16', 'Migration and least-privilege runtime-role acceptance.', sourceTreeTriggered);
      addCheck(checks, WORKFLOWS.sourceTree, 'event-core-full-runtime-role-postgres16', 'Full runtime-role and route acceptance.', sourceTreeTriggered);
    }
    if (sessionSpikeChanged || workflowFiles.length > 0 || impact.failClosed) {
      addCheck(checks, WORKFLOWS.sourceTree, 'session-resolver-spike', 'Opaque session resolver unit and PostgreSQL acceptance.', sourceTreeTriggered);
    }
    if (authOrCryptoChanged || workflowFiles.length > 0 || impact.failClosed) {
      addCheck(checks, WORKFLOWS.sourceTree, 'argon2id-native-runtime', 'Native password-hash runtime acceptance.', sourceTreeTriggered);
    }
    addCheck(checks, WORKFLOWS.sourceTree, 'failure-report-validation', 'Validate complete structured CI reports and baseline comparison evidence.', sourceTreeTriggered);
  }
  if (localAdminWorkflowTriggered) {
    addCheck(checks, WORKFLOWS.localAdmin, 'local-admin-tests', 'Focused Local Admin authentication, BFF and browser-contract checks.', true);
  }
  if (firstCrmWorkflowTriggered) {
    addCheck(checks, WORKFLOWS.firstCrm, 'postgres16-integration-audit', 'First CRM-cycle PostgreSQL integration and audit proofs.', true);
  }
  if (leadRecordWorkspaceTriggered) {
    addCheck(checks, WORKFLOWS.leadRecordWorkspace, 'event-core', 'Lead record Event Core read-route contracts.', true);
    addCheck(checks, WORKFLOWS.leadRecordWorkspace, 'local-admin', 'Lead record URL, BFF and UI contracts.', true);
  }
  if (leadOperationalStatusTriggered) {
    addCheck(checks, WORKFLOWS.leadOperationalStatus, 'focused-acceptance', 'Lead operational status Event Core, PostgreSQL 16 and Local Admin acceptance.', true);
  }

  const knownProductPath = normalizedPaths.some(file =>
    isWithin(file, 'candidate') ||
    isWithin(file, 'releases/internal') ||
    isWithin(file, 'spikes') ||
    file.startsWith('docs/architecture/') ||
    file.startsWith('docs/audits/')
  );
  const unknownPath = impact.failClosed || (!allDocs && !ciToolingChanged && !knownProductPath && workflowFiles.length === 0);
  if (unknownPath) {
    for (const job of SOURCE_TREE_JOBS) {
      addCheck(checks, WORKFLOWS.sourceTree, job, 'Fail-closed fallback: path classification or ownership is unknown.', false);
    }
  }

  const automaticWorkflows = [
    WORKFLOWS.engineeringContract,
    ...(ciToolsWorkflowTriggered ? [WORKFLOWS.ciTools] : []),
    ...(sourceTreeTriggered ? [WORKFLOWS.sourceTree] : []),
    ...(localAdminWorkflowTriggered ? [WORKFLOWS.localAdmin] : []),
    ...(firstCrmWorkflowTriggered ? [WORKFLOWS.firstCrm] : []),
    ...(leadRecordWorkspaceTriggered ? [WORKFLOWS.leadRecordWorkspace] : []),
    ...(leadOperationalStatusTriggered ? [WORKFLOWS.leadOperationalStatus] : [])
  ];
  const actualJobsByWorkflow = automaticWorkflows.map(workflow => ({
    workflow,
    jobs: workflow === WORKFLOWS.engineeringContract ? ['engineering-contract'] :
      workflow === WORKFLOWS.ciTools ? ['ci-tooling'] :
      workflow === WORKFLOWS.sourceTree ? SOURCE_TREE_JOBS :
      workflow === WORKFLOWS.localAdmin ? ['local-admin-tests'] :
      workflow === WORKFLOWS.firstCrm ? ['postgres16-integration-audit'] :
      workflow === WORKFLOWS.leadRecordWorkspace ? ['event-core', 'local-admin'] :
      workflow === WORKFLOWS.leadOperationalStatus ? ['focused-acceptance'] : []
  }));
  const recommendedKeys = new Set(checks.map(item => item.key));
  const automaticallyExecutedKeys = new Set(actualJobsByWorkflow.flatMap(item =>
    item.jobs.map(job => item.workflow + ':' + job)
  ));
  const unavoidableOvercoverage = [...automaticallyExecutedKeys]
    .filter(key => !recommendedKeys.has(key))
    .sort();
  const manualReviewRequired = checks.filter(item => !item.automatic).map(item => item.key);

  const limits = [];
  if (localAdminChanged || eventCoreChanged) {
    limits.push('The current source-tree baseline job bundles Local Admin and Event Core unit suites; the planner cannot select one suite independently.');
  }
  if (workflowFiles.length > 0) {
    limits.push('Every workflow-file change triggers the source-tree matrix; specialized workflows run automatically only when their own path filters match the changed file, and all other recommendations remain manual.');
  }
  if (checks.some(item => !item.automatic)) {
    limits.push('Some recommended checks are not guaranteed to start from current GitHub path filters; they are recommendations for integrator review, not proof of execution.');
  }

  return {
    schemaVersion: 1,
    mode: 'observation_only',
    executionPolicy: 'no_checks_skipped',
    baseSha,
    changedPaths: normalizedPaths,
    requiredRiskTiers: impact.tiers,
    pathDecisions: impact.decisions,
    pathClassificationFailClosed: impact.failClosed,
    documentationOnly: allDocs,
    recommendedChecks: checks,
    recommendedTestSuites: uniqueRecommendedTestSuites,
    recommendedTestTargets: buildRecommendedTestTargets(normalizedPaths),
    predictedAutomaticWorkflows: automaticWorkflows,
    predictedExecutedJobs: actualJobsByWorkflow,
    predictedUnavoidableOvercoverage: unavoidableOvercoverage,
    manualReviewRequired,
    currentGranularity: 'workflow-job',
    limitations: unique(limits),
    nextOptimizationCandidate: localAdminChanged && !eventCoreChanged
      ? 'Separate Local Admin and Event Core unit suites into independently gated jobs only after the observation data proves safe path-to-suite coverage.'
      : eventCoreChanged && !localAdminChanged
        ? 'Separate Event Core and Local Admin unit suites into independently gated jobs only after the observation data proves safe path-to-suite coverage.'
        : 'Collect plans and actual completed workflow/job identities across representative PRs before changing workflow execution.'
  };
}

export function readChangedPaths(baseSha, headRef = 'HEAD') {
  if (typeof baseSha !== 'string' || !/^[0-9a-f]{40}$/i.test(baseSha)) {
    throw new Error('usage: node scripts/ci/test-impact-plan.mjs --base <full-commit-sha>');
  }
  const result = spawnSync('git', ['diff', '--name-only', '--diff-filter=ACMRTD', baseSha, headRef], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || 'git diff failed').trim());
  const paths = result.stdout.split(/\r?\n/).filter(Boolean);
  if (paths.length === 0) throw new Error('changed-path set is empty; refusing to emit an empty test-impact plan');
  return paths;
}

function main() {
  const args = process.argv.slice(2);
  const index = args.indexOf('--base');
  const baseSha = index >= 0 ? args[index + 1] : null;
  const paths = readChangedPaths(baseSha);
  const plan = buildTestImpactPlan(paths, baseSha);
  process.stdout.write(JSON.stringify(plan, null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  try {
    main();
  } catch (error) {
    process.stderr.write('test-impact-plan: ' + error.message + '\n');
    process.exitCode = 2;
  }
}
