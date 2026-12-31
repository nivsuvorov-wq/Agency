-- KEY OS canonical migration 040: link immutable confirmed bookings to the canonical catalogue.
-- Historical records remain readable with NULL canonical IDs; new commands require both IDs.
ALTER TABLE key_properties
  ADD CONSTRAINT key_properties_id_project_id_uq UNIQUE (id, project_id);

ALTER TABLE key_deals
  ADD COLUMN project_id uuid,
  ADD COLUMN property_id uuid,
  ADD CONSTRAINT key_deals_project_fk
    FOREIGN KEY (project_id) REFERENCES key_projects(id) ON DELETE RESTRICT,
  ADD CONSTRAINT key_deals_property_project_fk
    FOREIGN KEY (property_id, project_id) REFERENCES key_properties(id, project_id) ON DELETE RESTRICT,
  ADD CONSTRAINT key_deals_canonical_property_pair_check
    CHECK ((project_id IS NULL) = (property_id IS NULL));

CREATE INDEX key_deals_project_booked_at_idx ON key_deals(project_id, booked_at DESC, id DESC);
CREATE INDEX key_deals_property_booked_at_idx ON key_deals(property_id, booked_at DESC, id DESC);

CREATE OR REPLACE FUNCTION key_deals_audit_insert()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES
    (NEW.created_by, 'deal.booked', 'deal', NEW.id, '{}'::jsonb,
     jsonb_build_object('leadId', NEW.lead_id, 'contactId', NEW.contact_id,
       'bookingAgentId', NEW.booking_agent_id, 'projectId', NEW.project_id,
       'propertyId', NEW.property_id, 'bookedAt', NEW.booked_at),
     NEW.idempotency_key, NEW.created_at);
  RETURN NEW;
END;
$$;

-- Replay verification is exposed as a narrow SECURITY DEFINER count, not direct
-- access to the minimized audit projection.
CREATE OR REPLACE FUNCTION key_crm_deal_replay_audit_count(
  p_actor_id uuid, p_request_id text, p_deal_id uuid
)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT count(*)::integer
  FROM key_audit_event_runtime_projection AS a
  WHERE a.actor_id = p_actor_id
    AND a.request_id = p_request_id
    AND a.event_type = 'deal.booked'
    AND a.entity_type = 'deal'
    AND a.entity_id = p_deal_id;
$$;

DO $deal_audit_scope$
DECLARE schema_name text;
BEGIN
  schema_name := current_schema();
  EXECUTE format('ALTER FUNCTION %I.key_crm_deal_replay_audit_count(uuid,text,uuid) SET search_path=pg_catalog, %I, pg_temp', schema_name, schema_name);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.key_crm_deal_replay_audit_count(uuid,text,uuid) FROM PUBLIC', schema_name);
END;
$deal_audit_scope$;
