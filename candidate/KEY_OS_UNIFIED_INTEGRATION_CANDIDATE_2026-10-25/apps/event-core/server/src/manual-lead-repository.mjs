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
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  return Object.freeze({
    async createLead(command) {
      const principal = command?.principal;
      if (!principal || principal.active !== true || principal.role !== 'manager' || principal.authMethod !== 'server-session' ||
          !UUID.test(principal.userId || '') || !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      const actorId = principal.userId;
      const allowedCommandKeys = new Set(['principal','requestId','requestType','contact','source','channel','interest']);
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
      const phoneDigits = normalizePhone(contact.phone);
      if (contact.phone && (phoneDigits.length < 5 || phoneDigits.length > 20)) throw badInput('contact_phone');
      if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) throw badInput('contact_email');
      const source = text(command?.source, 'source', 80) || 'Manual';
      const channel = text(command?.channel, 'channel', 40);
      const interest = text(command?.interest, 'interest', 500);
      const payloadHash = createHash('sha256').update(JSON.stringify({ requestType, contact, source, channel, interest })).digest('hex');

      const phoneKey = normalizePhone(contact.phone);
      const emailKey = normalizeEmail(contact.email);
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
        // The manager must resolve the match in a dedicated contact-review flow.
        if (phoneMatch || emailMatch) throw identityConflict();

        const insertedContact = await client.query(
          'INSERT INTO key_contacts (name, phone, email, created_at, updated_at) VALUES ($1,$2,$3,now(),now()) RETURNING id',
          [contact.name, contact.phone, contact.email]
        );
        const contactId = insertedContact.rows[0].id;
        const insertedLead = await client.query(
          "INSERT INTO key_leads (lead_id, contact_id, provider, submission_id, request_type, received_at, source, channel, interest, status, raw_metadata, created_at, updated_at) VALUES (gen_random_uuid(), $1::uuid, $2, $3, $4, now(), $5, $6, $7, 'new', jsonb_build_object('requestHash', $8::text), now(), now()) RETURNING lead_id",
          [contactId, 'manual', requestId, requestType, source, channel, interest, payloadHash]
        );
        const leadId = insertedLead.rows[0].lead_id;
        await client.query(
          'INSERT INTO key_audit_events (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1::uuid, $2, $3, $4::uuid, \'{}\'::jsonb, $5::jsonb, $6, now())',
          [actorId, 'lead.created.manual', 'lead', leadId, JSON.stringify({ contactId, requestType, source, status: 'new' }), requestId]
        );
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
