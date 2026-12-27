import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');

function sourceBetween(startMarker, endMarker) {
  const start = appSource.indexOf(startMarker);
  const end = appSource.indexOf(endMarker, start);
  assert.notEqual(start, -1, 'source start marker must exist: ' + startMarker);
  assert.notEqual(end, -1, 'source end marker must exist: ' + endMarker);
  return appSource.slice(start, end);
}

const loaderStart = appSource.indexOf('async function loadCrmLeads(');
const loaderEnd = appSource.indexOf('\nasync function loadBuyerMatching(', loaderStart);
assert.notEqual(loaderStart, -1, 'cursor-based lead loader must exist');
assert.notEqual(loaderEnd, -1, 'buyer matching loader must follow lead list loader');
const loader = appSource.slice(loaderStart, loaderEnd);

test('lead list loader snapshots cursor inputs and ignores stale responses', () => {
  assert.match(loader, /const loadSequence = \+\+crmLeadListLoadSequence/);
  assert.match(loader, /const before = append \? crmState\.leadCursor : null/);
  assert.match(loader, /params\.set\('before', before\)/);
  assert.match(loader, /if \(loadSequence !== crmLeadListLoadSequence\) return/);
  assert.ok(loader.indexOf('if (loadSequence !== crmLeadListLoadSequence) return') < loader.indexOf('crmState.leads ='),
    'stale responses must not replace the current lead list');
  assert.match(appSource, /let crmLeadListLoadSequence = 0/);
  assert.match(appSource, /data-crm-load-more-leads/);
});

test('manager workload uses a separate stale-safe aggregate and never reads task details', () => {
  const loader = sourceBetween('async function loadManagerWorkloadSummary()', 'async function loadCrmWorkspace()');
  assert.match(loader, /const requestSequence = \+\+state\.requestSequence/);
  assert.match(loader, /crmRequest\('\/api\/crm\/workload'\)/);
  assert.match(loader, /requestSequence === state\.requestSequence && crmState\.user\?\.role === 'manager'/);
  assert.match(loader, /if \(isCurrent\(\)\) state\.summary = result\.item/);

  const renderer = sourceBetween('function renderManagerWorkloadPanel()', 'function renderCrmWorkspace()');
  assert.match(renderer, /data-crm-workload-summary/);
  assert.match(renderer, /data-crm-workload-agent/);
  assert.match(renderer, /openTasks|overdueTasks|dueTodayTasks/);
  assert.doesNotMatch(renderer, /task\.(?:id|title|description)|contact_name|contact_phone|contact_email/);
  assert.match(appSource, /await loadManagerWorkloadSummary\(\)/);
  assert.match(appSource, /data-crm-workload-refresh/);
});

test('lead reassignment requires an independent active-agent recipient choice for every open task', () => {
  const renderer = sourceBetween('function renderLeadReassignmentPanel(lead)', 'function renderCrmWorkspace()');
  assert.match(renderer, /targetAgents = crmState\.agents\.filter/);
  assert.match(renderer, /name="targetAgentId" required/);
  assert.match(renderer, /name="reason" required maxlength="1000"/);
  assert.match(renderer, /preview\.leadVersion/);
  assert.match(renderer, /preview\.tasks/);
  assert.match(renderer, /name="taskRecipient_/);
  assert.match(renderer, /Выберите активного агента/);

  const handler = sourceBetween(
    "document.addEventListener('submit', async event => {\n  const form = event.target;\n  if (form.id !== 'crmReassignmentForm') return;",
    "document.addEventListener('submit', async event => {\n  const createForm = event.target;"
  );
  for (const expression of [
    /expectedCurrentAssigneeId: preview\.currentAssigneeId/,
    /expectedLeadVersion: preview\.leadVersion/,
    /taskId: task\.taskId/,
    /expectedAssigneeId: task\.assignedTo/,
    /expectedVersion: task\.taskVersion/,
    /newAssigneeId: String\(data\.get\('taskRecipient_'/,
    /reason,/,
    /requestId: state\.requestId/
  ]) assert.match(handler, expression);
  assert.match(handler, /state\.needsRefresh = true/);
  assert.match(handler, /KEY_ASSIGNMENT_/);
});
