import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const appRoot = fileURLToPath(new URL('../..', import.meta.url));
const serverPath = fileURLToPath(new URL('../../src/server.mjs', import.meta.url));
const leadId = '123e4567-e89b-42d3-a456-426614174000';
const agentId = '223e4567-e89b-42d3-a456-426614174000';
const agentTwoId = '323e4567-e89b-42d3-a456-426614174001';
const createdLeadId = '523e4567-e89b-42d3-a456-426614174000';
const managerSession = 'M'.repeat(43);
const agentSession = 'A'.repeat(43);
const agentTwoSession = 'B'.repeat(43);
const managerCsrf = 'm'.repeat(43);
const agentCsrf = 'a'.repeat(43);
const agentTwoCsrf = 'b'.repeat(43);
const sessions = new Map([
  [managerSession, { role: 'manager', csrf: managerCsrf, id: 'manager-id' }],
  [agentSession, { role: 'agent', csrf: agentCsrf, id: agentId }],
  [agentTwoSession, { role: 'agent', csrf: agentTwoCsrf, id: agentTwoId }]
]);
const interactions = [];
const interactionWrites = [];
const assignmentWrites = [];
const manualLeadWrites = [];
const qualificationWrites = [];
const buyerRequirementWrites = [];
const shortlistWrites = [];
const buyerPropertyId = '823e4567-e89b-42d3-a456-426614174000';
const buyerShortlistItemId = '923e4567-e89b-42d3-a456-426614174000';
let buyerRequirement = null;
const buyerShortlist = [];
const tasks = [{ id: '723e4567-e89b-42d3-a456-426614174000', title: 'PRIVATE INACTIVE TASK', status: 'open', priority: 'normal', due_at: '2026-12-27T12:00:00.000Z', assigned_to: 'manager-id', created_at: '2026-12-25T10:00:00.000Z', lead_id: null, assignment_version: 1 }];

const lead = {
  lead_id: leadId,
  request_type: 'purchase',
  status: 'new',
  qualification_status: 'pending',
  disqualification_reason: '',
  source: 'Browser acceptance fixture',
  channel: 'website',
  interest: 'Квартира, две комнаты',
  contact_name: 'Browser Acceptance Buyer',
  contact_phone: '+7 900 000-00-01',
  contact_email: 'client.browser@example.test',
  responsible_user_id: null,
  received_at: '2026-12-25T10:00:00.000Z',
  next_action: null,
  next_action_at: null,
  version: 1
};
const leads = [lead];
const agent = { id: agentId, display_name: 'Агент Browser', email: 'agent.browser@example.test', status: 'active' };
const agentTwo = { id: agentTwoId, display_name: 'Агент Browser Two', email: 'agent.two.browser@example.test', status: 'active' };

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}
function sessionFor(req) {
  const cookie = String(req.headers.cookie || '').split(';').map(x => x.trim())
    .find(x => x.startsWith('__Host-key_os_session='));
  return cookie ? sessions.get(cookie.slice('__Host-key_os_session='.length)) || null : null;
}
async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server.address().port;
}
async function freePort() {
  const server = net.createServer();
  const port = await listen(server);
  await new Promise(resolve => server.close(resolve));
  return port;
}

const upstream = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const body = req.method === 'GET' ? null : await readJson(req);

    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const isManager = body.username === 'manager.one' && body.password === 'manager-test-password';
      const isAgent = body.username === 'agent.one' && body.password === 'agent-test-password';
      const isAgentTwo = body.username === 'agent.two' && body.password === 'agent-two-test-password';
      if (!isManager && !isAgent && !isAgentTwo) return sendJson(res, 401, { error: 'invalid_credentials' });
      const token = isManager ? managerSession : isAgent ? agentSession : agentTwoSession;
      const csrf = isManager ? managerCsrf : isAgent ? agentCsrf : agentTwoCsrf;
      return sendJson(res, 200, { csrfToken: csrf }, {
        'set-cookie': '__Host-key_os_session=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax'
      });
    }

    const session = sessionFor(req);
    if (!session) return sendJson(res, 401, { error: 'unauthorized' });

    if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
      if (req.headers['x-csrf-token'] !== session.csrf) return sendJson(res, 403, { error: 'mutation_request_rejected' });
      return sendJson(res, 200, { ok: true }, {
        'set-cookie': '__Host-key_os_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax'
      });
    }
    if (req.headers.origin !== 'https://crm.local') return sendJson(res, 403, { error: 'origin_rejected' });
    if (req.method !== 'GET' && req.headers['x-csrf-token'] !== session.csrf) {
      return sendJson(res, 403, { error: 'mutation_request_rejected' });
    }

    if (url.pathname === '/api/crm/me' && req.method === 'GET') {
      return sendJson(res, 200, { user: { id: session.id, role: session.role } });
    }
    if (url.pathname === '/api/crm/workload' && req.method === 'GET') {
      if (session.role !== 'manager') return sendJson(res, 403, { error: 'forbidden' });
      const openTasks = tasks.filter(item => item.status === 'open');
      const activeAgents = [agent, agentTwo];
      return sendJson(res, 200, { item: {
        totalLeads: leads.length,
        unassignedLeads: leads.filter(item => item.responsible_user_id === null).length,
        inactiveOwnerLeads: 0,
        openTasksForInactiveOwners: openTasks.filter(item => !activeAgents.some(owner => owner.id === item.assigned_to)).length,
        agents: activeAgents.map(owner => {
          const assigned = leads.filter(item => item.responsible_user_id === owner.id);
          const agentTasks = openTasks.filter(item => item.assigned_to === owner.id && item.lead_id);
          return {
            id: owner.id, displayName: owner.display_name, email: owner.email,
            total: assigned.length,
            active: assigned.filter(item => item.status !== 'closed').length,
            qualified: assigned.filter(item => item.qualification_status === 'qualified').length,
            closed: assigned.filter(item => item.status === 'closed').length,
            openTasks: agentTasks.length, overdueTasks: 0, dueTodayTasks: 0
          };
        })
      } });
    }
    if (url.pathname === '/api/crm/leads' && req.method === 'GET') {
      const visible = leads.filter(item => session.role === 'manager' || item.responsible_user_id === session.id);
      return sendJson(res, 200, { items: visible, nextCursor: null });
    }
    if (url.pathname === '/api/crm/leads' && req.method === 'POST' && session.role === 'manager') {
      if (!body.requestId || body.requestType !== 'purchase' || !body.contact?.name || (!body.contact.phone && !body.contact.email)) {
        return sendJson(res, 400, { error: 'invalid_lead_payload' });
      }
      manualLeadWrites.push(body);
      leads.push({
        lead_id: createdLeadId, request_type: 'purchase', status: 'new',
        source: body.source || 'Manual', channel: body.channel || '',
        interest: body.interest || '', contact_name: body.contact.name,
        contact_phone: body.contact.phone || '', contact_email: body.contact.email || '',
        responsible_user_id: null, received_at: new Date().toISOString(), version: 1
      });
      return sendJson(res, 201, { item: { duplicate: false, leadId: createdLeadId, contactId: '623e4567-e89b-42d3-a456-426614174000' } });
    }
    if (url.pathname === '/api/crm/leads/' + leadId && req.method === 'GET') {
      if (session.role !== 'manager' && lead.responsible_user_id !== session.id) return sendJson(res, 404, { error: 'not_found' });
      return sendJson(res, 200, { item: lead });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/qualification' && req.method === 'PATCH') {
      if (!['agent', 'manager'].includes(session.role) ||
          (session.role === 'agent' && lead.responsible_user_id !== session.id)) {
        return sendJson(res, 404, { error: 'not_found' });
      }
      if (!['pending', 'qualified', 'disqualified'].includes(body.qualificationStatus) ||
          typeof body.disqualificationReason !== 'string' ||
          body.disqualificationReason.length > 500 ||
          (body.qualificationStatus === 'disqualified' && !body.disqualificationReason.trim()) ||
          (body.qualificationStatus !== 'disqualified' && body.disqualificationReason.trim())) {
        return sendJson(res, 400, { error: 'invalid_qualification_payload' });
      }
      qualificationWrites.push({ role: session.role, ...body });
      lead.qualification_status = body.qualificationStatus;
      lead.disqualification_reason = body.disqualificationReason.trim();
      return sendJson(res, 200, { item: {
        lead_id: leadId,
        qualification_status: lead.qualification_status,
        disqualification_reason: lead.disqualification_reason,
        changed: true
      } });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/interactions' && req.method === 'GET') {
      if (session.role !== 'agent' || lead.responsible_user_id !== session.id) return sendJson(res, 404, { error: 'not_found' });
      const limit = Number(url.searchParams.get('limit') || 50);
      const before = url.searchParams.get('before');
      const ordered = interactions.map((item, index) => {
        const id = item.id || '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0');
        return {
          id, channel: item.channel, direction: item.direction, occurredAt: item.occurredAt,
          outcome: item.outcome, notes: item.notes, createdAt: new Date().toISOString(),
          cursor: item.occurredAt + '|' + id
        };
      }).sort((left, right) => right.occurredAt.localeCompare(left.occurredAt) || right.id.localeCompare(left.id));
      const start = before ? ordered.findIndex(item => item.cursor === before) + 1 : 0;
      const items = ordered.slice(Math.max(0, start), Math.max(0, start) + limit);
      return sendJson(res, 200, { items });
    }
    if (url.pathname === '/api/crm/agents' && req.method === 'GET' && session.role === 'manager') {
      return sendJson(res, 200, { items: [agent, agentTwo], nextCursor: null });
    }
    if (url.pathname === '/api/crm/tasks' && req.method === 'GET' && session.role === 'agent') {
      return sendJson(res, 200, { items: tasks.filter(item => item.assigned_to === session.id), nextCursor: null });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/buyer-matching' && req.method === 'GET') {
      if (!['agent', 'manager'].includes(session.role) || (session.role === 'agent' && lead.responsible_user_id !== session.id)) return sendJson(res, 404, { error: 'not_found' });
      const suggestions = buyerRequirement ? [{
        id: buyerPropertyId, project_name: 'Тестовый ЖК', unit_number: '42', developer_name: 'Тестовый застройщик',
        city: buyerRequirement.city || 'Воронеж', price: '6500000.00', currency: 'RUB',
        matchingV2: { disposition: 'qualified', coveragePercent: 100, preferenceScore: 100, dataConfidence: 'high',
          criteria: [{ key: 'city', label: 'Город', status: 'match', explanation: 'Город совпадает.' }] }
      }] : [];
      return sendJson(res, 200, { requirement: buyerRequirement, shortlist: buyerShortlist, suggestions });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/buyer-requirement' && req.method === 'POST') {
      if (!['agent', 'manager'].includes(session.role) || (session.role === 'agent' && lead.responsible_user_id !== session.id)) return sendJson(res, 404, { error: 'not_found' });
      buyerRequirementWrites.push({ role: session.role, ...body });
      buyerRequirement = {
        city: body.city, districts: body.districts, budget_min: body.budgetMin, budget_max: body.budgetMax,
        rooms_min: body.roomsMin, rooms_max: body.roomsMax, area_min_sqm: body.areaMinSqm, area_max_sqm: body.areaMaxSqm,
        property_type: body.propertyType, property_type_explicit: body.propertyTypeExplicit,
        mortgage_preferred: body.mortgagePreferred, payment_methods: body.paymentMethods,
        desired_move_in: body.desiredMoveIn, criterion_importance: body.criterionImportance, notes: body.notes
      };
      return sendJson(res, 200, { requirement: buyerRequirement, shortlist: buyerShortlist });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/shortlist' && req.method === 'POST') {
      if (!['agent', 'manager'].includes(session.role) || (session.role === 'agent' && lead.responsible_user_id !== session.id)) return sendJson(res, 404, { error: 'not_found' });
      if (!buyerRequirement || body.propertyId !== buyerPropertyId) return sendJson(res, 422, { error: 'buyer_requirement_required' });
      shortlistWrites.push({ role: session.role, ...body });
      buyerShortlist.push({ id: buyerShortlistItemId, property_id: buyerPropertyId, status: 'proposed',
        project_name: 'Тестовый ЖК', unit_number: '42', developer_name: 'Тестовый застройщик', city: 'Воронеж',
        price: '6500000.00', currency: 'RUB' });
      return sendJson(res, 201, { item: buyerShortlist[0] });
    }
    const shortlistUpdate = url.pathname.match(new RegExp('^/api/crm/leads/' + leadId + '/shortlist/([0-9a-f-]+)
    if (url.pathname === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'GET' && session.role === 'manager') {
      return sendJson(res, 200, {
        item: {
          leadId, currentAssigneeId: lead.responsible_user_id, leadVersion: lead.version,
          tasks: tasks.filter(item => item.lead_id === leadId && item.status === 'open')
            .map(item => ({
              taskId: item.id, assignedTo: item.assigned_to, dueAt: item.due_at,
              priority: item.priority, taskVersion: item.assignment_version
            }))
        }
      });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'POST' && session.role === 'manager') {
      const currentAssigneeId = lead.responsible_user_id || null;
      const target = [agent, agentTwo].find(item => item.id === body.targetAgentId);
      const openTasks = tasks.filter(item => item.lead_id === leadId && item.status === 'open')
        .sort((a, b) => a.id.localeCompare(b.id));
      if (body.expectedCurrentAssigneeId !== currentAssigneeId ||
          body.expectedLeadVersion !== lead.version || !target ||
          (currentAssigneeId && (!body.reason || !body.reason.trim())) ||
          !Array.isArray(body.taskHandoffs) || body.taskHandoffs.length !== openTasks.length) {
        return sendJson(res, 409, { error: 'KEY_ASSIGNMENT_CONFLICT' });
      }
      for (const task of openTasks) {
        const handoff = body.taskHandoffs.find(item => item.taskId === task.id);
        const recipient = [agent, agentTwo].find(item => item.id === handoff?.newAssigneeId);
        if (!handoff || handoff.expectedAssigneeId !== task.assigned_to ||
            handoff.expectedVersion !== task.assignment_version || !recipient) {
          return sendJson(res, 409, { error: 'KEY_ASSIGNMENT_CONFLICT' });
        }
      }
      assignmentWrites.push(body);
      const changedTaskIds = [];
      for (const handoff of body.taskHandoffs) {
        const task = openTasks.find(item => item.id === handoff.taskId);
        if (task.assigned_to !== handoff.newAssigneeId) {
          task.assigned_to = handoff.newAssigneeId;
          task.assignment_version += 1;
          changedTaskIds.push(task.id);
        }
      }
      lead.responsible_user_id = target.id;
      lead.version += 1;
      return sendJson(res, 201, { item: {
        leadId, responsibleUserId: target.id, assigneeId: target.id,
        leadVersion: lead.version, changedTaskIds
      } });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/interactions' && req.method === 'POST' && session.role === 'agent') {
      if (lead.responsible_user_id !== session.id) return sendJson(res, 403, { error: 'forbidden' });
      interactionWrites.push(body);
      interactions.push(body);
      for (let index = 1; index <= 54; index += 1) {
        interactions.push({
          id: '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
          channel: 'phone',
          direction: 'outbound',
          occurredAt: new Date(Date.now() - index * 60_000).toISOString(),
          outcome: 'fixture',
          notes: 'pagination-fixture-note-' + index
        });
      }
      tasks.push({
        id: '323e4567-e89b-42d3-a456-426614174000',
        title: body.nextTask.title,
        status: 'open',
        priority: body.nextTask.priority,
        due_at: body.nextTask.dueAt,
        assigned_to: session.id,
        created_at: new Date().toISOString(),
        lead_id: leadId,
        assignment_version: 1
      });
      return sendJson(res, 201, { item: { id: '423e4567-e89b-42d3-a456-426614174000' } });
    }
    return sendJson(res, 404, { error: 'not_found' });
  } catch {
    return sendJson(res, 500, { error: 'fixture_error' });
  }
});

let browser;
let localChild;
let localStdout = '';
let localStderr = '';
const browserPages = [];
const pageErrors = [];
const upstreamPort = await listen(upstream);
const localPort = await freePort();
try {
  localChild = spawn(process.execPath, [serverPath], {
    cwd: appRoot,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(localPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  localChild.stdout.setEncoding('utf8').on('data', chunk => { localStdout += chunk; });
  localChild.stderr.setEncoding('utf8').on('data', chunk => { localStderr += chunk; });

  const baseUrl = 'http://localhost:' + localPort;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (localChild.exitCode !== null) throw new Error('Local Admin exited before readiness: ' + localStderr);
    try {
      const response = await fetch(baseUrl + '/api/runtime');
      if (response.ok && (await response.json()).authProxyEnabled === true) {
        ready = true;
        break;
      }
    } catch {}
    await delay(50);
  }
  assert.equal(ready, true, 'Local Admin must start in Event Core auth mode');

  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  browserPages.push(managerPage);
  managerPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Manager API', response.status(), response.url()); });
  managerPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  managerPage.on('pageerror', error => pageErrors.push(error.message));
  await managerPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await managerPage.locator('#loginForm').waitFor({ state: 'visible' });
  await managerPage.locator('#authUsername').fill('manager.one');
  await managerPage.locator('#authPassword').fill('manager-test-password');
  await managerPage.locator('#loginSubmit').click();
  await managerPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await managerPage.locator('#crmMain').waitFor({ state: 'visible' });
  await managerPage.waitForFunction(() => { const main = document.querySelector('#crmMain'); return Boolean(main && (main.querySelector('h1') || main.querySelector('.crm-error'))); });
  const managerMain = await managerPage.locator('#crmMain').innerText();
  if (!managerMain.includes('Лиды')) throw new Error('Manager CRM did not render the lead list: ' + managerMain + ' | page errors: ' + pageErrors.join(' | '));
  await managerPage.locator('[data-crm-create-lead]').click();
  const createLeadForm = managerPage.locator('#crmFirstSliceCreateLeadForm');
  await createLeadForm.waitFor({ state: 'visible' });
  await createLeadForm.locator('[name="name"]').fill('Browser Created Lead');
  await createLeadForm.locator('[name="phone"]').fill('+7 900 000-00-09');
  await createLeadForm.locator('[name="email"]').fill('browser-created@example.test');
  await createLeadForm.locator('[name="interest"]').fill('Новая двухкомнатная квартира');
  const createLeadResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads') && response.request().method() === 'POST'
  );
  await createLeadForm.locator('button[type="submit"]').click();
  const createLeadResponse = await createLeadResponsePromise;
  assert.equal(createLeadResponse.status(), 201, 'manager lead creation must return 201');
  await managerPage.locator('[data-crm-lead="' + createdLeadId + '"]').waitFor({ state: 'visible' });
  assert.equal(manualLeadWrites.length, 1, 'manager lead creation must reach the Event Core BFF path once');
  assert.equal(manualLeadWrites[0].requestType, 'purchase');
  assert.equal(manualLeadWrites[0].contact.name, 'Browser Created Lead');
  assert.equal(manualLeadWrites[0].contact.phone, '+7 900 000-00-09');
  assert.equal(manualLeadWrites[0].contact.email, 'browser-created@example.test');
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const initialWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(initialWorkload, /Всего лидов\s+2/);
  assert.match(initialWorkload, /Без ответственного\s+2/);
  assert.match(initialWorkload, /Агент Browser/);
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor();

  const managerLeadText = await managerPage.locator('#crmWorkspace').innerText();
  assert.equal(managerLeadText.includes(lead.contact_name), false, 'manager UI must not expose customer identity');
  assert.equal(managerLeadText.includes(lead.contact_phone), false, 'manager UI must not expose the customer phone');
  assert.equal(managerLeadText.includes(lead.contact_email), false, 'manager UI must not expose the customer email');

  await managerPage.locator('[data-crm-assignment-preview]').click();
  const assignmentForm = managerPage.locator('#crmAssignForm');
  await assignmentForm.waitFor({ state: 'visible' });
  await assignmentForm.locator('[name="targetAgentId"]').selectOption(agentId);
  await assignmentForm.locator('[name="reason"]').fill('Browser acceptance manager reassignment');
  const assignmentResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await assignmentForm.locator('button[type="submit"]').click();
  const assignmentResponse = await assignmentResponsePromise;
  assert.equal(assignmentResponse.status(), 201, 'manager assignment must return the created assignment status');
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor({ state: 'visible' });
  assert.equal(assignmentWrites.length, 1, 'manager initial assignment must reach the Event Core BFF path');
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const assignedWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(assignedWorkload, /Агент Browser/);
  assert.match(assignedWorkload, /Без ответственного\s+1/);

  const agentContext = await browser.newContext();
  const agentPage = await agentContext.newPage();
  browserPages.push(agentPage);
  agentPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Agent API', response.status(), response.url()); });
  agentPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  agentPage.on('pageerror', error => pageErrors.push(error.message));
  await agentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentPage.locator('#authUsername').fill('agent.one');
  await agentPage.locator('#authPassword').fill('agent-test-password');
  await agentPage.locator('#loginSubmit').click();
  await agentPage.getByRole('heading', { name: 'Лиды' }).waitFor();
  assert.equal(await agentPage.locator('[data-crm-lead="' + createdLeadId + '"]').count(), 0, 'agent must not see an unassigned manager-created lead');
  await agentPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await agentPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });

  const agentDetail = await agentPage.locator('.crm-detail-grid').innerText();
  assert.ok(agentDetail.includes(lead.contact_name), 'assigned agent must see the customer name');
  assert.ok(agentDetail.includes(lead.contact_phone), 'assigned agent must see the customer phone');
  assert.ok(agentDetail.includes(lead.contact_email), 'assigned agent must see the customer email');
  assert.equal(await agentPage.locator('[data-crm-assign]').count(), 0, 'agent UI must not expose manager assignment controls');

  await agentPage.locator('#crmQualificationForm [name="qualificationStatus"]').selectOption('disqualified');
  await agentPage.locator('#crmQualificationForm [name="disqualificationReason"]').fill('Не соответствует профилю агентства');
  const agentQualificationResponsePromise = agentPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/qualification') &&
    response.request().method() === 'PATCH'
  );
  await agentPage.locator('#crmQualificationForm button[type="submit"]').click();
  const agentQualificationResponse = await agentQualificationResponsePromise;
  assert.equal(agentQualificationResponse.status(), 200);
  await agentPage.locator('.crm-detail-grid').getByText('disqualified').waitFor({ state: 'visible' });
  assert.equal(lead.qualification_status, 'disqualified');
  assert.equal(lead.disqualification_reason, 'Не соответствует профилю агентства');

  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.locator('#crmQualificationForm [name="qualificationStatus"]').selectOption('qualified');
  assert.equal(await managerPage.locator('#crmQualificationForm [name="disqualificationReason"]').inputValue(), '',
    'switching away from disqualified must clear the stale reason');
  const managerQualificationResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/qualification') &&
    response.request().method() === 'PATCH'
  );
  await managerPage.locator('#crmQualificationForm button[type="submit"]').click();
  const managerQualificationResponse = await managerQualificationResponsePromise;
  assert.equal(managerQualificationResponse.status(), 200);
  await managerPage.locator('.crm-detail-grid').getByText('qualified').waitFor({ state: 'visible' });
  assert.equal(lead.qualification_status, 'qualified');
  assert.equal(lead.disqualification_reason, '');
  assert.deepEqual(qualificationWrites.map(item => item.role), ['agent', 'manager']);

  const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  await agentPage.locator('#crmMain input[name="outcome"]').fill('Связались, согласовали следующий контакт');
  await agentPage.locator('#crmMain input[name="dueAt"]').fill(dueAt);
  await agentPage.locator('#crmMain #crmInteractionForm textarea[name="notes"]').fill('Browser acceptance: synthetic interaction');
  await agentPage.locator('#crmMain input[name="taskTitle"]').fill('Контрольный повторный звонок');
  await agentPage.locator('#crmMain #crmInteractionForm button[type="submit"]').click();
  await agentPage.locator('#crmMain #crmInteractionError').filter({ hasText: 'сохранены' }).waitFor({ state: 'visible' });
  const interactionTimeline = agentPage.locator('#crmInteractionTimeline');
  await interactionTimeline.getByText('Browser acceptance: synthetic interaction').waitFor({ state: 'visible' });
  await interactionTimeline.locator('.crm-interaction-entry').first().waitFor({ state: 'visible' });
  assert.equal(await interactionTimeline.locator('.crm-interaction-entry').count(), 50,
    'first interaction-history page must render exactly 50 entries');
  await interactionTimeline.locator('[data-crm-more-interactions]').click();
  await interactionTimeline.getByText('pagination-fixture-note-54').waitFor({ state: 'visible' });
  assert.equal(await interactionTimeline.locator('.crm-interaction-entry').count(), 55,
    'continuation must append all five remaining interactions without duplicates');
  assert.equal(await interactionTimeline.locator('[data-crm-more-interactions]').count(), 0,
    'continuation control must disappear after the final page');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  await agentPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).waitFor({ state: 'visible' });

  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  await managerPage.locator('#crmMain').getByText(/Открытые задачи:\s*1/).waitFor({ state: 'visible' });
  const taskWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(taskWorkload, /Открытые задачи:\s+1/,
    'manager workload must show the linked follow-up task assigned to the active agent');
  assert.match(taskWorkload, /Просрочены:\s+0/);
  assert.match(taskWorkload, /На сегодня:\s+0/);
  assert.match(taskWorkload, /Открытые задачи у неактивных . иных исполнителей\s+1/,
    'manager workload must aggregate open tasks assigned to a non-active-agent owner');
  assert.equal(taskWorkload.includes('PRIVATE INACTIVE TASK'), false,
    'manager workload must not expose task titles');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  assert.equal(await agentPage.locator('.crm-task-row').filter({ hasText: 'PRIVATE INACTIVE TASK' }).count(), 0,
    'agent task list must not expose another owner task');

  // Reassign the already-owned lead and explicitly transfer its open follow-up task.
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor();
  await managerPage.locator('[data-crm-assignment-preview]').click();
  const handoffForm = managerPage.locator('#crmAssignForm');
  await handoffForm.waitFor({ state: 'visible' });
  await handoffForm.locator('[name="targetAgentId"]').selectOption(agentTwoId);
  await handoffForm.locator('[name="reason"]').fill('Browser acceptance explicit task handoff');
  const handoffTaskId = '323e4567-e89b-42d3-a456-426614174000';
  await handoffForm.locator('[name="taskRecipient_' + handoffTaskId + '"]').selectOption(agentTwoId);
  const handoffResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await handoffForm.locator('button[type="submit"]').click();
  const handoffResponse = await handoffResponsePromise;
  assert.equal(handoffResponse.status(), 201, 'manager task handoff must return 201');
  assert.equal(assignmentWrites.length, 2, 'initial assignment and reassignment must both reach the BFF');
  assert.equal(assignmentWrites[1].targetAgentId, agentTwoId);
  assert.equal(assignmentWrites[1].expectedCurrentAssigneeId, agentId);
  assert.equal(assignmentWrites[1].reason, 'Browser acceptance explicit task handoff');
  assert.deepEqual(assignmentWrites[1].taskHandoffs, [{
    taskId: handoffTaskId,
    expectedAssigneeId: agentId,
    expectedVersion: 1,
    newAssigneeId: agentTwoId
  }]);
  assert.equal(lead.responsible_user_id, agentTwoId);
  assert.equal(tasks.find(item => item.id === handoffTaskId).assigned_to, agentTwoId);
  assert.equal(tasks.find(item => item.id === handoffTaskId).assignment_version, 2);

  // The former agent loses lead and task visibility; the new owner receives both.
  await agentPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await agentPage.locator('#crmMain').getByRole('heading', { name: 'Лиды' }).waitFor();
  assert.equal(await agentPage.locator('[data-crm-lead="' + leadId + '"]').count(), 0,
    'former lead owner must no longer see the reassigned lead');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  assert.equal(await agentPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).count(), 0,
    'former task executor must no longer see the explicitly transferred task');

  const agentTwoContext = await browser.newContext();
  const agentTwoPage = await agentTwoContext.newPage();
  browserPages.push(agentTwoPage);
  agentTwoPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Agent Two API', response.status(), response.url()); });
  agentTwoPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  agentTwoPage.on('pageerror', error => pageErrors.push(error.message));
  await agentTwoPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentTwoPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentTwoPage.locator('#authUsername').fill('agent.two');
  await agentTwoPage.locator('#authPassword').fill('agent-two-test-password');
  await agentTwoPage.locator('#loginSubmit').click();
  await agentTwoPage.getByRole('heading', { name: 'Лиды' }).waitFor();
  await agentTwoPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await agentTwoPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await agentTwoPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });
  const agentTwoDetail = await agentTwoPage.locator('.crm-detail-grid').innerText();
  assert.ok(agentTwoDetail.includes(lead.contact_name));
  assert.ok(agentTwoDetail.includes(lead.contact_phone));
  await agentTwoPage.locator('[data-crm-view="tasks"]').click();
  await agentTwoPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).waitFor({ state: 'visible' });
  assert.equal(await agentTwoPage.locator('.crm-task-row').filter({ hasText: 'PRIVATE INACTIVE TASK' }).count(), 0);


  assert.equal(interactionWrites.length, 1, 'agent interaction must reach Event Core BFF path exactly once');
  assert.equal(interactions.length, 55, 'browser fixture must contain one created and 54 older history rows');
  assert.match(interactionWrites[0].idempotencyKey, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.ok(Number.isFinite(Date.parse(interactionWrites[0].occurredAt)), 'interaction must include occurredAt');
  assert.equal(interactionWrites[0].nextTask.title, 'Контрольный повторный звонок');
  assert.ok(Number.isFinite(Date.parse(interactionWrites[0].nextTask.dueAt)), 'follow-up task must include a valid dueAt');
  assert.deepEqual(pageErrors, [], 'browser pages must not raise uncaught JavaScript errors');

  await agentTwoContext.close();
  await agentContext.close();
  await managerContext.close();
  console.log('PASS: Chromium manager login, lead assignment and task handoff, agent qualification, buyer requirements, explainable matching, shortlist, interaction and follow-up task.');
} catch (error) {
  console.error('First-agency browser acceptance failed:', error);
  for (const [index, page] of browserPages.entries()) {
    try { console.error('Browser page ' + index + ' URL:', page.url(), 'workspace:', await page.locator('#crmWorkspace').innerText()); } catch {}
  }
  if (pageErrors.length) console.error('Browser errors:', pageErrors);
  if (localStdout) console.error('Local Admin stdout:', localStdout);
  if (localStderr) console.error('Local Admin stderr:', localStderr);
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (localChild && localChild.exitCode === null) {
    localChild.kill('SIGTERM');
    await Promise.race([
      new Promise(resolve => localChild.once('exit', resolve)),
      delay(3000)
    ]);
  }
  await new Promise(resolve => upstream.close(resolve));
}
));
    if (shortlistUpdate && req.method === 'PATCH') {
      if (!['agent', 'manager'].includes(session.role) || (session.role === 'agent' && lead.responsible_user_id !== session.id)) return sendJson(res, 404, { error: 'not_found' });
      const item = buyerShortlist.find(entry => entry.id === shortlistUpdate[1]);
      if (!item || !['proposed', 'presented', 'interested', 'rejected', 'removed'].includes(body.status)) return sendJson(res, 404, { error: 'not_found' });
      item.status = body.status;
      shortlistWrites.push({ role: session.role, ...body });
      return sendJson(res, 200, { item });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'GET' && session.role === 'manager') {
      return sendJson(res, 200, {
        item: {
          leadId, currentAssigneeId: lead.responsible_user_id, leadVersion: lead.version,
          tasks: tasks.filter(item => item.lead_id === leadId && item.status === 'open')
            .map(item => ({
              taskId: item.id, assignedTo: item.assigned_to, dueAt: item.due_at,
              priority: item.priority, taskVersion: item.assignment_version
            }))
        }
      });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/assignment' && req.method === 'POST' && session.role === 'manager') {
      const currentAssigneeId = lead.responsible_user_id || null;
      const target = [agent, agentTwo].find(item => item.id === body.targetAgentId);
      const openTasks = tasks.filter(item => item.lead_id === leadId && item.status === 'open')
        .sort((a, b) => a.id.localeCompare(b.id));
      if (body.expectedCurrentAssigneeId !== currentAssigneeId ||
          body.expectedLeadVersion !== lead.version || !target ||
          (currentAssigneeId && (!body.reason || !body.reason.trim())) ||
          !Array.isArray(body.taskHandoffs) || body.taskHandoffs.length !== openTasks.length) {
        return sendJson(res, 409, { error: 'KEY_ASSIGNMENT_CONFLICT' });
      }
      for (const task of openTasks) {
        const handoff = body.taskHandoffs.find(item => item.taskId === task.id);
        const recipient = [agent, agentTwo].find(item => item.id === handoff?.newAssigneeId);
        if (!handoff || handoff.expectedAssigneeId !== task.assigned_to ||
            handoff.expectedVersion !== task.assignment_version || !recipient) {
          return sendJson(res, 409, { error: 'KEY_ASSIGNMENT_CONFLICT' });
        }
      }
      assignmentWrites.push(body);
      const changedTaskIds = [];
      for (const handoff of body.taskHandoffs) {
        const task = openTasks.find(item => item.id === handoff.taskId);
        if (task.assigned_to !== handoff.newAssigneeId) {
          task.assigned_to = handoff.newAssigneeId;
          task.assignment_version += 1;
          changedTaskIds.push(task.id);
        }
      }
      lead.responsible_user_id = target.id;
      lead.version += 1;
      return sendJson(res, 201, { item: {
        leadId, responsibleUserId: target.id, assigneeId: target.id,
        leadVersion: lead.version, changedTaskIds
      } });
    }
    if (url.pathname === '/api/crm/leads/' + leadId + '/interactions' && req.method === 'POST' && session.role === 'agent') {
      if (lead.responsible_user_id !== session.id) return sendJson(res, 403, { error: 'forbidden' });
      interactionWrites.push(body);
      interactions.push(body);
      for (let index = 1; index <= 54; index += 1) {
        interactions.push({
          id: '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
          channel: 'phone',
          direction: 'outbound',
          occurredAt: new Date(Date.now() - index * 60_000).toISOString(),
          outcome: 'fixture',
          notes: 'pagination-fixture-note-' + index
        });
      }
      tasks.push({
        id: '323e4567-e89b-42d3-a456-426614174000',
        title: body.nextTask.title,
        status: 'open',
        priority: body.nextTask.priority,
        due_at: body.nextTask.dueAt,
        assigned_to: session.id,
        created_at: new Date().toISOString(),
        lead_id: leadId,
        assignment_version: 1
      });
      return sendJson(res, 201, { item: { id: '423e4567-e89b-42d3-a456-426614174000' } });
    }
    return sendJson(res, 404, { error: 'not_found' });
  } catch {
    return sendJson(res, 500, { error: 'fixture_error' });
  }
});

let browser;
let localChild;
let localStdout = '';
let localStderr = '';
const browserPages = [];
const pageErrors = [];
const upstreamPort = await listen(upstream);
const localPort = await freePort();
try {
  localChild = spawn(process.execPath, [serverPath], {
    cwd: appRoot,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(localPort),
      KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + upstreamPort,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.local'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  localChild.stdout.setEncoding('utf8').on('data', chunk => { localStdout += chunk; });
  localChild.stderr.setEncoding('utf8').on('data', chunk => { localStderr += chunk; });

  const baseUrl = 'http://localhost:' + localPort;
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (localChild.exitCode !== null) throw new Error('Local Admin exited before readiness: ' + localStderr);
    try {
      const response = await fetch(baseUrl + '/api/runtime');
      if (response.ok && (await response.json()).authProxyEnabled === true) {
        ready = true;
        break;
      }
    } catch {}
    await delay(50);
  }
  assert.equal(ready, true, 'Local Admin must start in Event Core auth mode');

  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  browserPages.push(managerPage);
  managerPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Manager API', response.status(), response.url()); });
  managerPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  managerPage.on('pageerror', error => pageErrors.push(error.message));
  await managerPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await managerPage.locator('#loginForm').waitFor({ state: 'visible' });
  await managerPage.locator('#authUsername').fill('manager.one');
  await managerPage.locator('#authPassword').fill('manager-test-password');
  await managerPage.locator('#loginSubmit').click();
  await managerPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await managerPage.locator('#crmMain').waitFor({ state: 'visible' });
  await managerPage.waitForFunction(() => { const main = document.querySelector('#crmMain'); return Boolean(main && (main.querySelector('h1') || main.querySelector('.crm-error'))); });
  const managerMain = await managerPage.locator('#crmMain').innerText();
  if (!managerMain.includes('Лиды')) throw new Error('Manager CRM did not render the lead list: ' + managerMain + ' | page errors: ' + pageErrors.join(' | '));
  await managerPage.locator('[data-crm-create-lead]').click();
  const createLeadForm = managerPage.locator('#crmFirstSliceCreateLeadForm');
  await createLeadForm.waitFor({ state: 'visible' });
  await createLeadForm.locator('[name="name"]').fill('Browser Created Lead');
  await createLeadForm.locator('[name="phone"]').fill('+7 900 000-00-09');
  await createLeadForm.locator('[name="email"]').fill('browser-created@example.test');
  await createLeadForm.locator('[name="interest"]').fill('Новая двухкомнатная квартира');
  const createLeadResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads') && response.request().method() === 'POST'
  );
  await createLeadForm.locator('button[type="submit"]').click();
  const createLeadResponse = await createLeadResponsePromise;
  assert.equal(createLeadResponse.status(), 201, 'manager lead creation must return 201');
  await managerPage.locator('[data-crm-lead="' + createdLeadId + '"]').waitFor({ state: 'visible' });
  assert.equal(manualLeadWrites.length, 1, 'manager lead creation must reach the Event Core BFF path once');
  assert.equal(manualLeadWrites[0].requestType, 'purchase');
  assert.equal(manualLeadWrites[0].contact.name, 'Browser Created Lead');
  assert.equal(manualLeadWrites[0].contact.phone, '+7 900 000-00-09');
  assert.equal(manualLeadWrites[0].contact.email, 'browser-created@example.test');
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const initialWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(initialWorkload, /Всего лидов\s+2/);
  assert.match(initialWorkload, /Без ответственного\s+2/);
  assert.match(initialWorkload, /Агент Browser/);
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor();

  const managerLeadText = await managerPage.locator('#crmWorkspace').innerText();
  assert.equal(managerLeadText.includes(lead.contact_name), false, 'manager UI must not expose customer identity');
  assert.equal(managerLeadText.includes(lead.contact_phone), false, 'manager UI must not expose the customer phone');
  assert.equal(managerLeadText.includes(lead.contact_email), false, 'manager UI must not expose the customer email');

  await managerPage.locator('[data-crm-assignment-preview]').click();
  const assignmentForm = managerPage.locator('#crmAssignForm');
  await assignmentForm.waitFor({ state: 'visible' });
  await assignmentForm.locator('[name="targetAgentId"]').selectOption(agentId);
  await assignmentForm.locator('[name="reason"]').fill('Browser acceptance manager reassignment');
  const assignmentResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await assignmentForm.locator('button[type="submit"]').click();
  const assignmentResponse = await assignmentResponsePromise;
  assert.equal(assignmentResponse.status(), 201, 'manager assignment must return the created assignment status');
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor({ state: 'visible' });
  assert.equal(assignmentWrites.length, 1, 'manager initial assignment must reach the Event Core BFF path');
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const assignedWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(assignedWorkload, /Агент Browser/);
  assert.match(assignedWorkload, /Без ответственного\s+1/);

  const agentContext = await browser.newContext();
  const agentPage = await agentContext.newPage();
  browserPages.push(agentPage);
  agentPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Agent API', response.status(), response.url()); });
  agentPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  agentPage.on('pageerror', error => pageErrors.push(error.message));
  await agentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentPage.locator('#authUsername').fill('agent.one');
  await agentPage.locator('#authPassword').fill('agent-test-password');
  await agentPage.locator('#loginSubmit').click();
  await agentPage.getByRole('heading', { name: 'Лиды' }).waitFor();
  assert.equal(await agentPage.locator('[data-crm-lead="' + createdLeadId + '"]').count(), 0, 'agent must not see an unassigned manager-created lead');
  await agentPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await agentPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });

  const agentDetail = await agentPage.locator('.crm-detail-grid').innerText();
  assert.ok(agentDetail.includes(lead.contact_name), 'assigned agent must see the customer name');
  assert.ok(agentDetail.includes(lead.contact_phone), 'assigned agent must see the customer phone');
  assert.ok(agentDetail.includes(lead.contact_email), 'assigned agent must see the customer email');
  assert.equal(await agentPage.locator('[data-crm-assign]').count(), 0, 'agent UI must not expose manager assignment controls');

  await agentPage.locator('#crmBuyerRequirementForm').waitFor({ state: 'visible' });
  await agentPage.locator('#crmBuyerRequirementForm [name="city"]').fill('Воронеж');
  await agentPage.locator('#crmBuyerRequirementForm [name="budgetMin"]').fill('5000000');
  await agentPage.locator('#crmBuyerRequirementForm [name="budgetMax"]').fill('7000000');
  await agentPage.locator('#crmBuyerRequirementForm [name="roomsMin"]').fill('2');
  const buyerRequirementResponsePromise = agentPage.waitForResponse(response => response.url().endsWith('/api/crm/leads/' + leadId + '/buyer-requirement') && response.request().method() === 'POST');
  await agentPage.locator('#crmBuyerRequirementForm button[type="submit"]').click();
  const buyerRequirementResponse = await buyerRequirementResponsePromise;
  assert.equal(buyerRequirementResponse.status(), 200);
  await agentPage.locator('#crmBuyerMatchingContent').getByText('Тестовый ЖК').waitFor({ state: 'visible' });
  assert.equal(buyerRequirementWrites.length, 1);
  assert.equal(buyerRequirementWrites[0].role, 'agent');
  assert.equal(buyerRequirementWrites[0].city, 'Воронеж');
  assert.equal(buyerRequirementWrites[0].budgetMin, 5000000);
  assert.equal(buyerRequirementWrites[0].budgetMax, 7000000);
  assert.equal(buyerRequirementWrites[0].mortgagePreferred, null);

  const shortlistAddResponsePromise = agentPage.waitForResponse(response => response.url().endsWith('/api/crm/leads/' + leadId + '/shortlist') && response.request().method() === 'POST');
  await agentPage.locator('[data-bm-add="' + buyerPropertyId + '"]').click();
  const shortlistAddResponse = await shortlistAddResponsePromise;
  assert.equal(shortlistAddResponse.status(), 201);
  await agentPage.locator('#crmBuyerMatchingContent').getByText('Shortlist · 1').waitFor({ state: 'visible' });
  assert.equal(shortlistWrites.length, 1);
  assert.equal(shortlistWrites[0].propertyId, buyerPropertyId);

  const shortlistUpdateResponsePromise = agentPage.waitForResponse(response => response.url().endsWith('/api/crm/leads/' + leadId + '/shortlist/' + buyerShortlistItemId) && response.request().method() === 'PATCH');
  await agentPage.locator('[data-bm-shortlist-status="' + buyerShortlistItemId + '"]').selectOption('interested');
  const shortlistUpdateResponse = await shortlistUpdateResponsePromise;
  assert.equal(shortlistUpdateResponse.status(), 200);
  assert.equal(buyerShortlist[0].status, 'interested');
  assert.equal(shortlistWrites.length, 2);
  assert.equal(shortlistWrites[1].role, 'agent');

  await agentPage.locator('#crmQualificationForm [name="qualificationStatus"]').selectOption('disqualified');
  await agentPage.locator('#crmQualificationForm [name="disqualificationReason"]').fill('Не соответствует профилю агентства');
  const agentQualificationResponsePromise = agentPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/qualification') &&
    response.request().method() === 'PATCH'
  );
  await agentPage.locator('#crmQualificationForm button[type="submit"]').click();
  const agentQualificationResponse = await agentQualificationResponsePromise;
  assert.equal(agentQualificationResponse.status(), 200);
  await agentPage.locator('.crm-detail-grid').getByText('disqualified').waitFor({ state: 'visible' });
  assert.equal(lead.qualification_status, 'disqualified');
  assert.equal(lead.disqualification_reason, 'Не соответствует профилю агентства');

  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.locator('#crmQualificationForm [name="qualificationStatus"]').selectOption('qualified');
  assert.equal(await managerPage.locator('#crmQualificationForm [name="disqualificationReason"]').inputValue(), '',
    'switching away from disqualified must clear the stale reason');
  const managerQualificationResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/qualification') &&
    response.request().method() === 'PATCH'
  );
  await managerPage.locator('#crmQualificationForm button[type="submit"]').click();
  const managerQualificationResponse = await managerQualificationResponsePromise;
  assert.equal(managerQualificationResponse.status(), 200);
  await managerPage.locator('.crm-detail-grid').getByText('qualified').waitFor({ state: 'visible' });
  assert.equal(lead.qualification_status, 'qualified');
  assert.equal(lead.disqualification_reason, '');
  assert.deepEqual(qualificationWrites.map(item => item.role), ['agent', 'manager']);

  const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  await agentPage.locator('#crmMain input[name="outcome"]').fill('Связались, согласовали следующий контакт');
  await agentPage.locator('#crmMain input[name="dueAt"]').fill(dueAt);
  await agentPage.locator('#crmMain #crmInteractionForm textarea[name="notes"]').fill('Browser acceptance: synthetic interaction');
  await agentPage.locator('#crmMain input[name="taskTitle"]').fill('Контрольный повторный звонок');
  await agentPage.locator('#crmMain #crmInteractionForm button[type="submit"]').click();
  await agentPage.locator('#crmMain #crmInteractionError').filter({ hasText: 'сохранены' }).waitFor({ state: 'visible' });
  const interactionTimeline = agentPage.locator('#crmInteractionTimeline');
  await interactionTimeline.getByText('Browser acceptance: synthetic interaction').waitFor({ state: 'visible' });
  await interactionTimeline.locator('.crm-interaction-entry').first().waitFor({ state: 'visible' });
  assert.equal(await interactionTimeline.locator('.crm-interaction-entry').count(), 50,
    'first interaction-history page must render exactly 50 entries');
  await interactionTimeline.locator('[data-crm-more-interactions]').click();
  await interactionTimeline.getByText('pagination-fixture-note-54').waitFor({ state: 'visible' });
  assert.equal(await interactionTimeline.locator('.crm-interaction-entry').count(), 55,
    'continuation must append all five remaining interactions without duplicates');
  assert.equal(await interactionTimeline.locator('[data-crm-more-interactions]').count(), 0,
    'continuation control must disappear after the final page');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  await agentPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).waitFor({ state: 'visible' });

  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  await managerPage.locator('#crmMain').getByText(/Открытые задачи:\s*1/).waitFor({ state: 'visible' });
  const taskWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(taskWorkload, /Открытые задачи:\s+1/,
    'manager workload must show the linked follow-up task assigned to the active agent');
  assert.match(taskWorkload, /Просрочены:\s+0/);
  assert.match(taskWorkload, /На сегодня:\s+0/);
  assert.match(taskWorkload, /Открытые задачи у неактивных . иных исполнителей\s+1/,
    'manager workload must aggregate open tasks assigned to a non-active-agent owner');
  assert.equal(taskWorkload.includes('PRIVATE INACTIVE TASK'), false,
    'manager workload must not expose task titles');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  assert.equal(await agentPage.locator('.crm-task-row').filter({ hasText: 'PRIVATE INACTIVE TASK' }).count(), 0,
    'agent task list must not expose another owner task');

  // Reassign the already-owned lead and explicitly transfer its open follow-up task.
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.getByRole('heading', { name: 'Квартира, две комнаты' }).waitFor();
  await managerPage.locator('[data-crm-assignment-preview]').click();
  const handoffForm = managerPage.locator('#crmAssignForm');
  await handoffForm.waitFor({ state: 'visible' });
  await handoffForm.locator('[name="targetAgentId"]').selectOption(agentTwoId);
  await handoffForm.locator('[name="reason"]').fill('Browser acceptance explicit task handoff');
  const handoffTaskId = '323e4567-e89b-42d3-a456-426614174000';
  await handoffForm.locator('[name="taskRecipient_' + handoffTaskId + '"]').selectOption(agentTwoId);
  const handoffResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await handoffForm.locator('button[type="submit"]').click();
  const handoffResponse = await handoffResponsePromise;
  assert.equal(handoffResponse.status(), 201, 'manager task handoff must return 201');
  assert.equal(assignmentWrites.length, 2, 'initial assignment and reassignment must both reach the BFF');
  assert.equal(assignmentWrites[1].targetAgentId, agentTwoId);
  assert.equal(assignmentWrites[1].expectedCurrentAssigneeId, agentId);
  assert.equal(assignmentWrites[1].reason, 'Browser acceptance explicit task handoff');
  assert.deepEqual(assignmentWrites[1].taskHandoffs, [{
    taskId: handoffTaskId,
    expectedAssigneeId: agentId,
    expectedVersion: 1,
    newAssigneeId: agentTwoId
  }]);
  assert.equal(lead.responsible_user_id, agentTwoId);
  assert.equal(tasks.find(item => item.id === handoffTaskId).assigned_to, agentTwoId);
  assert.equal(tasks.find(item => item.id === handoffTaskId).assignment_version, 2);

  // The former agent loses lead and task visibility; the new owner receives both.
  await agentPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await agentPage.locator('#crmMain').getByRole('heading', { name: 'Лиды' }).waitFor();
  assert.equal(await agentPage.locator('[data-crm-lead="' + leadId + '"]').count(), 0,
    'former lead owner must no longer see the reassigned lead');
  await agentPage.locator('[data-crm-view="tasks"]').click();
  assert.equal(await agentPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).count(), 0,
    'former task executor must no longer see the explicitly transferred task');

  const agentTwoContext = await browser.newContext();
  const agentTwoPage = await agentTwoContext.newPage();
  browserPages.push(agentTwoPage);
  agentTwoPage.on('response', response => { if (response.status() >= 400) pageErrors.push('response: ' + response.status() + ' ' + response.url()); if (response.url().includes('/api/crm/')) console.log('Agent Two API', response.status(), response.url()); });
  agentTwoPage.on('console', message => { if (message.type() === 'error') pageErrors.push('console: ' + message.text() + ' [' + (message.location().url || 'unknown URL') + ']'); });
  agentTwoPage.on('pageerror', error => pageErrors.push(error.message));
  await agentTwoPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentTwoPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentTwoPage.locator('#authUsername').fill('agent.two');
  await agentTwoPage.locator('#authPassword').fill('agent-two-test-password');
  await agentTwoPage.locator('#loginSubmit').click();
  await agentTwoPage.getByRole('heading', { name: 'Лиды' }).waitFor();
  await agentTwoPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await agentTwoPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await agentTwoPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });
  const agentTwoDetail = await agentTwoPage.locator('.crm-detail-grid').innerText();
  assert.ok(agentTwoDetail.includes(lead.contact_name));
  assert.ok(agentTwoDetail.includes(lead.contact_phone));
  await agentTwoPage.locator('[data-crm-view="tasks"]').click();
  await agentTwoPage.locator('.crm-task-row').filter({ hasText: 'Контрольный повторный звонок' }).waitFor({ state: 'visible' });
  assert.equal(await agentTwoPage.locator('.crm-task-row').filter({ hasText: 'PRIVATE INACTIVE TASK' }).count(), 0);


  assert.equal(interactionWrites.length, 1, 'agent interaction must reach Event Core BFF path exactly once');
  assert.equal(interactions.length, 55, 'browser fixture must contain one created and 54 older history rows');
  assert.match(interactionWrites[0].idempotencyKey, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.ok(Number.isFinite(Date.parse(interactionWrites[0].occurredAt)), 'interaction must include occurredAt');
  assert.equal(interactionWrites[0].nextTask.title, 'Контрольный повторный звонок');
  assert.ok(Number.isFinite(Date.parse(interactionWrites[0].nextTask.dueAt)), 'follow-up task must include a valid dueAt');
  assert.deepEqual(pageErrors, [], 'browser pages must not raise uncaught JavaScript errors');

  await agentTwoContext.close();
  await agentContext.close();
  await managerContext.close();
  console.log('PASS: Chromium manager login, lead initial assignment and reassignment, explicit open-task handoff, old/new agent scopes, interaction and follow-up task.');
} catch (error) {
  console.error('First-agency browser acceptance failed:', error);
  for (const [index, page] of browserPages.entries()) {
    try { console.error('Browser page ' + index + ' URL:', page.url(), 'workspace:', await page.locator('#crmWorkspace').innerText()); } catch {}
  }
  if (pageErrors.length) console.error('Browser errors:', pageErrors);
  if (localStdout) console.error('Local Admin stdout:', localStdout);
  if (localStderr) console.error('Local Admin stderr:', localStderr);
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (localChild && localChild.exitCode === null) {
    localChild.kill('SIGTERM');
    await Promise.race([
      new Promise(resolve => localChild.once('exit', resolve)),
      delay(3000)
    ]);
  }
  await new Promise(resolve => upstream.close(resolve));
}
