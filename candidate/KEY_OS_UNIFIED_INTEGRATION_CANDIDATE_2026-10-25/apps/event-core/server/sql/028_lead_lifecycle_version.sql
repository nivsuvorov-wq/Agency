-- KEY OS Event Core migration 028: independent optimistic concurrency for lead work status.
-- Existing assignment_version remains owned by assignment/handoff commands.
BEGIN;

ALTER TABLE key_leads
  ADD COLUMN IF NOT EXISTS lifecycle_version bigint NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'key_leads'::regclass
       AND conname = 'key_leads_lifecycle_version_positive'
  ) THEN
    ALTER TABLE key_leads
      ADD CONSTRAINT key_leads_lifecycle_version_positive
      CHECK (lifecycle_version > 0);
  END IF;
END
$$;

COMMIT;
