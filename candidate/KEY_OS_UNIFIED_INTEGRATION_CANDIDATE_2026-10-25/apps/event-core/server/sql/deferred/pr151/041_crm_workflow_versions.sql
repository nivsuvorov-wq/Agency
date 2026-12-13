-- Immutable workflow version snapshots.
-- Apply only after 032_crm_workflow_engine.sql and 006_audit_append_only.sql.
-- This migration is additive and is not applied by this commit.
BEGIN;

ALTER TABLE key_crm_workflows
  ADD COLUMN IF NOT EXISTS version_revision bigint NOT NULL DEFAULT 0
  CHECK (version_revision >= 0);

CREATE TABLE IF NOT EXISTS key_crm_workflow_versions (
  id uuid PRIMARY KEY,
  workflow_id uuid NOT NULL
    REFERENCES key_crm_workflows(id) ON DELETE RESTRICT,
  version_number integer NOT NULL CHECK (version_number > 0),
  schema_version smallint NOT NULL DEFAULT 1 CHECK (schema_version = 1),
  graph jsonb NOT NULL CHECK (jsonb_typeof(graph) = 'object'),
  graph_fingerprint text NOT NULL
    CHECK (graph_fingerprint ~ '^[a-f0-9]{64}$'),
  compiled_plan jsonb NOT NULL CHECK (jsonb_typeof(compiled_plan) = 'object'),
  plan_fingerprint text NOT NULL
    CHECK (plan_fingerprint ~ '^[a-f0-9]{64}$'),
  compiler_version integer NOT NULL CHECK (compiler_version > 0),
  registry_fingerprint text NOT NULL
    CHECK (registry_fingerprint ~ '^[a-f0-9]{64}$'),
  idempotency_key text NOT NULL
    CHECK (length(idempotency_key) BETWEEN 1 AND 128),
  request_fingerprint text NOT NULL
    CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  created_by uuid NOT NULL
    REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_workflow_versions_workflow_number_uq
    UNIQUE (workflow_id, version_number),
  CONSTRAINT key_crm_workflow_versions_workflow_idempotency_uq
    UNIQUE (workflow_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_versions_created_idx
  ON key_crm_workflow_versions(workflow_id, created_at DESC, version_number DESC);

CREATE OR REPLACE FUNCTION key_crm_workflow_versions_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow version snapshots are immutable'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_versions_no_row_mutation
  ON key_crm_workflow_versions;
CREATE TRIGGER key_crm_workflow_versions_no_row_mutation
BEFORE UPDATE OR DELETE ON key_crm_workflow_versions
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_versions_reject_mutation();

DROP TRIGGER IF EXISTS key_crm_workflow_versions_no_truncate
  ON key_crm_workflow_versions;
CREATE TRIGGER key_crm_workflow_versions_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_versions
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_versions_reject_mutation();

COMMENT ON TABLE key_crm_workflow_versions IS
  'Immutable, compiler-pinned workflow graph and plan snapshots. Activation state is stored separately.';

COMMIT;
