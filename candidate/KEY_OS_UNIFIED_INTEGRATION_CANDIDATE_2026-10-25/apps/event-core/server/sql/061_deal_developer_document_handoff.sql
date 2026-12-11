-- Add explicit agency-to-developer document handoff milestones to the existing
-- append-only deal lifecycle. No second document aggregate or storage is created.
BEGIN;

ALTER TABLE key_deal_lifecycle_events
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_events_to_status_check,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_to_status_ck,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_initial_status_ck;

ALTER TABLE key_deal_lifecycle_events
  ADD CONSTRAINT key_deal_lifecycle_to_status_ck
  CHECK (to_status IN (
    'booking_confirmed',
    'documents_preparation',
    'documents_requested',
    'documents_received',
    'documents_handed_to_developer',
    'mortgage_approval',
    'contract_preparation',
    'contract_signed',
    'registration',
    'completed',
    'cancelled'
  )),
  ADD CONSTRAINT key_deal_lifecycle_initial_status_ck
  CHECK (
    (from_status IS NULL AND to_status='booking_confirmed') OR
    (from_status IS NOT NULL AND from_status IN (
      'booking_confirmed','documents_preparation','documents_requested',
      'documents_received','documents_handed_to_developer','mortgage_approval',
      'contract_preparation','contract_signed','registration','completed','cancelled'
    ))
  );

COMMENT ON TABLE key_deal_lifecycle_events IS
  'Append-only commercial and operational milestones for an immutable confirmed booking. Developer handoff and processing are tracked here; developer legal work is not performed in KEY OS.';

COMMIT;
