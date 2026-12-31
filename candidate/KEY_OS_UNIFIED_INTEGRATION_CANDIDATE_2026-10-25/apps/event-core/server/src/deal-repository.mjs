const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const badInput = (message) => Object.assign(new Error(message), { code: 'KEY_CRM_DEAL_VALIDATION_ERROR', status: 422 });
const forbidden = (message = 'deal_creation_forbidden') => Object.assign(new Error(message), { code: 'KEY_CRM_PERMISSION_DENIED', status: 403 });
const conflict = (message) => Object.assign(new Error(message), { code: 'KEY_CRM_DEAL_CONFLICT', status: 409 });
const idempotencyConflict = () => Object.assign(new Error('idempotency_key_reused_with_different_payload'), { code: 'KEY_CRM_IDEMPOTENCY_CONFLICT', status: 409 });
function requiredUuid(value, name) { if (typeof value !== 'string' || !UUID.test(value)) throw badInput('invalid_' + name); return value.toLowerCase(); }
function requiredText(value, name, max) { if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw badInput('invalid_' + name); return value.trim(); }
function validDate(value) { const date = new Date(value); if (value == null || Number.isNaN(date.getTime())) throw badInput('invalid_booked_at'); return date.toISOString(); }
function sameDate(value, expected) { const actual = value instanceof Date ? value : new Date(value); return !Number.isNaN(actual.getTime()) && actual.toISOString() === expected; }

/**
 * Canonical CRM deal command. The property link is canonical, but availability
 * remains an externally sourced observation: creating a deal never reserves
 * inventory or mutates key_properties.external_availability.
 */
export function createDealRepository(pool, { authorizeCreateDeal } = {}) {
  if (!pool || typeof pool.connect !== 'function') throw new TypeError('transaction_capable_pool_required');
  if (typeof authorizeCreateDeal !== 'function') throw new TypeError('explicit_deal_creation_policy_required');
  return Object.freeze({
    async createDeal(command = {}) {
      const actorId = requiredUuid(command.actorId, 'actor_id');
      const leadId = requiredUuid(command.leadId, 'lead_id');
      const bookingAgentId = requiredUuid(command.bookingAgentId, 'booking_agent_id');
      const propertyId = requiredUuid(command.propertyId, 'property_id');
      const idempotencyKey = requiredText(command.idempotencyKey, 'idempotency_key', 200);
      const requestedBookedAt = command.bookedAt == null ? null : validDate(command.bookedAt);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['crm-deal-command:' + actorId + ':' + idempotencyKey]);
        const actorResult = await client.query('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE', [actorId]);
        const actor = actorResult.rows[0];
        if (!actor || actor.active !== true || actor.role !== 'manager') throw forbidden('deal_actor_not_authorized');
        const leadResult = await client.query(`SELECT lead_id, contact_id, responsible_user_id FROM key_leads WHERE lead_id=$1 FOR UPDATE`, [leadId]);
        const lead = leadResult.rows[0];
        if (!lead) throw badInput('lead_not_found');
        if (lead.responsible_user_id !== bookingAgentId) throw conflict('deal_booking_agent_must_be_current_lead_owner');
        const bookingAgentResult = await client.query('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE', [bookingAgentId]);
        const bookingAgent = bookingAgentResult.rows[0];
        if (!bookingAgent || bookingAgent.active !== true || bookingAgent.role !== 'agent') throw conflict('booking_agent_not_active');
        let allowed = false;
        try {
          allowed = (await authorizeCreateDeal(Object.freeze({
            actor: Object.freeze({ id: actor.id, role: actor.role }),
            lead: Object.freeze({ id: lead.lead_id, contactId: lead.contact_id, responsibleUserId: lead.responsible_user_id }),
            bookingAgent: Object.freeze({ id: bookingAgent.id, role: bookingAgent.role })
          }))) === true;
        } catch { allowed = false; }
        if (!allowed) throw forbidden();
        const priorResult = await client.query(
          `SELECT d.id, d.lead_id, d.contact_id, d.booking_agent_id, d.booked_at, d.project_ref, d.property_ref, d.property_id,
                  (SELECT count(*)::int FROM key_audit_event_runtime_projection a
                   WHERE a.actor_id=d.created_by AND a.request_id=d.idempotency_key
                     AND a.event_type='deal.booked' AND a.entity_type='deal' AND a.entity_id=d.id) AS audit_count
           FROM key_deals d WHERE d.created_by=$1 AND d.idempotency_key=$2`,
          [actorId, idempotencyKey]);
        if (priorResult.rowCount) {
          const prior = priorResult.rows[0];
          const samePayload = prior.lead_id === leadId && prior.booking_agent_id === bookingAgentId &&
            prior.property_id === propertyId && (requestedBookedAt === null || sameDate(prior.booked_at, requestedBookedAt));
          if (!samePayload) throw idempotencyConflict();
          if (prior.audit_count !== 1) throw new Error('deal_idempotent_command_audit_incomplete');
          await client.query('COMMIT');
          return Object.freeze({
            duplicate: true, dealId: prior.id, leadId: prior.lead_id, contactId: prior.contact_id,
            bookingAgentId: prior.booking_agent_id, propertyId: prior.property_id,
            projectRef: prior.project_ref, propertyRef: prior.property_ref, bookedAt: new Date(prior.booked_at).toISOString()
          });
        }
        const propertyResult = await client.query(
          `SELECT p.id, p.project_id, p.unit_number, p.building, p.section, p.external_availability, p.availability_checked_at,
                  pr.name AS project_name, pr.status AS project_status, d.status AS developer_status
           FROM key_properties p JOIN key_projects pr ON pr.id=p.project_id JOIN key_developers d ON d.id=pr.developer_id
           WHERE p.id=$1::uuid FOR SHARE OF p, pr, d`, [propertyId]);
        const property = propertyResult.rows[0];
        if (!property || property.external_availability !== 'available' || !property.availability_checked_at ||
            !['active', 'completed'].includes(property.project_status) || property.developer_status !== 'active') {
          throw conflict('property_not_currently_available');
        }
        const bookedAt = requestedBookedAt || new Date().toISOString();
        const propertyRef = [property.building, property.section, property.unit_number]
          .filter(value => typeof value === 'string' && value.trim()).join(' / ') || property.unit_number;
        const inserted = await client.query(
          `INSERT INTO key_deals
             (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref, property_id, created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING id, lead_id, contact_id, booking_agent_id, booked_at, property_id`,
          [lead.lead_id, lead.contact_id, bookingAgent.id, bookedAt, property.project_name, propertyRef, property.id, actor.id, idempotencyKey]);
        const deal = inserted.rows[0];
        await client.query('COMMIT');
        return Object.freeze({
          duplicate: false, dealId: deal.id, leadId: deal.lead_id, contactId: deal.contact_id,
          bookingAgentId: deal.booking_agent_id, propertyId: deal.property_id,
          projectRef: property.project_name, propertyRef, bookedAt: new Date(deal.booked_at).toISOString(),
          availabilitySource: property.external_availability,
          availabilityCheckedAt: new Date(property.availability_checked_at).toISOString()
        });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      } finally { client.release(); }
    }
  });
}
