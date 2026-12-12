import { createHash } from 'node:crypto';

/**
 * Privacy-preserving Pwned Passwords range lookup.
 * The raw password and full digest never leave this process: only the first
 * five hexadecimal SHA-1 characters are sent to the public range endpoint.
 * Network, HTTP and parsing failures throw; callers must fail closed.
 */
export function createPwnedPasswordRangeChecker({
  fetchImpl = globalThis.fetch,
  timeoutMs = 4000
} = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('password_range_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 15000) {
    throw new TypeError('invalid_password_range_timeout');
  }

  return async function isPwnedPassword(password) {
    if (typeof password !== 'string' || password.length === 0 ||
        Buffer.byteLength(password, 'utf8') > 1024) {
      throw new TypeError('invalid_password_for_range_check');
    }
    const digest = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
    const prefix = digest.slice(0, 5);
    const suffix = digest.slice(5);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl('https://api.pwnedpasswords.com/range/' + prefix, {
        method: 'GET',
        headers: {
          'add-padding': 'true',
          'user-agent': 'KEY-OS-password-policy'
        },
        redirect: 'error',
        signal: controller.signal
      });
      if (!response || response.status !== 200 || typeof response.text !== 'function') {
        throw new Error('password_range_service_unavailable');
      }
      const body = await response.text();
      if (typeof body !== 'string' || body.length > 1024 * 1024) {
        throw new Error('invalid_password_range_response');
      }
      let found = false;
      for (const line of body.split(/\r?\n/)) {
        if (!line) continue;
        const match = /^([A-F0-9]{35}):([0-9]+)$/.exec(line);
        if (!match) throw new Error('invalid_password_range_response');
        if (match[1] === suffix && Number(match[2]) > 0) found = true;
      }
      return found;
    } finally {
      clearTimeout(timeout);
    }
  };
}
