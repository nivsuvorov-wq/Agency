import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendEngineeringOptimizations } from '../recommend-engineering-optimizations.mjs';

function aggregate(overrides = {}) {
  return {
    schemaVersion: 1,
    kind: 'engineering_metrics_aggregate',
    generatedAt: '2026-12-31T00:00:00.000Z',
    workflowGroups: [],
    duplicateTestExecution: {
      status: 'insufficient_evidence',
      completeSuiteExecutionCount: 0,
      repeatedInventoryGroupCount: 0,
      candidateDuplicateExecutionRatio: null
    },
    workflowReruns: { status: 'insufficient_evidence', sampleCount: 0, rerunRunCount: 0, rerunRunRate: null },
    telemetryAvailability: {
      flakyTestRate: { status: 'insufficient_evidence', comparableTestIdentityCount: 0, flakyTestIdentityCount: 0, flakyRate: null }
    },
    testImpactPlanComparisons: { sampleCount: 0, meanPrecision: null, meanRecall: null, jobLevelSampleCount: 0, jobLevelMeanPrecision: null, jobLevelMeanRecall: null, samples: [], jobLevelSamples: [] },
    runnerMinutesPerMergedPullRequest: { status: 'insufficient_evidence', sampleCount: 0, p90RunnerMinutes: null },
    ...overrides
  };
}

test('insufficient evidence produces no actionable recommendation and preserves shadow-only guardrails', () => {
  const result = recommendEngineeringOptimizations(aggregate());
  assert.equal(result.status, 'insufficient_evidence');
  assert.equal(result.mode, 'shadow_only');
  assert.equal(result.automatedChangesAllowed, false);
  assert.equal(result.recommendations.length, 0);
  assert.ok(result.evaluations.every(item => item.status === 'insufficient_evidence'));
  assert.ok(result.guardrails.some(item => item.includes('No test, workflow')));
});

test('measured threshold crossings produce bounded human-review recommendations', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    workflowGroups: [{
      workflowAndEvent: '.github/workflows/source-tree.yml|pull_request',
      trendStatus: 'comparable',
      sampleCount: 6,
      recent: { medianQueueWaitMs: 30_000, medianWallClockMs: 100_000 }
    }],
    duplicateTestExecution: {
      status: 'measured',
      completeSuiteExecutionCount: 10,
      repeatedInventoryGroupCount: 3,
      candidateDuplicateExecutionRatio: 0.15
    },
    workflowReruns: { status: 'measured', sampleCount: 10, rerunRunCount: 2, rerunRunRate: 0.2 },
    telemetryAvailability: {
      flakyTestRate: { status: 'measured', comparableTestIdentityCount: 20, flakyTestIdentityCount: 1, flakyRate: 0.02 }
    },
    testImpactPlanComparisons: {
      sampleCount: 30,
      meanPrecision: 0.8,
      meanRecall: 0.99,
      samples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedWorkflowCount: 2,
        precision: 0.8,
        recall: index === 0 ? 0.7 : 1,
        missedRecommendedWorkflows: index === 0 ? ['.github/workflows/key-os-source-tree-ci.yml'] : []
      })),
      jobLevelSampleCount: 30,
      jobLevelMeanPrecision: 0.8,
      jobLevelMeanRecall: 0.99,
      jobLevelSamples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedCheckCount: 1,
        precision: 0.8,
        recall: index === 0 ? 0.7 : 1,
        mappingComplete: true,
        missedRecommendedChecks: index === 0 ? ['.github/workflows/key-os-source-tree-ci.yml:baseline'] : []
      }))
    },
    runnerMinutesPerMergedPullRequest: { status: 'measured_proxy', sampleCount: 10, p90RunnerMinutes: 60, basis: 'runner-minute proxy' }
  }));
  assert.equal(result.status, 'review_recommended');
  assert.deepEqual(result.recommendations.map(item => item.id), [
    'duplicate_test_execution',
    'flaky_test_rate',
    'test_impact_planner',
    'runner_minutes_tail',
    'runner_queue_bottleneck',
    'workflow_reruns'
  ]);
  assert.ok(result.recommendations.every(item => item.automation === 'none' && item.releaseEffect === 'none'));
  assert.ok(result.recommendations.every(item => item.recommendedReview.length > 0));
});

test('partial flake evidence and sub-threshold signals do not trigger recommendations', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    workflowGroups: [{
      workflowAndEvent: 'workflow|pull_request',
      trendStatus: 'comparable',
      sampleCount: 6,
      recent: { medianQueueWaitMs: 29_999, medianWallClockMs: 100_000 }
    }],
    duplicateTestExecution: {
      status: 'measured',
      completeSuiteExecutionCount: 9,
      repeatedInventoryGroupCount: 2,
      candidateDuplicateExecutionRatio: 0.5
    },
    workflowReruns: { status: 'measured', sampleCount: 9, rerunRunCount: 5, rerunRunRate: 0.55 },
    telemetryAvailability: {
      flakyTestRate: { status: 'partial', comparableTestIdentityCount: 100, flakyTestIdentityCount: 50, flakyRate: 0.5 }
    },
    testImpactPlanComparisons: { sampleCount: 29, meanPrecision: 0.2, meanRecall: 0.5 },
    runnerMinutesPerMergedPullRequest: { status: 'measured_proxy', sampleCount: 9, p90RunnerMinutes: 100, basis: 'runner-minute proxy' }
  }));
  assert.equal(result.status, 'insufficient_evidence');
  assert.equal(result.recommendations.length, 0);
  assert.ok(result.evaluations.every(item => item.status === 'insufficient_evidence' || item.status === 'not_triggered'));
});

test('invalid aggregate schemas fail closed', () => {
  assert.throws(() => recommendEngineeringOptimizations({ kind: 'wrong', schemaVersion: 1 }), {
    code: 'engineering_optimization_input_invalid'
  });
});

test('planner evidence remains insufficient when job-level observations are missing', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    testImpactPlanComparisons: {
      sampleCount: 30,
      meanPrecision: 1,
      meanRecall: 1,
      samples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedWorkflowCount: 2,
        precision: 1,
        recall: 1,
        missedRecommendedWorkflows: []
      })),
      jobLevelSampleCount: 0,
      jobLevelMeanPrecision: null,
      jobLevelMeanRecall: null,
      jobLevelSamples: []
    }
  }));
  const evaluation = result.evaluations.find(item => item.id === 'test_impact_planner');
  assert.equal(evaluation.status, 'insufficient_evidence');
  assert.equal(result.recommendations.some(item => item.id === 'test_impact_planner'), false);
});

test('planner evidence remains insufficient when pull-request attribution is ambiguous', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    testImpactPlanComparisons: {
      sampleCount: 30,
      meanPrecision: 1,
      meanRecall: 1,
      samples: Array.from({ length: 30 }, () => ({
        eventName: 'pull_request',
        pullRequestNumbers: [101, 202],
        recommendedWorkflowCount: 2,
        precision: 1,
        recall: 1,
        missedRecommendedWorkflows: []
      })),
      jobLevelSampleCount: 30,
      jobLevelMeanPrecision: 1,
      jobLevelMeanRecall: 1,
      jobLevelSamples: Array.from({ length: 30 }, () => ({
        eventName: 'pull_request',
        pullRequestNumbers: [101, 202],
        recommendedCheckCount: 1,
        precision: 1,
        recall: 1,
        mappingComplete: true,
        missedRecommendedChecks: []
      }))
    }
  }));
  const evaluation = result.evaluations.find(item => item.id === 'test_impact_planner');
  assert.equal(evaluation.status, 'insufficient_evidence');
  assert.equal(result.recommendations.some(item => item.id === 'test_impact_planner'), false);
});


test('planner evidence remains insufficient when job-level precision is missing', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    testImpactPlanComparisons: {
      sampleCount: 30,
      meanPrecision: 1,
      meanRecall: 1,
      samples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedWorkflowCount: 2,
        precision: 1,
        recall: 1,
        missedRecommendedWorkflows: []
      })),
      jobLevelSampleCount: 30,
      jobLevelMeanRecall: 1,
      jobLevelMeanPrecision: null,
      jobLevelSamples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedCheckCount: 1,
        recall: 1,
        mappingComplete: true,
        missedRecommendedChecks: []
      }))
    }
  }));
  const evaluation = result.evaluations.find(item => item.id === 'test_impact_planner');
  assert.equal(evaluation.status, 'insufficient_evidence');
  assert.equal(result.recommendations.some(item => item.id === 'test_impact_planner'), false);
});


test('planner evidence remains insufficient when per-sample miss inventories are missing', () => {
  const result = recommendEngineeringOptimizations(aggregate({
    testImpactPlanComparisons: {
      sampleCount: 30,
      meanPrecision: 1,
      meanRecall: 1,
      samples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedWorkflowCount: 2,
        precision: 1,
        recall: 1
      })),
      jobLevelSampleCount: 30,
      jobLevelMeanRecall: 1,
      jobLevelMeanPrecision: 1,
      jobLevelSamples: Array.from({ length: 30 }, (_, index) => ({
        eventName: 'pull_request',
        pullRequestNumbers: [index + 1],
        recommendedCheckCount: 1,
        recall: 1,
        precision: 1,
        mappingComplete: true
      }))
    }
  }));
  const evaluation = result.evaluations.find(item => item.id === 'test_impact_planner');
  assert.equal(evaluation.status, 'insufficient_evidence');
  assert.equal(result.recommendations.some(item => item.id === 'test_impact_planner'), false);
});
