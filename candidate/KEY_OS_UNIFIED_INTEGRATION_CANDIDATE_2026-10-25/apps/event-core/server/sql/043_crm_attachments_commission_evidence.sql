BEGIN;
CREATE TABLE public.key_crm_attachments (
  id uuid PRIMARY KEY,
  parent_type text NOT NULL CHECK (parent_type IN ('lead','contact','deal','property')),
  parent_id uuid NOT NULL,
  storage_key text NOT NULL UNIQUE,
  original_filename text NOT NULL CHECK (length(original_filename) BETWEEN 1 AND 255),
  detected_media_type text NOT NULL CHECK (detected_media_type IN ('application/pdf','image/jpeg','image/png','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  byte_size bigint NOT NULL CHECK (byte_size BETWEEN 1 AND 52428800),
  sha256_hex text CHECK (sha256_hex IS NULL OR sha256_hex ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'pending_upload' CHECK (state IN ('pending_upload','quarantined','scanning','available','rejected','deleted')),
  uploaded_by uuid NOT NULL REFERENCES public.key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  scan_provider_ref text,
  scan_result text CHECK (scan_result IS NULL OR scan_result IN ('clean','infected','error')),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  scanned_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES public.key_users(id) ON DELETE RESTRICT,
  review_status text NOT NULL DEFAULT 'not_ready' CHECK (review_status IN ('not_ready','pending','approved','rejected','changes_requested')),
  reviewed_by uuid REFERENCES public.key_users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 1000),
  CONSTRAINT key_crm_attachments_uploader_idempotency_uq UNIQUE (uploaded_by,idempotency_key),
  CONSTRAINT key_crm_attachments_available_scan_ck CHECK (state <> 'available' OR (scan_result='clean' AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL AND review_status <> 'not_ready')),
  CONSTRAINT key_crm_attachments_deleted_actor_ck CHECK ((state='deleted' AND deleted_at IS NOT NULL AND deleted_by IS NOT NULL) OR (state<>'deleted' AND deleted_at IS NULL AND deleted_by IS NULL)),
  CONSTRAINT key_crm_attachments_review_actor_ck CHECK ((review_status IN ('not_ready','pending') AND reviewed_by IS NULL AND reviewed_at IS NULL) OR (review_status IN ('approved','rejected','changes_requested') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
  CONSTRAINT key_crm_attachments_review_scan_ck CHECK (review_status NOT IN ('approved','rejected','changes_requested') OR (scan_result='clean' AND sha256_hex IS NOT NULL AND scanned_at IS NOT NULL))
);
CREATE INDEX key_crm_attachments_parent_created_idx ON public.key_crm_attachments(parent_type,parent_id,created_at DESC);
CREATE INDEX key_crm_attachments_scan_queue_idx ON public.key_crm_attachments(created_at,id) WHERE state IN ('pending_upload','quarantined');
CREATE INDEX key_crm_attachments_review_queue_idx ON public.key_crm_attachments(created_at,id) WHERE state='available' AND review_status='pending';

CREATE TABLE public.key_crm_attachment_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attachment_id uuid NOT NULL REFERENCES public.key_crm_attachments(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES public.key_users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('upload_intent_created','upload_verified','scan_started','scan_completed','scan_rejected','manager_reviewed','download_authorized','delete_requested','delete_completed')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details)='object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX key_crm_attachment_audit_attachment_created_idx ON public.key_crm_attachment_audit(attachment_id,created_at DESC);

CREATE FUNCTION public.key_crm_attachment_audit_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN RAISE EXCEPTION 'crm_attachment_audit_is_append_only'; END;
$fn$;
CREATE TRIGGER key_crm_attachment_audit_no_update_delete BEFORE UPDATE OR DELETE ON public.key_crm_attachment_audit FOR EACH ROW EXECUTE FUNCTION public.key_crm_attachment_audit_reject_mutation();
CREATE TRIGGER key_crm_attachment_audit_no_truncate BEFORE TRUNCATE ON public.key_crm_attachment_audit FOR EACH STATEMENT EXECUTE FUNCTION public.key_crm_attachment_audit_reject_mutation();

CREATE FUNCTION public.key_crm_attachment_state_transition_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.state IS DISTINCT FROM OLD.state THEN
    IF NEW.state='scanning' AND OLD.state NOT IN ('pending_upload','quarantined') THEN RAISE EXCEPTION 'crm_attachment_invalid_scan_transition';
    ELSIF NEW.state='available' AND OLD.state<>'scanning' THEN RAISE EXCEPTION 'crm_attachment_available_requires_scan';
    ELSIF NEW.state IN ('quarantined','rejected') AND OLD.state<>'scanning' THEN RAISE EXCEPTION 'crm_attachment_scan_result_requires_claim';
    ELSIF NEW.state='deleted' AND OLD.state NOT IN ('pending_upload','quarantined','rejected','available') THEN RAISE EXCEPTION 'crm_attachment_invalid_delete_transition';
    END IF;
  END IF;
  IF OLD.state='available' AND (NEW.scan_result IS DISTINCT FROM OLD.scan_result OR NEW.sha256_hex IS DISTINCT FROM OLD.sha256_hex OR NEW.scanned_at IS DISTINCT FROM OLD.scanned_at) THEN
    RAISE EXCEPTION 'crm_attachment_scan_evidence_is_immutable';
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_crm_attachment_state_transition_guard BEFORE UPDATE OF state,scan_result,sha256_hex,scanned_at ON public.key_crm_attachments FOR EACH ROW EXECUTE FUNCTION public.key_crm_attachment_state_transition_guard();

CREATE FUNCTION public.key_crm_attachment_review_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
BEGIN
  IF NEW.review_status IS NOT DISTINCT FROM OLD.review_status AND NEW.reviewed_by IS NOT DISTINCT FROM OLD.reviewed_by AND NEW.reviewed_at IS NOT DISTINCT FROM OLD.reviewed_at THEN RETURN NEW; END IF;
  IF OLD.review_status='not_ready' AND NEW.review_status='pending' THEN
    IF NEW.state<>'available' OR NEW.scan_result<>'clean' OR NEW.sha256_hex IS NULL OR NEW.scanned_at IS NULL OR NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL THEN
      RAISE EXCEPTION 'crm_attachment_pending_review_requires_clean_scan';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.review_status<>'pending' OR NEW.review_status NOT IN ('approved','rejected','changes_requested') THEN RAISE EXCEPTION 'crm_attachment_invalid_review_transition'; END IF;
  IF NEW.state<>'available' OR NEW.scan_result<>'clean' OR NEW.sha256_hex IS NULL OR NEW.scanned_at IS NULL THEN RAISE EXCEPTION 'crm_attachment_review_requires_clean_available_file'; END IF;
  IF NEW.reviewed_by IS NULL OR NEW.reviewed_at IS NULL OR NOT EXISTS (SELECT 1 FROM public.key_users u WHERE u.id=NEW.reviewed_by AND u.role='manager' AND u.active=true) THEN
    RAISE EXCEPTION 'crm_attachment_review_requires_active_manager';
  END IF;
  IF NEW.review_status IN ('rejected','changes_requested') AND NULLIF(BTRIM(NEW.review_note),'') IS NULL THEN RAISE EXCEPTION 'crm_attachment_review_note_required'; END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_crm_attachment_review_guard BEFORE UPDATE OF review_status,reviewed_by,reviewed_at ON public.key_crm_attachments FOR EACH ROW EXECUTE FUNCTION public.key_crm_attachment_review_guard();

CREATE TABLE public.key_finance_commission_basis_evidence (
  commission_basis_id uuid NOT NULL REFERENCES public.key_finance_commission_bases(id) ON DELETE RESTRICT,
  attachment_id uuid NOT NULL REFERENCES public.key_crm_attachments(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES public.key_users(id) ON DELETE RESTRICT,
  linked_at timestamptz NOT NULL DEFAULT now(),
  request_id text NOT NULL CHECK (length(request_id) BETWEEN 1 AND 200),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  PRIMARY KEY (commission_basis_id,attachment_id),
  CONSTRAINT key_finance_commission_basis_evidence_linker_idempotency_uq UNIQUE (linked_by,idempotency_key)
);
CREATE INDEX key_finance_commission_basis_evidence_attachment_idx ON public.key_finance_commission_basis_evidence(attachment_id);

CREATE TABLE public.key_finance_commission_basis_evidence_revocations (
  commission_basis_id uuid NOT NULL,
  attachment_id uuid NOT NULL,
  revoked_by uuid NOT NULL REFERENCES public.key_users(id) ON DELETE RESTRICT,
  reason_code text NOT NULL CHECK (reason_code IN ('incorrect_document','replaced','expired','duplicate','other')),
  revoked_at timestamptz NOT NULL DEFAULT now(),
  request_id text NOT NULL CHECK (length(request_id) BETWEEN 1 AND 200),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  PRIMARY KEY (commission_basis_id,attachment_id),
  CONSTRAINT key_finance_commission_basis_evidence_revocation_fk FOREIGN KEY (commission_basis_id,attachment_id) REFERENCES public.key_finance_commission_basis_evidence(commission_basis_id,attachment_id) ON DELETE RESTRICT,
  CONSTRAINT key_finance_commission_basis_evidence_revoker_idempotency_uq UNIQUE (revoked_by,idempotency_key)
);
CREATE INDEX key_finance_commission_basis_evidence_revocations_basis_idx ON public.key_finance_commission_basis_evidence_revocations(commission_basis_id,revoked_at DESC);

CREATE FUNCTION public.key_finance_commission_basis_evidence_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_deal_id uuid; v_expected_commission numeric; v_terms_ref text;
BEGIN
  SELECT b.deal_id,b.expected_commission,b.partner_terms_version_ref INTO v_deal_id,v_expected_commission,v_terms_ref
  FROM public.key_finance_commission_bases b WHERE b.id=NEW.commission_basis_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_not_found'; END IF;
  IF v_expected_commission IS NULL OR NULLIF(BTRIM(v_terms_ref),'') IS NULL THEN RAISE EXCEPTION 'commission_basis_terms_and_amount_required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.key_users u WHERE u.id=NEW.linked_by AND u.role='manager' AND u.active=true) THEN RAISE EXCEPTION 'commission_basis_evidence_link_requires_active_manager'; END IF;
  PERFORM 1 FROM public.key_crm_attachments a
  WHERE a.id=NEW.attachment_id AND a.parent_type='deal' AND a.parent_id=v_deal_id
    AND a.state='available' AND a.scan_result='clean' AND a.sha256_hex IS NOT NULL AND a.scanned_at IS NOT NULL
    AND a.review_status='approved' AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
  FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_evidence_requires_same_deal_manager_reviewed_attachment'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.key_finance_commission_basis_evidence e
    WHERE e.commission_basis_id=NEW.commission_basis_id
      AND NOT EXISTS (SELECT 1 FROM public.key_finance_commission_basis_evidence_revocations r WHERE r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id)
  ) THEN RAISE EXCEPTION 'commission_basis_active_evidence_already_linked'; END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_evidence_validate BEFORE INSERT ON public.key_finance_commission_basis_evidence FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_validate();

CREATE FUNCTION public.key_finance_commission_basis_evidence_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_deal_id uuid;
BEGIN
  SELECT b.deal_id INTO v_deal_id FROM public.key_finance_commission_bases b WHERE b.id=NEW.commission_basis_id;
  INSERT INTO public.key_audit_events(actor_type,actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES ('employee',NEW.linked_by,'finance.commission_basis.evidence_linked','finance_commission_basis',NEW.commission_basis_id,'{}'::jsonb,
    jsonb_build_object('dealId',v_deal_id,'attachmentId',NEW.attachment_id),NEW.request_id,NEW.linked_at);
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_evidence_audit AFTER INSERT ON public.key_finance_commission_basis_evidence FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_audit();

CREATE FUNCTION public.key_finance_commission_basis_evidence_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN RAISE EXCEPTION 'commission_basis_evidence_is_append_only'; END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_evidence_no_update_delete BEFORE UPDATE OR DELETE ON public.key_finance_commission_basis_evidence FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_reject_mutation();
CREATE TRIGGER key_finance_commission_basis_evidence_no_truncate BEFORE TRUNCATE ON public.key_finance_commission_basis_evidence FOR EACH STATEMENT EXECUTE FUNCTION public.key_finance_commission_basis_evidence_reject_mutation();

CREATE FUNCTION public.key_finance_commission_basis_evidence_revocation_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
BEGIN
  PERFORM 1 FROM public.key_finance_commission_bases b WHERE b.id=NEW.commission_basis_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_not_found'; END IF;
  PERFORM 1 FROM public.key_finance_commission_basis_evidence e WHERE e.commission_basis_id=NEW.commission_basis_id AND e.attachment_id=NEW.attachment_id FOR SHARE;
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
CREATE TRIGGER key_finance_commission_basis_evidence_revocation_validate BEFORE INSERT ON public.key_finance_commission_basis_evidence_revocations FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_revocation_validate();

CREATE FUNCTION public.key_finance_commission_basis_evidence_revocation_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_deal_id uuid;
BEGIN
  SELECT b.deal_id INTO v_deal_id FROM public.key_finance_commission_bases b WHERE b.id=NEW.commission_basis_id;
  INSERT INTO public.key_audit_events(actor_type,actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES ('employee',NEW.revoked_by,'finance.commission_basis.evidence_revoked','finance_commission_basis',NEW.commission_basis_id,
    jsonb_build_object('dealId',v_deal_id,'attachmentId',NEW.attachment_id),
    jsonb_build_object('dealId',v_deal_id,'attachmentId',NEW.attachment_id),NEW.request_id,NEW.revoked_at);
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_evidence_revocation_audit AFTER INSERT ON public.key_finance_commission_basis_evidence_revocations FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_revocation_audit();

CREATE FUNCTION public.key_finance_commission_basis_evidence_revocation_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN RAISE EXCEPTION 'commission_basis_evidence_revocations_are_append_only'; END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_evidence_revocations_no_update_delete BEFORE UPDATE OR DELETE ON public.key_finance_commission_basis_evidence_revocations FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_evidence_revocation_reject_mutation();
CREATE TRIGGER key_finance_commission_basis_evidence_revocations_no_truncate BEFORE TRUNCATE ON public.key_finance_commission_basis_evidence_revocations FOR EACH STATEMENT EXECUTE FUNCTION public.key_finance_commission_basis_evidence_revocation_reject_mutation();

CREATE FUNCTION public.key_finance_commission_basis_confirmation_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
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
    FOR SHARE OF e,a;
    IF NOT FOUND THEN RAISE EXCEPTION 'commission_basis_confirmation_requires_active_reviewed_attachment'; END IF;
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_finance_commission_basis_confirmation_guard BEFORE INSERT OR UPDATE OF expected_commission_confirmed ON public.key_finance_commission_bases FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_basis_confirmation_guard();

CREATE FUNCTION public.key_finance_commission_receipt_evidence_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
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
  FOR SHARE OF e,a;
  IF NOT FOUND THEN RAISE EXCEPTION 'commission_receipt_requires_active_manager_reviewed_attachment'; END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_finance_commission_receipt_evidence_guard BEFORE INSERT ON public.key_finance_movements FOR EACH ROW EXECUTE FUNCTION public.key_finance_commission_receipt_evidence_guard();

CREATE FUNCTION public.key_crm_attachment_commission_evidence_retention_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
BEGIN
  IF EXISTS (SELECT 1 FROM public.key_finance_commission_basis_evidence e WHERE e.attachment_id=OLD.id) THEN
    RAISE EXCEPTION 'commission_basis_evidence_attachment_is_immutable';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER key_crm_attachment_commission_evidence_retention_guard BEFORE UPDATE OR DELETE ON public.key_crm_attachments FOR EACH ROW EXECUTE FUNCTION public.key_crm_attachment_commission_evidence_retention_guard();

COMMENT ON TABLE public.key_crm_attachments IS 'Private attachments. Availability requires a clean server-side scan; commission evidence additionally requires manager review.';
COMMENT ON TABLE public.key_finance_commission_basis_evidence IS 'Append-only link from a commission basis to a same-deal attachment with clean scan and manager approval.';
COMMENT ON TABLE public.key_finance_commission_basis_evidence_revocations IS 'Append-only revocations; revoked evidence remains historical and cannot satisfy commission receipt evidence.';
COMMENT ON FUNCTION public.key_finance_commission_receipt_evidence_guard() IS 'Fail-closed database gate for commission receipts: requires a confirmed basis and active manager-reviewed attachment evidence.';
COMMIT;
