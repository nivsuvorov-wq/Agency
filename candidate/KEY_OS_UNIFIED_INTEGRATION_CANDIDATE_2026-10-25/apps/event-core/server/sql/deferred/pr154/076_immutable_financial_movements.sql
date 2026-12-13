-- Recorded financial movements are immutable facts. A later cash flow is a new row,
-- never a linked reversal or a special commission-refund movement.
BEGIN;

CREATE OR REPLACE FUNCTION key_finance_movement_validate_reversal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.reversal_of_id IS NOT NULL THEN
    RAISE EXCEPTION 'linked movement reversals are not supported; record a separate cash movement'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.movement_type = 'commission_refund' THEN
    RAISE EXCEPTION 'commission_refund is retired; record a separate outflow movement'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.reconciliation_status <> 'unreconciled' OR NEW.reconciled_by IS NOT NULL OR
     NEW.reconciled_at IS NOT NULL OR NEW.reconciliation_request_id IS NOT NULL OR
     NEW.version <> 1 THEN
    RAISE EXCEPTION 'new movement must begin unreconciled at version one'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$;

CREATE OR REPLACE FUNCTION key_finance_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $
BEGIN
  RAISE EXCEPTION 'financial records cannot be deleted or reversed; recorded facts remain immutable'
    USING ERRCODE = '55000';
END;
$;

COMMENT ON COLUMN key_finance_movements.reversal_of_id IS
  'Legacy-only field retained for historical rows. New movement reversals are prohibited; later cash flows are independent movements.';

COMMIT;
