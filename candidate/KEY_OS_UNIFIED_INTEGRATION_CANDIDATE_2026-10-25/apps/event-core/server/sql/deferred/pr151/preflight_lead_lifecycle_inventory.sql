-- Read-only preflight for D-INT-06 lifecycle migration planning.
-- Safe to run against a reviewed database: this script performs SELECTs only.
-- Do not infer or apply status mappings from these results without owner approval.

BEGIN TRANSACTION READ ONLY;

-- Exact legacy work-status values and their current frequency.
SELECT status, count(*) AS lead_count
FROM key_leads
GROUP BY status
ORDER BY status;

-- Qualification values are a separate dimension and must not be mapped to stage.
SELECT qualification_status, disqualification_reason, count(*) AS lead_count
FROM key_leads
GROUP BY qualification_status, disqualification_reason
ORDER BY qualification_status, disqualification_reason;

-- Current column defaults, nullability and data types.
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = current_schema()
  AND table_name = 'key_leads'
  AND column_name IN ('status', 'qualification_status', 'disqualification_reason',
                      'responsible_user_id', 'assignment_version')
ORDER BY ordinal_position;

-- Existing CHECK constraints that may affect a future migration.
SELECT con.conname, pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint AS con
JOIN pg_class AS rel ON rel.oid = con.conrelid
JOIN pg_namespace AS ns ON ns.oid = rel.relnamespace
WHERE ns.nspname = current_schema()
  AND rel.relname = 'key_leads'
  AND con.contype = 'c'
ORDER BY con.conname;

COMMIT;
