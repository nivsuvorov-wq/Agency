-- KEY OS migration 020: metadata registry for objects and fields.
-- First slice mirrors Twenty's metadata-driven model without copying its source code.
-- Physical domain tables remain authoritative; dynamic field storage is a later slice.
BEGIN;

CREATE TABLE IF NOT EXISTS key_object_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_key text NOT NULL UNIQUE,
  table_name text NOT NULL UNIQUE,
  label_singular text NOT NULL,
  label_plural text NOT NULL,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '',
  is_system boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  is_searchable boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_object_metadata_key_format CHECK (object_key ~ '^[a-z][a-z0-9_]{1,62}$'),
  CONSTRAINT key_object_metadata_table_format CHECK (table_name ~ '^key_[a-z][a-z0-9_]{1,62}$'),
  CONSTRAINT key_object_metadata_labels_nonblank CHECK (
    length(trim(label_singular)) > 0 AND length(trim(label_plural)) > 0
  )
);

CREATE TABLE IF NOT EXISTS key_field_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_metadata_id uuid NOT NULL REFERENCES key_object_metadata(id) ON DELETE RESTRICT,
  field_key text NOT NULL,
  column_name text,
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  field_type text NOT NULL,
  is_nullable boolean NOT NULL DEFAULT true,
  default_value jsonb,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  is_ui_editable boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_field_metadata_object_key_uq UNIQUE (object_metadata_id, field_key),
  CONSTRAINT key_field_metadata_key_format CHECK (field_key ~ '^[a-z][a-z0-9_]{1,62}$'),
  CONSTRAINT key_field_metadata_type_check CHECK (
    field_type IN ('text','long_text','email','phone','number','currency','boolean',
      'date','datetime','select','multi_select','relation','url','json')
  ),
  CONSTRAINT key_field_metadata_label_nonblank CHECK (length(trim(label)) > 0),
  CONSTRAINT key_field_metadata_options_array CHECK (jsonb_typeof(options) = 'array'),
  CONSTRAINT key_field_metadata_settings_object CHECK (jsonb_typeof(settings) = 'object'),
  CONSTRAINT key_field_metadata_default_json CHECK (default_value IS NULL OR jsonb_typeof(default_value) IS NOT NULL),
  CONSTRAINT key_field_metadata_position_nonnegative CHECK (position >= 0),
  CONSTRAINT key_field_metadata_column_format CHECK (
    column_name IS NULL OR column_name ~ '^[a-z][a-z0-9_]{1,62}$'
  )
);

CREATE INDEX IF NOT EXISTS key_field_metadata_object_position_idx
  ON key_field_metadata(object_metadata_id, position, field_key)
  WHERE is_active = true;

INSERT INTO key_object_metadata
  (object_key, table_name, label_singular, label_plural, description, icon, is_system, is_active, is_searchable)
VALUES
  ('contacts', 'key_contacts', 'Контакт', 'Контакты', 'Люди и контактные данные', 'users', true, true, true),
  ('leads', 'key_leads', 'Лид', 'Лиды', 'Заявки и работа с покупателями', 'target', true, true, true),
  ('tasks', 'key_tasks', 'Задача', 'Задачи', 'Рабочие задачи команды', 'check-square', true, true, true),
  ('interactions', 'key_interactions', 'Взаимодействие', 'Взаимодействия', 'Звонки, сообщения и встречи', 'messages-square', true, true, true),
  ('deals', 'key_deals', 'Бронирование', 'Бронирования', 'Бронирования и связанные сделки', 'handshake', true, true, true)
ON CONFLICT (object_key) DO UPDATE SET
  table_name = EXCLUDED.table_name,
  label_singular = EXCLUDED.label_singular,
  label_plural = EXCLUDED.label_plural,
  description = EXCLUDED.description,
  icon = EXCLUDED.icon,
  is_system = EXCLUDED.is_system,
  is_active = EXCLUDED.is_active,
  is_searchable = EXCLUDED.is_searchable,
  updated_at = now();

COMMIT;
