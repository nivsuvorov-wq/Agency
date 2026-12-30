-- Owner-approved minimized immutable security-event audit records.
-- Only generic failed-login and rate-limit outcomes are accepted. Submitted identity,
-- network metadata, credentials and request/response payloads are never parameters.
BEGIN;

ALTER TABLE key_audit_events
  DROP CONSTRAINT key_audit_events_actor_type_check,
  DROP CONSTRAINT key_audit_events_actor_identity_check,
  ADD CONSTRAINT key_audit_events_actor_type_check
    CHECK (actor_type IN ('employee', 'system.bootstrap', 'system.security')),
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
        pg_catalog.jsonb_object_length(after_state) = 1 AND
        after_state->>'reasonCode' = CASE event_type
          WHEN 'auth.login.failed' THEN 'invalid_credentials'
          WHEN 'auth.login.rate_limited' THEN 'rate_limit_exceeded'
          ELSE NULL
        END AND
        request_id ~ '^[A-Za-z0-9._:-]{1,200}$'
      )
    );

CREATE OR REPLACE FUNCTION key_audit_append_security_event(
  p_event_type text,
  p_reason_code text,
  p_request_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $security_audit$
BEGIN
  IF p_event_type IS NULL OR p_reason_code IS NULL OR NOT (
    (p_event_type = 'auth.login.failed' AND p_reason_code = 'invalid_credentials') OR
    (p_event_type = 'auth.login.rate_limited' AND p_reason_code = 'rate_limit_exceeded')
  ) OR
     p_request_id IS NULL OR
     length(p_request_id) > 200 OR
     p_request_id !~ '^[A-Za-z0-9._:-]{1,200}$' THEN
    RAISE EXCEPTION 'invalid minimized security audit event'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO key_audit_events
    (actor_id, actor_type, event_type, entity_type, entity_id,
     before_state, after_state, request_id, occurred_at)
  VALUES
    (NULL, 'system.security', p_event_type, 'security_event', gen_random_uuid(),
     '{}'::jsonb, jsonb_build_object('reasonCode', p_reason_code),
     p_request_id, clock_timestamp());
END;
$security_audit$;

-- Pin the SECURITY DEFINER lookup path to the migration's actual schema.
DO $security_audit_path$
DECLARE schema_name text;
BEGIN
  SELECT n.nspname INTO schema_name
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE p.oid = 'key_audit_append_security_event(text,text,text)'::regprocedure;
  IF schema_name IS NULL THEN
    RAISE EXCEPTION 'security audit function schema could not be resolved';
  END IF;
  EXECUTE format(
    'ALTER FUNCTION %I.key_audit_append_security_event(text,text,text) SET search_path=pg_catalog,%I,pg_temp',
    schema_name, schema_name
  );
END;
$security_audit_path$;

REVOKE ALL ON FUNCTION key_audit_append_security_event(text,text,text) FROM PUBLIC;

COMMENT ON FUNCTION key_audit_append_security_event(text,text,text) IS
  'Appends only generic unauthenticated login failure/rate-limit events. No identity, network metadata, credentials or submitted payload is accepted.';

COMMIT;
