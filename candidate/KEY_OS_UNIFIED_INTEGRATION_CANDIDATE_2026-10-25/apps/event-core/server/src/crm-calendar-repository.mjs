const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE = /^\\d{4}-\\d{2}-\\d{2}$/;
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
    async listCalendarTasks(principal, { from, to, assigneeId = null } = {}) {
      validatePrincipal(principal);
      validateRange(from, to);
      if (principal.role === 'agent' && assigneeId != null) throw denied();
      if (assigneeId != null && !UUID.test(assigneeId)) throw invalid();
      const scope = principal.role === 'manager'
        ? '($4::uuid IS NULL OR (t.assigned_to = $4::uuid AND EXISTS (SELECT 1 FROM key_users selected_agent WHERE selected_agent.id = $4::uuid AND selected_agent.role = \'agent\' AND selected_agent.active = true)))'
        : '(t.assigned_to = $3::uuid OR l.responsible_user_id = $3::uuid)';
      const values = principal.role === 'manager'
        ? [from, to, principal.userId, assigneeId]
        : [from, to, principal.userId, null];
      const result = await pool.query(
        `SELECT t.id, t.lead_id, t.title, t.status, t.priority, t.due_at,
                t.assigned_to AS agent_id, COALESCE(u.display_name, '') AS agent_name,
                COALESCE(c.name, '') AS contact_name
         FROM key_tasks AS t
         JOIN key_leads AS l ON l.lead_id = t.lead_id
         LEFT JOIN key_users AS u ON u.id = t.assigned_to
         LEFT JOIN key_contacts AS c ON c.id = t.contact_id
         WHERE t.due_at IS NOT NULL
           AND t.due_at >= $1::date
           AND t.due_at < ($2::date + interval '1 day')
           AND ${scope}
         ORDER BY t.due_at ASC, t.id ASC
         LIMIT 500`,
        values
      );
      return result.rows;
    }
  });
}
