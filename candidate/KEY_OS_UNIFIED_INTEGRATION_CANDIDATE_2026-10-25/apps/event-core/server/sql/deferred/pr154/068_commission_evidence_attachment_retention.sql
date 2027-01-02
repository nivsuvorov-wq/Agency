-- Financial evidence must be a clean attachment on the same deal.
-- Once linked, its identity, integrity state and manager-review decision cannot silently be invalidated.
-- Manager approval is separate from malware scanning and is required before financial evidence can be linked.
BEGIN;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
  basis_expected_commission numeric;
  basis_terms_ref text;
  actor_role text;
  actor_active boolean;
  active_evidence_exists boolean;
BEGIN
  SELECT deal_id,expected_commission,partner_terms_version_ref
    INTO basis_deal_id,basis_expected_commission,basis_terms_ref
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'commission_basis_evidence_basis_not_found'
      USING ERRCODE = '23503';
  END IF;
  IF basis_expected_commission IS NULL OR NULLIF(BTRIM(basis_terms_ref),'') IS NULL THEN
    RAISE EXCEPTION 'commission_basis_terms_and_amount_required'
      USING ERRCODE = '23514';
  END IF;

  SELECT role,active INTO actor_role,actor_active
  FROM key_users WHERE id=NEW.linked_by FOR SHARE;
  IF actor_active IS DISTINCT FROM true OR actor_role IS DISTINCT FROM 'manager' THEN
    RAISE EXCEPTION 'commission_basis_evidence_link_requires_active_manager'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM key_crm_attachments a
    WHERE a.id=NEW.attachment_id
      AND a.parent_type='deal' AND a.parent_id=basis_deal_id
      AND a.state='available' AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
      AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'commission_basis_evidence_requires_clean_attachment_on_same_deal'
      USING ERRCODE = '23514';
  END IF;

  IF to_regclass('public.key_finance_commission_basis_evidence_revocations') IS NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM key_finance_commission_basis_evidence e
      WHERE e.commission_basis_id=NEW.commission_basis_id
    ) INTO active_evidence_exists;
  ELSE
    EXECUTE
      'SELECT EXISTS (
         SELECT 1 FROM public.key_finance_commission_basis_evidence e
         WHERE e.commission_basis_id=$1
           AND NOT EXISTS (
             SELECT 1 FROM public.key_finance_commission_basis_evidence_revocations r
             WHERE r.commission_basis_id=e.commission_basis_id
               AND r.attachment_id=e.attachment_id
           )
       )'
      INTO active_evidence_exists USING NEW.commission_basis_id;
  END IF;
  IF active_evidence_exists THEN
    RAISE EXCEPTION 'commission_basis_active_evidence_already_linked'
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
       OR NEW.sha256_hex IS DISTINCT FROM OLD.sha256_hex
       OR NEW.scanned_at IS DISTINCT FROM OLD.scanned_at
       OR NEW.byte_size IS DISTINCT FROM OLD.byte_size
       OR NEW.review_status IS DISTINCT FROM OLD.review_status
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.review_note IS DISTINCT FROM OLD.review_note THEN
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
