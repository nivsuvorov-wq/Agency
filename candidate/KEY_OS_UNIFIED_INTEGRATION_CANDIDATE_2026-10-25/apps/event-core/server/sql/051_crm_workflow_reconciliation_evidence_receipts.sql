-- One-time durable receipts prevent a signed reconciliation envelope from being accepted twice.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_reconciliation_evidence_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL,
  effect_id uuid NOT NULL REFERENCES key_crm_workflow_action_effects(id) ON DELETE RESTRICT,
  effect_key text NOT NULL,
  signing_key_id text NOT NULL CHECK (signing_key_id ~ '^[A-Za-z0-9_.-]{1,80}$'),
  signature_digest text NOT NULL CHECK (signature_digest ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_window_ck
    CHECK (expires_at > issued_at),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_evidence_uq UNIQUE (evidence_id),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_signature_uq UNIQUE (signature_digest)
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_reconciliation_evidence_receipts_effect_idx
  ON key_crm_workflow_reconciliation_evidence_receipts(effect_id, recorded_at DESC);

CREATE OR REPLACE FUNCTION key_crm_workflow_reconciliation_evidence_receipts_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'workflow reconciliation evidence receipts are append-only'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_reconciliation_evidence_receipts_no_update_trg
  ON key_crm_workflow_reconciliation_evidence_receipts;
CREATE TRIGGER key_crm_workflow_reconciliation_evidence_receipts_no_update_trg
BEFORE UPDATE OR DELETE ON key_crm_workflow_reconciliation_evidence_receipts
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_reconciliation_evidence_receipts_reject_mutation();

DROP TRIGGER IF EXISTS key_crm_workflow_reconciliation_evidence_receipts_no_truncate_trg
  ON key_crm_workflow_reconciliation_evidence_receipts;
CREATE TRIGGER key_crm_workflow_reconciliation_evidence_receipts_no_truncate_trg
BEFORE TRUNCATE ON key_crm_workflow_reconciliation_evidence_receipts
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_reconciliation_evidence_receipts_reject_mutation();

COMMENT ON TABLE key_crm_workflow_reconciliation_evidence_receipts IS
  'Append-only one-time receipt ledger for signed workflow action reconciliation evidence; retention requires a separate owner-approved policy.';

COMMIT;
