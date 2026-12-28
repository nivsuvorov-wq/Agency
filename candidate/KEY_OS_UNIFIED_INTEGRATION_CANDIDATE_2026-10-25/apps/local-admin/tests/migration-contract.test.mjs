import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertMigrationChecksum, sha256Text } from '../src/db/migration-integrity.mjs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('draft migrations do not commit outside the migration runner transaction', async () => {
  const dir = path.join(root, 'docs', 'db', 'migrations');
  const files = (await fs.readdir(dir)).filter(name => /^\d+_.*\.sql$/.test(name));
  assert.ok(files.length > 0, 'at least one numbered migration must exist');
  for (const file of files) {
    const sql = await fs.readFile(path.join(dir, file), 'utf8');
    assert.doesNotMatch(sql, /^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im, `${file} must not own transaction boundaries`);
  }
});

test('migration runner records history before committing the same transaction', async () => {
  const runner = await fs.readFile(path.join(root, 'scripts', 'migrate-postgres.mjs'), 'utf8');
  assert.match(runner, /await client\.query\('BEGIN'\)[\s\S]*await client\.query\(sql\)[\s\S]*INSERT INTO key_os_schema_migrations[\s\S]*await client\.query\('COMMIT'\)/);
  assert.match(runner, /await client\.query\('ROLLBACK'\)/);
});


test('migration runner serializes concurrent migration attempts with a session advisory lock', async () => {
  const runner = await fs.readFile(path.join(root, 'scripts/migrate-postgres.mjs'), 'utf8');
  assert.match(runner, /pg_advisory_lock/);
  assert.match(runner, /pg_advisory_unlock/);
  assert.match(runner, /lockAcquired/);
});

test('auth schema draft stores password hashes and server-side token digests only', async () => {
  const migration = await fs.readFile(path.join(root, 'docs/db/migrations/002_auth_credentials_sessions_draft.sql'), 'utf8');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS password_hash text/i);
  assert.match(migration, /users_active_requires_password_hash/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS auth_sessions/i);
  assert.match(migration, /token_hash bytea NOT NULL/i);
  assert.match(migration, /csrf_token_hash bytea NOT NULL/i);
  assert.match(migration, /octet_length\(token_hash\) = 32/i);
  assert.match(migration, /octet_length\(csrf_token_hash\) = 32/i);
  assert.match(migration, /auth_sessions_token_hash_unique UNIQUE \(token_hash\)/i);
  assert.match(migration, /idle_expires_at <= absolute_expires_at/i);
  assert.match(migration, /auth_sessions_revocation_pair/i);
  assert.match(migration, /WHERE revoked_at IS NULL/i);
  assert.doesNotMatch(migration, /\b(password|session_token|csrf_token)\s+text\s+NOT NULL/i, 'raw password/session/CSRF tokens must not be stored');
  assert.doesNotMatch(migration, /^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im, 'runner owns transaction boundaries');
});

test('PostgreSQL integration fixtures mark their credentials as test-only hashes', async () => {
  const integration = await fs.readFile(path.join(root, 'tests/postgres.integration.test.mjs'), 'utf8');
  assert.match(integration, /password_hash/);
  assert.match(integration, /test-only/i);
  assert.equal((integration.match(/INSERT INTO users/g) ?? []).length, (integration.match(/INSERT INTO users\([^)]*password_hash/g) ?? []).length, 'every active-user integration fixture must provide a test-only password_hash');
});


test('migration runner records and verifies immutable SHA-256 checksums', async () => {
  const runner = await fs.readFile(path.join(root, 'scripts', 'migrate-postgres.mjs'), 'utf8');
  assert.match(runner, /sha256Text/);
  assert.match(await fs.readFile(path.join(root, 'src/db/migration-integrity.mjs'), 'utf8'), /createHash\('sha256'\)/);
  assert.match(runner, /checksum_sha256 text/);
  const integrity = await fs.readFile(path.join(root, 'src/db/migration-integrity.mjs'), 'utf8');
  assert.match(integrity, /migration_checksum_missing/);
  assert.match(integrity, /migration_checksum_mismatch/);
  assert.match(integrity, /do_not_backfill_from_current_file/);
  assert.match(runner, /INSERT INTO key_os_schema_migrations\(version, checksum_sha256\)/);
  assert.match(runner, /assertMigrationChecksum\(file, recordedChecksum, checksum\)/);
});

test('auth migration fails closed when active users have no provisioned password hash', async () => {
  const migration = await fs.readFile(path.join(root, 'docs/db/migrations/002_auth_credentials_sessions_draft.sql'), 'utf8');
  assert.match(migration, /WHERE status = 'active' AND password_hash IS NULL/i);
  assert.match(migration, /auth_migration_preflight_failed/);
  assert.match(migration, /Never silently deactivate existing users/i);
  assert.match(migration, /Provision credentials through an approved enrollment\/reset flow/i);
});


test('migration checksum integrity accepts exact bytes and rejects modified or unknown history', () => {
  const sql = 'SELECT 1;\n';
  const checksum = sha256Text(sql);
  assert.match(checksum, /^[a-f0-9]{64}$/);
  assert.equal(assertMigrationChecksum('001_test.sql', checksum, sha256Text(sql)), true);
  assert.throws(() => assertMigrationChecksum('001_test.sql', checksum, sha256Text('SELECT 2;\n')), /migration_checksum_mismatch/);
  assert.throws(() => assertMigrationChecksum('001_test.sql', null, checksum), /migration_checksum_missing.*do_not_backfill_from_current_file/);
});


test('PostgreSQL acceptance runner checks rollback when migration-history INSERT fails', async () => {
  const runner = await fs.readFile(path.join(root, 'scripts/run-postgres-acceptance.sh'), 'utf8');
  const checker = await fs.readFile(path.join(root, 'scripts/assert-postgres-migration-history-rollback.mjs'), 'utf8');
  assert.match(runner, /intentional_migration_history_insert_failure/);
  assert.match(runner, /998_test_history_insert_failure\.sql/);
  assert.match(runner, /assert-postgres-migration-history-rollback\.mjs/);
  assert.match(checker, /key_os_migration_history_insert_probe/);
  assert.match(checker, /history_row/);
});


test('PostgreSQL acceptance runner executes database gates independently of the broad unit suite', async () => {
  const runner = await fs.readFile(path.join(root, 'scripts/run-postgres-acceptance.sh'), 'utf8');
  assert.equal(runner.includes('npm test'), false, 'the workflow owns the full unit/contract gate; the DB runner must not short-circuit before PostgreSQL checks');
  assert.equal(runner.includes('Target guard passed:'), true);
  assert.equal(runner.includes('migrate-postgres.mjs'), true);
  assert.equal(runner.includes('assert-postgres-migration-rollback.mjs'), true);
  assert.equal(runner.includes('assert-postgres-migration-history-rollback.mjs'), true);
  assert.equal(runner.includes('KEY_RUN_POSTGRES_INTEGRATION=1 KEY_DATABASE_URL='), true);
  assert.equal(runner.includes('postgres-auth-schema.integration.test.mjs'), true);
});

test('Source Tree runs Local Admin unit tests once and keeps PostgreSQL acceptance independent', async () => {
  const workflow = await fs.readFile(
    path.resolve(root, '../../../../.github/workflows/key-os-source-tree-ci.yml'),
    'utf8'
  );
  const baselineStart = workflow.indexOf('\n  baseline:\n');
  const postgresStart = workflow.indexOf('\n  local-admin-postgres16:\n', baselineStart + 1);
  const eventCoreStart = workflow.indexOf('\n  event-core-postgres16:\n', postgresStart + 1);
  assert.ok(baselineStart >= 0 && postgresStart > baselineStart && eventCoreStart > postgresStart,
    'Source Tree baseline and both PostgreSQL jobs must exist');
  const baseline = workflow.slice(baselineStart, postgresStart);
  const postgres = workflow.slice(postgresStart, eventCoreStart);
  assert.match(baseline, /- name: Local Admin unit and contract tests[\s\S]*?run: \|[\s\S]*?node --test/,
    'the complete Local Admin unit/contract gate must remain in the baseline job');
  assert.equal((workflow.match(/- name: Local Admin unit and contract tests/g) ?? []).length, 1,
    'the Local Admin unit/contract suite must be scheduled exactly once per runtime');
  assert.doesNotMatch(postgres, /Local Admin unit and contract tests|npm test/,
    'the PostgreSQL job must not rerun the independent unit/contract suite');
  assert.match(postgres, /id: install-local-admin-deps/,
    'the PostgreSQL job must retain its own locked dependency installation');
  assert.match(postgres, /Run fail-closed PostgreSQL 16 acceptance/,
    'the PostgreSQL acceptance step must remain in the dedicated job');
  assert.match(postgres, /if: \$\{\{ !cancelled\(\) && steps\.install-local-admin-deps\.outcome == 'success' \}\}/,
    'PostgreSQL acceptance must run after successful install even when the separate baseline unit job fails');
});

test('Source Tree caches npm package downloads using each job’s exact lockfiles', async () => {
  const workflow = await fs.readFile(
    path.resolve(root, '../../../../.github/workflows/key-os-source-tree-ci.yml'),
    'utf8'
  );
  const jobBlock = (name) => {
    const marker = '\n  ' + name + ':\n';
    const start = workflow.indexOf(marker);
    assert.ok(start >= 0, 'missing workflow job: ' + name);
    const bodyStart = start + marker.length;
    const next = workflow.slice(bodyStart).search(/\n  [a-z0-9_-]+:\n/);
    return workflow.slice(bodyStart, next < 0 ? workflow.length : bodyStart + next);
  };
  const expected = {
    baseline: [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/package-lock.json',
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/package-lock.json',
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package-lock.json'
    ],
    'local-admin-postgres16': [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/package-lock.json'
    ],
    'event-core-postgres16': [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package-lock.json'
    ],
    'event-core-runtime-role-postgres16': [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package-lock.json'
    ],
    'event-core-full-runtime-role-postgres16': [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package-lock.json'
    ],
    'session-resolver-spike': [
      'spikes/postgres-session-resolver/package-lock.json'
    ],
    'argon2id-native-runtime': [
      'candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package-lock.json'
    ]
  };
  for (const [name, lockfiles] of Object.entries(expected)) {
    const block = jobBlock(name);
    assert.match(block, /cache: npm/, name + ' must cache npm package downloads');
    assert.match(block, /cache-dependency-path: \|/, name + ' must key the cache from explicit lockfiles');
    for (const lockfile of lockfiles) {
      assert.ok(block.includes(lockfile), name + ' cache key must include ' + lockfile);
    }
  }
  assert.doesNotMatch(jobBlock('failure-report-validation'), /cache: npm/,
    'jobs that do not install npm packages should not create an unused npm cache');
});

test('Source Tree reuses the Event Core server dependency install and retries only after failure', async () => {
  const workflow = await fs.readFile(
    path.resolve(root, '../../../../.github/workflows/key-os-source-tree-ci.yml'),
    'utf8'
  );
  const baselineStart = workflow.indexOf('\n  baseline:\n');
  const localAdminStart = workflow.indexOf('\n  local-admin-postgres16:\n', baselineStart + 1);
  assert.ok(baselineStart >= 0 && localAdminStart > baselineStart,
    'Source Tree baseline job must exist');
  const baseline = workflow.slice(baselineStart, localAdminStart);
  assert.equal((baseline.match(/- name: Install exact locked Event Core server dependencies/g) ?? []).length, 1,
    'the Event Core server dependencies must have one primary install step');
  assert.match(baseline, /id: install-event-core-server-deps[\s\S]*?npm ci --ignore-scripts --no-audit --no-fund/,
    'the primary Event Core server install must be addressable by step outcome');
  const migrationRunnerStart = baseline.indexOf('- name: Migration runner sequence tests');
  const migrationRunnerEnd = baseline.indexOf('- name: Migration readiness checksum tests', migrationRunnerStart);
  assert.ok(migrationRunnerStart >= 0 && migrationRunnerEnd > migrationRunnerStart,
    'migration runner test step must exist');
  assert.doesNotMatch(baseline.slice(migrationRunnerStart, migrationRunnerEnd), /npm ci/,
    'migration runner tests must reuse the primary server dependency install');
  const serverSuiteStart = baseline.indexOf('- name: Event Core server unit and contract tests');
  const serverSuiteEnd = baseline.indexOf('- name: Upload Event Core failed-test report', serverSuiteStart);
  assert.ok(serverSuiteStart >= 0 && serverSuiteEnd > serverSuiteStart,
    'Event Core server unit suite must exist');
  const serverSuite = baseline.slice(serverSuiteStart, serverSuiteEnd);
  assert.match(serverSuite, /steps\.install-event-core-server-deps\.outcome/);
  assert.match(serverSuite, /if \[\[ "\$\{\{ steps\.install-event-core-server-deps\.outcome \}\}" != "success" \]\]; then[\s\S]*?npm ci --ignore-scripts --no-audit --no-fund[\s\S]*?fi/,
    'the full suite must retry dependency installation only if the primary install failed');
});

test('Source Tree runs source archive integrity and snapshot publication once on the canonical Node runtime', async () => {
  const workflow = await fs.readFile(
    path.resolve(root, '../../../../.github/workflows/key-os-source-tree-ci.yml'),
    'utf8'
  );
  const baselineStart = workflow.indexOf('\n  baseline:\n');
  const localAdminStart = workflow.indexOf('\n  local-admin-postgres16:\n', baselineStart + 1);
  assert.ok(baselineStart >= 0 && localAdminStart > baselineStart,
    'Source Tree baseline job must exist');
  const baseline = workflow.slice(baselineStart, localAdminStart);
  const integrityStart = baseline.indexOf('- name: Verify normalized release archive and source tree');
  const integrityEnd = baseline.indexOf('- name: Local Admin unit and contract tests', integrityStart);
  assert.ok(integrityStart >= 0 && integrityEnd > integrityStart,
    'normalized release/source integrity step must exist');
  assert.match(baseline.slice(integrityStart, integrityEnd), /if: matrix\.node-version == '22\.23\.4'/,
    'runtime-independent source integrity checks run once on the canonical Node runtime');
  const archiveStart = baseline.indexOf('- name: Verify byte-reproducible archive from committed source');
  const archiveEnd = baseline.indexOf('- name: Upload exact source snapshot', archiveStart);
  assert.ok(archiveStart >= 0 && archiveEnd > archiveStart,
    'reproducible source archive step must exist');
  assert.match(baseline.slice(archiveStart, archiveEnd), /if: matrix\.node-version == '22\.23\.4' && always\(\) && !cancelled\(\)/,
    'reproducible archive build runs once on the canonical Node runtime');
  const uploadStart = archiveEnd;
  const uploadEnd = baseline.indexOf('\n', baseline.indexOf('retention-days: 30', uploadStart));
  assert.match(baseline.slice(uploadStart, uploadEnd), /if: matrix\.node-version == '22\.23\.4' && always\(\) && !cancelled\(\) && steps\.rebuild_archive\.outcome == 'success'/,
    'only the canonical archive is published as the exact source snapshot');
});
