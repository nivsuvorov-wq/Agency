import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseReportFile } from './compare-test-reports.mjs';

function fail(message) {
  throw new Error(message);
}

function timestamp(value, label) {
  if (typeof value !== 'string') fail(label + ' must be an ISO timestamp');
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) fail(label + ' is not a valid timestamp');
  return parsed;
}

function nonNegativeDelta(end, start, label) {
  const value = end - start;
  if (value < 0) fail(label + ' is negative; refusing to publish invalid timing data');
  return value;
}

function fullSha(value, label) {
  if (typeof value !== 'string' || !/^[0-9a-f]{40}$/i.test(value)) fail(label + ' must be a full 40-character SHA');
  return value;
}

export function summarizeTestReports(directory, run) {
  if (!directory || !fs.existsSync(directory)) return [];
  const files = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const target = path.join(current, entry.name);
      if (entry.isDirectory()) visit(target);
      else if (entry.isFile() && entry.name.endsWith('.jsonl')) files.push(target);
    }
  }
  visit(directory);
  return files.map(file => {
    const report = parseReportFile(file);
    const metadata = report.metadata;
    if (String(metadata.runId) !== String(run.id) || metadata.runAttempt !== (run.run_attempt ?? 1) ||
        metadata.headSha !== run.head_sha) {
      fail('test report does not belong to the completed workflow run: ' + path.basename(file));
    }
    return {
      suite: metadata.suite,
      runtimeLabel: metadata.runtimeLabel,
      jobKey: metadata.jobKey,
      jobName: metadata.jobName,
      nodeVersion: metadata.nodeVersion,
      durationMs: report.summary.durationMs,
      testCount: report.summary.counts.tests,
      passedCount: report.summary.counts.passed,
      failedCount: report.summary.counts.failed,
      failureIdentityDigests: report.failures.map(item =>
        createHash('sha256').update(item.identity).digest('hex')
      ).sort(),
      testOutcomeInventoryComplete: report.testOutcomeInventoryComplete,
      testOutcomes: report.testOutcomes,
      testFiles: report.testFiles,
      fileInventoryComplete: report.fileInventoryComplete
    };
  });
}

export function summarizeTestImpactPlan(directory, run) {
  if (!directory || !fs.existsSync(directory)) return null;
  const files = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const target = path.join(current, entry.name);
      if (entry.isDirectory()) visit(target);
      else if (entry.isFile() && entry.name === 'test-impact-plan.json') files.push(target);
    }
  }
  visit(directory);
  if (files.length === 0) return null;
  if (files.length !== 1) fail('expected at most one test-impact plan artifact for a workflow run');
  const plan = readJson(files[0]);
  if (plan.recommendedTestTargets !== undefined && (!Array.isArray(plan.recommendedTestTargets) ||
      plan.recommendedTestTargets.some(item => !item || typeof item.id !== 'string' || !item.id ||
        !['ci-tooling-contract','local-admin-unit-contract','event-core-unit-contract'].includes(item.suite) ||
        typeof item.runtimeLabel !== 'string' || !Array.isArray(item.testFiles) || item.testFiles.length === 0 ||
        item.testFiles.some(file => typeof file !== 'string' || !file.startsWith('tests/') && !file.startsWith('scripts/ci/tests/') ||
          file.startsWith('/') || file.split('/').includes('..')) ||
        !Array.isArray(item.sourcePaths) || item.sourcePaths.length === 0 ||
        item.execution !== 'report_only' || item.automatic !== false))) {
    fail('test-impact plan contains invalid report-only test targets');
  }
  if (plan.schemaVersion !== 1 || plan.mode !== 'observation_only' || plan.executionPolicy !== 'no_checks_skipped' ||
      !Array.isArray(plan.predictedAutomaticWorkflows) || !Array.isArray(plan.recommendedChecks) ||
      !Array.isArray(plan.changedPaths) || plan.changedPaths.length === 0 ||
      !/^[0-9a-f]{40}$/i.test(plan.baseSha ?? '') || !/^[0-9a-f]{40}$/i.test(run.head_sha ?? '')) {
    fail('test-impact plan artifact is incomplete or invalid');
  }
  return {
    baseSha: plan.baseSha,
    changedPathCount: plan.changedPaths.length,
    requiredRiskTiers: plan.requiredRiskTiers,
    recommendedAutomaticWorkflows: [...new Set(plan.predictedAutomaticWorkflows)].sort(),
    recommendedChecks: plan.recommendedChecks.map(item => ({ workflow: item.workflow, job: item.job, automatic: item.automatic })),
    recommendedTestSuites: Array.isArray(plan.recommendedTestSuites)
      ? plan.recommendedTestSuites.map(item => ({ suite: item.suite, runtimeLabel: item.runtimeLabel, automatic: item.automatic }))
      : null,
    recommendedTestTargets: Array.isArray(plan.recommendedTestTargets)
      ? plan.recommendedTestTargets.map(item => ({ id: item.id, suite: item.suite, runtimeLabel: item.runtimeLabel, testFiles: item.testFiles, sourcePaths: item.sourcePaths, execution: item.execution, automatic: item.automatic }))
      : null,
    unavoidableOvercoverageCount: plan.predictedUnavoidableOvercoverage?.length ?? 0,
    manualReviewRequiredCount: plan.manualReviewRequired?.length ?? 0
  };
}

function summarizeTestReportCoverage(run, testReports) {
  const workflowPath = String(run.path ?? '');
  let expected = null;
  if (workflowPath.endsWith('/key-os-source-tree-ci.yml')) {
    expected = ['local-admin-unit-contract', 'event-core-unit-contract']
      .flatMap(suite => ['22.23.4', '24', '26'].map(runtimeLabel => suite + '|' + runtimeLabel));
  } else if (workflowPath.endsWith('/key-os-ci-tools.yml')) {
    expected = ['ci-tooling-contract|22.23.4'];
  } else if (workflowPath.endsWith('/key-os-first-crm-cycle-integration.yml') ||
             workflowPath.endsWith('/key-os-lead-assignment-spike.yml')) {
    expected = ['lead-assignment-unit-contract|22.23.4'];
  } else if (workflowPath.endsWith('/key-os-lead-record-workspace.yml')) {
    expected = ['lead-record-event-core-contract|22.23.4', 'lead-record-local-admin-contract|22.23.4'];
  } else if (workflowPath.endsWith('/lead-operational-status.yml')) {
    expected = ['lead-operational-event-core-contract|22.23.4', 'lead-operational-local-admin-contract|22.23.4'];
  } else if (workflowPath.endsWith('/local-admin-auth-ui.yml')) {
    expected = ['local-admin-auth-idempotency|22.23.4', 'local-admin-auth-contract|22.23.4'];
  }
  const counts = new Map();
  for (const report of testReports) {
    const key = report.suite + '|' + report.runtimeLabel;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const actual = [...counts.keys()].sort();
  const missing = expected ? expected.filter(key => !counts.has(key)) : [];
  const unexpected = expected ? actual.filter(key => !expected.includes(key)) : [];
  const duplicates = [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key).sort();
  const complete = expected === null ? null : missing.length === 0 && unexpected.length === 0 && duplicates.length === 0;
  return {
    status: expected === null ? 'not_instrumented' : complete ? 'complete' : 'incomplete',
    expectedCount: expected?.length ?? null,
    actualCount: testReports.length,
    complete,
    missing,
    unexpected,
    duplicates
  };
}

export function summarizeWorkflowRun(event, jobsPayload, testReports = [], testImpactPlan = null, associatedPullRequests = null) {
  const run = event?.workflow_run;
  if (!run || typeof run !== 'object') fail('workflow_run event payload is missing');
  if (run.status !== 'completed' || typeof run.conclusion !== 'string') fail('workflow run must be completed before metrics are recorded');
  if (!Number.isInteger(run.id) || run.id < 1) fail('workflow run ID is invalid');
  const headSha = fullSha(run.head_sha, 'workflow run head SHA');
  const createdAt = timestamp(run.created_at, 'workflow run created_at');
  const completedAt = timestamp(run.updated_at, 'workflow run updated_at');
  const startedAt = run.run_started_at ? timestamp(run.run_started_at, 'workflow run run_started_at') : null;
  const workflowQueueWaitMs = startedAt === null ? null : nonNegativeDelta(startedAt, createdAt, 'workflow queue wait');
  const workflowDurationMs = startedAt === null ? null : nonNegativeDelta(completedAt, startedAt, 'workflow duration');

  if (!jobsPayload || !Array.isArray(jobsPayload.jobs) || jobsPayload.jobs.length === 0) fail('completed workflow run has no job metadata');
  if (Number.isInteger(jobsPayload.total_count) && jobsPayload.total_count !== jobsPayload.jobs.length) {
    fail('job metadata is incomplete; pagination or retrieval must be fixed before metrics are accepted');
  }

  const jobs = jobsPayload.jobs.map(job => {
    if (!job || !Number.isInteger(job.id) || typeof job.name !== 'string' ||
        typeof job.status !== 'string' || typeof job.conclusion !== 'string') {
      fail('a workflow job is missing its stable identity or terminal status');
    }
    if (job.status !== 'completed') fail('workflow run completed while a job is not terminal: ' + job.name);
    const jobCreatedAt = job.created_at ? timestamp(job.created_at, job.name + ' created_at') : null;
    const jobStartedAt = job.started_at ? timestamp(job.started_at, job.name + ' started_at') : null;
    const jobCompletedAt = job.completed_at ? timestamp(job.completed_at, job.name + ' completed_at') : null;
    if ((jobStartedAt === null) !== (jobCompletedAt === null)) fail('job has only one execution timestamp: ' + job.name);
    const durationMs = jobStartedAt === null ? null : nonNegativeDelta(jobCompletedAt, jobStartedAt, job.name + ' duration');
    const queueWaitMs = jobCreatedAt === null || jobStartedAt === null
      ? null
      : nonNegativeDelta(jobStartedAt, jobCreatedAt, job.name + ' queue wait');
    return {
      id: job.id,
      name: job.name,
      status: job.status,
      conclusion: job.conclusion,
      startedAt: job.started_at ?? null,
      completedAt: job.completed_at ?? null,
      queueWaitMs,
      durationMs
    };
  });

  const startedJobs = jobsPayload.jobs.filter(job => job.started_at && job.completed_at);
  const wallClockMs = startedJobs.length
    ? nonNegativeDelta(
        Math.max(...startedJobs.map(job => timestamp(job.completed_at, job.name + ' completed_at'))),
        Math.min(...startedJobs.map(job => timestamp(job.started_at, job.name + ' started_at'))),
        'workflow job wall clock'
      )
    : null;
  const totalJobRuntimeMs = jobs.reduce((sum, job) => sum + (job.durationMs ?? 0), 0);
  const count = conclusion => jobs.filter(job => job.conclusion === conclusion).length;
  const eventPullRequestNumbers = (Array.isArray(run.pull_requests) ? run.pull_requests : [])
    .map(item => item?.number)
    .filter(number => Number.isInteger(number) && number > 0);
  const association = Array.isArray(associatedPullRequests)
    ? { status: 'provided', pullRequests: associatedPullRequests }
    : associatedPullRequests && typeof associatedPullRequests === 'object'
      ? associatedPullRequests
      : { status: 'not_provided', pullRequests: [] };
  const associatedNumbers = (Array.isArray(association.pullRequests) ? association.pullRequests : [])
    .map(item => item?.number)
    .filter(number => Number.isInteger(number) && number > 0);
  const pullRequestNumbers = [...new Set([...eventPullRequestNumbers, ...associatedNumbers])].sort((a, b) => a - b);
  const pullRequestAssociationStatus = eventPullRequestNumbers.length
    ? 'event_payload'
    : (typeof association.status === 'string' ? association.status : 'not_provided');

  return {
    schemaVersion: 1,
    kind: 'workflow_run_metrics',
    runId: run.id,
    runAttempt: Number.isInteger(run.run_attempt) ? run.run_attempt : 1,
    workflowName: run.name ?? null,
    workflowPath: run.path ?? null,
    workflowId: Number.isInteger(run.workflow_id) ? run.workflow_id : null,
    eventName: run.event ?? null,
    headSha,
    runUrl: run.html_url ?? null,
    eventPullRequestNumbers: [...new Set(eventPullRequestNumbers)].sort((a, b) => a - b),
    pullRequestNumbers,
    pullRequestAssociationStatus,
    conclusion: run.conclusion,
    createdAt: run.created_at,
    startedAt: run.run_started_at ?? null,
    completedAt: run.updated_at,
    workflowQueueWaitMs,
    workflowDurationMs,
    wallClockMs,
    totalJobRuntimeMs,
    parallelismFactor: wallClockMs > 0 ? Number((totalJobRuntimeMs / wallClockMs).toFixed(3)) : null,
    jobCount: jobs.length,
    successfulJobs: count('success'),
    failedJobs: count('failure'),
    cancelledJobs: count('cancelled'),
    skippedJobs: count('skipped'),
    otherJobs: jobs.length - count('success') - count('failure') - count('cancelled') - count('skipped'),
    jobs,
    testSuites: testReports,
    testReportCoverage: summarizeTestReportCoverage(run, testReports),
    testImpactPlan
  };
}

export function summarizePullRequest(event) {
  const pr = event?.pull_request;
  if (!pr || typeof pr !== 'object') fail('pull_request event payload is missing');
  if (event.action !== 'closed') fail('pull_request metrics are collected only on the closed event');
  if (!Number.isInteger(pr.number) || pr.number < 1) fail('pull request number is invalid');
  if (typeof pr.merged !== 'boolean') fail('pull request merge state is missing');
  const createdAt = timestamp(pr.created_at, 'pull request created_at');
  const closedAt = pr.closed_at ? timestamp(pr.closed_at, 'pull request closed_at') : null;
  const mergedAt = pr.merged_at ? timestamp(pr.merged_at, 'pull request merged_at') : null;
  if (pr.merged && mergedAt === null) fail('merged pull request has no merged_at timestamp');
  if (!pr.merged && mergedAt !== null) fail('unmerged pull request unexpectedly has merged_at');
  const body = typeof pr.body === 'string' ? pr.body : '';
  const workStartLines = body.split(/\r?\n/).filter(line => line.trimStart().startsWith('- Work start (UTC):'));
  if (workStartLines.length > 1) fail('pull request has multiple Work start (UTC) fields');
  let selectedAt = null;
  let selectedAtMs = null;
  if (workStartLines.length === 1) {
    selectedAt = workStartLines[0].trimStart().slice('- Work start (UTC):'.length).trim();
    const utcPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
    selectedAtMs = utcPattern.test(selectedAt) ? Date.parse(selectedAt) : NaN;
    const canonical = Number.isFinite(selectedAtMs) ? new Date(selectedAtMs).toISOString() : null;
    if (!Number.isFinite(selectedAtMs) || (selectedAt !== canonical && selectedAt !== canonical?.replace('.000Z', 'Z'))) {
      fail('Work start (UTC) must be a valid UTC ISO-8601 timestamp');
    }
    if (selectedAtMs > createdAt) fail('Work start (UTC) must not be later than pull request creation');
  }
  const prOpenToMergeMs = mergedAt === null ? null : nonNegativeDelta(mergedAt, createdAt, 'PR open-to-merge duration');
  const selectedWorkLeadTimeMs = mergedAt === null || selectedAtMs === null
    ? null
    : nonNegativeDelta(mergedAt, selectedAtMs, 'selected-work lead time');
  return {
    schemaVersion: 1,
    kind: 'pull_request_metrics',
    pullRequestNumber: pr.number,
    merged: pr.merged,
    createdAt: pr.created_at,
    closedAt: pr.closed_at ?? null,
    mergedAt: pr.merged_at ?? null,
    selectedAt,
    selectedWorkLeadTimeMs,
    prOpenToMergeMs,
    // Backward-compatible legacy alias; new consumers must use the explicitly named duration fields.
    leadTimeMs: prOpenToMergeMs,
    workLeadTimeStatus: !pr.merged ? 'not_merged' : selectedAtMs === null ? 'missing_selection_timestamp' : 'measured',
    mergeCommitSha: pr.merged ? fullSha(pr.merge_commit_sha, 'pull request merge commit SHA') : null,
    commitCount: Number.isInteger(pr.commits) ? pr.commits : null,
    changedFileCount: Number.isInteger(pr.changed_files) ? pr.changed_files : null,
    additions: Number.isInteger(pr.additions) ? pr.additions : null,
    deletions: Number.isInteger(pr.deletions) ? pr.deletions : null
  };
}

const WORKFLOW_JOB_ALIASES = {
  '.github/workflows/engineering-contract-gate.yml': [{ key: 'engineering-contract', pattern: /^Engineering contract metadata$/ }],
  '.github/workflows/key-os-ci-tools.yml': [{ key: 'ci-tooling', pattern: /^CI tooling syntax and contract tests$/ }],
  '.github/workflows/key-os-source-tree-ci.yml': [
    { key: 'baseline', pattern: /^Source integrity, unit tests and build(?: \(.+\))?$/ },
    { key: 'local-admin-postgres16', pattern: /^Local Admin PostgreSQL 16 acceptance from committed source(?: \(.+\))?$/ },
    { key: 'event-core-postgres16', pattern: /^Event Core PostgreSQL 16 acceptance from committed source(?: \(.+\))?$/ },
    { key: 'event-core-runtime-role-postgres16', pattern: /^Event Core runtime-role least-privilege acceptance \(PostgreSQL 16\)$/ },
    { key: 'event-core-full-runtime-role-postgres16', pattern: /^Event Core full runtime-role PostgreSQL 16 acceptance$/ },
    { key: 'session-resolver-spike', pattern: /^Opaque session resolver unit and PostgreSQL 16 tests(?: \(.+\))?$/ },
    { key: 'argon2id-native-runtime', pattern: /^Native Argon2id runtime \(Ubuntu 22\.04 \/ Node .+\)$/ },
    { key: 'failure-report-validation', pattern: /^Validate structured CI failure reports$/ }
  ],
  '.github/workflows/local-admin-auth-ui.yml': [{ key: 'local-admin-tests', pattern: /^Local Admin auth proxy and UI tests$/ }],
  '.github/workflows/key-os-first-crm-cycle-integration.yml': [{ key: 'postgres16-integration-audit', pattern: /^Canonical Event Core plus contact and assignment proofs$/ }],
  '.github/workflows/key-os-lead-record-workspace.yml': [
    { key: 'event-core', pattern: /^Scoped Event Core read route contracts$/ },
    { key: 'local-admin', pattern: /^Lead record URL, BFF and UI contracts$/ }
  ],
  '.github/workflows/lead-operational-status.yml': [
    { key: 'focused-acceptance', pattern: /^Focused Event Core, PostgreSQL 16 and Local Admin acceptance$/ }
  ]
};

function observedCheckIdentity(workflowPath, jobName) {
  const aliases = WORKFLOW_JOB_ALIASES[workflowPath] ?? [];
  const match = aliases.find(alias => alias.pattern.test(jobName));
  return match ? workflowPath + ':' + match.key : workflowPath + ':<unmapped>:' + jobName;
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

function percentile(values, fraction) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function pullRequestScopeNumbers(workflow) {
  const eventNumbers = Array.isArray(workflow.eventPullRequestNumbers)
    ? workflow.eventPullRequestNumbers.filter(number => Number.isInteger(number) && number > 0)
    : [];
  const associatedNumbers = Array.isArray(workflow.pullRequestNumbers)
    ? workflow.pullRequestNumbers.filter(number => Number.isInteger(number) && number > 0)
    : [];
  const source = eventNumbers.length ? eventNumbers : (associatedNumbers.length === 1 ? associatedNumbers : []);
  return [...new Set(source)].sort((a, b) => a - b);
}

function samePullRequestScope(left, right) {
  return pullRequestScopeNumbers(left).join(',') === right.join(',');
}

function mean(values) {
  const finiteValues = values.filter(Number.isFinite);
  if (!finiteValues.length) return null;
  return Number((finiteValues.reduce((sum, value) => sum + value, 0) / finiteValues.length).toFixed(3));
}

function metricWindow(records) {
  return {
    sampleCount: records.length,
    medianWorkflowDurationMs: median(records.map(item => item.workflowDurationMs)),
    p90WorkflowDurationMs: percentile(records.map(item => item.workflowDurationMs), 0.9),
    medianWallClockMs: median(records.map(item => item.wallClockMs)),
    medianTotalJobRuntimeMs: median(records.map(item => item.totalJobRuntimeMs)),
    medianQueueWaitMs: median(records.map(item => item.workflowQueueWaitMs)),
    failedRunCount: records.filter(item => item.conclusion !== 'success').length
  };
}

export function aggregateEngineeringMetrics(records, windowSize = 5) {
  if (!Array.isArray(records)) fail('metrics aggregation requires an array of reports');
  if (!Number.isInteger(windowSize) || windowSize < 3) fail('comparison window must contain at least three samples');
  const workflowRecords = records.filter(item => item?.kind === 'workflow_run_metrics');
  const pullRequestRecords = records.filter(item => item?.kind === 'pull_request_metrics');
  if (workflowRecords.length + pullRequestRecords.length !== records.length) fail('metrics input contains an unknown report kind');

  const latestWorkflowAttempt = new Map();
  const uniqueWorkflowAttempts = new Map();
  for (const report of workflowRecords) {
    if (!Number.isInteger(report.runId) || !Number.isInteger(report.runAttempt) || report.runAttempt < 1) {
      fail('workflow report is missing a valid run identity or attempt');
    }
    const attemptKey = String(report.runId) + ':' + String(report.runAttempt);
    const previousAttempt = uniqueWorkflowAttempts.get(attemptKey);
    if (!previousAttempt) uniqueWorkflowAttempts.set(attemptKey, report);
    else if (JSON.stringify(previousAttempt) !== JSON.stringify(report)) {
      fail('duplicate workflow attempt artifacts disagree');
    }
    const previous = latestWorkflowAttempt.get(report.runId);
    if (!previous || report.runAttempt > previous.runAttempt) latestWorkflowAttempt.set(report.runId, report);
  }
  const workflowAttempts = [...uniqueWorkflowAttempts.values()];
  const workflows = [...latestWorkflowAttempt.values()];

  const attemptsByRun = new Map();
  for (const report of workflowAttempts) {
    const attempts = attemptsByRun.get(report.runId) ?? new Set();
    attempts.add(report.runAttempt);
    attemptsByRun.set(report.runId, attempts);
  }
  const rerunGroups = [...attemptsByRun.values()];
  const completeRerunGroups = rerunGroups.filter(attempts => {
    const maximum = Math.max(...attempts);
    return attempts.size === maximum &&
      Array.from({ length: maximum }, (_, index) => index + 1).every(attempt => attempts.has(attempt));
  });
  const rerunRunCount = completeRerunGroups.filter(attempts => attempts.size > 1).length;
  const observedAttemptCount = rerunGroups.reduce((sum, attempts) => sum + attempts.size, 0);
  const additionalAttemptCount = completeRerunGroups.reduce((sum, attempts) => sum + Math.max(0, attempts.size - 1), 0);
  const rerunMetrics = {
    status: completeRerunGroups.length === rerunGroups.length && rerunGroups.length > 0
      ? 'measured'
      : completeRerunGroups.length > 0 ? 'partial' : 'insufficient_evidence',
    observedWorkflowRunCount: attemptsByRun.size,
    completeWorkflowRunCount: completeRerunGroups.length,
    incompleteWorkflowRunCount: attemptsByRun.size - completeRerunGroups.length,
    observedAttemptCount,
    rerunRunCount,
    additionalAttemptCount,
    rerunRate: completeRerunGroups.length ? Number((rerunRunCount / completeRerunGroups.length).toFixed(3)) : null
  };

  const testOutcomeGroups = new Map();
  let completeTestOutcomeReportCount = 0;
  let incompleteTestOutcomeReportCount = 0;
  for (const report of workflowAttempts) {
    const suites = report.testSuites ?? [];
    if (report.testReportCoverage?.complete === false) {
      incompleteTestOutcomeReportCount += Math.max(1, suites.length);
      continue;
    }
    for (const suite of suites) {
      const workflowIdentity = report.workflowPath ?? report.workflowName;
      const familyParts = [report.eventName ?? 'unknown', pullRequestScopeNumbers(report).join(',') || 'unattributed', workflowIdentity, suite.jobKey, suite.jobName, suite.suite, suite.runtimeLabel, report.headSha];
      if (suite.testOutcomeInventoryComplete !== true || !Array.isArray(suite.testOutcomes) ||
          familyParts.some(value => typeof value !== 'string' || value.length === 0) ||
          !/^[0-9a-f]{40}$/i.test(report.headSha ?? '')) {
        incompleteTestOutcomeReportCount += 1;
        continue;
      }
      completeTestOutcomeReportCount += 1;
      const family = familyParts.join('|');
      for (const outcome of suite.testOutcomes) {
        if (!outcome || typeof outcome.identity !== 'string' || outcome.identity.length === 0 ||
            !['passed', 'failed'].includes(outcome.outcome)) fail('test outcome telemetry contains an invalid identity or outcome');
        const key = family + '|' + outcome.identity;
        const entry = testOutcomeGroups.get(key) ?? { observations: new Map() };
        const observationKey = String(report.runId) + ':' + String(report.runAttempt);
        if (entry.observations.has(observationKey)) fail('duplicate test outcome observation for the same workflow run attempt');
        entry.observations.set(observationKey, outcome.outcome);
        testOutcomeGroups.set(key, entry);
      }
    }
  }
  const comparableTestGroups = [...testOutcomeGroups.values()].filter(item => item.observations.size >= 2);
  const flakyTestGroups = comparableTestGroups.filter(item => new Set(item.observations.values()).size > 1);
  const testObservationCount = [...testOutcomeGroups.values()].reduce((sum, item) => sum + item.observations.size, 0);
  const flakyTestMetrics = {
    status: comparableTestGroups.length ? (incompleteTestOutcomeReportCount > 0 ? 'partial' : 'measured') : 'insufficient_evidence',
    completeTestOutcomeReportCount,
    incompleteTestOutcomeReportCount,
    observedTestIdentityCount: testOutcomeGroups.size,
    comparableTestIdentityCount: comparableTestGroups.length,
    testObservationCount,
    flakyTestIdentityCount: flakyTestGroups.length,
    flakyRate: comparableTestGroups.length ? Number((flakyTestGroups.length / comparableTestGroups.length).toFixed(3)) : null,
    interpretation: 'A test is classified flaky only when the same hashed test identity has both pass and fail outcomes for the same source SHA, workflow, job, suite and runtime across distinct completed run attempts.'
  };

  const testIdentityOverlapGroups = new Map();
  let completeTestIdentityReportCount = 0;
  let incompleteTestIdentityReportCount = 0;
  for (const report of workflows) {
    const suites = report.testSuites ?? [];
    if (report.testReportCoverage?.complete === false) {
      incompleteTestIdentityReportCount += Math.max(1, suites.length);
      continue;
    }
    if (report.testReportCoverage?.complete === true && suites.length === 0) {
      incompleteTestIdentityReportCount += 1;
      continue;
    }
    const headSha = report.headSha;
    const eventName = report.eventName ?? 'unknown';
    const pullRequestNumbers = pullRequestScopeNumbers(report);
    if (!/^[0-9a-f]{40}$/i.test(headSha ?? '')) {
      if (suites.length) incompleteTestIdentityReportCount += suites.length;
      continue;
    }
    for (const suite of suites) {
      if (suite.testOutcomeInventoryComplete !== true || !Array.isArray(suite.testOutcomes) ||
          typeof suite.runtimeLabel !== 'string' || suite.runtimeLabel.length === 0 ||
          typeof suite.suite !== 'string' || suite.suite.length === 0) {
        incompleteTestIdentityReportCount += 1;
        continue;
      }
      completeTestIdentityReportCount += 1;
      for (const outcome of suite.testOutcomes) {
        if (!outcome || typeof outcome.identity !== 'string' || outcome.identity.length === 0 ||
            !['passed', 'failed'].includes(outcome.outcome)) fail('test identity overlap telemetry contains an invalid identity or outcome');
        const key = [headSha, eventName, pullRequestNumbers.join(',') || 'unattributed', suite.runtimeLabel, outcome.identity].join('|');
        const group = testIdentityOverlapGroups.get(key) ?? {
          headSha,
          eventName,
          pullRequestNumbers,
          runtimeLabel: suite.runtimeLabel,
          testIdentity: outcome.identity,
          file: outcome.identity.split('::')[0],
          executions: new Map()
        };
        const executionIdentity = [report.runId, report.runAttempt ?? 1, suite.jobKey ?? report.workflowPath ?? 'unknown', suite.suite].join('|');
        const previous = group.executions.get(executionIdentity);
        if (previous && previous.outcome !== outcome.outcome) {
          fail('test identity overlap observations disagree within the same workflow job and suite');
        }
        if (!previous) {
          group.executions.set(executionIdentity, {
            runId: report.runId,
            jobKey: suite.jobKey ?? null,
            workflowPath: report.workflowPath ?? report.workflowName ?? 'unknown',
            suite: suite.suite,
            outcome: outcome.outcome
          });
        }
        testIdentityOverlapGroups.set(key, group);
      }
    }
  }
  const allTestIdentityGroups = [...testIdentityOverlapGroups.values()];
  const completeTestIdentityExecutionCount = allTestIdentityGroups.reduce((sum, group) => sum + group.executions.size, 0);
  const repeatedTestIdentityGroups = allTestIdentityGroups.filter(group =>
    new Set([...group.executions.values()].map(item => item.workflowPath)).size > 1
  );
  const repeatedTestIdentityExecutionCount = repeatedTestIdentityGroups.reduce((sum, group) => sum + group.executions.size - 1, 0);
  const testIdentityOverlapSamples = [...repeatedTestIdentityGroups]
    .sort((a, b) => JSON.stringify([a.headSha, a.eventName, a.pullRequestNumbers, a.runtimeLabel, a.testIdentity])
      .localeCompare(JSON.stringify([b.headSha, b.eventName, b.pullRequestNumbers, b.runtimeLabel, b.testIdentity])))
    .slice(0, 25)
    .map(group => {
      const executions = [...group.executions.values()].sort((a, b) =>
        String(a.workflowPath).localeCompare(String(b.workflowPath)) ||
        Number(a.runId) - Number(b.runId) ||
        String(a.jobKey).localeCompare(String(b.jobKey)) ||
        String(a.suite).localeCompare(String(b.suite)));
      return {
        headSha: group.headSha,
        eventName: group.eventName,
        pullRequestNumbers: group.pullRequestNumbers,
        runtimeLabel: group.runtimeLabel,
        testIdentity: group.testIdentity,
        file: group.file,
        executionCount: executions.length,
        duplicateExecutionCount: executions.length - 1,
        outcomeCounts: {
          passed: executions.filter(item => item.outcome === 'passed').length,
          failed: executions.filter(item => item.outcome === 'failed').length
        },
        executions
      };
    });
  const testIdentityOverlapMetrics = {
    status: completeTestIdentityReportCount
      ? (incompleteTestIdentityReportCount ? 'partial' : 'measured')
      : 'insufficient_evidence',
    completeTestIdentityReportCount,
    incompleteTestIdentityReportCount,
    completeTestIdentityExecutionCount,
    repeatedTestIdentityCount: repeatedTestIdentityGroups.length,
    candidateRepeatedTestExecutionCount: repeatedTestIdentityExecutionCount,
    candidateRepeatedTestExecutionRatio: completeTestIdentityExecutionCount
      ? Number((repeatedTestIdentityExecutionCount / completeTestIdentityExecutionCount).toFixed(3))
      : null,
    sampleCount: repeatedTestIdentityGroups.length,
    sampleLimit: 25,
    samples: testIdentityOverlapSamples,
    basis: 'same head SHA, event, pull-request scope, runtime and hashed test identity across distinct workflow/job/suite executions; only complete outcome inventories are eligible, incomplete reports make the metric partial, and overlap is a candidate rather than proof that an execution is unnecessary'
  };

  const latestPullRequestClose = new Map();
  for (const report of pullRequestRecords) {
    if (!Number.isInteger(report.pullRequestNumber) || typeof report.closedAt !== 'string') fail('pull request report is missing identity or close timestamp');
    const previous = latestPullRequestClose.get(report.pullRequestNumber);
    if (!previous || Date.parse(report.closedAt) > Date.parse(previous.closedAt)) {
      latestPullRequestClose.set(report.pullRequestNumber, report);
    }
  }
  const pullRequests = [...latestPullRequestClose.values()];

  const impactGroups = new Map();
  for (const workflow of workflows) {
    if (!workflow.headSha) continue;
    // A test-impact plan is generated for a pull_request event. Runs for the same
    // source SHA under push or another event are not evidence that the PR checks ran.
    const eventPullRequestNumbers = pullRequestScopeNumbers(workflow);
    const impactKey = [workflow.headSha, workflow.eventName ?? 'unknown', eventPullRequestNumbers.join(',') || 'unattributed'].join('|');
    const group = impactGroups.get(impactKey) ?? { headSha: workflow.headSha, eventName: workflow.eventName ?? 'unknown', pullRequestNumbers: eventPullRequestNumbers, plan: null, actual: new Set(), actualTestSuites: new Set(), actualTestFiles: new Set(), actualTestSuiteInventories: new Set(), incompleteTestReportRuns: 0, incompleteFileInventories: 0, runCount: 0 };
    group.runCount += 1;
    if (workflow.workflowPath) group.actual.add(workflow.workflowPath);
    if (workflow.testReportCoverage?.complete === false) {
      group.incompleteTestReportRuns += 1;
      group.incompleteFileInventories += 1;
    }
    if (workflow.testReportCoverage?.complete !== false) {
      for (const suite of workflow.testSuites ?? []) {
        const suiteRuntime = suite.suite + '|' + suite.runtimeLabel;
        group.actualTestSuites.add(suiteRuntime);
        if (suite.fileInventoryComplete === true && Array.isArray(suite.testFiles)) {
          group.actualTestSuiteInventories.add(suiteRuntime);
          for (const testFile of suite.testFiles) group.actualTestFiles.add(suiteRuntime + '|' + testFile);
        }
      }
    }
    if (workflow.testImpactPlan) {
      if (group.plan && JSON.stringify(group.plan) !== JSON.stringify(workflow.testImpactPlan)) {
        fail('conflicting test-impact plans were recorded for the same source SHA, event and pull request scope');
      }
      group.plan = workflow.testImpactPlan;
    }
    impactGroups.set(impactKey, group);
  }
  const impactComparisons = [...impactGroups.values()].filter(group => group.plan).map(group => {
    const { headSha, eventName } = group;
    const recommended = new Set(group.plan.recommendedAutomaticWorkflows);
    const actual = group.actual;
    const matched = [...recommended].filter(item => actual.has(item));
    const missed = [...recommended].filter(item => !actual.has(item)).sort();
    const overcoverage = [...actual].filter(item => !recommended.has(item)).sort();
    return {
      headSha,
      eventName,
      pullRequestNumbers: group.pullRequestNumbers,
      changedPathCount: group.plan.changedPathCount,
      observedWorkflowRunCount: group.runCount,
      recommendedWorkflowCount: recommended.size,
      actualWorkflowCount: actual.size,
      matchedWorkflowCount: matched.length,
      missedRecommendedWorkflows: missed,
      unpredictedWorkflowRuns: overcoverage,
      precision: actual.size ? Number((matched.length / actual.size).toFixed(3)) : null,
      recall: recommended.size ? Number((matched.length / recommended.size).toFixed(3)) : null,
      status: missed.length === 0 ? 'all_recommended_workflows_observed' : 'recommended_workflow_not_observed',
      testSuiteComparison: group.plan.recommendedTestSuites === null ? {
        status: 'not_available',
        recommendedSuiteCount: null,
        actualSuiteCount: group.actualTestSuites.size,
        incompleteTestReportRuns: group.incompleteTestReportRuns,
        precision: null,
        recall: null,
        missedRecommendedSuites: [],
        unpredictedSuiteRuns: []
      } : (() => {
        const recommendedSuites = new Set(group.plan.recommendedTestSuites
          .filter(item => item.automatic)
          .map(item => item.suite + '|' + item.runtimeLabel));
        const actualSuites = group.actualTestSuites;
        const matchedSuites = [...recommendedSuites].filter(item => actualSuites.has(item));
        const missedSuites = [...recommendedSuites].filter(item => !actualSuites.has(item)).sort();
        const overcoveredSuites = [...actualSuites].filter(item => !recommendedSuites.has(item)).sort();
        const complete = group.incompleteTestReportRuns === 0;
        return {
          status: !complete ? 'incomplete_observation' : missedSuites.length ? 'review_required' : 'complete',
          recommendedSuiteCount: recommendedSuites.size,
          actualSuiteCount: actualSuites.size,
          matchedSuiteCount: matchedSuites.length,
          incompleteTestReportRuns: group.incompleteTestReportRuns,
          missedRecommendedSuites: missedSuites,
          unpredictedSuiteRuns: overcoveredSuites,
          precision: actualSuites.size ? Number((matchedSuites.length / actualSuites.size).toFixed(3)) : null,
          recall: recommendedSuites.size ? Number((matchedSuites.length / recommendedSuites.size).toFixed(3)) : null
        };
      })()
    };
  }).sort((a, b) => a.headSha.localeCompare(b.headSha) || a.eventName.localeCompare(b.eventName) || a.pullRequestNumbers.join(',').localeCompare(b.pullRequestNumbers.join(',')));

  const testTargetInventoryComparisons = [...impactGroups.values()].filter(group => group.plan).map(group => {
    const { headSha, eventName } = group;
    const targets = group.plan.recommendedTestTargets;
    if (targets === null || targets === undefined) return {
      headSha, eventName, pullRequestNumbers: group.pullRequestNumbers, status: 'not_available', inventoryComplete: false,
      recommendedTestFileCount: null, observedFullSuiteTestFileCount: group.actualTestFiles.size,
      matchedTestFileCount: null, missingRecommendedTestFiles: [], candidateSubsetRatio: null
    };
    const recommended = new Set(targets.filter(item => item.execution === 'report_only')
      .flatMap(item => (item.testFiles ?? []).map(file => item.suite + '|' + item.runtimeLabel + '|' + file)));
    const targetInventories = new Set(targets.filter(item => item.execution === 'report_only')
      .map(item => item.suite + '|' + item.runtimeLabel));
    if (recommended.size === 0) return {
      headSha, eventName, pullRequestNumbers: group.pullRequestNumbers, status: 'no_targets', inventoryComplete: true,
      recommendedTestFileCount: 0, observedFullSuiteTestFileCount: 0,
      matchedTestFileCount: 0, missingRecommendedTestFiles: [], candidateSubsetRatio: null
    };
    const missingInventories = [...targetInventories].filter(item => !group.actualTestSuiteInventories.has(item)).sort();
    const actual = new Set([...group.actualTestFiles].filter(item => {
      const separator = item.indexOf('|', item.indexOf('|') + 1);
      return separator > 0 && targetInventories.has(item.slice(0, separator));
    }));
    const matched = [...recommended].filter(item => actual.has(item));
    const missing = [...recommended].filter(item => !actual.has(item)).sort();
    const inventoryComplete = group.incompleteFileInventories === 0 && missingInventories.length === 0;
    return {
      headSha,
      eventName,
      pullRequestNumbers: group.pullRequestNumbers,
      status: !inventoryComplete ? 'inventory_incomplete' : missing.length ? 'target_file_missing_from_suite' : 'all_recommended_test_files_present',
      inventoryComplete,
      incompleteFileInventories: group.incompleteFileInventories,
      missingTargetSuiteInventories: missingInventories,
      recommendedTestFileCount: recommended.size,
      observedFullSuiteTestFileCount: actual.size,
      matchedTestFileCount: matched.length,
      missingRecommendedTestFiles: missing,
      targetFilePresenceRate: recommended.size ? Number((matched.length / recommended.size).toFixed(3)) : null,
      candidateSubsetRatio: actual.size ? Number((recommended.size / actual.size).toFixed(3)) : null,
      potentialFileCountReduction: Math.max(0, actual.size - recommended.size)
    };
  }).sort((a, b) => a.headSha.localeCompare(b.headSha) || a.eventName.localeCompare(b.eventName) || a.pullRequestNumbers.join(',').localeCompare(b.pullRequestNumbers.join(',')));

  const impactJobComparisons = [...impactGroups.values()].filter(group => group.plan).map(group => {
    const { headSha, eventName } = group;
    const recommended = new Set(group.plan.recommendedChecks
      .filter(item => item.automatic)
      .map(item => item.workflow + ':' + item.job));
    const actual = new Set();
    const unmapped = [];
    for (const workflow of workflows.filter(item => item.headSha === headSha && (item.eventName ?? 'unknown') === eventName && samePullRequestScope(item, group.pullRequestNumbers))) {
      for (const job of workflow.jobs ?? []) {
        if (!job.startedAt || job.conclusion === 'skipped') continue;
        const identity = observedCheckIdentity(workflow.workflowPath, job.name);
        actual.add(identity);
        if (identity.includes(':<unmapped>:')) unmapped.push(identity);
      }
    }
    const matched = [...recommended].filter(item => actual.has(item));
    const missed = [...recommended].filter(item => !actual.has(item)).sort();
    const overcoverage = [...actual].filter(item => !recommended.has(item)).sort();
    return {
      headSha,
      eventName,
      pullRequestNumbers: group.pullRequestNumbers,
      recommendedCheckCount: recommended.size,
      actualStartedCheckCount: actual.size,
      matchedCheckCount: matched.length,
      missedRecommendedChecks: missed,
      unpredictedStartedChecks: overcoverage,
      unmappedActualChecks: [...new Set(unmapped)].sort(),
      precision: actual.size ? Number((matched.length / actual.size).toFixed(3)) : null,
      recall: recommended.size ? Number((matched.length / recommended.size).toFixed(3)) : null,
      mappingComplete: unmapped.length === 0,
      status: missed.length === 0 && unmapped.length === 0 ? 'all_recommended_checks_observed' : 'review_required'
    };
  }).sort((a, b) => a.headSha.localeCompare(b.headSha) || a.eventName.localeCompare(b.eventName) || a.pullRequestNumbers.join(',').localeCompare(b.pullRequestNumbers.join(',')));

  const testSuiteGroups = new Map();
  for (const workflow of workflows) {
    if (workflow.testReportCoverage?.complete === false) continue;
    for (const suite of workflow.testSuites ?? []) {
      const key = [workflow.workflowPath ?? workflow.workflowName ?? 'unknown', workflow.eventName ?? 'unknown', suite.suite, suite.runtimeLabel].join('|');
      const list = testSuiteGroups.get(key) ?? [];
      list.push({ ...suite, createdAt: workflow.createdAt });
      testSuiteGroups.set(key, list);
    }
  }
  const testSuiteSummaries = [...testSuiteGroups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, items]) => {
    const ordered = [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const recent = ordered.slice(0, windowSize);
    const previous = ordered.slice(windowSize, windowSize * 2);
    const ready = recent.length >= 3 && previous.length >= 3;
    const identities = rows => new Set(rows.flatMap(row => row.failureIdentityDigests));
    const recentFailures = identities(recent);
    const previousFailures = identities(previous);
    const medianDuration = median(recent.map(item => item.durationMs));
    const previousDuration = median(previous.map(item => item.durationMs));
    const recentFailed = median(recent.map(item => item.failedCount));
    const previousFailed = median(previous.map(item => item.failedCount));
    return {
      suiteAndRuntime: key,
      sampleCount: ordered.length,
      trendStatus: ready ? 'comparable' : 'insufficient_samples',
      recent: {
        sampleCount: recent.length,
        medianDurationMs: medianDuration,
        medianFailedCount: recentFailed,
        medianTestCount: median(recent.map(item => item.testCount)),
        distinctFailureIdentityCount: recentFailures.size
      },
      previous: ready ? {
        sampleCount: previous.length,
        medianDurationMs: previousDuration,
        medianFailedCount: previousFailed,
        medianTestCount: median(previous.map(item => item.testCount)),
        distinctFailureIdentityCount: previousFailures.size
      } : null,
      changePercent: ready ? {
        duration: Number.isFinite(previousDuration) && previousDuration > 0 ? Number((((medianDuration - previousDuration) / previousDuration) * 100).toFixed(1)) : null,
        failedCount: Number.isFinite(previousFailed) && previousFailed > 0 ? Number((((recentFailed - previousFailed) / previousFailed) * 100).toFixed(1)) : null
      } : null,
      failureIdentityDelta: ready ? {
        new: [...recentFailures].filter(identity => !previousFailures.has(identity)).length,
        persistent: [...recentFailures].filter(identity => previousFailures.has(identity)).length,
        cleared: [...previousFailures].filter(identity => !recentFailures.has(identity)).length
      } : null
    };
  });

  const duplicateInventoryGroups = new Map();
  for (const workflow of workflows) {
    if (!workflow.headSha) continue;
    for (const suite of workflow.testSuites ?? []) {
      if (suite.fileInventoryComplete !== true || !Array.isArray(suite.testFiles)) continue;
      const files = [...new Set(suite.testFiles)].sort();
      if (files.length === 0) continue;
      // Different GitHub events or PR identities are not comparable executions, even on the same SHA.
      const pullRequestNumbers = pullRequestScopeNumbers(workflow);
      const eventName = workflow.eventName ?? 'unknown';
      const inventoryKey = [workflow.headSha, eventName, pullRequestNumbers.join(',') || 'unattributed', suite.suite, suite.runtimeLabel, JSON.stringify(files)].join('|');
      const group = duplicateInventoryGroups.get(inventoryKey) ?? {
        headSha: workflow.headSha,
        eventName,
        pullRequestNumbers,
        suite: suite.suite,
        runtimeLabel: suite.runtimeLabel,
        testFiles: files,
        executions: new Map()
      };
      const executionIdentity = [workflow.runId, suite.jobKey ?? workflow.workflowPath ?? 'unknown'].join('|');
      if (!group.executions.has(executionIdentity)) {
        group.executions.set(executionIdentity, {
          runId: workflow.runId,
          jobKey: suite.jobKey ?? null,
          workflowPath: workflow.workflowPath ?? 'unknown'
        });
      }
      duplicateInventoryGroups.set(inventoryKey, group);
    }
  }
  const allInventoryGroups = [...duplicateInventoryGroups.values()];
  const completeTestSuiteExecutionCount = allInventoryGroups.reduce((sum, group) => sum + group.executions.size, 0);
  const repeatedInventoryGroups = allInventoryGroups.filter(group => group.executions.size > 1);
  const duplicateExecutionCount = repeatedInventoryGroups.reduce((sum, group) => sum + group.executions.size - 1, 0);
  const duplicateInventorySamples = [...repeatedInventoryGroups]
    .sort((a, b) => JSON.stringify([a.headSha, a.eventName, a.pullRequestNumbers, a.suite, a.runtimeLabel, a.testFiles])
      .localeCompare(JSON.stringify([b.headSha, b.eventName, b.pullRequestNumbers, b.suite, b.runtimeLabel, b.testFiles])))
    .slice(0, 25)
    .map(group => ({
      headSha: group.headSha,
      eventName: group.eventName,
      pullRequestNumbers: group.pullRequestNumbers,
      suite: group.suite,
      runtimeLabel: group.runtimeLabel,
      testFiles: group.testFiles,
      executionCount: group.executions.size,
      duplicateExecutionCount: group.executions.size - 1,
      executions: [...group.executions.values()].sort((a, b) =>
        String(a.workflowPath).localeCompare(String(b.workflowPath)) ||
        Number(a.runId) - Number(b.runId) ||
        String(a.jobKey).localeCompare(String(b.jobKey)))
    }));
  const duplicateTestExecutionMetrics = {
    status: completeTestSuiteExecutionCount ? 'measured' : 'insufficient_evidence',
    completeSuiteExecutionCount: completeTestSuiteExecutionCount,
    repeatedInventoryGroupCount: repeatedInventoryGroups.length,
    candidateDuplicateExecutionCount: duplicateExecutionCount,
    candidateDuplicateExecutionRatio: completeTestSuiteExecutionCount
      ? Number((duplicateExecutionCount / completeTestSuiteExecutionCount).toFixed(3))
      : null,
    sampleCount: repeatedInventoryGroups.length,
    sampleLimit: 25,
    samples: duplicateInventorySamples,
    basis: 'same head SHA, event, pull-request scope, suite, runtime and complete identical test-file inventory across distinct job executions; duplicate reports from the same run/job are deduplicated, samples are capped at 25, and overlap is a candidate rather than proof that executions are unnecessary'
  };

  const groups = new Map();
  for (const report of workflows) {
    const key = String(report.workflowPath ?? report.workflowName ?? 'unknown') + '|' + String(report.eventName ?? 'unknown');
    const list = groups.get(key) ?? [];
    list.push(report);
    groups.set(key, list);
  }

  const workflowSummaries = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, items]) => {
    const ordered = [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const recent = ordered.slice(0, windowSize);
    const previous = ordered.slice(windowSize, windowSize * 2);
    const ready = recent.length >= 3 && previous.length >= 3;
    const recentWindow = metricWindow(recent);
    const previousWindow = metricWindow(previous);
    const delta = (field) => {
      const before = previousWindow[field];
      const after = recentWindow[field];
      return Number.isFinite(before) && before > 0 && Number.isFinite(after)
        ? Number((((after - before) / before) * 100).toFixed(1))
        : null;
    };
    return {
      workflowAndEvent: key,
      sampleCount: ordered.length,
      trendStatus: ready ? 'comparable' : 'insufficient_samples',
      recent: recentWindow,
      previous: ready ? previousWindow : null,
      changePercent: ready ? {
        workflowDuration: delta('medianWorkflowDurationMs'),
        wallClock: delta('medianWallClockMs'),
        totalJobRuntime: delta('medianTotalJobRuntimeMs'),
        queueWait: delta('medianQueueWaitMs')
      } : null
    };
  });

  const mergedPullRequests = pullRequests.filter(item => item.merged);
  const selectedWorkLeadTimes = mergedPullRequests.map(item => item.selectedWorkLeadTimeMs).filter(Number.isFinite);
  const prOpenToMergeTimes = mergedPullRequests.map(item => Number.isFinite(item.prOpenToMergeMs)
    ? item.prOpenToMergeMs
    : item.leadTimeMs).filter(Number.isFinite);
  const runnerUsageByPr = new Map();
  for (const workflow of workflowAttempts) {
    for (const prNumber of workflow.pullRequestNumbers ?? []) {
      const usage = runnerUsageByPr.get(prNumber) ?? { runIds: new Set(), attemptKeys: new Set(), totalJobRuntimeMs: 0 };
      usage.runIds.add(workflow.runId);
      usage.attemptKeys.add(String(workflow.runId) + ':' + String(workflow.runAttempt));
      usage.totalJobRuntimeMs += Number.isFinite(workflow.totalJobRuntimeMs) ? workflow.totalJobRuntimeMs : 0;
      runnerUsageByPr.set(prNumber, usage);
    }
  }
  const acceptedPrRunnerMinutes = mergedPullRequests.map(pr => {
    const usage = runnerUsageByPr.get(pr.pullRequestNumber);
    return usage && usage.runIds.size > 0 ? {
      pullRequestNumber: pr.pullRequestNumber,
      workflowRunCount: usage.runIds.size,
      workflowAttemptCount: usage.attemptKeys.size,
      runnerMinutes: usage.totalJobRuntimeMs / 60_000
    } : null;
  }).filter(Boolean);
  const pullRequestAssociationStatusCounts = {};
  for (const workflow of workflowAttempts) {
    const status = workflow.pullRequestAssociationStatus ??
      ((workflow.pullRequestNumbers ?? []).length ? 'event_payload' : 'not_provided');
    pullRequestAssociationStatusCounts[status] = (pullRequestAssociationStatusCounts[status] ?? 0) + 1;
  }
  const pullRequestAssociationMetrics = {
    status: workflows.length ? 'measured' : 'insufficient_evidence',
    sampleCount: workflowAttempts.length,
    associatedWorkflowAttemptCount: workflowAttempts.filter(item => (item.pullRequestNumbers ?? []).length > 0).length,
    unassociatedWorkflowAttemptCount: workflowAttempts.filter(item => (item.pullRequestNumbers ?? []).length === 0).length,
    statusCounts: pullRequestAssociationStatusCounts
  };
  const runnerMinutesPerMergedPullRequest = {
    status: acceptedPrRunnerMinutes.length ? 'measured_proxy' : 'insufficient_evidence',
    sampleCount: acceptedPrRunnerMinutes.length,
    medianRunnerMinutes: median(acceptedPrRunnerMinutes.map(item => item.runnerMinutes)),
    p90RunnerMinutes: percentile(acceptedPrRunnerMinutes.map(item => item.runnerMinutes), 0.9),
    samples: acceptedPrRunnerMinutes,
    basis: 'sum of workflow job runtime linked to each merged PR; runner-minute proxy, not billed currency cost'
  };
  return {
    schemaVersion: 1,
    kind: 'engineering_metrics_aggregate',
    generatedAt: new Date().toISOString(),
    workflowGroups: workflowSummaries,
    testSuiteGroups: testSuiteSummaries,
    testTargetInventoryComparisons: { sampleCount: testTargetInventoryComparisons.length, samples: testTargetInventoryComparisons },
    testImpactPlanComparisons: {
      sampleCount: impactComparisons.length,
      meanPrecision: mean(impactComparisons.map(item => item.precision)),
      meanRecall: mean(impactComparisons.map(item => item.recall)),
      samples: impactComparisons,
      jobLevelSampleCount: impactJobComparisons.length,
      jobLevelMeanPrecision: mean(impactJobComparisons.map(item => item.precision)),
      jobLevelMeanRecall: mean(impactJobComparisons.map(item => item.recall)),
      jobLevelSamples: impactJobComparisons
    },
    workflowReruns: {
      ...rerunMetrics,
      sampleCount: rerunMetrics.observedWorkflowRunCount,
      additionalAttemptsObserved: rerunMetrics.additionalAttemptCount,
      rerunRunRate: rerunMetrics.rerunRate
    },
    duplicateTestExecution: duplicateTestExecutionMetrics,
    testIdentityOverlap: testIdentityOverlapMetrics,
    pullRequestAssociation: pullRequestAssociationMetrics,
    runnerMinutesPerMergedPullRequest,
    telemetryAvailability: {
      flakyTestRate: flakyTestMetrics,
      prReworkRate: { status: 'not_measurable', reason: 'the collector currently records PR close events, not review-request and synchronize event history' },
      escapedDefectRate: { status: 'not_measurable', reason: 'no confirmed post-merge issue-to-regression linkage source is collected' },
      mutationScore: { status: 'not_measurable', reason: 'no mutation-run inventory is collected' },
      branchAge: { status: 'not_measurable', reason: 'branch-ref and commit-age inventory is not part of workflow-run artifacts' },
      billedCost: { status: 'not_measurable', reason: 'GitHub billing/cost data is not exposed to this collector' }
    },
    mergedPullRequests: {
      sampleCount: mergedPullRequests.length,
      selectedWorkLeadTimeSampleCount: selectedWorkLeadTimes.length,
      medianSelectedWorkLeadTimeMs: median(selectedWorkLeadTimes),
      prOpenToMergeSampleCount: prOpenToMergeTimes.length,
      medianPrOpenToMergeMs: median(prOpenToMergeTimes),
      // Backward-compatible alias for historical dashboards; this is PR open-to-merge, not selected-work lead time.
      medianLeadTimeMs: median(prOpenToMergeTimes),
      medianCommitCount: median(mergedPullRequests.map(item => item.commitCount)),
      medianChangedFileCount: median(mergedPullRequests.map(item => item.changedFileCount))
    },
    interpretation: 'Compare like workflow/event groups only. A trend is eligible only with at least three samples in each window. Reruns use complete observed attempt sequences; partial sequences are excluded. Flaky rate requires complete hashed test-outcome inventories and opposite outcomes for the same SHA/workflow/job/suite/runtime identity. Duplicate execution is only a same-SHA/suite/runtime/complete-inventory overlap candidate; PR attribution uses event payload or commit-associated PR lookup; runner minutes are a proxy, not billed cost. Commit count is not a rework-rate measure; PR rework, escaped-defect, mutation, branch-age and monetary-cost rates remain unavailable without their source events.'
  };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function readMetricReports(directory) {
  const files = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) visit(fullPath);
      else if (entry.isFile() && entry.name.endsWith('.json')) files.push(fullPath);
    }
  }
  visit(directory);
  return files.map(readJson);
}

function main() {
  const [, , mode, first, second, third, fourth, fifth] = process.argv;
  let result;
  if (mode === 'workflow-run' && first && second) {
    result = summarizeWorkflowRun(readJson(first), readJson(second), summarizeTestReports(third, readJson(first).workflow_run), summarizeTestImpactPlan(fourth, readJson(first).workflow_run), fifth ? readJson(fifth) : { status: 'not_provided', pullRequests: [] });
  } else if (mode === 'pull-request' && first) {
    result = summarizePullRequest(readJson(first));
  } else if (mode === 'aggregate' && first) {
    const records = readMetricReports(first);
    result = aggregateEngineeringMetrics(records);
  } else {
    fail('usage: node summarize-engineering-metrics.mjs workflow-run <event.json> <jobs.json> [test-report-directory] [impact-plan-directory] [commit-pull-requests.json] | pull-request <event.json> | aggregate <metrics-directory>');
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  try {
    main();
  } catch (error) {
    process.stderr.write('engineering-metrics: ' + error.message + '\n');
    process.exitCode = 2;
  }
}
