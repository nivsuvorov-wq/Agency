-- Durable background job queue. Apply only through the approved migration runner.
-- Canonical Event Core migration runner owns the transaction and checksum ledger.

CREATE TABLE IF NOT EXISTS key_background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL CHECK (job_type ~ '^[a-z][a-z0-9_.-]{1,119}$'),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  payload_version integer NOT NULL DEFAULT 1 CHECK (payload_version > 0),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','retry_wait','succeeded','dead','cancelled')),
  priority smallint NOT NULL DEFAULT 0 CHECK (priority BETWEEN -100 AND 100),
  run_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 25),
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 200),
  correlation_id uuid,
  locked_by text,
  locked_until timestamptz,
  heartbeat_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  last_error_code text CHECK (last_error_code IS NULL OR length(last_error_code) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_background_jobs_lease_consistency CHECK (
    (status = 'running' AND locked_by IS NOT NULL AND locked_until IS NOT NULL)
    OR (status <> 'running' AND locked_by IS NULL AND locked_until IS NULL)
  ),
  CONSTRAINT key_background_jobs_terminal_time CHECK (
    (status IN ('succeeded','dead','cancelled') AND finished_at IS NOT NULL)
    OR (status NOT IN ('succeeded','dead','cancelled') AND finished_at IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS key_background_jobs_idempotency_uq
  ON key_background_jobs(job_type, idempotency_key);
CREATE INDEX IF NOT EXISTS key_background_jobs_claim_idx
  ON key_background_jobs(priority DESC, run_at, created_at)
  WHERE status IN ('queued','retry_wait');
CREATE INDEX IF NOT EXISTS key_background_jobs_expired_lease_idx
  ON key_background_jobs(locked_until)
  WHERE status = 'running';
CREATE INDEX IF NOT EXISTS key_background_jobs_type_status_idx
  ON key_background_jobs(job_type, status, created_at DESC);

CREATE TABLE IF NOT EXISTS key_background_job_attempts (
  id bigserial PRIMARY KEY,
  job_id uuid NOT NULL REFERENCES key_background_jobs(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  worker_id text NOT NULL CHECK (length(worker_id) BETWEEN 1 AND 120),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  outcome text CHECK (outcome IN ('succeeded','retry','dead','lease_expired','cancelled')),
  error_code text CHECK (error_code IS NULL OR length(error_code) <= 120),
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  UNIQUE(job_id, attempt_number)
);
CREATE INDEX IF NOT EXISTS key_background_job_attempts_job_idx
  ON key_background_job_attempts(job_id, attempt_number DESC);

CREATE OR REPLACE FUNCTION key_background_jobs_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_background_jobs_updated_at_trg ON key_background_jobs;
CREATE TRIGGER key_background_jobs_updated_at_trg
BEFORE UPDATE ON key_background_jobs
FOR EACH ROW EXECUTE FUNCTION key_background_jobs_touch_updated_at();

