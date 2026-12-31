import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  summarizeWorkflowRun,
  summarizePullRequest,
  aggregateEngineeringMetrics
} from '../summarize-engineering-metrics.mjs';

const sha = 'a'.repeat(40);

test('workflow metrics distinguish queue wait, wall clock and summed job runtime', () => {
  const event = {
    workflow_run: {
      id: 101, run_attempt: 1, name: 'KEY OS source tree CI',
      path: '.github/workflows/key-os-source-tree-ci.yml',
      workflow_id: 500, event: 'pull_request', head_branch: 'feat/example',
      head_sha: sha, html_url: 'https://github.com/example/repo/actions/runs/101',
      status: 'completed', conclusion: 'failure',
      created_at: '2026-12-30T10:00:00Z',
      run_started_at: '2026-12-30T10:00:10Z',
      updated_at: '2026-12-30T10:01:10Z',
      pull_requests: [{ number: 12 }]
    }
  };
  const jobs = {
    total_count: 2,
    jobs: [
      { id: 1, name: 'unit', status: 'completed', conclusion: 'failure',
        created_at: '2026-12-30T10:00:05Z', started_at: '2026-12-30T10:00:15Z', completed_at: '2026-12-30T10:00:45Z' },
      { id: 2, name: 'postgres', status: 'completed', conclusion: 'success',
        created_at: '2026-12-30T10:00:05Z', started_at: '2026-12-30T10:00:20Z', completed_at: '2026-12-30T10:01:00Z' }
    ]
  };
  const result = summarizeWorkflowRun(event, jobs);
  assert.equal(result.workflowQueueWaitMs, 10000);
  assert.equal(result.workflowDurationMs, 60000);
  assert.equal(result.wallClockMs, 45000);
  assert.equal(result.totalJobRuntimeMs, 70000);
  assert.equal(result.parallelismFactor, 1.556);
  assert.equal(result.successfulJobs, 1);
  assert.equal(result.failedJobs, 1);
  assert.deepEqual(result.eventPullRequestNumbers, [12]);
  assert.deepEqual(result.pullRequestNumbers, [12]);
});

test('workflow metrics reject incomplete runs, missing jobs and incomplete pagination', () => {
  const event = { workflow_run: {
    id: 1, name: 'CI', path: '.github/workflows/ci.yml', head_sha: sha,
    status: 'completed', conclusion: 'success',
    created_at: '2026-12-30T10:00:00Z', run_started_at: '2026-12-30T10:00:01Z',
    updated_at: '2026-12-30T10:00:02Z'
  }};
  const jobs = { total_count: 1, jobs: [
    { id: 1, name: 'job', status: 'completed', conclusion: 'success',
      created_at: '2026-12-30T10:00:00Z', started_at: '2026-12-30T10:00:01Z', completed_at: '2026-12-30T10:00:02Z' }
  ]};
  assert.throws(() => summarizeWorkflowRun({ workflow_run: { ...event.workflow_run, status: 'in_progress' } }, jobs), /completed/);
  assert.throws(() => summarizeWorkflowRun(event, { total_count: 2, jobs: jobs.jobs }), /incomplete/);
  assert.throws(() => summarizeWorkflowRun(event, { total_count: 0, jobs: [] }), /no job metadata/);
  assert.throws(() => summarizeWorkflowRun(event, { total_count: 1, jobs: [{ ...jobs.jobs[0], status: 'in_progress' }] }), /not terminal/);
  assert.throws(() => summarizeWorkflowRun({ workflow_run: { ...event.workflow_run, head_sha: 'bad' } }, jobs), /full 40-character SHA/);
});

test('workflow metrics reject negative time intervals instead of normalizing them', () => {
  const event = { workflow_run: {
    id: 1, name: 'CI', path: '.github/workflows/ci.yml', head_sha: sha,
    status: 'completed', conclusion: 'success',
    created_at: '2026-12-30T10:00:00Z', run_started_at: '2026-12-30T09:59:59Z',
    updated_at: '2026-12-30T10:00:02Z'
  }};
  const jobs = { total_count: 1, jobs: [
    { id: 1, name: 'job', status: 'completed', conclusion: 'success',
      created_at: '2026-12-30T10:00:00Z', started_at: '2026-12-30T10:00:01Z', completed_at: '2026-12-30T10:00:02Z' }
  ]};
  assert.throws(() => summarizeWorkflowRun(event, jobs), /negative/);
});

test('merged PR metrics calculate lead time and preserve size fields', () => {
  const event = { action: 'closed', pull_request: {
    number: 42, merged: true,
    created_at: '2026-12-28T10:00:00Z',
    closed_at: '2026-12-30T10:00:00Z',
    merged_at: '2026-12-30T09:00:00Z',
    merge_commit_sha: sha, commits: 4, changed_files: 7, additions: 120, deletions: 35
  }};
  const result = summarizePullRequest(event);
  assert.equal(result.leadTimeMs, 169200000);
  assert.equal(result.commitCount, 4);
  assert.equal(result.changedFileCount, 7);
  assert.equal(result.mergeCommitSha, sha);
});

test('unmerged PRs have no accepted lead-time or merge SHA', () => {
  const result = summarizePullRequest({ action: 'closed', pull_request: {
    number: 43, merged: false, created_at: '2026-12-29T10:00:00Z',
    closed_at: '2026-12-30T10:00:00Z', merged_at: null,
    commits: 2, changed_files: 3, additions: 10, deletions: 4
  }});
  assert.equal(result.selectedWorkLeadTimeMs, null);
  assert.equal(result.prOpenToMergeMs, null);
  assert.equal(result.workLeadTimeStatus, 'not_merged');
  assert.equal(result.mergeCommitSha, null);
});

test('weekly aggregate compares recent and previous windows only with three samples each', () => {
  const reports = [];
  for (let i = 0; i < 10; i++) {
    reports.push({
      schemaVersion: 1, kind: 'workflow_run_metrics', runId: 300 + i, runAttempt: 1,
      workflowPath: '.github/workflows/ci.yml', eventName: 'pull_request',
      createdAt: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      workflowDurationMs: i < 5 ? 100000 : 80000,
      wallClockMs: i < 5 ? 90000 : 70000,
      totalJobRuntimeMs: i < 5 ? 180000 : 140000,
      workflowQueueWaitMs: 10000,
      conclusion: 'success'
    });
  }
  reports.push({ schemaVersion: 1, kind: 'pull_request_metrics', pullRequestNumber: 42, closedAt: '2026-12-30T10:00:00Z', merged: true, leadTimeMs: 86400000, commitCount: 3, changedFileCount: 5 });
  const result = aggregateEngineeringMetrics(reports);
  const group = result.workflowGroups[0];
  assert.equal(group.trendStatus, 'comparable');
  assert.equal(group.recent.sampleCount, 5);
  assert.equal(group.previous.sampleCount, 5);
  assert.equal(group.changePercent.workflowDuration, -20);
  assert.equal(group.changePercent.wallClock, -22.2);
  assert.equal(result.mergedPullRequests.sampleCount, 1);
  assert.equal(result.mergedPullRequests.selectedWorkLeadTimeSampleCount, 0);
  assert.equal(result.mergedPullRequests.medianSelectedWorkLeadTimeMs, null);
  assert.equal(result.mergedPullRequests.prOpenToMergeSampleCount, 1);
  assert.equal(result.mergedPullRequests.medianPrOpenToMergeMs, 86400000);
});

test('weekly aggregate with insufficient history refuses to claim a trend', () => {
  const result = aggregateEngineeringMetrics([
    { kind: 'workflow_run_metrics', runId: 999, runAttempt: 1, workflowPath: 'ci.yml', eventName: 'pull_request', createdAt: '2026-12-30T00:00:00Z', workflowDurationMs: 100, wallClockMs: 90, totalJobRuntimeMs: 180, workflowQueueWaitMs: 10, conclusion: 'success' }
  ]);
  assert.equal(result.workflowGroups[0].trendStatus, 'insufficient_samples');
  assert.equal(result.workflowGroups[0].previous, null);
  assert.equal(result.workflowGroups[0].changePercent, null);
});

test('aggregate rejects unknown metric report kinds and invalid window sizes', () => {
  assert.throws(() => aggregateEngineeringMetrics([{ kind: 'unknown' }]), /unknown report kind/);
  assert.throws(() => aggregateEngineeringMetrics([{ kind: 'workflow_run_metrics' }], 2), /at least three/);
});

test('metrics workflow expands shell variables in GitHub API request', () => {
  const workflow = fs.readFileSync(new URL('../../../.github/workflows/key-os-engineering-process-metrics.yml', import.meta.url), 'utf8');
  assert.match(workflow, /repos\/\$\{GITHUB_REPOSITORY\}\/actions\/runs\/\$\{RUN_ID\}\/jobs/);
  assert.doesNotMatch(workflow, /\\\$\{(?:GITHUB_REPOSITORY|RUN_ID)\}/);
  const aggregation = fs.readFileSync(new URL('../../../.github/workflows/key-os-engineering-metrics-aggregation.yml', import.meta.url), 'utf8');
  assert.match(aggregation, /gh api [^\n]+ > "\$archive"/);
  assert.doesNotMatch(aggregation, /gh api --output/);
  assert.match(workflow, /workflow-run .*test-reports/);
  assert.match(workflow, /process\.stdout\.write\(a\.id \+ " " \+ a\.name \+ "\\n"\)/);
});

test('test-impact comparisons keep pull_request and push runs for the same SHA separate', () => {
  const headSha = 'b'.repeat(40);
  const baseSha = 'a'.repeat(40);
  const plan = {
    baseSha,
    changedPathCount: 1,
    recommendedAutomaticWorkflows: [
      '.github/workflows/engineering-contract-gate.yml',
      '.github/workflows/key-os-source-tree-ci.yml'
    ],
    recommendedTestSuites: [],
    recommendedTestTargets: [{
      execution: 'report_only',
      suite: 'node-unit',
      runtimeLabel: 'Node 22.23.4',
      testFiles: ['scripts/ci/tests/engineering-metrics.test.mjs']
    }],
    recommendedChecks: [{
      automatic: true,
      workflow: '.github/workflows/key-os-source-tree-ci.yml',
      job: 'baseline'
    }]
  };
  const workflow = (runId, eventName, workflowPath, testImpactPlan = null, testSuites = [], jobs = []) => ({
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId,
    runAttempt: 1,
    workflowPath,
    eventName,
    headSha,
    createdAt: '2026-12-31T08:00:00Z',
    workflowDurationMs: 1000,
    wallClockMs: 900,
    totalJobRuntimeMs: 900,
    workflowQueueWaitMs: 100,
    conclusion: 'success',
    testSuites,
    jobs,
    testImpactPlan
  });
  const result = aggregateEngineeringMetrics([
    workflow(1, 'pull_request', '.github/workflows/engineering-contract-gate.yml', plan),
    workflow(2, 'push', '.github/workflows/key-os-source-tree-ci.yml', null, [{
      suite: 'node-unit',
      runtimeLabel: 'Node 22.23.4',
      fileInventoryComplete: true,
      testFiles: ['scripts/ci/tests/engineering-metrics.test.mjs']
    }], [{
      name: 'Source integrity, unit tests and build',
      startedAt: '2026-12-31T08:00:00Z',
      conclusion: 'success'
    }])
  ]);
  const comparison = result.testImpactPlanComparisons.samples[0];
  assert.equal(comparison.eventName, 'pull_request');
  assert.deepEqual(comparison.missedRecommendedWorkflows, [
    '.github/workflows/key-os-source-tree-ci.yml'
  ]);
  assert.equal(comparison.matchedWorkflowCount, 1);
  assert.equal(comparison.recall, 0.5);
  const targetComparison = result.testTargetInventoryComparisons.samples[0];
  assert.equal(targetComparison.eventName, 'pull_request');
  assert.equal(targetComparison.status, 'inventory_incomplete');
  assert.deepEqual(targetComparison.missingTargetSuiteInventories, ['node-unit|Node 22.23.4']);
  const jobComparison = result.testImpactPlanComparisons.jobLevelSamples[0];
  assert.equal(jobComparison.eventName, 'pull_request');
  assert.deepEqual(jobComparison.missedRecommendedChecks, [
    '.github/workflows/key-os-source-tree-ci.yml:baseline'
  ]);
});

test('planner precision and recall aggregates are arithmetic means, not medians', () => {
  const contractWorkflow = '.github/workflows/engineering-contract-gate.yml';
  const sourceWorkflow = '.github/workflows/key-os-source-tree-ci.yml';
  const reports = [];
  for (let index = 0; index < 3; index++) {
    const headSha = 'c'.repeat(39) + (index + 1).toString(16);
    const plan = {
      baseSha: 'a'.repeat(40),
      changedPathCount: 1,
      recommendedAutomaticWorkflows: [contractWorkflow, sourceWorkflow],
      recommendedTestSuites: [],
      recommendedTestTargets: [],
      recommendedChecks: []
    };
    const common = {
      schemaVersion: 1,
      kind: 'workflow_run_metrics',
      runAttempt: 1,
      eventName: 'pull_request',
      headSha,
      createdAt: new Date(Date.UTC(2026, 11, 20 + index)).toISOString(),
      workflowDurationMs: 1000,
      wallClockMs: 900,
      totalJobRuntimeMs: 900,
      workflowQueueWaitMs: 100,
      conclusion: 'success',
      testSuites: []
    };
    reports.push({
      ...common,
      runId: 1000 + index,
      workflowPath: contractWorkflow,
      testImpactPlan: plan
    });
    if (index < 2) reports.push({
      ...common,
      runId: 2000 + index,
      workflowPath: sourceWorkflow
    });
  }
  const result = aggregateEngineeringMetrics(reports);
  assert.equal(result.testImpactPlanComparisons.sampleCount, 3);
  assert.equal(result.testImpactPlanComparisons.meanRecall, 0.833);
  assert.equal(result.testImpactPlanComparisons.meanPrecision, 1);
});

test('test-impact comparisons keep same-SHA pull requests separate', () => {
  const headSha = 'd'.repeat(40);
  const contractWorkflow = '.github/workflows/engineering-contract-gate.yml';
  const sourceWorkflow = '.github/workflows/key-os-source-tree-ci.yml';
  const localAdminWorkflow = '.github/workflows/local-admin-auth-ui.yml';
  const makePlan = (baseSha, workflow, job) => ({
    baseSha,
    changedPathCount: 1,
    recommendedAutomaticWorkflows: [contractWorkflow, workflow],
    recommendedTestSuites: [],
    recommendedTestTargets: [],
    recommendedChecks: [{ automatic: true, workflow, job }]
  });
  const workflow = (runId, prNumber, workflowPath, testImpactPlan = null, jobs = []) => ({
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId,
    runAttempt: 1,
    workflowPath,
    eventName: 'pull_request',
    eventPullRequestNumbers: [prNumber],
    pullRequestNumbers: [prNumber],
    headSha,
    createdAt: '2026-12-31T08:00:00Z',
    workflowDurationMs: 1000,
    wallClockMs: 900,
    totalJobRuntimeMs: 900,
    workflowQueueWaitMs: 100,
    conclusion: 'success',
    testSuites: [],
    jobs,
    testImpactPlan
  });
  const result = aggregateEngineeringMetrics([
    workflow(1, 101, contractWorkflow, makePlan('a'.repeat(40), sourceWorkflow, 'baseline')),
    workflow(2, 101, sourceWorkflow, null, [{
      name: 'Source integrity, unit tests and build',
      startedAt: '2026-12-31T08:00:00Z',
      conclusion: 'success'
    }]),
    workflow(3, 202, contractWorkflow, makePlan('b'.repeat(40), localAdminWorkflow, 'local-admin-tests')),
    workflow(4, 202, localAdminWorkflow, null, [{
      name: 'Local Admin auth proxy and UI tests',
      startedAt: '2026-12-31T08:00:00Z',
      conclusion: 'success'
    }])
  ]);
  const workflowComparisons = result.testImpactPlanComparisons.samples;
  assert.equal(workflowComparisons.length, 2);
  assert.deepEqual(workflowComparisons.map(item => item.pullRequestNumbers), [[101], [202]]);
  assert.deepEqual(workflowComparisons.map(item => item.recall), [1, 1]);
  const jobComparisons = result.testImpactPlanComparisons.jobLevelSamples;
  assert.equal(jobComparisons.length, 2);
  assert.deepEqual(jobComparisons.map(item => item.pullRequestNumbers), [[101], [202]]);
  assert.deepEqual(jobComparisons.map(item => item.missedRecommendedChecks), [[], []]);
});


test('flaky and duplicate-execution telemetry isolate event and pull-request identities', () => {
  const headSha = 'e'.repeat(40);
  const workflow = (runId, eventName, prNumber, outcome) => ({
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId,
    runAttempt: 1,
    workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
    workflowName: 'KEY OS source tree CI',
    workflowId: 500,
    workflowAndEvent: '.github/workflows/key-os-source-tree-ci.yml|' + eventName,
    eventName,
    eventPullRequestNumbers: eventName === 'pull_request' ? [prNumber] : [],
    pullRequestNumbers: eventName === 'pull_request' ? [prNumber] : [],
    headSha,
    createdAt: new Date(Date.UTC(2026, 11, 31, 8, runId)).toISOString(),
    workflowDurationMs: 1000,
    wallClockMs: 900,
    totalJobRuntimeMs: 900,
    workflowQueueWaitMs: 100,
    conclusion: 'success',
    testReportCoverage: { complete: true },
    testSuites: [{
      suite: 'event-core-unit-contract',
      runtimeLabel: '22.23.4',
      jobKey: 'event-core',
      jobName: 'Event Core unit tests',
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity: 'test-identity-digest', outcome }],
      fileInventoryComplete: true,
      testFiles: ['tests/event-core/example.test.mjs']
    }]
  });
  const result = aggregateEngineeringMetrics([
    workflow(1, 'pull_request', 101, 'failed'),
    workflow(2, 'push', 101, 'passed'),
    workflow(3, 'pull_request', 202, 'passed')
  ]);
  assert.equal(result.telemetryAvailability.flakyTestRate.comparableTestIdentityCount, 0);
  assert.equal(result.telemetryAvailability.flakyTestRate.flakyTestIdentityCount, 0);
  assert.equal(result.duplicateTestExecution.repeatedInventoryGroupCount, 0);
  assert.equal(result.duplicateTestExecution.candidateDuplicateExecutionCount, 0);
  assert.equal(result.testIdentityOverlap.repeatedTestIdentityCount, 0);
});


test('test identity overlap is partial when an expected report is incomplete', () => {
  const headSha = 'c'.repeat(40);
  const complete = {
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId: 811,
    runAttempt: 1,
    workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
    workflowName: 'KEY OS source tree CI',
    eventName: 'pull_request',
    eventPullRequestNumbers: [549],
    pullRequestNumbers: [549],
    headSha,
    createdAt: '2026-12-31T08:00:00Z',
    conclusion: 'success',
    testReportCoverage: { complete: true },
    testSuites: [{
      suite: 'event-core-unit-contract',
      runtimeLabel: '22.23.4',
      jobKey: 'event-core',
      jobName: 'Event Core unit tests',
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity: 'tests/shared.test.mjs::0::' + 'd'.repeat(64), outcome: 'passed' }]
    }]
  };
  const incomplete = {
    ...complete,
    runId: 812,
    workflowPath: '.github/workflows/key-os-lead-record-workspace.yml',
    testReportCoverage: { complete: false },
    testSuites: []
  };
  const result = aggregateEngineeringMetrics([complete, incomplete]);
  assert.equal(result.testIdentityOverlap.status, 'partial');
  assert.equal(result.testIdentityOverlap.completeTestIdentityReportCount, 1);
  assert.equal(result.testIdentityOverlap.incompleteTestIdentityReportCount, 1);
  assert.equal(result.testIdentityOverlap.completeTestIdentityExecutionCount, 1);
  assert.equal(result.testIdentityOverlap.repeatedTestIdentityCount, 0);
});


test('cross-workflow test identity overlap exposes PR-scoped subset evidence', () => {
  const headSha = 'a'.repeat(40);
  const sharedIdentity = 'tests/shared.test.mjs::0::' + 'b'.repeat(64);
  const workflow = (runId, workflowPath, eventName, prNumber, runtimeLabel, testFiles) => ({
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId,
    runAttempt: 1,
    workflowPath,
    workflowName: workflowPath,
    workflowId: runId,
    eventName,
    eventPullRequestNumbers: eventName === 'pull_request' ? [prNumber] : [],
    pullRequestNumbers: eventName === 'pull_request' ? [prNumber] : [],
    headSha,
    createdAt: new Date(Date.UTC(2026, 11, 31, 8, runId % 60)).toISOString(),
    workflowDurationMs: 1000,
    wallClockMs: 900,
    totalJobRuntimeMs: 900,
    workflowQueueWaitMs: 100,
    conclusion: 'success',
    testReportCoverage: { complete: true },
    testSuites: [{
      suite: 'focused-suite-' + runId,
      runtimeLabel,
      jobKey: 'job-' + runId,
      jobName: 'Focused test job',
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity: sharedIdentity, outcome: 'passed' }],
      fileInventoryComplete: true,
      testFiles
    }]
  });
  const result = aggregateEngineeringMetrics([
    workflow(801, '.github/workflows/key-os-source-tree-ci.yml', 'pull_request', 549, '22.23.4',
      ['tests/shared.test.mjs', 'tests/other.test.mjs']),
    workflow(802, '.github/workflows/key-os-lead-record-workspace.yml', 'pull_request', 549, '22.23.4',
      ['tests/shared.test.mjs']),
    workflow(803, '.github/workflows/key-os-lead-operational-status.yml', 'pull_request', 550, '22.23.4',
      ['tests/shared.test.mjs']),
    workflow(804, '.github/workflows/key-os-local-admin-auth-ui.yml', 'push', 549, '22.23.4',
      ['tests/shared.test.mjs']),
    workflow(805, '.github/workflows/key-os-local-admin-auth-ui.yml', 'pull_request', 549, '24',
      ['tests/shared.test.mjs'])
  ]);
  const overlap = result.testIdentityOverlap;
  assert.equal(overlap.status, 'measured');
  assert.equal(overlap.completeTestIdentityExecutionCount, 5);
  assert.equal(overlap.repeatedTestIdentityCount, 1);
  assert.equal(overlap.candidateRepeatedTestExecutionCount, 1);
  assert.equal(overlap.candidateRepeatedTestExecutionRatio, 0.2);
  assert.equal(overlap.sampleCount, 1);
  assert.deepEqual(overlap.samples, [{
    headSha,
    eventName: 'pull_request',
    pullRequestNumbers: [549],
    runtimeLabel: '22.23.4',
    testIdentity: sharedIdentity,
    file: 'tests/shared.test.mjs',
    executionCount: 2,
    duplicateExecutionCount: 1,
    outcomeCounts: { passed: 2, failed: 0 },
    executions: [
      {
        runId: 802,
        jobKey: 'job-802',
        workflowPath: '.github/workflows/key-os-lead-record-workspace.yml',
        suite: 'focused-suite-802',
        outcome: 'passed'
      },
      {
        runId: 801,
        jobKey: 'job-801',
        workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
        suite: 'focused-suite-801',
        outcome: 'passed'
      }
    ]
  }]);
});


test('duplicate-execution telemetry exposes bounded exact-inventory samples', () => {
  const headSha = 'f'.repeat(40);
  const workflow = (runId, workflowPath) => ({
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId,
    runAttempt: 1,
    workflowPath,
    workflowName: 'Lead assignment workflow',
    workflowId: runId,
    eventName: 'pull_request',
    eventPullRequestNumbers: [549],
    pullRequestNumbers: [549],
    headSha,
    createdAt: new Date(Date.UTC(2026, 11, 31, 8, runId)).toISOString(),
    workflowDurationMs: 1000,
    wallClockMs: 900,
    totalJobRuntimeMs: 900,
    workflowQueueWaitMs: 100,
    conclusion: 'success',
    testReportCoverage: { complete: true },
    testSuites: [{
      suite: 'lead-assignment-unit-contract',
      runtimeLabel: '22.23.4',
      jobKey: 'lead-assignment',
      jobName: 'Lead assignment unit tests',
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity: 'test-identity-digest', outcome: 'passed' }],
      fileInventoryComplete: true,
      testFiles: ['tests/repository.test.mjs']
    }]
  });
  const result = aggregateEngineeringMetrics([
    workflow(701, '.github/workflows/key-os-first-crm-cycle-integration.yml'),
    workflow(702, '.github/workflows/key-os-lead-assignment-spike.yml')
  ]);
  const duplicate = result.duplicateTestExecution;
  assert.equal(duplicate.status, 'measured');
  assert.equal(duplicate.completeSuiteExecutionCount, 2);
  assert.equal(duplicate.repeatedInventoryGroupCount, 1);
  assert.equal(duplicate.candidateDuplicateExecutionCount, 1);
  assert.equal(duplicate.sampleCount, 1);
  assert.equal(duplicate.sampleLimit, 25);
  assert.deepEqual(duplicate.samples, [{
    headSha,
    eventName: 'pull_request',
    pullRequestNumbers: [549],
    suite: 'lead-assignment-unit-contract',
    runtimeLabel: '22.23.4',
    testFiles: ['tests/repository.test.mjs'],
    executionCount: 2,
    duplicateExecutionCount: 1,
    executions: [
      {
        runId: 701,
        jobKey: 'lead-assignment',
        workflowPath: '.github/workflows/key-os-first-crm-cycle-integration.yml'
      },
      {
        runId: 702,
        jobKey: 'lead-assignment',
        workflowPath: '.github/workflows/key-os-lead-assignment-spike.yml'
      }
    ]
  }]);
});


test('focused CRM workflow outcome reports require every declared suite/runtime pair', () => {
  const cases = [
    {
      path: '.github/workflows/key-os-lead-record-workspace.yml',
      suites: ['lead-record-event-core-contract', 'lead-record-local-admin-contract']
    },
    {
      path: '.github/workflows/lead-operational-status.yml',
      suites: ['lead-operational-event-core-contract', 'lead-operational-local-admin-contract']
    },
    {
      path: '.github/workflows/local-admin-auth-ui.yml',
      suites: ['local-admin-auth-idempotency', 'local-admin-auth-contract']
    }
  ];
  for (const [index, item] of cases.entries()) {
    const event = { workflow_run: {
      id: 900 + index,
      run_attempt: 1,
      name: 'Focused CRM workflow',
      path: item.path,
      workflow_id: 900 + index,
      event: 'pull_request',
      head_sha: sha,
      status: 'completed',
      conclusion: 'success',
      created_at: '2026-12-31T08:00:00Z',
      run_started_at: '2026-12-31T08:00:01Z',
      updated_at: '2026-12-31T08:00:02Z',
      pull_requests: [{ number: 55 }]
    }};
    const jobs = { total_count: 1, jobs: [{
      id: 900 + index,
      name: 'Focused CRM test job',
      status: 'completed',
      conclusion: 'success',
      created_at: '2026-12-31T08:00:00Z',
      started_at: '2026-12-31T08:00:01Z',
      completed_at: '2026-12-31T08:00:02Z'
    }]};
    const missing = summarizeWorkflowRun(event, jobs);
    assert.equal(missing.testReportCoverage.status, 'incomplete');
    assert.deepEqual(missing.testReportCoverage.missing,
      item.suites.map(suite => suite + '|22.23.4'));
    const reports = item.suites.map((suite, suiteIndex) => ({
      suite,
      runtimeLabel: '22.23.4',
      jobKey: 'focused-test-job',
      jobName: 'Focused CRM test job',
      nodeVersion: 'v22.23.4',
      durationMs: 100,
      testCount: 1,
      passedCount: 1,
      failedCount: 0,
      failureIdentityDigests: [],
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity: suite + '::' + suiteIndex, outcome: 'passed' }],
      testFiles: ['tests/example.test.mjs'],
      fileInventoryComplete: true
    }));
    const complete = summarizeWorkflowRun(event, jobs, reports);
    assert.equal(complete.testReportCoverage.status, 'complete');
    assert.equal(complete.testReportCoverage.expectedCount, 2);
    assert.deepEqual(complete.testReportCoverage.missing, []);
    assert.deepEqual(complete.testReportCoverage.unexpected, []);
  }
});


test('lead-assignment workflow reports are mandatory for complete focused-run telemetry', () => {
  const paths = [
    '.github/workflows/key-os-first-crm-cycle-integration.yml',
    '.github/workflows/key-os-lead-assignment-spike.yml'
  ];
  const jobs = {
    total_count: 1,
    jobs: [{
      id: 1,
      name: 'lead-assignment',
      status: 'completed',
      conclusion: 'success',
      created_at: '2026-12-31T08:00:00Z',
      started_at: '2026-12-31T08:00:01Z',
      completed_at: '2026-12-31T08:00:02Z'
    }]
  };
  const report = {
    suite: 'lead-assignment-unit-contract',
    runtimeLabel: '22.23.4',
    jobKey: 'lead-assignment',
    jobName: 'Lead assignment unit tests',
    nodeVersion: 'v22.23.4',
    durationMs: 100,
    testCount: 2,
    passedCount: 2,
    failedCount: 0,
    failureIdentityDigests: [],
    testOutcomeInventoryComplete: true,
    testOutcomes: [
      { identity: 'test-one', outcome: 'passed' },
      { identity: 'test-two', outcome: 'passed' }
    ],
    testFiles: ['tests/repository.test.mjs'],
    fileInventoryComplete: true
  };
  for (const [index, path] of paths.entries()) {
    const event = {
      workflow_run: {
        id: 700 + index,
        run_attempt: 1,
        name: 'Lead assignment test workflow',
        path,
        workflow_id: 700 + index,
        event: 'pull_request',
        head_sha: sha,
        status: 'completed',
        conclusion: 'success',
        created_at: '2026-12-31T08:00:00Z',
        run_started_at: '2026-12-31T08:00:01Z',
        updated_at: '2026-12-31T08:00:02Z',
        pull_requests: [{ number: 55 }]
      }
    };
    const missing = summarizeWorkflowRun(event, jobs);
    assert.equal(missing.testReportCoverage.status, 'incomplete');
    assert.deepEqual(missing.testReportCoverage.missing, ['lead-assignment-unit-contract|22.23.4']);
    const complete = summarizeWorkflowRun(event, jobs, [report]);
    assert.equal(complete.testReportCoverage.status, 'complete');
    assert.deepEqual(complete.testReportCoverage.missing, []);
    assert.deepEqual(complete.testReportCoverage.unexpected, []);
  }
});
