import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = (code = 'forbidden') => Object.assign(new Error(code), { code, status: 403 });
const invalid = (field) => Object.assign(new Error('invalid_' + field), { code: 'KEY_LEAD_STATUS_VALIDATION_ERROR', status: 400 });
const conflict = (code) => Object.assign(new Error(code), { code, status: 409 });
const unavailable = () => Object.assign(new Error('lead_not_found'), { code: 'KEY_LEAD_STATUS_NOT_FOUND', status: 404 });

function trustedActor(principal) {
  if (!principal || principal.active !== true || !['agent', 'manager'].includes(principal.role) ||
      !UUID.test(principal.userId || '') || principal.authMethod !== 'server-session' ||
      typeof principal.sessionIdHash !== 'string' || !/^[a-f0-9]{32,128}$/i.test(principal.sessionIdHash)) {
    throw denied('trusted_employee_session_required');
  }
  return principal.userId.toLowerCase();
}

function normalizeCommand(leadIdInput, input) {
  if (!UUID.test(leadIdInput || '')) throw invalid('lead_id');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('command');
  const allowed = ['toStatus', 'expectedVersion', 'requestId', 'reason'];
  if (Object.keys(input).some(key => !allowed.includes(key))) throw invalid('fields');
  const leadId = leadIdInput.toLowerCase();
  const toStatus = input.toStatus;
  if (!['in_progress', 'closed'].includes(toStatus)) throw invalid('status');
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) throw invalid('expected_version');
  if (typeof input.requestId !== 'string' || !input.requestId.trim() || input.requestId.trim().length > 200) throw invalid('request_id');
  const reason = input.reason == null ? '' : input.reason.trim();
  if (typeof input.reason !== 'undefined' && input.reason !== null && typeof input.reason !== 'string') throw invalid('reason');
  if (reason.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason)) throw invalid('reason');
  if ((toStatus === 'closed' || toStatus === 'in_progress') && !reason && toStatus === 'closed') throw invalid('closure_reason');
  return { leadId, toStatus, expectedVersion: input.expectedVersion, requestId: input.requestId.trim(), reason };
}

function payloadHash(command) {
  return createHash('sha256').update(JSON.stringify(command)).digest('hex');
}

function actionFor(currentStatus, toStatus) {
  return currentStatus === 'closed' && toStatus === 'in_progress'
    ? 'lead.status.reopen'
    : 'lead.status.transition';
}

function assertTransition(currentStatus, toStatus, role, reason) {
  if (currentStatus === 'new' && toStatus === 'in_progress') return;
  if (currentStatus === 'in_progress' && toStatus === 'closed' && reason) return;
  if (currentStatus === 'closed' && toStatus === 'in_progress' && role === 'manager' && reason) return;
  if (currentStatus === toStatus) throw conflict('lead_status_no_op');
  if (currentStatus === 'closed') throw denied('lead_reopen_manager_only');
  throw conflict('lead_status_transition_not_allowed');
}

export function createLeadStatusRepository(pool, { authorize } = {}) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  if (typeof authorize !== 'function') throw new TypeError('explicit_lead_status_authorization_policy_required');

  return Object.freeze({
    async transitionLead(principal, leadIdInput, input) {
      const actorId = trustedActor(principal);
      const command = normalizeCommand(leadIdInput, input);
      const hash = payloadHash(command);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          ['lead-status:' + actorId + ':' + command.requestId]
        );

        const actorResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1::uuid FOR SHARE',
          [actorId]
        );
        const actor = actorResult.rows[0];
        if (!actor || actor.active !== true || actor.role !== principal.role) throw denied();

        const leadResult = await client.query(
          'SELECT lead_id, status, responsible_user_id, assignment_version FROM key_leads WHERE lead_id=$1::uuid FOR UPDATE',
          [command.leadId]
        );
        const lead = leadResult.rows[0];
        if (!lead) throw unavailable();
        if (actor.role === 'agent' && lead.responsible_user_id !== actorId) throw denied('lead_not_assigned_to_actor');

        const priorResult = await client.query(
          "SELECT id, entity_id, after_state FROM key_audit_events WHERE actor_id=$1::uuid AND entity_type='lead' AND event_type='lead.status_changed' AND request_id=$2 ORDER BY occurred_at DESC LIMIT 1",
          [actorId, command.requestId]
        );
        if (priorResult.rowCount) {
          const prior = priorResult.rows[0];
          if (prior.entity_id !== command.leadId || prior.after_state?.payloadHash !== hash) {
            throw conflict('lead_status_idempotency_conflict');
          }
          const stored = prior.after_state?.result;
          if (!stored || typeof stored !== 'object') throw conflict('lead_status_idempotency_record_invalid');
          const replayAction = stored.fromStatus === 'closed' && stored.toStatus === 'in_progress'
            ? 'lead.status.reopen' : 'lead.status.transition';
          if (await authorize({ client, actor, action: replayAction, lead }) !== true) throw denied('lead_status_permission_denied');
          await client.query('COMMIT');
          return { ...stored, auditEventId: prior.id, duplicate: true };
        }

        if (Number(lead.assignment_version) !== command.expectedVersion) throw conflict('stale_lead_version');
        const action = actionFor(lead.status, command.toStatus);
        if (await authorize({ client, actor, action, lead }) !== true) throw denied('lead_status_permission_denied');
        assertTransition(lead.status, command.toStatus, actor.role, command.reason);

        const updated = await client.query(
          'UPDATE key_leads SET status=$2, assignment_version=assignment_version+1, updated_at=now() WHERE lead_id=$1::uuid AND assignment_version=$3 RETURNING lead_id, status, assignment_version',
          [command.leadId, command.toStatus, command.expectedVersion]
        );
        if (!updated.rowCount) throw conflict('stale_lead_version');

        const result = {
          leadId: command.leadId,
          fromStatus: lead.status,
          toStatus: updated.rows[0].status,
          version: Number(updated.rows[0].assignment_version),
          duplicate: false
        };
        const audit = await client.query(
          "INSERT INTO key_audit_events (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1::uuid, 'lead.status_changed', 'lead', $2::uuid, $3::jsonb, $4::jsonb, $5, now()) RETURNING id",
          [
            actorId,
            command.leadId,
            JSON.stringify({ status: lead.status, assignmentVersion: command.expectedVersion }),
            JSON.stringify({
              status: command.toStatus,
              assignmentVersion: result.version,
              reason: command.reason || null,
              payloadHash: hash,
              result
            }),
            command.requestId
          ]
        );
        if (!audit.rows[0]?.id) throw new Error('lead_status_audit_insert_failed');
        result.auditEventId = audit.rows[0].id;
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}

export function createLeadStatusRuntime({ pool, authRuntime } = {}) {
  if (!authRuntime || typeof authRuntime.resolvePrincipal !== 'function' ||
      typeof authRuntime.authorizeAction !== 'function') {
    throw new TypeError('complete_employee_auth_runtime_required');
  }
  const repository = createLeadStatusRepository(pool, {
    authorize: ({ actor, action }) => authRuntime.authorizeAction(
      Object.freeze({ userId: actor.id, role: actor.role, active: actor.active }),
      action
    )
  });
  return Object.freeze({
    async transitionLead(request, leadId, command) {
      const principal = await authRuntime.resolvePrincipal(request);
      return repository.transitionLead(principal, leadId, command);
    }
  });
}
