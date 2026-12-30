import http from 'node:http';
import { randomUUID } from 'node:crypto';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export function createKeyHttpServer({ ingress, voiceTranscription, getVoicePrincipal, maxAudioBytes, internalApiToken, crmHandler = null, employeeLoginHandler = null, employeeLogoutHandler = null, employeeMfaHandler = null, employeeFirstLoginHandler = null, employeeProvisionHandler = null, employeeDeactivationHandler = null, employeeDirectoryHandler = null, readinessHandler = null, loginMaxBodyBytes = 4096, logoutMaxBodyBytes = 1024, mfaMaxBodyBytes = 4096, firstLoginMaxBodyBytes = 4096, employeeProvisionMaxBodyBytes = 4096, employeeDeactivationMaxBodyBytes = 1024 }) {
  if (crmHandler !== null && typeof crmHandler !== 'function') throw new TypeError('crm_handler_must_be_function');
  if (employeeLoginHandler !== null && typeof employeeLoginHandler !== 'function') throw new TypeError('employee_login_handler_must_be_function');
  if (employeeLogoutHandler !== null && typeof employeeLogoutHandler !== 'function') throw new TypeError('employee_logout_handler_must_be_function');
  if (employeeMfaHandler !== null && typeof employeeMfaHandler !== 'function') throw new TypeError('employee_mfa_handler_must_be_function');
  if (employeeFirstLoginHandler !== null && typeof employeeFirstLoginHandler !== 'function') throw new TypeError('employee_first_login_handler_must_be_function');
  if (employeeProvisionHandler !== null && typeof employeeProvisionHandler !== 'function') throw new TypeError('employee_provision_handler_must_be_function');
  if (employeeDeactivationHandler !== null && typeof employeeDeactivationHandler !== 'function') throw new TypeError('employee_deactivation_handler_must_be_function');
  if (employeeDirectoryHandler !== null && typeof employeeDirectoryHandler !== 'function') throw new TypeError('employee_directory_handler_must_be_function');
  if (readinessHandler !== null && typeof readinessHandler !== 'function') throw new TypeError('readiness_handler_must_be_function');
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

    // Request stream errors can occur before authentication, while reading the raw body.
    // Never log request bodies, headers, or contact details here.
    req.on('error', () => {
      if (!res.headersSent && !res.destroyed && !req.socket.destroyed) {
        send(400, { error: 'invalid_request' });
      }
    });

    try {
      const url = new URL(req.url || '/', 'http://localhost');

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
          const result = await voiceTranscription({ method: req.method, headers: req.headers, body: Buffer.concat(chunks) });
          return send(result.status, result.body, result.headers);
        } catch {
          return send(400, { error: 'invalid_audio_request' });
        }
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
          requestId: randomUUID(),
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
    } catch {
      // If a client disconnects, the socket is already gone; do not crash the process or log PII.
      if (!res.headersSent && !res.destroyed && !req.socket.destroyed) send(400, { error: 'invalid_request' });
      else if (!res.destroyed && req.socket.destroyed) res.destroy();
    }
  });

  server.on('clientError', (_error, socket) => {
    if (socket.destroyed || !socket.writable) return;
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  });
  return server;
}
