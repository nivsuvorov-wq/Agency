import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { chromium } from 'playwright';

const databaseUrl = process.env.DATABASE_URL;
const leadId = process.env.KEY_OS_TEST_BROWSER_LEAD_ID;
if (typeof databaseUrl !== 'string' || !databaseUrl.startsWith('postgres')) {
  throw new Error('guarded_postgres_database_url_required');
}
if (typeof leadId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId)) {
  throw new Error('valid_synthetic_browser_lead_id_required');
}

const localAdminRoot = fileURLToPath(new URL('../..', import.meta.url));
const localAdminServer = fileURLToPath(new URL('../../src/server.mjs', import.meta.url));
const eventCoreRoot = fileURLToPath(new URL('../../../event-core/server/', import.meta.url));
const eventCoreServer = fileURLToPath(new URL('../../../event-core/server/src/server.mjs', import.meta.url));

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function waitFor(url, child, label, predicate) {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    if (child.exitCode !== null) throw new Error(label + '_exited_before_readiness');
    try {
      const response = await fetch(url);
      if (response.ok) {
        const body = await response.json();
        if (predicate(body)) return body;
      }
    } catch {}
    await delay(50);
  }
  throw new Error(label + '_readiness_timeout');
}
async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise(resolve => child.once('exit', resolve)),
    delay(5000)
  ]);
  if (child.exitCode === null) {
    child.kill('SIGKILL');
    await Promise.race([
      new Promise(resolve => child.once('exit', resolve)),
      delay(1000)
    ]);
  }
}

let browser;
let eventCoreChild;
let localAdminChild;
let eventCoreStdout = '';
let eventCoreStderr = '';
let localAdminStdout = '';
let localAdminStderr = '';
try {
  const eventCorePort = await freePort();
  eventCoreChild = spawn(process.execPath, [eventCoreServer], {
    cwd: eventCoreRoot,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(eventCorePort),
      DATABASE_URL: databaseUrl,
      PGSSL: 'disable',
      FORM_WEBHOOK_SECRET: 'browser-acceptance-form-secret-only',
      INTERNAL_API_TOKEN: 'browser-acceptance-internal-token-only',
      KEY_OS_ALLOWED_ORIGINS: 'https://crm.example.test',
      KEY_OS_ARGON2_MEMORY_COST_KIB: '19456',
      KEY_OS_ARGON2_TIME_COST: '2',
      KEY_OS_ARGON2_PARALLELISM: '1',
      KEY_OS_ARGON2_HASH_LENGTH: '32',
      KEY_OS_ARGON2_SALT_LENGTH: '16',
      KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'postgres-browser-acceptance-hmac-secret-32-bytes-minimum',
      KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
      KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '20',
      KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '120',
      KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
      KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '100',
      KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS: '900',
      KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS: '3600',
      KEY_OS_LOGIN_MAX_BODY_BYTES: '4096'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  eventCoreChild.stdout.setEncoding('utf8').on('data', chunk => { eventCoreStdout += chunk; });
  eventCoreChild.stderr.setEncoding('utf8').on('data', chunk => { eventCoreStderr += chunk; });
  const eventCoreUrl = 'http://127.0.0.1:' + eventCorePort;
  await waitFor(eventCoreUrl + '/health', eventCoreChild, 'event_core', body => body.ok === true);

  const localAdminPort = await freePort();
  localAdminChild = spawn(process.execPath, [localAdminServer], {
    cwd: localAdminRoot,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(localAdminPort),
      KEY_EVENT_CORE_URL: eventCoreUrl,
      KEY_EVENT_CORE_ORIGIN: 'https://crm.example.test'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  localAdminChild.stdout.setEncoding('utf8').on('data', chunk => { localAdminStdout += chunk; });
  localAdminChild.stderr.setEncoding('utf8').on('data', chunk => { localAdminStderr += chunk; });
  const baseUrl = 'http://localhost:' + localAdminPort;
  await waitFor(baseUrl + '/api/runtime', localAdminChild, 'local_admin', body => body.authProxyEnabled === true);

  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const pageErrors = [];
  const browserPages = [];

  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  browserPages.push(managerPage);
  managerPage.on('pageerror', error => pageErrors.push(error.message));
  await managerPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await managerPage.locator('#loginForm').waitFor({ state: 'visible' });
  await managerPage.locator('#authUsername').fill('manager1');
  await managerPage.locator('#authPassword').fill('ManagerPassphrase!2026');
  await managerPage.locator('#loginSubmit').click();
  await managerPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await managerPage.locator('#crmMain .crm-lead-row').first().waitFor({ state: 'visible' });

  // Manager creates a new purchase lead through the authenticated CRM form and real PostgreSQL-backed Event Core route.
  await managerPage.locator('[data-crm-create-lead]').click();
  const manualLeadForm = managerPage.locator('#crmFirstSliceCreateLeadForm');
  await manualLeadForm.waitFor({ state: 'visible' });
  await manualLeadForm.locator('[name="name"]').fill('PostgreSQL Manual Lead');
  await manualLeadForm.locator('[name="phone"]').fill('+7 999 900-00-06');
  await manualLeadForm.locator('[name="email"]').fill('manual-' + leadId + '@example.test');
  await manualLeadForm.locator('[name="source"]').fill('PostgreSQL browser acceptance');
  await manualLeadForm.locator('[name="interest"]').fill('PostgreSQL manual lead acceptance');
  const manualLeadResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads') && response.request().method() === 'POST'
  );
  await manualLeadForm.locator('button[type="submit"]').click();
  const manualLeadResponse = await manualLeadResponsePromise;
  const manualLeadBody = await manualLeadResponse.json();
  assert.equal(manualLeadResponse.status(), 201, 'manager manual lead creation must persist through Event Core');
  const manualLeadId = manualLeadBody.item?.leadId;
  assert.match(manualLeadId || '', /^[0-9a-f-]{36}$/i, 'manual lead creation must return a persisted lead ID');
  await managerPage.locator('[data-crm-lead="' + manualLeadId + '"]').waitFor({ state: 'visible' });
  const persistedManualLead = await managerPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads?limit=50', { method: 'GET', cache: 'no-store', credentials: 'same-origin' });
    const body = await response.json();
    return response.ok ? body.items?.find(item => item.lead_id === id) || null : null;
  }, manualLeadId);
  assert.equal(persistedManualLead?.interest, 'PostgreSQL manual lead acceptance');
  assert.equal('contact_phone' in (persistedManualLead || {}), false, 'manager list projection must not expose contact phone');
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const initialWorkload = await managerPage.locator('#crmMain').innerText();
  assert.match(initialWorkload, /Всего лидов\s+\d+/);
  assert.match(initialWorkload, /Без ответственного\s+[2-9]\d*/);
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await managerPage.locator('#crmMain .crm-detail-grid').waitFor({ state: 'visible' });
  assert.equal(await managerPage.locator('#crmInteractionTimeline').count(), 0, 'manager detail must not render agent interaction notes');
  const managerHistoryStatus = await managerPage.evaluate(async id =>
    (await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/interactions', {
      method: 'GET', cache: 'no-store', credentials: 'same-origin'
    })).status, leadId);
  assert.equal(managerHistoryStatus, 403, 'manager must not read agent interaction notes');

  const managerDetail = await managerPage.locator('#crmMain').innerText();
  assert.equal(managerDetail.includes('Browser Acceptance Buyer'), false, 'manager detail must not render customer identity');
  assert.equal(managerDetail.includes('+79990000002'), false, 'manager detail must not render customer phone');
  assert.equal(managerDetail.includes('browser-' + leadId + '@example.test'), false, 'manager detail must not render customer email');

  const missingCsrfStatus = await managerPage.evaluate(async id => (await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/assignment', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ targetAgentId: '00000000-0000-4000-8000-000000000003', expectedCurrentAssigneeId: null, expectedLeadVersion: 1, requestId: 'csrf-probe', taskHandoffs: [] })
  })).status, leadId);
  assert.equal(missingCsrfStatus, 403, 'manager assignment mutation without the CSRF header must be rejected');

  const assignmentPreviewResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'GET'
  );
  await managerPage.locator('[data-crm-assignment-preview]').click();
  const assignmentPreviewResponse = await assignmentPreviewResponsePromise;
  const assignmentPreviewBody = await assignmentPreviewResponse.json();
  assert.equal(assignmentPreviewResponse.status(), 200, 'manager assignment preview must be available');
  assert.ok(Number.isSafeInteger(assignmentPreviewBody.item?.leadVersion) && assignmentPreviewBody.item.leadVersion >= 1,
    'assignment preview must expose a positive lead version: ' + JSON.stringify(assignmentPreviewBody));
  const firstAssignmentForm = managerPage.locator('#crmAssignForm');
  await firstAssignmentForm.waitFor({ state: 'visible' });
  await firstAssignmentForm.locator('[name="targetAgentId"]').selectOption({ label: 'Provisioned Agent 02' });
  const firstAssigneeId = await firstAssignmentForm.locator('[name="targetAgentId"]').inputValue();
  assert.match(firstAssigneeId, /^[0-9a-f-]{36}$/i, 'manager must select a concrete active agent');
  const firstAssignmentResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await firstAssignmentForm.locator('button[type="submit"]').click();
  const firstAssignmentResponse = await firstAssignmentResponsePromise;
  const firstAssignmentResponseBody = await firstAssignmentResponse.text();
  assert.equal(firstAssignmentResponse.status(), 201,
    'Event Core must accept the manager assignment; response=' + firstAssignmentResponseBody +
    '; preview=' + JSON.stringify(assignmentPreviewBody.item) +
    '; request=' + firstAssignmentResponse.request().postData());
  const persistedAssignment = await managerPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/assignment', {
      method: 'GET', cache: 'no-store', credentials: 'same-origin'
    });
    const body = await response.json();
    return response.ok ? body.item?.currentAssigneeId : null;
  }, leadId);
  assert.equal(persistedAssignment, firstAssigneeId, 'manager assignment must persist for the selected agent');
  await managerPage.locator('#crmMain .crm-detail-grid').waitFor({ state: 'visible' });
  await managerPage.locator('[data-crm-view="workload"]').click();
  await managerPage.getByRole('heading', { name: 'Нагрузка по лидам' }).waitFor();
  const assignedWorkloadCard = managerPage.locator('.crm-workload-card').filter({ hasText: 'Provisioned Agent 02' });
  await assignedWorkloadCard.waitFor({ state: 'visible' });
  assert.match(await assignedWorkloadCard.innerText(), /1 лид/);
  await managerPage.locator('.crm-nav-item[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await managerPage.locator('[data-crm-lead="' + leadId + '"]').click();

  const agentContext = await browser.newContext();
  const agentPage = await agentContext.newPage();
  browserPages.push(agentPage);
  agentPage.on('pageerror', error => pageErrors.push(error.message));
  await agentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentPage.locator('#authUsername').fill('agent.02');
  await agentPage.locator('#authPassword').fill('AgentPassphrase!2026-02');
  await agentPage.locator('#loginSubmit').click();
  await agentPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await agentPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  assert.equal(await agentPage.locator('[data-crm-lead="' + manualLeadId + '"]').count(), 0, 'agent must not see an unassigned manager-created lead');
  await agentPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await agentPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });
  await agentPage.locator('#crmInteractionTimeline').getByText('Взаимодействий пока нет.').waitFor({ state: 'visible' });

  const agentCsrfToken = await agentPage.evaluate(() => {
    const cookie = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith('__Host-key_os_csrf='));
    return cookie ? decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1)) : null;
  });
  assert.match(agentCsrfToken || '', /^[A-Za-z0-9_-]{43}$/, 'authenticated agent must have a valid CSRF bootstrap token');

  const agentLeadCreateStatus = await agentPage.evaluate(async token => (await fetch('/api/crm/leads', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-csrf-token': token },
    body: JSON.stringify({
      requestId: '00000000-0000-4000-8000-000000000002',
      requestType: 'purchase',
      contact: { name: 'Agent Lead Probe', phone: '+79990000008', email: 'agent-lead-probe@example.test' },
      source: 'Browser acceptance',
      channel: 'website',
      interest: 'Agent role must not create leads'
    })
  })).status, agentCsrfToken);
  assert.equal(agentLeadCreateStatus, 403, 'valid CSRF must not grant an agent manager-only lead creation permission');

  const agentDetail = await agentPage.locator('.crm-detail-grid').innerText();
  assert.ok(agentDetail.includes('Browser Acceptance Buyer'), 'assigned agent must see the real PostgreSQL contact name');
  assert.ok(agentDetail.includes('+79990000002'), 'assigned agent must see the real PostgreSQL contact phone');
  assert.ok(agentDetail.includes('browser-' + leadId + '@example.test'), 'assigned agent must see the real PostgreSQL contact email');
  assert.equal(await agentPage.locator('[data-crm-assignment-preview]').count(), 0, 'agent browser must not expose manager assignment controls');

  const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  await agentPage.locator('#crmMain input[name="outcome"]').fill('Связались, согласовали следующий контакт');
  await agentPage.locator('#crmMain input[name="dueAt"]').fill(dueAt);
  await agentPage.locator('#crmMain #crmInteractionForm textarea[name="notes"]').fill('PostgreSQL browser acceptance: synthetic interaction');
  await agentPage.locator('#crmMain input[name="taskTitle"]').fill('PostgreSQL browser follow-up');
  await agentPage.locator('#crmMain #crmInteractionForm button[type="submit"]').click();
  await agentPage.locator('#crmMain #crmInteractionError').filter({ hasText: 'сохранены' }).waitFor({ state: 'visible' });
  await agentPage.locator('#crmInteractionTimeline').getByText('PostgreSQL browser acceptance: synthetic interaction').waitFor({ state: 'visible' });

  // Manager explicitly hands the open follow-up task to the new lead assignee in the same assignment transaction.
  await managerPage.locator('[data-crm-assignment-preview]').click();
  const secondAssignmentForm = managerPage.locator('#crmAssignForm');
  await secondAssignmentForm.waitFor({ state: 'visible' });
  await secondAssignmentForm.locator('[name="targetAgentId"]').selectOption({ label: 'Provisioned Agent 03' });
  const secondAssigneeId = await secondAssignmentForm.locator('[name="targetAgentId"]').inputValue();
  await secondAssignmentForm.locator('[name="reason"]').fill('PostgreSQL browser acceptance: explicit open-task handoff');
  const handoffFieldName = await secondAssignmentForm.locator('select[name^="taskRecipient_"]').first().getAttribute('name');
  assert.match(handoffFieldName || '', /^taskRecipient_[0-9a-f-]{36}$/i, 'manager handoff form must expose the open task recipient selector');
  await secondAssignmentForm.locator('select[name="' + handoffFieldName + '"]').selectOption(secondAssigneeId);
  const handedOffTaskId = handoffFieldName.slice('taskRecipient_'.length);
  const secondAssignmentResponsePromise = managerPage.waitForResponse(response =>
    response.url().endsWith('/api/crm/leads/' + leadId + '/assignment') &&
    response.request().method() === 'POST'
  );
  await secondAssignmentForm.locator('button[type="submit"]').click();
  const secondAssignmentResponse = await secondAssignmentResponsePromise;
  const secondAssignmentBody = await secondAssignmentResponse.text();
  assert.equal(secondAssignmentResponse.status(), 201,
    'manager reassignment with an explicit task handoff must succeed; response=' + secondAssignmentBody);
  const secondAssignmentPreview = await managerPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/assignment', {
      method: 'GET', cache: 'no-store', credentials: 'same-origin'
    });
    const body = await response.json();
    return response.ok ? body.item : null;
  }, leadId);
  assert.equal(secondAssignmentPreview?.currentAssigneeId, secondAssigneeId, 'lead reassignment must persist for the selected agent');
  assert.equal(secondAssignmentPreview?.tasks?.length, 1, 'open follow-up task must remain linked after reassignment');
  assert.equal(secondAssignmentPreview.tasks[0].taskId, handedOffTaskId);
  assert.equal(secondAssignmentPreview.tasks[0].assignedTo, secondAssigneeId, 'open follow-up task must be handed off to the selected agent');

  await agentPage.reload({ waitUntil: 'domcontentloaded' });
  await agentPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await agentPage.locator('#crmMain').getByText('Доступных лидов пока нет.').waitFor({ state: 'visible' });
  const formerTaskCount = await agentPage.evaluate(async () => {
    const response = await fetch('/api/crm/tasks?limit=50', { method: 'GET', cache: 'no-store', credentials: 'same-origin' });
    const body = await response.json();
    return response.ok ? body.items?.length || 0 : -1;
  });
  assert.equal(formerTaskCount, 0, 'former assignee must no longer see the handed-off task');

  const formerLeadStatus = await agentPage.evaluate(async id => (await fetch('/api/crm/leads/' + encodeURIComponent(id), {
    method: 'GET', cache: 'no-store', credentials: 'same-origin'
  })).status, leadId);
  assert.equal(formerLeadStatus, 404, 'former assignee must be denied direct lead-detail access after reassignment');
  const formerHistoryStatus = await agentPage.evaluate(async id =>
    (await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/interactions', {
      method: 'GET', cache: 'no-store', credentials: 'same-origin'
    })).status, leadId);
  assert.equal(formerHistoryStatus, 404, 'former assignee must not read interaction history after reassignment');
  const formerInteractionStatus = await agentPage.evaluate(async ({ id, token }) => (await fetch('/api/crm/leads/' + encodeURIComponent(id) + '/interactions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-csrf-token': token },
    body: JSON.stringify({
      idempotencyKey: 'former-agent-after-reassignment',
      channel: 'phone',
      direction: 'outbound',
      occurredAt: new Date().toISOString(),
      outcome: 'Unauthorized former-assignee interaction probe',
      notes: 'This mutation must be denied after reassignment.',
      nextTask: {
        title: 'Former agent must not create follow-up',
        dueAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
      }
    })
  })).status, { id: leadId, token: agentCsrfToken });
  assert.equal(formerInteractionStatus, 404, 'former assignee with a valid CSRF token must not record interactions or create follow-up tasks');

  const successorContext = await browser.newContext();
  const successorPage = await successorContext.newPage();
  browserPages.push(successorPage);
  successorPage.on('pageerror', error => pageErrors.push(error.message));
  await successorPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await successorPage.locator('#loginForm').waitFor({ state: 'visible' });
  await successorPage.locator('#authUsername').fill('agent.03');
  await successorPage.locator('#authPassword').fill('AgentPassphrase!2026-03');
  await successorPage.locator('#loginSubmit').click();
  await successorPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await successorPage.locator('[data-crm-lead="' + leadId + '"]').waitFor({ state: 'visible' });
  await successorPage.locator('[data-crm-lead="' + leadId + '"]').click();
  await successorPage.locator('#crmMain #crmInteractionForm').waitFor({ state: 'visible' });
  await successorPage.locator('#crmInteractionTimeline').getByText('PostgreSQL browser acceptance: synthetic interaction').waitFor({ state: 'visible' });
  const successorDetail = await successorPage.locator('.crm-detail-grid').innerText();
  assert.ok(successorDetail.includes('Browser Acceptance Buyer'), 'new assignee must see the reassigned customer');
  assert.ok(successorDetail.includes('+79990000002'), 'new assignee must receive authorized customer phone access');
  assert.ok(successorDetail.includes('browser-' + leadId + '@example.test'), 'new assignee must receive authorized customer email access');
  assert.equal(await successorPage.locator('[data-crm-assignment-preview]').count(), 0, 'agent browser must not expose manager assignment controls');

  await successorPage.locator('[data-crm-view="tasks"]').click();
  const handedOffTask = successorPage.locator('.crm-task-row').filter({ hasText: 'PostgreSQL browser follow-up' });
  await handedOffTask.waitFor({ state: 'visible' });
  const completeTaskButton = handedOffTask.locator('[data-crm-task-status="completed"]');
  await completeTaskButton.waitFor({ state: 'visible' });
  assert.equal(await completeTaskButton.getAttribute('data-task-id'), handedOffTaskId,
    'new assignee must receive the exact handed-off task');
  await completeTaskButton.click();
  await handedOffTask.locator('.crm-status').filter({ hasText: 'completed' }).waitFor({ state: 'visible' });
  assert.equal(await handedOffTask.locator('[data-crm-task-status="completed"]').count(), 0,
    'new assignee must be able to complete the handed-off task');
  await successorPage.reload({ waitUntil: 'domcontentloaded' });
  await successorPage.locator('#crmWorkspace').waitFor({ state: 'visible' });
  await successorPage.locator('[data-crm-view="tasks"]').click();
  const persistedHandedOffTask = successorPage.locator('.crm-task-row').filter({ hasText: 'PostgreSQL browser follow-up' });
  await persistedHandedOffTask.locator('.crm-status').filter({ hasText: 'completed' }).waitFor({ state: 'visible' });
  assert.equal(await persistedHandedOffTask.locator('[data-crm-task-status="completed"]').count(), 0,
    'completed handed-off task state must survive reload');

  // Logout must revoke the real server session, clear the CSRF cookie and hide the workspace.
  await successorPage.locator('#crmWorkspace [data-auth-logout]').click();
  await successorPage.locator('#loginForm').waitFor({ state: 'visible' });
  const meAfterLogout = await successorPage.evaluate(async () =>
    (await fetch('/api/crm/me', { method: 'GET', cache: 'no-store', credentials: 'same-origin' })).status);
  assert.equal(meAfterLogout, 401, 'logout must revoke the server-side session');
  const csrfCookieAfterLogout = await successorPage.evaluate(() =>
    document.cookie.split(';').some(part => part.trim().startsWith('__Host-key_os_csrf=')));
  assert.equal(csrfCookieAfterLogout, false, 'logout must clear the readable CSRF bootstrap cookie');
  await successorPage.reload({ waitUntil: 'domcontentloaded' });
  await successorPage.locator('#loginForm').waitFor({ state: 'visible' });
  assert.equal(await successorPage.locator('#crmWorkspace').isVisible(), false, 'reload after logout must return to the safe login screen');

  assert.deepEqual(pageErrors, [], 'PostgreSQL browser journey must not raise uncaught JavaScript errors');
  await successorContext.close();
  await agentContext.close();
  await managerContext.close();
  console.log('PASS: Chromium manager-to-agent journey against the real Event Core HTTP server and isolated PostgreSQL 16 schema.');
} catch (error) {
  console.error('First-agency PostgreSQL browser acceptance failed:', error);
  if (eventCoreStdout) console.error('Event Core stdout:', eventCoreStdout);
  if (eventCoreStderr) console.error('Event Core stderr:', eventCoreStderr);
  if (localAdminStdout) console.error('Local Admin stdout:', localAdminStdout);
  if (localAdminStderr) console.error('Local Admin stderr:', localAdminStderr);
  throw error;
} finally {
  if (browser) await browser.close().catch(() => {});
  await stopChild(localAdminChild);
  await stopChild(eventCoreChild);
}
