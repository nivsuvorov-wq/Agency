import { compileWorkflowGraph } from './crm-workflow-graph-compiler.mjs';
import { normalizeWorkflowGraph } from './crm-workflow-graph-normalizer.mjs';

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const FINGERPRINT_PATTERN = /^[a-f0-9]{64}$/;

function invalid(code, errors = []) {
  const error = new TypeError(code);
  error.code = code;
  error.validation = Object.freeze({ valid: false, errors: Object.freeze(errors) });
  return error;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function assertId(value, path) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw invalid('invalid_workflow_version_identity', [{ code: 'invalid_identifier', path }]);
  }
}

/**
 * Builds a canonical immutable graph + compiled-plan artifact.
 * Version numbering and persistence are intentionally repository-owned.
 */
export function buildWorkflowVersionArtifact(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_version_artifact');
  const unsupported = Object.keys(input).filter(key => !['workflowId', 'workflowVersionId', 'graph'].includes(key));
  if (unsupported.length) throw invalid('unsupported_workflow_version_artifact_input',
    unsupported.map(field => ({ code: 'unsupported_field', path: field })));
  assertId(input.workflowId, 'workflowId');
  assertId(input.workflowVersionId, 'workflowVersionId');

  const normalized = normalizeWorkflowGraph(input.graph);
  const plan = compileWorkflowGraph(normalized.graph);
  if (plan.sourceGraphFingerprint !== normalized.fingerprint) {
    throw invalid('workflow_version_graph_plan_mismatch', [
      { code: 'source_graph_fingerprint_mismatch', path: 'plan.sourceGraphFingerprint' }
    ]);
  }

  return deepFreeze({
    schemaVersion: 1,
    workflowId: input.workflowId,
    workflowVersionId: input.workflowVersionId,
    graph: normalized.graph,
    graphFingerprint: normalized.fingerprint,
    plan,
    planFingerprint: plan.planFingerprint,
    compilerVersion: plan.compilerVersion,
    registryFingerprint: plan.registryFingerprint
  });
}

/**
 * Rebuilds the canonical artifact from its graph and verifies every supplied
 * fingerprint/compiled-plan field instead of trusting persisted JSON blindly.
 */
export function normalizeWorkflowVersionArtifact(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_version_artifact');
  const allowed = new Set([
    'schemaVersion', 'workflowId', 'workflowVersionId', 'graph',
    'graphFingerprint', 'plan', 'planFingerprint', 'compilerVersion',
    'registryFingerprint'
  ]);
  const unsupported = Object.keys(input).filter(key => !allowed.has(key));
  if (unsupported.length) {
    throw invalid('unsupported_workflow_version_artifact_field',
      unsupported.map(field => ({ code: 'unsupported_field', path: field })));
  }
  if (input.schemaVersion !== 1) {
    throw invalid('unsupported_workflow_version_schema', [
      { code: 'unsupported_schema_version', path: 'schemaVersion' }
    ]);
  }

  const rebuilt = buildWorkflowVersionArtifact({
    workflowId: input.workflowId,
    workflowVersionId: input.workflowVersionId,
    graph: input.graph
  });
  const errors = [];
  if (typeof input.graphFingerprint !== 'string' ||
      !FINGERPRINT_PATTERN.test(input.graphFingerprint) ||
      input.graphFingerprint !== rebuilt.graphFingerprint) {
    errors.push({ code: 'graph_fingerprint_mismatch', path: 'graphFingerprint' });
  }
  if (typeof input.planFingerprint !== 'string' ||
      !FINGERPRINT_PATTERN.test(input.planFingerprint) ||
      input.planFingerprint !== rebuilt.planFingerprint) {
    errors.push({ code: 'plan_fingerprint_mismatch', path: 'planFingerprint' });
  }
  if (input.compilerVersion !== rebuilt.compilerVersion) {
    errors.push({ code: 'compiler_version_mismatch', path: 'compilerVersion' });
  }
  if (input.registryFingerprint !== rebuilt.registryFingerprint) {
    errors.push({ code: 'registry_fingerprint_mismatch', path: 'registryFingerprint' });
  }
  if (!isRecord(input.plan) || stableJson(input.plan) !== stableJson(rebuilt.plan)) {
    errors.push({ code: 'compiled_plan_mismatch', path: 'plan' });
  }
  if (errors.length) throw invalid('invalid_workflow_version_artifact', errors);
  return rebuilt;
}

/**
 * Creates a declarative, persistence-free repository command.
 * The repository allocates versionNumber under its workflow-row lock.
 */
export function buildWorkflowVersionCreateCommand(input) {
  if (!isRecord(input)) throw invalid('invalid_workflow_version_create_command');
  const unsupported = Object.keys(input).filter(key => ![
    'workflowId', 'workflowVersionId', 'graph', 'expectedRevision', 'idempotencyKey'
  ].includes(key));
  if (unsupported.length) throw invalid('unsupported_workflow_version_create_field',
    unsupported.map(field => ({ code: 'unsupported_field', path: field })));
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0) {
    throw invalid('invalid_workflow_expected_revision', [
      { code: 'invalid_expected_revision', path: 'expectedRevision' }
    ]);
  }
  if (typeof input.idempotencyKey !== 'string' || !ID_PATTERN.test(input.idempotencyKey)) {
    throw invalid('invalid_workflow_version_idempotency_key', [
      { code: 'invalid_idempotency_key', path: 'idempotencyKey' }
    ]);
  }
  const artifact = buildWorkflowVersionArtifact({
    workflowId: input.workflowId,
    workflowVersionId: input.workflowVersionId,
    graph: input.graph
  });
  return deepFreeze({
    artifact,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey,
    transaction: {
      required: true,
      operations: [
        'lock_workflow_row',
        'compare_expected_revision',
        'resolve_idempotency_key',
        'allocate_version_number',
        'insert_immutable_snapshot',
        'append_audit_event',
        'commit'
      ]
    }
  });
}
