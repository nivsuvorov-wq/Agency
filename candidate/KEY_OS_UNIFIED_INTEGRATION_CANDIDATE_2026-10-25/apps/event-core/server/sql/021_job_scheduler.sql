BEGIN;

CREATE TABLE IF NOT EXISTS key_job_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  job_type text NOT NULL CHECK (job_type ~ '^[a-z][a-z0-9_.-]{1,119}$'),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload)='object'),
  payload_version integer NOT NULL DEFAULT 1 CHECK (payload_version BETWEEN 1 AND 1000),
  priority integer NOT NULL DEFAULT 0 CHECK (priority BETWEEN -100 AND 100),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 25),
  interval_seconds integer CHECK (interval_seconds IS NULL OR interval_seconds BETWEEN 60 AND 31536000),
  next_run_at timestamptz NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  cancelled_at timestamptz,
  idempotency_key text NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 1 AND 160),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_enqueued_at timestamptz,
  last_job_id uuid REFERENCES key_background_jobs(id) ON DELETE SET NULL,
  CHECK (interval_seconds IS NULL OR interval_seconds >= 60)
);

CREATE INDEX IF NOT EXISTS key_job_schedules_due_idx
  ON key_job_schedules(next_run_at, id) WHERE enabled=true;

CREATE TABLE IF NOT EXISTS key_job_schedule_occurrences (
  id bigserial PRIMARY KEY,
  schedule_id uuid NOT NULL REFERENCES key_job_schedules(id) ON DELETE CASCADE,
  scheduled_for timestamptz NOT NULL,
  job_id uuid NOT NULL REFERENCES key_background_jobs(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(schedule_id, scheduled_for),
  UNIQUE(job_id)
);

CREATE INDEX IF NOT EXISTS key_job_schedule_occurrences_schedule_idx
  ON key_job_schedule_occurrences(schedule_id, scheduled_for DESC);

CREATE OR REPLACE FUNCTION key_job_schedules_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_job_schedules_updated_at_trg ON key_job_schedules;
CREATE TRIGGER key_job_schedules_updated_at_trg
BEFORE UPDATE ON key_job_schedules
FOR EACH ROW EXECUTE FUNCTION key_job_schedules_touch_updated_at();

COMMIT;
