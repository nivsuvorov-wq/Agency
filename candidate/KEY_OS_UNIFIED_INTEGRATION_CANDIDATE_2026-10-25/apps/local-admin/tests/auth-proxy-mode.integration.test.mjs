import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { createHmac } from 'node:crypto';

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
      body: chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null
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
    assert.match(html, /id="employeeDirectoryRows"/);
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

    const directory = await fetch(base + '/api/auth/employees', {
      headers: { cookie: '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf }
    });
    assert.equal(directory.status, 200);
    assert.deepEqual(await directory.json(), { csrfToken: 'C'.repeat(43) });
    assert.equal(upstreamRequests[2].url, '/api/auth/employees');
    assert.equal(upstreamRequests[2].method, 'GET');
    assert.equal(upstreamRequests[2].cookie, '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf);
    assert.equal(upstreamRequests[2].body, null);
    assert.equal(upstreamRequests.length, 3, 'directory GET is the only additional read-only auth route');

    const deals = await fetch(base + '/api/crm/deals?limit=100', {
      headers: { cookie: '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf }
    });
    assert.equal(deals.status, 200);
    assert.deepEqual(await deals.json(), { csrfToken: 'C'.repeat(43) });
    assert.equal(upstreamRequests[3].url, '/api/crm/deals?limit=100');
    assert.equal(upstreamRequests[3].method, 'GET');
    assert.equal(upstreamRequests[3].cookie, '__Host-key_os_session=opaque; __Host-key_os_csrf=' + csrf);
    assert.equal(upstreamRequests.length, 4, 'deal inbox GET is forwarded through the explicit authenticated CRM route');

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


test('edge mode accepts only the configured proxy host and signs the single forwarded client IP', async () => {
  const edgeTemp = await mkdtemp(path.join(os.tmpdir(), 'key-os-edge-proxy-'));
  const secret = 'edge-bff-client-identity-secret-at-least-32-bytes';
  const upstreamRequests = [];
  const edgeUpstream = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    upstreamRequests.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
  const upstreamPort = await listen(edgeUpstream);
  const reservation = http.createServer();
  const appPort = await listen(reservation);
  await new Promise(resolve => reservation.close(resolve));
  const publicOrigin = 'https://127.0.0.1:' + appPort;
  const edgeApp = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(appPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: publicOrigin,
      KEY_LOCAL_ADMIN_PUBLIC_ORIGIN: publicOrigin,
      KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS: '127.0.0.1/32',
      KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET: secret
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  edgeApp.stderr.on('data', chunk => { stderr += chunk.toString(); });
  const url = 'http://127.0.0.1:' + appPort;
  const ingressHeaders = { host: '127.0.0.1:' + appPort, 'x-forwarded-for': '203.0.113.9' };
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        const response = await fetch(url + '/api/runtime', { headers: ingressHeaders });
        if (response.ok) { ready = true; break; }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.equal(ready, true, stderr);
    const wrongOrigin = await fetch(url + '/api/runtime', { headers: { ...ingressHeaders, origin: 'https://attacker.example' } });
    assert.equal(wrongOrigin.status, 403);
    const chainedAddress = await fetch(url + '/api/runtime', { headers: { ...ingressHeaders, 'x-forwarded-for': '203.0.113.9, 198.51.100.4' } });
    assert.equal(chainedAddress.status, 403);
    const login = await fetch(url + '/api/auth/login', {
      method: 'POST',
      headers: { ...ingressHeaders, origin: publicOrigin, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'agent.test', password: 'synthetic-password' })
    });
    assert.equal(login.status, 200);
    assert.equal(upstreamRequests.length, 1);
    const forwarded = upstreamRequests[0].headers;
    assert.equal(forwarded['x-key-os-client-address'], '203.0.113.9');
    const canonical = [
      'key-os-client-identity-v1',
      forwarded['x-key-os-client-timestamp'],
      'POST',
      '/api/auth/login',
      '203.0.113.9'
    ].join('\n');
    assert.equal(
      forwarded['x-key-os-client-signature'],
      createHmac('sha256', secret).update(canonical, 'utf8').digest('hex')
    );
    assert.equal(forwarded['x-forwarded-for'], undefined, 'raw forwarding headers must not cross the BFF boundary');
  } catch (error) {
    throw new Error(stderr ? error.message + '\n' + stderr : error.message);
  } finally {
    if (edgeApp && edgeApp.exitCode === null) {
      edgeApp.kill('SIGTERM');
      await Promise.race([once(edgeApp, 'exit'), new Promise(resolve => setTimeout(resolve, 1000))]);
    }
    await new Promise(resolve => edgeUpstream.close(resolve));
    await rm(edgeTemp, { recursive: true, force: true });
  }
});
