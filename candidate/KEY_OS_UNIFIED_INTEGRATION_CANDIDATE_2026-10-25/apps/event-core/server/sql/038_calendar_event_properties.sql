-- KEY OS canonical migration 038: canonical property targets for a showing.
CREATE TABLE key_calendar_event_properties (
  event_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES key_properties(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, property_id)
);
CREATE INDEX key_calendar_event_properties_property_idx
  ON key_calendar_event_properties(property_id, event_id) WHERE removed_at IS NULL;
CREATE OR REPLACE FUNCTION key_calendar_event_property_requires_showing()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.removed_at IS NULL AND NOT EXISTS (
    SELECT 1
    FROM key_calendar_events e
    JOIN key_properties p ON p.id = NEW.property_id
    JOIN key_projects pr ON pr.id = p.project_id
    JOIN key_developers d ON d.id = pr.developer_id
    WHERE e.id = NEW.event_id
      AND e.event_purpose = 'showing'
      AND p.external_availability = 'available'
      AND pr.status IN ('active','completed')
      AND d.status = 'active'
  ) THEN
    RAISE EXCEPTION 'calendar_event_properties_require_showing_and_available_property'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_calendar_event_property_showing_guard
  BEFORE INSERT OR UPDATE OF event_id, property_id, removed_at
  ON key_calendar_event_properties
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_property_requires_showing();
CREATE OR REPLACE FUNCTION key_calendar_event_purpose_property_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.event_purpose <> 'showing' AND EXISTS (
    SELECT 1 FROM key_calendar_event_properties WHERE event_id = NEW.id AND removed_at IS NULL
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
-- Enforce the non-empty property set at transaction end. The repository may
-- replace links by deleting and inserting them in one transaction, but direct
-- SQL cannot leave a committed showing without at least one canonical property.
CREATE OR REPLACE FUNCTION key_calendar_event_showing_requires_property()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  affected_event_ids uuid[];
  affected_event_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'key_calendar_events' THEN
    affected_event_ids := ARRAY[NEW.id];
  ELSIF TG_OP = 'UPDATE' THEN
    affected_event_ids := ARRAY[OLD.event_id, NEW.event_id];
  ELSIF TG_OP = 'DELETE' THEN
    affected_event_ids := ARRAY[OLD.event_id];
  ELSE
    affected_event_ids := ARRAY[NEW.event_id];
  END IF;

  FOREACH affected_event_id IN ARRAY affected_event_ids LOOP
    IF affected_event_id IS NOT NULL AND EXISTS (
      SELECT 1
      FROM key_calendar_events e
      WHERE e.id = affected_event_id
        AND e.event_purpose = 'showing'
        AND NOT EXISTS (
          SELECT 1 FROM key_calendar_event_properties ep
          WHERE ep.event_id = e.id AND ep.removed_at IS NULL
        )
    ) THEN
      RAISE EXCEPTION 'calendar_showing_requires_property'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER key_calendar_event_showing_property_required
  AFTER INSERT OR UPDATE OF event_purpose ON key_calendar_events
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_showing_requires_property();
CREATE CONSTRAINT TRIGGER key_calendar_event_property_set_requires_showing_property
  AFTER INSERT OR UPDATE OR DELETE ON key_calendar_event_properties
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION key_calendar_event_showing_requires_property();