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

export function createEmployeeProvisionHttpHandler({
  credentialRepository, resolvePrincipal, authorizeAction,
  verifyMutationRequest, consumeRateLimit, deliverCredentialLink,
  tokenTtlSeconds
} = {}) {
  if (!credentialRepository ||
      typeof credentialRepository.provisionEmployee !== 'function' ||
      typeof credentialRepository.issueActivationToken !== 'function' ||
      typeof credentialRepository.revokeIssuedOneTimeToken !== 'function') {
    throw new TypeError('employee_credential_repository_required');
  }
  for (const [name, fn] of Object.entries({
    resolvePrincipal, authorizeAction, verifyMutationRequest,
    consumeRateLimit, deliverCredentialLink
  })) if (typeof fn !== 'function') throw new TypeError('employee_provision_dependency_required:' + name);
  if (!Number.isSafeInteger(tokenTtlSeconds) || tokenTtlSeconds < 300 || tokenTtlSeconds > 86400) {
    throw new TypeError('invalid_credential_token_ttl');
  }

  return async function handleEmployeeProvision(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return response(400, { error: 'invalid_request' }); }
    if (url.pathname !== '/api/auth/employees' || url.search) return response(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'POST') return response(405, { error: 'method_not_allowed' });
    const body = request.body;
    const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).sort() : [];
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 2 || request.bodyBytes > 4096 ||
        keys.join(',') !== 'displayName,email,idempotencyKey,role,username' ||
        body.role !== 'agent' ||
        typeof body.username !== 'string' || body.username.length > 64 ||
        typeof body.displayName !== 'string' || body.displayName.trim().length < 1 || body.displayName.length > 200 ||
        typeof body.email !== 'string' || body.email.length > 254 ||
        typeof body.idempotencyKey !== 'string' || !UUID.test(body.idempotencyKey) ||
        typeof request.requestId !== 'string' || !UUID.test(request.requestId)) {
      return response(400, { error: 'invalid_request' });
    }

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      return response(error?.status === 503 ? 503 : 401, {
        error: error?.status === 503 ? 'authentication_temporarily_unavailable' : 'unauthorized'
      });
    }
    if (!principal || principal.active !== true || !['manager', 'admin'].includes(principal.role) || !UUID.test(principal.userId || '')) {
      return response(403, { error: 'forbidden' });
    }
    let intact = false;
    try { intact = await verifyMutationRequest(request, principal); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (intact !== true) return response(403, { error: 'request_integrity_rejected' });

    try {
      if (await authorizeAction(principal, 'auth.employee.provision') !== true) return response(403, { error: 'forbidden' });
    } catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }

    let permitted = false;
    try { permitted = await consumeRateLimit(request, principal, 'provision'); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (permitted !== true) return response(429, { error: 'too_many_requests' });

    let provisioned;
    let issued;
    try {
      provisioned = await credentialRepository.provisionEmployee({
        actorId: principal.userId,
        username: body.username,
        displayName: body.displayName,
        email: body.email,
        role: 'agent',
        requestId: request.requestId,
        idempotencyKey: body.idempotencyKey
      });
      if (!provisioned || !UUID.test(provisioned.userId || '')) throw new Error('employee_provision_failed');
      issued = await credentialRepository.issueActivationToken({
        actorId: principal.userId,
        userId: provisioned.userId,
        expiresAt: new Date(Date.now() + tokenTtlSeconds * 1000),
        requestId: request.requestId + ':activation'
      });
      if (!issued || issued.userId !== provisioned.userId || issued.purpose !== 'activation' ||
          typeof issued.token !== 'string' || typeof issued.recipientEmail !== 'string' ||
          !(issued.expiresAt instanceof Date) && !Number.isFinite(new Date(issued.expiresAt).getTime())) {
        throw new Error('activation_issue_failed');
      }
      await deliverCredentialLink({
        userId: provisioned.userId,
        recipientEmail: issued.recipientEmail,
        token: issued.token,
        purpose: 'activation',
        expiresAt: new Date(issued.expiresAt)
      });
      return response(202, { ok: true, employeeId: provisioned.userId, invitationSent: true });
    } catch {
      if (issued && typeof issued.token === 'string' && provisioned?.userId) {
        try {
          await credentialRepository.revokeIssuedOneTimeToken({
            actorId: principal.userId,
            userId: provisioned.userId,
            purpose: 'activation',
            token: issued.token,
            requestId: request.requestId + ':delivery-failed'
          });
        } catch { /* never expose or log a credential token */ }
      }
      return response(503, { error: 'employee_invitation_unavailable' });
    }
  };
}
