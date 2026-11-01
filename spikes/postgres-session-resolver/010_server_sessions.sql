-- Isolated opaque-session proof schema for the single-agency KEY OS.
-- Store only SHA-256 hashes of the opaque session and synchronizer CSRF tokens.
-- Depends on key_users from the Event Core CRM candidate schema.
BEGIN;

CREATE TABLE IF NOT EXISTS key_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  token_hash char(64) NOT NULL UNIQUE
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  csrf_token_hash char(64) NOT NULL
    CHECK (csrf_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  idle_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  last_seen_at timestamptz,
  CONSTRAINT key_sessions_absolute_expiry_after_creation CHECK (expires_at > created_at),
  CONSTRAINT key_sessions_idle_expiry_after_creation CHECK (idle_expires_at > created_at),
  CONSTRAINT key_sessions_idle_not_after_absolute CHECK (idle_expires_at <= expires_at),
  CONSTRAINT key_sessions_revoked_after_creation CHECK (revoked_at IS NULL OR revoked_at >= created_at),
  CONSTRAINT key_sessions_last_seen_after_creation CHECK (last_seen_at IS NULL OR last_seen_at >= created_at)
);

CREATE INDEX IF NOT EXISTS key_sessions_user_active_idx
  ON key_sessions(user_id, expires_at, idle_expires_at)
  WHERE revoked_at IS NULL;

COMMIT;
