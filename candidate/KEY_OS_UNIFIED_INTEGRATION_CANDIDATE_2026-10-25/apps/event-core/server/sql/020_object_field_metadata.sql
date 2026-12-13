-- KEY OS migration 020: metadata registry for objects and fields.
-- First slice mirrors Twenty's metadata-driven model without copying its source code.
-- Physical domain tables remain authoritative; custom values are stored separately by migration 021.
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

INSERT INTO key_field_metadata
  (object_metadata_id, field_key, column_name, label, field_type, is_nullable,
   options, is_system, is_active, is_ui_editable, position)
SELECT o.id, v.field_key, v.column_name, v.label, v.field_type, v.is_nullable,
       v.options, true, true, v.is_ui_editable, v.position
FROM (VALUES
  ('contacts','name','name','Имя','text',false,'[]'::jsonb,false,10),
  ('contacts','phone','phone','Телефон','phone',true,'[]'::jsonb,false,20),
  ('contacts','email','email','Email','email',true,'[]'::jsonb,false,30),

  ('leads','received_at','received_at','Получена','datetime',false,'[]'::jsonb,false,10),
  ('leads','source','source','Источник','text',false,'[]'::jsonb,true,20),
  ('leads','channel','channel','Канал','text',false,'[]'::jsonb,true,30),
  ('leads','property','property','Объект интереса','text',false,'[]'::jsonb,true,40),
  ('leads','interest_type','interest_type','Тип интереса','text',false,'[]'::jsonb,true,50),
  ('leads','interest','interest','Описание интереса','long_text',false,'[]'::jsonb,true,60),
  ('leads','status','status','Статус','select',false,'[{"value":"new","label":"Новый"},{"value":"in_progress","label":"В работе"},{"value":"qualified","label":"Квалифицирован"},{"value":"closed","label":"Закрыт"}]'::jsonb,false,70),
  ('leads','qualification_status','qualification_status','Квалификация','select',false,'[{"value":"pending","label":"Ожидает"},{"value":"qualified","label":"Квалифицирован"},{"value":"disqualified","label":"Дисквалифицирован"}]'::jsonb,false,80),
  ('leads','next_action','next_action','Следующее действие','text',false,'[]'::jsonb,true,90),
  ('leads','next_action_at','next_action_at','Срок следующего действия','datetime',true,'[]'::jsonb,false,100),

  ('tasks','title','title','Название','text',false,'[]'::jsonb,false,10),
  ('tasks','description','description','Описание','long_text',false,'[]'::jsonb,false,20),
  ('tasks','due_at','due_at','Срок','datetime',false,'[]'::jsonb,false,30),
  ('tasks','priority','priority','Приоритет','select',false,'[{"value":"low","label":"Низкий"},{"value":"normal","label":"Обычный"},{"value":"high","label":"Высокий"},{"value":"urgent","label":"Срочный"}]'::jsonb,false,40),
  ('tasks','status','status','Статус','select',false,'[{"value":"open","label":"Открыта"},{"value":"completed","label":"Выполнена"},{"value":"cancelled","label":"Отменена"}]'::jsonb,false,50),

  ('interactions','channel','channel','Канал','select',false,'[{"value":"phone","label":"Телефон"},{"value":"messenger","label":"Мессенджер"},{"value":"email","label":"Email"},{"value":"meeting","label":"Встреча"},{"value":"other","label":"Другое"}]'::jsonb,false,10),
  ('interactions','direction','direction','Направление','select',false,'[{"value":"inbound","label":"Входящее"},{"value":"outbound","label":"Исходящее"},{"value":"internal","label":"Внутреннее"}]'::jsonb,false,20),
  ('interactions','outcome','outcome','Результат','text',false,'[]'::jsonb,false,30),
  ('interactions','notes','notes','Заметки','long_text',false,'[]'::jsonb,false,40),
  ('interactions','occurred_at','occurred_at','Время взаимодействия','datetime',false,'[]'::jsonb,false,50),

  ('deals','booked_at','booked_at','Дата бронирования','datetime',false,'[]'::jsonb,false,10),
  ('deals','project_ref','project_ref','Проект','text',true,'[]'::jsonb,false,20),
  ('deals','property_ref','property_ref','Объект недвижимости','text',true,'[]'::jsonb,false,30)
) AS v(object_key, field_key, column_name, label, field_type, is_nullable, options, is_ui_editable, position)
JOIN key_object_metadata AS o ON o.object_key = v.object_key
ON CONFLICT (object_metadata_id, field_key) DO UPDATE SET
  column_name = EXCLUDED.column_name,
  label = EXCLUDED.label,
  field_type = EXCLUDED.field_type,
  is_nullable = EXCLUDED.is_nullable,
  options = EXCLUDED.options,
  is_system = EXCLUDED.is_system,
  is_active = EXCLUDED.is_active,
  is_ui_editable = EXCLUDED.is_ui_editable,
  position = EXCLUDED.position,
  updated_at = now();

COMMIT;
