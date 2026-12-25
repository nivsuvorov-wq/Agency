import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('AP-01 calendar UI stays hidden until its deferred schema is explicitly enabled', () => {
  assert.match(app, /const AP01_CALENDAR_ENABLED = false;/);
  assert.match(app, /AP01_CALENDAR_ENABLED\?'<button type="button" data-crm-view="calendar"/);
  assert.match(app, /AP01_CALENDAR_ENABLED\?'<button type="button" class="outline-button" data-bm-showing=/);
  assert.match(app, /async function loadCalendarEvents\(\)\{\s*if \(!AP01_CALENDAR_ENABLED\) return;/);
  assert.match(app, /async function loadShowingFeedback\(eventId\)\{\s*if \(!AP01_CALENDAR_ENABLED\) return;/);
  assert.match(app, /scheduleBuyerShowing&&AP01_CALENDAR_ENABLED/);
});

test('calendar is a separate CRM workspace view and does not block lead workspace loading', () => {
  assert.match(app, /data-crm-view="calendar"/);
  assert.match(app, /crmState\.view === 'calendar'/);
  assert.match(app, /async function loadCalendarEvents\(\)/);
  assert.match(app, /crmRequest\('\/api\/crm\/calendar\/events\?/);
});

test('calendar UI creates buyer meetings and multi-property showings through the calendar API', () => {
  assert.match(app, /id="crmCalendarCreateForm"/);
  assert.match(app, /name="eventPurpose"/);
  assert.match(app, /leads\.filter\(lead=>lead\.request_type==='purchase'\)/);
  assert.match(app, /!purchaseLeads\.length\?'disabled':''/);
  assert.match(app, /Нет доступных заявок на покупку/);
  assert.match(app, /name="propertyIds" multiple/);
  assert.match(app, /purpose==='showing'&&!propertyIds\.length/);
  assert.match(app, /crmRequest\('\/api\/crm\/calendar\/events',\{method:'POST',body\}\)/);
  assert.match(app, /Ответственный агент показа — текущий ответственный по заявке/);
  assert.match(app, /сначала переназначьте лид/);
  assert.doesNotMatch(app, /body\.responsibleAgentId/);
});

test('calendar UI exposes cancellation, completion, attendance and attendee responses', () => {
  assert.match(app, /data-cal-complete/);
  assert.match(app, /data-cal-cancel/);
  assert.match(app, /data-cal-attendance/);
  assert.match(app, /data-cal-response/);
  assert.match(app, /canCancel=isScheduled&&\(!isShowing\|\|manager\|\|Date\.now\(\)<new Date\(item\.starts_at\)\.getTime\(\)\)/);
  assert.match(app, /url\+='\/attendance'/);
  assert.match(app, /url\+='\/response'/);
});

test('calendar create and actions retain request IDs across retries and do not claim inventory reservation', () => {
  assert.match(app, /form\.dataset\.requestId\|\|\(form\.dataset\.requestId=crypto\.randomUUID\(\)\)/);
  assert.match(app, /button\.dataset\.requestId\|\|\(button\.dataset\.requestId=crypto\.randomUUID\(\)\)/);
  assert.match(app, /Бронирование и резервирование инвентаря здесь не выполняются/);
  assert.match(app, /напоминания пока отключены/);
});


test('shortlist statuses are displayed but not editable before transition policy approval', () => {
  assert.match(app, /Предложен/);
  assert.match(app, /Показан/);
  assert.doesNotMatch(app, /data-bm-shortlist-status/);
});


test('buyer shortlist can hand off the selected lead and property into a prefilled showing form', () => {
  assert.match(app, /data-bm-showing=/);
  assert.match(app, /crmState\.calendar\.draft=\{leadId:crmState\.selectedLeadId,propertyIds:\[scheduleBuyerShowing\.dataset\.bmShowing\]\}/);
  assert.match(app, /cal\.draft\?\.leadId===lead\.lead_id\?'selected':''/);
  assert.match(app, /cal\.draft\?\.propertyIds\?\.includes\(p\.id\)\?'selected':''/);
  assert.match(app, /cal\.draft\?'selected'/);
  assert.match(app, /crmState\.calendar\.draft=null/);
});


test('held showing exposes responsible-agent per-property feedback with version history and correction reason', () => {
  assert.match(app, /data-cal-feedback-open/);
  assert.match(app, /data-property-feedback-form/);
  assert.match(app, /attendance_result==='held'/);
  assert.match(app, /responsible_agent_id===crmState\.user\?\.id/);
  assert.match(app, /feedback_history/);
  assert.match(app, /Причина исправления/);
  assert.match(app, /idempotencyKey:requestId/);
  assert.match(app, /calendar\/events\/'.*\/property-feedback/);
});

test('only the current responsible agent sees the held-showing feedback and next-task authoring form', () => {
  assert.match(app, /item\.responsible_agent_id===crmState\.user\.id&&item\.lead_responsible_user_id===crmState\.user\.id&&isShowing&&item\.status==='completed'&&item\.attendance_result==='held'/);
  assert.match(app, /data-showing-feedback-form/);
  assert.match(app, /calendarEventId:feedbackForm\.dataset\.calendarEventId/);
  assert.match(app, /nextTask:\{title:data\.get\('taskTitle'\),dueAt:dueAt\.toISOString\(\),priority:'normal'\}/);
  assert.match(app, /\/api\/crm\/leads\/\+encodeURIComponent\(feedbackForm\.dataset\.leadId\)\+'\/interactions'/);
  assert.match(app, /feedbackForm\.dataset\.requestId\|\|\(feedbackForm\.dataset\.requestId=crypto\.randomUUID\(\)\)/);
  assert.match(app, /occurredAt:feedbackForm\.dataset\.occurredAt\|\|\(feedbackForm\.dataset\.occurredAt=new Date\(\)\.toISOString\(\)\)/);
});

test('manager can inspect held-showing property feedback in read-only mode', () => {
  assert.match(app, /canViewFeedback=canRecordFeedback\|\|\(manager&&isShowing&&item\.status==='completed'&&item\.attendance_result==='held'\)/);
  assert.match(app, /if\(manager\)return '<article class="crm-panel crm-showing-property-feedback crm-showing-property-feedback-readonly">/);
  assert.match(app, /manager\?'Просмотреть обратную связь':'Зафиксировать реакцию по объектам'/);
  assert.match(app, /data-property-feedback-form/);
  assert.match(app, /const feedbackForm=crmState\.user\?\.role==='agent'&&item\.responsible_agent_id===crmState\.user\.id&&item\.lead_responsible_user_id===crmState\.user\.id/);
});

test('calendar read model and UI expose the showing-linked follow-up task', () => {
  assert.match(app, /item\.follow_up_task\?'<small class="crm-follow-up-task">Следующее действие:/);
  assert.match(app, /item\.follow_up_task\.title/);
  assert.match(app, /item\.follow_up_task\.status/);
  assert.match(app, /item\.follow_up_task\.due_at/);
  assert.match(app, /item\.follow_up_task\.assignee_name/);
});
