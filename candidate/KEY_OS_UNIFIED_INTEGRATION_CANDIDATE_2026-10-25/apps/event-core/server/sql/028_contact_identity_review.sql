-- Canonical contact identity points, collision review and non-destructive alias history.
-- Additive only: legacy columns and global indexes remain until a separately accepted cutover.
BEGIN;

ALTER TABLE key_contacts
  ADD COLUMN IF NOT EXISTS merged_into_contact_id uuid,
  ADD COLUMN IF NOT EXISTS merged_at timestamptz,
  ADD COLUMN IF NOT EXISTS merged_by uuid,
  ADD COLUMN IF NOT EXISTS active_merge_event_id uuid;

CREATE TABLE IF NOT EXISTS key_contact_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('phone','email')),
  display_value text NOT NULL,
  normalized_value text NOT NULL,
  normalization_version text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_points_value_nonempty CHECK (
    length(trim(display_value)) > 0 AND length(trim(normalized_value)) > 0
  ),
  CONSTRAINT key_contact_points_version_nonempty CHECK (length(trim(normalization_version)) > 0),
  CONSTRAINT key_contact_points_contact_kind_value_uq UNIQUE (contact_id,kind,normalized_value)
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contact_points_primary_kind_uq
  ON key_contact_points(contact_id,kind) WHERE is_primary;
CREATE INDEX IF NOT EXISTS key_contact_points_identity_lookup_idx
  ON key_contact_points(kind,normalized_value,contact_id);

-- Backfill preserves contact IDs and every existing FK. Normalized values follow
-- the owner-approved ru-v1 and email-v1 transforms. There is deliberately no
-- global uniqueness constraint: family identifiers may belong to multiple people.
INSERT INTO key_contact_points
  (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
SELECT id,'phone',phone,
       CASE WHEN length(digits.value)=11 AND left(digits.value,1) IN ('7','8')
            THEN substring(digits.value FROM 2) ELSE digits.value END,
       'ru-v1',true
FROM key_contacts
CROSS JOIN LATERAL (
  SELECT regexp_replace(phone,'[^0-9]','','g') AS value
) AS digits
WHERE digits.value <> ''
ON CONFLICT (contact_id,kind,normalized_value) DO NOTHING;

INSERT INTO key_contact_points
  (contact_id,kind,display_value,normalized_value,normalization_version,is_primary)
SELECT id,'email',email,lower(trim(email)),'email-v1',true
FROM key_contacts
WHERE trim(email) <> ''
ON CONFLICT (contact_id,kind,normalized_value) DO NOTHING;

CREATE TABLE IF NOT EXISTS key_contact_merge_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  target_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('merged','unmerged')),
  request_id text NOT NULL CHECK (request_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  request_hash char(64) NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  reverses_event_id uuid UNIQUE REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_merge_distinct_contacts CHECK (source_contact_id <> target_contact_id),
  CONSTRAINT key_contact_merge_reversal_shape CHECK (
    (action='merged' AND reverses_event_id IS NULL)
    OR
    (action='unmerged' AND reverses_event_id IS NOT NULL)
  ),
  CONSTRAINT key_contact_merge_actor_request_source_action_uq UNIQUE (actor_id,request_id,source_contact_id,action)
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_into_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_into_fk
      FOREIGN KEY (merged_into_contact_id) REFERENCES key_contacts(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_by_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_by_fk
      FOREIGN KEY (merged_by) REFERENCES key_users(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_active_merge_event_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_active_merge_event_fk
      FOREIGN KEY (active_merge_event_id) REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merge_metadata_consistent' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merge_metadata_consistent CHECK (
      (merged_into_contact_id IS NULL AND merged_at IS NULL AND merged_by IS NULL AND active_merge_event_id IS NULL)
      OR
      (merged_into_contact_id IS NOT NULL AND merged_at IS NOT NULL AND merged_by IS NOT NULL AND active_merge_event_id IS NOT NULL)
    );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS key_contacts_merged_into_idx
  ON key_contacts(merged_into_contact_id) WHERE merged_into_contact_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  provisional_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','merged')),
  match_summary jsonb NOT NULL DEFAULT '{"phoneMatches":0,"emailMatches":0,"candidateCount":0}'::jsonb CHECK (
    jsonb_typeof(match_summary)='object'
    AND match_summary ?& ARRAY['phoneMatches','emailMatches','candidateCount']
    AND match_summary - ARRAY['phoneMatches','emailMatches','candidateCount']::text[] = '{}'::jsonb
    AND CASE WHEN jsonb_typeof(match_summary->'phoneMatches')='number'
      THEN (match_summary->>'phoneMatches')::numeric >= 0 AND trunc((match_summary->>'phoneMatches')::numeric)=(match_summary->>'phoneMatches')::numeric ELSE false END
    AND CASE WHEN jsonb_typeof(match_summary->'emailMatches')='number'
      THEN (match_summary->>'emailMatches')::numeric >= 0 AND trunc((match_summary->>'emailMatches')::numeric)=(match_summary->>'emailMatches')::numeric ELSE false END
    AND CASE WHEN jsonb_typeof(match_summary->'candidateCount')='number'
      THEN (match_summary->>'candidateCount')::numeric >= 0 AND trunc((match_summary->>'candidateCount')::numeric)=(match_summary->>'candidateCount')::numeric ELSE false END
  ),
  resolved_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  resolved_at timestamptz,
  resolution_request_id text CHECK (resolution_request_id IS NULL OR resolution_request_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  survivor_contact_id uuid REFERENCES key_contacts(id) ON DELETE RESTRICT,
  merge_event_id uuid REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_review_resolution_shape CHECK (
    (status='open' AND resolved_by IS NULL AND resolved_at IS NULL
      AND resolution_request_id IS NULL AND survivor_contact_id IS NULL AND merge_event_id IS NULL)
    OR
    (status='merged' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL
      AND resolution_request_id IS NOT NULL AND survivor_contact_id IS NOT NULL AND merge_event_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contact_review_resolution_request_uq
  ON key_contact_identity_review_cases(resolution_request_id)
  WHERE resolution_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_contact_review_open_created_idx
  ON key_contact_identity_review_cases(created_at,id) WHERE status='open';

CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates (
  review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT,
  candidate_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  matched_kinds text[] NOT NULL CHECK (
    cardinality(matched_kinds) > 0 AND matched_kinds <@ ARRAY['phone','email']::text[]
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_case_id,candidate_contact_id)
);
CREATE INDEX IF NOT EXISTS key_contact_review_candidate_contact_idx
  ON key_contact_identity_review_candidates(candidate_contact_id,review_case_id);

ALTER TABLE key_contact_merge_events
  ADD COLUMN IF NOT EXISTS review_case_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contact_merge_events_review_case_fk' AND conrelid='key_contact_merge_events'::regclass) THEN
    ALTER TABLE key_contact_merge_events ADD CONSTRAINT key_contact_merge_events_review_case_fk
      FOREIGN KEY (review_case_id) REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT;
  END IF;
END;
$$;
ALTER TABLE key_contact_merge_events ALTER COLUMN review_case_id SET NOT NULL;

CREATE OR REPLACE FUNCTION key_contact_merge_events_validate_insert()
RETURNS trigger LANGUAGE plpgsql AS $
DECLARE
  original_event key_contact_merge_events%ROWTYPE;
  case_status text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_users
     WHERE id=NEW.actor_id AND role='manager' AND active=true
  ) THEN
    RAISE EXCEPTION 'contact_identity_manager_required' USING ERRCODE='42501';
  END IF;

  SELECT status INTO case_status
    FROM key_contact_identity_review_cases
   WHERE id=NEW.review_case_id
   FOR UPDATE;
  IF case_status IS NULL THEN
    RAISE EXCEPTION 'contact_identity_review_case_not_found' USING ERRCODE='23503';
  END IF;

  IF NEW.action='merged' THEN
    IF case_status <> 'open' THEN
      RAISE EXCEPTION 'contact_identity_review_not_open' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.source_contact_id
    ) OR NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.target_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_participant_required' USING ERRCODE='23514';
    END IF;
    IF EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id IN (NEW.source_contact_id,NEW.target_contact_id)
         AND merged_into_contact_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'contact_identity_participant_changed' USING ERRCODE='23514';
    END IF;
  ELSE
    SELECT * INTO original_event
      FROM key_contact_merge_events
     WHERE id=NEW.reverses_event_id AND action='merged'
       AND review_case_id=NEW.review_case_id
       AND source_contact_id=NEW.source_contact_id
       AND target_contact_id=NEW.target_contact_id;
    IF NOT FOUND OR case_status <> 'merged' THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id=NEW.source_contact_id
         AND merged_into_contact_id=NEW.target_contact_id
         AND active_merge_event_id=original_event.id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_validate_insert_trigger ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_validate_insert_trigger
  BEFORE INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_validate_insert();

CREATE OR REPLACE FUNCTION key_contact_merge_events_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'contact merge history is append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_no_row_mutation ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_row_mutation
  BEFORE UPDATE OR DELETE ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_reject_mutation();
DROP TRIGGER IF EXISTS key_contact_merge_events_no_truncate ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_truncate
  BEFORE TRUNCATE ON key_contact_merge_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_contact_merge_events_reject_mutation();

CREATE OR REPLACE FUNCTION key_contact_merge_events_append_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES (
    NEW.actor_id,
    CASE WHEN NEW.action='merged' THEN 'contact.merged' ELSE 'contact.unmerged' END,
    'contact',
    NEW.source_contact_id,
    CASE WHEN NEW.action='merged'
      THEN jsonb_build_object('mergedInto',NULL)
      ELSE jsonb_build_object('mergedInto',NEW.target_contact_id) END,
    jsonb_build_object(
      'action',NEW.action,
      'sourceContactId',NEW.source_contact_id,
      'targetContactId',NEW.target_contact_id,
      'reviewCaseId',NEW.review_case_id,
      'mergeEventId',NEW.id,
      'reversesEventId',NEW.reverses_event_id
    ),
    NEW.request_id,
    NEW.created_at
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_audit_insert ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_audit_insert
  AFTER INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_append_audit();

CREATE OR REPLACE FUNCTION key_contacts_prevent_merge_cycle()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cycle_found boolean;
BEGIN
  IF NEW.merged_into_contact_id IS DISTINCT FROM OLD.merged_into_contact_id
     AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NEW.id=NEW.merged_into_contact_id THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
    WITH RECURSIVE ancestors(id,merged_into_contact_id) AS (
      SELECT id,merged_into_contact_id FROM key_contacts WHERE id=NEW.merged_into_contact_id
      UNION ALL
      SELECT c.id,c.merged_into_contact_id
      FROM key_contacts c JOIN ancestors a ON c.id=a.merged_into_contact_id
      WHERE a.merged_into_contact_id IS NOT NULL
    )
    SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=NEW.id) INTO cycle_found;
    IF cycle_found THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_prevent_merge_cycle_trigger ON key_contacts;
CREATE TRIGGER key_contacts_prevent_merge_cycle_trigger
  BEFORE UPDATE OF merged_into_contact_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_prevent_merge_cycle();

CREATE OR REPLACE FUNCTION key_contacts_validate_merge_pointer_transition()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
  IF OLD.merged_into_contact_id IS NULL AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE id=NEW.active_merge_event_id AND action='merged'
         AND source_contact_id=NEW.id AND target_contact_id=NEW.merged_into_contact_id
         AND actor_id=NEW.merged_by
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS NOT NULL AND NEW.merged_into_contact_id IS NULL THEN
    IF NEW.merged_at IS NOT NULL OR NEW.merged_by IS NOT NULL OR NEW.active_merge_event_id IS NOT NULL THEN
      RAISE EXCEPTION 'contact_identity_unmerge_metadata_invalid' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE action='unmerged' AND reverses_event_id=OLD.active_merge_event_id
         AND source_contact_id=OLD.id AND target_contact_id=OLD.merged_into_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_unmerge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS DISTINCT FROM NEW.merged_into_contact_id THEN
    RAISE EXCEPTION 'contact_identity_merge_transition_invalid' USING ERRCODE='23514';
  ELSIF OLD.merged_at IS DISTINCT FROM NEW.merged_at
     OR OLD.merged_by IS DISTINCT FROM NEW.merged_by
     OR OLD.active_merge_event_id IS DISTINCT FROM NEW.active_merge_event_id THEN
    RAISE EXCEPTION 'contact_identity_merge_metadata_immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_validate_merge_pointer_transition_trigger ON key_contacts;
CREATE TRIGGER key_contacts_validate_merge_pointer_transition_trigger
  BEFORE UPDATE OF merged_into_contact_id,merged_at,merged_by,active_merge_event_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_validate_merge_pointer_transition();

CREATE OR REPLACE VIEW key_contact_identity_roots AS
WITH RECURSIVE identity_tree(id,root_id) AS (
  SELECT id,id FROM key_contacts WHERE merged_into_contact_id IS NULL
  UNION ALL
  SELECT child.id,parent.root_id
  FROM key_contacts child JOIN identity_tree parent ON child.merged_into_contact_id=parent.id
)
SELECT id,root_id FROM identity_tree;

CREATE OR REPLACE VIEW key_contact_identity_point_values AS
SELECT roots.root_id AS contact_id,
       points.kind,
       array_agg(points.display_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS display_values,
       array_agg(points.normalized_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS normalized_values
FROM key_contact_points points
JOIN key_contact_identity_roots roots ON roots.id=points.contact_id
GROUP BY roots.root_id,points.kind;

COMMIT;
),
  request_hash char(64) NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  reverses_event_id uuid UNIQUE REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_merge_distinct_contacts CHECK (source_contact_id <> target_contact_id),
  CONSTRAINT key_contact_merge_reversal_shape CHECK (
    (action='merged' AND reverses_event_id IS NULL)
    OR
    (action='unmerged' AND reverses_event_id IS NOT NULL)
  ),
  CONSTRAINT key_contact_merge_actor_request_source_action_uq UNIQUE (actor_id,request_id,source_contact_id,action)
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_into_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_into_fk
      FOREIGN KEY (merged_into_contact_id) REFERENCES key_contacts(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_by_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_by_fk
      FOREIGN KEY (merged_by) REFERENCES key_users(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_active_merge_event_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_active_merge_event_fk
      FOREIGN KEY (active_merge_event_id) REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merge_metadata_consistent' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merge_metadata_consistent CHECK (
      (merged_into_contact_id IS NULL AND merged_at IS NULL AND merged_by IS NULL AND active_merge_event_id IS NULL)
      OR
      (merged_into_contact_id IS NOT NULL AND merged_at IS NOT NULL AND merged_by IS NOT NULL AND active_merge_event_id IS NOT NULL)
    );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS key_contacts_merged_into_idx
  ON key_contacts(merged_into_contact_id) WHERE merged_into_contact_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  provisional_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','merged')),
  match_summary jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(match_summary)='object'),
  resolved_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  resolved_at timestamptz,
  resolution_request_id text,
  survivor_contact_id uuid REFERENCES key_contacts(id) ON DELETE RESTRICT,
  merge_event_id uuid REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_review_resolution_shape CHECK (
    (status='open' AND resolved_by IS NULL AND resolved_at IS NULL
      AND resolution_request_id IS NULL AND survivor_contact_id IS NULL AND merge_event_id IS NULL)
    OR
    (status='merged' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL
      AND resolution_request_id IS NOT NULL AND survivor_contact_id IS NOT NULL AND merge_event_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contact_review_resolution_request_uq
  ON key_contact_identity_review_cases(resolution_request_id)
  WHERE resolution_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_contact_review_open_created_idx
  ON key_contact_identity_review_cases(created_at,id) WHERE status='open';

CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates (
  review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT,
  candidate_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  matched_kinds text[] NOT NULL CHECK (
    cardinality(matched_kinds) > 0 AND matched_kinds <@ ARRAY['phone','email']::text[]
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_case_id,candidate_contact_id)
);
CREATE INDEX IF NOT EXISTS key_contact_review_candidate_contact_idx
  ON key_contact_identity_review_candidates(candidate_contact_id,review_case_id);

ALTER TABLE key_contact_merge_events
  ADD COLUMN IF NOT EXISTS review_case_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contact_merge_events_review_case_fk' AND conrelid='key_contact_merge_events'::regclass) THEN
    ALTER TABLE key_contact_merge_events ADD CONSTRAINT key_contact_merge_events_review_case_fk
      FOREIGN KEY (review_case_id) REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT;
  END IF;
END;
$$;
ALTER TABLE key_contact_merge_events ALTER COLUMN review_case_id SET NOT NULL;

CREATE OR REPLACE FUNCTION key_contact_merge_events_validate_insert()
RETURNS trigger LANGUAGE plpgsql AS $
DECLARE
  original_event key_contact_merge_events%ROWTYPE;
  case_status text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_users
     WHERE id=NEW.actor_id AND role='manager' AND active=true
  ) THEN
    RAISE EXCEPTION 'contact_identity_manager_required' USING ERRCODE='42501';
  END IF;

  SELECT status INTO case_status
    FROM key_contact_identity_review_cases
   WHERE id=NEW.review_case_id
   FOR UPDATE;
  IF case_status IS NULL THEN
    RAISE EXCEPTION 'contact_identity_review_case_not_found' USING ERRCODE='23503';
  END IF;

  IF NEW.action='merged' THEN
    IF case_status <> 'open' THEN
      RAISE EXCEPTION 'contact_identity_review_not_open' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.source_contact_id
    ) OR NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.target_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_participant_required' USING ERRCODE='23514';
    END IF;
    IF EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id IN (NEW.source_contact_id,NEW.target_contact_id)
         AND merged_into_contact_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'contact_identity_participant_changed' USING ERRCODE='23514';
    END IF;
  ELSE
    SELECT * INTO original_event
      FROM key_contact_merge_events
     WHERE id=NEW.reverses_event_id AND action='merged'
       AND review_case_id=NEW.review_case_id
       AND source_contact_id=NEW.source_contact_id
       AND target_contact_id=NEW.target_contact_id;
    IF NOT FOUND OR case_status <> 'merged' THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id=NEW.source_contact_id
         AND merged_into_contact_id=NEW.target_contact_id
         AND active_merge_event_id=original_event.id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_validate_insert_trigger ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_validate_insert_trigger
  BEFORE INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_validate_insert();

CREATE OR REPLACE FUNCTION key_contact_merge_events_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'contact merge history is append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_no_row_mutation ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_row_mutation
  BEFORE UPDATE OR DELETE ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_reject_mutation();
DROP TRIGGER IF EXISTS key_contact_merge_events_no_truncate ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_truncate
  BEFORE TRUNCATE ON key_contact_merge_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_contact_merge_events_reject_mutation();

CREATE OR REPLACE FUNCTION key_contact_merge_events_append_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES (
    NEW.actor_id,
    CASE WHEN NEW.action='merged' THEN 'contact.merged' ELSE 'contact.unmerged' END,
    'contact',
    NEW.source_contact_id,
    CASE WHEN NEW.action='merged'
      THEN jsonb_build_object('mergedInto',NULL)
      ELSE jsonb_build_object('mergedInto',NEW.target_contact_id) END,
    jsonb_build_object(
      'action',NEW.action,
      'sourceContactId',NEW.source_contact_id,
      'targetContactId',NEW.target_contact_id,
      'reviewCaseId',NEW.review_case_id,
      'mergeEventId',NEW.id,
      'reversesEventId',NEW.reverses_event_id
    ),
    NEW.request_id,
    NEW.created_at
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_audit_insert ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_audit_insert
  AFTER INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_append_audit();

CREATE OR REPLACE FUNCTION key_contacts_prevent_merge_cycle()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cycle_found boolean;
BEGIN
  IF NEW.merged_into_contact_id IS DISTINCT FROM OLD.merged_into_contact_id
     AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NEW.id=NEW.merged_into_contact_id THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
    WITH RECURSIVE ancestors(id,merged_into_contact_id) AS (
      SELECT id,merged_into_contact_id FROM key_contacts WHERE id=NEW.merged_into_contact_id
      UNION ALL
      SELECT c.id,c.merged_into_contact_id
      FROM key_contacts c JOIN ancestors a ON c.id=a.merged_into_contact_id
      WHERE a.merged_into_contact_id IS NOT NULL
    )
    SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=NEW.id) INTO cycle_found;
    IF cycle_found THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_prevent_merge_cycle_trigger ON key_contacts;
CREATE TRIGGER key_contacts_prevent_merge_cycle_trigger
  BEFORE UPDATE OF merged_into_contact_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_prevent_merge_cycle();

CREATE OR REPLACE FUNCTION key_contacts_validate_merge_pointer_transition()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
  IF OLD.merged_into_contact_id IS NULL AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE id=NEW.active_merge_event_id AND action='merged'
         AND source_contact_id=NEW.id AND target_contact_id=NEW.merged_into_contact_id
         AND actor_id=NEW.merged_by
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS NOT NULL AND NEW.merged_into_contact_id IS NULL THEN
    IF NEW.merged_at IS NOT NULL OR NEW.merged_by IS NOT NULL OR NEW.active_merge_event_id IS NOT NULL THEN
      RAISE EXCEPTION 'contact_identity_unmerge_metadata_invalid' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE action='unmerged' AND reverses_event_id=OLD.active_merge_event_id
         AND source_contact_id=OLD.id AND target_contact_id=OLD.merged_into_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_unmerge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS DISTINCT FROM NEW.merged_into_contact_id THEN
    RAISE EXCEPTION 'contact_identity_merge_transition_invalid' USING ERRCODE='23514';
  ELSIF OLD.merged_at IS DISTINCT FROM NEW.merged_at
     OR OLD.merged_by IS DISTINCT FROM NEW.merged_by
     OR OLD.active_merge_event_id IS DISTINCT FROM NEW.active_merge_event_id THEN
    RAISE EXCEPTION 'contact_identity_merge_metadata_immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_validate_merge_pointer_transition_trigger ON key_contacts;
CREATE TRIGGER key_contacts_validate_merge_pointer_transition_trigger
  BEFORE UPDATE OF merged_into_contact_id,merged_at,merged_by,active_merge_event_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_validate_merge_pointer_transition();

CREATE OR REPLACE VIEW key_contact_identity_roots AS
WITH RECURSIVE identity_tree(id,root_id) AS (
  SELECT id,id FROM key_contacts WHERE merged_into_contact_id IS NULL
  UNION ALL
  SELECT child.id,parent.root_id
  FROM key_contacts child JOIN identity_tree parent ON child.merged_into_contact_id=parent.id
)
SELECT id,root_id FROM identity_tree;

CREATE OR REPLACE VIEW key_contact_identity_point_values AS
SELECT roots.root_id AS contact_id,
       points.kind,
       array_agg(points.display_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS display_values,
       array_agg(points.normalized_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS normalized_values
FROM key_contact_points points
JOIN key_contact_identity_roots roots ON roots.id=points.contact_id
GROUP BY roots.root_id,points.kind;

COMMIT;
),
  survivor_contact_id uuid REFERENCES key_contacts(id) ON DELETE RESTRICT,
  merge_event_id uuid REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_review_resolution_shape CHECK (
    (status='open' AND resolved_by IS NULL AND resolved_at IS NULL
      AND resolution_request_id IS NULL AND survivor_contact_id IS NULL AND merge_event_id IS NULL)
    OR
    (status='merged' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL
      AND resolution_request_id IS NOT NULL AND survivor_contact_id IS NOT NULL AND merge_event_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contact_review_resolution_request_uq
  ON key_contact_identity_review_cases(resolution_request_id)
  WHERE resolution_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_contact_review_open_created_idx
  ON key_contact_identity_review_cases(created_at,id) WHERE status='open';

CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates (
  review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT,
  candidate_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  matched_kinds text[] NOT NULL CHECK (
    cardinality(matched_kinds) > 0 AND matched_kinds <@ ARRAY['phone','email']::text[]
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_case_id,candidate_contact_id)
);
CREATE INDEX IF NOT EXISTS key_contact_review_candidate_contact_idx
  ON key_contact_identity_review_candidates(candidate_contact_id,review_case_id);

ALTER TABLE key_contact_merge_events
  ADD COLUMN IF NOT EXISTS review_case_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contact_merge_events_review_case_fk' AND conrelid='key_contact_merge_events'::regclass) THEN
    ALTER TABLE key_contact_merge_events ADD CONSTRAINT key_contact_merge_events_review_case_fk
      FOREIGN KEY (review_case_id) REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT;
  END IF;
END;
$$;
ALTER TABLE key_contact_merge_events ALTER COLUMN review_case_id SET NOT NULL;

CREATE OR REPLACE FUNCTION key_contact_merge_events_validate_insert()
RETURNS trigger LANGUAGE plpgsql AS $
DECLARE
  original_event key_contact_merge_events%ROWTYPE;
  case_status text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_users
     WHERE id=NEW.actor_id AND role='manager' AND active=true
  ) THEN
    RAISE EXCEPTION 'contact_identity_manager_required' USING ERRCODE='42501';
  END IF;

  SELECT status INTO case_status
    FROM key_contact_identity_review_cases
   WHERE id=NEW.review_case_id
   FOR UPDATE;
  IF case_status IS NULL THEN
    RAISE EXCEPTION 'contact_identity_review_case_not_found' USING ERRCODE='23503';
  END IF;

  IF NEW.action='merged' THEN
    IF case_status <> 'open' THEN
      RAISE EXCEPTION 'contact_identity_review_not_open' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.source_contact_id
    ) OR NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.target_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_participant_required' USING ERRCODE='23514';
    END IF;
    IF EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id IN (NEW.source_contact_id,NEW.target_contact_id)
         AND merged_into_contact_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'contact_identity_participant_changed' USING ERRCODE='23514';
    END IF;
  ELSE
    SELECT * INTO original_event
      FROM key_contact_merge_events
     WHERE id=NEW.reverses_event_id AND action='merged'
       AND review_case_id=NEW.review_case_id
       AND source_contact_id=NEW.source_contact_id
       AND target_contact_id=NEW.target_contact_id;
    IF NOT FOUND OR case_status <> 'merged' THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id=NEW.source_contact_id
         AND merged_into_contact_id=NEW.target_contact_id
         AND active_merge_event_id=original_event.id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_validate_insert_trigger ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_validate_insert_trigger
  BEFORE INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_validate_insert();

CREATE OR REPLACE FUNCTION key_contact_merge_events_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'contact merge history is append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_no_row_mutation ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_row_mutation
  BEFORE UPDATE OR DELETE ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_reject_mutation();
DROP TRIGGER IF EXISTS key_contact_merge_events_no_truncate ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_truncate
  BEFORE TRUNCATE ON key_contact_merge_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_contact_merge_events_reject_mutation();

CREATE OR REPLACE FUNCTION key_contact_merge_events_append_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES (
    NEW.actor_id,
    CASE WHEN NEW.action='merged' THEN 'contact.merged' ELSE 'contact.unmerged' END,
    'contact',
    NEW.source_contact_id,
    CASE WHEN NEW.action='merged'
      THEN jsonb_build_object('mergedInto',NULL)
      ELSE jsonb_build_object('mergedInto',NEW.target_contact_id) END,
    jsonb_build_object(
      'action',NEW.action,
      'sourceContactId',NEW.source_contact_id,
      'targetContactId',NEW.target_contact_id,
      'reviewCaseId',NEW.review_case_id,
      'mergeEventId',NEW.id,
      'reversesEventId',NEW.reverses_event_id
    ),
    NEW.request_id,
    NEW.created_at
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_audit_insert ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_audit_insert
  AFTER INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_append_audit();

CREATE OR REPLACE FUNCTION key_contacts_prevent_merge_cycle()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cycle_found boolean;
BEGIN
  IF NEW.merged_into_contact_id IS DISTINCT FROM OLD.merged_into_contact_id
     AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NEW.id=NEW.merged_into_contact_id THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
    WITH RECURSIVE ancestors(id,merged_into_contact_id) AS (
      SELECT id,merged_into_contact_id FROM key_contacts WHERE id=NEW.merged_into_contact_id
      UNION ALL
      SELECT c.id,c.merged_into_contact_id
      FROM key_contacts c JOIN ancestors a ON c.id=a.merged_into_contact_id
      WHERE a.merged_into_contact_id IS NOT NULL
    )
    SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=NEW.id) INTO cycle_found;
    IF cycle_found THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_prevent_merge_cycle_trigger ON key_contacts;
CREATE TRIGGER key_contacts_prevent_merge_cycle_trigger
  BEFORE UPDATE OF merged_into_contact_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_prevent_merge_cycle();

CREATE OR REPLACE FUNCTION key_contacts_validate_merge_pointer_transition()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
  IF OLD.merged_into_contact_id IS NULL AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE id=NEW.active_merge_event_id AND action='merged'
         AND source_contact_id=NEW.id AND target_contact_id=NEW.merged_into_contact_id
         AND actor_id=NEW.merged_by
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS NOT NULL AND NEW.merged_into_contact_id IS NULL THEN
    IF NEW.merged_at IS NOT NULL OR NEW.merged_by IS NOT NULL OR NEW.active_merge_event_id IS NOT NULL THEN
      RAISE EXCEPTION 'contact_identity_unmerge_metadata_invalid' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE action='unmerged' AND reverses_event_id=OLD.active_merge_event_id
         AND source_contact_id=OLD.id AND target_contact_id=OLD.merged_into_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_unmerge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS DISTINCT FROM NEW.merged_into_contact_id THEN
    RAISE EXCEPTION 'contact_identity_merge_transition_invalid' USING ERRCODE='23514';
  ELSIF OLD.merged_at IS DISTINCT FROM NEW.merged_at
     OR OLD.merged_by IS DISTINCT FROM NEW.merged_by
     OR OLD.active_merge_event_id IS DISTINCT FROM NEW.active_merge_event_id THEN
    RAISE EXCEPTION 'contact_identity_merge_metadata_immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_validate_merge_pointer_transition_trigger ON key_contacts;
CREATE TRIGGER key_contacts_validate_merge_pointer_transition_trigger
  BEFORE UPDATE OF merged_into_contact_id,merged_at,merged_by,active_merge_event_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_validate_merge_pointer_transition();

CREATE OR REPLACE VIEW key_contact_identity_roots AS
WITH RECURSIVE identity_tree(id,root_id) AS (
  SELECT id,id FROM key_contacts WHERE merged_into_contact_id IS NULL
  UNION ALL
  SELECT child.id,parent.root_id
  FROM key_contacts child JOIN identity_tree parent ON child.merged_into_contact_id=parent.id
)
SELECT id,root_id FROM identity_tree;

CREATE OR REPLACE VIEW key_contact_identity_point_values AS
SELECT roots.root_id AS contact_id,
       points.kind,
       array_agg(points.display_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS display_values,
       array_agg(points.normalized_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS normalized_values
FROM key_contact_points points
JOIN key_contact_identity_roots roots ON roots.id=points.contact_id
GROUP BY roots.root_id,points.kind;

COMMIT;
),
  request_hash char(64) NOT NULL CHECK (request_hash ~ '^[0-9a-f]{64}$'),
  reverses_event_id uuid UNIQUE REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_merge_distinct_contacts CHECK (source_contact_id <> target_contact_id),
  CONSTRAINT key_contact_merge_reversal_shape CHECK (
    (action='merged' AND reverses_event_id IS NULL)
    OR
    (action='unmerged' AND reverses_event_id IS NOT NULL)
  ),
  CONSTRAINT key_contact_merge_actor_request_source_action_uq UNIQUE (actor_id,request_id,source_contact_id,action)
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_into_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_into_fk
      FOREIGN KEY (merged_into_contact_id) REFERENCES key_contacts(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merged_by_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merged_by_fk
      FOREIGN KEY (merged_by) REFERENCES key_users(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_active_merge_event_fk' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_active_merge_event_fk
      FOREIGN KEY (active_merge_event_id) REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contacts_merge_metadata_consistent' AND conrelid='key_contacts'::regclass) THEN
    ALTER TABLE key_contacts ADD CONSTRAINT key_contacts_merge_metadata_consistent CHECK (
      (merged_into_contact_id IS NULL AND merged_at IS NULL AND merged_by IS NULL AND active_merge_event_id IS NULL)
      OR
      (merged_into_contact_id IS NOT NULL AND merged_at IS NOT NULL AND merged_by IS NOT NULL AND active_merge_event_id IS NOT NULL)
    );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS key_contacts_merged_into_idx
  ON key_contacts(merged_into_contact_id) WHERE merged_into_contact_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL UNIQUE REFERENCES key_leads(lead_id) ON DELETE RESTRICT,
  provisional_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','merged')),
  match_summary jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(match_summary)='object'),
  resolved_by uuid REFERENCES key_users(id) ON DELETE RESTRICT,
  resolved_at timestamptz,
  resolution_request_id text,
  survivor_contact_id uuid REFERENCES key_contacts(id) ON DELETE RESTRICT,
  merge_event_id uuid REFERENCES key_contact_merge_events(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT key_contact_review_resolution_shape CHECK (
    (status='open' AND resolved_by IS NULL AND resolved_at IS NULL
      AND resolution_request_id IS NULL AND survivor_contact_id IS NULL AND merge_event_id IS NULL)
    OR
    (status='merged' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL
      AND resolution_request_id IS NOT NULL AND survivor_contact_id IS NOT NULL AND merge_event_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS key_contact_review_resolution_request_uq
  ON key_contact_identity_review_cases(resolution_request_id)
  WHERE resolution_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS key_contact_review_open_created_idx
  ON key_contact_identity_review_cases(created_at,id) WHERE status='open';

CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates (
  review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT,
  candidate_contact_id uuid NOT NULL REFERENCES key_contacts(id) ON DELETE RESTRICT,
  matched_kinds text[] NOT NULL CHECK (
    cardinality(matched_kinds) > 0 AND matched_kinds <@ ARRAY['phone','email']::text[]
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_case_id,candidate_contact_id)
);
CREATE INDEX IF NOT EXISTS key_contact_review_candidate_contact_idx
  ON key_contact_identity_review_candidates(candidate_contact_id,review_case_id);

ALTER TABLE key_contact_merge_events
  ADD COLUMN IF NOT EXISTS review_case_id uuid;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='key_contact_merge_events_review_case_fk' AND conrelid='key_contact_merge_events'::regclass) THEN
    ALTER TABLE key_contact_merge_events ADD CONSTRAINT key_contact_merge_events_review_case_fk
      FOREIGN KEY (review_case_id) REFERENCES key_contact_identity_review_cases(id) ON DELETE RESTRICT;
  END IF;
END;
$$;
ALTER TABLE key_contact_merge_events ALTER COLUMN review_case_id SET NOT NULL;

CREATE OR REPLACE FUNCTION key_contact_merge_events_validate_insert()
RETURNS trigger LANGUAGE plpgsql AS $
DECLARE
  original_event key_contact_merge_events%ROWTYPE;
  case_status text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM key_users
     WHERE id=NEW.actor_id AND role='manager' AND active=true
  ) THEN
    RAISE EXCEPTION 'contact_identity_manager_required' USING ERRCODE='42501';
  END IF;

  SELECT status INTO case_status
    FROM key_contact_identity_review_cases
   WHERE id=NEW.review_case_id
   FOR UPDATE;
  IF case_status IS NULL THEN
    RAISE EXCEPTION 'contact_identity_review_case_not_found' USING ERRCODE='23503';
  END IF;

  IF NEW.action='merged' THEN
    IF case_status <> 'open' THEN
      RAISE EXCEPTION 'contact_identity_review_not_open' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.source_contact_id
    ) OR NOT EXISTS (
      SELECT 1 FROM (
        SELECT r.provisional_contact_id AS contact_id
          FROM key_contact_identity_review_cases r WHERE r.id=NEW.review_case_id
        UNION
        SELECT c.candidate_contact_id
          FROM key_contact_identity_review_candidates c WHERE c.review_case_id=NEW.review_case_id
      ) participants
      JOIN key_contact_identity_roots roots ON roots.id=participants.contact_id
      WHERE roots.root_id=NEW.target_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_participant_required' USING ERRCODE='23514';
    END IF;
    IF EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id IN (NEW.source_contact_id,NEW.target_contact_id)
         AND merged_into_contact_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'contact_identity_participant_changed' USING ERRCODE='23514';
    END IF;
  ELSE
    SELECT * INTO original_event
      FROM key_contact_merge_events
     WHERE id=NEW.reverses_event_id AND action='merged'
       AND review_case_id=NEW.review_case_id
       AND source_contact_id=NEW.source_contact_id
       AND target_contact_id=NEW.target_contact_id;
    IF NOT FOUND OR case_status <> 'merged' THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contacts
       WHERE id=NEW.source_contact_id
         AND merged_into_contact_id=NEW.target_contact_id
         AND active_merge_event_id=original_event.id
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_not_active' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_validate_insert_trigger ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_validate_insert_trigger
  BEFORE INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_validate_insert();

CREATE OR REPLACE FUNCTION key_contact_merge_events_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'contact merge history is append-only' USING ERRCODE='55000';
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_no_row_mutation ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_row_mutation
  BEFORE UPDATE OR DELETE ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_reject_mutation();
DROP TRIGGER IF EXISTS key_contact_merge_events_no_truncate ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_no_truncate
  BEFORE TRUNCATE ON key_contact_merge_events
  FOR EACH STATEMENT EXECUTE FUNCTION key_contact_merge_events_reject_mutation();

CREATE OR REPLACE FUNCTION key_contact_merge_events_append_audit()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO key_audit_events
    (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id,occurred_at)
  VALUES (
    NEW.actor_id,
    CASE WHEN NEW.action='merged' THEN 'contact.merged' ELSE 'contact.unmerged' END,
    'contact',
    NEW.source_contact_id,
    CASE WHEN NEW.action='merged'
      THEN jsonb_build_object('mergedInto',NULL)
      ELSE jsonb_build_object('mergedInto',NEW.target_contact_id) END,
    jsonb_build_object(
      'action',NEW.action,
      'sourceContactId',NEW.source_contact_id,
      'targetContactId',NEW.target_contact_id,
      'reviewCaseId',NEW.review_case_id,
      'mergeEventId',NEW.id,
      'reversesEventId',NEW.reverses_event_id
    ),
    NEW.request_id,
    NEW.created_at
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contact_merge_events_audit_insert ON key_contact_merge_events;
CREATE TRIGGER key_contact_merge_events_audit_insert
  AFTER INSERT ON key_contact_merge_events
  FOR EACH ROW EXECUTE FUNCTION key_contact_merge_events_append_audit();

CREATE OR REPLACE FUNCTION key_contacts_prevent_merge_cycle()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cycle_found boolean;
BEGIN
  IF NEW.merged_into_contact_id IS DISTINCT FROM OLD.merged_into_contact_id
     AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NEW.id=NEW.merged_into_contact_id THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
    WITH RECURSIVE ancestors(id,merged_into_contact_id) AS (
      SELECT id,merged_into_contact_id FROM key_contacts WHERE id=NEW.merged_into_contact_id
      UNION ALL
      SELECT c.id,c.merged_into_contact_id
      FROM key_contacts c JOIN ancestors a ON c.id=a.merged_into_contact_id
      WHERE a.merged_into_contact_id IS NOT NULL
    )
    SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=NEW.id) INTO cycle_found;
    IF cycle_found THEN
      RAISE EXCEPTION 'contact_merge_cycle' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_prevent_merge_cycle_trigger ON key_contacts;
CREATE TRIGGER key_contacts_prevent_merge_cycle_trigger
  BEFORE UPDATE OF merged_into_contact_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_prevent_merge_cycle();

CREATE OR REPLACE FUNCTION key_contacts_validate_merge_pointer_transition()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
  IF OLD.merged_into_contact_id IS NULL AND NEW.merged_into_contact_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE id=NEW.active_merge_event_id AND action='merged'
         AND source_contact_id=NEW.id AND target_contact_id=NEW.merged_into_contact_id
         AND actor_id=NEW.merged_by
    ) THEN
      RAISE EXCEPTION 'contact_identity_merge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS NOT NULL AND NEW.merged_into_contact_id IS NULL THEN
    IF NEW.merged_at IS NOT NULL OR NEW.merged_by IS NOT NULL OR NEW.active_merge_event_id IS NOT NULL THEN
      RAISE EXCEPTION 'contact_identity_unmerge_metadata_invalid' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM key_contact_merge_events
       WHERE action='unmerged' AND reverses_event_id=OLD.active_merge_event_id
         AND source_contact_id=OLD.id AND target_contact_id=OLD.merged_into_contact_id
    ) THEN
      RAISE EXCEPTION 'contact_identity_unmerge_event_required' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.merged_into_contact_id IS DISTINCT FROM NEW.merged_into_contact_id THEN
    RAISE EXCEPTION 'contact_identity_merge_transition_invalid' USING ERRCODE='23514';
  ELSIF OLD.merged_at IS DISTINCT FROM NEW.merged_at
     OR OLD.merged_by IS DISTINCT FROM NEW.merged_by
     OR OLD.active_merge_event_id IS DISTINCT FROM NEW.active_merge_event_id THEN
    RAISE EXCEPTION 'contact_identity_merge_metadata_immutable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS key_contacts_validate_merge_pointer_transition_trigger ON key_contacts;
CREATE TRIGGER key_contacts_validate_merge_pointer_transition_trigger
  BEFORE UPDATE OF merged_into_contact_id,merged_at,merged_by,active_merge_event_id ON key_contacts
  FOR EACH ROW EXECUTE FUNCTION key_contacts_validate_merge_pointer_transition();

CREATE OR REPLACE VIEW key_contact_identity_roots AS
WITH RECURSIVE identity_tree(id,root_id) AS (
  SELECT id,id FROM key_contacts WHERE merged_into_contact_id IS NULL
  UNION ALL
  SELECT child.id,parent.root_id
  FROM key_contacts child JOIN identity_tree parent ON child.merged_into_contact_id=parent.id
)
SELECT id,root_id FROM identity_tree;

CREATE OR REPLACE VIEW key_contact_identity_point_values AS
SELECT roots.root_id AS contact_id,
       points.kind,
       array_agg(points.display_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS display_values,
       array_agg(points.normalized_value ORDER BY points.is_primary DESC,points.created_at,points.id) AS normalized_values
FROM key_contact_points points
JOIN key_contact_identity_roots roots ON roots.id=points.contact_id
GROUP BY roots.root_id,points.kind;

COMMIT;
