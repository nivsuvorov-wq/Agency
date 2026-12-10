-- KEY OS private CRM attachment metadata.
-- File bytes remain in private S3-compatible object storage; this migration stores metadata only.
CREATE TABLE IF NOT EXISTS key_crm_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_type text NOT NULL CHECK (parent_type IN ('lead','contact','deal','property')),
  parent_id uuid NOT NULL,
  storage_key text NOT NULL UNIQUE,
  original_filename text NOT NULL CHECK (length(original_filename) BETWEEN 1 AND 255),
  detected_media_type text,
  byte_size bigint CHECK (byte_size IS NULL OR byte_size BETWEEN 0 AND 52428800),
  sha256_hex text CHECK (sha256_hex IS NULL OR sha256_hex ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','quarantined','available','rejected','deleted')),
  uploaded_by uuid NOT NULL,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  scan_provider_ref text,
  scan_result text CHECK (scan_result IS NULL OR scan_result IN ('clean','infected','error')),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  scanned_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid,
  UNIQUE (uploaded_by, idempotency_key),
  CHECK ((state <> 'available') OR
    (byte_size IS NOT NULL AND sha256_hex IS NOT NULL AND scan_result = 'clean' AND scanned_at IS NOT NULL)),
  CHECK ((state <> 'deleted') OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS key_crm_attachments_parent_idx
  ON key_crm_attachments (parent_type, parent_id, created_at DESC)
  WHERE state <> 'deleted';

CREATE INDEX IF NOT EXISTS key_crm_attachments_pending_idx
  ON key_crm_attachments (created_at)
  WHERE state IN ('pending','quarantined');

CREATE TABLE IF NOT EXISTS key_crm_attachment_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attachment_id uuid NOT NULL REFERENCES key_crm_attachments(id),
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('intent_created','verified','quarantined','scan_clean','scan_rejected','download_authorized','delete_requested','storage_deleted')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS key_crm_attachment_audit_attachment_idx
  ON key_crm_attachment_audit (attachment_id, created_at);

CREATE OR REPLACE FUNCTION key_reject_crm_attachment_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'crm_attachment_audit_is_append_only';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_attachment_audit_no_update_delete ON key_crm_attachment_audit;
CREATE TRIGGER key_crm_attachment_audit_no_update_delete
  BEFORE UPDATE OR DELETE ON key_crm_attachment_audit
  FOR EACH ROW EXECUTE FUNCTION key_reject_crm_attachment_audit_mutation();

DROP TRIGGER IF EXISTS key_crm_attachment_audit_no_truncate ON key_crm_attachment_audit;
CREATE TRIGGER key_crm_attachment_audit_no_truncate
  BEFORE TRUNCATE ON key_crm_attachment_audit
  FOR EACH STATEMENT EXECUTE FUNCTION key_reject_crm_attachment_audit_mutation();
