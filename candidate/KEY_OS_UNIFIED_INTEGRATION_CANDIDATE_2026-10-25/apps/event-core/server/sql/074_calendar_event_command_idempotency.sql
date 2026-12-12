-- Calendar create/update/attendance/response command replay ledger.
-- The result is stored in the same transaction as the event, links, audit and reminders.
CREATE TABLE IF NOT EXISTS key_calendar_event_command_idempotency (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL CHECK (length(btrim(request_id)) BETWEEN 1 AND 200),
  command_type text NOT NULL CHECK (command_type IN ('create', 'update', 'attendance', 'response')),
  resource_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE RESTRICT,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, request_id)
);

CREATE INDEX IF NOT EXISTS key_calendar_event_command_idempotency_resource_idx
  ON key_calendar_event_command_idempotency(resource_id, created_at);

COMMENT ON TABLE key_calendar_event_command_idempotency IS
  'Actor-scoped, immutable replay records for calendar event create/update/attendance/response commands. Inserted atomically with the original command result.';

CREATE OR REPLACE FUNCTION key_calendar_event_command_idempotency_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'calendar_event_command_idempotency_is_immutable';
END;
$$;

DROP TRIGGER IF EXISTS key_calendar_event_command_idempotency_immutable_trg
  ON key_calendar_event_command_idempotency;
CREATE TRIGGER key_calendar_event_command_idempotency_immutable_trg
BEFORE UPDATE OR DELETE ON key_calendar_event_command_idempotency
FOR EACH ROW EXECUTE FUNCTION key_calendar_event_command_idempotency_immutable();
