-- KEY OS migration 023: persisted record-to-record relation values.
BEGIN;

CREATE TABLE IF NOT EXISTS key_record_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relation_metadata_id uuid NOT NULL,
  relation_type text NOT NULL,
  source_record_id uuid NOT NULL,
  target_record_id uuid NOT NULL,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_record_relations_type_check CHECK (relation_type IN ('many_to_one','one_to_many','many_to_many')),
  CONSTRAINT key_record_relations_metadata_type_fk FOREIGN KEY (relation_metadata_id,relation_type)
    REFERENCES key_relation_metadata(id,relation_type) ON DELETE RESTRICT,
  CONSTRAINT key_record_relations_not_self CHECK (source_record_id <> target_record_id),
  CONSTRAINT key_record_relations_pair_uq UNIQUE (relation_metadata_id,source_record_id,target_record_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_record_relations_many_to_one_uq
  ON key_record_relations(relation_metadata_id,source_record_id)
  WHERE relation_type='many_to_one';
CREATE UNIQUE INDEX IF NOT EXISTS key_record_relations_one_to_many_uq
  ON key_record_relations(relation_metadata_id,target_record_id)
  WHERE relation_type='one_to_many';
CREATE INDEX IF NOT EXISTS key_record_relations_source_idx
  ON key_record_relations(relation_metadata_id,source_record_id,created_at DESC);
CREATE INDEX IF NOT EXISTS key_record_relations_target_idx
  ON key_record_relations(relation_metadata_id,target_record_id,created_at DESC);

COMMIT;
