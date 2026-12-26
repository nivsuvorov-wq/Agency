import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createKeyHttpServer } from '../../event-core/server/src/http-server.mjs';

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

test('Local Admin BFF forwards authenticated CRM traffic through the real Event Core HTTP server', async t => {
  const received = [];
  const session = '__Host-key_os_session=' + 'S'.repeat(43);
  const csrf = 'C'.repeat(43);
  const eventCore = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { ok: true } }),
    voiceTranscription: async () => ({ status: 501, body: { error: 'not_configured' } }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024 * 1024,
    internalApiToken: 'test-internal-token',
    employeeLoginHandler: async request => ({
      status: 200,
      body: { csrfToken: csrf },
      headers: {
        'set-cookie': session + '; Path=/; Secure; HttpOnly; SameSite=Lax'
      }
    }),
    crmHandler: async request => {
      received.push({
        method: request.method,
        url: request.url,
        origin: request.headers.origin,
        cookie: request.headers.cookie,
        csrf: request.headers['x-csrf-token'],
        body: request.body
      });
      if (request.headers.cookie !== session) {
        return { status: 401, body: { error: 'unauthorized' } };
      }
      if (request.headers.origin !== 'https://crm.local') {
        return { status: 403, body: { error: 'origin_not_allowed' } };
      }
      if (request.method === 'POST' && request.headers['x-csrf-token'] !== csrf) {
        return { status: 403, body: { error: 'mutation_request_rejected' } };
      }
      return {
        status: 201,
        body: {
          item: {
            id: '123e4567-e89b-42d3-a456-426614174000',
            name: request.body?.name || null
          }
        }
      };
    }
  });

  const eventCorePort = await listen(eventCore);
  const localPort = await freePort();
  const serverPath = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(localPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + eventCorePort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: 'ignore'
  });

  t.after(async () => {
    child.kill('SIGTERM');
    await new Promise(resolve => eventCore.close(resolve));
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
  assert.equal(ready, true, 'Local Admin must start with the Event Core proxy enabled');

  const origin = base;
  const login = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'manager.one', password: 'synthetic-password' })
  });
  assert.equal(login.status, 200);
  assert.deepEqual(await login.json(), { csrfToken: csrf });
  const cookieHeader = login.headers.get('set-cookie');
  assert.match(cookieHeader, /^__Host-key_os_session=/);
  const cookie = cookieHeader.split(';', 1)[0];

  const createPayload = { name: 'Synthetic CRM contract record' };
  const withoutCsrf = await fetch(base + '/api/crm/leads', {
    method: 'POST',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify(createPayload)
  });
  assert.equal(withoutCsrf.status, 403);
  assert.deepEqual(await withoutCsrf.json(), { error: 'mutation_request_rejected' });

  const create = await fetch(base + '/api/crm/leads', {
    method: 'POST',
    headers: {
      origin,
      cookie,
      'x-csrf-token': csrf,
      'content-type': 'application/json'
    },
    body: JSON.stringify(createPayload)
  });
  assert.equal(create.status, 201);
  assert.deepEqual(await create.json(), {
    item: {
      id: '123e4567-e89b-42d3-a456-426614174000',
      name: createPayload.name
    }
  });

  const workload = await fetch(base + '/api/crm/workload', { headers: { cookie } });
  assert.equal(workload.status, 201, 'manager workload route must pass the Local Admin router and BFF allowlist');
  assert.deepEqual(await workload.json(), {
    item: { id: '123e4567-e89b-42d3-a456-426614174000', name: null }
  });

  assert.equal(received.length, 2, 'requests rejected by the BFF must not reach Event Core');
  assert.deepEqual(received[0], {
    method: 'POST',
    url: '/api/crm/leads',
    origin: 'https://crm.local',
    cookie,
    csrf,
    body: createPayload
  });
  assert.deepEqual(received[1], {
    method: 'GET',
    url: '/api/crm/workload',
    origin: 'https://crm.local',
    cookie,
    csrf: undefined,
    body: undefined
  });
});
