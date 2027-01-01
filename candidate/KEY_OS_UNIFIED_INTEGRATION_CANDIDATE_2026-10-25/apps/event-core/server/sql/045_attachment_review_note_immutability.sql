BEGIN;

-- A review decision and its note form one immutable manager-authored record.
-- Include review_note in the guarded UPDATE column list so direct SQL cannot
-- alter the note while leaving the decision actor and timestamp unchanged.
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
