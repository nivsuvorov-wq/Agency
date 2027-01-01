import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrmHttpHandler, createAuthenticatedCrmHttpHandler } from '../src/crm-http.mjs';

const agentId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const otherId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const unassignedLeadId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'f8b0d1e2-1234-4234-9234-123456789abc';
const dealId = 'a8b0d1e2-1234-4234-9234-123456789abd';
const attachmentId = 'b8b0d1e2-1234-4234-9234-123456789abd';
const basisId = 'c8b0d1e2-1234-4234-9234-123456789abd';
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
  return { calls, crmCalls, handler: createCrmHttpHandler({ resolvePrincipal: overrides.resolvePrincipal || (async () => principal), leadRepository, taskRepository, contactRepository, crmRepository, assignmentRuntime: overrides.assignmentRuntime, buyerMatchingRepository: overrides.buyerMatchingRepository, realEstateCatalogRepository: overrides.realEstateCatalogRepository, financeReadModel: overrides.financeReadModel, financeRepository: overrides.financeRepository, attachmentRepository: overrides.attachmentRepository, authorizeAction: Object.hasOwn(overrides, 'authorizeAction') ? overrides.authorizeAction : (async (_principal, action) => ['lead.read.assigned', 'lead.read.agency'].includes(action)), verifyMutationRequest: overrides.verifyMutationRequest || (async () => true), logger: overrides.logger }) };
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

test('manager workload requires both manager actions before returning aggregate counts', async () => {
  const managerId = otherId;
  const sequence = [];
  const summary = {
    totalLeads: 12, unassignedLeads: 2, inactiveOwnerLeads: 1,
    openTasksForInactiveOwners: 3,
    agents: [{ id: agentId, displayName: 'Agent One', email: 'agent@example.test',
      total: 4, active: 3, qualified: 2, closed: 1,
      openTasks: 5, overdueTasks: 2, dueTodayTasks: 3 }]
  };
  const manager = harness({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => { sequence.push(['action', action]); return true; },
    leadRepository: {
      async getManagerWorkloadSummary(principal) {
        sequence.push(['repository', principal.userId]);
        return summary;
      }
    }
  });
  const response = await manager.handler({ method: 'GET', url: '/api/crm/workload' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { item: {
    totalLeads: 12, unassignedLeads: 2, inactiveOwnerLeads: 1,
    openTasksForInactiveOwners: 3,
    agents: [{ id: agentId, displayName: 'Agent One', total: 4, active: 3, qualified: 2, closed: 1,
      openTasks: 5, overdueTasks: 2, dueTodayTasks: 3 }]
  } });
  assert.deepEqual(sequence, [
    ['action', 'lead.read.agency'],
    ['action', 'lead.assign'],
    ['repository', managerId]
  ]);

  let repositoryCalls = 0;
  const deniedManager = harness({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => action === 'lead.read.agency',
    leadRepository: { async getManagerWorkloadSummary() { repositoryCalls++; return summary; } }
  });
  assert.equal((await deniedManager.handler({ method: 'GET', url: '/api/crm/workload' })).status, 403);
  assert.equal(repositoryCalls, 0);

  const agent = harness({
    authorizeAction: async () => { throw new Error('agent must be rejected before action policy'); },
    leadRepository: { async getManagerWorkloadSummary() { repositoryCalls++; return summary; } }
  });
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/workload' })).status, 403);
  assert.equal(repositoryCalls, 0);
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/workload?limit=10' })).status, 400);
  assert.equal((await manager.handler({ method: 'POST', url: '/api/crm/workload' })).status, 405);
});

test('contact detail is delegated to the contact-scoped repository; listing/search remains disabled', async () => {
  const { handler, calls } = harness();
  const response = await handler({ method: 'GET', url: `/api/crm/contacts/${leadId}` });
  assert.equal(response.status, 200);
  assert.deepEqual(calls.at(-1), ['contact-get', agentId, leadId]);
  assert.equal((await handler({ method: 'GET', url: `/api/crm/contacts/${leadId}?unexpected=1` })).status, 400);
  assert.equal(calls.length, 1, 'unsupported contact detail query parameters must be rejected before repository access');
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
  assert.equal((await handler({ method: 'PATCH', url: `/api/crm/tasks/${taskId}/status?unexpected=1`, body: { status: 'completed' }, requestId: 'req-http-query' })).status, 400);
  assert.equal((await handler({ method: 'GET', url: `/api/crm/tasks/${taskId}?unexpected=1` })).status, 400);
  assert.equal(calls.length, 1, 'unsupported task detail/status query parameters must be rejected before repository access');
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
  assert.equal((await handler({ method: 'GET', url: `/api/crm/leads/${leadId}/assignment?unexpected=1` })).status, 400);
  assert.equal(calls.length, 0, 'assignment preview must reject unsupported query parameters before runtime access');
  const preview = await handler({
    method: 'GET', url: `/api/crm/leads/${leadId}/assignment`, requestId: 'preview-1'
  });
  assert.equal(preview.status, 200);
  assert.equal(preview.body.item.leadVersion, 1);
  assert.deepEqual(calls[0], ['preview', 'preview-1', leadId]);

  assert.equal((await handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/assignment?unexpected=1`,
    body: { targetAgentId: otherId, expectedCurrentAssigneeId: null, expectedLeadVersion: 1, requestId: 'assignment-query-reject' }
  })).status, 400);
  assert.equal(calls.length, 1, 'assignment mutation must reject query parameters before runtime access');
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
  assert.equal((await handler({
    method: 'POST', url: `/api/crm/leads/${leadId}/interactions?unexpected=1`,
    body: { idempotencyKey: 'interaction-query-reject', channel: 'phone', direction: 'outbound', occurredAt: '2026-12-09T12:00:00.000Z', nextTask: { title: 'Follow up', dueAt: '2026-12-10T12:00:00.000Z' } }
  })).status, 400);
  assert.equal(calls.length, 0);
  assert.equal(crmCalls.length, 0, 'interaction mutation must reject query parameters before repository access');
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
  const routeChecks = harness();
  assert.equal((await routeChecks.handler({ method: 'GET', url: '/api/crm/leads?limit=20&unexpected=1' })).status, 400);
  assert.equal((await routeChecks.handler({ method: 'GET', url: '/api/crm/leads?limit=20&limit=30' })).status, 400);
  assert.equal((await routeChecks.handler({ method: 'GET', url: `/api/crm/leads/${leadId}?unexpected=1` })).status, 400);
  assert.equal((await routeChecks.handler({ method: 'GET', url: '/api/crm/tasks?limit=20&unexpected=1' })).status, 400);
  assert.equal((await routeChecks.handler({ method: 'GET', url: '/api/crm/tasks?limit=20&limit=30' })).status, 400);
  assert.equal(routeChecks.calls.length, 0, 'lead/task list and detail must reject unsupported or duplicate query parameters before repository access');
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


test('authenticated handler forwards the Buyer Matching repository to the CRM route factory', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get(principal, id) {
      calls.push(['get', principal.userId, id]);
      return { requirement: { property_type: 'apartment' }, items: [] };
    },
    async suggest(principal, id, options) {
      calls.push(['suggest', principal.userId, id, options]);
      return { requirement: { property_type: 'apartment' }, items: [] };
    }
  };
  const handler = createAuthenticatedCrmHttpHandler({
    resolveSession: async () => ({ userId: agentId, sessionIdHash: 'b'.repeat(64) }),
    loadUser: async () => ({ id: agentId, role: 'agent', active: true }),
    authorizeAction: async () => true,
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; }, async updateAssignedTaskStatus() { return null; } },
    buyerMatchingRepository
  });
  const response = await handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [
    ['get', agentId, leadId],
    ['suggest', agentId, leadId, { limit: 20 }]
  ]);
  assert.deepEqual(response.body.requirement, { property_type: 'apartment' });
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

test('manager assignable-agent directory response is explicitly allowlisted', async () => {
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: {},
    taskRepository: {},
    employeeDirectoryRepository: {
      async listAssignableAgents() {
        return [{
          id: agentId,
          display_name: 'Agent One',
          email: 'agent@example.test',
          phone: '+7 900 000-00-00',
          password_hash: 'must-not-cross-http',
          session_id_hash: 'must-not-cross-http'
        }];
      }
    },
    authorizeAction: async (_principal, action) => action === 'lead.assign'
  });
  const response = await handler({ method: 'GET', url: '/api/crm/agents?limit=100' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    items: [{ id: agentId, display_name: 'Agent One', email: 'agent@example.test' }]
  });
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

test('manual lead creation accepts only a UUID for an optional manager-selected initial agent', async () => {
  const managerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const selectedAgentId = 'd8b0d1e2-1234-4234-9234-123456789abc';
  const received = [];
  const handler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    manualLeadRepository: { async createLead(command) { received.push(command); return { duplicate: false }; } },
    verifyMutationRequest: async () => true,
    authorizeAction: async () => true
  });
  const body = {
    requestId: 'manual-explicit-assignee',
    requestType: 'purchase',
    contact: { name: 'Client', phone: '12345' },
    assignedAgentId: selectedAgentId
  };
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body })).status, 201);
  assert.equal(received[0].assignedAgentId, selectedAgentId);
  assert.equal((await handler({ method: 'POST', url: '/api/crm/leads', body: { ...body, assignedAgentId: 'not-a-uuid' } })).status, 400);
  assert.equal(received.length, 1, 'invalid selected recipient is rejected before repository access');

  const deniedHandler = createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    leadRepository: {}, taskRepository: {},
    manualLeadRepository: { async createLead(command) { received.push(command); return {}; } },
    verifyMutationRequest: async () => true,
    authorizeAction: async (_principal, action) => action === 'lead.create'
  });
  assert.equal((await deniedHandler({ method: 'POST', url: '/api/crm/leads', body })).status, 403,
    'explicit initial assignment additionally requires lead.assign');
  assert.equal(received.length, 1, 'unauthorized explicit assignment never reaches the repository');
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


test('buyer matching read route requires role-mapped lead-read action before repository access', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get(p, id) { calls.push(['get', p.userId, p.role, id]); return { requirement: { id: 'requirement-id', city: 'Воронеж', notes: 'Контекст', created_by: 'internal-actor' }, items: [{ id: 'shortlist-1', status: 'proposed', note: 'internal note', created_at: 'internal timestamp', property_id: 'internal-property', project_name: 'ЖК Центр', unit_number: '12', developer_name: 'Застройщик', city: 'Воронеж', price: 5000000, currency: 'RUB', property_status: 'available', availability_source_kind: 'manual', availability_source_label: 'Прайс', availability_checked_at: '2026-12-29T10:00:00Z' }] }; },
    async suggest(p, id, options) { calls.push(['suggest', p.userId, p.role, id, options.limit]); return { requirement: { city: 'Воронеж' }, items: [{ id: 'property-1', rooms: 2, matching_v2_sql_metrics: { internal: true }, matchingV2SqlMetrics: { internal: true }, matchingV2: { disposition: 'qualified' }, layout_url: 'private-layout' }] }; },
    async save() {}, async addProperty() {}, async updateItem() {}
  };
  const authorizedActions = [];
  const agent = harness({
    buyerMatchingRepository,
    authorizeAction: async (_principal, action) => { authorizedActions.push(action); return action === 'lead.read.assigned'; }
  });
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
  assert.equal(response.status, 200);
  assert.equal(response.body.requirement.city, 'Воронеж');
  assert.equal(response.body.requirement.notes, 'Контекст');
  assert.equal(response.body.requirement.created_by, undefined);
  assert.equal(response.body.requirement.id, undefined);
  assert.equal(response.body.shortlist[0].id, 'shortlist-1');
  assert.equal(response.body.shortlist[0].note, undefined);
  assert.equal(response.body.shortlist[0].created_at, undefined);
  assert.equal(response.body.shortlist[0].property_id, undefined);
  assert.equal(response.body.suggestions[0].matchingV2.disposition, 'qualified');
  assert.equal(response.body.suggestions[0].matchingV2SqlMetrics, undefined);
  assert.equal(response.body.suggestions[0].matching_v2_sql_metrics, undefined);
  assert.equal(response.body.suggestions[0].rooms, undefined);
  assert.equal(response.body.suggestions[0].layout_url, undefined);
  assert.deepEqual(authorizedActions, ['lead.read.assigned']);
  assert.deepEqual(calls, [['get', agentId, 'agent', leadId], ['suggest', agentId, 'agent', leadId, 20]]);
  assert.equal((await agent.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching?limit=500' })).status, 400);

  const managerActions = [];
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    buyerMatchingRepository,
    authorizeAction: async (_principal, action) => { managerActions.push(action); return action === 'lead.read.agency'; }
  });
  assert.equal((await manager.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' })).status, 200);
  assert.deepEqual(managerActions, ['lead.read.agency']);
});

test('buyer matching read fails closed when mapped lead-read action is missing, denied or throws', async () => {
  let repositoryCalls = 0;
  const buyerMatchingRepository = {
    async get() { repositoryCalls++; throw new Error('must_not_read'); },
    async suggest() { repositoryCalls++; throw new Error('must_not_read'); }
  };
  for (const authorizeAction of [undefined, async () => false, async () => { throw new Error('policy_unavailable'); }]) {
    const overrides = { buyerMatchingRepository };
    if (authorizeAction) overrides.authorizeAction = authorizeAction;
    else overrides.authorizeAction = null;
    const denied = harness(overrides);
    const response = await denied.handler({ method: 'GET', url: '/api/crm/leads/' + leadId + '/buyer-matching' });
    assert.equal(response.status, 403);
  }
  assert.equal(repositoryCalls, 0);
});
test('buyer matching mutation routes reject malformed envelopes, unknown keys and query parameters before repository access', async () => {
  let repositoryCalls = 0;
  const buyerMatchingRepository = {
    async save() { repositoryCalls++; return { requirement: {}, items: [] }; },
    async addProperty() { repositoryCalls++; return { duplicate: false, item: {} }; },
    async updateItem() { repositoryCalls++; return {}; }
  };
  const agent = harness({
    buyerMatchingRepository,
    authorizeAction: async () => true,
    verifyMutationRequest: async () => true
  });
  const requirementUrl = '/api/crm/leads/' + leadId + '/buyer-requirement';
  const shortlistUrl = '/api/crm/leads/' + leadId + '/shortlist';
  const itemUrl = shortlistUrl + '/' + taskId;

  for (const body of [null, [], 'not-an-object']) {
    assert.equal((await agent.handler({ method: 'POST', url: requirementUrl, body })).status, 400);
    assert.equal((await agent.handler({ method: 'POST', url: shortlistUrl, body })).status, 400);
    assert.equal((await agent.handler({ method: 'PATCH', url: itemUrl, body })).status, 400);
  }
  assert.equal((await agent.handler({ method: 'POST', url: requirementUrl + '?unexpected=1', body: { city: 'Воронеж' } })).status, 400);
  assert.equal((await agent.handler({ method: 'POST', url: shortlistUrl + '?unexpected=1', body: { propertyId: otherId } })).status, 400);
  assert.equal((await agent.handler({ method: 'PATCH', url: itemUrl + '?unexpected=1', body: { status: 'removed' } })).status, 400);
  assert.equal((await agent.handler({ method: 'POST', url: shortlistUrl, body: { propertyId: otherId, actorId: otherId } })).status, 400);
  assert.equal((await agent.handler({ method: 'PATCH', url: itemUrl, body: { status: 'removed', actorId: otherId } })).status, 400);
  for (const [url, method, body] of [
    [requirementUrl,'POST',{city:'Воронеж'}],
    [shortlistUrl,'POST',{propertyId:otherId}],
    [itemUrl,'PATCH',{status:'removed'}]
  ]) assert.equal((await agent.handler({method,url,body})).status,400,'mutation request ID is mandatory');
  assert.equal(repositoryCalls, 0, 'malformed Buyer Matching requests must not reach repository methods');
});

test('buyer matching writes require CSRF verification and named capabilities', async () => {
  const calls = [];
  const buyerMatchingRepository = {
    async get() { return null; }, async suggest() { return { requirement: null, items: [] }; },
    async save(p, id, body) {
      calls.push(['save', p.role, id, body.requestId]);
      return {
        requirement: {
          id: 'internal-requirement', city: body.city, notes: 'Контекст',
          created_by: 'internal-actor', updated_by: 'internal-actor',
          created_at: 'internal-created', updated_at: 'internal-updated'
        },
        items: [{
          id: 'shortlist-saved', status: 'proposed', note: 'private shortlist note',
          requirement_id: 'internal-requirement', property_id: 'internal-property',
          position: 4, created_by: 'internal-actor', updated_by: 'internal-actor',
          created_at: 'internal-created', updated_at: 'internal-updated',
          unit_number: '12', price: 5000000, currency: 'RUB', property_status: 'available',
          availability_source_kind: 'manual', availability_source_label: 'Прайс',
          availability_checked_at: '2026-12-29T10:00:00Z',
          project_name: 'ЖК Центр', city: 'Воронеж', developer_name: 'Застройщик'
        }]
      };
    },
    async addProperty(p, id, propertyId) {
      calls.push(['add', p.role, id, propertyId]);
      return { duplicate: false, item: {
        id: 'item-1', status: 'proposed', requirement_id: 'internal-requirement',
        property_id: 'internal-property', note: 'private shortlist note', position: 4,
        created_by: 'internal-actor', updated_by: 'internal-actor',
        created_at: '2026-12-29T10:00:00Z', updated_at: '2026-12-29T10:00:00Z'
      } };
    },
    async updateItem(p, id, itemId, body) {
      calls.push(['update', p.role, id, itemId, body.status]);
      return {
        id: itemId, status: body.status, requirement_id: 'internal-requirement',
        property_id: 'internal-property', note: 'private shortlist note', position: 4,
        created_by: 'internal-actor', updated_by: 'internal-actor',
        created_at: '2026-12-29T10:00:00Z', updated_at: '2026-12-29T10:00:00Z'
      };
    }
  };
  const authorizeAction = async (_p, action) => ['buyer_requirement.update', 'buyer_shortlist.add', 'buyer_shortlist.update'].includes(action);
  const agent = harness({ buyerMatchingRepository, authorizeAction });
  const save = await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/buyer-requirement', body: { city: 'Воронеж', requestId: 'req-1' } });
  assert.equal(save.status, 200);
  assert.deepEqual(save.body, {
    requirement: { city: 'Воронеж', notes: 'Контекст' },
    shortlist: [{
      id: 'shortlist-saved', status: 'proposed', unit_number: '12',
      price: 5000000, currency: 'RUB', property_status: 'available',
      availability_source_kind: 'manual', availability_source_label: 'Прайс',
      availability_checked_at: '2026-12-29T10:00:00Z',
      project_name: 'ЖК Центр', city: 'Воронеж', developer_name: 'Застройщик'
    }]
  });
  const add = await agent.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/shortlist', body: { propertyId: otherId, requestId: 'req-2' } });
  assert.equal(add.status, 201);
  assert.deepEqual(add.body, { duplicate: false, item: { id: 'item-1', status: 'proposed' } });
  const update = await agent.handler({ method: 'PATCH', url: '/api/crm/leads/' + leadId + '/shortlist/' + taskId, body: { status: 'presented', requestId: 'req-3' } });
  assert.equal(update.status, 200);
  assert.deepEqual(update.body, { item: { id: taskId, status: 'presented' } });
  assert.deepEqual(calls, [['save', 'agent', leadId, 'req-1'], ['add', 'agent', leadId, otherId], ['update', 'agent', leadId, taskId, 'presented']]);
  const noCsrf = harness({ buyerMatchingRepository, authorizeAction, verifyMutationRequest: async () => false });
  assert.equal((await noCsrf.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/buyer-requirement', body: { city: 'Воронеж' } })).status, 403);
  const denied = harness({ buyerMatchingRepository, authorizeAction: async () => false });
  assert.equal((await denied.handler({ method: 'POST', url: '/api/crm/leads/' + leadId + '/shortlist', body: { propertyId: otherId } })).status, 403);
});

test('buyer matching idempotency conflicts are returned as deterministic HTTP 409 responses', async () => {
  const conflict=Object.assign(new Error('buyer_command_payload_conflict'),{status:409,code:'KEY_BUYER_MATCHING_IDEMPOTENCY_CONFLICT'});
  const agent=harness({
    buyerMatchingRepository:{async save(){throw conflict;}},
    authorizeAction:async (_principal,action)=>action==='buyer_requirement.update'
  });
  const response=await agent.handler({
    method:'POST',url:'/api/crm/leads/'+leadId+'/buyer-requirement',
    body:{city:'Воронеж',requestId:'same-command-key'}
  });
  assert.equal(response.status,409);
  assert.deepEqual(response.body,{error:'buyer_command_payload_conflict'});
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


test('manager-only lead activity checks named permission and lead scope before reading', async () => {
  const sequence = [];
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => {
      sequence.push(['authorize', action]);
      return ['lead.read.agency', 'lead.activity.read.agency'].includes(action);
    },
    leadRepository: {
      async getLeadForManager(_principal, id) { sequence.push(['lead', id]); return id === unassignedLeadId ? { lead_id: id } : null; }
    },
    crmRepository: {
      async listLeadInteractionsForManager(_principal, id, options) {
        sequence.push(['timeline', id, options]);
        return [{ event_id: 'audit:1', event_type: 'interaction.recorded', title: 'Взаимодействие зафиксировано', channel: 'phone', direction: 'outbound', outcome: 'connected', task_status: null, occurred_at: '2026-12-26T10:00:00.000Z', actor_name: 'Manager' }];
      }
    }
  });
  assert.equal((await manager.handler({ method: 'GET', url: `/api/crm/leads/${unassignedLeadId}/interactions?limit=20&limit=10` })).status, 400);
  assert.deepEqual(sequence, [], 'duplicate interaction pagination keys must be rejected before authorization or repository access');
  const response = await manager.handler({ method: 'GET', url: `/api/crm/leads/${unassignedLeadId}/interactions?limit=20` });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body.items[0]).sort(), ['actor_name', 'channel', 'direction', 'event_id', 'event_type', 'occurred_at', 'outcome', 'task_status', 'title']);
  assert.equal(Object.hasOwn(response.body.items[0], 'notes'), false);
  assert.deepEqual(sequence, [
    ['authorize', 'lead.read.agency'],
    ['authorize', 'lead.activity.read.agency'],
    ['lead', unassignedLeadId],
    ['timeline', unassignedLeadId, { limit: 20 }]
  ]);
});

test('manager activity read fails closed before lead or activity repository access', async () => {
  for (const authorizeAction of [
    null,
    async (_principal, action) => action === 'lead.read.agency',
    async (_principal, action) => action === 'lead.read.agency' || action === 'interaction.read.agency',
    async (_principal, action) => {
      if (action === 'lead.activity.read.agency') throw new Error('policy_unavailable');
      return action === 'lead.read.agency';
    }
  ]) {
    const denied = harness({
      resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
      authorizeAction,
      leadRepository: {
        async getLeadForManager() { throw new Error('lead_repository_must_not_be_called'); }
      },
      crmRepository: {
        async listLeadInteractionsForManager() { throw new Error('activity_repository_must_not_be_called'); }
      }
    });
    const response = await denied.handler({ method: 'GET', url: `/api/crm/leads/${unassignedLeadId}/interactions` });
    assert.equal(response.status, 403);
  }
  for (const role of ['agent', 'admin', 'unknown']) {
    const deniedRole = harness({
      resolvePrincipal: async () => ({ userId: otherId, role, active: true }),
      authorizeAction: async () => true,
      leadRepository: { async getLeadForManager() { throw new Error('lead_repository_must_not_be_called'); } },
      crmRepository: { async listLeadInteractionsForManager() { throw new Error('activity_repository_must_not_be_called'); } }
    });
    const response = await deniedRole.handler({ method: 'GET', url: `/api/crm/leads/${unassignedLeadId}/interactions` });
    assert.equal(response.status, 403);
  }
});

test('lead relations endpoint delegates to role-scoped repository for agents and managers', async () => {
  const agent = harness({
    crmRepository: {
      async listLeadRelations(p, id) { return { lead_id: id, contact_name: p.role === 'agent' ? 'Client' : null, tasks: [] }; }
    }
  });
  const agentResponse = await agent.handler({ method: 'GET', url: `/api/crm/leads/${leadId}/relations` });
  assert.equal(agentResponse.status, 200);
  assert.equal(agentResponse.body.item.contact_name, 'Client');

  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    crmRepository: {
      async listLeadRelations(p, id) { return { lead_id: id, contact_name: null, tasks: [] }; }
    }
  });
  const managerResponse = await manager.handler({ method: 'GET', url: `/api/crm/leads/${unassignedLeadId}/relations` });
  assert.equal(managerResponse.status, 200);
  assert.equal(managerResponse.body.item.contact_name, null);
});

test('lead list returns a stable cursor for the next scoped page', async () => {
  const agent = harness({
    leadRepository: {
      async listAssignedLeads(_principal, options) {
        assert.deepEqual(options, { limit: 1, before: null });
        return [{ lead_id: leadId, received_at: '2026-12-26T10:00:00.000Z' }];
      }
    }
  });
  const response = await agent.handler({ method: 'GET', url: '/api/crm/leads?limit=1' });
  assert.equal(response.status, 200);
  assert.equal(response.body.nextCursor, '2026-12-26T10:00:00.000Z|' + leadId);
});


test('catalogue create and update require catalog.manage and mutation integrity before repository access', async () => {
  const developerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const sequence = [];
  const createBody = { requestId: 'catalog-create-1', name: 'Developer' };
  const updateBody = { requestId: 'catalog-update-1', expectedVersion: 3, name: 'Updated Developer' };
  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action) => { sequence.push(['action', action]); return action === 'catalog.manage'; },
    verifyMutationRequest: async () => { sequence.push(['integrity']); return true; },
    realEstateCatalogRepository: {
      async create(principal, kind, body) { sequence.push(['create', principal.role, kind, body]); return { id: developerId, name: body.name }; },
      async update(principal, kind, id, body) { sequence.push(['update', principal.role, kind, id, body]); return { id, name: body.name, version: 4 }; }
    }
  });

  const created = await manager.handler({ method: 'POST', url: '/api/crm/catalog/developers', body: createBody });
  assert.equal(created.status, 201);
  assert.deepEqual(created.body, { item: { id: developerId, name: 'Developer' } });
  const updated = await manager.handler({ method: 'PATCH', url: '/api/crm/catalog/developers/' + developerId, body: updateBody });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body, { item: { id: developerId, name: 'Updated Developer', version: 4 } });
  assert.deepEqual(sequence, [
    ['action', 'catalog.manage'], ['integrity'], ['create', 'manager', 'developers', createBody],
    ['action', 'catalog.manage'], ['integrity'], ['update', 'manager', 'developers', developerId, updateBody]
  ]);

  for (const [url, method, body] of [
    ['/api/crm/catalog/developers', 'POST', createBody],
    ['/api/crm/catalog/developers/' + developerId, 'PATCH', updateBody]
  ]) {
    let repositoryCalls = 0;
    let integrityCalls = 0;
    const denied = harness({
      resolvePrincipal: async () => ({ userId: agentId, role: 'agent', active: true }),
      authorizeAction: async () => false,
      verifyMutationRequest: async () => { integrityCalls++; return true; },
      realEstateCatalogRepository: {
        async create() { repositoryCalls++; },
        async update() { repositoryCalls++; }
      }
    });
    assert.equal((await denied.handler({ method, url, body })).status, 403);
    assert.equal(integrityCalls, 0, 'denied action must stop before mutation-integrity work');
    assert.equal(repositoryCalls, 0, 'denied action must stop before repository access');
  }

  for (const [url, method, body] of [
    ['/api/crm/catalog/developers', 'POST', createBody],
    ['/api/crm/catalog/developers/' + developerId, 'PATCH', updateBody]
  ]) {
    let repositoryCalls = 0;
    const rejectedIntegrity = harness({
      resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
      authorizeAction: async (_principal, action) => action === 'catalog.manage',
      verifyMutationRequest: async () => false,
      realEstateCatalogRepository: {
        async create() { repositoryCalls++; },
        async update() { repositoryCalls++; }
      }
    });
    assert.equal((await rejectedIntegrity.handler({ method, url, body })).status, 403);
    assert.equal(repositoryCalls, 0, 'rejected mutation integrity must stop before repository access');
  }

  let invalidQueryCalls = 0;
  const invalidQuery = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => { invalidQueryCalls++; return true; },
    realEstateCatalogRepository: { async create() { throw new Error('must_not_create'); }, async update() { throw new Error('must_not_update'); } }
  });
  assert.equal((await invalidQuery.handler({ method: 'POST', url: '/api/crm/catalog/developers?unexpected=1', body: createBody })).status, 400);
  assert.equal((await invalidQuery.handler({ method: 'PATCH', url: '/api/crm/catalog/developers/' + developerId + '?unexpected=1', body: updateBody })).status, 400);
  assert.equal(invalidQueryCalls, 0, 'unknown query keys must be rejected before action policy');
});

test('catalogue create and update fail closed when the named-action policy throws', async () => {
  const developerId = 'c8b0d1e2-1234-4234-9234-123456789abc';
  const createBody = { requestId: 'catalog-create-policy-error', name: 'Developer' };
  const updateBody = { requestId: 'catalog-update-policy-error', expectedVersion: 3, name: 'Updated Developer' };
  for (const [url, method, body] of [
    ['/api/crm/catalog/developers', 'POST', createBody],
    ['/api/crm/catalog/developers/' + developerId, 'PATCH', updateBody]
  ]) {
    let integrityCalls = 0;
    let repositoryCalls = 0;
    const handler = harness({
      resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
      authorizeAction: async () => { throw new Error('policy_unavailable'); },
      verifyMutationRequest: async () => { integrityCalls++; return true; },
      realEstateCatalogRepository: {
        async create() { repositoryCalls++; },
        async update() { repositoryCalls++; }
      }
    }).handler;
    const response = await handler({ method, url, body });
    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { error: 'crm_temporarily_unavailable' });
    assert.equal(integrityCalls, 0, 'policy failure must stop before mutation-integrity verification');
    assert.equal(repositoryCalls, 0, 'policy failure must stop before catalogue repository access');
  }
});

test('catalogue GET returns snapshot page totals and forwards the complete validated filter set', async () => {
  const calls = [];
  const { handler } = harness({
    authorizeAction: async (_principal, action) => action === 'catalog.read',
    realEstateCatalogRepository: {
      async listPage(p, kind, options) {
        calls.push({ userId: p.userId, role: p.role, kind, options });
        return { items: [{ id: 'property-1' }], total: 137 };
      }
    }
  });
  const response = await handler({
    method: 'GET',
    url: '/api/crm/catalog/properties?limit=50&offset=100&q=%D0%A1%D0%B5%D0%B2%D0%B5%D1%80%D0%BD%D1%8B%D0%B9&projectId=' + leadId + '&externalAvailability=available'
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    items: [{ id: 'property-1' }],
    total: 137,
    limit: 50,
    offset: 100
  });
  assert.deepEqual(calls, [{
    userId: agentId,
    role: 'agent',
    kind: 'properties',
    options: {
      limit: 50,
      offset: 100,
      query: 'Северный',
      projectId: leadId,
      developerId: null,
      status: null,
      externalAvailability: 'available'
    }
  }]);
});

test('catalogue GET rejects duplicate and unsupported pagination/filter query keys before repository access', async () => {
  let repositoryCalls = 0;
  const { handler } = harness({
    authorizeAction: async () => true,
    realEstateCatalogRepository: {
      async listPage() { repositoryCalls++; return { items: [], total: 0 }; }
    }
  });
  for (const url of [
    '/api/crm/catalog/properties?limit=20&offset=0&offset=50',
    '/api/crm/catalog/properties?limit=20&offset=-1',
    '/api/crm/catalog/properties?limit=20&offset=10001',
    '/api/crm/catalog/properties?limit=20&role=manager'
  ]) {
    assert.equal((await handler({ method: 'GET', url })).status, 400);
  }
  assert.equal(repositoryCalls, 0);
});


test('assignable-agent directory fails closed on policy denial and rejects invalid query keys before repository access', async () => {
  const managerId = otherId;
  let repositoryCalls = 0;
  let authorizationCalls = 0;
  const makeHandler = authorizeAction => createCrmHttpHandler({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }),
    leadRepository: { async listAssignedLeads() { return []; }, async getAssignedLead() { return null; } },
    taskRepository: { async listAssignedTasks() { return []; }, async getAssignedTask() { return null; } },
    employeeDirectoryRepository: {
      async listAssignableAgents() {
        repositoryCalls++;
        return [{ id: agentId, display_name: 'Agent One', email: 'agent@example.test' }];
      }
    },
    authorizeAction: async (_principal, action) => {
      authorizationCalls++;
      assert.equal(action, 'lead.assign');
      return authorizeAction();
    }
  });

  for (const invalidUrl of [
    '/api/crm/agents?role=manager',
    '/api/crm/agents?limit=10&limit=20'
  ]) {
    const response = await makeHandler(() => true)({ method: 'GET', url: invalidUrl });
    assert.equal(response.status, 400);
  }
  assert.equal(authorizationCalls, 0, 'invalid query must be rejected before policy evaluation');
  assert.equal(repositoryCalls, 0, 'invalid query must be rejected before directory access');

  for (const policyResult of [() => false, () => { throw new Error('policy_unavailable'); }]) {
    const response = await makeHandler(policyResult)({ method: 'GET', url: '/api/crm/agents?limit=20' });
    assert.equal(response.status, 403);
  }
  assert.equal(repositoryCalls, 0, 'policy denial or failure must not read the employee directory');
  assert.equal(authorizationCalls, 2);
});


test('unexpected CRM dependency failures return a generic 503 and emit bounded diagnostics', async () => {
  const events = [];
  const failure = Object.assign(new Error('password=secret SQL SELECT * FROM key_contacts'), { code: '08006' });
  const { handler } = harness({
    leadRepository: { async listAssignedLeads() { throw failure; } },
    logger: event => events.push(event)
  });
  const response = await handler({
    method: 'GET',
    url: '/api/crm/leads?limit=10',
    requestId: '4c4a4b7a-8d15-4f4a-9b43-0a0b0c0d0e0f'
  });
  assert.equal(response.status, 503);
  assert.deepEqual(response.body, { error: 'crm_temporarily_unavailable' });
  assert.equal(events.length, 1);
  assert.deepEqual(events[0], {
    event: 'crm_request_failed',
    requestId: '4c4a4b7a-8d15-4f4a-9b43-0a0b0c0d0e0f',
    method: 'GET',
    path: '/api/crm/leads',
    errorName: 'Error',
    errorCode: '08006'
  });
  assert.doesNotMatch(JSON.stringify(events), /password|secret|SELECT|key_contacts/);
});


test('interaction route accepts and forwards calendarEventId for a meeting follow-up', async () => {
  const calendarEventId = 'e8b0d1e2-1234-4234-9234-123456789abc';
  const { handler, crmCalls } = harness({
    leadRepository: { async getAssignedLead(_principal, id) { return { lead_id: id, contact_id: contactId }; } },
    authorizeAction: async () => true
  });
  const response = await handler({
    method: 'POST', url: '/api/crm/leads/' + leadId + '/interactions',
    body: {
      idempotencyKey: 'showing-followup-command', calendarEventId, channel: 'meeting', direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z', outcome: 'Interested in the property',
      nextTask: { title: 'Send property comparison', dueAt: '2026-12-10T12:00:00.000Z', priority: 'normal' }
    }
  });
  assert.equal(response.status, 201);
  assert.equal(crmCalls[0].calendarEventId, calendarEventId);
  assert.equal(crmCalls[0].channel, 'meeting');
  assert.equal(crmCalls[0].direction, 'outbound');

  const invalid = await handler({
    method: 'POST', url: '/api/crm/leads/' + leadId + '/interactions',
    body: {
      idempotencyKey: 'showing-followup-invalid', calendarEventId, channel: 'phone', direction: 'outbound',
      occurredAt: '2026-12-09T12:00:00.000Z', outcome: 'Interested in the property',
      nextTask: { title: 'Follow up', dueAt: '2026-12-10T12:00:00.000Z' }
    }
  });
  assert.equal(invalid.status, 400);
  assert.equal(crmCalls.length, 1);
});


test('manager deal-finance route reads and records a commission basis through trusted server state', async () => {
  const managerId = otherId;
  const sequence = [];
  const dealFinance = { deal: { id: leadId }, commissionBasis: null, expenses: [], movements: [] };
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    authorizeAction: async (_principal, action, resource) => {
      sequence.push(['authorize', action, resource?.resourceId ?? null]);
      return action === 'finance.deal.read' || action === 'finance.commission_basis.record';
    },
    verifyMutationRequest: async (_request, principal, requestId) => {
      sequence.push(['csrf', principal.userId, requestId]);
      return true;
    },
    financeReadModel: {
      async getDealFinance(query) {
        sequence.push(['read', query.actorId, query.dealId]);
        return dealFinance;
      }
    },
    financeRepository: {
      async recordCommissionBasis(command) {
        sequence.push(['write', command.actorId, command.dealId, command.idempotencyKey]);
        return { duplicate: false, commissionBasisId: taskId, dealId: leadId };
      }
    }
  });
  const read = await handler({ method: 'GET', url: '/api/crm/deals/' + leadId + '/finance' });
  assert.equal(read.status, 200);
  assert.deepEqual(read.body, { item: dealFinance });
  assert.deepEqual(sequence.slice(0, 2), [
    ['authorize', 'finance.deal.read', leadId], ['read', managerId, leadId]
  ]);

  const payload = {
    dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00',
    expectedCommissionConfirmed: false, evidenceRefs: [],
    partnerTermsVersionRef: 'terms-v3', idempotencyKey: 'finance-basis-1'
  };
  const write = await handler({ method: 'POST', url: '/api/crm/deals/' + leadId + '/finance/commission-basis', body: payload, requestId: 'finance-basis-1' });
  assert.equal(write.status, 201);
  assert.deepEqual(write.body, { item: { commissionBasisId: taskId, dealId: leadId, duplicate: false } });
  assert.deepEqual(sequence.slice(2), [
    ['csrf', managerId, 'finance-basis-1'],
    ['authorize', 'finance.commission_basis.record', leadId],
    ['write', managerId, leadId, 'finance-basis-1']
  ]);
});


test('deal finance read route denies an agent before accessing finance data', async () => {
  let reads = 0;
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: agentId, role: 'agent', active: true }),
    authorizeAction: async () => false,
    financeReadModel: { async getDealFinance() { reads += 1; return {}; } }
  });
  const response = await handler({ method: 'GET', url: '/api/crm/deals/' + leadId + '/finance' });
  assert.equal(response.status, 403);
  assert.equal(reads, 0);
});

test('deal commission basis route requires CSRF before authorization or repository access', async () => {
  const calls = [];
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    verifyMutationRequest: async () => { calls.push('csrf'); return false; },
    authorizeAction: async () => { calls.push('authorize'); return true; },
    financeRepository: { async recordCommissionBasis() { calls.push('write'); return {}; } }
  });
  const response = await handler({
    method: 'POST',
    url: '/api/crm/deals/' + leadId + '/finance/commission-basis',
    requestId: 'finance-csrf-denied',
    body: { dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00', idempotencyKey: 'finance-csrf-denied' }
  });
  assert.equal(response.status, 403);
  assert.deepEqual(calls, ['csrf']);
});

test('deal commission basis route rejects client-supplied actor and deal identity fields', async () => {
  let writes = 0;
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    financeRepository: { async recordCommissionBasis() { writes += 1; return {}; } }
  });
  const response = await handler({
    method: 'POST',
    url: '/api/crm/deals/' + leadId + '/finance/commission-basis',
    requestId: 'finance-unknown-fields',
    body: {
      dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00',
      actorId: agentId, dealId: unassignedLeadId, idempotencyKey: 'finance-unknown-fields'
    }
  });
  assert.equal(response.status, 400);
  assert.equal(writes, 0);
});

test('deal commission basis route maps exact idempotent replay to an accepted duplicate response', async () => {
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    financeRepository: {
      async recordCommissionBasis() {
        return { duplicate: true, commissionBasisId: taskId, dealId: leadId };
      }
    }
  });
  const response = await handler({
    method: 'POST',
    url: '/api/crm/deals/' + leadId + '/finance/commission-basis',
    requestId: 'finance-basis-replay',
    body: { dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00', idempotencyKey: 'finance-basis-replay' }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    item: { commissionBasisId: taskId, dealId: leadId, duplicate: true }
  });
});


test('deal commission basis endpoint accepts only an unconfirmed standard estimate without evidence claims', async () => {
  let writes = 0;
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    financeRepository: { async recordCommissionBasis() { writes += 1; return { duplicate: false, commissionBasisId: taskId, dealId: leadId }; } }
  });
  const base = { dealType: 'standard', currency: 'RUB', expectedCommission: '250000.00' };
  for (const patch of [
    { expectedCommissionConfirmed: true, evidenceRefs: ['unverified-document-ref'] },
    { evidenceRefs: ['unverified-document-ref'] },
    { dealType: 'own_client' },
    { expectedCommission: 250000 },
    { unexpectedField: 'not-allowed' }
  ]) {
    const response = await handler({
      method: 'POST', url: '/api/crm/deals/' + leadId + '/finance/commission-basis',
      requestId: 'finance-basis-boundary-' + writes, body: { ...base, idempotencyKey: 'finance-basis-boundary-' + writes, ...patch }
    });
    assert.equal(response.status, 400);
    assert.equal(writes, 0);
  }
  const accepted = await handler({
    method: 'POST', url: '/api/crm/deals/' + leadId + '/finance/commission-basis',
    requestId: 'finance-basis-provisional', body: { ...base, expectedCommissionConfirmed: false, evidenceRefs: [], idempotencyKey: 'finance-basis-provisional' }
  });
  assert.equal(accepted.status, 201);
  assert.equal(writes, 1);
});

test('manager records a deal-scoped actual commission receipt only after CSRF and named-action authorization', async () => {
  const sequence = [];
  const managerId = otherId;
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    verifyMutationRequest: async (_request, principal, requestId) => { sequence.push(['csrf', principal.userId, requestId]); return true; },
    authorizeAction: async (_principal, action, resource) => { sequence.push(['authorize', action, resource?.resourceId]); return action === 'finance.movement.record'; },
    financeRepository: { async recordMovement(command) { sequence.push(['write', command]); return { duplicate: false, movementId: taskId }; } }
  });
  const body = { movementDate: '2027-01-01', amount: '100000.00', currency: 'RUB', idempotencyKey: 'receipt-1' };
  const response = await handler({
    method: 'POST', url: '/api/crm/deals/' + leadId + '/finance/commission-receipts',
    requestId: 'receipt-request-1', body
  });
  assert.equal(response.status, 201);
  assert.deepEqual(response.body, { item: { movementId: taskId, dealId: leadId, duplicate: false } });
  assert.deepEqual(sequence, [
    ['csrf', managerId, 'receipt-request-1'],
    ['authorize', 'finance.movement.record', leadId],
    ['write', {
      actorId: managerId, dealId: leadId, idempotencyKey: 'receipt-1',
      movementDate: '2027-01-01', movementType: 'commission_receipt', direction: 'inflow',
      amount: '100000.00', currency: 'RUB', counterpartyRef: null, accountRef: null
    }]
  ]);
});

test('deal commission receipt route rejects agents and untrusted identity or movement fields before repository access', async () => {
  let writes = 0, integrityChecks = 0;
  const agent = harness({
    resolvePrincipal: async () => principal,
    verifyMutationRequest: async () => { integrityChecks++; return true; },
    authorizeAction: async () => true,
    financeRepository: { async recordMovement() { writes++; return {}; } }
  });
  const path = '/api/crm/deals/' + leadId + '/finance/commission-receipts';
  assert.equal((await agent.handler({ method: 'POST', url: path, body: {} })).status, 403);
  assert.equal(integrityChecks, 0, 'agents are denied before mutation protection and finance access');
  assert.equal(writes, 0);

  const manager = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    financeRepository: { async recordMovement() { writes++; return {}; } }
  });
  for (const patch of [
    { actorId: agentId }, { dealId: unassignedLeadId }, { movementType: 'other_inflow' },
    { direction: 'outflow' }, { amount: 100000 }, { unexpected: true }
  ]) {
    const response = await manager.handler({
      method: 'POST', url: path, requestId: 'receipt-invalid-' + writes,
      body: { movementDate: '2027-01-01', amount: '100000.00', currency: 'RUB', idempotencyKey: 'receipt-invalid-' + writes, ...patch }
    });
    assert.equal(response.status, 400);
    assert.equal(writes, 0);
  }
});

test('deal commission receipt reconciliation is deal-scoped, manager-only and evidence-backed', async () => {
  const sequence = [];
  const managerId = otherId;
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: managerId, role: 'manager', active: true }),
    verifyMutationRequest: async (_request, principal, requestId) => { sequence.push(['csrf', principal.userId, requestId]); return true; },
    authorizeAction: async (_principal, action, resource) => { sequence.push(['authorize', action, resource?.resourceId]); return action === 'finance.movement.reconcile'; },
    financeRepository: { async reconcileMovement(command) { sequence.push(['reconcile', command]); return { duplicate: false, movementId: taskId }; } }
  });
  const response = await handler({
    method: 'POST',
    url: '/api/crm/deals/' + leadId + '/finance/commission-receipts/' + taskId + '/reconcile',
    requestId: 'receipt-reconcile-request',
    body: { evidenceRef: 'synthetic-bank-row-2027-01-01-001' }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { item: { movementId: taskId, dealId: leadId, duplicate: false } });
  assert.deepEqual(sequence, [
    ['csrf', managerId, 'receipt-reconcile-request'],
    ['authorize', 'finance.movement.reconcile', leadId],
    ['reconcile', {
      actorId: managerId, movementId: taskId, dealId: leadId,
      evidenceRef: 'synthetic-bank-row-2027-01-01-001', requestId: 'receipt-reconcile-request'
    }]
  ]);
});


test('commission receipt route returns a conflict when clean same-deal attachment evidence is unavailable', async () => {
  const { handler } = harness({
    resolvePrincipal: async () => ({ userId: otherId, role: 'manager', active: true }),
    authorizeAction: async () => true,
    financeRepository: {
      async recordMovement() {
        throw Object.assign(new Error('commission_basis_evidence_attachment_required'), {
          code: 'KEY_FINANCE_COMMISSION_BASIS_EVIDENCE_ATTACHMENT_REQUIRED', status: 409
        });
      }
    }
  });
  const response = await handler({
    method: 'POST', url: '/api/crm/deals/' + leadId + '/finance/commission-receipts',
    requestId: 'receipt-without-clean-attachment', body: {
      movementDate: '2027-01-01', amount: '100000.00', currency: 'RUB',
      idempotencyKey: 'receipt-without-clean-attachment'
    },
    headers: { 'x-csrf-token': 'valid' }
  });
  assert.equal(response.status, 409);
  assert.deepEqual(response.body, { error: 'commission_basis_evidence_attachment_required' });
});

test('manager can confirm a commission basis only through the trusted attachment reference route',async()=>{
 const calls=[];
 const manager=harness({
  resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),
  authorizeAction:async(_p,action)=>action==='finance.commission_basis.record',
  financeRepository:{async confirmCommissionBasis(command){calls.push(command);return {duplicate:false,commissionBasisId:basisId,dealId};}}
 });
 const response=await manager.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/finance/commission-basis/confirm',requestId:'confirm-request-01',body:{commissionBasisId:basisId,attachmentId,idempotencyKey:'confirm-basis-01'}});
 assert.equal(response.status,201);
 assert.equal(response.body.item.commissionBasisId,basisId);
 assert.deepEqual(calls,[{actorId:otherId,dealId,commissionBasisId:basisId,attachmentId,idempotencyKey:'confirm-basis-01'}]);
});
test('manager commission evidence link route passes only trusted actor, deal and attachment identities',async()=>{
 const calls=[];
 const manager=harness({
  resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),
  authorizeAction:async(_p,action)=>action==='finance.commission_basis.record',
  attachmentRepository:{async linkCommissionBasisEvidence(principal,input){calls.push({principal,input});return {duplicate:false,commissionBasisId:basisId,attachmentId};}}
 });
 const response=await manager.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/attachments/'+attachmentId+'/commission-evidence',requestId:'link-request-01',body:{basisId,idempotencyKey:'link-basis-01'}});
 assert.equal(response.status,201);
 assert.equal(calls[0].principal.userId,otherId);
 assert.deepEqual(calls[0].input,{dealId,basisId,attachmentId,requestId:'link-request-01',idempotencyKey:'link-basis-01'});
});
test('agent cannot confirm or link commission evidence even when a repository is injected',async()=>{
 let called=false;
 const agent=harness({
  authorizeAction:async()=>true,
  financeRepository:{async confirmCommissionBasis(){called=true;}},
  attachmentRepository:{async linkCommissionBasisEvidence(){called=true;}}
 });
 const confirm=await agent.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/finance/commission-basis/confirm',requestId:'agent-confirm-01',body:{commissionBasisId:basisId,attachmentId,idempotencyKey:'agent-confirm-01'}});
 const link=await agent.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/attachments/'+attachmentId+'/commission-evidence',requestId:'agent-link-01',body:{basisId,idempotencyKey:'agent-link-01'}});
 assert.equal(confirm.status,403);
 assert.equal(link.status,403);
 assert.equal(called,false);
});

test('manager can revoke commission evidence with a controlled reason and trusted request id',async()=>{
 const calls=[];
 const manager=harness({
  resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),
  authorizeAction:async(_p,action)=>action==='finance.commission_basis.record',
  attachmentRepository:{async revokeCommissionBasisEvidence(principal,input){calls.push({principal,input});return {duplicate:false,commissionBasisId:basisId,attachmentId};}}
 });
 const response=await manager.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/attachments/'+attachmentId+'/commission-evidence/revoke',requestId:'revoke-request-01',body:{basisId,reasonCode:'replaced',idempotencyKey:'revoke-basis-01'}});
 assert.equal(response.status,201);
 assert.deepEqual(calls[0].input,{dealId,basisId,attachmentId,requestId:'revoke-request-01',idempotencyKey:'revoke-basis-01',reasonCode:'replaced'});
});

test('manager upload intent is deal-scoped and accepts only file metadata',async()=>{
 const calls=[];
 const manager=harness({resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),authorizeAction:async(_p,a)=>a==='finance.commission_basis.record',attachmentRepository:{async createUploadIntent(p,input){calls.push({p,input});return {attachment:{id:attachmentId,state:'pending'},upload:{url:'https://private.example/upload',expiresIn:120}};}}});
 const response=await manager.handler({method:'POST',url:'/api/crm/deals/'+dealId+'/attachments/upload-intents',requestId:'upload-intent-01',body:{filename:'commission.pdf',mediaType:'application/pdf',byteSize:1234,idempotencyKey:'upload-intent-01'}});
 assert.equal(response.status,201);
 assert.equal(calls[0].p.userId,otherId);
 assert.deepEqual(calls[0].input,{parentType:'deal',parentId:dealId,filename:'commission.pdf',mediaType:'application/pdf',byteSize:1234,idempotencyKey:'upload-intent-01'});
});
test('manager can request scan and review only through the attachment repository',async()=>{
 const calls=[];
 const manager=harness({resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),authorizeAction:async(_p,a)=>a==='finance.commission_basis.record',attachmentRepository:{
  async completeUpload(p,id){calls.push(['scan',p.userId,id]);return {id,state:'available',scanResult:'clean'};},
  async review(p,id,input){calls.push(['review',p.userId,id,input]);return {id,review_status:input.decision};}
 }});
 const scan=await manager.handler({method:'POST',url:'/api/crm/attachments/'+attachmentId+'/scan',requestId:'scan-request-01',body:{}});
 const review=await manager.handler({method:'POST',url:'/api/crm/attachments/'+attachmentId+'/review',requestId:'review-request-01',body:{decision:'approved'}});
 assert.equal(scan.status,200);
 assert.equal(review.status,200);
 assert.deepEqual(calls,[['scan',otherId,attachmentId],['review',otherId,attachmentId,{decision:'approved',note:null}]]);
});

test('deal attachment list delegates visibility to the principal-scoped repository',async()=>{
 const calls=[];
 const agent=harness({attachmentRepository:{async list(p,input){calls.push({p,input});return [{id:attachmentId,state:'available'}];}}});
 const response=await agent.handler({method:'GET',url:'/api/crm/deals/'+dealId+'/attachments?limit=10'});
 assert.equal(response.status,200);
 assert.equal(calls[0].p.userId,agentId);
 assert.deepEqual(calls[0].input,{parentType:'deal',parentId:dealId,limit:10});
});
test('attachment download URL is issued only through scoped repository authorization',async()=>{
 const calls=[];
 const agent=harness({attachmentRepository:{async createDownload(p,id){calls.push([p.userId,id]);return {url:'https://private.example/download',expiresIn:120};}}});
 const response=await agent.handler({method:'GET',url:'/api/crm/attachments/'+attachmentId+'/download'});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[[agentId,attachmentId]]);
});
test('manager review queue is manager-only and bounded',async()=>{
 const calls=[];
 const manager=harness({resolvePrincipal:async()=>({userId:otherId,role:'manager',active:true}),authorizeAction:async(_p,a)=>a==='finance.commission_basis.record',attachmentRepository:{async listReviewQueue(p,input){calls.push([p.userId,input]);return [];}}});
 const response=await manager.handler({method:'GET',url:'/api/crm/attachments/review-queue?limit=25'});
 assert.equal(response.status,200);
 assert.deepEqual(calls,[[otherId,{limit:25}]]);
});
