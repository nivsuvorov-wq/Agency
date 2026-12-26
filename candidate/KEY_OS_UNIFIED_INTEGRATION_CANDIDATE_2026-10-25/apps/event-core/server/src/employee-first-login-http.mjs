import { createHash } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const json = (status, body) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff'
  })
});
const fail = (status, error) => json(status, { error });

function originAllowed(value, origins) {
  if (typeof value !== 'string' || value === 'null' || !origins.has(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.origin === value;
  } catch {
    return false;
  }
}

/** Public same-origin endpoint; the hash-only challenge is the sole authority. */
export function createEmployeeFirstLoginHttpHandler({
  firstLoginRepository,
  resolveTrustedClientKey,
  consumeRateLimit,
  allowedOrigins,
  maxBodyBytes = 4096
} = {}) {
  if (!firstLoginRepository || typeof firstLoginRepository.completePasswordChange !== 'function') {
    throw new TypeError('employee_first_login_repository_required');
  }
  if (typeof resolveTrustedClientKey !== 'function' || typeof consumeRateLimit !== 'function') {
    throw new TypeError('first_login_rate_limit_dependencies_required');
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0 ||
      allowedOrigins.some(origin => typeof origin !== 'string' || !origin.trim())) {
    throw new TypeError('explicit_https_origin_allowlist_required');
  }
  const origins = new Set(allowedOrigins);
  if (origins.size !== allowedOrigins.length ||
      [...origins].some(origin => {
        try {
          const parsed = new URL(origin);
          return parsed.protocol !== 'https:' || parsed.origin !== origin;
        } catch { return true; }
      })) throw new TypeError('invalid_https_origin_allowlist');
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 256 || maxBodyBytes > 16384) {
    throw new TypeError('invalid_first_login_body_limit');
  }

  return async function handleFirstLoginPasswordChange(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    if (url.pathname !== '/api/auth/first-login/change' || url.search) return fail(404, 'not_found');
    if (String(request.method || '').toUpperCase() !== 'POST') return fail(405, 'method_not_allowed');

    if (!originAllowed(request.headers?.origin, origins)) return fail(403, 'request_origin_rejected');
    const contentType = request.headers?.['content-type'];
    if (typeof contentType !== 'string' ||
        contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return fail(415, 'json_required');
    }
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 2) return fail(400, 'invalid_request');
    if (request.bodyBytes > maxBodyBytes) return fail(413, 'request_too_large');
    if (typeof request.requestId !== 'string' || !UUID.test(request.requestId)) return fail(400, 'invalid_request');

    const body = request.body;
    const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).sort() : [];
    if (keys.join(',') !== 'challengeToken,password' ||
        typeof body.challengeToken !== 'string' || !TOKEN.test(body.challengeToken) ||
        typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 1024) {
      return fail(400, 'invalid_request');
    }

    let clientKey;
    try { clientKey = await resolveTrustedClientKey(request); }
    catch { return fail(503, 'authentication_temporarily_unavailable'); }
    if (typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200) {
      return fail(503, 'authentication_temporarily_unavailable');
    }

    const challengeKey = createHash('sha256').update(body.challengeToken, 'utf8').digest('base64url');
    let permitted;
    try {
      permitted = await consumeRateLimit(Object.freeze({
        username: 'first-login-' + challengeKey,
        clientKey
      }));
    } catch {
      return fail(503, 'authentication_temporarily_unavailable');
    }
    if (permitted !== true) return fail(429, 'too_many_attempts');

    try {
      const result = await firstLoginRepository.completePasswordChange({
        challengeToken: body.challengeToken,
        password: body.password,
        requestId: request.requestId
      });
      if (!result || result.changed !== true) return fail(401, 'invalid_or_expired_challenge');
      return json(200, { ok: true });
    } catch (error) {
      if (error?.status === 401) return fail(401, 'invalid_or_expired_challenge');
      if (error?.status === 400) return fail(400, 'password_policy_rejected');
      return fail(503, 'authentication_temporarily_unavailable');
    }
  };
}
