import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let appProcess;
let upstream;
let temp;
let base;
let upstreamRequests = [];

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}
async function waitForRuntime(url) {
  for (let i = 0; i < 100; i++) {
    try {
      const response = await fetch(url + '/api/runtime');
      if (response.ok) return response.json();
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Local Admin auth proxy did not start');
}

test('Event Core mode proxies auth only and never initializes or serves demo JSON records', async () => {
  temp = await mkdtemp(path.join(os.tmpdir(), 'key-os-auth-proxy-'));
  upstreamRequests = [];
  upstream = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    upstreamRequests.push({
      method: req.method,
      url: req.url,
      origin: req.headers.origin,
      cookie: req.headers.cookie || null,
      body: JSON.parse(Buffer.concat(chunks).toString('utf8'))
    });
    const csrf = 'C'.repeat(43);
    res.writeHead(200, {
      'content-type': 'application/json',
      'set-cookie': req.url === '/api/auth/logout'
        ? ['__Host-key_os_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax', '__Host-key_os_csrf=; Path=/; Max-Age=0; Secure; SameSite=Strict']
        : ['__Host-key_os_session=opaque; Path=/; Secure; HttpOnly; SameSite=Lax', '__Host-key_os_csrf=' + csrf + '; Path=/; Secure; SameSite=Strict']
    });
    res.end(JSON.stringify({ csrfToken: csrf }));
  });
  const upstreamPort = await listen(upstream);
  const appPort = 44000 + Math.floor(Math.random() * 15000);
  const storePath = path.join(temp, 'must-not-exist.json');
  appProcess = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(appPort),
      KEY_LOCAL_DATA_FILE: storePath,
      KEY_LOCAL_SEED_FILE: path.join(root, 'data', 'seed.json'),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  appProcess.stderr.on('data', chunk => { stderr += chunk.toString(); });
  base = 'http://127.0.0.1:' + appPort;
  try {
    const runtime = await waitForRuntime(base);
    assert.deepEqual(runtime, { authProxyEnabled: true, mode: 'EVENT_CORE_AUTH' });
    const page = await fetch(base);
    const html = await page.text();
    assert.match(html, /auth-ui\.js/);
    assert.match(html, /id="loginForm"/);
    assert.match(html, /id="authenticatedPanel"/);
    assert.doesNotMatch(html, /id="enrollmentPanel"/, 'MFA enrollment remains deferred and must not be presented as an available flow');
    assert.match(html, /id="firstLoginForm"/);
    assert.match(html, /id="employeeProvisionPanel"/);
    const browserScript = await fetch(base + '/auth-ui.js');
    const browserCode = await browserScript.text();
    assert.equal(browserScript.status, 200);
    assert.doesNotMatch(browserCode, /localStorage|sessionStorage/);

    const demo = await fetch(base + '/api/leads');
    assert.equal(demo.status, 404);
    assert.deepEqual(await demo.json(), { error: 'demo_api_disabled' });

    const missingOrigin = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'owner.manager', password: 'test-password' })
    });
    assert.equal(missingOrigin.status, 403);
    assert.deepEqual(upstreamRequests, []);

    const wrongOrigin = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://untrusted.example', 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'owner.manager', password: 'test-password' })
    });
    assert.equal(wrongOrigin.status, 403);
    assert.deepEqual(await wrongOrigin.json(), { error: 'origin_not_allowed' });
    assert.deepEqual(upstreamRequests, [], 'an unconfigured browser origin must not reach Event Core');

    const login = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://crm.local', 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'owner.manager', password: 'test-password' })
    });
    assert.equal(login.status, 200);
    const loginCookies = typeof login.headers.getSetCookie === 'function' ? login.headers.getSetCookie() : [login.headers.get('set-cookie')];
    assert.match(loginCookies.join('; '), /__Host-key_os_session=opaque/);
    assert.match(loginCookies.join('; '), /__Host-key_os_csrf=C{43}/);
    assert.deepEqual(await login.json(), { csrfToken: 'C'.repeat(43) });
    assert.equal(upstreamRequests[0].origin, 'https://crm.local');
    assert.deepEqual(upstreamRequests[0].body, { username: 'owner.manager', password: 'test-password' });

    const csrf = 'C'.repeat(43);
    const logout = await fetch(base + '/api/auth/logout', {
      method: 'POST',
      headers: { origin: 'https://crm.local', cookie: '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf, 'x-csrf-token': csrf, 'content-type': 'application/json' },
      body: '{}'
    });
    assert.equal(logout.status, 200);
    const clearedCookies = typeof logout.headers.getSetCookie === 'function' ? logout.headers.getSetCookie() : [logout.headers.get('set-cookie')];
    assert.match(clearedCookies.join('; '), /__Host-key_os_session=;/);
    assert.match(clearedCookies.join('; '), /__Host-key_os_csrf=;/);
    assert.equal(upstreamRequests[1].url, '/api/auth/logout');
    assert.equal(upstreamRequests[1].method, 'POST');
    assert.equal(upstreamRequests[1].cookie, '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf);
    assert.deepEqual(upstreamRequests[1].body, {});
    assert.equal(upstreamRequests.length, 2, 'password login and logout are the only proxied auth round trips');

    await assert.rejects(readFile(storePath), { code: 'ENOENT' });
  } catch (error) {
    throw new Error(stderr ? error.message + '\n' + stderr : error.message);
  } finally {
    if (appProcess && appProcess.exitCode === null) {
      appProcess.kill('SIGTERM');
      await Promise.race([once(appProcess, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
    }
    if (upstream) await new Promise(resolve => upstream.close(resolve));
    if (temp) await rm(temp, { recursive: true, force: true });
  }
});
