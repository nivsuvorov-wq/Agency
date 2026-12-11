-- Additive Buyer Matching v2 metadata.
-- Legacy property_type='apartment' values are not proof of explicit buyer intent.
BEGIN;

ALTER TABLE key_buyer_requirements
  ADD COLUMN IF NOT EXISTS property_type_explicit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS criterion_importance jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'key_buyer_requirements_criterion_importance_object_chk'
      AND conrelid = 'key_buyer_requirements'::regclass
  ) THEN
    ALTER TABLE key_buyer_requirements
      ADD CONSTRAINT key_buyer_requirements_criterion_importance_object_chk
      CHECK (jsonb_typeof(criterion_importance) = 'object');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'key_buyer_requirements_criterion_importance_values_chk'
      AND conrelid = 'key_buyer_requirements'::regclass
  ) THEN
    ALTER TABLE key_buyer_requirements
      ADD CONSTRAINT key_buyer_requirements_criterion_importance_values_chk
      CHECK (
        NOT EXISTS (
          SELECT 1 FROM jsonb_each_text(criterion_importance) AS entry(key, value)
          WHERE entry.value IS NULL
             OR entry.value NOT IN ('required', 'preferred', 'informational')
        )
      );
  END IF;
END $;

COMMENT ON COLUMN key_buyer_requirements.property_type_explicit IS
  'True only when the buyer/agent explicitly confirmed property_type; legacy defaults are false.';
COMMENT ON COLUMN key_buyer_requirements.criterion_importance IS
  'Explicit per-criterion importance map: required, preferred or informational. Empty means safe defaults.';

COMMIT;
