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
  const result = await proxy({ method: 'POST', url: '/api/auth/mfa/verify', headers: { origin: 'http://127.0.0.1:4173', cookie: sessionCookie }, body: { challengeToken: 'T'.repeat(43), code: '123456' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.csrfToken, csrfToken);
  assert.match(result.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/auth/mfa/verify');
  assert.equal(calls[0].options.headers.origin, 'https://crm.local');
  assert.equal(calls[0].options.headers.cookie, sessionCookie);
  assert.equal(calls[0].options.redirect, 'manual');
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

test('attachment list, review queue and manager review actions use only the explicit authenticated allowlist', async () => {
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
  assert.equal((await proxy({ method: 'POST', url: reviewUrl, headers: { cookie: sessionCookie }, body: payload })).status, 403);
  const reviewed = await proxy({ method: 'POST', url: reviewUrl, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload });
  assert.equal(reviewed.status, 200);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787' + reviewUrl);
  assert.deepEqual(JSON.parse(calls[2].options.body), payload);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/attachments/' + leadId + '/review?x=1', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: payload })).status, 400);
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
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/contacts?q=synthetic&limit=20', headers: { cookie: sessionCookie } })).status, 200);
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
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/catalog/properties', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { name: 'Blocked candidate write' } })).status, 404);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/catalog/developers/' + leadId, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { name: 'Blocked candidate update' } })).status, 404);
  assert.equal((await get('/api/crm/leads/' + leadId + '/buyer-matching')).status, 200);
  const bookingUrl = '/api/crm/leads/' + leadId + '/deals';
  const bookingBody = { idempotencyKey: 'booking-test', bookingAgentId: leadId, bookedAt: '2026-12-11T12:00:00.000Z' };
  assert.equal((await proxy({ method: 'POST', url: bookingUrl, headers: { cookie: sessionCookie }, body: bookingBody })).status, 403);
  assert.equal((await proxy({ method: 'POST', url: bookingUrl, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: bookingBody })).status, 200);
  assert.equal((await get('/api/crm/not-an-approved-route')).status, 404);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787/api/crm/catalog/properties?limit=50&offset=100&projectId='+leadId+'&status=available');
  assert.equal(calls.length, 5);
  assert.equal(calls[4].url, 'http://127.0.0.1:8787' + bookingUrl);
  assert.equal(calls[4].options.headers['x-csrf-token'], csrfToken);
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


test('proxy forwards only the explicit attachment upload, completion, download and signed-contract routes', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const upload = await proxy({ method: 'POST', url: '/api/crm/attachments/upload-intents', headers, body: { parentType: 'deal', parentId: leadId, filename: 'contract.pdf', mediaType: 'application/pdf', byteSize: 128, idempotencyKey: 'key-1' } });
  const complete = await proxy({ method: 'POST', url: '/api/crm/attachments/' + leadId + '/complete', headers, body: {} });
  const download = await proxy({ method: 'GET', url: '/api/crm/attachments/' + leadId + '/download', headers: { cookie: sessionCookie } });
  const lifecycle = await proxy({ method: 'POST', url: '/api/crm/deals/' + leadId + '/lifecycle', headers, body: { idempotencyKey: 'key-2', toStatus: 'contract_signed', evidenceAttachmentId: leadId, signedAt: '2026-12-11T12:00:00Z' } });
  assert.deepEqual([upload.status, complete.status, download.status, lifecycle.status], [200, 200, 200, 200]);
  assert.equal(calls.length, 4);
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/attachments/' + leadId + '/unknown', headers, body: {} })).status, 404);
});

test('management analytics routes are explicit, read methods stay read-only, and mutation routes require CSRF', async () => {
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
  assert.equal((await proxy({ method: 'POST', url: '/api/crm/kpi/plans', headers: { cookie: sessionCookie }, body: { agentId: leadId } })).status, 403);
  const plan = await proxy({ method: 'POST', url: '/api/crm/kpi/plans', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: { agentId: leadId, periodMonth: '2026-12-01', targets: {}, idempotencyKey: 'plan-test' } });
  assert.equal(plan.status, 200);
  const spend = await proxy({
    method: 'POST', url: '/api/crm/marketing/spend',
    headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken },
    body: { spendDate: '2026-12-01', source: 'avito', amount: 1200 }
  });
  assert.equal(spend.status, 200);
  assert.equal((await proxy({ method: 'PATCH', url: '/api/crm/analytics/sales', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body: {} })).status, 405);
  assert.equal(calls.length, 10);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/analytics/sales?from=2026-12-01&to=2026-12-31');
  assert.equal(calls[8].options.headers['x-csrf-token'], csrfToken);
  assert.equal(calls[9].url, 'http://127.0.0.1:8787/api/crm/marketing/spend');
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

  assert.equal((await post('/api/crm/finance/expenses')).status, 200);
  assert.equal((await post('/api/crm/finance/expenses/' + leadId + '/payments')).status, 200);
  assert.equal((await post('/api/crm/finance/agent-compensation/allocations')).status, 200);
  assert.equal((await post('/api/crm/finance/agent-compensation/payouts')).status, 200);
  assert.equal((await post('/api/crm/finance/agent-compensation/payout-reversals')).status, 200);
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

  assert.equal(calls.length, 18);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/finance/overview?from=2026-12-01&to=2026-12-31');
  assert.equal(calls[2].url, 'http://127.0.0.1:8787/api/crm/finance/deals?limit=100&offset=200');
  assert.equal(calls[3].url, 'http://127.0.0.1:8787/api/crm/finance/deals/' + leadId);
  assert.equal(calls[12].url, 'http://127.0.0.1:8787/api/crm/finance/agent-compensation/payout-reversals');
  assert.equal(calls[13].url, 'http://127.0.0.1:8787/api/crm/finance/commission-basis-evidence/add');
  assert.equal(calls[14].url, 'http://127.0.0.1:8787/api/crm/finance/commission-basis-evidence/revoke');
  assert.equal(calls[17].options.headers['x-csrf-token'], csrfToken);
});

test('saved-view defaults and deletes forward their narrowly allowed query parameters', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ personalViewId: null, teamViewId: null }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const defaults = await proxy({
    method: 'PUT',
    url: '/api/crm/saved-views?defaults=1&objectKey=leads',
    headers,
    body: { scope: 'personal', viewId: leadId }
  });
  assert.equal(defaults.status, 200);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/saved-views?defaults=1&objectKey=leads');
  assert.deepEqual(JSON.parse(calls[0].options.body), { scope: 'personal', viewId: leadId });

  const updated = await proxy({
    method: 'PATCH',
    url: '/api/crm/saved-views?id=' + leadId,
    headers,
    body: { name: 'Updated view', visibility: 'personal', definition: { view: 'table' } }
  });
  assert.equal(updated.status, 200);
  assert.equal(calls[1].url, 'http://127.0.0.1:8787/api/crm/saved-views?id=' + leadId);
  assert.deepEqual(JSON.parse(calls[1].options.body), { name: 'Updated view', visibility: 'personal', definition: { view: 'table' } });

  const deleted = await proxy({
    method: 'DELETE',
    url: '/api/crm/saved-views?id=' + leadId,
    headers
  });
  assert.equal(deleted.status, 200);
  assert.equal(calls[2].url, 'http://127.0.0.1:8787/api/crm/saved-views?id=' + leadId);
  assert.equal(calls[2].options.body, undefined);
  assert.equal(calls[2].options.headers['content-type'], undefined);

  assert.equal((await proxy({
    method: 'PUT',
    url: '/api/crm/saved-views?defaults=1&objectKey=leads&role=manager',
    headers,
    body: { scope: 'personal', viewId: leadId }
  })).status, 400);
  assert.equal((await proxy({
    method: 'POST',
    url: '/api/crm/saved-views?objectKey=leads',
    headers,
    body: { name: 'Invalid query mutation' }
  })).status, 400);
  assert.equal((await proxy({
    method: 'PATCH',
    url: '/api/crm/saved-views?id=' + leadId + '&objectKey=leads',
    headers,
    body: { name: 'Invalid method-specific query' }
  })).status, 400);
  assert.equal((await proxy({
    method: 'PUT',
    url: '/api/crm/saved-views?defaults=1&objectKey=leads&id=' + leadId,
    headers,
    body: { scope: 'personal', viewId: leadId }
  })).status, 400);
  assert.equal((await proxy({
    method: 'DELETE',
    url: '/api/crm/saved-views?id=' + leadId + '&objectKey=leads',
    headers
  })).status, 400);
  assert.equal((await proxy({
    method: 'DELETE',
    url: '/api/crm/saved-views?id=' + leadId,
    headers: { cookie: sessionCookie }
  })).status, 403);
  assert.equal(calls.length, 3);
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

test('CRM notifications list and mark-read are explicitly allowlisted with CSRF on writes', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify(options.method === 'POST' ? { item: { read: true } } : { items: [] }), { status: 200 });
  }});
  const listPath = '/api/crm/notifications?limit=100';
  const listed = await proxy({ method: 'GET', url: listPath, headers: { cookie: sessionCookie } });
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body, { items: [] });
  assert.equal((await proxy({ method: 'GET', url: '/api/crm/notifications?role=manager', headers: { cookie: sessionCookie } })).status, 400);
  const markPath = '/api/crm/notifications';
  const body = { notificationKey: 'synthetic-notification-key' };
  assert.equal((await proxy({ method: 'POST', url: markPath, headers: { cookie: sessionCookie }, body })).status, 403);
  const marked = await proxy({ method: 'POST', url: markPath, headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body });
  assert.equal(marked.status, 200);
  assert.deepEqual(JSON.parse(calls[1].options.body), body);
  assert.equal(calls[1].options.headers['x-csrf-token'], csrfToken);
  assert.equal((await proxy({ method: 'POST', url: markPath + '?limit=10', headers: { cookie: sessionCookie, 'x-csrf-token': csrfToken }, body })).status, 400);
  assert.equal((await proxy({ method: 'DELETE', url: markPath, headers: { cookie: sessionCookie } })).status, 405);
  assert.equal(calls.length, 2);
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

test('CRM relation metadata and record-link routes are explicit and CSRF protected', async () => {
  const calls = [];
  const proxy = createEventCoreAuthProxy({ ...config, fetchImpl: async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ items: [], item: {}, removed: true }), { status: 200 });
  }});
  const headers = { cookie: sessionCookie, 'x-csrf-token': csrfToken };
  const relationId = '323e4567-e89b-42d3-a456-426614174000';
  const sourceId = '423e4567-e89b-42d3-a456-426614174000';
  const targetId = '523e4567-e89b-42d3-a456-426614174000';

  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/metadata/objects/leads/relations', headers,
    body: { targetObjectKey: 'contacts', relationType: 'one_to_many' }
  })).status, 200);
  assert.equal((await proxy({
    method: 'DELETE', url: '/api/crm/metadata/relations/' + relationId, headers, body: {}
  })).status, 200);
  assert.equal((await proxy({
    method: 'GET', url: '/api/crm/metadata/relations/' + relationId + '/records?sourceRecordId=' + sourceId,
    headers: { cookie: sessionCookie }
  })).status, 200);
  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/metadata/relations/' + relationId + '/records', headers,
    body: { sourceRecordId: sourceId, targetRecordId: targetId }
  })).status, 200);
  assert.equal((await proxy({
    method: 'DELETE', url: '/api/crm/metadata/relations/' + relationId + '/records/' + sourceId + '/' + targetId,
    headers, body: {}
  })).status, 200);

  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/metadata/objects/leads/relations',
    headers: { cookie: sessionCookie }, body: {}
  })).status, 403);
  assert.equal((await proxy({
    method: 'GET', url: '/api/crm/metadata/relations/' + relationId + '/records?sourceRecordId=' + sourceId + '&sourceRecordId=' + targetId,
    headers: { cookie: sessionCookie }
  })).status, 400);
  assert.equal((await proxy({
    method: 'POST', url: '/api/crm/metadata/relations/' + relationId + '/records/' + sourceId + '/' + targetId,
    headers, body: {}
  })).status, 405);
  assert.equal(calls.length, 5);
  assert.equal(calls[0].url, 'http://127.0.0.1:8787/api/crm/metadata/objects/leads/relations');
  assert.equal(calls[3].options.headers['x-csrf-token'], csrfToken);
});
