-- Read-only preflight for migration 009.
-- Returns identifiers only; never exposes contact names, phone numbers, emails or notes.
SELECT issue_code, record_id, related_id
FROM (
  SELECT
    'interaction_lead_contact_mismatch'::text AS issue_code,
    i.id AS record_id,
    i.lead_id AS related_id
  FROM key_interactions i
  JOIN key_leads l ON l.lead_id = i.lead_id
  WHERE i.lead_id IS NOT NULL
    AND i.contact_id <> l.contact_id

  UNION ALL

  SELECT
    'task_lead_contact_mismatch'::text AS issue_code,
    t.id AS record_id,
    t.lead_id AS related_id
  FROM key_tasks t
  JOIN key_leads l ON l.lead_id = t.lead_id
  WHERE t.lead_id IS NOT NULL
    AND t.contact_id <> l.contact_id

  UNION ALL

  SELECT
    'task_interaction_contact_mismatch'::text AS issue_code,
    t.id AS record_id,
    t.interaction_id AS related_id
  FROM key_tasks t
  JOIN key_interactions i ON i.id = t.interaction_id
  WHERE t.contact_id <> i.contact_id
) mismatches
ORDER BY issue_code, record_id;
