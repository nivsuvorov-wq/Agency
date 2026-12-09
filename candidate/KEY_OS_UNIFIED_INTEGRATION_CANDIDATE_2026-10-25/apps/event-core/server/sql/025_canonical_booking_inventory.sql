-- Canonical inventory references for confirmed bookings.
-- Legacy project_ref/property_ref remain as display snapshots for compatibility.
BEGIN;

ALTER TABLE key_properties
  ADD CONSTRAINT key_properties_id_project_uq UNIQUE (id, project_id);

ALTER TABLE key_deals
  ADD COLUMN IF NOT EXISTS project_id uuid,
  ADD COLUMN IF NOT EXISTS property_id uuid;

ALTER TABLE key_deals
  ADD CONSTRAINT key_deals_project_fk
    FOREIGN KEY (project_id) REFERENCES key_projects(id) ON DELETE RESTRICT,
  ADD CONSTRAINT key_deals_property_project_fk
    FOREIGN KEY (property_id, project_id)
    REFERENCES key_properties(id, project_id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS key_deals_property_once_uq
  ON key_deals(property_id) WHERE property_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_deals_project_booked_at_idx
  ON key_deals(project_id, booked_at DESC, id DESC) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_deals_property_booked_at_idx
  ON key_deals(property_id, booked_at DESC, id DESC) WHERE property_id IS NOT NULL;

CREATE OR REPLACE FUNCTION key_deals_audit_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES
    (
      NEW.created_by,
      'deal.booked',
      'deal',
      NEW.id,
      '{}'::jsonb,
      jsonb_build_object(
        'leadId', NEW.lead_id,
        'contactId', NEW.contact_id,
        'bookingAgentId', NEW.booking_agent_id,
        'bookedAt', NEW.booked_at,
        'projectId', NEW.project_id,
        'propertyId', NEW.property_id
      ),
      NEW.idempotency_key,
      NEW.created_at
    );
  RETURN NEW;
END;
$$;

COMMENT ON COLUMN key_deals.project_id IS
  'Canonical FK to the booked residential project; project_ref remains a display snapshot.';
COMMENT ON COLUMN key_deals.property_id IS
  'Canonical FK to the booked property; property_ref remains a display snapshot. Creating this booking reserves the property in the same transaction.';

COMMIT;
