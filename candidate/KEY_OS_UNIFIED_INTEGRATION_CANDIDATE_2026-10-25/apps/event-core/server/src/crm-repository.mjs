const badInput = (message) => {
  const error = new Error(message);
  error.code = 'KEY_CRM_VALIDATION_ERROR';
  return error;
};
const inaccessibleLead = () => Object.assign(new Error('not_found'), {
  code: 'KEY_CRM_NOT_FOUND', status: 404
});
const forbiddenActor = () => Object.assign(new Error('forbidden'), {
  code: 'KEY_CRM_FORBIDDEN', status: 403
});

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
 * This module intentionally exposes no HTTP route until authentication/RBAC is implemented.
 */
export function createCrmRepository(pool) {
  return {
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

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize the command key before reading prior state; this makes concurrent
        // retries return the same result instead of racing into the unique constraint.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`crm-command:${actorId}:${idempotencyKey}`]
        );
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

        // Lock the lead first and prove current assignment before any replay result is returned.
        // This serializes interaction creation with manager reassignment: whichever transaction
        // locks the lead first determines whether the actor is still its responsible agent.
        const lead = await client.query(
          `SELECT lead_id FROM key_leads
           WHERE lead_id=$1 AND contact_id=$2 AND responsible_user_id=$3
           FOR UPDATE`,
          [leadId, contactId, actorId]
        );
        if (!lead.rowCount) throw inaccessibleLead();

        // Keep the global CRM lock order lead -> contact -> user.
        const contact = await client.query(
          'SELECT id FROM key_contacts WHERE id=$1 FOR UPDATE',
          [contactId]
        );
        if (!contact.rowCount) throw inaccessibleLead();

        const actor = await client.query(
          `SELECT id FROM key_users
           WHERE id=$1 AND active=true AND role='agent'
           FOR SHARE`,
          [actorId]
        );
        if (!actor.rowCount) throw forbiddenActor();

        // Revalidate current authorization before returning an idempotent replay.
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

        const interaction = await client.query(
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
            contactId, leadId, channel, direction, taskId: task.rows[0].id
          }), idempotencyKey]
        );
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
  };
}
