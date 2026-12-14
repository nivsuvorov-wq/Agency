import test from 'node:test';
import assert from 'node:assert/strict';
import { migrationVersion, sha256, unwrapOuterTransaction, validateManifest } from '../src/migration-runner.mjs';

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


test('AP-01 migrations remain deferred until the complete attachment-first sequence is ready', async () => {
  const manifest = JSON.parse(await readFile(new URL('../sql/migrations.manifest.json', import.meta.url), 'utf8'));
  const names = validateManifest(manifest);
  assert.equal(names.length, 25);
  assert.equal(names.at(-1), '025_buyer_matching_v2_requirement_metadata.sql');
  const deferred = [
    '028_crm_attachments.sql',
    '029_crm_calendar_events.sql',
    '030_crm_showing_integrity.sql',
    '032_calendar_event_properties.sql',
    '033_calendar_event_command_idempotency.sql',
    '035_calendar_event_property_feedback.sql'
  ];
  for (const filename of deferred) {
    const sql = await readFile(new URL('../sql/deferred/ap01/' + filename, import.meta.url), 'utf8');
    assert.ok(sql.trim().length > 0, filename + ' must be prepared under deferred/ap01');
    assert.ok(!names.includes(filename), filename + ' must not be active before AP-01 registration');
  }
});
test('manifest preserves the immutable 001–025 prefix and permits ordered sparse future IDs', () => {
  const names = ["001_init.sql","002_phone_key_normalization.sql","003_crm_interactions_tasks.sql","004_responsible_user_fk.sql","005_crm_audit_events.sql","006_audit_append_only.sql","007_phone_key_ru_normalization.sql","008_scope_list_order_indexes.sql","009_relational_integrity_constraints.sql","010_task_assignment_version.sql","011_crm_deals.sql","012_finance_core.sql","013_employee_sessions.sql","014_employee_credentials.sql","015_argon2_phc_parameter_order.sql","016_login_rate_limit_buckets.sql","017_lead_assignment.sql","018_employee_mfa_state.sql","019_employee_auth_challenges.sql","020_crm_history_integrity.sql","021_background_job_queue.sql","022_lead_request_type_purchase.sql","023_real_estate_catalog.sql","024_buyer_matching.sql","025_buyer_matching_v2_requirement_metadata.sql"];
  assert.equal(validateManifest({ version: 1, migrations: names }).length, 25);
  const sparse = [...names, '028_crm_attachments.sql', '029_crm_calendar_events.sql', '030_crm_showing_integrity.sql', '032_calendar_event_properties.sql', '033_calendar_event_command_idempotency.sql', '035_calendar_event_property_feedback.sql'];
  assert.equal(validateManifest({ version: 1, migrations: sparse }).length, 28);
  assert.deepEqual(sparse.slice(-6).map(migrationVersion), [28, 29, 30, 32, 33, 35]);
  assert.throws(() => validateManifest({ version: 1, migrations: names.slice(0, 22) }), /preserve.*prefix/);
  assert.throws(() => validateManifest({ version: 1, migrations: [...names, '027_out_of_order.sql', '026_out_of_order.sql'] }), /strictly increasing/);
  assert.throws(() => validateManifest({ version: 1, migrations: [...names, '025_duplicate.sql'] }), /strictly increasing/);
  assert.throws(() => validateManifest({ version: 1, migrations: [...names, '026_calendar_preflight.sql'] }), /preflight/);
  assert.throws(() => migrationVersion('calendar_events.sql'), /invalid migration filename/);
});


import { readFile, mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runMigrations } from '../src/migration-runner.mjs';

const MIGRATIONS = [
  "001_init.sql","002_phone_key_normalization.sql","003_crm_interactions_tasks.sql",
  "004_responsible_user_fk.sql","005_crm_audit_events.sql","006_audit_append_only.sql",
  "007_phone_key_ru_normalization.sql","008_scope_list_order_indexes.sql",
  "009_relational_integrity_constraints.sql","010_task_assignment_version.sql",
  "011_crm_deals.sql","012_finance_core.sql","013_employee_sessions.sql",
  "014_employee_credentials.sql","015_argon2_phc_parameter_order.sql",
  "016_login_rate_limit_buckets.sql","017_lead_assignment.sql",
  "018_employee_mfa_state.sql","019_employee_auth_challenges.sql",
  "020_crm_history_integrity.sql","021_background_job_queue.sql",
  "022_lead_request_type_purchase.sql","023_real_estate_catalog.sql",
  "024_buyer_matching.sql","025_buyer_matching_v2_requirement_metadata.sql"
];

async function fixture(t, { failAt = null, migrations = MIGRATIONS } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'key-os-migrations-'));
  const sqlDir = path.join(root, 'sql');
  await mkdir(sqlDir);
  const manifestPath = path.join(sqlDir, 'migrations.manifest.json');
  await writeFile(manifestPath, JSON.stringify({ version: 1, migrations }));
  for (const [index, filename] of migrations.entries()) {
    const body = failAt === index + 1 ? 'SELECT KEY_OS_TEST_FAILURE;' : `CREATE TABLE migration_test_${index + 1}(id integer);\n`;
    await writeFile(path.join(sqlDir, filename), body);
  }
  t.after(() => rm(root, { recursive: true, force: true }));

  const state = { ledger: [], ledgerExists: false, inTransaction: false, snapshot: null, commits: 0, rollbacks: 0, migrationSql: [] };
  const client = {
    connectionParameters: { user: 'key_migrator' },
    async query(sql, params = []) {
      const q = sql.trim();
      if (q.startsWith('SELECT pg_advisory_lock') || q.startsWith('SELECT pg_advisory_unlock')) return { rows: [] };
      if (q.startsWith('SELECT current_database()')) return { rows: [{
        database_name: 'key_os_dev', role_name: 'key_migrator', server_version_num: 160000,
        is_superuser: false, can_create_database: false, can_create_roles: false, can_create_in_database: true, can_create_public: true
      }] };
      if (q.includes('information_schema.tables')) return { rows: [{ present: state.ledgerExists }] };
      if (q.startsWith('SELECT count(*)::integer AS count')) return { rows: [{ count: 0 }] };
      if (q.startsWith('CREATE TABLE public.key_schema_migrations')) {
        state.ledgerExists = true;
        return { rows: [] };
      }
      if (q.startsWith('SELECT version, filename, checksum_sha256')) return { rows: state.ledger.map(row => ({ ...row })) };
      if (q === 'BEGIN') {
        state.inTransaction = true;
        state.snapshot = state.ledger.map(row => ({ ...row }));
        return { rows: [] };
      }
      if (q.startsWith('CREATE TABLE migration_test_') || q === 'SELECT KEY_OS_TEST_FAILURE;') {
        state.migrationSql.push(q);
        if (q === 'SELECT KEY_OS_TEST_FAILURE;') throw new Error('simulated migration failure');
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO public.key_schema_migrations')) {
        state.ledger.push({ version: params[0], filename: params[1], checksum_sha256: params[2] });
        return { rows: [] };
      }
      if (q === 'COMMIT') {
        state.commits += 1;
        state.inTransaction = false;
        state.snapshot = null;
        return { rows: [] };
      }
      if (q === 'ROLLBACK') {
        state.rollbacks += 1;
        state.ledger = state.snapshot || [];
        state.inTransaction = false;
        state.snapshot = null;
        return { rows: [] };
      }
      throw new Error(`Unexpected SQL in migration-runner test double: ${q.slice(0, 120)}`);
    }
  };
  const args = {
    client, migrationsDir: sqlDir, manifestPath,
    environment: 'development', confirmedDatabase: 'key_os_dev',
    expectedMigrationRole: 'key_migrator',
    runtimeDatabaseUrl: 'postgres://key_runtime:secret@localhost:5432/key_os_dev'
  };
  return { args, state, sqlDir };
}

test('fresh install applies all 25 legacy migrations with unchanged ledger versions', async t => {
  const f = await fixture(t);
  const result = await runMigrations(f.args);
  assert.equal(result.applied.length, 25);
  assert.equal(f.state.ledger.length, 25);
  assert.equal(f.state.commits, 25);
  assert.equal(f.state.rollbacks, 0);
});


test('upgrade from an existing 001–025 ledger appends AP-01 sparse 028/029/030/032/033/035 without renumbering history', async t => {
  const f = await fixture(t);
  const legacy = await runMigrations(f.args);
  assert.equal(legacy.applied.length, 25);
  const migrations = [...MIGRATIONS, '028_crm_attachments.sql', '029_crm_calendar_events.sql', '030_crm_showing_integrity.sql', '032_calendar_event_properties.sql', '033_calendar_event_command_idempotency.sql', '035_calendar_event_property_feedback.sql'];
  for (const filename of migrations.slice(25)) {
    await writeFile(path.join(f.sqlDir, filename), `CREATE TABLE migration_test_${migrationVersion(filename)}(id integer);\n`);
  }
  await writeFile(f.args.manifestPath, JSON.stringify({ version: 1, migrations }));
  const result = await runMigrations(f.args);
  assert.deepEqual(result.applied, migrations.slice(25));
  assert.deepEqual(f.state.ledger.slice(0, 25).map(row => row.version), Array.from({ length: 25 }, (_, i) => i + 1));
  assert.deepEqual(f.state.ledger.slice(25).map(row => row.version), [28, 29, 30, 32, 33, 35]);
  assert.deepEqual(f.state.ledger.slice(25).map(row => row.filename), migrations.slice(25));
  const commits = f.state.commits;
  const second = await runMigrations(f.args);
  assert.equal(second.applied.length, 0);
  assert.equal(second.alreadyApplied, 31);
  assert.equal(f.state.commits, commits);
});

test('second invocation is idempotent and applies nothing', async t => {
  const f = await fixture(t);
  await runMigrations(f.args);
  const firstCommitCount = f.state.commits;
  const second = await runMigrations(f.args);
  assert.equal(second.applied.length, 0);
  assert.equal(second.alreadyApplied, 25);
  assert.equal(f.state.commits, firstCommitCount);
});

test('checksum drift is rejected before any new migration executes', async t => {
  const f = await fixture(t);
  await runMigrations(f.args);
  await writeFile(path.join(f.sqlDir, MIGRATIONS[0]), 'CREATE TABLE changed(id integer);\n');
  await assert.rejects(runMigrations(f.args), /Checksum mismatch/);
  assert.equal(f.state.commits, 25);
  assert.equal(f.state.migrationSql.length, 25);
});

test('unknown migration history is rejected', async t => {
  const f = await fixture(t);
  f.state.ledgerExists = true;
  f.state.ledger = [{ version: 99, filename: '099_unknown.sql', checksum_sha256: '0'.repeat(64) }];
  await assert.rejects(runMigrations(f.args), /unknown, missing, or out-of-order/);
  assert.equal(f.state.migrationSql.length, 0);
});

test('failed migration rolls back its ledger write and stops the sequence', async t => {
  const f = await fixture(t, { failAt: 2 });
  await assert.rejects(runMigrations(f.args), /Migration 002_phone_key_normalization.sql failed; transaction rolled back/);
  assert.equal(f.state.ledger.length, 1);
  assert.equal(f.state.ledger[0].version, 1);
  assert.equal(f.state.commits, 1);
  assert.equal(f.state.rollbacks, 1);
});
