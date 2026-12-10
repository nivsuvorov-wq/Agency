import { createHash } from 'node:crypto';
import { normalizeWorkflowConditions } from './crm-workflow-definition-contract.mjs';
import { validateWorkflowGraph } from './crm-workflow-graph-validator.mjs';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function canonicalNode(node) {
  let config;
  if (node.type === 'trigger') {
    config = { triggerEventType: node.config.triggerEventType };
  } else if (node.type === 'condition') {
    const conditions = normalizeWorkflowConditions(node.config.conditions);
    const sorted = Object.fromEntries(Object.keys(conditions).sort().map(key => [key, conditions[key]]));
    config = { conditions: sorted };
  } else {
    config = {
      actionType: node.config.actionType,
      notificationTitle: node.config.notificationTitle.trim(),
      notificationMessage: node.config.notificationMessage.trim()
    };
  }
  return { id: node.id, type: node.type, config };
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function fingerprint(graph) {
  return createHash('sha256').update(stableJson(graph), 'utf8').digest('hex');
}

/**
 * Converts a valid schema-v1 workflow graph into an immutable canonical form.
 * The input is never mutated. No persistence or execution is performed.
 */
export function normalizeWorkflowGraph(input) {
  const validation = validateWorkflowGraph(input);
  if (!validation.valid) {
    const error = new TypeError('invalid_workflow_graph');
    error.code = 'invalid_workflow_graph';
    error.validation = validation;
    throw error;
  }

  const graph = {
    schemaVersion: 1,
    nodes: input.nodes.map(canonicalNode).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    edges: input.edges.map(edge => ({ id: edge.id, from: edge.from, to: edge.to }))
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  };
  const graphFingerprint = fingerprint(graph);
  return deepFreeze({ graph: deepFreeze(graph), fingerprint: graphFingerprint });
}

/**
 * Compares two valid graph versions by canonical node/edge identity.
 * Config changes are reported separately from additions/removals.
 */
export function compareWorkflowGraphVersions(previousInput, nextInput) {
  const previous = normalizeWorkflowGraph(previousInput);
  const next = normalizeWorkflowGraph(nextInput);
  const previousNodes = new Map(previous.graph.nodes.map(node => [node.id, node]));
  const nextNodes = new Map(next.graph.nodes.map(node => [node.id, node]));
  const previousEdges = new Map(previous.graph.edges.map(edge => [edge.id, edge]));
  const nextEdges = new Map(next.graph.edges.map(edge => [edge.id, edge]));

  const addedNodes = [...nextNodes.keys()].filter(id => !previousNodes.has(id)).sort();
  const removedNodes = [...previousNodes.keys()].filter(id => !nextNodes.has(id)).sort();
  const changedNodes = [...previousNodes.keys()].filter(id => nextNodes.has(id) &&
    stableJson(previousNodes.get(id)) !== stableJson(nextNodes.get(id))).sort();
  const addedEdges = [...nextEdges.keys()].filter(id => !previousEdges.has(id)).sort();
  const removedEdges = [...previousEdges.keys()].filter(id => !nextEdges.has(id)).sort();
  const changedEdges = [...previousEdges.keys()].filter(id => nextEdges.has(id) &&
    stableJson(previousEdges.get(id)) !== stableJson(nextEdges.get(id))).sort();

  return deepFreeze({
    identical: previous.fingerprint === next.fingerprint,
    previousFingerprint: previous.fingerprint,
    nextFingerprint: next.fingerprint,
    changes: { addedNodes, removedNodes, changedNodes, addedEdges, removedEdges, changedEdges }
  });
}
