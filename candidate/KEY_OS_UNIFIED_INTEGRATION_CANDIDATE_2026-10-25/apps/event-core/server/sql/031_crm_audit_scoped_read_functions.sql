-- Restrict runtime audit reads to fixed-purpose, bounded projections.
-- The application role no longer receives SELECT on the audit projection view.

BEGIN;

CREATE OR REPLACE FUNCTION key_crm_interaction_replay_audit_counts(
  p_actor_id uuid,
  p_request_id text,
  p_interaction_id uuid,
  p_task_id uuid
)
RETURNS TABLE(interaction_audit_count integer, task_audit_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog, public, pg_temp
AS $$
  SELECT
    count(*) FILTER (
      WHERE a.event_type='interaction.recorded'
        AND a.entity_type='interaction'
        AND a.entity_id=p_interaction_id
    )::integer,
    count(*) FILTER (
      WHERE a.event_type='task.created'
        AND a.entity_type='task'
        AND a.entity_id=p_task_id
    )::integer
  FROM public.key_audit_events AS a
  WHERE a.actor_id=p_actor_id
    AND a.request_id=p_request_id
    AND (
      (a.event_type='interaction.recorded' AND a.entity_type='interaction' AND a.entity_id=p_interaction_id)
      OR
      (a.event_type='task.created' AND a.entity_type='task' AND a.entity_id=p_task_id)
    );
$$;

CREATE OR REPLACE FUNCTION key_crm_lead_activity_events(
  p_manager_id uuid,
  p_lead_id uuid,
  p_limit integer
)
RETURNS TABLE(
  id bigint,
  event_type text,
  entity_type text,
  entity_id uuid,
  actor_id uuid,
  occurred_at timestamptz,
  task_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog, public, pg_temp
AS $$
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'invalid audit activity limit' USING ERRCODE='22023';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.event_type,
    a.entity_type,
    a.entity_id,
    a.actor_id,
    a.occurred_at,
    CASE
      WHEN a.entity_type='task'
       AND a.event_type IN ('task.created','task.status_changed')
        THEN COALESCE(a.after_state->>'status', t.status)
      ELSE NULL::text
    END
  FROM public.key_audit_events AS a
  JOIN public.key_users AS manager
    ON manager.id=p_manager_id
   AND manager.active=true
   AND manager.role='manager'
  JOIN public.key_leads AS scoped_lead
    ON scoped_lead.lead_id=p_lead_id
  LEFT JOIN public.key_interactions AS i
    ON a.entity_type='interaction'
   AND a.event_type='interaction.recorded'
   AND i.id=a.entity_id
   AND i.lead_id=p_lead_id
  LEFT JOIN public.key_tasks AS t
    ON a.entity_type='task'
   AND a.event_type IN ('task.created','task.reassigned','task.status_changed')
   AND t.id=a.entity_id
   AND t.lead_id=p_lead_id
  WHERE
    (a.entity_type='interaction' AND a.event_type='interaction.recorded' AND i.id IS NOT NULL)
    OR
    (a.entity_type='task' AND a.event_type IN ('task.created','task.reassigned','task.status_changed') AND t.id IS NOT NULL)
    OR
    (a.entity_type='lead' AND a.event_type IN ('lead.assigned','lead.reassigned') AND a.entity_id=p_lead_id)
  ORDER BY a.occurred_at DESC, a.id DESC
  LIMIT p_limit;
END;
$$;

REVOKE ALL ON VIEW key_audit_event_runtime_projection FROM PUBLIC;
REVOKE ALL ON FUNCTION key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION key_crm_lead_activity_events(uuid,uuid,integer) FROM PUBLIC;

COMMIT;
