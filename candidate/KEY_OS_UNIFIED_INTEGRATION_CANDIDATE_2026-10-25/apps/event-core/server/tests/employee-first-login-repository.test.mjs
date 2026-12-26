import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createEmployeeFirstLoginRepository } from '../src/employee-first-login-repository.mjs';

const userId = randomUUID();
const challengeId = randomUUID();
const token = 'T'.repeat(43);
const phc = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$SGFzaA';
const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

function fakePool({ poolQuery = async () => ({ rows: [], rowCount: 0 }), clientQuery = async () => ({ rows: [], rowCount: 0 }) } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ scope: 'client', sql, values });
      return clientQuery(sql, values);
    },
    release() {}
  };
  return {
    calls,
    async query(sql, values = []) {
      calls.push({ scope: 'pool', sql, values });
      return poolQuery(sql, values);
    },
    async connect() { return client; }
  };
}

test('issues a short-lived first-login challenge as a hash bound to the current credential version', async () => {
  const pool = fakePool({
    clientQuery: async (sql, values) => {
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
      if (sql.includes('FROM key_users AS u') && sql.includes('FOR UPDATE OF u, c')) {
        return { rows: [{
          id: userId, active: true, must_change_password: true,
          temporary_password_expires_at: new Date(Date.now() + 3600000),
          temporary_password_valid: true, version: 4
        }], rowCount: 1 };
      }
      if (sql.includes('UPDATE key_user_auth_challenges') && sql.includes("purpose='first_login_change'")) return { rows: [], rowCount: 0 };
      if (sql.includes('INSERT INTO key_user_auth_challenges')) return { rows: [{ expires_at: expiresAt }], rowCount: 1 };
      throw new Error('unexpected_query:' + sql);
    }
  });
  const repository = createEmployeeFirstLoginRepository({
    pool,
    hashPassword: async () => phc,
    passwordPolicy: async () => true,
    generateToken: () => token
  });
  const result = await repository.issueChallenge({
    userId, expectedCredentialVersion: 4, requestId: randomUUID()
  });
  assert.equal(result.token, token);
  assert.equal(new Date(result.expiresAt).toISOString(), expiresAt.toISOString());
  const insert = pool.calls.find(call => call.sql.includes('INSERT INTO key_user_auth_challenges'));
  assert.ok(Buffer.isBuffer(insert.values[1]));
  assert.equal(insert.values[1].toString('hex'), createHash('sha256').update(token).digest('hex'));
  assert.notEqual(insert.values[1].toString(), token);
  assert.equal(insert.values[2], 4);
  assert.match(insert.sql, /interval '10 minutes'/);
});

test('refuses challenge issuance unless active account has an unexpired forced-change credential at the expected version', async () => {
  const pool = fakePool({
    clientQuery: async sql => {
      if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
      if (sql.includes('FOR UPDATE OF u, c')) return { rows: [{
        id: userId, active: true, must_change_password: false,
        temporary_password_valid: false, version: 4
      }], rowCount: 1 };
      throw new Error('unexpected_query:' + sql);
    }
  });
  const repository = createEmployeeFirstLoginRepository({
    pool, hashPassword: async () => phc, passwordPolicy: async () => true, generateToken: () => token
  });
  await assert.rejects(
    repository.issueChallenge({ userId, expectedCredentialVersion: 4, requestId: randomUUID() }),
    error => error.status === 401
  );
  assert.equal(pool.calls.some(call => call.sql.includes('INSERT INTO key_user_auth_challenges')), false);
});

test('atomically changes the permanent password, consumes the challenge and revokes sessions', async () => {
  const pool = fakePool({
    poolQuery: async sql => {
      if (sql.includes('FROM key_user_auth_challenges AS ch')) {
        return { rows: [{
          challenge_id: challengeId, user_id: userId, credential_version: 4,
          failed_attempts: 0, role: 'agent', active: true,
          must_change_password: true, version: 4
        }], rowCount: 1 };
      }
      throw new Error('unexpected_pool_query:' + sql);
    },
    clientQuery: async (sql, values) => {
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: 0 };
      if (sql.includes('FROM key_users AS u') && sql.includes('FOR UPDATE OF u, c')) {
        return { rows: [{ id: userId, role: 'agent', active: true, must_change_password: true, version: 4 }], rowCount: 1 };
      }
      if (sql.includes('FROM key_user_auth_challenges') && sql.includes('FOR UPDATE')) {
        return { rows: [{ id: challengeId, user_id: userId, credential_version: 4 }], rowCount: 1 };
      }
      if (sql.includes('UPDATE key_user_credentials')) {
        assert.equal(values[1], phc);
        assert.equal(values[2], userId);
        assert.equal(values[4], 4);
        return { rows: [{ version: 5 }], rowCount: 1 };
      }
      if (sql.includes('UPDATE key_user_auth_challenges')) return { rows: [{ id: challengeId }], rowCount: 1 };
      if (sql.includes('UPDATE key_sessions')) return { rows: [{ entity_id: randomUUID() }], rowCount: 1 };
      throw new Error('unexpected_client_query:' + sql);
    }
  });
  const repository = createEmployeeFirstLoginRepository({
    pool,
    hashPassword: async password => { assert.equal(password, 'a-strong-permanent-password'); return phc; },
    passwordPolicy: async (password, context) => {
      assert.equal(context.purpose, 'first_login_change');
      assert.equal(context.role, 'agent');
      return password === 'a-strong-permanent-password';
    }
  });
  const result = await repository.completePasswordChange({
    challengeToken: token,
    password: 'a-strong-permanent-password',
    requestId: randomUUID()
  });
  assert.deepEqual(result, { changed: true, userId, credentialVersion: 5, revokedSessions: 1 });
  assert.equal(pool.calls.some(call => call.sql.includes('SET password_hash=$2, must_change_password=false')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('SET consumed_at=now()')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_sessions')), true);
});

test('rejects compromised or policy-invalid password and increments challenge failure count', async () => {
  const pool = fakePool({
    poolQuery: async sql => sql.includes('FROM key_user_auth_challenges AS ch')
      ? { rows: [{
          challenge_id: challengeId, user_id: userId, credential_version: 4,
          failed_attempts: 0, role: 'agent', active: true,
          must_change_password: true, version: 4
        }], rowCount: 1 }
      : { rows: [], rowCount: 0 }
  });
  const repository = createEmployeeFirstLoginRepository({
    pool,
    hashPassword: async () => phc,
    passwordPolicy: async () => false
  });
  await assert.rejects(
    repository.completePasswordChange({ challengeToken: token, password: 'a-strong-permanent-password', requestId: randomUUID() }),
    error => error.status === 400 && error.code === 'password_policy_rejected'
  );
  assert.equal(pool.calls.some(call => call.sql.includes('failed_attempts=failed_attempts+1')), true);
  assert.equal(pool.calls.some(call => call.sql.includes('UPDATE key_user_credentials')), false);
});

test('rejects stale credential versions before hashing a new password', async () => {
  const pool = fakePool({
    poolQuery: async sql => sql.includes('FROM key_user_auth_challenges AS ch')
      ? { rows: [{
          challenge_id: challengeId, user_id: userId, credential_version: 3,
          failed_attempts: 0, role: 'agent', active: true,
          must_change_password: true, version: 4
        }], rowCount: 1 }
      : { rows: [], rowCount: 0 }
  });
  let hashes = 0;
  const repository = createEmployeeFirstLoginRepository({
    pool,
    hashPassword: async () => { hashes += 1; return phc; },
    passwordPolicy: async () => true
  });
  await assert.rejects(
    repository.completePasswordChange({ challengeToken: token, password: 'a-strong-permanent-password', requestId: randomUUID() }),
    error => error.status === 401
  );
  assert.equal(hashes, 0);
});
