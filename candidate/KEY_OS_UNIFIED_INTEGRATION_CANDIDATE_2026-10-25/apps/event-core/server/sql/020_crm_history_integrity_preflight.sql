-- Read-only preflight for migration 020.
-- Identifier-only output; do not emit contact PII, task text or audit payloads.
SELECT
  'task_assignment_lead_mismatch'::text AS issue_code,
  a.id AS record_id,
  a.task_id AS related_id
FROM key_task_assignments a
JOIN key_tasks t ON t.id = a.task_id
WHERE a.lead_id IS DISTINCT FROM t.lead_id
ORDER BY a.id;
