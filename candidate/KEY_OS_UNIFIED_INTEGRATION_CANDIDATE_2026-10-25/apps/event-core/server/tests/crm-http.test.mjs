import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler, createAuthenticatedCrmHttpHandler } from '../src/crm-http.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const otherId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const unassignedLeadId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'f8b0d1e2-1234-4234-9234-123456789abc';
const principal = { userId: agentId, role: 'agent', active: true };

function harness(overrides = {}) {
  const calls = [];
  const crmCalls = [];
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
  const crmRepository = {
    async recordInteractionAndCreateTask(command) { crmCalls.push(command); return { duplicate: false, interactionId: 'interaction-1', taskId: 'task-1' }; },
    ...overrides.crmRepository
  };
  const authorizeAction = overrides.authorizeAction || (async (p, action) =>
    (action === 'lead.read.assigned' && p.role === 'agent') ||
    (action === 'lead.read.agency' && p.role === 'manager') ||
    (action === 'contact.read.via_assigned_lead' && p.role === 'agent') ||
    (action === 'task.read.visible' && p.role === 'agent'));
  return { calls, crmCalls, handler: createCrmHttpHandler({ resolvePrincipal: overrides.resolvePrincipal || (async () => principal), leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime: overrides.assignmentRuntime, authorizeAction, verifyMutationRequest: overrides.verifyMutationRequest || (async () => true), workflowEngineRepository: overrides.workflowEngineRepository, attachmentRepository: overrides.attachmentRepository }) };
}

test('widget analytics endpoint validates range and delegates aggregated dashboard',async()=>{
 const manager={userId:otherId,role:'manager',active:true},calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  widgetAggregationRepository:{async getDashboard(principal,range){calls.push([principal,range]);return {metrics:[{key:'leads_received',value:42}],comparison:range.compare==='previous'?{period:{from:'2025-12-02',to:'2025-12-31'}}:null};}}
 });
 const response=await handler({method:'GET',url:'/api/crm/analytics/widgets?from=2026-01-01&to=2026-01-31&compare=previous'});
 assert.equal(response.status,200);
 assert.deepEqual(response.body.dashboard.metrics,[{key:'leads_received',value:42}]);
 assert.deepEqual(calls,[[manager,{from:'2026-01-01',to:'2026-01-31',compare:'previous'}]]);
 assert.equal((await handler({method:'GET',url:'/api/crm/analytics/widgets?from=2026-01-01'})).status,400);
 assert.equal((await handler({method:'GET',url:'/api/crm/analytics/widgets?from=2026-01-01&to=2026-01-31&extra=1'})).status,400);
 assert.equal((await handler({method:'GET',url:'/api/crm/analytics/widgets?from=2026-01-01&to=2026-01-31&compare=arbitrary'})).status,400);
 assert.equal((await handler({method:'POST',url:'/api/crm/analytics/widgets?from=2026-01-01&to=2026-01-31'})).status,405);
});


test('attachment upload, completion, review and delete require their explicit named action in addition to CSRF', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const calls = [];
  const attachmentRepository = {
    async listReviewQueue(principal, options) { calls.push(['queue', principal.role, options]); return [{ id: taskId, review_status: 'pending' }]; },
    async createUploadIntent(principal, body) { calls.push(['upload', principal.role, body]); return { attachment: { id: taskId }, upload: { url: 'signed' } }; },
    async completeUpload(principal, id) { calls.push(['complete', principal.role, id]); return { id, state: 'available' }; },
    async review(principal, id, body) { calls.push(['review', principal.role, id, body]); return { id, review_status: body.decision }; },
    async delete(principal, id) { calls.push(['delete', principal.role, id]); return { id, state: 'deleted' }; }
  };
  const base = {
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    attachmentRepository,
    verifyMutationRequest: async () => true
  };
  const denied = createCrmHttpHandler(base);
  const uploadBody = { parentType: 'deal', parentId: leadId, filename: 'contract.pdf', mediaType: 'application/pdf', byteSize: 1234, idempotencyKey: 'upload-123456' };
  assert.equal((await denied({ method: 'POST', url: '/api/crm/attachments/upload-intents', body: uploadBody })).status, 403);
  assert.equal((await denied({ method: 'POST', url: '/api/crm/attachments/' + taskId + '/complete', body: {} })).status, 403);
  assert.equal((await denied({ method: 'POST', url: '/api/crm/attachments/' + taskId + '/review', body: { decision: 'approved', note: 'Checked' } })).status, 403);
  assert.equal((await denied({ method: 'DELETE', url: '/api/crm/attachments/' + taskId })).status, 403);
  assert.equal(calls.length, 0, 'unapproved attachment mutations must not reach the repository');

  const seen = [];
  const allowed = createCrmHttpHandler({
    ...base,
    authorizeAction: async (_principal, action, resource) => {
      seen.push([action, resource]);
      return true;
    }
  });
  assert.equal((await allowed({ method: 'POST', url: '/api/crm/attachments/upload-intents', body: uploadBody })).status, 201);
  assert.equal((await allowed({ method: 'POST', url: '/api/crm/attachments/' + taskId + '/complete', body: {} })).status, 200);
  assert.equal((await allowed({ method: 'POST', url: '/api/crm/attachments/' + taskId + '/review', body: { decision: 'approved', note: 'Checked' } })).status, 200);
  assert.equal((await allowed({ method: 'DELETE', url: '/api/crm/attachments/' + taskId })).status, 200);
  assert.deepEqual(seen, [
    ['attachment.upload', { resourceType: 'deal', resourceId: leadId }],
    ['attachment.upload.complete', { resourceType: 'attachment', resourceId: taskId }],
    ['attachment.review', { resourceType: 'attachment', resourceId: taskId }],
    ['attachment.delete', { resourceType: 'attachment', resourceId: taskId }]
  ]);
  assert.deepEqual(calls.map(call => call[0]), ['upload', 'complete', 'review', 'delete']);
});

test('authenticated current-user endpoint returns only the trusted principal id and role', async () => {
  const agent = harness();
  const response = await agent.handler({ method: 'GET', url: '/api/crm/me' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { user: { id: agentId, role: 'agent' } });

  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const manager = harness({ resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }) });
  const managerResponse = await manager.handler({ method: 'GET', url: '/api/crm/me' });
  assert.deepEqual(managerResponse.body, { user: { id: managerId, role: 'manager' } });
  assert.equal((await agent.handler({ method: 'POST', url: '/api/crm/me' })).status, 405);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/me?role=manager' })).status, 400);
});

test('lead list and detail require the exact named read capability and fail closed without policy', async () => {
  let repositoryCalls = 0;
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: {
      async listAssignedLeads() { repositoryCalls++; return []; },
      async getAssignedLead() { repositoryCalls++; return { lead_id: leadId }; }
    },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } }
  };
  const noPolicy = createCrmHttpHandler(base);
  assert.equal((await noPolicy({ method: 'GET', url: '/api/crm/leads' })).status, 403);
  assert.equal((await noPolicy({ method: 'GET', url: '/api/crm/leads/' + leadId })).status, 403);
  assert.equal(repositoryCalls, 0);

  const seen = [];
  const allowed = createCrmHttpHandler({
    ...base,
    authorizeAction: async (_principal, action) => { seen.push(action); return action === 'lead.read.assigned'; }
  });
  assert.equal((await allowed({ method: 'GET', url: '/api/crm/leads' })).status, 200);
  assert.equal((await allowed({ method: 'GET', url: '/api/crm/leads/' + leadId })).status, 200);
  assert.deepEqual(seen, ['lead.read.assigned', 'lead.read.assigned']);

  const wrongGrant = createCrmHttpHandler({
    ...base,
    authorizeAction: async (_principal, action) => action === 'lead.read.agency'
  });
  assert.equal((await wrongGrant({ method: 'GET', url: '/api/crm/leads' })).status, 403);
  assert.equal(repositoryCalls, 2, 'wrong read capability must not reach scoped repositories');
});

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

test('contact detail requires its approved named action and lead scope before repository access', async () => {
  let repositoryCalls = 0;
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    contactRepository: { async getContactForAssignedLead() { repositoryCalls++; return { id: leadId }; } }
  };
  const denied = createCrmHttpHandler(base);
  assert.equal((await denied({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);
  assert.equal(repositoryCalls, 0);
  const seen = [];
  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_p, action, resource) => {
    seen.push([action, resource]);
    return action === 'contact.read.via_assigned_lead';
  } });
  assert.equal((await allowed({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 200);
  assert.deepEqual(seen, [['contact.read.via_assigned_lead', { resourceType: 'lead', resourceId: leadId }]]);
  const manager = createCrmHttpHandler({ ...base, resolvePrincipal: async () => ({ ...principal, role: 'manager' }), authorizeAction: async () => true });
  assert.equal((await manager({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);
});

test('task list and detail require task.read.visible before scoped repository access', async () => {
  let repositoryCalls = 0;
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: {
      async listAssignedTasks() { repositoryCalls++; return []; },
      async getAssignedTask() { repositoryCalls++; return { id: taskId }; }
    }
  };
  const denied = createCrmHttpHandler(base);
  assert.equal((await denied({ method: 'GET', url: '/api/crm/tasks' })).status, 403);
  assert.equal((await denied({ method: 'GET', url: '/api/crm/tasks/' + taskId })).status, 403);
  assert.equal(repositoryCalls, 0);
  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_p, action) => action === 'task.read.visible' });
  assert.equal((await allowed({ method: 'GET', url: '/api/crm/tasks' })).status, 200);
  assert.equal((await allowed({ method: 'GET', url: '/api/crm/tasks/' + taskId })).status, 200);
  assert.equal(repositoryCalls, 2);
  const manager = createCrmHttpHandler({ ...base, resolvePrincipal: async () => ({ ...principal, role: 'manager' }), authorizeAction: async () => true });
  assert.equal((await manager({ method: 'GET', url: '/api/crm/tasks' })).status, 403);
  assert.equal(repositoryCalls, 2);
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

test('manager assignment routes delegate preview and atomic assignment to the assignment runtime', async () => {
  const manager = { userId: agentId, role: 'manager', active: true };
  const calls = [];
  const assignmentRuntime = {
    async previewLeadReassignment(request, id) {
      calls.push(['preview', request.requestId, id]);
      return { leadId: id, currentAssigneeId: null, leadVersion: 1, tasks: [] };
    },
    async assignLead(request, command) {
      calls.push(['assign', request.requestId, command]);
      return { duplicate: false, noOp: false, leadId: command.leadId, assigneeId: otherId, leadVersion: 2, changedTaskIds: [] };
    }
  };
  const { handler } = harness({
    resolvePrincipal: async () => manager,
    assignmentRuntime
  });
  const preview = await handler({
    method: 'GET', url: `/api/crm/leads/${leadId}/assignment`, requestId: 'preview-1'
  });
  assert.equal(preview.status, 200);
  assert.equal(preview.body.item.leadVersion, 1);
  assert.deepEqual(calls[0], ['preview', 'preview-1', leadId]);

  const response = await handler({
    method: 'POST',
    url: `/api/crm/leads/${leadId}/assignment`,
    requestId: 'assignment-http-1',
    body: {
      targetAgentId: otherId,
      expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1,
      requestId: 'assignment-command-1'
    }
  });
  assert.equal(response.status, 201);
  assert.equal(calls[1][0], 'assign');
  assert.equal(calls[1][1], 'assignment-http-1');
  assert.deepEqual(calls[1][2], {
    leadId,
    targetAgentId: otherId,
    expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1,
    requestId: 'assignment-command-1',
    reason: undefined,
    taskHandoffs: []
  });
});

test('manager assignment maps repository validation and stale-state errors to distinct HTTP statuses', async () => {
  const validBody = {
    targetAgentId: otherId,
    expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1,
    requestId: 'assignment-command-3'
  };
  const invalid = harness({
    assignmentRuntime: {
      async assignLead() { throw Object.assign(new Error('invalid_reason'), { code: 'KEY_ASSIGNMENT_VALIDATION_ERROR', status: 400 }); }
    }
  });
  assert.equal((await invalid.handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/assignment`, body: validBody
  })).status, 400);

  const stale = harness({
    assignmentRuntime: {
      async assignLead() { throw Object.assign(new Error('stale_lead'), { code: 'KEY_ASSIGNMENT_STALE_LEAD', status: 409 }); }
    }
  });
  assert.equal((await stale.handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/assignment`, body: validBody
  })).status, 409);
});

test('manager assignment mutation fails closed on CSRF rejection and unknown identity fields', async () => {
  let writes = 0;
  const assignmentRuntime = {
    async assignLead() { writes++; return { duplicate: false }; },
    async previewLeadReassignment() { return {}; }
  };
  const request = {
    method: 'POST',
    url: `/api/crm/leads/${leadId}/assignment`,
    body: {
      targetAgentId: otherId,
      expectedCurrentAssigneeId: null,
      expectedLeadVersion: 1,
      requestId: 'assignment-command-2'
    }
  };
  const denied = harness({ assignmentRuntime, verifyMutationRequest: async () => false });
  assert.equal((await denied.handler(request)).status, 403);
  assert.equal(writes, 0);

  const unknown = harness({ assignmentRuntime });
  assert.equal((await unknown.handler({
    ...request, body: { ...request.body, actorId: agentId }
  })).status, 400);
  assert.equal((await unknown.handler({
    ...request, body: { ...request.body, leadId }
  })).status, 400);
  assert.equal(writes, 0);
});

test('interaction route scopes the lead and derives contact and actor from trusted server state', async () => {
  const { handler, calls, crmCalls } = harness({
    leadRepository: {
      async getAssignedLead(p, id) {
        calls.push(['lead-get-for-interaction', p.userId, id]);
        return { lead_id: id, contact_id: contactId };
      }
    },
    authorizeAction: async (p, action, resource) => {
      assert.equal(p.userId, agentId);
      assert.equal(action, 'interaction.record_and_followup');
      assert.deepEqual(resource, { resourceType: 'lead', resourceId: leadId });
      return true;
    }
  });
  const response = await handler({
    method: 'POST',
    url: `/api/crm/leads/${leadId}/interactions`,
    requestId: 'transport-request-1',
    body: {
      idempotencyKey: 'interaction-command-1',
      channel: 'phone',
      direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z',
      outcome: 'connected',
      notes: 'Discussed requirements',
      nextTask: { title: 'Send shortlist', dueAt: '2026-12-10T12:00:00.000Z', priority: 'normal' }
    }
  });
  assert.equal(response.status, 201);
  assert.deepEqual(calls.at(-1), ['lead-get-for-interaction', agentId, leadId]);
  assert.equal(crmCalls.length, 1);
  assert.equal(crmCalls[0].actorId, agentId);
  assert.equal(crmCalls[0].contactId, contactId);
  assert.equal(crmCalls[0].leadId, leadId);
  assert.equal(crmCalls[0].idempotencyKey, 'interaction-command-1');
  assert.equal(crmCalls[0].nextTask.assignedTo, agentId);
});

test('interaction route returns 200 for a repository-confirmed idempotent replay', async () => {
  const { handler } = harness({
    leadRepository: {
      async getAssignedLead() { return { lead_id: leadId, contact_id: contactId }; }
    },
    crmRepository: {
      async recordInteractionAndCreateTask() {
        return { duplicate: true, interactionId: 'interaction-existing', taskId: 'task-existing' };
      }
    },
    authorizeAction: async () => true
  });
  const response = await handler({
    method: 'POST',
    url: `/api/crm/leads/${leadId}/interactions`,
    body: {
      idempotencyKey: 'same-command-retry',
      channel: 'phone',
      direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z',
      nextTask: { title: 'Send shortlist', dueAt: '2026-12-10T12:00:00.000Z' }
    }
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.item.duplicate, true);
});

test('interaction route fails closed before scoped reads and writes when CSRF or action permission is denied', async () => {
  let actionChecks = 0;
  const deniedIntegrity = harness({
    verifyMutationRequest: async () => false,
    authorizeAction: async () => { actionChecks++; return true; },
    leadRepository: { async getAssignedLead() { throw new Error('must_not_read'); } },
    crmRepository: { async recordInteractionAndCreateTask() { throw new Error('must_not_write'); } }
  });
  const request = {
    method: 'POST',
    url: `/api/crm/leads/${leadId}/interactions`,
    body: {
      idempotencyKey: 'interaction-command-2', channel: 'phone', direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z',
      nextTask: { title: 'Send shortlist', dueAt: '2026-12-10T12:00:00.000Z' }
    }
  };
  assert.equal((await deniedIntegrity.handler(request)).status, 403);
  assert.equal(actionChecks, 0);

  const deniedAction = harness({
    authorizeAction: async () => false,
    leadRepository: { async getAssignedLead() { throw new Error('must_not_read'); } },
    crmRepository: { async recordInteractionAndCreateTask() { throw new Error('must_not_write'); } }
  });
  assert.equal((await deniedAction.handler(request)).status, 403);
});

test('interaction route rejects unknown fields and hides unassigned lead existence', async () => {
  const unknown = harness({ authorizeAction: async () => true });
  const invalid = await unknown.handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/interactions`,
    body: {
      idempotencyKey: 'interaction-command-3', actorId: otherId,
      channel: 'phone', direction: 'outbound', occurredAt: '2026-12-09T12:00:00.000Z',
      nextTask: { title: 'Follow up', dueAt: '2026-12-10T12:00:00.000Z' }
    }
  });
  assert.equal(invalid.status, 400);
  assert.equal(unknown.crmCalls.length, 0);

  const hidden = harness({
    authorizeAction: async () => true,
    leadRepository: { async getAssignedLead() { return null; } }
  });
  const missing = await hidden.handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/interactions`,
    body: {
      idempotencyKey: 'interaction-command-4', channel: 'phone', direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z',
      nextTask: { title: 'Follow up', dueAt: '2026-12-10T12:00:00.000Z' }
    }
  });
  assert.equal(missing.status, 404);
  assert.equal(hidden.crmCalls.length, 0);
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
  assert.equal((await manager.handler({ method: 'POST', url: '/api/crm/leads' })).status, 404);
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


test('manager can create a lead with a new contact only after CSRF and named permission checks', async () => {
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const received = [];
  let integrityChecks = 0;
  let permissionChecks = 0;
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; }, async listAllLeadsForManager() { return []; }, async getLeadForManager() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead(command) { received.push(command); return { duplicate: false, leadId, contactId }; } },
    employeeDirectoryRepository: { async listAssignableAgents() { return [{ id: otherId, display_name: 'Agent' }]; } },
    verifyMutationRequest: async () => { integrityChecks++; return true; },
    authorizeAction: async (_principal, action) => { permissionChecks++; return action === 'lead.create' || action === 'lead.assign'; }
  });
  const response = await handler({
    method: 'POST', url: '/api/crm/leads',
    body: { requestId: 'manual-req-1', contact: { name: 'Client', phone: '+7 900 000-00-00', email: 'client@example.test' }, source: 'Avito', interest: 'Квартира' }
  });
  assert.equal(response.status, 201);
  assert.deepEqual(received[0], {
    principal: { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }, requestId: 'manual-req-1',
    contact: { name: 'Client', phone: '+7 900 000-00-00', email: 'client@example.test' },
    source: 'Avito', channel: undefined, property: undefined, interestType: undefined, interest: 'Квартира', status: undefined
  });
  assert.equal(integrityChecks, 1);
  assert.equal(permissionChecks, 1);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/agents' })).status, 200);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/agents?role=manager' })).status, 400);
});

test('lead creation rejects browser-supplied actor identity and agents cannot create leads or enumerate staff', async () => {
  let writes = 0;
  const agentHandler = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead() { writes++; return {}; } },
    employeeDirectoryRepository: { async listAssignableAgents() { return []; } },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  const payload = { requestId: 'manual-req-2', contact: { name: 'Client', phone: '12345' } };
  assert.equal((await agentHandler({ method: 'POST', url: '/api/crm/leads', body: payload })).status, 403);
  assert.equal((await agentHandler({ method: 'GET', url: '/api/crm/agents' })).status, 403);

  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const managerHandler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead() { writes++; return {}; } },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  assert.equal((await managerHandler({
    method: 'POST', url: '/api/crm/leads',
    body: { ...payload, actorId: agentId }
  })).status, 400, 'actor identity is not an accepted request field');
  assert.equal(writes, 0);
});

test('manual lead identity collisions are surfaced as a conflict, not silently merged', async () => {
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead() { throw Object.assign(new Error('contact_identity_conflict'), { code: 'KEY_CONTACT_IDENTITY_CONFLICT', status: 409 }); } },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  const response = await handler({ method: 'POST', url: '/api/crm/leads', body: { requestId: 'manual-req-3', contact: { name: 'Client', phone: '123' } } });
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'contact_identity_conflict' });
});


test('object relation metadata endpoints are manager-only and mutation-protected', async () => {
  const manager = { userId: agentId, role: 'manager', active: true };
  const calls = [];
  const objectRelationMetadataRepository = {
    async list(principal, objectKey) { calls.push(['list',principal.role,objectKey]); return [{ key:'project' }]; },
    async create(principal, sourceObjectKey, body) { calls.push(['create',principal.role,sourceObjectKey,body]); return { id:'relation-1',key:body.key }; },
    async deactivate(principal, relationId) { calls.push(['deactivate',principal.role,relationId]); return true; }
  };
  const base = {
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    objectRelationMetadataRepository
  };
  const handler = createCrmHttpHandler({ ...base, verifyMutationRequest: async () => true });
  const list = await handler({ method:'GET',url:'/api/crm/metadata/relations?objectKey=properties' });
  assert.equal(list.status,200);
  assert.deepEqual(calls[0],['list','manager','properties']);
  const create = await handler({ method:'POST',url:'/api/crm/metadata/objects/properties/relations',
    body:{key:'project',label:'Проект',targetObjectKey:'projects',type:'many_to_one'} });
  assert.equal(create.status,201);
  assert.deepEqual(calls[1],['create','manager','properties',
    {key:'project',label:'Проект',targetObjectKey:'projects',type:'many_to_one'}]);
  const remove = await handler({ method:'DELETE',url:'/api/crm/metadata/relations/11111111-1111-4111-8111-111111111111' });
  assert.equal(remove.status,200);
  assert.deepEqual(calls[2],['deactivate','manager','11111111-1111-4111-8111-111111111111']);

  const agentHandler = createCrmHttpHandler({ ...base, resolvePrincipal: async()=>principal, verifyMutationRequest: async()=>true });
  assert.equal((await agentHandler({method:'GET',url:'/api/crm/metadata/relations'})).status,403);
  assert.equal((await agentHandler({method:'POST',url:'/api/crm/metadata/objects/properties/relations',body:{}})).status,403);
  const unprotected = createCrmHttpHandler(base);
  assert.equal((await unprotected({method:'POST',url:'/api/crm/metadata/objects/properties/relations',body:{}})).status,403);
});


test('record workspace exposes scoped related-record sections',async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordRelationRepository:{async listForRecord(p,objectKey,recordId,options){calls.push([p.userId,objectKey,recordId,options]);return [{key:'main_contact',relatedObject:'contacts',items:[{id:contactId,name:'Client'}]}];}}
 });
 const response=await handler({method:'GET',url:`/api/crm/records/leads/${leadId}/relations`});
 assert.equal(response.status,200);
 assert.equal(response.body.items[0].relatedObject,'contacts');
 assert.deepEqual(calls,[[agentId,'leads',leadId,{limit:100}]]);
 const limited=await handler({method:'GET',url:`/api/crm/records/leads/${leadId}/relations?limit=5`});
 assert.equal(limited.status,200);
 assert.deepEqual(calls[1],[agentId,'leads',leadId,{limit:5}]);
 assert.equal((await handler({method:'GET',url:`/api/crm/records/leads/${leadId}/relations?limit=500`})).status,400);
 assert.equal((await handler({method:'POST',url:`/api/crm/records/leads/${leadId}/relations`})).status,405);
 assert.equal((await handler({method:'GET',url:`/api/crm/records/leads/${leadId}/relations?extra=1`})).status,400);
});

test('deal detail endpoint delegates to the scoped read-only deal repository',async()=>{
 const calls=[];
 const dealId='11111111-1111-4111-8111-111111111111';
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  dealScopeRepository:{async getDealById(p,id){calls.push([p.userId,id]);return {id,booking_agent_id:p.userId};}}
 });
 const response=await handler({method:'GET',url:`/api/crm/deals/${dealId}`});
 assert.equal(response.status,200);
 assert.deepEqual(response.body.item,{id:dealId,booking_agent_id:agentId});
 assert.deepEqual(calls,[[agentId,dealId]]);
 assert.equal((await handler({method:'POST',url:`/api/crm/deals/${dealId}`})).status,405);
 assert.equal((await handler({method:'GET',url:`/api/crm/deals/${dealId}?unexpected=1`})).status,400);
 assert.equal((await handler({method:'GET',url:'/api/crm/deals/not-a-uuid'})).status,400);
});
test('deal lifecycle endpoint validates and forwards bounded query plans',async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  dealLifecycleRepository:{async list(p,id,options){calls.push([p.userId,id,options]);return [{id:'event-1'}];}}
 });
 const dealId='11111111-1111-4111-8111-111111111111';
 const response=await handler({method:'GET',url:`/api/crm/deals/${dealId}/lifecycle?sinceDays=90&limit=120`});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[[agentId,dealId,{sinceDays:90,limit:120}]]);
 assert.equal((await handler({method:'GET',url:`/api/crm/deals/${dealId}/lifecycle?sinceDays=0`})).status,400);
 assert.equal((await handler({method:'GET',url:`/api/crm/deals/${dealId}/lifecycle?unknown=1`})).status,400);
});

test('contract_signed lifecycle request requires signed date and allows optional evidence',async()=>{
 const manager={...principal,role:'manager'},calls=[];
 const dealId='11111111-1111-4111-8111-111111111111';
 const evidenceAttachmentId='22222222-2222-4222-8222-222222222222';
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  dealLifecycleRepository:{async transition(p,id,input){calls.push([p.role,id,input]);return {duplicate:false,event:{id:'event-1',to_status:input.toStatus}};}}
 });
 const base={idempotencyKey:'signed-contract-confirmation-1',toStatus:'contract_signed'};
 assert.equal((await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:base})).status,400,'signed date remains required');
 assert.equal((await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:{...base,evidenceAttachmentId:'not-a-uuid',signedAt:'2026-12-11T12:00:00.000Z'}})).status,400);
 assert.equal((await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:{...base,evidenceAttachmentId,signedAt:'not-a-date'}})).status,400);
 assert.equal((await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:{idempotencyKey:'stage-change-1',toStatus:'documents_preparation',evidenceAttachmentId,signedAt:'2026-12-11T12:00:00.000Z'}})).status,400);
 const signedAt='2026-12-11T12:00:00.000Z';
 const accepted=await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:{...base,signedAt}});
 assert.equal(accepted.status,201);
 assert.deepEqual(calls,[[ 'manager',dealId,{...base,signedAt,note:undefined,evidenceAttachmentId:undefined} ]].map(([role,id,input])=>[role,id,{idempotencyKey:input.idempotencyKey,toStatus:input.toStatus,note:input.note,evidenceAttachmentId:input.evidenceAttachmentId,signedAt:input.signedAt}]));
 const withEvidence=await handler({method:'POST',url:`/api/crm/deals/${dealId}/lifecycle`,body:{...base,idempotencyKey:'signed-contract-with-evidence',evidenceAttachmentId,signedAt}});
 assert.equal(withEvidence.status,201);
 assert.equal(calls[1][2].evidenceAttachmentId,evidenceAttachmentId);
});

test('record relation endpoints validate mutations and delegate scoped access', async()=>{
 const calls=[];
 const recordRelationRepository={
  async list(principal,relationId,recordId,direction){calls.push(['list',principal.role,relationId,recordId,direction]);return [{id:'rr1'}];},
  async add(principal,relationId,sourceRecordId,targetRecordId){calls.push(['add',principal.role,relationId,sourceRecordId,targetRecordId]);return {id:'rr2'};},
  async remove(principal,relationId,sourceRecordId,targetRecordId){calls.push(['remove',principal.role,relationId,sourceRecordId,targetRecordId]);return true;}
 };
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordRelationRepository,
  verifyMutationRequest:async()=>true
 });
 const relationId='11111111-1111-4111-8111-111111111111';
 const sourceId='22222222-2222-4222-8222-222222222222';
 const targetId='33333333-3333-4333-8333-333333333333';
 assert.equal((await handler({method:'GET',url:`/api/crm/metadata/relations/${relationId}/records?sourceRecordId=${sourceId}`})).status,200);
 assert.equal((await handler({method:'GET',url:`/api/crm/metadata/relations/${relationId}/records?targetRecordId=${targetId}`})).status,200);
 assert.equal((await handler({method:'POST',url:`/api/crm/metadata/relations/${relationId}/records`,body:{sourceRecordId:sourceId,targetRecordId:targetId}})).status,201);
 assert.equal((await handler({method:'DELETE',url:`/api/crm/metadata/relations/${relationId}/records/${sourceId}/${targetId}`})).status,200);
 assert.deepEqual(calls.map(x=>x[0]),['list','list','add','remove']);
 assert.equal(calls[0][4],'forward');
 assert.equal(calls[1][4],'reverse');
 const noMutationGuard=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordRelationRepository
 });
 assert.equal((await noMutationGuard({method:'POST',url:`/api/crm/metadata/relations/${relationId}/records`,body:{sourceRecordId:sourceId,targetRecordId:targetId}})).status,403);
 assert.equal((await handler({method:'POST',url:`/api/crm/metadata/relations/${relationId}/records`,body:{sourceRecordId:sourceId,targetRecordId:targetId,actorId:'spoof'}})).status,400);
});


test('record workspace forwards selected related columns to the scoped repository', async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  crmRecordScopeRepository:{async list(p,objectKey,options){calls.push([objectKey,options.relatedColumns]);return {items:[{id:'task-1',related_fields:{'relation:main_contact.name':'Client'}}],total:1,groups:[]};}}
 });
 const response=await handler({method:'GET',url:'/api/crm/records/tasks?relatedColumns=%5B%22relation%3Amain_contact.name%22%5D'});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[['tasks',['relation:main_contact.name']]]);
 assert.equal(response.body.items[0].related_fields['relation:main_contact.name'],'Client');
});


test('record workspace restores relation display columns from a saved view', async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  crmSavedViewRepository:{async get(){return {objectKey:'tasks',definition:{
   filters:[],sorts:[{field:'title',direction:'asc'}],columns:['title','relation:main_contact.name'],groupBy:'none'
  }};}},
  crmRecordScopeRepository:{async list(p,objectKey,options){calls.push([objectKey,options.relatedColumns]);return {items:[],total:0,groups:[]};}}
 });
 const response=await handler({method:'GET',url:'/api/crm/records/tasks?viewId=b8b0d1e2-1234-4234-9234-123456789abc'});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[['tasks',['relation:main_contact.name']]]);
});


test('record workspace exposes the available native, custom and relation columns', async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  crmRecordScopeRepository:{async listAvailableColumns(p,objectKey){calls.push([p.userId,p.role,objectKey]);return {
   objectKey,columns:[
    {key:'title',label:'Название задачи',kind:'native'},
    {key:'custom:budget',label:'Бюджет',kind:'custom'},
    {key:'relation:main_contact.name',label:'Основной контакт · Имя контакта',kind:'relation'}
   ]
  };}}
 });
 const response=await handler({method:'GET',url:'/api/crm/records/tasks/columns'});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[[agentId,'agent','tasks']]);
 assert.equal(response.body.columns.length,3);
 assert.equal(response.body.columns[2].key,'relation:main_contact.name');
 assert.equal((await handler({method:'GET',url:'/api/crm/records/tasks/columns?extra=1'})).status,400);
 assert.equal((await handler({method:'POST',url:'/api/crm/records/tasks/columns'})).status,405);
});


test('record workspace compiles saved related-field filters through recursive filter groups', async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  crmSavedViewRepository:{async get(){return {objectKey:'tasks',definition:{
   filters:[{field:'relation:main_contact.name',op:'contains',value:'Иван'}],
   filterLogic:'or',sorts:[{field:'title',direction:'asc'}],
   columns:['title','relation:main_contact.name'],groupBy:'none'
  }};}},
  crmRecordScopeRepository:{async list(p,objectKey,options){calls.push({objectKey,...options});return {items:[],total:0,groups:[]};}}
 });
 const response=await handler({method:'GET',url:'/api/crm/records/tasks?viewId=b8b0d1e2-1234-4234-9234-123456789abc'});
 assert.equal(response.status,200);
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0].filters,[]);
 assert.deepEqual(calls[0].filterGroups,{
  operator:'or',filters:[{field:'relation:main_contact.name',op:'contains',value:'Иван'}],groups:[]
 });
});

test('record page layout endpoint reads for agents and writes only for protected managers',async()=>{
 const manager={userId:otherId,role:'manager',active:true};
 const layout={sections:[{key:'overview',label:'Обзор',widgets:[{key:'summary',roles:['manager','agent']}]}]};
 const calls=[];
 const makeHandler=(actor)=>createCrmHttpHandler({
  resolvePrincipal:async()=>actor,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordPageLayoutRepository:{
   async get(p,key){calls.push(['get',p.role,key]);return {objectKey:key,layout,version:2};},
   async upsert(p,key,value){calls.push(['upsert',p.role,key,value]);return {objectKey:key,layout:value,version:3};}
  },
  verifyMutationRequest:async()=>true
 });
 const agentHandler=makeHandler(principal);
 const read=await agentHandler({method:'GET',url:'/api/crm/metadata/objects/contacts/page-layout'});
 assert.equal(read.status,200);
 assert.equal(read.body.item.version,2);
 assert.equal((await agentHandler({method:'PUT',url:'/api/crm/metadata/objects/contacts/page-layout',body:{layout}})).status,403);
 const managerHandler=makeHandler(manager);
 const write=await managerHandler({method:'PUT',url:'/api/crm/metadata/objects/contacts/page-layout',body:{layout}});
 assert.equal(write.status,200);
 assert.equal(write.body.item.version,3);
 assert.deepEqual(calls.map(call=>call.slice(0,3)),[['get','agent','contacts'],['upsert','manager','contacts']]);
 const unprotected=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordPageLayoutRepository:{async upsert(){throw new Error('must_not_write');}}
 });
 assert.equal((await unprotected({method:'PUT',url:'/api/crm/metadata/objects/contacts/page-layout',body:{layout}})).status,403);
});


test('record page widget catalog endpoint is authenticated and object-scoped',async()=>{
 const calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>principal,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordPageLayoutRepository:{listWidgets(p,key){calls.push([p.role,key]);return [{key:'summary',label:'Основная информация',roles:['manager','agent']}];}}
 });
 const response=await handler({method:'GET',url:'/api/crm/metadata/page-widgets?objectKey=contacts'});
 assert.equal(response.status,200);
 assert.equal(response.body.items[0].key,'summary');
 assert.deepEqual(calls,[['agent','contacts']]);
 assert.equal((await handler({method:'GET',url:'/api/crm/metadata/page-widgets'})).status,400);
 assert.equal((await handler({method:'POST',url:'/api/crm/metadata/page-widgets?objectKey=contacts'})).status,405);
});


test('widget instance config endpoint is readable by agents and writable only by protected manager requests',async()=>{
 const calls=[];
 const make=(user)=>createCrmHttpHandler({
  resolvePrincipal:async()=>user,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  recordPageWidgetConfigRepository:{
   async get(p,objectKey,widgetKey,instanceId){calls.push(['get',p.role,objectKey,widgetKey,instanceId]);return {objectKey,widgetKey,config:{periodDays:90},version:1};},
   async upsert(p,objectKey,widgetKey,config,instanceId){calls.push(['upsert',p.role,objectKey,widgetKey,instanceId,config]);return {objectKey,widgetKey,config,version:2};}
  }
 });
 const agentHandler=make(principal);
 const read=await agentHandler({method:'GET',url:'/api/crm/metadata/objects/deals/widgets/lifecycle/instances/lifecycle_90d/config'});
 assert.equal(read.status,200);
 assert.equal(read.body.item.config.periodDays,90);
 assert.equal((await agentHandler({method:'PUT',url:'/api/crm/metadata/objects/deals/widgets/lifecycle/config',body:{config:{periodDays:90}}})).status,403);
 const manager={...principal,role:'manager'};
 const managerHandler=make(manager);
 const write=await managerHandler({method:'PUT',url:'/api/crm/metadata/objects/deals/widgets/lifecycle/instances/lifecycle_90d/config',body:{config:{periodDays:90}}});
 assert.equal(write.status,200);
 assert.equal(write.body.item.version,2);
 assert.deepEqual(calls.map(call=>call.slice(0,5)),[['get','agent','deals','lifecycle','lifecycle_90d'],['upsert','manager','deals','lifecycle','lifecycle_90d']]);
 const unprotected=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  recordPageWidgetConfigRepository:{async upsert(){throw new Error('must_not_write');}}
 });
 assert.equal((await unprotected({method:'PUT',url:'/api/crm/metadata/objects/deals/widgets/lifecycle/config',body:{config:{periodDays:90}}})).status,403);
});


test('workflow create returns 201 for new definitions and 200 for idempotent replay', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const created = { id: 'workflow-1', duplicate: false };
  const replayed = { id: 'workflow-1', duplicate: true };
  let next = created;
  const { handler } = harness({
    resolvePrincipal: async () => manager,
    workflowEngineRepository: { async create() { return next; } }
  });
  const request = { method: 'POST', url: '/api/crm/automation/workflows', body: { requestId: 'request-1' } };
  const first = await handler(request);
  assert.equal(first.status, 201);
  assert.deepEqual(first.body, { item: created });
  next = replayed;
  const replay = await handler(request);
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.body, { item: replayed });
});

test('workflow API maps repository validation, conflict, authorization and dependency failures consistently', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  let failure = Object.assign(new Error('invalid_workflow_definition'), { status: 400 });
  const { handler } = harness({
    resolvePrincipal: async () => manager,
    workflowEngineRepository: { async create() { throw failure; } }
  });
  const request = { method: 'POST', url: '/api/crm/automation/workflows', body: {} };
  let response = await handler(request);
  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: 'invalid_workflow_definition' });

  failure = Object.assign(new Error('workflow_idempotency_conflict'), { status: 409 });
  response = await handler(request);
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'workflow_idempotency_conflict' });

  failure = Object.assign(new Error('forbidden'), { status: 403 });
  response = await handler(request);
  assert.equal(response.status, 403);
  assert.deepEqual(response.body, { error: 'forbidden' });

  failure = new Error('database connection details must not leak');
  response = await handler(request);
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: 'crm_temporarily_unavailable' });
});

test('workflow mutation routes reject missing or failed request-integrity verification before repository calls', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  let calls = 0;
  const base = {
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    workflowEngineRepository: { async create() { calls += 1; return { id: 'workflow-1' }; } }
  };
  const noVerifier = createCrmHttpHandler(base);
  let response = await noVerifier({ method: 'POST', url: '/api/crm/automation/workflows', body: {} });
  assert.equal(response.status, 403);
  assert.equal(response.body.error, 'mutation_protection_not_configured');

  const rejected = createCrmHttpHandler({ ...base, verifyMutationRequest: async () => false });
  response = await rejected({ method: 'POST', url: '/api/crm/automation/workflows', body: {} });
  assert.equal(response.status, 403);
  assert.equal(response.body.error, 'mutation_request_rejected');

  const unavailable = createCrmHttpHandler({ ...base, verifyMutationRequest: async () => { throw Object.assign(new Error('csrf dependency unavailable'), { status: 503 }); } });
  response = await unavailable({ method: 'POST', url: '/api/crm/automation/workflows', body: {} });
  assert.equal(response.status, 503);
  assert.equal(response.body.error, 'crm_temporarily_unavailable');
  assert.equal(calls, 0);
});

test('workflow update preserves not-found and method contracts', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const { handler } = harness({
    resolvePrincipal: async () => manager,
    workflowEngineRepository: { async update() { return null; } }
  });
  const url = '/api/crm/automation/workflows/22222222-2222-4222-8222-222222222222';
  assert.equal((await handler({ method: 'PUT', url, body: {} })).status, 404);
  assert.equal((await handler({ method: 'POST', url, body: {} })).status, 405);
});


test('catalogue route returns filtered total alongside the requested page', async () => {
  const calls = [];
  const projectId = '22222222-2222-4222-8222-222222222222';
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    realEstateCatalogRepository: {
      async listPage(p, kind, options) { calls.push(['page', p.role, kind, options]); return { items: [{ id: 'property-51' }], total: 126 }; }
    }
  });

  const response = await handler({
    method: 'GET',
    url: '/api/crm/catalog/properties?limit=50&offset=50&projectId=' + projectId + '&status=available'
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    items: [{ id: 'property-51' }],
    total: 126,
    limit: 50,
    offset: 50
  });
  assert.deepEqual(calls, [
    ['page', 'agent', 'properties', { limit: 50, offset: 50, query: '', projectId, status: 'available' }]
  ]);
});


test('canonical deal booking route is manager-only, mutation-protected and validates the command payload', async () => {
  const calls = [];
  const manager = { userId: otherId, role: 'manager', active: true };
  const bookingBody = {
    idempotencyKey: 'booking-http-test-1',
    bookingAgentId: agentId,
    bookedAt: '2026-12-11T12:00:00.000Z',
    projectId: '22222222-2222-4222-8222-222222222222',
    propertyId: '33333333-3333-4333-8333-333333333333'
  };
  const makeHandler = ({ role = manager, mutation = true, verify = true, repository = null } = {}) => createCrmHttpHandler({
    resolvePrincipal: async () => role,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    verifyMutationRequest: verify ? async () => mutation : undefined,
    dealCommandRepository: repository || {
      async createDeal(command) {
        calls.push(command);
        return { duplicate: false, dealId: 'deal-http-1', ...command };
      }
    }
  });
  const url = '/api/crm/leads/' + leadId + '/deals';

  const agentHandler = makeHandler({ role: principal });
  assert.equal((await agentHandler({ method: 'POST', url, body: bookingBody })).status, 403,
    'agents must not create canonical bookings through this manager command');

  const csrfRejectedHandler = makeHandler({ mutation: false });
  const csrfRejected = await csrfRejectedHandler({ method: 'POST', url, body: bookingBody });
  assert.equal(csrfRejected.status, 403);
  assert.equal(csrfRejected.body.error, 'mutation_request_rejected');

  const noVerifier = makeHandler({ verify: false });
  const unconfiguredGuard = await noVerifier({ method: 'POST', url, body: bookingBody });
  assert.equal(unconfiguredGuard.status, 403);
  assert.equal(unconfiguredGuard.body.error, 'mutation_protection_not_configured');

  const malformedHandler = makeHandler();
  const malformed = await malformedHandler({
    method: 'POST', url, body: { ...bookingBody, unexpectedIdentity: agentId }
  });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error, 'invalid_deal_payload');

  const invalidLead = await malformedHandler({
    method: 'POST', url: '/api/crm/leads/not-a-uuid/deals', body: bookingBody
  });
  assert.equal(invalidLead.status, 400);
  assert.equal(invalidLead.body.error, 'invalid_resource_id');

  const valid = await malformedHandler({ method: 'POST', url, body: bookingBody });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.item.dealId, 'deal-http-1');
  assert.equal(calls.length, 1);

  const conflictHandler = makeHandler({
    repository: { async createDeal() { throw Object.assign(new Error('property_already_reserved'), { status: 409, code: 'KEY_CRM_CONFLICT' }); } }
  });
  const conflict = await conflictHandler({ method: 'POST', url, body: bookingBody });
  assert.equal(conflict.status, 409);
  assert.deepEqual(calls[0], {
    actorId: manager.userId,
    leadId,
    bookingAgentId: agentId,
    bookedAt: bookingBody.bookedAt,
    projectRef: undefined,
    propertyRef: undefined,
    projectId: bookingBody.projectId,
    propertyId: bookingBody.propertyId,
    idempotencyKey: bookingBody.idempotencyKey
  });

  const duplicateHandler = makeHandler({
    repository: { async createDeal() { return { duplicate: true, dealId: 'deal-http-1' }; } }
  });
  assert.equal((await duplicateHandler({ method: 'POST', url, body: bookingBody })).status, 200);
  assert.equal((await malformedHandler({ method: 'POST', url: url + '?unexpected=1', body: bookingBody })).status, 400);
});


test('deal document register HTTP routes enforce named actions, CSRF, strict payloads and scoped delegation', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const dealId = '11111111-1111-4111-8111-111111111111';
  const itemId = '22222222-2222-4222-8222-222222222222';
  const attachmentId = '33333333-3333-4333-8333-333333333333';
  const calls = [];
  const allowed = new Set([
    'deal.document_item.read','deal.document_item.create',
    'deal.document_item.transition','deal.document_item.attachment.link'
  ]);
  const makeHandler = ({ denyAction = false, csrf = true } = {}) => createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    authorizeAction: async (_principal, action, scope) => {
      calls.push(['authorize',action,scope.resourceId]);
      return !denyAction && allowed.has(action);
    },
    verifyMutationRequest: async () => csrf,
    dealDocumentRegisterRepository: {
      async list(p,id){calls.push(['list',p.role,id]);return [{id:itemId,status:'needed'}];},
      async detail(p,id,item){calls.push(['detail',p.role,id,item]);return {item:{id:item},events:[],attachments:[]};},
      async create(p,id,body){calls.push(['create',p.role,id,body]);return {duplicate:false,item:{id:itemId}};},
      async transition(p,id,item,body){calls.push(['transition',p.role,id,item,body]);return {duplicate:false,item:{id:itemId}};},
      async linkAttachment(p,id,item,attachment,key){calls.push(['link',p.role,id,item,attachment,key]);return {duplicate:false};}
    }
  });
  const handler=makeHandler();
  const collection='/api/crm/deals/'+dealId+'/document-items';
  assert.equal((await handler({method:'GET',url:collection})).status,200);
  assert.deepEqual(calls.at(-1),['list','manager',dealId]);
  assert.equal((await handler({method:'GET',url:collection+'/'+itemId})).status,200);
  assert.deepEqual(calls.at(-1),['detail','manager',dealId,itemId]);

  const createBody={title:'Паспорт покупателя',isRequired:true,idempotencyKey:'doc-create-http-1'};
  assert.equal((await handler({method:'POST',url:collection,body:createBody})).status,201);
  assert.equal(calls.at(-1)[0],'create');
  assert.equal((await handler({method:'POST',url:collection,body:{...createBody,unexpected:true}})).status,400);

  const transitionUrl=collection+'/'+itemId+'/transitions';
  const transitionBody={toStatus:'requested',expectedVersion:1,idempotencyKey:'doc-transition-http-1'};
  assert.equal((await handler({method:'POST',url:transitionUrl,body:transitionBody})).status,201);
  assert.equal(calls.at(-1)[0],'transition');

  const linkUrl=collection+'/'+itemId+'/attachments';
  assert.equal((await handler({method:'POST',url:linkUrl,body:{attachmentId,idempotencyKey:'doc-link-http-1'}})).status,201);
  assert.deepEqual(calls.at(-1),['link','manager',dealId,itemId,attachmentId,'doc-link-http-1']);

  const denied=makeHandler({denyAction:true});
  assert.equal((await denied({method:'GET',url:collection})).status,403);
  const csrfRejected=makeHandler({csrf:false});
  assert.equal((await csrfRejected({method:'POST',url:collection,body:createBody})).status,403);
  assert.equal((await handler({method:'GET',url:collection+'?unexpected=1'})).status,400);
  assert.equal((await handler({method:'PATCH',url:collection,body:createBody})).status,405);
});

test('notification list and mark-read delegate to the principal-scoped repository with strict contracts', async () => {
  const calls = [];
  const agent = { userId: agentId, role: 'agent', active: true };
  const notificationRepository = {
    async list(principal, options) {
      calls.push(['list', principal.userId, principal.role, options]);
      return [{ notification_key: 'n-1', title: 'Задача', subject: 'Лид', message: 'Нужно связаться', read: false, created_at: '2026-12-12T10:00:00.000Z' }];
    },
    async markRead(principal, key) {
      calls.push(['read', principal.userId, principal.role, key]);
      return { notification_key: key, read: true };
    }
  };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => agent,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    notificationRepository,
    verifyMutationRequest: async () => true
  });
  const list = await handler({ method: 'GET', url: '/api/crm/notifications?limit=100' });
  assert.equal(list.status, 200);
  assert.equal(list.body.items[0].notification_key, 'n-1');
  assert.deepEqual(calls[0], ['list', agentId, 'agent', { limit: 100 }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/notifications?role=manager' })).status, 400);
  const read = await handler({ method: 'POST', url: '/api/crm/notifications', body: { notificationKey: 'n-1' } });
  assert.equal(read.status, 200);
  assert.deepEqual(calls[1], ['read', agentId, 'agent', 'n-1']);
  assert.equal(read.body.item.read, true);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/notifications', body: { notificationKey: 'n-1', userId: otherId } })).status, 400);
  const denied = createCrmHttpHandler({
    resolvePrincipal: async () => agent,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    notificationRepository,
    verifyMutationRequest: async () => false
  });
  assert.equal((await denied({ method: 'POST', url: '/api/crm/notifications', body: { notificationKey: 'n-1' } })).status, 403);
  assert.equal((await handler({ method: 'DELETE', url: '/api/crm/notifications' })).status, 405);
});


test('finance evidence, reconciliation and payout routes enforce manager, mutation and named-action gates', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const basisId = '11111111-1111-4111-8111-111111111111';
  const attachmentId = '22222222-2222-4222-8222-222222222222';
  const movementId = '33333333-3333-4333-8333-333333333333';
  const calls = [];
  const actions = [];
  const financeRepository = {
    async addCommissionBasisEvidence(command) {
      calls.push(['addEvidence', command]);
      return { duplicate: false, commissionBasisId: basisId, attachmentId };
    },
    async reconcileMovement(command) {
      calls.push(['reconcile', command]);
      return { duplicate: false, movementId };
    },
    async recordMovement(command) {
      calls.push(['movement', command]);
      return { duplicate: false, movementId };
    }
  };
  const createHandler = ({ role = 'manager', csrf = true, allowAction = true } = {}) => createCrmHttpHandler({
    resolvePrincipal: async () => ({ ...manager, role }),
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeRepository,
    verifyMutationRequest: async () => csrf,
    authorizeAction: async (_principal, action) => { actions.push(action); return allowAction; }
  });
  const handler = createHandler();
  const add = await handler({
    method: 'POST', url: '/api/crm/finance/commission-basis-evidence/add',
    body: { commissionBasisId: basisId, attachmentId, idempotencyKey: 'add-1', requestId: 'add-request-1' }
  });
  assert.equal(add.status, 201);
  assert.equal(calls[0][0], 'addEvidence');
  assert.equal(calls[0][1].actorId, otherId);
  assert.deepEqual(actions, ['finance.commission_basis.evidence.add']);

  const reconcile = await handler({
    method: 'POST', url: '/api/crm/finance/movements/reconcile',
    body: { movementId, evidenceRef: 'bank-statement-row-1', requestId: 'reconcile-request-1' }
  });
  assert.equal(reconcile.status, 200);
  assert.equal(calls[1][0], 'reconcile');
  assert.equal(calls[1][1].actorId, otherId);
  assert.equal(actions[1], 'finance.movement.reconcile');

  const payout = await handler({
    method: 'POST', url: '/api/crm/finance/agent-compensation/payouts',
    body: {
      dealId: leadId, agentId, compensationMonth: '2026-12-01',
      movementDate: '2026-12-12', amount: '1000', currency: 'RUB',
      idempotencyKey: 'payout-1'
    }
  });
  assert.equal(payout.status, 201);
  assert.equal(calls[2][0], 'movement');
  assert.equal(calls[2][1].actorId, otherId);
  assert.equal(calls[2][1].movementType, 'agent_payout');
  assert.equal(actions[2], 'finance.agent_compensation.pay');

  const agentDenied = await createHandler({ role: 'agent' })({
    method: 'POST', url: '/api/crm/finance/commission-basis-evidence/add',
    body: { commissionBasisId: basisId, attachmentId, idempotencyKey: 'agent-add', requestId: 'agent-request' }
  });
  assert.equal(agentDenied.status, 403);
  const csrfDenied = await createHandler({ csrf: false })({
    method: 'POST', url: '/api/crm/finance/commission-basis-evidence/add',
    body: { commissionBasisId: basisId, attachmentId, idempotencyKey: 'csrf-add', requestId: 'csrf-request' }
  });
  assert.equal(csrfDenied.status, 403);
  const actionDenied = await createHandler({ allowAction: false })({
    method: 'POST', url: '/api/crm/finance/commission-basis-evidence/add',
    body: { commissionBasisId: basisId, attachmentId, idempotencyKey: 'denied-add', requestId: 'denied-request' }
  });
  assert.equal(actionDenied.status, 403);
  assert.equal(calls.length, 3, 'denied requests must not reach finance repositories');
});

test('finance validation, permission and idempotency failures retain their HTTP status classes', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const common = {
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true
  };
  const basisBody = {
    dealId: leadId, dealType: 'standard', currency: 'RUB',
    expectedCommission: '100000', expectedCommissionConfirmed: true,
    evidenceRefs: [contactId], idempotencyKey: 'finance-error-map'
  };
  const validationHandler = createCrmHttpHandler({
    ...common,
    financeRepository: {
      async recordCommissionBasis() {
        throw Object.assign(new Error('invalid_expected_commission'), { code: 'KEY_FINANCE_VALIDATION_ERROR' });
      }
    }
  });
  const invalid = await validationHandler({
    method: 'POST', url: '/api/crm/finance/commission-bases', body: basisBody
  });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error, 'invalid_finance_request');

  const conflictHandler = createCrmHttpHandler({
    ...common,
    financeRepository: {
      async recordCommissionBasis() {
        throw Object.assign(new Error('idempotency_key_reused'), {
          code: 'KEY_FINANCE_IDEMPOTENCY_CONFLICT', status: 409
        });
      }
    }
  });
  const conflict = await conflictHandler({
    method: 'POST', url: '/api/crm/finance/commission-bases', body: basisBody
  });
  assert.equal(conflict.status, 409);

  const forbiddenHandler = createCrmHttpHandler({
    ...common,
    financeReadModel: {
      async listDeals() {
        throw Object.assign(new Error('finance_read_forbidden'), {
          code: 'KEY_FINANCE_PERMISSION_DENIED', status: 403
        });
      }
    }
  });
  const forbidden = await forbiddenHandler({
    method: 'GET', url: '/api/crm/finance/deals'
  });
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.error, 'forbidden');
});

test('finance deals endpoint validates and forwards bounded pagination to the read model', async () => {
  const calls = [];
  const manager = { userId: otherId, role: 'manager', active: true };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: {
      async listDeals(query) {
        calls.push(query);
        return { items: [{ deal_id: 'deal-1' }], limit: query.limit, offset: query.offset, hasMore: true };
      }
    },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const response = await handler({ method: 'GET', url: '/api/crm/finance/deals?limit=50&offset=200' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [{ deal_id: 'deal-1' }]);
  assert.equal(response.body.hasMore, true);
  assert.deepEqual(calls, [{ actorId: otherId, limit: 50, offset: 200 }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/deals?limit=201' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/deals?cursor=abc' })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/deals' })).status, 405);

  let deniedReadCalls = 0;
  const noPermission = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: { async listDeals(){ deniedReadCalls++; return { items: [] }; } }
  });
  assert.equal((await noPermission({ method: 'GET', url: '/api/crm/finance/deals' })).status, 403);
  assert.equal(deniedReadCalls, 0, 'missing finance.read must deny before finance repository access');

  const wrongRole = createCrmHttpHandler({
    resolvePrincipal: async () => ({ ...manager, role: 'agent' }),
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: { async listDeals(){ deniedReadCalls++; return { items: [] }; } },
    authorizeAction: async () => true
  });
  assert.equal((await wrongRole({ method: 'GET', url: '/api/crm/finance/deals' })).status, 403);
  assert.equal(deniedReadCalls, 0, 'non-manager must remain denied even if callback returns true');
});


test('calendar event create requires the approved named action before repository mutation', async () => {
  const calls = [];
  let duplicateReplay = false;
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    calendarEventRepository: { async create(actor, body) { calls.push([actor.userId, body]); return { id: 'event-created', ...(duplicateReplay ? { duplicate: true } : {}) }; } },
    verifyMutationRequest: async () => true
  };
  const request = {
    method: 'POST',
    url: '/api/crm/calendar/events',
    body: { leadId, title: 'Showing', startsAt: '2026-12-13T10:00:00.000Z', endsAt: '2026-12-13T11:00:00.000Z', requestId: 'calendar-create-test' }
  };
  assert.equal((await createCrmHttpHandler(base)(request)).status, 403);
  assert.equal(calls.length, 0, 'missing action authorizer must deny before repository access');

  const denied = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) => {
    assert.equal(action, 'calendar.event.create');
    return false;
  } });
  assert.equal((await denied(request)).status, 403);
  assert.equal(calls.length, 0, 'denied calendar.event.create must not reach repository');

  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) => action === 'calendar.event.create' });
  const response = await allowed(request);
  assert.equal(response.status, 201);
  assert.deepEqual(calls, [[agentId, request.body]]);
  duplicateReplay = true;
  const replay = await allowed(request);
  assert.equal(replay.status, 200, 'a replayed calendar create must not be reported as a fresh creation');
  assert.equal(calls.length, 2);
});

test('calendar event update requires update and additional assignment/transition actions', async () => {
  const eventId = '918b0d1e-1234-4234-9234-123456789abc';
  const calls = [];
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    calendarEventRepository: { async update(actor, id, body) { calls.push([id, body]); return { id, ...body }; } },
    verifyMutationRequest: async () => true
  };
  const request = { method: 'PATCH', url: '/api/crm/calendar/events/' + eventId, body: { responsibleAgentId: otherId, status: 'completed' } };
  const deniedAssignment = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) => action === 'calendar.event.update' });
  assert.equal((await deniedAssignment(request)).status, 403);
  assert.equal(calls.length, 0, 'missing calendar.event.assign must deny before repository access');

  const deniedCompletion = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) =>
    action === 'calendar.event.update' || action === 'calendar.event.assign'
  });
  assert.equal((await deniedCompletion(request)).status, 403);
  assert.equal(calls.length, 0, 'missing calendar.event.complete must deny before repository access');

  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action, resource) => {
    assert.deepEqual(resource, { resourceType: 'calendar_event', resourceId: eventId });
    return ['calendar.event.update','calendar.event.assign','calendar.event.complete'].includes(action);
  } });
  const response = await allowed(request);
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
});

test('manager calendar attendance correction requires both record and correction actions', async () => {
  const eventId = '918b0d1e-1234-4234-9234-123456789abc';
  const manager = { userId: otherId, role: 'manager', active: true };
  const calls = [];
  const base = {
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    calendarEventRepository: { async recordAttendance(actor, id, body) { calls.push([actor.userId, id, body]); return { id }; } },
    verifyMutationRequest: async () => true
  };
  const request = { method: 'POST', url: '/api/crm/calendar/events/' + eventId + '/attendance', body: { attendanceResult: 'attended', requestId: 'attendance-correction-test', correctionReason: 'Verified with participant' } };
  const missingCorrection = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) => action === 'calendar.event.attendance.record' });
  assert.equal((await missingCorrection(request)).status, 403);
  assert.equal(calls.length, 0, 'manager correction must not reach repository without the correction action');

  const deniedRecord = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action) => action === 'calendar.event.attendance.correct' });
  assert.equal((await deniedRecord(request)).status, 403);
  assert.equal(calls.length, 0, 'correction action must not substitute for the base attendance action');

  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action, resource) => {
    assert.deepEqual(resource, { resourceType: 'calendar_event', resourceId: eventId });
    return ['calendar.event.attendance.record','calendar.event.attendance.correct'].includes(action);
  } });
  assert.equal((await allowed(request)).status, 200);
  assert.equal(calls.length, 1);
});

test('calendar event response requires named action before attendee repository mutation', async () => {
  const eventId = '918b0d1e-1234-4234-9234-123456789abc';
  const calls = [];
  const base = {
    resolvePrincipal: async () => principal,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    calendarEventRepository: {
      async respond(actor, id, body) { calls.push(['respond', actor.userId, id, body]); return { eventId: id, response: body.response }; }
    },
    verifyMutationRequest: async () => true
  };
  const request = { method: 'POST', url: `/api/crm/calendar/events/${eventId}/response`, body: { response: 'accepted', requestId: 'calendar-response-1' } };

  const noActionPolicy = createCrmHttpHandler(base);
  assert.equal((await noActionPolicy(request)).status, 403);
  assert.equal(calls.length, 0, 'missing action authorizer must fail closed');

  const denied = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action, resource) => {
    assert.equal(action, 'calendar.event.respond');
    assert.deepEqual(resource, { resourceType: 'calendar_event', resourceId: eventId });
    return false;
  } });
  assert.equal((await denied(request)).status, 403);
  assert.equal(calls.length, 0, 'denied named action must not reach attendee repository');

  const allowed = createCrmHttpHandler({ ...base, authorizeAction: async (_actor, action, resource) => {
    assert.equal(action, 'calendar.event.respond');
    assert.deepEqual(resource, { resourceType: 'calendar_event', resourceId: eventId });
    return true;
  } });
  const response = await allowed(request);
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [['respond', agentId, eventId, request.body]]);
});



test('finance movement history endpoint requires finance.read and forwards validated filters', async () => {
  const calls = [];
  const manager = { userId: otherId, role: 'manager', active: true };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: {
      async listMovements(query) {
        calls.push(query);
        return { items: [{ id: 'movement-1' }], limit: query.limit, offset: query.offset, hasMore: false };
      }
    },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const response = await handler({
    method: 'GET',
    url: '/api/crm/finance/movements/history?from=2026-11-01&to=2026-11-30&type=commission_refund&direction=outflow&currency=RUB&status=reconciled&limit=25&offset=50'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [{ id: 'movement-1' }]);
  assert.deepEqual(calls, [{
    actorId: otherId, fromDate: '2026-11-01', toDate: '2026-11-30',
    movementType: 'commission_refund', direction: 'outflow', currency: 'RUB',
    reconciliationStatus: 'reconciled', dealId: null, limit: 25, offset: 50
  }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/movements/history?unknown=x' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/movements/history?limit=201' })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/movements/history' })).status, 405);

  let reads = 0;
  const denied = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: { async listMovements(){ reads++; return { items: [] }; } }
  });
  assert.equal((await denied({ method: 'GET', url: '/api/crm/finance/movements/history' })).status, 403);
  assert.equal(reads, 0);
});


test('unified financial journal endpoint is read-only, scoped and forwards strict filters', async () => {
  const calls = [];
  const manager = { userId: otherId, role: 'manager', active: true };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: {
      async listJournal(query) {
        calls.push(query);
        return { items: [{ item_id: 'movement:m1' }], page: { limit: query.limit, offset: query.offset, hasMore: false }, completeness: { status: 'partial' } };
      }
    },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const response = await handler({
    method: 'GET',
    url: '/api/crm/finance/journal?from=2026-11-01&to=2026-11-30&currency=RUB&layer=cash&entityType=deal&entityId=' + leadId + '&limit=25&offset=50'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [{ item_id: 'movement:m1' }]);
  assert.deepEqual(calls, [{
    actorId: otherId, fromDate: '2026-11-01', toDate: '2026-11-30',
    currency: 'RUB', layer: 'cash', entityType: 'deal', entityId: leadId, limit: 25, offset: 50
  }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/journal?unexpected=x' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/journal?limit=201' })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/journal' })).status, 405);

  let reads = 0;
  const denied = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads(){return[];}, async getAssignedLead(){return null;} },
    taskRepository: { async listAssignedTasks(){return[];}, async getAssignedTask(){return null;} },
    financeReadModel: { async listJournal(){ reads++; return { items: [] }; } }
  });
  assert.equal((await denied({ method: 'GET', url: '/api/crm/finance/journal' })).status, 403);
  assert.equal(reads, 0);
});


test('finance account opening route requires mutation protection and forwards only the supported payload', async () => {
  const calls = [];
  const common = {
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true,
    financeRepository: { async createAccount(input) { calls.push(input); return { duplicate: false, accountId: leadId, accountRef: 'bank-main' }; } }
  };
  const handler = createCrmHttpHandler(common);
  const body = {
    accountRef: 'bank-main', displayName: 'Основной счёт', currency: 'RUB',
    openingBalance: '0.00', openingBalanceDate: '2026-12-01',
    openingBalanceEvidenceRef: 'statement-ref', idempotencyKey: 'account-open-http'
  };
  const result = await handler({ method: 'POST', url: '/api/crm/finance/accounts', body });
  assert.equal(result.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].actorId, otherId);
  assert.equal(calls[0].openingBalanceEvidenceRef, 'statement-ref');
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/accounts', body: { ...body, surprise: true } })).status, 400);
  const denied = createCrmHttpHandler({ ...common, verifyMutationRequest: async () => false });
  assert.equal((await denied({ method: 'POST', url: '/api/crm/finance/accounts', body })).status, 403);
});

test('finance internal transfer route forwards one paired command and rejects malformed payloads', async () => {
  const calls = [];
  const common = {
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true,
    financeRepository: { async recordInternalTransfer(input) { calls.push(input); return { duplicate: false, transferGroupId: leadId, outflowMovementId: contactId, inflowMovementId: taskId }; } }
  };
  const handler = createCrmHttpHandler(common);
  const body = {
    movementDate: '2026-12-01', amount: '100.00', currency: 'RUB',
    sourceAccountRef: 'bank-main', destinationAccountRef: 'cash-desk',
    purpose: 'Перемещение', idempotencyKey: 'transfer-http'
  };
  const result = await handler({ method: 'POST', url: '/api/crm/finance/transfers', body });
  assert.equal(result.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].actorId, otherId);
  assert.equal(calls[0].sourceAccountRef, 'bank-main');
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/transfers', body: { ...body, direction: 'outflow' } })).status, 400);
  const denied = createCrmHttpHandler({ ...common, authorizeAction: async () => false });
  assert.equal((await denied({ method: 'POST', url: '/api/crm/finance/transfers', body })).status, 403);
});


test('agent payout reversal endpoint is retired and cannot create a linked cash movement', async () => {
  const calls = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    financeRepository: {
      async recordAgentPayoutReversal(command) { calls.push(command); }
    },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  const response = await handler({
    method: 'POST',
    url: '/api/crm/finance/agent-compensation/payout-reversals',
    body: {
      originalMovementId: 'a8b0d1e2-1234-4234-9234-123456789abc',
      movementDate: '2026-12-12',
      amount: '100',
      purpose: 'legacy reversal',
      idempotencyKey: 'legacy-reversal'
    }
  });
  assert.equal(response.status, 404);
  assert.deepEqual(calls, []);
});

test('finance account balances endpoint requires finance.read and accepts only an optional as-of date', async () => {
  const calls = [];
  const manager = { userId: otherId, role: 'manager', active: true };
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    financeReadModel: { async getAccountBalances(query) {
      calls.push(query);
      return { asOfDate: query.asOfDate, accounts: [], unallocated: [] };
    } },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const response = await handler({ method: 'GET', url: '/api/crm/finance/accounts/balances?asOf=2026-12-12' });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [{ actorId: otherId, asOfDate: '2026-12-12' }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/accounts/balances?currency=RUB' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/finance/accounts/balances?asOf=bad' })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/finance/accounts/balances' })).status, 405);
  const denied = createCrmHttpHandler({ resolvePrincipal: async () => manager, financeReadModel: { async getAccountBalances() { throw new Error('must_not_read'); } } });
  assert.equal((await denied({ method: 'GET', url: '/api/crm/finance/accounts/balances' })).status, 403);
});


test('finance agent directory is read-only and requires finance.read permission', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const calls = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    financeReadModel: {
      async listAgents(query) {
        calls.push(query);
        return { items: [{ agent_id: agentId, display_name: 'Agent', active: true, current_role: 'agent' }], limit: 100, offset: 0, hasMore: false };
      }
    },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const result = await handler({ method: 'GET', url: '/api/crm/finance/agents?limit=100&offset=0' });
  assert.equal(result.status, 200);
  assert.equal(result.body.items[0].agent_id, agentId);
  assert.deepEqual(calls, [{ actorId: otherId, limit: 100, offset: 0 }]);
  const denied = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    financeReadModel: { async listAgents() { throw new Error('must_not_read'); } },
    authorizeAction: async () => false
  });
  const deniedResult = await denied({ method: 'GET', url: '/api/crm/finance/agents' });
  assert.equal(deniedResult.status, 403);
});


test('CFO snapshot endpoint is GET-only, finance.read protected and fails closed on oversized snapshots', async () => {
  const manager = { userId: otherId, role: 'manager', active: true };
  const calls = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    financeReadModel: { async getCfoSnapshot(query) { calls.push(query); return { tooLarge: false, snapshot: { schema_version: 1 } }; } },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  const response = await handler({ method: 'GET', url: '/api/crm/finance/cfo-snapshot?from=2026-01-01&to=2026-12-31&asOf=2026-12-31&currency=RUB' });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [{ actorId: otherId, fromDate: '2026-01-01', toDate: '2026-12-31', asOfDate: '2026-12-31', currency: 'RUB' }]);
  const oversized = createCrmHttpHandler({
    resolvePrincipal: async () => manager,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    financeReadModel: { async getCfoSnapshot() { return { tooLarge: true }; } },
    authorizeAction: async (_principal, action) => action === 'finance.read'
  });
  assert.equal((await oversized({ method: 'GET', url: '/api/crm/finance/cfo-snapshot?from=2026-01-01&to=2026-12-31&asOf=2026-12-31&currency=RUB' })).status, 413);
});

test('marketing spend expense allocation is a guarded POST control action, not a payment',async()=>{
 const manager={userId:otherId,role:'manager',active:true},calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  marketingSpendRepository:{async allocateToExpense(p,id,body){calls.push([p,id,body]);return {duplicate:false,item:{id:'allocation-1'}};}}
 });
 const spendId='b8b0d1e2-1234-4234-9234-123456789abc';
 const body={expenseId:'c8b0d1e2-1234-4234-9234-123456789abc',allocatedAmount:'50.00',currency:'RUB',idempotencyKey:'alloc-1'};
 const response=await handler({method:'POST',url:'/api/crm/marketing/spend/'+spendId+'/expense-allocations',body});
 assert.equal(response.status,201);
 assert.equal(calls.length,1);
 assert.equal((await handler({method:'GET',url:'/api/crm/marketing/spend/'+spendId+'/expense-allocations'})).status,405);
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/spend/'+spendId+'/expense-allocations?unexpected=1',body})).status,400);
});

test('marketing spend POST accepts only an explicit canonical campaign id in addition to raw labels',async()=>{
 const manager={userId:otherId,role:'manager',active:true},calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  marketingSpendRepository:{async create(p,body){calls.push(body);return {id:'spend-1',campaign_id:body.campaignId??null};}}
 });
 const body={spendDate:'2026-12-12',source:'Avito',campaign:'Winter promo',campaignId:'b8b0d1e2-1234-4234-9234-123456789abc',amount:'100.00',currency:'RUB'};
 const response=await handler({method:'POST',url:'/api/crm/marketing/spend',body});
 assert.equal(response.status,201);
 assert.equal(calls[0].campaignId,body.campaignId);
 assert.equal(calls[0].campaign,'Winter promo');
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/spend',body:{...body,unapprovedAlias:'avito'}})).status,400);
});

test('marketing campaign registry exposes authenticated read and guarded idempotent create',async()=>{
 const manager={userId:otherId,role:'manager',active:true},calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  marketingCampaignRepository:{
   async list(p){calls.push(['list',p]);return[];},
   async create(p,body){calls.push(['create',body]);return{duplicate:false,item:{id:'campaign-1'}};}
  }
 });
 const body={displayName:'Winter campaign',description:'Q1',idempotencyKey:'campaign-1',provider:'meta',providerAccountKey:'account-1',externalCampaignId:'cmp-42'};
 assert.equal((await handler({method:'GET',url:'/api/crm/marketing/campaigns'})).status,200);
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/campaigns',body})).status,201);
 assert.equal(calls.filter(x=>x[0]==='create').length,1);
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/campaigns?unexpected=1',body})).status,400);
 assert.equal((await handler({method:'DELETE',url:'/api/crm/marketing/campaigns'})).status,405);
});

test('reviewed UTM observations and mapping decisions use guarded campaign endpoints',async()=>{
 const manager={userId:otherId,role:'manager',active:true},calls=[];
 const handler=createCrmHttpHandler({
  resolvePrincipal:async()=>manager,
  leadRepository:{async listAssignedLeads(){return[];},async getAssignedLead(){return null;}},
  taskRepository:{async listAssignedTasks(){return[];},async getAssignedTask(){return null;}},
  verifyMutationRequest:async()=>true,
  marketingCampaignRepository:{
   async listObservedUtm(p,range){calls.push(['observations',range]);return{items:[],hasMore:false};},
   async listUtmMappings(){return[];},
   async createUtmMapping(p,body){calls.push(['mapping',body]);return{duplicate:false,item:{id:'mapping-1'}};}
  }
 });
 assert.equal((await handler({method:'GET',url:'/api/crm/marketing/campaigns/utm-observations?from=2026-01-01&to=2026-01-31'})).status,200);
 assert.equal((await handler({method:'GET',url:'/api/crm/marketing/campaigns/utm-mappings'})).status,200);
 const body={campaignId:'b8b0d1e2-1234-4234-9234-123456789abc',utmSource:'meta',utmMedium:'paid',utmCampaign:'winter',effectiveFrom:'2026-01-01',idempotencyKey:'mapping-1'};
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/campaigns/utm-mappings',body})).status,201);
 assert.equal(calls.find(x=>x[0]==='mapping')[1].utmCampaign,'winter');
 assert.equal((await handler({method:'POST',url:'/api/crm/marketing/campaigns/utm-mappings?x=1',body})).status,400);
 assert.equal((await handler({method:'DELETE',url:'/api/crm/marketing/campaigns/utm-mappings'})).status,405);
});
