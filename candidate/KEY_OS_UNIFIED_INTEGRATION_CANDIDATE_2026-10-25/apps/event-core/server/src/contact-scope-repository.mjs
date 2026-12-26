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
    async getContactForAssignedLead(principal, contactId) {
      validatePrincipal(principal);
      if (!UUID.test(contactId || '')) throw denied();
      const result = await pool.query(
        `SELECT $1::uuid AS id, c.name,
                COALESCE(phone_points.display_values[1], '') AS phone,
                COALESCE(email_points.display_values[1], '') AS email,
                c.created_at, c.updated_at
         FROM key_contact_identity_roots AS roots
         JOIN key_contacts AS c ON c.id = roots.root_id
         LEFT JOIN key_contact_identity_point_values AS phone_points
           ON phone_points.contact_id = roots.root_id AND phone_points.kind='phone'
         LEFT JOIN key_contact_identity_point_values AS email_points
           ON email_points.contact_id = roots.root_id AND email_points.kind='email'
         WHERE roots.id = $1::uuid
           AND EXISTS (
             SELECT 1
             FROM key_leads AS l
             WHERE l.contact_id = roots.id
               AND l.responsible_user_id = $2::uuid
           )
         LIMIT 1`,
        [contactId, principal.userId]
      );
      return result.rows[0] ?? null;
    }
  });
}
