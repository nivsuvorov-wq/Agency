-- Isolated KEY OS lead-assignment proof schema.
-- Apply only to a disposable test schema after the base CRM tables exist.
-- This file is not a production migration and is not part of the canonical source archive.
BEGIN;

ALTER TABLE key_leads
  ADD COLUMN IF NOT EXISTS assignment_version bigint NOT NULL DEFAULT 1
  CHECK (assignment_version > 0);

ALTER TABLE key_tasks
  ADD COLUMN IF NOT EXISTS assignment_version bigint NOT NULL DEFAULT 1
  CHECK (assignment_version > 0);

CREATE TABLE IF NOT EXISTS key_lead_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  previous_assignee_id uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  new_assignee_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL,
  reason text,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_lead_assignments_request_uq UNIQUE (actor_id, request_id),
  CONSTRAINT key_lead_assignments_request_nonblank CHECK (length(trim(request_id)) > 0),
  CONSTRAINT key_lead_assignments_reason_nonblank CHECK (reason IS NULL OR length(trim(reason)) > 0),
  CONSTRAINT key_lead_assignments_reassignment_reason CHECK (
    previous_assignee_id IS NULL OR
    (previous_assignee_id <> new_assignee_id AND reason IS NOT NULL AND length(trim(reason)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS key_lead_assignments_lead_time_idx
  ON key_lead_assignments(lead_id, assigned_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS key_task_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES key_tasks(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  previous_assignee_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  new_assignee_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_task_assignments_request_uq UNIQUE (task_id, actor_id, request_id),
  CONSTRAINT key_task_assignments_request_nonblank CHECK (length(trim(request_id)) > 0),
  CONSTRAINT key_task_assignments_real_change CHECK (previous_assignee_id <> new_assignee_id)
);

CREATE INDEX IF NOT EXISTS key_task_assignments_lead_time_idx
  ON key_task_assignments(lead_id, assigned_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS key_lead_assignment_commands (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL,
  payload_hash text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, request_id),
  CONSTRAINT key_lead_assignment_commands_hash_hex CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT key_lead_assignment_commands_request_nonblank CHECK (length(trim(request_id)) > 0)
);

CREATE OR REPLACE FUNCTION key_os_assignment_history_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'assignment history is append-only'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_lead_assignments_no_update_delete ON key_lead_assignments;
CREATE TRIGGER key_lead_assignments_no_update_delete
  BEFORE UPDATE OR DELETE ON key_lead_assignments
  FOR EACH ROW EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

DROP TRIGGER IF EXISTS key_lead_assignments_no_truncate ON key_lead_assignments;
CREATE TRIGGER key_lead_assignments_no_truncate
  BEFORE TRUNCATE ON key_lead_assignments
  FOR EACH STATEMENT EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

DROP TRIGGER IF EXISTS key_task_assignments_no_update_delete ON key_task_assignments;
CREATE TRIGGER key_task_assignments_no_update_delete
  BEFORE UPDATE OR DELETE ON key_task_assignments
  FOR EACH ROW EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

DROP TRIGGER IF EXISTS key_task_assignments_no_truncate ON key_task_assignments;
CREATE TRIGGER key_task_assignments_no_truncate
  BEFORE TRUNCATE ON key_task_assignments
  FOR EACH STATEMENT EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

-- Command receipts are operational idempotency records, not business history:
-- updates/truncation are blocked, while a future approved retention job may delete old rows.
DROP TRIGGER IF EXISTS key_lead_assignment_commands_no_update_delete ON key_lead_assignment_commands;
DROP TRIGGER IF EXISTS key_lead_assignment_commands_no_truncate ON key_lead_assignment_commands;
DROP TRIGGER IF EXISTS key_lead_assignment_commands_no_update ON key_lead_assignment_commands;
CREATE TRIGGER key_lead_assignment_commands_no_update
  BEFORE UPDATE ON key_lead_assignment_commands
  FOR EACH ROW EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

CREATE TRIGGER key_lead_assignment_commands_no_truncate
  BEFORE TRUNCATE ON key_lead_assignment_commands
  FOR EACH STATEMENT EXECUTE FUNCTION key_os_assignment_history_reject_mutation();

COMMIT;