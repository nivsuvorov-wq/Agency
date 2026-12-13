-- KEY OS migration 022: persistent personal and shared CRM views.
BEGIN;

CREATE TABLE IF NOT EXISTS key_crm_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  name text NOT NULL,
  visibility text NOT NULL DEFAULT 'personal',
  object_key text NOT NULL DEFAULT 'leads',
  definition jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_crm_saved_views_name_nonblank CHECK (length(trim(name)) BETWEEN 1 AND 60),
  CONSTRAINT key_crm_saved_views_visibility_check CHECK (visibility IN ('personal','shared')),
  CONSTRAINT key_crm_saved_views_object_key_check CHECK (object_key ~ '^[a-z][a-z0-9_]{1,62}$'),
  CONSTRAINT key_crm_saved_views_definition_object CHECK (jsonb_typeof(definition) = 'object')
);

CREATE INDEX IF NOT EXISTS key_crm_saved_views_owner_updated_idx
  ON key_crm_saved_views(owner_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS key_crm_saved_views_shared_updated_idx
  ON key_crm_saved_views(updated_at DESC) WHERE visibility = 'shared';

COMMIT;
