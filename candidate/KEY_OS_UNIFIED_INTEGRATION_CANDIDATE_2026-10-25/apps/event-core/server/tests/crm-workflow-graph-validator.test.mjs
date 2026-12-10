import test from 'node:test';
import assert from 'node:assert/strict';
import { validateWorkflowGraph } from '../src/crm-workflow-graph-validator.mjs';

const validGraph = () => ({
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

test('accepts a valid linear graph using registered capabilities', () => {
  const result = validateWorkflowGraph(validGraph());
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('rejects unknown graph schema and unsupported graph fields', () => {
  const graph = validGraph();
  graph.schemaVersion = 2;
  graph.debug = true;
  const result = validateWorkflowGraph(graph);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.code === 'unsupported_graph_schema_version'));
  assert.ok(result.errors.some(error => error.code === 'unsupported_graph_field'));
});

test('rejects unsupported trigger, action and node configuration fields', () => {
  const graph = validGraph();
  graph.nodes[0].config.triggerEventType = 'lead.deleted';
  graph.nodes[2].config.actionType = 'send_email';
  graph.nodes[1].config.ownerId = 'agent-1';
  const codes = validateWorkflowGraph(graph).errors.map(error => error.code);
  assert.ok(codes.includes('unsupported_trigger'));
  assert.ok(codes.includes('unsupported_action'));
  assert.ok(codes.includes('unsupported_node_config_field'));
});

test('rejects duplicate node and edge identifiers and missing endpoints', () => {
  const graph = validGraph();
  graph.nodes[1].id = 'trigger-1';
  graph.edges[1].id = 'edge-1';
  graph.edges[1].to = 'missing';
  const codes = validateWorkflowGraph(graph).errors.map(error => error.code);
  assert.ok(codes.includes('duplicate_node_id'));
  assert.ok(codes.includes('duplicate_edge_id'));
  assert.ok(codes.includes('edge_endpoint_not_found'));
});

test('detects cycles and self loops', () => {
  const graph = validGraph();
  graph.edges[1].to = 'trigger-1';
  graph.edges.push({ id: 'edge-3', from: 'action-1', to: 'condition-1' });
  const codes = validateWorkflowGraph(graph).errors.map(error => error.code);
  assert.ok(codes.includes('self_loop') || codes.includes('cycle_detected'));
  assert.ok(codes.includes('action_must_be_terminal'));
});

test('rejects unreachable nodes and invalid topology', () => {
  const graph = validGraph();
  graph.nodes.push({ id: 'condition-2', type: 'condition', config: { conditions: { status: 'new' } } });
  const codes = validateWorkflowGraph(graph).errors.map(error => error.code);
  assert.ok(codes.includes('unreachable_node'));
  assert.ok(codes.includes('node_requires_one_incoming_edge'));
});

test('validates condition node cardinality and action presentation fields', () => {
  const graph = validGraph();
  graph.nodes[1].config.conditions = { source: 'Avito', channel: 'online' };
  graph.nodes[2].config.notificationTitle = '';
  const codes = validateWorkflowGraph(graph).errors.map(error => error.code);
  assert.ok(codes.includes('condition_node_requires_one_condition'));
  assert.ok(codes.includes('invalid_action_title'));
});

test('rejects malformed graph containers and enforces size bounds', () => {
  assert.equal(validateWorkflowGraph(null).valid, false);
  assert.equal(validateWorkflowGraph({ schemaVersion: 1, nodes: [], edges: [] }).valid, false);
  const graph = validGraph();
  graph.nodes = Array.from({ length: 101 }, (_, index) => ({
    id: `n-${index}`, type: 'trigger', config: { triggerEventType: 'lead.created.manual' }
  }));
  assert.ok(validateWorkflowGraph(graph).errors.some(error => error.code === 'invalid_node_count'));
});
