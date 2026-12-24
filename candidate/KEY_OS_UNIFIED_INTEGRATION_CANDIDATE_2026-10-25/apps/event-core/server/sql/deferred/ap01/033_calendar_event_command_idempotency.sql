-- KEY OS canonical migration 033: replay safety for calendar state-changing commands.
-- Adapted from deferred donor migration 074 and placed in the AP-01 canonical registry.
-- Every result is committed atomically with the event mutation and audit record.

CREATE TABLE key_calendar_event_command_idempotency (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL CHECK (length(btrim(request_id)) BETWEEN 1 AND 200),
  command_type text NOT NULL CHECK (command_type IN ('create','update','attendance','response')),
  resource_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE RESTRICT,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, request_id)
);

CREATE INDEX key_calendar_event_command_idempotency_resource_idx
  ON key_calendar_event_command_idempotency(resource_id, created_at);

CREATE FUNCTION key_calendar_event_command_idempotency_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'calendar_event_command_idempotency_is_immutable'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER key_calendar_event_command_idempotency_immutable_trg
  BEFORE UPDATE OR DELETE ON key_calendar_event_command_idempotency
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_command_idempotency_immutable();

CREATE FUNCTION key_calendar_event_command_idempotency_no_truncate()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'calendar_event_command_idempotency_is_immutable'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER key_calendar_event_command_idempotency_no_truncate_trg
  BEFORE TRUNCATE ON key_calendar_event_command_idempotency
  FOR EACH STATEMENT EXECUTE FUNCTION key_calendar_event_command_idempotency_no_truncate();

COMMENT ON TABLE key_calendar_event_command_idempotency IS
  'Immutable actor-scoped replay records for calendar create/update/attendance/response commands; original results commit atomically with the command.';
