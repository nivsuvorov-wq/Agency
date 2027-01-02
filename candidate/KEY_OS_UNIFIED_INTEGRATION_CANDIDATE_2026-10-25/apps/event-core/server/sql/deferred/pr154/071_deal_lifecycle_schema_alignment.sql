-- Align the append-only deal lifecycle schema after CRM attachment storage exists.
-- The deal row remains immutable; lifecycle changes are represented by events.
-- This migration is deliberately sequenced after 034_crm_attachments.sql.
BEGIN;

ALTER TABLE key_deal_lifecycle_events
  ADD COLUMN IF NOT EXISTS evidence_attachment_id uuid
    REFERENCES key_crm_attachments(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz;

ALTER TABLE key_deal_lifecycle_events
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_events_to_status_check,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_to_status_ck,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_from_status_ck,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_initial_status_ck,
  DROP CONSTRAINT IF EXISTS key_deal_lifecycle_signed_evidence_ck;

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
  ADD CONSTRAINT key_deal_lifecycle_from_status_ck
    CHECK (
      (from_status IS NULL AND to_status = 'booking_confirmed') OR
      (from_status IS NOT NULL AND from_status IN (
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
      ))
    ),
  ADD CONSTRAINT key_deal_lifecycle_signed_evidence_ck
    CHECK (
      (to_status = 'contract_signed' AND evidence_attachment_id IS NOT NULL AND signed_at IS NOT NULL) OR
      (to_status <> 'contract_signed' AND signed_at IS NULL AND evidence_attachment_id IS NULL)
    ) NOT VALID;

CREATE INDEX IF NOT EXISTS key_deal_lifecycle_evidence_attachment_idx
  ON key_deal_lifecycle_events(evidence_attachment_id)
  WHERE evidence_attachment_id IS NOT NULL;

COMMENT ON COLUMN key_deal_lifecycle_events.evidence_attachment_id IS
  'Required clean, manager-reviewed deal attachment for contract_signed lifecycle events.';
COMMENT ON COLUMN key_deal_lifecycle_events.signed_at IS
  'Actual signed-contract timestamp; required for contract_signed events.';

COMMIT;
