import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTestImpactPlan, readChangedPaths } from '../test-impact-plan.mjs';

const root = 'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25';
const jobKeys = plan => plan.recommendedChecks.map(item => item.job);

test('documentation-only changes recommend the contract gate without product suites', () => {
  const plan = buildTestImpactPlan(['docs/releases/KEY_OS_RELEASE_CONTROL.md', 'AGENTS.md']);
  assert.equal(plan.mode, 'observation_only');
  assert.equal(plan.executionPolicy, 'no_checks_skipped');
  assert.equal(plan.documentationOnly, true);
  assert.deepEqual(jobKeys(plan), ['engineering-contract']);
  assert.deepEqual(plan.predictedAutomaticWorkflows, ['.github/workflows/engineering-contract-gate.yml']);
  assert.deepEqual(plan.predictedUnavoidableOvercoverage, []);
  assert.deepEqual(plan.recommendedTestSuites, []);
});

test('CI tooling changes select focused tooling checks and do not recommend product matrix', () => {
  const plan = buildTestImpactPlan(['scripts/ci/test-impact-plan.mjs']);
  assert.deepEqual(jobKeys(plan), ['engineering-contract', 'ci-tooling']);
  assert.equal(plan.recommendedChecks.every(item => item.automatic), true);
  assert.deepEqual(plan.predictedUnavoidableOvercoverage, []);
  assert.deepEqual(plan.recommendedTestSuites, [{ suite: 'ci-tooling-contract', runtimeLabel: '22.23.4', reason: 'CI tooling sources or the CI tooling/source-tree workflow changed.', automatic: true }]);
});

test('Local Admin changes recommend Local Admin acceptance and expose bundled baseline overcoverage', () => {
  const plan = buildTestImpactPlan([root + '/apps/local-admin/src/server.mjs']);
  assert.ok(jobKeys(plan).includes('baseline'));
  assert.ok(jobKeys(plan).includes('local-admin-postgres16'));
  assert.ok(jobKeys(plan).includes('local-admin-tests'));
  assert.ok(!jobKeys(plan).includes('event-core-postgres16'));
  assert.ok(plan.limitations.some(item => item.includes('bundles Local Admin and Event Core')));
  assert.ok(plan.predictedExecutedJobs.some(item => item.workflow.endsWith('key-os-source-tree-ci.yml') && item.jobs.length === 8));
  assert.ok(plan.predictedUnavoidableOvercoverage.some(key => key.endsWith(':event-core-postgres16')));
  assert.deepEqual(plan.recommendedTestSuites.map(item => item.suite), ['local-admin-unit-contract', 'local-admin-unit-contract', 'local-admin-unit-contract']);
});

test('Event Core SQL changes recommend PostgreSQL, runtime-role and first CRM integration', () => {
  const plan = buildTestImpactPlan([root + '/apps/event-core/server/sql/migrations/099_example.sql']);
  assert.ok(jobKeys(plan).includes('event-core-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-full-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('postgres16-integration-audit'));
  assert.ok(!jobKeys(plan).includes('local-admin-postgres16'));
  assert.ok(plan.predictedUnavoidableOvercoverage.some(key => key.endsWith(':local-admin-postgres16')));
  assert.deepEqual(plan.requiredRiskTiers, ['L0', 'L1', 'L2', 'L3']);
  assert.deepEqual(plan.recommendedTestSuites.map(item => item.suite), ['event-core-unit-contract', 'event-core-unit-contract', 'event-core-unit-contract']);
});

test('object-field metadata authorization changes retain runtime-role checks and map their focused test', () => {
  const source = root + '/apps/event-core/server/src/object-field-metadata-repository.mjs';
  const testFile = root + '/apps/event-core/server/tests/object-field-metadata-repository.test.mjs';
  const plan = buildTestImpactPlan([source, testFile]);
  assert.deepEqual(plan.requiredRiskTiers, ['L0', 'L1', 'L2', 'L3']);
  assert.ok(jobKeys(plan).includes('event-core-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-full-runtime-role-postgres16'));
  assert.ok(!jobKeys(plan).includes('argon2id-native-runtime'));
  assert.ok(plan.recommendedTestTargets.some(item => item.id === 'event-core-object-metadata' && item.testFiles.includes('tests/object-field-metadata-repository.test.mjs')));
});

test('network trust-boundary changes require L3, runtime-role checks and focused safety targets', () => {
  const paths = [
    root + '/apps/event-core/server/src/runtime-safety.mjs',
    root + '/apps/event-core/server/src/server.mjs',
    root + '/apps/local-admin/src/server.mjs',
    root + '/apps/local-admin/src/event-core-auth-proxy.mjs'
  ];
  const plan = buildTestImpactPlan(paths);
  assert.deepEqual(plan.requiredRiskTiers, ['L0', 'L1', 'L2', 'L3']);
  assert.ok(jobKeys(plan).includes('event-core-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-full-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('local-admin-postgres16'));
  assert.ok(jobKeys(plan).includes('local-admin-tests'));
  assert.ok(!jobKeys(plan).includes('argon2id-native-runtime'));
  assert.ok(plan.recommendedTestTargets.some(item =>
    item.id === 'event-core-runtime-safety' &&
    item.testFiles.includes('tests/runtime-safety.test.mjs') &&
    item.testFiles.includes('tests/server-wiring.test.mjs')
  ));
});

test('login rate-limit changes require L3, runtime-role checks and focused scheduler tests', () => {
  const paths = [
    root + '/apps/event-core/server/src/login-rate-limiter.mjs',
    root + '/apps/event-core/server/src/login-rate-limit-cleanup-scheduler.mjs',
    root + '/apps/event-core/server/tests/login-rate-limit-cleanup-scheduler.test.mjs'
  ];
  const plan = buildTestImpactPlan(paths);
  assert.deepEqual(plan.requiredRiskTiers, ['L0', 'L1', 'L2', 'L3']);
  assert.ok(jobKeys(plan).includes('event-core-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-full-runtime-role-postgres16'));
  assert.ok(!jobKeys(plan).includes('argon2id-native-runtime'));
  assert.ok(plan.recommendedTestTargets.some(item =>
    item.id === 'event-core-login-rate-limit' &&
    item.testFiles.includes('tests/login-rate-limiter.test.mjs') &&
    item.testFiles.includes('tests/login-rate-limit-cleanup-scheduler.test.mjs')
  ));
});

test('authentication and cryptography changes retain native Argon2id and runtime-role checks', () => {
  const plan = buildTestImpactPlan([root + '/apps/event-core/server/src/auth/employee-login.mjs']);
  assert.ok(jobKeys(plan).includes('argon2id-native-runtime'));
  assert.ok(jobKeys(plan).includes('event-core-runtime-role-postgres16'));
  assert.ok(jobKeys(plan).includes('event-core-full-runtime-role-postgres16'));
});

test('session resolver spike changes recommend its own unit and PostgreSQL job', () => {
  const plan = buildTestImpactPlan(['spikes/postgres-session-resolver/src/resolver.mjs']);
  assert.ok(jobKeys(plan).includes('session-resolver-spike'));
  assert.ok(jobKeys(plan).includes('baseline'));
});

test('CI workflow changes fail closed and match source-tree workflow path triggers', () => {
  const plan = buildTestImpactPlan(['.github/workflows/key-os-ci-tools.yml']);
  for (const job of [
    'baseline', 'local-admin-postgres16', 'event-core-postgres16',
    'event-core-runtime-role-postgres16', 'event-core-full-runtime-role-postgres16',
    'session-resolver-spike', 'argon2id-native-runtime', 'failure-report-validation'
  ]) assert.ok(jobKeys(plan).includes(job), 'missing conservative workflow job ' + job);
  assert.ok(plan.limitations.some(item => item.includes('Every workflow-file change triggers')));
  assert.ok(plan.recommendedChecks.filter(item => item.workflow.endsWith('key-os-source-tree-ci.yml')).every(item => item.automatic === true));
});

test('unclassified changes fail closed and never become an empty test plan', () => {
  const plan = buildTestImpactPlan(['vendor/custom-runtime/plugin.mjs']);
  assert.equal(plan.pathClassificationFailClosed, true);
  assert.ok(jobKeys(plan).includes('baseline'));
  assert.ok(jobKeys(plan).includes('failure-report-validation'));
  assert.ok(plan.recommendedChecks.some(item => item.automatic === false));
  assert.equal(plan.manualReviewRequired.length, 8);
  assert.deepEqual(plan.predictedAutomaticWorkflows, ['.github/workflows/engineering-contract-gate.yml']);
  assert.throws(() => buildTestImpactPlan([]), /non-empty array/);
});

test('path evidence requires a full base SHA and a non-empty git diff', () => {
  assert.throws(() => readChangedPaths('bad-sha'), /full-commit-sha/);
});

test('Local Admin workflow edits trigger both Local Admin and source-tree acceptance', () => {
  const plan = buildTestImpactPlan(['.github/workflows/local-admin-auth-ui.yml']);
  assert.ok(jobKeys(plan).includes('local-admin-tests'));
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('key-os-source-tree-ci.yml') && item.automatic === true));
});

test('any workflow definition change is automatically covered by the source-tree workflow', () => {
  const plan = buildTestImpactPlan(['.github/workflows/key-os-engineering-process-metrics.yml']);
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('key-os-source-tree-ci.yml') && item.automatic === true));
  assert.ok(plan.predictedAutomaticWorkflows.includes('.github/workflows/key-os-source-tree-ci.yml'));
  assert.deepEqual(new Set(plan.recommendedTestSuites.map(item => item.suite)), new Set(['local-admin-unit-contract', 'event-core-unit-contract']));
});


test('lead record workspace paths predict both focused Event Core and Local Admin jobs', () => {
  const plan = buildTestImpactPlan([root + '/apps/event-core/server/src/crm-http.mjs']);
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('key-os-lead-record-workspace.yml') && item.job === 'event-core' && item.automatic));
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('key-os-lead-record-workspace.yml') && item.job === 'local-admin' && item.automatic));
  assert.ok(plan.predictedAutomaticWorkflows.includes('.github/workflows/key-os-lead-record-workspace.yml'));
  assert.ok(plan.predictedExecutedJobs.some(item => item.workflow.endsWith('key-os-lead-record-workspace.yml') && item.jobs.join(',') === 'event-core,local-admin'));
});

test('lead operational status paths predict focused PostgreSQL and UI acceptance', () => {
  const plan = buildTestImpactPlan([root + '/apps/event-core/server/sql/migrations/035_example.sql']);
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('lead-operational-status.yml') && item.job === 'focused-acceptance' && item.automatic));
  assert.ok(plan.predictedAutomaticWorkflows.includes('.github/workflows/lead-operational-status.yml'));
});

test('specialized workflow definition edits predict their own jobs', () => {
  const plan = buildTestImpactPlan(['.github/workflows/key-os-lead-record-workspace.yml', '.github/workflows/lead-operational-status.yml']);
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('key-os-lead-record-workspace.yml') && item.job === 'event-core'));
  assert.ok(plan.recommendedChecks.some(item => item.workflow.endsWith('lead-operational-status.yml') && item.job === 'focused-acceptance'));
});


test('historical PR slices predict the specialized workflows observed in completed CI', () => {
  const cases = [
    {
      pr: 473,
      paths: [
        root + '/apps/event-core/server/src/authz.mjs',
        root + '/apps/event-core/server/tests/authz.test.mjs',
        root + '/apps/local-admin/public/auth-ui.js',
        root + '/apps/local-admin/public/styles.css',
        root + '/apps/local-admin/src/event-core-auth-proxy.mjs'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml',
        '.github/workflows/local-admin-auth-ui.yml',
        '.github/workflows/key-os-lead-record-workspace.yml',
        '.github/workflows/lead-operational-status.yml'
      ]
    },
    {
      pr: 474,
      paths: [
        root + '/apps/local-admin/public/auth-ui.js',
        root + '/apps/local-admin/tests/auth-ui-contract.test.mjs'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml',
        '.github/workflows/local-admin-auth-ui.yml'
      ]
    },
    {
      pr: 475,
      paths: [
        root + '/apps/event-core/server/src/adapter.mjs',
        root + '/apps/event-core/server/src/crm-http.mjs',
        root + '/apps/event-core/server/src/runtime-error-logging.mjs',
        root + '/apps/event-core/server/src/server.mjs'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml',
        '.github/workflows/key-os-lead-record-workspace.yml',
        '.github/workflows/lead-operational-status.yml'
      ]
    },
    {
      pr: 477,
      paths: [root + '/apps/event-core/server/src/adapter.mjs'],
      observed: ['.github/workflows/key-os-source-tree-ci.yml']
    },
    {
      pr: 479,
      paths: [
        root + '/apps/event-core/server/sql/034_inbound_lead_round_robin.sql',
        root + '/apps/event-core/server/src/migration-runner.mjs',
        root + '/apps/event-core/server/src/repository.mjs',
        root + '/apps/event-core/server/src/crm-repository.mjs',
        root + '/apps/event-core/server/tests/migration-runner.test.mjs',
        root + '/apps/event-core/server/tests/postgres-acceptance.mjs'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml',
        '.github/workflows/key-os-first-crm-cycle-integration.yml',
        '.github/workflows/key-os-lead-record-workspace.yml',
        '.github/workflows/lead-operational-status.yml'
      ]
    },
    {
      pr: 493,
      paths: [
        root + '/apps/event-core/server/src/object-field-metadata-repository.mjs',
        root + '/apps/event-core/server/tests/object-field-metadata-repository.test.mjs',
        'docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml'
      ]
    },
    {
      pr: 481,
      paths: [
        root + '/apps/event-core/server/sql/035_manual_lead_round_robin.sql',
        root + '/apps/event-core/server/src/crm-http.mjs',
        root + '/apps/event-core/server/src/manual-lead-repository.mjs',
        root + '/apps/event-core/server/src/migration-runner.mjs',
        root + '/apps/event-core/server/tests/event-core-http-postgres-acceptance.mjs',
        root + '/apps/local-admin/public/app.js',
        root + '/apps/local-admin/src/event-core-auth-proxy.mjs'
      ],
      observed: [
        '.github/workflows/key-os-source-tree-ci.yml',
        '.github/workflows/local-admin-auth-ui.yml',
        '.github/workflows/key-os-first-crm-cycle-integration.yml',
        '.github/workflows/key-os-lead-record-workspace.yml',
        '.github/workflows/lead-operational-status.yml'
      ]
    }
  ];

  for (const sample of cases) {
    const plan = buildTestImpactPlan(sample.paths);
    const predicted = plan.predictedAutomaticWorkflows
      .filter(workflow => workflow !== '.github/workflows/engineering-contract-gate.yml')
      .sort();
    assert.deepEqual(predicted, [...sample.observed].sort(), 'PR #' + sample.pr + ' workflow prediction mismatch');
  }
});


test('component test targets are explicit, suite-scoped and report-only', () => {
  const crm = buildTestImpactPlan([root + '/apps/event-core/server/src/crm-http.mjs']);
  const crmTargets = crm.recommendedTestTargets.filter(item => item.id === 'event-core-crm-http');
  assert.equal(crmTargets.length, 3);
  assert.deepEqual(crmTargets[0].testFiles, ['tests/crm-http.test.mjs','tests/http-server.test.mjs','tests/server-wiring.test.mjs','tests/first-crm-lifecycle-http-contract.test.mjs']);
  assert.ok(crmTargets.every(item => item.execution === 'report_only' && item.automatic === false));
  assert.ok(crmTargets.every(item => item.suite === 'event-core-unit-contract'));
  const localAdmin = buildTestImpactPlan([root + '/apps/local-admin/public/app.js']);
  const uiTarget = localAdmin.recommendedTestTargets.find(item => item.id === 'local-admin-lead-workspace');
  assert.ok(uiTarget);
  assert.ok(uiTarget.testFiles.includes('tests/lead-reassignment-ui-contract.test.mjs'));
  const auth = buildTestImpactPlan([root + '/apps/event-core/server/src/authz.mjs']);
  assert.ok(auth.recommendedTestTargets.some(item => item.id === 'event-core-authz' && item.testFiles.includes('tests/employee-credential-authorization.test.mjs')));
  const migration = buildTestImpactPlan([root + '/apps/event-core/server/sql/migrations/036_example.sql']);
  assert.ok(migration.recommendedTestTargets.some(item => item.id === 'event-core-migrations' && item.testFiles.includes('tests/schema.test.mjs')));
});

test('CI tooling target maps to the complete focused tooling contract suite', () => {
  const plan = buildTestImpactPlan(['scripts/ci/test-impact-plan.mjs']);
  const target = plan.recommendedTestTargets.find(item => item.id === 'ci-tooling-contract');
  assert.ok(target);
  assert.equal(target.suite, 'ci-tooling-contract');
  assert.equal(target.runtimeLabel, '22.23.4');
  assert.equal(target.testFiles.length, 6);
  assert.equal(target.execution, 'report_only');
  assert.equal(target.automatic, false);
});


test('unmapped component paths retain full-suite recommendations and produce no guessed file targets', () => {
  const plan = buildTestImpactPlan([root + '/apps/event-core/server/src/new-unclassified-module.mjs']);
  assert.equal(plan.recommendedTestTargets.length, 0);
  assert.ok(plan.recommendedTestSuites.some(item => item.suite === 'event-core-unit-contract' && item.automatic));
  assert.equal(plan.mode, 'observation_only');
  assert.equal(plan.executionPolicy, 'no_checks_skipped');
});


test('historical application PR target sets are present in the observed full-suite file inventory', () => {
  // Inventory captured from post-merge source-tree run 52816441985:
  // Local Admin: 26 files; Event Core: 138 files. These are the mapped subset of those inventories.
  const observed = {
    'local-admin-unit-contract': new Set([
      'tests/auth-ui-contract.test.mjs',
      'tests/auth-proxy-mode.integration.test.mjs',
      'tests/event-core-auth-proxy.test.mjs',
      'tests/bff-http-integration.test.mjs',
      'tests/crm-lead-status-ui-contract.test.mjs',
      'tests/crm-record-tab-deep-link.test.mjs',
      'tests/crm-ui-request-sequence.test.mjs',
      'tests/lead-list-request-sequence.test.mjs',
      'tests/lead-reassignment-ui-contract.test.mjs'
    ]),
    'event-core-unit-contract': new Set([
      'tests/authz.test.mjs',
      'tests/employee-credential-authorization.test.mjs',
      'tests/employee-login-http.test.mjs',
      'tests/employee-login-service.test.mjs',
      'tests/employee-first-login-http.test.mjs',
      'tests/employee-deactivation-http.test.mjs',
      'tests/crm-http.test.mjs',
      'tests/http-server.test.mjs',
      'tests/server-wiring.test.mjs',
      'tests/first-crm-lifecycle-http-contract.test.mjs',
      'tests/crm-repository.test.mjs',
      'tests/repository.test.mjs',
      'tests/manual-lead-repository.test.mjs',
      'tests/lead-assignment-repository.test.mjs',
      'tests/lead-scope-repository.test.mjs',
      'tests/migration-runner.test.mjs',
      'tests/migration-readiness.test.mjs',
      'tests/schema.test.mjs'
    ])
  };
  const cases = [
    { pr: 473, paths: [
      root + '/apps/event-core/server/src/authz.mjs',
      root + '/apps/local-admin/public/auth-ui.js',
      root + '/apps/local-admin/src/event-core-auth-proxy.mjs'
    ], targets: ['event-core-authz', 'local-admin-auth-ui'] },
    { pr: 474, paths: [root + '/apps/local-admin/public/auth-ui.js'], targets: ['local-admin-auth-ui'] },
    { pr: 475, paths: [root + '/apps/event-core/server/src/crm-http.mjs'], targets: ['event-core-crm-http'] },
    { pr: 477, paths: [root + '/apps/event-core/server/src/adapter.mjs'], targets: [] },
    { pr: 479, paths: [
      root + '/apps/event-core/server/sql/034_inbound_lead_round_robin.sql',
      root + '/apps/event-core/server/src/crm-repository.mjs'
    ], targets: ['event-core-migrations', 'event-core-repositories'] },
    { pr: 481, paths: [
      root + '/apps/event-core/server/sql/035_manual_lead_round_robin.sql',
      root + '/apps/event-core/server/src/crm-http.mjs',
      root + '/apps/local-admin/public/app.js'
    ], targets: ['event-core-crm-http', 'event-core-migrations', 'local-admin-lead-workspace'] }
  ];
  for (const sample of cases) {
    const plan = buildTestImpactPlan(sample.paths);
    const targets = [...new Set(plan.recommendedTestTargets.map(item => item.id))].sort();
    assert.deepEqual(targets, [...sample.targets].sort(), 'historical PR #' + sample.pr + ' target mapping mismatch');
    for (const target of plan.recommendedTestTargets) {
      assert.ok(observed[target.suite], 'suite inventory must be available for ' + target.suite);
      for (const file of target.testFiles) {
        assert.ok(observed[target.suite].has(file), 'target file absent from observed full-suite inventory: PR #' + sample.pr + ' ' + file);
      }
    }
  }
});
