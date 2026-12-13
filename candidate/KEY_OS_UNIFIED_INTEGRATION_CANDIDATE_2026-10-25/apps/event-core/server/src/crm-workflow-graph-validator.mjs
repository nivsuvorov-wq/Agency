import {
  WORKFLOW_ACTION_REGISTRY,
  WORKFLOW_TRIGGER_REGISTRY,
  normalizeWorkflowConditions
} from './crm-workflow-definition-contract.mjs';

const triggerIds = new Set(WORKFLOW_TRIGGER_REGISTRY.filter(item => item.enabled).map(item => item.id));
const actionIds = new Set(WORKFLOW_ACTION_REGISTRY.filter(item => item.enabled).map(item => item.id));
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const MAX_NODES = 100;
const MAX_EDGES = 99;

const issue = (code, path, details = {}) => Object.freeze({ code, path, ...details });
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

function validateNode(node, index, errors) {
  const path = `nodes[${index}]`;
  if (!isRecord(node)) {
    errors.push(issue('invalid_node', path));
    return null;
  }
  if (typeof node.id !== 'string' || !ID_PATTERN.test(node.id)) {
    errors.push(issue('invalid_node_id', `${path}.id`));
  }
  if (!['trigger', 'condition', 'action'].includes(node.type)) {
    errors.push(issue('unsupported_node_type', `${path}.type`, { nodeId: node.id ?? null }));
    return null;
  }
  if (!isRecord(node.config)) {
    errors.push(issue('invalid_node_config', `${path}.config`, { nodeId: node.id ?? null }));
    return { ...node, _index: index };
  }

  if (node.type === 'trigger') {
    if (!triggerIds.has(node.config.triggerEventType)) {
      errors.push(issue('unsupported_trigger', `${path}.config.triggerEventType`, { nodeId: node.id }));
    }
    if (Object.keys(node.config).some(key => key !== 'triggerEventType')) {
      errors.push(issue('unsupported_node_config_field', `${path}.config`, { nodeId: node.id }));
    }
  } else if (node.type === 'condition') {
    if (Object.keys(node.config).some(key => key !== 'conditions')) {
      errors.push(issue('unsupported_node_config_field', `${path}.config`, { nodeId: node.id }));
    }
    try {
      const conditions = normalizeWorkflowConditions(node.config.conditions);
      if (Object.keys(conditions).length !== 1) {
        errors.push(issue('condition_node_requires_one_condition', `${path}.config.conditions`, { nodeId: node.id }));
      }
    } catch (error) {
      errors.push(issue(error.code || 'invalid_condition', `${path}.config.conditions`, {
        nodeId: node.id,
        condition: error.details?.condition ?? null
      }));
    }
  } else {
    if (!actionIds.has(node.config.actionType)) {
      errors.push(issue('unsupported_action', `${path}.config.actionType`, { nodeId: node.id }));
    }
    for (const key of Object.keys(node.config)) {
      if (!['actionType', 'notificationTitle', 'notificationMessage'].includes(key)) {
        errors.push(issue('unsupported_node_config_field', `${path}.config`, { nodeId: node.id }));
      }
    }
    if (typeof node.config.notificationTitle !== 'string' || !node.config.notificationTitle.trim() ||
        node.config.notificationTitle.trim().length > 160) {
      errors.push(issue('invalid_action_title', `${path}.config.notificationTitle`, { nodeId: node.id }));
    }
    if (typeof node.config.notificationMessage !== 'string' || !node.config.notificationMessage.trim() ||
        node.config.notificationMessage.trim().length > 1000) {
      errors.push(issue('invalid_action_message', `${path}.config.notificationMessage`, { nodeId: node.id }));
    }
  }
  return { ...node, _index: index };
}

/**
 * Validates the first, deliberately linear workflow graph contract.
 * It is pure and does not execute, persist, authorize, or mutate workflows.
 */
export function validateWorkflowGraph(input) {
  const errors = [];
  if (!isRecord(input)) {
    return Object.freeze({ valid: false, errors: Object.freeze([issue('invalid_graph', '$')]), warnings: Object.freeze([]) });
  }
  if (Object.keys(input).some(key => !['schemaVersion', 'nodes', 'edges'].includes(key))) {
    errors.push(issue('unsupported_graph_field', '$'));
  }
  if (input.schemaVersion !== 1) errors.push(issue('unsupported_graph_schema_version', 'schemaVersion'));
  if (!Array.isArray(input.nodes) || input.nodes.length < 2 || input.nodes.length > MAX_NODES) {
    errors.push(issue('invalid_node_count', 'nodes', { minimum: 2, maximum: MAX_NODES }));
  }
  if (!Array.isArray(input.edges) || input.edges.length > MAX_EDGES) {
    errors.push(issue('invalid_edge_count', 'edges', { maximum: MAX_EDGES }));
  }
  if (!Array.isArray(input.nodes) || !Array.isArray(input.edges)) {
    return Object.freeze({ valid: false, errors: Object.freeze(errors), warnings: Object.freeze([]) });
  }

  const nodes = input.nodes.map((node, index) => validateNode(node, index, errors)).filter(Boolean);
  const byId = new Map();
  for (const node of nodes) {
    if (typeof node.id === 'string' && ID_PATTERN.test(node.id)) {
      if (byId.has(node.id)) errors.push(issue('duplicate_node_id', `nodes[${node._index}].id`, { nodeId: node.id }));
      else byId.set(node.id, node);
    }
  }

  const edgeIds = new Set();
  const outgoing = new Map(nodes.map(node => [node.id, []]));
  const incoming = new Map(nodes.map(node => [node.id, []]));
  input.edges.forEach((edge, index) => {
    const path = `edges[${index}]`;
    if (!isRecord(edge)) {
      errors.push(issue('invalid_edge', path));
      return;
    }
    if (typeof edge.id !== 'string' || !ID_PATTERN.test(edge.id)) errors.push(issue('invalid_edge_id', `${path}.id`));
    else if (edgeIds.has(edge.id)) errors.push(issue('duplicate_edge_id', `${path}.id`, { edgeId: edge.id }));
    else edgeIds.add(edge.id);
    if (Object.keys(edge).some(key => !['id', 'from', 'to'].includes(key))) {
      errors.push(issue('unsupported_edge_field', path));
    }
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) {
      errors.push(issue('edge_endpoint_not_found', path, { from: edge.from ?? null, to: edge.to ?? null }));
      return;
    }
    if (edge.from === edge.to) errors.push(issue('self_loop', path, { nodeId: edge.from }));
    outgoing.get(edge.from).push(edge.to);
    incoming.get(edge.to).push(edge.from);
    if (from.type === 'action') errors.push(issue('action_must_be_terminal', path, { nodeId: from.id }));
    if (to.type === 'trigger') errors.push(issue('trigger_cannot_have_incoming_edge', path, { nodeId: to.id }));
    if (from.type === 'trigger' && to.type === 'trigger') errors.push(issue('invalid_node_transition', path));
  });

  const triggers = nodes.filter(node => node.type === 'trigger');
  const actions = nodes.filter(node => node.type === 'action');
  if (triggers.length !== 1) errors.push(issue('graph_requires_one_trigger', 'nodes', { count: triggers.length }));
  if (actions.length !== 1) errors.push(issue('graph_requires_one_action', 'nodes', { count: actions.length }));

  for (const node of nodes) {
    const inCount = incoming.get(node.id)?.length ?? 0;
    const outCount = outgoing.get(node.id)?.length ?? 0;
    if (node.type === 'trigger' && inCount !== 0) errors.push(issue('trigger_cannot_have_incoming_edge', `nodes[${node._index}]`, { nodeId: node.id }));
    if (node.type !== 'trigger' && inCount !== 1) errors.push(issue('node_requires_one_incoming_edge', `nodes[${node._index}]`, { nodeId: node.id, count: inCount }));
    if (node.type === 'action' && outCount !== 0) errors.push(issue('action_must_be_terminal', `nodes[${node._index}]`, { nodeId: node.id }));
    if (node.type !== 'action' && outCount !== 1) errors.push(issue('node_requires_one_outgoing_edge', `nodes[${node._index}]`, { nodeId: node.id, count: outCount }));
  }

  if (triggers.length === 1) {
    const visited = new Set();
    const active = new Set();
    let hasCycle = false;
    const visit = id => {
      if (active.has(id)) { hasCycle = true; return; }
      if (visited.has(id)) return;
      visited.add(id);
      active.add(id);
      for (const next of outgoing.get(id) ?? []) visit(next);
      active.delete(id);
    };
    visit(triggers[0].id);
    if (hasCycle) errors.push(issue('cycle_detected', 'edges'));
    for (const node of nodes) {
      if (!visited.has(node.id)) errors.push(issue('unreachable_node', `nodes[${node._index}]`, { nodeId: node.id }));
    }
  }

  return Object.freeze({
    valid: errors.length === 0,
    errors: Object.freeze(errors),
    warnings: Object.freeze([])
  });
}
