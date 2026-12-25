import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createEmployeeLoginRuntime } from '../src/employee-login-runtime.mjs';

const userId = '00000000-0000-4000-8000-000000000001';
const sessionToken = 'S'.repeat(43);
const csrfToken = 'C'.repeat(43);
const csrfHash = createHash('sha256').update(csrfToken).digest('hex');
const origin = 'https://crm.example.test';

function fakePool() {
  const calls = [];
  const pool = {
    calls,
    async query(sql, values = []) {
      calls.push({ source: 'pool', sql, values });
      if (sql.includes('UPDATE key_sessions AS s')) {
        return { rowCount: 1, rows: [{ user_id: userId }] };
      }
      if (sql.includes('SELECT id, role, active FROM key_users')) {
        return { rowCount: 1, rows: [{ id: userId, role: 'agent', active: true }] };
      }
      if (sql.includes('SELECT s.csrf_token_hash')) {
        return { rowCount: 1, rows: [{ csrf_token_hash: csrfHash }] };
      }
      if (sql.includes('FROM key_user_activation_tokens AS t')) {
        return { rowCount: 0, rows: [] };
      }
      throw new Error('unexpected_pool_query');
    },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ source: 'client', sql, values });
          if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
          if (sql.includes('WITH stale AS')) return { rowCount: 0, rows: [] };
          if (sql.includes('INSERT INTO key_login_rate_limit_buckets')) {
            return { rowCount: 1, rows: [{ blocked_until: null }] };
          }
          throw new Error('unexpected_client_query');
        },
        release() {}
      };
    }
  };
  return pool;
}

const options = pool => ({
  pool,
  argon2Parameters: {
    memoryCostKiB: 8192, timeCost: 1, parallelism: 1,
    hashLength: 32, saltLength: 16
  },
  rateLimitPolicy: {
    hmacSecret: 'runtime-test-only-hmac-secret-at-least-32-bytes',
    windowSeconds: 60, maxAttempts: 3, blockSeconds: 120,
    retentionSeconds: 3600, pruneBatchSize: 100
  },
  sessionPolicy: { idleTimeoutSeconds: 60, absoluteLifetimeSeconds: 3600 },
  allowedOrigins: [origin],
  maxLoginBodyBytes: 4096,
  resolveTrustedClientKey: async () => 'trusted-socket-key',
  isCommonOrCompromised: async () => false
});

test('runtime requires explicit canonical database, crypto, rate, session and HTTP configuration', async () => {
  await assert.rejects(createEmployeeLoginRuntime(), /canonical_event_core_postgres_pool_required/);
  const pool = fakePool();
  await assert.rejects(createEmployeeLoginRuntime({
    ...options(pool), argon2Parameters: undefined
  }), /explicit_argon2id_runtime_parameters_required/);
  await assert.rejects(createEmployeeLoginRuntime({
    ...options(pool), sessionPolicy: undefined
  }), /explicit_session_policy_required/);
});

test('runtime composes session principal, Origin/CSRF verifier and cleanup over one canonical pool', async () => {
  const pool = fakePool();
  const otherPool = fakePool();
  const runtime = await createEmployeeLoginRuntime({
    ...options(pool),
    rateLimitPolicy: { ...options(pool).rateLimitPolicy, pool: otherPool },
    sessionPolicy: { ...options(pool).sessionPolicy, pool: otherPool }
  });

  const principal = await runtime.resolvePrincipal({
    method: 'GET',
    headers: { cookie: '__Host-key_os_session=' + sessionToken }
  });
  assert.equal(await runtime.authorizeAction(principal, 'task.status.complete'), true);
  assert.equal(await runtime.authorizeAction(principal, 'lead.assign'), false);
  assert.equal(await runtime.authorizeAction({ ...principal, role: 'manager' }, 'lead.assign'), true);
  assert.equal(await runtime.authorizeAction({ ...principal, role: 'admin' }, 'interaction.record_and_followup'), false);
  assert.equal((await runtime.handleMfaRequest()).status, 404);
  assert.deepEqual((await runtime.handleMfaRequest()).body, { error: 'mfa_deferred' });

  assert.deepEqual(principal, {
    userId, role: 'agent', active: true,
    authMethod: 'server-session',
    sessionIdHash: createHash('sha256').update(sessionToken).digest('hex')
  });

  assert.equal(await runtime.verifyMutationRequest({
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-csrf-token': csrfToken
    }
  }, principal), true);

  assert.equal((await runtime.handleLoginRequest({
    method: 'POST',
    url: '/api/auth/login',
    headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
    body: { username: 'agent.one', password: 'password' },
    bodyBytes: 40,
    requestId: 'request-1'
  })).status, 403);

  const activationResponse = await runtime.handleCredentialCompletion({
    method: 'POST',
    url: '/api/auth/activate',
    headers: { origin, 'content-type': 'application/json' },
    body: { token: 'A'.repeat(43), password: 'correct-horse-battery' },
    bodyBytes: 80,
    requestId: 'activation-request-1',
    remoteAddress: '127.0.0.1'
  });
  assert.equal(activationResponse.status, 400, 'unknown one-time token is rejected without creating a session');
  assert.equal(activationResponse.headers['set-cookie'], undefined, 'activation never issues a normal session');
  assert.ok(pool.calls.some(call => call.sql.includes('INSERT INTO key_login_rate_limit_buckets')),
    'activation attempts use the shared PostgreSQL abuse limiter');
  assert.ok(pool.calls.some(call => call.sql.includes('FROM key_user_activation_tokens AS t')),
    'activation uses the canonical one-time credential repository');

  assert.deepEqual(await runtime.cleanupExpiredLoginBuckets(), { deletedCount: 0 });
  assert.ok(pool.calls.some(call => call.sql.includes('UPDATE key_sessions AS s')));
  assert.ok(pool.calls.some(call => call.sql.includes('SELECT id, role, active FROM key_users')));
  assert.ok(pool.calls.some(call => call.sql.includes('SELECT s.csrf_token_hash')));
  assert.ok(pool.calls.some(call => call.sql.includes('WITH stale AS')));
  assert.equal(otherPool.calls.length, 0, 'policy objects cannot replace the canonical pool');
  assert.equal(typeof runtime.handleCredentialCompletion, 'function');
});
