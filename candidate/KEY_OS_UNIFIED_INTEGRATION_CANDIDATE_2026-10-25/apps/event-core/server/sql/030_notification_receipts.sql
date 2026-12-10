-- Read receipts for the derived CRM notification inbox.
BEGIN;
CREATE TABLE IF NOT EXISTS key_notification_receipts (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  notification_key text NOT NULL CHECK (length(trim(notification_key)) BETWEEN 1 AND 240),
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(actor_id, notification_key)
);
CREATE INDEX IF NOT EXISTS key_notification_receipts_read_at_idx
  ON key_notification_receipts(actor_id, read_at DESC);
COMMIT;
