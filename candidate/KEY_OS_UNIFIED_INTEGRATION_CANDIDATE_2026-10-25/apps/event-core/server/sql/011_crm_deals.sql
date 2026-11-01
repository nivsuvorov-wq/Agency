-- Canonical CRM booking/deal identity shared by CRM and Finance.
-- This is an internal schema migration only: no HTTP routes are mounted and no
-- production database or real customer data is touched.
BEGIN;

CREATE TABLE IF NOT EXISTS key_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  booking_agent_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  booked_at timestamptz NOT NULL,
  project_ref text,
  property_ref text,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_deals_lead_contact_fk
    FOREIGN KEY (lead_id, contact_id)
    REFERENCES key_leads(lead_id, contact_id)
    ON DELETE RESTRICT,
  CONSTRAINT key_deals_idempotency_key_nonempty_check
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  CONSTRAINT key_deals_created_by_idempotency_uq
    UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_deals_booking_agent_booked_at_idx
  ON key_deals(booking_agent_id, booked_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS key_deals_lead_booked_at_idx
  ON key_deals(lead_id, booked_at DESC, id DESC);

COMMENT ON TABLE key_deals IS
  'Canonical CRM booking identity. One row per confirmed booking; referenced by Finance. No lifecycle or money facts are stored here.';
COMMENT ON COLUMN key_deals.booking_agent_id IS
  'Immutable agent who completed the booking; distinct from created_by and later lead assignment.';
COMMENT ON COLUMN key_deals.created_by IS
  'Trusted server-side employee actor who recorded this booking; never accepted from an untrusted request payload.';
COMMENT ON COLUMN key_deals.idempotency_key IS
  'Caller-supplied request key scoped to created_by; unique retries must resolve to this same deal in the command repository.';

-- Every booking creation is audited in the same transaction. Store identifiers
-- and booking time only; never copy client PII, notes, or document contents.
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
        'bookedAt', NEW.booked_at
      ),
      NEW.idempotency_key,
      NEW.created_at
    );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_deals_audit_insert_trigger ON key_deals;
CREATE TRIGGER key_deals_audit_insert_trigger
  AFTER INSERT ON key_deals
  FOR EACH ROW EXECUTE FUNCTION key_deals_audit_insert();

-- A confirmed booking is an immutable historical fact in the first slice.
-- No correction or cancellation command is exposed until its separate policy,
-- permission, evidence and compensating-event workflow has been approved.
CREATE OR REPLACE FUNCTION key_deals_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'confirmed deal is immutable; use an approved correction workflow'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_deals_no_row_mutation ON key_deals;
CREATE TRIGGER key_deals_no_row_mutation
  BEFORE UPDATE OR DELETE ON key_deals
  FOR EACH ROW EXECUTE FUNCTION key_deals_reject_mutation();

DROP TRIGGER IF EXISTS key_deals_no_truncate ON key_deals;
CREATE TRIGGER key_deals_no_truncate
  BEFORE TRUNCATE ON key_deals
  FOR EACH STATEMENT EXECUTE FUNCTION key_deals_reject_mutation();

COMMIT;
