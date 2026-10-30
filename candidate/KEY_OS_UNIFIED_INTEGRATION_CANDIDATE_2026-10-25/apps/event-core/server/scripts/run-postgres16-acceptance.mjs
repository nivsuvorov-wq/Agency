import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';

let target;
try {
  target = validatePostgresTestTarget({
    connectionString: process.env.KEY_OS_TEST_DATABASE_URL,
    allowDestructiveTests: process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS
  });
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

let pg;
try {
  pg = await import('pg');
} catch {
  console.error('REFUSED: package "pg" is not installed. Run npm install in apps/event-core/server first.');
  process.exit(2);
}

const client = new pg.Client({
  connectionString: process.env.KEY_OS_TEST_DATABASE_URL,
  ssl: process.env.PGSSL === 'disable' ? false : undefined,
  connectionTimeoutMillis: 5000,
  application_name: 'key-os-postgres16-preflight'
});
try {
  await client.connect();
  const identity = await client.query(`
    SELECT current_database() AS database,
           current_user AS username,
           current_setting('server_version_num')::int AS version_num,
           host(inet_server_addr()) AS server_address
  `);
  const row = identity.rows[0];
  if (row.database !== 'keyos_test' || row.username !== 'keyos_test') {
    throw new Error('REFUSED: live database/user do not match the approved disposable target.');
  }
  if (row.version_num < 160000 || row.version_num >= 170000) {
    throw new Error(`REFUSED: PostgreSQL 16 required; server_version_num=${row.version_num}.`);
  }
  if (row.server_address && !['127.0.0.1', '::1'].includes(row.server_address)) {
    throw new Error(`REFUSED: live server address is not loopback (${row.server_address}).`);
  }
  const publicTables = await client.query(`
    SELECT count(*)::int AS n
    FROM pg_catalog.pg_tables
    WHERE schemaname = 'public'
  `);
  if (publicTables.rows[0].n !== 0) {
    throw new Error(`REFUSED: public schema is not empty (${publicTables.rows[0].n} tables). Use a fresh disposable database.`);
  }
  const staleSchemas = await client.query(`
    SELECT schema_name FROM information_schema.schemata
    WHERE schema_name LIKE 'keyos_it_%'
  `);
  if (staleSchemas.rowCount !== 0) {
    throw new Error(`REFUSED: found ${staleSchemas.rowCount} stale keyos_it_* schema(s). Inspect and recreate the disposable database.`);
  }
  console.log(`PREFLIGHT PASS: PostgreSQL 16; database=${target.database}; host=${target.host}; port=${target.port}; public schema empty.`);
} catch (error) {
  console.error(error?.message || error);
  process.exitCode = 2;
} finally {
  await client.end().catch(() => {});
}
if (process.exitCode) process.exit(process.exitCode);

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const result = spawnSync(process.execPath, ['tests/postgres-acceptance.mjs'], {
  cwd: serverRoot,
  env: process.env,
  stdio: 'inherit'
});
if (result.error) {
  console.error(`Could not start PostgreSQL acceptance suite: ${result.error.message}`);
  process.exit(2);
}
process.exit(result.status ?? 1);
