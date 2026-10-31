-- Server-side opaque session storage for the single-agency KEY OS.
-- Store only SHA-256 token hashes; raw browser tokens are never persisted.
-- Apply only after 003_crm_interactions_tasks.sql in a reviewed non-production DB.
BEGIN;

CREATE TABLE IF NOT EXISTS key_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  token_hash char(64) NOT NULL UNIQUE
    CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  last_seen_at timestamptz,
  CONSTRAINT key_sessions_expiry_after_creation CHECK (expires_at > created_at),
  CONSTRAINT key_sessions_revoked_after_creation CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS key_sessions_user_active_idx
  ON key_sessions(user_id, expires_at)
  WHERE revoked_at IS NULL;

COMMIT;
