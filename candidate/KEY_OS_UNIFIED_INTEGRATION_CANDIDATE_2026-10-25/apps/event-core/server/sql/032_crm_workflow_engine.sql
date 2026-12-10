-- KEY OS workflow engine v1: event-triggered internal notifications.
-- Execution is explicit (API call), bounded, and idempotent. No scheduler is installed.
BEGIN;
CREATE TABLE IF NOT EXISTS key_crm_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  trigger_event_type text NOT NULL CHECK (trigger_event_type IN (
    'lead.created.manual','lead.assigned','lead.reassigned',
    'interaction.recorded','task.created'
  )),
  action_type text NOT NULL CHECK (action_type IN ('notify_manager','notify_assignee')),
  notification_title text NOT NULL CHECK (length(trim(notification_title)) BETWEEN 1 AND 160),
  notification_message text NOT NULL CHECK (length(trim(notification_message)) BETWEEN 1 AND 1000),
  enabled boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(created_by,idempotency_key)
);
CREATE INDEX IF NOT EXISTS key_crm_workflows_enabled_idx
  ON key_crm_workflows(enabled, created_at);
CREATE TABLE IF NOT EXISTS key_crm_workflow_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES key_crm_workflows(id) ON DELETE RESTRICT,
  workflow_version integer NOT NULL CHECK (workflow_version > 0),
  source_event_id bigint NOT NULL REFERENCES key_audit_events(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('completed','skipped')),
  notification_count integer NOT NULL DEFAULT 0 CHECK (notification_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workflow_id, source_event_id)
);
CREATE INDEX IF NOT EXISTS key_crm_workflow_runs_created_idx
  ON key_crm_workflow_runs(created_at DESC);
CREATE TABLE IF NOT EXISTS key_crm_workflow_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES key_crm_workflow_runs(id) ON DELETE RESTRICT,
  workflow_id uuid NOT NULL REFERENCES key_crm_workflows(id) ON DELETE RESTRICT,
  recipient_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  source_event_id bigint NOT NULL REFERENCES key_audit_events(id) ON DELETE RESTRICT,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(run_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS key_crm_workflow_notifications_recipient_idx
  ON key_crm_workflow_notifications(recipient_id, created_at DESC);
COMMIT;
