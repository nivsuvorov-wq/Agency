-- First operational Finance bounded context inside the canonical Event Core database.
-- No production migration, real bank data, or HTTP route is enabled by this file.
BEGIN;

CREATE TABLE IF NOT EXISTS key_finance_commission_bases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL UNIQUE REFERENCES key_deals(id) ON DELETE RESTRICT,
  deal_type text NOT NULL CHECK (deal_type IN ('standard', 'own_client')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  expected_commission numeric(24,6),
  expected_commission_confirmed boolean NOT NULL DEFAULT false,
  evidence_refs text[] NOT NULL DEFAULT ARRAY[]::text[],
  partner_ref text,
  partner_terms_version_ref text,
  ddu_date date,
  act_date date,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  last_change_reason text NOT NULL DEFAULT '',
  last_request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_finance_commission_amount_positive_check
    CHECK (expected_commission IS NULL OR expected_commission > 0),
  CONSTRAINT key_finance_commission_confirmed_evidence_check
    CHECK (
      NOT expected_commission_confirmed OR
      (expected_commission IS NOT NULL AND cardinality(evidence_refs) > 0)
    ),
  CONSTRAINT key_finance_commission_evidence_nonempty_check
    CHECK (array_position(evidence_refs, '') IS NULL AND array_position(evidence_refs, NULL) IS NULL),
  CONSTRAINT key_finance_commission_idempotency_key_check
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_commission_request_id_check
    CHECK (length(trim(last_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_commission_created_by_idempotency_uq
    UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_finance_commission_basis_deal_type_idx
  ON key_finance_commission_bases(deal_type, currency);
CREATE INDEX IF NOT EXISTS key_finance_commission_basis_confirmation_idx
  ON key_finance_commission_bases(expected_commission_confirmed, updated_at DESC);

CREATE TABLE IF NOT EXISTS key_finance_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'accrued', 'paid', 'cancelled')),
  amount numeric(24,6) NOT NULL CHECK (amount > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  category text NOT NULL CHECK (length(trim(category)) BETWEEN 1 AND 120),
  incurred_date date,
  planned_date date,
  due_date date,
  cost_type text NOT NULL CHECK (cost_type IN ('fixed', 'variable')),
  cost_class text NOT NULL CHECK (cost_class IN ('direct_deal_cost', 'company_overhead')),
  deal_id uuid REFERENCES key_deals(id) ON DELETE RESTRICT,
  counterparty_ref text,
  description text NOT NULL DEFAULT '',
  approved_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  evidence_ref text,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  last_change_reason text NOT NULL DEFAULT '',
  last_request_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_finance_expense_class_deal_check
    CHECK (
      (cost_class = 'direct_deal_cost' AND deal_id IS NOT NULL) OR
      (cost_class = 'company_overhead' AND deal_id IS NULL)
    ),
  CONSTRAINT key_finance_expense_status_dates_check
    CHECK (
      (status <> 'planned' OR planned_date IS NOT NULL) AND
      (status NOT IN ('accrued', 'paid') OR incurred_date IS NOT NULL)
    ),
  CONSTRAINT key_finance_expense_evidence_ref_check
    CHECK (evidence_ref IS NULL OR length(trim(evidence_ref)) BETWEEN 1 AND 300),
  CONSTRAINT key_finance_expense_idempotency_key_check
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_expense_request_id_check
    CHECK (length(trim(last_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_expense_created_by_idempotency_uq
    UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_finance_expenses_status_due_idx
  ON key_finance_expenses(status, due_date, id);
CREATE INDEX IF NOT EXISTS key_finance_expenses_deal_idx
  ON key_finance_expenses(deal_id, incurred_date DESC)
  WHERE deal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_finance_expenses_class_idx
  ON key_finance_expenses(cost_class, status, currency);

CREATE TABLE IF NOT EXISTS key_finance_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_date date NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN (
    'commission_receipt', 'commission_refund', 'agent_payout',
    'expense_payment', 'tax_payment', 'owner_distribution',
    'internal_transfer', 'other_inflow', 'other_outflow'
  )),
  direction text NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  amount numeric(24,6) NOT NULL CHECK (amount > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  deal_id uuid REFERENCES key_deals(id) ON DELETE RESTRICT,
  expense_id uuid REFERENCES key_finance_expenses(id) ON DELETE RESTRICT,
  agent_id uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  compensation_month date,
  transfer_group_id uuid,
  reversal_of_id uuid REFERENCES key_finance_movements(id) ON DELETE RESTRICT,
  counterparty_ref text,
  purpose text NOT NULL DEFAULT '',
  account_ref text,
  evidence_ref text,
  reconciliation_status text NOT NULL DEFAULT 'unreconciled'
    CHECK (reconciliation_status IN ('reconciled', 'unreconciled')),
  reconciled_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  reconciled_at timestamptz,
  reconciliation_request_id text,
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_finance_movement_direction_type_check
    CHECK (
      (movement_type IN ('commission_receipt', 'other_inflow') AND direction = 'inflow') OR
      (movement_type IN (
        'commission_refund', 'agent_payout', 'expense_payment',
        'tax_payment', 'owner_distribution', 'other_outflow'
      ) AND direction = 'outflow') OR
      movement_type = 'internal_transfer'
    ),
  CONSTRAINT key_finance_movement_agent_payout_check
    CHECK (
      (movement_type = 'agent_payout' AND agent_id IS NOT NULL AND
       compensation_month IS NOT NULL AND
       compensation_month = date_trunc('month', compensation_month)::date) OR
      (movement_type <> 'agent_payout' AND compensation_month IS NULL)
    ),
  CONSTRAINT key_finance_movement_transfer_group_check
    CHECK (
      (movement_type = 'internal_transfer' AND transfer_group_id IS NOT NULL) OR
      (movement_type <> 'internal_transfer' AND transfer_group_id IS NULL)
    ),
  CONSTRAINT key_finance_movement_reconciliation_check
    CHECK (
      (reconciliation_status = 'unreconciled' AND reconciled_by IS NULL AND reconciled_at IS NULL) OR
      (reconciliation_status = 'reconciled' AND reconciled_by IS NOT NULL AND
       reconciled_at IS NOT NULL AND evidence_ref IS NOT NULL AND
       length(trim(evidence_ref)) > 0)
    ),
  CONSTRAINT key_finance_movement_evidence_ref_check
    CHECK (evidence_ref IS NULL OR length(trim(evidence_ref)) BETWEEN 1 AND 300),
  CONSTRAINT key_finance_movement_reconciliation_request_check
    CHECK (reconciliation_request_id IS NULL OR
      length(trim(reconciliation_request_id)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_movement_idempotency_key_check
    CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  CONSTRAINT key_finance_movement_not_self_reversal_check
    CHECK (reversal_of_id IS NULL OR reversal_of_id <> id),
  CONSTRAINT key_finance_movement_created_by_idempotency_uq
    UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_finance_movements_date_idx
  ON key_finance_movements(movement_date DESC, id DESC);
CREATE INDEX IF NOT EXISTS key_finance_movements_deal_date_idx
  ON key_finance_movements(deal_id, movement_date DESC)
  WHERE deal_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_finance_movements_expense_date_idx
  ON key_finance_movements(expense_id, movement_date DESC)
  WHERE expense_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_finance_movements_agent_compensation_idx
  ON key_finance_movements(agent_id, compensation_month, movement_date DESC)
  WHERE movement_type = 'agent_payout';
CREATE INDEX IF NOT EXISTS key_finance_movements_reconciliation_queue_idx
  ON key_finance_movements(movement_date, id)
  WHERE reconciliation_status = 'unreconciled';

COMMENT ON TABLE key_finance_commission_bases IS
  'One operational commission basis per canonical CRM deal. Not a cash receipt or statutory accounting entry.';
COMMENT ON TABLE key_finance_expenses IS
  'Operational expense/obligation register. Actual partial payments are separate key_finance_movements rows.';
COMMENT ON TABLE key_finance_movements IS
  'One actual cash movement per row. Amount/direction are immutable; reconciliation is a one-way audited metadata transition.';
COMMENT ON COLUMN key_finance_movements.amount IS
  'Positive NUMERIC amount. Direction is stored separately; never encode outflows as negative amounts.';
COMMENT ON COLUMN key_finance_movements.transfer_group_id IS
  'Shared opaque ID for the paired inflow/outflow rows of one internal transfer; not a company-level income or expense.';
COMMENT ON COLUMN key_finance_movements.reversal_of_id IS
  'Optional original movement reference for a linked reversal. Multiple partial reversals are allowed up to the original amount.';

CREATE OR REPLACE FUNCTION key_finance_reject_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'finance records cannot be deleted; use an approved correction or reversal command'
    USING ERRCODE = '55000';
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by IS DISTINCT FROM NEW.updated_by OR
       NEW.last_request_id IS DISTINCT FROM NEW.idempotency_key OR NEW.version <> 1 THEN
      RAISE EXCEPTION 'new commission basis must be attributed to its creator and initial request';
    END IF;
    NEW.updated_at := NEW.created_at;
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.deal_id IS DISTINCT FROM OLD.deal_id OR
     NEW.created_by IS DISTINCT FROM OLD.created_by OR
     NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
     NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'commission basis identity is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.version <> OLD.version + 1 OR NEW.updated_by IS NULL OR
     length(trim(NEW.last_change_reason)) = 0 OR
     length(trim(NEW.last_request_id)) = 0 OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'commission basis update requires next version, actor, request id and reason'
      USING ERRCODE = '23514';
  END IF;
  IF OLD.expected_commission_confirmed AND NOT NEW.expected_commission_confirmed THEN
    RAISE EXCEPTION 'confirmed commission basis cannot be silently unconfirmed'
      USING ERRCODE = '55000';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_commission_basis_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.updated_by,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'finance.commission_basis.recorded'
      ELSE 'finance.commission_basis.updated' END,
    'finance_commission_basis',
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object(
      'dealId', OLD.deal_id, 'dealType', OLD.deal_type, 'currency', OLD.currency,
      'expectedCommission', OLD.expected_commission,
      'expectedCommissionConfirmed', OLD.expected_commission_confirmed,
      'evidenceRefs', OLD.evidence_refs, 'version', OLD.version
    ) END,
    jsonb_build_object(
      'dealId', NEW.deal_id, 'dealType', NEW.deal_type, 'currency', NEW.currency,
      'expectedCommission', NEW.expected_commission,
      'expectedCommissionConfirmed', NEW.expected_commission_confirmed,
      'evidenceRefs', NEW.evidence_refs, 'version', NEW.version
    ),
    NEW.last_request_id,
    NEW.updated_at
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_expense_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.created_by IS DISTINCT FROM NEW.updated_by OR
       NEW.last_request_id IS DISTINCT FROM NEW.idempotency_key OR NEW.version <> 1 THEN
      RAISE EXCEPTION 'new expense must be attributed to its creator and initial request';
    END IF;
    NEW.updated_at := NEW.created_at;
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.created_by IS DISTINCT FROM OLD.created_by OR
     NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
     NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'expense identity is immutable'
      USING ERRCODE = '55000';
  END IF;
  IF NEW.version <> OLD.version + 1 OR NEW.updated_by IS NULL OR
     length(trim(NEW.last_change_reason)) = 0 OR
     length(trim(NEW.last_request_id)) = 0 OR
     NEW.last_request_id IS NOT DISTINCT FROM OLD.last_request_id THEN
    RAISE EXCEPTION 'expense update requires next version, actor, request id and reason'
      USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_expense_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.updated_by,
    CASE WHEN TG_OP = 'INSERT'
      THEN 'finance.expense.recorded'
      ELSE 'finance.expense.updated' END,
    'finance_expense',
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object(
      'status', OLD.status, 'amount', OLD.amount, 'currency', OLD.currency,
      'category', OLD.category, 'dealId', OLD.deal_id, 'costType', OLD.cost_type,
      'costClass', OLD.cost_class, 'version', OLD.version
    ) END,
    jsonb_build_object(
      'status', NEW.status, 'amount', NEW.amount, 'currency', NEW.currency,
      'category', NEW.category, 'dealId', NEW.deal_id, 'costType', NEW.cost_type,
      'costClass', NEW.cost_class, 'version', NEW.version
    ),
    NEW.last_request_id,
    NEW.updated_at
  );
  RETURN NEW;
END;
$$;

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

CREATE OR REPLACE FUNCTION key_finance_movement_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.reconciliation_status <> 'unreconciled' OR
     NEW.reconciliation_status <> 'reconciled' THEN
    RAISE EXCEPTION 'movement is immutable except for one-way reconciliation'
      USING ERRCODE = '55000';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.movement_date IS DISTINCT FROM OLD.movement_date OR
     NEW.movement_type IS DISTINCT FROM OLD.movement_type OR
     NEW.direction IS DISTINCT FROM OLD.direction OR
     NEW.amount IS DISTINCT FROM OLD.amount OR
     NEW.currency IS DISTINCT FROM OLD.currency OR
     NEW.deal_id IS DISTINCT FROM OLD.deal_id OR
     NEW.expense_id IS DISTINCT FROM OLD.expense_id OR
     NEW.agent_id IS DISTINCT FROM OLD.agent_id OR
     NEW.compensation_month IS DISTINCT FROM OLD.compensation_month OR
     NEW.transfer_group_id IS DISTINCT FROM OLD.transfer_group_id OR
     NEW.reversal_of_id IS DISTINCT FROM OLD.reversal_of_id OR
     NEW.counterparty_ref IS DISTINCT FROM OLD.counterparty_ref OR
     NEW.purpose IS DISTINCT FROM OLD.purpose OR
     NEW.account_ref IS DISTINCT FROM OLD.account_ref OR
     NEW.created_by IS DISTINCT FROM OLD.created_by OR
     NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key OR
     NEW.created_at IS DISTINCT FROM OLD.created_at OR
     NEW.version <> OLD.version + 1 OR
     NEW.reconciliation_request_id IS NULL OR length(trim(NEW.reconciliation_request_id)) = 0 OR
     NEW.reconciliation_request_id IS NOT DISTINCT FROM OLD.reconciliation_request_id OR
     NEW.reconciled_by IS NULL OR NEW.reconciled_at IS NULL OR
     NEW.evidence_ref IS NULL OR length(trim(NEW.evidence_ref)) = 0 OR
     (OLD.evidence_ref IS NOT NULL AND NEW.evidence_ref IS DISTINCT FROM OLD.evidence_ref) THEN
    RAISE EXCEPTION 'movement reconciliation may only set evidence and reconciliation metadata with next version'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_movement_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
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
      'reconciliationStatus', NEW.reconciliation_status, 'evidenceRef', NEW.evidence_ref,
      'version', NEW.version
    ),
    CASE WHEN TG_OP = 'INSERT' THEN NEW.idempotency_key ELSE NEW.reconciliation_request_id END,
    COALESCE(NEW.reconciled_at, NEW.created_at)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_finance_commission_basis_before_update_trigger ON key_finance_commission_bases;
CREATE TRIGGER key_finance_commission_basis_before_update_trigger
  BEFORE INSERT OR UPDATE ON key_finance_commission_bases
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_before_update();
DROP TRIGGER IF EXISTS key_finance_commission_basis_audit_trigger ON key_finance_commission_bases;
CREATE TRIGGER key_finance_commission_basis_audit_trigger
  AFTER INSERT OR UPDATE ON key_finance_commission_bases
  FOR EACH ROW EXECUTE FUNCTION key_finance_commission_basis_audit();
DROP TRIGGER IF EXISTS key_finance_commission_basis_no_delete_trigger ON key_finance_commission_bases;
CREATE TRIGGER key_finance_commission_basis_no_delete_trigger
  BEFORE DELETE ON key_finance_commission_bases
  FOR EACH ROW EXECUTE FUNCTION key_finance_reject_delete();
DROP TRIGGER IF EXISTS key_finance_commission_basis_no_truncate_trigger ON key_finance_commission_bases;
CREATE TRIGGER key_finance_commission_basis_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_commission_bases
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_reject_delete();

DROP TRIGGER IF EXISTS key_finance_expense_before_update_trigger ON key_finance_expenses;
CREATE TRIGGER key_finance_expense_before_update_trigger
  BEFORE INSERT OR UPDATE ON key_finance_expenses
  FOR EACH ROW EXECUTE FUNCTION key_finance_expense_before_update();
DROP TRIGGER IF EXISTS key_finance_expense_audit_trigger ON key_finance_expenses;
CREATE TRIGGER key_finance_expense_audit_trigger
  AFTER INSERT OR UPDATE ON key_finance_expenses
  FOR EACH ROW EXECUTE FUNCTION key_finance_expense_audit();
DROP TRIGGER IF EXISTS key_finance_expense_no_delete_trigger ON key_finance_expenses;
CREATE TRIGGER key_finance_expense_no_delete_trigger
  BEFORE DELETE ON key_finance_expenses
  FOR EACH ROW EXECUTE FUNCTION key_finance_reject_delete();
DROP TRIGGER IF EXISTS key_finance_expense_no_truncate_trigger ON key_finance_expenses;
CREATE TRIGGER key_finance_expense_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_expenses
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_reject_delete();

DROP TRIGGER IF EXISTS key_finance_movement_validate_reversal_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_movement_validate_reversal_trigger
  BEFORE INSERT ON key_finance_movements
  FOR EACH ROW EXECUTE FUNCTION key_finance_movement_validate_reversal();
DROP TRIGGER IF EXISTS key_finance_movement_before_update_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_movement_before_update_trigger
  BEFORE UPDATE ON key_finance_movements
  FOR EACH ROW EXECUTE FUNCTION key_finance_movement_before_update();
DROP TRIGGER IF EXISTS key_finance_movement_audit_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_movement_audit_trigger
  AFTER INSERT OR UPDATE ON key_finance_movements
  FOR EACH ROW EXECUTE FUNCTION key_finance_movement_audit();
DROP TRIGGER IF EXISTS key_finance_movement_no_delete_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_movement_no_delete_trigger
  BEFORE DELETE ON key_finance_movements
  FOR EACH ROW EXECUTE FUNCTION key_finance_reject_delete();
DROP TRIGGER IF EXISTS key_finance_movement_no_truncate_trigger ON key_finance_movements;
CREATE TRIGGER key_finance_movement_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_movements
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_reject_delete();

COMMIT;
