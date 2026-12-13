-- Explicit buyer-request discriminator for the first-release CRM intake.
-- Existing rows remain NULL until individually proven to be purchase; no legacy
-- free-text inference or seller/rental auto-conversion is performed.
-- Canonical Event Core migration runner owns the transaction and checksum ledger.

ALTER TABLE key_leads
  ADD COLUMN request_type text;

ALTER TABLE key_leads
  ADD CONSTRAINT key_leads_request_type_allowed
  CHECK (request_type IS NULL OR request_type = 'purchase');

CREATE INDEX key_leads_request_type_received_idx
  ON key_leads(request_type, received_at DESC)
  WHERE request_type IS NOT NULL;
