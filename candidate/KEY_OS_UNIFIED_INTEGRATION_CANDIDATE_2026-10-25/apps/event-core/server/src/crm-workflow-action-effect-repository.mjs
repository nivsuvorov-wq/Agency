import { normalizeWorkflowExecutionLease, validateWorkflowExecutionLeaseFence } from './crm-workflow-execution-repository-contract.mjs';
import { resolveWorkflowActionProviderOperation } from './crm-workflow-action-provider-registry.mjs';
import { createWorkflowActionReconciliationEvidenceVerifier } from './crm-workflow-action-reconciliation-evidence-verifier.mjs';
import {
  buildWorkflowActionEffectRequest,
  normalizeWorkflowActionEffectOutcome,
  validateWorkflowActionEffectTransition
} from './crm-workflow-action-effect-contract.mjs';

const JOB_TYPE = 'crm.workflow.execute.v1';
function invalid(code) { const error = new TypeError(code); error.code = code; return error; }
function assertQueryable(value) {
  if (!value || typeof value.query !== 'function') throw invalid('workflow_action_effect_transaction_client_required');
  return value;
}

export function createWorkflowActionEffectRepository(pool, { reconciliationVerificationKeyResolver } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('workflow_action_effect_repository_queryable_required');
  const reconciliationEvidenceVerifier = reconciliationVerificationKeyResolver
    ? createWorkflowActionReconciliationEvidenceVerifier({ resolveVerificationKey: reconciliationVerificationKeyResolver })
    : null;

  async function lockContext(db, input) {
    const lease = normalizeWorkflowExecutionLease(input.lease);
    const jobResult = await db.query(
      `SELECT id,job_type,payload,status,locked_by,attempts,locked_until,
              clock_timestamp() AS db_now,(locked_until > clock_timestamp()) AS lease_live
       FROM key_background_jobs WHERE id=$1::uuid FOR UPDATE`,
      [lease.jobId]
    );
    const job = jobResult.rows[0];
    if (!job || job.job_type !== JOB_TYPE || job.lease_live !== true ||
        !validateWorkflowExecutionLeaseFence({ lease, currentJob: job, now: job.db_now }).valid) {
      throw invalid('workflow_execution_lease_lost');
    }
    const executionResult = await db.query(
      `SELECT id,execution_key,status,revision,created_by,initial_job_id,
              provider_registry_revision,provider_registry_fingerprint,provider_registry_snapshot
       FROM key_crm_workflow_executions
       WHERE id=$1::uuid AND execution_key=$2 FOR UPDATE`,
      [lease.executionId, lease.executionKey]
    );
    const execution = executionResult.rows[0];
    if (!execution || execution.initial_job_id !== lease.jobId) throw invalid('workflow_execution_lease_execution_mismatch');
    if (execution.status !== 'running') throw invalid('workflow_execution_not_running');
    if (Number(execution.revision) !== lease.expectedRevision) throw invalid('workflow_execution_stale_revision');
    return { lease, execution };
  }

  async function lockActionStep(db, executionId, stepId, effectKey) {
    const result = await db.query(
      `SELECT id,step_id,operation,config,status,effect_key
       FROM key_crm_workflow_execution_steps
       WHERE execution_id=$1::uuid AND step_id=$2 FOR UPDATE`,
      [executionId, stepId]
    );
    const step = result.rows[0];
    if (!step || step.operation !== 'action' || step.status !== 'running') throw invalid('workflow_action_step_not_running');
    if (effectKey && step.effect_key !== effectKey) throw invalid('workflow_action_effect_key_mismatch');
    return step;
  }

  async function bumpExecution(db, context, eventType, afterState, actorId = context.execution.created_by) {
    const updated = await db.query(
      `UPDATE key_crm_workflow_executions SET revision=revision+1
       WHERE id=$1::uuid AND revision=$2 AND status='running' RETURNING revision`,
      [context.execution.id, Number(context.execution.revision)]
    );
    if (!updated.rowCount) throw invalid('workflow_execution_stale_revision');
    const revision = Number(updated.rows[0].revision);
    await db.query(
      `INSERT INTO key_audit_events
         (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
       VALUES ($1::uuid,$2,'workflow_execution',$3::uuid,'{}'::jsonb,$4::jsonb,$5,now())`,
      [actorId, eventType, context.execution.id, JSON.stringify({ ...afterState, executionRevision: revision }), context.execution.id]
    );
    return revision;
  }

  async function readEffect(db, effectKey) {
    const result = await db.query(
      `SELECT id,execution_id,step_id,effect_key,provider_key,operation_key,
              provider_supports_idempotency,provider_idempotency_key,provider_registry_revision,
              provider_registry_fingerprint,request_fingerprint,
              request_payload,status,attempt_count,provider_reference,response_payload,
              error_code,resolution_evidence,resolution_provenance,resolved_by,created_at,dispatch_started_at,
              finished_at,reconciled_at,revision
       FROM key_crm_workflow_action_effects WHERE effect_key=$1 FOR UPDATE`,
      [effectKey]
    );
    return result.rows[0] ?? null;
  }

  function mapEffect(row, executionRevision, changed) {
    return Object.freeze({
      changed,
      id: row.id,
      executionId: row.execution_id,
      stepId: row.step_id,
      effectKey: row.effect_key,
      providerKey: row.provider_key,
      operationKey: row.operation_key,
      providerSupportsIdempotency: row.provider_supports_idempotency,
      providerIdempotencyKey: row.provider_supports_idempotency ? row.provider_idempotency_key : null,
      providerRegistryRevision: row.provider_registry_revision === null ? null : Number(row.provider_registry_revision),
      providerRegistryFingerprint: row.provider_registry_fingerprint,
      requestFingerprint: row.request_fingerprint,
      requestPayload: row.request_payload,
      status: row.status,
      attemptCount: row.attempt_count,
      providerReference: row.provider_reference,
      responsePayload: row.response_payload,
      errorCode: row.error_code,
      resolutionEvidence: row.resolution_evidence,
      resolutionProvenance: row.resolution_provenance,
      resolvedBy: row.resolved_by,
      revision: Number(row.revision),
      executionRevision
    });
  }

  return {
    async prepareEffect(input) {
      const db = assertQueryable(input?.transactionClient);
      const context = await lockContext(db, input);
      if (!input.request || typeof input.request !== 'object' || Array.isArray(input.request)) throw invalid('invalid_action_effect_request');
      const registrySnapshot = context.execution.provider_registry_snapshot;
      if (!registrySnapshot || Number(context.execution.provider_registry_revision) !== Number(registrySnapshot.revision) ||
          context.execution.provider_registry_fingerprint !== registrySnapshot.fingerprint) {
        throw invalid('workflow_execution_provider_registry_snapshot_invalid');
      }
      const step = await lockActionStep(
        db, context.execution.id, input.request.stepId, input.request.effectKey
      );
      const binding = registrySnapshot.executionBindings?.[step.step_id];
      if (!binding || binding.actionType !== step.config?.actionType ||
          binding.providerKey !== input.request.providerKey || binding.operationKey !== input.request.operationKey) {
        throw invalid('workflow_action_provider_binding_mismatch');
      }
      const providerOperation = resolveWorkflowActionProviderOperation(
        registrySnapshot, binding.providerKey, binding.operationKey
      );
      const trustedCapability = providerOperation.idempotencySupported;
      if (input.request.providerSupportsIdempotency !== undefined &&
          input.request.providerSupportsIdempotency !== trustedCapability) {
        throw invalid('provider_idempotency_capability_mismatch');
      }
      const request = buildWorkflowActionEffectRequest({
        ...input.request,
        providerSupportsIdempotency: trustedCapability
      });
      const inserted = await db.query(
        `INSERT INTO key_crm_workflow_action_effects
           (execution_id,step_id,effect_key,provider_key,operation_key,
            provider_supports_idempotency,provider_idempotency_key,provider_registry_revision,
            provider_registry_fingerprint,request_fingerprint,request_payload,created_by)
         VALUES ($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::uuid)
         ON CONFLICT (effect_key) DO NOTHING RETURNING effect_key`,
        [context.execution.id, request.stepId, request.effectKey, request.providerKey,
          request.operationKey, request.providerSupportsIdempotency, request.providerIdempotencyKey,
          providerOperation.registryRevision, providerOperation.registryFingerprint,
          request.requestFingerprint, JSON.stringify(request.requestPayload), context.execution.created_by]
      );
      const row = await readEffect(db, request.effectKey);
      if (!row || row.execution_id !== context.execution.id || row.step_id !== step.step_id ||
          row.provider_key !== request.providerKey || row.operation_key !== request.operationKey ||
          row.provider_supports_idempotency !== request.providerSupportsIdempotency ||
          Number(row.provider_registry_revision) !== providerOperation.registryRevision ||
          row.provider_registry_fingerprint !== providerOperation.registryFingerprint ||
          row.request_fingerprint !== request.requestFingerprint) {
        throw invalid('workflow_action_effect_idempotency_conflict');
      }
      if (!inserted.rowCount) return mapEffect(row, Number(context.execution.revision), false);
      const revision = await bumpExecution(db, context, 'workflow.execution.effect.prepared', {
        effectKey: row.effect_key, stepId: row.step_id, status: row.status
      });
      return mapEffect(row, revision, true);
    },

    async beginDispatch(input) {
      const db = assertQueryable(input?.transactionClient);
      const context = await lockContext(db, input);
      const row = await readEffect(db, input.effectKey);
      if (!row || row.execution_id !== context.execution.id) throw invalid('workflow_action_effect_not_found');
      await lockActionStep(db, context.execution.id, row.step_id, row.effect_key);
      const transition = validateWorkflowActionEffectTransition(row.status, 'dispatching');
      if (!transition.valid) throw invalid('workflow_action_effect_transition_rejected');
      const updated = await db.query(
        `UPDATE key_crm_workflow_action_effects
         SET status='dispatching',attempt_count=attempt_count+1,revision=revision+1,
             dispatch_started_at=now(),finished_at=NULL,error_code=NULL
         WHERE id=$1::uuid AND status='prepared' RETURNING *`,
        [row.id]
      );
      if (!updated.rowCount) throw invalid('workflow_action_effect_stale_state');
      const revision = await bumpExecution(db, context, 'workflow.execution.effect.dispatching', {
        effectKey: row.effect_key, stepId: row.step_id, attemptCount: updated.rows[0].attempt_count
      });
      return mapEffect(updated.rows[0], revision, true);
    },

    async recordOutcome(input) {
      const db = assertQueryable(input?.transactionClient);
      const context = await lockContext(db, input);
      const outcome = normalizeWorkflowActionEffectOutcome(input.outcome);
      const row = await readEffect(db, input.effectKey);
      if (!row || row.execution_id !== context.execution.id) throw invalid('workflow_action_effect_not_found');
      const transition = validateWorkflowActionEffectTransition(row.status, outcome.outcome);
      if (!transition.valid) throw invalid('workflow_action_effect_transition_rejected');
      const terminal = ['succeeded','failed'].includes(outcome.outcome);
      const updated = await db.query(
        `UPDATE key_crm_workflow_action_effects
         SET status=$2,provider_reference=$3,response_payload=$4::jsonb,error_code=$5,
             finished_at=CASE WHEN $6 THEN now() ELSE NULL END,revision=revision+1
         WHERE id=$1::uuid AND status='dispatching' RETURNING *`,
        [row.id, outcome.outcome, outcome.providerReference,
          outcome.responsePayload === null ? null : JSON.stringify(outcome.responsePayload),
          outcome.errorCode, terminal]
      );
      if (!updated.rowCount) throw invalid('workflow_action_effect_stale_state');
      const revision = await bumpExecution(db, context, `workflow.execution.effect.${outcome.outcome}`, {
        effectKey: row.effect_key, stepId: row.step_id, status: outcome.outcome,
        providerReference: outcome.providerReference, errorCode: outcome.errorCode
      });
      return mapEffect(updated.rows[0], revision, true);
    },

    async resolveUnknown(input) {
      const db = assertQueryable(input?.transactionClient);
      const context = await lockContext(db, input);
      if (typeof input.actorId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.actorId)) {
        throw invalid('workflow_action_effect_reconciliation_actor_required');
      }
      if (typeof reconciliationEvidenceVerifier !== 'function') {
        throw invalid('workflow_action_effect_reconciliation_verifier_required');
      }
      if (!input.evidenceProvenance || typeof input.evidenceProvenance !== 'object' || Array.isArray(input.evidenceProvenance)) {
        throw invalid('workflow_action_effect_reconciliation_provenance_required');
      }
      if (!['succeeded','failed','not_executed'].includes(input.resolution)) throw invalid('invalid_workflow_action_effect_resolution');
      if (input.responsePayload !== undefined && (!input.responsePayload || typeof input.responsePayload !== 'object' || Array.isArray(input.responsePayload))) throw invalid('invalid_action_effect_response');
      if (input.responsePayload !== undefined && Buffer.byteLength(JSON.stringify(input.responsePayload), 'utf8') > 32768) throw invalid('action_effect_response_too_large');
      if (input.providerReference !== undefined && (typeof input.providerReference !== 'string' || input.providerReference.length > 255)) throw invalid('invalid_provider_reference');
      if (input.errorCode !== undefined && (typeof input.errorCode !== 'string' || !/^[a-z][a-z0-9_.-]{0,119}$/.test(input.errorCode))) throw invalid('invalid_action_effect_error_code');
      if (input.resolution === 'failed' && input.errorCode === undefined) throw invalid('reconciliation_error_code_required');
      const actor = await db.query(
        `SELECT id FROM key_users WHERE id=$1::uuid AND active=true FOR SHARE`,
        [input.actorId]
      );
      if (!actor.rowCount) throw invalid('workflow_action_effect_reconciliation_actor_inactive');
      const row = await readEffect(db, input.effectKey);
      if (!row || row.execution_id !== context.execution.id || row.status !== 'unknown') {
        throw invalid('workflow_action_effect_not_unknown');
      }
      const snapshot = context.execution.provider_registry_snapshot;
      const pinnedOperation = snapshot?.providers?.[row.provider_key]?.operations?.[row.operation_key];
      if (!pinnedOperation || Number(context.execution.provider_registry_revision) !== Number(snapshot.revision) ||
          context.execution.provider_registry_fingerprint !== snapshot.fingerprint ||
          Number(row.provider_registry_revision) !== Number(snapshot.revision) ||
          row.provider_registry_fingerprint !== snapshot.fingerprint) {
        throw invalid('workflow_action_effect_reconciliation_registry_pin_invalid');
      }
      const verifiedProvenance = await reconciliationEvidenceVerifier({
        provenance: input.evidenceProvenance,
        effect: mapEffect(row, Number(context.execution.revision), false),
        execution: Object.freeze({ id: context.execution.id, registryRevision: Number(snapshot.revision), registryFingerprint: snapshot.fingerprint }),
        operation: pinnedOperation,
        requestedResolution: input.resolution
      });
      if (!verifiedProvenance || typeof verifiedProvenance !== 'object' || Array.isArray(verifiedProvenance) ||
          verifiedProvenance.verified !== true || verifiedProvenance.outcome !== input.resolution ||
          verifiedProvenance.providerKey !== row.provider_key || verifiedProvenance.operationKey !== row.operation_key ||
          verifiedProvenance.effectKey !== row.effect_key ||
          verifiedProvenance.lookupMode !== pinnedOperation.reconciliationMode ||
          verifiedProvenance.lookupKeyType !== (pinnedOperation.reconciliationMode === 'lookup_by_idempotency_key' ? 'idempotency_key' : 'provider_reference') ||
          verifiedProvenance.registryRevision !== Number(snapshot.revision) ||
          verifiedProvenance.registryFingerprint !== snapshot.fingerprint ||
          typeof verifiedProvenance.adapterKey !== 'string' || typeof verifiedProvenance.adapterVersion !== 'string' ||
          !/^[a-f0-9]{64}$/.test(verifiedProvenance.adapterContractFingerprint ?? '') ||
          !/^[a-f0-9]{64}$/.test(verifiedProvenance.lookupKeyFingerprint ?? '') ||
          !/^[a-f0-9]{64}$/.test(verifiedProvenance.evidenceDigest ?? '') ||
          typeof verifiedProvenance.observedAt !== 'string' || Number.isNaN(Date.parse(verifiedProvenance.observedAt)) ||
          typeof verifiedProvenance.signingKeyId !== 'string' || verifiedProvenance.signatureAlgorithm !== 'ed25519' ||
          typeof verifiedProvenance.signingKeyVersion !== 'string' || !/^[A-Za-z0-9_.:+-]{1,128}$/.test(verifiedProvenance.signingKeyVersion)) {
        throw invalid('workflow_action_effect_reconciliation_provenance_invalid');
      }
      if (input.resolution === 'not_executed' && pinnedOperation.notFoundIsAuthoritative !== true) {
        throw invalid('workflow_action_effect_absence_not_authoritative');
      }
      if (!verifiedProvenance.evidenceId || !verifiedProvenance.issuedAt ||
          !verifiedProvenance.expiresAt || !/^[a-f0-9]{64}$/.test(verifiedProvenance.signatureDigest ?? '')) {
        throw invalid('workflow_action_effect_reconciliation_receipt_invalid');
      }
      const receipt = await db.query(
        `INSERT INTO key_crm_workflow_reconciliation_evidence_receipts
           (evidence_id,effect_id,effect_key,signing_key_id,signature_algorithm,signing_key_version,signature_digest,issued_at,expires_at)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8::timestamptz,$9::timestamptz)
         ON CONFLICT DO NOTHING RETURNING evidence_id`,
        [verifiedProvenance.evidenceId, row.id, row.effect_key, verifiedProvenance.signingKeyId,
          verifiedProvenance.signatureAlgorithm, verifiedProvenance.signingKeyVersion,
          verifiedProvenance.signatureDigest, verifiedProvenance.issuedAt, verifiedProvenance.expiresAt]
      );
      if (!receipt.rowCount) throw invalid('workflow_action_reconciliation_evidence_replay');
      const nextStatus = input.resolution === 'not_executed' ? 'prepared' : input.resolution;
      const updated = await db.query(
        `UPDATE key_crm_workflow_action_effects
         SET status=$2,provider_reference=$3,response_payload=$4::jsonb,error_code=$5,
             finished_at=CASE WHEN $2 IN ('succeeded','failed') THEN now() ELSE NULL END,
             resolution_evidence=$6,resolution_provenance=$7::jsonb,
             resolved_by=$8::uuid,reconciled_at=now(),revision=revision+1
         WHERE id=$1::uuid AND status='unknown' RETURNING *`,
        [row.id, nextStatus, input.providerReference ?? null,
          input.responsePayload === undefined ? null : JSON.stringify(input.responsePayload),
          input.errorCode ?? (nextStatus === 'failed' ? 'provider_reconciled_failed' : null),
          `sha256:${verifiedProvenance.evidenceDigest}`, JSON.stringify(verifiedProvenance), input.actorId]
      );
      if (!updated.rowCount) throw invalid('workflow_action_effect_stale_state');
      const revision = await bumpExecution(db, context, 'workflow.execution.effect.reconciled', {
        effectKey: row.effect_key, stepId: row.step_id, status: nextStatus,
        resolution: input.resolution, evidenceDigest: verifiedProvenance.evidenceDigest,
        adapterKey: verifiedProvenance.adapterKey, adapterVersion: verifiedProvenance.adapterVersion,
        signingKeyId: verifiedProvenance.signingKeyId, signingKeyVersion: verifiedProvenance.signingKeyVersion
      }, input.actorId);
      return mapEffect(updated.rows[0], revision, true);
    },

    async getEffect({ effectKey, queryable = pool }) {
      const db = assertQueryable(queryable);
      const row = await readEffect(db, effectKey);
      return row ? mapEffect(row, null, false) : null;
    }
  };
}
