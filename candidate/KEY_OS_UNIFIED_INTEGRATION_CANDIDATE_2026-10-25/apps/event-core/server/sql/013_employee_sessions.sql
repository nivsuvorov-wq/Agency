-- Canonical Event Core opaque employee sessions.
-- Stores only SHA-256 hashes of the browser session and session-bound CSRF tokens.
-- Numeric idle/absolute lifetimes are required runtime configuration, not schema defaults.
-- Internal candidate only: no login endpoint, cookie middleware, or production migration is enabled.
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
  CONSTRAINT key_sessions_absolute_expiry_after_creation
    CHECK (expires_at > created_at),
  CONSTRAINT key_sessions_idle_expiry_after_creation
    CHECK (idle_expires_at > created_at),
  CONSTRAINT key_sessions_idle_not_after_absolute
    CHECK (idle_expires_at <= expires_at),
  CONSTRAINT key_sessions_revoked_after_creation
    CHECK (revoked_at IS NULL OR revoked_at >= created_at),
  CONSTRAINT key_sessions_last_seen_after_creation
    CHECK (last_seen_at IS NULL OR last_seen_at >= created_at)
);

CREATE INDEX IF NOT EXISTS key_sessions_user_active_idx
  ON key_sessions(user_id, expires_at, idle_expires_at)
  WHERE revoked_at IS NULL;

COMMENT ON TABLE key_sessions IS
  'Opaque KEY OS employee sessions. Only token and session-bound CSRF SHA-256 hashes are stored.';
COMMENT ON COLUMN key_sessions.expires_at IS
  'Absolute expiry. Runtime must set an explicitly approved duration; no database default is provided.';
COMMENT ON COLUMN key_sessions.idle_expires_at IS
  'Sliding idle expiry, always bounded by absolute expiry. Runtime duration is required configuration.';

COMMIT;
