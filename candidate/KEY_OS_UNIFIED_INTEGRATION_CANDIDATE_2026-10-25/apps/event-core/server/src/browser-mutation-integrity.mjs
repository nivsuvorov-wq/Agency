import { createHash, timingSafeEqual } from 'node:crypto';

const HASH = /^[a-f0-9]{64}$/i;

function validOrigin(value) {
  if (typeof value !== 'string' || value.length > 512 || value === 'null') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.origin === value && !parsed.username && !parsed.password &&
      parsed.pathname === '/' && parsed.search === '' && parsed.hash === '';
  } catch {
    return false;
  }
}

/** Hash a synchronizer CSRF token before storing it with the server-side session. */
export function hashCsrfToken(token) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 512) {
    throw new TypeError('invalid_csrf_token');
  }
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Creates a fail-closed browser mutation verifier.
 * The caller supplies exact deployment origins and a session-store lookup returning
 * the SHA-256 hash of the session-bound CSRF token. No Host/Forwarded header is trusted.
 */
export function createBrowserMutationVerifier({ allowedOrigins, loadCsrfTokenHash }) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0 ||
      allowedOrigins.some((origin) => !validOrigin(origin)) ||
      new Set(allowedOrigins).size !== allowedOrigins.length ||
      typeof loadCsrfTokenHash !== 'function') {
    throw new TypeError('valid_origin_allowlist_and_csrf_store_required');
  }
  const originSet = new Set(allowedOrigins);

  return async function verifyBrowserMutation(request, principal) {
    if (!principal || principal.active !== true ||
        typeof principal.sessionIdHash !== 'string' || !HASH.test(principal.sessionIdHash)) return false;
    const headers = request?.headers || {};
    const origin = headers.origin;
    if (typeof origin !== 'string' || !originSet.has(origin)) return false;
    const contentType = String(headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase();
    if (contentType !== 'application/json') return false;
    const token = headers['x-csrf-token'];
    if (typeof token !== 'string' || token.length < 32 || token.length > 512) return false;

    let expectedHash;
    try {
      expectedHash = await loadCsrfTokenHash(principal.sessionIdHash);
    } catch {
      throw Object.assign(new Error('request_integrity_service_unavailable'), { status: 503 });
    }
    if (typeof expectedHash !== 'string' || !HASH.test(expectedHash)) return false;
    const provided = Buffer.from(hashCsrfToken(token), 'hex');
    const expected = Buffer.from(expectedHash, 'hex');
    return timingSafeEqual(provided, expected);
  };
}
