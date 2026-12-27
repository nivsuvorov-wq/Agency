/**
 * Conservative query-level scope for the first CRM authorization slice.
 * Agents read only their assigned leads. Managers have the owner-approved read scope across all agency leads,
 * including unassigned leads. No admin/operations scope is inferred from role names.
 * The authenticated CRM HTTP handler uses these methods; contact fields are joined only after the lead scope predicate is defined.
 */
export const LEAD_QUERY_LIMITS = Object.freeze({maxLimit:100,maxOffset:10000});
export const LEAD_QUERY_CAPABILITIES = Object.freeze({
  filters: Object.freeze(['status','source','property','interest','contact_name','responsible_user_id']),
  sorts: Object.freeze(['received','contact_name','status','source','owner','next_action_at']),
  groupBy: Object.freeze(['none','status','source','owner']),
  operators: Object.freeze(['eq','contains','empty','not_empty']),
  filterModes: Object.freeze(['flat']),
  extensions: Object.freeze({
    customFields: Object.freeze({columns:true,filters:true}),
    relatedFields: Object.freeze({columns:false,filters:false,sorts:false,groupBy:false})
  }),
  limits: LEAD_QUERY_LIMITS
});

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
        `SELECT l.lead_id, l.contact_id, l.request_type, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status, l.lifecycle_version,
                l.qualification_status, l.disqualification_reason, l.next_action, l.next_action_at,
                l.responsible_user_id,
                c.name AS contact_name,
                COALESCE(phone_points.display_values[1], '') AS contact_phone,
                COALESCE(email_points.display_values[1], '') AS contact_email
         FROM key_leads AS l
         JOIN key_contact_identity_roots AS roots ON roots.id = l.contact_id
         JOIN key_contacts AS c ON c.id = roots.root_id
         LEFT JOIN key_contact_identity_point_values AS phone_points
           ON phone_points.contact_id = roots.root_id AND phone_points.kind='phone'
         LEFT JOIN key_contact_identity_point_values AS email_points
           ON email_points.contact_id = roots.root_id AND email_points.kind='email'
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
        `SELECT l.lead_id, l.contact_id, l.request_type, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status, l.lifecycle_version,
                l.qualification_status, l.disqualification_reason, l.next_action, l.next_action_at,
                l.responsible_user_id,
                c.name AS contact_name,
                COALESCE(phone_points.display_values[1], '') AS contact_phone,
                COALESCE(email_points.display_values[1], '') AS contact_email
         FROM key_leads AS l
         JOIN key_contact_identity_roots AS roots ON roots.id = l.contact_id
         JOIN key_contacts AS c ON c.id = roots.root_id
         LEFT JOIN key_contact_identity_point_values AS phone_points
           ON phone_points.contact_id = roots.root_id AND phone_points.kind='phone'
         LEFT JOIN key_contact_identity_point_values AS email_points
           ON email_points.contact_id = roots.root_id AND email_points.kind='email'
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
        `SELECT l.lead_id, l.request_type, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status, l.lifecycle_version,
                l.qualification_status, l.disqualification_reason, l.next_action, l.next_action_at,
                l.responsible_user_id
         FROM key_leads AS l
         ${cursorClause}
         ORDER BY l.received_at DESC, l.lead_id DESC
         LIMIT $1`,
        values
      );
      return result.rows;
    },

    async getManagerWorkloadSummary(principal) {
      validateManagerPrincipal(principal);
      const result = await pool.query(
        `WITH manager AS (
           SELECT id FROM key_users
            WHERE id=$1::uuid AND role='manager' AND active=true
         ),
         active_agents AS (
           SELECT agent.id, agent.display_name, agent.email
             FROM key_users AS agent
             JOIN manager ON true
            WHERE agent.role='agent' AND agent.active=true
         ),
         task_counts AS (
           SELECT t.assigned_to,
                  COUNT(*)::int AS open_tasks,
                  COUNT(*) FILTER (WHERE t.due_at < transaction_timestamp())::int AS overdue_tasks,
                  COUNT(*) FILTER (
                    WHERE t.due_at >= date_trunc('day', transaction_timestamp())
                      AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day'
                  )::int AS due_today_tasks
             FROM key_tasks AS t
             JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
            WHERE t.status='open'
            GROUP BY t.assigned_to
         ),
         agent_counts AS (
           SELECT a.id, a.display_name, a.email,
                  COUNT(l.lead_id)::int AS total,
                  COUNT(l.lead_id) FILTER (WHERE l.status <> 'closed')::int AS active,
                  COUNT(l.lead_id) FILTER (WHERE l.qualification_status='qualified')::int AS qualified,
                  COUNT(l.lead_id) FILTER (WHERE l.status='closed')::int AS closed,
                  COALESCE(tc.open_tasks, 0)::int AS open_tasks,
                  COALESCE(tc.overdue_tasks, 0)::int AS overdue_tasks,
                  COALESCE(tc.due_today_tasks, 0)::int AS due_today_tasks
             FROM active_agents AS a
             LEFT JOIN key_leads AS l ON l.responsible_user_id=a.id
             LEFT JOIN task_counts AS tc ON tc.assigned_to=a.id
            GROUP BY a.id, a.display_name, a.email,
                     tc.open_tasks, tc.overdue_tasks, tc.due_today_tasks
         )
         SELECT
           (SELECT COUNT(*)::int FROM key_leads) AS "totalLeads",
           (SELECT COUNT(*) FILTER (WHERE responsible_user_id IS NULL)::int FROM key_leads) AS "unassignedLeads",
           (SELECT COUNT(*) FILTER (
              WHERE l.responsible_user_id IS NOT NULL
                AND NOT EXISTS (SELECT 1 FROM active_agents AS a WHERE a.id=l.responsible_user_id)
            )::int FROM key_leads AS l) AS "inactiveOwnerLeads",
           COALESCE((
             SELECT SUM(tc.open_tasks)::int
               FROM task_counts AS tc
              WHERE NOT EXISTS (SELECT 1 FROM active_agents AS a WHERE a.id=tc.assigned_to)
           ), 0)::int AS "openTasksForInactiveOwners",
           COALESCE((
             SELECT jsonb_agg(jsonb_build_object(
               'id', id, 'displayName', display_name, 'email', email,
               'total', total, 'active', active, 'qualified', qualified, 'closed', closed,
               'openTasks', open_tasks, 'overdueTasks', overdue_tasks, 'dueTodayTasks', due_today_tasks
             ) ORDER BY lower(display_name), lower(email), id)
             FROM agent_counts
           ), '[]'::jsonb) AS agents
         FROM manager`,
        [principal.userId]
      );
      if (!result.rows[0]) throw denied();
      const summary = result.rows[0];
      return {
        totalLeads: Number(summary.totalLeads),
        unassignedLeads: Number(summary.unassignedLeads),
        inactiveOwnerLeads: Number(summary.inactiveOwnerLeads),
        openTasksForInactiveOwners: Number(summary.openTasksForInactiveOwners),
        agents: Array.isArray(summary.agents) ? summary.agents.map(agent => ({
          ...agent,
          total: Number(agent.total),
          active: Number(agent.active),
          qualified: Number(agent.qualified),
          closed: Number(agent.closed),
          openTasks: Number(agent.openTasks),
          overdueTasks: Number(agent.overdueTasks),
          dueTodayTasks: Number(agent.dueTodayTasks)
        })) : []
      };
    },

    async getLeadForManager(principal, leadId) {
      validateManagerPrincipal(principal);
      if (!UUID.test(leadId || '')) throw denied();
      const result = await pool.query(
        `SELECT l.lead_id, l.request_type, l.received_at, l.source, l.channel,
                l.property, l.interest_type, l.interest, l.status, l.lifecycle_version,
                l.qualification_status, l.disqualification_reason, l.next_action, l.next_action_at,
                l.responsible_user_id
         FROM key_leads AS l
         WHERE l.lead_id = $1::uuid
         LIMIT 1`,
        [leadId]
      );
      return result.rows[0] ?? null;
    },
  });
}
