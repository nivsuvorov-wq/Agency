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

  const managerContext = await browser.newContext();
  const managerPage = await managerContext.newPage();
  managerPage.on('pageerror', error => pageErrors.push(error.message));
  await managerPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await managerPage.locator('#loginForm').waitFor({ state: 'visible' });
  await managerPage.locator('#authUsername').fill('manager1');
  await managerPage.locator('#authPassword').fill('ManagerPassphrase!2026');
  await managerPage.locator('#loginSubmit').click();
  await managerPage.locator('.crm-workspace').waitFor({ state: 'visible' });
  await managerPage.getByRole('heading', { name: 'Рабочее пространство' }).waitFor();

  const assignSelect = managerPage.locator('[data-crm-assign="' + leadId + '"]');
  await assignSelect.waitFor({ state: 'visible' });
  const managerWorkspace = await managerPage.locator('.crm-workspace').innerText();
  assert.equal(managerWorkspace.includes('+79990000002'), false, 'manager browser must not render customer phone');
  assert.equal(managerWorkspace.includes('browser-' + leadId + '@example.test'), false, 'manager browser must not render customer email');

  const missingCsrfStatus = await managerPage.evaluate(async () => (await fetch('/api/crm/leads', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      requestId: '00000000-0000-4000-8000-000000000001',
      requestType: 'purchase',
      contact: { name: 'CSRF Probe', phone: '+79990000009', email: 'csrf-probe@example.test' },
      source: 'Browser acceptance',
      channel: 'website',
      interest: 'CSRF mutation must be rejected'
    })
  })).status);
  assert.equal(missingCsrfStatus, 403, 'manager lead mutation without the CSRF header must be rejected');

  await assignSelect.selectOption({ label: 'Provisioned Agent 02' });
  await managerPage.locator('[data-crm-reassign="' + leadId + '"]').waitFor({ state: 'visible' });
  await managerPage.locator('.crm-assigned-label').filter({ hasText: 'Provisioned Agent 02' }).waitFor({ state: 'visible' });

  const agentContext = await browser.newContext();
  const agentPage = await agentContext.newPage();
  agentPage.on('pageerror', error => pageErrors.push(error.message));
  await agentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await agentPage.locator('#loginForm').waitFor({ state: 'visible' });
  await agentPage.locator('#authUsername').fill('agent.02');
  await agentPage.locator('#authPassword').fill('AgentPassphrase!2026-02');
  await agentPage.locator('#loginSubmit').click();
  await agentPage.locator('#crmInteractionForm').waitFor({ state: 'visible' });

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

  const agentDetail = await agentPage.locator('.crm-detail').innerText();
  assert.ok(agentDetail.includes('Browser Acceptance Buyer'), 'assigned agent must see the real PostgreSQL contact name');
  assert.ok(agentDetail.includes('+79990000002'), 'assigned agent must see the real PostgreSQL contact phone');
  assert.ok(agentDetail.includes('browser-' + leadId + '@example.test'), 'assigned agent must see the real PostgreSQL contact email');
  assert.equal(await agentPage.locator('[data-crm-assign]').count(), 0, 'agent browser must not expose manager assignment controls');

  const dueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  await agentPage.locator('input[name="outcome"]').fill('Связались, согласовали следующий контакт');
  await agentPage.locator('input[name="dueAt"]').fill(dueAt);
  await agentPage.locator('#crmInteractionForm textarea[name="notes"]').fill('PostgreSQL browser acceptance: synthetic interaction');
  await agentPage.locator('input[name="taskTitle"]').fill('PostgreSQL browser follow-up');
  await agentPage.locator('#crmInteractionForm button[type="submit"]').click();
  await agentPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' }).waitFor({ state: 'visible' });

  // Verify that the authenticated session and PostgreSQL-backed task survive a real browser reload.
  await agentPage.reload({ waitUntil: 'domcontentloaded' });
  await agentPage.locator('#crmInteractionForm').waitFor({ state: 'visible' });
  const reloadedAgentDetail = await agentPage.locator('.crm-detail').innerText();
  assert.ok(reloadedAgentDetail.includes('Browser Acceptance Buyer'), 'agent session must restore the assigned lead after reload');
  assert.ok(reloadedAgentDetail.includes('+79990000002'), 'reloaded agent session must retain authorized contact access');
  assert.equal(await agentPage.locator('[data-crm-assign]').count(), 0, 'reloaded agent session must not expose manager assignment controls');
  const followUpTask = agentPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' });
  await followUpTask.waitFor({ state: 'visible' });

  const taskId = await followUpTask.locator('[data-crm-task-status]').first().getAttribute('data-task-id');
  assert.ok(taskId, 'open follow-up task must expose its stable task ID to the authorized agent');

  // Manager reassigns the lead and explicitly hands the open task to another active agent.
  await managerPage.locator('[data-crm-reassign="' + leadId + '"]').click();
  const reassignmentForm = managerPage.locator('#crmReassignmentForm');
  await reassignmentForm.waitFor({ state: 'visible' });
  await reassignmentForm.locator('select[name="targetAgentId"]').selectOption({ label: 'Provisioned Agent 03' });
  await reassignmentForm.locator('input[name="reason"]').fill('Coverage handoff during first-agency acceptance');
  const taskRecipient = reassignmentForm.locator('select[name="taskRecipient_' + taskId + '"]');
  await taskRecipient.waitFor({ state: 'visible' });
  await taskRecipient.selectOption({ label: 'Provisioned Agent 03' });
  await reassignmentForm.locator('button[type="submit"]').click();
  await managerPage.locator('.crm-assigned-label').filter({ hasText: 'Provisioned Agent 03' }).waitFor({ state: 'visible' });

  // The former agent must lose both the lead/contact and the handed-off task.
  await agentPage.reload({ waitUntil: 'domcontentloaded' });
  await agentPage.locator('.crm-workspace').waitFor({ state: 'visible' });
  assert.equal(await agentPage.locator('#crmInteractionForm').count(), 0, 'former assignee must no longer receive the lead interaction form');
  const formerAgentWorkspace = await agentPage.locator('.crm-workspace').innerText();
  assert.equal(formerAgentWorkspace.includes('+79990000002'), false, 'former assignee must lose customer phone access after reassignment');
  assert.equal(formerAgentWorkspace.includes('browser-' + leadId + '@example.test'), false, 'former assignee must lose customer email access after reassignment');
  assert.equal(await agentPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' }).count(), 0, 'former assignee must lose the handed-off task');
  const formerLeadStatus = await agentPage.evaluate(async id => (await fetch('/api/crm/leads/' + encodeURIComponent(id), {
    method: 'GET', cache: 'no-store', credentials: 'same-origin'
  })).status, leadId);
  assert.equal(formerLeadStatus, 404, 'former assignee session must be denied direct lead-detail access after reassignment');
  const formerTaskStatus = await agentPage.evaluate(async id => (await fetch('/api/crm/tasks/' + encodeURIComponent(id), {
    method: 'GET', cache: 'no-store', credentials: 'same-origin'
  })).status, taskId);
  assert.equal(formerTaskStatus, 404, 'former assignee session must be denied direct task-detail access after handoff');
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
        description: '',
        dueAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
      }
    })
  })).status, { id: leadId, token: agentCsrfToken });
  assert.equal(formerInteractionStatus, 404, 'former assignee with a valid CSRF token must not record interactions or create follow-up tasks after reassignment');

  // The new assignee receives the lead and task, completes it, and retains the completed state after reload.
  const successorContext = await browser.newContext();
  const successorPage = await successorContext.newPage();
  successorPage.on('pageerror', error => pageErrors.push(error.message));
  await successorPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await successorPage.locator('#loginForm').waitFor({ state: 'visible' });
  await successorPage.locator('#authUsername').fill('agent.03');
  await successorPage.locator('#authPassword').fill('AgentPassphrase!2026-03');
  await successorPage.locator('#loginSubmit').click();
  await successorPage.locator('#crmInteractionForm').waitFor({ state: 'visible' });
  const successorDetail = await successorPage.locator('.crm-detail').innerText();
  assert.ok(successorDetail.includes('Browser Acceptance Buyer'), 'new assignee must see the reassigned customer');
  assert.ok(successorDetail.includes('+79990000002'), 'new assignee must receive authorized customer phone access');
  assert.ok(successorDetail.includes('browser-' + leadId + '@example.test'), 'new assignee must receive authorized customer email access');
  assert.equal(await successorPage.locator('[data-crm-assign]').count(), 0, 'agent browser must not expose manager assignment controls');
  const successorTask = successorPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' });
  await successorTask.waitFor({ state: 'visible' });
  await successorTask.locator('[data-crm-task-status="completed"]').click();
  const completedSuccessorTask = successorPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' });
  await completedSuccessorTask.locator('small').filter({ hasText: 'completed' }).waitFor({ state: 'visible' });
  assert.equal(await completedSuccessorTask.locator('[data-crm-task-status]').count(), 0, 'completed task must not expose open-task actions');

  await successorPage.reload({ waitUntil: 'domcontentloaded' });
  await successorPage.locator('#crmInteractionForm').waitFor({ state: 'visible' });
  const persistedCompletedTask = successorPage.locator('.crm-task').filter({ hasText: 'PostgreSQL browser follow-up' });
  await persistedCompletedTask.locator('small').filter({ hasText: 'completed' }).waitFor({ state: 'visible' });
  assert.equal(await persistedCompletedTask.locator('[data-crm-task-status]').count(), 0, 'completed status must survive a fresh agent page load');

  // Manager creates a new purchase lead through the UI; the manager list must remain contact-data masked.
  await managerPage.locator('[data-crm-create-toggle]').click();
  const intakeForm = managerPage.locator('#crmCreateLeadForm');
  await intakeForm.waitFor({ state: 'visible' });
  await intakeForm.locator('input[name="name"]').fill('Manual Intake Buyer');
  await intakeForm.locator('input[name="phone"]').fill('+79990000003');
  await intakeForm.locator('input[name="email"]').fill('manual-intake-browser@example.test');
  await intakeForm.locator('input[name="source"]').fill('Browser acceptance');
  await intakeForm.locator('select[name="channel"]').selectOption('website');
  await intakeForm.locator('input[name="interest"]').fill('Manual intake browser acceptance purchase');
  await intakeForm.locator('button[type="submit"]').click();
  await intakeForm.waitFor({ state: 'hidden' });
  const intakeLeadRow = managerPage.locator('.crm-lead-entry').filter({ hasText: 'Manual intake browser acceptance purchase' });
  await intakeLeadRow.waitFor({ state: 'visible' });
  const intakeLeadId = await intakeLeadRow.locator('[data-crm-open]').getAttribute('data-crm-open');
  assert.ok(intakeLeadId, 'manual lead intake must create a stable lead ID');
  const managerAfterIntake = await managerPage.locator('.crm-workspace').innerText();
  assert.equal(managerAfterIntake.includes('+79990000003'), false, 'manager list must not render manually entered customer phone');
  assert.equal(managerAfterIntake.includes('manual-intake-browser@example.test'), false, 'manager list must not render manually entered customer email');

  // Assign the manually created lead to a fourth agent through the manager UI.
  const intakeAssignSelect = managerPage.locator('[data-crm-assign="' + intakeLeadId + '"]');
  await intakeAssignSelect.waitFor({ state: 'visible' });
  await intakeAssignSelect.selectOption({ label: 'Provisioned Agent 04' });
  await managerPage.locator('.crm-assigned-label').filter({ hasText: 'Provisioned Agent 04' }).waitFor({ state: 'visible' });

  const intakeAgentContext = await browser.newContext();
  const intakeAgentPage = await intakeAgentContext.newPage();
  intakeAgentPage.on('pageerror', error => pageErrors.push(error.message));
  await intakeAgentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await intakeAgentPage.locator('#loginForm').waitFor({ state: 'visible' });
  await intakeAgentPage.locator('#authUsername').fill('agent.04');
  await intakeAgentPage.locator('#authPassword').fill('AgentPassphrase!2026-04');
  await intakeAgentPage.locator('#loginSubmit').click();
  await intakeAgentPage.locator('#crmInteractionForm').waitFor({ state: 'visible' });
  const intakeAgentDetail = await intakeAgentPage.locator('.crm-detail').innerText();
  assert.ok(intakeAgentDetail.includes('Manual Intake Buyer'), 'assigned agent must see the manually created contact');
  assert.ok(intakeAgentDetail.includes('+79990000003'), 'assigned agent must see the manually entered phone');
  assert.ok(intakeAgentDetail.includes('manual-intake-browser@example.test'), 'assigned agent must see the manually entered email');
  assert.equal(await intakeAgentPage.locator('[data-crm-assign]').count(), 0, 'manual lead assignee must not receive manager controls');

  // Duplicate phone intake must fail closed instead of creating or auto-merging a second contact.
  await managerPage.locator('[data-crm-create-toggle]').click();
  const duplicateIntakeForm = managerPage.locator('#crmCreateLeadForm');
  await duplicateIntakeForm.waitFor({ state: 'visible' });
  await duplicateIntakeForm.locator('input[name="name"]').fill('Duplicate Intake Buyer');
  await duplicateIntakeForm.locator('input[name="phone"]').fill('+79990000003');
  await duplicateIntakeForm.locator('input[name="email"]').fill('duplicate-manual-intake@example.test');
  await duplicateIntakeForm.locator('input[name="source"]').fill('Browser acceptance');
  await duplicateIntakeForm.locator('select[name="channel"]').selectOption('website');
  await duplicateIntakeForm.locator('input[name="interest"]').fill('Duplicate intake browser acceptance purchase');
  await duplicateIntakeForm.locator('button[type="submit"]').click();
  await managerPage.locator('#crmCreateLeadError').filter({ hasText: 'Телефон или email уже есть в CRM' }).waitFor({ state: 'visible' });
  assert.equal(await managerPage.locator('.crm-lead-entry').filter({ hasText: 'Duplicate intake browser acceptance purchase' }).count(), 0,
    'duplicate contact identity must not create another lead');

  // Logout must revoke the real server session, clear the CSRF cookie and hide the privileged workspace.
  await intakeAgentPage.locator('[data-auth-logout]').click();
  await intakeAgentPage.locator('#loginForm').waitFor({ state: 'visible' });
  assert.equal(await intakeAgentPage.locator('.app-shell').isVisible(), false, 'logout must hide the authenticated CRM workspace');
  const meAfterLogout = await intakeAgentPage.evaluate(async () =>
    (await fetch('/api/crm/me', { method: 'GET', cache: 'no-store', credentials: 'same-origin' })).status);
  assert.equal(meAfterLogout, 401, 'logout must revoke the server-side session');
  const contactAfterLogout = await intakeAgentPage.evaluate(async lead =>
    (await fetch('/api/crm/leads/' + encodeURIComponent(lead), { method: 'GET', cache: 'no-store', credentials: 'same-origin' })).status, intakeLeadId);
  assert.equal(contactAfterLogout, 401, 'logged-out session must not retain customer contact access');
  const csrfCookieAfterLogout = await intakeAgentPage.evaluate(() =>
    document.cookie.split(';').some(part => part.trim().startsWith('__Host-key_os_csrf=')));
  assert.equal(csrfCookieAfterLogout, false, 'logout must clear the readable CSRF bootstrap cookie');
  await intakeAgentPage.reload({ waitUntil: 'domcontentloaded' });
  await intakeAgentPage.locator('#loginForm').waitFor({ state: 'visible' });
  assert.equal(await intakeAgentPage.locator('.app-shell').isVisible(), false, 'reload after logout must return to the safe login screen');

  assert.deepEqual(pageErrors, [], 'PostgreSQL browser journey must not raise uncaught JavaScript errors');
  await intakeAgentContext.close();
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
