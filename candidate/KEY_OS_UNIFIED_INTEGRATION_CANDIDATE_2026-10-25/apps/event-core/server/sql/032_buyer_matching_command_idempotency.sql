BEGIN;

-- Buyer Matching command idempotency: actor + request ID + command type.
-- Response snapshots live for 24 hours; a redacted tombstone remains for 90 additional days.
-- Runtime can invoke only the fixed-purpose routines, never read or mutate the ledger table.

CREATE TABLE public.key_buyer_command_idempotency (
  actor_id uuid NOT NULL REFERENCES public.key_users(id) ON DELETE RESTRICT,
  lead_id uuid NOT NULL REFERENCES public.key_leads(lead_id) ON DELETE RESTRICT,
  request_id text NOT NULL CHECK (length(trim(request_id)) BETWEEN 1 AND 200),
  command_type text NOT NULL CHECK (command_type IN (
    'buyer_requirement.save','buyer_shortlist.add','buyer_shortlist.update'
  )),
  payload_hash character(64) NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  response_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  response_snapshot_expires_at timestamptz,
  tombstone_expires_at timestamptz,
  PRIMARY KEY(actor_id,request_id,command_type),
  CHECK (
    (completed_at IS NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NULL AND tombstone_expires_at IS NULL)
    OR
    (completed_at IS NOT NULL AND response_snapshot IS NOT NULL
      AND response_snapshot_expires_at>completed_at
      AND tombstone_expires_at>response_snapshot_expires_at)
    OR
    (completed_at IS NOT NULL AND response_snapshot IS NULL
      AND response_snapshot_expires_at IS NOT NULL
      AND tombstone_expires_at>response_snapshot_expires_at)
  )
);
CREATE INDEX key_buyer_command_snapshot_expiry_idx
  ON public.key_buyer_command_idempotency(response_snapshot_expires_at)
  WHERE response_snapshot IS NOT NULL;
CREATE INDEX key_buyer_command_tombstone_expiry_idx
  ON public.key_buyer_command_idempotency(tombstone_expires_at)
  WHERE response_snapshot IS NULL;

CREATE OR REPLACE FUNCTION public.key_buyer_command_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE owner_name text;
BEGIN
  SELECT pg_catalog.pg_get_userbyid(relowner) INTO owner_name
  FROM pg_catalog.pg_class WHERE oid=TG_RELID;

  IF TG_OP='DELETE' THEN
    IF current_user=owner_name AND OLD.response_snapshot IS NULL
       AND OLD.tombstone_expires_at<=clock_timestamp() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'Buyer Matching command records are immutable' USING ERRCODE='55000';
  END IF;

  IF TG_OP='UPDATE' THEN
    IF OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.lead_id IS NOT DISTINCT FROM OLD.lead_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND OLD.response_snapshot IS NULL
       AND NEW.response_snapshot IS NOT NULL
       AND NEW.response_snapshot_expires_at>NEW.completed_at
       AND NEW.tombstone_expires_at>NEW.response_snapshot_expires_at THEN RETURN NEW; END IF;

    IF current_user=owner_name AND OLD.response_snapshot IS NOT NULL
       AND NEW.response_snapshot IS NULL
       AND OLD.response_snapshot_expires_at<=clock_timestamp()
       AND NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id
       AND NEW.lead_id IS NOT DISTINCT FROM OLD.lead_id
       AND NEW.request_id IS NOT DISTINCT FROM OLD.request_id
       AND NEW.command_type IS NOT DISTINCT FROM OLD.command_type
       AND NEW.payload_hash IS NOT DISTINCT FROM OLD.payload_hash
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.completed_at IS NOT DISTINCT FROM OLD.completed_at
       AND NEW.response_snapshot_expires_at IS NOT DISTINCT FROM OLD.response_snapshot_expires_at
       AND NEW.tombstone_expires_at IS NOT DISTINCT FROM OLD.tombstone_expires_at THEN RETURN NEW; END IF;

    RAISE EXCEPTION 'invalid Buyer Matching command lifecycle transition' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER key_buyer_command_guard_trigger
  BEFORE UPDATE OR DELETE ON public.key_buyer_command_idempotency
  FOR EACH ROW EXECUTE FUNCTION public.key_buyer_command_guard();

CREATE OR REPLACE FUNCTION public.key_buyer_command_prune()
RETURNS TABLE(redacted_count bigint,deleted_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE redacted bigint; deleted bigint;
BEGIN
  UPDATE public.key_buyer_command_idempotency
  SET response_snapshot=NULL
  WHERE response_snapshot IS NOT NULL
    AND response_snapshot_expires_at<=clock_timestamp();
  GET DIAGNOSTICS redacted=ROW_COUNT;

  DELETE FROM public.key_buyer_command_idempotency
  WHERE response_snapshot IS NULL
    AND tombstone_expires_at<=clock_timestamp();
  GET DIAGNOSTICS deleted=ROW_COUNT;

  RETURN QUERY SELECT redacted,deleted;
END;
$$;

CREATE OR REPLACE FUNCTION public.key_buyer_command_begin(
  p_actor_id uuid,p_lead_id uuid,p_request_id text,p_command_type text,p_payload_hash text
)
RETURNS TABLE(outcome text,response_snapshot jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE inserted_count integer; command_row record;
BEGIN
  PERFORM public.key_buyer_command_prune();

  PERFORM 1
  FROM public.key_users AS u
  JOIN public.key_leads AS l ON l.lead_id=p_lead_id
  WHERE u.id=p_actor_id AND u.active IS TRUE AND u.role IN ('agent','manager')
    AND l.request_type='purchase'
    AND (u.role='manager' OR l.responsible_user_id=u.id)
  FOR SHARE OF u
  FOR UPDATE OF l;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Buyer Matching command scope denied' USING ERRCODE='42501';
  END IF;

  INSERT INTO public.key_buyer_command_idempotency(actor_id,lead_id,request_id,command_type,payload_hash)
  VALUES(p_actor_id,p_lead_id,p_request_id,p_command_type,p_payload_hash::character(64))
  ON CONFLICT(actor_id,request_id,command_type) DO NOTHING;
  GET DIAGNOSTICS inserted_count=ROW_COUNT;

  IF inserted_count=1 THEN
    RETURN QUERY SELECT 'started'::text,NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO command_row
  FROM public.key_buyer_command_idempotency
  WHERE actor_id=p_actor_id AND request_id=p_request_id AND command_type=p_command_type
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text,NULL::jsonb;
    RETURN;
  END IF;
  IF command_row.lead_id IS DISTINCT FROM p_lead_id
     OR command_row.payload_hash IS DISTINCT FROM p_payload_hash::character(64) THEN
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

CREATE OR REPLACE FUNCTION public.key_buyer_command_complete(
  p_actor_id uuid,p_lead_id uuid,p_request_id text,p_command_type text,p_payload_hash text,p_response_snapshot jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $$
DECLARE updated_count integer; completed_time timestamptz:=clock_timestamp();
BEGIN
  IF p_response_snapshot IS NULL THEN
    RAISE EXCEPTION 'Buyer Matching command response snapshot is required' USING ERRCODE='22023';
  END IF;
  PERFORM 1
  FROM public.key_users AS u
  JOIN public.key_leads AS l ON l.lead_id=p_lead_id
  WHERE u.id=p_actor_id AND u.active IS TRUE AND u.role IN ('agent','manager')
    AND l.request_type='purchase'
    AND (u.role='manager' OR l.responsible_user_id=u.id)
  FOR SHARE OF u
  FOR UPDATE OF l;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Buyer Matching command scope denied' USING ERRCODE='42501';
  END IF;

  UPDATE public.key_buyer_command_idempotency
  SET response_snapshot=p_response_snapshot,
      completed_at=completed_time,
      response_snapshot_expires_at=completed_time+interval '24 hours',
      tombstone_expires_at=completed_time+interval '91 days'
  WHERE actor_id=p_actor_id AND lead_id=p_lead_id AND request_id=p_request_id
    AND command_type=p_command_type AND payload_hash=p_payload_hash::character(64)
    AND completed_at IS NULL;
  GET DIAGNOSTICS updated_count=ROW_COUNT;
  IF updated_count<>1 THEN
    RAISE EXCEPTION 'Buyer Matching command completion conflict' USING ERRCODE='23514';
  END IF;
  RETURN true;
END;
$$;

DO $buyer_command_acl$
DECLARE schema_name text; grantee record; routine record;
BEGIN
  schema_name:=current_schema();
  IF schema_name IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname=schema_name AND c.relname='key_buyer_command_idempotency' AND c.relkind='r'
  ) THEN
    RAISE EXCEPTION 'Buyer Matching idempotency migration could not resolve its application schema';
  END IF;

  EXECUTE format('ALTER FUNCTION %I.key_buyer_command_guard() SET search_path=pg_catalog, %I, pg_temp',schema_name,schema_name);
  EXECUTE format('ALTER FUNCTION %I.key_buyer_command_prune() SET search_path=pg_catalog, %I, pg_temp',schema_name,schema_name);
  EXECUTE format('ALTER FUNCTION %I.key_buyer_command_begin(uuid,uuid,text,text,text) SET search_path=pg_catalog, %I, pg_temp',schema_name,schema_name);
  EXECUTE format('ALTER FUNCTION %I.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb) SET search_path=pg_catalog, %I, pg_temp',schema_name,schema_name);

  FOR grantee IN
    SELECT DISTINCT acl.grantee::regrole::text AS role_name
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl,pg_catalog.acldefault('r',c.relowner))
    ) AS acl
    WHERE n.nspname=schema_name AND c.relname='key_buyer_command_idempotency'
      AND acl.grantee<>0 AND acl.grantee<>c.relowner
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE %I.key_buyer_command_idempotency FROM %I',schema_name,grantee.role_name);
  END LOOP;

  FOR routine IN
    SELECT p.oid::regprocedure AS signature,p.proowner,p.proacl
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname=schema_name AND p.proname IN (
      'key_buyer_command_guard','key_buyer_command_prune',
      'key_buyer_command_begin','key_buyer_command_complete'
    )
  LOOP
    FOR grantee IN
      SELECT DISTINCT acl.grantee::regrole::text AS role_name
      FROM pg_catalog.aclexplode(
        COALESCE(routine.proacl,pg_catalog.acldefault('f',routine.proowner))
      ) AS acl
      WHERE acl.grantee<>0 AND acl.grantee<>routine.proowner
    LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM %I',routine.signature,grantee.role_name);
    END LOOP;
  END LOOP;

  EXECUTE format('REVOKE ALL ON TABLE %I.key_buyer_command_idempotency FROM PUBLIC',schema_name);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.key_buyer_command_guard() FROM PUBLIC',schema_name);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.key_buyer_command_prune() FROM PUBLIC',schema_name);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.key_buyer_command_begin(uuid,uuid,text,text,text) FROM PUBLIC',schema_name);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb) FROM PUBLIC',schema_name);

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='keyos_runtime') THEN
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.key_buyer_command_prune() TO keyos_runtime',schema_name);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.key_buyer_command_begin(uuid,uuid,text,text,text) TO keyos_runtime',schema_name);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %I.key_buyer_command_complete(uuid,uuid,text,text,text,jsonb) TO keyos_runtime',schema_name);
  END IF;
END;
$buyer_command_acl$;

COMMIT;
