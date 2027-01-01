import test from 'node:test';
test('deal routes are explicit BFF allowlist entries with CSRF-protected create and bounded query keys', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify(options.method === 'POST' ? { item: { id: leadId } } : { items: [] }), { status: options.method === 'POST' ? 201 : 200 });
    }
  });
  const list = await proxy({ method: 'GET', url: '/api/crm/deals?limit=25', headers: { cookie: sessionCookie } });
  assert.equal(list.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/deals?limit=25');

  const leadDeals = await proxy({ method: 'GET', url: '/api/crm/leads/' + leadId + '/deals', headers: { cookie: sessionCookie } });
  assert.equal(leadDeals.status, 200);
  const create = '/api/crm/leads/' + leadId + '/deals';
  const payload = {
    bookingAgentId: leadId,
    propertyId: leadId,
    bookedAt: '2026-12-31T12:00:00.000Z',
    idempotencyKey: 'confirmed-booking-1',
    developerConfirmed: true
  };
  assert.equal((await proxy({ method: 'POST', url: create, headers: { cookie: sessionCookie }, body: payload })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: create, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload })).status, 201);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787' + create);
});


import assert from 'node:assert/strict';
import { createEventCoreAuthProxy, createTrustedEdgeClientAddressResolver } from '../src/event-core-auth-proxy.mjs';
import { createHmac } from 'node:crypto';

const config = { eventCoreUrl: 'http://127.0.0.1:8787', eventCoreOrigin: 'https://crm.local' };
const sessionCookie = '__Host-key_os_session=' + 'S'.repeat(43);
const csrfToken = 'C'.repeat(43);
const leadId = '123e4567-e89b-42d3-a456-426614174000';
const dealId = '11111111-1111-4111-8111-111111111111';

test('proxy requires a loopback upstream and an explicit HTTPS origin', () => {
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreUrl: 'https://example.com' }), /must_be_loopback/);
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreOrigin: 'http://crm.local' }), /must_be_https_origin/);
  assert.throws(() => createEventCoreAuthProxy({ ...config, eventCoreUrl: 'http://user:pass@127.0.0.1:8787' }), /must_be_origin_only/);
});

test('password login replaces browser Origin and preserves the session cookie', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ csrfToken }), { status: 200, headers: { 'set-cookie': '__Host-key_os_session=opaque; Path=/; Secure; HttpOnly; SameSite=Lax' } });
  }});
  const result = await proxy({ method: 'POST', url: '/api/auth/login', headers: { origin: 'http://127.0.0.1:4173' }, body: { username: 'agent@example.test', password: 'test-password' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.csrfToken, csrfToken);
  assert.match(result.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/login');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.redirect, 'manual');
});

test('BFF rejects non-canonical path aliases before upstream allowlist routing', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ user: { id: 'agent-1', role: 'agent' } }), { status: 200 });
    }
  });

  const alias = await proxy({
    method: 'GET',
    url: '/api/crm/leads/%2e%2e/me',
    headers: { cookie: sessionCookie }
  });
  assert.equal(alias.status, 404);
  assert.deepEqual(alias.body, { error: 'not_found' });
  assert.equal(calls.length, 0, 'non-canonical alias must not reach the upstream service');

  const canonical = await proxy({
    method: 'GET',
    url: '/api/crm/me',
    headers: { cookie: sessionCookie }
  });
  assert.equal(canonical.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/me');
});

test('first-login password change is a public same-origin POST backed only by the challenge token', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }});
  const result = await proxy({
    method: 'POST',
    url: '/api/auth/first-login/change',
    headers: { origin: 'http://127.0.0.1:4173' },
    body: { challengeToken: 'T'.repeat(43), password: 'a-permanent-password-12' }
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/first-login/change');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.headers.cookie, undefined);
  assert.equal(calls[0].options.headers['x-csrf-token'], undefined);
  assert.equal((await proxy({ method: 'GET', url: '/api/auth/first-login/change' })).status, 405);
});

test('employee provisioning and temporary-password reissue require an authenticated CSRF-protected admin request', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true, temporaryPassword: 'P'.repeat(43) }), { status: 201 });
  }});
  const provision = '/api/auth/employees';
  const body = { username: 'new.agent', displayName: 'New Agent', email: null, role: 'agent', idempotencyKey: '123e4567-e89b-42d3-a456-426614174000' };
  assert.equal((await proxy({ method: 'POST', url: provision, headers: { origin: 'http://127.0.0.1:4173' }, body })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: provision, headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie }, body })).status, 403);
  const created = await proxy({ method: 'POST', url: provision, headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(created.status, 201);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');

  const reissue = '/api/auth/employees/new.agent/temporary-password';
  assert.equal((await proxy({ method: 'POST', url: reissue, headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie }, body: {} })).status, 403);
  const rotated = await proxy({ method: 'POST', url: reissue, headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} });
  assert.equal(rotated.status, 201);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + reissue);
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
  assert.equal((await proxy({ method: 'POST', url: '/api/auth/employees/new.agent/unknown', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 404);
  assert.equal(calls.length, 2);
});

test('logout is allowlisted only as a CSRF-protected POST and forwards the browser session', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'set-cookie': '__Host-key_os_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' } });
  }});
  const path = '/api/auth/logout';
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: {} })).status, 403);
  assert.equal((await proxy({ method: 'GET', url: path, headers: { cookie: sessionCookie } })).status, 405);
  const result = await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} });
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
});

test('MFA routes remain unavailable while MFA is deferred for every role', async () => {
  let calls = 0;
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async () => { calls += 1; return new Response('{}'); } });
  for (const url of ['/api/auth/mfa/enrollment/start', '/api/auth/mfa/enrollment/confirm', '/api/auth/mfa/verify']) {
    const result = await proxy({ method: 'POST', url, body: { code: '123456' } });
    assert.equal(result.status, 404, url);
    assert.equal(result.body.error, 'not_found', url);
  }
  assert.equal(calls, 0);
});

test('current-user route is forwarded only as an authenticated CRM GET', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ user: { id: '123e4567-e89b-42d3-a456-426614174000', role: 'agent' } }), { status: 200 });
    }
  });
  const result = await proxy({ method: 'GET', url: '/api/crm/me', headers: { cookie: sessionCookie } });
  assert.equal(result.status, 200);
  assert.equal(result.body.user.role, 'agent');
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/me');
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/me?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/me' })).status, 401);
  assert.equal(calls.length, 1);
});

test('CRM GET routes forward session cookie and only approved query parameters', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => { calls.push({ url: String(url), options }); return new Response(JSON.stringify({ items: [] }), { status: 200 }); }});
  const result = await proxy({ method: 'GET', url: '/api/crm/leads?limit=25', headers: { cookie: sessionCookie } });
  assert.equal(result.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/leads?limit=25');
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.body, undefined);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/leads?role=manager', headers: { cookie: sessionCookie } })).status, 400);

  const workload = await proxy({ method: 'GET', url: '/api/crm/workload', headers: { cookie: sessionCookie } });
  assert.equal(workload.status, 200);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787/api/crm/workload');
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/workload?limit=1', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/workload', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken } })).status, 405);
});

test('CRM mutations require session cookie and in-memory CSRF token', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => { calls.push({ url: String(url), options }); return new Response(JSON.stringify({ item: { id: leadId } }), { status: 201 }); }});
  const body = { idempotencyKey: 'ui-test-1', channel: 'phone', direction: 'outbound', occurredAt: '2026-12-09T12:00:00.000Z', outcome: 'connected', notes: 'Synthetic test note', nextTask: { title: 'Follow up', dueAt: '2026-12-10T12:00:00.000Z' } };
  const url = '/api/crm/leads/' + leadId + '/interactions';
  assert.equal((await proxy({ method: 'POST', url, headers: { cookie: sessionCookie }, body })).status, 403);
  assert.equal((await proxy({ method: 'POST', url, headers: { 'x-csrf-token': csrfToken }, body })).status, 401);
  const result = await proxy({ method: 'POST', url, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(result.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.deepEqual(JSON.parse(calls[0].options.body), body);
});

test('assignment routes and task routes are allowlisted; unknown CRM paths are not', async () => {
  let calls = 0;
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async () => { calls += 1; return new Response(JSON.stringify({ item: {} }), { status: 200 }); }});
  const assignment = '/api/crm/leads/' + leadId + '/assignment';
  assert.equal((await proxy({ method: 'GET', url: assignment, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'POST', url: assignment, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { targetAgentId: leadId, expectedLeadVersion: 1, requestId: 'assign-1' } })).status, 200);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/contacts', headers: { cookie: sessionCookie } })).status, 404);
  assert.equal((await proxy({ method: 'DELETE', url: assignment, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal(calls, 2);
});

test('rejects unknown routes, oversized payloads, redirects and malformed JSON', async () => {
  let calls = 0;
  const proxy = createEventCoreAuthProxy({ ...config, maxRequestBytes: 256, fetchImpl: async () => { calls += 1; return new Response('{}'); }});
  assert.equal((await proxy({ method: 'POST', url: '/api/leads', body: {} })).status, 404);
  assert.equal((await proxy({ method: 'GET', url: '/api/auth/login' })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: '/api/auth/login', body: { password: 'x'.repeat(400) } })).status, 413);
  assert.equal(calls, 0);
  const redirected = createEventCoreAuthProxy({ ...config, fetchImpl: async () => new Response('', { status: 302, headers: { location: 'https://attacker.invalid' } }) });
  assert.equal((await redirected({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 502);
  const unavailable = createEventCoreAuthProxy({ ...config, fetchImpl: async () => { throw new Error('network'); } });
  assert.equal((await unavailable({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 503);
  const oversized = createEventCoreAuthProxy({ ...config, maxResponseBytes: 1024, fetchImpl: async () => new Response('x'.repeat(2048)) });
  assert.equal((await oversized({ method: 'POST', url: '/api/auth/login', body: { username: 'owner', password: 'x' } })).status, 502);
});


test('manager lead intake and active-agent directory use only the explicit authenticated allowlist', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/agents', headers: { cookie: sessionCookie } })).status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/agents');
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/agents?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  const payload = { requestId: 'manual-create-1', contact: { name: 'Synthetic', phone: '+7 900 000-00-00' }, source: 'Avito', assignedAgentId: 'd8b0d1e2-1234-4234-9234-123456789abc' };
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/leads', headers: { cookie: sessionCookie }, body: payload })).status, 403);
  const created = await proxy({ method: 'POST', url: '/api/crm/leads', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload });
  assert.equal(created.status, 200);
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[1].options.body), payload);
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/agents', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 405);
});


test('assigned task status updates require CSRF and forward only the exact PATCH route', async () => {
  const calls = [];
  const taskId = '223e4567-e89b-42d3-a456-426614174000';
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ item: { id: taskId, status: 'completed' } }), { status: 200 });
  }});
  const url = '/api/crm/tasks/' + taskId + '/status';
  assert.equal((await proxy({ method: 'PATCH', url, headers: { cookie: sessionCookie }, body: { status: 'completed' } })).status, 403);
  const result = await proxy({ method: 'PATCH', url, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { status: 'completed' } });
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + url);
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].options.body), { status: 'completed' });
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/tasks/not-a-uuid/status', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { status: 'completed' } })).status, 404);
  assert.equal(calls.length, 1);
});


test('developer catalogue routes are allowlisted with query and mutation boundaries', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: { id: leadId } }), { status: 200 });
  }});
  const listUrl = '/api/crm/catalog/properties?limit=20&offset=40&projectId=' + leadId + '&externalAvailability=available';
  const listed = await proxy({ method: 'GET', url: listUrl, headers: { cookie: sessionCookie } });
  assert.equal(listed.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listUrl);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/catalog/properties?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  const body = { requestId: 'catalog-create-1', name: 'Застройщик' };
  const path = '/api/crm/catalog/developers';
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body })).status, 403);
  const created = await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(created.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + path);
  assert.deepEqual(JSON.parse(calls[1].options.body), body);
  assert.equal((await proxy({ method: 'DELETE', url: path, headers: { cookie: sessionCookie } })).status, 405);
});


test('buyer matching routes are narrowly allowlisted with CSRF on every mutation', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }});
  const base = '/api/crm/leads/' + leadId;
  const read = await proxy({ method: 'GET', url: base + '/buyer-matching', headers: { cookie: sessionCookie } });
  assert.equal(read.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + base + '/buyer-matching');
  assert.equal((await proxy({ method: 'GET', url: base + '/buyer-matching?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'PATCH', url: base + '/buyer-matching', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken } })).status, 405);
  const requirement = { city: 'Воронеж', propertyType: 'apartment', propertyTypeExplicit: false };
  assert.equal((await proxy({ method: 'POST', url: base + '/buyer-requirement', headers: { cookie: sessionCookie }, body: requirement })).status, 403);
  const saved = await proxy({ method: 'POST', url: base + '/buyer-requirement', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: requirement });
  assert.equal(saved.status, 200);
  assert.deepEqual(JSON.parse(calls[1].options.body), requirement);
  const shortlist = await proxy({ method: 'POST', url: base + '/shortlist', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { propertyId: leadId } });
  assert.equal(shortlist.status, 200);
  const itemId = '223e4567-e89b-42d3-a456-426614174000';
  const updated = await proxy({ method: 'PATCH', url: base + '/shortlist/' + itemId, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { status: 'presented' } });
  assert.equal(updated.status, 200);
  assert.equal(calls[3].url, 'http://127.0.0.1:8787' + base + '/shortlist/' + itemId);
  assert.equal(calls[3].options.method, 'PATCH');
  assert.equal((await proxy({ method: 'POST', url: base + '/shortlist/not-a-uuid', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 404);
  assert.equal((await proxy({ method: 'DELETE', url: base + '/buyer-requirement', headers: { cookie: sessionCookie } })).status, 405);
  assert.equal(calls.length, 4);
});


test('lead operational status mutation is forwarded only through the protected CRM BFF allowlist', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ item: { status: 'in_progress', lifecycle_version: 2 } }), { status: 200 });
    }
  });
  const url = '/api/crm/leads/' + leadId + '/status';
  const body = { status: 'in_progress', expectedLifecycleVersion: 1 };
  assert.equal((await proxy({ method: 'PATCH', url, headers: { cookie: sessionCookie }, body })).status, 403);
  const result = await proxy({ method: 'PATCH', url, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + url);
  assert.equal(calls[0].options.method, 'PATCH');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.deepEqual(JSON.parse(calls[0].options.body), body);
  assert.equal((await proxy({ method: 'POST', url, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body })).status, 405);
  assert.equal((await proxy({ method: 'PATCH', url: url + '?force=true', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body })).status, 400);
  assert.equal(calls.length, 1, 'unsupported method/query must never reach Event Core');
});


test('contact identity review routes are narrowly allowlisted and mutation routes require CSRF', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: {} }), { status: 200 });
  }});
  const caseId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const eventId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const listPath = '/api/crm/contact-identity/reviews?limit=20';
  const list = await proxy({ method: 'GET', url: listPath, headers: { cookie: sessionCookie } });
  assert.equal(list.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listPath);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/contact-identity/reviews?role=agent', headers: { cookie: sessionCookie } })).status, 400);
  const mergeListPath = '/api/crm/contact-identity/merge-events?limit=20';
  assert.equal((await proxy({ method: 'GET', url: mergeListPath, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + mergeListPath);
  const mergePath = '/api/crm/contact-identity/reviews/' + caseId + '/merge';
  const body = { requestId: '018f47a2-7f10-7a11-8b12-9c13d4e5f678', survivorContactId: 'd8b0d1e2-1234-4234-9234-123456789abc' };
  assert.equal((await proxy({ method: 'POST', url: mergePath, headers: { cookie: sessionCookie }, body })).status, 403);
  const merged = await proxy({ method: 'POST', url: mergePath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(merged.status, 200);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787' + mergePath);
  const unmergePath = '/api/crm/contact-identity/merge-events/' + eventId + '/unmerge';
  assert.equal((await proxy({ method: 'POST', url: unmergePath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { requestId: body.requestId } })).status, 200);
  assert.equal(calls.length, 4);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/contact-identity/reviews/unknown', headers: { cookie: sessionCookie } })).status, 404);
});


test('trusted edge resolver accepts one canonical client IP only from configured proxy peers', () => {
  const resolve = createTrustedEdgeClientAddressResolver({
    publicOrigin: 'https://crm.example.test',
    trustedProxyCidrs: '127.0.0.1/32'
  });
  const request = {
    socket: { remoteAddress: '127.0.0.1' },
    rawHeaders: ['x-forwarded-for', '203.0.113.9'],
    headers: { 'x-forwarded-for': '203.0.113.9' }
  };
  assert.equal(resolve(request), '203.0.113.9');
  assert.throws(() => resolve({ ...request, socket: { remoteAddress: '198.51.100.4' } }), /untrusted_edge_peer/);
  assert.throws(() => resolve({ ...request, headers: { 'x-forwarded-for': '203.0.113.9, 198.51.100.4' } }), /forwarded_client_address_invalid/);
  assert.throws(() => resolve({ ...request, rawHeaders: ['x-forwarded-for', '203.0.113.9', 'x-forwarded-for', '198.51.100.4'] }), /forwarded_client_address_ambiguous/);
  for (const trustedProxyCidrs of ['0.0.0.0/0', '10.0.0.0/16', 'fd00::/48']) {
    assert.throws(() => createTrustedEdgeClientAddressResolver({
      publicOrigin: 'https://crm.example.test',
      trustedProxyCidrs
    }), /trusted_edge_cidrs_invalid/);
  }
});

test('BFF signs the trusted edge client address for rate-limited authentication requests', async () => {
  const secret = 'bff-client-identity-test-secret-at-least-32-bytes';
  let captured;
  const proxy = createEventCoreAuthProxy({
    ...config,
    clientIdentitySecret: secret,
    fetchImpl: async (url, options) => {
      captured = { url: String(url), options };
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
  });
  const result = await proxy({
    method: 'POST',
    url: '/api/auth/login',
    trustedClientKey: '203.0.113.9',
    body: { username: 'agent.test', password: 'test-password' }
  });
  assert.equal(result.status, 200);
  const headers = captured.options.headers;
  assert.equal(headers['x-key-os-client-address'], '203.0.113.9');
  assert.match(headers['x-key-os-client-timestamp'], /^\d{10}$/);
  const canonical = [
    'key-os-client-identity-v1',
    headers['x-key-os-client-timestamp'],
    'POST',
    '/api/auth/login',
    '203.0.113.9'
  ].join('\n');
  const expected = createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
  assert.equal(headers['x-key-os-client-signature'], expected);
});


test('employee deactivation is an exact admin-auth POST allowlist entry with session and CSRF forwarding', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ ok: true, deactivated: true }), { status: 200 });
    }
  });
  const path = '/api/auth/employees/123e4567-e89b-42d3-a456-426614174000/deactivate';
  assert.equal((await proxy({ method: 'POST', url: path, body: {} })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: {} })).status, 403);
  assert.equal((await proxy({ method: 'GET', url: path, headers: { cookie: sessionCookie }, body: {} })).status, 405);
  const result = await proxy({
    method: 'POST', url: path,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: {}
  });
  assert.equal(result.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal((await proxy({
    method: 'POST',
    url: '/api/auth/employees/not-a-uuid/deactivate',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: {}
  })).status, 404);
  assert.equal(calls.length, 1);
});

test('admin employee directory GET is an authenticated read-only BFF allowlist route', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify({ employees: [] }), { status: 200 });
    }
  });
  assert.equal((await proxy({ method: 'GET', url: '/api/auth/employees' })).status, 401);
  const result = await proxy({
    method: 'GET',
    url: '/api/auth/employees',
    headers: { cookie: sessionCookie }
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { employees: [] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/employees');
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], undefined);
  assert.equal((await proxy({
    method: 'GET', url: '/api/auth/employees?role=admin',
    headers: { cookie: sessionCookie }
  })).status, 400);
  assert.equal(calls.length, 1, 'unapproved query parameters never reach Event Core');
});

test('calendar and showing commands are narrowly allowlisted with CSRF on mutations', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: options.method === 'POST' ? 201 : 200 });
  } });
  const calendar = '/api/crm/calendar/events';
  const create = calendar;
  const query = '?from=2026-12-01T00%3A00%3A00.000Z&to=2026-12-08T00%3A00%3A00.000Z';
  assert.equal((await proxy({ method: 'GET', url: calendar + query, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'GET', url: calendar + '?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  const payload = { requestId: 'showing-1', leadId, startsAt: '2026-12-01T10:00:00.000Z', endsAt: '2026-12-01T11:00:00.000Z', title: 'Показ' };
  assert.equal((await proxy({ method: 'POST', url: create, headers: { cookie: sessionCookie }, body: payload })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: create, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload })).status, 201);
  const attendance = create + '/' + leadId + '/attendance';
  assert.equal((await proxy({ method: 'POST', url: attendance, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { requestId: 'attendance-1' } })).status, 201);
  assert.equal((await proxy({ method: 'DELETE', url: create, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal(calls.length, 3);
});

test('deal lifecycle is an exact authenticated BFF route with CSRF on transitions', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: options.method === 'POST' ? 201 : 200 });
  } });
  const path = '/api/crm/deals/' + dealId + '/lifecycle';
  assert.equal((await proxy({ method: 'GET', url: path })).status, 401);
  assert.equal((await proxy({ method: 'GET', url: path, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: { toStatus: 'documents_requested' } })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { toStatus: 'documents_requested' } })).status, 201);
  assert.equal((await proxy({ method: 'PUT', url: path, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal((await proxy({ method: 'GET', url: path + '?unexpected=1', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
});


test('deal finance BFF routes are explicit, session-bound and CSRF-protected', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({
    ...config,
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return new Response(JSON.stringify(options.method === 'POST'
        ? { item: { commissionBasisId: dealId } }
        : { item: { deal: { id: dealId }, commissionBasis: null, expenses: [], movements: [] } }), { status: options.method === 'POST' ? 201 : 200 });
    }
  });
  const readPath = '/api/crm/deals/' + dealId + '/finance';
  assert.equal((await proxy({ method: 'GET', url: readPath, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + readPath);
  const writePath = readPath + '/commission-basis';
  const body = { dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00', expectedCommissionConfirmed: false, evidenceRefs: [] };
  assert.equal((await proxy({ method: 'POST', url: writePath, headers: { cookie: sessionCookie }, body })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: writePath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body })).status, 201);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + writePath);
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
  assert.equal((await proxy({ method: 'POST', url: writePath + '/confirm', headers: { cookie: sessionCookie }, body: {} })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: writePath + '/confirm', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 201);
  assert.equal((await proxy({ method: 'GET', url: readPath + '?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'DELETE', url: writePath, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal((await proxy({ method: 'GET', url: writePath, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/deals/' + dealId + '/finance/other', headers: { cookie: sessionCookie } })).status, 404);
  assert.equal(calls.length, 3);
});

test('deal commission receipt and reconciliation BFF routes are exact, authenticated and CSRF-protected', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ item: { movementId: dealId } }), { status: options.method === 'POST' ? 201 : 200 });
  } });
  const receiptPath = '/api/crm/deals/' + dealId + '/finance/commission-receipts';
  const receiptBody = { movementDate: '2027-01-01', amount: '100000.00', currency: 'RUB', idempotencyKey: 'receipt-bff-1' };
  assert.equal((await proxy({ method: 'POST', url: receiptPath, headers: { cookie: sessionCookie }, body: receiptBody })).status, 403);
  const created = await proxy({ method: 'POST', url: receiptPath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: receiptBody });
  assert.equal(created.status, 201);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + receiptPath);
  assert.deepEqual(JSON.parse(calls[0].options.body), receiptBody);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);

  const reconcilePath = receiptPath + '/' + leadId + '/reconcile';
  assert.equal((await proxy({ method: 'POST', url: reconcilePath, headers: { cookie: sessionCookie }, body: { evidenceRef: 'synthetic-row-1' } })).status, 403);
  const reconciled = await proxy({ method: 'POST', url: reconcilePath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { evidenceRef: 'synthetic-row-1' } });
  assert.equal(reconciled.status, 201);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + reconcilePath);
  assert.equal((await proxy({ method: 'GET', url: receiptPath, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: receiptPath + '?force=true', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: receiptBody })).status, 400);
  assert.equal((await proxy({ method: 'POST', url: receiptPath + '/not-a-uuid/reconcile', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { evidenceRef: 'synthetic-row-1' } })).status, 404);
  assert.equal(calls.length, 2);
});

test('attachment and commission evidence routes are explicitly allowed by the authenticated Event Core proxy',async()=>{
 const calls=[];
 const proxy=createEventCoreAuthProxy({...config,fetchImpl:async(url,options)=>{
  calls.push({url:String(url),options});
  return new Response(JSON.stringify({ok:true}),{status:options.method==='GET'?200:201});
 }});
 const routes=[
  ['GET','/api/crm/deals/'+dealId+'/attachments?limit=25'],
  ['GET','/api/crm/attachments/review-queue?limit=25'],
  ['GET','/api/crm/attachments/'+leadId+'/download'],
  ['POST','/api/crm/deals/'+dealId+'/attachments/upload-intents'],
  ['POST','/api/crm/attachments/'+leadId+'/scan'],
  ['POST','/api/crm/attachments/'+leadId+'/review'],
  ['POST','/api/crm/deals/'+dealId+'/attachments/'+leadId+'/commission-evidence'],
  ['POST','/api/crm/deals/'+dealId+'/attachments/'+leadId+'/commission-evidence/revoke'],
  ['POST','/api/crm/deals/'+dealId+'/finance/commission-basis/confirm']
 ];
 for(const [method,url] of routes){
  const result=await proxy({method,url,headers:{cookie:sessionCookie,'x-csrf-token':csrfToken},body:method==='POST'?{}:undefined});
  assert.equal(result.status,method==='GET'?200:201,url);
 }
 assert.equal(calls.length,routes.length);
 assert.equal((await proxy({method:'GET',url:'/api/crm/attachments/'+leadId+'/unknown',headers:{cookie:sessionCookie}})).status,404);
 assert.equal((await proxy({method:'POST',url:'/api/crm/attachments/'+leadId+'/scan',headers:{cookie:sessionCookie},body:{}})).status,403);
 assert.equal(calls.length,routes.length);
});
