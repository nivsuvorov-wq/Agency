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

test('manager workload loader is manager-only and ignores stale responses', () => {
  const loader = sourceBetween('async function loadManagerWorkload', 'async function loadBuyerMatching');
  assert.match(loader, /crmState\.user\?\.role !== 'manager'/);
  assert.match(loader, /crmRequest\('\/api\/crm\/workload'\)/);
  assert.match(loader, /requestSequence = \+\+state\.requestSequence/);
  assert.match(loader, /state\.requestSequence !== requestSequence/);
  assert.match(loader, /crmState\.user\?\.role === 'manager'/);
});

test('manager workload panel renders aggregate counts only', () => {
  const renderer = sourceBetween('function renderCrmWorkspace() {', 'const CRM_CATALOG_LABELS');
  const workloadStart = renderer.indexOf('const workloadPanel = manager');
  const workloadEnd = renderer.indexOf('root.innerHTML', workloadStart);
  assert.notEqual(workloadStart, -1);
  assert.notEqual(workloadEnd, -1);
  const workloadMarkup = renderer.slice(workloadStart, workloadEnd);
  assert.match(workloadMarkup, /const workloadPanel = manager/);
  assert.match(workloadMarkup, /workloadSummary\.unassignedLeads/);
  assert.match(workloadMarkup, /workloadSummary\.inactiveOwnerLeads/);
  assert.match(workloadMarkup, /agent\.openTasks/);
  assert.match(workloadMarkup, /agent\.overdueTasks/);
  assert.match(workloadMarkup, /agent\.dueTodayTasks/);
  assert.match(workloadMarkup, /workloadSummary\.openTasksForInactiveOwners/);
  assert.doesNotMatch(workloadMarkup, /task\.(?:id|title|description)/);
});

test('workspace bootstrap loads workload for managers and invalidates it for agents', () => {
  const bootstrap = sourceBetween('async function loadCrmWorkspace()', "window.addEventListener('keyos:authenticated'");
  assert.match(bootstrap, /await loadManagerWorkload\(\{ render: false \}\)/);
  assert.match(bootstrap, /crmState\.workload\.requestSequence \+= 1/);
  assert.match(bootstrap, /crmState\.workload\.summary = null/);
});
