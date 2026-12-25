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

test('activation password policy receives the locked target role', async () => {
  const tokenId = '00000000-0000-4000-8000-000000000003';
  let policyContext;
  const pool = poolFor(async (sql) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('FROM key_user_activation_tokens AS t')) return { rows: [{ id: tokenId, user_id: userId, role: 'agent' }], rowCount: 1 };
    if (sql.includes('SELECT id, role, active FROM key_users')) return { rows: [{ id: userId, role: 'agent', active: true }], rowCount: 1 };
    if (sql.includes('SELECT activated_at FROM key_user_credentials')) return { rows: [{ activated_at: null }], rowCount: 1 };
    if (sql.includes('FROM key_user_activation_tokens') && sql.includes('FOR UPDATE')) return { rows: [{ id: tokenId, user_id: userId, purpose: 'activation' }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_credentials')) return { rows: [{ user_id: userId }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_activation_tokens')) return { rows: [{ id: tokenId }], rowCount: 1 };
    if (sql.includes('WITH changed AS')) return empty();
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool, ...config,
    passwordPolicy: async (_password, context) => {
      policyContext = context;
      return context.role === 'agent' && context.purpose === 'activation';
    }
  });
  const result = await repo.activateAccount({ token: 'A'.repeat(43), password: 'a-valid-agent-password', requestId: 'activation-role-policy' });
  assert.equal(result.changed, true);
  assert.deepEqual(policyContext, { purpose: 'activation', role: 'agent' });
});

test('activation rejects if the target role changes after token lookup', async () => {
  const tokenId = '00000000-0000-4000-8000-000000000004';
  let policyContext;
  const pool = poolFor(async (sql) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('FROM key_user_activation_tokens AS t')) {
      return { rows: [{ id: tokenId, user_id: userId, role: 'agent' }], rowCount: 1 };
    }
    if (sql.includes('SELECT id, role, active FROM key_users')) {
      return { rows: [{ id: userId, role: 'manager', active: true }], rowCount: 1 };
    }
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool, ...config,
    passwordPolicy: async (_password, context) => {
      policyContext = context;
      return true;
    }
  });
  await assert.rejects(
    repo.activateAccount({
      token: 'B'.repeat(43),
      password: 'a-valid-agent-password',
      requestId: 'activation-role-change'
    }),
    error => error?.status === 401
  );
  assert.deepEqual(policyContext, { purpose: 'activation', role: 'agent' });
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_user_credentials')), false);
});

test('provisioning authorization denial rolls back before inserting an employee', async () => {
  const pool = poolFor(async sql => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('SELECT id, role, active FROM key_users WHERE id=$1 FOR SHARE')) {
      return { rows: [{ id: actorId, role: 'manager', active: true }], rowCount: 1 };
    }
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool, ...config,
    authorizeProvisionEmployee: async ({ actor, employee }) =>
      actor.role === 'manager' && employee.role === 'agent' && false
  });
  await assert.rejects(
    repo.provisionEmployee({
      actorId, username: 'agent.denied', displayName: 'Denied Agent', role: 'agent',
      idempotencyKey: 'provision-denied', requestId: 'request-denied'
    }),
    error => error?.status === 403
  );
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_users')), false);
  assert.equal(pool.calls.some(call => call.sql === 'ROLLBACK'), true);
});

test('activation token issuance rejects unauthorized actor before token persistence', async () => {
  const pool = poolFor(async sql => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('pg_advisory_xact_lock')) return empty();
    if (sql.includes('WHERE id = ANY($1::uuid[])')) {
      return { rows: [
        { id: actorId, role: 'agent', active: true },
        { id: userId, role: 'agent', active: true }
      ], rowCount: 2 };
    }
    if (sql.includes('SELECT activated_at FROM key_user_credentials')) {
      return { rows: [{ activated_at: null }], rowCount: 1 };
    }
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({
    pool, ...config,
    authorizeIssueActivationToken: async ({ actor, target, purpose }) =>
      actor.role === 'manager' && target.role === 'agent' && purpose === 'activation'
  });
  await assert.rejects(
    repo.issueActivationToken({
      actorId, userId, expiresAt: '2026-11-02T20:00:00Z', requestId: 'activation-denied'
    }),
    error => error?.status === 403
  );
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_user_activation_tokens')), false);
});

test('deactivation disables the employee and revokes sessions and outstanding tokens', async () => {
  const pool = poolFor(async sql => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('WHERE id = ANY($1::uuid[])')) {
      return { rows: [
        { id: actorId, role: 'manager', active: true },
        { id: userId, role: 'agent', active: true }
      ], rowCount: 2 };
    }
    if (sql.includes('UPDATE key_users SET active=false')) return empty();
    if (sql.includes('WITH changed AS')) return { rows: [{ entity_id: userId }, { entity_id: userId }], rowCount: 2 };
    if (sql.includes('UPDATE key_user_activation_tokens') && sql.includes('RETURNING id')) {
      return { rows: [{ id: '00000000-0000-4000-8000-000000000003' }], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO key_audit_events')) return empty();
    throw new Error('unexpected_query:' + sql);
  });
  const repo = createEmployeeCredentialRepository({ pool, ...config });
  const result = await repo.deactivateEmployee({ actorId, userId, requestId: 'deactivate-agent-1' });
  assert.deepEqual(result, { deactivated: true, revokedSessions: 2, revokedTokens: 1 });
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_users SET active=false')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('WITH changed AS')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_user_activation_tokens')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_audit_events')), true);
});
