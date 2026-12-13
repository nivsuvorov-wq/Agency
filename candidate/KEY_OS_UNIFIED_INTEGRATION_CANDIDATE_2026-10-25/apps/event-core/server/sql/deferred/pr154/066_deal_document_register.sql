-- Per-deal document register. Requirements are manually created by agency staff;
-- no global document taxonomy or templates are seeded in the first release.
BEGIN;

CREATE TABLE IF NOT EXISTS key_deal_document_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES key_deals(id) ON DELETE RESTRICT,
  type_key text,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  is_required boolean NOT NULL,
  status text NOT NULL DEFAULT 'needed'
    CHECK (status IN ('needed','requested','received','handed_off','acknowledged')),
  responsible_employee_id uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  due_at timestamptz,
  requested_at timestamptz,
  received_at timestamptz,
  handed_off_at timestamptz,
  acknowledged_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 8 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (created_by, idempotency_key),
  CHECK (type_key IS NULL OR length(trim(type_key)) BETWEEN 1 AND 100),
  CHECK (responsible_employee_id IS NULL OR responsible_employee_id <> '00000000-0000-0000-0000-000000000000'::uuid)
);

CREATE INDEX IF NOT EXISTS key_deal_document_items_deal_status_idx
  ON key_deal_document_items(deal_id,status,created_at,id);
CREATE INDEX IF NOT EXISTS key_deal_document_items_responsible_idx
  ON key_deal_document_items(responsible_employee_id,status,due_at)
  WHERE status NOT IN ('acknowledged');

CREATE TABLE IF NOT EXISTS key_deal_document_item_attachments (
  item_id uuid NOT NULL REFERENCES key_deal_document_items(id) ON DELETE RESTRICT,
  attachment_id uuid NOT NULL REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  linked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(item_id,attachment_id)
);
CREATE INDEX IF NOT EXISTS key_deal_document_item_attachments_attachment_idx
  ON key_deal_document_item_attachments(attachment_id);

CREATE TABLE IF NOT EXISTS key_deal_document_item_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES key_deal_document_items(id) ON DELETE RESTRICT,
  sequence_no integer NOT NULL CHECK (sequence_no > 0),
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('created','status_changed','attachment_linked')),
  from_status text CHECK (from_status IS NULL OR from_status IN ('needed','requested','received','handed_off','acknowledged')),
  to_status text CHECK (to_status IS NULL OR to_status IN ('needed','requested','received','handed_off','acknowledged')),
  note text CHECK (note IS NULL OR length(note) <= 2000),
  attachment_id uuid REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 8 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(item_id,sequence_no),
  UNIQUE(actor_id,idempotency_key),
  CHECK ((event_type='created' AND from_status IS NULL AND to_status='needed' AND attachment_id IS NULL)
      OR (event_type='status_changed' AND from_status IS NOT NULL AND to_status IS NOT NULL AND attachment_id IS NULL)
      OR (event_type='attachment_linked' AND from_status IS NULL AND to_status IS NULL AND attachment_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS key_deal_document_item_events_item_idx
  ON key_deal_document_item_events(item_id,sequence_no);

CREATE OR REPLACE FUNCTION key_reject_deal_document_item_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'deal_document_item_events_are_append_only';
END;
$$;
DROP TRIGGER IF EXISTS key_deal_document_item_events_no_update_delete ON key_deal_document_item_events;
CREATE TRIGGER key_deal_document_item_events_no_update_delete
  BEFORE UPDATE OR DELETE ON key_deal_document_item_events
  FOR EACH ROW EXECUTE FUNCTION key_reject_deal_document_item_event_mutation();
DROP TRIGGER IF EXISTS key_deal_document_item_events_no_truncate ON key_deal_document_item_events;
CREATE TRIGGER key_deal_document_item_events_no_truncate
  BEFORE TRUNCATE ON key_deal_document_item_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_reject_deal_document_item_event_mutation();

COMMIT;
