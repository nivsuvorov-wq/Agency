-- Audit ledger for sensitive CRM mutations. Application code appends events; DB-level
-- immutability/privilege enforcement is intentionally not claimed by this migration.
-- Apply only after 003_crm_interactions_tasks.sql and 004_responsible_user_fk.sql.
-- No production application role/grants are changed by this migration.
BEGIN;

CREATE TABLE IF NOT EXISTS key_audit_events (
  id bigserial PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  event_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  before_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_id text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_audit_events_event_type_nonempty CHECK (length(trim(event_type)) > 0),
  CONSTRAINT key_audit_events_entity_type_nonempty CHECK (length(trim(entity_type)) > 0)
);

CREATE INDEX IF NOT EXISTS key_audit_events_entity_time_idx
  ON key_audit_events(entity_type, entity_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS key_audit_events_actor_time_idx
  ON key_audit_events(actor_id, occurred_at DESC);

COMMIT;
