-- Enforce signed-contract evidence integrity at the database boundary.
-- FOR SHARE serializes lifecycle evidence registration against attachment mutation.
BEGIN;

-- A trusted review is created only by the guarded manager UPDATE transition.
-- Direct INSERT must not be able to seed a pre-approved attachment and bypass that transition.
CREATE OR REPLACE FUNCTION key_deal_signed_evidence_attachment_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $signed_guard$
BEGIN
  IF NEW.review_status IS DISTINCT FROM 'not_ready'
     OR NEW.reviewed_by IS NOT NULL
     OR NEW.reviewed_at IS NOT NULL
     OR NEW.review_note IS NOT NULL THEN
    RAISE EXCEPTION 'signed_contract_attachment_review_requires_manager_transition'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$signed_guard$;

DROP TRIGGER IF EXISTS key_deal_signed_evidence_attachment_insert_guard_trigger
  ON key_crm_attachments;
CREATE TRIGGER key_deal_signed_evidence_attachment_insert_guard_trigger
  BEFORE INSERT ON key_crm_attachments
  FOR EACH ROW EXECUTE FUNCTION key_deal_signed_evidence_attachment_insert_guard();


CREATE OR REPLACE FUNCTION key_deal_signed_evidence_validate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  actor_role text;
  actor_active boolean;
BEGIN
  IF NEW.to_status <> 'contract_signed' THEN
    RETURN NEW;
  END IF;

  SELECT role, active INTO actor_role, actor_active
  FROM key_users
  WHERE id=NEW.actor_id
  FOR SHARE;

  IF actor_active IS DISTINCT FROM true OR actor_role IS DISTINCT FROM 'manager' THEN
    RAISE EXCEPTION 'signed_contract_confirmation_manager_required'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.evidence_attachment_id IS NULL THEN
    RAISE EXCEPTION 'signed_contract_evidence_attachment_required'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM key_crm_attachments a
    WHERE a.id=NEW.evidence_attachment_id
      AND a.parent_type='deal'
      AND a.parent_id=NEW.deal_id
      AND a.state='available'
      AND a.scan_result='clean'
      AND a.sha256_hex IS NOT NULL
      AND a.scanned_at IS NOT NULL
      AND a.review_status='approved'
      AND a.reviewed_by IS NOT NULL
      AND a.reviewed_at IS NOT NULL
    FOR SHARE
  ) THEN
    RAISE EXCEPTION 'signed_contract_evidence_requires_clean_attachment_on_same_deal'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_deal_signed_evidence_validate_trigger
  ON key_deal_lifecycle_events;
CREATE TRIGGER key_deal_signed_evidence_validate_trigger
  BEFORE INSERT ON key_deal_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION key_deal_signed_evidence_validate();

COMMIT;
