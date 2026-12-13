import test from 'node:test';
import assert from 'node:assert/strict';
import { createEventCoreAuthProxy } from '../src/event-core-auth-proxy.mjs';

const config = {
  eventCoreUrl: 'http://127.0.0.1:8787',
  eventCoreOrigin: 'https://crm.local'
};

test('proxy requires a loopback upstream and an explicit HTTPS origin', () => {
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreUrl: 'https://example.com' }), /must_be_loopback/);
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreOrigin: 'http://crm.local' }), /must_be_https_origin/);
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreUrl: 'http://user:pass@127.0.0.1:8787' }), /must_be_origin_only/);
});

test('forwards only auth routes, replacing browser Origin and preserving the session cookie', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ csrfToken: 'C'.repeat(43) }), {
        status: 200,
        headers: { 'set-cookie': '__Host-key_os_session=opaque; Path=/; Secure; HttpOnly; SameSite=Strict' }
      });
    }
  });
  const result = await proxy({
    method: 'POST',
    url: '/api/auth/mfa/verify',
    headers: { origin: 'http://127.0.0.1:4173', cookie: '__Host-key_os_session=old', 'x-csrf-token': 'csrf' },
    body: { challengeToken: 'T'.repeat(43), code: '123456' }
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.csrfToken, 'C'.repeat(43));
  assert.match(result.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/mfa/verify');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.headers.cookie, '__Host-key_os_session=old');
  assert.equal(calls[0].options.headers['x-csrf-token'], 'csrf');
  assert.equal(calls[0].options.redirect, 'manual');
});

test('rejects non-auth routes, methods and oversized payloads without upstream calls', async () => {
  let calls = 0;
  const proxy = createEventCoreAuthProxy({
    ...config,
    maxRequestBytes: 256,
    fetchImpl: async () => { calls += 1; return new Response('{}'); }
  });
  assert.equal((await proxy({ method: 'POST', url: '/api/leads', body: {} })).status, 404);
  assert.equal((await proxy({ method: 'GET', url: '/api/auth/login', body: {} })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: '/api/auth/login', body: { password: 'x'.repeat(400) } })).status, 413);
  assert.equal(calls, 0);
});

test('maps upstream failures and refuses redirects or malformed JSON', async () => {
  const redirected = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async () => new Response('', { status: 302, headers: { location: 'https://attacker.invalid' } })
  });
  assert.equal((await redirected({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 502);
  const unavailable = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async () => { throw new Error('network'); }
  });
  assert.equal((await unavailable({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 503);
  const oversized = createEventCoreAuthProxy({
    ...config,
    maxResponseBytes: 1024,
    fetchImpl: async () => new Response('x'.repeat(2048))
  });
  assert.equal((await oversized({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 502);
});
