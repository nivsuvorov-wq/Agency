/**
 * Read-only relationship projection for a lead record.
 * Every query repeats the lead visibility predicate in SQL to avoid relying
 * on a prior application-level authorization read.
 *
 * The projection reuses canonical foreign keys:
 * lead.contact_id, tasks/interactions.lead_id and deals.lead_id.
 * It does not create a second relationship store.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true ||
      !['agent', 'manager'].includes(principal.role) ||
      !UUID.test(principal.userId || '')) throw denied();
}

export function createLeadRelationsScopeRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');

  return Object.freeze({
    async getLeadRelations(principal, leadId) {
      validatePrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();

      const values = principal.role === 'agent' ? [leadId, principal.userId] : [leadId];
      const contactValues = [leadId, principal.userId, principal.role];
      const leadScope = principal.role === 'agent'
        ? 'AND l.responsible_user_id = $2::uuid'
        : '';
      const contactQuery = pool.query(
        `SELECT c.id,
                CASE WHEN $3='agent' THEN c.name ELSE NULL END AS name,
                CASE WHEN $3='agent' THEN COALESCE(phone_points.display_values[1],'') ELSE NULL END AS phone,
                CASE WHEN $3='agent' THEN COALESCE(email_points.display_values[1],'') ELSE NULL END AS email,
                c.created_at, c.updated_at
         FROM key_leads AS l
         JOIN key_contact_identity_roots roots ON roots.id=l.contact_id
         JOIN key_contacts AS c ON c.id=roots.root_id
         LEFT JOIN key_contact_identity_point_values phone_points
           ON phone_points.contact_id=roots.root_id AND phone_points.kind='phone'
         LEFT JOIN key_contact_identity_point_values email_points
           ON email_points.contact_id=roots.root_id AND email_points.kind='email'
         WHERE l.lead_id = $1::uuid ${leadScope}
         LIMIT 1`,
        contactValues
      );
      const interactionQuery = pool.query(
        `SELECT i.id, i.channel, i.direction, i.outcome, i.notes,
                i.occurred_at, i.actor_id, u.display_name AS actor_name
         FROM key_leads AS l
         JOIN key_interactions AS i ON i.lead_id = l.lead_id
         LEFT JOIN key_users AS u ON u.id = i.actor_id
         WHERE l.lead_id = $1::uuid ${leadScope}
         ORDER BY i.occurred_at DESC, i.id DESC
         LIMIT 100`,
        values
      );
      // Task summaries are agent-only. Preserve D-07 independently of lead
      // ownership: the authenticated agent may see a task they execute OR any
      // task attached to a lead they currently own. Never project free text.
      const taskQuery = principal.role === 'agent'
        ? pool.query(
          `SELECT t.id, 'follow_up'::text AS task_type, t.due_at, t.priority, t.status,
                  t.assigned_to, assignee.display_name AS assignee_name,
                  t.created_at, t.updated_at
           FROM key_leads AS l
           JOIN key_tasks AS t ON t.lead_id = l.lead_id
           LEFT JOIN key_users AS assignee ON assignee.id = t.assigned_to
           WHERE l.lead_id = $1::uuid
             AND (t.assigned_to = $2::uuid OR l.responsible_user_id = $2::uuid)
           ORDER BY t.due_at ASC, t.id ASC
           LIMIT 100`,
          values
        )
        : Promise.resolve({ rows: [] });
      const dealQuery = pool.query(
        `SELECT d.id, d.booked_at, d.project_ref, d.property_ref,
                d.booking_agent_id, u.display_name AS booking_agent_name,
                d.created_at
         FROM key_leads AS l
         JOIN key_deals AS d ON d.lead_id = l.lead_id
         JOIN key_users AS u ON u.id = d.booking_agent_id
         WHERE l.lead_id = $1::uuid ${leadScope}
         ORDER BY d.booked_at DESC, d.id DESC
         LIMIT 100`,
        values
      );

      const [contact, interactions, tasks, deals] = await Promise.all([
        contactQuery, interactionQuery, taskQuery, dealQuery
      ]);
      if (!contact.rows[0]) return null;
      return Object.freeze({
        contact: contact.rows[0],
        interactions: interactions.rows,
        tasks: tasks.rows,
        deals: deals.rows
      });
    }
  });
}
