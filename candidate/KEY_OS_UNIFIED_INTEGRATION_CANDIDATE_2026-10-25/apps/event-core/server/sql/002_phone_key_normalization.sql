-- Forward migration for environments created from an earlier 001_init.sql.
-- Preflight duplicate normalized phone keys before applying; the unique index intentionally
-- fails rather than merging or deleting contacts automatically.
BEGIN;

ALTER TABLE key_contacts DROP COLUMN IF EXISTS phone_key;
ALTER TABLE key_contacts
  ADD COLUMN phone_key text GENERATED ALWAYS AS (
    NULLIF(regexp_replace(phone, '[^0-9]', '', 'g'), '')
  ) STORED;

CREATE UNIQUE INDEX key_contacts_phone_key_uq
  ON key_contacts(phone_key)
  WHERE phone_key IS NOT NULL;

COMMIT;
