/**
 * Read-only lead activity timeline for the authenticated agent's currently
 * assigned leads. Scope is enforced in SQL, not by a prior application read.
 *
 * The timeline is a projection over existing interaction and audit records;
 * it does not introduce a second event store or duplicate writes.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied = () => Object.assign(new Error('forbidden'), { code: 'forbidden', status: 403 });

function validatePrincipal(principal) {
  if (!principal || principal.active !== true || principal.role !== 'agent' || !UUID.test(principal.userId || '')) {
    throw denied();
  }
}

function validateLeadId(leadId) {
  if (!UUID.test(leadId || '')) throw denied();
}

function validateCursor(before) {
  if (before == null) return null;
  if (!before || typeof before !== 'object' ||
      typeof before.occurredAt !== 'string' || !Number.isFinite(Date.parse(before.occurredAt)) ||
      typeof before.eventId !== 'string' || !/^(?:interaction:[0-9a-f-]{36}|audit:[0-9]{1,20})$/i.test(before.eventId)) {
    throw denied();
  }
  return { occurredAt: new Date(before.occurredAt).toISOString(), eventId: before.eventId };
}

// Depends on deferred calendar/property schema. Keep disabled until those migrations and acceptance checks are active.
const CALENDAR_TIMELINE_PROJECTION = "\n           UNION ALL\n\n           SELECT\n             'calendar_event:' || e.id::text AS event_id,\n             e.starts_at AS occurred_at,\n             CASE e.status\n               WHEN 'scheduled' THEN 'calendar_event.scheduled'\n               WHEN 'completed' THEN 'calendar_event.completed'\n               ELSE 'calendar_event.cancelled'\n             END AS event_type,\n             e.title,\n             NULL::text AS channel,\n             NULL::text AS direction,\n             e.attendance_result AS outcome,\n             e.description AS notes,\n             e.status AS task_status,\n             COALESCE(e.responsible_agent_id,e.created_by) AS actor_id,\n             COALESCE(ru.display_name,cu.display_name) AS actor_name,\n             e.event_purpose,\n             e.location,\n             COALESCE((\n               SELECT jsonb_agg(jsonb_build_object('id',p.id,'project_id',p.project_id,'project_name',pr.name,'unit_number',p.unit_number,'building',p.building,'section',p.section,'status',p.status) ORDER BY pr.name,p.unit_number,p.id)\n               FROM key_calendar_event_properties ep\n               JOIN key_properties p ON p.id=ep.property_id\n               JOIN key_projects pr ON pr.id=p.project_id\n               WHERE ep.event_id=e.id\n             ),'[]'::jsonb) AS properties\n           FROM key_calendar_events e\n           JOIN key_leads l ON l.lead_id=e.lead_id\n           LEFT JOIN key_users ru ON ru.id=e.responsible_agent_id\n           LEFT JOIN key_users cu ON cu.id=e.created_by\n           WHERE e.lead_id=$1::uuid\n             AND l.responsible_user_id=$2::uuid";

export function createTimelineScopeRepository(pool, { includeCalendarEvents = false } = {}) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('query_capable_pool_required');

  return Object.freeze({
    async listLeadTimeline(principal, leadId, { limit = 50, before = null } = {}) {
      validatePrincipal(principal);
      validateLeadId(leadId);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw denied();
      const cursor = validateCursor(before);
      const values = [leadId, principal.userId, limit + 1];
      let cursorClause = '';
      if (cursor) {
        values.push(cursor.occurredAt, cursor.eventId);
        cursorClause = 'WHERE (timeline.occurred_at, timeline.event_id) < ($4::timestamptz, $5::text)';
      }

      const result = await pool.query(
        `WITH timeline AS (
           SELECT
             'interaction:' || i.id::text AS event_id,
             i.occurred_at,
             'interaction.recorded'::text AS event_type,
             'Взаимодействие'::text AS title,
             i.channel,
             i.direction,
             i.outcome,
             i.notes,
             NULL::text AS task_status,
             i.actor_id,
             u.display_name AS actor_name,
             NULL::text AS event_purpose,
             NULL::text AS location,
             '[]'::jsonb AS properties
           FROM key_interactions AS i
           JOIN key_leads AS l ON l.lead_id = i.lead_id
           LEFT JOIN key_users AS u ON u.id = i.actor_id
           WHERE i.lead_id = $1::uuid
             AND l.responsible_user_id = $2::uuid

           UNION ALL

           SELECT
             'audit:' || a.id::text AS event_id,
             a.occurred_at,
             a.event_type,
             CASE a.event_type
               WHEN 'task.created' THEN 'Создана задача'
               WHEN 'task.status_changed' THEN 'Изменён статус задачи'
               WHEN 'lead.created.manual' THEN 'Создан лид'
               WHEN 'lead.status_changed' THEN 'Изменён статус лида'
               WHEN 'lead.assigned' THEN 'Лид назначен'
               WHEN 'lead.reassigned' THEN 'Лид переназначен'
               WHEN 'lead.details_updated' THEN 'Обновлены данные лида'
               ELSE 'Изменение записи'
             END AS title,
             NULL::text AS channel,
             NULL::text AS direction,
             CASE WHEN a.event_type='lead.details_updated' THEN a.after_state->>'changedFieldsLabel' ELSE NULL::text END AS outcome,
             NULL::text AS notes,
             COALESCE(a.after_state->>'status', t.status) AS task_status,
             a.actor_id,
             u.display_name AS actor_name,
             NULL::text AS event_purpose,
             NULL::text AS location,
             '[]'::jsonb AS properties
           FROM key_audit_events AS a
           LEFT JOIN key_tasks AS t
             ON a.entity_type = 'task' AND t.id = a.entity_id
           LEFT JOIN key_users AS u ON u.id = a.actor_id
           JOIN key_leads AS l
             ON l.lead_id = COALESCE(t.lead_id, CASE WHEN a.entity_type='lead' THEN a.entity_id ELSE NULL::uuid END, NULLIF(a.after_state->>'leadId', '')::uuid)
           WHERE l.lead_id = $1::uuid
             AND l.responsible_user_id = $2::uuid
             AND (
               (a.entity_type = 'task' AND a.event_type IN ('task.created', 'task.status_changed') AND t.id IS NOT NULL)
               OR
               (a.entity_type = 'lead' AND a.event_type IN ('lead.created.manual', 'lead.status_changed', 'lead.assigned', 'lead.reassigned', 'lead.details_updated'))
             )

           ${includeCalendarEvents ? CALENDAR_TIMELINE_PROJECTION : ''}
         )
         SELECT event_id, occurred_at, event_type, title, channel, direction,
                outcome, notes, task_status, actor_id, actor_name, event_purpose, location, properties
         FROM timeline
         ${cursorClause}
         ORDER BY occurred_at DESC, event_id DESC
         LIMIT $3`,
        values
      );
      const hasMore = result.rows.length > limit;
      const items = result.rows.slice(0, limit);
      const last = items.at(-1);
      return {
        items,
        hasMore,
        nextCursor: hasMore && last ? { occurredAt: new Date(last.occurred_at).toISOString(), eventId: last.event_id } : null
      };
    }
  });
}
