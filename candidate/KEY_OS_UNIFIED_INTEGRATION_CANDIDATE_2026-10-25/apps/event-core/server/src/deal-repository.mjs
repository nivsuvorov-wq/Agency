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
function optionalUuid(value, name) {
  if (value == null || value === '') return null;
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
 * Records a developer-confirmed booking in the agency CRM.
 *
 * KEY OS is not the inventory or reservation authority. This command records
 * the manager's report of an external developer confirmation; it never locks,
 * reserves, or changes the status/history of a property or project.
 *
 * actorId MUST be copied from the trusted server-side principal, never request JSON.
 * contactId is deliberately not accepted: it is resolved from the canonical lead.
 * A domain permission callback is mandatory and receives only DB-loaded identities.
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
      const projectRef = optionalText(command.projectRef, 'project_ref', 200);
      const propertyRef = optionalText(command.propertyRef, 'property_ref', 200);
      const requestedProjectId = optionalUuid(command.projectId, 'project_id');
      const propertyId = optionalUuid(command.propertyId, 'property_id');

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

        const priorResult = await client.query(
          `SELECT d.id, d.lead_id, d.contact_id, d.booking_agent_id, d.booked_at,
                  d.project_ref, d.property_ref, d.project_id, d.property_id,
                  (SELECT count(*)::int
                   FROM key_audit_events a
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
            prior.booking_agent_id === bookingAgentId &&
            sameDate(prior.booked_at, bookedAt) &&
            ((propertyId || requestedProjectId) || (prior.project_ref ?? null) === projectRef) &&
            (propertyId || (prior.property_ref ?? null) === propertyRef) &&
            (!requestedProjectId || (prior.project_id ?? null) === requestedProjectId) &&
            (prior.property_id ?? null) === propertyId;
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
            projectId: prior.project_id ?? null,
            propertyId: prior.property_id ?? null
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

        let projectId = requestedProjectId;
        let resolvedProjectRef = projectRef;
        let resolvedPropertyRef = propertyRef;
        if (propertyId) {
          // Resolve canonical identity only. Inventory availability belongs to
          // the developer and is informational in KEY OS; do not lock or gate
          // this record on a cached status value.
          const inventory = await client.query(
            `SELECT p.id,p.project_id,p.unit_number,p.building,p.section,
                    pr.name AS project_name
             FROM key_properties p JOIN key_projects pr ON pr.id=p.project_id
             WHERE p.id=$1::uuid`,
            [propertyId]
          );
          const property = inventory.rows[0];
          if (!property) throw badInput('property_not_found');
          if (projectId && projectId !== property.project_id) throw badInput('property_project_mismatch');
          projectId = property.project_id;
          resolvedProjectRef = property.project_name;
          resolvedPropertyRef = [property.building,property.section,property.unit_number].filter(Boolean).join(' / ');
        } else if (projectId) {
          const project = await client.query('SELECT id,name FROM key_projects WHERE id=$1::uuid',[projectId]);
          if (!project.rowCount) throw badInput('project_not_found');
          resolvedProjectRef = project.rows[0].name;
        }

        const inserted = await client.query(
          `INSERT INTO key_deals
             (lead_id, contact_id, booking_agent_id, booked_at, project_ref, property_ref, project_id, property_id,
              created_by, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7::uuid,$8::uuid,$9,$10)
           RETURNING id, lead_id, contact_id, booking_agent_id, booked_at`,
          [lead.lead_id, lead.contact_id, bookingAgent.id, bookedAt,
            resolvedProjectRef, resolvedPropertyRef, projectId, propertyId, actor.id, idempotencyKey]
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
          projectId,
          propertyId
        });
      } catch (error) {
        let discardClientError = null;
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          // A connection with an unknown transaction state must never return to the pool.
          discardClientError = rollbackError;
        }
        throw error;
      } finally {
        client.release(discardClientError);
      }
    }
  });
}
