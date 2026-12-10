-- Durable ordered step state for pinned workflow executions.
-- Apply after 043_crm_workflow_executions.sql. No worker is registered by this migration.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_execution_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id uuid NOT NULL REFERENCES key_crm_workflow_executions(id) ON DELETE RESTRICT,
  step_id text NOT NULL CHECK (step_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),
  step_order integer NOT NULL CHECK (step_order >= 0),
  operation text NOT NULL CHECK (operation IN ('trigger','condition','action')),
  config jsonb NOT NULL CHECK (jsonb_typeof(config) = 'object'),
  next_step_id text,
  effect_key text NOT NULL UNIQUE CHECK (effect_key ~ '^[a-f0-9]{64}$'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','running','waiting','retry_wait','completed','skipped','failed','cancelled')),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  result jsonb CHECK (result IS NULL OR jsonb_typeof(result) = 'object'),
  error_code text CHECK (error_code IS NULL OR error_code ~ '^[a-z][a-z0-9_.-]{0,119}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  CONSTRAINT key_crm_workflow_execution_steps_identity_uq UNIQUE (execution_id, step_id),
  CONSTRAINT key_crm_workflow_execution_steps_order_uq UNIQUE (execution_id, step_order),
  CONSTRAINT key_crm_workflow_execution_steps_terminal_time_ck CHECK (
    (status IN ('completed','skipped','failed','cancelled') AND finished_at IS NOT NULL)
    OR (status NOT IN ('completed','skipped','failed','cancelled') AND finished_at IS NULL)
  ),
  CONSTRAINT key_crm_workflow_execution_steps_next_fk
    FOREIGN KEY (execution_id, next_step_id)
    REFERENCES key_crm_workflow_execution_steps(execution_id, step_id)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_execution_steps_claim_idx
  ON key_crm_workflow_execution_steps(execution_id, step_order)
  WHERE status = 'pending';

CREATE OR REPLACE FUNCTION key_crm_workflow_execution_steps_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.execution_id IS DISTINCT FROM OLD.execution_id
     OR NEW.step_id IS DISTINCT FROM OLD.step_id
     OR NEW.step_order IS DISTINCT FROM OLD.step_order
     OR NEW.operation IS DISTINCT FROM OLD.operation
     OR NEW.config IS DISTINCT FROM OLD.config
     OR NEW.next_step_id IS DISTINCT FROM OLD.next_step_id
     OR NEW.effect_key IS DISTINCT FROM OLD.effect_key
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'workflow execution step identity and effect key are immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.revision <> OLD.revision + 1 THEN
    RAISE EXCEPTION 'workflow step revision must increase by one'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IN ('completed','skipped','failed','cancelled')
       OR NOT (
         (OLD.status = 'pending' AND NEW.status IN ('running','skipped','cancelled'))
         OR (OLD.status = 'running' AND NEW.status IN ('waiting','retry_wait','completed','skipped','failed','cancelled'))
         OR (OLD.status IN ('waiting','retry_wait') AND NEW.status IN ('pending','failed','cancelled'))
       ) THEN
      RAISE EXCEPTION 'invalid workflow step state transition'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_execution_steps_guard_trg
  ON key_crm_workflow_execution_steps;
CREATE TRIGGER key_crm_workflow_execution_steps_guard_trg
BEFORE UPDATE ON key_crm_workflow_execution_steps
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_execution_steps_guard();

CREATE OR REPLACE FUNCTION key_crm_workflow_execution_steps_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow execution steps cannot be deleted or truncated'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_execution_steps_no_delete
  ON key_crm_workflow_execution_steps;
CREATE TRIGGER key_crm_workflow_execution_steps_no_delete
BEFORE DELETE ON key_crm_workflow_execution_steps
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_execution_steps_reject_delete();

DROP TRIGGER IF EXISTS key_crm_workflow_execution_steps_no_truncate
  ON key_crm_workflow_execution_steps;
CREATE TRIGGER key_crm_workflow_execution_steps_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_execution_steps
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_execution_steps_reject_delete();

CREATE OR REPLACE FUNCTION key_crm_workflow_executions_state_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.revision <> OLD.revision + 1 THEN
    RAISE EXCEPTION 'workflow execution revision must increase by one'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IN ('completed','skipped','failed','cancelled')
       OR NOT (
         (OLD.status = 'queued' AND NEW.status IN ('running','skipped','failed','cancelled'))
         OR (OLD.status = 'running' AND NEW.status IN ('waiting','retry_wait','completed','skipped','failed','cancelled'))
         OR (OLD.status IN ('waiting','retry_wait') AND NEW.status IN ('queued','failed','cancelled'))
       ) THEN
      RAISE EXCEPTION 'invalid workflow execution state transition'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_executions_state_guard_trg
  ON key_crm_workflow_executions;
CREATE TRIGGER key_crm_workflow_executions_state_guard_trg
BEFORE UPDATE ON key_crm_workflow_executions
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_executions_state_guard();

CREATE OR REPLACE FUNCTION key_crm_workflow_executions_completion_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  unfinished_count bigint;
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT count(*) INTO unfinished_count
    FROM key_crm_workflow_execution_steps
    WHERE execution_id=NEW.id
      AND status NOT IN ('completed','skipped');
    IF unfinished_count <> 0 THEN
      RAISE EXCEPTION 'workflow execution cannot complete while steps remain unfinished'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_executions_completion_guard_trg
  ON key_crm_workflow_executions;
CREATE TRIGGER key_crm_workflow_executions_completion_guard_trg
BEFORE UPDATE ON key_crm_workflow_executions
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_executions_completion_guard();

COMMENT ON TABLE key_crm_workflow_execution_steps IS
  'Immutable ordered step identity and effect key with revisioned mutable state; seeded from the pinned compiled plan.';

COMMIT;
