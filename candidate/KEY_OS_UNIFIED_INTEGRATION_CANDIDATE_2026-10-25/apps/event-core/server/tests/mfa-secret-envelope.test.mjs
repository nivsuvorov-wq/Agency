import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { encryptMfaSecret, decryptMfaSecret } from '../src/mfa-secret-envelope.mjs';

const userA = 'a8b0d1e2-1234-4234-9234-123456789abc';
const userB = 'b8b0d1e2-1234-4234-9234-123456789abc';
const oldKey = randomBytes(32);
const newKey = randomBytes(32);
const keys = new Map([['kms-key-v1', oldKey], ['kms-key-alias', oldKey], ['kms-key-v2', newKey]]);
const keyProvider = async keyId => keys.get(keyId) ?? null;

test('MFA secret envelope round-trips with AES-256-GCM and user-bound AAD', async () => {
  const secret = randomBytes(20);
  const envelope = await encryptMfaSecret({
    userId: userA, secret, keyId: 'kms-key-v1', keyProvider
  });
  assert.deepEqual(Object.keys(envelope).sort(), [
    'algorithm', 'authTag', 'ciphertext', 'keyId', 'nonce', 'version'
  ]);
  assert.equal(envelope.algorithm, 'aes-256-gcm');
  assert.equal(envelope.version, 1);
  assert.notEqual(envelope.ciphertext, secret.toString('base64url'));
  const decrypted = await decryptMfaSecret({ userId: userA, envelope, keyProvider });
  assert.deepEqual(decrypted, secret);
  decrypted.fill(0);
});

test('MFA secret envelope cannot be moved between employee identities', async () => {
  const envelope = await encryptMfaSecret({
    userId: userA, secret: randomBytes(20), keyId: 'kms-key-v1', keyProvider
  });
  await assert.rejects(
    decryptMfaSecret({ userId: userB, envelope, keyProvider }),
    /mfa_secret_decryption_failed/
  );
});

test('MFA secret envelope authenticates nonce, ciphertext, tag and key ID', async () => {
  const envelope = await encryptMfaSecret({
    userId: userA, secret: randomBytes(20), keyId: 'kms-key-v1', keyProvider
  });
  const mutate = (field, value) => ({ ...envelope, [field]: value });
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: mutate('ciphertext', randomBytes(20).toString('base64url')), keyProvider
  }), /mfa_secret_decryption_failed/);
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: mutate('authTag', randomBytes(16).toString('base64url')), keyProvider
  }), /mfa_secret_decryption_failed/);
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: mutate('nonce', randomBytes(12).toString('base64url')), keyProvider
  }), /mfa_secret_decryption_failed/);
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: mutate('keyId', 'missing-key'), keyProvider
  }), /mfa_encryption_key_unavailable/);
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: mutate('keyId', 'kms-key-alias'), keyProvider
  }), /mfa_secret_decryption_failed/);
});

test('key IDs support decrypting old envelopes and encrypting with a rotated key', async () => {
  const secret = randomBytes(32);
  const oldEnvelope = await encryptMfaSecret({
    userId: userA, secret, keyId: 'kms-key-v1', keyProvider
  });
  const decrypted = await decryptMfaSecret({ userId: userA, envelope: oldEnvelope, keyProvider });
  const newEnvelope = await encryptMfaSecret({
    userId: userA, secret: decrypted, keyId: 'kms-key-v2', keyProvider
  });
  assert.equal(newEnvelope.keyId, 'kms-key-v2');
  assert.deepEqual(await decryptMfaSecret({
    userId: userA, envelope: newEnvelope, keyProvider
  }), secret);
});

test('encryption refuses missing or invalid key providers and weak secrets', async () => {
  await assert.rejects(encryptMfaSecret({
    userId: userA, secret: randomBytes(20), keyId: 'kms-key-v1'
  }), /explicit_mfa_key_provider_required/);
  await assert.rejects(encryptMfaSecret({
    userId: userA, secret: randomBytes(20), keyId: 'kms-key-v1',
    keyProvider: async () => Buffer.alloc(16)
  }), /mfa_encryption_key_unavailable/);
  await assert.rejects(encryptMfaSecret({
    userId: userA, secret: Buffer.alloc(8), keyId: 'kms-key-v1', keyProvider
  }), /mfa_secret_must_be/);
  await assert.rejects(encryptMfaSecret({
    userId: 'bad', secret: randomBytes(20), keyId: 'kms-key-v1', keyProvider
  }), /valid_mfa_user_id_required/);
});

test('decryption rejects malformed and extended envelopes', async () => {
  const envelope = await encryptMfaSecret({
    userId: userA, secret: randomBytes(20), keyId: 'kms-key-v1', keyProvider
  });
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: { ...envelope, extra: 'not-allowed' }, keyProvider
  }), /invalid_mfa_secret_envelope/);
  await assert.rejects(decryptMfaSecret({
    userId: userA, envelope: { ...envelope, nonce: '%%%invalid' }, keyProvider
  }), /invalid_mfa_secret_envelope/);
});
