import { createHash } from 'node:crypto';

const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const USER_AGENT = 'KEY-OS-Agent-Provisioning/0.1';
const MAX_RESPONSE_BYTES = 512 * 1024;

async function readBoundedBody(response) {
  const declaredLength = response.headers?.get?.('content-length');
  if (declaredLength && /^[0-9]+$/.test(declaredLength) && Number(declaredLength) > MAX_RESPONSE_BYTES) {
    throw new Error('pwned_password_response_invalid');
  }
  if (!response.body || typeof response.body.getReader !== 'function') {
    throw new Error('pwned_password_response_invalid');
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new Error('pwned_password_response_invalid');
      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        try { await reader.cancel(); } catch {}
        throw new Error('pwned_password_response_invalid');
      }
      chunks.push(value);
    }
  } catch (error) {
    try { await reader.cancel(); } catch {}
    throw error;
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('pwned_password_response_invalid');
  }
}

export function createPwnedPasswordChecker({
  fetchImpl = globalThis.fetch,
  timeoutMs = 5000
} = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('pwned_password_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) {
    throw new TypeError('invalid_pwned_password_timeout');
  }

  return async function isCommonOrCompromised(password) {
    if (typeof password !== 'string' || password.length === 0 ||
        Buffer.byteLength(password, 'utf8') > 1024) {
      throw new TypeError('invalid_password_for_compromise_check');
    }

    const digest = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
    const prefix = digest.slice(0, 5);
    const suffix = digest.slice(5);
    const response = await fetchImpl(RANGE_URL + prefix, {
      method: 'GET',
      redirect: 'error',
      headers: {
        'Add-Padding': 'true',
        'User-Agent': USER_AGENT
      },
      signal: AbortSignal.timeout(timeoutMs)
    });

    if (!response || response.status !== 200) {
      throw new Error('pwned_password_service_unavailable');
    }

    const body = await readBoundedBody(response);
    const rows = body.split(/\r?\n/).filter(Boolean);
    if (rows.length === 0) throw new Error('pwned_password_response_empty');

    let compromised = false;
    for (const row of rows) {
      const separator = row.indexOf(':');
      if (separator !== 35 || row.indexOf(':', separator + 1) !== -1) {
        throw new Error('pwned_password_response_malformed');
      }
      const returnedSuffix = row.slice(0, separator);
      const countText = row.slice(separator + 1);
      if (!/^[A-F0-9]{35}$/.test(returnedSuffix) || !/^[0-9]+$/.test(countText)) {
        throw new Error('pwned_password_response_malformed');
      }
      const count = Number(countText);
      if (!Number.isSafeInteger(count)) throw new Error('pwned_password_response_malformed');
      if (count > 0 && returnedSuffix === suffix) compromised = true;
    }
    return compromised;
  };
}
