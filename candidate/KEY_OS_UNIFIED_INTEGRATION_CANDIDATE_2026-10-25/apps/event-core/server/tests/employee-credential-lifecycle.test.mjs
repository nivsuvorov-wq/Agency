import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createEmployeeCredentialRepository } from '../src/employee-credential-repository.mjs';

const adminId = '00000000-0000-4000-8000-000000000001';
const userId = '00000000-0000-4000-8000-000000000002';
const tokenId = '00000000-0000-4000-8000-000000000003';
const phc = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$SGFzaA';
const allow = () => true;
const options = {
  hashPassword: async () => phc,
  passwordPolicy: async value => value.length >= 12,
  authorizeProvisionEmployee: allow,
  authorizeIssueActivationToken: allow,
  authorizeIssuePasswordResetToken: allow,
  authorizeIssueTemporaryPassword: allow,
  authorizeDeactivateEmployee: allow
};
const hash = value => createHash('sha256').update(value).digest('hex');
const empty = () => ({ rows: [], rowCount: 0 });
function poolFor(handler) {
  const calls = [];
  return {
    calls,
    async query(sql, values) { calls.push({ sql, values }); return handler(sql, values, false); },
    async connect() {
      return {
        async query(sql, values) { calls.push({ sql, values }); return handler(sql, values, true); },
        release() {}
      };
    }
  };
}

test('activation consumes a one-time token, stores only an Argon2id PHC hash and revokes sessions', async () => {
  const rawToken = 'B'.repeat(43);
  const tokenHash = hash(rawToken);
  let storedHash;
  const pool = poolFor(async (sql, values) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('SELECT t.id, t.user_id, u.role') && sql.includes('FROM key_user_activation_tokens')) {
      assert.equal(values[0], tokenHash);
      assert.ok(['activation', 'password_reset'].includes(values[1]));
      return { rows: [{ id: tokenId, user_id: userId, role: 'agent' }], rowCount: 1 };
    }
    if (sql.includes('FROM key_user_activation_tokens') && sql.includes('SELECT id')) {
      assert.deepEqual(values.slice(-2), [tokenHash, 'activation']);
      return { rows: [{ id: tokenId, user_id: userId, purpose: 'activation', role: 'agent' }], rowCount: 1 };
    }
    if (sql.includes('SELECT id, role, active FROM key_users')) return { rows: [{ id: userId, role: 'agent', active: true }], rowCount: 1 };
    if (sql.includes('SELECT activated_at FROM key_user_credentials')) return { rows: [{ activated_at: null }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_credentials')) {
      storedHash = values[1];
      assert.equal(values[0], userId);
      assert.equal(values[2], userId);
      return { rows: [{ user_id: userId }], rowCount: 1 };
    }
    if (sql.includes('UPDATE key_user_activation_tokens')) return { rows: [{ id: tokenId }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_auth_challenges')) return empty();
    if (sql.includes('WITH changed AS')) return empty();
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({ pool, ...options });
  const result = await repo.activateAccount({
    token: rawToken, password: 'correct-horse-battery', requestId: 'activate-1'
  });
  assert.deepEqual(result, { changed: true, userId, revokedSessions: 0 });
  assert.equal(storedHash, phc);
  assert.equal(JSON.stringify(pool.calls).includes(rawToken), false);
  assert.equal(JSON.stringify(pool.calls).includes('correct-horse-battery'), false);
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});

test('password reset uses its own token purpose and revokes every active session', async () => {
  const rawToken = 'C'.repeat(43);
  const tokenHash = hash(rawToken);
  const pool = poolFor(async (sql, values) => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('FROM key_user_activation_tokens') && sql.includes('SELECT t.id') && values[1] === 'password_reset') {
      assert.deepEqual(values, [tokenHash, 'password_reset']);
      return { rows: [{ id: tokenId, user_id: userId, purpose: 'password_reset', role: 'agent' }], rowCount: 1 };
    }
    if (sql.includes('FROM key_user_activation_tokens') && sql.includes('SELECT id, user_id, purpose') && sql.includes('FOR UPDATE')) {
      return { rows: [{ id: tokenId, user_id: userId, purpose: 'password_reset' }], rowCount: 1 };
    }
    if (sql.includes('SELECT id, role, active FROM key_users')) return { rows: [{ id: userId, role: 'agent', active: true }], rowCount: 1 };
    if (sql.includes('SELECT activated_at FROM key_user_credentials')) return { rows: [{ activated_at: new Date('2026-10-30T10:00:00Z') }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_credentials')) return { rows: [{ user_id: userId }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_activation_tokens')) return { rows: [{ id: tokenId }], rowCount: 1 };
    if (sql.includes('WITH changed AS')) return { rows: [{ entity_id: 'session-1' }, { entity_id: 'session-2' }], rowCount: 2 };
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({ pool, ...options });
  const result = await repo.completePasswordReset({
    token: rawToken, password: 'another-correct-passphrase', requestId: 'reset-1'
  });
  assert.equal(result.changed, true);
  assert.equal(result.revokedSessions, 2);
});

test('employee offboarding revokes sessions and outstanding activation/reset tokens atomically', async () => {
  const pool = poolFor(async sql => {
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return empty();
    if (sql.includes('WHERE id = ANY($1::uuid[])')) {
      return { rows: [{ id: adminId, role: 'admin', active: true }, { id: userId, role: 'agent', active: true }], rowCount: 2 };
    }
    if (sql.includes('UPDATE key_users SET active=false')) return empty();
    if (sql.includes('WITH changed AS')) return { rows: [{ entity_id: 'session-1' }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_activation_tokens')) return { rows: [{ id: tokenId }], rowCount: 1 };
    if (sql.includes('UPDATE key_user_auth_challenges')) return empty();
    if (sql.includes("auth.employee.deactivated")) return empty();
    throw new Error('unexpected_query');
  });
  const repo = createEmployeeCredentialRepository({ pool, ...options });
  const result = await repo.deactivateEmployee({ actorId: adminId, userId, requestId: 'offboard-1' });
  assert.deepEqual(result, { deactivated: true, revokedSessions: 1, revokedTokens: 1, revokedFirstLoginChallenges: 0 });
  assert.equal(pool.calls.at(-1).sql, 'COMMIT');
});
