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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog, pg_temp
AS $replay_audit$
DECLARE audit_schema text;
BEGIN
  SELECT schemas.nspname INTO audit_schema
  FROM unnest(pg_catalog.current_schemas(false)) WITH ORDINALITY AS schemas(nspname, position)
  WHERE schemas.nspname NOT IN ('pg_catalog', 'information_schema')
    AND schemas.nspname NOT LIKE 'pg_temp_%'
  ORDER BY schemas.position
  LIMIT 1;
  IF audit_schema IS NULL THEN
    RAISE EXCEPTION 'scoped replay audit function cannot resolve its application schema';
  END IF;
  RETURN QUERY EXECUTE format(
    'SELECT ' ||
    'count(*) FILTER (WHERE a.event_type=''interaction.recorded'' AND a.entity_type=''interaction'' AND a.entity_id=$3)::integer, ' ||
    'count(*) FILTER (WHERE a.event_type=''task.created'' AND a.entity_type=''task'' AND a.entity_id=$4)::integer ' ||
    'FROM %I.key_audit_events AS a ' ||
    'WHERE a.actor_id=$1 AND a.request_id=$2 AND (' ||
    '(a.event_type=''interaction.recorded'' AND a.entity_type=''interaction'' AND a.entity_id=$3) OR ' ||
    '(a.event_type=''task.created'' AND a.entity_type=''task'' AND a.entity_id=$4))',
    audit_schema
  ) USING p_actor_id, p_request_id, p_interaction_id, p_task_id;
END;
$replay_audit$;

CREATE OR REPLACE FUNCTION key_crm_lead_activity_events(
  p_manager_id uuid,
  p_lead_id uuid,
  p_limit integer
)
RETURNS TABLE(
  id bigint,
  event_type text,
  channel text,
  direction text,
  outcome text,
  task_status text,
  occurred_at timestamptz,
  actor_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog, pg_temp
AS $$
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'invalid audit activity limit' USING ERRCODE='22023';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.event_type,
    i.channel,
    i.direction,
    i.outcome,
    CASE
      WHEN a.entity_type='task'
       AND a.event_type IN ('task.created','task.status_changed')
        THEN COALESCE(a.after_state->>'status', t.status)
      ELSE NULL::text
    END,
    a.occurred_at,
    COALESCE(NULLIF(u.display_name, ''), 'Сотрудник')
  FROM key_audit_events AS a
  JOIN key_users AS manager
    ON manager.id=p_manager_id
   AND manager.active=true
   AND manager.role='manager'
  JOIN key_leads AS scoped_lead
    ON scoped_lead.lead_id=p_lead_id
  LEFT JOIN key_interactions AS i
    ON a.entity_type='interaction'
   AND a.event_type='interaction.recorded'
   AND i.id=a.entity_id
   AND i.lead_id=p_lead_id
  LEFT JOIN key_tasks AS t
    ON a.entity_type='task'
   AND a.event_type IN ('task.created','task.reassigned','task.status_changed')
   AND t.id=a.entity_id
   AND t.lead_id=p_lead_id
  LEFT JOIN key_users AS u ON u.id=a.actor_id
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

-- Pin SECURITY DEFINER lookup to the schema in which this migration was applied.
-- This keeps isolated-schema acceptance equivalent to the canonical public schema.
DO $audit_scope$
DECLARE schema_name text; grantee record;
BEGIN
  schema_name := current_schema();
  IF schema_name IS NULL OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=schema_name AND c.relname='key_audit_events'
      AND c.relkind IN ('r','p')
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=schema_name AND c.relname='key_audit_event_runtime_projection'
      AND c.relkind='v'
  ) THEN
    RAISE EXCEPTION 'scoped audit migration requires the audit table and projection view in the current schema';
  END IF;
  EXECUTE format(
    'ALTER FUNCTION %I.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid) SET search_path=pg_catalog, %I, pg_temp',
    schema_name, schema_name
  );
  EXECUTE format(
    'ALTER FUNCTION %I.key_crm_lead_activity_events(uuid,uuid,integer) SET search_path=pg_catalog, %I, pg_temp',
    schema_name, schema_name
  );

  -- Remove any pre-existing explicit SELECT grants from non-owner roles.
  FOR grantee IN
    SELECT DISTINCT acl.grantee::regrole::text AS role_name
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) AS acl
    WHERE n.nspname=schema_name
      AND c.relname='key_audit_event_runtime_projection'
      AND c.relkind='v'
      AND acl.grantee<>0
      AND acl.grantee<>c.relowner
      AND acl.privilege_type='SELECT'
  LOOP
    EXECUTE format(
      'REVOKE ALL ON TABLE %I.key_audit_event_runtime_projection FROM %I',
      schema_name, grantee.role_name
    );
  END LOOP;

  EXECUTE format(
    'REVOKE ALL ON TABLE %I.key_audit_event_runtime_projection FROM PUBLIC',
    schema_name
  );
  EXECUTE format(
    'REVOKE ALL ON FUNCTION %I.key_crm_interaction_replay_audit_counts(uuid,text,uuid,uuid) FROM PUBLIC',
    schema_name
  );
  EXECUTE format(
    'REVOKE ALL ON FUNCTION %I.key_crm_lead_activity_events(uuid,uuid,integer) FROM PUBLIC',
    schema_name
  );
END;
$audit_scope$;

COMMIT;
