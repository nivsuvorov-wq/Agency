-- READ-ONLY PREFLIGHT for 007_phone_key_ru_normalization.sql.
-- Shows existing contacts that would collide under the Russian 10-digit identity rule.
-- Run against a reviewed non-production copy before applying migration 007.
-- This script never updates, merges, or deletes contacts.
WITH normalized AS (
  SELECT id, name, phone,
         NULLIF(
           CASE
             WHEN length(digits) = 11 AND left(digits, 1) IN ('7', '8') THEN substring(digits FROM 2)
             ELSE digits
           END,
           ''
         ) AS proposed_phone_key
  FROM (
    SELECT id, name, phone, regexp_replace(phone, '[^0-9]', '', 'g') AS digits
    FROM key_contacts
  ) AS source
)
SELECT proposed_phone_key, count(*)::bigint AS contact_count,
       array_agg(id ORDER BY id) AS contact_ids,
       array_agg(phone ORDER BY id) AS phone_values
FROM normalized
WHERE proposed_phone_key IS NOT NULL
GROUP BY proposed_phone_key
HAVING count(*) > 1
ORDER BY contact_count DESC, proposed_phone_key;
