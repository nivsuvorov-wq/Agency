const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(status, body, headers = {}) {
  return { status, body, headers: { 'cache-control': 'no-store', ...headers } };
}

/**
 * Admin-only employee offboarding. The repository atomically disables the account
 * and revokes sessions, outstanding activation tokens and first-login challenges.
 * Activation-token issuance and password-reset actions are deliberately not exposed.
 */
export function createEmployeeDeactivationHttpHandler({
  credentialRepository, resolvePrincipal, authorizeAction,
  verifyMutationRequest, consumeRateLimit
} = {}) {
  if (!credentialRepository || typeof credentialRepository.deactivateEmployee !== 'function') {
    throw new TypeError('employee_deactivation_repository_required');
  }
  for (const [name, fn] of Object.entries({
    resolvePrincipal, authorizeAction, verifyMutationRequest, consumeRateLimit
  })) if (typeof fn !== 'function') throw new TypeError('employee_deactivation_dependency_required:' + name);

  return async function handleEmployeeDeactivation(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return response(400, { error: 'invalid_request' }); }
    if (url.search) return response(404, { error: 'not_found' });
    const match = url.pathname.match(/^\/api\/auth\/employees\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/deactivate$/i);
    if (!match) return response(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'POST') {
      return response(405, { error: 'method_not_allowed' }, { allow: 'POST' });
    }
    const isEmptyJsonObject = request.body !== null &&
      typeof request.body === 'object' && !Array.isArray(request.body) &&
      Object.keys(request.body).length === 0;
    if (!Number.isSafeInteger(request.bodyBytes) || request.bodyBytes < 2 || request.bodyBytes > 1024 ||
        !UUID.test(request.requestId || '') || !isEmptyJsonObject) {
      return response(400, { error: 'invalid_request' });
    }

    let principal;
    try { principal = await resolvePrincipal(request); }
    catch (error) {
      return response(error?.status === 503 ? 503 : 401, {
        error: error?.status === 503 ? 'authentication_temporarily_unavailable' : 'unauthorized'
      });
    }
    if (!principal || principal.active !== true || principal.role !== 'admin' || !UUID.test(principal.userId || '')) {
      return response(403, { error: 'forbidden' });
    }

    let intact = false;
    try { intact = await verifyMutationRequest(request, principal); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (intact !== true) return response(403, { error: 'request_integrity_rejected' });

    try {
      if (await authorizeAction(principal, 'auth.employee.deactivate') !== true) {
        return response(403, { error: 'forbidden' });
      }
    } catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }

    let permitted = false;
    try { permitted = await consumeRateLimit(request, principal, 'deactivation'); }
    catch { return response(503, { error: 'authentication_temporarily_unavailable' }); }
    if (permitted !== true) return response(429, { error: 'too_many_requests' });

    try {
      const result = await credentialRepository.deactivateEmployee({
        actorId: principal.userId,
        userId: match[1],
        requestId: request.requestId
      });
      if (!result || typeof result.deactivated !== 'boolean' ||
          !['revokedSessions', 'revokedTokens', 'revokedFirstLoginChallenges'].every(
            key => Number.isSafeInteger(result[key]) && result[key] >= 0
          )) throw new Error('employee_deactivation_result_invalid');
      return response(200, { ok: true, ...result });
    } catch (error) {
      if (error?.status === 403) return response(403, { error: 'forbidden' });
      return response(503, { error: 'employee_deactivation_unavailable' });
    }
  };
}
