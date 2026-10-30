-- Supporting indexes for the approved candidate ordering used by scoped list repositories.
-- This is a schema-performance aid, not a substitute for EXPLAIN/ANALYZE on representative data.
BEGIN;

CREATE INDEX IF NOT EXISTS key_leads_responsible_received_cursor_idx
  ON key_leads(responsible_user_id, received_at DESC, lead_id DESC);

CREATE INDEX IF NOT EXISTS key_tasks_created_cursor_idx
  ON key_tasks(created_at DESC, id DESC);

COMMIT;
