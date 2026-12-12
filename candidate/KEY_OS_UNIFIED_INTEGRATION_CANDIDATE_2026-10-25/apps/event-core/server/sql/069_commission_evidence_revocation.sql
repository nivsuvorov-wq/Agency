-- Financial evidence revocation is a separate, auditable event.
-- The original evidence link remains immutable; revocation never deletes history.
BEGIN;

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

COMMIT;
