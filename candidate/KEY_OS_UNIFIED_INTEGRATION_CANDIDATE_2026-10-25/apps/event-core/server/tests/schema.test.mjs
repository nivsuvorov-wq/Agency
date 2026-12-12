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


test('repository serializes submissions and contact identity keys, refusing cross-contact auto-merge', async () => {
  const source = await readFile(new URL('../src/repository.mjs', import.meta.url), 'utf8');
  assert.match(source, /pg_advisory_xact_lock\(hashtextextended\(\$1, 0\)\)/);
  assert.match(source, /identityLocks\.sort\(\)/);
  assert.match(source, /KEY_CONTACT_IDENTITY_CONFLICT/);
  assert.match(source, /phoneContact\.id !== emailContact\.id/);
  assert.match(source, /ON CONFLICT \(provider, submission_id\) DO NOTHING/);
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


test('attachment scanning migration keeps unscanned files unavailable', async () => {
  const migration = await readSql('../sql/058_crm_attachment_scanning_state.sql');
  assert.match(migration, /'pending','quarantined','scanning','available','rejected','deleted'/);
  assert.match(migration, /WHERE state = 'scanning'/i);
});


test('attachment manager review is independent from malware scan state', async () => {
  const migration = await readSql('../sql/059_crm_attachment_manager_review.sql');
  assert.match(migration, /review_status IN \('not_ready','pending','approved','rejected','changes_requested'\)/);
  assert.match(migration, /reviewed_by uuid/);
  assert.match(migration, /reviewed_at timestamptz/);
  assert.match(migration, /manager_reviewed/);
  assert.match(migration, /review_queue_idx/);
});


test('developer handoff milestones extend the existing append-only deal lifecycle', async () => {
  const migration = await readSql('../sql/061_deal_developer_document_handoff.sql');
  const repository = await readFile(new URL('../src/deal-lifecycle-repository.mjs', import.meta.url), 'utf8');
  assert.match(migration, /documents_requested/);
  assert.match(migration, /documents_received/);
  assert.match(migration, /documents_handed_to_developer/);
  assert.match(migration, /key_deal_lifecycle_events/);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS key_deal_lifecycle_initial_status_ck/i);
  assert.match(repository, /documents_requested:\['documents_received'\]/);
  assert.match(repository, /documents_received:\['mortgage_approval','documents_handed_to_developer'\]/);
  assert.match(repository, /documents_handed_to_developer:\['contract_preparation'\]/);
  assert.match(repository, /mortgage_approval:\['documents_handed_to_developer'\]/);
  assert.doesNotMatch(repository, /mortgage_approval:\[[^\]]*contract_preparation/);
  assert.doesNotMatch(repository, /documents_received:\[[^\]]*contract_preparation/);
});


test('deal document register migration keeps manual per-deal requirements and immutable event history', async () => {
  const migration = await readSql('../sql/066_deal_document_register.sql');
  const repository = await readFile(new URL('../src/deal-document-register-repository.mjs', import.meta.url), 'utf8');
  assert.match(migration, /deal_id uuid NOT NULL REFERENCES key_deals\(id\)/i);
  assert.match(migration, /title text NOT NULL CHECK/i);
  assert.match(migration, /is_required boolean NOT NULL/i);
  assert.match(migration, /status IN \('needed','requested','received','handed_off','acknowledged'\)/i);
  assert.match(migration, /REFERENCES key_crm_attachments\(id\)/i);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_deal_document_item_events/i);
  assert.match(migration, /BEFORE TRUNCATE ON key_deal_document_item_events/i);
  assert.match(repository, /const NEXT=Object\.freeze\(\{needed:\['requested'\],requested:\['received'\],received:\['handed_off'\],handed_off:\['acknowledged'\]/);
  assert.match(repository, /expectedVersion/);
  assert.match(repository, /scan_result='clean'/);
  assert.match(repository, /parent_type='deal' AND parent_id=\$2::uuid/);
  assert.doesNotMatch(migration, /INSERT INTO key_deal_document_items|CREATE TABLE IF NOT EXISTS key_document_templates/i);
});

test('agent commission ownership is a single immutable allocation on an immutable booked deal', async () => {
  const allocation = await readSql('../sql/028_agent_commission_allocations.sql');
  const deal = await readSql('../sql/011_crm_deals.sql');

  assert.match(allocation, /deal_id uuid NOT NULL UNIQUE REFERENCES key_deals\(id\)/i);
  assert.match(allocation, /BEFORE UPDATE OR DELETE ON key_finance_agent_commission_allocations/i);
  assert.match(allocation, /key_finance_agent_allocation_before_insert/);
  assert.match(deal, /BEFORE UPDATE OR DELETE ON key_deals/i);
  assert.match(deal, /confirmed deal is immutable/i);
});

