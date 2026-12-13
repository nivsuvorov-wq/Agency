import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTotp, verifyTotp } from '../src/totp.mjs';

const secret = Buffer.from('12345678901234567890', 'ascii');
const rfcOptions = { algorithm: 'sha1', digits: 8, periodSeconds: 30, window: 0 };

test('RFC 6238 SHA-1 eight-digit test vectors', () => {
  const vectors = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130']
  ];
  for (const [time, expected] of vectors) {
    assert.equal(generateTotp(secret, time, rfcOptions), expected);
    assert.deepEqual(verifyTotp(secret, expected, time, rfcOptions), {
      valid: true, matchedCounter: Math.floor(time / 30)
    });
  }
});

test('verification applies only the explicitly configured time window and returns matched counter', () => {
  const options = { algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1 };
  const previousCode = generateTotp(secret, 30, options);
  assert.equal(verifyTotp(secret, previousCode, 89, options).valid, true);
  assert.equal(verifyTotp(secret, previousCode, 89, { ...options, window: 0 }).valid, false);
  assert.equal(verifyTotp(secret, '000000', 89, options).valid, false);
});

test('malformed codes fail closed without variable-length comparison', () => {
  for (const token of [null, '', '12345', '1234567', '12a456', 123456]) {
    assert.equal(verifyTotp(secret, token, 60, {
      algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1
    }).valid, false);
  }
});

test('TOTP parameters and secret are mandatory and bounded', () => {
  assert.throws(() => generateTotp(secret, 60), /explicit_totp_options_required/);
  assert.throws(() => generateTotp('not-a-buffer', 60, rfcOptions), /totp_secret_must_be/);
  assert.throws(() => generateTotp(Buffer.alloc(8), 60, rfcOptions), /totp_secret_must_be/);
  assert.throws(() => generateTotp(secret, -1, rfcOptions), /valid_totp_timestamp/);
  assert.throws(() => generateTotp(secret, 60, { ...rfcOptions, algorithm: 'md5' }), /unsupported_totp_algorithm/);
  assert.throws(() => generateTotp(secret, 60, { ...rfcOptions, digits: 7 }), /totp_digits/);
  assert.throws(() => generateTotp(secret, 60, { ...rfcOptions, periodSeconds: 5 }), /totp_period/);
  assert.throws(() => generateTotp(secret, 60, { ...rfcOptions, window: 3 }), /totp_window/);
});


test('RFC 6238 SHA-256 and SHA-512 eight-digit test vectors', () => {
  const vectors = [
    {
      algorithm: 'sha256',
      key: Buffer.from('12345678901234567890123456789012', 'ascii'),
      expected: ['46119246', '68084774', '67062674', '91819424', '90698825', '77737706']
    },
    {
      algorithm: 'sha512',
      key: Buffer.from('1234567890123456789012345678901234567890123456789012345678901234', 'ascii'),
      expected: ['90693936', '25091201', '99943326', '93441116', '38618901', '47863826']
    }
  ];
  const times = [59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000];
  for (const vector of vectors) {
    const options = { algorithm: vector.algorithm, digits: 8, periodSeconds: 30, window: 0 };
    for (let i = 0; i < times.length; i++) {
      assert.equal(generateTotp(vector.key, times[i], options), vector.expected[i]);
    }
  }
});
