-- Enforce contact/lead/interaction consistency at the PostgreSQL boundary.
-- The task's lead is intentionally not required to equal the interaction's lead:
-- that domain rule remains OPEN and must be decided separately.
-- Existing mismatches fail closed; run 009_relational_integrity_preflight.sql first.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM key_interactions i
    JOIN key_leads l ON l.lead_id = i.lead_id
    WHERE i.lead_id IS NOT NULL
      AND i.contact_id <> l.contact_id
  ) OR EXISTS (
    SELECT 1
    FROM key_tasks t
    JOIN key_leads l ON l.lead_id = t.lead_id
    WHERE t.lead_id IS NOT NULL
      AND t.contact_id <> l.contact_id
  ) OR EXISTS (
    SELECT 1
    FROM key_tasks t
    JOIN key_interactions i ON i.id = t.interaction_id
    WHERE t.contact_id <> i.contact_id
  ) THEN
    RAISE EXCEPTION 'relational integrity preflight failed; inspect 009_relational_integrity_preflight.sql (identifier-only output) before retrying';
  END IF;
END;
$$;

-- Composite uniqueness lets the database validate that a lead belongs to the
-- same contact carried by its interaction/task.
ALTER TABLE key_leads
  ADD CONSTRAINT key_leads_lead_contact_uq UNIQUE (lead_id, contact_id);

ALTER TABLE key_interactions
  ADD CONSTRAINT key_interactions_id_contact_uq UNIQUE (id, contact_id);

ALTER TABLE key_interactions
  ADD CONSTRAINT key_interactions_lead_contact_fk
  FOREIGN KEY (lead_id, contact_id)
  REFERENCES key_leads (lead_id, contact_id)
  ON DELETE SET NULL (lead_id);

ALTER TABLE key_tasks
  ADD CONSTRAINT key_tasks_lead_contact_fk
  FOREIGN KEY (lead_id, contact_id)
  REFERENCES key_leads (lead_id, contact_id)
  ON DELETE SET NULL (lead_id);

ALTER TABLE key_tasks
  ADD CONSTRAINT key_tasks_interaction_contact_fk
  FOREIGN KEY (interaction_id, contact_id)
  REFERENCES key_interactions (id, contact_id)
  ON DELETE RESTRICT;

COMMIT;
