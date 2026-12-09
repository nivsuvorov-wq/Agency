/**
 * Conservative query-level scope for the first CRM authorization slice.
 * Agents read only their assigned leads. Managers have the owner-approved read scope across all agency leads,
 * including unassigned leads. No admin/operations scope is inferred from role names.
 * The authenticated CRM HTTP handler uses these methods; contact fields are joined only after the lead scope predicate is defined.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });

function validCursor(cursor, idKey) {
  if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return false;
  if (!UUID.test(cursor[idKey] || '')) return false;
  const time = cursor.receivedAt;
  return typeof time === 'string' && Number.isFinite(Date.parse(time));
}

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'agent' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

function validateManagerPrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'manager' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

export function createLeadScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');

  return Object.freeze({
    async listAssignedLeads(principal, { limit = 50, before = null } = {}) {
      validatePrincipal(principal);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      if (before !== null && !validCursor(before, 'leadId')) throw denied();
      const values = [principal.userId, limit];
      let cursorClause = '';
      if (before !== null) {
        values.push(new Date(before.receivedAt).toISOString(), before.leadId);
        cursorClause = 'AND (l.received_at, l.lead_id) < ($3::timestamptz, $4::uuid)';
      }
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         WHERE l.responsible_user_id = $1::uuid ${cursorClause}
         ORDER BY l.received_at DESC, l.lead_id DESC
         LIMIT $2`,
        values
      );
      return result.rows;
    },

    async getAssignedLead(principal, leadId) {
      validatePrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         WHERE l.lead_id = $1::uuid AND l.responsible_user_id = $2::uuid
         LIMIT 1`,
        [leadId, principal.userId]
      );
      return result.rows[0] ?? null;
    },

    async listAllLeadsForManager(principal, { limit = 50, before = null } = {}) {
      validateManagerPrincipal(principal);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      if (before !== null && !validCursor(before, 'leadId')) throw denied();
      const values = [limit];
      let cursorClause = 'WHERE TRUE';
      if (before !== null) {
        values.push(new Date(before.receivedAt).toISOString(), before.leadId);
        cursorClause += ' AND (l.received_at, l.lead_id) < ($2::timestamptz, $3::uuid)';
      }
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         ${cursorClause}
         ORDER BY l.received_at DESC, l.lead_id DESC
         LIMIT $1`,
        values
      );
      return result.rows;
    },

    async getLeadForManager(principal, leadId) {
      validateManagerPrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const result = await pool.query(
        `SELECT l.lead_id, l.contact_id, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status,
                l.qualification_status, l.next_action, l.next_action_at,
                l.responsible_user_id, l.assignment_version,
                c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email
         FROM key_leads AS l
         JOIN key_contacts AS c ON c.id = l.contact_id
         WHERE l.lead_id = $1::uuid
         LIMIT 1`,
        [leadId]
      );
      return result.rows[0] ?? null;
    },
  });
}
