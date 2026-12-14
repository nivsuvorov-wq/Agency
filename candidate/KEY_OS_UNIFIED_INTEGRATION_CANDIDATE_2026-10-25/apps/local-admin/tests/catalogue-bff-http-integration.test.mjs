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

test('Local Admin BFF forwards allowlisted catalogue and buyer matching routes', async t => {
  const upstreamRequests = [];
  const upstream = http.createServer(async (req, res) => {
    const rawBody = await readBody(req);
    upstreamRequests.push({
      method: req.method,
      url: req.url,
      origin: req.headers.origin,
      cookie: req.headers.cookie || null,
      csrf: req.headers['x-csrf-token'] || null,
      body: rawBody ? JSON.parse(rawBody) : null
    });
    if (req.url === '/api/crm/catalog/developers?limit=20' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ items: [{ id: 'developer-1', name: 'Synthetic Developer' }] }));
    }
    if (req.url === '/api/crm/catalog/developers' && req.method === 'POST') {
      res.writeHead(201, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ item: { id: 'developer-2', name: 'Created Developer' } }));
    }
    if (req.url === '/api/crm/leads/b8b0d1e2-1234-4234-9234-123456789abc/buyer-matching?limit=20' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ requirement: null, shortlist: [], suggestions: [] }));
    }
    if (req.url === '/api/crm/leads/b8b0d1e2-1234-4234-9234-123456789abc/buyer-matching' && req.method === 'PUT') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ requirement: { city: 'Воронеж' }, shortlist: [] }));
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ error: 'not_found' }));
  });

  const upstreamPort = await listen(upstream);
  const localPort = await freePort();
  const serverPath = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(localPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: 'ignore'
  });
  t.after(async () => {
    child.kill('SIGTERM');
    upstream.closeAllConnections?.();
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
  const cookie = '__Host-key_os_session=' + 'S'.repeat(43);
  const csrf = 'C'.repeat(43);
  const listed = await fetch(base + '/api/crm/catalog/developers?limit=20', {
    headers: { origin, cookie }
  });
  assert.equal(listed.status, 200);
  assert.deepEqual(await listed.json(), {
    items: [{ id: 'developer-1', name: 'Synthetic Developer' }]
  });

  const payload = { requestId: 'catalog-create-1', name: 'Created Developer' };
  const created = await fetch(base + '/api/crm/catalog/developers', {
    method: 'POST',
    headers: {
      origin,
      cookie,
      'x-csrf-token': csrf,
      'content-type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), {
    item: { id: 'developer-2', name: 'Created Developer' }
  });

  const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
  const matchingUrl = base + '/api/crm/leads/' + leadId + '/buyer-matching';
  const matchingRead = await fetch(matchingUrl + '?limit=20', { headers: { origin, cookie } });
  assert.equal(matchingRead.status, 200);
  assert.deepEqual(await matchingRead.json(), { requirement: null, shortlist: [], suggestions: [] });

  const matchingPayload = { requestId: 'matching-save-1', city: 'Воронеж', budgetMin: 5000000, budgetMax: 8000000 };
  const matchingSave = await fetch(matchingUrl, {
    method: 'PUT',
    headers: { origin, cookie, 'x-csrf-token': csrf, 'content-type': 'application/json' },
    body: JSON.stringify(matchingPayload)
  });
  assert.equal(matchingSave.status, 200);
  assert.deepEqual(await matchingSave.json(), { requirement: { city: 'Воронеж' }, shortlist: [] });

  const unknown = await fetch(base + '/api/crm/catalog/unsupported', { headers: { origin, cookie } });
  assert.equal(unknown.status, 404);
  assert.equal(upstreamRequests.length, 4);
  assert.deepEqual(upstreamRequests.map(item => item.url), [
    '/api/crm/catalog/developers?limit=20',
    '/api/crm/catalog/developers',
    '/api/crm/leads/' + leadId + '/buyer-matching?limit=20',
    '/api/crm/leads/' + leadId + '/buyer-matching'
  ]);
  assert.equal(upstreamRequests[0].method, 'GET');
  assert.equal(upstreamRequests[0].cookie, cookie);
  assert.equal(upstreamRequests[0].origin, 'https://crm.local');
  assert.equal(upstreamRequests[1].method, 'POST');
  assert.equal(upstreamRequests[1].cookie, cookie);
  assert.equal(upstreamRequests[1].csrf, csrf);
  assert.equal(upstreamRequests[1].origin, 'https://crm.local');
  assert.deepEqual(upstreamRequests[1].body, payload);
  assert.equal(upstreamRequests[2].method, 'GET');
  assert.equal(upstreamRequests[2].cookie, cookie);
  assert.equal(upstreamRequests[2].origin, 'https://crm.local');
  assert.equal(upstreamRequests[3].method, 'PUT');
  assert.equal(upstreamRequests[3].cookie, cookie);
  assert.equal(upstreamRequests[3].csrf, csrf);
  assert.equal(upstreamRequests[3].origin, 'https://crm.local');
  assert.deepEqual(upstreamRequests[3].body, matchingPayload);
});
