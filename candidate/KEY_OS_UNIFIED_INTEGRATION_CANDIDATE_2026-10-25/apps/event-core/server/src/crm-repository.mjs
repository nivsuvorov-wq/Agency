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
            WHERE actor_id=$1 AND request_id=$2`,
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
            reasonProvided: Boolean(reason)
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
    async recordInteractionAndCreateTask(command) {
      const contactId = requiredUuid(command.contactId, 'contact_id');
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const channel = requiredText(command.channel, 'channel', 20);
      const direction = requiredText(command.direction, 'direction', 20);
      if (!allowedChannels.has(channel)) throw badInput('invalid_channel');
      if (!allowedDirections.has(direction)) throw badInput('invalid_direction');

      const occurredAt = validDate(command.occurredAt, 'occurred_at');
      const taskTitle = requiredText(command.nextTask?.title, 'next_task_title', 200);
      const dueAt = validDate(command.nextTask?.dueAt, 'next_task_due_at');
      const assignedTo = requiredUuid(command.nextTask?.assignedTo || actorId, 'assigned_to');
      if (assignedTo !== actorId) throw badInput('cross_user_task_assignment_not_approved');
      const priority = command.nextTask?.priority || 'normal';
      if (!allowedPriorities.has(priority)) throw badInput('invalid_priority');

      const outcome = optionalText(command.outcome, 'outcome', 200);
      const notes = optionalText(command.notes, 'notes', 5000);
      const taskDescription = optionalText(command.nextTask?.description, 'task_description', 2000);
      const leadId = requiredUuid(command.leadId, 'lead_id');
      const calendarEventId = command.calendarEventId == null ? null : requiredUuid(command.calendarEventId, 'calendar_event_id');
      if (calendarEventId && channel !== 'meeting') throw badInput('calendar_event_requires_meeting_channel');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize the command key before reading prior state; this makes concurrent
        // retries return the same result instead of racing into the unique constraint.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`crm-command:${actorId}:${idempotencyKey}`]
        );
        // Serialize employee offboarding against every command. This lock is acquired
        // before domain rows and before replay lookup, so a stale pre-deactivation
        // principal cannot mutate data or retrieve a stored command result.
        const actor = await client.query(
          'SELECT id FROM key_users WHERE id=$1 AND active=true FOR SHARE',
          [actorId]
        );
        if (!actor.rowCount) throw forbidden('actor_not_active');

        // Lock and authorize the lead before touching its contact or writing anything.
        // Assignment/handoff must take this same lead-row lock, so ownership cannot
        // change between this check and the interaction/task/audit commit.
        const lead = await client.query(
          `SELECT lead_id, responsible_user_id
           FROM key_leads
           WHERE lead_id=$1 AND contact_id=$2
           FOR UPDATE`,
          [leadId, contactId]
        );
        if (!lead.rowCount) throw badInput('lead_not_found_for_contact');
        if (lead.rows[0].responsible_user_id !== actorId) {
          throw forbidden('lead_not_assigned_to_actor');
        }

        if (calendarEventId) {
          const showing = await client.query(
            `SELECT id, lead_id, contact_id, event_purpose, status, attendance_result,
                    responsible_agent_id, (ends_at <= clock_timestamp()) AS window_ended
             FROM key_calendar_events
             WHERE id=$1::uuid
             FOR UPDATE`,
            [calendarEventId]
          );
          if (!showing.rowCount) throw badInput('calendar_event_not_found');
          const event = showing.rows[0];
          if (event.lead_id !== leadId || event.contact_id !== contactId) {
            throw badInput('calendar_event_lead_contact_mismatch');
          }
          if (event.responsible_agent_id !== actorId) throw forbidden('calendar_event_not_assigned_to_actor');
          if (event.event_purpose !== 'showing' || event.status !== 'completed' ||
              event.attendance_result !== 'held' || event.window_ended !== true) {
            throw badInput('calendar_event_not_held');
          }
        }

        // The legacy first-cycle integration schema predates calendar migration 037.
        // A non-calendar interaction must remain valid there; linked showing commands
        // still require the migrated column and take the guarded branch above.
        const calendarEventIdProjection = calendarEventId ? 'i.calendar_event_id' : 'NULL::uuid';
        const prior = await client.query(
          `SELECT i.id AS interaction_id, t.id AS task_id,
                  i.contact_id, i.lead_id, ${calendarEventIdProjection} AS calendar_event_id, i.channel, i.direction, i.outcome, i.notes,
                  i.occurred_at, t.contact_id AS task_contact_id, t.lead_id AS task_lead_id,
                  t.created_by AS task_created_by, t.title AS task_title, t.description AS task_description,
                  t.assigned_to, t.due_at, t.priority,
                  audit.interaction_audit_count, audit.task_audit_count
           FROM key_interactions i
           LEFT JOIN key_tasks t ON t.interaction_id=i.id
           LEFT JOIN LATERAL key_crm_interaction_replay_audit_counts(
             i.actor_id, i.idempotency_key, i.id, t.id
           ) AS audit ON TRUE
           WHERE i.actor_id=$1 AND i.idempotency_key=$2`,
          [actorId, idempotencyKey]
        );
        if (prior.rowCount) {
          if (!prior.rows[0].task_id) throw new Error('idempotent_command_incomplete');
          if (prior.rows[0].interaction_audit_count !== 1 || prior.rows[0].task_audit_count !== 1) {
            throw new Error('idempotent_command_audit_incomplete');
          }
          const existing = prior.rows[0];
          const sameTimestamp = (value, expected) =>
            value instanceof Date ? value.toISOString() === expected : new Date(value).toISOString() === expected;
          const samePayload =
            existing.contact_id === contactId &&
            (existing.lead_id ?? null) === leadId &&
            (existing.calendar_event_id ?? null) === calendarEventId &&
            existing.channel === channel &&
            existing.direction === direction &&
            existing.outcome === outcome &&
            existing.notes === notes &&
            sameTimestamp(existing.occurred_at, occurredAt) &&
            existing.task_contact_id === contactId &&
            (existing.task_lead_id ?? null) === leadId &&
            existing.task_created_by === actorId &&
            existing.task_title === taskTitle &&
            existing.task_description === taskDescription &&
            existing.assigned_to === assignedTo &&
            sameTimestamp(existing.due_at, dueAt) &&
            existing.priority === priority;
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

        if (calendarEventId) {
          const existingEventInteraction = await client.query(
            'SELECT id, actor_id, idempotency_key FROM key_interactions WHERE calendar_event_id=$1::uuid FOR UPDATE',
            [calendarEventId]
          );
          if (existingEventInteraction.rowCount) {
            const conflict = new Error('calendar_event_followup_already_recorded');
            conflict.code = 'KEY_CRM_SHOWING_FOLLOWUP_ALREADY_RECORDED';
            conflict.status = 409;
            throw conflict;
          }
        }

        // Lock contact row so deletion/identity mutation cannot race this command.
        const contact = await client.query(
          'SELECT id FROM key_contacts WHERE id=$1 FOR UPDATE',
          [contactId]
        );
        if (!contact.rowCount) throw badInput('contact_not_found');

        const interaction = calendarEventId
          ? await client.query(
              `INSERT INTO key_interactions
                 (contact_id, lead_id, calendar_event_id, actor_id, idempotency_key, channel, direction,
                  outcome, notes, occurred_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
               RETURNING id`,
              [contactId, leadId, calendarEventId, actorId, idempotencyKey, channel, direction, outcome, notes, occurredAt]
            )
          : await client.query(
              `INSERT INTO key_interactions
                 (contact_id, lead_id, actor_id, idempotency_key, channel, direction,
                  outcome, notes, occurred_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
               RETURNING id`,
              [contactId, leadId, actorId, idempotencyKey, channel, direction, outcome, notes, occurredAt]
            );
        const task = await client.query(
          `INSERT INTO key_tasks
             (contact_id, lead_id, interaction_id, title, description,
              assigned_to, created_by, due_at, priority)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [contactId, leadId, interaction.rows[0].id, taskTitle, taskDescription,
            assignedTo, actorId, dueAt, priority]
        );

        // Keep the interaction, next task, and both audit events in one transaction.
        // Audit payloads contain identifiers and workflow metadata only, never notes,
        // contact PII, task title, or task description.
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'interaction.recorded', 'interaction', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)`,
          [actorId, interaction.rows[0].id, JSON.stringify({
            contactId, leadId, calendarEventId, channel, direction, taskId: task.rows[0].id
          }), idempotencyKey]
        );
        await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'task.created', 'task', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)`,
          [actorId, task.rows[0].id, JSON.stringify({
            contactId, leadId, calendarEventId, interactionId: interaction.rows[0].id,
            assignedTo, dueAt, priority, status: 'open'
          }), idempotencyKey]
        );
        await client.query('COMMIT');
        return {
          duplicate: false,
          interactionId: interaction.rows[0].id,
          taskId: task.rows[0].id
        };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },

    async listLeadInteractionsForManager(principal, leadId, { limit = 50 } = {}) {
      if (!principal || principal.active !== true || principal.role !== 'manager' ||
          !UUID.test(principal.userId || '')) throw forbidden('manager_activity_read_required');
      const id = requiredUuid(leadId, 'lead_id');
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw badInput('invalid_limit');
      const result = await pool.query(
        `SELECT
           'audit:' || activity.id::text AS event_id,
           activity.event_type,
           CASE activity.event_type
             WHEN 'interaction.recorded' THEN 'Взаимодействие зафиксировано'
             WHEN 'task.created' THEN 'Создана задача'
             WHEN 'task.reassigned' THEN 'Задача переназначена'
             WHEN 'task.status_changed' THEN 'Изменён статус задачи'
             WHEN 'lead.assigned' THEN 'Лид назначен'
             WHEN 'lead.reassigned' THEN 'Лид переназначен'
           END AS title,
           activity.channel,
           activity.direction,
           activity.outcome,
           activity.task_status,
           activity.occurred_at,
           activity.actor_name
         FROM key_crm_lead_activity_events($1::uuid, $2::uuid, $3::integer) AS activity
         ORDER BY activity.occurred_at DESC, activity.id DESC`,
        [principal.userId, id, limit]
      );
      return result.rows;
    },

    async listLeadRelations(principal, leadId) {
      if (!principal || principal.active !== true ||
          !['agent', 'manager'].includes(principal.role) ||
          !UUID.test(principal.userId || '')) throw forbidden('lead_relation_read_required');
      const id = requiredUuid(leadId, 'lead_id');
      const result = await pool.query(
        `SELECT l.lead_id,
                CASE WHEN $3='agent' THEN l.contact_id ELSE NULL END AS contact_id,
                CASE WHEN $3='agent' THEN c.name ELSE NULL END AS contact_name,
                CASE WHEN $3='agent' THEN COALESCE(phone_points.display_values[1],'') ELSE NULL END AS contact_phone,
                CASE WHEN $3='agent' THEN COALESCE(email_points.display_values[1],'') ELSE NULL END AS contact_email,
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'id', t.id, 'task_type', 'follow_up', 'status', t.status,
                    'dueAt', t.due_at, 'priority', t.priority
                  ) ORDER BY t.due_at DESC, t.id DESC)
                  FROM key_tasks t WHERE t.lead_id=l.lead_id AND $3='agent' AND (t.assigned_to=$2::uuid OR l.responsible_user_id=$2::uuid)
                ), '[]'::json) AS tasks
         FROM key_leads l
         JOIN key_contact_identity_roots roots ON roots.id=l.contact_id
         JOIN key_contacts c ON c.id=roots.root_id
         LEFT JOIN key_contact_identity_point_values phone_points
           ON phone_points.contact_id=roots.root_id AND phone_points.kind='phone'
         LEFT JOIN key_contact_identity_point_values email_points
           ON email_points.contact_id=roots.root_id AND email_points.kind='email'
         WHERE l.lead_id=$1::uuid
           AND ($3='manager' OR l.responsible_user_id=$2::uuid)
         LIMIT 1`,
        [id, principal.userId, principal.role]
      );
      return result.rows[0] ?? null;
    }
  };
}
