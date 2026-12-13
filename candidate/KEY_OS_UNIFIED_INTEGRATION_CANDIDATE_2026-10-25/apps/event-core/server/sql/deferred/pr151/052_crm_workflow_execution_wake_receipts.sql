-- Durable authorization for successor queue deliveries of waiting workflow executions.
-- This is a persistence contract only; repository scheduling/resume wiring is a later step.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_execution_wake_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id uuid NOT NULL REFERENCES key_crm_workflow_executions(id) ON DELETE RESTRICT,
  wake_generation bigint NOT NULL CHECK (wake_generation > 0),
  queue_job_id uuid NOT NULL UNIQUE REFERENCES key_background_jobs(id) ON DELETE RESTRICT,
  plan_fingerprint text NOT NULL CHECK (plan_fingerprint ~ '^[a-f0-9]{64}$'),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','consumed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  consumed_at timestamptz,
  CONSTRAINT key_crm_workflow_wake_receipts_generation_uq UNIQUE (execution_id,wake_generation),
  CONSTRAINT key_crm_workflow_wake_receipts_consumed_ck CHECK (
    (status='consumed' AND consumed_at IS NOT NULL)
    OR (status<>'consumed' AND consumed_at IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS key_crm_workflow_wake_receipts_one_active_uq
  ON key_crm_workflow_execution_wake_receipts(execution_id)
  WHERE status='scheduled';
CREATE INDEX IF NOT EXISTS key_crm_workflow_wake_receipts_job_status_idx
  ON key_crm_workflow_execution_wake_receipts(queue_job_id,status);

CREATE OR REPLACE FUNCTION key_crm_workflow_wake_receipts_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.status <> 'scheduled' OR NEW.consumed_at IS NOT NULL THEN
      RAISE EXCEPTION 'workflow wake receipts must be inserted as scheduled'
        USING ERRCODE='55000';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN
    RAISE EXCEPTION 'workflow wake receipts cannot be deleted'
      USING ERRCODE='55000';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.execution_id IS DISTINCT FROM OLD.execution_id
     OR NEW.wake_generation IS DISTINCT FROM OLD.wake_generation
     OR NEW.queue_job_id IS DISTINCT FROM OLD.queue_job_id
     OR NEW.plan_fingerprint IS DISTINCT FROM OLD.plan_fingerprint
     OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'workflow wake receipt identity is immutable'
      USING ERRCODE='55000';
  END IF;
  IF OLD.status <> 'scheduled' OR NEW.status NOT IN ('consumed','cancelled') THEN
    RAISE EXCEPTION 'invalid workflow wake receipt transition'
      USING ERRCODE='55000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_wake_receipts_guard_trg
  ON key_crm_workflow_execution_wake_receipts;
CREATE TRIGGER key_crm_workflow_wake_receipts_guard_trg
BEFORE INSERT OR UPDATE OR DELETE ON key_crm_workflow_execution_wake_receipts
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_wake_receipts_guard();

CREATE OR REPLACE FUNCTION key_crm_workflow_wake_receipts_reject_truncate()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'workflow wake receipts cannot be truncated'
    USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_crm_workflow_wake_receipts_no_truncate
  ON key_crm_workflow_execution_wake_receipts;
CREATE TRIGGER key_crm_workflow_wake_receipts_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_execution_wake_receipts
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_wake_receipts_reject_truncate();

COMMENT ON TABLE key_crm_workflow_execution_wake_receipts IS
  'Append-only authorization receipts binding one successor queue job and wake generation to one pinned workflow execution.';

COMMIT;
