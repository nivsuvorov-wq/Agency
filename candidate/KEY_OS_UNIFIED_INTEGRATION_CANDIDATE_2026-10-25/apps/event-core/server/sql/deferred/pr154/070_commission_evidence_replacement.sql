-- Append-only repair path for commission basis evidence.
-- A revoked attachment remains historical; a new clean attachment may be linked
-- to the existing immutable basis without rewriting the original basis or revocation.
BEGIN;

ALTER TABLE key_finance_commission_basis_evidence
  ADD COLUMN IF NOT EXISTS link_request_id text,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_finance_commission_basis_evidence_link_request_check'
      AND conrelid='key_finance_commission_basis_evidence'::regclass
  ) THEN
    ALTER TABLE key_finance_commission_basis_evidence
      ADD CONSTRAINT key_finance_commission_basis_evidence_link_request_check
      CHECK (
        (link_request_id IS NULL OR length(btrim(link_request_id)) BETWEEN 1 AND 200)
        AND
        (idempotency_key IS NULL OR length(btrim(idempotency_key)) BETWEEN 1 AND 200)
      ) NOT VALID;
  END IF;
END;
$migration$;

CREATE UNIQUE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_link_idempotency_uq
  ON key_finance_commission_basis_evidence(linked_by,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
  basis_request_id text;
BEGIN
  SELECT deal_id,last_request_id
    INTO basis_deal_id,basis_request_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id;

  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES
    (NEW.linked_by,'finance.commission_basis.evidence_linked',
     'crm_attachment',NEW.attachment_id,'{}'::jsonb,
     jsonb_build_object(
       'commissionBasisId',NEW.commission_basis_id,
       'dealId',basis_deal_id,
       'attachmentId',NEW.attachment_id
     ),COALESCE(NEW.link_request_id,basis_request_id),NEW.created_at);

  RETURN NEW;
END;
$$;

COMMIT;
