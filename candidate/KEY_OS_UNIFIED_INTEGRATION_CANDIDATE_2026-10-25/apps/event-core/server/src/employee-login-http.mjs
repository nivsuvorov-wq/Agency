const json = (status, body, headers = {}) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    ...headers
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

/**
 * Framework-neutral handler for POST /api/auth/login.
 * The host must parse JSON with a hard streaming byte limit and provide bodyBytes,
 * requestId and a client-key resolver based on the trusted socket/proxy boundary.
 * This handler is mounted by server.mjs only when employee authentication is explicitly enabled with complete validated runtime configuration.
 */
export function createEmployeeLoginHttpHandler({
  loginService,
  resolveTrustedClientKey,
  allowedOrigins,
  maxBodyBytes
} = {}) {
  if (!loginService || typeof loginService.authenticate !== 'function') {
    throw new TypeError('employee_login_service_required');
  }
  if (typeof resolveTrustedClientKey !== 'function') {
    throw new TypeError('trusted_client_key_resolver_required');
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
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 256 || maxBodyBytes > 65536) {
    throw new TypeError('invalid_login_body_limit');
  }

  return async function handleLoginRequest(request) {
    let url;
    try { url = new URL(request?.url || '/', 'https://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    if (url.pathname !== '/api/auth/login') return fail(404, 'not_found');
    if (String(request?.method || '').toUpperCase() !== 'POST') {
      return fail(405, 'method_not_allowed');
    }

    const origin = request?.headers?.origin;
    if (!originAllowed(origin, origins)) return fail(403, 'request_origin_rejected');
    const contentType = request?.headers?.['content-type'];
    if (typeof contentType !== 'string' ||
        contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return fail(415, 'json_required');
    }
    if (!Number.isSafeInteger(request?.bodyBytes) || request.bodyBytes < 0) {
      return fail(400, 'invalid_request');
    }
    if (request.bodyBytes > maxBodyBytes) return fail(413, 'request_too_large');

    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => key !== 'username' && key !== 'password') ||
        typeof body.username !== 'string' || typeof body.password !== 'string') {
      return fail(400, 'invalid_request');
    }
    if (typeof request.requestId !== 'string' || !request.requestId.trim() ||
        request.requestId.length > 200) return fail(400, 'invalid_request');

    let clientKey;
    try {
      clientKey = await resolveTrustedClientKey(request);
    } catch {
      return fail(503, 'authentication_temporarily_unavailable');
    }
    if (typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200) {
      return fail(503, 'authentication_temporarily_unavailable');
    }

    try {
      const result = await loginService.authenticate({
        username: body.username,
        password: body.password,
        clientKey,
        requestId: request.requestId
      });
      if (!result || !Number.isInteger(result.status) ||
          !result.body || typeof result.body !== 'object' ||
          !result.headers || typeof result.headers !== 'object') {
        return fail(503, 'authentication_temporarily_unavailable');
      }
      return json(result.status, result.body, result.headers);
    } catch {
      return fail(503, 'authentication_temporarily_unavailable');
    }
  };
}
