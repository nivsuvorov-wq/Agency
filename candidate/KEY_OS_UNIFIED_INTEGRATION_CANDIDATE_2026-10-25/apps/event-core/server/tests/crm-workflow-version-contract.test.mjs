import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkflowVersionArtifact,
  normalizeWorkflowVersionArtifact,
  buildWorkflowVersionCreateCommand
} from '../src/crm-workflow-version-contract.mjs';

function graph() {
  return {
    schemaVersion: 1,
    nodes: [
      { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
      { id: 'action-1', type: 'action', config: {
        actionType: 'notify_manager',
        notificationTitle: 'New lead',
        notificationMessage: 'A lead was created'
      } }
    ],
    edges: [{ id: 'edge-1', from: 'trigger-1', to: 'action-1' }]
  };
}

function input() {
  return { workflowId: 'workflow-1', workflowVersionId: 'workflow-version-1', graph: graph() };
}

test('builds a canonical artifact with graph and plan fingerprints linked', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  assert.equal(artifact.schemaVersion, 1);
  assert.equal(artifact.plan.sourceGraphFingerprint, artifact.graphFingerprint);
  assert.equal(artifact.plan.planFingerprint, artifact.planFingerprint);
  assert.equal(artifact.compilerVersion, artifact.plan.compilerVersion);
  assert.equal(artifact.registryFingerprint, artifact.plan.registryFingerprint);
});

test('equivalent graph array order produces the same artifact fingerprints', () => {
  const first = buildWorkflowVersionArtifact(input());
  const reordered = graph();
  reordered.nodes.reverse();
  reordered.edges.reverse();
  const second = buildWorkflowVersionArtifact({ ...input(), graph: reordered });
  assert.equal(first.graphFingerprint, second.graphFingerprint);
  assert.equal(first.planFingerprint, second.planFingerprint);
});

test('artifact and nested snapshots are deeply frozen', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  assert.ok(Object.isFrozen(artifact));
  assert.ok(Object.isFrozen(artifact.graph.nodes));
  assert.ok(Object.isFrozen(artifact.plan.steps[0].config));
  assert.throws(() => artifact.graph.nodes.push({}), TypeError);
});

test('builder does not mutate caller graph', () => {
  const supplied = input();
  const before = JSON.stringify(supplied);
  buildWorkflowVersionArtifact(supplied);
  assert.equal(JSON.stringify(supplied), before);
});

test('normalizer accepts a canonical artifact', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  const normalized = normalizeWorkflowVersionArtifact(artifact);
  assert.deepEqual(normalized, artifact);
});

test('normalizer rejects a changed graph fingerprint', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  assert.throws(() => normalizeWorkflowVersionArtifact({
    ...artifact,
    graphFingerprint: '0'.repeat(64)
  }), error => error.code === 'invalid_workflow_version_artifact' &&
    error.validation.errors.some(item => item.code === 'graph_fingerprint_mismatch'));
});

test('normalizer rejects a tampered compiled plan even when graph is unchanged', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  const plan = { ...artifact.plan, compilerVersion: 99 };
  assert.throws(() => normalizeWorkflowVersionArtifact({ ...artifact, plan }), error =>
    error.code === 'invalid_workflow_version_artifact' &&
    error.validation.errors.some(item => item.code === 'compiled_plan_mismatch'));
});

test('normalizer rejects unsupported artifact fields', () => {
  const artifact = buildWorkflowVersionArtifact(input());
  assert.throws(() => normalizeWorkflowVersionArtifact({ ...artifact, activated: true }),
    error => error.code === 'unsupported_workflow_version_artifact_field');
});

test('invalid graph is rejected with the graph validator report', () => {
  const supplied = input();
  supplied.graph.nodes = [];
  assert.throws(() => buildWorkflowVersionArtifact(supplied), error =>
    error.code === 'invalid_workflow_graph' && error.validation?.valid === false);
});

test('create command requires optimistic revision and idempotency identity', () => {
  const command = buildWorkflowVersionCreateCommand({
    ...input(), expectedRevision: 4, idempotencyKey: 'request-1'
  });
  assert.equal(command.expectedRevision, 4);
  assert.equal(command.artifact.workflowId, 'workflow-1');
  assert.ok(command.transaction.operations.includes('allocate_version_number'));
  assert.ok(command.transaction.operations.indexOf('resolve_idempotency_key') <
    command.transaction.operations.indexOf('compare_expected_revision'));
  assert.ok(Object.isFrozen(command));
});

test('create command rejects invalid expected revision and idempotency key', () => {
  assert.throws(() => buildWorkflowVersionCreateCommand({
    ...input(), expectedRevision: -1, idempotencyKey: 'request-1'
  }), error => error.code === 'invalid_workflow_expected_revision');
  assert.throws(() => buildWorkflowVersionCreateCommand({
    ...input(), expectedRevision: 1, idempotencyKey: ''
  }), error => error.code === 'invalid_workflow_version_idempotency_key');
});

test('artifact builder rejects caller-supplied lifecycle and storage fields', () => {
  assert.throws(() => buildWorkflowVersionArtifact({ ...input(), activated: true }),
    error => error.code === 'unsupported_workflow_version_artifact_input');
});

test('create command rejects unrecognized lifecycle fields', () => {
  assert.throws(() => buildWorkflowVersionCreateCommand({
    ...input(), expectedRevision: 1, idempotencyKey: 'request-1', status: 'active'
  }), error => error.code === 'unsupported_workflow_version_create_field');
});
