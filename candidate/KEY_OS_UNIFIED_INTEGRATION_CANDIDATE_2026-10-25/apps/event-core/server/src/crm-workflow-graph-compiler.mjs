import { createHash } from 'node:crypto';
import { WORKFLOW_ACTION_REGISTRY, WORKFLOW_TRIGGER_REGISTRY } from './crm-workflow-definition-contract.mjs';
import { normalizeWorkflowGraph } from './crm-workflow-graph-normalizer.mjs';

const COMPILER_VERSION = 1;

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function hash(value) {
  return createHash('sha256').update(stableJson(value), 'utf8').digest('hex');
}

function buildRegistryManifest() {
  const triggers = WORKFLOW_TRIGGER_REGISTRY.filter(item => item.enabled)
    .map(({ id, entityTypes, source }) => ({ id, entityTypes: [...entityTypes], source }))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const actions = WORKFLOW_ACTION_REGISTRY.filter(item => item.enabled)
    .map(({ id, sideEffect, recipient }) => ({ id, sideEffect, recipient }))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { triggers, actions };
}

function compileSteps(graph) {
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  const next = new Map(graph.edges.map(edge => [edge.from, edge.to]));
  const trigger = graph.nodes.find(node => node.type === 'trigger');
  const steps = [];
  let current = trigger;

  while (current) {
    const nextNodeId = next.get(current.id) ?? null;
    const step = {
      stepId: current.id,
      operation: current.type,
      config: current.config,
      nextStepId: nextNodeId
    };
    steps.push(step);
    current = nextNodeId === null ? null : nodes.get(nextNodeId);
  }
  return steps;
}

/**
 * Compiles a validated, canonical schema-v1 graph into an immutable,
 * descriptive execution plan. The plan is not executable by this module.
 */
export function compileWorkflowGraph(input) {
  const normalized = normalizeWorkflowGraph(input);
  const registryManifest = buildRegistryManifest();
  const registryFingerprint = hash(registryManifest);
  const steps = compileSteps(normalized.graph);
  const planBody = {
    planSchemaVersion: 1,
    compilerVersion: COMPILER_VERSION,
    sourceGraphFingerprint: normalized.fingerprint,
    registryFingerprint,
    entryStepId: steps[0].stepId,
    steps
  };
  return deepFreeze({ ...planBody, planFingerprint: hash(planBody) });
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}
