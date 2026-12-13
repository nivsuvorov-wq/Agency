import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';
import { runMigrations } from '../src/migration-runner.mjs';

function sameTarget(leftValue, rightValue) {
  const left = new URL(leftValue);
  const right = new URL(rightValue);
  return left.protocol === right.protocol &&
    left.hostname === right.hostname &&
    (left.port || '5432') === (right.port || '5432') &&
    left.pathname === right.pathname;
}

const testUrl = process.env.KEY_OS_TEST_DATABASE_URL;
const migrationUrl = process.env.DATABASE_MIGRATION_URL;
const runtimeUrl = process.env.DATABASE_URL;
const allowDestructiveTests = process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS;

try {
  // The key_os_test account is used only for the existing disposable-target
  // guard. Schema changes are made by the separately verified least-privilege
  // migration role through runMigrations().
  validatePostgresTestTarget({ connectionString: testUrl, allowDestructiveTests });
  if (!migrationUrl || !runtimeUrl) throw new Error('DATABASE_MIGRATION_URL and DATABASE_URL are both required.');
  if (!sameTarget(testUrl, migrationUrl) || !sameTarget(testUrl, runtimeUrl)) {
    throw new Error('Test guard, migration role and runtime role must point to the exact same local database host/port/name.');
  }
  if (process.env.KEY_OS_MIGRATION_ENV !== 'test') throw new Error('KEY_OS_MIGRATION_ENV must be exactly test.');
  if (process.env.KEY_OS_MIGRATION_CONFIRM_DATABASE !== 'keyos_test') {
    throw new Error('KEY_OS_MIGRATION_CONFIRM_DATABASE must be exactly keyos_test.');
  }
  if (!process.env.KEY_OS_MIGRATION_ROLE) throw new Error('KEY_OS_MIGRATION_ROLE must name the dedicated migration role.');
} catch (error) {
  console.error(`REFUSED: ${error.message}`);
  process.exit(2);
}

const guardClient = new pg.Client({
  connectionString: testUrl,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-migration-acceptance-guard'
});
const migrationClient = new pg.Client({
  connectionString: migrationUrl,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-migration-acceptance'
});

try {
  await guardClient.connect();
  const liveTarget = await assertLivePostgresTestTarget(guardClient, {
    connectionString: testUrl,
    allowDestructiveTests
  });
  console.log(`DISPOSABLE TARGET VERIFIED: ${liveTarget.database} on PostgreSQL 16 at ${liveTarget.host}:${liveTarget.port}`);

  await migrationClient.connect();
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const first = await runMigrations({
    client: migrationClient,
    migrationsDir: path.resolve(serverRoot, 'sql'),
    manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
    environment: 'test',
    confirmedDatabase: 'keyos_test',
    expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    runtimeDatabaseUrl: runtimeUrl
  });
  if (first.applied.length !== 23 || first.alreadyApplied !== 0) {
    throw new Error(`Fresh-install expectation failed: applied=${first.applied.length}, alreadyApplied=${first.alreadyApplied}.`);
  }

  const second = await runMigrations({
    client: migrationClient,
    migrationsDir: path.resolve(serverRoot, 'sql'),
    manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
    environment: 'test',
    confirmedDatabase: 'keyos_test',
    expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    runtimeDatabaseUrl: runtimeUrl
  });
  if (second.applied.length !== 0 || second.alreadyApplied !== 23) {
    throw new Error('Idempotent second-run expectation failed.');
  }

  const ledger = await migrationClient.query(
    'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
  );
  if (ledger.rows.length !== 23 || Number(ledger.rows[0].version) !== 1 || Number(ledger.rows[22].version) !== 23) {
    throw new Error('Migration ledger does not contain the complete ordered 001–023 sequence.');
  }
  const required = await migrationClient.query(`
    SELECT
      to_regclass('public.key_background_jobs') IS NOT NULL AS queue_ready,
      to_regclass('public.key_leads') IS NOT NULL AS crm_ready,
      to_regclass('public.key_developers') IS NOT NULL AS catalogue_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_leads' AND column_name='request_type') AS buyer_request_type_ready
  `);
  const readiness = required.rows[0];
  if (!readiness.queue_ready || !readiness.crm_ready || !readiness.catalogue_ready || !readiness.buyer_request_type_ready) {
    throw new Error('One or more required first-slice schema objects are missing.');
  }

  console.log(JSON.stringify({
    status: 'PASS',
    database: 'keyos_test',
    migrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    firstRunApplied: first.applied.length,
    secondRunApplied: second.applied.length,
    ledgerRows: ledger.rows.length,
    readiness
  }, null, 2));
} catch (error) {
  console.error(`FAIL: ${error.message}`);
  process.exitCode = 2;
} finally {
  await migrationClient.end().catch(() => {});
  await guardClient.end().catch(() => {});
}
