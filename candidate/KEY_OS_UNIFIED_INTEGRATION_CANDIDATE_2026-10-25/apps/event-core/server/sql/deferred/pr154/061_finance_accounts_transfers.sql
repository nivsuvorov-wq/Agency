BEGIN;

CREATE TABLE IF NOT EXISTS key_finance_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_ref text NOT NULL UNIQUE
    CHECK (length(trim(account_ref)) BETWEEN 1 AND 120),
  display_name text NOT NULL
    CHECK (length(trim(display_name)) BETWEEN 1 AND 160),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  opening_balance numeric(24,6) NOT NULL CHECK (opening_balance >= 0),
  opening_balance_date date NOT NULL,
  opening_balance_evidence_ref text NOT NULL
    CHECK (length(trim(opening_balance_evidence_ref)) BETWEEN 1 AND 300),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (created_by, idempotency_key)
);

COMMENT ON TABLE key_finance_accounts IS
  'Operational cash/bank account register. Opening balance is a one-time evidence-backed baseline, not a verified live balance.';
COMMENT ON COLUMN key_finance_accounts.opening_balance IS
  'Non-negative balance at the start of opening_balance_date in the account currency. Same-day movements are counted on top; never aggregate across currencies.';

CREATE OR REPLACE FUNCTION key_finance_account_reject_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'finance account opening baseline is immutable'
    USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_account_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.created_by, 'finance.account.opened', 'finance_account', NEW.id, '{}'::jsonb,
    jsonb_build_object(
      'accountRef', NEW.account_ref, 'currency', NEW.currency,
      'openingBalance', NEW.opening_balance, 'openingBalanceDate', NEW.opening_balance_date,
      'openingBalanceEvidenceRef', NEW.opening_balance_evidence_ref
    ), NEW.idempotency_key, NEW.created_at
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_finance_account_immutable_trigger ON key_finance_accounts;
CREATE TRIGGER key_finance_account_immutable_trigger
  BEFORE UPDATE OR DELETE ON key_finance_accounts
  FOR EACH ROW EXECUTE FUNCTION key_finance_account_reject_change();
DROP TRIGGER IF EXISTS key_finance_account_no_truncate_trigger ON key_finance_accounts;
CREATE TRIGGER key_finance_account_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_accounts
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_reject_delete();
DROP TRIGGER IF EXISTS key_finance_account_audit_trigger ON key_finance_accounts;
CREATE TRIGGER key_finance_account_audit_trigger
  AFTER INSERT ON key_finance_accounts
  FOR EACH ROW EXECUTE FUNCTION key_finance_account_audit();

-- A transfer is two immutable cash rows. Reject pre-existing incomplete groups
-- rather than silently accepting an ambiguous starting state.
DO $$
BEGIN
  IF EXISTS (
    SELECT transfer_group_id
    FROM key_finance_movements
    WHERE movement_type='internal_transfer'
    GROUP BY transfer_group_id
    HAVING count(*) <> 2
       OR count(*) FILTER (WHERE direction='outflow') <> 1
       OR count(*) FILTER (WHERE direction='inflow') <> 1
       OR min(amount) <> max(amount)
       OR min(currency) <> max(currency)
       OR min(account_ref) IS NULL
       OR min(account_ref) = max(account_ref)
  ) THEN
    RAISE EXCEPTION 'existing_internal_transfer_groups_require_manual_reconciliation';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS key_finance_transfer_group_direction_uq
  ON key_finance_movements(transfer_group_id, direction)
  WHERE movement_type='internal_transfer';

CREATE OR REPLACE FUNCTION key_finance_validate_transfer_account()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
BEGIN
  IF NEW.account_ref IS NOT NULL THEN
    SELECT currency INTO account_currency
    FROM key_finance_accounts
    WHERE account_ref=NEW.account_ref;
    IF account_currency IS NOT NULL AND account_currency <> NEW.currency THEN
      RAISE EXCEPTION 'finance_account_currency_mismatch' USING ERRCODE='23514';
    END IF;
  END IF;
  IF NEW.movement_type='internal_transfer' THEN
    IF NEW.account_ref IS NULL OR length(trim(NEW.account_ref))=0 OR account_currency IS NULL THEN
      RAISE EXCEPTION 'internal_transfer_account_required' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_validate_transfer_pair()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  transfer_id uuid;
  transfer_count integer;
  inflow_count integer;
  outflow_count integer;
  min_amount numeric(24,6);
  max_amount numeric(24,6);
  min_currency text;
  max_currency text;
  min_account text;
  max_account text;
  distinct_dates integer;
  distinct_actors integer;
  distinct_purposes integer;
  linked_accounts boolean;
BEGIN
  transfer_id := COALESCE(NEW.transfer_group_id, OLD.transfer_group_id);
  IF transfer_id IS NULL THEN RETURN NULL; END IF;
  SELECT count(*)::integer,
         count(*) FILTER (WHERE direction='inflow')::integer,
         count(*) FILTER (WHERE direction='outflow')::integer,
         min(amount), max(amount), min(currency), max(currency),
         min(account_ref), max(account_ref),
         count(DISTINCT movement_date)::integer,
         count(DISTINCT created_by)::integer,
         count(DISTINCT purpose)::integer
    INTO transfer_count, inflow_count, outflow_count,
         min_amount, max_amount, min_currency, max_currency, min_account, max_account,
         distinct_dates, distinct_actors, distinct_purposes
  FROM key_finance_movements
  WHERE movement_type='internal_transfer' AND transfer_group_id=transfer_id;
  SELECT EXISTS (
    SELECT 1
    FROM key_finance_movements outflow
    JOIN key_finance_movements inflow
      ON inflow.transfer_group_id=outflow.transfer_group_id
     AND inflow.movement_type='internal_transfer'
     AND inflow.direction='inflow'
    WHERE outflow.transfer_group_id=transfer_id
      AND outflow.movement_type='internal_transfer'
      AND outflow.direction='outflow'
      AND outflow.counterparty_ref=inflow.account_ref
      AND inflow.counterparty_ref=outflow.account_ref
  ) INTO linked_accounts;
  IF transfer_count <> 2 OR inflow_count <> 1 OR outflow_count <> 1
     OR min_amount <> max_amount OR min_currency <> max_currency
     OR min_account IS NULL OR min_account = max_account
     OR distinct_dates <> 1 OR distinct_actors <> 1 OR distinct_purposes <> 1
     OR linked_accounts IS NOT TRUE THEN
    RAISE EXCEPTION 'internal_transfer_must_be_an_exact_opposite_pair'
      USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS key_finance_transfer_account_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_transfer_account_trigger
  BEFORE INSERT ON key_finance_movements
  FOR EACH ROW EXECUTE FUNCTION key_finance_validate_transfer_account();
CREATE OR REPLACE FUNCTION key_finance_movement_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    CASE WHEN TG_OP = 'INSERT' THEN NEW.created_by ELSE NEW.reconciled_by END,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'finance.movement.recorded'
      ELSE 'finance.movement.reconciled' END,
    'finance_movement',
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object(
      'reconciliationStatus', OLD.reconciliation_status, 'version', OLD.version
    ) END,
    jsonb_build_object(
      'movementDate', NEW.movement_date, 'movementType', NEW.movement_type,
      'direction', NEW.direction, 'amount', NEW.amount, 'currency', NEW.currency,
      'dealId', NEW.deal_id, 'expenseId', NEW.expense_id, 'agentId', NEW.agent_id,
      'transferGroupId', NEW.transfer_group_id, 'accountRef', NEW.account_ref,
      'reconciliationStatus', NEW.reconciliation_status, 'evidenceRef', NEW.evidence_ref,
      'version', NEW.version
    ),
    CASE WHEN TG_OP = 'INSERT' THEN NEW.idempotency_key ELSE NEW.reconciliation_request_id END,
    COALESCE(NEW.reconciled_at, NEW.created_at)
  );
  RETURN NEW;
END;
$;

DROP TRIGGER IF EXISTS key_finance_transfer_pair_trigger ON key_finance_movements;
CREATE CONSTRAINT TRIGGER key_finance_transfer_pair_trigger
  AFTER INSERT ON key_finance_movements
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.movement_type='internal_transfer')
  EXECUTE FUNCTION key_finance_validate_transfer_pair();

COMMIT;
