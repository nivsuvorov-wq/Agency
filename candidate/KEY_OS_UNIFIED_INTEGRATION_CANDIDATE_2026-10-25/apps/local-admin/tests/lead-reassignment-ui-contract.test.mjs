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

test('manager lead list exposes reassignment only for already assigned leads', () => {
  const renderer = sourceBetween('function renderCrmWorkspace() {', 'const CRM_CATALOG_LABELS');
  assert.match(renderer, /data-crm-reassign=/);
  assert.match(renderer, /data-crm-assign=/);
  assert.match(renderer, /lead\.responsible_user_id/);
  assert.match(renderer, /const actionsPanel = .*manager \? renderLeadReassignmentPanel\(selected\)/);
  assert.match(renderer, /panel\('actions', actionsPanel\)/);
});

test('reassignment preview is fetched for one lead and discarded when its panel is replaced', () => {
  const loader = sourceBetween('async function loadLeadReassignmentPreview(leadId)', 'function renderLeadReassignmentPanel');
  assert.match(loader, /\/api\/crm\/leads\/.*\/assignment/);
  assert.match(loader, /crmState\.reassignment !== state/);
  assert.match(loader, /currentAssigneeId/);
});

test('reassignment form requires a reason and an explicit active-agent choice for every open task', () => {
  const renderer = sourceBetween('function renderLeadReassignmentPanel(lead)', 'function renderCrmWorkspace()');
  assert.match(renderer, /targetAgents = crmState\.agents\.filter/);
  assert.match(renderer, /name="targetAgentId" required/);
  assert.match(renderer, /name="reason" required maxlength="1000"/);
  assert.match(renderer, /preview\.leadVersion/);
  assert.match(renderer, /preview\.tasks/);
  assert.match(renderer, /name="taskRecipient_/);
  assert.match(renderer, /Выберите активного агента/);
  assert.doesNotMatch(renderer, /item\.id === task\.assignedTo \? 'selected'/,
    'every open task recipient must be chosen explicitly, not preselected silently');
});

test('reassignment command uses the exact previewed lead and task versions and full task set', () => {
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

test('reassignment retry keeps its idempotency key until form input changes', () => {
  assert.match(appSource, /state\.requestId \|\| \(state\.requestId = crypto\.randomUUID\(\)\)/);
  assert.match(appSource, /event\.target\.form\?\.id === 'crmReassignmentForm'\) crmState\.reassignment\.requestId = null/);
});

test('manager workload loader is manager-only and ignores stale responses', () => {
  const loader = sourceBetween('async function loadManagerWorkload', 'async function loadBuyerMatching');
  assert.ok(loader.includes("crmState.user?.role !== 'manager'"));
  assert.ok(loader.includes("crmRequest('/api/crm/workload')"));
  assert.ok(loader.includes('const requestSequence = ++state.requestSequence'));
  assert.ok(loader.includes('state.requestSequence !== requestSequence'));
  assert.ok(loader.includes("crmState.user?.role === 'manager'"));
});

test('manager workload panel renders aggregate counts without task-level details', () => {
  const renderer = sourceBetween('function renderCrmWorkspace() {', 'const CRM_CATALOG_LABELS');
  const workloadStart = renderer.indexOf('const workloadPanel = manager');
  const workloadEnd = renderer.indexOf('root.innerHTML', workloadStart);
  assert.notEqual(workloadStart, -1);
  assert.notEqual(workloadEnd, -1);
  const workloadMarkup = renderer.slice(workloadStart, workloadEnd);
  assert.ok(workloadMarkup.includes('workloadSummary.totalLeads'));
  assert.ok(workloadMarkup.includes('workloadSummary.unassignedLeads'));
  assert.ok(workloadMarkup.includes('workloadSummary.inactiveOwnerLeads'));
  assert.ok(workloadMarkup.includes('agent.total'));
  assert.ok(workloadMarkup.includes('agent.active'));
  assert.ok(workloadMarkup.includes('agent.qualified'));
  assert.ok(workloadMarkup.includes('agent.closed'));
  assert.ok(workloadMarkup.includes('agent.openTasks'));
  assert.ok(workloadMarkup.includes('agent.overdueTasks'));
  assert.ok(workloadMarkup.includes('agent.dueTodayTasks'));
  assert.ok(workloadMarkup.includes('workloadSummary.openTasksForInactiveOwners'));
  assert.doesNotMatch(workloadMarkup, /task\.(?:id|title|description)/);
});

test('workspace bootstrap loads workload for managers and invalidates it for agents', () => {
  const bootstrap = sourceBetween('async function loadCrmWorkspace()', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes('await loadManagerWorkload({ render: false })'));
  assert.ok(bootstrap.includes('crmState.workload.requestSequence += 1'));
  assert.ok(bootstrap.includes('crmState.workload.summary = null'));
});

test('logout invalidates pending manager workload and clears aggregate data', () => {
  const clickHandler = sourceBetween("document.addEventListener('click', async event => {", 'const identityRefresh');
  assert.ok(clickHandler.includes('crmState.workload.requestSequence += 1'));
  assert.ok(clickHandler.includes('crmState.workload.summary = null'));
  assert.ok(clickHandler.includes('crmState.workload.loading = false'));
});

test('manager inline assignment previews an unassigned lead and commits its expected version', () => {
  const changeHandler = sourceBetween("document.addEventListener('change', async event => {", "document.addEventListener('submit'");
  assert.ok(changeHandler.includes("event.target.closest('[data-crm-assign]')"));
  assert.ok(changeHandler.includes("const preview = await crmRequest('/api/crm/leads/' + encodeURIComponent(leadId) + '/assignment')"));
  assert.ok(changeHandler.includes('if (preview.item.currentAssigneeId || preview.item.tasks?.length)'));
  assert.ok(changeHandler.includes('expectedCurrentAssigneeId: null'));
  assert.ok(changeHandler.includes('expectedLeadVersion: preview.item.leadVersion'));
  assert.ok(changeHandler.includes("toast('Лид назначен агенту.')"));
});

test('agent workspace loads assigned tasks and renders completion/cancellation actions only for open tasks', () => {
  const renderer = sourceBetween("const tasks = agent ? '<section class=\"crm-panel crm-tasks\"", 'const workloadState');
  assert.ok(renderer.includes('data-crm-task-status=\"completed\"'));
  assert.ok(renderer.includes('data-crm-task-status=\"cancelled\"'));
  assert.ok(renderer.includes("task.status === 'open'"));
  const bootstrap = sourceBetween('async function loadCrmWorkspace()', "window.addEventListener('keyos:authenticated'");
  assert.ok(bootstrap.includes("crmRequest('/api/crm/tasks?limit=50')"));
  assert.ok(bootstrap.includes("if (crmState.user.role === 'agent')"));
});

test('agent task status action posts the selected terminal state and reloads the workspace', () => {
  const handler = sourceBetween("const taskAction = event.target.closest('[data-crm-task-status]')", "const open = event.target.closest('[data-crm-open]')");
  assert.ok(handler.includes("['completed', 'cancelled'].includes(status)"));
  assert.ok(handler.includes("crmRequest('/api/crm/tasks/' + encodeURIComponent(taskId) + '/status'"));
  assert.ok(handler.includes("method: 'PATCH', body: { status }"));
  assert.ok(handler.includes('await loadCrmWorkspace()'));
});

test('agent lead actions include the required interaction and next-task form', () => {
  const renderer = sourceBetween('function renderCrmWorkspace() {', 'const CRM_CATALOG_LABELS');
  assert.ok(renderer.includes('if (agent) {'), 'agent-only interaction form must remain inside the agent branch');
  assert.ok(renderer.includes('interaction = \'<form id="crmInteractionForm"'), 'agent branch must render the interaction form');
  assert.ok(renderer.includes('Менеджерский режим: просмотр лидов'), 'manager branch must remain read-only');
  assert.ok(renderer.includes('Запись взаимодействий доступна ответственному агенту.'), 'manager branch must explain the agent-only write boundary');
  assert.ok(renderer.includes('name="channel"'));
  assert.ok(renderer.includes('name="direction"'));
  assert.ok(renderer.includes('name="dueAt" type="datetime-local" required'));
  assert.ok(renderer.includes('name="taskTitle" required'));
});

test('agent interaction submission persists an idempotent interaction and next task, then reloads the workspace', () => {
  const handler = sourceBetween("if (form.id !== 'crmInteractionForm') return;", "if (form.id !== 'crmLeadStatusForm') return;");
  assert.ok(handler.includes('new FormData(form)'));
  assert.ok(handler.includes("new Date(data.get('dueAt'))"));
  assert.ok(handler.includes("crmRequest('/api/crm/leads/' + encodeURIComponent(form.dataset.leadId) + '/interactions'"));
  assert.ok(handler.includes('idempotencyKey'));
  assert.ok(handler.includes("nextTask: { title: data.get('taskTitle'), dueAt: dueAt.toISOString(), priority: 'normal' }"));
  assert.ok(handler.includes("toast('Взаимодействие и следующая задача сохранены атомарно.')"));
  assert.ok(handler.includes('await loadCrmWorkspace()'));
});

test('lead status UI exposes only role-appropriate forward transitions and requires reasons for close/reopen', () => {
  const renderer = sourceBetween('function renderLeadStatusPanel(selected) {', 'async function loadContactIdentityReviews()');
  assert.ok(renderer.includes("selected.status === 'new' ? 'in_progress' : selected.status === 'in_progress' ? 'closed' : (manager ? 'in_progress' : '')"));
  assert.ok(renderer.includes("const reasonRequired = nextStatus === 'closed' || selected.status === 'closed'"));
  assert.ok(renderer.includes('data-current-status='));
  assert.ok(renderer.includes('data-lifecycle-version='));
  assert.ok(renderer.includes('reasonRequired ? \'required\' : \'\''));
});

test('lead status submission sends the expected lifecycle version and rejects missing close/reopen reasons', () => {
  const handler = sourceBetween("if (form.id !== 'crmLeadStatusForm') return;", '\n});');
  assert.ok(handler.includes('expectedLifecycleVersion: version'));
  assert.ok(handler.includes("if ((status === 'closed' || currentStatus === 'closed') && !reason)"));
  assert.ok(handler.includes("['new', 'in_progress', 'closed'].includes(currentStatus)"));
  assert.ok(handler.includes('await loadCrmWorkspace()'));
});
