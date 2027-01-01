BEGIN;

-- A review decision and its note form one immutable manager-authored record.
-- The trigger must fire for note-only updates, and the transition function must
-- distinguish those updates from an unchanged review record.
CREATE OR REPLACE FUNCTION public.key_crm_attachment_review_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF NEW.review_status IS NOT DISTINCT FROM OLD.review_status
     AND NEW.reviewed_by IS NOT DISTINCT FROM OLD.reviewed_by
     AND NEW.reviewed_at IS NOT DISTINCT FROM OLD.reviewed_at
     AND NEW.review_note IS NOT DISTINCT FROM OLD.review_note THEN RETURN NEW; END IF;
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

DROP TRIGGER IF EXISTS key_crm_attachment_review_guard
  ON public.key_crm_attachments;

CREATE TRIGGER key_crm_attachment_review_guard
  BEFORE UPDATE OF review_status,reviewed_by,reviewed_at,review_note
  ON public.key_crm_attachments
  FOR EACH ROW
  EXECUTE FUNCTION public.key_crm_attachment_review_guard();

COMMENT ON TRIGGER key_crm_attachment_review_guard
  ON public.key_crm_attachments IS
  'Enforces one-way manager review transitions and prevents review-note-only mutation.';

COMMIT;
