-- Canonical KEY OS migration 036: allow property-level showing feedback audit occurrences in the narrow outbox.
-- Depends on migration 029 (key_workflow_trigger_outbox).
BEGIN;
ALTER TABLE key_workflow_trigger_outbox
  DROP CONSTRAINT IF EXISTS key_workflow_trigger_outbox_event_type_check,
  DROP CONSTRAINT IF EXISTS key_workflow_trigger_outbox_event_entity_ck;
ALTER TABLE key_workflow_trigger_outbox
  ADD CONSTRAINT key_workflow_trigger_outbox_event_type_check CHECK (event_type IN (
    'lead.created.manual','lead.assigned','lead.reassigned','interaction.recorded','task.created',
    'calendar_event.property_feedback_recorded','calendar_event.property_feedback_corrected'
  )),
  ADD CONSTRAINT key_workflow_trigger_outbox_event_entity_ck CHECK (
    (event_type IN ('lead.created.manual','lead.assigned','lead.reassigned') AND entity_type='lead')
    OR (event_type='interaction.recorded' AND entity_type='interaction')
    OR (event_type='task.created' AND entity_type='task')
    OR (event_type IN ('calendar_event.property_feedback_recorded','calendar_event.property_feedback_corrected')
        AND entity_type='calendar_event_property_feedback')
  );
COMMIT;
