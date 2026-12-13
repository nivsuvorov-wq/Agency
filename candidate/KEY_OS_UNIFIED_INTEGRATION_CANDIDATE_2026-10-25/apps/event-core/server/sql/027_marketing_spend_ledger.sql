-- Append-only marketing spend ledger. Amounts are recorded in the stated currency;
-- ROI is only meaningful when spend and realized agency revenue share a currency and attribution basis.
BEGIN;
CREATE TABLE IF NOT EXISTS key_marketing_spend_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spend_date date NOT NULL,
  source text NOT NULL CHECK (length(trim(source)) BETWEEN 1 AND 80),
  channel text NOT NULL DEFAULT '' CHECK (length(channel) <= 40),
  campaign text NOT NULL DEFAULT '' CHECK (length(campaign) <= 160),
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'RUB' CHECK (currency ~ '^[A-Z]{3}$'),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS key_marketing_spend_date_source_idx
  ON key_marketing_spend_entries(spend_date,source,channel,campaign);
CREATE INDEX IF NOT EXISTS key_marketing_spend_campaign_idx
  ON key_marketing_spend_entries(source,channel,campaign,spend_date);
CREATE OR REPLACE FUNCTION key_marketing_spend_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'marketing spend entries are append-only'
    USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_marketing_spend_no_mutation ON key_marketing_spend_entries;
CREATE TRIGGER key_marketing_spend_no_mutation
  BEFORE UPDATE OR DELETE ON key_marketing_spend_entries
  FOR EACH ROW EXECUTE FUNCTION key_marketing_spend_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_spend_no_truncate ON key_marketing_spend_entries;
CREATE TRIGGER key_marketing_spend_no_truncate
  BEFORE TRUNCATE ON key_marketing_spend_entries
  FOR EACH STATEMENT EXECUTE FUNCTION key_marketing_spend_reject_mutation();
COMMENT ON TABLE key_marketing_spend_entries IS
  'Append-only manually verified advertising spend ledger; no inferred spend or currency conversion.';
COMMIT;
