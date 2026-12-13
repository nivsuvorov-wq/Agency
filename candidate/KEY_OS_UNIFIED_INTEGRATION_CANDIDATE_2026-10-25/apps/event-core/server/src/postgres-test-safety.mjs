import { isIP } from 'node:net';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

function isLocalServerAddress(value) {
  if (typeof value !== 'string') return false;
  if (value === '127.0.0.1' || value === '::1') return true;
  if (isIP(value) !== 4) return false;
  const octets = value.split('.').map(Number);
  const [a, b] = octets;
  return a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168);
}

/**
 * Fail-closed configuration validation for the disposable PostgreSQL acceptance runner.
 * This validates intent only; the runner must still inspect the live database identity/version.
 */
export function validatePostgresTestTarget({ connectionString, allowDestructiveTests }) {
  if (allowDestructiveTests !== '1') {
    throw new Error('REFUSED: set KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 to confirm disposable test intent.');
  }
  if (typeof connectionString !== 'string' || !connectionString.trim()) {
    throw new Error('REFUSED: KEY_OS_TEST_DATABASE_URL is required.');
  }

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('REFUSED: KEY_OS_TEST_DATABASE_URL is not a valid URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('REFUSED: test target must use the PostgreSQL protocol.');
  }
  if (!LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error('REFUSED: test target host must be loopback (localhost/127.0.0.1/::1).');
  }

  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (database !== 'keyos_test') {
    throw new Error('REFUSED: database name must be exactly "keyos_test" (the disposable compose database).');
  }
  if (decodeURIComponent(url.username) !== 'keyos_test') {
    throw new Error('REFUSED: database user must be exactly "keyos_test".');
  }
  return { database, host: url.hostname, port: url.port || '5432' };
}

/**
 * Verify the connected server, not only the caller-supplied URL.
 * Shared by the safe runner and the acceptance harness so direct invocation
 * cannot bypass the live-target guard.
 */
export async function assertLivePostgresTestTarget(client, {
  connectionString,
  allowDestructiveTests
} = {}) {
  const target = validatePostgresTestTarget({ connectionString, allowDestructiveTests });
  if (!client || typeof client.query !== 'function') {
    throw new TypeError('postgres_test_client_required');
  }

  const identity = await client.query(`
    SELECT current_database() AS database,
           current_user AS username,
           current_setting('server_version_num')::int AS version_num,
           host(inet_server_addr()) AS server_address,\n           host(inet_client_addr()) AS client_address
  `);
  const row = identity.rows[0];
  if (row.database !== target.database || row.username !== 'keyos_test') {
    throw new Error('REFUSED: live database/user do not match the approved disposable target.');
  }
  if (row.version_num < 160000 || row.version_num >= 170000) {
    throw new Error(`REFUSED: PostgreSQL 16 required; server_version_num=${row.version_num}.`);
  }
  if (!isLocalServerAddress(row.server_address)) {
    throw new Error(`REFUSED: live TCP server address must be loopback or RFC1918 private (received ${row.server_address ?? 'null'}).`);
  }
  if (!isLocalServerAddress(row.client_address)) {
    throw new Error(`REFUSED: live TCP client address must be loopback or RFC1918 private (received ${row.client_address ?? 'null'}).`);
  }

  const publicObjects = await client.query(`
    SELECT
      (SELECT count(*)::int FROM pg_catalog.pg_class c
       JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
       WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')) AS relations,
      (SELECT count(*)::int FROM pg_catalog.pg_proc p
       JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='public') AS routines,
      (SELECT count(*)::int FROM pg_catalog.pg_type t
       JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace
       WHERE n.nspname='public' AND t.typtype IN ('c','d','e','r')) AS types,
      (SELECT count(*)::int FROM pg_catalog.pg_extension e
       JOIN pg_catalog.pg_namespace n ON n.oid=e.extnamespace
       WHERE n.nspname='public') AS extensions
  `);
  const objects = publicObjects.rows[0];
  const totalObjects = objects.relations + objects.routines + objects.types + objects.extensions;
  if (totalObjects !== 0) {
    throw new Error(`REFUSED: public schema is not empty (relations=${objects.relations}, routines=${objects.routines}, types=${objects.types}, extensions=${objects.extensions}). Use a fresh disposable database.`);
  }

  const staleSchemas = await client.query(`
    SELECT schema_name FROM information_schema.schemata
    WHERE schema_name LIKE 'keyos_it_%'
  `);
  if (staleSchemas.rowCount !== 0) {
    throw new Error(`REFUSED: found ${staleSchemas.rowCount} stale keyos_it_* schema(s). Inspect and recreate the disposable database.`);
  }
  return { ...target, serverAddress: row.server_address, clientAddress: row.client_address, versionNum: row.version_num };
}
