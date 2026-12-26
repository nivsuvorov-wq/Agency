import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = relative => readFile(resolve(here, relative), 'utf8');
const [index, auth, workspace, demo] = await Promise.all([
  read('../public/index.html'),
  read('../public/auth-ui.js'),
  read('../public/crm-ui.js'),
  read('../public/app.js')
]);

test('Event Core authenticated sessions mount the CRM workspace, not the synthetic demo shell', () => {
  assert.match(index, /id="crmWorkspace" class="crm-workspace" hidden/);
  assert.match(index, /href="\/crm\.css"/);
  assert.match(index, /src="\/crm-ui\.js"/);
  assert.match(auth, /document\.querySelector\('\.app-shell'\)\?\.setAttribute\('hidden', ''\)/);
  assert.match(auth, /auth\$\('#crmWorkspace'\)\?\.removeAttribute\('hidden'\)/);
  assert.match(auth, /keyos:authenticated/);
});

test('legacy app bundle is not mounted beside the canonical authenticated CRM workspace', () => {
  assert.match(index, /src="\\/crm-ui\\.js"/);
  assert.doesNotMatch(index, /src="\\/app\\.js"/,
    'app.js contains a second authenticated CRM implementation with global handlers and must remain unmounted');
});

test('delegated buyer requirement submit reads the submitted form element', () => {
  assert.match(workspace, /async function crmSubmitBuyerRequirement\\(event\\)\\s*\\{\\s*event\\.preventDefault\\(\\);\\s*const form = event\\.target;/);
});

test('authenticated workspace script has an isolated scope and cannot redeclare demo globals', () => {
  assert.match(workspace, /^\(\(\) => \{/);
  assert.match(workspace, /\}\)\(\);\\?\s*$/);
});

test('legacy demo interaction handler is scoped to the hidden demo shell', () => {
  assert.match(demo, /if \(!form\.closest\('\.app-shell'\) \|\| form\.id !== 'crmInteractionForm'\) return;/);
});

test('manager-facing lead labels never use contact identity', () => {
  assert.match(workspace, /const mayViewContact = crmState\.user\?\.role !== 'manager'/);
  assert.match(workspace, /crmLeadLabel\(lead\)/);
  assert.doesNotMatch(workspace, /contact\?\.name/);
});

test('first-slice CRM navigation and reads are role-scoped through Event Core endpoints', () => {
  assert.match(workspace, /\/api\/crm\/me/);
  assert.match(workspace, /\/api\/crm\/leads\?/);
  assert.match(workspace, /\/api\/crm\/tasks\?/);
  assert.match(workspace, /crmState\.user\?\.role === 'manager'/);
  assert.match(workspace, /lead\.contact_phone/);
  assert.match(workspace, /lead\.contact_email/);
  assert.match(workspace, /Агент видит только назначенные ему лиды/);
  assert.doesNotMatch(workspace, /\/api\/crm\/contacts\//, 'lead detail uses only the supported scoped lead endpoint');
});

test('manager can create a purchase lead through the protected Event Core endpoint', () => {
  assert.match(workspace, /data-crm-create-lead/);
  assert.match(workspace, /if \(manager && crmState\.createLeadOpen\)/);
  assert.match(workspace, /crmFirstSliceCreateLeadForm/);
  assert.match(workspace, /crmRequest\('\/api\/crm\/leads', \{[\s\S]*?method: 'POST'/);
  assert.match(workspace, /requestType: 'purchase'/);
  assert.match(workspace, /contact: \{ name, phone, email \}/);
  assert.match(workspace, /if \(!name \|\| \(!phone && !email\)\)/);
  assert.match(workspace, /contact_identity_conflict/);
  assert.match(workspace, /form\.dataset\.requestId \|\| \(form\.dataset\.requestId = crypto\.randomUUID\(\)\)/);
});

test('agent interaction command records an employee-owned follow-up with an idempotency key', () => {
  assert.match(workspace, /\/interactions/);
  assert.match(workspace, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(workspace, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(workspace, /delete form\.dataset\.idempotencyKey/);
  assert.match(workspace, /delete form\.dataset\.occurredAt/);
  assert.match(workspace, /interactionForm\.addEventListener\('input'/);
  assert.doesNotMatch(workspace, /idempotencyKey: crypto\.randomUUID/);
  assert.doesNotMatch(workspace, /assignedTo:/, 'server derives task assignee from the authenticated principal');
  assert.match(workspace, /nextTask:/);
  assert.match(workspace, /x-csrf-token/);
});

test('manager workload uses a server-side aggregate and never downloads lead/contact rows', () => {
  assert.match(workspace, /data-crm-view="workload"/);
  assert.match(workspace, /if \(view === 'workload' && crmState\.user\?\.role !== 'manager'\) view = 'leads'/);
  const loaderStart = workspace.indexOf('async function crmLoadWorkload()');
  const loaderEnd = workspace.indexOf('async function crmSetView', loaderStart);
  assert.ok(loaderStart >= 0 && loaderEnd > loaderStart);
  const loader = workspace.slice(loaderStart, loaderEnd);
  assert.match(loader, /crmRequest\('\/api\/crm\/workload'/);
  assert.match(loader, /crmState\.workloadSummary = data\.item/);
  assert.doesNotMatch(loader, /crmLoadLeads|leadBefore|pages < 20|\/api\/crm\/agents/);
  const start = workspace.indexOf('function crmRenderWorkload');
  const end = workspace.indexOf('function crmRenderLeadDetail', start);
  assert.ok(start >= 0 && end > start, 'manager workload renderer must exist');
  const renderer = workspace.slice(start, end);
  assert.doesNotMatch(renderer, /contact_name|contact_phone|contact_email|crmState\.leads/);
  assert.match(renderer, /summary\.totalLeads/);
  assert.match(renderer, /summary\.unassignedLeads/);
  assert.match(renderer, /summary\.inactiveOwnerLeads/);
  assert.match(renderer, /summary\.agents/);
  assert.match(renderer, /item\.qualified/);
  assert.match(renderer, /item\.openTasks/);
  assert.match(renderer, /item\.overdueTasks/);
  assert.match(renderer, /item\.dueTodayTasks/);
  assert.match(renderer, /summary\.openTasksForInactiveOwners/);
  assert.doesNotMatch(renderer, /задачи агентов в эту сводку не входят/);
});

test('assigned agents receive a scoped interaction timeline while manager detail omits it', () => {
  assert.match(workspace, /crmInteractionTimeline/);
  assert.match(workspace, /crmLoadInteractions\(id\)/);
  assert.match(workspace, /interactionItems: \[\]/);
  assert.match(workspace, /interactionBefore: null/);
  assert.match(workspace, /data-crm-more-interactions/);
  assert.match(workspace, /crmLoadInteractions\(crmState\.selectedLead\.lead_id, \{ append: true \}\)/);
  assert.match(workspace, /limit: '50'/);
  assert.match(workspace, /\/interactions\?/);
  assert.match(workspace, /crmState\.user\?\.role !== 'agent'/);
  assert.match(workspace, /crmEscape\(item\.notes\)/);
  assert.match(workspace, /crmEscape\(item\.outcome/);
});

test('closed agent leads cannot create new interactions or tasks until a manager reopens them', () => {
  const start = workspace.indexOf('function crmRenderLeadDetail(lead)');
  const end = workspace.indexOf('async function crmSubmitLeadStatus', start);
  assert.ok(start >= 0 && end > start, 'lead detail renderer and status handler must exist');
  const detail = workspace.slice(start, end);
  assert.match(detail, /Лид закрыт\. Чтобы продолжить работу и создавать новые задачи, менеджер должен повторно открыть его\./);
  assert.match(detail, /if \(interactionForm\) \{/,
    'closed agent detail must not initialize a missing interaction form');
  assert.match(detail, /status === 'closed' \? '[^']*' : /,
    'closed status must select the non-interactive detail branch');
});

test('manager reassignment requires an explicit recipient for every open task', () => {
  assert.match(workspace, /\/assignment/);
  assert.match(workspace, /taskHandoffs = tasks\.map/);
  assert.match(workspace, /expectedAssigneeId: task\.assignedTo/);
  assert.match(workspace, /expectedVersion: task\.taskVersion/);
  assert.match(workspace, /newAssigneeId: String\(values\.get\('taskRecipient_'/);
  assert.match(workspace, /Выберите активного исполнителя для каждой открытой задачи/);
  assert.match(workspace, /requestId,\s*reason,\s*taskHandoffs/);
});

test('manager assignment preview ignores stale results after lead or view changes', () => {
  assert.match(workspace, /assignmentRequestSequence: 0/);
  const start = workspace.indexOf('async function crmAssignmentPreview()');
  const end = workspace.indexOf('async function crmLoadWorkload()', start);
  assert.ok(start >= 0 && end > start);
  const preview = workspace.slice(start, end);
  assert.match(preview, /const selectionSequence = crmState\.selectedLeadRequestSequence/);
  assert.match(preview, /const requestSequence = \+\+crmState\.assignmentRequestSequence/);
  assert.match(preview, /crmState\.selectedLead\?\.lead_id === leadId/);
  assert.match(preview, /crmState\.view === 'leads' && crmState\.user\?\.role === 'manager'/);
  assert.ok((preview.match(/if \(!isCurrent\(\)\) return;/g) || []).length >= 3);
  assert.match(preview, /if \(isCurrent\(\) && target\.isConnected\)/);
  assert.match(preview, /if \(crmState\.view === 'leads' && crmState\.selectedLead\?\.lead_id === leadId\) await crmOpenLead\(leadId\)/);
  assert.match(workspace, /async function crmOpenLead\(id\) \{\s*crmState\.assignmentRequestSequence \+= 1;/);
  assert.match(workspace, /async function crmLoadLeads\([\s\S]*?crmState\.assignmentRequestSequence \+= 1;/);
  assert.match(workspace, /async function crmSetView\(view\)[\s\S]*?crmState\.assignmentRequestSequence \+= 1;/);
});

test('task completion and cancellation use the named status endpoint and never permit reopening from the UI', () => {
  assert.match(workspace, /\/api\/crm\/tasks\/.*\/status/);
  assert.match(workspace, /body: JSON\.stringify\(\{ status \}\)/);
  assert.match(workspace, /'completed', 'cancelled'/);
  assert.match(workspace, /data-crm-task-status="completed"/);
  assert.match(workspace, /data-crm-task-status="cancelled"/);
  assert.match(workspace, /taskStatusAction\.dataset\.crmTaskStatus/);
  assert.match(workspace, /task\.status === 'open'/);
  assert.doesNotMatch(workspace, /status: 'open'\s*\}\)/);
});

test('interaction form supports an optional follow-up with a mandatory reason when omitted', () => {
  assert.match(workspace, /name="hasNextTask" type="checkbox" checked/);
  assert.match(workspace, /name="noNextActionReason" maxlength="200"/);
  assert.match(workspace, /Почему следующий шаг не требуется/);
  assert.match(workspace, /crmSyncInteractionFollowUp\(interactionForm\)/);
  assert.match(workspace, /if \(!hasNextTask && !noNextActionReason\)/);
  assert.match(workspace, /noNextActionReason/);
  assert.match(workspace, /причина отсутствия следующего шага сохранены/);
});

test('CRM requests are same-origin, no-store, and escape all API-provided text before HTML rendering', () => {
  assert.match(workspace, /cache: 'no-store'/);
  assert.match(workspace, /credentials: 'same-origin'/);
  assert.match(workspace, /const crmEscape = value => String\(value \?\? ''\)/);
  assert.match(workspace, /crmEscape\(lead\.source/);
  assert.match(workspace, /crmEscape\(task\.title/);
});


test('rapid lead switching ignores stale lead-detail responses and invalidates history on navigation', async () => {

  assert.match(workspace, /selectedLeadRequestSequence: 0/);
  assert.match(workspace, /async function crmOpenLead\(id\)[\s\S]*?const requestSequence = \+\+crmState\.selectedLeadRequestSequence[\s\S]*?if \(requestSequence !== crmState\.selectedLeadRequestSequence \|\| crmState\.view !== 'leads'\) return;[\s\S]*?crmState\.selectedLead = data\.item/);
  assert.match(workspace, /async function crmLoadLeads\([\s\S]*?crmState\.selectedLeadRequestSequence \+= 1;[\s\S]*?crmState\.interactionRequestSequence \+= 1;/);
});


test('task list ignores stale responses after navigation to another workspace view', async () => {

  assert.match(workspace, /taskRequestSequence: 0/);
  assert.match(workspace, /async function crmLoadTasks\([\s\S]*?const requestSequence = \+\+crmState\.taskRequestSequence[\s\S]*?if \(requestSequence !== crmState\.taskRequestSequence \|\| crmState\.view !== 'tasks'\) return;[\s\S]*?crmState\.tasks = append \?/);
  assert.match(workspace, /async function crmSetView\(view\)[\s\S]*?crmState\.taskRequestSequence \+= 1;[\s\S]*?crmState\.view = view/);
});


test('manager workload ignores stale aggregate responses after navigation to another view', () => {
  assert.match(workspace, /workloadRequestSequence: 0/);
  assert.match(workspace, /async function crmLoadWorkload\(\)[\s\S]*?const requestSequence = \+\+crmState\.workloadRequestSequence[\s\S]*?const isCurrent = \(\) => requestSequence === crmState\.workloadRequestSequence && crmState\.view === 'workload'[\s\S]*?await crmRequest\('\/api\/crm\/workload'\)[\s\S]*?if \(!isCurrent\(\)\) return;[\s\S]*?crmState\.workloadSummary = data\.item[\s\S]*?crmRenderWorkload\(\)/);
  assert.match(workspace, /async function crmSetView\(view\)[\s\S]*?crmState\.workloadRequestSequence \+= 1;[\s\S]*?crmState\.view = view/);
});


test('manager workload is independent of lead-list pagination and its 1,000-row cap', () => {
  const start = workspace.indexOf('async function crmLoadWorkload()');
  const end = workspace.indexOf('async function crmSetView', start);
  const loader = workspace.slice(start, end);
  assert.doesNotMatch(loader, /crmLoadLeads|leadBefore|pages < 20/);
  assert.match(loader, /crmRequest\('\/api\/crm\/workload'/);
});


test('failed task completion or cancellation request restores its action button for retry', () => {
  assert.match(workspace, /if \(taskStatusAction\.disabled \|\| !taskId \|\| !\['completed', 'cancelled'\]\.includes\(status\)\) return;[\s\S]*?taskStatusAction\.disabled = true;[\s\S]*?try \{[\s\S]*?crmRequest\([\s\S]*?catch \(error\) \{[\s\S]*?if \(taskStatusAction\.isConnected\) taskStatusAction\.disabled = false;[\s\S]*?throw error;/);
});


test('logout invalidates pending CRM bootstrap and clears prior employee workspace data', () => {
  assert.match(workspace, /bootstrapRequestSequence: 0/);
  assert.match(workspace, /if \(requestSequence !== crmState\.bootstrapRequestSequence\) return;/);
  assert.match(workspace, /function crmResetAfterLogout\(\) \{[\s\S]*?bootstrapRequestSequence \+= 1;[\s\S]*?leadRequestSequence \+= 1;[\s\S]*?selectedLeadRequestSequence \+= 1;[\s\S]*?interactionRequestSequence \+= 1;[\s\S]*?taskRequestSequence \+= 1;[\s\S]*?workloadRequestSequence \+= 1;[\s\S]*?crmState\.user = null;[\s\S]*?crmState\.leads = \[\];[\s\S]*?crmState\.workloadSummary = null;[\s\S]*?crmState\.tasks = \[\];[\s\S]*?crmRoot\.replaceChildren\(\);/);
  assert.match(workspace, /addEventListener\('keyos:logout', crmResetAfterLogout\)/);
});


test('stale lead-detail errors cannot replace the currently selected lead', () => {
  const start = workspace.indexOf('async function crmOpenLead(id)');
  const end = workspace.indexOf('async function crmLoadInteractions', start);
  assert.ok(start >= 0 && end > start);
  const loader = workspace.slice(start, end);
  assert.match(loader, /try \{[\s\S]*?await crmRequest\([\s\S]*?if \(requestSequence !== crmState\.selectedLeadRequestSequence \|\| crmState\.view !== 'leads'\) return;[\s\S]*?catch \(error\) \{[\s\S]*?if \(requestSequence !== crmState\.selectedLeadRequestSequence \|\| crmState\.view !== 'leads'\) return;[\s\S]*?throw error;/);
});

test('lead-list errors are suppressed after leaving leads and workload views', () => {
  const start = workspace.indexOf('async function crmLoadLeads(');
  const end = workspace.indexOf('async function crmSubmitLead', start);
  assert.ok(start >= 0 && end > start);
  const loader = workspace.slice(start, end);
  assert.match(loader, /catch \(error\) \{[\s\S]*?if \(requestSequence !== crmState\.leadRequestSequence \|\| !\['leads', 'workload'\]\.includes\(crmState\.view\)\) return false;[\s\S]*?throw error;/);
});


test('agent and manager can submit the audited lead qualification workflow', () => {
  assert.match(workspace, /id="crmQualificationForm"/);
  assert.match(workspace, /name="qualificationStatus"/);
  assert.match(workspace, /value="pending"/);
  assert.match(workspace, /value="qualified"/);
  assert.match(workspace, /value="disqualified"/);
  assert.match(workspace, /name="disqualificationReason"/);
  assert.match(workspace, /disqualificationReason\.required = qualificationStatus\.value === 'disqualified'/);
  assert.match(workspace, /if \(qualificationStatus\.value !== 'disqualified'\) disqualificationReason\.value = ''/);
  assert.match(workspace, /crmRequest\('\/api\/crm\/leads\/' \+ encodeURIComponent\(leadId\) \+ '\/qualification'/);
  assert.match(workspace, /method: 'PATCH'/);
  assert.match(workspace, /crmSubmitQualification/);
  assert.match(workspace, /Причину нужно очистить, если лид не дисквалифицирован/);
  assert.match(workspace, /Причина дисквалификации/);
});


test('stale qualification responses cannot overwrite a newly selected lead', () => {
  const start = workspace.indexOf('async function crmSubmitQualification');
  const end = workspace.indexOf('async function crmLoadLeads', start);
  assert.ok(start >= 0 && end > start);
  const submit = workspace.slice(start, end);
  assert.match(submit, /const requestSequence = crmState\.selectedLeadRequestSequence/);
  assert.match(submit, /requestSequence !== crmState\.selectedLeadRequestSequence \|\|[\s\S]*?crmState\.selectedLead\?\.lead_id !== leadId/);
  assert.match(submit, /catch \(failure\)[\s\S]*?requestSequence === crmState\.selectedLeadRequestSequence/);
});

test('operational lead status controls preserve lifecycle separation and require explicit reasons', () => {
  assert.match(workspace, /Операционный статус/);
  assert.match(workspace, /data-target-status="in_progress"/);
  assert.match(workspace, /data-target-status="closed"/);
  assert.match(workspace, /name="reason"[^>]*required/);
  assert.match(workspace, /lifecycle_version/);
  assert.match(workspace, /expectedLifecycleVersion/);
  assert.match(workspace, /\/api\/crm\/leads\/' \+ encodeURIComponent\(leadId\) \+ '\/status/);
  assert.match(workspace, /KEY_CRM_OPEN_TASKS_BLOCK_CLOSE/);
  assert.match(workspace, /KEY_CRM_STALE_LIFECYCLE_VERSION/);
  assert.match(workspace, /Закрытый лид может повторно открыть только менеджер/);
  assert.match(workspace, /manager\) \{\s*statusControls = '<form id="crmLeadStatusForm"/);
  assert.match(workspace, /crmOpenLead\(leadId\)/);
  assert.doesNotMatch(workspace, /crmState\.selectedLead\.status = targetStatus/,
    'status is never optimistically changed before Event Core confirms the command');
});
