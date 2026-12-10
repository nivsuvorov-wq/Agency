-- KEY OS workflow conditions v1.
-- Conditions are an allowlisted JSON object evaluated against the current lead projection.
BEGIN;
ALTER TABLE key_crm_workflows
  ADD COLUMN IF NOT EXISTS conditions jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE key_crm_workflows
  DROP CONSTRAINT IF EXISTS key_crm_workflows_conditions_object;
ALTER TABLE key_crm_workflows
  ADD CONSTRAINT key_crm_workflows_conditions_object
  CHECK (jsonb_typeof(conditions) = 'object');
COMMIT;
