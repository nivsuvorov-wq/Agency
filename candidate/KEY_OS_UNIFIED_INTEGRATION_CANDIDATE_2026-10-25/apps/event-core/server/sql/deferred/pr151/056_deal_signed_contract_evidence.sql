-- Signed-contract evidence is attached to the existing append-only deal lifecycle event.
-- Existing historical contract_signed events remain readable; NOT VALID constraints
-- enforce the evidence contract for all new writes without rewriting historical facts.
BEGIN;

ALTER TABLE key_deal_lifecycle_events
  ADD COLUMN IF NOT EXISTS evidence_attachment_id uuid,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_deal_lifecycle_evidence_attachment_fk'
      AND conrelid='key_deal_lifecycle_events'::regclass
  ) THEN
    ALTER TABLE key_deal_lifecycle_events
      ADD CONSTRAINT key_deal_lifecycle_evidence_attachment_fk
      FOREIGN KEY (evidence_attachment_id)
      REFERENCES key_crm_attachments(id)
      ON DELETE RESTRICT
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_deal_lifecycle_signed_evidence_ck'
      AND conrelid='key_deal_lifecycle_events'::regclass
  ) THEN
    ALTER TABLE key_deal_lifecycle_events
      ADD CONSTRAINT key_deal_lifecycle_signed_evidence_ck
      CHECK (
        (to_status='contract_signed' AND evidence_attachment_id IS NOT NULL AND signed_at IS NOT NULL)
        OR
        (to_status<>'contract_signed' AND evidence_attachment_id IS NULL AND signed_at IS NULL)
      )
      NOT VALID;
  END IF;
END;
$migration$;

CREATE INDEX IF NOT EXISTS key_deal_lifecycle_evidence_attachment_idx
  ON key_deal_lifecycle_events(evidence_attachment_id)
  WHERE evidence_attachment_id IS NOT NULL;

COMMENT ON COLUMN key_deal_lifecycle_events.evidence_attachment_id IS
  'Private deal attachment reviewed by an authorized manager as evidence for contract_signed; file upload or malware scan alone is not legal confirmation.';
COMMENT ON COLUMN key_deal_lifecycle_events.signed_at IS
  'Date/time the parties signed the contract, distinct from lifecycle event created_at (manager confirmation time).';

COMMIT;
