-- Business approval is deliberately separate from malware scanning.
-- A clean file becomes available for controlled review, but signed-contract
-- confirmation requires a manager's explicit approval.
ALTER TABLE key_crm_attachments
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'not_ready'
    CHECK (review_status IN ('not_ready','pending','approved','rejected','changes_requested')),
  ADD COLUMN IF NOT EXISTS reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS review_note text
    CHECK (review_note IS NULL OR length(review_note) <= 1000);

ALTER TABLE key_crm_attachments
  DROP CONSTRAINT IF EXISTS key_crm_attachments_review_consistency_check;

ALTER TABLE key_crm_attachments
  ADD CONSTRAINT key_crm_attachments_review_consistency_check
  CHECK (
    (review_status IN ('not_ready','pending') AND reviewed_by IS NULL AND reviewed_at IS NULL)
    OR
    (review_status IN ('approved','rejected','changes_requested') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS key_crm_attachments_review_queue_idx
  ON key_crm_attachments (created_at DESC, id)
  WHERE state = 'available' AND review_status = 'pending';

ALTER TABLE key_crm_attachment_audit
  DROP CONSTRAINT IF EXISTS key_crm_attachment_audit_action_check;

ALTER TABLE key_crm_attachment_audit
  ADD CONSTRAINT key_crm_attachment_audit_action_check
  CHECK (action IN (
    'intent_created','verified','quarantined','scan_clean','scan_rejected',
    'download_authorized','delete_requested','storage_deleted','manager_reviewed'
  ));
