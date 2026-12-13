import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encryptMfaSecret } from '../src/mfa-secret-envelope.mjs';
import { generateTotp } from '../src/totp.mjs';
import { createEmployeeMfaEnrollmentService } from '../src/employee-mfa-enrollment-service.mjs';

const userId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const keyId = 'local-mfa-key-v1';
const key = randomBytes(32);
const keyProvider = async id => id === keyId ? key : null;
const now = 1_700_000_000_000;
const options = { algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1 };
const secretBytes = Buffer.from('12345678901234567890', 'ascii');

function harness(overrides = {}) {
  const calls = { started: [], loaded: [], confirmed: [] };
  let envelope = null;
  const repository = {
    async startEnrollment(command) {
      calls.started.push(command);
      envelope = await encryptMfaSecret({
        userId: command.userId, secret: command.secret,
        keyId: command.keyId, keyProvider
      });
      return { state: 'pending', expiresAt: command.expiresAt };
    },
    async loadPendingSecret(command) {
      calls.loaded.push(command);
      return envelope ? { secretEnvelope: envelope } : null;
    },
    async confirmEnrollment(command) {
      calls.confirmed.push(command);
      return { state: 'enabled', enabledAt: new Date(now) };
    }
  };
  const service = createEmployeeMfaEnrollmentService({
    repository, keyProvider, keyId, issuer: 'KEY Agency',
    totpOptions: options, enrollmentTtlSeconds: 300,
    now: () => now,
    generateSecret: () => Buffer.from(secretBytes),
    ...overrides
  });
  return { service, calls };
}

test('enrollment requires explicit crypto, issuer, TOTP and expiry policy', () => {
  const base = {
    repository: {
      startEnrollment() {}, loadPendingSecret() {}, confirmEnrollment() {}
    },
    keyProvider, keyId, issuer: 'KEY Agency',
    totpOptions: options, enrollmentTtlSeconds: 300
  };
  assert.throws(() => createEmployeeMfaEnrollmentService({
    ...base, totpOptions: null
  }), /explicit_employee_totp_policy_required/);
  assert.throws(() => createEmployeeMfaEnrollmentService({
    ...base, enrollmentTtlSeconds: 30
  }), /explicit_mfa_enrollment_ttl_required/);
  assert.throws(() => createEmployeeMfaEnrollmentService({
    ...base, keyProvider: null
  }), /explicit_mfa_key_provider_required/);
});

test('start enrollment persists through repository and returns a standard otpauth URI only once', async () => {
  const { service, calls } = harness();
  const result = await service.startEnrollment({
    userId, actorId: userId, username: 'owner.manager', requestId: 'mfa-start-1'
  });
  assert.equal(result.state, 'pending');
  assert.equal(new Date(result.expiresAt).getTime(), now + 300_000);
  const uri = new URL(result.otpauthUri);
  assert.equal(uri.protocol, 'otpauth:');
  assert.equal(uri.hostname, 'totp');
  assert.equal(decodeURIComponent(uri.pathname.slice(1)), 'KEY Agency:owner.manager');
  assert.equal(uri.searchParams.get('issuer'), 'KEY Agency');
  assert.equal(uri.searchParams.get('algorithm'), 'SHA1');
  assert.equal(uri.searchParams.get('digits'), '6');
  assert.equal(uri.searchParams.get('period'), '30');
  assert.equal(uri.searchParams.get('secret'), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(calls.started.length, 1);
  assert.equal(calls.started[0].secret.every(byte => byte === 0), true,
    'the service must clear its in-memory secret buffer after persistence');
  assert.equal(Object.hasOwn(result, 'secret'), false);
  assert.equal(Object.hasOwn(result, 'secretEnvelope'), false);
});

test('confirmation verifies TOTP before enabling enrollment and clears decrypted secret', async () => {
  const { service, calls } = harness();
  await service.startEnrollment({
    userId, actorId: userId, username: 'owner.manager', requestId: 'mfa-start-2'
  });
  const timestamp = Math.floor(now / 1000);
  const validCode = generateTotp(secretBytes, timestamp, options);
  const invalid = await service.confirmEnrollment({
    userId, actorId: userId, code: '000000', requestId: 'mfa-confirm-invalid'
  });
  assert.deepEqual(invalid, { enabled: false });
  assert.equal(calls.confirmed.length, 0);
  const enabled = await service.confirmEnrollment({
    userId, actorId: userId, code: validCode, requestId: 'mfa-confirm-valid'
  });
  assert.equal(enabled.enabled, true);
  assert.equal(new Date(enabled.enabledAt).getTime(), now);
  assert.equal(calls.confirmed.length, 1);
  assert.equal(calls.confirmed[0].matchedCounter, Math.floor(timestamp / 30));
});

test('confirmation refuses expired or missing pending enrollment without enabling MFA', async () => {
  const { service, calls } = harness({
    repository: {
      async startEnrollment() { return { state: 'pending' }; },
      async loadPendingSecret() { return null; },
      async confirmEnrollment() { throw new Error('must_not_be_called'); }
    }
  });
  const result = await service.confirmEnrollment({
    userId, actorId: userId, code: '123456', requestId: 'mfa-no-pending'
  });
  assert.deepEqual(result, { enabled: false });
  assert.equal(calls.confirmed.length, 0);
});

test('enrollment is self-service and rejects malformed identity or username', async () => {
  const { service } = harness();
  await assert.rejects(service.startEnrollment({
    userId, actorId: 'b8b0d1e2-1234-4234-9234-123456789abc',
    username: 'owner.manager', requestId: 'mfa-other-user'
  }), /mfa_self_enrollment_required/);
  await assert.rejects(service.startEnrollment({
    userId, actorId: userId, username: 'not valid',
    requestId: 'mfa-bad-username'
  }), /valid_mfa_username_required/);
});
