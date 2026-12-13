import { createWorkflowTriggerOutboxRepository } from './crm-workflow-trigger-outbox-repository.mjs';
import { createHash } from 'node:crypto';
const badInput = field => Object.assign(new Error('invalid_' + field), { code: 'KEY_MANUAL_LEAD_VALIDATION_ERROR' });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
const identityConflict = () => Object.assign(new Error('contact_identity_conflict'), { code: 'KEY_CONTACT_IDENTITY_CONFLICT', status: 409 });
const idempotencyConflict = () => Object.assign(new Error('manual_lead_idempotency_conflict'), { code: 'KEY_MANUAL_LEAD_IDEMPOTENCY_CONFLICT', status: 409 });

function text(value, field, max, { required = false } = {}) {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw badInput(field);
  return value.trim();
}
function normalizePhone(value) {
  const digits = value.replace(/[^0-9]/g, '');
  return digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8')) ? digits.slice(1) : digits;
}
function normalizeEmail(value) { return value.trim().toLowerCase(); }

export function createManualLeadRepository(pool) {
  const workflowOutbox = createWorkflowTriggerOutboxRepository();
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async createLead(command) {
      const principal = command?.principal;
      if (!principal || principal.active !== true || principal.role !== 'manager' || principal.authMethod !== 'server-session' ||
          !UUID.test(principal.userId || '') || !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      const actorId = principal.userId;
      const requestId = text(command?.requestId, 'request_id', 200, { required: true });
      const selectedContactId = command?.contactId == null ? null : text(command.contactId, 'contact_id', 36, { required: true });
      if (selectedContactId !== null && !UUID.test(selectedContactId)) throw badInput('contact_id');
      const contact = selectedContactId ? null : {
        name: text(command?.contact?.name, 'contact_name', 120, { required: true }),
        phone: text(command?.contact?.phone, 'contact_phone', 40),
        email: text(command?.contact?.email, 'contact_email', 160)
      };
      if (contact && !contact.phone && !contact.email) throw badInput('contact_phone_or_email');
      const phoneDigits = contact ? normalizePhone(contact.phone) : '';
      if (contact?.phone && (phoneDigits.length < 5 || phoneDigits.length > 20)) throw badInput('contact_phone');
      if (contact?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) throw badInput('contact_email');
      const source = text(command?.source, 'source', 80) || 'Manual';
      const channel = text(command?.channel, 'channel', 40);
      const property = text(command?.property, 'property', 120);
      const interestType = text(command?.interestType, 'interest_type', 80);
      const interest = text(command?.interest, 'interest', 500);
      const status = text(command?.status, 'status', 20) || 'new';
      const attributionInput = command?.attribution && typeof command.attribution === 'object' && !Array.isArray(command.attribution) ? command.attribution : {};
      const attributionKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','landing_page','referrer'];
      if (Object.keys(attributionInput).some(key => !attributionKeys.includes(key))) throw badInput('attribution');
      const attribution = Object.fromEntries(attributionKeys.map(key => [key, text(attributionInput[key], 'attribution_'+key, key === 'landing_page' || key === 'referrer' ? 1000 : 200)]).filter(([,value]) => value));
      if (!['new', 'in_progress', 'qualified', 'closed'].includes(status)) throw badInput('status');
      const payloadHash = createHash('sha256').update(JSON.stringify({ contactId: selectedContactId, contact, source, channel, property, interestType, interest, status, attribution })).digest('hex');

      const phoneKey = contact ? normalizePhone(contact.phone) : '';
      const emailKey = contact ? normalizeEmail(contact.email) : '';
      const locks = [];
      if (phoneKey) locks.push('contact:phone:' + phoneKey);
      if (emailKey) locks.push('contact:email:' + emailKey);
      locks.sort();

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['submission:manual:' + requestId]);
        const actor = await client.query('SELECT id, role, active FROM key_users WHERE id=$1::uuid FOR SHARE', [actorId]);
        if (!actor.rowCount || actor.rows[0].role !== 'manager' || actor.rows[0].active !== true) throw denied();
        const prior = await client.query("SELECT lead_id, contact_id, raw_metadata->>'requestHash' AS request_hash FROM key_leads WHERE provider='manual' AND submission_id=$1", [requestId]);
        if (prior.rowCount) {
          if (prior.rows[0].request_hash !== payloadHash) throw idempotencyConflict();
          await client.query('COMMIT');
          return { duplicate: true, leadId: prior.rows[0].lead_id, contactId: prior.rows[0].contact_id };
        }
        for (const key of locks) await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);

        let contactId = selectedContactId;
        if (selectedContactId) {
          // Explicit selection is the only supported way to reuse an existing identity.
          // Lock and re-read it inside the same transaction before creating the lead.
          const selected = await client.query(
            'SELECT c.id FROM key_contacts AS c WHERE c.id=$1::uuid AND EXISTS (SELECT 1 FROM key_leads AS l WHERE l.contact_id=c.id) FOR SHARE OF c',
            [selectedContactId]
          );
          if (!selected.rowCount) throw badInput('contact_not_found');
        } else {
          let phoneMatch = null;
          let emailMatch = null;
          if (phoneKey) {
            const result = await client.query('SELECT id FROM key_contacts WHERE phone_key=$1 LIMIT 1', [phoneKey]);
            phoneMatch = result.rows[0] || null;
          }
          if (emailKey) {
            const result = await client.query("SELECT id FROM key_contacts WHERE lower(email)=lower($1) AND email<>'' LIMIT 1", [emailKey]);
            emailMatch = result.rows[0] || null;
          }
          // Never auto-merge or silently attach a new lead to an existing identity.
          // Explicit selection is required to reuse a known contact.
          if (phoneMatch || emailMatch) throw identityConflict();
          const insertedContact = await client.query(
            'INSERT INTO key_contacts (name, phone, email, created_at, updated_at) VALUES ($1,$2,$3,now(),now()) RETURNING id',
            [contact.name, contact.phone, contact.email]
          );
          contactId = insertedContact.rows[0].id;
        }
        const insertedLead = await client.query(
          "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, received_at, source, channel, property, interest_type, interest, status, raw_metadata, created_at, updated_at) VALUES (gen_random_uuid(), $1::uuid, $2, $3, now(), $4, $5, $6, $7, $8, $9, jsonb_build_object('requestHash', $10::text) || $11::jsonb, now(), now()) RETURNING lead_id",
          [contactId, 'manual', requestId, source, channel, property, interestType, interest, status, payloadHash, JSON.stringify(attribution)]
        );
        const leadId = insertedLead.rows[0].lead_id;
        const audit = await client.query(
          `INSERT INTO key_audit_events
             (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
           VALUES ($1::uuid, 'lead.created.manual', 'lead', $2::uuid,
                   '{}'::jsonb, $3::jsonb, $4, now())
           RETURNING id::text AS id, event_type, entity_type, entity_id::text AS entity_id,
                     occurred_at, after_state`,
          [actorId, leadId, JSON.stringify({ contactId, source, status }), requestId]
        );
        await workflowOutbox.appendAuditOccurrence({ auditEvent: audit.rows[0], transactionClient: client });
        await client.query('COMMIT');
        return { duplicate: false, leadId, contactId };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        if (error?.code === '23505' && ['key_contacts_phone_key_uq', 'key_contacts_email_uq'].includes(error.constraint)) throw identityConflict();
        throw error;
      } finally { client.release(); }
    }
  });
}
