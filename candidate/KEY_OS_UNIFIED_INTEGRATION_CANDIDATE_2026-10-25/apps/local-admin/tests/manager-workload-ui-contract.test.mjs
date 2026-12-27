import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('manager workspace loads one server-side workload summary without paging lead rows for counts', () => {
  assert.match(app, /workloadSummary: null/);
  const loaderStart = app.indexOf('async function loadCrmWorkspace()');
  const loaderEnd = app.indexOf("window.addEventListener('keyos:authenticated'", loaderStart);
  assert.ok(loaderStart >= 0 && loaderEnd > loaderStart);
  const loader = app.slice(loaderStart, loaderEnd);
  assert.match(loader, /crmRequest\('\/api\/crm\/workload'\)/);
  assert.match(loader, /Promise\.all\(\[/);
  assert.match(loader, /crmState\.workloadSummary = workload\.item \|\| null/);
  assert.match(loader, /crmState\.user\.role === 'manager'/);
  assert.match(loader, /crmState\.workloadSummary = null/);
});

test('manager workload renderer exposes aggregate counts only, never task or contact records', () => {
  const start = app.indexOf('function renderManagerWorkloadPanel()');
  const end = app.indexOf('function renderCrmWorkspace()', start);
  assert.ok(start >= 0 && end > start);
  const renderer = app.slice(start, end);
  for (const field of [
    'summary.totalLeads', 'summary.unassignedLeads', 'summary.inactiveOwnerLeads',
    'summary.openTasksForInactiveOwners', 'agent.openTasks', 'agent.overdueTasks',
    'agent.dueTodayTasks', 'agent.qualified'
  ]) assert.ok(renderer.includes(field), 'missing aggregate field: ' + field);
  assert.doesNotMatch(renderer, /task\.id|task\.title|task\.description|contact_name|contact_phone|contact_email|lead_id/);
  assert.match(app, /manager \? renderManagerWorkloadPanel\(\) : ''/);
});
