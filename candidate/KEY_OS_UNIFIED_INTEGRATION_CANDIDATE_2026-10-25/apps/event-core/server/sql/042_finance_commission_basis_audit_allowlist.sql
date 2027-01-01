-- Preserve only minimal, structured commission-basis confirmation evidence in immutable audit state.
-- Raw URLs, descriptions and arbitrary free text are deliberately excluded.
BEGIN;

DO $commission_basis_audit_allowlist$
DECLARE
  target_schema text := current_schema();
BEGIN
  IF pg_catalog.to_regprocedure(
       pg_catalog.format('%I.key_os_audit_state_allowlist_base_041(jsonb)', target_schema)
     ) IS NULL THEN
    EXECUTE pg_catalog.format(
      'ALTER FUNCTION %I.key_os_audit_state_allowlist(jsonb) RENAME TO key_os_audit_state_allowlist_base_041',
      target_schema
    );
  END IF;

  EXECUTE pg_catalog.format($ddl$
    CREATE OR REPLACE FUNCTION %I.key_os_audit_state_allowlist(p_state jsonb)
    RETURNS jsonb
    LANGUAGE sql
    IMMUTABLE
    PARALLEL SAFE
    SET search_path = pg_catalog, pg_temp
    AS $function$
      SELECT %I.key_os_audit_state_allowlist_base_041(p_state)
        || COALESCE((
          SELECT pg_catalog.jsonb_object_agg(e.key, e.value)
          FROM pg_catalog.jsonb_each(COALESCE(p_state, '{}'::jsonb)) AS e(key, value)
          WHERE e.key = ANY(ARRAY[
            'expectedCommission',
            'expectedCommissionConfirmed',
            'evidenceRefs',
            'partnerTermsVersionRef'
          ])
          AND CASE
            WHEN e.key = 'expectedCommission' THEN
              pg_catalog.jsonb_typeof(e.value) = 'number'
              AND (e.value #>> '{}') ~ '^(0|[1-9][0-9]{0,15})([.][0-9]{1,6})?$'
            WHEN e.key = 'expectedCommissionConfirmed' THEN
              pg_catalog.jsonb_typeof(e.value) = 'boolean'
            WHEN e.key = 'partnerTermsVersionRef' THEN
              pg_catalog.jsonb_typeof(e.value) = 'string'
              AND pg_catalog.length(e.value #>> '{}') BETWEEN 1 AND 80
              AND e.value #>> '{}' ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'
            WHEN e.key = 'evidenceRefs' THEN
              pg_catalog.jsonb_typeof(e.value) = 'array'
              AND pg_catalog.jsonb_array_length(e.value) <= 10
              AND NOT EXISTS (
                SELECT 1
                FROM pg_catalog.jsonb_array_elements(e.value) AS item(value)
                WHERE pg_catalog.jsonb_typeof(item.value) IS DISTINCT FROM 'string'
                   OR pg_catalog.length(item.value #>> '{}') NOT BETWEEN 1 AND 80
                   OR item.value #>> '{}' !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'
              )
            ELSE false
          END
        ), '{}'::jsonb)
    $function$
  $ddl$, target_schema, target_schema);

  EXECUTE pg_catalog.format(
    'COMMENT ON FUNCTION %I.key_os_audit_state_allowlist(jsonb) IS %L',
    target_schema,
    'Minimizes immutable audit state to approved identifiers, workflow codes and safe commission basis confirmation fields.'
  );
END;
$commission_basis_audit_allowlist$;

COMMIT;
