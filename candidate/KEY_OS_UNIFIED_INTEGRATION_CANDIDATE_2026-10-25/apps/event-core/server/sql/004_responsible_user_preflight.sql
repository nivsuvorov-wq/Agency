-- READ-ONLY PREFLIGHT. Run before 004_responsible_user_fk.sql on a reviewed non-production copy.
-- This report deliberately does not modify records. Legacy values are not assumed to be UUIDs.
SELECT
  count(*)::bigint AS total_leads,
  count(*) FILTER (WHERE NULLIF(trim(responsible_id), '') IS NULL)::bigint AS unassigned_or_blank,
  count(*) FILTER (
    WHERE trim(responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      AND EXISTS (SELECT 1 FROM key_users u WHERE u.id = CASE WHEN trim(key_leads.responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN trim(key_leads.responsible_id)::uuid ELSE NULL END)
  )::bigint AS uuid_matching_existing_user,
  count(*) FILTER (
    WHERE trim(responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      AND NOT EXISTS (SELECT 1 FROM key_users u WHERE u.id = CASE WHEN trim(key_leads.responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN trim(key_leads.responsible_id)::uuid ELSE NULL END)
  )::bigint AS uuid_without_matching_user,
  count(*) FILTER (
    WHERE NULLIF(trim(responsible_id), '') IS NOT NULL
      AND trim(responsible_id) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  )::bigint AS non_uuid_legacy_values
FROM key_leads;

-- Details for manual reconciliation. Do not export this output outside the authorized review group.
SELECT lead_id, responsible_id, updated_at
FROM key_leads
WHERE NULLIF(trim(responsible_id), '') IS NOT NULL
  AND (
    trim(responsible_id) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    OR NOT EXISTS (SELECT 1 FROM key_users u WHERE u.id = CASE WHEN trim(key_leads.responsible_id) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN trim(key_leads.responsible_id)::uuid ELSE NULL END)
  )
ORDER BY updated_at DESC;
