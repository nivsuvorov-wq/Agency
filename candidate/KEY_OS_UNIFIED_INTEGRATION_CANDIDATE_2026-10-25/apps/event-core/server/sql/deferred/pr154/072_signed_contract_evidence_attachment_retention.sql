-- Preserve the identity and integrity of any attachment recorded as signed-contract evidence.
-- A contract copy is required for contract_signed; its bytes and trust attributes remain immutable.
BEGIN;

CREATE OR REPLACE FUNCTION key_deal_signed_evidence_attachment_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM key_deal_lifecycle_events e
    WHERE e.evidence_attachment_id=OLD.id
  ) THEN
    IF TG_OP='DELETE' THEN
      RAISE EXCEPTION 'signed_contract_evidence_attachment_retention_required'
        USING ERRCODE = '55000';
    END IF;

    IF NEW.parent_type IS DISTINCT FROM OLD.parent_type
       OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
       OR NEW.storage_key IS DISTINCT FROM OLD.storage_key
       OR NEW.original_filename IS DISTINCT FROM OLD.original_filename
       OR NEW.detected_media_type IS DISTINCT FROM OLD.detected_media_type
       OR NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by
       OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.state IS DISTINCT FROM 'available'
       OR NEW.scan_result IS DISTINCT FROM 'clean'
       OR NEW.sha256_hex IS DISTINCT FROM OLD.sha256_hex
       OR NEW.scanned_at IS DISTINCT FROM OLD.scanned_at
       OR NEW.byte_size IS DISTINCT FROM OLD.byte_size
       OR NEW.review_status IS DISTINCT FROM OLD.review_status
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.review_note IS DISTINCT FROM OLD.review_note THEN
      RAISE EXCEPTION 'signed_contract_evidence_attachment_is_locked'
        USING ERRCODE = '55000';
    END IF;
  END IF;

  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_deal_signed_evidence_attachment_guard_trigger
  ON key_crm_attachments;
CREATE TRIGGER key_deal_signed_evidence_attachment_guard_trigger
  BEFORE UPDATE OR DELETE ON key_crm_attachments
  FOR EACH ROW EXECUTE FUNCTION key_deal_signed_evidence_attachment_guard();

COMMIT;
