import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createHmac } from 'node:crypto';
import { createKeyHttpServer } from '../src/http-server.mjs';
import { createIngressHandler } from '../src/adapter.mjs';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  await new Promise((resolve) => server.close(resolve));
}

function createTestServer() {
  const secret = 'test-secret';
  const ingress = createIngressHandler({
    repository: { async acceptLead(lead) { return { duplicate: false, leadId: lead.leadId }; } },
    providerSecrets: { 'form-test': secret },
    clock: () => new Date('2026-10-22T10:00:00Z')
  });
  const server = createKeyHttpServer({
    ingress,
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token'
  });
  return { server, secret };
}

test('aborted JSON upload does not crash the server and health remains available', async (t) => {
  const { server } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  assert.equal((await fetch(`${base}/health`)).status, 200);

  await new Promise((resolve, reject) => {
    const socket = net.connect(Number(new URL(base).port), '127.0.0.1', () => {
      socket.write('POST /webhooks/forms/form-test HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"a":1');
      setTimeout(() => { socket.destroy(); resolve(); }, 30);
    });
    socket.once('error', (error) => {
      if (error.code === 'ECONNRESET' || error.code === 'EPIPE') resolve();
      else reject(error);
    });
  });

  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal(server.listening, true);
});

test('signed webhook still accepts a valid request with 202', async (t) => {
  const { server, secret } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  const body = JSON.stringify({ formService: 'form-test', formSubmissionId: 'sub-1', name: 'Test', phone: '+7 900 123-45-67' });
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  const response = await fetch(`${base}/webhooks/forms/form-test`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-key-signature': signature }, body
  });
  assert.equal(response.status, 202);
});

test('JSON ingress body over 256 KiB still returns 413', async (t) => {
  const { server } = createTestServer();
  const base = await listen(server);
  t.after(() => close(server));
  const response = await fetch(`${base}/webhooks/forms/form-test`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(256 * 1024 + 1)
  });
  assert.equal(response.status, 413);
});


test('actual HTTP server does not expose CRM routes or process untrusted identity headers', async (t) => {
  let ingressCalls = 0;
  const server = createKeyHttpServer({
    ingress: async () => { ingressCalls++; return { status: 202, body: { accepted: true } }; },
    voiceTranscription: async () => ({ status: 200, body: { text: 'test' } }),
    getVoicePrincipal: () => ({ id: 'test-user' }),
    maxAudioBytes: 20 * 1024 * 1024,
    internalApiToken: 'test-token'
  });
  const base = await listen(server);
  t.after(() => close(server));

  const lead = await fetch(`${base}/api/crm/leads`, {
    headers: { 'x-user-id': 'untrusted-user', 'x-role': 'elevated' }
  });
  assert.equal(lead.status, 404);
  assert.deepEqual(await lead.json(), { error: 'not_found' });

  const taskMutation = await fetch(`${base}/api/crm/tasks/d8b0d1e2-1234-4234-9234-123456789abc/status`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      'x-user-id': 'untrusted-user',
      'x-role': 'elevated'
    },
    body: JSON.stringify({ status: 'completed' })
  });
  assert.equal(taskMutation.status, 404);
  assert.deepEqual(await taskMutation.json(), { error: 'not_found' });
  assert.equal(ingressCalls, 0, 'unmounted CRM requests must not be forwarded to another handler');
});
