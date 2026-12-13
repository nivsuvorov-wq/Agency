-- KEY OS migration 022: relation metadata registry.
-- This records logical relationships only; it does not create arbitrary SQL tables,
-- foreign keys, or execute client-provided identifiers.
BEGIN;

CREATE TABLE IF NOT EXISTS key_relation_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relation_key text NOT NULL,
  source_object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  target_object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  source_field_metadata_id uuid NOT NULL REFERENCES key_field_metadata(id) ON DELETE RESTRICT,
  inverse_field_metadata_id uuid REFERENCES key_field_metadata(id) ON DELETE RESTRICT,
  relation_type text NOT NULL,
  label text NOT NULL,
  inverse_label text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_relation_metadata_key_format CHECK (relation_key ~ '^[a-z][a-z0-9_]{1,62}$'),
  CONSTRAINT key_relation_metadata_type_check CHECK (
    relation_type IN ('many_to_one','one_to_many','many_to_many')
  ),
  CONSTRAINT key_relation_metadata_label_nonblank CHECK (length(trim(label)) > 0),
  CONSTRAINT key_relation_metadata_settings_object CHECK (jsonb_typeof(settings) = 'object'),
  CONSTRAINT key_relation_metadata_source_field_uq UNIQUE (source_field_metadata_id),
  CONSTRAINT key_relation_metadata_inverse_field_uq UNIQUE (inverse_field_metadata_id),
  CONSTRAINT key_relation_metadata_id_type_uq UNIQUE (id,relation_type),
  CONSTRAINT key_relation_metadata_object_pair_key_uq UNIQUE (source_object_metadata_id,target_object_metadata_id,relation_key)
);

CREATE INDEX IF NOT EXISTS key_relation_metadata_source_idx
  ON key_relation_metadata(source_object_metadata_id, is_active, relation_key);
CREATE INDEX IF NOT EXISTS key_relation_metadata_target_idx
  ON key_relation_metadata(target_object_metadata_id, is_active, relation_key);

COMMIT;
