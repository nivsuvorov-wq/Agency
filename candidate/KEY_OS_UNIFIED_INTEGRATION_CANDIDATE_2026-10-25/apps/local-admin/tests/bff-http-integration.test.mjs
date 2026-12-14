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

test('Local Admin BFF carries activation, login cookie, CRM session and logout across real HTTP', async t => {
  const upstreamRequests = [];
  const upstream = http.createServer(async (req, res) => {
    const body = await readBody(req);
    upstreamRequests.push({
      method: req.method, url: req.url, origin: req.headers.origin,
      cookie: req.headers.cookie || null, csrf: req.headers['x-csrf-token'] || null,
      body: body ? JSON.parse(body) : null
    });
    if (req.url === '/api/auth/activate' && req.method === 'POST') {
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
      res.writeHead(202, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, invitationSent: true }));
    }
    if (req.url === '/api/crm/me' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ user: { id: 'agent-id', role: 'agent' } }));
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
    if (req.url === '/api/crm/catalog/developers' && req.method === 'GET') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'unauthorized' }));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ items: [{ id: 'developer-1', name: 'Synthetic Developer' }] }));
    }
    if (req.url === '/api/crm/catalog/developers' && req.method === 'POST') {
      if (req.headers.cookie !== '__Host-key_os_session=' + 'S'.repeat(43) ||
          req.headers['x-csrf-token'] !== 'C'.repeat(43)) {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'mutation_request_rejected' }));
      }
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { id: 'developer-2', name: 'Created Developer' } }));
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

  const origin = base;
  const activationPayload = { token: 'T'.repeat(43), password: 'a-valid-12-char-password' };
  const activation = await fetch(base + '/api/auth/activate', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(activationPayload)
  });
  assert.equal(activation.status, 200);
  assert.deepEqual(await activation.json(), { ok: true });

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
  assert.equal(employee.status, 202);
  assert.deepEqual(await employee.json(), { ok: true, invitationSent: true });

  const noSession = await fetch(base + '/api/crm/me');
  assert.equal(noSession.status, 401);
  const me = await fetch(base + '/api/crm/me', { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), { user: { id: 'agent-id', role: 'agent' } });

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

  const catalogueList = await fetch(base + '/api/crm/catalog/developers', { headers: { cookie } });
  assert.equal(catalogueList.status, 200);
  assert.deepEqual(await catalogueList.json(), { items: [{ id: 'developer-1', name: 'Synthetic Developer' }] });
  const catalogueCreate = await fetch(base + '/api/crm/catalog/developers', {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: JSON.stringify({ requestId: 'catalog-create-1', name: 'Created Developer' })
  });
  assert.equal(catalogueCreate.status, 201);
  assert.deepEqual(await catalogueCreate.json(), { item: { id: 'developer-2', name: 'Created Developer' } });

  const uploadIntentUrl = base + '/api/crm/attachments/upload-intents';
  const uploadIntentPayload = {
    parentType: 'deal', parentId: '123e4567-e89b-42d3-a456-426614174000',
    filename: 'contract.pdf', mediaType: 'application/pdf', byteSize: 128,
    idempotencyKey: '623e4567-e89b-42d3-a456-426614174000'
  };
  const uploadIntentWithoutCsrf = await fetch(uploadIntentUrl, {
    method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(uploadIntentPayload)
  });
  assert.equal(uploadIntentWithoutCsrf.status, 403);
  const uploadIntent = await fetch(uploadIntentUrl, {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: JSON.stringify(uploadIntentPayload)
  });
  assert.equal(uploadIntent.status, 201);
  assert.deepEqual(await uploadIntent.json(), {
    upload: { url: 'https://storage.example.test/upload' },
    attachment: { id: '523e4567-e89b-42d3-a456-426614174000' }
  });
  const uploadCompleteUrl = base + '/api/crm/attachments/523e4567-e89b-42d3-a456-426614174000/complete';
  const uploadComplete = await fetch(uploadCompleteUrl, {
    method: 'POST',
    headers: { origin, cookie, 'x-csrf-token': 'C'.repeat(43), 'content-type': 'application/json' },
    body: '{}'
  });
  assert.equal(uploadComplete.status, 200);
  assert.deepEqual(await uploadComplete.json(), {
    item: { id: '523e4567-e89b-42d3-a456-426614174000', state: 'pending' }
  });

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
    '/api/auth/activate', '/api/auth/login', '/api/auth/employees', '/api/crm/me',
    '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment',
    '/api/crm/leads/123e4567-e89b-42d3-a456-426614174000/assignment',
    '/api/crm/catalog/developers', '/api/crm/catalog/developers',
    '/api/crm/attachments/upload-intents',
    '/api/crm/attachments/523e4567-e89b-42d3-a456-426614174000/complete',
    '/api/auth/logout'
  ]);
  for (const request of upstreamRequests) {
    assert.equal(request.origin, 'https://crm.local');
  }
  assert.deepEqual(upstreamRequests[0].body, activationPayload);
  assert.equal(upstreamRequests[2].cookie, cookie);
  assert.equal(upstreamRequests[2].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[2].body, employeePayload);
  assert.equal(upstreamRequests[3].cookie, cookie);
  assert.equal(upstreamRequests[4].csrf, 'C'.repeat(43));
  assert.equal(upstreamRequests[4].method, 'GET');
  assert.equal(upstreamRequests[4].cookie, cookie);
  assert.equal(upstreamRequests[5].method, 'POST');
  assert.equal(upstreamRequests[5].cookie, cookie);
  assert.equal(upstreamRequests[5].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[5].body, assignmentPayload);
  assert.equal(upstreamRequests[6].method, 'GET');
  assert.equal(upstreamRequests[6].cookie, cookie);
  assert.equal(upstreamRequests[7].method, 'POST');
  assert.equal(upstreamRequests[7].cookie, cookie);
  assert.equal(upstreamRequests[7].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[7].body, { requestId: 'catalog-create-1', name: 'Created Developer' });
  assert.equal(upstreamRequests[8].method, 'POST');
  assert.equal(upstreamRequests[8].cookie, cookie);
  assert.equal(upstreamRequests[8].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[8].body, uploadIntentPayload);
  assert.equal(upstreamRequests[9].method, 'POST');
  assert.equal(upstreamRequests[9].cookie, cookie);
  assert.equal(upstreamRequests[9].csrf, 'C'.repeat(43));
  assert.deepEqual(upstreamRequests[9].body, {});
});
