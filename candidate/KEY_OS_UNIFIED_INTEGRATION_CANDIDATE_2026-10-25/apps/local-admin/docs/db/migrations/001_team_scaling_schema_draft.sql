-- KEY OS team-scaling schema draft.
-- DESIGN ARTIFACT ONLY: not executed, not production-approved.
-- Transaction boundaries are owned by scripts/migrate-postgres.mjs so schema DDL and migration history commit atomically.
-- Requires review of role/visibility decisions before adoption.


CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text GENERATED ALWAYS AS (lower(trim(email))) STORED,
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'suspended', 'deactivated')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_normalized_unique UNIQUE (email_normalized)
);

CREATE TABLE IF NOT EXISTS organization_memberships (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role text NOT NULL CHECK (role IN ('admin', 'manager', 'agent', 'viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id),
  CONSTRAINT membership_user_org_role_unique UNIQUE (organization_id, user_id, role)
);
CREATE INDEX IF NOT EXISTS memberships_user_status_idx ON organization_memberships (user_id, status);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  phone text,
  email text,
  source text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'qualified', 'closed')),
  assigned_to_user_id uuid,
  created_by_user_id uuid,
  updated_by_user_id uuid,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leads_org_id_unique UNIQUE (organization_id, id),
  CONSTRAINT leads_assignee_same_org_fk FOREIGN KEY (organization_id, assigned_to_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT leads_creator_same_org_fk FOREIGN KEY (organization_id, created_by_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT leads_updater_same_org_fk FOREIGN KEY (organization_id, updated_by_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT leads_contact_required CHECK (nullif(trim(phone), '') IS NOT NULL OR nullif(trim(email), '') IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS leads_org_status_updated_idx ON leads (organization_id, status, updated_at DESC, id);
CREATE INDEX IF NOT EXISTS leads_org_assignee_status_idx ON leads (organization_id, assigned_to_user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS leads_org_created_idx ON leads (organization_id, created_at DESC, id);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL,
  assigned_to_user_id uuid,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done', 'cancelled')),
  due_at timestamptz,
  created_by_user_id uuid,
  updated_by_user_id uuid,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tasks_org_id_unique UNIQUE (organization_id, id),
  CONSTRAINT tasks_lead_same_org_fk FOREIGN KEY (organization_id, lead_id)
    REFERENCES leads (organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tasks_assignee_same_org_fk FOREIGN KEY (organization_id, assigned_to_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT tasks_creator_same_org_fk FOREIGN KEY (organization_id, created_by_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT,
  CONSTRAINT tasks_updater_same_org_fk FOREIGN KEY (organization_id, updated_by_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS tasks_org_assignee_due_idx ON tasks (organization_id, assigned_to_user_id, due_at, id) WHERE status IN ('open', 'in_progress');
CREATE INDEX IF NOT EXISTS tasks_org_lead_created_idx ON tasks (organization_id, lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS external_event_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (length(trim(provider)) BETWEEN 1 AND 120),
  external_event_id text NOT NULL CHECK (length(trim(external_event_id)) BETWEEN 1 AND 240),
  event_type text NOT NULL CHECK (length(trim(event_type)) BETWEEN 1 AND 120),
  lead_id uuid,
  status text NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'processed', 'failed', 'ignored')),
  delivery_count integer NOT NULL DEFAULT 1 CHECK (delivery_count > 0),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  CONSTRAINT external_event_idempotency_unique UNIQUE (organization_id, provider, external_event_id, event_type),
  CONSTRAINT external_event_lead_same_org_fk FOREIGN KEY (organization_id, lead_id)
    REFERENCES leads (organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS external_event_org_seen_idx ON external_event_ledger (organization_id, first_seen_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  actor_user_id uuid,
  action text NOT NULL CHECK (length(trim(action)) BETWEEN 1 AND 160),
  entity_type text NOT NULL CHECK (length(trim(entity_type)) BETWEEN 1 AND 100),
  entity_id uuid,
  request_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_actor_same_org_fk FOREIGN KEY (organization_id, actor_user_id)
    REFERENCES organization_memberships (organization_id, user_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS audit_org_created_idx ON audit_log (organization_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS audit_org_entity_idx ON audit_log (organization_id, entity_type, entity_id, created_at DESC);


-- Review notes:
-- 1) gen_random_uuid() availability depends on PostgreSQL version/extensions; verify target version.
-- 2) The composite membership FK ensures organization membership exists, but active membership and role authorization
--    must also be checked by the application/transaction (or additional DB policy/triggers).
-- 3) Audit immutability requires DB role permissions and operational controls; table structure alone is insufficient.
-- 4) Use explicit transactions and `UPDATE ... WHERE id = $id AND organization_id = $org AND version = $expected_version`
--    with `version = version + 1`; zero rows means not found or optimistic concurrency conflict.
-- 5) This draft intentionally omits auth credentials/sessions, contacts normalization, property catalog, deals, commissions,
--    communication records, and outbox jobs. Add only after requirements and lifecycle are defined.
