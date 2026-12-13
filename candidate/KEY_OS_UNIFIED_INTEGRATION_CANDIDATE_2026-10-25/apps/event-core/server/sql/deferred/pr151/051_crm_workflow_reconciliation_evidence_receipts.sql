-- One-time durable receipts prevent a signed reconciliation envelope from being accepted twice.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_reconciliation_evidence_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL,
  effect_id uuid NOT NULL REFERENCES key_crm_workflow_action_effects(id) ON DELETE RESTRICT,
  effect_key text NOT NULL,
  signing_key_id text NOT NULL CHECK (
    length(signing_key_id) BETWEEN 1 AND 80 AND signing_key_id !~ '[^A-Za-z0-9_.-]'
  ),
  signature_algorithm text NOT NULL DEFAULT 'ed25519' CHECK (signature_algorithm='ed25519'),
  signing_key_version text NOT NULL CHECK (
    length(signing_key_version) BETWEEN 1 AND 128 AND signing_key_version !~ '[^A-Za-z0-9_.:+-]'
  ),
  signature_digest text NOT NULL CHECK (
    length(signature_digest)=64 AND signature_digest !~ '[^a-f0-9]'
  ),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_window_ck
    CHECK (expires_at > issued_at),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_evidence_uq UNIQUE (evidence_id),
  CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_signature_uq UNIQUE (signature_digest)
);

ALTER TABLE key_crm_workflow_reconciliation_evidence_receipts
  ADD COLUMN IF NOT EXISTS signature_algorithm text NOT NULL DEFAULT 'ed25519',
  ADD COLUMN IF NOT EXISTS signing_key_version text;

DO $key_version$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_reconciliation_evidence_receipts_algorithm_ck'
      AND conrelid='key_crm_workflow_reconciliation_evidence_receipts'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_reconciliation_evidence_receipts
      ADD CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_algorithm_ck
      CHECK (signature_algorithm='ed25519');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_reconciliation_evidence_receipts_key_version_ck'
      AND conrelid='key_crm_workflow_reconciliation_evidence_receipts'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_reconciliation_evidence_receipts
      ADD CONSTRAINT key_crm_workflow_reconciliation_evidence_receipts_key_version_ck
      CHECK (
        signing_key_version IS NOT NULL
        AND length(signing_key_version) BETWEEN 1 AND 128
        AND signing_key_version !~ '[^A-Za-z0-9_.:+-]'
      );
  END IF;
END;
$key_version$;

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

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_require_evidence_receipt()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.resolution_provenance IS NOT NULL
     AND (
       NEW.resolution_provenance->>'evidenceId' IS NULL
       OR NOT EXISTS (
         SELECT 1
         FROM key_crm_workflow_reconciliation_evidence_receipts receipt
         WHERE receipt.evidence_id::text=NEW.resolution_provenance->>'evidenceId'
           AND receipt.effect_id=NEW.id
           AND receipt.effect_key=NEW.effect_key
           AND receipt.signing_key_id=NEW.resolution_provenance->>'signingKeyId'
           AND receipt.signature_algorithm=NEW.resolution_provenance->>'signatureAlgorithm'
           AND receipt.signing_key_version IS NOT DISTINCT FROM NEW.resolution_provenance->>'signingKeyVersion'
           AND receipt.signature_digest=NEW.resolution_provenance->>'signatureDigest'
       )
     ) THEN
    RAISE EXCEPTION 'workflow action effect reconciliation evidence receipt is missing or mismatched'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_require_evidence_receipt_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_require_evidence_receipt_trg
BEFORE UPDATE OF resolution_provenance ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_require_evidence_receipt();

COMMENT ON TABLE key_crm_workflow_reconciliation_evidence_receipts IS
  'Append-only one-time receipt ledger for signed workflow action reconciliation evidence; retention requires a separate owner-approved policy.';

COMMIT;
