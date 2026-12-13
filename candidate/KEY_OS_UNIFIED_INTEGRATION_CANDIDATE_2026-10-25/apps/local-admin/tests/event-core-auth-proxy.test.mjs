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

test('auth routes replace browser Origin and preserve the session cookie', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ csrfToken }), { status: 200, headers: { 'set-cookie': '__Host-key_os_session=opaque; Path=/; Secure; HttpOnly; SameSite=Lax' } });
  }});
  const result = await proxy({ method: 'POST', url: '/api/auth/login', headers: { origin: 'http://127.0.0.1:4173' }, body: { username: 'agent.one', password: 'a-valid-test-password' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.csrfToken, csrfToken);
  assert.match(result.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/login');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.redirect, 'manual');
});


test('employee provisioning is forwarded only with a session cookie and CSRF token', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true, employeeId: leadId, invitationSent: true }), { status: 202 });
  }});
  const body = {
    displayName: 'Synthetic Agent',
    email: 'agent@example.test',
    username: 'synthetic.agent',
    role: 'agent',
    idempotencyKey: '123e4567-e89b-42d3-a456-426614174000'
  };
  assert.equal((await proxy({ method: 'POST', url: '/api/auth/employees', headers: { 'x-csrf-token': csrfToken }, body })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: '/api/auth/employees', headers: { cookie: sessionCookie }, body })).status, 403);
  const result = await proxy({ method: 'POST', url: '/api/auth/employees', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(result.status, 202);
  assert.equal(result.body.invitationSent, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/employees');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.deepEqual(JSON.parse(calls[0].options.body), body);
});

test('MFA routes remain unavailable while MFA is deferred from the first slice', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async () => {
    calls.push(true);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }});
  const result = await proxy({
    method: 'POST',
    url: '/api/auth/mfa/verify',
    headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie },
    body: { challengeToken: 'T'.repeat(43), code: '123456' }
  });
  assert.equal(result.status, 404);
  assert.deepEqual(result.body, { error: 'not_found' });
  assert.equal(calls.length, 0, 'deferred MFA routes must not reach Event Core');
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

test('attachment reads remain allowlisted while manager review mutations stay blocked', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  const listUrl = '/api/crm/attachments?parentType=deal&parentId=' + leadId + '&limit=25';
  assert.equal((await proxy({ method: 'GET', url: listUrl, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/attachments/review-queue?role=agent', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/attachments/review-queue?limit=25', headers: { cookie: sessionCookie } })).status, 200);

  const reviewUrl = '/api/crm/attachments/' + leadId + '/review';
  const payload = { decision: 'approved', note: 'Проверено руководителем' };
  assert.equal((await proxy({ method: 'POST', url: reviewUrl, headers: { cookie: sessionCookie }, body: payload })).status, 404);
  assert.equal((await proxy({ method: 'POST', url: reviewUrl, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload })).status, 404);
  assert.equal((await proxy({ method: 'POST', url: reviewUrl + '?x=1', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload })).status, 404);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listUrl);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787/api/crm/attachments/review-queue?limit=25');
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

test('assignment preview and mutation are forwarded only through authenticated scoped BFF routes', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    if (options.method === 'GET') {
      return new Response(JSON.stringify({ item: { leadId, currentAssigneeId: null, leadVersion: 1, tasks: [] } }), { status: 200 });
    }
    return new Response(JSON.stringify({ item: { leadId, assigned: true } }), { status: 201 });
  }});
  const assignment = '/api/crm/leads/' + leadId + '/assignment';
  const preview = await proxy({ method: 'GET', url: assignment, headers: { cookie: sessionCookie } });
  assert.equal(preview.status, 200);
  assert.equal(preview.body.item.leadVersion, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);

  const body = { targetAgentId: leadId, expectedCurrentAssigneeId: null, expectedLeadVersion: 1, requestId: 'assign-1', taskHandoffs: [] };
  assert.equal((await proxy({ method: 'POST', url: assignment, headers: { 'x-csrf-token': csrfToken }, body })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: assignment, headers: { cookie: sessionCookie }, body })).status, 403);
  assert.equal(calls.length, 1);

  const mutation = await proxy({
    method: 'POST', url: assignment,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken, origin: 'http://127.0.0.1:4173' },
    body
  });
  assert.equal(mutation.status, 201);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[1].options.headers.origin, 'https://crm.local');
  assert.deepEqual(JSON.parse(calls[1].options.body), body);

  assert.equal((await proxy({ method: 'DELETE', url: assignment, headers: { cookie: sessionCookie } })).status, 404);
  assert.equal(calls.length, 2);
});

test('rejects non-canonical CRM paths before route matching or upstream forwarding', async () => {
  let calls = 0;
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async () => {
    calls += 1;
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  // WHATWG URL parsing can normalize encoded dot-segments into a different
  // allowlisted endpoint. The BFF must reject that alias rather than forward it.
  assert.equal((await proxy({
    method: 'GET',
    url: '/api/crm/leads/%2e%2e/notifications',
    headers: { cookie: sessionCookie }
  })).status, 404);
  assert.equal((await proxy({
    method: 'GET',
    url: '/api/crm/leads/%2Fassignment',
    headers: { cookie: sessionCookie }
  })).status, 404);
  assert.equal((await proxy({
    method: 'GET',
    url: '/api/crm/leads/',
    headers: { cookie: sessionCookie }
  })).status, 404);
  assert.equal((await proxy({
    method: 'GET',
    url: '/api\\crm\\notifications',
    headers: { cookie: sessionCookie }
  })).status, 404);
  assert.equal(calls, 0);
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


test('core agency workspace routes are explicitly allowlisted with query and CSRF protections', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  const get = async url => proxy({ method: 'GET', url, headers: { cookie: sessionCookie } });
  assert.equal((await get('/api/crm/contacts?q=synthetic&limit=20')).status, 200);
  assert.equal((await get('/api/crm/contacts?q=synthetic&role=manager')).status, 400);
  assert.equal((await get('/api/crm/saved-views?defaults=1&objectKey=leads')).status, 200);
  assert.equal((await get('/api/crm/catalog/properties?limit=50&offset=100&projectId='+leadId+'&status=available')).status, 200);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/catalog/properties', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { name: 'Blocked candidate write' } })).status, 405);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/catalog/developers/' + leadId, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { name: 'Blocked candidate update' } })).status, 404);
  assert.equal((await get('/api/crm/leads/' + leadId + '/buyer-matching')).status, 200);
  assert.equal((await get('/api/crm/leads/' + leadId + '/assignment')).status, 404);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/leads/' + leadId + '/assignment', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { assigneeId: leadId } })).status, 404);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/leads/' + leadId + '/interactions', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { idempotencyKey: 'interaction-test', channel: 'call', direction: 'outbound', occurredAt: '2026-12-12T10:00:00.000Z', outcome: 'connected', notes: '', nextTask: { title: 'Follow up', dueAt: '2026-12-13T10:00:00.000Z' } } })).status, 200);
  assert.equal((await get('/api/crm/leads/' + leadId + '/buyer-matching/suggestions?limit=10')).status, 200);
  assert.equal((await get('/api/crm/metadata/relations')).status, 200, 'the approved metadata relation catalogue read remains allowlisted');
  assert.equal((await get('/api/crm/leads/' + leadId + '/timeline?limit=20')).status, 200, 'lead timeline GET remains allowlisted');
  assert.equal((await get('/api/crm/metadata/objects/leads/records/' + leadId + '/values')).status, 200, 'custom record values GET remains allowlisted');
  assert.equal((await get('/api/crm/metadata/objects/leads/page-layout')).status, 200, 'page-layout GET remains allowlisted');
  assert.equal((await get('/api/crm/metadata/objects/leads/widgets/summary/instances/default/config')).status, 200, 'widget config GET remains allowlisted');
  assert.equal((await get('/api/crm/metadata/relations/' + leadId + '/records?sourceRecordId=' + leadId + '&targetRecordId=' + leadId)).status, 200, 'relation-record GET remains allowlisted');
  const bookingUrl = '/api/crm/leads/' + leadId + '/deals';
  const bookingBody = { idempotencyKey: 'booking-test', bookingAgentId: leadId, bookedAt: '2026-12-11T12:00:00.000Z' };
  assert.equal((await proxy({ method: 'POST', url: bookingUrl, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: bookingBody })).status, 404);
  assert.equal((await proxy({ method: 'PUT', url: '/api/crm/leads/' + leadId + '/buyer-matching', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/leads/' + leadId + '/shortlist', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 404);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/leads/' + leadId + '/shortlist/' + leadId, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 404);
  assert.equal((await get('/api/crm/not-an-approved-route')).status, 404);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787/api/crm/catalog/properties?limit=50&offset=100&projectId='+leadId+'&status=available');
  assert.equal(calls.length, 12);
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


test('attachment upload intent and completion are forwarded with session and CSRF while review and delete stay blocked', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ item: { id: leadId, state: 'pending' }, upload: { url: 'https://storage.example.test/upload' }, attachment: { id: leadId } }), { status: String(url).endsWith('/upload-intents') ? 201 : 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const uploadPath = '/api/crm/attachments/upload-intents';
  const uploadBody = { parentType: 'deal', parentId: leadId, filename: 'contract.pdf', mediaType: 'application/pdf', byteSize: 128, idempotencyKey: 'key-1' };

  assert.equal((await proxy({ method: 'POST', url: uploadPath, headers: { cookie: sessionCookie }, body: uploadBody })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: uploadPath, headers: { 'x-csrf-token': csrfToken }, body: uploadBody })).status, 401);
  const upload = await proxy({ method: 'POST', url: uploadPath, headers, body: uploadBody });
  assert.equal(upload.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + uploadPath);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.deepEqual(JSON.parse(calls[0].options.body), uploadBody);

  const completePath = '/api/crm/attachments/' + leadId + '/complete';
  assert.equal((await proxy({ method: 'POST', url: completePath, headers: { cookie: sessionCookie }, body: {} })).status, 403);
  const complete = await proxy({ method: 'POST', url: completePath, headers, body: {} });
  assert.equal(complete.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + completePath);
  assert.equal(calls[1].options.headers.cookie, sessionCookie);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);

  const reviewPath = '/api/crm/attachments/' + leadId + '/review';
  assert.equal((await proxy({ method: 'POST', url: reviewPath, headers, body: { decision: 'approved' } })).status, 404);
  assert.equal((await proxy({ method: 'DELETE', url: '/api/crm/attachments/' + leadId, headers })).status, 404);
  assert.equal((await proxy({ method: 'POST', url: uploadPath + '?unexpected=1', headers, body: uploadBody })).status, 400);
  assert.equal(calls.length, 2);

  const download = await proxy({ method: 'GET', url: '/api/crm/attachments/' + leadId + '/download', headers: { cookie: sessionCookie } });
  assert.equal(download.status, 200);
  assert.equal(calls.length, 3);
  const lifecycle = await proxy({ method: 'POST', url: '/api/crm/deals/' + leadId + '/lifecycle', headers, body: { idempotencyKey: 'key-2', toStatus: 'contract_signed', evidenceAttachmentId: leadId, signedAt: '2026-12-11T12:00:00Z' } });
  assert.equal(lifecycle.status, 200);
  assert.equal(calls.length, 4);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/attachments/' + leadId + '/unknown', headers, body: {} })).status, 404);
});

test('management analytics reads and approved marketing spend writes are forwarded with scoped protections', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ report: {}, items: [], overview: {} }), { status: 200 });
  }});
  const get = url => proxy({ method: 'GET', url, headers: { cookie: sessionCookie } });
  assert.equal((await get('/api/crm/analytics/sales?from=2026-12-01&to=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/analytics/marketing?from=2026-12-01&to=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/analytics/widgets?from=2026-12-01&to=2026-12-31&compare=previous')).status, 200);
  assert.equal((await get('/api/crm/operations/overview')).status, 200);
  assert.equal((await get('/api/crm/kpi/agents')).status, 200);
  assert.equal((await get('/api/crm/kpi/plans?periodMonth=2026-12-01')).status, 200);
  assert.equal((await get('/api/crm/kpi/performance?periodMonth=2026-12-01')).status, 200);
  assert.equal((await get('/api/crm/marketing/spend?from=2026-12-01&to=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/analytics/sales?from=2026-12-01&to=2026-12-31&role=manager')).status, 400);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/kpi/plans', headers: { cookie: sessionCookie }, body: { agentId: leadId } })).status, 405);
  const plan = await proxy({ method: 'POST', url: '/api/crm/kpi/plans', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { agentId: leadId, periodMonth: '2026-12-01', targets: {}, idempotencyKey: 'plan-test' } });
  assert.equal(plan.status, 405);
  const blockedSpend = await proxy({
    method: 'POST', url: '/api/crm/marketing/spend',
    headers: { cookie: sessionCookie },
    body: { spendDate: '2026-12-01', source: 'avito', amount: 1200 }
  });
  assert.equal(blockedSpend.status, 403);
  const spend = await proxy({
    method: 'POST', url: '/api/crm/marketing/spend',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { spendDate: '2026-12-01', source: 'avito', amount: 1200 }
  });
  assert.equal(spend.status, 200);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/analytics/sales', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 405);
  assert.equal(calls.length, 9);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/analytics/sales?from=2026-12-01&to=2026-12-31');
});


test('automation reads remain allowlisted while unresolved automation writes are blocked', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  for (const path of ['/api/crm/automation/policies', '/api/crm/automation/preview?limit=20', '/api/crm/automation/workflows', '/api/crm/automation/notifications']) {
    assert.equal((await proxy({ method: 'GET', url: path, headers: { cookie: sessionCookie } })).status, 200);
  }
  assert.equal((await proxy({ method: 'PUT', url: '/api/crm/automation/policies', headers, body: {} })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/automation/workflows', headers, body: {} })).status, 405);
  assert.equal((await proxy({ method: 'PUT', url: '/api/crm/automation/workflows/' + leadId, headers, body: {} })).status, 404);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/automation/run', headers, body: {} })).status, 404);
  assert.equal(calls.length, 4);
});


test('finance routes are explicit, method-scoped, query-scoped and CSRF-protected', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], report: {}, summary: {} }), { status: 200 });
  }});
  const get = url => proxy({ method: 'GET', url, headers: { cookie: sessionCookie } });
  const post = url => proxy({
    method: 'POST', url,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { idempotencyKey: 'finance-proxy-test' }
  });

  assert.equal((await get('/api/crm/finance/overview?from=2026-12-01&to=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/finance/deals')).status, 200);
  assert.equal((await get('/api/crm/finance/deals?limit=100&offset=200')).status, 200);
  assert.equal((await get('/api/crm/finance/deals?cursor=unexpected')).status, 400);
  assert.equal((await get('/api/crm/finance/deals/' + leadId)).status, 200);
  assert.equal((await get('/api/crm/finance/deals/' + leadId + '?unexpected=1')).status, 400);
  assert.equal((await get('/api/crm/finance/unreconciled-movements?limit=100')).status, 200);
  assert.equal((await get('/api/crm/finance/expenses?limit=200')).status, 200);
  assert.equal((await get('/api/crm/finance/agent-compensation?limit=200')).status, 200);
  assert.equal((await get('/api/crm/finance/agent-compensation/summary?from=2026-12-01&to=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/finance/agents?limit=100&offset=0')).status, 200);
  assert.equal((await get('/api/crm/finance/cfo-snapshot?from=2026-01-01&to=2026-12-31&asOf=2026-12-31&currency=RUB')).status, 200);
  assert.equal((await get('/api/crm/finance/journal?from=2026-12-01&to=2026-12-31&currency=RUB&layer=cash&entityType=deal&entityId=' + leadId + '&limit=100&offset=0')).status, 200);
  assert.equal((await get('/api/crm/finance/journal?asOf=2026-12-31')).status, 400);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/finance/journal', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 405);
  assert.equal((await get('/api/crm/finance/accounts/balances?asOf=2026-12-31')).status, 200);
  assert.equal((await get('/api/crm/finance/movements/history?from=2026-12-01&to=2026-12-31&type=commission_receipt&direction=inflow&currency=RUB&status=reconciled&dealId=' + leadId + '&limit=100&offset=0')).status, 200);
  assert.equal((await get('/api/crm/finance/movements/history?unexpected=1')).status, 400);

  assert.equal((await post('/api/crm/finance/expenses')).status, 200);
  assert.equal((await post('/api/crm/finance/expenses/' + leadId + '/payments')).status, 200);
  assert.equal((await post('/api/crm/finance/agent-compensation/allocations')).status, 200);
  assert.equal((await post('/api/crm/finance/agent-compensation/payouts')).status, 200);
  const obsoletePayoutRoute = '/api/crm/finance/agent-compensation/' + 'payout-reversals';
  assert.equal((await post(obsoletePayoutRoute)).status, 404);
  assert.equal((await post('/api/crm/finance/accounts')).status, 200);
  assert.equal((await post('/api/crm/finance/transfers')).status, 200);
  assert.equal((await post('/api/crm/finance/commission-basis-evidence/add')).status, 200);
  assert.equal((await post('/api/crm/finance/commission-basis-evidence/revoke')).status, 200);
  assert.equal((await post('/api/crm/finance/commission-bases')).status, 200);
  assert.equal((await post('/api/crm/finance/movements')).status, 200);
  assert.equal((await post('/api/crm/finance/movements/reconcile')).status, 200);

  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/finance/expenses',
    headers: { cookie: sessionCookie }, body: { idempotencyKey: 'no-csrf' }
  })).status, 403);
  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/finance/commission-basis-evidence/add',
    headers: { cookie: sessionCookie }, body: { idempotencyKey: 'no-csrf-evidence' }
  })).status, 403);
  assert.equal((await get('/api/crm/finance/overview?role=manager')).status, 400);
  assert.equal((await get('/api/crm/finance/unreconciled-movements?limit=100&limit=50')).status, 400);
  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/finance/movements?unexpected=1',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { idempotencyKey: 'query-on-mutation' }
  })).status, 400);
  assert.equal((await proxy({
    method: 'PATCH', url: '/api/crm/finance/overview',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {}
  })).status, 405);
  assert.equal((await get('/api/crm/finance/private-admin-export')).status, 404);

  assert.equal(calls.length, 24);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/finance/overview?from=2026-12-01&to=2026-12-31');
  assert.equal(calls[2].url, 'http://127.0.0.1:8787/api/crm/finance/deals?limit=100&offset=200');
  assert.equal(calls[3].url, 'http://127.0.0.1:8787/api/crm/finance/deals/' + leadId);
  assert.equal(calls[18].url, 'http://127.0.0.1:8787/api/crm/finance/commission-basis-evidence/add');
  assert.equal(calls[19].url, 'http://127.0.0.1:8787/api/crm/finance/commission-basis-evidence/revoke');
  assert.equal(calls[17].options.headers['x-csrf-token'], csrfToken);
});

test('saved-view reads remain available while all unapproved saved-view mutations are blocked', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ personalViewId: null, teamViewId: null }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const read = await proxy({ method: 'GET', url: '/api/crm/saved-views?defaults=1&objectKey=leads', headers });
  assert.equal(read.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/saved-views?defaults=1&objectKey=leads');
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/saved-views', headers, body: { name: 'Blocked' } })).status, 405);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/saved-views?id=' + leadId, headers, body: { name: 'Blocked' } })).status, 405);
  assert.equal((await proxy({ method: 'PUT', url: '/api/crm/saved-views?defaults=1&objectKey=leads', headers, body: { viewId: leadId } })).status, 405);
  assert.equal((await proxy({ method: 'DELETE', url: '/api/crm/saved-views?id=' + leadId, headers })).status, 405);
  assert.equal(calls.length, 1);
});

test('calendar recontact-task is explicitly forwarded as a CSRF-protected POST', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ item: { id: leadId } }), { status: 201 });
  }});
  const path = '/api/crm/calendar/events/' + leadId + '/recontact-task';
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: { dueAt: '2026-12-12T10:00:00.000Z' } })).status, 403);
  const created = await proxy({
    method: 'POST',
    url: path,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { idempotencyKey: 'recontact-test', dueAt: '2026-12-12T10:00:00.000Z', priority: 'normal' }
  });
  assert.equal(created.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    idempotencyKey: 'recontact-test',
    dueAt: '2026-12-12T10:00:00.000Z',
    priority: 'normal'
  });
  assert.equal((await proxy({
    method: 'GET',
    url: path,
    headers: { cookie: sessionCookie }
  })).status, 405);
  assert.equal((await proxy({
    method: 'POST',
    url: path + '?unexpected=1',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { idempotencyKey: 'recontact-test', dueAt: '2026-12-12T10:00:00.000Z' }
  })).status, 400);
  assert.equal(calls.length, 1);
});

test('per-property showing feedback routes are explicitly allowlisted with GET and CSRF-protected POST', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: options.method === 'POST' ? 201 : 200 });
  }});
  const listPath = '/api/crm/calendar/events/' + leadId + '/property-feedback';
  const list = await proxy({ method: 'GET', url: listPath, headers: { cookie: sessionCookie } });
  assert.equal(list.status, 200);
  const writePath = '/api/crm/leads/' + leadId + '/calendar-events/' + leadId + '/properties/' + leadId + '/feedback';
  const body = { idempotencyKey: 'property-feedback-test', reaction: 'interested', notes: '' };
  assert.equal((await proxy({ method: 'POST', url: writePath, headers: { cookie: sessionCookie }, body })).status, 403);
  const saved = await proxy({ method: 'POST', url: writePath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(saved.status, 201);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listPath);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + writePath);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
});

test('deal document register routes are explicitly allowlisted with CSRF on writes', async () => {
  const calls = [];
  const itemId = '223e4567-e89b-42d3-a456-426614174000';
  const attachmentId = '323e4567-e89b-42d3-a456-426614174000';
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: {} }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const collection = '/api/crm/deals/' + leadId + '/document-items';
  const detail = collection + '/' + itemId;
  const transition = detail + '/transitions';
  const attachment = detail + '/attachments';
  assert.equal((await proxy({ method: 'GET', url: collection, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'GET', url: detail, headers: { cookie: sessionCookie } })).status, 200);
  assert.equal((await proxy({ method: 'POST', url: collection, headers: { cookie: sessionCookie }, body: { title: 'Паспорт', isRequired: true, idempotencyKey: 'document-1' } })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: collection, headers, body: { title: 'Паспорт', isRequired: true, idempotencyKey: 'document-1' } })).status, 200);
  assert.equal((await proxy({ method: 'POST', url: transition, headers, body: { toStatus: 'requested', expectedVersion: 1, idempotencyKey: 'document-2' } })).status, 200);
  assert.equal((await proxy({ method: 'POST', url: attachment, headers, body: { attachmentId, idempotencyKey: 'document-3' } })).status, 200);
  assert.equal((await proxy({ method: 'GET', url: collection + '?unexpected=1', headers: { cookie: sessionCookie } })).status, 400);
  assert.equal((await proxy({ method: 'PUT', url: collection, headers, body: {} })).status, 405);
  assert.equal((await proxy({ method: 'POST', url: detail + '/unknown', headers, body: {} })).status, 404);
  assert.equal(calls.length, 5);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + collection);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787' + detail);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787' + collection);
  assert.deepEqual(JSON.parse(calls[2].options.body), { title: 'Паспорт', isRequired: true, idempotencyKey: 'document-1' });
  assert.equal(calls[2].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[3].url, 'http://127.0.0.1:8787' + transition);
  assert.equal(calls[4].url, 'http://127.0.0.1:8787' + attachment);
});

test('CRM notifications list remains available while unapproved mark-read mutation is blocked', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [] }), { status: 200 });
  }});
  const listPath = '/api/crm/notifications?limit=100';
  const listed = await proxy({ method: 'GET', url: listPath, headers: { cookie: sessionCookie } });
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body, { items: [] });
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/notifications', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { notificationKey: 'synthetic-notification-key' } })).status, 405);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + listPath);
});



test('employee logout is allowlisted only with session cookie and CSRF token', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'set-cookie': '__Host-key_os_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' }
    });
  }});
  const path = '/api/auth/logout';
  assert.equal((await proxy({ method: 'POST', url: path, body: {} })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: {} })).status, 403);
  const result = await proxy({
    method: 'POST',
    url: path,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: {}
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.headers['x-csrf-token'], csrfToken);
  assert.deepEqual(JSON.parse(calls[0].options.body), {});
  assert.equal((await proxy({ method: 'GET', url: path, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal(calls.length, 1);
});

test('unapproved CRM metadata schema and relation mutations are blocked while relation reads remain available', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: {} }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const relationId = '323e4567-e89b-42d3-a456-426614174000';
  const sourceId = '423e4567-e89b-42d3-a456-426614174000';
  const targetId = '523e4567-e89b-42d3-a456-426614174000';
  const writes = [
    ['POST', '/api/crm/metadata/objects/leads/relations'],
    ['DELETE', '/api/crm/metadata/relations/' + relationId],
    ['POST', '/api/crm/metadata/relations/' + relationId + '/records'],
    ['DELETE', '/api/crm/metadata/relations/' + relationId + '/records/' + sourceId + '/' + targetId],
    ['POST', '/api/crm/metadata/objects/leads/fields'],
    ['PATCH', '/api/crm/metadata/objects/leads/fields/custom_field'],
    ['PATCH', '/api/crm/metadata/objects/leads/records/' + sourceId + '/values'],
    ['PUT', '/api/crm/metadata/objects/leads/page-layout'],
    ['PUT', '/api/crm/metadata/objects/leads/widgets/summary/instances/default/config'],
    ['PATCH', '/api/crm/records/leads/' + sourceId + '/details']
  ];
  for (const [method, url] of writes) {
    const expectedStatus =
      (method === 'POST' && url.includes('/metadata/relations/') && url.endsWith('/records')) ||
      (method === 'PATCH' && url.endsWith('/values')) ||
      (method === 'PUT' && (url.endsWith('/page-layout') || url.endsWith('/config')))
        ? 405
        : 404;
    assert.equal((await proxy({ method, url, headers, body: {} })).status, expectedStatus, method + ' ' + url);
  }
  assert.equal((await proxy({
    method: 'GET', url: '/api/crm/metadata/relations/' + relationId + '/records?sourceRecordId=' + sourceId,
    headers: { cookie: sessionCookie }
  })).status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/metadata/relations/' + relationId + '/records?sourceRecordId=' + sourceId);
});


test('public activation and password-reset completion routes are allowlisted without a session cookie', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }});
  for (const path of ['/api/auth/activate', '/api/auth/password-reset']) {
    const result = await proxy({
      method: 'POST', url: path,
      headers: { origin: 'http://127.0.0.1:4173' },
      body: { token: 'T'.repeat(43), password: 'a-valid-12-char-password' }
    });
    assert.equal(result.status, 200);
  }
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(JSON.parse(calls[0].options.body).token, 'T'.repeat(43));
});

test('manager credential issuance requires both session cookie and CSRF token', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 202 });
  }});
  const path = '/api/auth/employees/' + leadId + '/activation-link';
  assert.equal((await proxy({ method: 'POST', url: path, body: {} })).status, 401);
  assert.equal((await proxy({ method: 'POST', url: path, headers: { cookie: sessionCookie }, body: {} })).status, 403);
  const result = await proxy({
    method: 'POST', url: path,
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: {}
  });
  assert.equal(result.status, 202);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787' + path);
  assert.deepEqual(JSON.parse(calls[0].options.body), {});
});

test('marketing spend expense allocation is allowlisted as authenticated POST only',async()=>{
 const calls=[];
 const proxy=createEventCoreAuthProxy({...config,fetchImpl:async(url,options)=>{
  calls.push({url:String(url),options});
  return new Response(JSON.stringify({duplicate:false,item:{id:'allocation-1'}}),{status:201});
 }});
 const path='/api/crm/marketing/spend/'+leadId+'/expense-allocations';
 const body={expenseId:leadId,allocatedAmount:'25.00',currency:'RUB',idempotencyKey:'allocation-1'};
 assert.equal((await proxy({method:'GET',url:path,headers:{cookie:sessionCookie}})).status,404);
 const result=await proxy({method:'POST',url:path,headers:{cookie:sessionCookie,'x-csrf-token':csrfToken},body});
 assert.equal(result.status,201);
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,'http://127.0.0.1:8787'+path);
});

test('marketing campaign registry is allowlisted through authenticated BFF',async()=>{
 const calls=[];
 const proxy=createEventCoreAuthProxy({...config,fetchImpl:async(url,options)=>{
  calls.push({url:String(url),options});
  return new Response(JSON.stringify({duplicate:false,item:{id:'campaign-1'}}),{status:201});
 }});
 const path='/api/crm/marketing/campaigns';
 const body={displayName:'Winter campaign',idempotencyKey:'campaign-1'};
 assert.equal((await proxy({method:'GET',url:path,headers:{cookie:sessionCookie}})).status,200);
 const result=await proxy({method:'POST',url:path,headers:{cookie:sessionCookie,'x-csrf-token':csrfToken},body});
 assert.equal(result.status,201);
 assert.equal(calls.length,2);
 assert.equal(calls[1].url,'http://127.0.0.1:8787'+path);
});

test('reviewed UTM observations and mapping decisions are allowlisted through BFF',async()=>{
 const calls=[];
 const proxy=createEventCoreAuthProxy({...config,fetchImpl:async(url,options)=>{
  calls.push({url:String(url),options});
  return new Response(JSON.stringify({items:[]}),{status:200});
 }});
 const observations='/api/crm/marketing/campaigns/utm-observations?from=2026-01-01&to=2026-01-31';
 const mappings='/api/crm/marketing/campaigns/utm-mappings';
 assert.equal((await proxy({method:'GET',url:observations,headers:{cookie:sessionCookie}})).status,200);
 assert.equal((await proxy({method:'GET',url:mappings,headers:{cookie:sessionCookie}})).status,200);
 assert.equal((await proxy({method:'POST',url:mappings,headers:{cookie:sessionCookie,'x-csrf-token':csrfToken},body:{campaignId:'b8b0d1e2-1234-4234-9234-123456789abc'}})).status,200);
 assert.equal(calls.length,3);
});
