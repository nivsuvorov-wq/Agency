-- KEY OS: event-scoped recontact tasks for buyer no-shows.
-- Existing interaction-linked tasks remain unchanged; no fake interaction is created.
BEGIN;

ALTER TABLE key_tasks
  ADD COLUMN IF NOT EXISTS calendar_event_id uuid;

ALTER TABLE key_tasks
  ALTER COLUMN interaction_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_tasks_event_lead_contact_fk' AND conrelid='key_tasks'::regclass
  ) THEN
    ALTER TABLE key_tasks
      ADD CONSTRAINT key_tasks_event_lead_contact_fk
      FOREIGN KEY (calendar_event_id, lead_id, contact_id)
      REFERENCES key_calendar_events(id, lead_id, contact_id)
      ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_tasks_interaction_or_event_ck' AND conrelid='key_tasks'::regclass
  ) THEN
    ALTER TABLE key_tasks
      ADD CONSTRAINT key_tasks_interaction_or_event_ck
      CHECK (interaction_id IS NOT NULL OR calendar_event_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='key_tasks_event_requires_lead_ck' AND conrelid='key_tasks'::regclass
  ) THEN
    ALTER TABLE key_tasks
      ADD CONSTRAINT key_tasks_event_requires_lead_ck
      CHECK (calendar_event_id IS NULL OR lead_id IS NOT NULL);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS key_tasks_one_event_follow_up_uq
  ON key_tasks(calendar_event_id)
  WHERE calendar_event_id IS NOT NULL AND status <> 'cancelled';

CREATE INDEX IF NOT EXISTS key_tasks_event_lookup_idx
  ON key_tasks(calendar_event_id, status)
  WHERE calendar_event_id IS NOT NULL;

COMMENT ON COLUMN key_tasks.calendar_event_id IS
  'Optional canonical calendar event for event-scoped follow-up; no-show tasks need not fabricate an interaction.';

COMMIT;
