import test from 'node:test';
import assert from 'node:assert/strict';
import { createEventCoreAuthProxy } from '../src/event-core-auth-proxy.mjs';

const config = { eventCoreUrl: 'http://127.0.0.1:8787', eventCoreOrigin: 'https://crm.local' };
const sessionCookie = '__Host-key_os_session=' + 'S'.repeat(43);
const csrfToken = 'C'.repeat(43);
const leadId = '123e4567-e89b-42d3-a456-426614174000';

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
  const payload = { requestId: 'manual-create-1', contact: { name: 'Synthetic', phone: '+7 900 000-00-00' }, source: 'Avito' };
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
  const listUrl = '/api/crm/catalog/properties?limit=20&externalAvailability=available';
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


test('calendar routes are explicitly allowlisted with strict query and mutation CSRF boundaries', async () => {
  const calls = [];
  const eventId = '223e4567-e89b-42d3-a456-426614174000';
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: { id: eventId } }), { status: 200 });
  }});
  const listUrl = '/api/crm/calendar/events?from=2026-12-14T00%3A00%3A00.000Z&to=2026-12-21T00%3A00%3A00.000Z';
  const listed = await proxy({ method: 'GET', url: listUrl, headers: { cookie: sessionCookie } });
  assert.equal(listed.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listUrl);
  assert.equal((await proxy({ method: 'GET', url: listUrl + '&role=manager', headers: { cookie: sessionCookie } })).status, 400);

  const createBody = { leadId, startsAt: '2026-12-20T10:00:00Z', endsAt: '2026-12-20T11:00:00Z', title: 'Meeting', requestId: 'calendar-create-1' };
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/calendar/events', headers: { cookie: sessionCookie }, body: createBody })).status, 403);
  const created = await proxy({ method: 'POST', url: '/api/crm/calendar/events', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: createBody });
  assert.equal(created.status, 200);
  assert.deepEqual(JSON.parse(calls[1].options.body), createBody);

  const updateBody = { expectedVersion: 1, title: 'Updated meeting', requestId: 'calendar-update-1' };
  const updated = await proxy({ method: 'PATCH', url: '/api/crm/calendar/events/' + eventId, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: updateBody });
  assert.equal(updated.status, 200);
  assert.equal(calls[2].options.method, 'PATCH');

  const attendanceBody = { expectedVersion: 2, attendanceResult: 'held', requestId: 'calendar-attendance-1' };
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/attendance', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: attendanceBody })).status, 200);
  const responseBody = { response: 'accepted', requestId: 'calendar-response-1' };
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/response', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: responseBody })).status, 200);

  assert.equal((await proxy({ method: 'DELETE', url: '/api/crm/calendar/events/' + eventId, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/unknown', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 404);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/calendar/events/' + eventId + '?x=1', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: updateBody })).status, 400);
  assert.equal(calls.length, 5);
});


test('showing feedback routes are allowlisted with GET read and CSRF-protected POST', async () => {
  const calls = [];
  const eventId = '223e4567-e89b-42d3-a456-426614174000';
  const propertyId = '323e4567-e89b-42d3-a456-426614174000';
  const feedbackUrl = '/api/crm/leads/' + leadId + '/calendar-events/' + eventId + '/properties/' + propertyId + '/feedback';
  const listUrl = '/api/crm/calendar/events/' + eventId + '/property-feedback';
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({url:String(url),options});
    return new Response(JSON.stringify({items:[],item:{version:1}}),{status:200});
  }});
  assert.equal((await proxy({method:'GET',url:listUrl,headers:{cookie:sessionCookie}})).status,200);
  assert.equal((await proxy({method:'GET',url:listUrl+'?role=manager',headers:{cookie:sessionCookie}})).status,400);
  const body={reaction:'interested',notes:'Подходит',idempotencyKey:'feedback-001'};
  assert.equal((await proxy({method:'POST',url:feedbackUrl,headers:{cookie:sessionCookie},body})).status,403);
  assert.equal((await proxy({method:'POST',url:feedbackUrl,headers:{cookie:sessionCookie,'x-csrf-token':csrfToken},body})).status,200);
  assert.equal(calls.length,2);
  assert.equal(calls[1].url,'http://127.0.0.1:8787'+feedbackUrl);
  assert.equal(calls[1].options.method,'POST');
  assert.deepEqual(JSON.parse(calls[1].options.body),body);
});
