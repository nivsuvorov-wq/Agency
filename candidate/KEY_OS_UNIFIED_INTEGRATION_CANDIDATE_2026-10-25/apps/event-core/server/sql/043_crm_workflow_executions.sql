-- Durable workflow execution identity and atomic handoff to the existing background queue.
-- Apply only after 020_background_job_queue.sql, 032_crm_workflow_engine.sql,
-- 041_crm_workflow_versions.sql and 042_crm_workflow_activation.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_executions (
  id uuid PRIMARY KEY,
  execution_key text NOT NULL UNIQUE CHECK (execution_key ~ '^[a-f0-9]{64}$'),
  workflow_id uuid NOT NULL,
  workflow_version_id uuid NOT NULL,
  workflow_version integer NOT NULL CHECK (workflow_version > 0),
  source_event_id bigint NOT NULL REFERENCES key_audit_events(id) ON DELETE RESTRICT,
  trigger_occurrence_id text NOT NULL CHECK (length(trigger_occurrence_id) BETWEEN 1 AND 160),
  trigger_event_type text NOT NULL CHECK (trigger_event_type ~ '^[a-z][a-z0-9._-]{1,95}$'),
  activation_revision bigint NOT NULL CHECK (activation_revision > 0),
  plan jsonb NOT NULL CHECK (jsonb_typeof(plan) = 'object'),
  plan_fingerprint text NOT NULL CHECK (plan_fingerprint ~ '^[a-f0-9]{64}$'),
  source_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(source_snapshot) = 'object'),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','waiting','retry_wait','completed','skipped','failed','cancelled')),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  initial_job_id uuid NOT NULL UNIQUE
    REFERENCES key_background_jobs(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  failure_code text CHECK (failure_code IS NULL OR failure_code ~ '^[a-z][a-z0-9_.-]{0,119}$'),
  CONSTRAINT key_crm_workflow_executions_workflow_version_fk
    FOREIGN KEY (workflow_id, workflow_version_id)
    REFERENCES key_crm_workflow_versions(workflow_id, id) ON DELETE RESTRICT,
  CONSTRAINT key_crm_workflow_executions_occurrence_uq
    UNIQUE (workflow_id, workflow_version_id, source_event_id),
  CONSTRAINT key_crm_workflow_executions_terminal_time_ck CHECK (
    (status IN ('completed','skipped','failed','cancelled') AND finished_at IS NOT NULL)
    OR (status NOT IN ('completed','skipped','failed','cancelled') AND finished_at IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_executions_workflow_created_idx
  ON key_crm_workflow_executions(workflow_id, created_at DESC);
CREATE INDEX IF NOT EXISTS key_crm_workflow_executions_source_event_idx
  ON key_crm_workflow_executions(source_event_id);

CREATE OR REPLACE FUNCTION key_crm_workflow_executions_reject_identity_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.execution_key IS DISTINCT FROM OLD.execution_key
     OR NEW.workflow_id IS DISTINCT FROM OLD.workflow_id
     OR NEW.workflow_version_id IS DISTINCT FROM OLD.workflow_version_id
     OR NEW.workflow_version IS DISTINCT FROM OLD.workflow_version
     OR NEW.source_event_id IS DISTINCT FROM OLD.source_event_id
     OR NEW.trigger_occurrence_id IS DISTINCT FROM OLD.trigger_occurrence_id
     OR NEW.trigger_event_type IS DISTINCT FROM OLD.trigger_event_type
     OR NEW.activation_revision IS DISTINCT FROM OLD.activation_revision
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.plan_fingerprint IS DISTINCT FROM OLD.plan_fingerprint
     OR NEW.source_snapshot IS DISTINCT FROM OLD.source_snapshot
     OR NEW.initial_job_id IS DISTINCT FROM OLD.initial_job_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'workflow execution identity and pinned plan are immutable'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_executions_identity_immutable
  ON key_crm_workflow_executions;
CREATE TRIGGER key_crm_workflow_executions_identity_immutable
BEFORE UPDATE ON key_crm_workflow_executions
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_executions_reject_identity_mutation();

CREATE OR REPLACE FUNCTION key_crm_workflow_executions_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow executions cannot be deleted or truncated'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_executions_no_delete
  ON key_crm_workflow_executions;
CREATE TRIGGER key_crm_workflow_executions_no_delete
BEFORE DELETE ON key_crm_workflow_executions
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_executions_reject_delete();

DROP TRIGGER IF EXISTS key_crm_workflow_executions_no_truncate
  ON key_crm_workflow_executions;
CREATE TRIGGER key_crm_workflow_executions_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_executions
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_executions_reject_delete();

COMMENT ON TABLE key_crm_workflow_executions IS
  'Durable workflow execution identity with immutable version/plan pin and atomic initial background-job reference.';

COMMIT;
