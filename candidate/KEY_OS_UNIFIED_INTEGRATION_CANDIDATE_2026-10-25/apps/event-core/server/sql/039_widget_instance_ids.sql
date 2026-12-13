-- Migration 039: identify widget placements independently while preserving legacy config keys.
BEGIN;
ALTER TABLE key_object_page_widget_configs ADD COLUMN IF NOT EXISTS instance_id text;
UPDATE key_object_page_widget_configs SET instance_id=widget_key WHERE instance_id IS NULL;
ALTER TABLE key_object_page_widget_configs ALTER COLUMN instance_id SET NOT NULL;
ALTER TABLE key_object_page_widget_configs DROP CONSTRAINT IF EXISTS key_object_page_widget_configs_instance_uq;
ALTER TABLE key_object_page_widget_configs ADD CONSTRAINT key_object_page_widget_configs_instance_uq UNIQUE (object_metadata_id,instance_id);
ALTER TABLE key_object_page_widget_configs ADD CONSTRAINT key_object_page_widget_configs_instance_id_check
 CHECK (instance_id ~ '^[a-z][a-z0-9_]{1,62}$|^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');
COMMIT;
