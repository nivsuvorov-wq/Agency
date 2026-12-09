import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createEmployeeMfaRepository } from '../src/employee-mfa-repository.mjs';
import { createEmployeeAuthChallengeRepository } from '../src/employee-auth-challenge-repository.mjs';
import { decryptMfaSecret } from '../src/mfa-secret-envelope.mjs';

const allow = async () => true;

export async function assertEmployeeMfaState(client, pool) {
  const managerId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'mfa-manager@example.test','MFA Manager','manager')`,
    [managerId]
  );
  await client.query(
    `INSERT INTO key_user_credentials
       (user_id, username, provisioned_by, updated_by, idempotency_key, last_request_id)
     VALUES ($1, 'mfa.manager', $1, $1, 'mfa-challenge-provision', 'mfa-challenge-provision')`,
    [managerId]
  );
  const encryptionKey = randomBytes(32);
  const keyProvider = async keyId => keyId === 'acceptance-kms-key-v1' ? encryptionKey : null;
  const repo = createEmployeeMfaRepository({
    pool,
    keyProvider,
    authorizeStartEnrollment: allow,
    authorizeConfirmEnrollment: allow,
    authorizeVerifyTotp: allow
  });
  const secret = randomBytes(20);
  const started = await repo.startEnrollment({
    userId: managerId,
    actorId: managerId,
    secret,
    keyId: 'acceptance-kms-key-v1',
    expiresAt: new Date(Date.now() + 300000),
    requestId: 'pg-mfa-enrollment-start'
  });
  assert.equal(started.state, 'pending');
  const storedPending = await client.query(
    'SELECT state, secret_envelope, last_accepted_counter FROM key_user_mfa WHERE user_id=$1',
    [managerId]
  );
  assert.equal(storedPending.rows[0].state, 'pending');
  assert.equal(storedPending.rows[0].last_accepted_counter, '-1');
  assert.notEqual(storedPending.rows[0].secret_envelope.ciphertext, secret.toString('base64url'));

  const enabled = await repo.confirmEnrollment({
    userId: managerId,
    actorId: managerId,
    matchedCounter: 700,
    requestId: 'pg-mfa-enrollment-confirm'
  });
  assert.equal(enabled.state, 'enabled');
  assert.equal(enabled.lastAcceptedCounter, 700);

  const loaded = await repo.loadEnabledSecret({
    userId: managerId,
    actorId: managerId,
    requestId: 'pg-mfa-load-secret'
  });
  assert.equal(loaded.lastAcceptedCounter, 700);
  const plaintext = await decryptMfaSecret({
    userId: managerId,
    envelope: loaded.secretEnvelope,
    keyProvider
  });
  assert.deepEqual(plaintext, secret);
  plaintext.fill(0);

  const accepted = await repo.consumeTotpCounter({
    userId: managerId,
    actorId: managerId,
    matchedCounter: 701,
    requestId: 'pg-mfa-totp-701'
  });
  assert.equal(accepted.lastAcceptedCounter, 701);
  assert.equal(await repo.consumeTotpCounter({
    userId: managerId,
    actorId: managerId,
    matchedCounter: 701,
    requestId: 'pg-mfa-totp-replay'
  }), false);
  assert.equal(await repo.consumeTotpCounter({
    userId: managerId,
    actorId: managerId,
    matchedCounter: 700,
    requestId: 'pg-mfa-totp-old'
  }), false);

  await assert.rejects(
    client.query('DELETE FROM key_user_mfa WHERE user_id=$1', [managerId]),
    error => error?.code === '55000'
  );
  await assert.rejects(
    client.query(
      `UPDATE key_user_mfa
       SET last_accepted_counter=700, version=version+1, last_request_id='pg-mfa-counter-regression'
       WHERE user_id=$1`,
      [managerId]
    ),
    error => error?.code === '55000'
  );

  const audit = await client.query(
    `SELECT event_type FROM key_audit_events
     WHERE entity_type='employee_mfa' AND entity_id=$1
     ORDER BY occurred_at, id`,
    [managerId]
  );
  const types = audit.rows.map(row => row.event_type);
  assert.ok(types.includes('auth.mfa.enrollment_started'));
  assert.ok(types.includes('auth.mfa.enabled'));
  assert.equal(types.filter(type => type === 'auth.mfa.totp_verified').length, 1);

  const state = await repo.getState({ userId: managerId, actorId: managerId });
  assert.equal(state.state, 'enabled');
  assert.equal(Object.hasOwn(state, 'secretEnvelope'), false);
  const challengeRepo = createEmployeeAuthChallengeRepository({
    pool,
    generateToken: () => randomBytes(32).toString('base64url'),
    maxFailedAttempts: 5
  });
  const firstChallenge = await challengeRepo.issue({
    userId: managerId,
    purpose: 'mfa_login',
    expiresAt: new Date(Date.now() + 300000),
    requestId: 'pg-mfa-login-challenge-first'
  });
  const replacementChallenge = await challengeRepo.issue({
    userId: managerId,
    purpose: 'mfa_login',
    expiresAt: new Date(Date.now() + 300000),
    requestId: 'pg-mfa-login-challenge-second'
  });
  assert.equal(await challengeRepo.inspect(firstChallenge.token), null,
    'new challenge invalidates the previous challenge for the same purpose');
  const inspectedChallenge = await challengeRepo.inspect(replacementChallenge.token);
  assert.equal(inspectedChallenge.userId, managerId);
  assert.equal(inspectedChallenge.username, 'mfa.manager');
  assert.equal(inspectedChallenge.purpose, 'mfa_login');
  const failure = await challengeRepo.recordFailure({
    token: replacementChallenge.token,
    requestId: 'pg-mfa-login-challenge-failure'
  });
  assert.equal(failure.failedAttempts, 1);
  const completedChallenge = await challengeRepo.completeTotp({
    token: replacementChallenge.token,
    expectedPurpose: 'mfa_login',
    matchedCounter: 702,
    requestId: 'pg-mfa-login-challenge-complete'
  });
  assert.deepEqual(completedChallenge, { userId: managerId, purpose: 'mfa_login', role: 'manager' });
  assert.equal(await challengeRepo.inspect(replacementChallenge.token), null,
    'completed challenge cannot be inspected or reused');
  assert.equal(await challengeRepo.completeTotp({
    token: replacementChallenge.token,
    expectedPurpose: 'mfa_login',
    matchedCounter: 703,
    requestId: 'pg-mfa-login-challenge-replay'
  }), null, 'challenge replay must fail');
  const enrollmentChallenge = await challengeRepo.issue({
    userId: managerId,
    purpose: 'mfa_enrollment',
    expiresAt: new Date(Date.now() + 300000),
    requestId: 'pg-mfa-enrollment-challenge'
  });
  assert.equal(await challengeRepo.completeEnrollment({
    token: enrollmentChallenge.token,
    requestId: 'pg-mfa-enrollment-challenge-complete'
  }), true);
  assert.equal(await challengeRepo.inspect(enrollmentChallenge.token), null);
  const challengeAudit = await client.query(
    `SELECT event_type FROM key_audit_events
     WHERE actor_id=$1 AND entity_type='auth_challenge'`,
    [managerId]
  );
  const challengeEvents = challengeAudit.rows.map(row => row.event_type);
  assert.ok(challengeEvents.includes('auth.challenge.issued'));
  assert.ok(challengeEvents.includes('auth.challenge.failed'));
  assert.ok(challengeEvents.includes('auth.challenge.consumed'));

  console.log('PASS: encrypted TOTP enrollment, atomic replay protection, one-time pre-auth challenges and audit');
}
