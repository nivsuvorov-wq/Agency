import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256, unwrapOuterTransaction, validateManifest } from '../src/migration-runner.mjs';

test('checksum is stable SHA-256 over exact UTF-8 migration bytes', () => {
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('unwraps only a matched outer transaction pair', () => {
  const sql = '-- migration comment\nBEGIN;\nCREATE TABLE example(id int);\nCOMMIT;\n';
  assert.equal(unwrapOuterTransaction(sql), '-- migration comment\nCREATE TABLE example(id int);\n');
});

test('preserves PL/pgSQL BEGIN blocks when no outer wrapper exists', () => {
  const sql = 'CREATE FUNCTION f() RETURNS void LANGUAGE plpgsql AS $$ BEGIN NULL; END; $$;';
  assert.equal(unwrapOuterTransaction(sql), sql);
});

test('rejects unmatched outer transaction boundaries', () => {
  assert.throws(() => unwrapOuterTransaction('BEGIN; SELECT 1;'), /unmatched outer/);
});

test('manifest is a fixed contiguous 001–023 sequence', () => {
  const names = ["001_init.sql","002_phone_key_normalization.sql","003_crm_interactions_tasks.sql","004_responsible_user_fk.sql","005_crm_audit_events.sql","006_audit_append_only.sql","007_phone_key_ru_normalization.sql","008_scope_list_order_indexes.sql","009_relational_integrity_constraints.sql","010_task_assignment_version.sql","011_crm_deals.sql","012_finance_core.sql","013_employee_sessions.sql","014_employee_credentials.sql","015_argon2_phc_parameter_order.sql","016_login_rate_limit_buckets.sql","017_lead_assignment.sql","018_employee_mfa_state.sql","019_employee_auth_challenges.sql","020_crm_history_integrity.sql","021_background_job_queue.sql","022_lead_request_type_purchase.sql","023_real_estate_catalog.sql"];
  assert.equal(validateManifest({ version: 1, migrations: names }).length, 23);
  assert.throws(() => validateManifest({ version: 1, migrations: names.slice(0, 22) }), /contiguous/);
  assert.throws(() => validateManifest({ version: 1, migrations: [...names.slice(0, 3), '004_responsible_user_preflight.sql', ...names.slice(4)] }), /contiguous/);
});
