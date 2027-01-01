import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Pool } from 'pg';
import { validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function isPrivateOrLoopbackAddress(value) {
  if (typeof value !== 'string') return false;
  if (value === '127.0.0.1' || value === '::1') return true;
  const octets = value.split('.').map(Number);
  if (octets.length !== 4 || octets.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = octets;
  return a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168);
}

export function buildDockerExecInvocation(containerName, commandArgs, {
  input,
  password
} = {}) {
  const args = ['exec'];
  if (input !== undefined) args.push('--interactive');
  // Pass only the variable name in argv. Docker inherits its value from this
  // child environment, keeping the disposable database password out of the
  // host process command line.
  const env = password === undefined
    ? process.env
    : { ...process.env, PGPASSWORD: password };
  if (password !== undefined) args.push('--env', 'PGPASSWORD');
  args.push(containerName, ...commandArgs);
  return { args, env };
}

function runDocker(containerName, commandArgs, {
  input,
  password,
  encoding = 'utf8',
  maxBuffer = 32 * 1024 * 1024
} = {}) {
  const { args, env } = buildDockerExecInvocation(containerName, commandArgs, { input, password });
  const result = spawnSync('docker', args, {
    input,
    encoding,
    env,
    maxBuffer,
    windowsHide: true
  });
  if (result.error || result.status !== 0) {
    const detail = result.error?.message || String(result.stderr || '').trim() || `exit ${result.status}`;
    throw new Error(`postgres_backup_restore_command_failed: ${detail}`);
  }
  return result.stdout;
}

async function assertConnectedTarget(pool, expectedDatabase) {
  const result = await pool.query(`
    SELECT current_database() AS database,
           current_user AS username,
           current_setting('server_version_num')::int AS version_num,
           host(inet_server_addr()) AS server_address,
           host(inet_client_addr()) AS client_address
  `);
  const row = result.rows[0];
  assert.equal(row.database, expectedDatabase, 'connected database must be the generated disposable target');
  assert.equal(row.username, 'keyos_test', 'database must use the dedicated disposable test role');
  assert.ok(row.version_num >= 160000 && row.version_num < 170000, 'database must be PostgreSQL 16');
  assert.ok(isPrivateOrLoopbackAddress(row.server_address), 'database server address must remain loopback/private');
  assert.ok(isPrivateOrLoopbackAddress(row.client_address), 'database client address must remain loopback/private');
}

async function snapshotDatabase(pool) {
  const database = await pool.query(`
    SELECT pg_encoding_to_char(encoding) AS encoding, datcollate, datctype
    FROM pg_database WHERE datname=current_database()
  `);
  const schemas = await pool.query(`
    SELECT n.nspname AS schema_name,
      (SELECT count(*)::int FROM pg_class c WHERE c.relnamespace=n.oid AND c.relkind IN ('r','p','v','m','S','f')) AS relation_count,
      (SELECT count(*)::int FROM pg_proc p WHERE p.pronamespace=n.oid) AS routine_count,
      (SELECT count(*)::int FROM pg_type t WHERE t.typnamespace=n.oid AND t.typtype IN ('c','d','e','r')) AS type_count,
      (SELECT count(*)::int FROM pg_constraint c JOIN pg_class cl ON cl.oid=c.conrelid WHERE cl.relnamespace=n.oid) AS constraint_count,
      (SELECT count(*)::int FROM pg_trigger tr JOIN pg_class cl ON cl.oid=tr.tgrelid WHERE cl.relnamespace=n.oid AND NOT tr.tgisinternal) AS trigger_count,
      (SELECT count(*)::int FROM pg_indexes i WHERE i.schemaname=n.nspname) AS index_count
    FROM pg_namespace n
    WHERE n.nspname NOT IN ('pg_catalog','information_schema')
      AND n.nspname NOT LIKE 'pg_%'
    ORDER BY n.nspname
  `);
  const tables = await pool.query(`
    SELECT table_schema, table_name
    FROM information_schema.tables
    WHERE table_type='BASE TABLE'
      AND table_schema NOT IN ('pg_catalog','information_schema')
      AND table_schema NOT LIKE 'pg_%'
    ORDER BY table_schema, table_name
  `);
  const tableData = [];
  let totalRows = 0;
  for (const table of tables.rows) {
    const result = await pool.query(`
      SELECT count(*)::text AS row_count,
        COALESCE(md5(string_agg(row_json, E'\\n' ORDER BY row_json)), md5('')) AS row_digest
      FROM (
        SELECT to_jsonb(t)::text AS row_json
        FROM ${quoteIdentifier(table.table_schema)}.${quoteIdentifier(table.table_name)} AS t
      ) AS table_rows
    `);
    const rowCount = Number(result.rows[0].row_count);
    totalRows += rowCount;
    tableData.push({
      schema: table.table_schema,
      table: table.table_name,
      rowCount,
      rowDigest: result.rows[0].row_digest
    });
  }
  const sequences = await pool.query(`
    SELECT schemaname, sequencename, data_type, start_value::text,
           min_value::text, max_value::text, increment_by::text,
           cycle, cache_size::text, last_value::text
    FROM pg_sequences
    WHERE schemaname NOT IN ('pg_catalog','information_schema')
      AND schemaname NOT LIKE 'pg_%'
    ORDER BY schemaname, sequencename
  `);
  const extensions = await pool.query('SELECT extname, extversion FROM pg_extension ORDER BY extname');
  const largeObjects = await pool.query(`
    SELECT count(DISTINCT m.oid)::text AS object_count,
           count(l.loid)::text AS page_count,
           COALESCE(sum(octet_length(l.data)), 0)::text AS byte_count
    FROM pg_largeobject_metadata m
    LEFT JOIN pg_largeobject l ON l.loid=m.oid
  `);
  return {
    database: database.rows[0],
    schemas: schemas.rows,
    tables: tableData,
    sequences: sequences.rows,
    extensions: extensions.rows,
    largeObjects: largeObjects.rows[0],
    totalRows
  };
}

/**
 * Logical backup/restore acceptance for the disposable PostgreSQL 16 test database.
 * This deliberately excludes cluster globals, roles/ACLs, WAL/PITR, external files,
 * provider failover, encryption/key custody and production recovery claims.
 */
export async function assertPostgresBackupRestore({ connectionString, schema, containerName }) {
  validatePostgresTestTarget({
    connectionString,
    allowDestructiveTests: process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS
  });
  if (process.env.RUN_BACKUP_RESTORE_ACCEPTANCE !== '1') {
    throw new Error('backup_restore_acceptance_requires_explicit_opt_in');
  }
  if (containerName !== 'keyos-eventcore-postgres' || process.env.KEY_OS_POSTGRES_CONTAINER !== containerName) {
    throw new Error('backup_restore_acceptance_requires_the_isolated_eventcore_test_container');
  }

  const sourceUrl = new URL(connectionString);
  const sourceDatabase = decodeURIComponent(sourceUrl.pathname.replace(/^\//, ''));
  const sourceUser = decodeURIComponent(sourceUrl.username);
  if (sourceDatabase !== 'keyos_test' || sourceUser !== 'keyos_test' ||
      sourceUrl.hostname !== '127.0.0.1' || (sourceUrl.port && sourceUrl.port !== '5432')) {
    throw new Error('backup_restore_acceptance_source_must_be_the_guarded_loopback_keyos_test_database');
  }

  const targetDatabase = `keyos_restore_test_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  assert.match(targetDatabase, /^keyos_restore_test_[a-f0-9]{12}$/);
  const targetUrl = new URL(sourceUrl);
  targetUrl.pathname = `/${targetDatabase}`;
  const adminUrl = new URL(sourceUrl);
  adminUrl.pathname = '/postgres';

  const sourcePool = new Pool({
    connectionString: sourceUrl.toString(),
    ssl: process.env.PGSSL === 'disable' ? false : undefined,
    max: 2,
    application_name: 'key-os-backup-restore-source'
  });
  const adminPool = new Pool({
    connectionString: adminUrl.toString(),
    ssl: process.env.PGSSL === 'disable' ? false : undefined,
    max: 1,
    application_name: 'key-os-backup-restore-admin'
  });
  let targetPool;
  let targetPoolTeardownStarted = false;
  let databaseCreated = false;
  try {
    await assertConnectedTarget(sourcePool, 'keyos_test');
    const sourceSchema = await sourcePool.query(
      'SELECT 1 FROM information_schema.schemata WHERE schema_name=$1',
      [schema]
    );
    assert.equal(sourceSchema.rowCount, 1, 'full migrated acceptance schema must exist before backup');
    const requiredTables = await sourcePool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema=$1 AND table_type='BASE TABLE'
        AND table_name = ANY($2::text[])
      ORDER BY table_name
    `, [schema, ['key_users','key_contacts','key_leads','key_tasks','key_audit_events','key_user_credentials','key_sessions']]);
    assert.deepEqual(requiredTables.rows.map(row => row.table_name), [
      'key_audit_events','key_contacts','key_leads','key_sessions',
      'key_tasks','key_user_credentials','key_users'
    ], 'backup source must contain the migrated employee-auth and CRM core schema');

    const password = decodeURIComponent(sourceUrl.password);
    const dump = runDocker(containerName, [
      'pg_dump', '--format=custom', '--no-owner', '--no-acl',
      '--host=127.0.0.1', '--username=keyos_test', '--dbname=keyos_test'
    ], { password, encoding: null, maxBuffer: 256 * 1024 * 1024 });
    assert.ok(Buffer.isBuffer(dump) && dump.length > 1024, 'custom-format logical archive must be non-empty');
    const archiveList = runDocker(containerName, ['pg_restore', '--list'], {
      input: dump,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024
    });
    assert.ok(archiveList.includes(`TABLE DATA ${schema} key_users`), 'archive must contain the migrated employee table data');
    assert.ok(archiveList.includes(`TABLE DATA ${schema} key_tasks`), 'archive must contain the CRM task table data');
    const archiveContainsPublicSchema = archiveList.includes('SCHEMA - public');

    await adminPool.query(`CREATE DATABASE ${quoteIdentifier(targetDatabase)} TEMPLATE template0`);
    databaseCreated = true;
    const targetIdentityPool = new Pool({
      connectionString: targetUrl.toString(),
      ssl: process.env.PGSSL === 'disable' ? false : undefined,
      max: 1,
      application_name: 'key-os-backup-restore-target-preflight'
    });
    try {
      await assertConnectedTarget(targetIdentityPool, targetDatabase);
      // pg_dump may omit the empty default public schema. Preserve template0's copy in that case.
      if (archiveContainsPublicSchema) {
        await targetIdentityPool.query('DROP SCHEMA IF EXISTS public CASCADE');
      }
    } finally {
      await targetIdentityPool.end();
    }

    runDocker(containerName, [
      'pg_restore', '--exit-on-error', '--no-owner', '--no-acl',
      '--host=127.0.0.1', '--username=keyos_test', `--dbname=${targetDatabase}`
    ], { input: dump, password, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

    targetPool = new Pool({
      connectionString: targetUrl.toString(),
      ssl: process.env.PGSSL === 'disable' ? false : undefined,
      max: 2,
      application_name: 'key-os-backup-restore-target'
    });
    // DROP DATABASE ... WITH (FORCE) below deliberately terminates any
    // remaining target-database sessions. pg-pool reports an idle-client
    // termination through its pool-level error event; handle that expected
    // teardown signal while still failing on errors during the acceptance.
    targetPool.on('error', error => {
      if (targetPoolTeardownStarted && error?.code === '57P01') return;
      console.error('Unexpected backup/restore target pool error:', error?.message || error);
      process.exitCode = 1;
    });
    await assertConnectedTarget(targetPool, targetDatabase);
    const [sourceManifest, targetManifest] = await Promise.all([
      snapshotDatabase(sourcePool),
      snapshotDatabase(targetPool)
    ]);
    assert.deepEqual(targetManifest, sourceManifest,
      'restored database must preserve schema objects, table contents, sequence state, extensions, database encoding and large objects');
    const schemaTables = targetManifest.tables.filter(table => table.schema === schema);
    assert.ok(schemaTables.length >= requiredTables.rowCount,
      'restored database must contain the full migrated application schema');

    console.log(
      `PASS: disposable PostgreSQL logical backup/restore; schemas=${targetManifest.schemas.length}; tables=${targetManifest.tables.length}; rows=${targetManifest.totalRows}; sequences=${targetManifest.sequences.length}; archiveBytes=${dump.length}`
    );
  } finally {
    targetPoolTeardownStarted = true;
    await targetPool?.end().catch(error => {
      console.error('WARNING: disposable restore pool shutdown failed:', error?.message || error);
      process.exitCode = 1;
    });
    await sourcePool.end().catch(() => {});
    if (databaseCreated) {
      await adminPool.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(targetDatabase)} WITH (FORCE)`).catch(error => {
        console.error('WARNING: disposable restore database cleanup failed:', error?.message || error);
        process.exitCode = 1;
      });
    }
    await adminPool.end().catch(() => {});
  }
}
