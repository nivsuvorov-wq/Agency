-- KEY OS canonical migration 041: append-only lifecycle for developer-confirmed bookings.
-- The booking row remains immutable; lifecycle state is the latest ordered event.
CREATE TABLE key_deal_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES key_deals(id) ON DELETE RESTRICT,
  sequence_no bigint NOT NULL CHECK (sequence_no > 0),
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  from_status text,
  to_status text NOT NULL CHECK (to_status IN (
    'booking_confirmed','documents_preparation','documents_requested','documents_received',
    'documents_handed_to_developer','mortgage_approval','contract_preparation',
    'contract_signed','registration','completed','cancelled'
  )),
  note text,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  evidence_attachment_id uuid REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_deal_lifecycle_actor_key_uq UNIQUE(actor_id,idempotency_key),
  CONSTRAINT key_deal_lifecycle_sequence_uq UNIQUE(deal_id,sequence_no),
  CONSTRAINT key_deal_lifecycle_from_status_ck CHECK (
    (from_status IS NULL AND to_status='booking_confirmed') OR
    (from_status IS NOT NULL AND from_status IN (
      'booking_confirmed','documents_preparation','documents_requested','documents_received',
      'documents_handed_to_developer','mortgage_approval','contract_preparation',
      'contract_signed','registration','completed','cancelled'
    ))
  ),
  CONSTRAINT key_deal_lifecycle_signed_evidence_ck CHECK (
    (to_status='contract_signed' AND signed_at IS NOT NULL) OR
    (to_status<>'contract_signed' AND signed_at IS NULL AND evidence_attachment_id IS NULL)
  )
);
CREATE INDEX key_deal_lifecycle_deal_sequence_idx ON key_deal_lifecycle_events(deal_id,sequence_no DESC);
CREATE INDEX key_deal_lifecycle_evidence_attachment_idx ON key_deal_lifecycle_events(evidence_attachment_id) WHERE evidence_attachment_id IS NOT NULL;

CREATE FUNCTION key_deal_lifecycle_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'deal lifecycle events are append-only' USING ERRCODE='55000';
END;
$$;
CREATE TRIGGER key_deal_lifecycle_no_mutation
  BEFORE UPDATE OR DELETE ON key_deal_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION key_deal_lifecycle_reject_mutation();
CREATE TRIGGER key_deal_lifecycle_no_truncate
  BEFORE TRUNCATE ON key_deal_lifecycle_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_deal_lifecycle_reject_mutation();

CREATE FUNCTION key_deals_seed_lifecycle()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_deal_lifecycle_events
    (deal_id,sequence_no,actor_id,from_status,to_status,note,idempotency_key,created_at)
  VALUES (NEW.id,1,NEW.created_by,NULL,'booking_confirmed',NULL,'booking:'||NEW.id::text,NEW.created_at);
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_deals_seed_lifecycle_trigger
  AFTER INSERT ON key_deals FOR EACH ROW EXECUTE FUNCTION key_deals_seed_lifecycle();

INSERT INTO key_deal_lifecycle_events
  (deal_id,sequence_no,actor_id,from_status,to_status,note,idempotency_key,created_at)
SELECT d.id,1,d.created_by,NULL,'booking_confirmed',NULL,'booking:'||d.id::text,d.created_at
FROM key_deals d
WHERE NOT EXISTS (SELECT 1 FROM key_deal_lifecycle_events e WHERE e.deal_id=d.id);
COMMENT ON TABLE key_deal_lifecycle_events IS 'Append-only operational lifecycle for immutable developer-confirmed bookings.';
COMMENT ON COLUMN key_deal_lifecycle_events.note IS 'Short operational note; never copied to audit payloads; do not store document contents or sensitive personal data.';
