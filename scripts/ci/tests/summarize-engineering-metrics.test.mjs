import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  summarizeWorkflowRun,
  summarizePullRequest,
  aggregateEngineeringMetrics,
  readMetricReports,
  summarizeTestReports,
  summarizeTestImpactPlan
} from '../summarize-engineering-metrics.mjs';

const sha = 'a'.repeat(40);
const baseTime = Date.parse('2026-12-01T10:00:00.000Z');
const iso = value => new Date(value).toISOString();

function workflowEvent(overrides = {}) {
  return {
    workflow_run: {
      id: 101,
      run_attempt: 1,
      name: 'KEY OS CI tooling checks',
      path: '.github/workflows/key-os-ci-tools.yml',
      workflow_id: 501,
      event: 'pull_request',
      head_branch: 'feat/example',
      head_sha: sha,
      html_url: 'https://github.com/example/repo/actions/runs/101',
      status: 'completed',
      conclusion: 'success',
      created_at: iso(baseTime),
      run_started_at: iso(baseTime + 10_000),
      updated_at: iso(baseTime + 40_000),
      pull_requests: [{ number: 12 }],
      ...overrides
    }
  };
}

function jobsPayload(overrides = {}) {
  return {
    total_count: 2,
    jobs: [
      {
        id: 1,
        name: 'lint',
        status: 'completed',
        conclusion: 'success',
        created_at: iso(baseTime + 10_000),
        started_at: iso(baseTime + 12_000),
        completed_at: iso(baseTime + 22_000)
      },
      {
        id: 2,
        name: 'unit tests',
        status: 'completed',
        conclusion: 'success',
        created_at: iso(baseTime + 11_000),
        started_at: iso(baseTime + 13_000),
        completed_at: iso(baseTime + 40_000)
      }
    ],
    ...overrides
  };
}

test('workflow metrics preserve run identity, job outcomes and timing without logs', () => {
  const report = summarizeWorkflowRun(workflowEvent(), jobsPayload());
  assert.equal(report.runId, 101);
  assert.equal(report.headSha, sha);
  assert.deepEqual(report.pullRequestNumbers, [12]);
  assert.equal(report.workflowQueueWaitMs, 10_000);
  assert.equal(report.workflowDurationMs, 30_000);
  assert.equal(report.wallClockMs, 28_000);
  assert.equal(report.totalJobRuntimeMs, 37_000);
  assert.equal(report.successfulJobs, 2);
  assert.equal(report.failedJobs, 0);
  assert.equal(report.jobs[1].durationMs, 27_000);
  assert.equal(Object.hasOwn(report.jobs[0], 'steps'), false);
  assert.equal(Object.hasOwn(report.jobs[0], 'logs'), false);
});

test('workflow metrics enrich empty workflow_run pull_requests from the commit association response', () => {
  const report = summarizeWorkflowRun(
    workflowEvent({ pull_requests: [] }),
    jobsPayload(),
    [],
    null,
    { status: 'commit_api', pullRequests: [{ number: 525 }, { number: 525 }, { number: 526 }] }
  );
  assert.deepEqual(report.pullRequestNumbers, [525, 526]);
  assert.equal(report.pullRequestAssociationStatus, 'commit_api');
});

test('workflow metrics preserve event associations when commit lookup is unavailable', () => {
  const report = summarizeWorkflowRun(
    workflowEvent(),
    jobsPayload(),
    [],
    null,
    { status: 'unavailable', pullRequests: [] }
  );
  assert.deepEqual(report.pullRequestNumbers, [12]);
  assert.equal(report.pullRequestAssociationStatus, 'event_payload');
});

test('workflow metrics explicitly record unavailable PR association evidence', () => {
  const report = summarizeWorkflowRun(
    workflowEvent({ pull_requests: [] }),
    jobsPayload(),
    [],
    null,
    { status: 'unavailable', pullRequests: [] }
  );
  assert.deepEqual(report.pullRequestNumbers, []);
  assert.equal(report.pullRequestAssociationStatus, 'unavailable');
});

test('workflow metrics reject incomplete or non-terminal run/job evidence', () => {
  assert.throws(() => summarizeWorkflowRun({}, jobsPayload()), /payload is missing/);
  assert.throws(() => summarizeWorkflowRun(workflowEvent({ status: 'in_progress' }), jobsPayload()), /must be completed/);
  assert.throws(() => summarizeWorkflowRun(workflowEvent({ head_sha: 'short' }), jobsPayload()), /full 40-character SHA/);
  assert.throws(() => summarizeWorkflowRun(workflowEvent(), { jobs: [] }), /no job metadata/);
  assert.throws(() => summarizeWorkflowRun(workflowEvent(), jobsPayload({ total_count: 3 })), /metadata is incomplete/);
  assert.throws(() => summarizeWorkflowRun(workflowEvent(), jobsPayload({ total_count: 1, jobs: [{ ...jobsPayload().jobs[0], status: 'in_progress' }] })), /not terminal/);
});

test('workflow metrics reject negative time intervals and count cancelled/skipped jobs', () => {
  assert.throws(() => summarizeWorkflowRun(workflowEvent({ run_started_at: iso(baseTime - 1) }), jobsPayload()), /negative/);
  const payload = jobsPayload();
  payload.jobs[0].conclusion = 'cancelled';
  payload.jobs[1].conclusion = 'skipped';
  const report = summarizeWorkflowRun(workflowEvent(), payload);
  assert.equal(report.cancelledJobs, 1);
  assert.equal(report.skippedJobs, 1);
  assert.equal(report.successfulJobs, 0);
});

test('pull request metrics capture merge lead time and change size', () => {
  const report = summarizePullRequest({
    action: 'closed',
    pull_request: {
      number: 44,
      merged: true,
      body: '- Work start (UTC): ' + iso(baseTime),
      created_at: iso(baseTime + 10_000),
      closed_at: iso(baseTime + 90_000),
      merged_at: iso(baseTime + 80_000),
      merge_commit_sha: sha,
      commits: 4,
      changed_files: 7,
      additions: 210,
      deletions: 35
    }
  });
  assert.equal(report.selectedAt, iso(baseTime));
  assert.equal(report.selectedWorkLeadTimeMs, 80_000);
  assert.equal(report.prOpenToMergeMs, 70_000);
  assert.equal(report.workLeadTimeStatus, 'measured');
  assert.equal(report.commitCount, 4);
  assert.equal(report.changedFileCount, 7);
  assert.equal(report.additions, 210);
});

test('pull request metrics reject invalid work-start timestamps and duplicate fields', () => {
  const base = { action: 'closed', pull_request: {
    number: 44, merged: true, created_at: iso(baseTime), closed_at: iso(baseTime + 90_000),
    merged_at: iso(baseTime + 80_000), merge_commit_sha: sha, commits: 1, changed_files: 1
  }};
  assert.throws(() => summarizePullRequest({ ...base, pull_request: { ...base.pull_request, body: '- Work start (UTC): 2026-12-01T10:00:00+02:00' } }), /valid UTC ISO-8601/);
  assert.throws(() => summarizePullRequest({ ...base, pull_request: { ...base.pull_request, body: '- Work start (UTC): ' + iso(baseTime) + '\n- Work start (UTC): ' + iso(baseTime) } }), /multiple Work start/);
  assert.throws(() => summarizePullRequest({ ...base, pull_request: { ...base.pull_request, body: '- Work start (UTC): ' + iso(baseTime + 1) } }), /later than pull request creation/);
});

test('pull request metrics reject invalid event, missing merge time and inconsistent merge state', () => {
  const event = {
    action: 'closed',
    pull_request: {
      number: 44, merged: true, created_at: iso(baseTime),
      closed_at: iso(baseTime + 90_000), merged_at: null, merge_commit_sha: sha
    }
  };
  assert.throws(() => summarizePullRequest({ ...event, action: 'opened' }), /closed event/);
  assert.throws(() => summarizePullRequest(event), /no merged_at/);
  assert.throws(() => summarizePullRequest({
    action: 'closed',
    pull_request: { ...event.pull_request, merged: false, merged_at: iso(baseTime + 80_000) }
  }), /unexpectedly has merged_at/);
});

test('aggregation compares like-for-like workflow/event windows and withholds premature trends', () => {
  const reports = [];
  for (let index = 0; index < 8; index += 1) {
    const start = baseTime + index * 86_400_000;
    reports.push({
      schemaVersion: 1,
      kind: 'workflow_run_metrics',
      runId: 200 + index,
      runAttempt: 1,
      workflowPath: '.github/workflows/key-os-ci-tools.yml',
      workflowName: 'CI tooling',
      eventName: 'pull_request',
      createdAt: iso(start),
      conclusion: 'success',
      workflowDurationMs: index < 5 ? 100_000 : 80_000,
      wallClockMs: index < 5 ? 90_000 : 70_000,
      totalJobRuntimeMs: index < 5 ? 110_000 : 90_000,
      workflowQueueWaitMs: 5_000
    });
  }
  reports.push({
    schemaVersion: 1, kind: 'pull_request_metrics', pullRequestNumber: 77,
    closedAt: iso(baseTime + 10 * 86_400_000), merged: true,
    leadTimeMs: 3600_000, commitCount: 3, changedFileCount: 5
  });
  const result = aggregateEngineeringMetrics(reports, 3);
  assert.equal(result.workflowGroups.length, 1);
  assert.equal(result.workflowGroups[0].trendStatus, 'comparable');
  assert.equal(result.workflowGroups[0].recent.sampleCount, 3);
  assert.equal(result.workflowGroups[0].changePercent.workflowDuration, -20);
  assert.equal(result.mergedPullRequests.sampleCount, 1);
  assert.equal(result.mergedPullRequests.selectedWorkLeadTimeSampleCount, 0);
  assert.equal(result.mergedPullRequests.medianSelectedWorkLeadTimeMs, null);
  assert.equal(result.mergedPullRequests.prOpenToMergeSampleCount, 1);
  assert.equal(result.mergedPullRequests.medianPrOpenToMergeMs, 3600_000);
  assert.equal(aggregateEngineeringMetrics(reports.slice(0, 4), 3).workflowGroups[0].trendStatus, 'insufficient_samples');
});

test('aggregation reports selected-work lead time separately from PR open-to-merge duration', () => {
  const result = aggregateEngineeringMetrics([{
    kind: 'pull_request_metrics', pullRequestNumber: 91, merged: true,
    closedAt: iso(baseTime + 120_000), selectedAt: iso(baseTime),
    selectedWorkLeadTimeMs: 120_000, prOpenToMergeMs: 60_000,
    commitCount: 2, changedFileCount: 3
  }]);
  assert.equal(result.mergedPullRequests.sampleCount, 1);
  assert.equal(result.mergedPullRequests.selectedWorkLeadTimeSampleCount, 1);
  assert.equal(result.mergedPullRequests.medianSelectedWorkLeadTimeMs, 120_000);
  assert.equal(result.mergedPullRequests.prOpenToMergeSampleCount, 1);
  assert.equal(result.mergedPullRequests.medianPrOpenToMergeMs, 60_000);
});


test('aggregation measures complete-inventory duplicate candidates and runner minutes per merged PR', () => {
  const makeRun = (runId, workflowPath, testFiles, totalJobRuntimeMs, createdOffset, runAttempt = 1) => ({
    kind: 'workflow_run_metrics',
    runId,
    runAttempt,
    workflowPath,
    workflowName: workflowPath,
    eventName: 'pull_request',
    headSha: sha,
    createdAt: iso(baseTime + createdOffset),
    conclusion: 'success',
    workflowDurationMs: totalJobRuntimeMs,
    wallClockMs: totalJobRuntimeMs,
    totalJobRuntimeMs,
    workflowQueueWaitMs: 0,
    pullRequestNumbers: [88],
    jobs: [],
    testSuites: [{
      suite: 'event-core-unit-contract',
      runtimeLabel: '22.23.4',
      jobKey: workflowPath,
      jobName: workflowPath,
      durationMs: 100,
      testCount: 10,
      passedCount: 10,
      failedCount: 0,
      failureIdentityDigests: [],
      testFiles,
      fileInventoryComplete: true
    }]
  });
  const pr = {
    kind: 'pull_request_metrics',
    pullRequestNumber: 88,
    merged: true,
    createdAt: iso(baseTime),
    closedAt: iso(baseTime + 300_000),
    mergedAt: iso(baseTime + 300_000),
    selectedWorkLeadTimeMs: 300_000,
    prOpenToMergeMs: 300_000,
    mergeCommitSha: 'b'.repeat(40),
    commitCount: 2,
    changedFileCount: 3
  };
  const result = aggregateEngineeringMetrics([
    makeRun(201, '.github/workflows/key-os-source-tree-ci.yml', ['tests/a.test.mjs', 'tests/b.test.mjs'], 60_000, 1_000),
    makeRun(202, '.github/workflows/key-os-first-crm-cycle-integration.yml', ['tests/b.test.mjs', 'tests/a.test.mjs'], 120_000, 2_000),
    makeRun(203, '.github/workflows/local-admin-auth-ui.yml', ['tests/c.test.mjs'], 30_000, 3_000),
    makeRun(201, '.github/workflows/key-os-source-tree-ci.yml', ['tests/a.test.mjs', 'tests/b.test.mjs'], 60_000, 4_000, 2),
    pr
  ], 3);
  assert.equal(result.duplicateTestExecution.status, 'measured');
  assert.equal(result.duplicateTestExecution.completeSuiteExecutionCount, 3);
  assert.equal(result.duplicateTestExecution.repeatedInventoryGroupCount, 1);
  assert.equal(result.duplicateTestExecution.candidateDuplicateExecutionCount, 1);
  assert.equal(result.duplicateTestExecution.candidateDuplicateExecutionRatio, 0.333);
  assert.equal(result.runnerMinutesPerMergedPullRequest.status, 'measured_proxy');
  assert.equal(result.runnerMinutesPerMergedPullRequest.sampleCount, 1);
  assert.equal(result.runnerMinutesPerMergedPullRequest.samples[0].runnerMinutes, 4.5);
  assert.equal(result.runnerMinutesPerMergedPullRequest.samples[0].workflowRunCount, 3);
  assert.equal(result.runnerMinutesPerMergedPullRequest.samples[0].workflowAttemptCount, 4);
  assert.equal(result.pullRequestAssociation.status, 'measured');
  assert.equal(result.pullRequestAssociation.associatedWorkflowAttemptCount, 4);
  assert.equal(result.workflowReruns.rerunRunCount, 1);
  assert.equal(result.workflowReruns.rerunRate, 0.333);
  assert.equal(result.telemetryAvailability.flakyTestRate.status, 'insufficient_evidence');
  assert.equal(result.telemetryAvailability.prReworkRate.status, 'not_measurable');
});

test('rerun and duplicate-execution metrics explicitly report insufficient evidence when no workflow records exist', () => {
  const result = aggregateEngineeringMetrics([], 3);
  assert.equal(result.duplicateTestExecution.status, 'insufficient_evidence');
  assert.equal(result.workflowReruns.status, 'insufficient_evidence');
  assert.equal(result.workflowReruns.rerunRate, null);
  assert.equal(result.telemetryAvailability.flakyTestRate.status, 'insufficient_evidence');
  assert.equal(result.duplicateTestExecution.candidateDuplicateExecutionRatio, null);
  assert.equal(result.runnerMinutesPerMergedPullRequest.status, 'insufficient_evidence');
  assert.equal(result.runnerMinutesPerMergedPullRequest.medianRunnerMinutes, null);
  assert.equal(result.pullRequestAssociation.status, 'insufficient_evidence');
});

test('aggregation excludes incomplete rerun attempt sequences from the measured rerun rate', () => {
  const result = aggregateEngineeringMetrics([
    { kind: 'workflow_run_metrics', runId: 301, runAttempt: 1, workflowPath: '.github/workflows/key-os-ci-tools.yml', workflowName: 'CI tooling', eventName: 'pull_request', headSha: sha, createdAt: iso(baseTime), conclusion: 'failure', totalJobRuntimeMs: 1000, jobs: [], testSuites: [] },
    { kind: 'workflow_run_metrics', runId: 301, runAttempt: 3, workflowPath: '.github/workflows/key-os-ci-tools.yml', workflowName: 'CI tooling', eventName: 'pull_request', headSha: sha, createdAt: iso(baseTime + 2000), conclusion: 'success', totalJobRuntimeMs: 1000, jobs: [], testSuites: [] }
  ]);
  assert.equal(result.workflowReruns.status, 'insufficient_evidence');
  assert.equal(result.workflowReruns.observedWorkflowRunCount, 1);
  assert.equal(result.workflowReruns.completeWorkflowRunCount, 0);
  assert.equal(result.workflowReruns.incompleteWorkflowRunCount, 1);
  assert.equal(result.workflowReruns.rerunRate, null);
});

test('aggregation rejects unknown records and invalid comparison windows', () => {
  assert.deepEqual(aggregateEngineeringMetrics([]).workflowGroups, []);
  assert.throws(() => aggregateEngineeringMetrics([{ kind: 'unknown' }]), /unknown report kind/);
  assert.throws(() => aggregateEngineeringMetrics([{ kind: 'workflow_run_metrics' }], 2), /at least three samples/);
});

test('aggregation emits an explicit insufficient-data report before the first samples', () => {
  const result = aggregateEngineeringMetrics([], 3);
  assert.deepEqual(result.workflowGroups, []);
  assert.equal(result.mergedPullRequests.sampleCount, 0);
  assert.equal(result.mergedPullRequests.medianLeadTimeMs, null);
});

test('metric artifact reader discovers JSON reports nested in downloaded artifact directories', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-metrics-'));
  try {
    const nested = path.join(root, 'artifact-123');
    fs.mkdirSync(nested);
    fs.writeFileSync(path.join(nested, 'report.json'), JSON.stringify({ kind: 'pull_request_metrics', merged: false }));
    fs.writeFileSync(path.join(root, 'ignore.txt'), 'not json');
    const reports = readMetricReports(root);
    assert.equal(reports.length, 1);
    assert.equal(reports[0].kind, 'pull_request_metrics');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('aggregation deduplicates workflow reruns and repeated PR close events', () => {
  const base = {
    kind: 'workflow_run_metrics',
    runId: 55,
    runAttempt: 1,
    workflowPath: '.github/workflows/key-os-ci-tools.yml',
    workflowName: 'CI tooling',
    eventName: 'push',
    createdAt: iso(baseTime),
    conclusion: 'failure',
    workflowDurationMs: 120_000,
    wallClockMs: 110_000,
    totalJobRuntimeMs: 130_000,
    workflowQueueWaitMs: 5_000
  };
  const retry = {
    ...base,
    runAttempt: 2,
    conclusion: 'success',
    workflowDurationMs: 90_000,
    wallClockMs: 80_000,
    totalJobRuntimeMs: 100_000
  };
  const oldClose = {
    kind: 'pull_request_metrics', pullRequestNumber: 88, merged: false,
    closedAt: iso(baseTime + 10_000), leadTimeMs: null, commitCount: 2, changedFileCount: 3
  };
  const mergedClose = {
    ...oldClose, merged: true, closedAt: iso(baseTime + 20_000),
    leadTimeMs: 80_000, commitCount: 3, changedFileCount: 4
  };
  const result = aggregateEngineeringMetrics([base, retry, oldClose, mergedClose], 3);
  assert.equal(result.workflowGroups[0].sampleCount, 1);
  assert.equal(result.workflowGroups[0].recent.failedRunCount, 0);
  assert.equal(result.mergedPullRequests.sampleCount, 1);
  assert.equal(result.mergedPullRequests.medianLeadTimeMs, 80_000);
  assert.deepEqual(result.workflowReruns, {
    status: 'measured',
    observedWorkflowRunCount: 1,
    completeWorkflowRunCount: 1,
    incompleteWorkflowRunCount: 0,
    observedAttemptCount: 2,
    rerunRunCount: 1,
    additionalAttemptCount: 1,
    rerunRate: 1,
    sampleCount: 1,
    additionalAttemptsObserved: 1,
    rerunRunRate: 1
  });
});

test('workflow metrics ingest only structured test reports from the exact run and preserve failure identities as digests', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-test-metrics-'));
  try {
    const metadata = {
      workflowName: 'KEY OS committed source tree CI',
      workflowFile: 'key-os-source-tree-ci.yml',
      eventName: 'pull_request',
      ref: 'refs/pull/485/merge',
      runId: '101',
      runAttempt: 1,
      headSha: sha,
      testedSha: 'b'.repeat(40),
      jobKey: 'baseline',
      jobName: 'Source integrity, unit tests and build',
      suite: 'event-core-unit-contract',
      runtimeLabel: '24',
      nodeVersion: 'v24.24.0',
      missing: []
    };
    const identityHash = 'c'.repeat(64);
    const identity = 'tests/example.test.mjs::0::' + identityHash;
    const report = [
      { kind: 'run', schemaVersion: 1, metadata },
      { kind: 'failure', identity, identityMissing: false, file: 'tests/example.test.mjs', name: 'example failure', fullName: 'example failure', nesting: 0, fullNameHash: identityHash },
      { kind: 'summary', complete: true, success: false, counts: { tests: 3, failed: 1, passed: 2, cancelled: 0, skipped: 0, todo: 0 }, durationMs: 250, failureRecords: 1, eventIntegrityErrors: [], metadataMissing: [] }
    ].map(item => JSON.stringify(item)).join('\n') + '\n';
    fs.writeFileSync(path.join(root, 'suite.jsonl'), report);
    const summaries = summarizeTestReports(root, { id: 101, run_attempt: 1, head_sha: sha });
    assert.equal(summaries.length, 1);
    assert.equal(summaries[0].durationMs, 250);
    assert.equal(summaries[0].failedCount, 1);
    assert.equal(summaries[0].failureIdentityDigests.length, 1);
    assert.match(summaries[0].failureIdentityDigests[0], /^[a-f0-9]{64}$/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('aggregation reports test suite timing and failure identity changes only after comparable windows exist', () => {
  const reports = Array.from({ length: 6 }, (_, index) => ({
    kind: 'workflow_run_metrics',
    runId: 700 + index,
    runAttempt: 1,
    workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
    workflowName: 'KEY OS committed source tree CI',
    eventName: 'pull_request',
    createdAt: iso(baseTime + index * 86_400_000),
    conclusion: 'success',
    testSuites: [{
      suite: 'event-core-unit-contract',
      runtimeLabel: '24',
      nodeVersion: 'v24.24.0',
      durationMs: index < 3 ? 1000 : 800,
      testCount: 100,
      passedCount: 99,
      failedCount: 1,
      failureIdentityDigests: [index < 3 ? 'a'.repeat(64) : 'b'.repeat(64)]
    }]
  }));
  const result = aggregateEngineeringMetrics(reports, 3);
  assert.equal(result.testSuiteGroups.length, 1);
  assert.equal(result.testSuiteGroups[0].trendStatus, 'comparable');
  assert.equal(result.testSuiteGroups[0].changePercent.duration, -20);
  assert.deepEqual(result.testSuiteGroups[0].failureIdentityDelta, { new: 1, persistent: 0, cleared: 1 });
});

test('test-impact plan rejects unsafe or incomplete report-only target metadata', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-invalid-target-plan-'));
  try {
    fs.writeFileSync(path.join(root, 'test-impact-plan.json'), JSON.stringify({
      schemaVersion: 1, mode: 'observation_only', executionPolicy: 'no_checks_skipped',
      baseSha: sha, changedPaths: ['candidate/example/src/authz.mjs'],
      predictedAutomaticWorkflows: [], recommendedChecks: [],
      recommendedTestTargets: [{
        id: 'bad-target', suite: 'event-core-unit-contract', runtimeLabel: '24',
        testFiles: ['../outside.test.mjs'], sourcePaths: ['candidate/example/src/authz.mjs'],
        execution: 'report_only', automatic: false
      }]
    }));
    assert.throws(() => summarizeTestImpactPlan(root, { head_sha: sha }), /invalid report-only test targets/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('workflow telemetry retains the full-suite test-file inventory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-test-files-'));
  try {
    const reportPath = path.join(root, 'suite.jsonl');
    const metadata = {
      workflowName: 'KEY OS committed source tree CI', workflowFile: 'key-os-source-tree-ci.yml',
      eventName: 'pull_request', ref: 'refs/pull/999/merge', runId: '900', runAttempt: 1,
      headSha: sha, testedSha: sha, jobKey: 'baseline',
      jobName: 'Source integrity, unit tests and build', suite: 'event-core-unit-contract',
      runtimeLabel: '22.23.4', nodeVersion: 'v22.23.4', missing: []
    };
    const records = [
      { kind: 'run', schemaVersion: 1, metadata },
      { kind: 'file', file: 'tests/authz.test.mjs' },
      { kind: 'file', file: 'tests/crm-http.test.mjs' },
      { kind: 'summary', complete: true, success: true,
        counts: { tests: 2, passed: 2, failed: 0, cancelled: 0, skipped: 0, todo: 0 },
        durationMs: 12, failureRecords: 0, fileCount: 2, fileInventoryComplete: true,
        duplicateIdentities: [], eventIntegrityErrors: [], metadataMissing: [], reason: null }
    ];
    fs.writeFileSync(reportPath, records.map(item => JSON.stringify(item)).join('\n') + '\n');
    const reports = summarizeTestReports(root, { id: 900, run_attempt: 1, head_sha: sha });
    assert.equal(reports.length, 1);
    assert.deepEqual(reports[0].testFiles, ['tests/authz.test.mjs', 'tests/crm-http.test.mjs']);
    assert.equal(reports[0].fileInventoryComplete, true);
    assert.equal(reports[0].jobKey, 'baseline');
    assert.equal(reports[0].jobName, 'Source integrity, unit tests and build');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('test impact plan is validated and workflow recommendations are compared with actual runs by source SHA', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-impact-plan-'));
  try {
    const plan = {
      schemaVersion: 1,
      mode: 'observation_only',
      executionPolicy: 'no_checks_skipped',
      baseSha: 'b'.repeat(40),
      changedPaths: ['candidate/example/src/file.mjs'],
      requiredRiskTiers: ['L0', 'L1'],
      predictedAutomaticWorkflows: ['.github/workflows/engineering-contract-gate.yml', '.github/workflows/key-os-source-tree-ci.yml', '.github/workflows/key-os-lead-record-workspace.yml', '.github/workflows/lead-operational-status.yml'],
      recommendedTestTargets: [{ id: 'event-core-crm-http', suite: 'event-core-unit-contract', runtimeLabel: '24', testFiles: ['tests/crm-http.test.mjs', 'tests/http-server.test.mjs'], sourcePaths: ['candidate/example/src/crm-http.mjs'], execution: 'report_only', automatic: false }],
      recommendedChecks: [
        { workflow: '.github/workflows/engineering-contract-gate.yml', job: 'engineering-contract', automatic: true },
        { workflow: '.github/workflows/key-os-source-tree-ci.yml', job: 'baseline', automatic: true },
        { workflow: '.github/workflows/key-os-source-tree-ci.yml', job: 'event-core-postgres16', automatic: true }
      ,{ workflow: '.github/workflows/key-os-lead-record-workspace.yml', job: 'event-core', automatic: true }
      ,{ workflow: '.github/workflows/key-os-lead-record-workspace.yml', job: 'local-admin', automatic: true }
      ,{ workflow: '.github/workflows/lead-operational-status.yml', job: 'focused-acceptance', automatic: true }
      ]
    };
    fs.writeFileSync(path.join(root, 'test-impact-plan.json'), JSON.stringify(plan));
    const impact = summarizeTestImpactPlan(root, { head_sha: sha });
    const base = {
      kind: 'workflow_run_metrics', runAttempt: 1, eventName: 'pull_request',
      headSha: sha, createdAt: iso(baseTime), conclusion: 'success', testSuites: []
    };
    const result = aggregateEngineeringMetrics([
      { ...base, runId: 1, workflowPath: '.github/workflows/engineering-contract-gate.yml', testImpactPlan: impact, jobs: [{ name: 'Engineering contract metadata', startedAt: iso(baseTime), conclusion: 'success' }] },
      { ...base, runId: 2, workflowPath: '.github/workflows/key-os-source-tree-ci.yml', testSuites: [
        { suite: 'event-core-unit-contract', runtimeLabel: '24', fileInventoryComplete: true, testFiles: ['tests/crm-http.test.mjs', 'tests/http-server.test.mjs', 'tests/authz.test.mjs'] },
        { suite: 'local-admin-unit-contract', runtimeLabel: '24', fileInventoryComplete: true, testFiles: ['tests/auth-ui-contract.test.mjs'] }
      ], jobs: [
        { name: 'Source integrity, unit tests and build (24)', startedAt: iso(baseTime), conclusion: 'success' },
        { name: 'Event Core PostgreSQL 16 acceptance from committed source (24)', startedAt: iso(baseTime), conclusion: 'success' },
        { name: 'Local Admin PostgreSQL 16 acceptance from committed source (24)', startedAt: iso(baseTime), conclusion: 'success' }
      ] },
      { ...base, runId: 3, workflowPath: '.github/workflows/key-os-ci-tools.yml', jobs: [{ name: 'CI tooling syntax and contract tests', startedAt: iso(baseTime), conclusion: 'success' }] },
      { ...base, runId: 4, workflowPath: '.github/workflows/key-os-lead-record-workspace.yml', jobs: [
        { name: 'Scoped Event Core read route contracts', startedAt: iso(baseTime), conclusion: 'success' },
        { name: 'Lead record URL, BFF and UI contracts', startedAt: iso(baseTime), conclusion: 'success' }
      ] },
      { ...base, runId: 5, workflowPath: '.github/workflows/lead-operational-status.yml', jobs: [
        { name: 'Focused Event Core, PostgreSQL 16 and Local Admin acceptance', startedAt: iso(baseTime), conclusion: 'success' }
      ] }
    ]);
    const comparison = result.testImpactPlanComparisons.samples[0];
    assert.equal(result.testImpactPlanComparisons.sampleCount, 1);
    assert.equal(comparison.precision, 0.8);
    assert.equal(comparison.recall, 1);
    assert.deepEqual(comparison.unpredictedWorkflowRuns, ['.github/workflows/key-os-ci-tools.yml']);
    assert.equal(comparison.status, 'all_recommended_workflows_observed');
    const targetComparison = result.testTargetInventoryComparisons.samples[0];
    assert.equal(targetComparison.status, 'all_recommended_test_files_present');
    assert.equal(targetComparison.inventoryComplete, true);
    assert.equal(targetComparison.recommendedTestFileCount, 2);
    assert.equal(targetComparison.observedFullSuiteTestFileCount, 3);
    assert.equal(targetComparison.matchedTestFileCount, 2);
    assert.equal(targetComparison.targetFilePresenceRate, 1);
    assert.equal(targetComparison.candidateSubsetRatio, 0.667);
    assert.equal(targetComparison.potentialFileCountReduction, 1);
    const jobComparison = result.testImpactPlanComparisons.jobLevelSamples[0];
    assert.equal(jobComparison.precision, 0.75);
    assert.equal(jobComparison.recall, 1);
    assert.equal(jobComparison.mappingComplete, true);
    assert.deepEqual(jobComparison.unpredictedStartedChecks, [
      '.github/workflows/key-os-ci-tools.yml:ci-tooling',
      '.github/workflows/key-os-source-tree-ci.yml:local-admin-postgres16'
    ]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('source-tree telemetry explicitly reports missing and duplicate test report artifacts', () => {
  const event = workflowEvent({ path: '.github/workflows/key-os-source-tree-ci.yml' });
  const incomplete = summarizeWorkflowRun(event, jobsPayload());
  assert.equal(incomplete.testReportCoverage.status, 'incomplete');
  assert.equal(incomplete.testReportCoverage.expectedCount, 6);
  assert.equal(incomplete.testReportCoverage.actualCount, 0);
  assert.equal(incomplete.testReportCoverage.missing.length, 6);

  const suites = ['local-admin-unit-contract', 'event-core-unit-contract'];
  const runtimes = ['22.23.4', '24', '26'];
  const completeReports = suites.flatMap(suite => runtimes.map(runtimeLabel => ({
    suite, runtimeLabel, nodeVersion: 'v' + runtimeLabel + '.0'
  })));
  const complete = summarizeWorkflowRun(event, jobsPayload(), completeReports);
  assert.equal(complete.testReportCoverage.status, 'complete');
  assert.equal(complete.testReportCoverage.complete, true);

  const duplicate = summarizeWorkflowRun(event, jobsPayload(), [...completeReports, completeReports[0]]);
  assert.equal(duplicate.testReportCoverage.status, 'incomplete');
  assert.deepEqual(duplicate.testReportCoverage.duplicates, ['local-admin-unit-contract|22.23.4']);
});

test('incomplete test report sets are excluded from suite performance and failure trends', () => {
  const incomplete = {
    kind: 'workflow_run_metrics',
    runId: 900,
    runAttempt: 1,
    workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
    workflowName: 'KEY OS committed source tree CI',
    eventName: 'pull_request',
    createdAt: iso(baseTime),
    conclusion: 'success',
    testReportCoverage: { complete: false },
    testSuites: [{
      suite: 'event-core-unit-contract', runtimeLabel: '24', durationMs: 100,
      testCount: 10, passedCount: 9, failedCount: 1, failureIdentityDigests: ['a'.repeat(64)]
    }]
  };
  const result = aggregateEngineeringMetrics([incomplete]);
  assert.equal(result.testSuiteGroups.length, 0);
});

test('suite-level impact comparison measures exact runtime coverage and flags overcoverage', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-suite-impact-'));
  try {
    const plan = {
      schemaVersion: 1,
      mode: 'observation_only',
      executionPolicy: 'no_checks_skipped',
      baseSha: 'b'.repeat(40),
      changedPaths: ['candidate/example/apps/local-admin/src/app.mjs'],
      requiredRiskTiers: ['L0', 'L1'],
      predictedAutomaticWorkflows: ['.github/workflows/engineering-contract-gate.yml', '.github/workflows/key-os-source-tree-ci.yml'],
      recommendedChecks: [],
      recommendedTestSuites: ['22.23.4', '24', '26'].map(runtimeLabel => ({
        suite: 'local-admin-unit-contract', runtimeLabel, automatic: true
      }))
    };
    fs.writeFileSync(path.join(root, 'test-impact-plan.json'), JSON.stringify(plan));
    const impact = summarizeTestImpactPlan(root, { head_sha: sha });
    const base = {
      kind: 'workflow_run_metrics', runAttempt: 1, eventName: 'pull_request',
      headSha: sha, createdAt: iso(baseTime), conclusion: 'success'
    };
    const sourceTree = {
      ...base,
      runId: 2,
      workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
      testReportCoverage: { complete: true },
      testSuites: ['local-admin-unit-contract', 'event-core-unit-contract'].flatMap(suite =>
        ['22.23.4', '24', '26'].map(runtimeLabel => ({ suite, runtimeLabel }))
      )
    };
    const result = aggregateEngineeringMetrics([
      { ...base, runId: 1, workflowPath: '.github/workflows/engineering-contract-gate.yml', testImpactPlan: impact },
      sourceTree
    ]);
    const comparison = result.testImpactPlanComparisons.samples[0].testSuiteComparison;
    assert.equal(comparison.status, 'complete');
    assert.equal(comparison.recommendedSuiteCount, 3);
    assert.equal(comparison.actualSuiteCount, 6);
    assert.equal(comparison.precision, 0.5);
    assert.equal(comparison.recall, 1);
    assert.deepEqual(comparison.unpredictedSuiteRuns, [
      'event-core-unit-contract|22.23.4',
      'event-core-unit-contract|24',
      'event-core-unit-contract|26'
    ]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('workflow telemetry preserves hashed test outcomes for stability analysis', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'key-os-test-outcomes-'));
  try {
    const file = 'tests/auth.test.mjs';
    const nameHash = 'a'.repeat(64);
    const identity = `${file}::0::${nameHash}`;
    const metadata = {
      workflowName: 'KEY OS committed source tree CI', workflowFile: 'key-os-source-tree-ci.yml',
      eventName: 'pull_request', ref: 'refs/pull/999/merge', runId: '900', runAttempt: 1,
      headSha: sha, testedSha: sha, jobKey: 'baseline',
      jobName: 'Source integrity, unit tests and build', suite: 'event-core-unit-contract',
      runtimeLabel: '22.23.4', nodeVersion: 'v22.23.4', missing: []
    };
    const records = [
      { kind: 'run', schemaVersion: 1, metadata },
      { kind: 'test', identity, file, nesting: 0, fullNameHash: nameHash, outcome: 'passed' },
      { kind: 'file', file },
      { kind: 'summary', complete: true, success: true,
        counts: { tests: 1, passed: 1, failed: 0, cancelled: 0, skipped: 0, todo: 0 },
        durationMs: 12, failureRecords: 0, fileCount: 1, fileInventoryComplete: true,
        testRecords: 1, testOutcomeInventoryComplete: true, testOutcomeCounts: { passed: 1, failed: 0 },
        duplicateIdentities: [], duplicateTestIdentities: [], eventIntegrityErrors: [], metadataMissing: [], reason: null }
    ];
    fs.writeFileSync(path.join(root, 'suite.jsonl'), records.map(item => JSON.stringify(item)).join('\n') + '\n');
    const reports = summarizeTestReports(root, { id: 900, run_attempt: 1, head_sha: sha });
    assert.equal(reports.length, 1);
    assert.equal(reports[0].testOutcomeInventoryComplete, true);
    assert.deepEqual(reports[0].testOutcomes, [{ kind: 'test', identity, file, nesting: 0, fullNameHash: nameHash, outcome: 'passed' }]);
    assert.equal(reports[0].jobKey, 'baseline');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('aggregation measures reruns and flaky tests only within the same SHA/workflow/job/suite/runtime', () => {
  const identity = 'tests/auth.test.mjs::0::'.concat('a'.repeat(64));
  const otherSha = 'b'.repeat(40);
  const makeRun = (runId, runAttempt, headSha, outcome, createdAt) => ({
    kind: 'workflow_run_metrics',
    runId,
    runAttempt,
    workflowPath: '.github/workflows/key-os-source-tree-ci.yml',
    workflowName: 'KEY OS committed source tree CI',
    eventName: 'pull_request',
    headSha,
    createdAt,
    conclusion: outcome === 'failed' ? 'failure' : 'success',
    testReportCoverage: { complete: true },
    jobs: [],
    testSuites: [{
      suite: 'event-core-unit-contract',
      runtimeLabel: '24',
      nodeVersion: 'v24.24.0',
      jobKey: 'baseline',
      jobName: 'Source integrity, unit tests and build',
      durationMs: 100,
      testCount: 1,
      passedCount: outcome === 'passed' ? 1 : 0,
      failedCount: outcome === 'failed' ? 1 : 0,
      failureIdentityDigests: [],
      testOutcomeInventoryComplete: true,
      testOutcomes: [{ identity, file: 'tests/auth.test.mjs', nesting: 0, fullNameHash: 'a'.repeat(64), outcome }],
      testFiles: ['tests/auth.test.mjs'],
      fileInventoryComplete: true
    }]
  });
  const result = aggregateEngineeringMetrics([
    makeRun(101, 1, sha, 'failed', iso(baseTime)),
    makeRun(101, 2, sha, 'passed', iso(baseTime + 1_000)),
    makeRun(102, 1, sha, 'passed', iso(baseTime + 2_000)),
    makeRun(103, 1, otherSha, 'failed', iso(baseTime + 3_000))
  ]);
  assert.deepEqual(result.workflowReruns, {
    status: 'measured',
    observedWorkflowRunCount: 3,
    completeWorkflowRunCount: 3,
    incompleteWorkflowRunCount: 0,
    observedAttemptCount: 4,
    rerunRunCount: 1,
    additionalAttemptCount: 1,
    rerunRate: 0.333,
    sampleCount: 3,
    additionalAttemptsObserved: 1,
    rerunRunRate: 0.333
  });
  assert.equal(result.telemetryAvailability.flakyTestRate.status, 'measured');
  assert.equal(result.telemetryAvailability.flakyTestRate.completeTestOutcomeReportCount, 4);
  assert.equal(result.telemetryAvailability.flakyTestRate.observedTestIdentityCount, 2);
  assert.equal(result.telemetryAvailability.flakyTestRate.comparableTestIdentityCount, 1);
  assert.equal(result.telemetryAvailability.flakyTestRate.flakyTestIdentityCount, 1);
  assert.equal(result.telemetryAvailability.flakyTestRate.flakyRate, 1);
});
