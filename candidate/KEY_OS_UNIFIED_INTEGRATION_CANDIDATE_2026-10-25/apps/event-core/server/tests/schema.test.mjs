import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readSql = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('fresh schema strips every non-ASCII digit with an unambiguous regex class', async () => {
  const sql = await readSql('../sql/001_init.sql');
  assert.match(sql, /phone_key\s+text GENERATED ALWAYS AS \(NULLIF\(regexp_replace\(phone, '\[\^0-9\]', '', 'g'\), ''\)\) STORED/i);
  assert.doesNotMatch(sql, /regexp_replace\(phone, '\\\\D'/i);
});

test('forward migration rebuilds phone_key and its unique index', async () => {
  const sql = await readSql('../sql/002_phone_key_normalization.sql');
  assert.match(sql, /ALTER TABLE key_contacts DROP COLUMN IF EXISTS phone_key/i);
  assert.match(sql, /regexp_replace\(phone, '\[\^0-9\]', '', 'g'\)/i);
  assert.match(sql, /CREATE UNIQUE INDEX key_contacts_phone_key_uq/i);
});

test('provider identity is derived from the verified route, not payload fields', async () => {
  const source = await readFile(new URL('../src/adapter.mjs', import.meta.url), 'utf8');
  assert.match(source, /const formService = text\(provider, 100\)/);
  assert.doesNotMatch(source, /const formService = text\(input\.formService\s*\|\|\s*input\.form_service/);
});


test('provider and manual intake serialize identity keys through the shared review-safe command', async () => {
  const provider = await readFile(new URL('../src/repository.mjs', import.meta.url), 'utf8');
  const manual = await readFile(new URL('../src/manual-lead-repository.mjs', import.meta.url), 'utf8');
  const identity = await readFile(new URL('../src/contact-identity-intake.mjs', import.meta.url), 'utf8');
  assert.match(provider, /prepareContactIdentityIntake\(client/);
  assert.match(manual, /prepareContactIdentityIntake\(client/);
  assert.match(provider, /createContactIdentityReviewCase\(client/);
  assert.match(manual, /createContactIdentityReviewCase\(client/);
  assert.match(identity, /pg_advisory_xact_lock\(hashtextextended\(\$1, 0\)\)/);
  assert.match(identity, /keys\.sort\(\)/);
  assert.match(identity, /key_contact_points/);
  assert.match(identity, /createProvisionalContact/);
  assert.match(provider, /ON CONFLICT \(provider, submission_id\) DO NOTHING/);
  assert.match(provider, /providerSubmissionPayloadHash/);
  assert.match(manual, /requestHash/);
  assert.doesNotMatch(provider, /phoneContact\.id !== emailContact\.id/);
});

test('task status mutations require an audit ledger migration', async () => {
  const migration = await readSql('../sql/005_crm_audit_events.sql');
  const repository = await readFile(new URL('../src/task-scope-repository.mjs', import.meta.url), 'utf8');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_audit_events/i);
  assert.match(migration, /actor_id uuid NOT NULL REFERENCES key_users\(id\)/i);
  assert.match(migration, /before_state jsonb NOT NULL/i);
  assert.match(migration, /after_state jsonb NOT NULL/i);
  assert.match(repository, /INSERT INTO key_audit_events/i);
  assert.match(repository, /await client\.query\('ROLLBACK'\)/);
  assert.match(repository, /transaction_capable_pool_required/);
});


test('audit append-only migration blocks UPDATE, DELETE, and TRUNCATE at the database trigger layer', async () => {
  const migration = await readSql('../sql/006_audit_append_only.sql');
  assert.match(migration, /CREATE OR REPLACE FUNCTION key_audit_events_reject_mutation/i);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_audit_events/i);
  assert.match(migration, /BEFORE TRUNCATE ON key_audit_events/i);
  assert.match(migration, /ERRCODE = '55000'/i);
  assert.match(migration, /Database owners\/superusers can still alter or disable triggers/i);
});


test('Russian phone normalization migration aligns 7/8/10-digit variants and preflight reports collisions', async () => {
  const migration = await readSql('../sql/007_phone_key_ru_normalization.sql');
  const preflight = await readSql('../sql/007_phone_key_ru_normalization_preflight.sql');
  assert.match(migration, /DROP INDEX IF EXISTS key_contacts_phone_key_uq/i);
  assert.match(migration, /length\(regexp_replace\(phone, '\[\^0-9\]', '', 'g'\)\) = 11/i);
  assert.match(migration, /left\(regexp_replace\(phone, '\[\^0-9\]', '', 'g'\), 1\) IN \('7', '8'\)/i);
  assert.match(migration, /CREATE UNIQUE INDEX key_contacts_phone_key_uq/i);
  assert.match(preflight, /GROUP BY proposed_phone_key/i);
  assert.match(preflight, /HAVING count\(\*\) > 1/i);
  assert.doesNotMatch(preflight, /DELETE FROM|UPDATE key_contacts|MERGE INTO/i);
});


test('scope list ordering migration declares matching compound cursor indexes', async () => {
  const migration = await readSql('../sql/008_scope_list_order_indexes.sql');
  assert.match(migration, /key_leads_responsible_received_cursor_idx/i);
  assert.match(migration, /ON key_leads\(responsible_user_id, received_at DESC, lead_id DESC\)/i);
  assert.match(migration, /key_tasks_created_cursor_idx/i);
  assert.match(migration, /ON key_tasks\(created_at DESC, id DESC\)/i);
});


test('migration 011 defines one canonical CRM deal per booking with shared lead/contact identity', async () => {
  const migration = await readSql('../sql/011_crm_deals.sql');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_deals/i);
  assert.match(migration, /booking_agent_id uuid NOT NULL REFERENCES key_users\(id\)/i);
  assert.match(migration, /created_by uuid NOT NULL REFERENCES key_users\(id\)/i);
  assert.match(migration, /FOREIGN KEY \(lead_id, contact_id\)[\s\S]*REFERENCES key_leads\(lead_id, contact_id\)/i);
  assert.match(migration, /UNIQUE \(created_by, idempotency_key\)/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS key_deals_booking_agent_booked_at_idx/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS key_deals_lead_booked_at_idx/i);
});

test('deal creation writes an identifier-only audit event and confirmed deals are immutable', async () => {
  const migration = await readSql('../sql/011_crm_deals.sql');
  assert.match(migration, /AFTER INSERT ON key_deals[\s\S]*EXECUTE FUNCTION key_deals_audit_insert/i);
  assert.match(migration, /'deal\.booked'/);
  assert.match(migration, /'leadId', NEW\.lead_id/);
  assert.match(migration, /'contactId', NEW\.contact_id/);
  assert.match(migration, /'bookingAgentId', NEW\.booking_agent_id/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_deals/i);
  assert.match(migration, /BEFORE TRUNCATE ON key_deals/i);
  assert.match(migration, /ERRCODE = '55000'/i);
  assert.doesNotMatch(migration, /NEW\.contact_id\s*\).*name|NEW\.notes|NEW\.phone|NEW\.email/i);
});


test('contact identity migration backfills canonical points and preserves legacy unique indexes', async () => {
  const migration = await readSql('../sql/028_contact_identity_review.sql');
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.migrations.includes('028_contact_identity_review.sql'));
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_contact_points/i);
  assert.match(migration, /key_contact_points_version_contract/);
  assert.match(migration, /INSERT INTO key_contact_points[\s\S]*FROM key_contacts/i);
  assert.match(migration, /CREATE OR REPLACE VIEW key_contact_identity_roots/i);
  assert.match(migration, /CREATE OR REPLACE VIEW key_contact_identity_point_values/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_contact_identity_review_cases/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_contact_identity_review_candidates/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_contact_merge_events/i);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_contact_merge_events/i);
  assert.match(migration, /AFTER INSERT ON key_contact_merge_events/i);
  assert.match(migration, /key_contact_merge_events_validate_insert/);
  assert.match(migration, /key_contact_identity_review_cases_guard_transition/);
  assert.match(migration, /contact_identity_review_participants_not_fully_merged/);
  assert.match(migration, /reversal\.reverses_event_id=e\.id/);
  assert.match(migration, /key_contacts_validate_merge_pointer_transition/);
  assert.match(migration, /review_case_id uuid NOT NULL REFERENCES key_contact_identity_review_cases/);
  assert.match(migration, /survivor_contact_id uuid REFERENCES key_contacts/);
  assert.match(migration, /resolution_request_id text CHECK/);
  assert.match(migration, /request_id text NOT NULL CHECK/);
  const auditStart = migration.indexOf('CREATE OR REPLACE FUNCTION key_contact_merge_events_append_audit()');
  const auditEnd = migration.indexOf('$;', auditStart) + 3;
  const mergeAudit = migration.slice(auditStart, auditEnd);
  assert.doesNotMatch(mergeAudit, /NEW\.(?:phone|email|name)/);
  assert.match(migration, /match_summary jsonb NOT NULL[\s\S]*phoneMatches[\s\S]*candidateCount/);
  assert.doesNotMatch(migration, /DROP INDEX[^;]*(?:phone_key|email)/i);
  assert.doesNotMatch(migration, /DROP COLUMN[^;]*(?:phone|email)/i);
  assert.doesNotMatch(migration, /DELETE FROM key_contacts|UPDATE key_leads/i);
});


test('first-admin bootstrap audit actor is explicit and non-human', async () => {
  const migration = await readSql('../sql/029_system_bootstrap_audit_actor.sql');
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.migrations.includes('029_system_bootstrap_audit_actor.sql'));
  assert.match(migration, /ALTER COLUMN actor_id DROP NOT NULL/i);
  assert.match(migration, /ADD COLUMN actor_type text NOT NULL DEFAULT 'employee'/i);
  assert.match(migration, /actor_type = 'employee' AND actor_id IS NOT NULL/i);
  assert.match(migration, /actor_type = 'system\.bootstrap' AND actor_id IS NULL/i);
  assert.match(migration, /owner-bootstrap:%/);
  assert.match(migration, /system bootstrap audit actor is reserved for the first admin/i);
  assert.match(migration, /actor_type, event_type, entity_type/i);
  assert.match(migration, /SECURITY DEFINER\s+SET search_path = pg_catalog, pg_temp/i);
  assert.match(migration, /TG_TABLE_SCHEMA/);
  assert.match(migration, /INSERT INTO %I\.key_audit_events/);
  assert.match(migration, /REVOKE ALL ON FUNCTION (?:public\.)?key_user_credentials_audit\(\) FROM PUBLIC/i);
  assert.match(migration, /session_user = 'keyos_bootstrap_owner'/i);
});


test('security audit migration permits only minimized anonymous login failure and rate-limit events', async () => {
  const migration = await readSql('../sql/033_minimized_security_audit_events.sql');
  const minimizer = await readSql('../sql/030_stage4_audit_history_replay_retention.sql');
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.migrations.includes('033_minimized_security_audit_events.sql'));
  assert.match(migration, /actor_type = 'system\.security' AND actor_id IS NULL/i);
  assert.match(migration, /event_type IN \('auth\.login\.failed', 'auth\.login\.rate_limited'\)/i);
  assert.match(migration, /before_state = '\{\}'::jsonb/i);
  assert.match(migration, /after_state = pg_catalog\.jsonb_build_object\('reasonCode', after_state->>'reasonCode'\)/i);
  assert.match(migration, /reasonCode/);
  assert.match(migration, /gen_random_uuid\(\)/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /SET search_path = pg_catalog, %I, pg_temp/i);
  assert.match(migration, /target_schema text := current_schema\(\)/i);
  assert.match(migration, /INSERT INTO %I\.key_audit_events/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION %I\.key_audit_append_security_event\(text,text,text\) FROM PUBLIC/i);
  assert.match(minimizer, /'reasonCode'/);
  assert.doesNotMatch(migration, /username|password|email|phone|clientKey|user_agent|ip_address/i);
});


test('migration 034 assigns only signed inbound leads through a database-owned deterministic round-robin trigger', async () => {
  const migration = await readSql('../sql/034_inbound_lead_round_robin.sql');
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.migrations.includes('034_inbound_lead_round_robin.sql'));
  assert.match(migration, /CREATE TABLE key_lead_assignment_rotation_state/i);
  assert.match(migration, /pg_advisory_xact_lock/i);
  assert.match(migration, /WHERE active IS TRUE AND role = 'agent'/i);
  assert.match(migration, /CREATE TRIGGER key_os_inbound_lead_round_robin AFTER INSERT ON %I\.key_leads/i);
  assert.match(migration, /signed_provider_webhook/i);
  assert.match(migration, /SECURITY DEFINER/i);
  assert.match(migration, /SET search_path = pg_catalog, %I, pg_temp/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION %I\.key_os_assign_inbound_lead_round_robin\(\) FROM PUBLIC/i);
  assert.match(migration, /actor_type = 'system\.automation' AND actor_id IS NULL/i);
  assert.match(migration, /request_id ~ '\^inbound:\[a-f0-9\]\{64\}\$'/i);
  assert.match(migration, /ON CONFLICT \(singleton\) DO NOTHING/i);
  assert.match(migration, /RETURN NEW/i);
  assert.doesNotMatch(migration, /phone|email|user-agent|ip_address|request_body|free.?text/i);
});


test('migration 035 routes manager-created manual leads through the shared allocator unless an explicit recipient is selected', async () => {
  const migration = await readSql('../sql/035_manual_lead_round_robin.sql');
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.migrations.at(-1), '035_manual_lead_round_robin.sql');
  assert.match(migration, /CREATE TRIGGER key_os_manual_lead_round_robin\\s+AFTER INSERT ON key_leads/i);
  assert.match(migration, /manual_manager_ui/i);
  assert.match(migration, /initialAssigneeId/i);
  assert.match(migration, /key_os_assign_inbound_lead_round_robin/i);
  assert.match(migration, /same durable round-robin allocator/i);
  assert.doesNotMatch(migration, /phone|email|user-agent|ip_address|request_body|free.?text/i);
});
