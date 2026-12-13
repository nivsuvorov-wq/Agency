const AUTH_ROUTES = new Set([
  '/api/auth/login',
  '/api/auth/mfa/enrollment/start',
  '/api/auth/mfa/enrollment/confirm',
  '/api/auth/mfa/verify'
]);
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

function configurationUrl(value, label, { httpsOnly = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(label + '_required');
  let url;
  try { url = new URL(value); } catch { throw new TypeError(label + '_invalid'); }
  if (httpsOnly ? url.protocol !== 'https:' : !['http:', 'https:'].includes(url.protocol)) {
    throw new TypeError(label + '_protocol_invalid');
  }
  if (!httpsOnly && !LOCAL_HOSTS.has(url.hostname.toLowerCase())) {
    throw new TypeError(label + '_must_be_loopback');
  }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new TypeError(label + '_must_be_origin_only');
  }
  return url;
}

/**
 * A loopback-only BFF bridge. The browser talks only to Local Admin; the
 * bridge forwards the four pre-authentication routes to Event Core and replaces
 * the browser Origin with the exact HTTPS origin configured in Event Core.
 * It never persists challenge tokens, passwords, cookies or TOTP material.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 4096,
  maxResponseBytes = 65536
} = {}) {
  const upstream = configurationUrl(eventCoreUrl, 'event_core_url');
  if (typeof eventCoreOrigin !== 'string' || !eventCoreOrigin.trim()) {
    throw new TypeError('event_core_origin_required');
  }
  let origin;
  try { origin = new URL(eventCoreOrigin); } catch { throw new TypeError('event_core_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== eventCoreOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('event_core_origin_must_be_https_origin');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyAuthRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); } catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (!AUTH_ROUTES.has(target.pathname) || target.search || target.origin !== upstream.origin) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (String(request.method || '').toUpperCase() !== 'POST') {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: 'POST' } };
    }
    if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = JSON.stringify(request.body);
    if (Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }
    const headers = { 'content-type': 'application/json', origin: eventCoreOrigin };
    if (typeof request.headers?.cookie === 'string' && request.headers.cookie.length <= 8192) {
      headers.cookie = request.headers.cookie;
    }
    if (typeof request.headers?.['x-csrf-token'] === 'string') {
      headers['x-csrf-token'] = request.headers['x-csrf-token'];
    }

    try {
      const response = await fetchImpl(target, {
        method: 'POST',
        headers,
        body,
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs)
      });
      const reader = response.body?.getReader();
      if (!reader) return { status: 502, body: { error: 'invalid_upstream_response' }, headers: {} };
      const chunks = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxResponseBytes) {
          await reader.cancel().catch(() => {});
          return { status: 502, body: { error: 'upstream_response_too_large' }, headers: {} };
        }
        chunks.push(Buffer.from(value));
      }
      const bytes = Buffer.concat(chunks, totalBytes);
      let parsed;
      try { parsed = JSON.parse(bytes.toString('utf8')); }
      catch { return { status: 502, body: { error: 'invalid_upstream_response' }, headers: {} }; }
      const resultHeaders = {};
      const cookies = typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);
      if (cookies.length) resultHeaders['set-cookie'] = cookies;
      return { status: response.status, body: parsed, headers: resultHeaders };
    } catch {
      return { status: 503, body: { error: 'authentication_temporarily_unavailable' }, headers: {} };
    }
  };
}
