-- KEY OS Event Core migration 027.
-- Support assigned-lead interaction history keyset pagination in its exact sort order.
BEGIN;

CREATE INDEX IF NOT EXISTS key_interactions_lead_occurred_cursor_idx
  ON key_interactions(lead_id, occurred_at DESC, id DESC);

COMMIT;
