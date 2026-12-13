-- Employee TOTP enrollment and replay state. This migration is not production-applied.
-- Secret material is stored only as an authenticated-encryption envelope; plaintext is never persisted.
BEGIN;

CREATE TABLE IF NOT EXISTS key_user_mfa (
  user_id uuid PRIMARY KEY REFERENCES key_users(id) ON DELETE RESTRICT,
  state text NOT NULL CONSTRAINT key_user_mfa_state_value_check CHECK (state IN ('pending', 'enabled')),
  secret_envelope jsonb NOT NULL,
  last_accepted_counter bigint NOT NULL DEFAULT -1 CHECK (last_accepted_counter >= -1),
  enrollment_expires_at timestamptz,
  enabled_at timestamptz,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  last_request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_user_mfa_request_id_check CHECK (length(trim(last_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_user_mfa_envelope_check CHECK (
    jsonb_typeof(secret_envelope) = 'object' AND
    secret_envelope ?& ARRAY['version','algorithm','keyId','nonce','ciphertext','authTag'] AND
    secret_envelope - ARRAY['version','algorithm','keyId','nonce','ciphertext','authTag'] = '{}'::jsonb AND
    secret_envelope->>'version' = '1' AND
    secret_envelope->>'algorithm' = 'aes-256-gcm' AND
    secret_envelope->>'keyId' ~ '^[A-Za-z0-9._-]{1,64}$' AND
    secret_envelope->>'nonce' ~ '^[A-Za-z0-9_-]{16}$' AND
    secret_envelope->>'ciphertext' ~ '^[A-Za-z0-9_-]{22,}$' AND
    secret_envelope->>'authTag' ~ '^[A-Za-z0-9_-]{22}$'
  ),
  CONSTRAINT key_user_mfa_state_check CHECK (
    (state = 'pending' AND enabled_at IS NULL AND enrollment_expires_at IS NOT NULL AND last_accepted_counter = -1) OR
    (state = 'enabled' AND enabled_at IS NOT NULL AND enrollment_expires_at IS NULL AND last_accepted_counter >= 0)
  )
);

CREATE OR REPLACE FUNCTION key_user_mfa_before_write()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employee MFA state cannot be deleted'
      USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'pending' OR NEW.enabled_at IS NOT NULL OR
       NEW.enrollment_expires_at <= NEW.created_at OR
       NEW.last_accepted_counter <> -1 OR NEW.version <> 1 OR
       NEW.updated_by IS DISTINCT FROM NEW.user_id THEN
      RAISE EXCEPTION 'new employee MFA state must begin as self-attributed pending enrollment';
    END IF;
    NEW.updated_at := NEW.created_at;
    RETURN NEW;
  END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR
     NEW.created_at IS DISTINCT FROM OLD.created_at OR
     NEW.version <> OLD.version + 1 OR
     NEW.updated_by IS DISTINCT FROM NEW.user_id OR
     length(trim(NEW.last_request_id)) = 0 OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'employee MFA update requires immutable identity, next version, actor and request'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.state = 'enabled' THEN
    IF NEW.state <> 'enabled' OR
       NEW.secret_envelope IS DISTINCT FROM OLD.secret_envelope OR
       NEW.enabled_at IS DISTINCT FROM OLD.enabled_at OR
       NEW.enrollment_expires_at IS NOT NULL OR
       NEW.last_accepted_counter <= OLD.last_accepted_counter THEN
      RAISE EXCEPTION 'enabled MFA state only permits strictly increasing TOTP counters'
        USING ERRCODE = '55000';
    END IF;
  ELSE
    IF NEW.state = 'pending' THEN
      IF NEW.enabled_at IS NOT NULL OR NEW.enrollment_expires_at <= now() OR
         NEW.last_accepted_counter <> -1 THEN
        RAISE EXCEPTION 'pending MFA enrollment must have a future expiry and no accepted counter';
      END IF;
    ELSIF NEW.state = 'enabled' THEN
      IF NEW.enabled_at IS NULL OR NEW.enrollment_expires_at IS NOT NULL OR
         NEW.last_accepted_counter < 0 OR
         NEW.secret_envelope IS DISTINCT FROM OLD.secret_envelope THEN
        RAISE EXCEPTION 'MFA enablement requires the enrolled secret and first accepted counter';
      END IF;
    ELSE
      RAISE EXCEPTION 'invalid employee MFA state transition';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_user_mfa_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  event_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'auth.mfa.enrollment_started';
  ELSIF OLD.state = 'pending' AND NEW.state = 'enabled' THEN
    event_name := 'auth.mfa.enabled';
  ELSIF OLD.state = 'pending' THEN
    event_name := 'auth.mfa.enrollment_restarted';
  ELSE
    event_name := 'auth.mfa.totp_verified';
  END IF;
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.updated_by, event_name, 'employee_mfa', NEW.user_id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb
         ELSE jsonb_build_object('state', OLD.state, 'lastAcceptedCounter', OLD.last_accepted_counter, 'version', OLD.version) END,
    jsonb_build_object('state', NEW.state, 'lastAcceptedCounter', NEW.last_accepted_counter, 'version', NEW.version),
    NEW.last_request_id, NEW.updated_at
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_user_mfa_before_write_trigger ON key_user_mfa;
CREATE TRIGGER key_user_mfa_before_write_trigger
  BEFORE INSERT OR UPDATE OR DELETE ON key_user_mfa
  FOR EACH ROW EXECUTE FUNCTION key_user_mfa_before_write();
DROP TRIGGER IF EXISTS key_user_mfa_audit_trigger ON key_user_mfa;
CREATE TRIGGER key_user_mfa_audit_trigger
  AFTER INSERT OR UPDATE ON key_user_mfa
  FOR EACH ROW EXECUTE FUNCTION key_user_mfa_audit();

COMMIT;
