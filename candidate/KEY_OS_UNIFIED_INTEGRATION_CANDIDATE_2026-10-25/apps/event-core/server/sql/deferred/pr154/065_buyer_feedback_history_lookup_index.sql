BEGIN;

-- Buyer shortlist history is correlated by the exact canonical property,
-- then joined to showing events for the authorized lead. Keep the existing
-- event-leading index for calendar/showing reads; this is the complementary
-- property-leading access path.
CREATE INDEX IF NOT EXISTS key_calendar_event_property_feedback_buyer_history_idx
  ON key_calendar_event_property_feedback
    (property_id, event_id, created_at DESC, version DESC, id DESC);

COMMIT;
