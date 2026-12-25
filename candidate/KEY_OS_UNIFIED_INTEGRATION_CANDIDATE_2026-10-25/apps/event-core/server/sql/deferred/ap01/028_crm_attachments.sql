-- KEY OS AP-01 canonical CRM attachment metadata migration 028.
-- Consolidates donor migrations 034 (metadata/audit), 058 (scanning state),
-- and 059 (optional manager review) into one ordered, runner-owned migration.
-- File bytes remain in private object storage; PostgreSQL stores metadata only.
-- No outer BEGIN/COMMIT: the canonical migration runner owns the transaction.

CREATE TABLE key_crm_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_type text NOT NULL CHECK (parent_type IN ('lead','contact','deal','property')),
  parent_id uuid NOT NULL,
  storage_key text NOT NULL UNIQUE,
  original_filename text NOT NULL CHECK (length(original_filename) BETWEEN 1 AND 255),
  detected_media_type text,
  byte_size bigint CHECK (byte_size IS NULL OR byte_size BETWEEN 0 AND 52428800),
  sha256_hex text CHECK (sha256_hex IS NULL OR sha256_hex ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','quarantined','scanning','available','rejected','deleted')),
  uploaded_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  scan_provider_ref text,
  scan_result text CHECK (scan_result IS NULL OR scan_result IN ('clean','infected','error')),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  scanned_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  review_status text NOT NULL DEFAULT 'not_ready'
    CHECK (review_status IN ('not_ready','pending','approved','rejected','changes_requested')),
  reviewed_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 1000),
  CONSTRAINT key_crm_attachments_uploader_idempotency_uq UNIQUE (uploaded_by, idempotency_key),
  CONSTRAINT key_crm_attachments_available_evidence_check CHECK (
    state <> 'available' OR
    (byte_size IS NOT NULL AND sha256_hex IS NOT NULL AND scan_result = 'clean' AND scanned_at IS NOT NULL)
  ),
  CONSTRAINT key_crm_attachments_deleted_tombstone_check CHECK (
    state <> 'deleted' OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL)
  ),
  CONSTRAINT key_crm_attachments_review_consistency_check CHECK (
    (review_status IN ('not_ready','pending') AND reviewed_by IS NULL AND reviewed_at IS NULL)
    OR
    (review_status IN ('approved','rejected','changes_requested') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

CREATE INDEX key_crm_attachments_parent_idx
  ON key_crm_attachments (parent_type, parent_id, created_at DESC)
  WHERE state <> 'deleted';

CREATE INDEX key_crm_attachments_pending_idx
  ON key_crm_attachments (created_at)
  WHERE state IN ('pending','quarantined');

CREATE INDEX key_crm_attachments_scanning_idx
  ON key_crm_attachments (verified_at, id)
  WHERE state = 'scanning';

CREATE INDEX key_crm_attachments_review_queue_idx
  ON key_crm_attachments (created_at DESC, id)
  WHERE state = 'available' AND review_status = 'pending';

CREATE TABLE key_crm_attachment_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attachment_id uuid NOT NULL REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN (
    'intent_created','verified','quarantined','scan_clean','scan_rejected',
    'download_authorized','delete_requested','storage_deleted','manager_reviewed'
  )),
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX key_crm_attachment_audit_attachment_idx
  ON key_crm_attachment_audit (attachment_id, created_at);

CREATE FUNCTION key_reject_crm_attachment_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'crm_attachment_audit_is_append_only'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER key_crm_attachment_audit_no_update_delete
  BEFORE UPDATE OR DELETE ON key_crm_attachment_audit
  FOR EACH ROW EXECUTE FUNCTION key_reject_crm_attachment_audit_mutation();

CREATE TRIGGER key_crm_attachment_audit_no_truncate
  BEFORE TRUNCATE ON key_crm_attachment_audit
  FOR EACH STATEMENT EXECUTE FUNCTION key_reject_crm_attachment_audit_mutation();

COMMENT ON TABLE key_crm_attachments IS
  'CRM attachment metadata and private object keys. File bytes and signed URLs are never stored here.';
COMMENT ON TABLE key_crm_attachment_audit IS
  'Append-only security and lifecycle audit for CRM attachments.';
COMMENT ON COLUMN key_crm_attachments.review_status IS
  'Optional internal business review, separate from malware scanning and not a legal approval.';
