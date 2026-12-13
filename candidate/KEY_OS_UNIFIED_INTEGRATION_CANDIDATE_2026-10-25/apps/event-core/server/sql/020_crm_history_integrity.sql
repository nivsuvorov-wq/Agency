-- KEY OS Event Core migration 020.
-- Preserve the lead -> interaction/task chain and bind assignment history to its task.
-- No archive lifecycle is introduced here; hard deletion is blocked while business
-- history references a lead. A future archive command must be a separate soft-state
-- transition with explicit handling of open tasks and audit evidence.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM key_task_assignments a
    JOIN key_tasks t ON t.id = a.task_id
    WHERE a.lead_id IS DISTINCT FROM t.lead_id
  ) THEN
    RAISE EXCEPTION
      'task assignment history preflight failed; inspect 020_crm_history_integrity_preflight.sql (identifier-only output)';
  END IF;
END;
$$;

-- A task-assignment history row must refer to the same lead as its task.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'key_tasks'::regclass
      AND conname = 'key_tasks_id_lead_uq'
  ) THEN
    ALTER TABLE key_tasks
      ADD CONSTRAINT key_tasks_id_lead_uq UNIQUE (id, lead_id);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'key_task_assignments'::regclass
      AND conname = 'key_task_assignments_task_lead_fk'
  ) THEN
    ALTER TABLE key_task_assignments
      ADD CONSTRAINT key_task_assignments_task_lead_fk
      FOREIGN KEY (task_id, lead_id)
      REFERENCES key_tasks (id, lead_id)
      ON DELETE RESTRICT;
  END IF;
END;
$$;

-- Replace the older single-column SET NULL relationships with composite
-- RESTRICT relationships. This keeps the historical lead link intact and
-- prevents a hard-deleted lead from silently turning an active task into an
-- unlisted standalone task. NULL lead_id remains valid for genuine standalone rows.
ALTER TABLE key_interactions
  DROP CONSTRAINT IF EXISTS key_interactions_lead_id_fkey;
ALTER TABLE key_interactions
  DROP CONSTRAINT IF EXISTS key_interactions_lead_contact_fk;
ALTER TABLE key_interactions
  ADD CONSTRAINT key_interactions_lead_contact_fk
  FOREIGN KEY (lead_id, contact_id)
  REFERENCES key_leads (lead_id, contact_id)
  ON DELETE RESTRICT;

ALTER TABLE key_tasks
  DROP CONSTRAINT IF EXISTS key_tasks_lead_id_fkey;
ALTER TABLE key_tasks
  DROP CONSTRAINT IF EXISTS key_tasks_lead_contact_fk;
ALTER TABLE key_tasks
  ADD CONSTRAINT key_tasks_lead_contact_fk
  FOREIGN KEY (lead_id, contact_id)
  REFERENCES key_leads (lead_id, contact_id)
  ON DELETE RESTRICT;

COMMENT ON CONSTRAINT key_task_assignments_task_lead_fk ON key_task_assignments IS
  'Assignment history must identify the same lead as the referenced task.';
COMMENT ON CONSTRAINT key_interactions_lead_contact_fk ON key_interactions IS
  'A referenced lead is retained while an interaction references it; contact and lead must match.';
COMMENT ON CONSTRAINT key_tasks_lead_contact_fk ON key_tasks IS
  'A referenced lead is retained while a task references it; contact and lead must match.';

COMMIT;
