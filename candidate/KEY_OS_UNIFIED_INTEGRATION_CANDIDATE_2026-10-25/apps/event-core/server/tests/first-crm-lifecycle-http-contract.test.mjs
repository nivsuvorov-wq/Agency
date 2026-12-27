import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeyHttpServer } from '../src/http-server.mjs';
import { createCrmHttpHandler } from '../src/crm-http.mjs';

const managerId = 'a8b0d1e2-1234-4234-9234-123456789abc';
const agentId = 'c8b0d1e2-1234-4234-9234-123456789abc';
const leadId = 'b8b0d1e2-1234-4234-9234-123456789abc';
const contactId = 'f8b0d1e2-1234-4234-9234-123456789abc';
const taskId = 'd8b0d1e2-1234-4234-9234-123456789abc';
const interactionId = 'e8b0d1e2-1234-4234-9234-123456789abc';
const managerCookie = '__Host-key_os_session=' + 'M'.repeat(43);
const agentCookie = '__Host-key_os_session=' + 'A'.repeat(43);
const csrf = 'C'.repeat(43);

test('first CRM lifecycle crosses Event Core HTTP, trusted CRM handler and scoped repository contracts', async t => {
  const state = { lead: null, assigneeId: null, task: null, interaction: null, timeline: [] };
  const principalByCookie = new Map([
    [managerCookie, { userId: managerId, role: 'manager', active: true, authMethod: 'server-session', sessionIdHash: 'a'.repeat(64) }],
    [agentCookie, { userId: agentId, role: 'agent', active: true, authMethod: 'server-session', sessionIdHash: 'b'.repeat(64) }]
  ]);
  const resolvePrincipal = async request => {
    const principal = principalByCookie.get(request.headers?.cookie);
    if (!principal) throw Object.assign(new Error('unauthorized'), { status: 401 });
    return principal;
  };
  const authorizeAction = async (principal, action) => {
    if (action === 'lead.create') return principal.role === 'manager';
    if (action === 'interaction.record_and_followup') return principal.role === 'agent';
    if (action === 'task.status.complete') return principal.role === 'agent';
    if (action === 'lead.read.assigned') return principal.role === 'agent';
    if (action === 'task.read.visible') return principal.role === 'agent';
    return false;
  };
  const verifyMutationRequest = async (request, principal) => (
    request.headers?.origin === 'https://crm.local' &&
    request.headers?.['x-csrf-token'] === csrf &&
    principal.active === true
  );

  const leadRepository = {
    async getAssignedLead(principal, id) {
      return id === leadId && state.assigneeId === principal.userId
        ? { lead_id: leadId, contact_id: contactId, responsible_user_id: state.assigneeId }
        : null;
    },
    async listAssignedLeads() { return state.lead ? [state.lead] : []; },
    async getLeadForManager(_principal, id) { return id === leadId ? state.lead : null; },
    async listAllLeadsForManager() { return state.lead ? [state.lead] : []; }
  };
  const manualLeadRepository = {
    async createLead(command) {
      assert.equal(command.principal.userId, managerId);
      state.lead = {
        lead_id: leadId, contact_id: contactId, source: command.source,
        channel: command.channel, status: command.status || 'new'
      };
      state.timeline.push({
        event_id: 'audit:' + leadId, event_type: 'lead.created.manual',
        title: 'Создан лид'
      });
      return { duplicate: false, leadId, contactId };
    }
  };
  const assignmentRuntime = {
    async previewLeadReassignment(_request, id) {
      assert.equal(id, leadId);
      return { leadId, currentAssigneeId: state.assigneeId, leadVersion: state.assigneeId ? 2 : 1, tasks: [] };
    },
    async assignLead(_request, command) {
      assert.equal(command.leadId, leadId);
      assert.equal(command.targetAgentId, agentId);
      state.assigneeId = agentId;
      state.timeline.push({ event_id: 'audit:assignment-1', event_type: 'lead.assigned', title: 'Лид назначен' });
      return { duplicate: false, noOp: false, leadId, assigneeId: agentId, leadVersion: 2, changedTaskIds: [] };
    }
  };
  const crmRepository = {
    async recordInteractionAndCreateTask(command) {
      assert.equal(command.leadId, leadId);
      assert.equal(command.actorId, agentId);
      state.interaction = { id: interactionId, leadId, notes: command.notes };
      state.task = { id: taskId, leadId, assigned_to: command.nextTask.assignedTo, title: command.nextTask.title, status: 'open' };
      state.timeline.push(
        { event_id: 'interaction:' + interactionId, event_type: 'interaction.recorded', title: 'Взаимодействие' },
        { event_id: 'audit:' + taskId, event_type: 'task.created', title: 'Создана задача' }
      );
      return { duplicate: false, interactionId, taskId };
    }
  };
  const taskRepository = {
    async listAssignedTasks(principal) {
      return state.task && state.task.assigned_to === principal.userId ? [state.task] : [];
    },
    async getAssignedTask(principal, id) {
      return state.task && state.task.id === id && state.task.assigned_to === principal.userId ? state.task : null;
    },
    async updateAssignedTaskStatus(principal, id, status) {
      if (!state.task || state.task.id !== id || state.task.assigned_to !== principal.userId) return null;
      state.task.status = status;
      state.timeline.push({ event_id: 'audit:task-status-1', event_type: 'task.status_changed', title: 'Изменён статус задачи', task_status: status });
      return state.task;
    }
  };
  const timelineRepository = {
    async listLeadTimeline(principal, id) {
      assert.equal(principal.userId, agentId);
      if (id !== leadId || state.assigneeId !== agentId) return { items: [], hasMore: false, nextCursor: null };
      return { items: [...state.timeline].reverse(), hasMore: false, nextCursor: null };
    }
  };
  const crmHandler = createCrmHttpHandler({
    resolvePrincipal, authorizeAction, verifyMutationRequest,
    leadRepository, taskRepository, manualLeadRepository,
    assignmentRuntime, crmRepository, timelineRepository
  });
  const eventCore = createKeyHttpServer({
    ingress: async () => ({ status: 202, body: { ok: true } }),
    voiceTranscription: async () => ({ status: 501, body: { error: 'not_configured' } }),
    getVoicePrincipal: () => null,
    maxAudioBytes: 1024 * 1024,
    internalApiToken: 'synthetic-internal-token',
    employeeLoginHandler: async request => {
      const isAgent = request.body?.username === 'agent.one';
      const cookie = isAgent ? agentCookie : managerCookie;
      return { status: 200, body: { csrfToken: csrf }, headers: { 'set-cookie': cookie + '; Path=/; Secure; HttpOnly; SameSite=Lax' } };
    },
    crmHandler
  });
  await new Promise((resolve, reject) => {
    eventCore.once('error', reject);
    eventCore.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise(resolve => eventCore.close(resolve)));
  const base = 'http://127.0.0.1:' + eventCore.address().port;
  const login = async username => {
    const response = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { origin: 'https://crm.local', 'content-type': 'application/json' },
      body: JSON.stringify({ username, password: 'synthetic-only' })
    });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';', 1)[0];
  };
  const request = async (cookie, path, method = 'GET', body = undefined) => fetch(base + path, {
    method,
    headers: {
      origin: 'https://crm.local',
      cookie,
      ...(method === 'GET' ? {} : { 'x-csrf-token': csrf, 'content-type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });

  const managerSession = await login('manager.one');
  const created = await request(managerSession, '/api/crm/leads', 'POST', {
    requestId: 'acceptance-lead-001',
    requestType: 'purchase',
    contact: { name: 'Synthetic client', phone: '+70000000000', email: 'synthetic@example.test' },
    source: 'acceptance', channel: 'website', interest: 'Synthetic property inquiry', status: 'new'
  });
  assert.equal(created.status, 201);
  assert.deepEqual((await created.json()).item, { duplicate: false, leadId, contactId });

  const assigned = await request(managerSession, '/api/crm/leads/' + leadId + '/assignment', 'POST', {
    targetAgentId: agentId, expectedCurrentAssigneeId: null,
    expectedLeadVersion: 1, requestId: 'acceptance-assignment-001'
  });
  assert.equal(assigned.status, 201);
  assert.equal((await assigned.json()).item.assigneeId, agentId);

  const agentSession = await login('agent.one');
  const interaction = await request(agentSession, '/api/crm/leads/' + leadId + '/interactions', 'POST', {
    idempotencyKey: 'acceptance-interaction-001', channel: 'phone', direction: 'outbound',
    occurredAt: '2026-12-12T10:00:00.000Z', outcome: 'connected', notes: 'Synthetic acceptance interaction',
    nextTask: { title: 'Call client back', description: 'Synthetic follow-up', dueAt: '2026-12-13T10:00:00.000Z', priority: 'normal' }
  });
  assert.equal(interaction.status, 201);
  assert.equal((await interaction.json()).item.taskId, taskId);

  const completed = await request(agentSession, '/api/crm/tasks/' + taskId + '/status', 'PATCH', { status: 'completed' });
  assert.equal(completed.status, 200);
  assert.equal((await completed.json()).item.status, 'completed');

  const timeline = await request(agentSession, '/api/crm/leads/' + leadId + '/timeline');
  assert.equal(timeline.status, 200);
  const timelineBody = await timeline.json();
  assert.deepEqual(timelineBody.items.map(item => item.event_type), [
    'task.status_changed', 'task.created', 'interaction.recorded', 'lead.assigned', 'lead.created.manual'
  ]);
});
