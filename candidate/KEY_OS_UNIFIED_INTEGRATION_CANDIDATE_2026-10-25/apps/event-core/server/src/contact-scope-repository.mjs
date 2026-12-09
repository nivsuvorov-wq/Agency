/**
 * Conservative contact scope for the first CRM authorization slice.
 * An agent can read a contact only when at least one lead for that contact is
 * explicitly assigned to that agent. No contact listing/search is exposed here.
 * Fields are deliberately minimized; attribution/raw metadata is not returned.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'agent' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

export function createContactScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async searchContactsForLeadCreation(principal, { query, limit = 20 } = {}) {
      if (!principal || principal.active !== true || principal.role !== 'manager' ||
          principal.authMethod !== 'server-session' || !UUID.test(principal.userId || '') ||
          !/^[a-f0-9]{64}$/.test(principal.sessionIdHash || '')) throw denied();
      if (typeof query !== 'string' || query.trim().length < 2 || query.trim().length > 120 ||
          !Number.isInteger(limit) || limit < 1 || limit > 50) throw denied();
      const term = '%' + query.trim().replace(/[\\\\%_]/g, '\\\\$&') + '%';
      const result = await pool.query(
        `SELECT c.id, c.name, c.phone, c.email
         FROM key_contacts AS c
         WHERE EXISTS (SELECT 1 FROM key_leads AS l WHERE l.contact_id = c.id)
           AND (c.name ILIKE $2 ESCAPE '\\\\' OR c.phone ILIKE $2 ESCAPE '\\\\' OR c.email ILIKE $2 ESCAPE '\\\\')
           AND EXISTS (
             SELECT 1 FROM key_users AS manager
             WHERE manager.id = $1::uuid AND manager.role = 'manager' AND manager.active = true
           )
         ORDER BY lower(c.name), c.id
         LIMIT $3`,
        [principal.userId, term, limit]
      );
      return result.rows;
    },

    async getContactForAssignedLead(principal, contactId) {
      validatePrincipal(principal);
      if (!UUID.test(contactId || '')) throw denied();
      const result = await pool.query(
        `SELECT c.id, c.name, c.phone, c.email, c.created_at, c.updated_at
         FROM key_contacts AS c
         WHERE c.id = $1::uuid
           AND EXISTS (
             SELECT 1
             FROM key_leads AS l
             WHERE l.contact_id = c.id
               AND l.responsible_user_id = $2::uuid
           )
         LIMIT 1`,
        [contactId, principal.userId]
      );
      return result.rows[0] ?? null;
    }
  });
}
