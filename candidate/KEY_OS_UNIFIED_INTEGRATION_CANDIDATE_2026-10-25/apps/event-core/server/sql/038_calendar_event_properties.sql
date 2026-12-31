-- KEY OS canonical migration 038: canonical property targets for a showing.
CREATE TABLE key_calendar_event_properties (
  event_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES key_properties(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, property_id)
);
CREATE INDEX key_calendar_event_properties_property_idx
  ON key_calendar_event_properties(property_id, event_id);
CREATE OR REPLACE FUNCTION key_calendar_event_property_requires_showing()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_calendar_events
    WHERE id = NEW.event_id AND event_purpose = 'showing'
  ) THEN
    RAISE EXCEPTION 'calendar_event_properties_require_showing'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_calendar_event_property_showing_guard
  BEFORE INSERT OR UPDATE OF event_id, property_id
  ON key_calendar_event_properties
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_property_requires_showing();
CREATE OR REPLACE FUNCTION key_calendar_event_purpose_property_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.event_purpose <> 'showing' AND EXISTS (
    SELECT 1 FROM key_calendar_event_properties WHERE event_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'calendar_event_purpose_has_properties'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_calendar_event_purpose_property_guard
  BEFORE UPDATE OF event_purpose ON key_calendar_events
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_purpose_property_guard();
COMMENT ON TABLE key_calendar_event_properties IS
  'Canonical property targets for one showing event; multiple properties and projects may be covered by one client visit.';
