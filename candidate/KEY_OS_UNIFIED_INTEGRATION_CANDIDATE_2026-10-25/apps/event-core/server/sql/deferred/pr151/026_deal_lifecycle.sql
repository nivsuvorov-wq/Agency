-- Append-only lifecycle for immutable confirmed bookings.
-- The deal row remains a historical booking fact; progress is represented by events.
BEGIN;

CREATE TABLE IF NOT EXISTS key_deal_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES key_deals(id) ON DELETE RESTRICT,
  sequence_no bigint NOT NULL CHECK (sequence_no > 0),
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  from_status text,
  to_status text NOT NULL CHECK (to_status IN (
    'booking_confirmed',
    'documents_preparation',
    'mortgage_approval',
    'contract_preparation',
    'contract_signed',
    'registration',
    'completed',
    'cancelled'
  )),
  note text,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_deal_lifecycle_actor_key_uq UNIQUE(actor_id,idempotency_key),
  CONSTRAINT key_deal_lifecycle_sequence_uq UNIQUE(deal_id,sequence_no),
  CONSTRAINT key_deal_lifecycle_initial_status_ck CHECK (
    (from_status IS NULL AND to_status='booking_confirmed') OR
    (from_status IS NOT NULL AND from_status IN (
      'booking_confirmed','documents_preparation','mortgage_approval',
      'contract_preparation','contract_signed','registration','completed','cancelled'
    ))
  )
);

CREATE INDEX IF NOT EXISTS key_deal_lifecycle_deal_created_idx
  ON key_deal_lifecycle_events(deal_id,sequence_no);

CREATE OR REPLACE FUNCTION key_deal_lifecycle_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'deal lifecycle events are append-only'
    USING ERRCODE='55000';
END;
$$;

DROP TRIGGER IF EXISTS key_deal_lifecycle_no_mutation ON key_deal_lifecycle_events;
CREATE TRIGGER key_deal_lifecycle_no_mutation
  BEFORE UPDATE OR DELETE ON key_deal_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION key_deal_lifecycle_reject_mutation();
DROP TRIGGER IF EXISTS key_deal_lifecycle_no_truncate ON key_deal_lifecycle_events;
CREATE TRIGGER key_deal_lifecycle_no_truncate
  BEFORE TRUNCATE ON key_deal_lifecycle_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_deal_lifecycle_reject_mutation();

CREATE OR REPLACE FUNCTION key_deals_seed_lifecycle()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_deal_lifecycle_events
    (deal_id,sequence_no,actor_id,from_status,to_status,note,idempotency_key,created_at)
  VALUES
    (NEW.id,1,NEW.created_by,NULL,'booking_confirmed',NULL,'booking:'||NEW.id::text,NEW.created_at);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_deals_seed_lifecycle_trigger ON key_deals;
CREATE TRIGGER key_deals_seed_lifecycle_trigger
  AFTER INSERT ON key_deals
  FOR EACH ROW EXECUTE FUNCTION key_deals_seed_lifecycle();

-- Existing immutable bookings receive their initial lifecycle event as part of migration.
INSERT INTO key_deal_lifecycle_events
  (deal_id,sequence_no,actor_id,from_status,to_status,note,idempotency_key,created_at)
SELECT d.id,1,d.created_by,NULL,'booking_confirmed',NULL,'booking:'||d.id::text,d.created_at
FROM key_deals d
WHERE NOT EXISTS (
  SELECT 1 FROM key_deal_lifecycle_events e WHERE e.deal_id=d.id
)
ON CONFLICT DO NOTHING;

COMMENT ON TABLE key_deal_lifecycle_events IS
  'Append-only progress events for an immutable confirmed booking. Current status is the latest event.';
COMMENT ON COLUMN key_deal_lifecycle_events.note IS
  'Short operational note; never copied to audit payloads. Do not store document contents or sensitive personal data.';

COMMIT;
