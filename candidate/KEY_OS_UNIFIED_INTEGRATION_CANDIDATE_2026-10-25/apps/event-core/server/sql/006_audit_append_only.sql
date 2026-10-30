-- Append-only guard for the CRM audit ledger.
-- This protects against accidental application-level UPDATE/DELETE/TRUNCATE.
-- Database owners/superusers can still alter or disable triggers; this is not a
-- substitute for production role grants, retention policy, monitoring, or backups.
-- Apply only after 005_crm_audit_events.sql.
BEGIN;

CREATE OR REPLACE FUNCTION key_audit_events_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit ledger is append-only'
    USING ERRCODE = '55000';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'key_audit_events_no_row_mutation'
      AND tgrelid = 'key_audit_events'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER key_audit_events_no_row_mutation
      BEFORE UPDATE OR DELETE ON key_audit_events
      FOR EACH ROW EXECUTE FUNCTION key_audit_events_reject_mutation();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'key_audit_events_no_truncate'
      AND tgrelid = 'key_audit_events'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER key_audit_events_no_truncate
      BEFORE TRUNCATE ON key_audit_events
      FOR EACH STATEMENT EXECUTE FUNCTION key_audit_events_reject_mutation();
  END IF;
END;
$$;

COMMIT;
