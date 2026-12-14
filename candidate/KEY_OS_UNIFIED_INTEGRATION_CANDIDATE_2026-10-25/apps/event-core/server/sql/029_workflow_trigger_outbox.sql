-- Canonical KEY OS migration 029: narrow transactional audit-to-outbox boundary.
-- Depends on migration 021 (durable job queue) and 005/006 (audit event store/immutability).
-- This outbox does not enable the generic workflow engine or any delivery worker.
BEGIN;

CREATE TABLE IF NOT EXISTS key_workflow_trigger_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_event_id bigint NOT NULL
    REFERENCES key_audit_events(id) ON DELETE RESTRICT,
  event_schema_version smallint NOT NULL DEFAULT 1 CHECK (event_schema_version = 1),
  event_type text NOT NULL CHECK (event_type IN (
    'lead.created.manual', 'lead.assigned', 'lead.reassigned',
    'interaction.recorded', 'task.created'
  )),
  entity_type text NOT NULL CHECK (length(trim(entity_type)) > 0),
  entity_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(payload) = 'object'),
  event_fingerprint char(64) NOT NULL
    CHECK (event_fingerprint ~ '^[a-f0-9]{64}$'),
  delivery_status text NOT NULL DEFAULT 'pending'
    CHECK (delivery_status IN ('pending','enqueued')),
  queue_job_id uuid
    REFERENCES key_background_jobs(id) ON DELETE RESTRICT,
  enqueued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_workflow_trigger_outbox_event_entity_ck CHECK (
    (event_type IN ('lead.created.manual','lead.assigned','lead.reassigned') AND entity_type = 'lead')
    OR (event_type = 'interaction.recorded' AND entity_type = 'interaction')
    OR (event_type = 'task.created' AND entity_type = 'task')
  ),
  CONSTRAINT key_workflow_trigger_outbox_source_event_uq UNIQUE(source_event_id),
  CONSTRAINT key_workflow_trigger_outbox_delivery_consistency CHECK (
    (delivery_status = 'pending' AND queue_job_id IS NULL AND enqueued_at IS NULL)
    OR
    (delivery_status = 'enqueued' AND queue_job_id IS NOT NULL AND enqueued_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS key_workflow_trigger_outbox_pending_idx
  ON key_workflow_trigger_outbox(created_at, id)
  WHERE delivery_status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS key_workflow_trigger_outbox_queue_job_uq
  ON key_workflow_trigger_outbox(queue_job_id)
  WHERE queue_job_id IS NOT NULL;

CREATE OR REPLACE FUNCTION key_workflow_trigger_outbox_reject_payload_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF ROW(
    NEW.id, NEW.source_event_id, NEW.event_schema_version, NEW.event_type, NEW.entity_type, NEW.entity_id,
    NEW.occurred_at, NEW.payload, NEW.event_fingerprint, NEW.created_at
  ) IS DISTINCT FROM ROW(
    OLD.id, OLD.source_event_id, OLD.event_schema_version, OLD.event_type, OLD.entity_type, OLD.entity_id,
    OLD.occurred_at, OLD.payload, OLD.event_fingerprint, OLD.created_at
  ) THEN
    RAISE EXCEPTION 'workflow trigger outbox event payload is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF OLD.delivery_status = 'enqueued' AND ROW(NEW.delivery_status, NEW.queue_job_id, NEW.enqueued_at)
       IS DISTINCT FROM ROW(OLD.delivery_status, OLD.queue_job_id, OLD.enqueued_at) THEN
    RAISE EXCEPTION 'workflow trigger outbox delivery is terminal once enqueued'
      USING ERRCODE = '55000';
  END IF;
  IF OLD.delivery_status = 'pending' AND NEW.delivery_status NOT IN ('pending','enqueued') THEN
    RAISE EXCEPTION 'invalid workflow trigger outbox delivery transition'
      USING ERRCODE = '55000';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_workflow_trigger_outbox_payload_immutable_trg
  ON key_workflow_trigger_outbox;
CREATE TRIGGER key_workflow_trigger_outbox_payload_immutable_trg
BEFORE UPDATE ON key_workflow_trigger_outbox
FOR EACH ROW EXECUTE FUNCTION key_workflow_trigger_outbox_reject_payload_mutation();

CREATE OR REPLACE FUNCTION key_workflow_trigger_outbox_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow trigger outbox rows cannot be deleted'
    USING ERRCODE = '55000';
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS key_workflow_trigger_outbox_no_delete_trg
  ON key_workflow_trigger_outbox;
CREATE TRIGGER key_workflow_trigger_outbox_no_delete_trg
BEFORE DELETE ON key_workflow_trigger_outbox
FOR EACH ROW EXECUTE FUNCTION key_workflow_trigger_outbox_reject_delete();

DROP TRIGGER IF EXISTS key_workflow_trigger_outbox_no_truncate_trg
  ON key_workflow_trigger_outbox;
CREATE TRIGGER key_workflow_trigger_outbox_no_truncate_trg
BEFORE TRUNCATE ON key_workflow_trigger_outbox
FOR EACH STATEMENT EXECUTE FUNCTION key_workflow_trigger_outbox_reject_delete();

COMMENT ON TABLE key_workflow_trigger_outbox IS
  'Immutable Event Core workflow trigger occurrences with separately mutable queue handoff metadata. DELETE/TRUNCATE are blocked pending an approved retention policy.';

COMMIT;
