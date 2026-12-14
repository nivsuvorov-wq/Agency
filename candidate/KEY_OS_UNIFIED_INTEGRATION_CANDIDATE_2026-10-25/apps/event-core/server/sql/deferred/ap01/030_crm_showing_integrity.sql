-- KEY OS canonical migration 030: explicit showing purpose, accountability and attendance.
-- Depends on deferred AP-01 migration 029; adapted from donor migration 054. Historical meetings remain meetings;
-- no attendance or responsible-agent attribution is inferred for historical rows.

ALTER TABLE key_calendar_events
  ADD COLUMN event_purpose text NOT NULL DEFAULT 'meeting',
  ADD COLUMN responsible_agent_id uuid,
  ADD COLUMN attendance_result text;

ALTER TABLE key_calendar_events
  ADD CONSTRAINT key_calendar_events_purpose_ck
    CHECK (event_purpose IN ('meeting','showing')),
  ADD CONSTRAINT key_calendar_events_responsible_agent_fk
    FOREIGN KEY (responsible_agent_id) REFERENCES key_users(id) ON DELETE RESTRICT,
  ADD CONSTRAINT key_calendar_events_showing_agent_ck
    CHECK (event_purpose <> 'showing' OR responsible_agent_id IS NOT NULL),
  ADD CONSTRAINT key_calendar_events_meeting_no_agent_ck
    CHECK (event_purpose <> 'meeting' OR responsible_agent_id IS NULL),
  ADD CONSTRAINT key_calendar_events_attendance_ck
    CHECK (
      (attendance_result IS NULL OR attendance_result IN ('held','buyer_no_show','other_not_held'))
      AND (attendance_result IS NULL OR (event_purpose='showing' AND status='completed'))
      AND (status <> 'cancelled' OR attendance_result IS NULL)
    ),
  ADD CONSTRAINT key_calendar_events_id_lead_contact_uq
    UNIQUE (id, lead_id, contact_id);

CREATE INDEX key_calendar_events_responsible_start_idx
  ON key_calendar_events(responsible_agent_id, starts_at, id)
  WHERE event_purpose='showing';
CREATE INDEX key_calendar_events_showing_outcome_idx
  ON key_calendar_events(ends_at, id)
  WHERE event_purpose='showing' AND status='completed' AND attendance_result IS NULL;

ALTER TABLE key_interactions
  ADD COLUMN calendar_event_id uuid,
  ADD CONSTRAINT key_interactions_event_lead_contact_fk
    FOREIGN KEY (calendar_event_id, lead_id, contact_id)
    REFERENCES key_calendar_events(id, lead_id, contact_id) ON DELETE RESTRICT,
  ADD CONSTRAINT key_interactions_event_requires_lead_ck
    CHECK (calendar_event_id IS NULL OR (lead_id IS NOT NULL AND contact_id IS NOT NULL));

CREATE UNIQUE INDEX key_interactions_one_event_reaction_uq
  ON key_interactions(calendar_event_id)
  WHERE calendar_event_id IS NOT NULL;

COMMENT ON COLUMN key_calendar_events.event_purpose IS
  'meeting is the backward-compatible default; showing enables explicit attendance tracking.';
COMMENT ON COLUMN key_calendar_events.responsible_agent_id IS
  'Accountable agent frozen at appointment start; distinct from creator and internal attendees.';
COMMENT ON COLUMN key_calendar_events.attendance_result IS
  'Explicit showing result: held, buyer_no_show, other_not_held; NULL means unresolved.';
COMMENT ON COLUMN key_interactions.calendar_event_id IS
  'Optional canonical showing outcome interaction; composite FK binds the same lead and contact.';
