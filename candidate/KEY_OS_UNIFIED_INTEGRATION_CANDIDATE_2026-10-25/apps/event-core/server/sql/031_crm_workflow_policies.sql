-- Manager-configured CRM SLA policies. Evaluations are read-only previews;
-- this migration does not schedule jobs or fabricate interactions/tasks.
BEGIN;
CREATE TABLE IF NOT EXISTS key_crm_workflow_policies (
  policy_key text PRIMARY KEY CHECK (policy_key IN ('first_response','lead_inactivity','task_overdue')),
  enabled boolean NOT NULL DEFAULT false,
  threshold_minutes integer NOT NULL CHECK (threshold_minutes BETWEEN 1 AND 10080),
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
