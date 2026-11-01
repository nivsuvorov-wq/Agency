-- Shared, database-backed login abuse-control buckets.
-- Values are keyed HMACs; raw usernames and client addresses are never stored.
BEGIN;

CREATE TABLE IF NOT EXISTS key_login_rate_limit_buckets (
  bucket_hash char(64) PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_login_rate_limit_block_time_check
    CHECK (blocked_until IS NULL OR blocked_until >= window_started_at)
);

CREATE INDEX IF NOT EXISTS key_login_rate_limit_updated_idx
  ON key_login_rate_limit_buckets(updated_at);

COMMENT ON TABLE key_login_rate_limit_buckets IS
  'Shared Event Core login throttling counters. Bucket identifiers are HMAC-SHA256 values; no raw username or client address is stored.';

COMMIT;
