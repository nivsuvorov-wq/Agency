import { createHmac, timingSafeEqual } from 'node:crypto';

const ALGORITHMS = new Set(['sha1', 'sha256', 'sha512']);

function validate(secret, timestampSeconds, options) {
  if (!Buffer.isBuffer(secret) || secret.length < 16 || secret.length > 128) {
    throw new TypeError('totp_secret_must_be_16_to_128_bytes');
  }
  if (!Number.isSafeInteger(timestampSeconds) || timestampSeconds < 0) {
    throw new TypeError('valid_totp_timestamp_seconds_required');
  }
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('explicit_totp_options_required');
  }
  const { algorithm, digits, periodSeconds, window } = options;
  if (!ALGORITHMS.has(algorithm)) throw new TypeError('unsupported_totp_algorithm');
  if (![6, 8].includes(digits)) throw new TypeError('totp_digits_must_be_6_or_8');
  if (!Number.isSafeInteger(periodSeconds) || periodSeconds < 15 || periodSeconds > 120) {
    throw new TypeError('totp_period_seconds_out_of_range');
  }
  if (!Number.isSafeInteger(window) || window < 0 || window > 2) {
    throw new TypeError('totp_window_out_of_range');
  }
}

function codeForCounter(secret, counter, algorithm, digits) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac(algorithm, secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % (10 ** digits)).padStart(digits, '0');
}

/**
 * RFC 6238 TOTP primitive. All time/algorithm parameters are explicit.
 * Secret is raw random key material; encoding, encryption-at-rest, enrollment,
 * rate limiting and replay prevention belong to the caller and are not provided.
 */
export function generateTotp(secret, timestampSeconds, options) {
  validate(secret, timestampSeconds, options);
  const counter = Math.floor(timestampSeconds / options.periodSeconds);
  return codeForCounter(secret, counter, options.algorithm, options.digits);
}

/**
 * Returns the highest matching time counter so a caller can persist it and
 * reject replay. This function itself does not store state or prevent replay.
 */
export function verifyTotp(secret, token, timestampSeconds, options) {
  validate(secret, timestampSeconds, options);
  if (typeof token !== 'string' || !new RegExp('^[0-9]{' + options.digits + '}$').test(token)) {
    return Object.freeze({ valid: false, matchedCounter: null });
  }
  const supplied = Buffer.from(token, 'ascii');
  const currentCounter = Math.floor(timestampSeconds / options.periodSeconds);
  let matchedCounter = null;
  for (let offset = -options.window; offset <= options.window; offset++) {
    const counter = currentCounter + offset;
    if (counter < 0) continue;
    const expected = Buffer.from(
      codeForCounter(secret, counter, options.algorithm, options.digits),
      'ascii'
    );
    if (timingSafeEqual(supplied, expected)) {
      if (matchedCounter === null || counter > matchedCounter) matchedCounter = counter;
    }
  }
  return Object.freeze({ valid: matchedCounter !== null, matchedCounter });
}
