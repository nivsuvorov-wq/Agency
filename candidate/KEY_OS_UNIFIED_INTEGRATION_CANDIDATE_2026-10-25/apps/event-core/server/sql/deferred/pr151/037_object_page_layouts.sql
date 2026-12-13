-- Migration 037: persisted, validated record page layout configurations.
BEGIN;

CREATE TABLE IF NOT EXISTS key_object_page_layouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  layout jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_object_page_layouts_object_uq UNIQUE (object_metadata_id),
  CONSTRAINT key_object_page_layouts_layout_object CHECK (jsonb_typeof(layout) = 'object'),
  CONSTRAINT key_object_page_layouts_version_positive CHECK (version > 0)
);

CREATE INDEX IF NOT EXISTS key_object_page_layouts_updated_idx
  ON key_object_page_layouts(updated_at DESC);

COMMIT;
