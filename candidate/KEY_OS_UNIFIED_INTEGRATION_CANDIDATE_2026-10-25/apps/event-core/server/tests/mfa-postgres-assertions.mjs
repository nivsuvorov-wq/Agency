import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createEmployeeMfaRepository } from '../src/employee-mfa-repository.mjs';
import { decryptMfaSecret } from '../src/mfa-secret-envelope.mjs';

const allow = async () => true;

export async function assertEmployeeMfaState(client, pool) {
  const managerId = randomUUID();
  await client.query(
    `INSERT INTO key_users (id, email, display_name, role)
     VALUES ($1,'mfa-manager@example.test','MFA Manager','manager')`,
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
  console.log('PASS: encrypted TOTP enrollment, self-service, atomic replay protection, immutable MFA state and audit');
}
