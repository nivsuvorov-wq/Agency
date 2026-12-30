-- Owner-approved deterministic round-robin assignment for newly accepted inbound leads.
-- A database trigger owns system attribution and allocator writes; the runtime role cannot forge them.
BEGIN;

CREATE TABLE key_lead_assignment_rotation_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton IS TRUE),
  last_assignee_id uuid REFERENCES key_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO key_lead_assignment_rotation_state (singleton, last_assignee_id)
VALUES (true, NULL)
ON CONFLICT (singleton) DO NOTHING;

ALTER TABLE key_lead_assignments
  ALTER COLUMN actor_id DROP NOT NULL,
  ADD COLUMN actor_type text NOT NULL DEFAULT 'employee',
  ADD CONSTRAINT key_lead_assignments_actor_type_check
    CHECK (actor_type IN ('employee', 'system.automation')),
  ADD CONSTRAINT key_lead_assignments_actor_identity_check
    CHECK (
      (actor_type = 'employee' AND actor_id IS NOT NULL) OR
      (actor_type = 'system.automation' AND actor_id IS NULL
        AND previous_assignee_id IS NULL
        AND reason IS NULL
        AND request_id ~ '^inbound:[a-f0-9]{64}$')
    ),
  ADD CONSTRAINT key_lead_assignments_lead_request_uq UNIQUE (lead_id, request_id);

ALTER TABLE key_audit_events
  DROP CONSTRAINT key_audit_events_actor_type_check,
  DROP CONSTRAINT key_audit_events_actor_identity_check,
  ADD CONSTRAINT key_audit_events_actor_type_check
    CHECK (actor_type IN ('employee', 'system.bootstrap', 'system.security', 'system.automation')),
  ADD CONSTRAINT key_audit_events_actor_identity_check
    CHECK (
      (actor_type = 'employee' AND actor_id IS NOT NULL) OR
      (
        actor_type = 'system.bootstrap' AND actor_id IS NULL AND
        entity_type = 'employee_credential' AND
        event_type IN ('auth.employee.provisioned', 'auth.employee.activated')
      ) OR
      (
        actor_type = 'system.security' AND actor_id IS NULL AND
        entity_type = 'security_event' AND
        event_type IN ('auth.login.failed', 'auth.login.rate_limited') AND
        before_state = '{}'::jsonb AND
        pg_catalog.jsonb_typeof(after_state) = 'object' AND
        after_state = pg_catalog.jsonb_build_object('reasonCode', after_state->>'reasonCode') AND
        after_state->>'reasonCode' = CASE event_type
          WHEN 'auth.login.failed' THEN 'invalid_credentials'
          WHEN 'auth.login.rate_limited' THEN 'rate_limit_exceeded'
          ELSE NULL
        END AND
        request_id ~ '^[A-Za-z0-9._:-]{1,200}$'
      ) OR
      (
        actor_type = 'system.automation' AND actor_id IS NULL AND
        entity_type = 'lead' AND event_type = 'lead.assigned' AND
        before_state = '{}'::jsonb AND
        pg_catalog.jsonb_typeof(after_state) = 'object' AND
        after_state = pg_catalog.jsonb_build_object(
          'responsibleUserId', after_state->>'responsibleUserId',
          'assignmentVersion', after_state->'assignmentVersion'
        ) AND
        after_state->>'responsibleUserId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' AND
        pg_catalog.jsonb_typeof(after_state->'assignmentVersion') = 'number' AND
        request_id ~ '^inbound:[a-f0-9]{64}$'
      )
    );

DO $round_robin_function$
DECLARE
  target_schema text := current_schema();
BEGIN
  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION %I.key_os_assign_inbound_lead_round_robin()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, %I, pg_temp
    AS $body$
    DECLARE
      last_agent uuid;
      selected_agent uuid;
      next_version bigint;
      request_key text;
    BEGIN
      PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('key-os:inbound-lead-round-robin:v1', 0)
      );

      SELECT last_assignee_id INTO last_agent
      FROM %I.key_lead_assignment_rotation_state
      WHERE singleton IS TRUE
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'inbound lead rotation state missing';
      END IF;

      SELECT id INTO selected_agent
      FROM %I.key_users
      WHERE active IS TRUE AND role = 'agent'
        AND (last_agent IS NULL OR id > last_agent)
      ORDER BY id
      LIMIT 1
      FOR SHARE;

      IF selected_agent IS NULL AND last_agent IS NOT NULL THEN
        SELECT id INTO selected_agent
        FROM %I.key_users
        WHERE active IS TRUE AND role = 'agent'
        ORDER BY id
        LIMIT 1
        FOR SHARE;
      END IF;

      -- No eligible agent is a normal exception: retain the lead in the manager queue.
      IF selected_agent IS NULL THEN
        RETURN NEW;
      END IF;

      UPDATE %I.key_leads
      SET responsible_user_id = selected_agent,
          assignment_version = assignment_version + 1,
          updated_at = clock_timestamp()
      WHERE lead_id = NEW.lead_id AND responsible_user_id IS NULL
      RETURNING assignment_version INTO next_version;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'inbound lead initial assignment conflict';
      END IF;

      UPDATE %I.key_lead_assignment_rotation_state
      SET last_assignee_id = selected_agent,
          updated_at = clock_timestamp()
      WHERE singleton IS TRUE;

      IF NEW.raw_metadata->>'requestHash' IS NULL
         OR NEW.raw_metadata->>'requestHash' !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'inbound lead request hash missing or invalid';
      END IF;
      request_key := 'inbound:' || (NEW.raw_metadata->>'requestHash');

      INSERT INTO %I.key_lead_assignments
        (lead_id, previous_assignee_id, new_assignee_id, actor_id, actor_type, request_id, reason)
      VALUES
        (NEW.lead_id, NULL, selected_agent, NULL, 'system.automation', request_key, NULL);

      INSERT INTO %I.key_audit_events
        (actor_id, actor_type, event_type, entity_type, entity_id,
         before_state, after_state, request_id, occurred_at)
      VALUES
        (NULL, 'system.automation', 'lead.assigned', 'lead', NEW.lead_id,
         '{}'::jsonb,
         pg_catalog.jsonb_build_object(
           'responsibleUserId', selected_agent,
           'assignmentVersion', next_version
         ),
         request_key, clock_timestamp());

      RETURN NEW;
    END;
    $body$
  $ddl$,
    target_schema, target_schema, target_schema, target_schema,
    target_schema, target_schema, target_schema, target_schema,
    target_schema
  );

  EXECUTE format(
    'REVOKE ALL ON FUNCTION %I.key_os_assign_inbound_lead_round_robin() FROM PUBLIC',
    target_schema
  );
  EXECUTE format(
    'CREATE TRIGGER key_os_inbound_lead_round_robin AFTER INSERT ON %I.key_leads ' ||
    'FOR EACH ROW WHEN ((NEW.raw_metadata->>''ingressKind'') = ''signed_provider_webhook'') ' ||
    'EXECUTE FUNCTION %I.key_os_assign_inbound_lead_round_robin()',
    target_schema, target_schema
  );
END;
$round_robin_function$;

COMMENT ON TABLE key_lead_assignment_rotation_state IS
  'Single durable round-robin position for signed provider-ingress leads; trigger updates it atomically with the lead assignment.';
COMMENT ON COLUMN key_lead_assignments.actor_type IS
  'employee is a trusted manager assignment; system.automation is only the trigger-generated initial inbound round-robin assignment.';
COMMENT ON COLUMN key_audit_events.actor_type IS
  'system.automation is restricted to minimized initial inbound lead.assigned events by migration 034; the runtime role cannot set this column.';


DO $inbound_assignment_audit$
DECLARE target_schema text := current_schema();
BEGIN
  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION %I.key_audit_append_inbound_assignment(
      p_lead_id uuid,
      p_responsible_user_id uuid,
      p_request_id text,
      p_assignment_version bigint
    )
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, %I, pg_temp
    AS $assignment_audit$
    BEGIN
      IF p_lead_id IS NULL OR p_responsible_user_id IS NULL OR
         p_request_id IS NULL OR p_request_id !~ '^inbound:[a-f0-9]{64} OR
         p_assignment_version IS NULL OR p_assignment_version < 1 OR
         NOT EXISTS (
           SELECT 1 FROM %I.key_users
           WHERE id=p_responsible_user_id AND active IS TRUE AND role='agent'
         ) OR
         NOT EXISTS (
           SELECT 1 FROM %I.key_leads
           WHERE lead_id=p_lead_id AND responsible_user_id=p_responsible_user_id
             AND assignment_version=p_assignment_version
         ) THEN
        RAISE EXCEPTION 'invalid inbound assignment audit event'
          USING ERRCODE = '22023';
      END IF;

      INSERT INTO %I.key_audit_events
        (actor_id, actor_type, event_type, entity_type, entity_id,
         before_state, after_state, request_id, occurred_at)
      VALUES
        (NULL, 'system.automation', 'lead.assigned', 'lead', p_lead_id,
         '{}'::jsonb,
         jsonb_build_object(
           'responsibleUserId', p_responsible_user_id,
           'assignmentVersion', p_assignment_version
         ),
         p_request_id, clock_timestamp());
    END;
    $assignment_audit$
  $ddl$, target_schema, target_schema, target_schema, target_schema, target_schema);

  EXECUTE format(
    'REVOKE ALL ON FUNCTION %I.key_audit_append_inbound_assignment(uuid,uuid,text,bigint) FROM PUBLIC',
    target_schema
  );
  EXECUTE format(
    'COMMENT ON FUNCTION %I.key_audit_append_inbound_assignment(uuid,uuid,text,bigint) IS %L',
    target_schema,
    'Appends only minimized server-generated initial inbound lead assignment events; accepts no personal or free-text payload.'
  );
END;
$inbound_assignment_audit$;

COMMIT;