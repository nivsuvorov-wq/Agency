-- One-time temporary employee passwords and hash-only first-login challenges.
-- This migration is source-only until separately authorized; never apply to production here.
BEGIN;

ALTER TABLE key_user_credentials
  ADD COLUMN must_change_password boolean NOT NULL DEFAULT false,
  ADD COLUMN temporary_password_expires_at timestamptz;

ALTER TABLE key_user_credentials
  ADD CONSTRAINT key_user_credentials_first_login_state_check
  CHECK (
    (must_change_password = false AND temporary_password_expires_at IS NULL)
    OR
    (must_change_password = true
      AND password_hash IS NOT NULL
      AND activated_at IS NOT NULL
      AND password_changed_at IS NOT NULL
      AND temporary_password_expires_at IS NOT NULL)
  );

ALTER TABLE key_user_auth_challenges
  DROP CONSTRAINT key_user_auth_challenges_purpose_check;
ALTER TABLE key_user_auth_challenges
  ADD CONSTRAINT key_user_auth_challenges_purpose_check
  CHECK (purpose IN ('mfa_enrollment', 'mfa_login', 'first_login_change'));

ALTER TABLE key_user_auth_challenges
  ADD COLUMN credential_version bigint;
ALTER TABLE key_user_auth_challenges
  ADD CONSTRAINT key_user_auth_challenges_credential_version_check
  CHECK (
    (purpose = 'first_login_change' AND credential_version IS NOT NULL AND credential_version > 0)
    OR
    (purpose <> 'first_login_change' AND credential_version IS NULL)
  );

CREATE UNIQUE INDEX key_user_auth_challenges_one_live_first_login_uq
  ON key_user_auth_challenges (user_id)
  WHERE purpose = 'first_login_change' AND consumed_at IS NULL;

CREATE OR REPLACE FUNCTION key_user_credentials_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.updated_by IS DISTINCT FROM NEW.provisioned_by OR
       length(trim(NEW.last_request_id)) = 0 OR NEW.version <> 1 OR
       NEW.password_hash IS NOT NULL OR NEW.activated_at IS NOT NULL OR
       NEW.password_changed_at IS NOT NULL OR NEW.must_change_password OR
       NEW.temporary_password_expires_at IS NOT NULL THEN
      RAISE EXCEPTION 'new employee credentials must start without a password and be attributed to provisioner';
    END IF;
    NEW.updated_at := NEW.created_at;
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR
     NEW.username IS DISTINCT FROM OLD.username OR
     NEW.provisioned_by IS DISTINCT FROM OLD.provisioned_by OR
     NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
     NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'employee credential identity and username are immutable'
      USING ERRCODE = '55000';
  END IF;

  IF NEW.version <> OLD.version + 1 OR NEW.updated_by IS NULL OR
     length(trim(NEW.last_request_id)) = 0 OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'credential update requires next version, actor and request id'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.password_hash IS NOT NULL AND NEW.password_hash IS NULL THEN
    RAISE EXCEPTION 'activated employee password cannot be removed'
      USING ERRCODE = '55000';
  END IF;
  IF OLD.activated_at IS NOT NULL AND NEW.activated_at IS NULL THEN
    RAISE EXCEPTION 'employee activation cannot be silently reversed'
      USING ERRCODE = '55000';
  END IF;

  IF OLD.must_change_password = false AND NEW.must_change_password = true AND
     (NEW.password_hash IS NULL OR NEW.activated_at IS NULL OR
      NEW.password_changed_at IS NULL OR NEW.temporary_password_expires_at IS NULL) THEN
    RAISE EXCEPTION 'temporary password issuance requires a hash and expiry'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.must_change_password = true AND NEW.must_change_password = false AND
     (NEW.password_hash IS NOT DISTINCT FROM OLD.password_hash OR
      NEW.temporary_password_expires_at IS NOT NULL) THEN
    RAISE EXCEPTION 'first-login completion requires a new permanent password and cleared temporary expiry'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.must_change_password = false AND NEW.temporary_password_expires_at IS NOT NULL THEN
    RAISE EXCEPTION 'temporary password expiry is only valid while password change is required'
      USING ERRCODE = '23514';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_user_credentials_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  event_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'auth.employee.provisioned';
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.provisioned_by, event_name, 'employee_credential', NEW.user_id,
      '{}'::jsonb,
      jsonb_build_object('userId', NEW.user_id, 'activated', false,
                         'mustChangePassword', false, 'version', NEW.version),
      NEW.last_request_id, NEW.created_at
    );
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
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.updated_by, event_name, 'employee_credential', NEW.user_id,
      jsonb_build_object('activated', OLD.activated_at IS NOT NULL,
                         'mustChangePassword', OLD.must_change_password, 'version', OLD.version),
      jsonb_build_object('activated', NEW.activated_at IS NOT NULL,
                         'mustChangePassword', NEW.must_change_password,
                         'temporaryPasswordExpiresAt', NEW.temporary_password_expires_at,
                         'version', NEW.version),
      NEW.last_request_id, NEW.updated_at
    );
  END IF;
  RETURN NEW;
END;
$$;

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
       NEW.credential_version IS DISTINCT FROM OLD.credential_version OR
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

CREATE OR REPLACE FUNCTION key_user_auth_challenge_audit()
RETURNS trigger LANGUAGE plpgsql AS $function$
DECLARE
  event_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := CASE
      WHEN NEW.purpose = 'first_login_change' THEN 'auth.employee.first_login_challenge_issued'
      ELSE 'auth.challenge.issued'
    END;
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.user_id, event_name, 'auth_challenge', NEW.id,
      '{}'::jsonb,
      jsonb_build_object('purpose', NEW.purpose, 'expiresAt', NEW.expires_at,
                         'credentialVersion', NEW.credential_version,
                         'failedAttempts', NEW.failed_attempts),
      NEW.last_request_id, NEW.created_at
    );
  ELSE
    event_name := CASE
      WHEN NEW.purpose = 'first_login_change' AND OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
        THEN 'auth.employee.first_login_challenge_consumed'
      WHEN NEW.purpose = 'first_login_change'
        THEN 'auth.employee.first_login_challenge_failed'
      WHEN OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
        THEN 'auth.challenge.consumed'
      ELSE 'auth.challenge.failed'
    END;
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.user_id, event_name, 'auth_challenge', NEW.id,
      jsonb_build_object('purpose', OLD.purpose, 'failedAttempts', OLD.failed_attempts),
      jsonb_build_object('purpose', NEW.purpose, 'failedAttempts', NEW.failed_attempts,
                         'credentialVersion', NEW.credential_version,
                         'consumed', NEW.consumed_at IS NOT NULL),
      NEW.last_request_id, now()
    );
  END IF;
  RETURN NEW;
END;
$function$;

COMMENT ON COLUMN key_user_credentials.must_change_password IS
  'When true, a temporary password may authenticate only to obtain a short-lived first-login challenge; no normal session is issued.';
COMMENT ON COLUMN key_user_credentials.temporary_password_expires_at IS
  'Expiry of the admin-issued temporary password. Cleared only after the employee chooses a permanent password.';
COMMENT ON COLUMN key_user_auth_challenges.credential_version IS
  'Credential version bound to a first-login challenge; null for MFA challenges.';

COMMIT;
