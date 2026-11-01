-- Isolated contact-identity review proof schema.
-- Apply only to a disposable test schema. This is not a production migration.
BEGIN;

CREATE TABLE IF NOT EXISTS key_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS key_contact_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('phone', 'email')),
  display_value text NOT NULL,
  normalized_value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_points_value_nonblank CHECK (
    length(trim(display_value)) > 0 AND length(trim(normalized_value)) > 0
  ),
  CONSTRAINT key_contact_points_per_contact_uq UNIQUE (contact_id, kind, normalized_value)
);

-- Deliberately not unique across contacts: shared family identifiers are representable.
CREATE INDEX IF NOT EXISTS key_contact_points_match_idx
  ON key_contact_points(kind, normalized_value, contact_id);

CREATE TABLE IF NOT EXISTS key_leads (
  lead_id uuid PRIMARY KEY,
  contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  provider text NOT NULL,
  submission_id text NOT NULL,
  received_at timestamptz NOT NULL,
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT key_leads_provider_submission_uq UNIQUE (provider, submission_id),
  CONSTRAINT key_leads_raw_metadata_object CHECK (jsonb_typeof(raw_metadata) = 'object')
);

CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  provisional_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status = 'open'),
  match_summary jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_identity_review_summary_object CHECK (jsonb_typeof(match_summary) = 'object')
);

CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates (
  review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT,
  candidate_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  matched_kinds text[] NOT NULL,
  PRIMARY KEY (review_case_id, candidate_contact_id),
  CONSTRAINT key_contact_identity_review_kinds_nonempty CHECK (
    cardinality(matched_kinds) > 0 AND matched_kinds <@ ARRAY['phone','email']::text[]
  )
);

CREATE INDEX IF NOT EXISTS key_contact_identity_review_open_idx
  ON key_contact_identity_review_cases(created_at, id)
  WHERE status = 'open';

COMMIT;