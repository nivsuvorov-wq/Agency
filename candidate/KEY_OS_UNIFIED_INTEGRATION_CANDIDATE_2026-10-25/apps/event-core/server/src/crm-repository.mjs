import { createWorkflowTriggerOutboxRepository } from './crm-workflow-trigger-outbox-repository.mjs';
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
const allowedShowingReactions = new Set(['interested', 'considering', 'not_interested', 'wants_another_showing']);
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
function validOccurredAt(value) {
  const occurredAt = validDate(value, 'occurred_at');
  if (new Date(occurredAt).getTime() > Date.now()) throw badInput('future_occurred_at');
  return occurredAt;
}

/**
 * Atomic command for the first CRM vertical slice.
 * actorId must come from a trusted authenticated server context; never from request JSON.
 * The HTTP adapter must supply actorId from a trusted server principal, enforce
 * named action permission and assigned-lead scope, and never accept actor/contact
 * identity from request JSON. Ownership is rechecked under this command's row lock.
 */
export function createCrmRepository(pool) {
  const workflowOutbox = createWorkflowTriggerOutboxRepository();
  return {
    async recordInteractionAndCreateTask(command) {
      const calendarEventId = command.calendarEventId == null ? null : requiredUuid(command.calendarEventId, 'calendar_event_id');
      const contactId = command.contactId == null && calendarEventId ? null : requiredUuid(command.contactId, 'contact_id');
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const channel = requiredText(command.channel, 'channel', 20);
      const direction = requiredText(command.direction, 'direction', 20);
      if (!allowedChannels.has(channel)) throw badInput('invalid_channel');
      if (!allowedDirections.has(direction)) throw badInput('invalid_direction');

      const occurredAt = validOccurredAt(command.occurredAt);
      const taskTitle = requiredText(command.nextTask?.title, 'next_task_title', 200);
      const dueAt = validDate(command.nextTask?.dueAt, 'next_task_due_at');
      const assignedTo = requiredUuid(command.nextTask?.assignedTo || actorId, 'assigned_to');
      if (assignedTo !== actorId) throw badInput('cross_user_task_assignment_not_approved');
      const priority = command.nextTask?.priority || 'normal';
      if (!allowedPriorities.has(priority)) throw badInput('invalid_priority');

      const outcome = optionalText(command.outcome, 'outcome', 200);
      if (calendarEventId && !allowedShowingReactions.has(outcome)) throw badInput('invalid_showing_reaction');
      const notes = optionalText(command.notes, 'notes', 5000);
      const taskDescription = optionalText(command.nextTask?.description, 'task_description', 2000);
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
          `SELECT lead_id, contact_id, responsible_user_id
           FROM key_leads
           WHERE lead_id=$1 AND ($2::uuid IS NULL OR contact_id=$2::uuid)
           FOR UPDATE`,
          [leadId, contactId]
        );
        if (!lead.rowCount) throw badInput('lead_not_found_for_contact');
        const resolvedContactId = lead.rows[0].contact_id;
        if (calendarEventId) {
          const event = await client.query(
            `SELECT id, lead_id, contact_id, event_purpose, status, attendance_result, responsible_agent_id, (ends_at <= clock_timestamp()) AS window_ended
             FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE`,
            [calendarEventId]
          );
          if (!event.rowCount) throw badInput('showing_event_not_found');
          const showing = event.rows[0];
          if (showing.lead_id !== leadId || showing.contact_id !== resolvedContactId) {
            throw forbidden('showing_event_identity_mismatch');
          }
          if (showing.event_purpose !== 'showing') throw badInput('interaction_event_not_showing');
          if (showing.status !== 'completed') throw badInput('showing_not_completed');
          if (showing.attendance_result !== 'held') throw badInput('showing_not_held');
          if (showing.window_ended !== true) throw badInput('showing_window_not_ended');
          if (showing.responsible_agent_id !== actorId) throw forbidden('showing_outcome_requires_responsible_agent');
        } else if (lead.rows[0].responsible_user_id !== actorId) {
          throw forbidden('lead_not_assigned_to_actor');
        }

        const prior = await client.query(
          `SELECT i.id AS interaction_id, t.id AS task_id,
                  i.contact_id, i.lead_id, i.calendar_event_id, i.channel, i.direction, i.outcome, i.notes,
                  i.occurred_at, t.contact_id AS task_contact_id, t.lead_id AS task_lead_id,
                  t.created_by AS task_created_by, t.calendar_event_id AS task_calendar_event_id, t.title AS task_title, t.description AS task_description,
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
          if (!prior.rows[0].task_id) throw new Error('idempotent_command_incomplete');
          if (prior.rows[0].interaction_audit_count !== 1 || prior.rows[0].task_audit_count !== 1) {
            throw new Error('idempotent_command_audit_incomplete');
          }
          const existing = prior.rows[0];
          const sameTimestamp = (value, expected) =>
            value instanceof Date ? value.toISOString() === expected : new Date(value).toISOString() === expected;
          const samePayload =
            existing.contact_id === resolvedContactId &&
            (existing.calendar_event_id ?? null) === calendarEventId &&
            (existing.task_calendar_event_id ?? null) === calendarEventId &&
            (existing.lead_id ?? null) === leadId &&
            existing.channel === channel &&
            existing.direction === direction &&
            existing.outcome === outcome &&
            existing.notes === notes &&
            sameTimestamp(existing.occurred_at, occurredAt) &&
            existing.task_contact_id === resolvedContactId &&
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
          const showing = await client.query(
            `SELECT event_purpose, status, attendance_result, responsible_agent_id,
                    (ends_at <= clock_timestamp()) AS window_ended
             FROM key_calendar_events WHERE id=$1::uuid`,
            [calendarEventId]
          );
          const current = showing.rows[0];
          if (!current || current.event_purpose !== 'showing' || current.status !== 'completed' ||
              current.attendance_result !== 'held' || current.responsible_agent_id !== actorId || !current.window_ended) {
            throw forbidden('showing_outcome_not_recordable');
          }
        }

        // Lock contact row so deletion/identity mutation cannot race this command.
        const contact = await client.query(
          'SELECT id FROM key_contacts WHERE id=$1 FOR UPDATE',
          [resolvedContactId]
        );
        if (!contact.rowCount) throw badInput('contact_not_found');

        const actor = await client.query(
          'SELECT id, role FROM key_users WHERE id=$1 AND active=true',
          [actorId]
        );
        if (!actor.rowCount) throw badInput('actor_not_active');
        if (calendarEventId && actor.rows[0].role !== 'agent') throw forbidden('showing_outcome_requires_responsible_agent');
        const interaction = await client.query(
          `INSERT INTO key_interactions
             (contact_id, lead_id, actor_id, idempotency_key, channel, direction,
              outcome, notes, occurred_at, calendar_event_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING id`,
          [resolvedContactId, leadId, actorId, idempotencyKey, channel, direction, outcome, notes, occurredAt, calendarEventId]
        );
        const task = await client.query(
          `INSERT INTO key_tasks
             (contact_id, lead_id, interaction_id, calendar_event_id, title, description,
              assigned_to, created_by, due_at, priority)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING id`,
          [resolvedContactId, leadId, interaction.rows[0].id, calendarEventId, taskTitle, taskDescription,
            assignedTo, actorId, dueAt, priority]
        );

        // Keep the interaction, next task, and both audit events in one transaction.
        // Audit payloads contain identifiers and workflow metadata only, never notes,
        // contact PII, task title, or task description.
        const interactionAudit = await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'interaction.recorded', 'interaction', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)
           RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                     occurred_at, after_state`,
          [actorId, interaction.rows[0].id, JSON.stringify({
            contactId: resolvedContactId, leadId, channel, direction, calendarEventId, taskId: task.rows[0].id
          }), idempotencyKey]
        );
        await workflowOutbox.appendAuditOccurrence({ auditEvent: interactionAudit.rows[0], transactionClient: client });
        const taskAudit = await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'task.created', 'task', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)
           RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                     occurred_at, after_state`,
          [actorId, task.rows[0].id, JSON.stringify({
            contactId: resolvedContactId, leadId, interactionId: interaction.rows[0].id, calendarEventId,
            assignedTo, dueAt, priority, status: 'open'
          }), idempotencyKey]
        );
        await workflowOutbox.appendAuditOccurrence({ auditEvent: taskAudit.rows[0], transactionClient: client });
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
    }

    async createBuyerNoShowRecontactTask(command) {
      const calendarEventId = requiredUuid(command.calendarEventId, 'calendar_event_id');
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const dueAt = validDate(command.dueAt, 'due_at');
      const priority = command.priority || 'normal';
      if (!allowedPriorities.has(priority)) throw badInput('invalid_priority');
      const title = 'Повторно связаться с клиентом после неявки';
      const description = optionalText(command.description, 'task_description', 2000);

      if (typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`crm-no-show-task:${calendarEventId}`]
        );

        // Read identity first, then use the shared lead -> event lock order.
        const identity = await client.query(
          'SELECT lead_id FROM key_calendar_events WHERE id=$1::uuid',
          [calendarEventId]
        );
        if (!identity.rowCount) throw badInput('showing_event_not_found');
        const leadId = identity.rows[0].lead_id;
        const lead = await client.query(
          'SELECT lead_id, contact_id FROM key_leads WHERE lead_id=$1::uuid FOR UPDATE',
          [leadId]
        );
        if (!lead.rowCount || !lead.rows[0].contact_id) throw badInput('showing_lead_not_found');

        const eventResult = await client.query(
          `SELECT id, lead_id, contact_id, event_purpose, status, attendance_result,
                  responsible_agent_id, (ends_at <= clock_timestamp()) AS window_ended
           FROM key_calendar_events WHERE id=$1::uuid FOR UPDATE`,
          [calendarEventId]
        );
        const event = eventResult.rows[0];
        if (!event || event.lead_id !== leadId || event.contact_id !== lead.rows[0].contact_id) {
          throw badInput('showing_event_identity_mismatch');
        }
        if (event.event_purpose !== 'showing' || event.status !== 'completed' ||
            event.attendance_result !== 'buyer_no_show' || !event.window_ended) {
          throw forbidden('buyer_no_show_recontact_not_available');
        }
        if (event.responsible_agent_id !== actorId) {
          throw forbidden('only_event_responsible_agent_can_create_recontact_task');
        }

        const actor = await client.query(
          "SELECT id FROM key_users WHERE id=$1::uuid AND active=true AND role='agent'",
          [actorId]
        );
        if (!actor.rowCount) throw forbidden('active_responsible_agent_required');

        const existing = await client.query(
          `SELECT id, contact_id, lead_id, interaction_id, calendar_event_id,
                  created_by, assigned_to, title, description, due_at, priority, status
           FROM key_tasks WHERE calendar_event_id=$1::uuid AND status <> 'cancelled' FOR UPDATE`,
          [calendarEventId]
        );
        if (existing.rowCount) {
          const task = existing.rows[0];
          const sameDate = value => new Date(value).toISOString() === dueAt;
          const samePayload = task.contact_id === event.contact_id &&
            task.lead_id === event.lead_id && task.interaction_id === null &&
            task.calendar_event_id === calendarEventId && task.created_by === actorId &&
            task.assigned_to === actorId && task.title === title &&
            task.description === description && sameDate(task.due_at) &&
            task.priority === priority;
          if (!samePayload) {
            const conflict = new Error('idempotency_key_reused_with_different_payload');
            conflict.code = 'KEY_CRM_IDEMPOTENCY_CONFLICT';
            conflict.status = 409;
            throw conflict;
          }
          await client.query('COMMIT');
          return { duplicate: true, taskId: task.id, leadId, calendarEventId };
        }

        const taskResult = await client.query(
          `INSERT INTO key_tasks
             (contact_id, lead_id, interaction_id, calendar_event_id, title, description,
              assigned_to, created_by, due_at, priority)
           VALUES ($1,$2,NULL,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id`,
          [event.contact_id, leadId, calendarEventId, title, description,
            actorId, actorId, dueAt, priority]
        );
        const taskId = taskResult.rows[0].id;
        const audit = await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id)
           VALUES ($1::uuid, 'task.created', 'task', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4)
           RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                     occurred_at, after_state`,
          [actorId, taskId, JSON.stringify({
            contactId: event.contact_id, leadId, calendarEventId,
            interactionId: null, assignedTo: actorId, priority, status: 'open',
            source: 'buyer_no_show_recontact'
          }), idempotencyKey]
        );
        await workflowOutbox.appendAuditOccurrence({ auditEvent: audit.rows[0], transactionClient: client });
        await client.query('COMMIT');
        return { duplicate: false, taskId, leadId, calendarEventId };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
