-- PostgreSQL reference schema. Apply only after security/privacy review.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS key_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  first_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_paid_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Use an explicit ASCII digit class to avoid SQL-string / regex escape ambiguity.
  phone_key text GENERATED ALWAYS AS (NULLIF(regexp_replace(phone, '[^0-9]', '', 'g'), '')) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contacts_phone_key_uq ON key_contacts(phone_key) WHERE phone_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS key_contacts_email_uq ON key_contacts(lower(email)) WHERE email <> '';

CREATE TABLE IF NOT EXISTS key_leads (
  lead_id uuid PRIMARY KEY,
  contact_id uuid NOT NULL REFERENCES key_contacts(id),
  provider text NOT NULL,
  submission_id text NOT NULL,
  external_lead_id text NOT NULL DEFAULT '',
  received_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT '',
  channel text NOT NULL DEFAULT '',
  utm_source text NOT NULL DEFAULT '',
  utm_medium text NOT NULL DEFAULT '',
  utm_campaign text NOT NULL DEFAULT '',
  utm_content text NOT NULL DEFAULT '',
  utm_term text NOT NULL DEFAULT '',
  yclid text NOT NULL DEFAULT '',
  landing_page text NOT NULL DEFAULT '',
  property text NOT NULL DEFAULT 'K15',
  interest_type text NOT NULL DEFAULT '',
  interest text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new',
  qualification_status text NOT NULL DEFAULT 'pending',
  disqualification_reason text NOT NULL DEFAULT '',
  responsible_id text NOT NULL DEFAULT '',
  next_action text NOT NULL DEFAULT '',
  next_action_at timestamptz,
  first_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_paid_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider, submission_id)
);
CREATE INDEX IF NOT EXISTS key_leads_received_at_idx ON key_leads(received_at);
CREATE INDEX IF NOT EXISTS key_leads_campaign_idx ON key_leads(utm_campaign);
CREATE INDEX IF NOT EXISTS key_leads_status_idx ON key_leads(status);

CREATE TABLE IF NOT EXISTS key_lead_events (
  id bigserial PRIMARY KEY,
  lead_id uuid NOT NULL REFERENCES key_leads(lead_id),
  event_name text NOT NULL,
  event_at timestamptz NOT NULL DEFAULT now(),
  actor_id text NOT NULL DEFAULT 'system',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
