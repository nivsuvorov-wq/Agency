-- Stable internal campaign identity and scoped provider identifiers.
-- Raw UTM values and marketing spend labels remain untouched and are NOT auto-linked.
BEGIN;
CREATE TABLE IF NOT EXISTS key_marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(created_by,idempotency_key)
);
ALTER TABLE key_marketing_spend_entries
  ADD COLUMN IF NOT EXISTS campaign_id uuid REFERENCES key_marketing_campaigns(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS key_marketing_spend_campaign_id_idx
  ON key_marketing_spend_entries(campaign_id,spend_date);
CREATE INDEX IF NOT EXISTS key_marketing_campaigns_created_at_idx
  ON key_marketing_campaigns(created_at DESC,id);
CREATE TABLE IF NOT EXISTS key_marketing_campaign_external_ids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES key_marketing_campaigns(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (length(trim(provider)) BETWEEN 1 AND 80),
  provider_account_key text NOT NULL CHECK (length(trim(provider_account_key)) BETWEEN 1 AND 160),
  external_campaign_id text NOT NULL CHECK (length(trim(external_campaign_id)) BETWEEN 1 AND 200),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider,provider_account_key,external_campaign_id)
);
CREATE INDEX IF NOT EXISTS key_marketing_campaign_external_ids_campaign_idx
  ON key_marketing_campaign_external_ids(campaign_id,created_at);
CREATE OR REPLACE FUNCTION key_marketing_campaign_identity_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'marketing campaign identity records are append-only'
    USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_marketing_campaigns_no_mutation ON key_marketing_campaigns;
CREATE TRIGGER key_marketing_campaigns_no_mutation
  BEFORE UPDATE OR DELETE ON key_marketing_campaigns
  FOR EACH ROW EXECUTE FUNCTION key_marketing_campaign_identity_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_campaigns_no_truncate ON key_marketing_campaigns;
CREATE TRIGGER key_marketing_campaigns_no_truncate
  BEFORE TRUNCATE ON key_marketing_campaigns
  FOR EACH STATEMENT EXECUTE FUNCTION key_marketing_campaign_identity_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_campaign_external_ids_no_mutation ON key_marketing_campaign_external_ids;
CREATE TRIGGER key_marketing_campaign_external_ids_no_mutation
  BEFORE UPDATE OR DELETE ON key_marketing_campaign_external_ids
  FOR EACH ROW EXECUTE FUNCTION key_marketing_campaign_identity_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_campaign_external_ids_no_truncate ON key_marketing_campaign_external_ids;
CREATE TRIGGER key_marketing_campaign_external_ids_no_truncate
  BEFORE TRUNCATE ON key_marketing_campaign_external_ids
  FOR EACH STATEMENT EXECUTE FUNCTION key_marketing_campaign_identity_reject_mutation();
COMMENT ON TABLE key_marketing_campaigns IS
  'Stable internal campaign identities; does not imply attribution to leads or spend.';
COMMENT ON TABLE key_marketing_campaign_external_ids IS
  'Provider/account-scoped external campaign identifiers; raw UTM strings are not auto-resolved.';
COMMIT;
