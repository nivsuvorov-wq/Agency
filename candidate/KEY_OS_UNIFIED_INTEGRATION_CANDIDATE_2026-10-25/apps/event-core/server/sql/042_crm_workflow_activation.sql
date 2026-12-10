-- Workflow activation is a mutable projection plus an immutable decision history.
-- Apply only after 041_crm_workflow_versions.sql and 006_audit_append_only.sql.
-- No legacy enabled flag is read or changed by this migration.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS key_crm_workflow_versions_workflow_id_uq
  ON key_crm_workflow_versions(workflow_id, id);

CREATE TABLE IF NOT EXISTS key_crm_workflow_activation_events (
  id uuid PRIMARY KEY,
  workflow_id uuid NOT NULL
    REFERENCES key_crm_workflows(id) ON DELETE RESTRICT,
  activation_revision bigint NOT NULL CHECK (activation_revision > 0),
  operation text NOT NULL CHECK (operation IN ('activate', 'deactivate')),
  workflow_version_id uuid,
  idempotency_key text NOT NULL
    CHECK (length(idempotency_key) BETWEEN 1 AND 128),
  request_fingerprint text NOT NULL
    CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_workflow_activation_events_operation_version_ck
    CHECK (
      (operation = 'activate' AND workflow_version_id IS NOT NULL) OR
      (operation = 'deactivate' AND workflow_version_id IS NULL)
    ),
  CONSTRAINT key_crm_workflow_activation_events_workflow_version_fk
    FOREIGN KEY (workflow_id, workflow_version_id)
    REFERENCES key_crm_workflow_versions(workflow_id, id) ON DELETE RESTRICT,
  CONSTRAINT key_crm_workflow_activation_events_revision_uq
    UNIQUE (workflow_id, activation_revision),
  CONSTRAINT key_crm_workflow_activation_events_idempotency_uq
    UNIQUE (workflow_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_activation_events_created_idx
  ON key_crm_workflow_activation_events(workflow_id, created_at DESC, activation_revision DESC);

CREATE INDEX IF NOT EXISTS key_crm_workflow_versions_graph_gin_idx
  ON key_crm_workflow_versions USING GIN (graph jsonb_path_ops);

CREATE TABLE IF NOT EXISTS key_crm_workflow_activation_state (
  workflow_id uuid PRIMARY KEY
    REFERENCES key_crm_workflows(id) ON DELETE RESTRICT,
  active_workflow_version_id uuid,
  activation_revision bigint NOT NULL DEFAULT 0 CHECK (activation_revision >= 0),
  last_event_id uuid REFERENCES key_crm_workflow_activation_events(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_workflow_activation_state_workflow_version_fk
    FOREIGN KEY (workflow_id, active_workflow_version_id)
    REFERENCES key_crm_workflow_versions(workflow_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS key_crm_workflow_activation_state_active_version_idx
  ON key_crm_workflow_activation_state(active_workflow_version_id)
  WHERE active_workflow_version_id IS NOT NULL;

CREATE OR REPLACE FUNCTION key_crm_workflow_activation_events_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow activation history is immutable'
    USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION key_crm_workflow_activation_state_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow activation state cannot be deleted or truncated'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS key_crm_workflow_activation_state_no_delete
  ON key_crm_workflow_activation_state;
CREATE TRIGGER key_crm_workflow_activation_state_no_delete
BEFORE DELETE ON key_crm_workflow_activation_state
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_activation_state_reject_delete();

DROP TRIGGER IF EXISTS key_crm_workflow_activation_state_no_truncate
  ON key_crm_workflow_activation_state;
CREATE TRIGGER key_crm_workflow_activation_state_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_activation_state
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_activation_state_reject_delete();

DROP TRIGGER IF EXISTS key_crm_workflow_activation_events_no_row_mutation
  ON key_crm_workflow_activation_events;
CREATE TRIGGER key_crm_workflow_activation_events_no_row_mutation
BEFORE UPDATE OR DELETE ON key_crm_workflow_activation_events
FOR EACH ROW EXECUTE FUNCTION key_crm_workflow_activation_events_reject_mutation();

DROP TRIGGER IF EXISTS key_crm_workflow_activation_events_no_truncate
  ON key_crm_workflow_activation_events;
CREATE TRIGGER key_crm_workflow_activation_events_no_truncate
BEFORE TRUNCATE ON key_crm_workflow_activation_events
FOR EACH STATEMENT EXECUTE FUNCTION key_crm_workflow_activation_events_reject_mutation();

COMMENT ON TABLE key_crm_workflow_activation_state IS
  'Current activation projection. Exactly zero or one immutable workflow version is active per workflow.';
COMMENT ON TABLE key_crm_workflow_activation_events IS
  'Append-only activation/deactivation decisions with optimistic revision and idempotency identity.';

COMMIT;
