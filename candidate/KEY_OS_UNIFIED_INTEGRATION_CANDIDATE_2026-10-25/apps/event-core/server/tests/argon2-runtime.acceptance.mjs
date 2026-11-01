import test from 'node:test';
import assert from 'node:assert/strict';
import { createArgon2idAdapter } from '../src/argon2id-adapter.mjs';

// Low-cost values are test-only. They are not production Argon2id parameters.
const testParameters = {
  memoryCostKiB: 8192,
  timeCost: 1,
  parallelism: 1,
  hashLength: 32,
  saltLength: 16
};

test('adapter requires explicit Argon2id resource parameters', () => {
  assert.throws(() => createArgon2idAdapter(), /memory_cost_kib/);
  assert.throws(() => createArgon2idAdapter({ ...testParameters, memoryCostKiB: 7 }), /memory_cost_for_parallelism/);
  assert.throws(() => createArgon2idAdapter({ ...testParameters, hashLength: 8 }), /hash_length/);
  assert.throws(() => createArgon2idAdapter({ ...testParameters, saltLength: 8 }), /salt_length/);
});

test('native Argon2id hashes produce PHC v=19 strings and verify correct/incorrect passwords', async () => {
  const adapter = createArgon2idAdapter(testParameters);
  const encoded = await adapter.hashPassword('correct horse battery staple');
  console.log('ARGON2_TEST_PHC=' + encoded);
  assert.match(encoded, /^\$argon2id\$v=19\$/);
  assert.equal(await adapter.verifyPassword(encoded, 'correct horse battery staple'), true);
  assert.equal(await adapter.verifyPassword(encoded, 'incorrect password'), false);
});

test('dummy password hash is independently salted and can be used for timing equalization', async () => {
  const adapter = createArgon2idAdapter(testParameters);
  const [first, second] = await Promise.all([
    adapter.createDummyPasswordHash(),
    adapter.createDummyPasswordHash()
  ]);
  assert.match(first, /^\$argon2id\$v=19\$/);
  assert.match(second, /^\$argon2id\$v=19\$/);
  assert.notEqual(first, second);
  assert.equal(await adapter.verifyPassword(first, 'not-the-random-secret'), false);
});

test('verifier rejects malformed PHC input instead of silently treating it as a wrong password', async () => {
  const adapter = createArgon2idAdapter(testParameters);
  await assert.rejects(adapter.verifyPassword('not-a-phc', 'password'), /invalid_argon2id_verify_input/);
});
