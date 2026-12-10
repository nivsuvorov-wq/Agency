import { createHash } from 'node:crypto';
import {
  buildWorkflowVersionCreateCommand,
  normalizeWorkflowVersionArtifact
} from './crm-workflow-version-contract.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(code) {
  const error = new TypeError(code);
  error.code = code;
  return error;
}

function requiredUuid(value, code) {
  if (typeof value !== 'string' || !UUID.test(value)) throw invalid(code);
  return value.toLowerCase();
}

function assertQueryable(value, code) {
  if (!value || typeof value.query !== 'function') throw invalid(code);
  return value;
}

function requestFingerprint({ workflowId, workflowVersionId, actorId, expectedRevision, artifact }) {
  const value = [
    workflowId,
    workflowVersionId,
    actorId,
    String(expectedRevision),
    artifact.graphFingerprint,
    artifact.planFingerprint,
    artifact.compilerVersion,
    artifact.registryFingerprint
  ].join(':');
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function mapVersionRow(row) {
  const artifact = normalizeWorkflowVersionArtifact({
    schemaVersion: row.schema_version,
    workflowId: row.workflow_id,
    workflowVersionId: row.id,
    graph: row.graph,
    graphFingerprint: row.graph_fingerprint,
    plan: row.compiled_plan,
    planFingerprint: row.plan_fingerprint,
    compilerVersion: row.compiler_version,
    registryFingerprint: row.registry_fingerprint
  });
  return Object.freeze({
    versionNumber: row.version_number,
    createdBy: row.created_by,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    artifact
  });
}

/**
 * PostgreSQL persistence for immutable workflow versions.
 *
 * createVersion requires a transaction-scoped client supplied by the caller.
 * The caller owns BEGIN/COMMIT and must use this same client for the parent
 * workflow lock, snapshot insert, revision increment and audit append.
 */
export function createWorkflowVersionRepository(pool) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('workflow_version_repository_queryable_required');
  }

  return {
    async createVersion(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw invalid('invalid_workflow_version_create_input');
      }
      const allowed = new Set([
        'workflowId', 'workflowVersionId', 'graph', 'expectedRevision',
        'idempotencyKey', 'actorId', 'transactionClient'
      ]);
      if (Object.keys(input).some(key => !allowed.has(key))) {
        throw invalid('unsupported_workflow_version_repository_input');
      }
      const transactionClient = assertQueryable(
        input.transactionClient,
        'workflow_version_transaction_client_required'
      );
      const workflowId = requiredUuid(input.workflowId, 'invalid_workflow_id');
      const workflowVersionId = requiredUuid(input.workflowVersionId, 'invalid_workflow_version_id');
      const actorId = requiredUuid(input.actorId, 'invalid_workflow_version_actor_id');
      const command = buildWorkflowVersionCreateCommand({
        workflowId,
        workflowVersionId,
        graph: input.graph,
        expectedRevision: input.expectedRevision,
        idempotencyKey: input.idempotencyKey
      });
      const fingerprint = requestFingerprint({ workflowId, workflowVersionId, actorId, expectedRevision: command.expectedRevision, artifact: command.artifact });

      const workflow = await transactionClient.query(
        `SELECT id, version_revision
         FROM key_crm_workflows
         WHERE id = $1::uuid
         FOR UPDATE`,
        [workflowId]
      );
      if (!workflow.rowCount) throw invalid('workflow_not_found');

      // Idempotency is resolved before revision comparison so a committed
      // request can be replayed safely after the caller has advanced revision.
      const prior = await transactionClient.query(
        `SELECT id, workflow_id, version_number, schema_version, graph,
                graph_fingerprint, compiled_plan, plan_fingerprint,
                compiler_version, registry_fingerprint, request_fingerprint,
                created_by, created_at
         FROM key_crm_workflow_versions
         WHERE workflow_id = $1::uuid AND idempotency_key = $2
         FOR UPDATE`,
        [workflowId, command.idempotencyKey]
      );
      if (prior.rowCount) {
        const row = prior.rows[0];
        if (row.request_fingerprint !== fingerprint || row.created_by !== actorId) {
          throw invalid('workflow_version_idempotency_conflict');
        }
        return Object.freeze({ created: false, ...mapVersionRow(row) });
      }

      // Identity/lifecycle integrity only: callers must derive actorId from a
      // trusted server principal and enforce action capabilities upstream.
      const actor = await transactionClient.query(
        `SELECT id FROM key_users WHERE id = $1::uuid AND active = true FOR SHARE`,
        [actorId]
      );
      if (!actor.rowCount) throw invalid('workflow_version_actor_not_active');

      let currentRevision;
      try { currentRevision = BigInt(workflow.rows[0].version_revision); }
      catch { throw invalid('workflow_version_revision_unreadable'); }
      if (currentRevision !== BigInt(command.expectedRevision)) {
        throw invalid('workflow_version_revision_conflict');
      }
      if (command.expectedRevision >= Number.MAX_SAFE_INTEGER) {
        throw invalid('workflow_version_revision_exhausted');
      }

      const bumped = await transactionClient.query(
        `UPDATE key_crm_workflows
         SET version_revision = version_revision + 1
         WHERE id = $1::uuid AND version_revision = $2
         RETURNING version_revision`,
        [workflowId, command.expectedRevision]
      );
      if (bumped.rowCount !== 1) throw invalid('workflow_version_revision_conflict');

      const versionNumberResult = await transactionClient.query(
        `SELECT COALESCE(MAX(version_number), 0)::bigint AS current_version
         FROM key_crm_workflow_versions
         WHERE workflow_id = $1::uuid`,
        [workflowId]
      );
      let currentVersionNumber;
      try { currentVersionNumber = BigInt(versionNumberResult.rows[0]?.current_version ?? 0); }
      catch { throw invalid('workflow_version_number_allocation_failed'); }
      if (currentVersionNumber >= 2147483647n) {
        throw invalid('workflow_version_number_exhausted');
      }
      const versionNumber = Number(currentVersionNumber + 1n);

      const artifact = command.artifact;
      const inserted = await transactionClient.query(
        `INSERT INTO key_crm_workflow_versions
           (id, workflow_id, version_number, schema_version, graph,
            graph_fingerprint, compiled_plan, plan_fingerprint,
            compiler_version, registry_fingerprint, idempotency_key,
            request_fingerprint, created_by)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::jsonb,
                 $6, $7::jsonb, $8, $9, $10, $11, $12, $13::uuid)
         RETURNING id, workflow_id, version_number, schema_version, graph,
                   graph_fingerprint, compiled_plan, plan_fingerprint,
                   compiler_version, registry_fingerprint, created_by, created_at`,
        [
          artifact.workflowVersionId,
          workflowId,
          versionNumber,
          artifact.schemaVersion,
          JSON.stringify(artifact.graph),
          artifact.graphFingerprint,
          JSON.stringify(artifact.plan),
          artifact.planFingerprint,
          artifact.compilerVersion,
          artifact.registryFingerprint,
          command.idempotencyKey,
          fingerprint,
          actorId
        ]
      );
      const row = inserted.rows[0];
      if (!row) throw invalid('workflow_version_insert_failed');

      await transactionClient.query(
        `INSERT INTO key_audit_events
           (actor_id, event_type, entity_type, entity_id, before_state,
            after_state, request_id, occurred_at)
         VALUES ($1::uuid, 'workflow.version.created', 'workflow_version',
                 $2::uuid, '{}'::jsonb, $3::jsonb, $4, now())`,
        [
          actorId,
          artifact.workflowVersionId,
          JSON.stringify({
            workflowId,
            versionNumber,
            graphFingerprint: artifact.graphFingerprint,
            planFingerprint: artifact.planFingerprint,
            compilerVersion: artifact.compilerVersion,
            registryFingerprint: artifact.registryFingerprint
          }),
          command.idempotencyKey
        ]
      );

      return Object.freeze({ created: true, ...mapVersionRow(row) });
    },

    async getVersionById({ workflowVersionId, queryable = pool }) {
      const id = requiredUuid(workflowVersionId, 'invalid_workflow_version_id');
      const db = assertQueryable(queryable, 'workflow_version_queryable_required');
      const result = await db.query(
        `SELECT id, workflow_id, version_number, schema_version, graph,
                graph_fingerprint, compiled_plan, plan_fingerprint,
                compiler_version, registry_fingerprint, created_by, created_at
         FROM key_crm_workflow_versions
         WHERE id = $1::uuid`,
        [id]
      );
      if (!result.rowCount) return null;
      return mapVersionRow(result.rows[0]);
    },

    async listVersions({ workflowId, limit = 50, beforeVersionNumber = null, queryable = pool }) {
      const id = requiredUuid(workflowId, 'invalid_workflow_id');
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw invalid('invalid_workflow_version_list_limit');
      }
      if (beforeVersionNumber !== null &&
          (!Number.isSafeInteger(beforeVersionNumber) || beforeVersionNumber < 1)) {
        throw invalid('invalid_workflow_version_cursor');
      }
      const db = assertQueryable(queryable, 'workflow_version_queryable_required');
      const result = await db.query(
        `SELECT id, workflow_id, version_number, schema_version, graph,
                graph_fingerprint, compiled_plan, plan_fingerprint,
                compiler_version, registry_fingerprint, created_by, created_at
         FROM key_crm_workflow_versions
         WHERE workflow_id = $1::uuid
           AND ($2::int IS NULL OR version_number < $2)
         ORDER BY version_number DESC
         LIMIT $3`,
        [id, beforeVersionNumber, limit]
      );
      return Object.freeze(result.rows.map(mapVersionRow));
    }
  };
}
