import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalJsonRepository } from './repositories/local-json-repository.mjs';
import { KeyOsService } from './application/key-os-service.mjs';
import { parseListOptions } from './application/list-pagination.mjs';
import { createEventCoreAuthProxy, createTrustedEdgeClientAddressResolver } from './event-core-auth-proxy.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const publicDir = path.join(root, 'public');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 4173);
if (!['127.0.0.1', '::1', 'localhost'].includes(host)) throw new Error('Local admin must bind to loopback only.');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');

const hasEventCoreUrl = Boolean(process.env.KEY_EVENT_CORE_URL);
const hasEventCoreOrigin = Boolean(process.env.KEY_EVENT_CORE_ORIGIN);
if (hasEventCoreUrl !== hasEventCoreOrigin) throw new Error('Set both KEY_EVENT_CORE_URL and KEY_EVENT_CORE_ORIGIN, or neither.');
const edgeConfigPresent = Boolean(process.env.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN || process.env.KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS);
if (Boolean(process.env.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN) !== Boolean(process.env.KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS)) {
  throw new Error('Set both KEY_LOCAL_ADMIN_PUBLIC_ORIGIN and KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS for edge mode.');
}
const publicOrigin = process.env.KEY_LOCAL_ADMIN_PUBLIC_ORIGIN || null;
const loopbackHttpOriginEnabled = process.env.KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN === 'true';
if (process.env.KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN &&
    !['true', 'false'].includes(process.env.KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN)) {
  throw new Error('KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN must be true or false.');
}
if (loopbackHttpOriginEnabled && (!hasEventCoreUrl || edgeConfigPresent)) {
  throw new Error('Loopback HTTP Origin exception is allowed only for the direct local Event Core BFF, never edge mode.');
}
if (edgeConfigPresent && process.env.KEY_EVENT_CORE_ORIGIN !== publicOrigin) {
  throw new Error('Edge mode requires KEY_EVENT_CORE_ORIGIN to equal KEY_LOCAL_ADMIN_PUBLIC_ORIGIN.');
}
const resolveEdgeClientAddress = edgeConfigPresent
  ? createTrustedEdgeClientAddressResolver({
      publicOrigin,
      trustedProxyCidrs: process.env.KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS
    })
  : null;
if (edgeConfigPresent && (!process.env.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET ||
    Buffer.byteLength(process.env.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET, 'utf8') < 32)) {
  throw new Error('Edge mode requires KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET with at least 32 bytes.');
}
const eventCoreAuthProxy = hasEventCoreUrl ? createEventCoreAuthProxy({
  eventCoreUrl: process.env.KEY_EVENT_CORE_URL,
  eventCoreOrigin: process.env.KEY_EVENT_CORE_ORIGIN,
  ...(process.env.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET
    ? { clientIdentitySecret: process.env.KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET }
    : {})
}) : null;
if (edgeConfigPresent && !eventCoreAuthProxy) {
  throw new Error('Edge mode requires the Event Core authentication proxy.');
}

let service = null;
if (!eventCoreAuthProxy) {
  const repository = new LocalJsonRepository({ filePath: process.env.KEY_LOCAL_DATA_FILE ? path.resolve(process.env.KEY_LOCAL_DATA_FILE) : path.join(root, 'data', 'dev-store.json'), seedPath: process.env.KEY_LOCAL_SEED_FILE ? path.resolve(process.env.KEY_LOCAL_SEED_FILE) : path.join(root, 'data', 'seed.json') });
  await repository.init();
  service = new KeyOsService(repository);
}
const allowedHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml; charset=utf-8', '.json': 'application/json; charset=utf-8' };

function send(res, status, body, extra = {}) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'", ...extra });
  res.end(data);
}

async function readJson(req, max = 64 * 1024) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw Object.assign(new Error('content_type_must_be_json'), { status: 415 });
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > max) throw Object.assign(new Error('body_too_large'), { status: 413 }); chunks.push(chunk); }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('invalid_json'), { status: 400 }); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('json_object_required'), { status: 400 });
  }
  return parsed;
}

function resolveIncomingClientAddress(req, url) {
  if (resolveEdgeClientAddress) {
    if (url.host.toLowerCase() !== new URL(publicOrigin).host.toLowerCase()) return null;
    try { return resolveEdgeClientAddress(req); } catch { return null; }
  }
  const hostname = url.hostname.toLowerCase();
  if (!allowedHosts.has(hostname)) return null;
  const remote = req.socket.remoteAddress || '';
  return remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1'
    ? remote
    : null;
}
async function api(req, res, url) {
  const method = req.method || 'GET';
  if (method === 'GET' && url.pathname === '/api/runtime') return send(res, 200, { authProxyEnabled: Boolean(eventCoreAuthProxy), mode: eventCoreAuthProxy ? 'EVENT_CORE_AUTH' : 'LOCAL_DEMO_ONLY' });
  if (eventCoreAuthProxy) return send(res, 404, { error: 'demo_api_disabled' });
  if (method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true, mode: 'LOCAL_DEMO_ONLY', storage: 'local-json', productionConnected: false, time: new Date().toISOString() });
  if (method === 'GET' && url.pathname === '/api/dashboard') return send(res, 200, await service.getDashboard());
  if (method === 'GET' && url.pathname === '/api/leads') return send(res, 200, await service.listLeads(parseListOptions(url, 'leads')));
  if (method === 'GET' && url.pathname === '/api/tasks') return send(res, 200, await service.listTasks(parseListOptions(url, 'tasks')));
  if (method === 'GET' && url.pathname === '/api/events') return send(res, 200, await service.listEvents(parseListOptions(url, 'events')));
  if (method === 'GET' && url.pathname === '/api/audit') return send(res, 200, await service.listAudit(parseListOptions(url, 'audit')));

  if (method === 'POST' && url.pathname === '/api/leads') {
    const item = await service.createLead(await readJson(req));
    return send(res, 201, { item });
  }

  const leadMatch = url.pathname.match(/^\/api\/leads\/([^/]+)$/);
  if (method === 'PATCH' && leadMatch) {
    const leadId = decodeURIComponent(leadMatch[1]);
    const item = await service.updateLead(leadId, await readJson(req));
    return item ? send(res, 200, { item }) : send(res, 404, { error: 'not_found' });
  }

  if (method === 'POST' && url.pathname === '/api/tasks') {
    const task = await service.createTask(await readJson(req));
    return task ? send(res, 201, { item: task }) : send(res, 404, { error: 'lead_not_found' });
  }

  const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (method === 'PATCH' && taskMatch) {
    const taskId = decodeURIComponent(taskMatch[1]);
    const item = await service.updateTask(taskId, await readJson(req));
    return item ? send(res, 200, { item }) : send(res, 404, { error: 'not_found' });
  }

  if (method === 'POST' && url.pathname === '/api/events/ingest') {
    const result = await service.ingestEvent(await readJson(req));
    if (result.missingLead) return send(res, 422, { error: 'lead_not_found' });
    return send(res, result.duplicate ? 200 : 202, { item: result.event, duplicate: result.duplicate });
  }

  return send(res, 404, { error: 'not_found' });
}

const server = http.createServer(async (req, res) => {
  try {
    const hostHeader = String(req.headers.host || '');
    const url = new URL(req.url || '/', `http://${hostHeader || '127.0.0.1'}`);
    const trustedClientKey = resolveIncomingClientAddress(req, url);
    if (!trustedClientKey) return send(res, 403, { error: 'local_only' });
    if (req.headers.origin) {
      let origin;
      try { origin = new URL(req.headers.origin); }
      catch { return send(res, 403, { error: 'origin_not_allowed' }); }
      const trustedProxyOrigin = eventCoreAuthProxy &&
        origin.protocol === 'https:' &&
        origin.origin === (publicOrigin || process.env.KEY_EVENT_CORE_ORIGIN) &&
        origin.pathname === '/' && !origin.search && !origin.hash &&
        !origin.username && !origin.password;
      const trustedLoopbackHttpOrigin = loopbackHttpOriginEnabled &&
        eventCoreAuthProxy &&
        !edgeConfigPresent &&
        origin.protocol === 'http:' &&
        origin.hostname.toLowerCase() === 'localhost' &&
        url.hostname.toLowerCase() === 'localhost' &&
        origin.port === String(port) &&
        origin.pathname === '/' && !origin.search && !origin.hash &&
        !origin.username && !origin.password;
      const localSameOrigin = !eventCoreAuthProxy &&
        ['http:', 'https:'].includes(origin.protocol) &&
        allowedHosts.has(origin.hostname.toLowerCase()) &&
        origin.port === String(port);
      if (!trustedProxyOrigin && !trustedLoopbackHttpOrigin && !localSameOrigin) {
        return send(res, 403, { error: 'origin_not_allowed' });
      }
    }
    if (url.pathname.startsWith('/api/')) {
      const authRoute = ['/api/auth/login', '/api/auth/logout', '/api/auth/first-login/change', '/api/auth/employees', '/api/auth/mfa/enrollment/start', '/api/auth/mfa/enrollment/confirm', '/api/auth/mfa/verify'].includes(url.pathname) ||
        /^\/api\/auth\/employees\/[A-Za-z0-9][A-Za-z0-9._-]{2,63}\/temporary-password$/.test(url.pathname) ||
        /^\/api\/auth\/employees\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/deactivate$/i.test(url.pathname);
      const crmRoute = url.pathname === '/api/crm/me' || url.pathname === '/api/crm/agents' || url.pathname === '/api/crm/workload' || url.pathname === '/api/crm/leads' || url.pathname.startsWith('/api/crm/leads/') || url.pathname === '/api/crm/deals' || url.pathname.startsWith('/api/crm/deals/') ||
        url.pathname === '/api/crm/tasks' || url.pathname.startsWith('/api/crm/tasks/') || url.pathname.startsWith('/api/crm/catalog/') || url.pathname.startsWith('/api/crm/contact-identity/') || url.pathname === '/api/crm/calendar' || url.pathname === '/api/crm/calendar/events' || url.pathname.startsWith('/api/crm/calendar/events/') || url.pathname === '/api/crm/attachments' || url.pathname.startsWith('/api/crm/attachments/');
      if (eventCoreAuthProxy && (authRoute || crmRoute)) {
        const method = String(req.method || 'GET').toUpperCase();
        if (method !== 'GET' && typeof req.headers.origin !== 'string') {
          return send(res, 403, { error: 'origin_required' });
        }
        const body = method === 'GET' ? undefined : await readJson(req, authRoute ? 4096 : 16384);
        const result = await eventCoreAuthProxy({
          method,
          url: url.pathname + url.search,
          headers: req.headers,
          trustedClientKey,
          ...(body !== undefined ? { body } : {})
        });
        return send(res, result.status, result.body, result.headers);
      }
      return await api(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method_not_allowed' }, { allow: 'GET, HEAD' });
    const requested = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = path.resolve(publicDir, `.${requested}`);
    if (!file.startsWith(`${publicDir}${path.sep}`) && file !== path.join(publicDir, 'index.html')) return send(res, 403, 'forbidden');
    let content; try { content = await fs.readFile(file); } catch { return send(res, 404, 'not_found'); }
    return send(res, 200, content.toString('utf8'), { 'content-type': contentTypes[path.extname(file)] || 'application/octet-stream' });
  } catch (error) {
    if (res.headersSent) { res.destroy(); return; }
    const status = Number.isInteger(error.status) ? error.status : 500;
    return send(res, status, { error: status >= 500 ? 'internal_error' : error.message, ...(Number.isInteger(error.currentVersion) ? { currentVersion: error.currentVersion } : {}) });
  }
});
server.listen(port, host, () => console.log(`KEY OS Local Admin: http://${host}:${port} (${eventCoreAuthProxy ? 'EVENT_CORE_AUTH' : 'LOCAL_DEMO_ONLY'})`));
const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
