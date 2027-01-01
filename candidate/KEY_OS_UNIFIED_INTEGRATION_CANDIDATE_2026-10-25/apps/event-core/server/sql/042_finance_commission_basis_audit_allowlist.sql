-- Preserve only minimal, structured commission-basis confirmation evidence in immutable audit state.
-- Raw URLs, descriptions and arbitrary free text are deliberately excluded.
BEGIN;

CREATE OR REPLACE FUNCTION key_os_audit_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(
    pg_catalog.jsonb_object_agg(
      e.key,
      CASE
        WHEN e.key IN ('price','expectedCommission') AND pg_catalog.jsonb_typeof(e.value)='string'
          THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric)
        ELSE e.value
      END
    ),
    '{}'::jsonb
  )
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'status','responsibleUserId','assignedTo','leadId','dealId','propertyId',
    'contactId','taskId','interactionId','responsibleAgentId','bookingAgentId','eventId','attachmentId','evidenceAttachmentId',
    'attendeeIds','propertyIds','channel','direction','priority','eventPurpose','attendanceResult','reaction','requestType',
    'dueAt','startsAt','endsAt','signedAt','noteChanged','note_changed','correctionReasonProvided','reasonProvided','isRequired','alreadyLinked','enabled',
    'previousAssigneeId','newAssigneeId','provisionedBy','agentId','payloadHash',
    'changedFields','version','lifecycleVersion','assignmentVersion','role',
    'active','mustChangePassword','actorType','purpose','state','commandType',
    'reasonCode','fromStatus','toStatus','price','currency','external_availability',
    'externalAvailability','source_kind','sourceKind','availability_checked_at',
    'availabilityCheckedAt','price_checked_at','priceCheckedAt',
    'expectedCommission','expectedCommissionConfirmed','evidenceRefs','partnerTermsVersionRef'
  ])
  AND CASE
    WHEN e.key IN ('responsibleUserId','assignedTo','leadId','dealId','propertyId',
                   'previousAssigneeId','newAssigneeId','provisionedBy','agentId')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND e.value #>> '{}' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    WHEN e.key='payloadHash'
      THEN pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^[0-9a-f]{64}$'
    WHEN e.key='changedFields'
      THEN pg_catalog.jsonb_typeof(e.value)='array'
       AND e.value <@ '["source","channel","property","interest_type","interest","next_action"]'::jsonb
    WHEN e.key IN ('version','lifecycleVersion','assignmentVersion')
      THEN pg_catalog.jsonb_typeof(e.value)='number'
    WHEN e.key='role' THEN e.value #>> '{}' IN ('agent','manager','admin')
    WHEN e.key IN ('active','mustChangePassword','expectedCommissionConfirmed')
      THEN pg_catalog.jsonb_typeof(e.value)='boolean'
    WHEN e.key='actorType' THEN e.value #>> '{}' IN ('employee','system','system.bootstrap')
    WHEN e.key IN ('purpose','state','commandType','reasonCode','status','fromStatus','toStatus')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}') BETWEEN 1 AND 80
       AND e.value #>> '{}' ~ '^[A-Za-z0-9_.:-]{1,80}$'
    WHEN e.key IN ('price','expectedCommission')
      THEN pg_catalog.jsonb_typeof(e.value)='number'
        OR (pg_catalog.jsonb_typeof(e.value)='string'
          AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})([.][0-9]{1,6})?$')
    WHEN e.key='currency'
      THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key IN ('external_availability','externalAvailability')
      THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key IN ('source_kind','sourceKind')
      THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','availabilityCheckedAt','price_checked_at','priceCheckedAt')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key IN ('contactId','taskId','interactionId','responsibleAgentId','bookingAgentId','eventId','attachmentId','evidenceAttachmentId')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND e.value #>> '{}' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    WHEN e.key IN ('attendeeIds','propertyIds')
      THEN pg_catalog.jsonb_typeof(e.value)='array'
       AND NOT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(e.value) AS item(value)
         WHERE pg_catalog.jsonb_typeof(item.value) IS DISTINCT FROM 'string'
            OR item.value #>> '{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
    WHEN e.key IN ('channel','direction','priority','eventPurpose','attendanceResult','reaction','requestType')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND e.value #>> '{}' ~ '^[A-Za-z0-9_.:-]{1,80}$'
    WHEN e.key IN ('noteChanged','note_changed','correctionReasonProvided','reasonProvided','isRequired','alreadyLinked','enabled')
      THEN pg_catalog.jsonb_typeof(e.value)='boolean'
    WHEN e.key IN ('dueAt','startsAt','endsAt','signedAt')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='partnerTermsVersionRef'
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}') BETWEEN 1 AND 80
       AND e.value #>> '{}' ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'
    WHEN e.key='evidenceRefs'
      THEN pg_catalog.jsonb_typeof(e.value)='array'
       AND pg_catalog.jsonb_array_length(e.value)<=10
       AND NOT EXISTS (
         SELECT 1
         FROM pg_catalog.jsonb_array_elements(e.value) AS item(value)
         WHERE pg_catalog.jsonb_typeof(item.value) IS DISTINCT FROM 'string'
            OR length(item.value #>> '{}') NOT BETWEEN 1 AND 80
            OR item.value #>> '{}' !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'
       )
    ELSE false
  END
$$;

COMMENT ON FUNCTION key_os_audit_state_allowlist(jsonb) IS
  'Minimizes immutable audit state to approved identifiers, workflow codes and safe commission basis confirmation fields.';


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
      'evidenceRefs', OLD.evidence_refs,
      'partnerTermsVersionRef', OLD.partner_terms_version_ref,
      'version', OLD.version
    ) END,
    jsonb_build_object(
      'dealId', NEW.deal_id, 'dealType', NEW.deal_type, 'currency', NEW.currency,
      'expectedCommission', NEW.expected_commission,
      'expectedCommissionConfirmed', NEW.expected_commission_confirmed,
      'evidenceRefs', NEW.evidence_refs,
      'partnerTermsVersionRef', NEW.partner_terms_version_ref,
      'version', NEW.version
    ),
    NEW.last_request_id,
    NEW.updated_at
  );
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION key_finance_commission_basis_audit() IS
  'Appends minimal, structured commission-basis state including documentary and terms-version references.';

COMMIT;
