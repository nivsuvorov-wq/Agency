-- Canonical native KEY OS employee credentials and one-time activation/reset tokens.
-- Username is the immutable login identity; verified work email is optional metadata.
-- Password hashes must be Argon2id PHC strings. Concrete parameters are deployment-benchmarked.
-- No login/activation/reset HTTP route or production migration is enabled by this file.
BEGIN;

ALTER TABLE key_users ALTER COLUMN email DROP NOT NULL;

CREATE TABLE IF NOT EXISTS key_user_credentials (
  user_id uuid PRIMARY KEY REFERENCES key_users(id) ON DELETE RESTRICT,
  username text NOT NULL,
  username_normalized text GENERATED ALWAYS AS (lower(btrim(username))) STORED,
  password_hash text,
  activated_at timestamptz,
  password_changed_at timestamptz,
  provisioned_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  last_request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_user_credentials_username_check
    CHECK (
      length(username) BETWEEN 3 AND 64 AND
      username = btrim(username) AND
      username ~ '^[A-Za-z0-9][A-Za-z0-9._-]*$'
    ),
  CONSTRAINT key_user_credentials_password_hash_check
    CHECK (
      password_hash IS NULL OR
      password_hash ~ '^\$argon2id\$v=19\$m=[1-9][0-9]*,t=[1-9][0-9]*,p=[1-9][0-9]*\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$'
    ),
  CONSTRAINT key_user_credentials_activation_state_check
    CHECK (
      (password_hash IS NULL AND activated_at IS NULL AND password_changed_at IS NULL) OR
      (password_hash IS NOT NULL AND activated_at IS NOT NULL AND password_changed_at IS NOT NULL)
    ),
  CONSTRAINT key_user_credentials_idempotency_check
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  CONSTRAINT key_user_credentials_request_id_check
    CHECK (length(trim(last_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_user_credentials_username_uq UNIQUE (username_normalized),
  CONSTRAINT key_user_credentials_provision_idempotency_uq UNIQUE (provisioned_by, idempotency_key)
);

CREATE TABLE IF NOT EXISTS key_user_activation_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  purpose text NOT NULL CHECK (purpose IN ('activation', 'password_reset')),
  token_hash char(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  consumed_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL,
  last_request_id text NOT NULL,
  CONSTRAINT key_user_activation_token_expiry_check CHECK (expires_at > created_at),
  CONSTRAINT key_user_activation_token_consumed_time_check CHECK (consumed_at IS NULL OR consumed_at >= created_at),
  CONSTRAINT key_user_activation_token_revoked_time_check CHECK (revoked_at IS NULL OR revoked_at >= created_at),
  CONSTRAINT key_user_activation_token_state_check
    CHECK (
      (consumed_at IS NULL AND consumed_by IS NULL) OR
      (consumed_at IS NOT NULL AND consumed_by IS NOT NULL)
    ),
  CONSTRAINT key_user_activation_token_revocation_check
    CHECK (
      (revoked_at IS NULL AND revoked_by IS NULL) OR
      (revoked_at IS NOT NULL AND revoked_by IS NOT NULL)
    ),
  CONSTRAINT key_user_activation_token_single_terminal_state_check
    CHECK (consumed_at IS NULL OR revoked_at IS NULL),
  CONSTRAINT key_user_activation_token_request_unique UNIQUE (created_by, purpose, request_id),
  CONSTRAINT key_user_activation_token_request_check
    CHECK (
      length(trim(request_id)) BETWEEN 1 AND 200 AND
      length(trim(last_request_id)) BETWEEN 1 AND 200
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS key_user_activation_tokens_one_live_purpose_uq
  ON key_user_activation_tokens(user_id, purpose)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS key_user_activation_tokens_expiry_idx
  ON key_user_activation_tokens(expires_at)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

CREATE OR REPLACE FUNCTION key_user_credentials_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.updated_by IS DISTINCT FROM NEW.provisioned_by OR
       length(trim(NEW.last_request_id)) = 0 OR NEW.version <> 1 OR
       NEW.password_hash IS NOT NULL OR NEW.activated_at IS NOT NULL OR
       NEW.password_changed_at IS NOT NULL THEN
      RAISE EXCEPTION 'new employee credentials must be attributed to provisioner and initial request';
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
      '{}'::jsonb, jsonb_build_object('userId', NEW.user_id, 'activated', false, 'version', NEW.version),
      NEW.last_request_id, NEW.created_at
    );
  ELSE
    event_name := CASE
      WHEN OLD.password_hash IS NULL AND NEW.password_hash IS NOT NULL
        THEN 'auth.employee.activated'
      ELSE 'auth.employee.password_changed'
    END;
    INSERT INTO key_audit_events
      (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
    VALUES (
      NEW.updated_by, event_name, 'employee_credential', NEW.user_id,
      jsonb_build_object('activated', OLD.activated_at IS NOT NULL, 'version', OLD.version),
      jsonb_build_object('activated', NEW.activated_at IS NOT NULL, 'version', NEW.version),
      NEW.last_request_id, NEW.updated_at
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_user_credentials_before_update_trigger ON key_user_credentials;
CREATE TRIGGER key_user_credentials_before_update_trigger
  BEFORE INSERT OR UPDATE ON key_user_credentials
  FOR EACH ROW EXECUTE FUNCTION key_user_credentials_before_update();
DROP TRIGGER IF EXISTS key_user_credentials_audit_trigger ON key_user_credentials;
CREATE TRIGGER key_user_credentials_audit_trigger
  AFTER INSERT OR UPDATE ON key_user_credentials
  FOR EACH ROW EXECUTE FUNCTION key_user_credentials_audit();

CREATE OR REPLACE FUNCTION key_user_activation_tokens_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employee activation/reset tokens cannot be deleted'
      USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL OR
       NEW.revoked_at IS NOT NULL OR NEW.revoked_by IS NOT NULL THEN
      RAISE EXCEPTION 'new employee one-time tokens must be unused';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.user_id IS DISTINCT FROM OLD.user_id OR
     NEW.purpose IS DISTINCT FROM OLD.purpose OR
     NEW.token_hash IS DISTINCT FROM OLD.token_hash OR
     NEW.created_by IS DISTINCT FROM OLD.created_by OR
     NEW.created_at IS DISTINCT FROM OLD.created_at OR
     NEW.expires_at IS DISTINCT FROM OLD.expires_at OR
     NEW.request_id IS DISTINCT FROM OLD.request_id THEN
    RAISE EXCEPTION 'employee activation/reset token identity is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF OLD.consumed_at IS NOT NULL OR OLD.revoked_at IS NOT NULL OR
     (NEW.consumed_at IS NULL AND NEW.revoked_at IS NULL) OR
     (NEW.consumed_at IS NOT NULL AND NEW.revoked_at IS NOT NULL) OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'one-time token permits exactly one terminal transition'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.consumed_at IS NOT NULL AND
     (NEW.consumed_by IS NULL OR NEW.revoked_at IS NOT NULL OR NEW.last_request_id IS NULL) THEN
    RAISE EXCEPTION 'token consumption requires actor and request'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.revoked_at IS NOT NULL AND
     (NEW.revoked_by IS NULL OR NEW.consumed_at IS NOT NULL OR NEW.last_request_id IS NULL) THEN
    RAISE EXCEPTION 'token revocation requires actor and request'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_user_activation_tokens_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  event_name text;
  event_actor uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := CASE NEW.purpose
      WHEN 'activation' THEN 'auth.employee.activation_token_issued'
      ELSE 'auth.employee.password_reset_token_issued'
    END;
    event_actor := NEW.created_by;
  ELSIF NEW.consumed_at IS NOT NULL THEN
    event_name := 'auth.employee.one_time_token_consumed';
    event_actor := NEW.consumed_by;
  ELSE
    event_name := 'auth.employee.one_time_token_revoked';
    event_actor := NEW.revoked_by;
  END IF;
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    event_actor, event_name, 'employee_one_time_token', NEW.id,
    '{}'::jsonb,
    jsonb_build_object('userId', NEW.user_id, 'purpose', NEW.purpose, 'expiresAt', NEW.expires_at),
    COALESCE(NEW.last_request_id, NEW.request_id), now()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_user_activation_tokens_before_update_trigger ON key_user_activation_tokens;
CREATE TRIGGER key_user_activation_tokens_before_update_trigger
  BEFORE INSERT OR UPDATE OR DELETE ON key_user_activation_tokens
  FOR EACH ROW EXECUTE FUNCTION key_user_activation_tokens_before_update();
DROP TRIGGER IF EXISTS key_user_activation_tokens_audit_trigger ON key_user_activation_tokens;
CREATE TRIGGER key_user_activation_tokens_audit_trigger
  AFTER INSERT OR UPDATE ON key_user_activation_tokens
  FOR EACH ROW EXECUTE FUNCTION key_user_activation_tokens_audit();

COMMENT ON TABLE key_user_credentials IS
  'Canonical native KEY OS employee login and Argon2id credential record. Username is immutable; password hash is nullable until one-time activation.';
COMMENT ON TABLE key_user_activation_tokens IS
  'Hash-only, one-time activation/password-reset tokens. Raw tokens are returned once to an internal delivery adapter and never stored.';

COMMIT;
