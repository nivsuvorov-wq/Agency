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


test('repository serializes identity keys and records warnings without selecting or updating matched contacts', async () => {
  const source = await readFile(new URL('../src/repository.mjs', import.meta.url), 'utf8');
  assert.match(source, /pg_advisory_xact_lock\\(hashtextextended\\(\\$1, 0\\)\\)/);
  assert.match(source, /identityLocks\\.sort\\(\\)/);
  assert.match(source, /INSERT INTO key_contact_identity_warnings/);
  assert.match(source, /INSERT INTO key_contacts/);
  assert.doesNotMatch(source, /UPDATE key_contacts/);
  assert.doesNotMatch(source, /KEY_CONTACT_IDENTITY_CONFLICT/);
  assert.match(source, /ON CONFLICT \\(provider, submission_id\\) DO NOTHING/);
});

test('contact collision migration allows shared identifiers and stores non-PII review evidence', async () => {
  const migration = await readSql('../sql/010_contact_identity_warnings_manual_review.sql');
  assert.match(migration, /DROP INDEX IF EXISTS key_contacts_phone_key_uq/i);
  assert.match(migration, /DROP INDEX IF EXISTS key_contacts_email_uq/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS key_contacts_phone_key_idx/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS key_contacts_email_lower_idx/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_contact_identity_warnings/i);
  assert.match(migration, /match_type IN \\('phone', 'email'\\)/i);
  assert.match(migration, /UNIQUE \\(lead_id, matched_contact_id, match_type\\)/i);
  assert.doesNotMatch(migration, /phone text|email text|phone_number|email_address/i);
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
