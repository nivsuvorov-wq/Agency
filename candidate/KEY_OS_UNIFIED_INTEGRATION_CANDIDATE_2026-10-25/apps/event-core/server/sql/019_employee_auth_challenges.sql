-- Short-lived, one-time pre-authentication challenges for MFA enrollment and login.
-- Only SHA-256 token hashes are persisted. This migration is not production-applied.
BEGIN;

CREATE TABLE IF NOT EXISTS key_user_auth_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  purpose text NOT NULL CONSTRAINT key_user_auth_challenges_purpose_check
    CHECK (purpose IN ('mfa_enrollment', 'mfa_login')),
  token_hash bytea NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0
    CONSTRAINT key_user_auth_challenges_failed_attempts_check CHECK (failed_attempts BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_request_id text NOT NULL
    CONSTRAINT key_user_auth_challenges_request_id_check CHECK (length(trim(last_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_user_auth_challenges_expiry_check CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS key_user_auth_challenges_user_expiry_idx
  ON key_user_auth_challenges (user_id, expires_at DESC);

CREATE OR REPLACE FUNCTION key_user_auth_challenge_before_write()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'authentication challenges are append-only'
      USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id OR
       NEW.user_id IS DISTINCT FROM OLD.user_id OR
       NEW.purpose IS DISTINCT FROM OLD.purpose OR
       NEW.token_hash IS DISTINCT FROM OLD.token_hash OR
       NEW.expires_at IS DISTINCT FROM OLD.expires_at OR
       NEW.created_at IS DISTINCT FROM OLD.created_at OR
       NEW.failed_attempts < OLD.failed_attempts OR
       NEW.failed_attempts > OLD.failed_attempts + 1 OR
       NOT (
         (NEW.failed_attempts = OLD.failed_attempts + 1 AND NEW.consumed_at IS NOT DISTINCT FROM OLD.consumed_at) OR
         (NEW.failed_attempts = OLD.failed_attempts AND OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL)
       ) OR
       (OLD.consumed_at IS NOT NULL AND NEW.consumed_at IS DISTINCT FROM OLD.consumed_at) OR
       NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id OR
       length(trim(NEW.last_request_id)) = 0 THEN
      RAISE EXCEPTION 'invalid authentication challenge transition'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_user_auth_challenge_before_write_trigger ON key_user_auth_challenges;
CREATE TRIGGER key_user_auth_challenge_before_write_trigger
  BEFORE UPDATE OR DELETE ON key_user_auth_challenges
  FOR EACH ROW EXECUTE FUNCTION key_user_auth_challenge_before_write();

CREATE OR REPLACE FUNCTION key_user_auth_challenge_audit()
RETURNS trigger LANGUAGE plpgsql AS $function$
DECLARE
  event_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'auth.challenge.issued';
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.user_id, event_name, 'auth_challenge', NEW.id,
      '{}'::jsonb,
      jsonb_build_object('purpose', NEW.purpose, 'expiresAt', NEW.expires_at, 'failedAttempts', NEW.failed_attempts),
      NEW.last_request_id, NEW.created_at
    );
  ELSE
    event_name := CASE
      WHEN OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
        THEN 'auth.challenge.consumed'
      ELSE 'auth.challenge.failed'
    END;
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.user_id, event_name, 'auth_challenge', NEW.id,
      jsonb_build_object('purpose', OLD.purpose, 'failedAttempts', OLD.failed_attempts),
      jsonb_build_object('purpose', NEW.purpose, 'failedAttempts', NEW.failed_attempts, 'consumed', NEW.consumed_at IS NOT NULL),
      NEW.last_request_id, now()
    );
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS key_user_auth_challenge_audit_trigger ON key_user_auth_challenges;
CREATE TRIGGER key_user_auth_challenge_audit_trigger
  AFTER INSERT OR UPDATE ON key_user_auth_challenges
  FOR EACH ROW EXECUTE FUNCTION key_user_auth_challenge_audit();

COMMIT;
