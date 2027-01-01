-- Commission confirmation requires a real, clean attachment on the same deal.
-- This is an agency evidence link, not a legal review or approval workflow.
BEGIN;

ALTER TABLE key_finance_commission_bases
  ADD CONSTRAINT key_finance_commission_basis_must_be_confirmed_ck
  CHECK (expected_commission_confirmed = true) NOT VALID;

-- Normalize the lifecycle evidence FK introduced by migration 056.
-- Remove only the duplicate auto-generated FK before retaining the stable named FK.
ALTER TABLE key_deal_lifecycle_events
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_events_evidence_attachment_id_fkey;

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
      ON DELETE RESTRICT NOT VALID;
  END IF;
END;
$migration$;

CREATE TABLE IF NOT EXISTS key_finance_commission_basis_evidence (
  commission_basis_id uuid NOT NULL
    REFERENCES key_finance_commission_bases(id) ON DELETE RESTRICT,
  attachment_id uuid NOT NULL
    REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commission_basis_id, attachment_id)
);

CREATE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_attachment_idx
  ON key_finance_commission_basis_evidence(attachment_id);

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
BEGIN
  SELECT deal_id INTO basis_deal_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id
  FOR SHARE;

  IF basis_deal_id IS NULL THEN
    RAISE EXCEPTION 'commission_basis_evidence_basis_not_found'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM key_crm_attachments a
    WHERE a.id=NEW.attachment_id
      AND a.parent_type='deal'
      AND a.parent_id=basis_deal_id
      AND a.state='available'
      AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL
      AND a.scanned_at IS NOT NULL
      AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL
      AND a.reviewed_at IS NOT NULL
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'commission_basis_evidence_requires_clean_attachment_on_same_deal'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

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
     ),basis_request_id,NEW.created_at);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'commission_basis_evidence_is_append_only'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_validate_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_validate_trigger
  BEFORE INSERT ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_validate();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_audit_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_audit_trigger
  AFTER INSERT ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_audit();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_no_mutation_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_no_mutation_trigger
  BEFORE UPDATE OR DELETE ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_reject_mutation();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_no_truncate_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_commission_basis_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_commission_basis_evidence_reject_mutation();

COMMIT;
