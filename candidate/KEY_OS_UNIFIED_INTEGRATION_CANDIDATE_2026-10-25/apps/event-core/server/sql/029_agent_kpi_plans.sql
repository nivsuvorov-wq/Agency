-- Immutable monthly agent KPI plans. Revisions create a new version; prior versions remain auditable.
BEGIN;
CREATE TABLE IF NOT EXISTS key_agent_kpi_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  period_month date NOT NULL CHECK (EXTRACT(DAY FROM period_month)=1),
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','superseded')),
  created_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL CHECK (length(trim(idempotency_key)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(agent_id,period_month,version),
  UNIQUE(created_by,idempotency_key)
);
CREATE INDEX IF NOT EXISTS key_agent_kpi_plans_period_idx
  ON key_agent_kpi_plans(period_month,agent_id,version DESC);
CREATE TABLE IF NOT EXISTS key_agent_kpi_plan_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES key_agent_kpi_plans(id) ON DELETE RESTRICT,
  metric_key text NOT NULL CHECK (metric_key IN (
    'leads_received','first_responses','average_first_response_hours',
    'meetings_logged','bookings','completed_deals','completed_tasks'
  )),
  target_value numeric(18,2) NOT NULL CHECK (target_value >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(plan_id,metric_key)
);
CREATE OR REPLACE FUNCTION key_agent_kpi_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'agent KPI plans are immutable; create a new version'
    USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_agent_kpi_plans_no_mutation ON key_agent_kpi_plans;
CREATE TRIGGER key_agent_kpi_plans_no_mutation
  BEFORE UPDATE OR DELETE ON key_agent_kpi_plans
  FOR EACH ROW EXECUTE FUNCTION key_agent_kpi_reject_mutation();
DROP TRIGGER IF EXISTS key_agent_kpi_targets_no_mutation ON key_agent_kpi_plan_targets;
CREATE TRIGGER key_agent_kpi_targets_no_mutation
  BEFORE UPDATE OR DELETE ON key_agent_kpi_plan_targets
  FOR EACH ROW EXECUTE FUNCTION key_agent_kpi_reject_mutation();
DROP TRIGGER IF EXISTS key_agent_kpi_plans_no_truncate ON key_agent_kpi_plans;
CREATE TRIGGER key_agent_kpi_plans_no_truncate
  BEFORE TRUNCATE ON key_agent_kpi_plans
  FOR EACH STATEMENT EXECUTE FUNCTION key_agent_kpi_reject_mutation();
DROP TRIGGER IF EXISTS key_agent_kpi_targets_no_truncate ON key_agent_kpi_plan_targets;
CREATE TRIGGER key_agent_kpi_targets_no_truncate
  BEFORE TRUNCATE ON key_agent_kpi_plan_targets
  FOR EACH STATEMENT EXECUTE FUNCTION key_agent_kpi_reject_mutation();
COMMIT;
