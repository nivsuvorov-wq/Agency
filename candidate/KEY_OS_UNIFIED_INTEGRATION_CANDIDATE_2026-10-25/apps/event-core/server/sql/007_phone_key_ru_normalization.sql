-- Normalize Russian 10/11-digit phone variants to one 10-digit identity key.
-- Preflight first with 007_phone_key_ru_normalization_preflight.sql.
-- The unique index intentionally fails on collisions; this transaction rolls back and
-- never merges or deletes contacts automatically.
BEGIN;

DROP INDEX IF EXISTS key_contacts_phone_key_uq;
ALTER TABLE key_contacts DROP COLUMN IF EXISTS phone_key;
ALTER TABLE key_contacts
  ADD COLUMN phone_key text GENERATED ALWAYS AS (
    NULLIF(
      CASE
        WHEN length(regexp_replace(phone, '[^0-9]', '', 'g')) = 11
          AND left(regexp_replace(phone, '[^0-9]', '', 'g'), 1) IN ('7', '8')
        THEN substring(regexp_replace(phone, '[^0-9]', '', 'g') FROM 2)
        ELSE regexp_replace(phone, '[^0-9]', '', 'g')
      END,
      ''
    )
  ) STORED;

CREATE UNIQUE INDEX key_contacts_phone_key_uq
  ON key_contacts(phone_key)
  WHERE phone_key IS NOT NULL;

COMMIT;
