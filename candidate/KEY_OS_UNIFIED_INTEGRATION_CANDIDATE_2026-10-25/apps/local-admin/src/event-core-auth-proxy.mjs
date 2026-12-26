const AUTH_ROUTES = new Map([
  ['/api/auth/login', new Set(['POST'])],
  ['/api/auth/logout', new Set(['POST'])],
  ['/api/auth/activate', new Set(['POST'])],
  ['/api/auth/password-reset', new Set(['POST'])]
]);
const CRM_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const CRM_ROUTES = [
  { pattern: new RegExp('^/api/crm/me new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/agents new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/workload new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties) new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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
}), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\\/api\\/crm\\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/qualification$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions$'), methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\\/api\\/crm\\/catalog\\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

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

function resolveCrmRoute(pathname, method) {
  for (const route of CRM_ROUTES) {
    if (!route.pattern.test(pathname)) continue;
    if (!route.methods.has(method)) return { error: 'method_not_allowed' };
    return { route };
  }
  return null;
}

/**
 * Loopback-only BFF bridge. It forwards a small explicit auth + CRM allowlist,
 * replaces browser Origin with the exact configured Event Core origin, and
 * never persists credentials, cookies, CSRF tokens or CRM payloads.
 */
export function createEventCoreAuthProxy({
  eventCoreUrl,
  eventCoreOrigin,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  maxRequestBytes = 16384,
  maxResponseBytes = 262144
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

  return async function proxyEventCoreRequest(request = {}) {
    let target;
    try { target = new URL(request.url || '/', upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const authMethods = AUTH_ROUTES.get(target.pathname);
    const crmMatch = resolveCrmRoute(target.pathname, method);
    if (authMethods && target.search) {
      return { status: 400, body: { error: 'invalid_query' }, headers: {} };
    }
    let allowedMethods;
    let isCrm = false;
    if (authMethods) allowedMethods = authMethods;
    else if (crmMatch?.error) return { status: 405, body: { error: crmMatch.error }, headers: { allow: 'GET, POST, PATCH' } };
    else if (crmMatch?.route) {
      isCrm = true;
      if (method !== 'GET' && target.search) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      for (const key of target.searchParams.keys()) {
        if (!crmMatch.route.query.has(key) || seenQueryKeys.has(key)) {
          return { status: 400, body: { error: 'invalid_query' }, headers: {} };
        }
        seenQueryKeys.add(key);
      }
    } else {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }
    if (!allowedMethods.has(method)) {
      return { status: 405, body: { error: 'method_not_allowed' }, headers: { allow: [...allowedMethods].join(', ') } };
    }

    const cookie = request.headers?.cookie;
    if (isCrm && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (mutating && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = mutating ? JSON.stringify(request.body) : undefined;
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (typeof cookie === 'string' && cookie.length <= 8192) headers.cookie = cookie;
    if (typeof csrf === 'string' && SAFE_TOKEN.test(csrf)) headers['x-csrf-token'] = csrf;

    try {
      const response = await fetchImpl(target, {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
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