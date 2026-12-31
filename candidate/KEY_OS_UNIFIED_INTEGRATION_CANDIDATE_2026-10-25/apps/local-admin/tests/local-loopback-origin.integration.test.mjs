import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

function requestAsLocalhost(port, pathname, { method = 'GET', origin, body } = {}) {
  return new Promise((resolve, reject) => {
    const headers = { host: 'localhost:' + port };
    if (origin) headers.origin = origin;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: pathname,
      method,
      headers
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode,
          json: () => JSON.parse(raw)
        });
      });
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function waitForRuntime(port) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const response = await requestAsLocalhost(port, '/api/runtime');
      if (response.status === 200) return response.json();
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Local Admin did not become ready');
}

test('explicit local-only mode accepts localhost HTTP Origin and rewrites it to the canonical HTTPS Event Core Origin', async () => {
  const upstreamRequests = [];
  const upstream = http.createServer(async (req, res) => {
    for await (const _chunk of req) {}
    upstreamRequests.push({ method: req.method, url: req.url, origin: req.headers.origin });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
  const upstreamPort = await listen(upstream);
  const reservation = http.createServer();
  const appPort = await listen(reservation);
  await new Promise(resolve => reservation.close(resolve));

  const app = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(appPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://localhost:' + appPort,
      KEY_LOCAL_ADMIN_ALLOW_LOOPBACK_HTTP_ORIGIN: 'true'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  app.stderr.on('data', chunk => { stderr += chunk.toString(); });
  try {
    assert.deepEqual(await waitForRuntime(appPort), {
      authProxyEnabled: true,
      mode: 'EVENT_CORE_AUTH'
    });

    const noOrigin = await requestAsLocalhost(appPort, '/api/auth/login', {
      method: 'POST',
      body: { username: 'owner.manager', password: 'synthetic-password' }
    });
    assert.equal(noOrigin.status, 403);

    const mismatchedLoopbackHost = await requestAsLocalhost(appPort, '/api/auth/login', {
      method: 'POST',
      origin: 'http://127.0.0.1:' + appPort,
      body: { username: 'owner.manager', password: 'synthetic-password' }
    });
    assert.equal(mismatchedLoopbackHost.status, 403);

    const untrusted = await requestAsLocalhost(appPort, '/api/auth/login', {
      method: 'POST',
      origin: 'http://attacker.example:' + appPort,
      body: { username: 'owner.manager', password: 'synthetic-password' }
    });
    assert.equal(untrusted.status, 403);
    assert.deepEqual(upstreamRequests, [], 'invalid browser origins must not reach Event Core');

    const login = await requestAsLocalhost(appPort, '/api/auth/login', {
      method: 'POST',
      origin: 'http://localhost:' + appPort,
      body: { username: 'owner.manager', password: 'synthetic-password' }
    });
    assert.equal(login.status, 200);
    assert.deepEqual(upstreamRequests, [{
      method: 'POST',
      url: '/api/auth/login',
      origin: 'https://localhost:' + appPort
    }], 'the BFF must replace the local HTTP Origin with the exact canonical HTTPS Event Core Origin');
  } catch (error) {
    throw new Error(stderr ? error.message + '\n' + stderr : error.message);
  } finally {
    if (app.exitCode === null) {
      app.kill('SIGTERM');
      await Promise.race([once(app, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
    }
    await new Promise(resolve => upstream.close(resolve));
  }
});
