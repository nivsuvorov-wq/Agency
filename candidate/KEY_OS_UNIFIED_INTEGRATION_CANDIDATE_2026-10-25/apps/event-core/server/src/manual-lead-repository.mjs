import { createHash } from 'node:crypto';
import {
  prepareContactIdentityIntake,
  createContactIdentityReviewCase,
  normalizeContactPhone
} from './contact-identity-intake.mjs';

const badInput = field => Object.assign(new Error('invalid_' + field), { code: 'KEY_MANUAL_LEAD_VALIDATION_ERROR' });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
const idempotencyConflict = () => Object.assign(new Error('manual_lead_idempotency_conflict'), { code: 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT', status: 409 });

function text(value, field, max, { required = false } = {}) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw badInput(field);
  return value.trim();
}

export function createManualLeadRepository(pool) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async createLead(command) {
      const principal = command?.principal;
      if (!principal || principal.active !== true || principal.role !== 'manager' || principal.authMethod !== 'server-session' ||
          !UUID.test(principal.userId || '') || !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      const actorId = principal.userId;
      const allowedCommandKeys = new Set(['principal','requestId','requestType','contact','source','channel','interest','assignedAgentId']);
      if (Object.keys(command || {}).some(key => !allowedCommandKeys.has(key))) throw badInput('unsupported_fields');
      const requestId = text(command?.requestId, 'request_id', 200, { required: true });
      const requestType = text(command?.requestType, 'request_type', 20, { required: true });
      if (requestType !== 'purchase') throw badInput('request_type');
      const contact = {
        name: text(command?.contact?.name, 'contact_name', 120, { required: true }),
        phone: text(command?.contact?.phone, 'contact_phone', 40),
        email: text(command?.contact?.email, 'contact_email', 160)
      };
      if (!contact.phone && !contact.email) throw badInput('contact_phone_or_email');
      const phoneDigits = normalizeContactPhone(contact.phone);
      if (contact.phone && (phoneDigits.length < 5 || phoneDigits.length > 20)) throw badInput('contact_phone');
      if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) throw badInput('contact_email');
      const source = text(command?.source, 'source', 80) || 'Manual';
      const channel = text(command?.channel, 'channel', 40);
      const interest = text(command?.interest, 'interest', 500);
      const assignedAgentId = command?.assignedAgentId == null || command.assignedAgentId === ''
        ? null : text(command.assignedAgentId, 'assigned_agent_id', 36, { required: true });
      if (assignedAgentId && !UUID.test(assignedAgentId)) throw badInput('assigned_agent_id');
      const payload = { requestType, contact, source, channel, interest, assignedAgentId };
      const payloadHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const stageQuery = async (stage, sql, values) => {
          try { return await client.query(sql, values); }
          catch (error) {
            error.code = 'KEY_MANUAL_LEAD_' + stage;
            throw error;
          }
        };
        await stageQuery('IDEMPOTENCY_LOCK_FAILED', 'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['submission:manual:' + requestId]);
        const actor = await stageQuery('ACTOR_READ_FAILED', 'SELECT id, role, active FROM key_users WHERE id=$1::uuid FOR SHARE', [actorId]);
        if (!actor.rowCount || actor.rows[0].role !== 'manager' || actor.rows[0].active !== true) throw denied();
        const prior = await stageQuery('IDEMPOTENCY_READ_FAILED',
          "SELECT lead_id, contact_id, responsible_user_id, raw_metadata->>'requestHash' AS request_hash FROM key_leads WHERE provider='manual' AND submission_id=$1",
          [requestId]
        );
        if (prior.rowCount) {
          if (prior.rows[0].request_hash && prior.rows[0].request_hash !== payloadHash) throw idempotencyConflict();
          await client.query('COMMIT');
          return { duplicate: true, leadId: prior.rows[0].lead_id, contactId: prior.rows[0].contact_id };
        }
        if (assignedAgentId) {
          const recipient = await stageQuery('EXPLICIT_RECIPIENT_READ_FAILED',
            "SELECT id, role, active FROM key_users WHERE id=$1::uuid FOR SHARE",
            [assignedAgentId]
          );
          if (!recipient.rowCount || recipient.rows[0].role !== 'agent' || recipient.rows[0].active !== true) {
            throw badInput('assigned_agent_id');
          }
        }

        let identity;
        try {
          identity = await prepareContactIdentityIntake(client, {
            name: contact.name,
            phone: contact.phone,
            email: contact.email,
            firstTouch: { source, channel },
            lastPaidTouch: {}
          });
        } catch (error) {
          error.code = 'KEY_MANUAL_LEAD_CONTACT_INTAKE_FAILED';
          throw error;
        }
        const insertedLead = await stageQuery('LEAD_INSERT_FAILED',
          "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, request_type, received_at, source, channel, interest, status, raw_metadata, created_at, updated_at) VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4, now(), $5, $6, $7, 'new', jsonb_build_object('requestHash', $8::text, 'ingressKind', 'manual_manager_ui', 'initialAssigneeId', $9::text), now(), now()) RETURNING lead_id",
          [identity.contactId, 'manual', requestId, requestType, source, channel, interest, payloadHash, assignedAgentId]
        );
        const leadId = insertedLead.rows[0].lead_id;

        if (assignedAgentId) {
          const assigned = await stageQuery('EXPLICIT_LEAD_UPDATE_FAILED',
            `UPDATE key_leads
             SET responsible_user_id=$2::uuid,
                 assignment_version=assignment_version+1,
                 updated_at=now()
             WHERE lead_id=$1::uuid AND responsible_user_id IS NULL
             RETURNING assignment_version`,
            [leadId, assignedAgentId]
          );
          if (!assigned.rowCount) throw new Error('manual_initial_assignment_conflict');
          const assignmentRequestId = 'manual:' + createHash('sha256').update(requestId).digest('hex');
          await stageQuery('EXPLICIT_HISTORY_INSERT_FAILED',
            `INSERT INTO key_lead_assignments
               (lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id, reason)
             VALUES ($1::uuid, NULL, $2::uuid, $3::uuid, $4, NULL)`,
            [leadId, assignedAgentId, actorId, assignmentRequestId]
          );
          await stageQuery('EXPLICIT_AUDIT_INSERT_FAILED',
            `INSERT INTO key_audit_events
               (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
             VALUES ($1::uuid, 'lead.assigned', 'lead', $2::uuid, '{}'::jsonb, $3::jsonb, $4, now())`,
            [actorId, leadId, JSON.stringify({
              responsibleUserId: assignedAgentId,
              assignmentVersion: Number(assigned.rows[0].assignment_version)
            }), assignmentRequestId]
          );
        }

        if (identity.matches.length) {
          await createContactIdentityReviewCase(client, {
            leadId,
            provisionalContactId: identity.contactId,
            matches: identity.matches
          });
        }

        await client.query(
          "INSERT INTO key_audit_events (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1::uuid, $2, $3, $4::uuid, '{}'::jsonb, $5::jsonb, $6, now())",
          [actorId, 'lead.created.manual', 'lead', leadId, JSON.stringify({
            contactId: identity.contactId,
            requestType,
            source,
            status: 'new',
            identityReviewRequired: identity.matches.length > 0
          }), requestId]
        );
        await client.query('COMMIT');
        return { duplicate: false, leadId, contactId: identity.contactId };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}
