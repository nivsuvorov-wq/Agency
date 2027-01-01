BEGIN;

-- Evidence-link and revocation rows are append-only and cannot be updated.
-- Link, confirmation and revocation commands serialize on the commission-basis row.
-- Lock mutable attachment rows only; do not require UPDATE privilege on immutable evidence tables.

CREATE OR REPLACE FUNCTION public.key_finance_commission_basis_evidence_revocation_validate() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  PERFORM 1 FROM public.key_finance_commission_bases b WHERE b.id=NEW.commission_basis_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_not_found'; END IF;
  PERFORM 1 FROM public.key_finance_commission_basis_evidence e
    WHERE e.commission_basis_id=NEW.commission_basis_id AND e.attachment_id=NEW.attachment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_evidence_link_not_found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.key_users u WHERE u.id=NEW.revoked_by AND u.role='manager' AND u.active=true) THEN
    RAISE EXCEPTION 'commission_basis_evidence_revoke_requires_active_manager';
  END IF;
  IF EXISTS (SELECT 1 FROM public.key_finance_commission_basis_evidence_revocations r WHERE r.commission_basis_id=NEW.commission_basis_id AND r.attachment_id=NEW.attachment_id) THEN
    RAISE EXCEPTION 'commission_basis_evidence_already_revoked';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.key_finance_commission_basis_confirmation_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.expected_commission_confirmed=true THEN
    IF NOT EXISTS (SELECT 1 FROM public.key_users u WHERE u.id=NEW.updated_by AND u.role='manager' AND u.active=true) THEN
      RAISE EXCEPTION 'commission_basis_confirmation_requires_active_manager';
    END IF;
    IF NEW.expected_commission IS NULL OR COALESCE(cardinality(NEW.evidence_refs),0)=0 OR NULLIF(BTRIM(NEW.partner_terms_version_ref),'') IS NULL THEN
      RAISE EXCEPTION 'commission_basis_confirmation_requires_terms_and_evidence';
    END IF;
    PERFORM 1 FROM public.key_finance_commission_basis_evidence e
    JOIN public.key_crm_attachments a ON a.id=e.attachment_id
    WHERE e.commission_basis_id=NEW.id AND ('attachment:'||e.attachment_id::text)=ANY(NEW.evidence_refs)
      AND a.parent_type='deal' AND a.parent_id=NEW.deal_id AND a.state='available' AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.key_finance_commission_basis_evidence_revocations r WHERE r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id)
    FOR SHARE OF a;
    IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_confirmation_requires_active_reviewed_attachment'; END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.key_finance_commission_receipt_evidence_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE v_basis_id uuid; v_confirmed boolean; v_evidence_refs text[]; v_terms_ref text;
BEGIN
  IF NEW.movement_type<>'commission_receipt' THEN RETURN NEW; END IF;
  IF NEW.deal_id IS NULL THEN RAISE EXCEPTION 'commission_receipt_requires_deal'; END IF;
  SELECT b.id,b.expected_commission_confirmed,b.evidence_refs,b.partner_terms_version_ref INTO v_basis_id,v_confirmed,v_evidence_refs,v_terms_ref
  FROM public.key_finance_commission_bases b WHERE b.deal_id=NEW.deal_id FOR SHARE;
  IF NOT FOUND OR v_confirmed IS DISTINCT FROM true OR COALESCE(cardinality(v_evidence_refs),0)=0 OR NULLIF(BTRIM(v_terms_ref),'') IS NULL THEN
    RAISE EXCEPTION 'commission_receipt_requires_confirmed_basis';
  END IF;
  PERFORM 1 FROM public.key_finance_commission_basis_evidence e
  JOIN public.key_crm_attachments a ON a.id=e.attachment_id
  WHERE e.commission_basis_id=v_basis_id AND ('attachment:'||e.attachment_id::text)=ANY(v_evidence_refs)
    AND a.parent_type='deal' AND a.parent_id=NEW.deal_id AND a.state='available' AND a.scan_result='clean'
    AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL AND a.review_status='approved'
    AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.key_finance_commission_basis_evidence_revocations r WHERE r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id)
  FOR SHARE OF a;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_receipt_requires_active_manager_reviewed_attachment'; END IF;
  RETURN NEW;
END;
$fn$;

COMMIT;
