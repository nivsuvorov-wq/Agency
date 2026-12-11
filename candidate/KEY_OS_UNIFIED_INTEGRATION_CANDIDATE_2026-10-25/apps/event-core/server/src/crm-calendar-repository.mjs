const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const denied = () => Object.assign(new Error('forbidden'), { status: 403 });
const invalid = code => Object.assign(new Error(code || 'invalid_calendar_query'), { status: 400 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true ||
      !['agent', 'manager'].includes(principal.role) ||
      !UUID.test(principal.userId || '')) throw denied();
}
function validateRange(from, to) {
  if (typeof from !== 'string' || typeof to !== 'string' || !DATE.test(from) || !DATE.test(to)) throw invalid();
  const start = Date.parse(from + 'T00:00:00.000Z');
  const end = Date.parse(to + 'T00:00:00.000Z');
  if (!Number.isFinite(start) || !Number.isFinite(end) ||
      new Date(start).toISOString().slice(0, 10) !== from ||
      new Date(end).toISOString().slice(0, 10) !== to ||
      end < start || (end - start) / 86400000 > 41) throw invalid('invalid_calendar_range');
}

export function createCrmCalendarRepository(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');
  return Object.freeze({
    async listCalendarTasks(principal, { from, to, assigneeId = null, limit = 100, after = null } = {}) {
      validatePrincipal(principal);
      validateRange(from, to);
      if (principal.role === 'agent' && assigneeId != null) throw denied();
      if (assigneeId != null && !UUID.test(assigneeId)) throw invalid();
      if (!Number.isInteger(limit) || limit < 1 || limit > 201) throw invalid('invalid_calendar_limit');
      if (after && (!Number.isFinite(Date.parse(after.startsAt)) || !['deal','interaction','task'].includes(after.eventType) || !UUID.test(after.id || ''))) throw invalid('invalid_calendar_cursor');
      const taskScope = principal.role === 'manager'
        ? "($4::uuid IS NULL OR (t.assigned_to = $4::uuid AND EXISTS (SELECT 1 FROM key_users selected_agent WHERE selected_agent.id = $4::uuid AND selected_agent.role = 'agent' AND selected_agent.active = true)))"
        : '(t.assigned_to = $3::uuid OR l.responsible_user_id = $3::uuid)';
      const interactionScope = principal.role === 'manager'
        ? "($4::uuid IS NULL OR (i.actor_id = $4::uuid AND EXISTS (SELECT 1 FROM key_users selected_agent WHERE selected_agent.id = $4::uuid AND selected_agent.role = 'agent' AND selected_agent.active = true)))"
        : 'l.responsible_user_id = $3::uuid';
      const dealScope = principal.role === 'manager'
        ? "($4::uuid IS NULL OR (d.booking_agent_id = $4::uuid AND EXISTS (SELECT 1 FROM key_users selected_agent WHERE selected_agent.id = $4::uuid AND selected_agent.role = 'agent' AND selected_agent.active = true)))"
        : 'l.responsible_user_id = $3::uuid';
      const values = [from, to, principal.userId, assigneeId, after?.startsAt || null, after?.eventType || null, after?.id || null, limit];
      const result = await pool.query(
        `SELECT *
         FROM (
           SELECT 'task'::text AS event_type, t.id, t.lead_id, t.title,
                  t.due_at AS starts_at, t.status, t.priority,
                  t.assigned_to AS agent_id, COALESCE(u.display_name, '') AS agent_name,
                  COALESCE(c.name, '') AS contact_name
           FROM key_tasks AS t
           JOIN key_leads AS l ON l.lead_id = t.lead_id
           LEFT JOIN key_users AS u ON u.id = t.assigned_to
           LEFT JOIN key_contacts AS c ON c.id = t.contact_id
           WHERE t.due_at IS NOT NULL
             AND t.due_at >= $1::date
             AND t.due_at < ($2::date + interval '1 day')
             AND ${taskScope}
           UNION ALL
           SELECT 'interaction'::text AS event_type, i.id, i.lead_id,
                  concat_ws(' · ', i.channel, i.direction, i.outcome) AS title,
                  i.occurred_at AS starts_at, i.outcome AS status,
                  NULL::text AS priority, i.actor_id AS agent_id,
                  COALESCE(u.display_name, '') AS agent_name,
                  COALESCE(c.name, '') AS contact_name
           FROM key_interactions AS i
           JOIN key_leads AS l ON l.lead_id = i.lead_id
           LEFT JOIN key_users AS u ON u.id = i.actor_id
           LEFT JOIN key_contacts AS c ON c.id = i.contact_id
           WHERE i.occurred_at IS NOT NULL
             AND i.occurred_at >= $1::date
             AND i.occurred_at < ($2::date + interval '1 day')
             AND ${interactionScope}
           UNION ALL
           SELECT 'deal'::text AS event_type, d.id, d.lead_id,
                  concat_ws(' · ', NULLIF(d.project_ref, ''), NULLIF(d.property_ref, '')) AS title,
                  d.booked_at AS starts_at, 'booking_confirmed'::text AS status,
                  NULL::text AS priority, d.booking_agent_id AS agent_id,
                  COALESCE(u.display_name, '') AS agent_name,
                  COALESCE(c.name, '') AS contact_name
           FROM key_deals AS d
           JOIN key_leads AS l ON l.lead_id = d.lead_id
           LEFT JOIN key_users AS u ON u.id = d.booking_agent_id
           LEFT JOIN key_contacts AS c ON c.id = l.contact_id
           WHERE d.booked_at IS NOT NULL
             AND d.booked_at >= $1::date
             AND d.booked_at < ($2::date + interval '1 day')
             AND ${dealScope}
         ) AS crm_events
         WHERE $5::timestamptz IS NULL OR (date_trunc('milliseconds', starts_at), event_type, id) > ($5::timestamptz, $6::text, $7::uuid)
         ORDER BY date_trunc('milliseconds', starts_at) ASC, event_type ASC, id ASC
         LIMIT $8`,
        values
      );
      return result.rows;
    }
  });
}
