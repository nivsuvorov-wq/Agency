-- Developer legal teams own legal document processing. A manager-confirmed
-- contract_signed event records the agency's commercial milestone; a copied
-- contract file is optional evidence, not a prerequisite for marking the deal won.
BEGIN;

ALTER TABLE key_deal_lifecycle_events
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_signed_evidence_ck;

ALTER TABLE key_deal_lifecycle_events
  ADD CONSTRAINT key_deal_lifecycle_signed_evidence_ck
  CHECK (
    (to_status='contract_signed' AND signed_at IS NOT NULL)
    OR
    (to_status<>'contract_signed' AND evidence_attachment_id IS NULL AND signed_at IS NULL)
  )
  NOT VALID;

COMMENT ON COLUMN key_deal_lifecycle_events.evidence_attachment_id IS
  'Optional private attachment retained by the agency as supporting evidence for a manager-confirmed contract_signed milestone; it is not a legal review requirement.';

COMMENT ON COLUMN key_deal_lifecycle_events.signed_at IS
  'Date/time the parties signed the contract, distinct from lifecycle event created_at (agency manager confirmation time).';

COMMIT;
