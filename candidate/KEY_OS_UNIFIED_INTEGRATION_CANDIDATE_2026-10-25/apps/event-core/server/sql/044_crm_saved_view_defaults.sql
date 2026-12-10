-- KEY OS migration 044: personal and team defaults for saved CRM views.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_user_view_defaults (
  user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE CASCADE,
  object_key text NOT NULL,
  saved_view_id uuid NOT NULL REFERENCES key_crm_saved_views(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_user_view_defaults_pk PRIMARY KEY (user_id, object_key),
  CONSTRAINT key_crm_user_view_defaults_object_key_check CHECK (object_key ~ '^[a-z][a-z0-9_]{1,62}$')
);

CREATE TABLE IF NOT EXISTS key_crm_team_view_defaults (
  object_key text PRIMARY KEY,
  saved_view_id uuid NOT NULL REFERENCES key_crm_saved_views(id) ON DELETE CASCADE,
  updated_by_user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_team_view_defaults_object_key_check CHECK (object_key ~ '^[a-z][a-z0-9_]{1,62}$')
);

CREATE INDEX IF NOT EXISTS key_crm_user_view_defaults_saved_view_idx
  ON key_crm_user_view_defaults(saved_view_id);
CREATE INDEX IF NOT EXISTS key_crm_team_view_defaults_saved_view_idx
  ON key_crm_team_view_defaults(saved_view_id);

COMMIT;
