-- Link recorded marketing spend to the canonical expense register without creating payment rails.
BEGIN;
CREATE TABLE IF NOT EXISTS key_marketing_spend_expense_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marketing_spend_id uuid NOT NULL REFERENCES key_marketing_spend_entries(id) ON DELETE RESTRICT,
  expense_id uuid NOT NULL REFERENCES key_finance_expenses(id) ON DELETE RESTRICT,
  allocated_amount numeric(18,2) NOT NULL CHECK (allocated_amount > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(created_by,idempotency_key)
);
CREATE INDEX IF NOT EXISTS key_marketing_spend_expense_allocation_spend_idx
  ON key_marketing_spend_expense_allocations(marketing_spend_id,created_at);
CREATE INDEX IF NOT EXISTS key_marketing_spend_expense_allocation_expense_idx
  ON key_marketing_spend_expense_allocations(expense_id,created_at);
CREATE OR REPLACE FUNCTION key_marketing_spend_expense_allocation_validate()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  spend_amount numeric(18,2);
  spend_currency char(3);
  expense_amount numeric(24,6);
  expense_currency text;
  expense_status text;
  spend_allocated numeric(24,6);
  expense_allocated numeric(24,6);
BEGIN
  SELECT amount,currency INTO spend_amount,spend_currency
    FROM key_marketing_spend_entries WHERE id=NEW.marketing_spend_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'marketing spend entry not found' USING ERRCODE='23503'; END IF;
  SELECT amount,currency,status INTO expense_amount,expense_currency,expense_status
    FROM key_finance_expenses WHERE id=NEW.expense_id FOR UPDATE;
  IF NOT FOUND OR expense_status='cancelled' THEN
    RAISE EXCEPTION 'active finance expense required' USING ERRCODE='23514';
  END IF;
  IF NEW.currency<>spend_currency OR NEW.currency<>expense_currency THEN
    RAISE EXCEPTION 'marketing allocation currency mismatch' USING ERRCODE='23514';
  END IF;
  SELECT COALESCE(sum(allocated_amount),0) INTO spend_allocated
    FROM key_marketing_spend_expense_allocations WHERE marketing_spend_id=NEW.marketing_spend_id;
  SELECT COALESCE(sum(allocated_amount),0) INTO expense_allocated
    FROM key_marketing_spend_expense_allocations WHERE expense_id=NEW.expense_id;
  IF spend_allocated+NEW.allocated_amount>spend_amount OR
     expense_allocated+NEW.allocated_amount>expense_amount THEN
    RAISE EXCEPTION 'marketing allocation exceeds source or expense balance' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_marketing_spend_expense_allocation_validate_trigger ON key_marketing_spend_expense_allocations;
CREATE TRIGGER key_marketing_spend_expense_allocation_validate_trigger
  BEFORE INSERT ON key_marketing_spend_expense_allocations
  FOR EACH ROW EXECUTE FUNCTION key_marketing_spend_expense_allocation_validate();
CREATE OR REPLACE FUNCTION key_marketing_spend_expense_allocation_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'marketing spend expense allocations are append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_marketing_spend_expense_allocation_no_mutation ON key_marketing_spend_expense_allocations;
CREATE TRIGGER key_marketing_spend_expense_allocation_no_mutation
  BEFORE UPDATE OR DELETE ON key_marketing_spend_expense_allocations
  FOR EACH ROW EXECUTE FUNCTION key_marketing_spend_expense_allocation_reject_mutation();
DROP TRIGGER IF EXISTS key_marketing_spend_expense_allocation_no_truncate ON key_marketing_spend_expense_allocations;
CREATE TRIGGER key_marketing_spend_expense_allocation_no_truncate
  BEFORE TRUNCATE ON key_marketing_spend_expense_allocations
  FOR EACH STATEMENT EXECUTE FUNCTION key_marketing_spend_expense_allocation_reject_mutation();
COMMENT ON TABLE key_marketing_spend_expense_allocations IS
  'Append-only allocation of recorded marketing spend to canonical finance expense obligations; not proof of payment.';
COMMIT;
