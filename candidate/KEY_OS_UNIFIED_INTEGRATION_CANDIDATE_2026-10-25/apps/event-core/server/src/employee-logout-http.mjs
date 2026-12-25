import { serializeClearedSessionCookie, serializeClearedCsrfTokenCookie } from './auth-session-store.mjs';

const json = (status, body, headers = {}) => Object.freeze({
  status,
  body: Object.freeze(body),
  headers: Object.freeze({
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    ...headers
  })
});

const clearedCookie = () => ({ 'set-cookie': [serializeClearedSessionCookie(), serializeClearedCsrfTokenCookie()] });

/**
 * Revokes only the authenticated browser session. A missing/expired session is
 * treated as an already-completed logout and still receives a cleared cookie.
 * A live session always requires the normal session-bound CSRF verifier.
 */
export function createEmployeeLogoutHttpHandler({
  resolvePrincipal,
  verifyMutationRequest,
  sessionStore
} = {}) {
  if (typeof resolvePrincipal !== 'function') throw new TypeError('trusted_principal_resolver_required');
  if (typeof verifyMutationRequest !== 'function') throw new TypeError('mutation_request_verifier_required');
  if (!sessionStore || typeof sessionStore.revokeCurrentSession !== 'function') {
    throw new TypeError('current_session_revocation_required');
  }

  return async function handleLogoutRequest(request = {}) {
    let url;
    try { url = new URL(request.url || '/', 'https://key-os.local'); }
    catch { return json(400, { error: 'invalid_request' }); }
    if (url.pathname !== '/api/auth/logout' || url.search) return json(404, { error: 'not_found' });
    if (String(request.method || '').toUpperCase() !== 'POST') {
      return json(405, { error: 'method_not_allowed' }, { allow: 'POST' });
    }
    if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body) ||
        Object.keys(request.body).length !== 0 ||
        typeof request.requestId !== 'string' || !request.requestId.trim() ||
        request.requestId.length > 200) {
      return json(400, { error: 'invalid_request' });
    }

    let principal;
    try {
      principal = await resolvePrincipal(request);
    } catch (error) {
      if (error?.status === 401) return json(200, { ok: true }, clearedCookie());
      return json(503, { error: 'authentication_temporarily_unavailable' });
    }
    if (!principal || principal.active !== true ||
        typeof principal.userId !== 'string' ||
        typeof principal.sessionIdHash !== 'string') {
      return json(401, { error: 'unauthorized' });
    }

    let verified;
    try { verified = await verifyMutationRequest(request, principal); }
    catch { return json(503, { error: 'authentication_temporarily_unavailable' }); }
    if (verified !== true) return json(403, { error: 'mutation_request_rejected' });

    try {
      await sessionStore.revokeCurrentSession({
        actorId: principal.userId,
        sessionIdHash: principal.sessionIdHash,
        requestId: request.requestId
      });
    } catch {
      return json(503, { error: 'authentication_temporarily_unavailable' });
    }
    return json(200, { ok: true }, clearedCookie());
  };
}
