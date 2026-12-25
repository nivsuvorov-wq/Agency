import test from 'node:test';
import assert from 'node:assert/strict';
import { bootstrapFirstManager } from '../src/first-manager-bootstrap.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const phc = '$argon2id$v=19$m=65536,t=3,p=2$YWJjZGVmZ2hpamtsbW5vcA$YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo';
const input = {
  username: 'owner.manager',
  displayName: 'Agency Owner',
  email: 'owner@example.test',
  password: 'a-long-test-password-123',
  passwordMinLength: 12
};

function fakePool({ existing = false } = {}) {
  const calls = [];
  let committed = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
        if (sql === 'COMMIT') committed = true;
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes('SELECT id FROM key_users WHERE role')) {
        return { rowCount: existing ? 1 : 0, rows: existing ? [{ id: userId }] : [] };
      }
      if (sql.includes('INSERT INTO key_users')) return { rowCount: 1, rows: [{ id: userId }] };
      if (sql.includes('INSERT INTO key_user_credentials')) return { rowCount: 1, rows: [] };
      return { rowCount: 0, rows: [] };
    },
    release() { calls.push({ release: true }); }
  };
  return {
    calls,
    get committed() { return committed; },
    async connect() { return client; }
  };
}

test('first manager bootstrap creates one manager and an activated Argon2id credential in one transaction', async () => {
  const pool = fakePool();
  const hashes = [];
  const result = await bootstrapFirstManager({
    pool,
    hashPassword: async password => { hashes.push(password); return phc; },
    passwordPolicy: async (password, context) => password === input.password && context.role === 'manager' && context.purpose === 'activation',
    input
  });
  assert.deepEqual(result, { userId, username: 'owner.manager', role: 'manager' });
  assert.equal(pool.committed, true);
  assert.deepEqual(hashes, [input.password]);
  const userInsert = pool.calls.find(x => x.sql?.includes('INSERT INTO key_users'));
  assert.deepEqual(userInsert.values, [input.email, input.displayName]);
  const credentialInsert = pool.calls.find(x => x.sql?.includes('INSERT INTO key_user_credentials'));
  assert.equal(credentialInsert.values[0], userId);
  assert.equal(credentialInsert.values[1], input.username);
  assert.equal(credentialInsert.values[2].startsWith('owner-bootstrap:'), true);
  assert.equal(credentialInsert.values[3].length > 0, true);
  const credentialActivation = pool.calls.find(x => x.sql?.includes('UPDATE key_user_credentials SET password_hash'));
  assert.deepEqual(credentialActivation.values.slice(0, 3), [userId, phc, userId]);
  assert.equal(credentialActivation.values[3].length > 0, true);
});

test('bootstrap refuses to create another manager/admin and rolls back', async () => {
  const pool = fakePool({ existing: true });
  let hashes = 0;
  await assert.rejects(bootstrapFirstManager({
    pool, hashPassword: async () => { hashes++; return phc; }, passwordPolicy: async () => true, input
  }), /first_manager_already_exists/);
  assert.equal(hashes, 0);
  assert.equal(pool.committed, false);
  assert.equal(pool.calls.some(x => x.sql === 'ROLLBACK'), true);
});

test('bootstrap validates password policy, username and Argon2id output before commit', async () => {
  const pool = fakePool();
  await assert.rejects(bootstrapFirstManager({
    pool, hashPassword: async () => phc, passwordPolicy: async () => true, input: { ...input, password: 'short' }
  }), /bootstrap_password_policy_rejected/);
  assert.equal(pool.calls.length, 0);

  await assert.rejects(bootstrapFirstManager({
    pool, hashPassword: async () => 'plaintext', passwordPolicy: async () => true, input
  }), /argon2id_hash_output_invalid/);
  assert.equal(pool.committed, false);
});

test('bootstrap requires a transaction-capable pool and a real password hasher', async () => {
  await assert.rejects(bootstrapFirstManager({ input }), /transaction_capable_postgres_pool_required/);
  await assert.rejects(bootstrapFirstManager({
    pool: fakePool(), input
  }), /argon2id_password_hasher_required/);
  await assert.rejects(bootstrapFirstManager({
    pool: fakePool(), hashPassword: async () => phc, input
  }), /bootstrap_password_policy_required/);
});

test('bootstrap rejects compromised or unavailable password policy before acquiring a database connection', async () => {
  const pool = fakePool();
  let hashes = 0;
  await assert.rejects(bootstrapFirstManager({
    pool,
    hashPassword: async () => { hashes += 1; return phc; },
    passwordPolicy: async () => false,
    input
  }), /bootstrap_password_policy_rejected/);
  await assert.rejects(bootstrapFirstManager({
    pool,
    hashPassword: async () => { hashes += 1; return phc; },
    passwordPolicy: async () => { throw new Error('checker_unavailable'); },
    input
  }), /bootstrap_password_policy_rejected/);
  assert.equal(hashes, 0);
  assert.equal(pool.calls.length, 0);
});
