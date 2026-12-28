const response = (status, body) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff'
  })
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const TEMPORARY_PASSWORD = /^[A-Za-z0-9_-]{43}$/;

export function employeeProvisionRateLimitSubject(purpose, userId) {
  if (!UUID.test(userId || '') || !['provision', 'temporary_password_reissue', 'deactivation'].includes(purpose)) {
    throw new TypeError('invalid_employee_provision_rate_limit_subject');
  }
  const action = purpose === 'temporary_password_reissue' ? 'reissue' : (purpose === 'deactivation' ? 'deactivate' : 'provision');
  return 'employee-' + action + '-' + userId.replaceAll('-', '');
}

export function createEmployeeProvisionHttpHandler({
  credentialRepository, resolvePrincipal, authorizeAction,
  verifyMutationRequest, consumeRateLimit
} = {}) {
  if (!credentialRepository ||
      typeof credentialRepository.provisionEmployeeWithTemporaryPassword !== 'function' ||
      typeof credentialRepository.issueTemporaryPassword !== 'function') {
    throw new TypeError('employee_temporary_password_repository_required');
  }
  for (const [name, fn] of Object.entries({
    resolvePrincipal, authorizeAction, verifyMutationRequest, consumeRateLimit
  })) if (typeof fn !== 'function') throw new TypeError('employee_provision_dependency_required:' + name);

  async function authorize(request, action, purpose) {
    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      return { result: response(error?.status === 503 ? 503 : 401, {
        error: error?.status === 503 ? 'authentication_temporarily_unavailable' : 'unauthorized'
      }) };
    }
    if (!principal || principal.active !== true || principal.role !== 'admin' || !UUID.test(principal.userId || '')) {
      return { result: response(403, { error: 'forbidden' }) };
    }
    let intact = false;
    try { intact = await verifyMutationRequest(request, principal); }
    catch { return { result: response(503, { error: 'authentication_temporarily_unavailable' }) }; }
    if (intact !== true) return { result: response(403, { error: 'request_integrity_rejected' }) };
    try {
      if (await authorizeAction(principal, action) !== true) return { result: response(403, { error: 'forbidden' }) };
    } catch { return { result: response(503, { error: 'authentication_temporarily_unavailable' }) }; }
    let permitted = false;
    try { permitted = await consumeRateLimit(request, principal, purpose); }
    catch { return { result: response(503, { error: 'authentication_temporarily_unavailable' }) }; }
    if (permitted !== true) return { result: response(429, { error: 'too_many_requests' }) };
    return { principal };
  }

  return async function handleEmployeeProvision(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return response(400, { error: 'invalid_request' }); }
    if (url.search) return response(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'POST') return response(405, { error: 'method_not_allowed' });
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 2 || request.bodyBytes > 4096 ||
        !UUID.test(request.requestId || '')) return response(400, { error: 'invalid_request' });

    if (url.pathname === '/api/auth/employees') {
      const body = request.body;
      const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).sort() : [];
      if (keys.join(',') !== 'displayName,email,idempotencyKey,role,username' ||
          body.role !== 'agent' ||
          typeof body.username !== 'string' || !USERNAME.test(body.username) ||
          typeof body.displayName !== 'string' || body.displayName.trim().length < 1 || body.displayName.length > 200 ||
          !(body.email == null || typeof body.email === 'string' && body.email.length <= 254) ||
          typeof body.idempotencyKey !== 'string' || !UUID.test(body.idempotencyKey)) {
        return response(400, { error: 'invalid_request' });
      }
      const authorized = await authorize(request, 'auth.employee.provision', 'provision');
      if (authorized.result) return authorized.result;
      try {
        const created = await credentialRepository.provisionEmployeeWithTemporaryPassword({
          actorId: authorized.principal.userId,
          username: body.username,
          displayName: body.displayName,
          email: body.email ?? null,
          role: 'agent',
          requestId: request.requestId,
          idempotencyKey: body.idempotencyKey
        });
        if (!created || !UUID.test(created.userId || '')) throw new Error('employee_provision_failed');
        if (created.duplicate === true) {
          return response(409, { error: 'employee_already_provisioned', employeeId: created.userId });
        }
        if (created.duplicate !== false || !TEMPORARY_PASSWORD.test(created.temporaryPassword || '') ||
            !Number.isFinite(new Date(created.expiresAt).getTime())) throw new Error('temporary_password_issue_failed');
        return response(201, {
          ok: true,
          employeeId: created.userId,
          username: created.username,
          temporaryPassword: created.temporaryPassword,
          expiresAt: new Date(created.expiresAt).toISOString()
        });
      } catch {
        return response(503, { error: 'employee_provisioning_unavailable' });
      }
    }

    const reissue = url.pathname.match(/^\/api\/auth\/employees\/([A-Za-z0-9][A-Za-z0-9._-]{2,63})\/temporary-password$/);
    if (reissue) {
      const keys = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
        ? Object.keys(request.body) : [];
      if (keys.length !== 0) return response(400, { error: 'invalid_request' });
      const authorized = await authorize(request, 'auth.employee.temporary_password.issue', 'temporary_password_reissue');
      if (authorized.result) return authorized.result;
      try {
        const issued = await credentialRepository.issueTemporaryPassword({
          actorId: authorized.principal.userId,
          username: reissue[1],
          requestId: request.requestId
        });
        if (!issued || !UUID.test(issued.userId || '') ||
            !TEMPORARY_PASSWORD.test(issued.temporaryPassword || '') ||
            !Number.isFinite(new Date(issued.expiresAt).getTime())) throw new Error('temporary_password_issue_failed');
        return response(200, {
          ok: true,
          employeeId: issued.userId,
          username: issued.username,
          temporaryPassword: issued.temporaryPassword,
          expiresAt: new Date(issued.expiresAt).toISOString()
        });
      } catch {
        return response(503, { error: 'temporary_password_reissue_unavailable' });
      }
    }
    return response(404, { error: 'not_found' });
  };
}
