import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWorkflowGraph } from '../src/crm-workflow-graph-compiler.mjs';

const graph = () => ({
  schemaVersion: 1,
  nodes: [
    { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
    { id: 'condition-1', type: 'condition', config: { conditions: { source: 'Avito' } } },
    { id: 'action-1', type: 'action', config: {
      actionType: 'notify_manager', notificationTitle: 'New lead', notificationMessage: 'Review lead'
    } }
  ],
  edges: [
    { id: 'edge-1', from: 'trigger-1', to: 'condition-1' },
    { id: 'edge-2', from: 'condition-1', to: 'action-1' }
  ]
});

test('compiles a valid graph into an ordered descriptive plan', () => {
  const plan = compileWorkflowGraph(graph());
  assert.equal(plan.planSchemaVersion, 1);
  assert.equal(plan.compilerVersion, 1);
  assert.equal(plan.entryStepId, 'trigger-1');
  assert.deepEqual(plan.steps.map(step => step.stepId), ['trigger-1', 'condition-1', 'action-1']);
  assert.deepEqual(plan.steps.map(step => step.operation), ['trigger', 'condition', 'action']);
  assert.equal(plan.steps[2].nextStepId, null);
});

test('produces stable plan and registry fingerprints', () => {
  const first = compileWorkflowGraph(graph());
  const second = compileWorkflowGraph(graph());
  assert.equal(first.planFingerprint, second.planFingerprint);
  assert.equal(first.sourceGraphFingerprint, second.sourceGraphFingerprint);
  assert.equal(first.registryFingerprint, second.registryFingerprint);
  assert.match(first.planFingerprint, /^[a-f0-9]{64}$/);
});

test('input node and edge order does not affect compiled plan', () => {
  const first = graph();
  const second = graph();
  second.nodes.reverse();
  second.edges.reverse();
  assert.deepEqual(compileWorkflowGraph(first), compileWorkflowGraph(second));
});

test('rejects invalid graphs and retains validation details', () => {
  const input = graph();
  input.nodes[0].config.triggerEventType = 'lead.deleted';
  assert.throws(() => compileWorkflowGraph(input), error =>
    error.code === 'invalid_workflow_graph' &&
    error.validation.errors.some(issue => issue.code === 'unsupported_trigger'));
});

test('returns deeply immutable plan objects', () => {
  const plan = compileWorkflowGraph(graph());
  assert.ok(Object.isFrozen(plan));
  assert.ok(Object.isFrozen(plan.steps));
  assert.ok(Object.isFrozen(plan.steps[0].config));
  assert.throws(() => plan.steps.push({}), TypeError);
});

test('plan preserves explicit non-execution boundary', () => {
  const plan = compileWorkflowGraph(graph());
  assert.equal(Object.hasOwn(plan, 'execute'), false);
  assert.equal(Object.hasOwn(plan, 'runId'), false);
  assert.equal(Object.hasOwn(plan, 'jobId'), false);
});
