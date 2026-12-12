-- READ-ONLY PREFLIGHT for 002_phone_key_normalization.sql.
-- Reports contacts that collide under the all-digits phone identity key.
-- Run after 001_init.sql and resolve every collision before applying migration 002.
-- This report never merges, updates, or deletes contacts.
WITH normalized AS (
  SELECT id, name, phone,
         NULLIF(regexp_replace(phone, '[^0-9]', '', 'g'), '') AS proposed_phone_key
  FROM key_contacts
)
SELECT proposed_phone_key,
       count(*)::bigint AS contact_count,
       array_agg(id ORDER BY id) AS contact_ids,
       array_agg(phone ORDER BY id) AS phone_values
FROM normalized
WHERE proposed_phone_key IS NOT NULL
GROUP BY proposed_phone_key
HAVING count(*) > 1
ORDER BY contact_count DESC, proposed_phone_key;
