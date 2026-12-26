import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
const runtimeClient = new pg.Client({
  connectionString: runtimeUrl,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true },
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-runtime-role-acceptance'
});

try {
  await guardClient.connect();
  const liveTarget = await assertLivePostgresTestTarget(guardClient, {
    connectionString: testUrl,
    allowDestructiveTests
  });
  console.log(`DISPOSABLE TARGET VERIFIED: ${liveTarget.database} on PostgreSQL 16 at ${liveTarget.host}:${liveTarget.port}`);

  await migrationClient.connect();
  await runtimeClient.connect();
  const runtimeIdentity = await runtimeClient.query(`
    SELECT current_database() AS database_name, current_user AS role_name,
           r.rolsuper AS is_superuser, r.rolcreatedb AS can_create_database,
           r.rolcreaterole AS can_create_roles,
           has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_in_database,
           has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_public
    FROM pg_roles r WHERE r.rolname = current_user
  `);
  const runtimeRole = runtimeIdentity.rows[0];
  if (!runtimeRole || runtimeRole.database_name !== 'keyos_test' ||
      runtimeRole.role_name !== decodeURIComponent(new URL(runtimeUrl).username) ||
      runtimeRole.role_name === process.env.KEY_OS_MIGRATION_ROLE ||
      runtimeRole.is_superuser || runtimeRole.can_create_database || runtimeRole.can_create_roles ||
      runtimeRole.can_create_in_database || runtimeRole.can_create_public) {
    throw new Error('Runtime role must connect to keyos_test as a distinct, non-privileged role with no schema/database CREATE rights.');
  }
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const migrationsDir = path.resolve(serverRoot, 'sql');
  const manifestPath = path.resolve(serverRoot, 'sql/migrations.manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const migrationNames = manifest.migrations;
  const finalMigration = migrationNames.at(-1);
  const finalVersion = Number(finalMigration?.slice(0, 3));
  if (!Number.isSafeInteger(finalVersion) || finalVersion < 1) throw new Error('Migration manifest has no final version.');
  const priorMigrationCount = finalVersion - 1;

  // Prove PostgreSQL transaction rollback on the current final migration.
  // Its DDL and ledger row must both roll back before the real migration is applied.
  const rollbackFixtureDir = await mkdtemp(path.join(os.tmpdir(), 'keyos-migration-rollback-'));
  let rollbackRefused = false;
  try {
    await cp(migrationsDir, rollbackFixtureDir, { recursive: true });
    const finalMigrationPath = path.join(rollbackFixtureDir, finalMigration);
    const finalMigrationSql = await readFile(finalMigrationPath, 'utf8');
    await writeFile(finalMigrationPath, `${finalMigrationSql}\nTHIS IS AN INTENTIONAL POSTGRESQL ROLLBACK TEST FAILURE;\n`, 'utf8');
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: rollbackFixtureDir,
        manifestPath,
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      rollbackRefused = /023_real_estate_catalog\.sql failed; transaction rolled back/.test(error.message);
    }
    if (!rollbackRefused) throw new Error('Runner did not report the deliberately failing final migration.');
    const rollbackState = await migrationClient.query(`
      SELECT
        (SELECT count(*)::integer FROM public.key_schema_migrations) AS ledger_rows,
        NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_credentials' AND column_name='must_change_password') AS credential_ddl_rolled_back,
        NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_auth_challenges' AND column_name='credential_version') AS challenge_ddl_rolled_back
    `);
    if (Number(rollbackState.rows[0].ledger_rows) !== priorMigrationCount || !rollbackState.rows[0].credential_ddl_rolled_back || !rollbackState.rows[0].challenge_ddl_rolled_back) {
      throw new Error('PostgreSQL rollback failed: final migration DDL or ledger row remained after rollback.');
    }
  } finally {
    await rm(rollbackFixtureDir, { recursive: true, force: true });
  }

  const first = await runMigrations({
    client: migrationClient,
    migrationsDir,
    manifestPath,
    environment: 'test',
    confirmedDatabase: 'keyos_test',
    expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    runtimeDatabaseUrl: runtimeUrl
  });
  if (first.applied.length !== 1 || first.alreadyApplied !== priorMigrationCount || first.applied[0] !== finalMigration) {
    throw new Error(`Rollback recovery expectation failed: applied=${first.applied.length}, alreadyApplied=${first.alreadyApplied}.`);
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
  if (second.applied.length !== 0 || second.alreadyApplied !== finalVersion) {
    throw new Error('Idempotent second-run expectation failed.');
  }

  // Exercise refusal paths against the real PostgreSQL ledger, then restore
  // the exact original state before continuing the acceptance run.
  const originalChecksum = await migrationClient.query(
    'SELECT checksum_sha256 FROM public.key_schema_migrations WHERE version = 1'
  );
  if (originalChecksum.rows.length !== 1) throw new Error('Could not read migration 001 checksum for drift test.');
  await migrationClient.query(
    "UPDATE public.key_schema_migrations SET checksum_sha256 = $1 WHERE version = 1",
    ['0'.repeat(64)]
  );
  try {
    let checksumRefused = false;
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: path.resolve(serverRoot, 'sql'),
        manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      checksumRefused = /Checksum mismatch/.test(error.message);
    }
    if (!checksumRefused) throw new Error('Runner did not refuse a deliberately altered migration checksum.');
  } finally {
    await migrationClient.query(
      'UPDATE public.key_schema_migrations SET checksum_sha256 = $1 WHERE version = 1',
      [originalChecksum.rows[0].checksum_sha256]
    );
  }

  await migrationClient.query(
    "INSERT INTO public.key_schema_migrations(version, filename, checksum_sha256) VALUES ($2, '099_unknown.sql', $1)",
    ['0'.repeat(64), finalVersion + 1]
  );
  try {
    let historyRefused = false;
    try {
      await runMigrations({
        client: migrationClient,
        migrationsDir: path.resolve(serverRoot, 'sql'),
        manifestPath: path.resolve(serverRoot, 'sql/migrations.manifest.json'),
        environment: 'test',
        confirmedDatabase: 'keyos_test',
        expectedMigrationRole: process.env.KEY_OS_MIGRATION_ROLE,
        runtimeDatabaseUrl: runtimeUrl
      });
    } catch (error) {
      historyRefused = /versions unknown to this manifest/.test(error.message);
    }
    if (!historyRefused) throw new Error('Runner did not refuse an unknown migration-history entry.');
  } finally {
    await migrationClient.query('DELETE FROM public.key_schema_migrations WHERE version = $1', [finalVersion + 1]);
  }

  const ledger = await migrationClient.query(
    'SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations ORDER BY version'
  );
  if (ledger.rows.length !== finalVersion || Number(ledger.rows[0].version) !== 1 || Number(ledger.rows.at(-1).version) !== finalVersion) {
    throw new Error('Migration ledger does not contain the complete ordered manifest sequence.');
  }
  const required = await migrationClient.query(`
    SELECT
      to_regclass('public.key_background_jobs') IS NOT NULL AS queue_ready,
      to_regclass('public.key_leads') IS NOT NULL AS crm_ready,
      to_regclass('public.key_developers') IS NOT NULL AS catalogue_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_leads' AND column_name='request_type') AS buyer_request_type_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_credentials' AND column_name='must_change_password') AS first_login_ready,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='key_user_auth_challenges' AND column_name='credential_version') AS first_login_challenge_ready
  `);
  const readiness = required.rows[0];
  if (!readiness.queue_ready || !readiness.crm_ready || !readiness.catalogue_ready || !readiness.buyer_request_type_ready || !readiness.first_login_ready || !readiness.first_login_challenge_ready) {
    throw new Error('One or more required first-slice schema objects are missing.');
  }

  console.log(JSON.stringify({
    status: 'PASS',
    database: 'keyos_test',
    migrationRole: process.env.KEY_OS_MIGRATION_ROLE,
    rollbackFailureObserved: rollbackRefused,
    rollbackRetainedLedgerRows: priorMigrationCount,
    recoveryApplied: first.applied.length,
    secondRunApplied: second.applied.length,
    ledgerRows: ledger.rows.length,
    readiness
  }, null, 2));
} catch (error) {
  console.error(`FAIL: ${error.message}`);
  process.exitCode = 2;
} finally {
  await runtimeClient.end().catch(() => {});
  await migrationClient.end().catch(() => {});
  await guardClient.end().catch(() => {});
}
