import { createHmac } from 'node:crypto';
import { isIP, BlockList } from 'node:net';

const AUTH_ROUTES = new Map([
  ['/api/auth/login', new Set(['POST'])],
  ['/api/auth/logout', new Set(['POST'])],
  ['/api/auth/first-login/change', new Set(['POST'])],
  ['/api/auth/employees', new Set(['GET', 'POST'])]
]);
const TEMP_PASSWORD_REISSUE_ROUTE = /^\/api\/auth\/employees\/[A-Za-z0-9][A-Za-z0-9._-]{2,63}\/temporary-password$/;
const EMPLOYEE_DEACTIVATION_ROUTE = /^\/api\/auth\/employees\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/deactivate$/i;
const CRM_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const CRM_ROUTES = [
  { pattern: /^\/api\/crm\/me$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/agents$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/workload$/, methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/leads$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/assignment$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/interactions' + String.fromCharCode(36)), methods: new Set(['GET', 'POST']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/relations' + String.fromCharCode(36)), methods: new Set(['GET']), query: new Set() },
  { pattern: /^\/api\/crm\/deals$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/lifecycle$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-basis$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-basis/confirm$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments$'), methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/attachments\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/upload-intents$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/(scan|review)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/(' + CRM_UUID + ')/commission-evidence$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/(' + CRM_UUID + ')/commission-evidence/revoke$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-basis/confirm
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: /^\\/api\\/crm\\/attachments\\/review-queue$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/download
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/upload-intents
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/attachments/(' + CRM_UUID + ')/(scan|review)
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/(' + CRM_UUID + ')/commission-evidence
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/attachments/(' + CRM_UUID + ')/commission-evidence/revoke
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/deals/(' + CRM_UUID + ')/finance/commission-receipts/(' + CRM_UUID + ')/reconcile$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/deals$'), methods: new Set(['GET', 'POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks$'), methods: new Set(['GET']), query: new Set(['limit', 'before']) },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/tasks/(' + CRM_UUID + ')/status$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/catalog\/(developers|projects|properties)$/, methods: new Set(['GET', 'POST']), query: new Set(['limit', 'offset', 'q', 'projectId', 'developerId', 'status', 'externalAvailability']) },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-matching$'), methods: new Set(['GET']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/buyer-requirement$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/leads/(' + CRM_UUID + ')/shortlist/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/catalog/(developers|projects|properties)/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: /^\/api\/crm\/calendar\/events$/, methods: new Set(['GET', 'POST']), query: new Set(['from', 'to', 'assigneeId']) },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')$'), methods: new Set(['PATCH']), query: new Set() },
  { pattern: new RegExp('^/api/crm/calendar/events/(' + CRM_UUID + ')/(attendance|response)$'), methods: new Set(['POST']), query: new Set() },
  { pattern: /^\/api\/crm\/contact-identity\/reviews$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: /^\/api\/crm\/contact-identity\/merge-events$/, methods: new Set(['GET']), query: new Set(['limit']) },
  { pattern: new RegExp('^/api/crm/contact-identity/reviews/(' + CRM_UUID + ')/merge$'), methods: new Set(['POST']), query: new Set() },
  { pattern: new RegExp('^/api/crm/contact-identity/merge-events/(' + CRM_UUID + ')/unmerge$'), methods: new Set(['POST']), query: new Set() }
];
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const SAFE_TOKEN = /^[A-Za-z0-9_-]{43}$/;

function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (isIP(address) === 4) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped && isIP(mapped[1]) === 4) return mapped[1];
  return isIP(address) === 6 ? address.toLowerCase() : null;
}

export function createTrustedEdgeClientAddressResolver({ publicOrigin, trustedProxyCidrs } = {}) {
  let origin;
  try { origin = new URL(publicOrigin); } catch { throw new TypeError('public_origin_invalid'); }
  if (origin.protocol !== 'https:' || origin.origin !== publicOrigin || origin.pathname !== '/' ||
      origin.search || origin.hash || origin.username || origin.password) {
    throw new TypeError('public_origin_must_be_exact_https_origin');
  }
  if (typeof trustedProxyCidrs !== 'string' || !trustedProxyCidrs.trim()) {
    throw new TypeError('trusted_edge_cidrs_required');
  }
  const blockList = new BlockList();
  const entries = trustedProxyCidrs.split(',').map(value => value.trim());
  if (!entries.length || entries.some(value => !value)) throw new TypeError('trusted_edge_cidrs_invalid');
  for (const entry of entries) {
    const parts = entry.split('/');
    if (parts.length !== 2) throw new TypeError('trusted_edge_cidrs_invalid');
    const address = normalizeIp(parts[0]);
    const prefix = Number(parts[1]);
    const family = address ? isIP(address) : 0;
    if (!family || !/^\d+$/.test(parts[1]) || !Number.isInteger(prefix) ||
        prefix < (family === 4 ? 24 : 64) || prefix > (family === 4 ? 32 : 128)) {
      throw new TypeError('trusted_edge_cidrs_invalid');
    }
    blockList.addSubnet(address, prefix, family === 4 ? 'ipv4' : 'ipv6');
  }
  return function resolveTrustedEdgeClientAddress(request = {}) {
    const peer = normalizeIp(request.socket?.remoteAddress);
    const family = peer ? isIP(peer) : 0;
    if (!peer || !blockList.check(peer, family === 4 ? 'ipv4' : 'ipv6')) {
      throw new TypeError('untrusted_edge_peer');
    }
    const raw = request.rawHeaders;
    if (!Array.isArray(raw)) throw new TypeError('forwarded_client_address_required');
    let occurrences = 0;
    for (let i = 0; i < raw.length; i += 2) {
      if (String(raw[i]).toLowerCase() === 'x-forwarded-for') occurrences += 1;
    }
    if (occurrences !== 1) throw new TypeError('forwarded_client_address_ambiguous');
    const forwarded = request.headers?.['x-forwarded-for'];
    const clientAddress = normalizeIp(forwarded);
    if (!clientAddress || forwarded !== clientAddress) {
      throw new TypeError('forwarded_client_address_invalid');
    }
    return clientAddress;
  };
}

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

function rawRequestPathname(value) {
  const input = String(value || '/');
  const absoluteOrigin = input.match(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i);
  const pathAndQuery = absoluteOrigin ? input.slice(absoluteOrigin[0].length) : input;
  const end = pathAndQuery.search(/[?#]/);
  const pathname = end < 0 ? pathAndQuery : pathAndQuery.slice(0, end);
  return pathname || '/';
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
  clientIdentitySecret = null,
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
  if (clientIdentitySecret !== null &&
      (typeof clientIdentitySecret !== 'string' || Buffer.byteLength(clientIdentitySecret, 'utf8') < 32)) {
    throw new TypeError('event_core_client_identity_secret_min_32_bytes_required');
  }
  if (typeof fetchImpl !== 'function') throw new TypeError('event_core_fetch_required');
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new TypeError('event_core_timeout_invalid');
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < 256 || maxRequestBytes > 65536) throw new TypeError('event_core_request_limit_invalid');
  if (!Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 262144) throw new TypeError('event_core_response_limit_invalid');

  return async function proxyEventCoreRequest(request = {}) {
    const rawUrl = request.url || '/';
    let target;
    try { target = new URL(rawUrl, upstream); }
    catch { return { status: 400, body: { error: 'invalid_request' }, headers: {} }; }
    if (target.origin !== upstream.origin || target.hash ||
        rawRequestPathname(rawUrl) !== target.pathname) {
      return { status: 404, body: { error: 'not_found' }, headers: {} };
    }

    const method = String(request.method || 'GET').toUpperCase();
    const isTemporaryPasswordReissue = TEMP_PASSWORD_REISSUE_ROUTE.test(target.pathname);
    const isEmployeeDeactivation = EMPLOYEE_DEACTIVATION_ROUTE.test(target.pathname);
    const authMethods = AUTH_ROUTES.get(target.pathname) ||
      (isTemporaryPasswordReissue || isEmployeeDeactivation ? new Set(['POST']) : null);
    const isAdminAuthMutation = target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation;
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
    if ((isCrm || isAdminAuthMutation) && (typeof cookie !== 'string' || !cookie || cookie.length > 8192)) {
      return { status: 401, body: { error: 'unauthorized' }, headers: {} };
    }
    const mutating = method !== 'GET';
    const csrf = request.headers?.['x-csrf-token'];
    if ((isCrm || isAdminAuthMutation || target.pathname === '/api/auth/logout') && mutating && (typeof csrf !== 'string' || !SAFE_TOKEN.test(csrf))) {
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
    const rateLimitedAuthRoute = method !== 'GET' && (target.pathname === '/api/auth/login' ||
      target.pathname === '/api/auth/first-login/change' ||
      target.pathname === '/api/auth/employees' || isTemporaryPasswordReissue || isEmployeeDeactivation);
    if (clientIdentitySecret && rateLimitedAuthRoute) {
      const clientKey = normalizeIp(request.trustedClientKey);
      if (!clientKey) return { status: 503, body: { error: 'trusted_client_identity_unavailable' }, headers: {} };
      const timestamp = String(Math.floor(Date.now() / 1000));
      const canonical = ['key-os-client-identity-v1', timestamp, method, target.pathname + target.search, clientKey].join('\n');
      headers['x-key-os-client-address'] = clientKey;
      headers['x-key-os-client-timestamp'] = timestamp;
      headers['x-key-os-client-signature'] = createHmac('sha256', clientIdentitySecret).update(canonical, 'utf8').digest('hex');
    }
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