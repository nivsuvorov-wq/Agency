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

function isAllowedOrigin(value, allowedOrigins) {
  if (typeof value !== 'string' || value === 'null' || !allowedOrigins.has(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.origin === value;
  } catch {
    return false;
  }
}

/**
 * Public one-time credential completion endpoints.
 * Rate limiting is a mandatory host dependency; the handler is intentionally
 * not mounted until the application supplies a distributed abuse-control policy.
 */
export function createEmployeeCredentialPublicHttpHandler({
  credentialRepository,
  allowedOrigins,
  maxBodyBytes,
  consumeRateLimit
} = {}) {
  if (!credentialRepository ||
      typeof credentialRepository.activateAccount !== 'function' ||
      typeof credentialRepository.completePasswordReset !== 'function') {
    throw new TypeError('employee_credential_repository_required');
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0 ||
      allowedOrigins.some(value => typeof value !== 'string' || !value.trim())) {
    throw new TypeError('explicit_https_origin_allowlist_required');
  }
  const origins = new Set(allowedOrigins);
  if (origins.size !== allowedOrigins.length ||
      [...origins].some(value => {
        try {
          const parsed = new URL(value);
          return parsed.protocol !== 'https:' || parsed.origin !== value;
        } catch { return true; }
      })) throw new TypeError('invalid_https_origin_allowlist');
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 256 || maxBodyBytes > 16384) {
    throw new TypeError('invalid_credential_body_limit');
  }
  if (typeof consumeRateLimit !== 'function') {
    throw new TypeError('credential_completion_rate_limiter_required');
  }

  return async function handleCredentialCompletion(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    if (url.search || !['/api/auth/activate', '/api/auth/password-reset'].includes(url.pathname)) {
      return fail(404, 'not_found');
    }
    if (String(request.method || '').toUpperCase() !== 'POST') {
      return json(405, { error: 'method_not_allowed' });
    }
    if (!isAllowedOrigin(request.headers?.origin, origins)) {
      return fail(403, 'request_origin_rejected');
    }
    const contentType = request.headers?.['content-type'];
    if (typeof contentType !== 'string' ||
        contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return fail(415, 'json_required');
    }
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 0) {
      return fail(400, 'invalid_request');
    }
    if (request.bodyBytes > maxBodyBytes) return fail(413, 'request_too_large');
    if (typeof request.requestId !== 'string' || !request.requestId.trim() ||
        request.requestId.length > 200) return fail(400, 'invalid_request');

    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).length !== 2 ||
        Object.keys(body).some(key => key !== 'token' && key !== 'password') ||
        typeof body.token !== 'string' || typeof body.password !== 'string') {
      return fail(400, 'invalid_request');
    }
    if (body.password.length === 0 || Buffer.byteLength(body.password, 'utf8') > 1024) {
      return fail(400, 'invalid_request');
    }

    let clientKey;
    try { clientKey = await consumeRateLimit(request); }
    catch { return fail(503, 'authentication_temporarily_unavailable'); }
    if (clientKey !== true) return fail(429, 'too_many_requests');

    try {
      const command = {
        token: body.token,
        password: body.password,
        requestId: request.requestId
      };
      const result = url.pathname === '/api/auth/activate'
        ? await credentialRepository.activateAccount(command)
        : await credentialRepository.completePasswordReset(command);
      if (!result || result.changed !== true) {
        return fail(503, 'authentication_temporarily_unavailable');
      }
      return json(200, { ok: true });
    } catch (error) {
      if (error?.status === 400) return fail(400, 'password_policy_rejected');
      if (error?.status === 401) return fail(400, 'invalid_or_expired_link');
      if (error?.status === 503) return fail(503, 'authentication_temporarily_unavailable');
      return fail(503, 'authentication_temporarily_unavailable');
    }
  };
}
