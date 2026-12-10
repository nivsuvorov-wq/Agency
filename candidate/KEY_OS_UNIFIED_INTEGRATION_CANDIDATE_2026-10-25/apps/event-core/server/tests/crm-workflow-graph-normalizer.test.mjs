import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareWorkflowGraphVersions,
  normalizeWorkflowGraph
} from '../src/crm-workflow-graph-normalizer.mjs';

const graph = () => ({
  schemaVersion: 1,
  nodes: [
    { id: 'trigger-1', type: 'trigger', config: { triggerEventType: 'lead.created.manual' } },
    { id: 'condition-1', type: 'condition', config: { conditions: { source: 'Avito' } } },
    { id: 'action-1', type: 'action', config: {
      actionType: 'notify_manager', notificationTitle: ' New lead ', notificationMessage: ' Review lead '
    } }
  ],
  edges: [
    { id: 'edge-1', from: 'trigger-1', to: 'condition-1' },
    { id: 'edge-2', from: 'condition-1', to: 'action-1' }
  ]
});

test('normalizes node and edge ordering deterministically', () => {
  const first = graph();
  const second = graph();
  second.nodes.reverse();
  second.edges.reverse();
  assert.deepEqual(normalizeWorkflowGraph(first), normalizeWorkflowGraph(second));
});

test('produces stable SHA-256 fingerprints for equivalent graphs', () => {
  const first = normalizeWorkflowGraph(graph());
  const second = normalizeWorkflowGraph(graph());
  assert.equal(first.fingerprint, second.fingerprint);
  assert.match(first.fingerprint, /^[a-f0-9]{64}$/);
});

test('canonicalizes supported condition keys and trims action copy', () => {
  const input = graph();
  input.nodes[1].config.conditions = { channel: 'online', source: 'Avito' };
  const result = normalizeWorkflowGraph(input);
  assert.deepEqual(result.graph.nodes.find(node => node.id === 'condition-1').config.conditions,
    { channel: 'online', source: 'Avito' });
  assert.equal(result.graph.nodes.find(node => node.id === 'action-1').config.notificationTitle, 'New lead');
});

test('does not mutate input and returns deeply frozen output', () => {
  const input = graph();
  const before = structuredClone(input);
  const result = normalizeWorkflowGraph(input);
  assert.deepEqual(input, before);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.graph.nodes));
  assert.ok(Object.isFrozen(result.graph.nodes[0].config));
  assert.throws(() => result.graph.nodes.push({}), TypeError);
});

test('rejects invalid graphs with the complete validation report', () => {
  const input = graph();
  input.nodes[0].config.triggerEventType = 'lead.deleted';
  assert.throws(() => normalizeWorkflowGraph(input), error => {
    assert.equal(error.code, 'invalid_workflow_graph');
    assert.ok(error.validation.errors.some(item => item.code === 'unsupported_trigger'));
    return true;
  });
});

test('compares graph versions by node and edge identity', () => {
  const previous = graph();
  const next = graph();
  next.nodes.find(node => node.id === 'condition-1').config.conditions.source = 'Website';
  next.nodes.push({ id: 'condition-2', type: 'condition', config: { conditions: { status: 'new' } } });
  next.edges = [
    { id: 'edge-1', from: 'trigger-1', to: 'condition-2' },
    { id: 'edge-2', from: 'condition-2', to: 'action-1' }
  ];
  const comparison = compareWorkflowGraphVersions(previous, next);
  assert.equal(comparison.identical, false);
  assert.deepEqual(comparison.changes.addedNodes, ['condition-2']);
  assert.deepEqual(comparison.changes.changedNodes, ['condition-1']);
  assert.deepEqual(comparison.changes.changedEdges, ['edge-1', 'edge-2']);
});

test('reports identical versions independent of input ordering', () => {
  const first = graph();
  const second = graph();
  second.nodes.reverse();
  second.edges.reverse();
  const comparison = compareWorkflowGraphVersions(first, second);
  assert.equal(comparison.identical, true);
  assert.deepEqual(comparison.changes, {
    addedNodes: [], removedNodes: [], changedNodes: [],
    addedEdges: [], removedEdges: [], changedEdges: []
  });
});
