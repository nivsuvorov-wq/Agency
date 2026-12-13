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

export function createEmployeeCredentialIssueHttpHandler({
  credentialRepository,
  resolvePrincipal,
  authorizeAction,
  verifyMutationRequest,
  consumeRateLimit,
  deliverCredentialLink,
  tokenTtlSeconds
} = {}) {
  if (!credentialRepository ||
      typeof credentialRepository.issueActivationToken !== 'function' ||
      typeof credentialRepository.issuePasswordResetToken !== 'function' ||
      typeof credentialRepository.revokeIssuedOneTimeToken !== 'function') {
    throw new TypeError('employee_credential_repository_required');
  }
  for (const [name, fn] of Object.entries({
    resolvePrincipal, authorizeAction, verifyMutationRequest,
    consumeRateLimit, deliverCredentialLink
  })) if (typeof fn !== 'function') throw new TypeError('credential_issue_dependency_required:' + name);
  if (!Number.isSafeInteger(tokenTtlSeconds) || tokenTtlSeconds < 300 || tokenTtlSeconds > 86400) {
    throw new TypeError('invalid_credential_token_ttl');
  }

  return async function handleCredentialIssue(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return response(400, { error: 'invalid_request' }); }
    const match = /^\/api\/auth\/employees\/([0-9a-f-]{36})\/(activation-link|password-reset-link)$/.exec(url.pathname);
    if (!match || url.search) return response(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'POST') {
      return response(405, { error: 'method_not_allowed' });
    }
    const userId = match[1];
    if (!UUID.test(userId)) return response(404, { error: 'not_found' });
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 0 || request.bodyBytes > 2 ||
        (request.body != null && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body) || Object.keys(request.body).length !== 0))) {
      return response(400, { error: 'invalid_request' });
    }
    if (typeof request.requestId !== 'string' || !request.requestId.trim() || request.requestId.length > 200) {
      return response(400, { error: 'invalid_request' });
    }

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      return response(error?.status === 503 ? 503 : 401, {
        error: error?.status === 503 ? 'authentication_temporarily_unavailable' : 'unauthorized'
      });
    }
    if (!principal || principal.active !== true ||
        !UUID.test(principal.userId || '') ||
        !['manager', 'admin'].includes(principal.role)) {
      return response(403, { error: 'forbidden' });
    }

    let intact = false;
    try { intact = await verifyMutationRequest(request, principal); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (intact !== true) return response(403, { error: 'request_integrity_rejected' });

    const purpose = match[2] === 'activation-link' ? 'activation' : 'password_reset';
    const action = purpose === 'activation'
      ? 'auth.employee.activation.issue'
      : 'auth.employee.password_reset.issue';
    try {
      if (await authorizeAction(principal, action) !== true) {
        return response(403, { error: 'forbidden' });
      }
    } catch {
      return response(503, { error: 'authentication_temporarily_unavailable' });
    }

    let permitted = false;
    try { permitted = await consumeRateLimit(request, principal, purpose); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (permitted !== true) return response(429, { error: 'too_many_requests' });

    const expiresAt = new Date(Date.now() + tokenTtlSeconds * 1000);
    let issued;
    try {
      const command = {
        actorId: principal.userId,
        userId,
        expiresAt,
        requestId: request.requestId
      };
      issued = purpose === 'activation'
        ? await credentialRepository.issueActivationToken(command)
        : await credentialRepository.issuePasswordResetToken(command);
      if (!issued || typeof issued.token !== 'string' || typeof issued.recipientEmail !== 'string' || issued.userId !== userId ||
          issued.purpose !== purpose || !(issued.expiresAt instanceof Date) && !Number.isFinite(new Date(issued.expiresAt).getTime())) {
        throw new Error('credential_token_issue_failed');
      }
      await deliverCredentialLink({
        userId,
        recipientEmail: issued.recipientEmail,
        token: issued.token,
        purpose,
        expiresAt: new Date(issued.expiresAt)
      });
      return response(202, { ok: true });
    } catch {
      if (issued && typeof issued.token === 'string') {
        try {
          await credentialRepository.revokeIssuedOneTimeToken({
            actorId: principal.userId,
            userId,
            purpose,
            token: issued.token,
            requestId: request.requestId.slice(0, 180) + ':delivery-failed'
          });
        } catch { /* fail closed; never expose or log the token */ }
      }
      return response(503, { error: 'credential_delivery_unavailable' });
    }
  };
}
