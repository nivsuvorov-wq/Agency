BEGIN;

-- Scheduled CRM calendar events. Interaction history remains immutable and separate.
CREATE TABLE IF NOT EXISTS key_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled')),
  location text NOT NULL DEFAULT '' CHECK (length(location) <= 500),
  created_by uuid NOT NULL REFERENCES key_users(id),
  updated_by uuid NOT NULL REFERENCES key_users(id),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (lead_id) REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  FOREIGN KEY (contact_id) REFERENCES key_contacts(id) ON DELETE RESTRICT,
  CHECK (ends_at > starts_at),
  CHECK (ends_at - starts_at <= interval '24 hours')
);
CREATE INDEX IF NOT EXISTS key_calendar_events_start_idx
  ON key_calendar_events(starts_at, id) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS key_calendar_events_lead_idx
  ON key_calendar_events(lead_id, starts_at DESC);
CREATE TABLE IF NOT EXISTS key_calendar_event_attendees (
  event_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES key_users(id),
  response text NOT NULL DEFAULT 'pending' CHECK (response IN ('pending','accepted','declined')),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(event_id,user_id)
);
CREATE INDEX IF NOT EXISTS key_calendar_event_attendees_user_idx
  ON key_calendar_event_attendees(user_id,event_id);

COMMIT;
