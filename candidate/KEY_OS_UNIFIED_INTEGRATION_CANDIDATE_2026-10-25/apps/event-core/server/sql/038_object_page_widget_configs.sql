-- Migration 038: persistent configuration for individual record-page widget instances.
BEGIN;

CREATE TABLE IF NOT EXISTS key_object_page_widget_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  widget_key text NOT NULL CHECK (widget_key ~ '^[a-z][a-z0-9_]{1,62}$'),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_object_page_widget_configs_instance_uq UNIQUE (object_metadata_id, widget_key),
  CONSTRAINT key_object_page_widget_configs_config_object CHECK (jsonb_typeof(config) = 'object'),
  CONSTRAINT key_object_page_widget_configs_version_positive CHECK (version > 0)
);

CREATE INDEX IF NOT EXISTS key_object_page_widget_configs_updated_idx
  ON key_object_page_widget_configs(updated_at DESC);

COMMIT;
