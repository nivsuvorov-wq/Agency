-- KEY OS authentication credentials and server-side sessions.
-- DESIGN ARTIFACT ONLY: do not apply to production. Requires migration runner transaction.
-- Session token and CSRF token digests are SHA-256 (32 bytes); raw tokens must never be persisted.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

-- Fail closed with an actionable message before adding the active-account constraint.
-- Never silently deactivate existing users or assign placeholder password hashes.
DO $$
DECLARE
  missing_hash_count bigint;
BEGIN
  SELECT count(*) INTO missing_hash_count
  FROM users
  WHERE status = 'active' AND password_hash IS NULL;

  IF missing_hash_count > 0 THEN
    RAISE EXCEPTION 'auth_migration_preflight_failed: % active user(s) have no password_hash', missing_hash_count
      USING HINT = 'Provision credentials through an approved enrollment/reset flow, then rerun this draft migration on a disposable test database.';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_active_requires_password_hash'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_active_requires_password_hash
      CHECK (status <> 'active' OR password_hash IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_password_hash_nonempty'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_password_hash_nonempty
      CHECK (password_hash IS NULL OR length(trim(password_hash)) BETWEEN 1 AND 512);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash bytea NOT NULL,
  csrf_token_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoke_reason text,
  CONSTRAINT auth_sessions_token_hash_unique UNIQUE (token_hash),
  CONSTRAINT auth_sessions_token_hash_sha256 CHECK (octet_length(token_hash) = 32),
  CONSTRAINT auth_sessions_csrf_hash_sha256 CHECK (octet_length(csrf_token_hash) = 32),
  CONSTRAINT auth_sessions_expiry_order CHECK (
    created_at < absolute_expires_at
    AND created_at <= idle_expires_at
    AND idle_expires_at <= absolute_expires_at
  ),
  CONSTRAINT auth_sessions_last_seen_order CHECK (last_seen_at >= created_at),
  CONSTRAINT auth_sessions_revocation_pair CHECK (
    (revoked_at IS NULL AND revoke_reason IS NULL)
    OR
    (revoked_at IS NOT NULL AND revoke_reason IS NOT NULL AND length(trim(revoke_reason)) BETWEEN 1 AND 120)
  )
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_created_idx
  ON auth_sessions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS auth_sessions_active_user_idx
  ON auth_sessions (user_id, absolute_expires_at)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS auth_sessions_idle_expiry_idx
  ON auth_sessions (idle_expires_at)
  WHERE revoked_at IS NULL;

COMMENT ON TABLE auth_sessions IS
  'Internal draft: opaque server-side sessions. Persist only SHA-256 token digests, never raw tokens.';
COMMENT ON COLUMN auth_sessions.token_hash IS
  'SHA-256 digest of a cryptographically random opaque session token; exactly 32 bytes.';
COMMENT ON COLUMN auth_sessions.csrf_token_hash IS
  'SHA-256 digest of a random CSRF token bound to this session; exactly 32 bytes.';
COMMENT ON COLUMN users.password_hash IS
  'Versioned password-hash string from the approved password-hashing library; never plaintext.';
