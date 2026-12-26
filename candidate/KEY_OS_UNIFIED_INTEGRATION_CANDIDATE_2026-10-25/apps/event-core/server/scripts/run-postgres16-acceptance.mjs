import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { assertLivePostgresTestTarget, validatePostgresTestTarget } from '../src/postgres-test-safety.mjs';
// The shared guard verifies the live host via `host(inet_server_addr()) AS server_address` before acceptance.

try {
  // Reject unsafe URLs before opening a database socket.
  validatePostgresTestTarget({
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
  const liveTarget = await assertLivePostgresTestTarget(client, {
    connectionString: process.env.KEY_OS_TEST_DATABASE_URL,
    allowDestructiveTests: process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS
  });
  console.log(`PREFLIGHT PASS: PostgreSQL 16; database=${liveTarget.database}; host=${liveTarget.host}; port=${liveTarget.port}; server address=${liveTarget.serverAddress}; client address=${liveTarget.clientAddress}; public schema has no objects.`);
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
