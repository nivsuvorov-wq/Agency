-- Durable request/outcome ledger for workflow action effects.
-- This records intent and evidence only; it never invokes a provider.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_workflow_action_effects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id uuid NOT NULL,
  step_id text NOT NULL,
  effect_key text NOT NULL UNIQUE CHECK (effect_key ~ '^[a-f0-9]{64}$'),
  provider_key text NOT NULL CHECK (provider_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  operation_key text NOT NULL CHECK (operation_key ~ '^[a-z][a-z0-9_.-]{1,119}$'),
  provider_supports_idempotency boolean NOT NULL,
  provider_idempotency_key text NOT NULL CHECK (length(provider_idempotency_key) BETWEEN 1 AND 255),
  request_fingerprint text NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  request_payload jsonb NOT NULL CHECK (jsonb_typeof(request_payload) = 'object'),
  status text NOT NULL DEFAULT 'prepared'
    CHECK (status IN ('prepared','dispatching','succeeded','failed','unknown')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  provider_reference text CHECK (provider_reference IS NULL OR length(provider_reference) <= 255),
  response_payload jsonb CHECK (response_payload IS NULL OR jsonb_typeof(response_payload) = 'object'),
  error_code text CHECK (error_code IS NULL OR error_code ~ '^[a-z][a-z0-9_.-]{0,119}$'),
  resolution_evidence text CHECK (resolution_evidence IS NULL OR length(resolution_evidence) BETWEEN 1 AND 2000),
  resolved_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  dispatch_started_at timestamptz,
  finished_at timestamptz,
  reconciled_at timestamptz,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  CONSTRAINT key_crm_workflow_action_effects_step_fk
    FOREIGN KEY (execution_id, step_id)
    REFERENCES key_crm_workflow_execution_steps(execution_id, step_id) ON DELETE RESTRICT,
  CONSTRAINT key_crm_workflow_action_effects_step_uq UNIQUE (execution_id, step_id),
  CONSTRAINT key_crm_workflow_action_effects_key_fk
    FOREIGN KEY (effect_key) REFERENCES key_crm_workflow_execution_steps(effect_key) ON DELETE RESTRICT,
  CONSTRAINT key_crm_workflow_action_effects_terminal_time_ck CHECK (
    (status IN ('succeeded','failed') AND finished_at IS NOT NULL)
    OR (status NOT IN ('succeeded','failed') AND finished_at IS NULL)
  ),
  CONSTRAINT key_crm_workflow_action_effects_reconcile_ck CHECK (
    (reconciled_at IS NULL AND resolved_by IS NULL AND resolution_evidence IS NULL)
    OR (reconciled_at IS NOT NULL AND resolved_by IS NOT NULL AND resolution_evidence IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_action_effects_reconcile_idx
  ON key_crm_workflow_action_effects(status, dispatch_started_at)
  WHERE status IN ('dispatching','unknown');

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'workflow action effect records cannot be deleted'
      USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.execution_id IS DISTINCT FROM OLD.execution_id
       OR NEW.step_id IS DISTINCT FROM OLD.step_id
       OR NEW.effect_key IS DISTINCT FROM OLD.effect_key
       OR NEW.provider_key IS DISTINCT FROM OLD.provider_key
       OR NEW.operation_key IS DISTINCT FROM OLD.operation_key
       OR NEW.provider_supports_idempotency IS DISTINCT FROM OLD.provider_supports_idempotency
       OR NEW.provider_idempotency_key IS DISTINCT FROM OLD.provider_idempotency_key
       OR NEW.request_fingerprint IS DISTINCT FROM OLD.request_fingerprint
       OR NEW.request_payload IS DISTINCT FROM OLD.request_payload
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'workflow action effect request identity is immutable'
        USING ERRCODE = '55000';
    END IF;
    IF NOT (
      (OLD.status='prepared' AND NEW.status='dispatching') OR
      (OLD.status='dispatching' AND NEW.status IN ('succeeded','failed','unknown')) OR
      (OLD.status='unknown' AND NEW.status IN ('prepared','succeeded','failed'))
    ) THEN
      RAISE EXCEPTION 'invalid workflow action effect state transition'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.revision <> OLD.revision + 1 THEN
      RAISE EXCEPTION 'workflow action effect revision must advance exactly once'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.attempt_count < OLD.attempt_count OR
       NEW.attempt_count > OLD.attempt_count + 1 THEN
      RAISE EXCEPTION 'invalid workflow action effect attempt counter'
        USING ERRCODE = '23514';
    END IF;
    IF OLD.status <> 'unknown' AND
       (NEW.resolution_evidence IS DISTINCT FROM OLD.resolution_evidence OR
        NEW.resolved_by IS DISTINCT FROM OLD.resolved_by OR
        NEW.reconciled_at IS DISTINCT FROM OLD.reconciled_at) THEN
      RAISE EXCEPTION 'only unknown workflow action effects can be reconciled'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_guard_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_guard_trg
BEFORE UPDATE OR DELETE ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_guard();

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_reject_truncate()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'workflow action effect records cannot be truncated'
    USING ERRCODE = '55000';
END;
$$;
DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_no_truncate
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_action_effects
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_action_effects_reject_truncate();

CREATE OR REPLACE FUNCTION key_crm_workflow_action_step_completion_guard()
RETURNS trigger LANGUAGE plpgsql AS $
DECLARE
  effect_status text;
BEGIN
  IF NEW.operation='action' AND NEW.status IN ('completed','failed','skipped','cancelled')
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT status INTO effect_status
    FROM key_crm_workflow_action_effects
    WHERE execution_id=NEW.execution_id AND step_id=NEW.step_id
      AND effect_key=NEW.effect_key;
    IF NEW.status='completed' AND effect_status IS DISTINCT FROM 'succeeded' THEN
      RAISE EXCEPTION 'action step cannot complete without a succeeded durable effect'
        USING ERRCODE = '23514';
    END IF;
    IF effect_status IN ('dispatching','unknown') THEN
      RAISE EXCEPTION 'action step cannot become terminal while provider outcome is uncertain'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_step_completion_guard_trg
  ON key_crm_workflow_execution_steps;
CREATE TRIGGER key_crm_workflow_action_step_completion_guard_trg
BEFORE UPDATE OF status ON key_crm_workflow_execution_steps
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_step_completion_guard();

COMMENT ON TABLE key_crm_workflow_action_effects IS
  'Append-only request identity and revisioned provider outcome ledger. Unknown outcomes require explicit evidence-based reconciliation; no provider calls occur here.';
COMMIT;
