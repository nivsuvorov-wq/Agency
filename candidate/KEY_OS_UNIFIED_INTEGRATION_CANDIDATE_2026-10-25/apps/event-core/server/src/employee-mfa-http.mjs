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
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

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
 * HTTPS-Origin-gated pre-auth endpoints. The challenge token is the only
 * credential accepted here; identity, role and purpose are loaded from Event Core.
 * The HTTP host must enforce a streaming body limit and supply bodyBytes.
 */
export function createEmployeeMfaHttpHandler({
  enrollmentService,
  loginService,
  resolveTrustedClientKey,
  allowedOrigins,
  maxBodyBytes
} = {}) {
  if (!enrollmentService ||
      typeof enrollmentService.startEnrollment !== 'function' ||
      typeof enrollmentService.confirmEnrollment !== 'function') {
    throw new TypeError('employee_mfa_preauth_service_required');
  }
  if (!loginService || typeof loginService.verify !== 'function') {
    throw new TypeError('employee_mfa_login_service_required');
  }
  if (typeof resolveTrustedClientKey !== 'function') {
    throw new TypeError('trusted_client_key_resolver_required');
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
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
    throw new TypeError('invalid_mfa_body_limit');
  }

  return async function handleEmployeeMfaRequest(request) {
    let url;
    try { url = new URL(request?.url || '/', 'https://key-os.local'); }
    catch { return fail(400, 'invalid_request'); }
    const routes = new Set([
      '/api/auth/mfa/enrollment/start',
      '/api/auth/mfa/enrollment/confirm',
      '/api/auth/mfa/verify'
    ]);
    if (!routes.has(url.pathname)) return fail(404, 'not_found');
    if (String(request?.method || '').toUpperCase() !== 'POST') {
      return fail(405, 'method_not_allowed');
    }
    if (!originAllowed(request?.headers?.origin, origins)) {
      return fail(403, 'request_origin_rejected');
    }
    const contentType = request?.headers?.['content-type'];
    if (typeof contentType !== 'string' ||
        contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return fail(415, 'json_required');
    }
    if (!Number.isSafeInteger(request?.bodyBytes) || request.bodyBytes < 0) {
      return fail(400, 'invalid_request');
    }
    if (request.bodyBytes > maxBodyBytes) return fail(413, 'request_too_large');
    if (typeof request.requestId !== 'string' || !request.requestId.trim() ||
        request.requestId.length > 200) return fail(400, 'invalid_request');
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        Object.keys(body).some(key => !['challengeToken', 'code'].includes(key)) ||
        typeof body.challengeToken !== 'string' || !TOKEN.test(body.challengeToken)) {
      return fail(400, 'invalid_request');
    }

    try {
      if (url.pathname === '/api/auth/mfa/enrollment/start') {
        if (Object.hasOwn(body, 'code')) return fail(400, 'invalid_request');
        const result = await enrollmentService.startEnrollment({
          challengeToken: body.challengeToken,
          requestId: request.requestId
        });
        if (!result.started) return fail(401, 'invalid_challenge');
        return json(200, {
          expiresAt: result.expiresAt,
          otpauthUri: result.otpauthUri
        });
      }
      if (url.pathname === '/api/auth/mfa/enrollment/confirm') {
        if (typeof body.code !== 'string') return fail(400, 'invalid_request');
        const result = await enrollmentService.confirmEnrollment({
          challengeToken: body.challengeToken,
          code: body.code,
          requestId: request.requestId
        });
        if (!result.enabled) return fail(401, 'invalid_or_expired_code');
        return json(200, { enabled: true, enabledAt: result.enabledAt });
      }

      if (typeof body.code !== 'string') return fail(400, 'invalid_request');
      let clientKey;
      try { clientKey = await resolveTrustedClientKey(request); }
      catch { return fail(503, 'authentication_temporarily_unavailable'); }
      if (typeof clientKey !== 'string' || !clientKey.trim() || clientKey.length > 200) {
        return fail(503, 'authentication_temporarily_unavailable');
      }
      const result = await loginService.verify({
        challengeToken: body.challengeToken,
        code: body.code,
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
