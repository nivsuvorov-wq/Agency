-- Shared optimistic-concurrency version for task assignment and lifecycle mutations.
-- The existing assignment_version field is retained for compatibility with the
-- isolated handoff proof; its canonical meaning is now the version of the task row
-- across every mutation that can affect an open-task handoff preview.
BEGIN;

ALTER TABLE key_tasks
  ADD COLUMN IF NOT EXISTS assignment_version bigint NOT NULL DEFAULT 1;

ALTER TABLE key_tasks
  ALTER COLUMN assignment_version SET DEFAULT 1,
  ALTER COLUMN assignment_version SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'key_tasks'::regclass
      AND conname = 'key_tasks_assignment_version_positive_check'
  ) THEN
    ALTER TABLE key_tasks
      ADD CONSTRAINT key_tasks_assignment_version_positive_check
      CHECK (assignment_version > 0);
  END IF;
END;
$$;

COMMENT ON COLUMN key_tasks.assignment_version IS
  'Shared optimistic-concurrency version. Increment for every task mutation that can change handoff eligibility, assignment or lifecycle state.';

COMMIT;
