-- Explicit in-progress state for the asynchronous/external malware scan boundary.
-- Existing attachments remain quarantined until the scanner and private-object
-- promotion both succeed. No SQL path can manufacture a clean verdict.
ALTER TABLE key_crm_attachments
  DROP CONSTRAINT IF EXISTS key_crm_attachments_state_check;

ALTER TABLE key_crm_attachments
  ADD CONSTRAINT key_crm_attachments_state_check
  CHECK (state IN ('pending','quarantined','scanning','available','rejected','deleted'));

CREATE INDEX IF NOT EXISTS key_crm_attachments_scanning_idx
  ON key_crm_attachments (verified_at, id)
  WHERE state = 'scanning';
