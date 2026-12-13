-- Expense-payment reversals must be linked only to reconciled original outflows.
-- Pending reversals still reserve the original amount through the existing capacity guard.
BEGIN;

CREATE OR REPLACE FUNCTION key_finance_movement_validate_reversal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  original key_finance_movements%ROWTYPE;
  reversed_total numeric(24,6);
BEGIN
  IF NEW.reconciliation_status <> 'unreconciled' OR NEW.reconciled_by IS NOT NULL OR
     NEW.reconciled_at IS NOT NULL OR NEW.reconciliation_request_id IS NOT NULL OR
     NEW.version <> 1 THEN
    RAISE EXCEPTION 'new movement must begin unreconciled at version one'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.reversal_of_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO original
  FROM key_finance_movements
  WHERE id = NEW.reversal_of_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'original movement for reversal not found'
      USING ERRCODE = '23503';
  END IF;
  IF original.movement_type = 'expense_payment' AND (
       original.direction <> 'outflow' OR
       original.reconciliation_status <> 'reconciled' OR
       NEW.movement_type <> 'other_inflow' OR
       NEW.direction <> 'inflow' OR
       NEW.expense_id IS NULL
     ) THEN
    RAISE EXCEPTION 'expense payment reversal requires a reconciled original and an inflow correction'
      USING ERRCODE = '23514';
  END IF;

  IF original.reversal_of_id IS NOT NULL OR
     original.currency <> NEW.currency OR
     original.direction = NEW.direction OR
     original.deal_id IS DISTINCT FROM NEW.deal_id OR
     original.expense_id IS DISTINCT FROM NEW.expense_id THEN
    RAISE EXCEPTION 'reversal must reference an original movement with matching links/currency and opposite direction'
      USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(sum(amount), 0)
  INTO reversed_total
  FROM key_finance_movements
  WHERE reversal_of_id = original.id;

  IF reversed_total + NEW.amount > original.amount THEN
    RAISE EXCEPTION 'linked reversals exceed original movement amount'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
