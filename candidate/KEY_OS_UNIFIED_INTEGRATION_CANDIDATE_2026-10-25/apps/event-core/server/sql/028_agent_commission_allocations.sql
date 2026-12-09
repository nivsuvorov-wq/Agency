BEGIN;

CREATE TABLE IF NOT EXISTS key_finance_agent_commission_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL UNIQUE REFERENCES key_deals(id) ON DELETE RESTRICT,
  agent_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  rate_percent numeric(7,4) NOT NULL CHECK (rate_percent > 0 AND rate_percent <= 100),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_finance_agent_commission_allocation_creator_idempotency_uq
    UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS key_finance_agent_commission_allocations_agent_idx
  ON key_finance_agent_commission_allocations(agent_id, created_at DESC);

CREATE OR REPLACE FUNCTION key_finance_agent_allocation_before_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  deal_agent uuid;
  deal_currency text;
  commission_confirmed boolean;
BEGIN
  SELECT d.booking_agent_id, b.currency, b.expected_commission_confirmed
    INTO deal_agent, deal_currency, commission_confirmed
  FROM key_deals d
  JOIN key_finance_commission_bases b ON b.deal_id=d.id
  WHERE d.id=NEW.deal_id
  FOR UPDATE OF d;
  IF NOT FOUND OR commission_confirmed IS DISTINCT FROM true OR
     deal_agent IS DISTINCT FROM NEW.agent_id OR deal_currency IS DISTINCT FROM NEW.currency THEN
    RAISE EXCEPTION 'agent commission allocation must match deal booking agent and commission currency'
      USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM key_users u WHERE u.id=NEW.agent_id AND u.active=true AND u.role='agent') THEN
    RAISE EXCEPTION 'agent commission allocation requires an active agent'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION key_finance_agent_allocation_audit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at)
  VALUES (
    NEW.created_by,
    'finance.agent_commission_allocation.recorded',
    'finance_agent_commission_allocation',
    NEW.id,
    '{}'::jsonb,
    jsonb_build_object(
      'dealId', NEW.deal_id,
      'agentId', NEW.agent_id,
      'currency', NEW.currency,
      'ratePercent', NEW.rate_percent
    ),
    NEW.idempotency_key,
    NEW.created_at
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS key_finance_agent_allocation_before_insert_trigger ON key_finance_agent_commission_allocations;
CREATE TRIGGER key_finance_agent_allocation_before_insert_trigger
  BEFORE INSERT ON key_finance_agent_commission_allocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_agent_allocation_before_insert();

DROP TRIGGER IF EXISTS key_finance_agent_allocation_audit_trigger ON key_finance_agent_commission_allocations;
CREATE TRIGGER key_finance_agent_allocation_audit_trigger
  AFTER INSERT ON key_finance_agent_commission_allocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_agent_allocation_audit();

DROP TRIGGER IF EXISTS key_finance_agent_allocation_no_mutation_trigger ON key_finance_agent_commission_allocations;
CREATE TRIGGER key_finance_agent_allocation_no_mutation_trigger
  BEFORE UPDATE OR DELETE ON key_finance_agent_commission_allocations
  FOR EACH ROW EXECUTE FUNCTION key_finance_reject_delete();

DROP TRIGGER IF EXISTS key_finance_agent_allocation_no_truncate_trigger ON key_finance_agent_commission_allocations;
CREATE TRIGGER key_finance_agent_allocation_no_truncate_trigger
  BEFORE TRUNCATE ON key_finance_agent_commission_allocations
  FOR EACH STATEMENT EXECUTE FUNCTION key_finance_reject_delete();

COMMENT ON TABLE key_finance_agent_commission_allocations IS
  'Immutable per-deal agent commission share. Earned amount is calculated only from reconciled net commission cash receipts.';

COMMIT;
