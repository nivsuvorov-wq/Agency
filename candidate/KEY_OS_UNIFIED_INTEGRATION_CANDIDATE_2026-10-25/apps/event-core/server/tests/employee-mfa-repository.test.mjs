import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createEmployeeMfaRepository } from '../src/employee-mfa-repository.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const key = randomBytes(32);
const secret = randomBytes(20);
const keyProvider = async id => id === 'kms-test-v1' ? key : null;
const allowed = async () => true;

function fakePool() {
  const calls = [];
  const state = { status: null, envelope: null, counter: -1, version: 0, expiresAt: null };
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rowCount: 0, rows: [] };
      if (sql.includes('SELECT id, role, active FROM key_users')) {
        return { rowCount: 1, rows: [{ id: userId, role: 'manager', active: true }] };
      }
      if (sql.includes('INSERT INTO key_user_mfa')) {
        state.status = 'pending';
        state.envelope = JSON.parse(values[1]);
        state.counter = -1;
        state.expiresAt = values[2];
        state.version = state.version + 1;
        return { rowCount: 1, rows: [{
          user_id: userId, state: 'pending', enrollment_expires_at: state.expiresAt, version: state.version
        }] };
      }
      if (sql.includes('SELECT secret_envelope, last_accepted_counter, version')) {
        if (state.status !== 'enabled') return { rowCount: 0, rows: [] };
        return { rowCount: 1, rows: [{
          secret_envelope: state.envelope,
          last_accepted_counter: String(state.counter),
          version: String(state.version)
        }] };
      }
      if (sql.includes("UPDATE key_user_mfa") && sql.includes("SET state='enabled'")) {
        if (state.status !== 'pending') return { rowCount: 0, rows: [] };
        state.status = 'enabled';
        state.counter = values[1];
        state.expiresAt = null;
        state.version++;
        return { rowCount: 1, rows: [{
          user_id: userId, state: 'enabled', enabled_at: new Date(), last_accepted_counter: String(state.counter), version: String(state.version)
        }] };
      }
      if (sql.includes('UPDATE key_user_mfa') && sql.includes('SET last_accepted_counter=$2')) {
        if (state.status !== 'enabled' || state.counter >= values[1]) return { rowCount: 0, rows: [] };
        state.counter = values[1];
        state.version++;
        return { rowCount: 1, rows: [{
          user_id: userId, last_accepted_counter: String(state.counter), version: String(state.version)
        }] };
      }
      throw new Error('unexpected_query: ' + sql);
    },
    release() { calls.push({ release: true }); }
  };
  const pool = {
    calls, state,
    async connect() { return client; },
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql.includes('SELECT state, enabled_at, enrollment_expires_at, version')) {
        if (!state.status) return { rowCount: 0, rows: [] };
        return { rowCount: 1, rows: [{
          state: state.status, enabled_at: state.status === 'enabled' ? new Date() : null,
          enrollment_expires_at: state.expiresAt, version: String(state.version)
        }] };
      }
      throw new Error('unexpected_pool_query: ' + sql);
    }
  };
  return pool;
}

function makeRepository(pool, overrides = {}) {
  return createEmployeeMfaRepository({
    pool,
    keyProvider,
    authorizeStartEnrollment: allowed,
    authorizeConfirmEnrollment: allowed,
    authorizeVerifyTotp: allowed,
    ...overrides
  });
}

test('MFA repository requires canonical pool, key provider and explicit policies', () => {
  assert.throws(() => createEmployeeMfaRepository(), /canonical_event_core_postgres_pool_required/);
  const pool = fakePool();
  assert.throws(() => createEmployeeMfaRepository({ pool }), /explicit_mfa_key_provider_required/);
  assert.throws(() => createEmployeeMfaRepository({ pool, keyProvider }), /explicit_employee_mfa_policy_required/);
});

test('enrollment stores only an authenticated-encryption envelope and returns no secret', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool);
  const result = await repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-enroll-1'
  });
  assert.equal(result.state, 'pending');
  assert.equal(result.userId, userId);
  assert.equal(Object.hasOwn(result, 'secret'), false);
  assert.equal(Object.hasOwn(result, 'secretEnvelope'), false);
  assert.equal(pool.state.envelope.algorithm, 'aes-256-gcm');
  assert.notEqual(pool.state.envelope.ciphertext, secret.toString('base64url'));
  assert.equal(pool.calls.some(x => x.sql?.includes('INSERT INTO key_user_mfa')), true);
});

test('enrollment is self-service and authorization fails closed before persistence', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool, {
    authorizeStartEnrollment: async () => false
  });
  await assert.rejects(repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-denied'
  }), /mfa_operation_forbidden/);
  assert.equal(pool.state.status, null);
  await assert.rejects(repo.startEnrollment({
    userId, actorId: 'b8b0d1e2-1234-4234-9234-123456789abc', secret,
    keyId: 'kms-test-v1', expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-other'
  }), /mfa_self_enrollment_required/);
});

test('TOTP enrollment confirmation records the first matched counter', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool);
  await repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-enroll-2'
  });
  const enabled = await repo.confirmEnrollment({
    userId, actorId: userId, matchedCounter: 1234, requestId: 'mfa-confirm-1'
  });
  assert.equal(enabled.state, 'enabled');
  assert.equal(enabled.lastAcceptedCounter, 1234);
  assert.equal(pool.state.counter, 1234);
});

test('TOTP counter consumption is atomic and rejects replay or older counters', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool);
  await repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-enroll-3'
  });
  await repo.confirmEnrollment({ userId, actorId: userId, matchedCounter: 2000, requestId: 'mfa-confirm-2' });
  const first = await repo.consumeTotpCounter({
    userId, actorId: userId, matchedCounter: 2001, requestId: 'mfa-verify-1'
  });
  assert.equal(first.lastAcceptedCounter, 2001);
  assert.equal(await repo.consumeTotpCounter({
    userId, actorId: userId, matchedCounter: 2001, requestId: 'mfa-replay'
  }), false);
  assert.equal(await repo.consumeTotpCounter({
    userId, actorId: userId, matchedCounter: 2000, requestId: 'mfa-old'
  }), false);
  assert.equal(pool.state.counter, 2001);
});

test('enabled secret is returned only to the same active employee and only after MFA enablement', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool);
  assert.equal(await repo.loadEnabledSecret({
    userId, actorId: userId, requestId: 'mfa-load-before'
  }), null);
  await repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'mfa-enroll-4'
  });
  await repo.confirmEnrollment({ userId, actorId: userId, matchedCounter: 3000, requestId: 'mfa-confirm-3' });
  const loaded = await repo.loadEnabledSecret({
    userId, actorId: userId, requestId: 'mfa-load-after'
  });
  assert.equal(loaded.secretEnvelope.algorithm, 'aes-256-gcm');
  assert.equal(loaded.lastAcceptedCounter, 3000);
  await assert.rejects(repo.loadEnabledSecret({
    userId, actorId: 'b8b0d1e2-1234-4234-9234-123456789abc', requestId: 'mfa-other-load'
  }), /mfa_self_verification_required/);
});

test('invalid counters, requests, expiry and encryption keys fail closed', async () => {
  const pool = fakePool();
  const repo = makeRepository(pool);
  await assert.rejects(repo.confirmEnrollment({
    userId, actorId: userId, matchedCounter: -1, requestId: 'bad-counter'
  }), /valid_mfa_counter_required/);
  await assert.rejects(repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'missing',
    expiresAt: new Date(Date.now() + 5 * 60_000), requestId: 'bad-key'
  }), /mfa_encryption_key_unavailable/);
  await assert.rejects(repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: 'not-a-date', requestId: 'bad-expiry'
  }), /valid_mfa_enrollment_expiry_required/);
  await assert.rejects(repo.startEnrollment({
    userId, actorId: userId, secret, keyId: 'kms-test-v1',
    expiresAt: new Date(Date.now() - 1000), requestId: 'expired-enrollment'
  }), /future_mfa_enrollment_expiry_required/);
});
