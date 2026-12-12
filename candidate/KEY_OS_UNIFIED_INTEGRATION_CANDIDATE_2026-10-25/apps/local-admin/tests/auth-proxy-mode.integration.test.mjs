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
      contentType: req.headers['content-type'] || null,
      body: chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null
    });
    res.writeHead(202, {
      'content-type': 'application/json',
      'set-cookie': '__Host-key_os_session=opaque; Path=/; Secure; HttpOnly; SameSite=Strict'
    });
    res.end(JSON.stringify({
      challengeToken: 'T'.repeat(43),
      challengeType: 'mfa_enrollment',
      expiresAt: '2026-12-09T20:00:00.000Z'
    }));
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
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local',
      KEY_OS_ATTACHMENT_UPLOAD_ORIGINS: 'https://files.example.test'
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
    const csp = page.headers.get('content-security-policy') || '';
    assert.match(csp, /connect-src 'self' https:\/\/files\.example\.test;/);
    assert.doesNotMatch(csp, /connect-src[^;]*\*/);
    const html = await page.text();
    assert.match(html, /auth-ui\.js/);
    assert.match(html, /id="enrollmentPanel"/);
    const browserScript = await fetch(base + '/auth-ui.js');
    const browserCode = await browserScript.text();
    assert.equal(browserScript.status, 200);
    assert.doesNotMatch(browserCode, /localStorage|sessionStorage/);
    assert.match(browserCode, /__Host-key_os_csrf/);
    assert.match(browserCode, /auth\$\('#logoutBtn'\)\.hidden = false/);
    assert.match(browserCode, /auth\$\('#logoutBtn'\)\.hidden = true/);
    assert.match(browserCode, /Сессия истекла\. Войдите снова\./);
    assert.match(browserCode, /SameSite=Strict/);
    assert.match(browserCode, /function readCsrfCookie/);
    assert.match(browserCode, /fetch\('\/api\/crm\/me'/);
    assert.match(browserCode, /clearCsrfCookie\(\)/);
    assert.doesNotMatch(browserCode, /document\.cookie\s*=\s*['"]Domain=/);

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

    const login = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'owner.manager', password: 'test-password' })
    });
    assert.equal(login.status, 202);
    assert.match(login.headers.get('set-cookie') || '', /__Host-key_os_session=opaque/);
    assert.equal((await login.json()).challengeType, 'mfa_enrollment');
    assert.equal(upstreamRequests[0].origin, 'https://crm.local');
    assert.deepEqual(upstreamRequests[0].body, { username: 'owner.manager', password: 'test-password' });

    await fetch(base + '/api/auth/mfa/enrollment/start', {
      method: 'POST',
      headers: {
        origin: base,
        'content-type': 'application/json',
        cookie: '__Host-key_os_session=opaque'
      },
      body: JSON.stringify({ challengeToken: 'T'.repeat(43) })
    });
    assert.equal(upstreamRequests[1].cookie, '__Host-key_os_session=opaque');
    assert.equal(upstreamRequests[1].url, '/api/auth/mfa/enrollment/start');

    const removeSavedView = await fetch(base + '/api/crm/saved-views?id=123e4567-e89b-42d3-a456-426614174000', {
      method: 'DELETE',
      headers: {
        origin: base,
        cookie: '__Host-key_os_session=opaque',
        'x-csrf-token': 'C'.repeat(43)
      }
    });
    assert.equal(removeSavedView.status, 202);
    assert.equal(upstreamRequests[2].method, 'DELETE');
    assert.equal(upstreamRequests[2].url, '/api/crm/saved-views?id=123e4567-e89b-42d3-a456-426614174000');
    assert.equal(upstreamRequests[2].body, null);
    assert.equal(upstreamRequests[2].contentType, null);

    const restore = await fetch(base + '/api/crm/me', {
      headers: { cookie: '__Host-key_os_session=opaque; __Host-key_os_csrf=' + 'C'.repeat(43) }
    });
    assert.equal(restore.status, 202);
    assert.equal(upstreamRequests[3].url, '/api/crm/me');
    assert.match(upstreamRequests[3].cookie, /__Host-key_os_session=opaque/);
    assert.match(upstreamRequests[3].cookie, /__Host-key_os_csrf=/);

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
