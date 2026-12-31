const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const badInput = (message) => Object.assign(new Error(message), {
  code: 'KEY_CRM_VALIDATION_ERROR'
});
const forbidden = (message = 'deal_creation_forbidden') => Object.assign(new Error(message), {
  code: 'KEY_CRM_PERMISSION_DENIED',
  status: 403
});
const conflict = () => Object.assign(new Error('idempotency_key_reused_with_different_payload'), {
  code: 'KEY_CRM_IDEMPOTENCY_CONFLICT',
  status: 409
});

function requiredUuid(value, name) {
  if (typeof value !== 'string' || !UUID.test(value)) throw badInput('invalid_' + name);
  return value.toLowerCase();
}
function requiredText(value, name, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw badInput('invalid_' + name);
  }
  return value.trim();
}
function optionalText(value, name, max) {
  if (value == null) return null;
  if (typeof value !== 'string' || value.trim().length > max) throw badInput('invalid_' + name);
  return value.trim() || null;
}
function validDate(value) {
  const date = new Date(value);
  if (value == null || Number.isNaN(date.getTime())) throw badInput('invalid_booked_at');
  return date.toISOString();
}
function sameDate(value, expected) {
  const actual = value instanceof Date ? value : new Date(value);
  return !Number.isNaN(actual.getTime()) && actual.toISOString() === expected;
}

/**
 * Canonical CRM booking command.
 *
 * actorId MUST be copied from the trusted server-side principal, never request JSON.
 * contactId is deliberately not accepted: it is resolved from the locked canonical lead.
 * A domain permission callback is mandatory and receives only DB-loaded identities.
 * No HTTP route is mounted by this module.
 */
export function createDealRepository(pool, { authorizeCreateDeal } = {}) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new TypeError('transaction_capable_pool_required');
  }
  if (typeof authorizeCreateDeal !== 'function') {
    throw new TypeError('explicit_deal_creation_policy_required');
  }

  return Object.freeze({
    async createDeal(command = {}) {
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const leadId = requiredUuid(command.leadId, 'lead_id');
      const bookingAgentId = requiredUuid(command.bookingAgentId, 'booking_agent_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const bookedAt = validDate(command.bookedAt);
      const propertyId = requiredUuid(command.propertyId, 'property_id');
      const projectRef = optionalText(command.projectRef, 'project_ref', 200);
      const propertyRef = optionalText(command.propertyRef, 'property_ref', 200);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Serialize identical command keys before reading prior state. Concurrent
        // retries then return the same canonical deal rather than creating duplicates.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          ['crm-deal-command:' + actorId + ':' + idempotencyKey]
        );

        const actorResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
          [actorId]
        );
        const actor = actorResult.rows[0];
        if (!actor || actor.active !== true) throw forbidden('deal_actor_not_active');

        const propertyResult = await client.query(
          'SELECT id, project_id FROM key_properties WHERE id=$1 FOR SHARE',
          [propertyId]
        );
        const property = propertyResult.rows[0];
        if (!property) throw badInput('property_not_found');

        const priorResult = await client.query(
          `SELECT d.id, d.lead_id, d.contact_id, d.booking_agent_id, d.booked_at,
                  d.project_id, d.property_id, d.project_ref, d.property_ref,
                  (SELECT count(*)::int
                   FROM key_audit_event_runtime_projection a
                   WHERE a.actor_id=d.created_by
                     AND a.request_id=d.idempotency_key
                     AND a.event_type='deal.booked'
                     AND a.entity_type='deal'
                     AND a.entity_id=d.id) AS audit_count
           FROM key_deals d
           WHERE d.created_by=$1 AND d.idempotency_key=$2`,
          [actorId, idempotencyKey]
        );
        if (priorResult.rowCount) {
          const prior = priorResult.rows[0];
          const samePayload =
            prior.lead_id === leadId &&
            prior.project_id === property.project_id &&
            prior.property_id === propertyId &&
            prior.booking_agent_id === bookingAgentId &&
            sameDate(prior.booked_at, bookedAt) &&
            (prior.project_ref ?? null) === projectRef &&
            (prior.property_ref ?? null) === propertyRef;
          if (!samePayload) throw conflict();
          if (prior.audit_count !== 1) throw new Error('deal_idempotent_command_audit_incomplete');
          await client.query('COMMIT');
          return Object.freeze({
            duplicate: true,
            dealId: prior.id,
            leadId: prior.lead_id,
            contactId: prior.contact_id,
            bookingAgentId: prior.booking_agent_id,
            bookedAt: new Date(prior.booked_at).toISOString(),
            projectId: prior.project_id,
            propertyId: prior.property_id
          });
        }

        // Lock the lead row so ownership/contact cannot change while the booking
        // is being validated and inserted.
        const leadResult = await client.query(
          `SELECT lead_id, contact_id, responsible_user_id
           FROM key_leads
           WHERE lead_id=$1
           FOR UPDATE`,
          [leadId]
        );
        const lead = leadResult.rows[0];
        if (!lead) throw badInput('lead_not_found');

        const bookingAgentResult = await client.query(
          'SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE',
          [bookingAgentId]
        );
        const bookingAgent = bookingAgentResult.rows[0];
        if (!bookingAgent || bookingAgent.active !== true || bookingAgent.role !== 'agent') {
          throw badInput('booking_agent_not_active');
        }

        let allowed = false;
        try {
          allowed = (await authorizeCreateDeal(Object.freeze({
            actor: Object.freeze({ id: actor.id, role: actor.role }),
            lead: Object.freeze({
              id: lead.lead_id,
              contactId: lead.contact_id,
              responsibleUserId: lead.responsible_user_id
            }),
            bookingAgent: Object.freeze({ id: bookingAgent.id, role: bookingAgent.role })
          }))) === true;
        } catch {
          allowed = false;
        }
        if (!allowed) throw forbidden();

        const inserted = await client.query(
          `INSERT INTO key_deals
             (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref,
              project_id, property_id, created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING id, lead_id, contact_id, booking_agent_id, booked_at, project_id, property_id`,
          [lead.lead_id, lead.contact_id, bookingAgent.id, bookedAt,
            projectRef, propertyRef, property.project_id, property.id, actor.id, idempotencyKey]
        );
        const deal = inserted.rows[0];
        await client.query('COMMIT');
        return Object.freeze({
          duplicate: false,
          dealId: deal.id,
          leadId: deal.lead_id,
          contactId: deal.contact_id,
          bookingAgentId: deal.booking_agent_id,
          bookedAt: new Date(deal.booked_at).toISOString(),
          projectId: deal.project_id,
          propertyId: deal.property_id
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  });
}
