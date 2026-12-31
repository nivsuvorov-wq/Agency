import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

function sourceBetween(start, end) {
  const from = app.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = app.indexOf(end, from);
  assert.notEqual(to, -1, `missing end marker: ${end}`);
  return app.slice(from, to);
}

test('deal record tab is deep-linkable and visible to both manager and agent roles', () => {
  const writer = sourceBetween('function writeCrmUrlState(', 'function readCrmUrlState()');
  const reader = sourceBetween('function readCrmUrlState()', 'function writeCrmWorkspaceUrlState');
  const restore = sourceBetween('function restoreCrmWorkspaceUrlState(', 'async function crmRequest');
  assert.match(writer, /'deals'/);
  assert.match(reader, /'deals'/);
  assert.match(restore, /'deals'/);
  assert.match(restore, /\['details','actions','matching','relations','deals'\]/);
  assert.match(restore, /\['details','actions','timeline','matching','relations','deals'\]/);
  assert.match(app, /deals: \{/);
  assert.match(app, /data-crm-record-tab="deals"/);
});

test('booking inbox exposes the server-scoped deal list for manager and original booking agent', () => {
  const reader = sourceBetween('function readCrmUrlState()', 'function readCrmCalendarUrlState()');
  const restore = sourceBetween('function restoreCrmWorkspaceUrlState(', 'async function crmRequest');
  assert.match(reader, /requestedView === 'calendar' \|\| requestedView === 'deals'/);
  assert.match(restore, /parsed\.view === 'deals'/);
  assert.match(app, /function renderCrmDealInbox\(\)/);
  assert.match(app, /crmRequest\('\/api\/crm\/deals\?limit=100'\)/);
  assert.match(app, /Бронирования по вашим текущим лидам и записи, которые вы оформили ранее/);
});

test('lead record URL writes the selected tab only for a selected record', () => {
  const writer = sourceBetween('function writeCrmUrlState(', 'function readCrmUrlState()');
  assert.match(writer, /recordTab='details'/);
  assert.match(writer, /if\(recordId&&\['details','actions','timeline','matching','relations','deals'\]\.includes\(recordTab\)\)params\.set\('crmRecordTab',recordTab\)/);
  assert.match(writer, /'crmRecordTab'/);
  assert.match(writer, /history\.pushState/);
});

test('lead record URL restores only recognized tab identifiers', () => {
  const reader = sourceBetween('function readCrmUrlState()', 'function writeCrmWorkspaceUrlState');
  assert.match(reader, /params\.get\('crmRecordTab'\)/);
  assert.match(reader, /\['details','actions','timeline','matching','relations','deals'\]\.includes/);
  assert.match(reader, /recordTab:null/);
});

test('record-tab restoration preserves manager-only timeline visibility', () => {
  const restore = sourceBetween('function restoreCrmWorkspaceUrlState(', 'async function crmRequest');
  assert.match(restore, /crmState\.user\?\.role==='agent'/);
  assert.match(restore, /\['details','actions','timeline','matching','relations','deals'\]/);
  assert.match(restore, /\['details','actions','matching','relations','deals'\]/);
});

test('deal tab is accepted by the record-tab click handler for manager and agent roles', () => {
  const handler = sourceBetween("const recordTab = event.target.closest('[data-crm-record-tab]');", "const reassignButton = event.target.closest('[data-crm-reassign]');");
  assert.match(handler, /const allowed = crmState\.user\?\.role === 'agent' \? \['details','actions','matching','relations','deals'\] : \['details','actions','timeline','matching','relations','deals'\]/);
  assert.match(handler, /if \(tab === 'deals'\) loadCrmDeals\(crmState\.selectedLeadId\)/);
});

test('tab navigation creates a browser-history entry and section navigation clears lead tab state', () => {
  const handler = sourceBetween("const recordTab = event.target.closest('[data-crm-record-tab]')", "const reassignButton = event.target.closest('[data-crm-reassign]')");
  assert.match(handler, /writeCrmUrlState\(\)/);
  assert.match(handler, /renderCrmWorkspace\(\)/);
  assert.match(app, /'crmRecord','crmRecordTab'\]\.forEach\(key=>url\.searchParams\.delete\(key\)\)/);
});


test('leaving the lead workspace invalidates in-flight timeline, relations and matching reads', () => {
  const invalidation = sourceBetween('function invalidateCrmWorkspaceReadRequests(nextSection)', 'async function loadRealEstateCatalog');
  assert.match(invalidation, /crmState\.timeline\.requestSequence\s*\+=\s*1/);
  assert.match(invalidation, /crmState\.timeline\.loading\s*=\s*false/);
  assert.match(invalidation, /crmState\.relations\.requestSequence\s*\+=\s*1/);
  assert.match(invalidation, /crmState\.relations\.loading\s*=\s*false/);
  assert.match(invalidation, /crmState\.buyerMatching\.requestSequence\s*\+=\s*1/);
  assert.match(invalidation, /crmState\.buyerMatching\.loading\s*=\s*false/);
});

test('buyer-matching background refresh does not rerender an inactive interaction form', () => {
  const loader = sourceBetween('async function loadBuyerMatching(', 'function renderBuyerMatchingPanel(');
  assert.equal((loader.match(/if \(crmState\.recordTab === 'matching'\) renderCrmWorkspace\(\);/g) || []).length, 2);
  assert.doesNotMatch(loader, /(^|\n)\s*renderCrmWorkspace\\(\\);/);
  assert.match(loader, /state\.loading = false;\s*if \(crmState\.recordTab === 'matching'\) renderCrmWorkspace\(\);/);
});

test('interaction retries preserve the original idempotency key and occurredAt until payload edits or success', () => {
  const listeners = sourceBetween("document.addEventListener('input', event => {\n  if (['crmInteractionForm', 'crmCreateLeadForm'].includes(event.target.form?.id))", "document.addEventListener('change', event => {\n  if (event.target.form?.id === 'crmInteractionForm')");
  assert.match(listeners, /delete event\.target\.form\.dataset\.idempotencyKey/);
  assert.match(listeners, /delete event\.target\.form\.dataset\.occurredAt/);
  const submit = sourceBetween("document.addEventListener('submit', async event => {\n  const form = event.target;\n  if (form.id !== 'crmInteractionForm') return;", "\n});");
  assert.match(submit, /form\.dataset\.idempotencyKey \|\| \(form\.dataset\.idempotencyKey = crypto\.randomUUID\(\)\)/);
  assert.match(submit, /form\.dataset\.occurredAt \|\| \(form\.dataset\.occurredAt = new Date\(\)\.toISOString\(\)\)/);
  assert.match(submit, /body: \{ idempotencyKey,[\s\S]*?occurredAt,/);
});


const calendarApp = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
function calendarSourceBetween(start, end) {
  const from = calendarApp.indexOf(start); assert.notEqual(from, -1, 'missing calendar source: ' + start);
  const to = calendarApp.indexOf(end, from); assert.notEqual(to, -1, 'missing calendar end: ' + end);
  return calendarApp.slice(from, to);
}
test('calendar view restores week and manager assignee filters from the URL', () => {
  assert.match(calendarApp, /function readCrmCalendarUrlState\(/);
  assert.match(calendarApp, /function writeCrmCalendarUrlState\(/);
  assert.match(calendarApp, /crmCalendarAssignee/);
  assert.match(calendarApp, /crmCalendarFrom/);
});
test('calendar create form posts an idempotent showing command for a scoped lead and available property', () => {
  const submit = calendarSourceBetween("if (form.id !== 'crmCalendarCreateShowingForm') return;", "\ndocument.addEventListener('submit', async event => {");
  assert.match(submit, /eventPurpose: 'showing'/);
  assert.match(submit, /responsibleAgentId/);
  assert.match(submit, /propertyIds/);
  assert.match(submit, /requestId/);
});
test('calendar completion and attendance commands carry optimistic versions and stable request IDs', () => {
  const handlers = calendarSourceBetween("const cancelButton = event.target.closest('[data-calendar-cancel]');", "document.addEventListener('input', event => {");
  assert.match(handlers, /expectedVersion:Number\(/);
  for (const control of ['cancelButton', 'completeShowingButton', 'attendanceButton']) {
    assert.match(handlers, new RegExp('crmCommandRequestId\\(' + control + ',command,'));
    assert.match(handlers, new RegExp('crmClearCommandRequestId\\(' + control + '\\)'));
  }
  assert.match(handlers, /attendanceResult/);
});


test('showing create retries retain the original command request ID until success', () => {
  const submit = calendarSourceBetween("if (form.id !== 'crmCalendarCreateShowingForm') return;", "\ndocument.addEventListener('submit', async event => {");
  assert.match(submit, /crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(submit, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(submit, /catch \(error\) \{[\s\S]*?formError = error\.message/);
  assert.doesNotMatch(submit, /catch \(error\) \{[\s\S]*?crmClearCommandRequestId\(calendarForm\)/);
  assert.match(calendarApp, /previous\?\.fingerprint === fingerprint\) return previous\.requestId/);
  assert.match(calendarApp, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(calendarApp, /window\.sessionStorage\.setItem\(storageKey, requestId\)/);
});


test('calendar event retries preserve command keys until the server confirms the mutation', () => {
  const handlers = calendarSourceBetween("const cancelButton = event.target.closest('[data-calendar-cancel]');", "document.addEventListener('input', event => {");
  for (const control of ['cancelButton', 'completeShowingButton', 'responseButton', 'attendanceButton']) {
    assert.match(handlers, new RegExp('crmCommandRequestId\\(' + control + ',command,'));
    assert.match(handlers, new RegExp('crmClearCommandRequestId\\(' + control + '\\)'));
  }
  assert.match(handlers, /catch\(error\)\{crmState\.calendar\.error=error\.message/);
  assert.match(handlers, /catch \(error\) \{ crmState\.calendar\.error = error\.message/);
});


test('calendar can reschedule a future showing with optimistic versioning and stable idempotency', () => {
  assert.match(calendarApp, /data-calendar-reschedule=/);
  assert.match(calendarApp, /id="crmCalendarRescheduleForm"/);
  assert.match(calendarApp, /if \(form\.id === 'crmCalendarRescheduleForm'\)/);
  assert.match(calendarApp, /expectedVersion:Number\(form\.dataset\.version\)/);
  assert.match(calendarApp, /startsAt:startsAt\.toISOString\(\),endsAt:endsAt\.toISOString\(\)/);
  assert.match(calendarApp, /crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
});
test('calendar event provides a scoped path from showing outcome to the existing lead follow-up workspace', () => {
  assert.match(calendarApp, /data-calendar-open-lead=/);
  assert.match(calendarApp, /crmState\.recordTab = 'actions'/);
  assert.match(calendarApp, /writeCrmUrlState\(\)/);
});
