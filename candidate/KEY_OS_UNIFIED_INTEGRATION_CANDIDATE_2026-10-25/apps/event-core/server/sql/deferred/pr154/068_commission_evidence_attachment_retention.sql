-- Financial evidence must be a clean attachment on the same deal.
-- Once linked, its identity, clean scan, and manager approval cannot silently be invalidated.
-- Manager revocation is recorded separately in migration 069; a replacement must be separately reviewed.
BEGIN;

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

CREATE OR REPLACE FUNCTION key_finance_commission_evidence_attachment_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM key_finance_commission_basis_evidence e
    WHERE e.attachment_id=OLD.id
  ) THEN
    IF TG_OP='DELETE' THEN
      RAISE EXCEPTION 'commission_basis_evidence_attachment_retention_required'
        USING ERRCODE = '55000';
    END IF;

    IF NEW.parent_type IS DISTINCT FROM OLD.parent_type
       OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
       OR NEW.storage_key IS DISTINCT FROM OLD.storage_key
       OR NEW.state IS DISTINCT FROM 'available'
       OR NEW.scan_result IS DISTINCT FROM 'clean'
       OR NEW.review_status IS DISTINCT FROM 'approved'
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.review_note IS DISTINCT FROM OLD.review_note
       OR NEW.sha256_hex IS DISTINCT FROM OLD.sha256_hex
       OR NEW.scanned_at IS DISTINCT FROM OLD.scanned_at
       OR NEW.byte_size IS DISTINCT FROM OLD.byte_size THEN
      RAISE EXCEPTION 'commission_basis_evidence_attachment_is_locked'
        USING ERRCODE = '55000';
    END IF;
  END IF;

  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_finance_commission_evidence_attachment_guard_trigger
  ON key_crm_attachments;
CREATE TRIGGER key_finance_commission_evidence_attachment_guard_trigger
  BEFORE UPDATE OR DELETE ON key_crm_attachments
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_evidence_attachment_guard();

COMMIT;
