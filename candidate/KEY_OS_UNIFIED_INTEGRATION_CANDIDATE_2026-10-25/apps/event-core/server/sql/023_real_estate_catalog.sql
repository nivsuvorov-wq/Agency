-- KEY OS canonical migration 023: developer-owned real-estate catalogue.
-- Re-numbered from donor PR #168 migration 020; main already owns migration 020.
-- External availability is a sourced observation; deal lifecycle must not mutate it.
-- Object dependencies: main 003 (key_users) and 005 (key_audit_events).
-- Canonical migration runner owns the transaction; this file has no BEGIN/COMMIT.

CREATE TABLE IF NOT EXISTS key_developers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  legal_name text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (length(trim(name)) BETWEEN 1 AND 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_developers_name_uq
  ON key_developers(lower(trim(name)));

CREATE TABLE IF NOT EXISTS key_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id uuid NOT NULL REFERENCES key_developers(id) ON DELETE RESTRICT,
  name text NOT NULL,
  city text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','paused','archived')),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (length(trim(name)) BETWEEN 1 AND 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_projects_developer_name_uq
  ON key_projects(developer_id, lower(trim(name)));
CREATE INDEX IF NOT EXISTS key_projects_status_city_idx
  ON key_projects(status, city);

CREATE TABLE IF NOT EXISTS key_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES key_projects(id) ON DELETE RESTRICT,
  building text NOT NULL DEFAULT '',
  section text NOT NULL DEFAULT '',
  unit_number text NOT NULL,
  rooms numeric(3,1),
  area_sqm numeric(10,2),
  floor integer,
  floors_total integer,
  price numeric(18,2),
  currency char(3) NOT NULL DEFAULT 'RUB',
  finishing text NOT NULL DEFAULT '',
  layout_url text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  external_availability text NOT NULL DEFAULT 'unknown'
    CHECK (external_availability IN ('available','unavailable','unknown')),
  source_kind text NOT NULL DEFAULT 'manual'
    CHECK (source_kind IN ('manual','nmarket_pro','developer','partner','other')),
  source_label text NOT NULL DEFAULT '',
  source_note text NOT NULL DEFAULT '',
  availability_checked_at timestamptz,
  price_checked_at timestamptz,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  CHECK (length(trim(unit_number)) BETWEEN 1 AND 80),
  CHECK (rooms IS NULL OR rooms >= 0),
  CHECK (area_sqm IS NULL OR area_sqm > 0),
  CHECK (floor IS NULL OR floor > 0),
  CHECK (floors_total IS NULL OR floors_total > 0),
  CHECK (floor IS NULL OR floors_total IS NULL OR floor <= floors_total),
  CHECK (price IS NULL OR price >= 0),
  CHECK (currency ~ '^[A-Z]{3}$'),
  CHECK (length(source_label) <= 160),
  CHECK (length(source_note) <= 1000),
  CHECK (external_availability = 'unknown' OR availability_checked_at IS NOT NULL),
  CHECK (price IS NULL OR price_checked_at IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_properties_project_unit_uq
  ON key_properties(project_id, coalesce(building,''), coalesce(section,''), unit_number);
CREATE INDEX IF NOT EXISTS key_properties_project_availability_price_idx
  ON key_properties(project_id, external_availability, price);
CREATE INDEX IF NOT EXISTS key_properties_availability_updated_idx
  ON key_properties(external_availability, updated_at DESC);

CREATE TABLE IF NOT EXISTS key_property_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES key_properties(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN (
    'created','price_changed','availability_changed','source_changed','details_changed'
  )),
  before_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS key_property_history_property_time_idx
  ON key_property_history(property_id, occurred_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS key_catalog_commands (
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  request_id text NOT NULL CHECK (length(trim(request_id)) BETWEEN 1 AND 200),
  command_type text NOT NULL CHECK (length(trim(command_type)) BETWEEN 1 AND 80),
  payload_hash char(64) NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  entity_id uuid,
  response_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY(actor_id, request_id),
  CHECK ((completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL) OR
         (completed_at IS NOT NULL AND entity_id IS NOT NULL AND response_snapshot IS NOT NULL))
);

CREATE OR REPLACE FUNCTION key_property_history_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'property history is append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_no_mutation ON key_property_history;
CREATE TRIGGER key_property_history_no_mutation
  BEFORE UPDATE OR DELETE ON key_property_history
  FOR EACH ROW EXECUTE FUNCTION key_property_history_reject_mutation();
DROP TRIGGER IF EXISTS key_property_history_no_truncate ON key_property_history;
CREATE TRIGGER key_property_history_no_truncate
  BEFORE TRUNCATE ON key_property_history
  FOR EACH STATEMENT EXECUTE FUNCTION key_property_history_reject_mutation();

CREATE OR REPLACE FUNCTION key_catalog_commands_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.actor_id IS DISTINCT FROM OLD.actor_id OR
       NEW.request_id IS DISTINCT FROM OLD.request_id OR
       NEW.command_type IS DISTINCT FROM OLD.command_type OR
       NEW.payload_hash IS DISTINCT FROM OLD.payload_hash OR
       NEW.created_at IS DISTINCT FROM OLD.created_at OR
       OLD.completed_at IS NOT NULL OR
       NEW.completed_at IS NULL OR
       NEW.entity_id IS NULL OR
       NEW.response_snapshot IS NULL THEN
      RAISE EXCEPTION 'invalid catalog command completion' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON key_catalog_commands;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION key_catalog_commands_guard();
CREATE OR REPLACE FUNCTION key_catalog_commands_reject_truncate()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_catalog_commands_no_truncate ON key_catalog_commands;
CREATE TRIGGER key_catalog_commands_no_truncate
  BEFORE TRUNCATE ON key_catalog_commands
  FOR EACH STATEMENT EXECUTE FUNCTION key_catalog_commands_reject_truncate();

