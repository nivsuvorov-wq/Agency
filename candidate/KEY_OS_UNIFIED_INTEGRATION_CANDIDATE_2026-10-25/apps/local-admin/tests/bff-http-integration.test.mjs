import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server.address().port;
}
async function freePort() {
  const server = net.createServer();
  const port = await listen(server);
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

test('Local Admin BFF carries first-login, one-time employee provisioning, CRM session and logout across real HTTP', async t => {
  const upstreamRequests = [];
  const upstream = http.createServer(async (req, res) => {
    const body = await readBody(req);
    upstreamRequests.push({
      method: req.method, url: req.url, origin: req.headers.origin,
      cookie: req.headers.cookie || null, csrf: req.headers['x-csrf-token'] || null,
      body: body ? JSON.parse(body) : null
    });
    if (req.url === '/api/auth/first-login/change' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (req.url === '/api/auth/login' && req.method === 'POST') {
      res.writeHead(200, {
        'content-type': 'application/json',
        'set-cookie': '__Host-key_os_session=' + 'S'.repeat(43) + '; Path=/; Secure; HttpOnly; SameSite=Lax'
      });
      return res.end(JSON.stringify({ csrfToken: 'C'.repeat(43) }));
    }
    if (req.url === '/api/auth/employees' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, employeeId: 'new-agent-id', username: 'new.agent', temporaryPassword: 'P'.repeat(43), expiresAt: '2026-12-27T12:00:00.000Z' }));
    }
    if (req.url === '/api/auth/employees/new.agent/temporary-password' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, employeeId: 'new-agent-id', username: 'new.agent', temporaryPassword: 'Q'.repeat(43), expiresAt: '2026-12-27T12:00:00.000Z' }));
    }
    if (req.url === '/api/crm/me' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ user: { id: 'agent-id', role: 'agent' } }));
    }
    if (req.url === '/api/crm/workload' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { openTasksForInactiveOwners: 0, agents: [] } }));
    }
    if (req.url === '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { leadId: '123e4567-e89b-42d3-a456-426614174000', leadVersion: 4 } }));
    }
    if (req.url === '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { leadId: '123e4567-e89b-42d3-a456-426614174000', assigned: true } }));
    }
    if (req.url === '/api/crm/attachments/upload-intents' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({
        upload: { url: 'https://storage.example.test/upload' },
        attachment: { id: '523e4567-e89b-42d3-a456-426614174000' }
      }));
    }
    if (req.url === '/api/crm/attachments/523e4567-e89b-42d3-a456-426614174000/complete' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { id: '523e4567-e89b-42d3-a456-426614174000', state: 'pending' } }));
    }
    if (req.url === '/api/auth/logout' && req.method === 'POST') {
      res.writeHead(200, {
        'content-type': 'application/json',
        'set-cookie': '__Host-key_os_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax'
      });
      return res.end(JSON.stringify({ ok: true }));
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  });

  const upstreamPort = await listen(upstream);
  const localPort = await freePort();
  const serverPath = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env, HOST: '127.0.0.1', PORT: String(localPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: 'ignore'
  });
  t.after(async () => {
    child.kill('SIGTERM');
    await new Promise(resolve => upstream.close(resolve));
  });

  const base = 'http://127.0.0.1:' + localPort;
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error('Local Admin child exited before readiness');
    try {
      const response = await fetch(base + '/api/runtime');
      if (response.ok && (await response.json()).authProxyEnabled === true) {
        ready = true;
        break;
      }
    } catch {}
    await delay(50);
  }
  assert.equal(ready, true, 'Local Admin BFF must start in Event Core auth mode');

  const origin = 'https://crm.local';
  const firstLoginPayload = { challengeToken: 'T'.repeat(43), password: 'a-valid-permanent-password' };
  const firstLogin = await fetch(base + '/api/auth/first-login/change', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(firstLoginPayload)
  });
  assert.equal(firstLogin.status, 200);
  assert.deepEqual(await firstLogin.json(), { ok: true });

  const login = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'agent.one', password: 'a-valid-test-password' })
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).csrfToken, 'C'.repeat(43));
  const sessionCookie = login.headers.get('set-cookie');
  assert.match(sessionCookie, /^__Host-key_os_session=/);
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Secure/);

  const cookie = sessionCookie.split(';', 1)[0];
  const employeePayload = {
    displayName: 'Synthetic Agent', email: 'new-agent@example.test',
    username: 'new.agent', role: 'agent',
    idempotencyKey: '123e4567-e89b-42d3-a456-426614174000'
  };
  const employeeWithoutCsrf = await fetch(base + '/api/auth/employees', {
    method: 'POST',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(employeePayload)
  });
  assert.equal(employeeWithoutCsrf.status, 403);
  const employee = await fetch(base + '/api/auth/employees', {
    method: 'POST',
    headers: {
      origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json'
    },
    body: JSON.stringify(employeePayload)
  });
  assert.equal(employee.status, 201);
  assert.deepEqual(await employee.json(), { ok: true, employeeId: 'new-agent-id', username: 'new.agent', temporaryPassword: 'P'.repeat(43), expiresAt: '2026-12-27T12:00:00.000Z' });

  const reissued = await fetch(base + '/api/auth/employees/new.agent/temporary-password', {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(reissued.status, 200);
  assert.deepEqual(await reissued.json(), { ok: true, employeeId: 'new-agent-id', username: 'new.agent', temporaryPassword: 'Q'.repeat(43), expiresAt: '2026-12-27T12:00:00.000Z' });

  const noSession = await fetch(base + '/api/crm/me');
  assert.equal(noSession.status, 401);
  const me = await fetch(base + '/api/crm/me', { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { user: { id: 'agent-id', role: 'agent' } });

  const workload = await fetch(base + '/api/crm/workload', { headers: { cookie } });
  assert.equal(workload.status, 200);
  assert.deepEqual(await workload.json(), { item: { openTasksForInactiveOwners: 0, agents: [] } });

  const assignmentUrl = base + '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment';
  const assignmentPreview = await fetch(assignmentUrl, { headers: { cookie } });
  assert.equal(assignmentPreview.status, 200);
  assert.deepEqual(await assignmentPreview.json(), {
    item: { leadId: '123e4567-e89b-42d3-a456-426614174000', leadVersion: 4 }
  });
  const assignmentPayload = {
    targetAgentId: '223e4567-e89b-42d3-a456-426614174000',
    expectedCurrentAssigneeId: '323e4567-e89b-42d3-a456-426614174000',
    expectedLeadVersion: 4,
    requestId: '423e4567-e89b-42d3-a456-426614174000',
    reason: 'Manager reassignment',
    taskHandoffs: []
  };
  const assignment = await fetch(assignmentUrl, {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: JSON.stringify(assignmentPayload)
  });
  assert.equal(assignment.status, 201);
  assert.deepEqual(await assignment.json(), {
    item: { leadId: '123e4567-e89b-42d3-a456-426614174000', assigned: true }
  });

  // Attachments are not part of the active MVP vertical slice. Keep them fail-closed:
  // unknown routes must not be forwarded even when a caller supplies a valid session/CSRF token.
  const upstreamCountBeforeUnsupportedRoutes = upstreamRequests.length;
  const unsupportedUploadIntent = base + '/api/crm/attachments/upload-intents';
  const unsupportedWithoutCsrf = await fetch(unsupportedUploadIntent, {
    method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ parentType: 'deal', parentId: '123e4567-e89b-42d3-a456-426614174000' })
  });
  assert.equal(unsupportedWithoutCsrf.status, 404);
  assert.deepEqual(await unsupportedWithoutCsrf.json(), { error: 'demo_api_disabled' });
  const unsupportedWithCsrf = await fetch(unsupportedUploadIntent, {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: JSON.stringify({ parentType: 'deal', parentId: '123e4567-e89b-42d3-a456-426614174000' })
  });
  assert.equal(unsupportedWithCsrf.status, 404);
  assert.deepEqual(await unsupportedWithCsrf.json(), { error: 'demo_api_disabled' });
  const unsupportedUploadComplete = await fetch(
    base + '/api/crm/attachments/523e4567-e89b-42d3-a456-426614174000/complete',
    { method: 'POST', headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' }, body: '{}' }
  );
  assert.equal(unsupportedUploadComplete.status, 404);
  assert.deepEqual(await unsupportedUploadComplete.json(), { error: 'demo_api_disabled' });
  assert.equal(upstreamRequests.length, upstreamCountBeforeUnsupportedRoutes,
    'unsupported attachment endpoints are not forwarded to Event Core');

  const logout = await fetch(base + '/api/auth/logout', {
    method: 'POST',
    headers: {
      origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json'
    },
    body: '{}'
  });
  assert.equal(logout.status, 200);
  assert.deepEqual(await logout.json(), { ok: true });
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);

  assert.deepEqual(upstreamRequests.map(item => item.url), [
    '/api/auth/first-login/change', '/api/auth/login', '/api/auth/employees', '/api/auth/employees/new.agent/temporary-password', '/api/crm/me',
    '/api/crm/workload',
    '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment',
    '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment',
    '/api/auth/logout'
  ]);
  for (const request of upstreamRequests) {
    assert.equal(request.origin, 'https://crm.local');
  }
  assert.deepEqual(upstreamRequests[0].body, firstLoginPayload);
  assert.equal(upstreamRequests[2].cookie, cookie);
  assert.equal(upstreamRequests[2].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[2].body, employeePayload);
  assert.equal(upstreamRequests[3].cookie, cookie);
  assert.equal(upstreamRequests[3].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[3].body, {});
  assert.equal(upstreamRequests[4].cookie, cookie);
  assert.equal(upstreamRequests[5].method, 'GET');
  assert.equal(upstreamRequests[5].cookie, cookie);
  assert.equal(upstreamRequests[6].method, 'GET');
  assert.equal(upstreamRequests[6].cookie, cookie);
  assert.equal(upstreamRequests[7].method, 'POST');
  assert.equal(upstreamRequests[7].cookie, cookie);
  assert.equal(upstreamRequests[7].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[7].body, assignmentPayload);
  assert.equal(upstreamRequests[8].method, 'POST');
  assert.deepEqual(upstreamRequests[8].body, {});
});
