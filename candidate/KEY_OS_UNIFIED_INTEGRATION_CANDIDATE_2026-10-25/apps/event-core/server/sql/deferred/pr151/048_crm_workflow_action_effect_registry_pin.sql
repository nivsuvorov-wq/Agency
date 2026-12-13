-- Pin the exact trusted provider registry snapshot used to prepare each effect.
BEGIN;

ALTER TABLE key_crm_workflow_action_effects
  ADD COLUMN IF NOT EXISTS provider_registry_revision bigint,
  ADD COLUMN IF NOT EXISTS provider_registry_fingerprint text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_action_effects_registry_pair_ck'
      AND conrelid='key_crm_workflow_action_effects'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_action_effects
      ADD CONSTRAINT key_crm_workflow_action_effects_registry_pair_ck
      CHECK (
        (provider_registry_revision IS NULL AND provider_registry_fingerprint IS NULL)
        OR
        (provider_registry_revision IS NOT NULL AND provider_registry_fingerprint IS NOT NULL
         AND provider_registry_revision > 0 AND provider_registry_fingerprint ~ '^[a-f0-9]{64}
      );
  END IF;
END;
$$;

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
       OR NEW.provider_registry_revision IS DISTINCT FROM OLD.provider_registry_revision
       OR NEW.provider_registry_fingerprint IS DISTINCT FROM OLD.provider_registry_fingerprint
       OR NEW.request_fingerprint IS DISTINCT FROM OLD.request_fingerprint
       OR NEW.request_payload IS DISTINCT FROM OLD.request_payload
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'workflow action effect request identity is immutable'
        USING ERRCODE = '55000';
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
    IF NOT (
      (OLD.status='prepared' AND NEW.status='dispatching') OR
      (OLD.status='dispatching' AND NEW.status IN ('succeeded','failed','unknown')) OR
      (OLD.status='unknown' AND NEW.status IN ('prepared','succeeded','failed'))
    ) THEN
      RAISE EXCEPTION 'invalid workflow action effect state transition'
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

COMMENT ON COLUMN key_crm_workflow_action_effects.provider_registry_revision IS
  'Immutable trusted provider capability registry revision used when this effect was prepared.';
COMMENT ON COLUMN key_crm_workflow_action_effects.provider_registry_fingerprint IS
  'Immutable SHA-256 fingerprint of the trusted provider capability registry snapshot.';

COMMIT;
)
      );
  END IF;
END;
$$;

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
       OR NEW.provider_registry_revision IS DISTINCT FROM OLD.provider_registry_revision
       OR NEW.provider_registry_fingerprint IS DISTINCT FROM OLD.provider_registry_fingerprint
       OR NEW.request_fingerprint IS DISTINCT FROM OLD.request_fingerprint
       OR NEW.request_payload IS DISTINCT FROM OLD.request_payload
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'workflow action effect request identity is immutable'
        USING ERRCODE = '55000';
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
    IF NOT (
      (OLD.status='prepared' AND NEW.status='dispatching') OR
      (OLD.status='dispatching' AND NEW.status IN ('succeeded','failed','unknown')) OR
      (OLD.status='unknown' AND NEW.status IN ('prepared','succeeded','failed'))
    ) THEN
      RAISE EXCEPTION 'invalid workflow action effect state transition'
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

COMMENT ON COLUMN key_crm_workflow_action_effects.provider_registry_revision IS
  'Immutable trusted provider capability registry revision used when this effect was prepared.';
COMMENT ON COLUMN key_crm_workflow_action_effects.provider_registry_fingerprint IS
  'Immutable SHA-256 fingerprint of the trusted provider capability registry snapshot.';

COMMIT;
