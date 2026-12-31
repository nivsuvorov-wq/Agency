-- KEY OS canonical migration 040: immutable CRM deal-to-property reference.
-- Property availability remains an externally sourced observation. Creating a
-- deal does not reserve inventory or mutate key_properties.external_availability.

ALTER TABLE key_deals
  ADD COLUMN property_id uuid;

ALTER TABLE key_deals
  ADD CONSTRAINT key_deals_property_fk
    FOREIGN KEY (property_id) REFERENCES key_properties(id) ON DELETE RESTRICT;

CREATE INDEX key_deals_property_id_idx
  ON key_deals(property_id) WHERE property_id IS NOT NULL;

CREATE OR REPLACE FUNCTION key_deals_audit_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  property_project_id uuid;
BEGIN
  IF NEW.property_id IS NOT NULL THEN
    SELECT project_id INTO property_project_id
    FROM key_properties
    WHERE id = NEW.property_id;
  END IF;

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
        'projectId', property_project_id,
        'propertyId', NEW.property_id
      ),
      NEW.idempotency_key,
      NEW.created_at
    );
  RETURN NEW;
END;
$$;

COMMENT ON COLUMN key_deals.property_id IS
  'Canonical property reference for this CRM deal. This link does not reserve the property or change externally sourced availability.';
