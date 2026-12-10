-- Persist verifier-approved reconciliation provenance alongside the effect resolution.
BEGIN;

ALTER TABLE key_crm_workflow_action_effects
  ADD COLUMN IF NOT EXISTS resolution_provenance jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_crm_workflow_action_effects_resolution_provenance_ck'
      AND conrelid='key_crm_workflow_action_effects'::regclass
  ) THEN
    ALTER TABLE key_crm_workflow_action_effects
      ADD CONSTRAINT key_crm_workflow_action_effects_resolution_provenance_ck
      CHECK (
        resolution_provenance IS NULL
        OR (
          jsonb_typeof(resolution_provenance)='object'
          AND reconciled_at IS NOT NULL
          AND resolution_provenance->>'verified'='true'
          AND resolution_provenance->>'effectKey'=effect_key
          AND resolution_provenance->>'providerKey'=provider_key
          AND resolution_provenance->>'operationKey'=operation_key
          AND resolution_provenance->>'registryRevision'=provider_registry_revision::text
          AND resolution_provenance->>'registryFingerprint'=provider_registry_fingerprint
          AND resolution_provenance->>'signatureAlgorithm'='hmac-sha256'
          AND COALESCE(resolution_provenance->>'signingKeyId','') ~ '^[A-Za-z0-9_.-]{1,80}$'
          AND COALESCE(resolution_provenance->>'adapterKey','') ~ '^[a-z][a-z0-9_.-]{1,119}$'
          AND COALESCE(resolution_provenance->>'adapterVersion','') ~ '^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$'
          AND COALESCE(resolution_provenance->>'adapterContractFingerprint','') ~ '^[a-f0-9]{64}$'
          AND COALESCE(resolution_provenance->>'lookupKeyFingerprint','') ~ '^[a-f0-9]{64}$'
          AND COALESCE(resolution_provenance->>'evidenceDigest','') ~ '^[a-f0-9]{64}
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_provenance_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.resolution_provenance IS NOT NULL
     AND NEW.resolution_provenance IS DISTINCT FROM OLD.resolution_provenance THEN
    RAISE EXCEPTION 'workflow action effect reconciliation provenance is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.resolution_provenance IS NOT NULL AND OLD.status <> 'unknown' THEN
    RAISE EXCEPTION 'only unknown workflow action effects can receive reconciliation provenance'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_provenance_guard_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_provenance_guard_trg
BEFORE UPDATE ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_provenance_guard();

COMMENT ON COLUMN key_crm_workflow_action_effects.resolution_provenance IS
  'Immutable verifier-approved evidence provenance bound to the exact effect and execution-pinned provider registry.';

COMMIT;

          AND COALESCE(resolution_provenance->>'signatureDigest','') ~ '^[a-f0-9]{64}
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_provenance_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.resolution_provenance IS NOT NULL
     AND NEW.resolution_provenance IS DISTINCT FROM OLD.resolution_provenance THEN
    RAISE EXCEPTION 'workflow action effect reconciliation provenance is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.resolution_provenance IS NOT NULL AND OLD.status <> 'unknown' THEN
    RAISE EXCEPTION 'only unknown workflow action effects can receive reconciliation provenance'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_provenance_guard_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_provenance_guard_trg
BEFORE UPDATE ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_provenance_guard();

COMMENT ON COLUMN key_crm_workflow_action_effects.resolution_provenance IS
  'Immutable verifier-approved evidence provenance bound to the exact effect and execution-pinned provider registry.';

COMMIT;

          AND COALESCE(resolution_provenance->>'evidenceId','') ~ '^[0-9a-fA-F-]{36}
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_provenance_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.resolution_provenance IS NOT NULL
     AND NEW.resolution_provenance IS DISTINCT FROM OLD.resolution_provenance THEN
    RAISE EXCEPTION 'workflow action effect reconciliation provenance is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.resolution_provenance IS NOT NULL AND OLD.status <> 'unknown' THEN
    RAISE EXCEPTION 'only unknown workflow action effects can receive reconciliation provenance'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_provenance_guard_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_provenance_guard_trg
BEFORE UPDATE ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_provenance_guard();

COMMENT ON COLUMN key_crm_workflow_action_effects.resolution_provenance IS
  'Immutable verifier-approved evidence provenance bound to the exact effect and execution-pinned provider registry.';

COMMIT;

          AND COALESCE(resolution_provenance->>'issuedAt','') <> ''
          AND COALESCE(resolution_provenance->>'expiresAt','') <> ''
          AND COALESCE(resolution_provenance->>'observedAt','') <> ''
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_action_effects_provenance_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.resolution_provenance IS NOT NULL
     AND NEW.resolution_provenance IS DISTINCT FROM OLD.resolution_provenance THEN
    RAISE EXCEPTION 'workflow action effect reconciliation provenance is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.resolution_provenance IS NOT NULL AND OLD.status <> 'unknown' THEN
    RAISE EXCEPTION 'only unknown workflow action effects can receive reconciliation provenance'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_action_effects_provenance_guard_trg
  ON key_crm_workflow_action_effects;
CREATE TRIGGER key_crm_workflow_action_effects_provenance_guard_trg
BEFORE UPDATE ON key_crm_workflow_action_effects
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_action_effects_provenance_guard();

COMMENT ON COLUMN key_crm_workflow_action_effects.resolution_provenance IS
  'Immutable verifier-approved evidence provenance bound to the exact effect and execution-pinned provider registry.';

COMMIT;
