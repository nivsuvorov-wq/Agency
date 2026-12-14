import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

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
  assert.match(app, /responsibleAgentId/);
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


test('only the current responsible agent sees held-showing feedback and next-task form', () => {
  assert.match(app, /item\.responsible_agent_id===crmState\.user\.id&&item\.lead_responsible_user_id===crmState\.user\.id&&isShowing&&item\.status==='completed'&&item\.attendance_result==='held'/);
  assert.match(app, /data-showing-feedback-form/);
  assert.match(app, /calendarEventId:feedbackForm\.dataset\.calendarEventId/);
  assert.match(app, /nextTask:\{title:data\.get\('taskTitle'\),dueAt:dueAt\.toISOString\(\),priority:'normal'\}/);
  assert.match(app, /\/api\/crm\/leads\/\+encodeURIComponent\(feedbackForm\.dataset\.leadId\)\+'\/interactions'/);
  assert.match(app, /feedbackForm\.dataset\.requestId\|\|\(feedbackForm\.dataset\.requestId=crypto\.randomUUID\(\)\)/);
  assert.match(app, /occurredAt:feedbackForm\.dataset\.occurredAt\|\|\(feedbackForm\.dataset\.occurredAt=new Date\(\)\.toISOString\(\)\)/);
});
