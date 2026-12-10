import { createHash, randomUUID } from 'node:crypto';
import { buildWorkflowActivationCommand } from './crm-workflow-activation-contract.mjs';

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

function requestFingerprint(command) {
  return createHash('sha256').update([
    command.workflowId,
    command.operation,
    command.workflowVersionId ?? '',
    command.actorId
  ].join(':'), 'utf8').digest('hex');
}

function mapActivationEvent(row) {
  const revision = Number(row.activation_revision);
  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw invalid('workflow_activation_revision_unreadable');
  }
  return Object.freeze({
    activationEventId: row.id,
    workflowId: row.workflow_id,
    activationRevision: revision,
    operation: row.operation,
    workflowVersionId: row.workflow_version_id,
    activeWorkflowVersionId: row.workflow_version_id,
    actorId: row.actor_id,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at
  });
}

function mapActivationState(row) {
  if (!row) return Object.freeze({
    workflowId: null,
    activeWorkflowVersionId: null,
    activationRevision: 0,
    lastEventId: null,
    updatedBy: null,
    updatedAt: null
  });
  const revision = Number(row.activation_revision);
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw invalid('workflow_activation_revision_unreadable');
  }
  return Object.freeze({
    workflowId: row.workflow_id,
    activeWorkflowVersionId: row.active_workflow_version_id,
    activationRevision: revision,
    lastEventId: row.last_event_id,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at
  });
}

/**
 * Transactional activation history + current-state projection.
 * All writes require a caller-owned transaction client. This repository
 * never reads or changes the legacy key_crm_workflows.enabled flag.
 */
export function createWorkflowActivationRepository(pool, workflowVersionRepository) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('workflow_activation_repository_queryable_required');
  }
  if (!workflowVersionRepository ||
      typeof workflowVersionRepository.getVersionById !== 'function') {
    throw new TypeError('workflow_activation_version_repository_required');
  }

  return {
    async setActivation(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw invalid('invalid_workflow_activation_repository_input');
      }
      const allowed = new Set([
        'workflowId', 'operation', 'workflowVersionId', 'expectedRevision',
        'idempotencyKey', 'actorId', 'transactionClient'
      ]);
      if (Object.keys(input).some(key => !allowed.has(key))) {
        throw invalid('unsupported_workflow_activation_repository_input');
      }
      const transactionClient = assertQueryable(
        input.transactionClient,
        'workflow_activation_transaction_client_required'
      );
      const command = buildWorkflowActivationCommand({
        workflowId: input.workflowId,
        operation: input.operation,
        workflowVersionId: input.workflowVersionId,
        expectedRevision: input.expectedRevision,
        idempotencyKey: input.idempotencyKey,
        actorId: input.actorId
      });
      const fingerprint = requestFingerprint(command);

      const workflow = await transactionClient.query(
        `SELECT id FROM key_crm_workflows WHERE id=$1::uuid FOR UPDATE`,
        [command.workflowId]
      );
      if (!workflow.rowCount) throw invalid('workflow_not_found');

      // Replays return the original decision even if the workflow has since
      // moved to another activation revision.
      const prior = await transactionClient.query(
        `SELECT id, workflow_id, activation_revision, operation,
                workflow_version_id, request_fingerprint, actor_id, created_at
         FROM key_crm_workflow_activation_events
         WHERE workflow_id=$1::uuid AND idempotency_key=$2
         FOR UPDATE`,
        [command.workflowId, command.idempotencyKey]
      );
      if (prior.rowCount) {
        const row = prior.rows[0];
        if (row.request_fingerprint !== fingerprint || row.actor_id !== command.actorId) {
          throw invalid('workflow_activation_idempotency_conflict');
        }
        return Object.freeze({ created: false, ...mapActivationEvent(row) });
      }

      const actor = await transactionClient.query(
        `SELECT id FROM key_users WHERE id=$1::uuid AND active=true FOR SHARE`,
        [command.actorId]
      );
      if (!actor.rowCount) throw invalid('workflow_activation_actor_not_active');

      let version = null;
      if (command.operation === 'activate') {
        version = await workflowVersionRepository.getVersionById({
          workflowVersionId: command.workflowVersionId,
          queryable: transactionClient
        });
        if (!version) throw invalid('workflow_version_not_found');
        if (version.artifact.workflowId !== command.workflowId) {
          throw invalid('workflow_version_workflow_mismatch');
        }
      }

      await transactionClient.query(
        `INSERT INTO key_crm_workflow_activation_state
           (workflow_id, active_workflow_version_id, activation_revision,
            last_event_id, updated_by, updated_at)
         VALUES ($1::uuid, NULL, 0, NULL, $2::uuid, now())
         ON CONFLICT (workflow_id) DO NOTHING`,
        [command.workflowId, command.actorId]
      );
      const stateResult = await transactionClient.query(
        `SELECT workflow_id, active_workflow_version_id, activation_revision,
                last_event_id, updated_by, updated_at
         FROM key_crm_workflow_activation_state
         WHERE workflow_id=$1::uuid
         FOR UPDATE`,
        [command.workflowId]
      );
      if (!stateResult.rowCount) throw invalid('workflow_activation_state_unavailable');
      const current = mapActivationState(stateResult.rows[0]);
      if (BigInt(current.activationRevision) !== BigInt(command.expectedRevision)) {
        throw invalid('workflow_activation_revision_conflict');
      }

      const nextRevision = current.activationRevision + 1;
      if (!Number.isSafeInteger(nextRevision)) throw invalid('workflow_activation_revision_exhausted');
      const activationEventId = randomUUID();
      const activeVersionId = command.operation === 'activate'
        ? command.workflowVersionId
        : null;
      const event = await transactionClient.query(
        `INSERT INTO key_crm_workflow_activation_events
           (id, workflow_id, activation_revision, operation,
            workflow_version_id, idempotency_key, request_fingerprint, actor_id)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid, $6, $7, $8::uuid)
         RETURNING id, workflow_id, activation_revision, operation,
                   workflow_version_id, actor_id, created_at`,
        [
          activationEventId,
          command.workflowId,
          nextRevision,
          command.operation,
          activeVersionId,
          command.idempotencyKey,
          fingerprint,
          command.actorId
        ]
      );
      await transactionClient.query(
        `UPDATE key_crm_workflow_activation_state
         SET active_workflow_version_id=$2::uuid,
             activation_revision=$3,
             last_event_id=$4::uuid,
             updated_by=$5::uuid,
             updated_at=now()
         WHERE workflow_id=$1::uuid`,
        [command.workflowId, activeVersionId, nextRevision, activationEventId, command.actorId]
      );
      await transactionClient.query(
        `INSERT INTO key_audit_events
           (actor_id, event_type, entity_type, entity_id, before_state,
            after_state, request_id, occurred_at)
         VALUES ($1::uuid, $2, 'workflow', $3::uuid, $4::jsonb, $5::jsonb, $6, now())`,
        [
          command.actorId,
          command.operation === 'activate' ? 'workflow.version.activated' : 'workflow.version.deactivated',
          command.workflowId,
          JSON.stringify({
            activeWorkflowVersionId: current.activeWorkflowVersionId,
            activationRevision: current.activationRevision
          }),
          JSON.stringify({
            activeWorkflowVersionId: activeVersionId,
            activationRevision: nextRevision,
            activationEventId
          }),
          command.idempotencyKey
        ]
      );

      return Object.freeze({
        created: true,
        ...mapActivationEvent(event.rows[0]),
        activeWorkflowVersionId: activeVersionId
      });
    },

    async getActivationState({ workflowId, queryable = pool }) {
      const id = requiredUuid(workflowId, 'invalid_workflow_id');
      const db = assertQueryable(queryable, 'workflow_activation_queryable_required');
      const result = await db.query(
        `SELECT workflow_id, active_workflow_version_id, activation_revision,
                last_event_id, updated_by, updated_at
         FROM key_crm_workflow_activation_state
         WHERE workflow_id=$1::uuid`,
        [id]
      );
      return mapActivationState(result.rows[0] ?? null);
    },

    async listActiveVersionsForTrigger({ triggerEventType, limit = 100, queryable = pool }) {
      if (typeof triggerEventType !== 'string' || !/^[a-z][a-z0-9._-]{1,95}$/.test(triggerEventType)) {
        throw invalid('invalid_workflow_activation_trigger_type');
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
        throw invalid('invalid_workflow_activation_list_limit');
      }
      const db = assertQueryable(queryable, 'workflow_activation_queryable_required');
      const result = await db.query(
        `SELECT v.id, v.workflow_id, v.version_number, v.schema_version, v.graph,
                v.graph_fingerprint, v.compiled_plan, v.plan_fingerprint,
                v.compiler_version, v.registry_fingerprint, v.created_by, v.created_at,
                s.activation_revision, s.last_event_id
         FROM key_crm_workflow_activation_state s
         JOIN key_crm_workflow_versions v
           ON v.workflow_id=s.workflow_id
          AND v.id=s.active_workflow_version_id
         WHERE v.graph @> jsonb_build_object(
           'nodes', jsonb_build_array(jsonb_build_object(
             'type', 'trigger',
             'config', jsonb_build_object('triggerEventType', $1::text)
           ))
         )
         ORDER BY s.updated_at, s.workflow_id
         LIMIT $2`,
        [triggerEventType, limit]
      );
      const versions = [];
      for (const row of result.rows) {
        const version = await workflowVersionRepository.getVersionById({
          workflowVersionId: row.id,
          queryable: db
        });
        if (!version || version.artifact.workflowId !== row.workflow_id) {
          throw invalid('workflow_activation_version_integrity_failure');
        }
        versions.push(Object.freeze({
          workflowId: row.workflow_id,
          workflowVersionId: row.id,
          workflowVersion: row.version_number,
          activationRevision: mapActivationState({
            workflow_id: row.workflow_id,
            active_workflow_version_id: row.id,
            activation_revision: row.activation_revision,
            last_event_id: row.last_event_id,
            updated_by: row.created_by,
            updated_at: row.created_at
          }).activationRevision,
          activationEventId: row.last_event_id,
          artifact: version.artifact
        }));
      }
      return Object.freeze(versions);
    }
  };
}
