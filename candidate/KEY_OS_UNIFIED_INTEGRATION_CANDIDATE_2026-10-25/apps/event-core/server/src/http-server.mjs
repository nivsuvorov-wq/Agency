import http from 'node:http';
import { randomUUID } from 'node:crypto';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };


const SAFE_LOG_TOKEN = /^[A-Za-z0-9_.-]{1,64}$/;

function safeLogToken(value) {
  return typeof value === 'string' && SAFE_LOG_TOKEN.test(value) ? value : undefined;
}

function routeTemplateFor(pathname) {
  if (pathname === '/api/voice/transcribe') return '/api/voice/transcribe';
  if (pathname === '/api/auth/login') return '/api/auth/login';
  if (pathname === '/api/auth/logout') return '/api/auth/logout';
  if (pathname === '/api/auth/first-login/change') return '/api/auth/first-login/change';
  if (pathname === '/api/auth/employees') return '/api/auth/employees';
  if (/^\/api\/auth\/employees\/[^/]+\/temporary-password$/.test(pathname)) {
    return '/api/auth/employees/:username/temporary-password';
  }
  if (/^\/api\/auth\/employees\/[0-9a-f-]{36}\/deactivate$/i.test(pathname)) {
    return '/api/auth/employees/:employeeId/deactivate';
  }
  if (pathname.startsWith('/api/auth/mfa/')) return '/api/auth/mfa/:action';
  if (pathname === '/api/crm' || pathname.startsWith('/api/crm/')) return '/api/crm/:route';
  if (/^\/webhooks\/forms\/[a-zA-Z0-9_-]{1,100}$/.test(pathname)) return '/webhooks/forms/:provider';
  if (pathname === '/internal/leads') return '/internal/leads';
  if (pathname === '/health') return '/health';
  if (pathname === '/ready') return '/ready';
  return 'unmatched';
}

function safeStackLocation(error) {
  if (typeof error?.stack !== 'string') return undefined;
  for (const line of error.stack.split('\n').slice(1)) {
    const match = line.match(/(?:^|[\\/])([A-Za-z0-9_.-]+\.(?:mjs|js|cjs)):(\d+):(\d+)\)?$/);
    if (match) return match[1] + ':' + match[2] + ':' + match[3];
  }
  return undefined;
}

function logUnexpectedHttpFailure(logger, { requestId, method, routeTemplate }, error) {
  const event = { event: 'http_request_failed' };
  const safeRequestId = safeLogToken(requestId);
  const safeMethod = safeLogToken(method);
  const errorName = safeLogToken(error?.name);
  const errorCode = safeLogToken(error?.code);
  const stackLocation = safeStackLocation(error);
  if (safeRequestId) event.requestId = safeRequestId;
  if (safeMethod) event.method = safeMethod;
  if (typeof routeTemplate === 'string') event.routeTemplate = routeTemplate;
  if (errorName) event.errorName = errorName;
  if (errorCode) event.errorCode = errorCode;
  if (stackLocation) event.stackLocation = stackLocation;
  try { logger(event); } catch { /* Diagnostics must never change request behavior. */ }
}

export function createKeyHttpServer({ ingress, voiceTranscription, getVoicePrincipal, maxAudioBytes, internalApiToken, crmHandler = null, employeeLoginHandler = null, employeeLogoutHandler = null, employeeMfaHandler = null, employeeFirstLoginHandler = null, employeeProvisionHandler = null, employeeDeactivationHandler = null, employeeDirectoryHandler = null, readinessHandler = null, loginMaxBodyBytes = 4096, logoutMaxBodyBytes = 1024, mfaMaxBodyBytes = 4096, firstLoginMaxBodyBytes = 4096, employeeProvisionMaxBodyBytes = 4096, employeeDeactivationMaxBodyBytes = 1024, logger = event => console.error(JSON.stringify(event)) }) {
  if (crmHandler !== null && typeof crmHandler !== 'function') throw new TypeError('crm_handler_must_be_function');
  if (employeeLoginHandler !== null && typeof employeeLoginHandler !== 'function') throw new TypeError('employee_login_handler_must_be_function');
  if (employeeLogoutHandler !== null && typeof employeeLogoutHandler !== 'function') throw new TypeError('employee_logout_handler_must_be_function');
  if (employeeMfaHandler !== null && typeof employeeMfaHandler !== 'function') throw new TypeError('employee_mfa_handler_must_be_function');
  if (employeeFirstLoginHandler !== null && typeof employeeFirstLoginHandler !== 'function') throw new TypeError('employee_first_login_handler_must_be_function');
  if (employeeProvisionHandler !== null && typeof employeeProvisionHandler !== 'function') throw new TypeError('employee_provision_handler_must_be_function');
  if (employeeDeactivationHandler !== null && typeof employeeDeactivationHandler !== 'function') throw new TypeError('employee_deactivation_handler_must_be_function');
  if (employeeDirectoryHandler !== null && typeof employeeDirectoryHandler !== 'function') throw new TypeError('employee_directory_handler_must_be_function');
  if (readinessHandler !== null && typeof readinessHandler !== 'function') throw new TypeError('readiness_handler_must_be_function');
  if (typeof logger !== 'function') throw new TypeError('http_error_logger_must_be_function');
  if (employeeLoginHandler !== null && (!Number.isSafeInteger(loginMaxBodyBytes) || loginMaxBodyBytes < 256 || loginMaxBodyBytes > 65536)) throw new TypeError('invalid_login_body_limit');
  if (employeeLogoutHandler !== null && (!Number.isSafeInteger(logoutMaxBodyBytes) || logoutMaxBodyBytes < 2 || logoutMaxBodyBytes > 4096)) throw new TypeError('invalid_logout_body_limit');
  if (employeeMfaHandler !== null && (!Number.isSafeInteger(mfaMaxBodyBytes) || mfaMaxBodyBytes < 256 || mfaMaxBodyBytes > 65536)) throw new TypeError('invalid_mfa_body_limit');
  if (employeeFirstLoginHandler !== null && (!Number.isSafeInteger(firstLoginMaxBodyBytes) || firstLoginMaxBodyBytes < 256 || firstLoginMaxBodyBytes > 16384)) throw new TypeError('invalid_first_login_body_limit');
  if (employeeProvisionHandler !== null && (!Number.isSafeInteger(employeeProvisionMaxBodyBytes) || employeeProvisionMaxBodyBytes < 256 || employeeProvisionMaxBodyBytes > 16384)) throw new TypeError('invalid_employee_provision_body_limit');
  if (employeeDeactivationHandler !== null && (!Number.isSafeInteger(employeeDeactivationMaxBodyBytes) || employeeDeactivationMaxBodyBytes < 2 || employeeDeactivationMaxBodyBytes > 4096)) throw new TypeError('invalid_employee_deactivation_body_limit');
  const server = http.createServer(async (req, res) => {
    const send = (status, body, headers = {}) => {
      if (res.headersSent || res.destroyed || req.socket.destroyed) return;
      res.writeHead(status, { ...JSON_HEADERS, ...headers });
      res.end(JSON.stringify(body));
    };

    const requestId = randomUUID();
    const requestMethod = typeof req.method === 'string' && /^[A-Za-z]{1,10}$/.test(req.method)
      ? req.method.toUpperCase()
      : 'UNKNOWN';
    let routeTemplate = 'unmatched';
    let clientRequestError = false;

    // Request stream errors can occur before authentication, while reading the raw body.
    // Never log request bodies, headers, or contact details here.
    req.on('error', () => {
      clientRequestError = true;
      if (!res.headersSent && !res.destroyed && !req.socket.destroyed) {
        send(400, { error: 'invalid_request' });
      }
    });

    try {
      const url = new URL(req.url || '/', 'http://localhost');
      routeTemplate = routeTemplateFor(url.pathname);

      // Audio has a dedicated bounded raw-body path; do not route it through the 256 KB JSON ingress limit.
      if (url.pathname === '/api/voice/transcribe') {
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (!getVoicePrincipal(req.headers)) return send(401, { error: 'unauthorized' });
        const declaredLength = Number(req.headers['content-length'] || 0);
        if (declaredLength > maxAudioBytes) return send(413, { error: 'audio_too_large', maxBytes: maxAudioBytes });
        const chunks = [];
        let size = 0;
        try {
          for await (const chunk of req) {
            size += chunk.length;
            if (size > maxAudioBytes) {
              req.resume();
              return send(413, { error: 'audio_too_large', maxBytes: maxAudioBytes });
            }
            chunks.push(chunk);
          }
        } catch {
          return send(400, { error: 'invalid_audio_request' });
        }
        const result = await voiceTranscription({ method: req.method, headers: req.headers, body: Buffer.concat(chunks) });
        return send(result.status, result.body, result.headers);
      }

      const isMfaRoute = url.pathname.startsWith('/api/auth/mfa/');
      const isFirstLoginRoute = url.pathname === '/api/auth/first-login/change';
      const isEmployeeDirectoryRoute = url.pathname === '/api/auth/employees' && req.method === 'GET';
      const isEmployeeProvisionRoute = url.pathname === '/api/auth/employees' ||
        /^\/api\/auth\/employees\/[A-Za-z0-9][A-Za-z0-9._-]{2,63}\/temporary-password$/.test(url.pathname);
      const isEmployeeDeactivationRoute = /^\/api\/auth\/employees\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/deactivate$/i.test(url.pathname);
      const requestBodyLimit = isEmployeeDirectoryRoute && employeeDirectoryHandler
        ? 1024
        : (url.pathname === '/api/auth/login' && employeeLoginHandler
        ? loginMaxBodyBytes
        : (url.pathname === '/api/auth/logout' && employeeLogoutHandler
          ? logoutMaxBodyBytes
          : (isFirstLoginRoute && employeeFirstLoginHandler
            ? firstLoginMaxBodyBytes
            : (isEmployeeDeactivationRoute && employeeDeactivationHandler
              ? employeeDeactivationMaxBodyBytes
              : (isEmployeeProvisionRoute && employeeProvisionHandler
                ? employeeProvisionMaxBodyBytes
                : (isMfaRoute && employeeMfaHandler ? mfaMaxBodyBytes : 256 * 1024))))));
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > requestBodyLimit) {
          if (!res.headersSent && !res.destroyed && !req.socket.destroyed) {
            res.writeHead(413);
            res.end();
          }
          return;
        }
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      if (url.pathname === '/api/auth/login') {
        if (!employeeLoginHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > loginMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' ||
            contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        let body;
        if (rawBody.length > 0) {
          try { body = JSON.parse(rawBody); }
          catch { return send(400, { error: 'invalid_json' }); }
        }
        const result = await employeeLoginHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (url.pathname === '/api/auth/logout') {
        if (!employeeLogoutHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > logoutMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' ||
            contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        if (!rawBody) return send(400, { error: 'invalid_request' });
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeLogoutHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (url.pathname === '/api/auth/first-login/change') {
        if (!employeeFirstLoginHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > firstLoginMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' ||
            contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        if (!rawBody) return send(400, { error: 'invalid_request' });
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeFirstLoginHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (isEmployeeDirectoryRoute) {
        if (!employeeDirectoryHandler) return send(404, { error: 'not_found' });
        if (size !== 0) return send(400, { error: 'invalid_request' });
        const result = await employeeDirectoryHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          requestId: randomUUID()
        });
        return send(result.status, result.body, result.headers);
      }
      if (isEmployeeDeactivationRoute) {
        if (!employeeDeactivationHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > employeeDeactivationMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' ||
            contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        if (!rawBody) return send(400, { error: 'invalid_request' });
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeDeactivationHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (isEmployeeProvisionRoute) {
        if (!employeeProvisionHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > employeeProvisionMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' ||
            contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        if (!rawBody) return send(400, { error: 'invalid_request' });
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeProvisionHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (url.pathname.startsWith('/api/auth/mfa/')) {
        if (!employeeMfaHandler) return send(404, { error: 'not_found' });
        if (size > mfaMaxBodyBytes) return send(413, { error: 'request_too_large' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (!rawBody) return send(400, { error: 'invalid_request' });
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeMfaHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          bodyBytes: size,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (/^\/api\/crm(?:\/|$)/.test(url.pathname)) {
        // CRM is mounted only by the explicit Event Core server composition.
        if (!crmHandler) return send(404, { error: 'not_found' });
        let body;
        if (rawBody.length > 0) {
          try { body = JSON.parse(rawBody); }
          catch { return send(400, { error: 'invalid_json' }); }
        }
        const result = await crmHandler({
          method: req.method,
          url: url.pathname + url.search,
          headers: req.headers,
          body,
          requestId,
          remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true });
      if (req.method === 'GET' && url.pathname === '/ready') {
        const peer = req.socket.remoteAddress;
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer)) return send(404, { ok: false });
        if (!readinessHandler) return send(503, { ok: false });
        try {
          if (await readinessHandler() !== true) return send(503, { ok: false });
          return send(200, { ok: true });
        } catch {
          return send(503, { ok: false });
        }
      }
      if (req.method === 'POST' && url.pathname === '/internal/leads') {
        const auth = req.headers.authorization || '';
        if (auth !== `Bearer ${internalApiToken}`) return send(401, { error: 'unauthorized' });
        return send(410, { error: 'direct_ingress_disabled', detail: 'Use verified provider webhook; CRM connector must be configured separately.' });
      }
      const match = url.pathname.match(/^\/webhooks\/forms\/([a-zA-Z0-9_-]{1,100})$/);
      if (req.method === 'POST' && match) {
        const result = await ingress({ provider: match[1], rawBody, headers: req.headers });
        return send(result.status, result.body);
      }
      return send(404, { error: 'not_found' });
    } catch (error) {
      // Client-side stream failures remain 400s; unexpected application failures are logged
      // with bounded metadata only and return a correlated 500 without exposing error details.
      if (clientRequestError || req.aborted) {
        if (!res.headersSent && !res.destroyed && !req.socket.destroyed) send(400, { error: 'invalid_request' });
        else if (!res.destroyed && req.socket.destroyed) res.destroy();
        return;
      }
      if (!req.socket.destroyed) {
        logUnexpectedHttpFailure(logger, {
          requestId,
          method: requestMethod,
          routeTemplate
        }, error);
      }
      if (!res.headersSent && !res.destroyed && !req.socket.destroyed) {
        send(500, { error: 'internal_server_error', requestId }, { 'x-request-id': requestId });
      } else if (!res.destroyed && req.socket.destroyed) {
        res.destroy();
      }
    }
  });

  server.on('clientError', (_error, socket) => {
    if (socket.destroyed || !socket.writable) return;
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  });
  return server;
}
