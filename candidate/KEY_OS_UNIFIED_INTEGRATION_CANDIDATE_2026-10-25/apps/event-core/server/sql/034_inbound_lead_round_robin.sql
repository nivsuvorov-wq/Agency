-- Owner-approved deterministic round-robin assignment for newly accepted inbound leads.
-- System automation is narrowly scoped to initial lead assignment; employee assignment remains unchanged.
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

COMMENT ON TABLE key_lead_assignment_rotation_state IS
  'Single durable round-robin position for new provider-ingress leads; updated in the same transaction as the lead assignment.';
COMMENT ON COLUMN key_lead_assignments.actor_type IS
  'employee is a trusted manager assignment; system.automation is only the server-generated initial inbound round-robin assignment.';
COMMENT ON COLUMN key_audit_events.actor_type IS
  'system.automation is restricted to minimized initial inbound lead.assigned events by migration 034; it is not an employee login principal.';

COMMIT;