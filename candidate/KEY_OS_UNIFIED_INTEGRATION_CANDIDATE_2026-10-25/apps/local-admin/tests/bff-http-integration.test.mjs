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

test('Local Admin BFF carries first-login activation, login cookie, CRM session and logout across real HTTP', async t => {
  const upstreamRequests = [];
  const sessionValue = 'S'.repeat(43);
  const csrfValue = 'C'.repeat(43);
  const leadId = '123e4567-e89b-42d3-a456-426614174000';
  const upstream = http.createServer(async (req, res) => {
    const rawBody = await readBody(req);
    const body = rawBody ? JSON.parse(rawBody) : null;
    upstreamRequests.push({
      method: req.method, url: req.url, origin: req.headers.origin,
      cookie: req.headers.cookie || null, csrf: req.headers['x-csrf-token'] || null, body
    });
    if (req.url === '/api/auth/activate' && req.method === 'POST') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (req.url === '/api/auth/login' && req.method === 'POST') {
      res.writeHead(200, {
        'content-type': 'application/json',
        'set-cookie': '__Host-key_os_session=' + sessionValue + '; Path=/; Secure; HttpOnly; SameSite=Lax'
      });
      return res.end(JSON.stringify({ csrfToken: csrfValue }));
    }
    if (req.url === '/api/crm/me' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + sessionValue) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ user: { id: 'agent-id', role: 'agent' } }));
    }
    if (req.url === '/api/crm/leads/' + leadId && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + sessionValue) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { lead_id: leadId, contact_name: 'Assigned client', contact_phone: '+1 555 0100', contact_email: 'client@example.test' } }));
    }
    if (req.url === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + sessionValue) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { leadId, leadVersion: 4 } }));
    }
    if (req.url === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + sessionValue ||
          req.headers['x-csrf-token'] !== csrfValue) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { leadId, assigned: true } }));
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
    if (child.exitCode === null) child.kill('SIGTERM');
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

  const origin = base;
  const activation = await fetch(base + '/api/auth/activate', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ token: 'T'.repeat(43), password: 'a-valid-12-char-password' })
  });
  assert.equal(activation.status, 200, 'employee can complete first-login activation through the BFF');
  assert.deepEqual(await activation.json(), { ok: true });

  const login = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'agent.one', password: 'a-valid-test-password' })
  });
  assert.equal(login.status, 200);
  assert.deepEqual(await login.json(), { csrfToken: csrfValue });
  const sessionCookie = login.headers.get('set-cookie');
  assert.match(sessionCookie, /^__Host-key_os_session=/);
  assert.match(sessionCookie, /HttpOnly/);
  assert.match(sessionCookie, /Secure/);
  const cookie = sessionCookie.split(';', 1)[0];

  const employee = await fetch(base + '/api/auth/employees', {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': csrfValue, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'new.agent', role: 'agent' })
  });
  assert.equal(employee.status, 404, 'manager provisioning stays unmounted until bootstrap/delivery policy is closed');

  const noSession = await fetch(base + '/api/crm/me');
  assert.equal(noSession.status, 401);
  const me = await fetch(base + '/api/crm/me', { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { user: { id: 'agent-id', role: 'agent' } });

  const leadDetail = await fetch(base + '/api/crm/leads/' + leadId, { headers: { cookie } });
  assert.equal(leadDetail.status, 200, 'assigned lead detail is proxied through Local Admin');
  assert.deepEqual(await leadDetail.json(), { item: { lead_id: leadId, contact_name: 'Assigned client', contact_phone: '+1 555 0100', contact_email: 'client@example.test' } });

  const assignmentUrl = base + '/api/crm/leads/' + leadId + '/assignment';
  const assignmentPreview = await fetch(assignmentUrl, { headers: { cookie } });
  assert.equal(assignmentPreview.status, 200);
  assert.deepEqual(await assignmentPreview.json(), { item: { leadId, leadVersion: 4 } });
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
    headers: { origin, cookie, 'x-csrf-token': csrfValue, 'content-type': 'application/json' },
    body: JSON.stringify(assignmentPayload)
  });
  assert.equal(assignment.status, 201);
  assert.deepEqual(await assignment.json(), { item: { leadId, assigned: true } });

  const logout = await fetch(base + '/api/auth/logout', {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': csrfValue, 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(logout.status, 200);
  assert.deepEqual(await logout.json(), { ok: true });
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);

  assert.deepEqual(upstreamRequests.map(item => item.url), [
    '/api/auth/activate', '/api/auth/login', '/api/crm/me', '/api/crm/leads/' + leadId,
    '/api/crm/leads/' + leadId + '/assignment',
    '/api/crm/leads/' + leadId + '/assignment',
    '/api/auth/logout'
  ]);
  for (const request of upstreamRequests) assert.equal(request.origin, 'https://crm.local');
  assert.equal(upstreamRequests[0].cookie, null);
  assert.equal(upstreamRequests[0].csrf, null);
  assert.deepEqual(upstreamRequests[0].body, { token: 'T'.repeat(43), password: 'a-valid-12-char-password' });
  assert.equal(upstreamRequests[1].cookie, null);
  assert.deepEqual(upstreamRequests[1].body, { username: 'agent.one', password: 'a-valid-test-password' });
  assert.equal(upstreamRequests[2].cookie, cookie);
  assert.equal(upstreamRequests[3].method, 'GET');
  assert.equal(upstreamRequests[3].cookie, cookie);
  assert.equal(upstreamRequests[4].method, 'GET', 'assignment preview is a read-only request');
  assert.equal(upstreamRequests[4].cookie, cookie);
  assert.equal(upstreamRequests[5].method, 'POST');
  assert.equal(upstreamRequests[5].cookie, cookie);
  assert.equal(upstreamRequests[5].csrf, csrfValue);
  assert.deepEqual(upstreamRequests[5].body, assignmentPayload);
});
