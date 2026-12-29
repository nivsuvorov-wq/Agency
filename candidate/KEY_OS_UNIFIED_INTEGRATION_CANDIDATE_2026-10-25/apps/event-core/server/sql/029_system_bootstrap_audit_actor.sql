-- Represent the owner-operated first-administrator bootstrap as a non-human audit actor.
-- Existing audit events remain employee-attributed; only the one-time bootstrap credential
-- provision/activation events use actor_type=system.bootstrap and a NULL actor_id.
BEGIN;

ALTER TABLE key_audit_events
  ALTER COLUMN actor_id DROP NOT NULL,
  ADD COLUMN actor_type text NOT NULL DEFAULT 'employee',
  ADD CONSTRAINT key_audit_events_actor_type_check
    CHECK (actor_type IN ('employee', 'system.bootstrap')),
  ADD CONSTRAINT key_audit_events_actor_identity_check
    CHECK (
      (actor_type = 'employee' AND actor_id IS NOT NULL) OR
      (
        actor_type = 'system.bootstrap' AND actor_id IS NULL AND
        entity_type = 'employee_credential' AND
        event_type IN ('auth.employee.provisioned', 'auth.employee.activated')
      )
    );

CREATE OR REPLACE FUNCTION key_user_credentials_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $bootstrap_audit$
DECLARE
  event_name text;
  audit_actor_id uuid;
  audit_actor_type text := 'employee';
  bootstrap_role text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'auth.employee.provisioned';
    IF session_user = 'keyos_bootstrap_owner' AND
       NEW.provisioned_by = NEW.user_id AND
       NEW.last_request_id LIKE 'owner-bootstrap:%' THEN
      EXECUTE format('SELECT role FROM %I.key_users WHERE id = $1', TG_TABLE_SCHEMA)
        INTO bootstrap_role USING NEW.user_id;
      IF bootstrap_role IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'system bootstrap audit actor is reserved for the first admin';
      END IF;
      audit_actor_id := NULL;
      audit_actor_type := 'system.bootstrap';
    ELSE
      audit_actor_id := NEW.provisioned_by;
    END IF;
    EXECUTE format(
      'INSERT INTO %I.key_audit_events (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      TG_TABLE_SCHEMA
    ) USING
      audit_actor_id, audit_actor_type, event_name, 'employee_credential', NEW.user_id,
      '{}'::jsonb,
      jsonb_build_object('userId', NEW.user_id, 'activated', false,
                         'mustChangePassword', false, 'version', NEW.version),
      NEW.last_request_id, NEW.created_at;
  ELSE
    event_name := CASE
      WHEN NEW.must_change_password = true AND
           (OLD.must_change_password = false OR NEW.password_hash IS DISTINCT FROM OLD.password_hash)
        THEN 'auth.employee.temporary_password_issued'
      WHEN OLD.must_change_password = true AND NEW.must_change_password = false
        THEN 'auth.employee.first_login_password_changed'
      WHEN OLD.password_hash IS NULL AND NEW.password_hash IS NOT NULL
        THEN 'auth.employee.activated'
      ELSE 'auth.employee.password_changed'
    END;
    IF session_user = 'keyos_bootstrap_owner' AND
       NEW.provisioned_by = NEW.user_id AND NEW.updated_by = NEW.user_id AND
       NEW.last_request_id LIKE 'owner-bootstrap:%' AND
       OLD.password_hash IS NULL AND NEW.password_hash IS NOT NULL THEN
      EXECUTE format('SELECT role FROM %I.key_users WHERE id = $1', TG_TABLE_SCHEMA)
        INTO bootstrap_role USING NEW.user_id;
      IF bootstrap_role IS DISTINCT FROM 'admin' THEN
        RAISE EXCEPTION 'system bootstrap audit actor is reserved for the first admin';
      END IF;
      audit_actor_id := NULL;
      audit_actor_type := 'system.bootstrap';
    ELSE
      audit_actor_id := NEW.updated_by;
    END IF;
    EXECUTE format(
      'INSERT INTO %I.key_audit_events (actor_id, actor_type, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      TG_TABLE_SCHEMA
    ) USING
      audit_actor_id, audit_actor_type, event_name, 'employee_credential', NEW.user_id,
      jsonb_build_object('activated', OLD.activated_at IS NOT NULL,
                         'mustChangePassword', OLD.must_change_password, 'version', OLD.version),
      jsonb_build_object('activated', NEW.activated_at IS NOT NULL,
                         'mustChangePassword', NEW.must_change_password,
                         'temporaryPasswordExpiresAt', NEW.temporary_password_expires_at,
                         'version', NEW.version),
      NEW.last_request_id, NEW.updated_at;
  END IF;
  RETURN NEW;
END;
$bootstrap_audit$;

COMMENT ON COLUMN key_audit_events.actor_type IS
  'employee identifies an authenticated employee actor; system.bootstrap identifies only the one-time owner-operated first-admin bootstrap and is never a login principal.';

COMMENT ON FUNCTION key_user_credentials_audit() IS
  'SECURITY DEFINER trigger: the runtime role cannot write actor_type directly; only credential lifecycle triggers classify the system.bootstrap actor.';

REVOKE ALL ON FUNCTION key_user_credentials_audit() FROM PUBLIC;

-- Provision this dedicated login out-of-band before applying migrations.
-- Use the active migration schema so disposable schema-isolated acceptance works too.
DO $bootstrap_grants$
BEGIN
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO keyos_bootstrap_owner', current_schema());
  EXECUTE format('GRANT SELECT, INSERT ON TABLE %I.key_users TO keyos_bootstrap_owner', current_schema());
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE %I.key_user_credentials TO keyos_bootstrap_owner', current_schema());
END;
$bootstrap_grants$;

COMMIT;
