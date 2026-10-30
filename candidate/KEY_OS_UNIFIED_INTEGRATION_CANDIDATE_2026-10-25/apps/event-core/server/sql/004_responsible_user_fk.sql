-- Non-destructive forward migration. Run only after reviewing 004_responsible_user_preflight.sql.
-- Legacy responsible_id is preserved; unresolved values are NOT guessed or overwritten.
BEGIN;

ALTER TABLE key_leads
  ADD COLUMN IF NOT EXISTS responsible_user_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'key_leads_responsible_user_id_fkey'
      AND conrelid = 'key_leads'::regclass
  ) THEN
    ALTER TABLE key_leads
      ADD CONSTRAINT key_leads_responsible_user_id_fkey
      FOREIGN KEY (responsible_user_id) REFERENCES key_users(id) ON DELETE RESTRICT;
  END IF;
END $$;

-- Backfill only values that are valid UUIDs and resolve to a current user.
UPDATE key_leads AS l
SET responsible_user_id = u.id
FROM key_users AS u
WHERE l.responsible_user_id IS NULL
  AND trim(l.responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  AND CASE WHEN trim(l.responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN trim(l.responsible_id)::uuid ELSE NULL END = u.id;

CREATE INDEX IF NOT EXISTS key_leads_responsible_user_idx
  ON key_leads(responsible_user_id, received_at DESC)
  WHERE responsible_user_id IS NOT NULL;

COMMIT;
