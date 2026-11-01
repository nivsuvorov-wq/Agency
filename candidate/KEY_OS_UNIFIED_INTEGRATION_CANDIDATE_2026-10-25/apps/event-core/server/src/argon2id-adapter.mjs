import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';

const PHC_ARGON2ID = /^\$argon2id\$v=19\$m=[1-9][0-9]*,(?:t=[1-9][0-9]*,p=[1-9][0-9]*|p=[1-9][0-9]*,t=[1-9][0-9]*)\$[A-Za-z0-9+/]+={0,2}\$[A-Za-z0-9+/]+={0,2}$/;

function positiveInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError('invalid_argon2id_' + field);
  }
  return value;
}

/**
 * Creates the concrete Argon2id adapter.
 * All resource parameters are mandatory: no package defaults become production policy.
 * Values must be benchmarked and explicitly approved for the deployment runtime.
 */
export function createArgon2idAdapter({
  memoryCostKiB,
  timeCost,
  parallelism,
  hashLength,
  saltLength
} = {}) {
  const memory = positiveInteger(memoryCostKiB, 'memory_cost_kib');
  const time = positiveInteger(timeCost, 'time_cost');
  const lanes = positiveInteger(parallelism, 'parallelism');
  const outputBytes = positiveInteger(hashLength, 'hash_length');
  const saltBytes = positiveInteger(saltLength, 'salt_length');

  if (memory < 8 * lanes) throw new TypeError('invalid_argon2id_memory_cost_for_parallelism');
  if (outputBytes < 16) throw new TypeError('invalid_argon2id_hash_length');
  if (saltBytes < 16) throw new TypeError('invalid_argon2id_salt_length');

  const options = Object.freeze({
    type: argon2.argon2id,
    version: 0x13,
    memoryCost: memory,
    timeCost: time,
    parallelism: lanes,
    hashLength: outputBytes,
    saltLength: saltBytes
  });

  async function hashPassword(password) {
    if (typeof password !== 'string' || password.length === 0) {
      throw new TypeError('invalid_password');
    }
    const encoded = await argon2.hash(password, options);
    if (typeof encoded !== 'string' || !PHC_ARGON2ID.test(encoded)) {
      throw new Error('argon2id_hash_output_invalid');
    }
    return encoded;
  }

  async function verifyPassword(encoded, password) {
    if (typeof encoded !== 'string' || !PHC_ARGON2ID.test(encoded) ||
        typeof password !== 'string' || password.length === 0) {
      throw new TypeError('invalid_argon2id_verify_input');
    }
    return argon2.verify(encoded, password);
  }

  return Object.freeze({
    hashPassword,
    verifyPassword,
    async createDummyPasswordHash() {
      const randomSecret = randomBytes(32).toString('base64url');
      return hashPassword(randomSecret);
    }
  });
}
