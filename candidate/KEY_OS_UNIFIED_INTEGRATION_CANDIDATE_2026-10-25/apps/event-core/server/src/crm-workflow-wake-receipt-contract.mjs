import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FINGERPRINT = /^[a-f0-9]{64}$/;
function invalid(code) { const error = new TypeError(code); error.code = code; return error; }

export function buildWorkflowWakeReceiptIdentity(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('invalid_workflow_wake_receipt_input');
  const allowed = new Set(['executionId','executionKey','wakeGeneration','planFingerprint']);
  if (Object.keys(input).some(key => !allowed.has(key))) throw invalid('unsupported_workflow_wake_receipt_field');
  if (typeof input.executionId !== 'string' || !UUID.test(input.executionId)) throw invalid('invalid_workflow_wake_execution_id');
  if (typeof input.executionKey !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(input.executionKey)) throw invalid('invalid_workflow_wake_execution_key');
  if (!Number.isSafeInteger(input.wakeGeneration) || input.wakeGeneration < 1) throw invalid('invalid_workflow_wake_generation');
  if (typeof input.planFingerprint !== 'string' || !FINGERPRINT.test(input.planFingerprint)) throw invalid('invalid_workflow_wake_plan_fingerprint');
  const canonical = [input.executionId.toLowerCase(), input.executionKey, String(input.wakeGeneration), input.planFingerprint].join('|');
  const digest = createHash('sha256').update(canonical).digest('hex');
  return Object.freeze({
    executionId: input.executionId.toLowerCase(),
    executionKey: input.executionKey,
    wakeGeneration: input.wakeGeneration,
    planFingerprint: input.planFingerprint,
    idempotencyKey: `workflow-wake:${digest}`,
    payload: Object.freeze({
      executionId: input.executionId.toLowerCase(),
      executionKey: input.executionKey,
      wakeGeneration: input.wakeGeneration,
      planFingerprint: input.planFingerprint
    })
  });
}

export function validateWorkflowWakeReceiptMatch({ receipt, job, execution }) {
  if (!receipt || !job || !execution) return Object.freeze({ valid: false, reason: 'wake_receipt_evidence_missing' });
  const valid = ['scheduled','consumed'].includes(receipt.status)
    && String(receipt.execution_id) === String(execution.id)
    && String(receipt.queue_job_id) === String(job.id)
    && Number.isSafeInteger(job.payload?.wakeGeneration)
    && Number(receipt.wake_generation) === job.payload.wakeGeneration
    && receipt.plan_fingerprint === execution.plan_fingerprint
    && job.job_type === 'crm.workflow.execute.v1'
    && job.payload?.executionId === String(execution.id)
    && job.payload?.executionKey === execution.execution_key
    && job.payload?.workflowVersionId === String(execution.workflow_version_id)
    && job.payload?.planFingerprint === execution.plan_fingerprint;
  return Object.freeze({ valid, reason: valid ? null : 'wake_receipt_binding_mismatch' });
}
