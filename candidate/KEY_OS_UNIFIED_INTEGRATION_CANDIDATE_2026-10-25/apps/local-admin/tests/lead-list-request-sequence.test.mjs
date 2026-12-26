import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');

test('authenticated first-slice workspace loads identity before role-scoped CRM data', () => {
  const start = appSource.indexOf('async function loadCrmWorkspace()');
  const end = appSource.indexOf("window.addEventListener('keyos:authenticated', loadCrmWorkspace);", start);
  assert.ok(start >= 0 && end > start);
  const loader = appSource.slice(start, end);
  assert.match(loader, /crmRequest\('\/api\/crm\/me'\)/);
  assert.ok(loader.indexOf("crmRequest('/api/crm/me')") < loader.indexOf("crmRequest('/api/crm/leads?limit=50')"));
  assert.match(loader, /crmRequest\('\/api\/crm\/leads\?limit=50'\)/);
  assert.match(loader, /crmState\.user\.role === 'manager'[\s\S]*?crmRequest\('\/api\/crm\/agents\?limit=100'\)/);
  assert.match(loader, /crmState\.user\.role === 'agent'[\s\S]*?crmRequest\('\/api\/crm\/tasks\?limit=50'\)/);
  assert.match(appSource, /window\.addEventListener\('keyos:authenticated', loadCrmWorkspace\)/);
  assert.match(appSource, /if \(!runtime\.authProxyEnabled\) loadAll\(\)/);
});

test('manager initial assignment previews current state and commits the selected active agent', () => {
  const start = appSource.indexOf("const select = event.target.closest('[data-crm-assign]')");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {\n  const form = event.target;", start);
  assert.ok(start >= 0 && end > start);
  const handler = appSource.slice(start, end);
  assert.match(handler, /crmRequest\('\/api\/crm\/leads\/'[\s\S]*?\/assignment/);
  assert.match(handler, /preview\.item\.currentAssigneeId \|\| preview\.item\.tasks\?\.length/);
  assert.match(handler, /expectedCurrentAssigneeId: null/);
  assert.match(handler, /expectedLeadVersion: preview\.item\.leadVersion/);
  assert.match(handler, /targetAgentId/);
  assert.match(handler, /requestId/);
});

test('manager initial assignment preserves its request ID across ambiguous retries and rotates on target change', () => {
  const start = appSource.indexOf("const select = event.target.closest('[data-crm-assign]')");
  const end = appSource.indexOf("document.addEventListener('submit', async event => {\n  const form = event.target;", start);
  const handler = appSource.slice(start, end);
  assert.match(handler, /select\.dataset\.requestId \|\| \(select\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(handler, /select\.dataset\.requestTargetAgentId !== targetAgentId/);
  const postStart = handler.indexOf("method: 'POST'");
  const successReset = handler.indexOf('delete select.dataset.requestId;', postStart);
  assert.ok(postStart >= 0 && successReset > postStart);
});
