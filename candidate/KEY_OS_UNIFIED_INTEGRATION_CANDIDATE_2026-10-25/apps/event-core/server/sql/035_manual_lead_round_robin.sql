-- Extend the durable allocator to manager-created manual leads.
-- Explicit manager-selected recipients bypass this trigger and are written by the
-- trusted manual command in the same transaction, without moving the shared cursor.
BEGIN;

CREATE TRIGGER key_os_manual_lead_round_robin
AFTER INSERT ON key_leads
FOR EACH ROW
WHEN (
  NEW.provider = 'manual' AND
  NEW.raw_metadata->>'ingressKind' = 'manual_manager_ui' AND
  NULLIF(NEW.raw_metadata->>'initialAssigneeId', '') IS NULL
)
EXECUTE FUNCTION key_os_assign_inbound_lead_round_robin();

COMMENT ON TRIGGER key_os_manual_lead_round_robin ON key_leads IS
  'Assigns newly accepted manager-created manual leads through the same durable round-robin allocator as signed provider ingress; exact retries do not insert a new lead.';

COMMIT;
