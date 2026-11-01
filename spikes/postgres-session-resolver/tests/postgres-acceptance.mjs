import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { createPostgresSessionResolver } from '../postgres-session-resolver.mjs';
import { createPostgresUserLoader } from '../postgres-user-loader.mjs';
import { createPrincipalResolver } from '../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs';

const connectionString = process.env.KEY_OS_TEST_DATABASE_URL;
if (!connectionString || process.env.KEY_OS_ALLOW_DESTRUCTIVE_TESTS !== '1') {
  throw new Error('REFUSED: configure an explicitly disposable PostgreSQL database and KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1');
}
const url = new URL(connectionString);
if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') throw new Error('REFUSED: PostgreSQL URL required');
if (!['127.0.0.1', '::1', 'localhost'].includes(url.hostname)) throw new Error('REFUSED: test database must be loopback');
if (decodeURIComponent(url.username) !== 'keyos_session_test' || url.pathname !== '/keyos_session_test') {
  throw new Error('REFUSED: unexpected disposable database or user');
}

const client = new Client({ connectionString, application_name: 'key-os-session-spike' });
const schema = `keyos_session_${randomUUID().replaceAll('-', '')}`;
let created = false;

function token() { return randomBytes(32).toString('base64url'); }
function hash(value) { return createHash('sha256').update(value).digest('hex'); }

try {
  await client.connect();
  const version = await client.query('SHOW server_version_num');
  const versionNum = Number(version.rows[0].server_version_num);
  assert.ok(versionNum >= 160000 && versionNum < 170000, 'PostgreSQL 16 required');

  await client.query(`CREATE SCHEMA "${schema}"`);
  created = true;
  await client.query(`SET search_path TO "${schema}", public`);
  await client.query(`
    CREATE TABLE key_users (
      id uuid PRIMARY KEY,
      email text NOT NULL,
      role text NOT NULL,
      active boolean NOT NULL DEFAULT true
    )
  `);
  const migration = await readFile(new URL('../010_server_sessions.sql', import.meta.url), 'utf8');
  await client.query(migration);

  const userId = randomUUID();
  await client.query(
    'INSERT INTO key_users (id, email, role, active) VALUES ($1, $2, $3, true)',
    [userId, 'session-spike@example.test', 'agent']
  );
  const pool = { query: (sql, values) => client.query(sql, values) };
  const resolve = createPostgresSessionResolver({ pool, idleTimeoutSeconds: 60 });
  const loadUser = createPostgresUserLoader({ pool });
  const resolvePrincipal = createPrincipalResolver({ resolveSession: resolve, loadUser });

  const validToken = token();
  await client.query(
    "INSERT INTO key_sessions (user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at) VALUES ($1, $2, $3, now() + interval '1 hour', now() + interval '30 minutes')",
    [userId, hash(validToken), hash(token())]
  );
  const valid = await resolve({ headers: { cookie: `__Host-key_os_session=${validToken}` } });
  assert.deepEqual(valid, { userId, sessionIdHash: hash(validToken) });
  const principal = await resolvePrincipal({ headers: { cookie: `__Host-key_os_session=${validToken}`, 'x-user-id': randomUUID(), 'x-role': 'admin' } });
  assert.deepEqual(principal, { userId, role: 'agent', active: true, authMethod: 'server-session', sessionIdHash: hash(validToken) });
  assert.equal(Object.isFrozen(principal), true);

  const revokedToken = token();
  await client.query(
    "INSERT INTO key_sessions (user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at, revoked_at) VALUES ($1, $2, $3, now() + interval '1 hour', now() + interval '30 minutes', now())",
    [userId, hash(revokedToken), hash(token())]
  );
  assert.equal(await resolve({ headers: { cookie: `__Host-key_os_session=${revokedToken}` } }), null);

  const expiredToken = token();
  await client.query(
    "INSERT INTO key_sessions (user_id, token_hash, csrf_token_hash, created_at, expires_at, idle_expires_at) VALUES ($1, $2, $3, now() - interval '10 minutes', now() - interval '1 minute', now() - interval '2 minutes')",
    [userId, hash(expiredToken), hash(token())]
  );
  assert.equal(await resolve({ headers: { cookie: `__Host-key_os_session=${expiredToken}` } }), null);

  await assert.rejects(
    client.query(
      "INSERT INTO key_sessions (user_id, token_hash, csrf_token_hash, created_at, expires_at, idle_expires_at) VALUES ($1, $2, $3, now(), now() - interval '1 minute', now() - interval '1 minute')",
      [userId, hash(token()), hash(token())]
    ),
    error => error.code === '23514'
  );

  await client.query('UPDATE key_users SET active=false WHERE id=$1', [userId]);
  assert.equal(await resolve({ headers: { cookie: `__Host-key_os_session=${validToken}` } }), null);
  console.log('PASS: PostgreSQL 16 session, authoritative user lookup and trusted principal checks');
} finally {
  if (created) await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
  await client.end().catch(() => {});
}
