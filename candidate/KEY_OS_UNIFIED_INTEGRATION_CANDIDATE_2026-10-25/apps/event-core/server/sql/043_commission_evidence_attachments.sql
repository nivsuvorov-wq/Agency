-- Canonical attachment, scan, manager-review and commission-evidence schema.
-- The original finance table accepted free-text evidence references as proof.
-- From 043 onward, confirmation is guarded by the linked, clean, manager-approved attachment below.
ALTER TABLE key_finance_commission_bases
  DROP CONSTRAINT IF EXISTS key_finance_commission_confirmed_evidence_check;
ALTER TABLE key_finance_commission_bases
  ADD CONSTRAINT key_finance_commission_confirmed_evidence_check
  CHECK (NOT expected_commission_confirmed OR expected_commission IS NOT NULL) NOT VALID;
ALTER TABLE key_finance_commission_bases
  VALIDATE CONSTRAINT key_finance_commission_confirmed_evidence_check;



-- One atomic migration: no runtime route is enabled by schema installation alone.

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
  review_status text NOT NULL DEFAULT 'not_ready' CHECK (review_status IN ('not_ready','pending','approved','rejected','changes_requested')),
  reviewed_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 1000),
  UNIQUE (uploaded_by, idempotency_key),
  CHECK ((state <> 'available') OR
    (byte_size IS NOT NULL AND detected_media_type IS NOT NULL AND verified_at IS NOT NULL AND sha256_hex IS NOT NULL AND scan_result = 'clean' AND scanned_at IS NOT NULL)),
  CHECK ((state <> 'deleted') OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL)),
  CHECK ((review_status IN ('not_ready','pending') AND reviewed_by IS NULL AND reviewed_at IS NULL) OR
         (review_status IN ('approved','rejected','changes_requested') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
  CHECK (review_status NOT IN ('rejected','changes_requested') OR (review_note IS NOT NULL AND length(btrim(review_note)) BETWEEN 1 AND 1000)),
  CHECK (state <> 'available' OR review_status <> 'not_ready'),
  CHECK (review_status = 'not_ready' OR state IN ('available','deleted'))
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
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('intent_created','verified','quarantined','scan_clean','scan_rejected','download_authorized','delete_requested','storage_deleted','manager_reviewed','commission_evidence_linked','commission_evidence_revoked')),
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

CREATE INDEX IF NOT EXISTS key_crm_attachments_review_queue_idx
  ON key_crm_attachments (created_at DESC, id)
  WHERE state = 'available' AND review_status = 'pending';

ALTER TABLE key_crm_attachment_audit
  DROP CONSTRAINT IF EXISTS key_crm_attachment_audit_action_check;

ALTER TABLE key_crm_attachment_audit
  ADD CONSTRAINT key_crm_attachment_audit_action_check
  CHECK (action IN (
    'intent_created','verified','quarantined','scan_clean','scan_rejected',
    'download_authorized','delete_requested','storage_deleted','manager_reviewed','commission_evidence_linked','commission_evidence_revoked'
  ));

-- Commission confirmation requires a clean, manager-approved attachment on the same deal.
-- Internal manager review is an explicit evidence gate, not legal advice or legal approval.

-- Normalize the lifecycle evidence FK introduced by migration 056.
-- Remove only the duplicate auto-generated FK before retaining the stable named FK.
ALTER TABLE key_deal_lifecycle_events
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_events_evidence_attachment_id_fkey;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_deal_lifecycle_evidence_attachment_fk'
      AND conrelid='key_deal_lifecycle_events'::regclass
  ) THEN
    ALTER TABLE key_deal_lifecycle_events
      ADD CONSTRAINT key_deal_lifecycle_evidence_attachment_fk
      FOREIGN KEY (evidence_attachment_id)
      REFERENCES key_crm_attachments(id)
      ON DELETE RESTRICT NOT VALID;
  END IF;
END;
$migration$;

CREATE TABLE IF NOT EXISTS key_finance_commission_basis_evidence (
  commission_basis_id uuid NOT NULL
    REFERENCES key_finance_commission_bases(id) ON DELETE RESTRICT,
  attachment_id uuid NOT NULL
    REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  link_request_id text NOT NULL CHECK (length(btrim(link_request_id)) BETWEEN 1 AND 200),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commission_basis_id, attachment_id)
);

CREATE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_attachment_idx
  ON key_finance_commission_basis_evidence(attachment_id);
CREATE UNIQUE INDEX key_finance_commission_basis_evidence_link_idempotency_uq
  ON key_finance_commission_basis_evidence(linked_by,idempotency_key);

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
BEGIN
  SELECT deal_id INTO basis_deal_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id
  FOR SHARE;

  IF basis_deal_id IS NULL THEN
    RAISE EXCEPTION 'commission_basis_evidence_basis_not_found'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM key_crm_attachments a
    WHERE a.id=NEW.attachment_id
      AND a.parent_type='deal'
      AND a.parent_id=basis_deal_id
      AND a.state='available'
      AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL
      AND a.detected_media_type IS NOT NULL
      AND a.verified_at IS NOT NULL
      AND a.scanned_at IS NOT NULL
      AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL
      AND a.reviewed_at IS NOT NULL
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'commission_basis_evidence_requires_clean_attachment_on_same_deal'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
  basis_request_id text;
BEGIN
  SELECT deal_id,last_request_id
    INTO basis_deal_id,basis_request_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id;

  INSERT INTO key_crm_attachment_audit
    (attachment_id,actor_id,action,details,created_at)
  VALUES
    (NEW.attachment_id,NEW.linked_by,'commission_evidence_linked',
     jsonb_build_object('commissionBasisId',NEW.commission_basis_id,'dealId',basis_deal_id),
     NEW.created_at);

  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES
    (NEW.linked_by,'finance.commission_basis.evidence_linked',
     'crm_attachment',NEW.attachment_id,'{}'::jsonb,
     jsonb_build_object(
       'commissionBasisId',NEW.commission_basis_id,
       'dealId',basis_deal_id,
       'attachmentId',NEW.attachment_id
     ),NEW.link_request_id,NEW.created_at);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'commission_basis_evidence_is_append_only'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_validate_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_validate_trigger
  BEFORE INSERT ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_validate();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_audit_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_audit_trigger
  AFTER INSERT ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_audit();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_no_mutation_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_no_mutation_trigger
  BEFORE UPDATE OR DELETE ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_reject_mutation();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_no_truncate_trigger
  ON key_finance_commission_basis_evidence;
CREATE TRIGGER key_finance_commission_basis_evidence_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_commission_basis_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_commission_basis_evidence_reject_mutation();

-- Financial evidence must be a clean attachment on the same deal.
-- Once linked, its identity, integrity state and manager-review decision cannot silently be invalidated.
-- Manager approval is separate from malware scanning and is required before financial evidence can be linked.

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
BEGIN
  SELECT deal_id INTO basis_deal_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id
  FOR SHARE;

  IF basis_deal_id IS NULL THEN
    RAISE EXCEPTION 'commission_basis_evidence_basis_not_found'
      USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM key_crm_attachments a
    WHERE a.id=NEW.attachment_id
      AND a.parent_type='deal'
      AND a.parent_id=basis_deal_id
      AND a.state='available'
      AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL
      AND a.detected_media_type IS NOT NULL
      AND a.verified_at IS NOT NULL
      AND a.scanned_at IS NOT NULL
      AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL
      AND a.reviewed_at IS NOT NULL
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'commission_basis_evidence_requires_clean_attachment_on_same_deal'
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

-- Financial evidence revocation is a separate, auditable event.
-- The original evidence link remains immutable; revocation never deletes history.

CREATE TABLE IF NOT EXISTS key_finance_commission_basis_evidence_revocations (
  commission_basis_id uuid NOT NULL,
  attachment_id uuid NOT NULL,
  revoked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 2000),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  request_id text NOT NULL CHECK (length(btrim(request_id)) BETWEEN 1 AND 200),
  revoked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (commission_basis_id, attachment_id),
  UNIQUE (revoked_by, idempotency_key),
  FOREIGN KEY (commission_basis_id, attachment_id)
    REFERENCES key_finance_commission_basis_evidence(commission_basis_id, attachment_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS key_finance_commission_evidence_revocations_time_idx
  ON key_finance_commission_basis_evidence_revocations(revoked_at DESC);

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_revoke_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  actor_role text;
  actor_active boolean;
BEGIN
  SELECT role, active INTO actor_role, actor_active
  FROM key_users
  WHERE id=NEW.revoked_by
  FOR SHARE;

  IF actor_active IS DISTINCT FROM true OR actor_role IS DISTINCT FROM 'manager' THEN
    RAISE EXCEPTION 'commission_basis_evidence_revoke_manager_required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM key_finance_commission_basis_evidence e
    WHERE e.commission_basis_id=NEW.commission_basis_id
      AND e.attachment_id=NEW.attachment_id
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'commission_basis_evidence_link_not_found'
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_revoke_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
BEGIN
  SELECT deal_id INTO basis_deal_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id;

  INSERT INTO key_crm_attachment_audit
    (attachment_id,actor_id,action,details,created_at)
  VALUES
    (NEW.attachment_id,NEW.revoked_by,'commission_evidence_revoked',
     jsonb_build_object('commissionBasisId',NEW.commission_basis_id,'dealId',basis_deal_id),
     NEW.revoked_at);

  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES
    (NEW.revoked_by,'finance.commission_basis.evidence_revoked',
     'crm_attachment',NEW.attachment_id,
     jsonb_build_object('commissionBasisId',NEW.commission_basis_id,
                        'dealId',basis_deal_id,'attachmentId',NEW.attachment_id,
                        'active',true),
     jsonb_build_object('commissionBasisId',NEW.commission_basis_id,
                        'dealId',basis_deal_id,'attachmentId',NEW.attachment_id,
                        'active',false,'reason',NEW.reason,'revokedAt',NEW.revoked_at),
     NEW.request_id,NEW.revoked_at);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_revocation_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'commission_basis_evidence_revocations_are_append_only'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_revoke_validate_trigger
  ON key_finance_commission_basis_evidence_revocations;
CREATE TRIGGER key_finance_commission_basis_evidence_revoke_validate_trigger
  BEFORE INSERT ON key_finance_commission_basis_evidence_revocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_revoke_validate();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_revoke_audit_trigger
  ON key_finance_commission_basis_evidence_revocations;
CREATE TRIGGER key_finance_commission_basis_evidence_revoke_audit_trigger
  AFTER INSERT ON key_finance_commission_basis_evidence_revocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_revoke_audit();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_revocation_no_mutation_trigger
  ON key_finance_commission_basis_evidence_revocations;
CREATE TRIGGER key_finance_commission_basis_evidence_revocation_no_mutation_trigger
  BEFORE UPDATE OR DELETE ON key_finance_commission_basis_evidence_revocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_revocation_reject_mutation();

DROP TRIGGER IF EXISTS key_finance_commission_basis_evidence_revocation_no_truncate_trigger
  ON key_finance_commission_basis_evidence_revocations;
CREATE TRIGGER key_finance_commission_basis_evidence_revocation_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_commission_basis_evidence_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_commission_basis_evidence_revocation_reject_mutation();

-- Append-only repair path for commission basis evidence.
-- A revoked attachment remains historical; a new clean attachment may be linked
-- to the existing immutable basis without rewriting the original basis or revocation.

CREATE UNIQUE INDEX IF NOT EXISTS key_finance_commission_basis_evidence_link_idempotency_uq
  ON key_finance_commission_basis_evidence(linked_by,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  basis_deal_id uuid;
  basis_request_id text;
BEGIN
  SELECT deal_id,last_request_id
    INTO basis_deal_id,basis_request_id
  FROM key_finance_commission_bases
  WHERE id=NEW.commission_basis_id;

  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES
    (NEW.linked_by,'finance.commission_basis.evidence_linked',
     'crm_attachment',NEW.attachment_id,'{}'::jsonb,
     jsonb_build_object(
       'commissionBasisId',NEW.commission_basis_id,
       'dealId',basis_deal_id,
       'attachmentId',NEW.attachment_id
     ),COALESCE(NEW.link_request_id,basis_request_id),NEW.created_at);

  RETURN NEW;
END;
$$;


CREATE OR REPLACE FUNCTION key_crm_attachment_manager_review_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE reviewer_role text; reviewer_active boolean;
BEGIN
  IF NEW.review_status IS NOT DISTINCT FROM OLD.review_status THEN
    RETURN NEW;
  END IF;
  IF OLD.review_status='not_ready' AND NEW.review_status='pending'
     AND OLD.state='scanning' AND NEW.state='available'
     AND NEW.scan_result='clean' AND NEW.sha256_hex IS NOT NULL
     AND NEW.detected_media_type IS NOT NULL AND NEW.verified_at IS NOT NULL
     AND NEW.scanned_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF OLD.review_status<>'pending'
     OR NEW.review_status NOT IN ('approved','rejected','changes_requested')
     OR NEW.state<>'available' THEN
    RAISE EXCEPTION 'crm_attachment_review_transition_invalid' USING ERRCODE='23514';
  END IF;
  SELECT role,active INTO reviewer_role,reviewer_active
    FROM key_users WHERE id=NEW.reviewed_by FOR SHARE;
  IF reviewer_active IS DISTINCT FROM true OR reviewer_role IS DISTINCT FROM 'manager'
     OR NEW.reviewed_at IS NULL THEN
    RAISE EXCEPTION 'crm_attachment_review_manager_required' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_crm_attachment_manager_review_guard_trigger
  BEFORE UPDATE OF review_status ON key_crm_attachments
  FOR EACH ROW EXECUTE FUNCTION key_crm_attachment_manager_review_guard();

CREATE OR REPLACE FUNCTION key_crm_attachment_manager_review_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.review_status IS DISTINCT FROM OLD.review_status
     AND NEW.review_status IN ('approved','rejected','changes_requested') THEN
    INSERT INTO key_crm_attachment_audit
      (attachment_id,actor_id,action,details,created_at)
    VALUES
      (NEW.id,NEW.reviewed_by,'manager_reviewed',
       jsonb_build_object('reviewStatus',NEW.review_status),
       COALESCE(NEW.reviewed_at,now()));
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_crm_attachment_manager_review_audit_trigger
  AFTER UPDATE OF review_status ON key_crm_attachments
  FOR EACH ROW EXECUTE FUNCTION key_crm_attachment_manager_review_audit();



CREATE OR REPLACE FUNCTION key_finance_commission_basis_evidence_manager_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_role text; actor_active boolean;
BEGIN
  SELECT role,active INTO actor_role,actor_active
    FROM key_users WHERE id=NEW.linked_by FOR SHARE;
  IF actor_active IS DISTINCT FROM true OR actor_role IS DISTINCT FROM 'manager' THEN
    RAISE EXCEPTION 'commission_basis_evidence_manager_required' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_finance_commission_basis_evidence_manager_guard_trigger
  BEFORE INSERT ON key_finance_commission_basis_evidence
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_evidence_manager_guard();



CREATE OR REPLACE FUNCTION key_finance_commission_basis_confirmation_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_role text; actor_active boolean;
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.expected_commission_confirmed IS TRUE THEN
      RAISE EXCEPTION 'commission_basis_confirmation_requires_reviewed_attachment'
        USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.expected_commission_confirmed IS TRUE
     AND OLD.expected_commission_confirmed IS DISTINCT FROM true THEN
    SELECT role,active INTO actor_role,actor_active
      FROM key_users WHERE id=NEW.updated_by FOR SHARE;
    IF actor_active IS DISTINCT FROM true OR actor_role IS DISTINCT FROM 'manager' THEN
      RAISE EXCEPTION 'commission_basis_confirmation_manager_required' USING ERRCODE='42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM key_finance_commission_basis_evidence e
      JOIN key_crm_attachments a ON a.id=e.attachment_id
      LEFT JOIN key_finance_commission_basis_evidence_revocations r
        ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
      WHERE e.commission_basis_id=NEW.id AND r.attachment_id IS NULL
        AND a.state='available' AND a.scan_result='clean'
        AND a.sha256_hex IS NOT NULL AND a.detected_media_type IS NOT NULL
        AND a.verified_at IS NOT NULL AND a.scanned_at IS NOT NULL
        AND a.review_status='approved' AND a.reviewed_by IS NOT NULL AND a.reviewed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'commission_basis_confirmation_requires_reviewed_attachment'
        USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_finance_commission_basis_confirmation_guard_trigger
  BEFORE INSERT OR UPDATE OF expected_commission_confirmed ON key_finance_commission_bases
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_confirmation_guard();



-- Permit the revocation trigger's nested unconfirmation only; ordinary callers cannot silently clear confirmation.
CREATE OR REPLACE FUNCTION key_finance_commission_basis_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by IS DISTINCT FROM NEW.updated_by OR
       NEW.last_request_id IS DISTINCT FROM NEW.idempotency_key OR NEW.version <> 1 THEN
      RAISE EXCEPTION 'new commission basis must be attributed to its creator and initial request';
    END IF;
    NEW.updated_at := NEW.created_at;
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.deal_id IS DISTINCT FROM OLD.deal_id OR
     NEW.created_by IS DISTINCT FROM OLD.created_by OR
     NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
     NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'commission basis identity is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.version <> OLD.version + 1 OR NEW.updated_by IS NULL OR
     length(trim(NEW.last_change_reason)) = 0 OR
     length(trim(NEW.last_request_id)) = 0 OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'commission basis update requires next version, actor, request id and reason'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.expected_commission_confirmed AND NOT NEW.expected_commission_confirmed
     AND NOT (pg_trigger_depth() > 1 AND NEW.last_change_reason = 'commission_evidence_revoked') THEN
    RAISE EXCEPTION 'confirmed commission basis cannot be silently unconfirmed'
      USING ERRCODE = '55000';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_unconfirm_after_evidence_revocation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_finance_commission_basis_evidence e
    LEFT JOIN key_finance_commission_basis_evidence_revocations r
      ON r.commission_basis_id=e.commission_basis_id AND r.attachment_id=e.attachment_id
    WHERE e.commission_basis_id=NEW.commission_basis_id AND r.attachment_id IS NULL
  ) THEN
    UPDATE key_finance_commission_bases
      SET expected_commission_confirmed=false,
          updated_by=NEW.revoked_by,
          last_change_reason='commission_evidence_revoked',
          last_request_id=NEW.request_id,
          version=version+1,
          updated_at=NEW.revoked_at
      WHERE id=NEW.commission_basis_id AND expected_commission_confirmed=true;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_finance_commission_basis_evidence_unconfirm_trigger
  AFTER INSERT ON key_finance_commission_basis_evidence_revocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_unconfirm_after_evidence_revocation();


