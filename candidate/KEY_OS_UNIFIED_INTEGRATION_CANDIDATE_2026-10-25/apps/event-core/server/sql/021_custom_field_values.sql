-- KEY OS migration 021: values for manager-created custom fields.
BEGIN;

CREATE TABLE IF NOT EXISTS key_custom_field_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  field_metadata_id uuid NOT NULL REFERENCES key_field_metadata(id) ON DELETE RESTRICT,
  record_id uuid NOT NULL,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_custom_field_values_field_record_uq UNIQUE (field_metadata_id, record_id),
  CONSTRAINT key_custom_field_values_json_check CHECK (jsonb_typeof(value) IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS key_custom_field_values_record_idx
  ON key_custom_field_values(object_metadata_id, record_id);

COMMIT;
