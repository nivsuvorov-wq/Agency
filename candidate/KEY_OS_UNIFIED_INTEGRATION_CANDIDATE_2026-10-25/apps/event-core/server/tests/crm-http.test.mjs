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
  const calendarCalls = [];
  const feedbackCalls = [];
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
  const calendarEventRepository = {
    async list(p, options) { calendarCalls.push(['list', p.userId, options]); return [{ id: 'calendar-event-1' }]; },
    async create(p, body) { calendarCalls.push(['create', p.userId, body]); return { id: 'calendar-event-1', duplicate: body.requestId === 'calendar-replay' }; },
    async update(p, id, body) { calendarCalls.push(['update', p.userId, id, body]); return { id, duplicate: body.requestId === 'calendar-replay' }; },
    async recordAttendance(p, id, body) { calendarCalls.push(['attendance', p.userId, id, body]); return { id, duplicate: false }; },
    async respond(p, id, body) { calendarCalls.push(['response', p.userId, id, body]); return { id, duplicate: false }; },
    ...overrides.calendarEventRepository
  };
  const showingFeedbackRepository = {
    async list(p, id) { feedbackCalls.push(['list', p.userId, id]); return { eventId: id, items: [{ property_id: taskId }] }; },
    async record(p, lead, event, property, body) { feedbackCalls.push(['record', p.userId, lead, event, property, body]); return { id: 'feedback-1', duplicate: body.idempotencyKey === 'feedback-replay' }; },
    ...overrides.showingFeedbackRepository
  };
  return { calls, crmCalls, calendarCalls, feedbackCalls, handler: createCrmHttpHandler({ resolvePrincipal: overrides.resolvePrincipal || (async () => principal), leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime: overrides.assignmentRuntime, buyerMatchingRepository: overrides.buyerMatchingRepository, calendarEventRepository, showingFeedbackRepository, realEstateCatalogRepository: overrides.realEstateCatalogRepository, authorizeAction: overrides.authorizeAction === undefined ? (async (p, action) => (p.role === 'agent' && ['lead.read.assigned','contact.read.via_assigned_lead','task.read.visible','calendar.read','calendar.event.create','calendar.event.update','calendar.event.attendance','calendar.event.respond'].includes(action)) || (p.role === 'manager' && ['lead.read.agency','calendar.read','calendar.event.create','calendar.event.update','calendar.event.attendance','calendar.event.respond'].includes(action))) : overrides.authorizeAction, verifyMutationRequest: overrides.verifyMutationRequest || (async () => true) }) };
}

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

test('task list/detail reads require task.read.visible before repository access', async () => {
  const agentActions = [];
  const agent = harness({
    authorizeAction: async (p, action) => { agentActions.push([p.role, action]); return action === 'task.read.visible'; }
  });
  for (const url of ['/api/crm/tasks?limit=20', '/api/crm/tasks/' + taskId]) {
    assert.equal((await agent.handler({ method: 'GET', url })).status, 200);
  }
  assert.deepEqual(agentActions, [
    ['agent', 'task.read.visible'],
    ['agent', 'task.read.visible']
  ]);

  const denied = harness({
    authorizeAction: async () => false,
    taskRepository: {
      async listAssignedTasks() { throw new Error('denied_task_list_reached_repository'); },
      async getAssignedTask() { throw new Error('denied_task_detail_reached_repository'); }
    }
  });
  for (const url of ['/api/crm/tasks?limit=20', '/api/crm/tasks/' + taskId]) {
    assert.equal((await denied.handler({ method: 'GET', url })).status, 403);
  }
  assert.equal(denied.calls.length, 0);

  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    taskRepository: {
      async listAssignedTasks() { throw new Error('manager_task_list_reached_repository'); },
      async getAssignedTask() { throw new Error('manager_task_detail_reached_repository'); }
    }
  });
  for (const url of ['/api/crm/tasks?limit=20', '/api/crm/tasks/' + taskId]) {
    assert.equal((await manager.handler({ method: 'GET', url })).status, 403);
  }
  assert.equal(manager.calls.length, 0);
});

test('all lead-scoped read routes require the role-specific named action before repository access', async () => {
  const agentActions = [];
  const agentBuyerCalls = [];
  const agent = harness({
    buyerMatchingRepository: {
      async get(p, id) { agentBuyerCalls.push(['get', p.role, id]); return { requirement: null, items: [] }; },
      async suggest(p, id) { agentBuyerCalls.push(['suggest', p.role, id]); return { requirement: null, items: [] }; }
    },
    authorizeAction: async (p, action) => { agentActions.push([p.role, action]); return ['lead.read.assigned', 'contact.read.via_assigned_lead'].includes(action); }
  });
  for (const url of ['/api/crm/leads?limit=20', '/api/crm/leads/' + leadId, '/api/crm/leads/' + leadId + '/buyer-matching', '/api/crm/contacts/' + leadId]) {
    assert.equal((await agent.handler({ method: 'GET', url })).status, 200);
  }
  assert.deepEqual(agentActions, [
    ['agent', 'lead.read.assigned'],
    ['agent', 'lead.read.assigned'],
    ['agent', 'lead.read.assigned'],
    ['agent', 'contact.read.via_assigned_lead']
  ]);
  assert.deepEqual(agentBuyerCalls, [['get', 'agent', leadId], ['suggest', 'agent', leadId]]);

  const managerActions = [];
  const managerBuyerCalls = [];
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    buyerMatchingRepository: {
      async get(p, id) { managerBuyerCalls.push(['get', p.role, id]); return { requirement: null, items: [] }; },
      async suggest(p, id) { managerBuyerCalls.push(['suggest', p.role, id]); return { requirement: null, items: [] }; }
    },
    authorizeAction: async (p, action) => { managerActions.push([p.role, action]); return action === 'lead.read.agency'; }
  });
  for (const url of ['/api/crm/leads?limit=20', '/api/crm/leads/' + unassignedLeadId, '/api/crm/leads/' + leadId + '/buyer-matching']) {
    assert.equal((await manager.handler({ method: 'GET', url })).status, 200);
  }
  assert.deepEqual(managerActions, Array(3).fill(['manager', 'lead.read.agency']));
  assert.deepEqual(managerBuyerCalls, [['get', 'manager', leadId], ['suggest', 'manager', leadId]]);
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/contacts/' + leadId })).status, 403);

  const denied = harness({ authorizeAction: async () => false, buyerMatchingRepository: {
    async get() { throw new Error('denied_buyer_read_reached_repository'); },
    async suggest() { throw new Error('denied_buyer_read_reached_repository'); }
  } });
  for (const url of ['/api/crm/leads?limit=20', '/api/crm/leads/' + leadId, '/api/crm/leads/' + leadId + '/buyer-matching', '/api/crm/contacts/' + leadId]) {
    assert.equal((await denied.handler({ method: 'GET', url })).status, 403);
  }
  assert.equal(denied.calls.length, 0);

  const missing = harness({ authorizeAction: null, buyerMatchingRepository: {
    async get() { throw new Error('missing_policy_buyer_read_reached_repository'); },
    async suggest() { throw new Error('missing_policy_buyer_read_reached_repository'); }
  } });
  for (const url of ['/api/crm/leads?limit=20', '/api/crm/leads/' + leadId, '/api/crm/leads/' + leadId + '/buyer-matching', '/api/crm/contacts/' + leadId]) {
    assert.equal((await missing.handler({ method: 'GET', url })).status, 403);
  }
  assert.equal(missing.calls.length, 0);

  const unavailable = harness({ authorizeAction: async () => { throw Object.assign(new Error('policy_unavailable'), { status: 503 }); } });
  assert.equal((await unavailable.handler({ method: 'GET', url: '/api/crm/leads?limit=20' })).status, 503);
  assert.equal(unavailable.calls.length, 0);
});

test('catalogue list response omits internal actor IDs but preserves approved contact and edit-version fields', async () => {
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => action === 'catalog.read',
    realEstateCatalogRepository: { async list() { return [{ id: 'developer-1', name: 'Developer', phone: '+70000000000', email: 'sales@example.test', created_by: agentId, updated_by: agentId, version: 3 }]; } }
  });
  const response = await manager.handler({ method: 'GET', url: '/api/crm/catalog/developers?limit=100' });
  assert.equal(response.status, 200);
  assert.equal(response.body.items[0].created_by, undefined);
  assert.equal(response.body.items[0].updated_by, undefined);
  assert.equal(response.body.items[0].phone, '+70000000000');
  assert.equal(response.body.items[0].email, 'sales@example.test');
  assert.equal(response.body.items[0].version, 3);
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
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: { status: 'completed', actorId: agentId } })).status, 400,
    'task status command must reject caller-supplied identity and unknown fields');
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: ['completed'] })).status, 400);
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
    body: { requestId: 'manual-req-1', requestType: 'purchase', contact: { name: 'Client', phone: '+7 900 000-00-00', email: 'client@example.test' }, source: 'Avito', interest: 'Квартира' }
  });
  assert.equal(response.status, 201);
  assert.deepEqual(received[0], {
    principal: { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }, requestId: 'manual-req-1', requestType: 'purchase',
    contact: { name: 'Client', phone: '+7 900 000-00-00', email: 'client@example.test' },
    source: 'Avito', channel: undefined, interest: 'Квартира'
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
  const payload = { requestId: 'manual-req-2', requestType: 'purchase', contact: { name: 'Client', phone: '12345' } };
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
  const response = await handler({ method: 'POST', url: '/api/crm/leads', body: { requestId: 'manual-req-3', requestType: 'purchase', contact: { name: 'Client', phone: '123' } } });
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'contact_identity_conflict' });
});

test('buyer intake rejects non-purchase request types and legacy seller/rental fields', async () => {
  let writes = 0;
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead() { writes++; return {}; } },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  const base = { requestId: 'buyer-intake-guard', contact: { name: 'Client', phone: '12345' } };
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body: { ...base, requestType: 'sale' } })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body: { ...base, requestType: 'rental' } })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body: { ...base, requestType: 'purchase', interestType: 'sale' } })).status, 400);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body: base })).status, 400);
  assert.equal(writes, 0);
});


test('buyer matching read route passes trusted principal and returns requirement, shortlist and v2 suggestions', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get(p, id) { calls.push(['get', p.userId, p.role, id]); return { requirement: { city: 'Воронеж' }, items: [{ id: 'shortlist-1' }] }; },
    async suggest(p, id, options) { calls.push(['suggest', p.userId, p.role, id, options.limit]); return { requirement: { city: 'Воронеж' }, items: [{ id: 'property-1', project_name: 'ЖК Центр', unit_number: '10', developer_name: 'Застройщик', city: 'Воронеж', price: '10000000.00', currency: 'RUB', matchingV2: { disposition: 'qualified' }, matchingV2SqlMetrics: { internal: true }, matching_v2_sql_metrics: { internal: true }, applicable_count: 1 }] }; },
    async save() {}, async addProperty() {}, async updateItem() {}
  };
  const agent = harness({ buyerMatchingRepository });
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 200);
  assert.equal(response.body.requirement.city, 'Воронеж');
  assert.equal(response.body.shortlist[0].id, 'shortlist-1');
  assert.equal(response.body.suggestions[0].matchingV2.disposition, 'qualified');
  assert.deepEqual(Object.keys(response.body.suggestions[0]).sort(), ['city', 'currency', 'developer_name', 'id', 'matchingV2', 'price', 'project_name', 'unit_number']);
  assert.equal(response.body.suggestions[0].matchingV2SqlMetrics, undefined);
  assert.equal(response.body.suggestions[0].applicable_count, undefined);
  assert.deepEqual(calls, [['get', agentId, 'agent', leadId], ['suggest', agentId, 'agent', leadId, 20]]);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching?limit=500' })).status, 400);
});

test('buyer matching writes require CSRF verification and named capabilities', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get() { return null; }, async suggest() { return { requirement: null, items: [] }; },
    async save(p, id, body) { calls.push(['save', p.role, id, body.requestId]); return { requirement: { city: body.city }, items: [] }; },
    async addProperty(p, id, propertyId) { calls.push(['add', p.role, id, propertyId]); return { duplicate: false, item: { id: 'item-1' } }; },
    async updateItem(p, id, itemId, body) { calls.push(['update', p.role, id, itemId, body.status]); return { id: itemId, status: body.status }; }
  };
  const authorizeAction = async (_p, action) => ['buyer_requirement.update', 'buyer_shortlist.add', 'buyer_shortlist.update'].includes(action);
  const agent = harness({ buyerMatchingRepository, authorizeAction });
  const save = await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/buyer-requirement', body: { city: 'Воронеж', requestId: 'req-1' } });
  assert.equal(save.status, 200);
  const add = await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/shortlist', body: { propertyId: otherId, requestId: 'req-2' } });
  assert.equal(add.status, 201);
  const update = await agent.handler({ method: 'PATCH', url: '/api/crm/leads/' + leadId + '/shortlist/' + taskId, body: { status: 'presented' } });
  assert.equal(update.status, 200);
  assert.deepEqual(calls, [['save', 'agent', leadId, 'req-1'], ['add', 'agent', leadId, otherId], ['update', 'agent', leadId, taskId, 'presented']]);
  const noCsrf = harness({ buyerMatchingRepository, authorizeAction, verifyMutationRequest: async () => false });
  assert.equal((await noCsrf.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/buyer-requirement', body: { city: 'Воронеж' } })).status, 403);
  const denied = harness({ buyerMatchingRepository, authorizeAction: async () => false });
  assert.equal((await denied.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/shortlist', body: { propertyId: otherId } })).status, 403);
});

test('buyer matching rejects unsupported roles even when a repository is injected', async () => {
  const buyerMatchingRepository = {
    async get() { throw new Error('must_not_be_called'); }, async suggest() { throw new Error('must_not_be_called'); }
  };
  const admin = harness({ buyerMatchingRepository, resolvePrincipal: async () => ({ userId: otherId, role: 'admin', active: true }) });
  const response = await admin.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 403);
});


test('buyer matching returns not found for a lead outside the repository scope', async () => {
  const buyerMatchingRepository = {
    async get() { return null; },
    async suggest() { return null; }
  };
  const agent = harness({ buyerMatchingRepository });
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 404);
  assert.equal(response.body.error, 'not_found');
});

test('direct Buyer Matching API requests hide unassigned leads on reads and every mutation', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get(_principal, id) { calls.push(['get', id]); return null; },
    async suggest(_principal, id) { calls.push(['suggest', id]); return null; },
    async save(_principal, id) { calls.push(['save', id]); return null; },
    async addProperty(_principal, id) { calls.push(['addProperty', id]); return null; },
    async updateItem(_principal, id) { calls.push(['updateItem', id]); return null; }
  };
  const authorizeAction = async (_principal, action, resource) => {
    if (action === 'lead.read.assigned') return true;
    assert.ok(['buyer_requirement.update', 'buyer_shortlist.add', 'buyer_shortlist.update'].includes(action));
    assert.equal(resource?.resourceId, unassignedLeadId);
    return true;
  };
  const agent = harness({ buyerMatchingRepository, authorizeAction });
  const base = '/api/crm/leads/' + unassignedLeadId;
  const requests = [
    { method: 'GET', url: base + '/buyer-matching' },
    { method: 'POST', url: base + '/buyer-requirement', body: { city: 'Воронеж' } },
    { method: 'POST', url: base + '/shortlist', body: { propertyId: 'f8b0d1e2-1234-4234-9234-123456789abc' } },
    { method: 'PATCH', url: base + '/shortlist/' + taskId, body: { status: 'removed' } }
  ];

  for (const request of requests) {
    const response = await agent.handler(request);
    assert.equal(response.status, 404, request.method + ' ' + request.url + ' must not reveal an unassigned lead');
    assert.equal(response.body.error, 'not_found');
  }
  assert.deepEqual(calls, [
    ['get', unassignedLeadId], ['suggest', unassignedLeadId],
    ['save', unassignedLeadId], ['addProperty', unassignedLeadId], ['updateItem', unassignedLeadId]
  ]);
});


test('calendar list validates range and delegates trusted role scope to the repository', async () => {
  const { handler, calendarCalls } = harness({ authorizeAction: async (_p, action) => action === 'calendar.read' });
  const response = await handler({ method: 'GET', url: '/api/crm/calendar/events?from=2026-12-14T00%3A00%3A00.000Z&to=2026-12-21T00%3A00%3A00.000Z' });
  assert.equal(response.status, 200);
  assert.deepEqual(calendarCalls[0], ['list', agentId, {
    from: '2026-12-14T00:00:00.000Z', to: '2026-12-21T00:00:00.000Z', assigneeId: null
  }]);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/calendar/events?from=bad&to=2026-12-21' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/calendar/events?from=2026-12-14&to=2027-03-01' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: '/api/crm/calendar/events?from=2026-12-14&to=2026-12-21&assigneeId=' + otherId })).status, 403);
});

test('calendar create and update require CSRF protection, named capability and preserve replay HTTP status', async () => {
  const eventUrl = '/api/crm/calendar/events';
  const createBody = { leadId, startsAt: '2026-12-20T10:00:00Z', endsAt: '2026-12-20T11:00:00Z', title: 'Meeting', requestId: 'calendar-replay' };
  const denied = harness({ authorizeAction: async () => false });
  assert.equal((await denied.handler({ method: 'POST', url: eventUrl, body: createBody })).status, 403);
  const { handler, calendarCalls } = harness({ authorizeAction: async (_p, action) => ['calendar.event.create', 'calendar.event.update'].includes(action) });
  const created = await handler({ method: 'POST', url: eventUrl, body: createBody });
  assert.equal(created.status, 200, 'idempotent create replay must return HTTP 200');
  assert.equal(calendarCalls[0][0], 'create');
  const updated = await handler({ method: 'PATCH', url: eventUrl + '/' + taskId, body: { expectedVersion: 1, title: 'Updated', requestId: 'calendar-replay' } });
  assert.equal(updated.status, 200);
  assert.equal(calendarCalls[1][0], 'update');
  const noGuard = harness({ verifyMutationRequest: async () => false, authorizeAction: async () => true });
  assert.equal((await noGuard.handler({ method: 'POST', url: eventUrl, body: createBody })).status, 403);
});

test('calendar attendance and attendee response are separate protected commands', async () => {
  const { handler, calendarCalls } = harness({ authorizeAction: async (_p, action) => ['calendar.event.attendance', 'calendar.event.respond'].includes(action) });
  const attendance = await handler({ method: 'POST', url: '/api/crm/calendar/events/' + taskId + '/attendance', body: { expectedVersion: 2, attendanceResult: 'held', requestId: 'attendance-1' } });
  assert.equal(attendance.status, 200);
  assert.equal(calendarCalls[0][0], 'attendance');
  const response = await handler({ method: 'POST', url: '/api/crm/calendar/events/' + taskId + '/response', body: { response: 'accepted', requestId: 'response-1' } });
  assert.equal(response.status, 200);
  assert.equal(calendarCalls[1][0], 'response');
  assert.equal((await handler({ method: 'POST', url: '/api/crm/calendar/events/' + taskId + '/attendance', body: ['held'] })).status, 400);
});


test('showing feedback reads require calendar.read and writes require mutation integrity plus lead capability', async () => {
  const agent = harness({ authorizeAction: async (_p, action, resource) => action === 'calendar.read' || (action === 'interaction.record_and_followup' && resource?.resourceType === 'lead' && resource?.resourceId === leadId) });
  const eventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const propertyId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const list = await agent.handler({ method: 'GET', url: '/api/crm/calendar/events/' + eventId + '/property-feedback' });
  assert.equal(list.status, 200);
  assert.equal(agent.feedbackCalls[0][0], 'list');
  const deniedList = harness({ authorizeAction: async () => false, showingFeedbackRepository: { async list() { throw new Error('denied_feedback_read_reached_repository'); } } });
  assert.equal((await deniedList.handler({ method: 'GET', url: '/api/crm/calendar/events/' + eventId + '/property-feedback' })).status, 403);
  assert.equal(deniedList.feedbackCalls.length, 0);
  const body = { reaction: 'interested', notes: 'Подходит', idempotencyKey: 'feedback-http-001' };
  const denied = harness({ authorizeAction: async () => false });
  assert.equal((await denied.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/calendar-events/' + eventId + '/properties/' + propertyId + '/feedback', body })).status, 403);
  const created = await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/calendar-events/' + eventId + '/properties/' + propertyId + '/feedback', body });
  assert.equal(created.status, 201);
  assert.equal(agent.feedbackCalls[1][0], 'record');
  assert.equal(agent.feedbackCalls[1][2], leadId);
  assert.equal((await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/calendar-events/' + eventId + '/properties/' + propertyId + '/feedback?extra=1', body })).status, 400);
  const noCsrf = harness({ verifyMutationRequest: async () => false, authorizeAction: async () => true });
  assert.equal((await noCsrf.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/calendar-events/' + eventId + '/properties/' + propertyId + '/feedback', body })).status, 403);
});

test('interaction route accepts only a constrained reaction linked to a completed showing command', async () => {
  const calendarEventId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const { handler, crmCalls } = harness({
    leadRepository: {
      async getAssignedLead() { return { lead_id: leadId, contact_id: contactId }; }
    },
    authorizeAction: async (_p, action) => action === 'interaction.record_and_followup'
  });
  const body = {
    idempotencyKey: 'showing-feedback-http-1', channel: 'meeting', direction: 'outbound',
    occurredAt: '2026-12-14T12:00:00.000Z', outcome: 'interested', notes: 'Liked the layout',
    calendarEventId, nextTask: { title: 'Send alternative', dueAt: '2026-12-15T12:00:00.000Z' }
  };
  const response = await handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/interactions', body });
  assert.equal(response.status, 201);
  assert.equal(crmCalls[0].calendarEventId, calendarEventId);
  assert.equal(crmCalls[0].channel, 'meeting');

  const invalid = await handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/interactions', body: { ...body, idempotencyKey: 'showing-feedback-http-2', outcome: 'free-form' } });
  assert.equal(invalid.status, 400);
  assert.equal(crmCalls.length, 1);
});
