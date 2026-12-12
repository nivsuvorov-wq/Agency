import http from 'node:http';
import { randomUUID } from 'node:crypto';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export function createKeyHttpServer({ ingress, voiceTranscription, getVoicePrincipal, maxAudioBytes, internalApiToken, crmHandler = null, employeeLoginHandler = null, employeeMfaHandler = null, employeeLogoutHandler = null, employeeCredentialIssueHandler = null, employeeCredentialCompletionHandler = null, loginMaxBodyBytes = 4096, mfaMaxBodyBytes = 4096, logoutMaxBodyBytes = 1024, credentialCompletionMaxBodyBytes = 4096 }) {
  if (crmHandler !== null && typeof crmHandler !== 'function') throw new TypeError('crm_handler_must_be_function');
  if (employeeLoginHandler !== null && typeof employeeLoginHandler !== 'function') throw new TypeError('employee_login_handler_must_be_function');
  if (employeeMfaHandler !== null && typeof employeeMfaHandler !== 'function') throw new TypeError('employee_mfa_handler_must_be_function');
  if (employeeLogoutHandler !== null && typeof employeeLogoutHandler !== 'function') throw new TypeError('employee_logout_handler_must_be_function');
  if (employeeCredentialIssueHandler !== null && typeof employeeCredentialIssueHandler !== 'function') throw new TypeError('employee_credential_issue_handler_must_be_function');
  if (employeeCredentialCompletionHandler !== null && typeof employeeCredentialCompletionHandler !== 'function') throw new TypeError('employee_credential_completion_handler_must_be_function');
  if (employeeCredentialCompletionHandler !== null && (!Number.isSafeInteger(credentialCompletionMaxBodyBytes) || credentialCompletionMaxBodyBytes < 256 || credentialCompletionMaxBodyBytes > 16384)) throw new TypeError('invalid_credential_completion_body_limit');
  if (employeeLoginHandler !== null && (!Number.isSafeInteger(loginMaxBodyBytes) || loginMaxBodyBytes < 256 || loginMaxBodyBytes > 65536)) throw new TypeError('invalid_login_body_limit');
  if (employeeMfaHandler !== null && (!Number.isSafeInteger(mfaMaxBodyBytes) || mfaMaxBodyBytes < 256 || mfaMaxBodyBytes > 65536)) throw new TypeError('invalid_mfa_body_limit');
  if (employeeLogoutHandler !== null && (!Number.isSafeInteger(logoutMaxBodyBytes) || logoutMaxBodyBytes < 2 || logoutMaxBodyBytes > 4096)) throw new TypeError('invalid_logout_body_limit');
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
      const isLogoutRoute = url.pathname === '/api/auth/logout';
      const isCredentialIssueRoute = /^\/api\/auth\/employees\/[0-9a-f-]{36}\/(?:activation-link|password-reset-link)$/.test(url.pathname);
      const isCredentialCompletionRoute = url.pathname === '/api/auth/activate' || url.pathname === '/api/auth/password-reset';
      let requestBodyLimit = 256 * 1024;
      if (isCredentialCompletionRoute && employeeCredentialCompletionHandler) requestBodyLimit = credentialCompletionMaxBodyBytes;
      else if (isCredentialIssueRoute && employeeCredentialIssueHandler) requestBodyLimit = 2;
      else if (url.pathname === '/api/auth/login' && employeeLoginHandler) requestBodyLimit = loginMaxBodyBytes;
      else if (isMfaRoute && employeeMfaHandler) requestBodyLimit = mfaMaxBodyBytes;
      else if (isLogoutRoute && employeeLogoutHandler) requestBodyLimit = logoutMaxBodyBytes;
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
      if (isCredentialCompletionRoute) {
        if (!employeeCredentialCompletionHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > credentialCompletionMaxBodyBytes) return send(413, { error: 'request_too_large' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' || contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        let body;
        try { body = JSON.parse(rawBody); }
        catch { return send(400, { error: 'invalid_json' }); }
        const result = await employeeCredentialCompletionHandler({
          method: req.method, url: url.pathname + url.search, headers: req.headers,
          body, bodyBytes: size, requestId: randomUUID(), remoteAddress: req.socket.remoteAddress || null
        });
        return send(result.status, result.body, result.headers);
      }
      if (isCredentialIssueRoute) {
        if (!employeeCredentialIssueHandler) return send(404, { error: 'not_found' });
        if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' }, { allow: 'POST' });
        if (size > 2) return send(400, { error: 'invalid_request' });
        const contentType = req.headers['content-type'] || '';
        if (typeof contentType !== 'string' || contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
          return send(415, { error: 'json_required' });
        }
        let body = null;
        if (rawBody.length) {
          try { body = JSON.parse(rawBody); }
          catch { return send(400, { error: 'invalid_json' }); }
        }
        const result = await employeeCredentialIssueHandler({
          method: req.method, url: url.pathname + url.search, headers: req.headers,
          body, bodyBytes: size, requestId: randomUUID(), remoteAddress: req.socket.remoteAddress || null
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
          body
        });
        return send(result.status, result.body, result.headers);
      }
      if (req.method === 'GET' && url.pathname === '/health') return send(200, { ok: true });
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
