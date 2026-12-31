import fs from 'node:fs';

const THRESHOLDS = Object.freeze({
  comparableWorkflowSamples: 6,
  queueWaitMs: 30_000,
  queueWaitToWallClockRatio: 0.25,
  duplicateSuiteExecutions: 10,
  duplicateInventoryGroups: 3,
  duplicateExecutionRatio: 0.15,
  rerunSamples: 10,
  rerunRate: 0.2,
  flakyComparableIdentities: 20,
  flakyRate: 0.02,
  impactPlanSamples: 30,
  plannerMinimumRecall: 1,
  plannerLowPrecision: 0.7,
  runnerMinuteSamples: 10,
  p90RunnerMinutes: 60
});

function fail(message) {
  const error = new Error(message);
  error.code = 'engineering_optimization_input_invalid';
  throw error;
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function evaluate(evaluations, recommendations, id, eligible, triggered, reason, evidence, recommendation) {
  const status = !eligible ? 'insufficient_evidence' : triggered ? 'triggered' : 'not_triggered';
  evaluations.push({ id, status, reason, evidence });
  if (triggered) recommendations.push(recommendation);
}

export function recommendEngineeringOptimizations(aggregate) {
  if (!aggregate || aggregate.kind !== 'engineering_metrics_aggregate' || aggregate.schemaVersion !== 1) {
    fail('expected a schemaVersion 1 engineering_metrics_aggregate');
  }
  if (!Array.isArray(aggregate.workflowGroups) || !aggregate.duplicateTestExecution ||
      !aggregate.workflowReruns || !aggregate.telemetryAvailability || !aggregate.testImpactPlanComparisons ||
      !aggregate.runnerMinutesPerMergedPullRequest) {
    fail('aggregate is missing required workflow, planner, rerun, duplicate-execution or runner metrics');
  }

  const evaluations = [];
  const recommendations = [];

  const queueCandidates = aggregate.workflowGroups.filter(group => {
    if (group.trendStatus !== 'comparable' || group.sampleCount < THRESHOLDS.comparableWorkflowSamples) return false;
    const queue = group.recent?.medianQueueWaitMs;
    const wall = group.recent?.medianWallClockMs;
    return finite(queue) && finite(wall) && wall > 0;
  });
  const queueSignals = queueCandidates.map(group => ({
    workflowAndEvent: group.workflowAndEvent,
    sampleCount: group.sampleCount,
    medianQueueWaitMs: group.recent.medianQueueWaitMs,
    medianWallClockMs: group.recent.medianWallClockMs,
    queueWaitRatio: Number((group.recent.medianQueueWaitMs / group.recent.medianWallClockMs).toFixed(3))
  })).filter(item => item.medianQueueWaitMs >= THRESHOLDS.queueWaitMs &&
    item.queueWaitRatio >= THRESHOLDS.queueWaitToWallClockRatio);
  evaluate(evaluations, recommendations, 'runner_queue_bottleneck',
    queueCandidates.length > 0, queueSignals.length > 0,
    queueCandidates.length ? 'no comparable workflow group crossed both queue thresholds' : 'fewer than six comparable observations or queue/wall-clock values unavailable',
    queueSignals,
    {
      id: 'runner_queue_bottleneck',
      priority: 'P2',
      signal: 'queue_wait',
      observation: 'Runner queue wait is a material share of workflow wall-clock time.',
      evidence: queueSignals,
      recommendedReview: 'Review runner queue distribution, concurrency groups and avoidable overlapping workflow triggers. Do not increase parallelism or runner capacity without a measured capacity analysis.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const duplicate = aggregate.duplicateTestExecution;
  const duplicateEligible = duplicate.status === 'measured' &&
    duplicate.completeSuiteExecutionCount >= THRESHOLDS.duplicateSuiteExecutions &&
    duplicate.repeatedInventoryGroupCount >= THRESHOLDS.duplicateInventoryGroups &&
    finite(duplicate.candidateDuplicateExecutionRatio);
  const duplicateTriggered = duplicateEligible &&
    duplicate.candidateDuplicateExecutionRatio >= THRESHOLDS.duplicateExecutionRatio;
  evaluate(evaluations, recommendations, 'duplicate_test_execution',
    duplicateEligible, duplicateTriggered,
    duplicateEligible ? 'candidate overlap ratio is below the review threshold' : 'fewer than ten complete suite executions, fewer than three repeated inventory groups, or incomplete evidence',
    {
      completeSuiteExecutionCount: duplicate.completeSuiteExecutionCount,
      repeatedInventoryGroupCount: duplicate.repeatedInventoryGroupCount,
      candidateDuplicateExecutionRatio: duplicate.candidateDuplicateExecutionRatio
    },
    {
      id: 'duplicate_test_execution',
      priority: 'P1',
      signal: 'candidate_duplicate_execution',
      observation: 'Repeated identical suite/runtime/test-file inventories occur across distinct job executions.',
      evidence: {
        completeSuiteExecutionCount: duplicate.completeSuiteExecutionCount,
        repeatedInventoryGroupCount: duplicate.repeatedInventoryGroupCount,
        candidateDuplicateExecutionRatio: duplicate.candidateDuplicateExecutionRatio
      },
      recommendedReview: 'Map each overlap to its workflow trigger, required-check identity and independent acceptance boundary. Propose consolidation only when the exact test set, failure propagation and mandatory-check coverage remain equivalent.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const reruns = aggregate.workflowReruns;
  const rerunEligible = reruns.status === 'measured' && reruns.sampleCount >= THRESHOLDS.rerunSamples &&
    finite(reruns.rerunRunRate);
  const rerunTriggered = rerunEligible && reruns.rerunRunRate >= THRESHOLDS.rerunRate;
  evaluate(evaluations, recommendations, 'workflow_reruns',
    rerunEligible, rerunTriggered,
    rerunEligible ? 'observed rerun rate is below the investigation threshold' : 'fewer than ten observed workflow runs or rerun evidence unavailable',
    { sampleCount: reruns.sampleCount, rerunRunCount: reruns.rerunRunCount, rerunRunRate: reruns.rerunRunRate },
    {
      id: 'workflow_reruns',
      priority: 'P2',
      signal: 'rerun_rate',
      observation: 'A material share of completed workflow runs has additional attempts.',
      evidence: { sampleCount: reruns.sampleCount, rerunRunCount: reruns.rerunRunCount, rerunRunRate: reruns.rerunRunRate },
      recommendedReview: 'Classify reruns by failure identity, workflow, runtime and cause before changing tests or concurrency. A rerun is not by itself proof of a flaky test.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const flaky = aggregate.telemetryAvailability.flakyTestRate;
  const flakyEligible = flaky?.status === 'measured' && flaky.comparableTestIdentityCount >= THRESHOLDS.flakyComparableIdentities &&
    finite(flaky.flakyRate);
  const flakyTriggered = flakyEligible && flaky.flakyRate >= THRESHOLDS.flakyRate;
  evaluate(evaluations, recommendations, 'flaky_test_rate',
    flakyEligible, flakyTriggered,
    flakyEligible ? 'measured flaky rate is below the investigation threshold' : 'fewer than twenty comparable test identities or incomplete/legacy outcome evidence',
    {
      comparableTestIdentityCount: flaky?.comparableTestIdentityCount ?? 0,
      flakyTestIdentityCount: flaky?.flakyTestIdentityCount ?? 0,
      flakyRate: flaky?.flakyRate ?? null,
      status: flaky?.status ?? 'unavailable'
    },
    {
      id: 'flaky_test_rate',
      priority: 'P1',
      signal: 'same_sha_flaky_tests',
      observation: 'A material share of comparable test identities alternates between pass and fail on the same source SHA and execution contract.',
      evidence: {
        comparableTestIdentityCount: flaky.comparableTestIdentityCount,
        flakyTestIdentityCount: flaky.flakyTestIdentityCount,
        flakyRate: flaky.flakyRate
      },
      recommendedReview: 'Inspect the affected suite/runtime and isolate environmental, ordering, timing and shared-state causes. Do not quarantine, skip or weaken the affected tests.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const planner = aggregate.testImpactPlanComparisons;
  const workflowSamples = Array.isArray(planner.samples) ? planner.samples : [];
  const jobSamples = Array.isArray(planner.jobLevelSamples) ? planner.jobLevelSamples : [];
  const workflowEvidenceComplete = planner.sampleCount >= THRESHOLDS.impactPlanSamples &&
    workflowSamples.length === planner.sampleCount &&
    workflowSamples.every(item => item.eventName === 'pull_request' && Array.isArray(item.pullRequestNumbers) && item.pullRequestNumbers.length === 1 && item.recommendedWorkflowCount > 0 && Array.isArray(item.missedRecommendedWorkflows) && finite(item.recall) && finite(item.precision));
  const jobEvidenceComplete = planner.jobLevelSampleCount >= THRESHOLDS.impactPlanSamples &&
    jobSamples.length === planner.jobLevelSampleCount &&
    jobSamples.every(item => item.eventName === 'pull_request' && Array.isArray(item.pullRequestNumbers) && item.pullRequestNumbers.length === 1 && item.recommendedCheckCount > 0 && Array.isArray(item.missedRecommendedChecks) && finite(item.recall) && finite(item.precision));
  const plannerEligible = workflowEvidenceComplete && jobEvidenceComplete &&
    finite(planner.meanRecall) && finite(planner.meanPrecision) && finite(planner.jobLevelMeanRecall) && finite(planner.jobLevelMeanPrecision);
  const missedWorkflowSampleCount = workflowSamples.filter(item =>
    Array.isArray(item.missedRecommendedWorkflows) && item.missedRecommendedWorkflows.length > 0).length;
  const missedJobSampleCount = jobSamples.filter(item =>
    Array.isArray(item.missedRecommendedChecks) && item.missedRecommendedChecks.length > 0).length;
  const unmappedJobSampleCount = jobSamples.filter(item => item.mappingComplete !== true).length;
  const plannerRecallGap = plannerEligible && (
    planner.meanRecall < THRESHOLDS.plannerMinimumRecall ||
    planner.jobLevelMeanRecall < THRESHOLDS.plannerMinimumRecall ||
    missedWorkflowSampleCount > 0 || missedJobSampleCount > 0 || unmappedJobSampleCount > 0
  );
  const plannerLowPrecision = plannerEligible && (
    planner.meanPrecision < THRESHOLDS.plannerLowPrecision ||
    (finite(planner.jobLevelMeanPrecision) && planner.jobLevelMeanPrecision < THRESHOLDS.plannerLowPrecision)
  );
  const plannerEvidence = {
    workflowSampleCount: planner.sampleCount,
    meanRecall: planner.meanRecall,
    meanPrecision: planner.meanPrecision,
    jobLevelSampleCount: planner.jobLevelSampleCount ?? 0,
    jobLevelMeanRecall: planner.jobLevelMeanRecall ?? null,
    jobLevelMeanPrecision: planner.jobLevelMeanPrecision ?? null,
    missedWorkflowSampleCount,
    missedJobSampleCount,
    unmappedJobSampleCount
  };
  evaluate(evaluations, recommendations, 'test_impact_planner',
    plannerEligible, plannerRecallGap || plannerLowPrecision,
    plannerEligible ? 'workflow-level and job-level planner evidence is complete; review thresholds are evaluated against arithmetic means and every observed miss' : 'fewer than thirty complete workflow and job plan/actual comparisons, a sample has no automatic recommendation, or precision/recall evidence is unavailable',
    plannerEvidence,
    {
      id: 'test_impact_planner',
      priority: 'P1',
      signal: plannerRecallGap ? 'mandatory_check_recall_gap' : 'planner_overcoverage',
      observation: plannerRecallGap
        ? 'At least one workflow/job recommendation was missed, job mapping is incomplete, or arithmetic-mean recall is below 100%; recommendations must not be used to omit checks.'
        : 'The planner has high overcoverage; this is a review candidate, not permission to skip checks.',
      evidence: plannerEvidence,
      recommendedReview: plannerRecallGap
        ? 'Inspect every missed workflow and job identity and every unmapped check; strengthen path/dependency mappings and negative tests. Keep the full applicable test fallback.'
        : 'Review component-to-test mappings and historical replay coverage. Keep the planner in shadow mode until mandatory workflow and job recall are 100%, all adversarial gates pass and wall-clock savings are proven.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const runner = aggregate.runnerMinutesPerMergedPullRequest;
  const runnerEligible = runner.status === 'measured_proxy' && runner.sampleCount >= THRESHOLDS.runnerMinuteSamples &&
    finite(runner.p90RunnerMinutes);
  const runnerTriggered = runnerEligible && runner.p90RunnerMinutes >= THRESHOLDS.p90RunnerMinutes;
  evaluate(evaluations, recommendations, 'runner_minutes_tail',
    runnerEligible, runnerTriggered,
    runnerEligible ? 'p90 runner-minute proxy is below the review threshold' : 'fewer than ten accepted PR samples or runner-minute proxy unavailable',
    { sampleCount: runner.sampleCount, p90RunnerMinutes: runner.p90RunnerMinutes, basis: runner.basis },
    {
      id: 'runner_minutes_tail',
      priority: 'P2',
      signal: 'runner_minute_proxy',
      observation: 'The p90 accepted-PR runner-minute proxy is elevated.',
      evidence: { sampleCount: runner.sampleCount, p90RunnerMinutes: runner.p90RunnerMinutes, basis: runner.basis },
      recommendedReview: 'Identify the longest accepted slices and their necessary independent checks. Optimize redundant work before changing matrix coverage; runner minutes are not billed currency cost.',
      automation: 'none',
      releaseEffect: 'none'
    });

  const priorityOrder = { P1: 1, P2: 2, P3: 3 };
  recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || a.id.localeCompare(b.id));
  const insufficient = evaluations.some(item => item.status === 'insufficient_evidence');
  return {
    schemaVersion: 1,
    kind: 'engineering_optimization_recommendations',
    generatedAt: new Date().toISOString(),
    sourceAggregateGeneratedAt: aggregate.generatedAt ?? null,
    mode: 'shadow_only',
    status: recommendations.length ? 'review_recommended' : insufficient ? 'insufficient_evidence' : 'no_actionable_recommendation',
    automatedChangesAllowed: false,
    decisionAuthority: 'Release Control and explicit owner approval',
    thresholds: THRESHOLDS,
    evaluations,
    recommendations,
    guardrails: [
      'No test, workflow, runtime matrix, required check or release gate may be skipped or weakened.',
      'Unknown or incomplete evidence requires the full applicable check set.',
      'The optimizer cannot approve/merge its own changes or close release blockers.',
      'Workflow overlap is a candidate until required-check identity and independent acceptance are verified.',
      'Recommendations require human review and a controlled experiment with rollback evidence.'
    ]
  };
}

function main() {
  const [, , inputPath] = process.argv;
  if (!inputPath) fail('usage: node recommend-engineering-optimizations.mjs <aggregate.json>');
  const aggregate = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  process.stdout.write(JSON.stringify(recommendEngineeringOptimizations(aggregate), null, 2) + '\n');
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  try {
    main();
  } catch (error) {
    process.stderr.write('engineering-optimization-recommendations: ' + error.message + '\n');
    process.exitCode = 2;
  }
}
