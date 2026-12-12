const AUTH_ROUTES = new Map([
  ['/api/auth/login', new Set(['POST'])],
  ['/api/auth/logout', new Set(['POST'])],
  ['/api/auth/mfa/enrollment/start', new Set(['POST'])],
  ['/api/auth/mfa/enrollment/confirm', new Set(['POST'])],
  ['/api/auth/mfa/verify', new Set(['POST'])]
]);
const CRM_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const CRM_ROUTES = [
  { pattern: /^\/api\/crm\/me$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/leads$/, methods: new Set(['GET','POST']), query: new Set(['limit','before','offset','viewId','groupBy']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment

  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/details$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/details$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/timeline$'), methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/timeline
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/details$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/timeline$'), methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/details$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/timeline$'), methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching/suggestions$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },


  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
}), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },



  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },


  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET']), query: new Set() },

  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET']), query: new Set(['periodMonth']) }, 
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contacts$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/contacts/(' + CRM_UUID + ')/leads$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET']), query: new Set(['q','limit','offset','projectId','status']) },

  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/columns$'), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/records\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set(['limit','offset','viewId','filters','filterLogic','sorts','groupBy','customColumns','relatedColumns','filterGroups']) },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/records/([a-z][a-z0-9_]*)/(' + CRM_UUID + ')/relations$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/metadata\/objects$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/page-widgets$/, methods: new Set(['GET']), query: new Set(['objectKey']) },
  { pattern: new RegExp('^/api/crm/metadata/relations/(' + CRM_UUID + ')/records$'), methods: new Set(['GET']), query: new Set(['sourceRecordId','targetRecordId']) },
  { pattern: /^\/api\/crm\/metadata\/relations$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/fields\/[a-z][a-z0-9_]*$/, methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/leads\/records\/values$/, methods: new Set(['GET']), query: new Set(['ids']) },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/page-layout$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/metadata\/objects\/[a-z][a-z0-9_]*\/widgets\/[a-z][a-z0-9_]*\/instances\/[a-zA-Z0-9_-]+\/config$/, methods: new Set(['GET','PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/saved-views$/, methods: new Set(['GET','POST','PATCH','PUT','DELETE']), query: new Set(['id','objectKey','defaults']), queryByMethod: { GET: new Set(['id','objectKey','defaults']), PATCH: new Set(['id']), PUT: new Set(['defaults','objectKey']), DELETE: new Set(['id']) }, allowMutationQueryMethods: new Set(['PUT','PATCH','DELETE']) },
  { pattern: /^\/api\/crm\/calendar$/, methods: new Set(['GET']), query: new Set(['from','to','assigneeId','limit','cursor']) },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/attendance$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/property-feedback$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/feedback$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/response$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/recontact-task$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/search$/, methods: new Set(['GET']), query: new Set(['q','limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items$'), methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/transitions$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/document-items/(' + CRM_UUID + ')/attachments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET','POST']), query: new Set(['sinceDays','limit']) },
  { pattern: /^\/api\/crm\/attachments$/, methods: new Set(['GET']), query: new Set(['parentType','parentId','limit']) },
  { pattern: /^\/api\/crm\/attachments\/upload-intents$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/complete$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/review$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')$'), methods: new Set(['DELETE']), query: new Set() },
  { pattern: /^\/api\/crm\/tasks$/, methods: new Set(['GET']), query: new Set(['limit','before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/policies$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/preview$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/automation\/workflows$/, methods: new Set(['GET','POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/automation/workflows/(' + CRM_UUID + ')$'), methods: new Set(['PUT']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/run$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/automation\/notifications$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/notifications$/, methods: new Set(['GET','POST']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/finance\/overview$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/deals$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: new RegExp("^/api/crm/finance/deals/(" + CRM_UUID + ")$"), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/expenses$/, methods: new Set(['GET','POST']), query: new Set(['status','limit','offset']) },
  { pattern: new RegExp('^/api/crm/finance/expenses/(' + CRM_UUID + ')/payments$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation$/, methods: new Set(['GET']), query: new Set(['limit','offset']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/summary$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/allocations$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payouts$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/agent-compensation\/payout-reversals$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/commission-bases$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/movements\/reconcile$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/analytics\/sales$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/marketing$/, methods: new Set(['GET']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/analytics\/widgets$/, methods: new Set(['GET']), query: new Set(['from','to','compare']) },
  { pattern: /^\/api\/crm\/operations\/overview$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/agents$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/kpi\/plans$/, methods: new Set(['GET','POST']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/kpi\/performance$/, methods: new Set(['GET']), query: new Set(['periodMonth']) },
  { pattern: /^\/api\/crm\/marketing\/spend$/, methods: new Set(['GET','POST']), query: new Set(['from','to']) },
  { pattern: /^\/api\/crm\/finance\/commission-basis-evidence\/(add|revoke)$/, methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/finance\/unreconciled-movements$/, methods: new Set(['GET']), query: new Set(['limit','offset']) }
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
      if (method !== 'GET' && target.search && !crmMatch.route.allowMutationQueryMethods?.has(method)) return { status: 400, body: { error: 'invalid_query' }, headers: {} };
      allowedMethods = crmMatch.route.methods;
      const seenQueryKeys = new Set();
      const allowedQuery = crmMatch.route.queryByMethod?.[method] || crmMatch.route.query;
      for (const key of target.searchParams.keys()) {
        if (!allowedQuery.has(key) || seenQueryKeys.has(key)) {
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
    const protectedLogout = target.pathname === '/api/auth/logout';
    if (protectedLogout && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    if (protectedLogout && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    if (isCrm && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
      return { status: 403, body: { error: 'mutation_request_rejected' }, headers: {} };
    }
    const requiresBody = ['POST','PATCH','PUT'].includes(method);
    if ((requiresBody && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body))) ||
        (request.body !== undefined && (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)))) {
      return { status: 400, body: { error: 'invalid_request' }, headers: {} };
    }
    const body = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (body && Buffer.byteLength(body, 'utf8') > maxRequestBytes) {
      return { status: 413, body: { error: 'request_too_large' }, headers: {} };
    }

    const headers = { origin: eventCoreOrigin };
    if (body !== undefined || (isCrm && mutating)) headers['content-type'] = 'application/json';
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