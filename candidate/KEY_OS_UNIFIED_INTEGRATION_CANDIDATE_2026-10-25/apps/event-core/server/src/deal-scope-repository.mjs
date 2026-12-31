/**
 * Read-only deal scope. Current lead owners can see their current pipeline;
 * the immutable booking agent can see only the historical booking record.
 * Former booking access never grants access to the lead/contact repositories.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });
function validatePrincipal(principal) {
  if (!principal || principal.active !== true || !['agent', 'manager'].includes(principal.role) || !UUID.test(principal.userId || '')) throw denied();
}
function limitValue(value) {
  const limit = value == null ? 50 : value;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
  return limit;
}
const PROJECTION = `SELECT d.id, d.lead_id, d.booked_at, d.project_id, pr.name AS project_name,
       d.property_id, p.unit_number AS property_unit_number, p.building AS property_building,
       p.section AS property_section, d.booking_agent_id, u.display_name AS booking_agent_name, d.created_at
FROM key_deals AS d
JOIN key_leads AS l ON l.lead_id = d.lead_id
JOIN key_users AS u ON u.id = d.booking_agent_id
LEFT JOIN key_projects AS pr ON pr.id = d.project_id
LEFT JOIN key_properties AS p ON p.id = d.property_id`;
export function createDealScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listDeals(principal, options = {}) {
      validatePrincipal(principal);
      const limit = limitValue(options.limit);
      const values = principal.role === 'manager' ? [limit] : [principal.userId, limit];
      const scope = principal.role === 'manager' ? '' : 'WHERE (l.responsible_user_id = $1::uuid OR d.booking_agent_id = $1::uuid)';
      const limitParam = principal.role === 'manager' ? '$1' : '$2';
      const result = await pool.query(`${PROJECTION} ${scope} ORDER BY d.booked_at DESC, d.id DESC LIMIT ${limitParam}`, values);
      return result.rows;
    },
    async listDealsForLead(principal, leadId) {
      validatePrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const values = principal.role === 'agent' ? [leadId, principal.userId] : [leadId];
      const scope = principal.role === 'agent' ? 'AND l.responsible_user_id = $2::uuid' : '';
      const result = await pool.query(`${PROJECTION} WHERE d.lead_id = $1::uuid ${scope} ORDER BY d.booked_at DESC, d.id DESC LIMIT 100`, values);
      return result.rows;
    },
    async getDealById(principal, dealId) {
      validatePrincipal(principal);
      if (!UUID.test(dealId || '')) throw denied();
      const values = principal.role === 'manager' ? [dealId] : [dealId, principal.userId];
      const scope = principal.role === 'manager' ? '' : 'AND (l.responsible_user_id = $2::uuid OR d.booking_agent_id = $2::uuid)';
      const result = await pool.query(`${PROJECTION} WHERE d.id = $1::uuid ${scope} LIMIT 1`, values);
      return result.rows[0] || null;
    }
  });
}
