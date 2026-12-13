BEGIN;
CREATE TABLE IF NOT EXISTS key_calendar_reminder_notifications (
  id bigserial PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  notification_key text NOT NULL CHECK (length(btrim(notification_key)) BETWEEN 1 AND 240),
  kind text NOT NULL CHECK (kind IN ('meeting_reminder_24h','meeting_reminder_1h')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  subject text NOT NULL DEFAULT '' CHECK (length(subject) <= 500),
  message text NOT NULL CHECK (length(message) BETWEEN 1 AND 1000),
  entity_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE RESTRICT,
  entity_type text NOT NULL DEFAULT 'calendar_event' CHECK (entity_type='calendar_event'),
  event_version integer NOT NULL CHECK (event_version > 0),
  reminder_offset_hours integer NOT NULL CHECK (reminder_offset_hours IN (1,24)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(actor_id,notification_key)
);
CREATE INDEX IF NOT EXISTS key_calendar_reminder_notifications_actor_idx
  ON key_calendar_reminder_notifications(actor_id,created_at DESC);
COMMIT;
