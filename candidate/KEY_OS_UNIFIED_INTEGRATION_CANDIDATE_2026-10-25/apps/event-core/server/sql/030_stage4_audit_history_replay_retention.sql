-- Stage 4: minimize immutable audit/history payloads and bound catalogue replay retention.
-- Audit metadata remains append-only. Only allowlisted workflow/business state survives in JSON.
-- Property history retains price, availability, source and verification timestamps only.
-- Catalogue replay payloads expire after 24 hours; their technical tombstones remain 90 days more.
-- Migration-time backfill is the approved one-time minimization procedure for pre-existing rows.

CREATE OR REPLACE FUNCTION public.key_os_audit_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'status', CASE WHEN pg_catalog.jsonb_typeof(p_state->'status')='string'
      AND length(p_state->>'status')<=40 AND p_state->>'status' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'status' END,
    'source', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source')='string'
      AND length(p_state->>'source')<=80 AND position(chr(10) in p_state->>'source')=0
      AND position(chr(13) in p_state->>'source')=0 THEN p_state->'source' END,
    'channel', CASE WHEN pg_catalog.jsonb_typeof(p_state->'channel')='string'
      AND length(p_state->>'channel')<=40 AND p_state->>'channel' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'channel' END,
    'responsibleUserId', CASE WHEN p_state->>'responsibleUserId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'responsibleUserId' END,
    'assignedTo', CASE WHEN p_state->>'assignedTo' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'assignedTo' END,
    'leadId', CASE WHEN p_state->>'leadId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'leadId' END,
    'dealId', CASE WHEN p_state->>'dealId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'dealId' END,
    'propertyId', CASE WHEN p_state->>'propertyId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'propertyId' END,
    'previousAssigneeId', CASE WHEN p_state->>'previousAssigneeId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'previousAssigneeId' END,
    'newAssigneeId', CASE WHEN p_state->>'newAssigneeId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN p_state->'newAssigneeId' END,
    'provisionedBy', CASE WHEN p_state->>'provisionedBy' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
    'payloadHash', CASE WHEN p_state->>'payloadHash' ~ '^[0-9a-f]{64}$' THEN p_state->'payloadHash' END,
    'changedFields', CASE WHEN pg_catalog.jsonb_typeof(p_state->'changedFields')='array'
      AND p_state->'changedFields' <@ '["source","channel","property","interest_type","interest","next_action"]'::jsonb
      THEN p_state->'changedFields' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END,
    'lifecycleVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'lifecycleVersion')='number' OR p_state->>'lifecycleVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'lifecycleVersion')::numeric) END,
    'assignmentVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'assignmentVersion')='number' OR p_state->>'assignmentVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'assignmentVersion')::numeric) END,
    'role', CASE WHEN p_state->>'role' IN ('agent','manager','admin') THEN p_state->'role' END,
    'active', CASE WHEN pg_catalog.jsonb_typeof(p_state->'active')='boolean' THEN p_state->'active' END,
    'mustChangePassword', CASE WHEN pg_catalog.jsonb_typeof(p_state->'mustChangePassword')='boolean' THEN p_state->'mustChangePassword' END,
    'actorType', CASE WHEN p_state->>'actorType' IN ('employee','system','system.bootstrap') THEN p_state->'actorType' END,
    'purpose', CASE WHEN p_state->>'purpose' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'purpose' END,
    'state', CASE WHEN p_state->>'state' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'state' END,
    'commandType', CASE WHEN p_state->>'commandType' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'commandType' END,
    'reasonCode', CASE WHEN p_state->>'reasonCode' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'reasonCode' END,
    'fromStatus', CASE WHEN p_state->>'fromStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'fromStatus' END,
    'toStatus', CASE WHEN p_state->>'toStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'toStatus' END,
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'externalAvailability', CASE WHEN p_state->>'externalAvailability' IN ('available','unavailable','unknown') THEN p_state->'externalAvailability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'sourceKind', CASE WHEN p_state->>'sourceKind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'sourceKind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'sourceLabel', CASE WHEN pg_catalog.jsonb_typeof(p_state->'sourceLabel')='string'
      AND length(p_state->>'sourceLabel')<=160 AND position(chr(10) in p_state->>'sourceLabel')=0 THEN p_state->'sourceLabel' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'availabilityCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availabilityCheckedAt')='string'
      AND length(p_state->>'availabilityCheckedAt')<=40 THEN p_state->'availabilityCheckedAt' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'priceCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'priceCheckedAt')='string'
      AND length(p_state->>'priceCheckedAt')<=40 THEN p_state->'priceCheckedAt' END
  ))
$$;

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END
  ))
$$;

-- Approved one-time minimization of existing audit/history JSON. Preserve ledger metadata and event identity.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state = public.key_os_audit_state_allowlist(before_state),
    after_state = public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state = public.key_os_property_history_state_allowlist(before_state),
    after_state = public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_audit_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_audit_events_minimize_payload_trigger ON public.key_audit_events;
CREATE TRIGGER key_audit_events_minimize_payload_trigger
  BEFORE INSERT ON public.key_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.key_audit_events_minimize_payload();

CREATE OR REPLACE FUNCTION public.key_property_history_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- The application receives only the minimized audit projection, never the base JSON columns.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier = true)
AS
SELECT id, actor_id, actor_type, event_type, entity_type, entity_id,
       before_state, after_state,
       CASE WHEN pg_catalog.jsonb_typeof(after_state->'changedFields')='array' THEN (
         SELECT pg_catalog.string_agg(
           CASE field.value
             WHEN 'source' THEN 'источник'
             WHEN 'channel' THEN 'канал'
             WHEN 'property' THEN 'объект'
             WHEN 'interest_type' THEN 'тип интереса'
             WHEN 'interest' THEN 'потребность клиента'
             WHEN 'next_action' THEN 'следующее действие'
             ELSE NULL
           END, ', ' ORDER BY field.ordinality
         )
         FROM pg_catalog.jsonb_array_elements_text(after_state->'changedFields')
           WITH ORDINALITY AS field(value, ordinality)
       ) ELSE NULL END AS changed_fields_label,
       request_id, occurred_at
FROM public.key_audit_events;

-- Replace the catalogue command guard with a lifecycle that permits only:
-- pending -> completed, expired snapshot redaction by the table owner, and tombstone deletion by the table owner.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.key_catalog_commands'::regclass
      AND contype = 'c'
      AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at = completed_at + interval '24 hours',
    tombstone_expires_at = completed_at + interval '91 days'
WHERE completed_at IS NOT NULL
  AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot = NULL
WHERE completed_at IS NOT NULL
  AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at <= clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL
  AND tombstone_expires_at <= clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at > response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE table_owner text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(c.relowner) INTO table_owner
  FROM pg_catalog.pg_class c WHERE c.oid = TG_RELID;

  IF TG_OP = 'DELETE' THEN
    IF current_user = table_owner
       AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at <= clock_timestamp() THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.completed_at IS NULL
       AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL
       AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL
       AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at > NEW.completed_at
       AND NEW.tombstone_expires_at > NEW.response_snapshot_expires_at THEN
      RETURN NEW;
    END IF;

    IF current_user = table_owner
       AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at <= clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid, p_request_id text, p_command_type text, p_payload_hash character(64)
)
RETURNS TABLE(outcome text, response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands
  SET response_snapshot = NULL
  WHERE response_snapshot IS NOT NULL
    AND response_snapshot_expires_at <= clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL
    AND tombstone_expires_at <= clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  IF inserted_count = 1 THEN
    RETURN QUERY SELECT 'started'::text, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row
  FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at <= clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::jsonb;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'replay'::text, command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid, p_request_id text, p_entity_id uuid, p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz := clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,
      response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time + interval '24 hours',
      tombstone_expires_at=completed_time + interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
 THEN p_state->'provisionedBy' END,
    'agentId', CASE WHEN p_state->>'agentId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
    'payloadHash', CASE WHEN p_state->>'payloadHash' ~ '^[0-9a-f]{64}$' THEN p_state->'payloadHash' END,
    'changedFields', CASE WHEN pg_catalog.jsonb_typeof(p_state->'changedFields')='array'
      AND p_state->'changedFields' <@ '["source","channel","property","interest_type","interest","next_action"]'::jsonb
      THEN p_state->'changedFields' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END,
    'lifecycleVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'lifecycleVersion')='number' OR p_state->>'lifecycleVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'lifecycleVersion')::numeric) END,
    'assignmentVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'assignmentVersion')='number' OR p_state->>'assignmentVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'assignmentVersion')::numeric) END,
    'role', CASE WHEN p_state->>'role' IN ('agent','manager','admin') THEN p_state->'role' END,
    'active', CASE WHEN pg_catalog.jsonb_typeof(p_state->'active')='boolean' THEN p_state->'active' END,
    'mustChangePassword', CASE WHEN pg_catalog.jsonb_typeof(p_state->'mustChangePassword')='boolean' THEN p_state->'mustChangePassword' END,
    'actorType', CASE WHEN p_state->>'actorType' IN ('employee','system','system.bootstrap') THEN p_state->'actorType' END,
    'purpose', CASE WHEN p_state->>'purpose' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'purpose' END,
    'state', CASE WHEN p_state->>'state' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'state' END,
    'commandType', CASE WHEN p_state->>'commandType' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'commandType' END,
    'reasonCode', CASE WHEN p_state->>'reasonCode' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'reasonCode' END,
    'fromStatus', CASE WHEN p_state->>'fromStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'fromStatus' END,
    'toStatus', CASE WHEN p_state->>'toStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'toStatus' END,
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'externalAvailability', CASE WHEN p_state->>'externalAvailability' IN ('available','unavailable','unknown') THEN p_state->'externalAvailability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'sourceKind', CASE WHEN p_state->>'sourceKind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'sourceKind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'sourceLabel', CASE WHEN pg_catalog.jsonb_typeof(p_state->'sourceLabel')='string'
      AND length(p_state->>'sourceLabel')<=160 AND position(chr(10) in p_state->>'sourceLabel')=0 THEN p_state->'sourceLabel' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'availabilityCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availabilityCheckedAt')='string'
      AND length(p_state->>'availabilityCheckedAt')<=40 THEN p_state->'availabilityCheckedAt' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'priceCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'priceCheckedAt')='string'
      AND length(p_state->>'priceCheckedAt')<=40 THEN p_state->'priceCheckedAt' END
  ))
$$;

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END
  ))
$$;

-- Approved one-time minimization of existing audit/history JSON. Preserve ledger metadata and event identity.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state = public.key_os_audit_state_allowlist(before_state),
    after_state = public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state = public.key_os_property_history_state_allowlist(before_state),
    after_state = public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_audit_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_audit_events_minimize_payload_trigger ON public.key_audit_events;
CREATE TRIGGER key_audit_events_minimize_payload_trigger
  BEFORE INSERT ON public.key_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.key_audit_events_minimize_payload();

CREATE OR REPLACE FUNCTION public.key_property_history_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- The application receives only the minimized audit projection, never the base JSON columns.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier = true)
AS
SELECT id, actor_id, actor_type, event_type, entity_type, entity_id,
       before_state, after_state,
       CASE WHEN pg_catalog.jsonb_typeof(after_state->'changedFields')='array' THEN (
         SELECT pg_catalog.string_agg(
           CASE field.value
             WHEN 'source' THEN 'источник'
             WHEN 'channel' THEN 'канал'
             WHEN 'property' THEN 'объект'
             WHEN 'interest_type' THEN 'тип интереса'
             WHEN 'interest' THEN 'потребность клиента'
             WHEN 'next_action' THEN 'следующее действие'
             ELSE NULL
           END, ', ' ORDER BY field.ordinality
         )
         FROM pg_catalog.jsonb_array_elements_text(after_state->'changedFields')
           WITH ORDINALITY AS field(value, ordinality)
       ) ELSE NULL END AS changed_fields_label,
       request_id, occurred_at
FROM public.key_audit_events;

-- Replace the catalogue command guard with a lifecycle that permits only:
-- pending -> completed, expired snapshot redaction by the table owner, and tombstone deletion by the table owner.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.key_catalog_commands'::regclass
      AND contype = 'c'
      AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at = completed_at + interval '24 hours',
    tombstone_expires_at = completed_at + interval '91 days'
WHERE completed_at IS NOT NULL
  AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot = NULL
WHERE completed_at IS NOT NULL
  AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at <= clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL
  AND tombstone_expires_at <= clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at > response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE table_owner text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(c.relowner) INTO table_owner
  FROM pg_catalog.pg_class c WHERE c.oid = TG_RELID;

  IF TG_OP = 'DELETE' THEN
    IF current_user = table_owner
       AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at <= clock_timestamp() THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.completed_at IS NULL
       AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL
       AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL
       AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at > NEW.completed_at
       AND NEW.tombstone_expires_at > NEW.response_snapshot_expires_at THEN
      RETURN NEW;
    END IF;

    IF current_user = table_owner
       AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at <= clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid, p_request_id text, p_command_type text, p_payload_hash character(64)
)
RETURNS TABLE(outcome text, response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands
  SET response_snapshot = NULL
  WHERE response_snapshot IS NOT NULL
    AND response_snapshot_expires_at <= clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL
    AND tombstone_expires_at <= clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  IF inserted_count = 1 THEN
    RETURN QUERY SELECT 'started'::text, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row
  FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at <= clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::jsonb;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'replay'::text, command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid, p_request_id text, p_entity_id uuid, p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz := clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,
      response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time + interval '24 hours',
      tombstone_expires_at=completed_time + interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
 THEN p_state->'agentId' END,
    'periodMonth', CASE WHEN p_state->>'periodMonth' ~ '^[0-9]{4}-[0-9]{2}$' THEN p_state->'periodMonth' END,
    'payloadHash', CASE WHEN p_state->>'payloadHash' ~ '^[0-9a-f]{64}$' THEN p_state->'payloadHash' END,
    'changedFields', CASE WHEN pg_catalog.jsonb_typeof(p_state->'changedFields')='array'
      AND p_state->'changedFields' <@ '["source","channel","property","interest_type","interest","next_action"]'::jsonb
      THEN p_state->'changedFields' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END,
    'lifecycleVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'lifecycleVersion')='number' OR p_state->>'lifecycleVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'lifecycleVersion')::numeric) END,
    'assignmentVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'assignmentVersion')='number' OR p_state->>'assignmentVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'assignmentVersion')::numeric) END,
    'role', CASE WHEN p_state->>'role' IN ('agent','manager','admin') THEN p_state->'role' END,
    'active', CASE WHEN pg_catalog.jsonb_typeof(p_state->'active')='boolean' THEN p_state->'active' END,
    'mustChangePassword', CASE WHEN pg_catalog.jsonb_typeof(p_state->'mustChangePassword')='boolean' THEN p_state->'mustChangePassword' END,
    'actorType', CASE WHEN p_state->>'actorType' IN ('employee','system','system.bootstrap') THEN p_state->'actorType' END,
    'purpose', CASE WHEN p_state->>'purpose' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'purpose' END,
    'state', CASE WHEN p_state->>'state' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'state' END,
    'commandType', CASE WHEN p_state->>'commandType' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'commandType' END,
    'reasonCode', CASE WHEN p_state->>'reasonCode' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'reasonCode' END,
    'fromStatus', CASE WHEN p_state->>'fromStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'fromStatus' END,
    'toStatus', CASE WHEN p_state->>'toStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'toStatus' END,
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'externalAvailability', CASE WHEN p_state->>'externalAvailability' IN ('available','unavailable','unknown') THEN p_state->'externalAvailability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'sourceKind', CASE WHEN p_state->>'sourceKind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'sourceKind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'sourceLabel', CASE WHEN pg_catalog.jsonb_typeof(p_state->'sourceLabel')='string'
      AND length(p_state->>'sourceLabel')<=160 AND position(chr(10) in p_state->>'sourceLabel')=0 THEN p_state->'sourceLabel' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'availabilityCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availabilityCheckedAt')='string'
      AND length(p_state->>'availabilityCheckedAt')<=40 THEN p_state->'availabilityCheckedAt' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'priceCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'priceCheckedAt')='string'
      AND length(p_state->>'priceCheckedAt')<=40 THEN p_state->'priceCheckedAt' END
  ))
$$;

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END
  ))
$$;

-- Approved one-time minimization of existing audit/history JSON. Preserve ledger metadata and event identity.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state = public.key_os_audit_state_allowlist(before_state),
    after_state = public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state = public.key_os_property_history_state_allowlist(before_state),
    after_state = public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_audit_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_audit_events_minimize_payload_trigger ON public.key_audit_events;
CREATE TRIGGER key_audit_events_minimize_payload_trigger
  BEFORE INSERT ON public.key_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.key_audit_events_minimize_payload();

CREATE OR REPLACE FUNCTION public.key_property_history_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- The application receives only the minimized audit projection, never the base JSON columns.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier = true)
AS
SELECT id, actor_id, actor_type, event_type, entity_type, entity_id,
       before_state, after_state,
       CASE WHEN pg_catalog.jsonb_typeof(after_state->'changedFields')='array' THEN (
         SELECT pg_catalog.string_agg(
           CASE field.value
             WHEN 'source' THEN 'источник'
             WHEN 'channel' THEN 'канал'
             WHEN 'property' THEN 'объект'
             WHEN 'interest_type' THEN 'тип интереса'
             WHEN 'interest' THEN 'потребность клиента'
             WHEN 'next_action' THEN 'следующее действие'
             ELSE NULL
           END, ', ' ORDER BY field.ordinality
         )
         FROM pg_catalog.jsonb_array_elements_text(after_state->'changedFields')
           WITH ORDINALITY AS field(value, ordinality)
       ) ELSE NULL END AS changed_fields_label,
       request_id, occurred_at
FROM public.key_audit_events;

-- Replace the catalogue command guard with a lifecycle that permits only:
-- pending -> completed, expired snapshot redaction by the table owner, and tombstone deletion by the table owner.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.key_catalog_commands'::regclass
      AND contype = 'c'
      AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at = completed_at + interval '24 hours',
    tombstone_expires_at = completed_at + interval '91 days'
WHERE completed_at IS NOT NULL
  AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot = NULL
WHERE completed_at IS NOT NULL
  AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at <= clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL
  AND tombstone_expires_at <= clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at > response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE table_owner text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(c.relowner) INTO table_owner
  FROM pg_catalog.pg_class c WHERE c.oid = TG_RELID;

  IF TG_OP = 'DELETE' THEN
    IF current_user = table_owner
       AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at <= clock_timestamp() THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.completed_at IS NULL
       AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL
       AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL
       AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at > NEW.completed_at
       AND NEW.tombstone_expires_at > NEW.response_snapshot_expires_at THEN
      RETURN NEW;
    END IF;

    IF current_user = table_owner
       AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at <= clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid, p_request_id text, p_command_type text, p_payload_hash character(64)
)
RETURNS TABLE(outcome text, response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands
  SET response_snapshot = NULL
  WHERE response_snapshot IS NOT NULL
    AND response_snapshot_expires_at <= clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL
    AND tombstone_expires_at <= clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  IF inserted_count = 1 THEN
    RETURN QUERY SELECT 'started'::text, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row
  FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at <= clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::jsonb;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'replay'::text, command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid, p_request_id text, p_entity_id uuid, p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz := clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,
      response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time + interval '24 hours',
      tombstone_expires_at=completed_time + interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
 THEN p_state->'periodMonth' END,
    'metricCount', CASE WHEN pg_catalog.jsonb_typeof(p_state->'metricCount')='number' OR p_state->>'metricCount' ~ '^[0-9]{1,9}$' THEN pg_catalog.to_jsonb((p_state->>'metricCount')::numeric) END,
    'payloadHash', CASE WHEN p_state->>'payloadHash' ~ '^[0-9a-f]{64}$' THEN p_state->'payloadHash' END,
    'changedFields', CASE WHEN pg_catalog.jsonb_typeof(p_state->'changedFields')='array'
      AND p_state->'changedFields' <@ '["source","channel","property","interest_type","interest","next_action"]'::jsonb
      THEN p_state->'changedFields' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END,
    'lifecycleVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'lifecycleVersion')='number' OR p_state->>'lifecycleVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'lifecycleVersion')::numeric) END,
    'assignmentVersion', CASE WHEN pg_catalog.jsonb_typeof(p_state->'assignmentVersion')='number' OR p_state->>'assignmentVersion' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'assignmentVersion')::numeric) END,
    'role', CASE WHEN p_state->>'role' IN ('agent','manager','admin') THEN p_state->'role' END,
    'active', CASE WHEN pg_catalog.jsonb_typeof(p_state->'active')='boolean' THEN p_state->'active' END,
    'mustChangePassword', CASE WHEN pg_catalog.jsonb_typeof(p_state->'mustChangePassword')='boolean' THEN p_state->'mustChangePassword' END,
    'actorType', CASE WHEN p_state->>'actorType' IN ('employee','system','system.bootstrap') THEN p_state->'actorType' END,
    'purpose', CASE WHEN p_state->>'purpose' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'purpose' END,
    'state', CASE WHEN p_state->>'state' ~ '^[a-z0-9_.:-]{1,40}$' THEN p_state->'state' END,
    'commandType', CASE WHEN p_state->>'commandType' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'commandType' END,
    'reasonCode', CASE WHEN p_state->>'reasonCode' ~ '^[a-z0-9_.:-]{1,80}$' THEN p_state->'reasonCode' END,
    'fromStatus', CASE WHEN p_state->>'fromStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'fromStatus' END,
    'toStatus', CASE WHEN p_state->>'toStatus' ~ '^[A-Za-z0-9_.:-]{1,40}$' THEN p_state->'toStatus' END,
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'externalAvailability', CASE WHEN p_state->>'externalAvailability' IN ('available','unavailable','unknown') THEN p_state->'externalAvailability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'sourceKind', CASE WHEN p_state->>'sourceKind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'sourceKind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'sourceLabel', CASE WHEN pg_catalog.jsonb_typeof(p_state->'sourceLabel')='string'
      AND length(p_state->>'sourceLabel')<=160 AND position(chr(10) in p_state->>'sourceLabel')=0 THEN p_state->'sourceLabel' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'availabilityCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availabilityCheckedAt')='string'
      AND length(p_state->>'availabilityCheckedAt')<=40 THEN p_state->'availabilityCheckedAt' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'priceCheckedAt', CASE WHEN pg_catalog.jsonb_typeof(p_state->'priceCheckedAt')='string'
      AND length(p_state->>'priceCheckedAt')<=40 THEN p_state->'priceCheckedAt' END
  ))
$$;

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'price', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price') IN ('number','string') AND p_state->>'price' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$' THEN pg_catalog.to_jsonb((p_state->>'price')::numeric) END,
    'currency', CASE WHEN p_state->>'currency' ~ '^[A-Z]{3}$' THEN p_state->'currency' END,
    'external_availability', CASE WHEN p_state->>'external_availability' IN ('available','unavailable','unknown') THEN p_state->'external_availability' END,
    'source_kind', CASE WHEN p_state->>'source_kind' IN ('manual','nmarket_pro','developer','partner','other') THEN p_state->'source_kind' END,
    'source_label', CASE WHEN pg_catalog.jsonb_typeof(p_state->'source_label')='string'
      AND length(p_state->>'source_label')<=160 AND position(chr(10) in p_state->>'source_label')=0 THEN p_state->'source_label' END,
    'availability_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'availability_checked_at')='string'
      AND length(p_state->>'availability_checked_at')<=40 THEN p_state->'availability_checked_at' END,
    'price_checked_at', CASE WHEN pg_catalog.jsonb_typeof(p_state->'price_checked_at')='string'
      AND length(p_state->>'price_checked_at')<=40 THEN p_state->'price_checked_at' END,
    'version', CASE WHEN pg_catalog.jsonb_typeof(p_state->'version')='number' OR p_state->>'version' ~ '^[0-9]{1,18}$' THEN pg_catalog.to_jsonb((p_state->>'version')::numeric) END
  ))
$$;

-- Approved one-time minimization of existing audit/history JSON. Preserve ledger metadata and event identity.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state = public.key_os_audit_state_allowlist(before_state),
    after_state = public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state = public.key_os_property_history_state_allowlist(before_state),
    after_state = public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_audit_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_audit_events_minimize_payload_trigger ON public.key_audit_events;
CREATE TRIGGER key_audit_events_minimize_payload_trigger
  BEFORE INSERT ON public.key_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.key_audit_events_minimize_payload();

CREATE OR REPLACE FUNCTION public.key_property_history_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state := public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state := public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- The application receives only the minimized audit projection, never the base JSON columns.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier = true)
AS
SELECT id, actor_id, actor_type, event_type, entity_type, entity_id,
       before_state, after_state,
       CASE WHEN pg_catalog.jsonb_typeof(after_state->'changedFields')='array' THEN (
         SELECT pg_catalog.string_agg(
           CASE field.value
             WHEN 'source' THEN 'источник'
             WHEN 'channel' THEN 'канал'
             WHEN 'property' THEN 'объект'
             WHEN 'interest_type' THEN 'тип интереса'
             WHEN 'interest' THEN 'потребность клиента'
             WHEN 'next_action' THEN 'следующее действие'
             ELSE NULL
           END, ', ' ORDER BY field.ordinality
         )
         FROM pg_catalog.jsonb_array_elements_text(after_state->'changedFields')
           WITH ORDINALITY AS field(value, ordinality)
       ) ELSE NULL END AS changed_fields_label,
       request_id, occurred_at
FROM public.key_audit_events;

-- Replace the catalogue command guard with a lifecycle that permits only:
-- pending -> completed, expired snapshot redaction by the table owner, and tombstone deletion by the table owner.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.key_catalog_commands'::regclass
      AND contype = 'c'
      AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at = completed_at + interval '24 hours',
    tombstone_expires_at = completed_at + interval '91 days'
WHERE completed_at IS NOT NULL
  AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot = NULL
WHERE completed_at IS NOT NULL
  AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at <= clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL
  AND tombstone_expires_at <= clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at > response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE table_owner text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(c.relowner) INTO table_owner
  FROM pg_catalog.pg_class c WHERE c.oid = TG_RELID;

  IF TG_OP = 'DELETE' THEN
    IF current_user = table_owner
       AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at <= clock_timestamp() THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.completed_at IS NULL
       AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL
       AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL
       AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at > NEW.completed_at
       AND NEW.tombstone_expires_at > NEW.response_snapshot_expires_at THEN
      RETURN NEW;
    END IF;

    IF current_user = table_owner
       AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at <= clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid, p_request_id text, p_command_type text, p_payload_hash character(64)
)
RETURNS TABLE(outcome text, response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands
  SET response_snapshot = NULL
  WHERE response_snapshot IS NOT NULL
    AND response_snapshot_expires_at <= clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL
    AND tombstone_expires_at <= clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  IF inserted_count = 1 THEN
    RETURN QUERY SELECT 'started'::text, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row
  FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text, NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at <= clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::jsonb;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'replay'::text, command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid, p_request_id text, p_entity_id uuid, p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz := clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,
      response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time + interval '24 hours',
      tombstone_expires_at=completed_time + interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
