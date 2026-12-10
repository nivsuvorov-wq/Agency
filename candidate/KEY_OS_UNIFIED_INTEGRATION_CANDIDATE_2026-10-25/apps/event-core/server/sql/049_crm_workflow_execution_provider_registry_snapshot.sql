-- Pin the complete trusted provider registry snapshot to each workflow execution.
BEGIN;

ALTER TABLE key_crm_workflow_executions
  ADD COLUMN IF NOT EXISTS provider_registry_revision bigint,
  ADD COLUMN IF NOT EXISTS provider_registry_fingerprint text,
  ADD COLUMN IF NOT EXISTS provider_registry_snapshot jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_executions_provider_registry_pin_ck'
      AND conrelid='key_crm_workflow_executions'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_executions
      ADD CONSTRAINT key_crm_workflow_executions_provider_registry_pin_ck
      CHECK (
        (provider_registry_revision IS NULL AND provider_registry_fingerprint IS NULL
          AND provider_registry_snapshot IS NULL)
        OR
        (provider_registry_revision IS NOT NULL AND provider_registry_revision > 0
          AND provider_registry_fingerprint IS NOT NULL
          AND provider_registry_fingerprint ~ '^[a-f0-9]{64}$'
          AND jsonb_typeof(provider_registry_snapshot)='object'
          AND (provider_registry_snapshot->>'revision')::bigint=provider_registry_revision
          AND provider_registry_snapshot->>'fingerprint'=provider_registry_fingerprint)
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_executions_reject_identity_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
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
     OR NEW.provider_registry_revision IS DISTINCT FROM OLD.provider_registry_revision
     OR NEW.provider_registry_fingerprint IS DISTINCT FROM OLD.provider_registry_fingerprint
     OR NEW.provider_registry_snapshot IS DISTINCT FROM OLD.provider_registry_snapshot
     OR NEW.initial_job_id IS DISTINCT FROM OLD.initial_job_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'workflow execution identity and pinned snapshots are immutable'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON COLUMN key_crm_workflow_executions.provider_registry_snapshot IS
  'Immutable full trusted provider capability registry and action-type binding snapshot used by this execution.';
COMMENT ON COLUMN key_crm_workflow_executions.provider_registry_fingerprint IS
  'SHA-256 fingerprint of the trusted provider capability registry pinned at execution creation.';

COMMIT;
