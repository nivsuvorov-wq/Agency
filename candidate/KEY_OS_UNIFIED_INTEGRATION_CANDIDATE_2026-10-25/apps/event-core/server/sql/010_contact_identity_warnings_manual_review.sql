-- Contact identity collisions are review signals, not proof of identity.
-- Keep every inbound contact record distinct; never merge or auto-link contacts by phone/email.
-- Apply after 009_relational_integrity_constraints.sql.
BEGIN;

DROP INDEX IF EXISTS key_contacts_phone_key_uq;
DROP INDEX IF EXISTS key_contacts_email_uq;

CREATE INDEX IF NOT EXISTS key_contacts_phone_key_idx
  ON key_contacts(phone_key)
  WHERE phone_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS key_contacts_email_lower_idx
  ON key_contacts(lower(email))
  WHERE email <> '';

CREATE TABLE IF NOT EXISTS key_contact_identity_warnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  incoming_contact_id uuid NOT NULL,
  matched_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  match_type text NOT NULL CHECK (match_type IN ('phone', 'email')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_identity_warnings_not_self CHECK (incoming_contact_id <> matched_contact_id),
  CONSTRAINT key_contact_identity_warnings_lead_contact_fk
    FOREIGN KEY (lead_id, incoming_contact_id)
    REFERENCES key_leads (lead_id, contact_id)
    ON DELETE RESTRICT,
  CONSTRAINT key_contact_identity_warnings_match_uq
    UNIQUE (lead_id, matched_contact_id, match_type)
);

CREATE INDEX IF NOT EXISTS key_contact_identity_warnings_lead_created_idx
  ON key_contact_identity_warnings(lead_id, created_at DESC, id DESC);

COMMIT;
