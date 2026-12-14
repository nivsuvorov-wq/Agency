-- KEY OS canonical migration 024: buyer requirements and property shortlists.
-- Promotes the existing deferred buyer-matching schema into the contiguous
-- migration sequence. Includes v2 evidence metadata required by the evaluator.
-- Object dependencies: 003 (key_users), 005 (key_audit_events),
-- 022 (purchase-only key_leads), 023 (developer-owned key_properties).
-- Canonical migration runner owns the transaction.

CREATE TABLE IF NOT EXISTS key_buyer_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  property_type text NOT NULL DEFAULT 'apartment'
    CHECK (property_type IN ('apartment','house','townhouse','land','commercial','other')),
  property_type_explicit boolean NOT NULL DEFAULT false,
  criterion_importance jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(criterion_importance) = 'object')
    CHECK (NOT jsonb_path_exists(criterion_importance,
      '$.* ? (@ != "required" && @ != "preferred" && @ != "informational")')),
  city text NOT NULL DEFAULT '',
  districts text[] NOT NULL DEFAULT '{}',
  budget_min numeric(18,2),
  budget_max numeric(18,2),
  rooms_min numeric(3,1),
  rooms_max numeric(3,1),
  area_min_sqm numeric(10,2),
  area_max_sqm numeric(10,2),
  payment_methods text[] NOT NULL DEFAULT '{}',
  mortgage_preferred boolean,
  desired_move_in date,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','closed')),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (budget_min IS NULL OR budget_min >= 0),
  CHECK (budget_max IS NULL OR budget_max >= 0),
  CHECK (budget_min IS NULL OR budget_max IS NULL OR budget_min <= budget_max),
  CHECK (rooms_min IS NULL OR rooms_min >= 0),
  CHECK (rooms_max IS NULL OR rooms_max >= 0),
  CHECK (rooms_min IS NULL OR rooms_max IS NULL OR rooms_min <= rooms_max),
  CHECK (area_min_sqm IS NULL OR area_min_sqm > 0),
  CHECK (area_max_sqm IS NULL OR area_max_sqm > 0),
  CHECK (area_min_sqm IS NULL OR area_max_sqm IS NULL OR area_min_sqm <= area_max_sqm),
  CHECK (length(trim(city)) <= 160),
  CHECK (length(notes) <= 3000)
);
CREATE INDEX IF NOT EXISTS key_buyer_requirements_status_updated_idx
  ON key_buyer_requirements(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS key_buyer_shortlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requirement_id uuid NOT NULL REFERENCES key_buyer_requirements(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL REFERENCES key_properties(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed','presented','interested','rejected','removed')),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  note text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(requirement_id, property_id),
  CHECK (length(note) <= 1000)
);
CREATE INDEX IF NOT EXISTS key_buyer_shortlist_requirement_position_idx
  ON key_buyer_shortlist_items(requirement_id, status, position, created_at);

COMMENT ON COLUMN key_buyer_requirements.property_type_explicit IS
  'True only when buyer/agent explicitly confirmed property_type; legacy defaults are not evidence.';
COMMENT ON COLUMN key_buyer_requirements.criterion_importance IS
  'Per-criterion importance: required, preferred or informational. Empty means safe evaluator defaults.';
