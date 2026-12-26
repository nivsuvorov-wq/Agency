import { createHash } from 'node:crypto';

const badInput = (message) => {
  const error = new Error(message);
  error.code = 'KEY_CRM_VALIDATION_ERROR';
  return error;
};

const forbidden = (message) => {
  const error = new Error(message);
  error.code = 'KEY_CRM_PERMISSION_DENIED';
  error.status = 403;
  return error;
};

const allowedChannels = new Set(['phone', 'messenger', 'email', 'meeting', 'other']);
const allowedDirections = new Set(['inbound', 'outbound', 'internal']);
const allowedPriorities = new Set(['low', 'normal', 'high', 'urgent']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function requiredUuid(value, name) {
  const id = requiredText(value, name, 80);
  if (!UUID.test(id)) throw badInput(`invalid_${name}`);
  return id.toLowerCase();
}

function requiredText(value, name, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw badInput(`invalid_${name}`);
  }
  return value.trim();
}
function optionalText(value, name, max) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) throw badInput(`invalid_${name}`);
  return value.trim();
}

function interactionCursor(value) {
  if (value == null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badInput('invalid_interaction_cursor');
  const occurredAt = value.occurredAt;
  const interactionId = value.interactionId;
  if (typeof occurredAt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(occurredAt) ||
      !Number.isFinite(Date.parse(occurredAt)) || typeof interactionId !== 'string' || !UUID.test(interactionId)) {
    throw badInput('invalid_interaction_cursor');
  }
  return { occurredAt, interactionId: interactionId.toLowerCase() };
}
function validDate(value, name) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) throw badInput(`invalid_${name}`);
  return date.toISOString();
}

/**
 * Atomic command for the first CRM vertical slice.
 * actorId must come from a trusted authenticated server context; never from request JSON.
 * The HTTP adapter must supply actorId from a trusted server principal, enforce
 * named action permission and assigned-lead scope, and never accept actor/contact
 * identity from request JSON. Ownership is rechecked under this command's row lock.
 */
export function createCrmRepository(pool) {
  return {
    async transitionLeadStatus({
      leadId: leadIdValue, actorId: actorIdValue, role,
      status: targetStatus, reason: reasonValue = '',
      expectedLifecycleVersion, requestId: requestIdValue
    }) {
      const leadId = requiredUuid(leadIdValue, 'lead_id');
      const actorId = requiredUuid(actorIdValue, 'actor_id');
      const requestId = requiredText(requestIdValue, 'request_id', 200);
      if (!['agent', 'manager'].includes(role)) throw forbidden('status_transition_role_not_allowed');
      if (!['new', 'in_progress', 'closed'].includes(targetStatus)) {
        throw badInput('invalid_operational_lead_status');
      }
      if (!Number.isSafeInteger(expectedLifecycleVersion) || expectedLifecycleVersion < 1) {
        throw badInput('invalid_expected_lifecycle_version');
      }
      const reason = optionalText(reasonValue, 'status_transition_reason', 500);
      if (targetStatus === 'closed' && !reason) throw badInput('status_close_reason_required');

      const payloadHash = createHash('sha256').update(JSON.stringify({
        leadId, status: targetStatus, reason, expectedLifecycleVersion
      }), 'utf8').digest('hex');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`lead-status:${actorId}:${requestId}`]
        );
        const actorResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
          [actorId]
        );
        const actor = actorResult.rows[0];
        if (!actorResult.rowCount || actor.active !== true || actor.role !== role) {
          throw forbidden('status_transition_actor_inactive_or_role_changed');
        }

        const leadResult = await client.query(
          `SELECT lead_id, status, lifecycle_version, responsible_user_id
             FROM key_leads
            WHERE lead_id=$1
            FOR UPDATE`,
          [leadId]
        );
        if (!leadResult.rowCount) {
          await client.query('ROLLBACK');
          return null;
        }
        const lead = leadResult.rows[0];
        if (role === 'agent' &&
            String(lead.responsible_user_id || '').toLowerCase() !== actorId) {
          await client.query('ROLLBACK');
          return null;
        }

        const prior = await client.query(
          `SELECT payload_hash, result
             FROM key_lead_status_commands
            WHERE actor_id=$1 AND request_id=$2
            FOR UPDATE`,
          [actorId, requestId]
        );
        if (prior.rowCount) {
          if (String(prior.rows[0].payload_hash).trim() !== payloadHash) {
            const conflict = new Error('status_request_id_reused_with_different_payload');
            conflict.code = 'KEY_CRM_IDEMPOTENCY_CONFLICT';
            conflict.status = 409;
            throw conflict;
          }
          await client.query('COMMIT');
          return { ...prior.rows[0].result, duplicate: true };
        }

        const currentStatus = lead.status;
        const currentVersion = Number(lead.lifecycle_version);
        if (!Number.isSafeInteger(currentVersion) || currentVersion < 1) {
          throw new Error('lead_lifecycle_version_schema_invalid');
        }
        if (expectedLifecycleVersion !== currentVersion) {
          const stale = new Error('stale_lifecycle_version');
          stale.code = 'KEY_CRM_STALE_LIFECYCLE_VERSION';
          stale.status = 409;
          throw stale;
        }
        if (currentStatus === targetStatus) {
          const result = {
            lead_id: leadId, status: currentStatus,
            lifecycle_version: currentVersion, changed: false
          };
          await client.query(
            `INSERT INTO key_lead_status_commands
               (actor_id, request_id, payload_hash, result)
             VALUES ($1::uuid, $2, $3, $4::jsonb)`,
            [actorId, requestId, payloadHash, JSON.stringify(result)]
          );
          await client.query('COMMIT');
          return result;
        }

        if (currentStatus === 'closed' && targetStatus === 'in_progress' && role !== 'manager') {
          throw forbidden('status_reopen_manager_only');
        }
        const allowed =
          (currentStatus === 'new' && targetStatus === 'in_progress') ||
          (currentStatus === 'in_progress' && targetStatus === 'closed') ||
          (currentStatus === 'closed' && targetStatus === 'in_progress' && role === 'manager');
        if (!allowed) {
          const invalid = new Error('invalid_status_transition');
          invalid.code = 'KEY_CRM_INVALID_STATUS_TRANSITION';
          invalid.status = 409;
          throw invalid;
        }
        if (currentStatus === 'closed' && targetStatus === 'in_progress' && !reason) {
          throw badInput('status_reopen_reason_required');
        }
        if (currentStatus !== 'closed' && targetStatus === 'in_progress' && reason) {
          throw badInput('status_transition_reason_not_allowed');
        }

        if (targetStatus === 'closed') {
          const openTasks = await client.query(
            `SELECT id FROM key_tasks
              WHERE lead_id=$1 AND status='open'
              LIMIT 1
              FOR SHARE`,
            [leadId]
          );
          if (openTasks.rowCount) {
            const blocked = new Error('lead_has_open_tasks');
            blocked.code = 'KEY_CRM_OPEN_TASKS_BLOCK_CLOSE';
            blocked.status = 409;
            throw blocked;
          }
        }

        const updated = await client.query(
          `UPDATE key_leads
              SET status=$2,
                  lifecycle_version=lifecycle_version+1,
                  updated_at=now()
            WHERE lead_id=$1 AND lifecycle_version=$3
            RETURNING lead_id, status, lifecycle_version`,
          [leadId, targetStatus, expectedLifecycleVersion]
        );
        if (!updated.rowCount) {
          const stale = new Error('stale_lifecycle_version');
          stale.code = 'KEY_CRM_STALE_LIFECYCLE_VERSION';
          stale.status = 409;
          throw stale;
        }
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'lead.status_changed', 'lead', $2::uuid,
                   $3::jsonb, $4::jsonb, $5)`,
          [actorId, leadId, JSON.stringify({
            status: currentStatus, lifecycleVersion: currentVersion
          }), JSON.stringify({
            status: targetStatus, lifecycleVersion: currentVersion + 1,
            reason: reason || null
          }), requestId]
        );
        const result = {
          ...updated.rows[0], changed: true
        };
        await client.query(
          `INSERT INTO key_lead_status_commands
             (actor_id, request_id, payload_hash, result)
           VALUES ($1::uuid, $2, $3, $4::jsonb)`,
          [actorId, requestId, payloadHash, JSON.stringify(result)]
        );
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    async updateLeadQualification({ leadId: leadIdValue, actorId: actorIdValue, role, qualificationStatus, disqualificationReason = '', requestId: requestIdValue }) {
      const leadId = requiredUuid(leadIdValue, 'lead_id');
      const actorId = requiredUuid(actorIdValue, 'actor_id');
      const requestId = requiredText(requestIdValue, 'request_id', 200);
      if (!['agent', 'manager'].includes(role)) throw forbidden('qualification_role_not_allowed');
      if (!['pending', 'qualified', 'disqualified'].includes(qualificationStatus)) {
        throw badInput('invalid_qualification_status');
      }
      const reason = optionalText(disqualificationReason, 'disqualification_reason', 500);
      if (qualificationStatus === 'disqualified' && !reason) {
        throw badInput('disqualification_reason_required');
      }
      if (qualificationStatus !== 'disqualified' && reason) {
        throw badInput('disqualification_reason_only_for_disqualified');
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const lead = await client.query(
          `SELECT lead_id, responsible_user_id, qualification_status, disqualification_reason
             FROM key_leads
            WHERE lead_id=$1
            FOR UPDATE`,
          [leadId]
        );
        if (!lead.rowCount) {
          await client.query('ROLLBACK');
          return null;
        }
        const current = lead.rows[0];
        if (role === 'agent' &&
            String(current.responsible_user_id || '').toLowerCase() !== actorId) {
          await client.query('ROLLBACK');
          return null;
        }
        const actor = await client.query(
          'SELECT id FROM key_users WHERE id=$1 AND active=true',
          [actorId]
        );
        if (!actor.rowCount) throw forbidden('qualification_actor_inactive');

        const before = {
          qualificationStatus: current.qualification_status || 'pending',
          disqualificationReason: current.disqualification_reason || ''
        };
        if (before.qualificationStatus === qualificationStatus &&
            before.disqualificationReason === reason) {
          await client.query('COMMIT');
          return {
            lead_id: leadId,
            qualification_status: before.qualificationStatus,
            disqualification_reason: before.disqualificationReason,
            changed: false
          };
        }

        const updated = await client.query(
          `UPDATE key_leads
              SET qualification_status=$2,
                  disqualification_reason=$3,
                  updated_at=now()
            WHERE lead_id=$1
            RETURNING lead_id, qualification_status, disqualification_reason`,
          [leadId, qualificationStatus, reason]
        );
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'lead.qualification_changed', $2, $3::uuid,
                   $4::jsonb, $5::jsonb, $6)`,
          [actorId, 'lead', leadId, JSON.stringify(before), JSON.stringify({
            qualificationStatus, disqualificationReason: reason
          }), requestId]
        );
        await client.query('COMMIT');
        return { ...updated.rows[0], changed: true };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    async listInteractionsForAssignedLead({ leadId: leadIdValue, actorId: actorIdValue, limit = 50, before: beforeValue = null }) {
      const leadId = requiredUuid(leadIdValue, 'lead_id');
      const actorId = requiredUuid(actorIdValue, 'actor_id');
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw badInput('invalid_interaction_limit');
      const before = interactionCursor(beforeValue);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const lead = await client.query(
          'SELECT lead_id, responsible_user_id FROM key_leads WHERE lead_id=$1 FOR SHARE',
          [leadId]
        );
        if (!lead.rowCount || String(lead.rows[0].responsible_user_id || '').toLowerCase() !== actorId) {
          await client.query('ROLLBACK');
          return null;
        }
        const actor = await client.query(
          'SELECT id FROM key_users WHERE id=$1 AND active=true',
          [actorId]
        );
        if (!actor.rowCount) {
          await client.query('ROLLBACK');
          return null;
        }
        const result = await client.query(
          before
            ? `SELECT id, channel, direction, occurred_at, outcome, notes, created_at,
                      to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_occurred_at
                 FROM key_interactions
                WHERE lead_id=$1 AND (occurred_at, id) < ($2::timestamptz, $3::uuid)
                ORDER BY occurred_at DESC, id DESC
                LIMIT $4`
            : `SELECT id, channel, direction, occurred_at, outcome, notes, created_at,
                      to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_occurred_at
                 FROM key_interactions
                WHERE lead_id=$1
                ORDER BY occurred_at DESC, id DESC
                LIMIT $2`,
          before ? [leadId, before.occurredAt, before.interactionId, limit] : [leadId, limit]
        );
        await client.query('COMMIT');
        return result.rows.map(row => ({
          id: row.id,
          channel: row.channel,
          direction: row.direction,
          occurredAt: row.occurred_at,
          outcome: row.outcome,
          notes: row.notes,
          createdAt: row.created_at,
          ...(row.cursor_occurred_at ? { cursor: `${row.cursor_occurred_at}|${row.id}` } : {})
        }));
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    async recordInteractionAndCreateTask(command) {
      const contactId = requiredUuid(command.contactId, 'contact_id');
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const channel = requiredText(command.channel, 'channel', 20);
      const direction = requiredText(command.direction, 'direction', 20);
      if (!allowedChannels.has(channel)) throw badInput('invalid_channel');
      if (!allowedDirections.has(direction)) throw badInput('invalid_direction');

      const occurredAt = validDate(command.occurredAt, 'occurred_at');
      const hasNextTask = command.nextTask !== undefined && command.nextTask !== null;
      const noNextActionReason = optionalText(command.noNextActionReason, 'no_next_action_reason', 200);
      if (hasNextTask && noNextActionReason) throw badInput('next_task_and_no_next_action_reason_are_mutually_exclusive');
      if (!hasNextTask && !noNextActionReason) throw badInput('next_task_or_no_next_action_reason_required');
      const taskTitle = hasNextTask ? requiredText(command.nextTask.title, 'next_task_title', 200) : null;
      const dueAt = hasNextTask ? validDate(command.nextTask.dueAt, 'next_task_due_at') : null;
      const assignedTo = hasNextTask ? requiredUuid(command.nextTask.assignedTo || actorId, 'assigned_to') : null;
      if (hasNextTask && assignedTo !== actorId) throw badInput('cross_user_task_assignment_not_approved');
      const priority = hasNextTask ? (command.nextTask.priority || 'normal') : null;
      if (hasNextTask && !allowedPriorities.has(priority)) throw badInput('invalid_priority');

      // When no follow-up is required, persist the explicit reason in the existing
      // interaction outcome field; no schema/migration is needed for this first-slice contract.
      const outcome = hasNextTask
        ? optionalText(command.outcome, 'outcome', 200)
        : noNextActionReason;
      const notes = optionalText(command.notes, 'notes', 5000);
      const taskDescription = hasNextTask
        ? optionalText(command.nextTask.description, 'task_description', 2000)
        : null;
      const leadId = requiredUuid(command.leadId, 'lead_id');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize the command key before reading prior state; this makes concurrent
        // retries return the same result instead of racing into the unique constraint.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`crm-command:${actorId}:${idempotencyKey}`]
        );
        // Lock and authorize the lead before touching its contact or writing anything.
        // Assignment/handoff must take this same lead-row lock, so ownership cannot
        // change between this check and the interaction/task/audit commit.
        const lead = await client.query(
          `SELECT lead_id, responsible_user_id, status
           FROM key_leads
           WHERE lead_id=$1 AND contact_id=$2
           FOR UPDATE`,
          [leadId, contactId]
        );
        if (!lead.rowCount) throw badInput('lead_not_found_for_contact');
        if (lead.rows[0].responsible_user_id !== actorId) {
          throw forbidden('lead_not_assigned_to_actor');
        }

        const prior = await client.query(
          `SELECT i.id AS interaction_id, t.id AS task_id,
                  i.contact_id, i.lead_id, i.channel, i.direction, i.outcome, i.notes,
                  i.occurred_at, t.contact_id AS task_contact_id, t.lead_id AS task_lead_id,
                  t.created_by AS task_created_by, t.title AS task_title, t.description AS task_description,
                  t.assigned_to, t.due_at, t.priority,
                  audit.interaction_audit_count, audit.task_audit_count
           FROM key_interactions i
           LEFT JOIN key_tasks t ON t.interaction_id=i.id
           LEFT JOIN LATERAL (
             SELECT
               count(*) FILTER (
                 WHERE a.event_type='interaction.recorded'
                   AND a.entity_type='interaction' AND a.entity_id=i.id
               )::int AS interaction_audit_count,
               count(*) FILTER (
                 WHERE a.event_type='task.created'
                   AND a.entity_type='task' AND a.entity_id=t.id
               )::int AS task_audit_count
             FROM key_audit_events a
             WHERE a.actor_id=i.actor_id AND a.request_id=i.idempotency_key
           ) AS audit ON TRUE
           WHERE i.actor_id=$1 AND i.idempotency_key=$2`,
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          const existing = prior.rows[0];
          if (existing.interaction_audit_count !== 1 ||
              (hasNextTask ? existing.task_id == null || existing.task_audit_count !== 1
                : existing.task_id != null || existing.task_audit_count !== 0)) {
            throw new Error('idempotent_command_audit_incomplete');
          }
          const sameTimestamp = (value, expected) =>
            value instanceof Date ? value.toISOString() === expected : new Date(value).toISOString() === expected;
          const samePayload =
            existing.contact_id === contactId &&
            (existing.lead_id ?? null) === leadId &&
            existing.channel === channel &&
            existing.direction === direction &&
            existing.outcome === outcome &&
            existing.notes === notes &&
            sameTimestamp(existing.occurred_at, occurredAt) &&
            (hasNextTask
              ? existing.task_id != null &&
                existing.task_contact_id === contactId &&
                (existing.task_lead_id ?? null) === leadId &&
                existing.task_created_by === actorId &&
                existing.task_title === taskTitle &&
                existing.task_description === taskDescription &&
                existing.assigned_to === assignedTo &&
                sameTimestamp(existing.due_at, dueAt) &&
                existing.priority === priority
              : existing.task_id == null);
          if (!samePayload) {
            const conflict = new Error('idempotency_key_reused_with_different_payload');
            conflict.code = 'KEY_CRM_IDEMPOTENCY_CONFLICT';
            conflict.status = 409;
            throw conflict;
          }
          await client.query('COMMIT');
          return {
            duplicate: true,
            interactionId: prior.rows[0].interaction_id,
            taskId: prior.rows[0].task_id
          };
        }

        if (lead.rows[0].status === 'closed') {
          const closed = new Error('lead_closed_reopen_required');
          closed.code = 'KEY_CRM_LEAD_CLOSED';
          closed.status = 409;
          throw closed;
        }

        // Lock contact row so deletion/identity mutation cannot race this command.
        const contact = await client.query(
          'SELECT id FROM key_contacts WHERE id=$1 FOR UPDATE',
          [contactId]
        );
        if (!contact.rowCount) throw badInput('contact_not_found');

        const actor = await client.query(
          'SELECT id FROM key_users WHERE id=$1 AND active=true',
          [actorId]
        );
        if (!actor.rowCount) throw badInput('actor_not_active');
        const interaction = await client.query(
          `INSERT INTO key_interactions
             (contact_id, lead_id, actor_id, idempotency_key, channel, direction,
              outcome, notes, occurred_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [contactId, leadId, actorId, idempotencyKey, channel, direction, outcome, notes, occurredAt]
        );
        const task = hasNextTask ? await client.query(
          `INSERT INTO key_tasks
             (contact_id, lead_id, interaction_id, title, description,
              assigned_to, created_by, due_at, priority)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [contactId, leadId, interaction.rows[0].id, taskTitle, taskDescription,
            assignedTo, actorId, dueAt, priority]
        ) : null;

        // Keep the interaction and its optional next task/audit events in one transaction.
        // Audit payloads contain identifiers and workflow metadata only, never notes,
        // contact PII, task title, task description or free-text outcome.
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'interaction.recorded', 'interaction', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)`,
          [actorId, interaction.rows[0].id, JSON.stringify({
            contactId, leadId, channel, direction, taskId: task?.rows[0]?.id ?? null
          }), idempotencyKey]
        );
        if (task) {
          await client.query(
            `INSERT INTO key_audit_events
               (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
             VALUES ($1::uuid, 'task.created', 'task', $2::uuid,
                     '{}'::jsonb, $3::jsonb, $4)`,
            [actorId, task.rows[0].id, JSON.stringify({
              contactId, leadId, interactionId: interaction.rows[0].id,
              assignedTo, dueAt, priority, status: 'open'
            }), idempotencyKey]
          );
        }
        await client.query('COMMIT');
        return {
          duplicate: false,
          interactionId: interaction.rows[0].id,
          taskId: task?.rows[0]?.id ?? null
        };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
