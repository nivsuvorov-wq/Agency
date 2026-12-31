-- KEY OS canonical migration 039: actor-scoped immutable command replay ledger.
CREATE TABLE key_calendar_event_command_idempotency (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL CHECK (length(btrim(request_id)) BETWEEN 1 AND 200),
  command_type text NOT NULL CHECK (command_type IN ('create', 'update', 'attendance', 'response')),
  event_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE RESTRICT,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, request_id)
);
CREATE INDEX key_calendar_event_command_idempotency_event_idx
  ON key_calendar_event_command_idempotency(event_id, created_at DESC);
CREATE OR REPLACE FUNCTION key_calendar_event_command_idempotency_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'calendar_event_command_idempotency_is_immutable'
    USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER key_calendar_event_command_idempotency_immutable_guard
  BEFORE UPDATE OR DELETE ON key_calendar_event_command_idempotency
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_command_idempotency_immutable();
CREATE TRIGGER key_calendar_event_command_idempotency_truncate_guard
  BEFORE TRUNCATE ON key_calendar_event_command_idempotency
  FOR EACH STATEMENT EXECUTE FUNCTION key_calendar_event_command_idempotency_immutable();
COMMENT ON TABLE key_calendar_event_command_idempotency IS
  'Immutable actor-scoped idempotency ledger preserving the original calendar command result for safe retries.';
