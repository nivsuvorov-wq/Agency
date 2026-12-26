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
  const historyCalls = [];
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
    async listInteractionsForAssignedLead(command) { historyCalls.push(command); return [{ id: 'interaction-history-1', channel: 'phone', direction: 'outbound', occurredAt: '2026-12-09T12:00:00.000Z', outcome: 'connected', notes: 'Scoped history note' }]; },
    ...overrides.crmRepository
  };
  return { calls, crmCalls, historyCalls, handler: createCrmHttpHandler({ resolvePrincipal: overrides.resolvePrincipal || (async () => principal), leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime: overrides.assignmentRuntime, buyerMatchingRepository: overrides.buyerMatchingRepository, authorizeAction: Object.hasOwn(overrides, 'authorizeAction') ? overrides.authorizeAction : (async (_principal, action) => ['lead.read.assigned', 'lead.read.agency'].includes(action)), verifyMutationRequest: overrides.verifyMutationRequest || (async () => true) }) };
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

test('interaction history is an assigned-agent lead-read subresource and denies managers/former agents', async () => {
  const actionCalls = [];
  const agent = harness({
    authorizeAction: async (p, action, resource) => {
      actionCalls.push({ role: p.role, action, resource });
      return action === 'lead.read.assigned';
    }
  });
  const cursorId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const cursorTime = '2026-12-09T12:00:00.000Z';
  const before = encodeURIComponent(cursorTime + '|' + cursorId);
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions?limit=20&before=' + before });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, [{
    id: 'interaction-history-1', channel: 'phone', direction: 'outbound',
    occurredAt: '2026-12-09T12:00:00.000Z', outcome: 'connected', notes: 'Scoped history note'
  }]);
  assert.deepEqual(agent.historyCalls, [{
    leadId, actorId: agentId, limit: 20,
    before: { occurredAt: cursorTime, interactionId: cursorId }
  }]);
  assert.deepEqual(actionCalls, [{
    role: 'agent', action: 'lead.read.assigned',
    resource: { resourceType: 'lead', resourceId: leadId }
  }]);

  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true })
  });
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions' })).status, 403);
  assert.equal(manager.historyCalls.length, 0, 'manager must not receive agent interaction notes');

  const denied = harness({ authorizeAction: async () => false });
  assert.equal((await denied.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions' })).status, 403);
  assert.equal(denied.historyCalls.length, 0, 'denied lead-read action must fail before history repository access');

  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions?limit=0' })).status, 400);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions?actorId=' + agentId })).status, 400);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/interactions?before=malformed' })).status, 400);
});

test('lead list and detail require role-specific D-05 actions before repository access', async () => {
  const agentSequence = [];
  const agent = harness({
    authorizeAction: async (p, action) => { agentSequence.push(['action', p.role, action]); return action === 'lead.read.assigned'; },
    leadRepository: {
      async listAssignedLeads() { agentSequence.push(['repository', 'list']); return []; },
      async getAssignedLead() { agentSequence.push(['repository', 'detail']); return { lead_id: leadId }; }
    }
  });
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads' })).status, 200);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId })).status, 200);
  assert.deepEqual(agentSequence, [
    ['action', 'agent', 'lead.read.assigned'], ['repository', 'list'],
    ['action', 'agent', 'lead.read.assigned'], ['repository', 'detail']
  ]);

  const managerSequence = [];
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (p, action) => { managerSequence.push(['action', p.role, action]); return action === 'lead.read.agency'; },
    leadRepository: {
      async listAllLeadsForManager() { managerSequence.push(['repository', 'list']); return []; },
      async getLeadForManager() { managerSequence.push(['repository', 'detail']); return { lead_id: unassignedLeadId }; }
    }
  });
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/leads' })).status, 200);
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/leads/' + unassignedLeadId })).status, 200);
  assert.deepEqual(managerSequence, [
    ['action', 'manager', 'lead.read.agency'], ['repository', 'list'],
    ['action', 'manager', 'lead.read.agency'], ['repository', 'detail']
  ]);

  for (const authorizeAction of [null, async () => false, async () => { throw new Error('policy_unavailable'); }]) {
    const denied = harness({ authorizeAction, leadRepository: {
      async listAssignedLeads() { throw new Error('repository_must_not_be_called'); },
      async getAssignedLead() { throw new Error('repository_must_not_be_called'); }
    } });
    assert.equal((await denied.handler({ method: 'GET', url: '/api/crm/leads' })).status, 403);
    assert.equal((await denied.handler({ method: 'GET', url: '/api/crm/leads/' + leadId })).status, 403);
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
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: { status: 'completed', actorId: agentId } })).status, 400,
    'task status command must reject caller-supplied identity and unknown fields');
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`, body: ['completed'] })).status, 400);
  assert.equal(calls.length, 1);
});

test('task cancellation requires its distinct named action and delegates only the cancelled transition', async () => {
  const { handler, calls } = harness({ authorizeAction: async (_principal, action, resource) => {
    assert.equal(action, 'task.status.cancel');
    assert.deepEqual(resource, { resourceType: 'task', resourceId: taskId });
    return true;
  } });
  const response = await handler({
    method: 'PATCH', url: `/api/crm/tasks/${taskId}/status`,
    body: { status: 'cancelled' }, requestId: 'req-cancel-1'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.at(-1), ['task-status', agentId, taskId, 'cancelled', { requestId: 'req-cancel-1' }]);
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

test('interaction route accepts an explicit no-next-action reason without creating a task', async () => {
  const { handler, crmCalls } = harness({
    leadRepository: {
      async getAssignedLead() { return { lead_id: leadId, contact_id: contactId }; }
    },
    crmRepository: {
      async recordInteractionAndCreateTask(command) {
        crmCalls.push(command);
        return { duplicate: false, interactionId: 'interaction-no-task', taskId: null };
      }
    },
    authorizeAction: async () => true
  });
  const response = await handler({
    method: 'POST',
    url: `/api/crm/leads/${leadId}/interactions`,
    body: {
      idempotencyKey: 'interaction-no-task-1',
      channel: 'phone', direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z',
      noNextActionReason: 'Клиент самостоятельно вернётся после согласования'
    }
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.item.taskId, null);
  assert.equal(crmCalls.length, 1);
  assert.equal(crmCalls[0].noNextActionReason, 'Клиент самостоятельно вернётся после согласования');
  assert.equal(Object.hasOwn(crmCalls[0], 'nextTask'), false);
});

test('interaction route rejects missing or conflicting next-action instructions', async () => {
  const { handler, crmCalls } = harness({ authorizeAction: async () => true });
  const base = {
    idempotencyKey: 'interaction-invalid-no-task',
    channel: 'phone', direction: 'outbound',
    occurredAt: '2026-12-09T12:00:00.000Z'
  };
  const missing = await handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/interactions`, body: base
  });
  assert.equal(missing.status, 400);
  const conflict = await handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/interactions`,
    body: { ...base, nextTask: { title: 'Call', dueAt: '2026-12-10T12:00:00.000Z' }, noNextActionReason: 'Not needed' }
  });
  assert.equal(conflict.status, 400);
  assert.equal(crmCalls.length, 0);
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

test('manager workload endpoint returns one aggregate and fails closed for agents or denied policy', async () => {
  const summary = { totalLeads: 3, unassignedLeads: 1, inactiveOwnerLeads: 0, openTasksForInactiveOwners: 2, agents: [{ id: agentId, openTasks: 3, overdueTasks: 1, dueTodayTasks: 2 }] };
  let reads = 0;
  const manager = harness({
    resolvePrincipal: async () => ({ userId: agentId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => action === 'lead.read.agency' || action === 'lead.assign',
    leadRepository: {
      async getManagerWorkloadSummary(p) {
        reads += 1;
        assert.equal(p.role, 'manager');
        return summary;
      }
    }
  });
  const response = await manager.handler({ method: 'GET', url: '/api/crm/workload' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { item: summary });
  assert.equal(reads, 1);
  assert.deepEqual((await manager.handler({ method: 'GET', url: '/api/crm/workload?limit=100' })).status, 400);

  const agent = harness();
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/workload' })).status, 403);

  const denied = harness({
    resolvePrincipal: async () => ({ userId: agentId, role: 'manager', active: true }),
    authorizeAction: async () => false,
    leadRepository: { async getManagerWorkloadSummary() { throw new Error('must_not_read'); } }
  });
  assert.equal((await denied.handler({ method: 'GET', url: '/api/crm/workload' })).status, 403);

  const directoryDenied = harness({
    resolvePrincipal: async () => ({ userId: agentId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => action === 'lead.read.agency',
    leadRepository: { async getManagerWorkloadSummary() { throw new Error('must_not_read_without_directory_permission'); } }
  });
  assert.equal((await directoryDenied.handler({ method: 'GET', url: '/api/crm/workload' })).status, 403,
    'manager without lead.assign must not receive the agent directory embedded in workload');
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
    async suggest(p, id, options) { calls.push(['suggest', p.userId, p.role, id, options.limit]); return { requirement: { city: 'Воронеж' }, items: [{ id: 'property-1', matchingV2: { disposition: 'qualified' } }] }; },
    async save() {}, async addProperty() {}, async updateItem() {}
  };
  const agent = harness({ buyerMatchingRepository });
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 200);
  assert.equal(response.body.requirement.city, 'Воронеж');
  assert.equal(response.body.shortlist[0].id, 'shortlist-1');
  assert.equal(response.body.suggestions[0].matchingV2.disposition, 'qualified');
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


test('lead qualification endpoint passes trusted actor and resource-scoped action to the command repository', async () => {
  const calls = [];
  const agent = harness({
    authorizeAction: async (principal, action, resource) => {
      calls.push(['authorize', principal.role, action, resource]);
      return action === 'lead.qualification.update';
    },
    crmRepository: {
      async updateLeadQualification(command) {
        calls.push(['repository', command]);
        return {
          lead_id: leadId,
          qualification_status: command.qualificationStatus,
          disqualification_reason: command.disqualificationReason,
          changed: true
        };
      }
    }
  });
  const response = await agent.handler({
    method: 'PATCH',
    url: '/api/crm/leads/' + leadId + '/qualification',
    requestId: 'server-request-qualification-1',
    body: { qualificationStatus: 'disqualified', disqualificationReason: 'Not an agency service' }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.item, {
    lead_id: leadId,
    qualification_status: 'disqualified',
    disqualification_reason: 'Not an agency service',
    changed: true
  });
  assert.deepEqual(calls, [
    ['authorize', 'agent', 'lead.qualification.update', { resourceType: 'lead', resourceId: leadId }],
    ['repository', {
      leadId, actorId: agentId, role: 'agent',
      qualificationStatus: 'disqualified',
      disqualificationReason: 'Not an agency service',
      requestId: 'server-request-qualification-1'
    }]
  ]);
});

test('manager qualification correction is allowed by the named action and remains a separate command', async () => {
  let command;
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => action === 'lead.qualification.update',
    crmRepository: { async updateLeadQualification(value) { command = value; return { lead_id: leadId, qualification_status: 'qualified', disqualification_reason: '', changed: true }; } }
  });
  const response = await manager.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    requestId: 'manager-correction-1',
    body: { qualificationStatus: 'qualified', disqualificationReason: '' }
  });
  assert.equal(response.status, 200);
  assert.equal(command.role, 'manager');
  assert.equal(command.actorId, otherId);
  assert.equal(command.qualificationStatus, 'qualified');
});

test('qualification endpoint rejects missing CSRF, denied action, malformed payload and unsupported methods before writes', async () => {
  let writes = 0;
  const common = {
    crmRepository: { async updateLeadQualification() { writes++; return { lead_id: leadId }; } },
    authorizeAction: async (_principal, action) => action === 'lead.qualification.update'
  };
  const noGuard = harness({ ...common, verifyMutationRequest: async () => false });
  assert.equal((await noGuard.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 403);
  const denied = harness({ ...common, authorizeAction: async () => false });
  assert.equal((await denied.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 403);
  const valid = harness(common);
  assert.equal((await valid.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification?force=true',
    body: { qualificationStatus: 'qualified' }
  })).status, 400);
  assert.equal((await valid.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified', status: 'closed' }
  })).status, 400);
  assert.equal((await valid.handler({
    method: 'POST', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 405);
  assert.equal(writes, 0);
});

test('qualification endpoint hides an unassigned lead from the agent', async () => {
  let writes = 0;
  const agent = harness({
    authorizeAction: async (_principal, action) => action === 'lead.qualification.update',
    crmRepository: { async updateLeadQualification() { writes++; return null; } }
  });
  const response = await agent.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  });
  assert.equal(response.status, 404);
  assert.equal(writes, 1, 'repository performs the authoritative assignment check');
});


test('lead qualification mutation requires CSRF, named permission and trusted scoped principal', async () => {
  const calls = [];
  const actionCalls = [];
  const crmRepository = {
    async updateLeadQualification(command) { calls.push(command); return { lead_id: leadId, qualification_status: command.qualificationStatus, disqualification_reason: command.disqualificationReason, changed: true }; }
  };
  const authorizeAction = async (p, action, resource) => {
    actionCalls.push({ role: p.role, action, resource });
    return action === 'lead.qualification.update' && ['agent', 'manager'].includes(p.role);
  };
  const agent = harness({ crmRepository, authorizeAction });
  const response = await agent.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    requestId: 'qualification-http-001',
    body: { qualificationStatus: 'disqualified', disqualificationReason: 'Не соответствует запросу' }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [{
    leadId, actorId: agentId, role: 'agent',
    qualificationStatus: 'disqualified',
    disqualificationReason: 'Не соответствует запросу',
    requestId: 'qualification-http-001'
  }], 'actor identity must come from the trusted principal, never request JSON');
  assert.deepEqual(actionCalls, [{
    role: 'agent', action: 'lead.qualification.update',
    resource: { resourceType: 'lead', resourceId: leadId }
  }]);

  const noCsrf = harness({ crmRepository, authorizeAction, verifyMutationRequest: async () => false });
  assert.equal((await noCsrf.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 403);
  const denied = harness({ crmRepository, authorizeAction: async () => false });
  assert.equal((await denied.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 403);
  const invalid = harness({ crmRepository, authorizeAction });
  assert.equal((await invalid.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'disqualified', disqualificationReason: '' }
  })).status, 400);
  const spoofedActor = harness({ crmRepository, authorizeAction });
  assert.equal((await spoofedActor.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified', actorId: otherId }
  })).status, 400, 'client-supplied actor identity is rejected');
  assert.equal(calls.length, 1, 'rejected requests must not reach the repository');
});

test('manager qualification corrections use the manager principal and do not accept unsupported roles', async () => {
  const calls = [];
  const crmRepository = {
    async updateLeadQualification(command) { calls.push(command); return { lead_id: leadId, qualification_status: command.qualificationStatus, disqualification_reason: '', changed: true }; }
  };
  const manager = harness({
    crmRepository,
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (p, action) => action === 'lead.qualification.update' && ['agent', 'manager'].includes(p.role)
  });
  const response = await manager.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    requestId: 'manager-qualification-001',
    body: { qualificationStatus: 'qualified', disqualificationReason: '' }
  });
  assert.equal(response.status, 200);
  assert.equal(calls[0].actorId, otherId);
  assert.equal(calls[0].role, 'manager');

  const admin = harness({
    crmRepository,
    resolvePrincipal: async () => ({ userId: otherId, role: 'admin', active: true }),
    authorizeAction: async () => true
  });
  assert.equal((await admin.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/qualification',
    body: { qualificationStatus: 'qualified' }
  })).status, 403);
});


test('qualification validation failures retain actionable reason without leaking repository details', async () => {
  const agent = harness({
    authorizeAction: async (_principal, action) => action === 'lead.qualification.update',
    crmRepository: {
      async updateLeadQualification() {
        throw Object.assign(new Error('disqualification_reason_required'), {
          code: 'KEY_CRM_VALIDATION_ERROR'
        });
      }
    }
  });
  const response = await agent.handler({
    method: 'PATCH',
    url: '/api/crm/leads/' + leadId + '/qualification',
    requestId: 'qualification-validation-1',
    body: { qualificationStatus: 'disqualified', disqualificationReason: '' }
  });
  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: 'disqualification_reason_required' });
});

test('operational lead status route requires CSRF, named action and trusted server request id', async () => {
  const calls = [];
  const agent = harness({
    authorizeAction: async (p, action, resource) => {
      calls.push(['authorize', p.role, action, resource]);
      return action === 'lead.status.start';
    },
    crmRepository: {
      async transitionLeadStatus(command) {
        calls.push(['repository', command]);
        return { lead_id: leadId, status: 'in_progress', lifecycle_version: 2, changed: true };
      }
    }
  });
  const response = await agent.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'server-status-request-1',
    body: { status: 'in_progress', expectedLifecycleVersion: 1 }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [
    ['authorize', 'agent', 'lead.status.start', { resourceType: 'lead', resourceId: leadId }],
    ['repository', {
      leadId, actorId: agentId, role: 'agent', status: 'in_progress',
      reason: '', expectedLifecycleVersion: 1, requestId: 'server-status-request-1'
    }]
  ]);

  const noCsrf = harness({
    verifyMutationRequest: async () => false,
    authorizeAction: async () => true,
    crmRepository: { async transitionLeadStatus() { throw new Error('must_not_write'); } }
  });
  assert.equal((await noCsrf.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'csrf-fail', body: { status: 'in_progress', expectedLifecycleVersion: 1 }
  })).status, 403);
});

test('status route enforces close reason, payload allowlist, version and role-specific named action', async () => {
  let command;
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    leadRepository: { async getLeadForManager(_p, id) { return { lead_id: id, status: 'in_progress' }; } },
    authorizeAction: async (_p, action) => action === 'lead.status.close',
    crmRepository: {
      async transitionLeadStatus(value) { command = value; return { lead_id: leadId, status: 'closed', lifecycle_version: 3, changed: true }; }
    }
  });
  const response = await manager.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'server-status-close-1',
    body: { status: 'closed', reason: 'Работа агентства завершена', expectedLifecycleVersion: 2 }
  });
  assert.equal(response.status, 200);
  assert.equal(command.actorId, otherId);
  assert.equal(command.role, 'manager');
  assert.equal(command.reason, 'Работа агентства завершена');

  const denied = harness({
    authorizeAction: async () => false,
    crmRepository: { async transitionLeadStatus() { throw new Error('must_not_write'); } }
  });
  assert.equal((await denied.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'denied', body: { status: 'closed', reason: 'done', expectedLifecycleVersion: 1 }
  })).status, 403);

  const malformed = harness({
    authorizeAction: async () => true,
    crmRepository: { async transitionLeadStatus() { throw new Error('must_not_write'); } }
  });
  assert.equal((await malformed.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'malformed', body: { status: 'closed', expectedLifecycleVersion: 1 }
  })).status, 400);
  assert.equal((await malformed.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'unknown-field', body: { status: 'in_progress', expectedLifecycleVersion: 1, actorId: otherId }
  })).status, 400);
  assert.equal((await malformed.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'no-version', body: { status: 'in_progress' }
  })).status, 400);
  assert.equal((await malformed.handler({
    method: 'POST', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'wrong-method', body: { status: 'in_progress', expectedLifecycleVersion: 1 }
  })).status, 405);
});

test('status route denies admin and refuses missing trusted request id', async () => {
  let writes = 0;
  const admin = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'admin', active: true }),
    authorizeAction: async () => true,
    crmRepository: { async transitionLeadStatus() { writes++; return {}; } }
  });
  assert.equal((await admin.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'admin', body: { status: 'in_progress', expectedLifecycleVersion: 1 }
  })).status, 403);
  const noRequestId = harness({
    authorizeAction: async () => true,
    crmRepository: { async transitionLeadStatus() { writes++; return {}; } }
  });
  assert.equal((await noRequestId.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    body: { status: 'in_progress', expectedLifecycleVersion: 1 }
  })).status, 503);
  assert.equal(writes, 0);
});

test('closed-lead reopen uses the manager-only reopen action, not the start action', async () => {
  const calls = [];
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    leadRepository: { async getLeadForManager(_p, id) { return { lead_id: id, status: 'closed' }; } },
    authorizeAction: async (_p, action) => { calls.push(action); return action === 'lead.status.reopen'; },
    crmRepository: { async transitionLeadStatus(command) {
      return { lead_id: command.leadId, status: 'in_progress', lifecycle_version: 4, changed: true };
    }}
  });
  const response = await manager.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'manager-reopen-route',
    body: { status: 'in_progress', reason: 'Повторное обращение', expectedLifecycleVersion: 3 }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, ['lead.status.reopen']);

  const agent = harness({
    leadRepository: { async getAssignedLead(_p, id) { return { lead_id: id, status: 'closed' }; } },
    authorizeAction: async (_p, action) => action === 'lead.status.start',
    crmRepository: { async transitionLeadStatus() { throw new Error('must_not_write'); } }
  });
  assert.equal((await agent.handler({
    method: 'PATCH', url: '/api/crm/leads/' + leadId + '/status',
    requestId: 'agent-reopen-route',
    body: { status: 'in_progress', reason: 'Попытка агента', expectedLifecycleVersion: 3 }
  })).status, 403);
});
