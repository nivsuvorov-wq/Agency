-- KEY OS CRM vertical slice: contact -> interaction -> next task.
-- Apply only in a reviewed non-production environment. No HTTP route is enabled by this migration.
BEGIN;

CREATE TABLE IF NOT EXISTS key_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL CHECK (role IN ('agent', 'manager', 'admin', 'operations')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS key_users_email_normalized_uq
  ON key_users (lower(trim(email)));

CREATE TABLE IF NOT EXISTS key_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  lead_id uuid REFERENCES key_leads(lead_id) ON DELETE SET NULL,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('phone', 'messenger', 'email', 'meeting', 'other')),
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound', 'internal')),
  outcome text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS key_interactions_contact_time_idx
  ON key_interactions(contact_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS key_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  lead_id uuid REFERENCES key_leads(lead_id) ON DELETE SET NULL,
  interaction_id uuid NOT NULL UNIQUE REFERENCES key_interactions(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  assigned_to uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  due_at timestamptz NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS key_tasks_assignee_due_idx
  ON key_tasks(assigned_to, due_at) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS key_tasks_contact_status_idx
  ON key_tasks(contact_id, status);

COMMIT;
