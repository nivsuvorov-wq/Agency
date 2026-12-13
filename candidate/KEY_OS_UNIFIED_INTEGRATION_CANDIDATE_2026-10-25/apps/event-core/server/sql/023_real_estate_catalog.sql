-- KEY OS real-estate catalogue: developers -> projects -> properties.
-- Source of truth for inventory references. Existing deal text refs remain backward-compatible.
BEGIN;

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
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(name)) BETWEEN 1 AND 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_developers_name_uq ON key_developers(lower(trim(name)));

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
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(name)) BETWEEN 1 AND 160)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_projects_developer_name_uq
  ON key_projects(developer_id, lower(trim(name)));
CREATE INDEX IF NOT EXISTS key_projects_status_city_idx ON key_projects(status, city);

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
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','reserved','sold','off_market')),
  description text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(unit_number)) BETWEEN 1 AND 80),
  CHECK (rooms IS NULL OR rooms >= 0),
  CHECK (area_sqm IS NULL OR area_sqm > 0),
  CHECK (floor IS NULL OR floor > 0),
  CHECK (floors_total IS NULL OR floors_total > 0),
  CHECK (floor IS NULL OR floors_total IS NULL OR floor <= floors_total),
  CHECK (price IS NULL OR price >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_properties_project_unit_uq
  ON key_properties(project_id, coalesce(building,''), coalesce(section,''), unit_number);
CREATE INDEX IF NOT EXISTS key_properties_project_status_price_idx
  ON key_properties(project_id, status, price);
CREATE INDEX IF NOT EXISTS key_properties_status_updated_idx
  ON key_properties(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS key_property_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES key_properties(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('created','price_changed','status_changed','details_changed')),
  before_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS key_property_history_property_time_idx
  ON key_property_history(property_id, occurred_at DESC, id DESC);

INSERT INTO key_object_metadata
  (object_key, table_name, label_singular, label_plural, description, icon, is_system, is_active, is_searchable)
VALUES
  ('developers','key_developers','Застройщик','Застройщики','Компании-застройщики','building-2',true,true,true),
  ('projects','key_projects','Жилой комплекс','Жилые комплексы','Проекты и жилые комплексы','building',true,true,true),
  ('properties','key_properties','Объект','Объекты','Квартиры и помещения в проектах','house',true,true,true)
ON CONFLICT (object_key) DO UPDATE SET
  table_name=EXCLUDED.table_name,label_singular=EXCLUDED.label_singular,
  label_plural=EXCLUDED.label_plural,description=EXCLUDED.description,
  icon=EXCLUDED.icon,is_system=true,is_active=true,is_searchable=true,updated_at=now();

COMMIT;
