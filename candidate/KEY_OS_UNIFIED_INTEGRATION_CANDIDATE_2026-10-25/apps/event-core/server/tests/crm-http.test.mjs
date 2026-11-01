import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler, createAuthenticatedCrmHttpHandler } from '../src/crm-http.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const otherId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const unassignedLeadId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

function harness(overrides = {}) {
  const calls = [];
  const leadRepository = {
    async listAssignedLeads(p, opts) { calls.push(['lead-list', p.userId, opts]); return [{ lead_id: leadId }]; },
    async getAssignedLead(p, id) { calls.push(['lead-get', p.userId, id]); return id === leadId ? { lead_id: id } : null; },
    async listAllLeadsForManager(p, opts) { calls.push(['manager-lead-list', p.userId, opts]); return [{ lead_id: leadId }, { lead_id: unassignedLeadId, responsible_user_id: null }]; },
    async getLeadForManager(p, id) { calls.push(['manager-lead-get', p.userId, id]); return id === unassignedLeadId ? { lead_id: id, responsible_user_id: null } : null; },
    ...overrides.leadRepository
  };
  const contactRepository = {
    async getContactForAssignedLead(p, id) { calls.push(['contact-get', p.userId, id]); return id === leadId ? { id, name: 'Client' } : null; },
    ...overrides.contactRepository
  };
  const taskRepository = {
    async listAssignedTasks(p, opts) { calls.push(['task-list', p.userId, opts]); return [{ id: taskId }]; },
    async getAssignedTask(p, id) { calls.push(['task-get', p.userId, id]); return id === taskId ? { id } : null; },
    async updateAssignedTaskStatus(p, id, status, options) { calls.push(['task-status', p.userId, id, status, options]); return id === taskId ? { id, status } : null; },
    ...overrides.taskRepository
  };
  return { calls, handler: createCrmHttpHandler({ resolvePrincipal: overrides.resolvePrincipal || (async () => principal), leadRepository, taskRepository, contactRepository, authorizeAction: overrides.authorizeAction, verifyMutationRequest: overrides.verifyMutationRequest || (async () => true) }) };
}

test('lead and task list/detail routes pass trusted principal to scoped repositories', async () => {
  const { handler, calls } = harness();
  for (const [url, expected] of [
    ['/api/crm/leads?limit=20', 'lead-list'], ['/api/crm/leads/' + leadId, 'lead-get'],
    ['/api/crm/tasks?limit=30', 'task-list'], ['/api/crm/tasks/' + taskId, 'task-get']
  ]) {
    const response = await handler({ method: 'GET', url });
    assert.equal(response.status, 200);
    assert.equal(calls.at(-1)[0], expected);
    assert.equal(calls.at(-1)[1], agentId);
  }
});

test('contact detail is delegated to the contact-scoped repository; listing/search remains disabled', async () => {
  const { handler, calls } = harness();
  const response = await handler({ method: 'GET', url: `/api/crm/contacts/${leadId}` });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.at(-1), ['contact-get', agentId, leadId]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/contacts' })).status, 404);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/contacts/not-a-uuid' })).status, 400);
});

test('status mutation fails closed when host CSRF/Origin guard is not configured or rejects the request', async () => {
  let writes = 0;
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: {
      async listAssignedTasks() { return []; }, async getAssignedTask() { return null; },
      async updateAssignedTaskStatus() { writes++; return { id: taskId, status: 'completed' }; }
    }
  };
  const noGuard = createCrmHttpHandler(base);
  const request = { method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: { status: 'completed' } };
  assert.equal((await noGuard(request)).status, 403);
  const noActionPolicy = createCrmHttpHandler({ ...base, verifyMutationRequest: async () => true });
  assert.equal((await noActionPolicy(request)).status, 403, 'CSRF success must not substitute for D-05 action permission');
  const deniedAction = createCrmHttpHandler({ ...base, authorizeAction: async () => false, verifyMutationRequest: async () => true });
  assert.equal((await deniedAction(request)).status, 403);
  let actionChecksAfterRejectedIntegrity = 0;
  const rejectingGuard = createCrmHttpHandler({
    ...base,
    authorizeAction: async () => { actionChecksAfterRejectedIntegrity++; return true; },
    verifyMutationRequest: async () => false
  });
  assert.equal((await rejectingGuard(request)).status, 403);
  assert.equal(actionChecksAfterRejectedIntegrity, 0, 'request-integrity rejection must happen before action authorization');
  const reopen = createCrmHttpHandler({ ...base, authorizeAction: async () => true, verifyMutationRequest: async () => true });
  assert.equal((await reopen({ ...request, body: { status: 'open' } })).status, 403, 'generic status PATCH must not reopen/restore tasks');
  assert.equal(writes, 0, 'unapproved or unprotected mutations must never reach the repository');
});

test('status update requires a named action permission and delegates scoped update', async () => {
  const { handler, calls } = harness({ authorizeAction: async (_principal, action, resource) => {
    assert.equal(action, 'task.status.complete');
    assert.deepEqual(resource, { resourceType: 'task', resourceId: taskId });
    return true;
  } });
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: { status: 'completed' }, requestId: 'req-http-1' })).status, 200);
  assert.deepEqual(calls.at(-1), ['task-status', agentId, taskId, 'completed', { requestId: 'req-http-1' }]);
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: { status: 'deleted' } })).status, 400);
  assert.equal(calls.length, 1);
});

test('unauthenticated and unapproved roles fail closed before repository access', async () => {
  let calls = 0;
  const deniedHandler = createCrmHttpHandler({
    resolvePrincipal: async () => { throw Object.assign(new Error('denied'), { status: 401 }); },
    leadRepository: { async listAssignedLeads() { calls++; } },
    taskRepository: { async listAssignedTasks() { calls++; } }
  });
  assert.equal((await deniedHandler({ method: 'GET', url: '/api/crm/leads' })).status, 401);
  const admin = harness({
    resolvePrincipal: async () => ({ userId: agentId, role: 'admin', active: true }),
    leadRepository: { async listAssignedLeads() { throw Object.assign(new Error('denied'), { status: 403 }); } }
  });
  assert.equal((await admin.handler({ method: 'GET', url: '/api/crm/leads' })).status, 403);
  assert.equal(calls, 0);
});

test('manager lead routes use manager-wide reads, including unassigned leads', async () => {
  const managerPrincipal = { userId: agentId, role: 'manager', active: true };
  const manager = harness({
    resolvePrincipal: async () => managerPrincipal,
    taskRepository: {
      async listAssignedTasks() { throw Object.assign(new Error('forbidden'), { status: 403 }); },
      async getAssignedTask() { throw Object.assign(new Error('forbidden'), { status: 403 }); }
    },
    contactRepository: {
      async getContactForAssignedLead() { throw Object.assign(new Error('forbidden'), { status: 403 }); }
    }
  });
  const list = await manager.handler({ method: 'GET', url: '/api/crm/leads?limit=20' });
  assert.equal(list.status, 200);
  assert.deepEqual(manager.calls.at(-1), ['manager-lead-list', agentId, { limit: 20, before: null }]);
  assert.ok(list.body.items.some((row) => row.lead_id === unassignedLeadId && row.responsible_user_id === null));

  const detail = await manager.handler({ method: 'GET', url: '/api/crm/leads/' + unassignedLeadId });
  assert.equal(detail.status, 200);
  assert.deepEqual(manager.calls.at(-1), ['manager-lead-get', agentId, unassignedLeadId]);

  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/tasks' })).status, 403);
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);
  assert.equal((await manager.handler({ method: 'POST', url: '/api/crm/leads' })).status, 405);
});

test('invalid query/resource IDs are rejected and database errors are masked', async () => {
  const broken = harness({ leadRepository: { async listAssignedLeads() { throw new Error('SQL password leaked'); } } });
  assert.equal((await broken.handler({ method: 'GET', url: '/api/crm/leads?limit=1000' })).status, 400);
  assert.equal((await broken.handler({ method: 'GET', url: '/api/crm/leads/not-a-uuid' })).status, 400);
  const response = await broken.handler({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(response.status, 503);
  assert.equal(JSON.stringify(response.body).includes('SQL password leaked'), false);
});

test('unknown routes and unsupported methods do not expose CRM data', async () => {
  const { handler } = harness();
  assert.equal((await handler({ method: 'GET', url: '/api/crm/contacts' })).status, 404);
  assert.equal((await handler({ method: 'DELETE', url: '/api/crm/leads' })).status, 405);
});

test('authenticated handler resolves identity from trusted session and authoritative user', async () => {
  const handler = createAuthenticatedCrmHttpHandler({
    resolveSession: async (request) => {
      assert.equal(request.headers?.['x-user-id'], 'forged');
      return { userId: agentId, sessionIdHash: 'a'.repeat(64) };
    },
    loadUser: async () => ({ id: agentId, role: 'agent', active: true }),
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true,
    leadRepository: { async listAssignedLeads(p) { assert.equal(p.userId, agentId); return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; }, async updateAssignedTaskStatus() { return null; } }
  });
  const response = await handler({ method: 'GET', url: '/api/crm/leads', headers: { 'x-user-id': 'forged', 'x-role': 'admin' } });
  assert.equal(response.status, 200);
});


test('list routes parse composite time/id cursors and reject legacy UUID-only cursors', async () => {
  const { handler, calls } = harness();
  const timestamp = '2026-10-20T10:00:00.000Z';
  const leadResponse = await handler({ method: 'GET', url: `/api/crm/leads?before=${encodeURIComponent(`${timestamp}|${leadId}`)}` });
  assert.equal(leadResponse.status, 200);
  assert.deepEqual(calls.at(-1)[2], { limit: 50, before: { receivedAt: timestamp, leadId } });
  const taskResponse = await handler({ method: 'GET', url: `/api/crm/tasks?before=${encodeURIComponent(`${timestamp}|${taskId}`)}` });
  assert.equal(taskResponse.status, 200);
  assert.deepEqual(calls.at(-1)[2], { limit: 50, before: { createdAt: timestamp, id: taskId } });
  assert.equal((await handler({ method: 'GET', url: `/api/crm/leads?before=${leadId}` })).status, 400);
});


test('authenticated handler distinguishes invalid sessions from auth dependency outages', async () => {
  const base = {
    leadRepository: { async listAssignedLeads() { throw new Error('must not query'); }, async getAssignedLead() { throw new Error('must not query'); } },
    taskRepository: { async listAssignedTasks() { throw new Error('must not query'); }, async getAssignedTask() { throw new Error('must not query'); } }
  };
  const unavailable = createAuthenticatedCrmHttpHandler({
    ...base,
    resolveSession: async () => ({ userId: agentId, sessionIdHash: 'a'.repeat(64) }),
    loadUser: async () => { throw new Error('database connection secret'); }
  });
  const unavailableResponse = await unavailable({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(unavailableResponse.status, 503);
  assert.deepEqual(unavailableResponse.body, { error: 'crm_temporarily_unavailable' });
  assert.equal(JSON.stringify(unavailableResponse.body).includes('secret'), false);

  const invalid = createAuthenticatedCrmHttpHandler({
    ...base,
    resolveSession: async () => { throw Object.assign(new Error('invalid session'), { status: 401 }); },
    loadUser: async () => ({ id: agentId, role: 'agent', active: true })
  });
  const invalidResponse = await invalid({ method: 'GET', url: '/api/crm/leads' });
  assert.equal(invalidResponse.status, 401);
  assert.deepEqual(invalidResponse.body, { error: 'unauthorized' });
});


test('request-integrity dependency outage returns 503 and never reaches action policy or repository', async () => {
  let actionChecks = 0;
  let writes = 0;
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: {
      async listAssignedTasks() { return []; },
      async getAssignedTask() { return null; },
      async updateAssignedTaskStatus() { writes++; return { id: taskId, status: 'completed' }; }
    },
    verifyMutationRequest: async () => { throw Object.assign(new Error('csrf store offline'), { status: 503 }); },
    authorizeAction: async () => { actionChecks++; return true; }
  });
  const response = await handler({
    method: 'PATCH',
    url: `/api/crm/tasks/${taskId}/status`,
    headers: { origin: 'https://crm.example.test', 'content-type': 'application/json' },
    body: { status: 'completed' }
  });
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: 'crm_temporarily_unavailable' });
  assert.equal(actionChecks, 0);
  assert.equal(writes, 0);
});
