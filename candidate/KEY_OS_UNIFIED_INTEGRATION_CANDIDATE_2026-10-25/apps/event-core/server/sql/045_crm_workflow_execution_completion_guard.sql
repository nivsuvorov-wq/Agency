-- Enforce workflow completion only after all persisted steps are terminal.
-- This guard is independent of any worker or action-effect delivery runtime.
BEGIN;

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

COMMENT ON FUNCTION key_crm_workflow_executions_completion_guard() IS
  'Rejects execution completion while any persisted step is not completed or skipped.';

COMMIT;
