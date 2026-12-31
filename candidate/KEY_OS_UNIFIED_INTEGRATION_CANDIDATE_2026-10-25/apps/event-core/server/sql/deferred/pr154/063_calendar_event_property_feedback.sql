-- KEY OS: append-only, versioned buyer reactions for each property in a held showing.
BEGIN;

CREATE TABLE IF NOT EXISTS key_calendar_event_property_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL,
  property_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  reaction text NOT NULL CHECK (reaction IN ('interested','considering','not_interested','wants_another_showing')),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 5000),
  correction_reason text,
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_calendar_event_property_feedback_version_uq
    UNIQUE (event_id, property_id, version),
  CONSTRAINT key_calendar_event_property_feedback_request_uq
    UNIQUE (actor_id, idempotency_key),
  CONSTRAINT key_calendar_event_property_feedback_event_property_fk
    FOREIGN KEY (event_id, property_id)
    REFERENCES key_calendar_event_properties(event_id, property_id)
    ON DELETE RESTRICT,
  CONSTRAINT key_calendar_event_property_feedback_correction_ck
    CHECK (
      (version = 1 AND correction_reason IS NULL)
      OR (version > 1 AND correction_reason IS NOT NULL AND length(btrim(correction_reason)) BETWEEN 1 AND 1000)
    )
);

CREATE INDEX IF NOT EXISTS key_calendar_event_property_feedback_latest_idx
  ON key_calendar_event_property_feedback(event_id, property_id, version DESC);

CREATE OR REPLACE FUNCTION key_calendar_event_property_feedback_requires_held_showing()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_calendar_events event_row
    WHERE event_row.id = NEW.event_id
      AND event_row.event_purpose = 'showing'
      AND event_row.status = 'completed'
      AND event_row.attendance_result = 'held'
  ) THEN
    RAISE EXCEPTION 'property_feedback_requires_held_showing'
      USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM key_calendar_events event_row
    WHERE event_row.id = NEW.event_id
      AND event_row.responsible_agent_id IS DISTINCT FROM NEW.actor_id
  ) THEN
    RAISE EXCEPTION 'property_feedback_requires_responsible_agent'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_calendar_event_property_feedback_held_guard
  ON key_calendar_event_property_feedback;
CREATE TRIGGER key_calendar_event_property_feedback_held_guard
  BEFORE INSERT OR UPDATE OF event_id, property_id, reaction, notes, correction_reason
  ON key_calendar_event_property_feedback
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_property_feedback_requires_held_showing();

CREATE OR REPLACE FUNCTION key_calendar_event_prevent_invalidating_property_feedback()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM key_calendar_event_property_feedback
    WHERE event_id = OLD.id
  ) AND (
    NEW.event_purpose IS DISTINCT FROM 'showing'
    OR NEW.status IS DISTINCT FROM 'completed'
    OR NEW.attendance_result IS DISTINCT FROM 'held'
    OR NEW.ends_at > clock_timestamp()
    OR NEW.lead_id IS DISTINCT FROM OLD.lead_id
    OR NEW.contact_id IS DISTINCT FROM OLD.contact_id
    OR NEW.responsible_agent_id IS DISTINCT FROM OLD.responsible_agent_id
  ) THEN
    RAISE EXCEPTION 'showing_feedback_requires_held_showing_integrity'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS key_calendar_event_property_feedback_integrity_guard
  ON key_calendar_events;
CREATE TRIGGER key_calendar_event_property_feedback_integrity_guard
  BEFORE UPDATE OF event_purpose, status, attendance_result, ends_at, lead_id, contact_id, responsible_agent_id
  ON key_calendar_events
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_prevent_invalidating_property_feedback();

CREATE OR REPLACE FUNCTION key_calendar_event_property_feedback_append_only()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  RAISE EXCEPTION 'property_feedback_history_is_append_only'
    USING ERRCODE = '55000';
END;
$function$;

DROP TRIGGER IF EXISTS key_calendar_event_property_feedback_append_only_guard
  ON key_calendar_event_property_feedback;
CREATE TRIGGER key_calendar_event_property_feedback_append_only_guard
  BEFORE UPDATE OR DELETE ON key_calendar_event_property_feedback
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_property_feedback_append_only();
DROP TRIGGER IF EXISTS key_calendar_event_property_feedback_no_truncate
  ON key_calendar_event_property_feedback;
CREATE TRIGGER key_calendar_event_property_feedback_no_truncate
  BEFORE TRUNCATE ON key_calendar_event_property_feedback
  FOR EACH STATEMENT EXECUTE FUNCTION key_calendar_event_property_feedback_append_only();

COMMENT ON TABLE key_calendar_event_property_feedback IS
  'Append-only version history of buyer reaction to each exact property attached to a held showing; distinct from the event-level CRM interaction.';

COMMIT;
