import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VERSION = 1;
const ALGORITHM = 'aes-256-gcm';

function validateContext(userId, keyId, keyProvider) {
  if (typeof userId !== 'string' || !UUID.test(userId)) {
    throw new TypeError('valid_mfa_user_id_required');
  }
  if (typeof keyId !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(keyId)) {
    throw new TypeError('valid_mfa_encryption_key_id_required');
  }
  if (typeof keyProvider !== 'function') {
    throw new TypeError('explicit_mfa_key_provider_required');
  }
}

async function loadKey(keyProvider, keyId) {
  let key;
  try { key = await keyProvider(keyId); }
  catch { throw new Error('mfa_encryption_key_unavailable'); }
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error('mfa_encryption_key_unavailable');
  }
  return key;
}

function aadFor(userId, keyId, version) {
  return Buffer.from('key-os:mfa-secret:v' + version + ':user:' + userId.toLowerCase() + ':key:' + keyId, 'utf8');
}

function decodeBase64Url(value, field, expectedLength = null) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error('invalid_mfa_secret_envelope');
  }
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.toString('base64url') !== value ||
      (expectedLength !== null && decoded.length !== expectedLength)) {
    throw new Error('invalid_mfa_secret_envelope');
  }
  return decoded;
}

/**
 * Encrypts random TOTP key material. Key management/rotation and persistence
 * are injected; no key or plaintext secret is stored by this module.
 */
export async function encryptMfaSecret({ userId, secret, keyId, keyProvider } = {}) {
  validateContext(userId, keyId, keyProvider);
  if (!Buffer.isBuffer(secret) || secret.length < 16 || secret.length > 128) {
    throw new TypeError('mfa_secret_must_be_16_to_128_bytes');
  }
  const key = await loadKey(keyProvider, keyId);
  const nonce = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, nonce, { authTagLength: 16 });
  cipher.setAAD(aadFor(userId, keyId, VERSION));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Object.freeze({
    version: VERSION,
    algorithm: ALGORITHM,
    keyId,
    nonce: nonce.toString('base64url'),
    ciphertext: ciphertext.toString('base64url'),
    authTag: authTag.toString('base64url')
  });
}

/**
 * Decrypts only for the same user ID bound as AEAD additional data.
 * Authentication/key errors are deliberately generic to avoid oracle details.
 */
export async function decryptMfaSecret({ userId, envelope, keyProvider } = {}) {
  if (typeof userId !== 'string' || !UUID.test(userId)) {
    throw new TypeError('valid_mfa_user_id_required');
  }
  if (typeof keyProvider !== 'function') throw new TypeError('explicit_mfa_key_provider_required');
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
      envelope.version !== VERSION || envelope.algorithm !== ALGORITHM ||
      typeof envelope.keyId !== 'string' ||
      Object.keys(envelope).sort().join(',') !== 'algorithm,authTag,ciphertext,keyId,nonce,version') {
    throw new Error('invalid_mfa_secret_envelope');
  }
  const keyId = envelope.keyId;
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(keyId)) throw new Error('invalid_mfa_secret_envelope');
  const nonce = decodeBase64Url(envelope.nonce, 'nonce', 12);
  const ciphertext = decodeBase64Url(envelope.ciphertext, 'ciphertext');
  const authTag = decodeBase64Url(envelope.authTag, 'authTag', 16);
  const key = await loadKey(keyProvider, keyId);
  try {
    const decipher = createDecipheriv(ALGORITHM, key, nonce, { authTagLength: 16 });
    decipher.setAAD(aadFor(userId, keyId, VERSION));
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    if (plaintext.length < 16 || plaintext.length > 128) {
      plaintext.fill(0);
      throw new Error('invalid_mfa_secret_envelope');
    }
    return plaintext;
  } catch {
    throw new Error('mfa_secret_decryption_failed');
  }
}
