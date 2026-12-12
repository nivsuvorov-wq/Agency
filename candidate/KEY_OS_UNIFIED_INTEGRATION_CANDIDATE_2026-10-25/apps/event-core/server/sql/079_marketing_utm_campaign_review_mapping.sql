-- Exact, manager-reviewed UTM tuple -> canonical campaign mapping.
-- This is observed-campaign association, not first/last-touch attribution.
BEGIN;
CREATE TABLE IF NOT EXISTS key_marketing_campaign_utm_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES key_marketing_campaigns(id) ON DELETE RESTRICT,
  utm_source text NOT NULL CHECK (length(trim(utm_source)) BETWEEN 1 AND 200),
  utm_medium text NOT NULL CHECK (length(trim(utm_medium)) BETWEEN 1 AND 200),
  utm_campaign text NOT NULL CHECK (length(trim(utm_campaign)) BETWEEN 1 AND 200),
  effective_from date NOT NULL,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(utm_source,utm_medium,utm_campaign),
  UNIQUE(created_by,idempotency_key)
);
CREATE INDEX IF NOT EXISTS key_marketing_campaign_utm_mappings_campaign_idx
  ON key_marketing_campaign_utm_mappings(campaign_id,created_at);
CREATE OR REPLACE FUNCTION key_marketing_campaign_utm_mapping_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'marketing UTM campaign mappings are append-only'
    USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_marketing_campaign_utm_mappings_no_mutation ON key_marketing_campaign_utm_mappings;
CREATE TRIGGER key_marketing_campaign_utm_mappings_no_mutation
  BEFORE UPDATE OR DELETE ON key_marketing_campaign_utm_mappings
  FOR EACH ROW EXECUTE FUNCTION key_marketing_campaign_utm_mapping_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_campaign_utm_mappings_no_truncate ON key_marketing_campaign_utm_mappings;
CREATE TRIGGER key_marketing_campaign_utm_mappings_no_truncate
  BEFORE TRUNCATE ON key_marketing_campaign_utm_mappings
  FOR EACH STATEMENT EXECUTE FUNCTION key_marketing_campaign_utm_mapping_reject_mutation();
COMMENT ON TABLE key_marketing_campaign_utm_mappings IS
  'Manager-reviewed exact UTM tuple associations to canonical campaigns. Not a first/last-touch model; append-only.';
COMMIT;
