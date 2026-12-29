-- Stage 4: minimize immutable audit/history payloads and bound catalogue replay retention.
-- Audit JSON retains only allowlisted identifiers, workflow codes and safe state values.
-- Property history retains price, availability, source kind and verification timestamps.
-- Catalogue response snapshots expire after 24 hours; their technical tombstones expire 90 days later.
-- Existing payload minimization is performed once by this migration while append-only triggers are paused.

CREATE OR REPLACE FUNCTION public.key_os_audit_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'status','responsibleUserId','assignedTo','leadId','dealId','propertyId',
    'contactId','taskId','interactionId','responsibleAgentId','eventId','attachmentId','evidenceAttachmentId',
    'attendeeIds','propertyIds','channel','direction','priority','eventPurpose','attendanceResult','reaction','requestType',
    'dueAt','startsAt','endsAt','signedAt','noteChanged','note_changed','correctionReasonProvided','isRequired','alreadyLinked','enabled',
    'previousAssigneeId','newAssigneeId','provisionedBy','agentId','payloadHash',
    'changedFields','version','lifecycleVersion','assignmentVersion','role',
    'active','mustChangePassword','actorType','purpose','state','commandType',
    'reasonCode','fromStatus','toStatus','price','currency','external_availability',
    'externalAvailability','source_kind','sourceKind','availability_checked_at',
    'availabilityCheckedAt','price_checked_at','priceCheckedAt'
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
    WHEN e.key IN ('active','mustChangePassword')
      THEN pg_catalog.jsonb_typeof(e.value)='boolean'
    WHEN e.key='actorType' THEN e.value #>> '{}' IN ('employee','system','system.bootstrap')
    WHEN e.key IN ('purpose','state','commandType','reasonCode','status','fromStatus','toStatus')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}') BETWEEN 1 AND 80
       AND e.value #>> '{}' ~ '^[A-Za-z0-9_.:-]{1,80}$'
    WHEN e.key='price'
      THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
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
    WHEN e.key IN ('contactId','taskId','interactionId','responsibleAgentId','eventId','attachmentId','evidenceAttachmentId')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND e.value #>> '{}' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'price','currency','external_availability','source_kind',
    'availability_checked_at','price_checked_at','version'
  ])
  AND CASE
    WHEN e.key='price' THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
    WHEN e.key='currency' THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key='external_availability' THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key='source_kind' THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','price_checked_at')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='version' THEN pg_catalog.jsonb_typeof(e.value)='number'
    ELSE false
  END
$$;

-- One-time minimization of existing payloads. Event identity and ledger metadata are unchanged.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state=public.key_os_audit_state_allowlist(before_state),
    after_state=public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state=public.key_os_property_history_state_allowlist(before_state),
    after_state=public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state:=public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_audit_state_allowlist(NEW.after_state);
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
  NEW.before_state:=public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- Runtime can read only the minimized after-state projection, not raw before/after JSON.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier=true)
AS
SELECT id,actor_id,actor_type,event_type,entity_type,entity_id,after_state,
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
      WITH ORDINALITY AS field(value,ordinality)
  ) ELSE NULL END AS changed_fields_label,
  request_id,occurred_at
FROM public.key_audit_events;

-- Catalogue replay payload is separate from the immutable audit ledger.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid='public.key_catalog_commands'::regclass
      AND contype='c' AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I',item.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at=completed_at+interval '24 hours',
    tombstone_expires_at=completed_at+interval '91 days'
WHERE completed_at IS NOT NULL AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot=NULL
WHERE completed_at IS NOT NULL AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at<=clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL AND response_snapshot IS NULL
  AND tombstone_expires_at<=clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid,p_request_id text,p_command_type text,p_payload_hash character(64)
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL AND response_snapshot_expires_at<=clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL AND tombstone_expires_at<=clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at<=clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text,NULL::jsonb;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text,command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid,p_request_id text,p_entity_id uuid,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;

    WHEN e.key IN ('attendeeIds','propertyIds')
      THEN pg_catalog.jsonb_typeof(e.value)='array'
       AND NOT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(e.value) AS item(value)
         WHERE pg_catalog.jsonb_typeof(item.value)<>'string'
            OR item.value #>> '{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'price','currency','external_availability','source_kind',
    'availability_checked_at','price_checked_at','version'
  ])
  AND CASE
    WHEN e.key='price' THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
    WHEN e.key='currency' THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key='external_availability' THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key='source_kind' THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','price_checked_at')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='version' THEN pg_catalog.jsonb_typeof(e.value)='number'
    ELSE false
  END
$$;

-- One-time minimization of existing payloads. Event identity and ledger metadata are unchanged.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state=public.key_os_audit_state_allowlist(before_state),
    after_state=public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state=public.key_os_property_history_state_allowlist(before_state),
    after_state=public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state:=public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_audit_state_allowlist(NEW.after_state);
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
  NEW.before_state:=public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- Runtime can read only the minimized after-state projection, not raw before/after JSON.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier=true)
AS
SELECT id,actor_id,actor_type,event_type,entity_type,entity_id,after_state,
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
      WITH ORDINALITY AS field(value,ordinality)
  ) ELSE NULL END AS changed_fields_label,
  request_id,occurred_at
FROM public.key_audit_events;

-- Catalogue replay payload is separate from the immutable audit ledger.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid='public.key_catalog_commands'::regclass
      AND contype='c' AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I',item.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at=completed_at+interval '24 hours',
    tombstone_expires_at=completed_at+interval '91 days'
WHERE completed_at IS NOT NULL AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot=NULL
WHERE completed_at IS NOT NULL AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at<=clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL AND response_snapshot IS NULL
  AND tombstone_expires_at<=clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid,p_request_id text,p_command_type text,p_payload_hash character(64)
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL AND response_snapshot_expires_at<=clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL AND tombstone_expires_at<=clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at<=clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text,NULL::jsonb;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text,command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid,p_request_id text,p_entity_id uuid,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
)
    WHEN e.key IN ('channel','direction','priority','eventPurpose','attendanceResult','reaction','requestType')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND e.value #>> '{}' ~ '^[A-Za-z0-9_.:-]{1,80}

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'price','currency','external_availability','source_kind',
    'availability_checked_at','price_checked_at','version'
  ])
  AND CASE
    WHEN e.key='price' THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
    WHEN e.key='currency' THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key='external_availability' THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key='source_kind' THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','price_checked_at')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='version' THEN pg_catalog.jsonb_typeof(e.value)='number'
    ELSE false
  END
$$;

-- One-time minimization of existing payloads. Event identity and ledger metadata are unchanged.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state=public.key_os_audit_state_allowlist(before_state),
    after_state=public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state=public.key_os_property_history_state_allowlist(before_state),
    after_state=public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state:=public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_audit_state_allowlist(NEW.after_state);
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
  NEW.before_state:=public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- Runtime can read only the minimized after-state projection, not raw before/after JSON.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier=true)
AS
SELECT id,actor_id,actor_type,event_type,entity_type,entity_id,after_state,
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
      WITH ORDINALITY AS field(value,ordinality)
  ) ELSE NULL END AS changed_fields_label,
  request_id,occurred_at
FROM public.key_audit_events;

-- Catalogue replay payload is separate from the immutable audit ledger.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid='public.key_catalog_commands'::regclass
      AND contype='c' AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I',item.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at=completed_at+interval '24 hours',
    tombstone_expires_at=completed_at+interval '91 days'
WHERE completed_at IS NOT NULL AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot=NULL
WHERE completed_at IS NOT NULL AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at<=clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL AND response_snapshot IS NULL
  AND tombstone_expires_at<=clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid,p_request_id text,p_command_type text,p_payload_hash character(64)
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL AND response_snapshot_expires_at<=clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL AND tombstone_expires_at<=clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at<=clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text,NULL::jsonb;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text,command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid,p_request_id text,p_entity_id uuid,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;

    WHEN e.key IN ('noteChanged','note_changed','correctionReasonProvided','isRequired','alreadyLinked','enabled')
      THEN pg_catalog.jsonb_typeof(e.value)='boolean'
    WHEN e.key IN ('dueAt','startsAt','endsAt','signedAt')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'price','currency','external_availability','source_kind',
    'availability_checked_at','price_checked_at','version'
  ])
  AND CASE
    WHEN e.key='price' THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
    WHEN e.key='currency' THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key='external_availability' THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key='source_kind' THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','price_checked_at')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='version' THEN pg_catalog.jsonb_typeof(e.value)='number'
    ELSE false
  END
$$;

-- One-time minimization of existing payloads. Event identity and ledger metadata are unchanged.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state=public.key_os_audit_state_allowlist(before_state),
    after_state=public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state=public.key_os_property_history_state_allowlist(before_state),
    after_state=public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state:=public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_audit_state_allowlist(NEW.after_state);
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
  NEW.before_state:=public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- Runtime can read only the minimized after-state projection, not raw before/after JSON.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier=true)
AS
SELECT id,actor_id,actor_type,event_type,entity_type,entity_id,after_state,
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
      WITH ORDINALITY AS field(value,ordinality)
  ) ELSE NULL END AS changed_fields_label,
  request_id,occurred_at
FROM public.key_audit_events;

-- Catalogue replay payload is separate from the immutable audit ledger.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid='public.key_catalog_commands'::regclass
      AND contype='c' AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I',item.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at=completed_at+interval '24 hours',
    tombstone_expires_at=completed_at+interval '91 days'
WHERE completed_at IS NOT NULL AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot=NULL
WHERE completed_at IS NOT NULL AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at<=clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL AND response_snapshot IS NULL
  AND tombstone_expires_at<=clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid,p_request_id text,p_command_type text,p_payload_hash character(64)
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL AND response_snapshot_expires_at<=clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL AND tombstone_expires_at<=clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at<=clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text,NULL::jsonb;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text,command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid,p_request_id text,p_entity_id uuid,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;

    ELSE false
  END
$;

CREATE OR REPLACE FUNCTION public.key_os_property_history_state_allowlist(p_state jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT COALESCE(pg_catalog.jsonb_object_agg(e.key,CASE WHEN e.key='price' AND pg_catalog.jsonb_typeof(e.value)='string' THEN pg_catalog.to_jsonb((e.value #>> '{}')::numeric) ELSE e.value END),'{}'::jsonb)
  FROM pg_catalog.jsonb_each(COALESCE(p_state,'{}'::jsonb)) AS e(key,value)
  WHERE e.key = ANY(ARRAY[
    'price','currency','external_availability','source_kind',
    'availability_checked_at','price_checked_at','version'
  ])
  AND CASE
    WHEN e.key='price' THEN pg_catalog.jsonb_typeof(e.value)='number' OR (pg_catalog.jsonb_typeof(e.value)='string' AND e.value #>> '{}' ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,2})?$')
    WHEN e.key='currency' THEN e.value #>> '{}' ~ '^[A-Z]{3}$'
    WHEN e.key='external_availability' THEN e.value #>> '{}' IN ('available','unavailable','unknown')
    WHEN e.key='source_kind' THEN e.value #>> '{}' IN ('manual','nmarket_pro','developer','partner','other')
    WHEN e.key IN ('availability_checked_at','price_checked_at')
      THEN pg_catalog.jsonb_typeof(e.value)='string'
       AND length(e.value #>> '{}')<=40
       AND e.value #>> '{}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9:.+-]+Z?)?$'
    WHEN e.key='version' THEN pg_catalog.jsonb_typeof(e.value)='number'
    ELSE false
  END
$$;

-- One-time minimization of existing payloads. Event identity and ledger metadata are unchanged.
ALTER TABLE public.key_audit_events DISABLE TRIGGER USER;
UPDATE public.key_audit_events
SET before_state=public.key_os_audit_state_allowlist(before_state),
    after_state=public.key_os_audit_state_allowlist(after_state);
ALTER TABLE public.key_audit_events ENABLE TRIGGER USER;

ALTER TABLE public.key_property_history DISABLE TRIGGER USER;
UPDATE public.key_property_history
SET before_state=public.key_os_property_history_state_allowlist(before_state),
    after_state=public.key_os_property_history_state_allowlist(after_state);
ALTER TABLE public.key_property_history ENABLE TRIGGER USER;

CREATE OR REPLACE FUNCTION public.key_audit_events_minimize_payload()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  NEW.before_state:=public.key_os_audit_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_audit_state_allowlist(NEW.after_state);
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
  NEW.before_state:=public.key_os_property_history_state_allowlist(NEW.before_state);
  NEW.after_state:=public.key_os_property_history_state_allowlist(NEW.after_state);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_property_history_minimize_payload_trigger ON public.key_property_history;
CREATE TRIGGER key_property_history_minimize_payload_trigger
  BEFORE INSERT ON public.key_property_history
  FOR EACH ROW EXECUTE FUNCTION public.key_property_history_minimize_payload();

-- Runtime can read only the minimized after-state projection, not raw before/after JSON.
CREATE OR REPLACE VIEW public.key_audit_event_runtime_projection
WITH (security_barrier=true)
AS
SELECT id,actor_id,actor_type,event_type,entity_type,entity_id,after_state,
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
      WITH ORDINALITY AS field(value,ordinality)
  ) ELSE NULL END AS changed_fields_label,
  request_id,occurred_at
FROM public.key_audit_events;

-- Catalogue replay payload is separate from the immutable audit ledger.
DROP TRIGGER IF EXISTS key_catalog_commands_guard_trigger ON public.key_catalog_commands;

ALTER TABLE public.key_catalog_commands
  ADD COLUMN IF NOT EXISTS response_snapshot_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS tombstone_expires_at timestamptz;

DO $$
DECLARE item record;
BEGIN
  FOR item IN
    SELECT conname FROM pg_catalog.pg_constraint
    WHERE conrelid='public.key_catalog_commands'::regclass
      AND contype='c' AND pg_catalog.pg_get_constraintdef(oid) LIKE '%response_snapshot%'
  LOOP
    EXECUTE format('ALTER TABLE public.key_catalog_commands DROP CONSTRAINT %I',item.conname);
  END LOOP;
END;
$$;

UPDATE public.key_catalog_commands
SET response_snapshot_expires_at=completed_at+interval '24 hours',
    tombstone_expires_at=completed_at+interval '91 days'
WHERE completed_at IS NOT NULL AND response_snapshot_expires_at IS NULL;

UPDATE public.key_catalog_commands
SET response_snapshot=NULL
WHERE completed_at IS NOT NULL AND response_snapshot IS NOT NULL
  AND response_snapshot_expires_at<=clock_timestamp();

DELETE FROM public.key_catalog_commands
WHERE completed_at IS NOT NULL AND response_snapshot IS NULL
  AND tombstone_expires_at<=clock_timestamp();

ALTER TABLE public.key_catalog_commands
  ADD CONSTRAINT key_catalog_commands_retention_check CHECK (
    (completed_at IS NULL AND entity_id IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND entity_id IS NOT NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  );

CREATE OR REPLACE FUNCTION public.key_catalog_commands_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'catalog command idempotency records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.entity_id IS NULL AND OLD.response_snapshot IS NULL
       AND NEW.entity_id IS NOT NULL AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.entity_id IS NOT DISTINCT FROM OLD.entity_id
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid catalog command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_catalog_commands_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_catalog_commands
  FOR EACH ROW EXECUTE FUNCTION public.key_catalog_commands_guard();

CREATE OR REPLACE FUNCTION public.key_catalog_command_begin(
  p_actor_id uuid,p_request_id text,p_command_type text,p_payload_hash character(64)
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row public.key_catalog_commands%ROWTYPE;
BEGIN
  UPDATE public.key_catalog_commands SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL AND response_snapshot_expires_at<=clock_timestamp();

  DELETE FROM public.key_catalog_commands
  WHERE response_snapshot IS NULL AND tombstone_expires_at<=clock_timestamp();

  INSERT INTO public.key_catalog_commands(actor_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_request_id,p_command_type,p_payload_hash)
  ON CONFLICT(actor_id,request_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row FROM public.key_catalog_commands
  WHERE actor_id=p_actor_id AND request_id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.command_type IS DISTINCT FROM p_command_type
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash THEN
    RETURN QUERY SELECT 'conflict'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.completed_at IS NULL THEN
    RETURN QUERY SELECT 'incomplete'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.response_snapshot IS NULL
     OR command_row.response_snapshot_expires_at<=clock_timestamp() THEN
    RETURN QUERY SELECT 'expired'::text,NULL::jsonb;
    RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text,command_row.response_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_catalog_command_complete(
  p_actor_id uuid,p_request_id text,p_entity_id uuid,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  UPDATE public.key_catalog_commands
  SET entity_id=p_entity_id,response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'catalog command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.key_catalog_command_begin(uuid,text,text,character) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.key_catalog_command_complete(uuid,text,uuid,jsonb) FROM PUBLIC;
