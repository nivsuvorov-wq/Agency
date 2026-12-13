-- Bind each running step claim to the exact queue delivery attempt.
-- A later attempt of the same queue row may recover trigger/condition work,
-- but action recovery remains gated by the durable effect reconciliation path.
BEGIN;

ALTER TABLE key_crm_workflow_execution_steps
  ADD COLUMN IF NOT EXISTS claimed_job_id uuid
    REFERENCES key_background_jobs(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS claimed_attempt_number integer,
  ADD COLUMN IF NOT EXISTS claimed_worker_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_steps_claim_tuple_ck'
      AND conrelid='key_crm_workflow_execution_steps'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_execution_steps
      ADD CONSTRAINT key_crm_workflow_steps_claim_tuple_ck CHECK (
        (claimed_job_id IS NULL AND claimed_attempt_number IS NULL AND claimed_worker_id IS NULL)
        OR
        (claimed_job_id IS NOT NULL AND claimed_attempt_number > 0
         AND claimed_worker_id ~ '^[A-Za-z0-9_.:-]{1,120}$')
      );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS key_crm_workflow_steps_running_claim_idx
  ON key_crm_workflow_execution_steps(execution_id,step_order,claimed_job_id,claimed_attempt_number)
  WHERE status='running';

CREATE OR REPLACE FUNCTION key_crm_workflow_execution_steps_claim_fence()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.claimed_job_id IS DISTINCT FROM OLD.claimed_job_id
     OR NEW.claimed_attempt_number IS DISTINCT FROM OLD.claimed_attempt_number
     OR NEW.claimed_worker_id IS DISTINCT FROM OLD.claimed_worker_id THEN
    IF NEW.status <> 'running'
       OR NEW.claimed_job_id IS NULL
       OR NEW.claimed_attempt_number IS NULL
       OR NEW.claimed_worker_id IS NULL THEN
      RAISE EXCEPTION 'running workflow step claim tuple is required'
        USING ERRCODE='23514';
    END IF;
    IF OLD.status='pending' THEN
      IF OLD.claimed_job_id IS NOT NULL OR OLD.claimed_attempt_number IS NOT NULL
         OR OLD.claimed_worker_id IS NOT NULL THEN
        RAISE EXCEPTION 'pending workflow step cannot already own a claim'
          USING ERRCODE='23514';
      END IF;
    ELSIF OLD.status='running' THEN
      IF OLD.claimed_job_id IS NULL OR OLD.claimed_attempt_number IS NULL
         OR OLD.claimed_worker_id IS NULL
         OR NEW.claimed_job_id IS DISTINCT FROM OLD.claimed_job_id
         OR NEW.claimed_attempt_number <= OLD.claimed_attempt_number THEN
        RAISE EXCEPTION 'workflow step recovery must advance the same queue delivery attempt'
          USING ERRCODE='23514';
      END IF;
    ELSE
      RAISE EXCEPTION 'workflow step claim can only be assigned while entering or remaining running'
        USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_steps_claim_fence_trg
  ON key_crm_workflow_execution_steps;
CREATE TRIGGER key_crm_workflow_steps_claim_fence_trg
BEFORE UPDATE ON key_crm_workflow_execution_steps
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_execution_steps_claim_fence();

COMMENT ON COLUMN key_crm_workflow_execution_steps.claimed_job_id IS
  'Exact background queue delivery owning the current running-step claim.';
COMMENT ON COLUMN key_crm_workflow_execution_steps.claimed_attempt_number IS
  'Queue attempt generation that owns the current running-step claim.';
COMMENT ON COLUMN key_crm_workflow_execution_steps.claimed_worker_id IS
  'Worker identity that acquired the current running-step claim.';

COMMIT;
