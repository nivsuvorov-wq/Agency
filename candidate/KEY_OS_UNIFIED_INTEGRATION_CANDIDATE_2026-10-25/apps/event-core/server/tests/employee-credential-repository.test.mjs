import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';

const actorId = '00000000-0000-4000-8000-000000000001';
const userId = '00000000-0000-4000-8000-000000000002';
const phc = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$SGFzaA';
const allow = () => true;
const config = {
  hashPassword: async () => phc,
  passwordPolicy: async value => value.length >= 12,
  authorizeProvisionEmployee: allow,
  authorizeIssueActivationToken: allow,
  authorizeIssuePasswordResetToken: allow,
  authorizeIssueTemporaryPassword: allow,
  authorizeDeactivateEmployee: allow
};
const empty = () => ({ rows: [], rowCount: 0 });
function poolFor(handler) {
  const calls = [];
  return {
    calls,
    async query(sql, values) { calls.push({ sql, values }); return handler(sql, values); },
    async connect() {
      return {
        async query(sql, values) { calls.push({ sql, values }); return handler(sql, values); },
        release() {}
      };
    }
  };
}

test('credential repository requires a hasher, explicit password policy and named action policies', () => {
  const pool = poolFor(empty);
  assert.throws(() => createEmployeeCredentialRepository({ pool }), /argon2id_hasher_and_explicit_password_policy_required/);
  assert.throws(() => createEmployeeCredentialRepository({ pool, hashPassword: async () => phc, passwordPolicy: allow }), /explicit_employee_auth_policy_required/);
});

test('provisioning creates an immutable assigned username without requiring an email address', async () => {
  const pool = poolFor(async sql => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('SELECT id, role, active FROM key_users')) return { rows: [{ id: actorId, role: 'admin', active: true }], rowCount: 1 };
    if (sql.includes('FROM key_user_credentials AS c')) return empty();
    if (sql.includes('INSERT INTO key_users')) return { rows: [{ id: userId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_user_credentials')) return empty();
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({ pool, ...config });
  const result = await repo.provisionEmployee({
    actorId, username: 'agent.one', displayName: 'Agent One', role: 'agent',
    idempotencyKey: 'provision-1', requestId: 'request-1'
  });
  assert.deepEqual(result, { duplicate: false, userId, username: 'agent.one' });
  const userInsert = pool.calls.find(call => call.sql.includes('INSERT INTO key_users'));
  assert.equal(userInsert.values[0], null);
});

test('activation and reset tokens are hashed and returned only once', async () => {
  const tokenId = '00000000-0000-4000-8000-000000000003';
  const pool = poolFor(async (sql, values) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('WHERE id = ANY($1::uuid[])')) return { rows: [{ id: actorId, role: 'admin', active: true }, { id: userId, role: 'agent', active: true }], rowCount: 2 };
    if (sql.includes('SELECT activated_at FROM key_user_credentials')) return { rows: [{ activated_at: null }], rowCount: 1 };
    if (sql.includes('SELECT now()')) return { rows: [{ current_time: new Date('2026-11-01T20:00:00Z') }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_activation_tokens')) return empty();
    if (sql.includes('INSERT INTO key_user_activation_tokens')) {
      assert.match(values[2], /^[a-f0-9]{64}$/);
      return { rows: [{ id: tokenId, expires_at: new Date('2026-11-02T20:00:00Z') }], rowCount: 1 };
    }
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({ pool, ...config });
  const result = await repo.issueActivationToken({
    actorId, userId, expiresAt: '2026-11-02T20:00:00Z', requestId: 'activation-1'
  });
  assert.match(result.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(JSON.stringify(pool.calls).includes(result.token), false);
});

test('invalid token is rejected before password hashing', async () => {
  let hashes = 0;
  const pool = poolFor(async sql => {
    if (sql.includes('FROM key_user_activation_tokens')) return empty();
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({
    pool, ...config, hashPassword: async () => { hashes += 1; return phc; }
  });
  await assert.rejects(
    repo.activateAccount({ token: 'A'.repeat(43), password: 'long-enough-value', requestId: 'bad-token' }),
    error => error?.status === 401
  );
  assert.equal(hashes, 0);
});


test('temporary-password provisioning hashes the generated secret and marks first-login state', async () => {
  const expiry = new Date('2026-12-27T12:00:00Z');
  const pool = poolFor(async (sql, values) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('SELECT id, role, active FROM key_users')) return { rows: [{ id: actorId, role: 'admin', active: true }], rowCount: 1 };
    if (sql.includes('FROM key_user_credentials AS c')) return empty();
    if (sql.includes('INSERT INTO key_users')) return { rows: [{ id: userId }], rowCount: 1 };
    if (sql.includes('INSERT INTO key_user_credentials')) return empty();
    if (sql.includes('UPDATE key_user_credentials') && sql.includes('must_change_password=true')) {
      assert.equal(values[1], phc);
      assert.equal(values[2], actorId);
      assert.match(values[3], /:temporary$/);
      return { rows: [{ temporary_password_expires_at: expiry }], rowCount: 1 };
    }
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool,
    ...config,
    hashPassword: async (password, context) => {
      assert.equal(context, undefined);
      assert.equal(password.length, 43);
      return phc;
    },
    passwordPolicy: async (password, context) => {
      assert.equal(context.purpose, 'temporary_password');
      assert.equal(context.role, 'agent');
      return password.length >= 12;
    }
  });
  const result = await repo.provisionEmployeeWithTemporaryPassword({
    actorId, username: 'agent.temp', displayName: 'Temporary Agent', role: 'agent',
    idempotencyKey: 'temp-provision-1', requestId: 'temp-provision-request'
  });
  assert.equal(result.duplicate, false);
  assert.equal(result.userId, userId);
  assert.equal(result.temporaryPassword.length, 43);
  assert.equal(result.expiresAt.toISOString(), expiry.toISOString());
  assert.equal(JSON.stringify(pool.calls).includes(result.temporaryPassword), false);
});

test('temporary-password reissue rotates the hash, revokes sessions and invalidates outstanding challenges', async () => {
  const expiry = new Date('2026-12-27T12:00:00Z');
  const pool = poolFor(async (sql, values) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('WHERE c.username_normalized=lower($1)')) return { rows: [{ id: userId }], rowCount: 1 };
    if (sql.includes('SELECT id, role, active FROM key_users WHERE id = ANY($1::uuid[])')) {
      assert.deepEqual(values[0], [actorId, userId], 'actor and target employee locks use stable sorted order');
      return { rows: [
        { id: actorId, role: 'admin', active: true },
        { id: userId, role: 'agent', active: true }
      ], rowCount: 2 };
    }
    if (sql.includes('SELECT version FROM key_user_credentials WHERE user_id=$1 FOR UPDATE')) {
      return { rows: [{ version: 3 }], rowCount: 1 };
    }
    if (sql.includes('UPDATE key_user_credentials') && sql.includes('must_change_password=true')) {
      assert.equal(values[1], phc);
      assert.equal(values[2], actorId);
      assert.equal(values[4], 3);
      return { rows: [{ temporary_password_expires_at: expiry }], rowCount: 1 };
    }
    if (sql.includes('UPDATE key_sessions')) return empty();
    if (sql.includes('UPDATE key_user_auth_challenges')) return empty();
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool,
    ...config,
    passwordPolicy: async (_password, context) => context.purpose === 'temporary_password' && context.role === 'agent'
  });
  const result = await repo.issueTemporaryPassword({
    actorId, username: 'agent.temp', requestId: 'temp-reissue-request'
  });
  assert.equal(result.userId, userId);
  assert.equal(result.temporaryPassword.length, 43);
  assert.equal(result.expiresAt.toISOString(), expiry.toISOString());
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_sessions')), true);
  assert.equal(pool.calls.some(call => call.sql.includes("purpose='first_login_change'")), true);
});


test('deactivation rejects self before opening a database transaction', async () => {
  const pool = poolFor(async () => { throw new Error('database_must_not_be_touched'); });
  const repo = createEmployeeCredentialRepository({ pool, ...config });
  await assert.rejects(
    repo.deactivateEmployee({ actorId, userId: actorId, requestId: 'self-deactivation' }),
    error => error?.status === 403
  );
  assert.deepEqual(pool.calls, []);
});

test('active-admin offboarding serializes the admin count before changing an admin account', async () => {
  const secondAdminId = '00000000-0000-4000-8000-000000000003';
  const pool = poolFor(async (sql) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('SELECT id, role, active FROM key_users')) {
      return { rows: [
        { id: actorId, role: 'admin', active: true },
        { id: secondAdminId, role: 'admin', active: true }
      ], rowCount: 2 };
    }
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('SELECT count(*)::int AS active_admin_count')) {
      return { rows: [{ active_admin_count: 2 }], rowCount: 1 };
    }
    if (sql.includes('UPDATE key_users SET active=false')) return empty();
    if (sql.includes('WITH changed AS')) return empty();
    if (sql.includes('UPDATE key_user_activation_tokens')) return empty();
    if (sql.includes('UPDATE key_user_auth_challenges')) return empty();
    if (sql.includes('INSERT INTO key_audit_events')) return empty();
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({ pool, ...config });
  const result = await repo.deactivateEmployee({
    actorId, userId: secondAdminId, requestId: 'admin-deactivation'
  });
  assert.equal(result.deactivated, true);
  const sql = pool.calls.map(call => call.sql);
  const rowLock = sql.findIndex(value => value.includes('ORDER BY id FOR UPDATE'));
  const invariantLock = sql.findIndex(value => value.includes('pg_advisory_xact_lock') &&
    value.includes('key-os:admin-deactivation-invariant'));
  const count = sql.findIndex(value => value.includes('active_admin_count'));
  assert.ok(rowLock >= 0 && invariantLock > rowLock && count > invariantLock,
    'row locks precede the transaction advisory lock, which precedes the invariant count');
  assert.equal(sql.some(value => value.includes('UPDATE key_users SET active=false')), true);
});
