import http from 'node:http';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

export function createKeyHttpServer({ ingress, voiceTranscription, getVoicePrincipal, maxAudioBytes, internalApiToken }) {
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

      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 256 * 1024) {
          if (!res.headersSent && !res.destroyed && !req.socket.destroyed) {
            res.writeHead(413);
            res.end();
          }
          return;
        }
        chunks.push(chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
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
