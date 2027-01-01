import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPostgresAuthSessionStore } from '../src/auth-session-store.mjs';
import { readFirstSliceRuntimeConfig } from '../src/first-slice-runtime-config.mjs';
import { prepareContactIdentityIntake, createContactIdentityReviewCase } from '../src/contact-identity-intake.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const eventCoreRoot = path.resolve(here, '..');
const eventCoreEntry = path.join(eventCoreRoot, 'src', 'server.mjs');
const localAdminRoot = path.resolve(here, '../../../local-admin');
const localAdminEntry = path.join(localAdminRoot, 'src', 'server.mjs');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForHttp(url, child, label, logs) {
  const deadline = Date.now() + 20000;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(label + ' exited before readiness:\n' + logs.join(''));
    }
    try {
      const response = await fetch(url);
      if (response.ok) return;
      lastError = 'HTTP ' + response.status;
    } catch (error) {
      lastError = error?.message || String(error);
    }
    await delay(100);
  }
  throw new Error(label + ' readiness timed out (' + lastError + '):\n' + logs.join(''));
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise(resolve => child.once('exit', resolve)),
    delay(4000)
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}


async function assertManagerCalendarShowingBrowser(client, managerPage, agentPage, otherAgentPage, managerId, agentId, otherAgentId, initialAssignment, catalogRecords) {
  const { leadId, contactId } = initialAssignment, { propertyId, projectName } = catalogRecords;
  const contact = await client.query('SELECT name FROM key_contacts WHERE id=$1::uuid', [contactId]); assert.equal(contact.rowCount, 1);
  const contactName = contact.rows[0].name, suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const privateDescription = 'CALENDAR_PRIVATE_DESCRIPTION_' + suffix, privateLocation = 'CALENDAR_PRIVATE_LOCATION_' + suffix;
  const startsAt = new Date(Date.now() - 2 * 60 * 60 * 1000), endsAt = new Date(Date.now() - 60 * 60 * 1000);
  const localDateTime = value => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const origin = new URL(managerPage.url()).origin;
  await managerPage.goto(origin + '/?crmView=calendar', { waitUntil: 'domcontentloaded' });
  await managerPage.locator('.crm-calendar').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.locator('[data-calendar-create-toggle]').click();
  const form = managerPage.locator('#crmCalendarCreateShowingForm');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await form.locator('select[name="leadId"] option[value="' + leadId + '"]').waitFor({ state: 'attached', timeout: 20000 });
  await form.locator('select[name="propertyId"] option[value="' + propertyId + '"]').waitFor({ state: 'attached', timeout: 20000 });
  await form.locator('select[name="leadId"]').selectOption(leadId);
  await form.locator('select[name="propertyId"]').selectOption(propertyId);
  await form.locator('input[name="startsAt"]').fill(localDateTime(startsAt));
  await form.locator('input[name="endsAt"]').fill(localDateTime(endsAt));
  await form.locator('input[name="location"]').fill(privateLocation);
  await form.locator('textarea[name="description"]').fill(privateDescription);
  const createResponsePromise = managerPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events' && response.request().method() === 'POST');
  await form.locator('button[type="submit"]').click();
  const createResponse = await createResponsePromise, createBody = await createResponse.json();
  assert.equal(createResponse.status(), 201);
  assert.equal(createBody.item?.event_purpose, 'showing');
  assert.equal(createBody.item?.status, 'scheduled');
  assert.equal(createBody.item?.contact_id, null);
  assert.equal(createBody.item?.contact_name, '');
  assert.equal(createBody.item?.title, 'Показ недвижимости');
  assert.equal(createBody.item?.description, '');
  assert.equal(createBody.item?.location, '');
  const eventId = createBody.item?.id; assert.match(eventId || '', /^[0-9a-f-]{36}$/i);
  const persisted = await client.query('SELECT id,lead_id,contact_id,event_purpose,status,responsible_agent_id,created_by,version FROM key_calendar_events WHERE id=$1::uuid', [eventId]);
  assert.equal(persisted.rowCount, 1);
  assert.equal(persisted.rows[0].lead_id, leadId);
  assert.equal(persisted.rows[0].contact_id, contactId);
  assert.equal(persisted.rows[0].event_purpose, 'showing');
  assert.equal(persisted.rows[0].status, 'scheduled');
  assert.equal(persisted.rows[0].responsible_agent_id, agentId);
  assert.equal(persisted.rows[0].created_by, managerId);
  assert.equal(Number(persisted.rows[0].version), 1);
  const propertyLink = await client.query('SELECT ep.property_id,p.external_availability,pr.name AS project_name FROM key_calendar_event_properties ep JOIN key_properties p ON p.id=ep.property_id JOIN key_projects pr ON pr.id=p.project_id WHERE ep.event_id=$1::uuid AND ep.removed_at IS NULL', [eventId]);
  assert.equal(propertyLink.rowCount, 1);
  assert.equal(propertyLink.rows[0].property_id, propertyId);
  assert.equal(propertyLink.rows[0].external_availability, 'available');
  assert.equal(propertyLink.rows[0].project_name, projectName);
  const fetchCalendarItem = async page => page.evaluate(async id => {
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
    const to = new Date(from); to.setDate(to.getDate() + 7);
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
    const response = await fetch('/api/crm/calendar/events?' + query.toString(), { credentials: 'same-origin', cache: 'no-store' });
    const body = await response.json(); return { status: response.status, item: body.items?.find(item => item.id === id) || null };
  }, eventId);
  const managerProjection = await fetchCalendarItem(managerPage);
  assert.equal(managerProjection.status, 200); assert.ok(managerProjection.item);
  assert.equal(managerProjection.item.contact_id, null); assert.equal(managerProjection.item.contact_name, '');
  assert.equal(managerProjection.item.title, 'Показ недвижимости'); assert.equal(managerProjection.item.description, ''); assert.equal(managerProjection.item.location, '');
  const managerCard = managerPage.locator('[data-calendar-event="' + eventId + '"]');
  await managerCard.waitFor({ state: 'visible', timeout: 20000 });
  const managerText = await managerCard.innerText();
  assert.ok(managerText.includes(projectName)); assert.equal(managerText.includes(contactName), false); assert.equal(managerText.includes(privateDescription), false);
  const managerWeek = new URL(managerPage.url()).searchParams.get('crmCalendarFrom');
  await managerPage.locator('[data-calendar-assignee]').selectOption(agentId);
  await managerPage.waitForFunction(id => new URL(location.href).searchParams.get('crmCalendarAssignee') === id, agentId);
  await managerPage.locator('[data-calendar-event="' + eventId + '"]').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.locator('[data-calendar-week="next"]').click();
  await managerPage.waitForFunction(previous => new URL(location.href).searchParams.get('crmCalendarFrom') !== previous, managerWeek);
  assert.equal(await managerPage.locator('[data-calendar-event="' + eventId + '"]').count(), 0);
  await managerPage.goBack({ waitUntil: 'domcontentloaded' });
  await managerPage.locator('[data-calendar-event="' + eventId + '"]').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.reload({ waitUntil: 'domcontentloaded' });
  await managerPage.locator('[data-calendar-event="' + eventId + '"]').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(managerPage.url()).searchParams.get('crmCalendarAssignee'), agentId);
  await agentPage.goto(origin + '/?crmView=calendar', { waitUntil: 'domcontentloaded' });
  const agentCard = agentPage.locator('[data-calendar-event="' + eventId + '"]');
  await agentCard.waitFor({ state: 'visible', timeout: 20000 });
  const agentProjection = await fetchCalendarItem(agentPage);
  assert.equal(agentProjection.status, 200); assert.equal(agentProjection.item.contact_id, contactId);
  assert.equal(agentProjection.item.contact_name, contactName); assert.equal(agentProjection.item.description, privateDescription); assert.equal(agentProjection.item.location, privateLocation);
  const agentText = await agentCard.innerText(); assert.ok(agentText.includes(contactName)); assert.ok(agentText.includes(privateDescription));
  const otherAgentProjection = await fetchCalendarItem(otherAgentPage);
  assert.equal(otherAgentProjection.status, 200); assert.equal(otherAgentProjection.item, null);
  const completeResponsePromise = agentPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events/' + eventId && response.request().method() === 'PATCH');
  await agentCard.locator('[data-calendar-complete]').click();
  const completeResponse = await completeResponsePromise; assert.equal(completeResponse.status(), 200);
  const completedState = await client.query('SELECT status,attendance_result,version FROM key_calendar_events WHERE id=$1::uuid', [eventId]);
  assert.equal(completedState.rows[0].status, 'completed'); assert.equal(completedState.rows[0].attendance_result, null); assert.equal(Number(completedState.rows[0].version), 2);
  const attendanceSelect = agentPage.locator('[data-calendar-attendance-result="' + eventId + '"]');
  await attendanceSelect.waitFor({ state: 'visible', timeout: 20000 }); await attendanceSelect.selectOption('held');
  const attendanceResponsePromise = agentPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events/' + eventId + '/attendance' && response.request().method() === 'POST');
  await agentPage.locator('[data-calendar-record-attendance="' + eventId + '"]').click();
  const attendanceResponse = await attendanceResponsePromise; assert.equal(attendanceResponse.status(), 200);
  const finalState = await client.query('SELECT status,attendance_result,version FROM key_calendar_events WHERE id=$1::uuid', [eventId]);
  assert.equal(finalState.rows[0].status, 'completed'); assert.equal(finalState.rows[0].attendance_result, 'held'); assert.equal(Number(finalState.rows[0].version), 3);
  const audit = await client.query('SELECT event_type,before_state::text AS before_state,after_state::text AS after_state FROM key_audit_events WHERE entity_type=\'calendar_event\' AND entity_id=$1::uuid ORDER BY occurred_at,id', [eventId]);
  assert.deepEqual(audit.rows.map(row => row.event_type), ['calendar_event.created','calendar_event.updated','calendar_event.attendance_recorded']);
  const auditText = audit.rows.map(row => row.before_state + row.after_state).join(' ');
  assert.equal(auditText.includes(contactName), false); assert.equal(auditText.includes(privateDescription), false); assert.equal(auditText.includes(privateLocation), false);

  // The assigned agent also schedules a future showing; the manager later verifies visibility and cancels it.
  await agentPage.locator('[data-calendar-create-toggle]').click();
  const secondForm = agentPage.locator('#crmCalendarCreateShowingForm');
  await secondForm.waitFor({ state: 'visible', timeout: 20000 });
  const futureStart = new Date(Date.now() + 3 * 60 * 60 * 1000), futureEnd = new Date(Date.now() + 4 * 60 * 60 * 1000);
  await secondForm.locator('select[name="leadId"]').selectOption(leadId);
  await secondForm.locator('select[name="propertyId"]').selectOption(propertyId);
  await secondForm.locator('input[name="startsAt"]').fill(localDateTime(futureStart));
  await secondForm.locator('input[name="endsAt"]').fill(localDateTime(futureEnd));
  const secondCreatePromise = agentPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events' && response.request().method() === 'POST');
  await secondForm.locator('button[type="submit"]').click();
  const secondCreate = await secondCreatePromise, secondBody = await secondCreate.json();
  assert.equal(secondCreate.status(), 201);
  const secondEventId = secondBody.item?.id; assert.match(secondEventId || '', /^[0-9a-f-]{36}$/i);
  await agentPage.reload({ waitUntil: 'domcontentloaded' });
  await agentPage.locator('.crm-calendar').waitFor({ state: 'visible', timeout: 20000 });
  const agentSecondCard = agentPage.locator('[data-calendar-event="' + secondEventId + '"]');
  await agentSecondCard.waitFor({ state: 'visible', timeout: 20000 });
  await agentSecondCard.locator('[data-calendar-reschedule]').click();
  const rescheduleForm = agentPage.locator('#crmCalendarRescheduleForm');
  await rescheduleForm.waitFor({ state: 'visible', timeout: 20000 });
  const movedStart = new Date(Math.ceil((Date.now() + 5 * 60 * 60 * 1000) / 60000) * 60000), movedEnd = new Date(Math.ceil((Date.now() + 6 * 60 * 60 * 1000) / 60000) * 60000);
  await rescheduleForm.locator('input[name="startsAt"]').fill(localDateTime(movedStart));
  await rescheduleForm.locator('input[name="endsAt"]').fill(localDateTime(movedEnd));
  const reschedulePromise = agentPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events/' + secondEventId && response.request().method() === 'PATCH');
  await rescheduleForm.locator('button[type="submit"]').click();
  const rescheduleResponse = await reschedulePromise;
  assert.equal(rescheduleResponse.status(), 200);
  const rescheduled = await client.query('SELECT starts_at,ends_at,status,version FROM key_calendar_events WHERE id=$1::uuid', [secondEventId]);
  assert.equal(rescheduled.rows[0].status, 'scheduled'); assert.equal(Number(rescheduled.rows[0].version), 2);
  assert.ok(Math.abs(new Date(rescheduled.rows[0].starts_at).getTime() - movedStart.getTime()) < 1000);
  assert.ok(Math.abs(new Date(rescheduled.rows[0].ends_at).getTime() - movedEnd.getTime()) < 1000);
  await managerPage.reload({ waitUntil: 'domcontentloaded' });
  await managerPage.locator('.crm-calendar').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.locator('[data-calendar-event="' + secondEventId + '"]').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.once('dialog', dialog => dialog.accept());
  const cancelPromise = managerPage.waitForResponse(response => new URL(response.url()).pathname === '/api/crm/calendar/events/' + secondEventId && response.request().method() === 'PATCH');
  await managerPage.locator('[data-calendar-event="' + secondEventId + '"] [data-calendar-cancel]').click();
  const cancelResponse = await cancelPromise; assert.equal(cancelResponse.status(), 200);
  const cancelled = await client.query('SELECT status,version FROM key_calendar_events WHERE id=$1::uuid', [secondEventId]);
  assert.equal(cancelled.rows[0].status, 'cancelled'); assert.equal(Number(cancelled.rows[0].version), 3);
  const followupLink = agentPage.locator('[data-calendar-event="' + eventId + '"] [data-calendar-open-lead]');
  await followupLink.waitFor({ state: 'visible', timeout: 20000 });
  await followupLink.click();
  await agentPage.locator('#crmInteractionForm').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(agentPage.url()).searchParams.get('crmRecord'), leadId);
  assert.equal(new URL(agentPage.url()).searchParams.get('crmRecordTab'), 'actions');
  const interactionForm = agentPage.locator('#crmInteractionForm');
  await interactionForm.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await interactionForm.getAttribute('data-calendar-event-id'), eventId);
  assert.equal(await interactionForm.locator('select[name="channel"]').inputValue(), 'meeting');
  await interactionForm.locator('select[name="direction"]').selectOption('outbound');
  await interactionForm.locator('input[name="outcome"]').fill('Клиент заинтересован, согласовали следующий контакт');
  const followupDueAt = new Date(Date.now() + 24 * 60 * 60 * 1000); followupDueAt.setSeconds(0, 0);
  await interactionForm.locator('input[name="dueAt"]').fill(localDateTime(followupDueAt));
  await interactionForm.locator('textarea[name="notes"]').fill('Повторно связаться и отправить сравнение вариантов.');
  await interactionForm.locator('input[name="taskTitle"]').fill('Отправить сравнение объектов после показа');
  const interactionPromise = agentPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads/' + leadId + '/interactions' &&
    response.request().method() === 'POST'
  );
  await interactionForm.locator('button[type="submit"]').click();
  const interactionResponse = await interactionPromise, interactionBody = await interactionResponse.json();
  assert.equal(interactionResponse.status(), 201);
  assert.match(interactionBody.item?.interactionId || '', /^[0-9a-f-]{36}$/i);
  assert.match(interactionBody.item?.taskId || '', /^[0-9a-f-]{36}$/i);
  const linkedInteraction = await client.query(
    'SELECT calendar_event_id,lead_id,contact_id,channel,direction,outcome FROM key_interactions WHERE id=$1::uuid',
    [interactionBody.item.interactionId]
  );
  assert.equal(linkedInteraction.rowCount, 1);
  assert.equal(linkedInteraction.rows[0].calendar_event_id, eventId);
  assert.equal(linkedInteraction.rows[0].lead_id, leadId);
  assert.equal(linkedInteraction.rows[0].contact_id, contactId);
  assert.equal(linkedInteraction.rows[0].channel, 'meeting');
  assert.equal(linkedInteraction.rows[0].direction, 'outbound');
  assert.equal(linkedInteraction.rows[0].outcome, 'Клиент заинтересован, согласовали следующий контакт');
  const linkedTask = await client.query(
    'SELECT lead_id,interaction_id,assigned_to,title,status FROM key_tasks WHERE id=$1::uuid',
    [interactionBody.item.taskId]
  );
  assert.equal(linkedTask.rowCount, 1);
  assert.equal(linkedTask.rows[0].lead_id, leadId);
  assert.equal(linkedTask.rows[0].interaction_id, interactionBody.item.interactionId);
  assert.equal(linkedTask.rows[0].assigned_to, agentId);
  assert.equal(linkedTask.rows[0].title, 'Отправить сравнение объектов после показа');
  assert.equal(linkedTask.rows[0].status, 'open');
  const completeFollowupButton = agentPage.locator('[data-crm-task-status="completed"][data-task-id="' + interactionBody.item.taskId + '"]');
  await completeFollowupButton.waitFor({ state: 'visible', timeout: 20000 });
  const taskCompletionPromise = agentPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/tasks/' + interactionBody.item.taskId + '/status' &&
    response.request().method() === 'PATCH'
  );
  await completeFollowupButton.click();
  const taskCompletionResponse = await taskCompletionPromise;
  assert.equal(taskCompletionResponse.status(), 200);
  const completedFollowup = await client.query('SELECT status FROM key_tasks WHERE id=$1::uuid', [interactionBody.item.taskId]);
  assert.equal(completedFollowup.rows[0].status, 'completed');
  const bookingLeadOwner = await client.query('SELECT responsible_user_id FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(bookingLeadOwner.rows[0].responsible_user_id, agentId);
  assert.notEqual(agentId, otherAgentId, 'the second agent must be unrelated before reassignment');
  const availabilityBeforeBooking = await client.query('SELECT external_availability FROM key_properties WHERE id=$1::uuid', [propertyId]);
  assert.equal(availabilityBeforeBooking.rowCount, 1);
  await managerPage.goto(origin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=deals', { waitUntil: 'domcontentloaded' });
  const dealTab = managerPage.locator('[data-crm-record-tab="deals"]');
  await dealTab.waitFor({ state: 'visible', timeout: 20000 });
  await dealTab.click();
  const bookingForm = managerPage.locator('#crmDealCreateForm');
  await bookingForm.waitFor({ state: 'visible', timeout: 20000 }).catch(async error => {
    const workspace = await managerPage.locator('.crm-workspace').innerText().catch(() => '(workspace unavailable)');
    const pageText = await managerPage.locator('body').innerText().catch(() => '(body unavailable)');
    throw new Error('Manager booking form missing after lead navigation. Workspace: ' + workspace.slice(0, 1800) +
      ' | Body: ' + pageText.slice(0, 2400), { cause: error });
  });
  await bookingForm.locator('select[name="propertyId"] option[value="' + propertyId + '"]').waitFor({ state: 'attached', timeout: 20000 });
  await bookingForm.locator('select[name="propertyId"]').selectOption(propertyId);
  await bookingForm.locator('input[name="bookedAt"]').fill(localDateTime(new Date()));
  await bookingForm.locator('input[name="developerConfirmed"]').check();
  const bookingResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads/' + leadId + '/deals' && response.request().method() === 'POST'
  );
  await bookingForm.locator('button[type="submit"]').click();
  const bookingResponse = await bookingResponsePromise, bookingBody = await bookingResponse.json();
  assert.equal(bookingResponse.status(), 201);
  assert.equal(bookingBody.duplicate, false);
  assert.equal(bookingBody.item?.leadId, leadId);
  assert.equal(bookingBody.item?.bookingAgentId, agentId);
  assert.equal(bookingBody.item?.propertyId, propertyId);
  const dealId = bookingBody.item?.dealId; assert.match(dealId || '', /^[0-9a-f-]{36}$/i);
  const replayBody = bookingResponse.request().postDataJSON();
  assert.equal(replayBody.developerConfirmed, true);
  assert.equal(replayBody.propertyId, propertyId);
  const csrfToken = bookingResponse.request().headers()['x-csrf-token'];
  assert.ok(csrfToken, 'booking command must carry the BFF CSRF token');
  const replay = await managerPage.evaluate(async ({ leadId, payload, csrfToken }) => {
    const response = await fetch('/api/crm/leads/' + leadId + '/deals', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify(payload)
    });
    return { status: response.status, body: await response.json() };
  }, { leadId, payload: replayBody, csrfToken });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal(replay.body.item?.dealId, dealId);
  const persistedDeal = await client.query(
    'SELECT lead_id,contact_id,booking_agent_id,project_id,property_id,created_by,idempotency_key FROM key_deals WHERE id=$1::uuid',
    [dealId]
  );
  assert.equal(persistedDeal.rowCount, 1);
  assert.equal(persistedDeal.rows[0].lead_id, leadId);
  assert.equal(persistedDeal.rows[0].contact_id, contactId);
  assert.equal(persistedDeal.rows[0].booking_agent_id, agentId);
  assert.equal(persistedDeal.rows[0].property_id, propertyId);
  assert.equal(persistedDeal.rows[0].created_by, managerId);
  assert.equal(persistedDeal.rows[0].idempotency_key, replayBody.idempotencyKey);
  const dealAudit = await client.query(
    "SELECT after_state FROM key_audit_events WHERE event_type='deal.booked' AND entity_type='deal' AND entity_id=$1::uuid",
    [dealId]
  );
  assert.equal(dealAudit.rowCount, 1, 'one immutable deal-booked audit event is committed');
  assert.equal(dealAudit.rows[0].after_state.propertyId, propertyId);
  const availability = await client.query('SELECT external_availability FROM key_properties WHERE id=$1::uuid', [propertyId]);
  assert.equal(availability.rowCount, 1);
  const dealCount = await client.query('SELECT count(*)::int AS count FROM key_deals WHERE created_by=$1::uuid AND idempotency_key=$2', [managerId, replayBody.idempotencyKey]);
  assert.equal(dealCount.rows[0].count, 1, 'same idempotency key must not create a second deal');
  await otherAgentPage.goto(origin + '/?crmView=deals', { waitUntil: 'domcontentloaded' });
  await otherAgentPage.locator('.crm-workspace').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal((await otherAgentPage.locator('.crm-workspace').innerText()).includes(projectName), false,
    'an unrelated agent must not see the booking before becoming the lead owner');
  await agentPage.goto(origin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=deals', { waitUntil: 'domcontentloaded' });
  const lifecycleCard = agentPage.locator('[data-deal-card-id="' + dealId + '"]');
  await lifecycleCard.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await lifecycleCard.count(), 1, 'lead workspace must render exactly one card for the confirmed deal');
  const advanceLifecycle = async (page, toStatus, expectedLabel) => {
    const card = page.locator('[data-deal-card-id="' + dealId + '"]');
    const form = card.locator('[data-crm-deal-lifecycle-form]');
    await form.waitFor({ state: 'visible', timeout: 20000 });
    await form.locator('select[name="toStatus"]').selectOption(toStatus);
    const responsePromise = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/lifecycle' && response.request().method() === 'POST'
    );
    await form.locator('button[type="submit"]').click();
    const response = await responsePromise;
    assert.equal(response.status(), 201, 'deal lifecycle transition must be accepted');
    const body = await response.json();
    assert.equal(body.item?.to_status, toStatus);
    await card.locator('.crm-status-pill').getByText(expectedLabel, { exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  };
  await advanceLifecycle(agentPage, 'documents_requested', 'Документы запрошены');
  await advanceLifecycle(agentPage, 'documents_received', 'Документы получены');
  await advanceLifecycle(agentPage, 'documents_handed_to_developer', 'Передано застройщику');
  await advanceLifecycle(agentPage, 'contract_preparation', 'Подготовка договора');
  assert.equal(await lifecycleCard.locator('option[value="contract_signed"]').count(), 0,
    'agent must not receive the manager-only signed-contract action');
  await managerPage.goto(origin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=deals', { waitUntil: 'domcontentloaded' });
  const managerDealCard = managerPage.locator('[data-deal-card-id="' + dealId + '"]');
  await managerDealCard.waitFor({ state: 'visible', timeout: 20000 });
  const managerLifecycleForm = managerDealCard.locator('[data-crm-deal-lifecycle-form]');
  await managerLifecycleForm.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await managerLifecycleForm.locator('option[value="contract_signed"]').count(), 1,
    'manager must receive the signed-contract confirmation action');
  await managerLifecycleForm.locator('select[name="toStatus"]').selectOption('contract_signed');
  await managerLifecycleForm.locator('input[name="signedAt"]').fill(localDateTime(new Date(Date.now() - 60000)));
  const signedResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/lifecycle' && response.request().method() === 'POST'
  );
  await managerLifecycleForm.locator('button[type="submit"]').click();
  const signedResponse = await signedResponsePromise;
  assert.equal(signedResponse.status(), 201, 'manager signed-contract confirmation must be accepted');
  const signedBody = await signedResponse.json();
  assert.equal(signedBody.item?.to_status, 'contract_signed');
  await advanceLifecycle(managerPage, 'registration', 'Регистрация');
  await advanceLifecycle(managerPage, 'completed', 'Завершено');
  const commissionForm = managerDealCard.locator('[data-crm-deal-finance-form]');
  await commissionForm.waitFor({ state: 'visible', timeout: 20000 });
  await commissionForm.locator('input[name="expectedCommission"]').fill('250000.00');
  await commissionForm.locator('input[name="partnerTermsVersionRef"]').fill('developer-terms-v3');
  const commissionResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/finance/commission-basis' &&
    response.request().method() === 'POST'
  );
  await commissionForm.locator('button[type="submit"]').click();
  const commissionResponse = await commissionResponsePromise;
  assert.equal(commissionResponse.status(), 201, 'manager can record an expected commission after a signed contract');
  const commissionRequest = commissionResponse.request().postDataJSON();
  assert.equal(commissionRequest.expectedCommissionConfirmed, false);
  assert.deepEqual(commissionRequest.evidenceRefs, []);
  const commissionBody = await commissionResponse.json();
  const commissionBasisId = commissionBody.item?.commissionBasisId;
  assert.ok(commissionBasisId, 'provisional commission basis must have a persisted identity');
  const financePanel = managerDealCard.locator('[data-crm-deal-finance-panel]');
  await financePanel.getByText('250000.000000', { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  assert.match(await financePanel.innerText(), /не является фактическим поступлением/i);
  assert.equal(await commissionForm.count(), 0, 'saved provisional commission form must disappear');

  const receiptForm = managerDealCard.locator('[data-crm-deal-finance-receipt-form]');
  const confirmForm = managerDealCard.locator('[data-crm-deal-finance-confirm-form]');
  await confirmForm.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await receiptForm.count(), 0, 'receipt entry must remain unavailable while the commission basis is provisional');
  await confirmForm.locator('input[name="partnerTermsVersionRef"]').fill('developer-terms-v3');
  await confirmForm.locator('input[name="evidenceRef"]').fill('synthetic-developer-commission-agreement-2027-01');
  await confirmForm.locator('input[name="managerAttestation"]').check();
  const basisConfirmResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/finance/commission-basis/confirm' &&
    response.request().method() === 'POST'
  );
  await confirmForm.locator('button[type="submit"]').click();
  const basisConfirmResponse = await basisConfirmResponsePromise;
  assert.equal(basisConfirmResponse.status(), 201, 'manager can confirm a documentary commission basis after explicit attestation');
  const basisConfirmBody = await basisConfirmResponse.json();
  assert.equal(basisConfirmBody.item?.commissionBasisId, commissionBasisId);
  assert.equal(basisConfirmBody.item?.version, 2);
  await financePanel.getByText('Подтверждена', { exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  await receiptForm.waitFor({ state: 'visible', timeout: 20000 });
  await receiptForm.locator('input[name="movementDate"]').fill(new Date().toISOString().slice(0, 10));
  await receiptForm.locator('input[name="amount"]').fill('100000.00');
  const receiptResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/finance/commission-receipts' &&
    response.request().method() === 'POST'
  );
  await receiptForm.locator('button[type="submit"]').click();
  const receiptResponse = await receiptResponsePromise;
  assert.equal(receiptResponse.status(), 201, 'manager can record an actual partial commission receipt');
  const receiptBody = await receiptResponse.json();
  const receiptId = receiptBody.item?.movementId;
  assert.ok(receiptId, 'actual receipt response must identify the immutable movement');
  const reconcileForm = managerDealCard.locator('[data-crm-deal-finance-reconcile-form][data-movement-id="' + receiptId + '"]');
  await reconcileForm.waitFor({ state: 'visible', timeout: 20000 });
  await reconcileForm.locator('input[name="evidenceRef"]').fill('synthetic-bank-row-commission-' + receiptId);
  const reconcileResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/deals/' + dealId + '/finance/commission-receipts/' + receiptId + '/reconcile' &&
    response.request().method() === 'POST'
  );
  await reconcileForm.locator('button[type="submit"]').click();
  const reconcileResponse = await reconcileResponsePromise;
  assert.equal(reconcileResponse.status(), 200, 'manager can reconcile the receipt once with documentary evidence');
  await managerDealCard.locator('[data-crm-deal-finance-panel]').getByText('Сверено', { exact: true }).waitFor({ state: 'visible', timeout: 20000 });

  await agentPage.reload({ waitUntil: 'domcontentloaded' });
  const agentDealCard = agentPage.locator('[data-deal-card-id="' + dealId + '"]');
  await agentDealCard.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await agentDealCard.locator('[data-crm-deal-finance-panel]').count(), 0,
    'agents must not receive the manager-only deal finance panel');
  const agentFinanceRead = await agentPage.evaluate(async id => {
    const response = await fetch('/api/crm/deals/' + id + '/finance', { credentials: 'same-origin' });
    return response.status;
  }, dealId);
  assert.equal(agentFinanceRead, 403, 'agents must be denied deal finance reads by Event Core');

  const persistedCommission = await client.query(
    'SELECT id,deal_type,currency,expected_commission::text,expected_commission_confirmed,evidence_refs,partner_terms_version_ref,created_by,updated_by,version FROM key_finance_commission_bases WHERE deal_id=$1::uuid',
    [dealId]
  );
  assert.equal(persistedCommission.rowCount, 1);
  assert.equal(persistedCommission.rows[0].id, commissionBasisId);
  assert.equal(persistedCommission.rows[0].deal_type, 'standard');
  assert.equal(persistedCommission.rows[0].currency, 'RUB');
  assert.equal(persistedCommission.rows[0].expected_commission, '250000.000000');
  assert.equal(persistedCommission.rows[0].expected_commission_confirmed, true);
  assert.deepEqual(persistedCommission.rows[0].evidence_refs, ['synthetic-developer-commission-agreement-2027-01']);
  assert.equal(persistedCommission.rows[0].partner_terms_version_ref, 'developer-terms-v3');
  assert.equal(persistedCommission.rows[0].created_by, managerId);
  assert.equal(persistedCommission.rows[0].updated_by, managerId);
  assert.equal(Number(persistedCommission.rows[0].version), 2);
  const basisAudit = await client.query(
    `SELECT event_type,actor_id,request_id,
            after_state->>'expectedCommissionConfirmed' AS confirmed,
            after_state->>'partnerTermsVersionRef' AS partner_terms_version_ref,
            after_state->'evidenceRefs' AS evidence_refs,
            after_state->>'expectedCommission' AS expected_commission
     FROM key_audit_events
     WHERE entity_type='finance_commission_basis' AND entity_id=$1::uuid
     ORDER BY occurred_at,id`,
    [commissionBasisId]
  );
  assert.deepEqual(basisAudit.rows.map(row => row.event_type), [
    'finance.commission_basis.recorded', 'finance.commission_basis.updated'
  ]);
  assert.equal(basisAudit.rows[1].actor_id, managerId);
  assert.equal(basisAudit.rows[1].confirmed, 'true');
  assert.equal(basisAudit.rows[1].partner_terms_version_ref, 'developer-terms-v3');
  assert.deepEqual(basisAudit.rows[1].evidence_refs, ['synthetic-developer-commission-agreement-2027-01']);
  assert.equal(Number(basisAudit.rows[1].expected_commission), 250000);
  const receipts = await client.query(
    "SELECT id, movement_date, amount::text, currency, direction, reconciliation_status, evidence_ref, created_by, reconciled_by FROM key_finance_movements WHERE deal_id=$1::uuid AND movement_type='commission_receipt'",
    [dealId]
  );
  assert.equal(receipts.rowCount, 1, 'one separately recorded actual cash receipt is persisted');
  assert.equal(receipts.rows[0].amount, '100000.000000');
  assert.equal(receipts.rows[0].currency, 'RUB');
  assert.equal(receipts.rows[0].direction, 'inflow');
  assert.equal(receipts.rows[0].reconciliation_status, 'reconciled');
  assert.match(receipts.rows[0].evidence_ref, /^synthetic-bank-row-commission-/);
  assert.equal(receipts.rows[0].created_by, managerId);
  assert.equal(receipts.rows[0].reconciled_by, managerId);
  const lifecycleRows = await client.query(
    'SELECT sequence_no,to_status,actor_id,signed_at FROM key_deal_lifecycle_events WHERE deal_id=$1::uuid ORDER BY sequence_no',
    [dealId]
  );
  assert.deepEqual(lifecycleRows.rows.map(row => row.to_status), [
    'booking_confirmed','documents_requested','documents_received','documents_handed_to_developer','contract_preparation','contract_signed','registration','completed'
  ]);
  const signedContractEvent = lifecycleRows.rows.find(row => row.to_status === 'contract_signed');
  assert.equal(signedContractEvent?.actor_id, managerId);
  assert.ok(signedContractEvent?.signed_at, 'signed-contract event must persist the manager-confirmed date');
  
  assert.equal((await client.query('SELECT external_availability FROM key_properties WHERE id=$1::uuid', [propertyId])).rows[0].external_availability,
    availabilityBeforeBooking.rows[0].external_availability, 'confirmed booking must not mutate external property availability');
  console.log('PASS: Chromium showing lifecycle + manager-confirmed booking + provisional commission estimate → manager documentary confirmation → separately recorded/reconciled partial cash receipt, idempotent replay, scoped agent visibility and unchanged external inventory');
  return { dealId, propertyId, projectName, idempotencyKey: replayBody.idempotencyKey };
}


async function assertBookingInboxAfterReassignment(client, managerPage, agentPage, handoffAgentPage, handoffAgentId, initialAssignment, booking) {
  const { leadId } = initialAssignment, origin = new URL(managerPage.url()).origin;
  const assignment = await client.query('SELECT responsible_user_id FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(assignment.rows[0].responsible_user_id, handoffAgentId, 'lead reassignment must complete before deal scope is rechecked');
  const formerOwnerLeadDeals = await agentPage.evaluate(async leadId => {
    const response = await fetch('/api/crm/leads/' + leadId + '/deals');
    return { status: response.status, body: await response.json() };
  }, leadId);
  assert.equal(formerOwnerLeadDeals.status, 200);
  assert.equal(formerOwnerLeadDeals.body.items.length, 0, 'former lead owner no longer receives the lead-scoped deal projection');
  const formerOwnerInbox = await agentPage.evaluate(async () => {
    const response = await fetch('/api/crm/deals?limit=100', { credentials: 'same-origin' });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(formerOwnerInbox.status, 200, 'former booking agent must retain access to the deal inbox');
  const retainedBooking = formerOwnerInbox.body.items?.find(item => item.id === booking.dealId);
  assert.ok(retainedBooking, 'former booking agent must retain the immutable booking in the global inbox');
  assert.equal(retainedBooking.project_name, booking.projectName,
    'deal inbox projection must resolve the canonical project name');
  await agentPage.goto(origin + '/?crmView=deals', { waitUntil: 'domcontentloaded' });
  await agentPage.locator('.crm-workspace').waitFor({ state: 'visible', timeout: 20000 });
  await agentPage.waitForFunction(
    projectName => document.querySelector('.crm-workspace')?.innerText.includes(projectName) === true,
    booking.projectName,
    { timeout: 20000 }
  ).catch(async error => {
    const rendered = await agentPage.locator('.crm-workspace').innerText().catch(() => '(workspace unavailable)');
    throw new Error('Former booking agent inbox did not render the retained deal: ' + rendered.slice(0, 1200), { cause: error });
  });
  await handoffAgentPage.goto(origin + '/?crmView=deals', { waitUntil: 'domcontentloaded' });
  await handoffAgentPage.getByText(booking.projectName, { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.goto(origin + '/?crmView=deals', { waitUntil: 'domcontentloaded' });
  await managerPage.getByText(booking.projectName, { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  const ownerLeadDeals = await handoffAgentPage.evaluate(async leadId => {
    const response = await fetch('/api/crm/leads/' + leadId + '/deals');
    return { status: response.status, body: await response.json() };
  }, leadId);
  assert.equal(ownerLeadDeals.status, 200);
  assert.equal(ownerLeadDeals.body.items.length, 1);
  assert.equal(ownerLeadDeals.body.items[0].id, booking.dealId);
  console.log('PASS: post-reassignment deal scope — original booking agent retains read-only inbox access, new lead owner and manager see the deal, former owner loses lead-scoped projection');
}

async function assertContactIdentityReviewBrowser(client, page, managerId) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const existingContactId = randomUUID();
  const leadId = randomUUID();
  const phone = '+7 (900) 000-00-01';
  const email = 'contact-review-chromium-' + suffix + '@example.test';
  let provisionalContactId;
  let reviewCaseId;

  await client.query('BEGIN');
  try {
    await client.query(
      'INSERT INTO key_contacts (id,name,phone,email) VALUES ($1,$2,\'\',\'\')',
      [existingContactId, 'Existing collision contact']
    );
    await client.query(
      'INSERT INTO key_contact_points (contact_id,kind,display_value,normalized_value,normalization_version,is_primary) VALUES ($1::uuid,\'phone\',$2,\'9000000001\',\'ru-v1\',true)',
      [existingContactId, phone]
    );
    const prepared = await prepareContactIdentityIntake(client, {
      name: 'New provisional collision contact',
      phone,
      email
    });
    assert.equal(prepared.matches.length, 1, 'fixture must create one explicit phone collision');
    assert.equal(prepared.matches[0].contact_id, existingContactId);
    provisionalContactId = prepared.contactId;
    await client.query(
      'INSERT INTO key_leads (lead_id,contact_id,provider,submission_id,received_at,source,interest,request_type,responsible_user_id) VALUES ($1,$2,\'contact-review-chromium\',$3,now(),\'Chromium contact review\',\'Проверка конфликта\',\'purchase\',$4)',
      [leadId, provisionalContactId, 'contact-review-' + suffix, managerId]
    );
    const review = await createContactIdentityReviewCase(client, {
      leadId,
      provisionalContactId,
      matches: prepared.matches
    });
    assert.ok(review?.id, 'fixture must create a manager review case');
    reviewCaseId = review.id;
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }

  await page.goto('https://localhost:' + new URL(page.url()).port + '/', { waitUntil: 'domcontentloaded' });
  const reviewNav = page.locator('[data-crm-view="contactReviews"]');
  await reviewNav.waitFor({ state: 'visible', timeout: 20000 });
  await reviewNav.click();
  const survivorSelect = page.locator('[data-identity-survivor="' + reviewCaseId + '"]');
  await survivorSelect.waitFor({ state: 'visible', timeout: 20000 });
  const caseCard = page.locator('.crm-contact-identity-case').filter({ has: survivorSelect });
  const caseText = await caseCard.innerText();
  assert.match(caseText, /Existing collision contact/);
  assert.match(caseText, /New provisional collision contact/);
  assert.match(caseText, /\+7 \(900\) 000-00-01/);
  await survivorSelect.selectOption(existingContactId);

  page.on('dialog', dialog => dialog.accept());
  const mergePath = '/api/crm/contact-identity/reviews/' + reviewCaseId + '/merge';
  const mergeResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === mergePath && response.request().method() === 'POST'
  );
  await page.locator('[data-identity-merge="' + reviewCaseId + '"]').click();
  const mergeResponse = await mergeResponsePromise;
  assert.equal(mergeResponse.status(), 201, 'manager merge request must succeed');
  const merged = await client.query(
    'SELECT id,source_contact_id,target_contact_id FROM key_contact_merge_events WHERE review_case_id=$1::uuid AND action=\'merged\' ORDER BY created_at,id',
    [reviewCaseId]
  );
  assert.equal(merged.rowCount, 1, 'browser merge must create one active alias event');
  const mergeEventId = merged.rows[0].id;
  assert.equal(merged.rows[0].source_contact_id, provisionalContactId);
  assert.equal(merged.rows[0].target_contact_id, existingContactId);
  const preserved = await client.query(
    'SELECT c.id,c.merged_into_contact_id,l.contact_id FROM key_contacts c JOIN key_leads l ON l.lead_id=$1::uuid WHERE c.id=$2::uuid',
    [leadId, provisionalContactId]
  );
  assert.equal(preserved.rowCount, 1);
  assert.equal(preserved.rows[0].merged_into_contact_id, existingContactId);
  assert.equal(preserved.rows[0].contact_id, provisionalContactId, 'merge must preserve the lead original FK');
  await page.locator('[data-identity-unmerge="' + mergeEventId + '"]').waitFor({ state: 'visible', timeout: 20000 });
  const unmergePath = '/api/crm/contact-identity/merge-events/' + mergeEventId + '/unmerge';
  const unmergeResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === unmergePath && response.request().method() === 'POST'
  );
  await page.locator('[data-identity-unmerge="' + mergeEventId + '"]').click();
  const unmergeResponse = await unmergeResponsePromise;
  assert.equal(unmergeResponse.status(), 201, 'manager unmerge request must succeed');
  await survivorSelect.waitFor({ state: 'visible', timeout: 20000 });
  const reversed = await client.query(
    'SELECT id,action,reverses_event_id FROM key_contact_merge_events WHERE review_case_id=$1::uuid ORDER BY created_at,id',
    [reviewCaseId]
  );
  assert.deepEqual(reversed.rows.map(row => row.action), ['merged','unmerged']);
  assert.equal(reversed.rows[1].reverses_event_id, mergeEventId);
  const audit = await client.query(
    'SELECT event_type,entity_type,entity_id,before_state,after_state FROM key_audit_events WHERE entity_type=\'contact_identity_merge\' AND entity_id=ANY($1::uuid[]) ORDER BY occurred_at,entity_id',
    [[mergeEventId, reversed.rows[1].id]]
  );
  assert.equal(audit.rowCount, 2, 'merge and unmerge must each append an audit event');
  assert.deepEqual(audit.rows.map(row => row.event_type).sort(), ['contact.identity.merged','contact.identity.unmerged']);
  const auditText = JSON.stringify(audit.rows);
  for (const secret of [phone,email,'Existing collision contact','New provisional collision contact']) {
    assert.equal(auditText.includes(secret), false, 'audit must exclude contact PII');
  }
  const afterUnmerge = await client.query(
    'SELECT c.merged_into_contact_id,l.contact_id FROM key_contacts c JOIN key_leads l ON l.lead_id=$1::uuid WHERE c.id=$2::uuid',
    [leadId, provisionalContactId]
  );
  assert.equal(afterUnmerge.rows[0].merged_into_contact_id, null);
  assert.equal(afterUnmerge.rows[0].contact_id, provisionalContactId, 'unmerge must preserve original lead FK');
  console.log('PASS: Chromium manager contact collision review → explicit survivor merge → preserved original FK → compensating unmerge and reopened review');

  const activityRequestId = 'chromium-manager-activity-' + suffix;
  await client.query(
    `INSERT INTO key_audit_events
       (actor_id,event_type,entity_type,entity_id,before_state,after_state,request_id)
     VALUES ($1::uuid,'lead.assigned','lead',$2::uuid,'{}'::jsonb,'{}'::jsonb,$3)`,
    [managerId, leadId, activityRequestId]
  );
  const managerOrigin = new URL(page.url()).origin;
  await page.goto(managerOrigin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=timeline', { waitUntil: 'domcontentloaded' });
  const activityPanel = page.locator('.crm-timeline');
  await activityPanel.waitFor({ state: 'visible', timeout: 20000 });
  await activityPanel.getByText('Лид назначен', { exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  const activityText = await activityPanel.innerText();
  assert.match(activityText, /Сотрудник|Manager/);
  assert.equal(activityText.includes(phone), false, 'manager activity UI must not expose contact phone');
  assert.equal(activityText.includes(email), false, 'manager activity UI must not expose contact email');
  assert.equal(activityText.includes('New provisional collision contact'), false, 'manager activity UI must not expose contact name');
  console.log('PASS: Chromium manager lead activity timeline → scoped audit event rendered with actor and timestamp, without contact PII');
}

async function assertManagerTaskWorkloadBrowser(client, managerPage, agentPage, managerId, agentId) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const contactId = randomUUID(), agentLeadId = randomUUID(), managerLeadId = randomUUID(), unassignedLeadId = randomUUID();
  const secretTaskTitle = 'WORKLOAD_TASK_SECRET_' + suffix;
  await client.query('INSERT INTO key_contacts (id,name,phone,email) VALUES ($1,$2,\'\',\'\')', [contactId, 'Manager workload browser contact ' + suffix]);
  await client.query(`INSERT INTO key_leads
    (lead_id,contact_id,provider,submission_id,received_at,source,interest,request_type,responsible_id,responsible_user_id)
    VALUES
      ($1,$4,'manager-workload-browser',$5,now(),'Chromium workload','Agent lead','purchase',$6::text,$6::uuid),
      ($2,$4,'manager-workload-browser',$7,now(),'Chromium workload','Manager-owned lead','purchase',$8::text,$8::uuid),
      ($3,$4,'manager-workload-browser',$9,now(),'Chromium workload','Unassigned lead','purchase','',NULL)`,
    [agentLeadId, managerLeadId, unassignedLeadId, contactId, 'agent-' + suffix, agentId, 'manager-' + suffix, managerId, 'unassigned-' + suffix]);
  const due = await client.query(`SELECT transaction_timestamp() - interval '1 hour' AS overdue_due, transaction_timestamp() + interval '1 day' AS future_due`);
  const addTask = async (leadId, assignedTo, title, dueAt) => {
    const interaction = await client.query(`INSERT INTO key_interactions
      (contact_id,lead_id,actor_id,idempotency_key,channel,direction,occurred_at)
      VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
      [contactId, leadId, managerId, 'workload-browser-' + randomUUID()]);
    await client.query(`INSERT INTO key_tasks
      (contact_id,lead_id,interaction_id,title,assigned_to,created_by,due_at,status)
      VALUES ($1,$2,$3,$4,$5,$6,$7::timestamptz,'open')`,
      [contactId, leadId, interaction.rows[0].id, title, assignedTo, managerId, dueAt]);
  };
  await addTask(agentLeadId, agentId, secretTaskTitle, due.rows[0].overdue_due);
  await addTask(managerLeadId, managerId, 'INACTIVE_OWNER_TASK_SECRET_' + suffix, due.rows[0].future_due);
  const expected = await client.query(`SELECT COUNT(*) FILTER (WHERE t.status='open')::int AS open_tasks,
    COUNT(*) FILTER (WHERE t.status='open' AND t.due_at < transaction_timestamp())::int AS overdue_tasks,
    COUNT(*) FILTER (WHERE t.status='open' AND t.due_at >= date_trunc('day', transaction_timestamp())
      AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day')::int AS due_today_tasks
    FROM key_tasks AS t JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id WHERE t.assigned_to=$1::uuid`, [agentId]);
  const origin = new URL(managerPage.url()).origin;
  await managerPage.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  const panel = managerPage.locator('.crm-workload');
  await panel.waitFor({ state: 'visible', timeout: 20000 });
  const agentCard = panel.locator('.crm-workload-agent').filter({ hasText: 'Chromium E2E Agent' });
  await agentCard.waitFor({ state: 'visible', timeout: 20000 });
  const cardText = await agentCard.innerText();
  assert.ok(cardText.includes('Открытые задачи: ' + expected.rows[0].open_tasks));
  assert.ok(cardText.includes('Просрочено: ' + expected.rows[0].overdue_tasks));
  assert.ok(cardText.includes('Срок сегодня: ' + expected.rows[0].due_today_tasks));
  const panelText = await panel.innerText();
  assert.match(panelText, /Всего лидов:/);
  assert.match(panelText, /Нераспределённые:/);
  assert.match(panelText, /У неактивных владельцев:/);
  assert.match(panelText, /Открытые задачи у неактивных и других владельцев:/);
  assert.equal(panelText.includes(secretTaskTitle), false, 'manager workload UI must not expose task titles');
  const agentStatus = await agentPage.evaluate(async () => {
    const response = await fetch('/api/crm/workload', { credentials: 'same-origin' });
    return response.status;
  });
  assert.equal(agentStatus, 403, 'agent workload endpoint must be denied');
  assert.equal(await agentPage.locator('.crm-workload').count(), 0, 'agent UI must not render manager workload');
  console.log('PASS: Chromium manager workload → aggregate lead/task counts, due buckets and inactive-owner totals; task details hidden and agent denied');
}
async function assertTenAgentPilotBrowser(client, browser, baseUrl, managerPage, sessionStore, managerId, existingAgents) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const extraAgents = Array.from({ length: 8 }, (_, index) => ({
    id: randomUUID(),
    displayName: 'Chromium Pilot Agent ' + String(index + 3).padStart(2, '0'),
    email: 'mvp06-pilot-' + suffix + '-' + (index + 3) + '@example.test'
  }));
  for (const agent of extraAgents) {
    await client.query(
      'INSERT INTO key_users (id,email,display_name,role,active) VALUES ($1,$2,$3,\'agent\',true)',
      [agent.id, agent.email, agent.displayName]
    );
  }

  const contexts = [];
  const agents = [...existingAgents, ...extraAgents];
  const pages = existingAgents.map(agent => agent.page);
  const fixtureLeads = [];
  try {
    for (const agent of extraAgents) {
      const session = await sessionStore.issueSession({
        userId: agent.id,
        requestId: randomUUID(),
        expectedRole: 'agent'
      });
      const context = await browser.newContext({ ignoreHTTPSErrors: true });
      contexts.push(context);
      await context.addCookies([
        { name: '__Host-key_os_session', value: session.sessionToken, url: baseUrl, secure: true, httpOnly: true, sameSite: 'Lax' },
        { name: '__Host-key_os_csrf', value: session.csrfToken, url: baseUrl, secure: true, httpOnly: false, sameSite: 'Strict' }
      ]);
      const page = await context.newPage();
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await page.locator('.crm-header').waitFor({ state: 'visible', timeout: 20000 });
      pages.push(page);
    }

    for (const agent of agents) {
      const contactId = randomUUID();
      const leadId = randomUUID();
      const taskTitle = 'TEN_AGENT_TASK_SECRET_' + suffix + '_' + fixtureLeads.length;
      await client.query(
        'INSERT INTO key_contacts (id,name,phone,email) VALUES ($1,$2,\'\',\'\')',
        [contactId, 'Ten-agent synthetic contact ' + suffix + ' ' + fixtureLeads.length]
      );
      await client.query(
        'INSERT INTO key_leads ' +
        '(lead_id,contact_id,provider,submission_id,received_at,source,interest,request_type,responsible_id,responsible_user_id) ' +
        'VALUES ($1,$2,\'mvp06-ten-agent\',$3,now(),\'Ten-agent synthetic pilot\',\'Synthetic buyer\',\'purchase\',$4::text,$4::uuid)',
        [leadId, contactId, 'ten-agent-' + suffix + '-' + fixtureLeads.length, agent.id]
      );
      const interaction = await client.query(
        'INSERT INTO key_interactions ' +
        '(contact_id,lead_id,actor_id,idempotency_key,channel,direction,occurred_at) ' +
        'VALUES ($1,$2,$3,$4,\'phone\',\'outbound\',now()) RETURNING id',
        [contactId, leadId, managerId, 'ten-agent-interaction-' + randomUUID()]
      );
      await client.query(
        'INSERT INTO key_tasks ' +
        '(contact_id,lead_id,interaction_id,title,assigned_to,created_by,due_at,status) ' +
        'VALUES ($1,$2,$3,$4,$5,$6,transaction_timestamp() + interval \'1 day\',\'open\')',
        [contactId, leadId, interaction.rows[0].id, taskTitle, agent.id, managerId]
      );
      fixtureLeads.push({ agentId: agent.id, displayName: agent.displayName, leadId, taskTitle });
    }

    const managerResult = await managerPage.evaluate(async () => {
      const response = await fetch('/api/crm/workload', { credentials: 'same-origin', cache: 'no-store' });
      return { status: response.status, body: await response.json() };
    });
    assert.equal(managerResult.status, 200, 'manager must read the ten-agent workload through the authenticated BFF');
    const activeRoster = await client.query("SELECT id::text AS id FROM key_users WHERE role='agent' AND active=true");
    assert.equal(managerResult.body.item.agents.length, activeRoster.rowCount,
      'manager aggregate must include every active agent in the disposable acceptance schema');
    const actualById = new Map(managerResult.body.item.agents.map(agent => [agent.id, agent]));
    const ids = agents.map(agent => agent.id);
    for (const id of ids) assert.ok(actualById.has(id), 'manager aggregate must include each of the ten pilot agents');

    const independent = await client.query(
      'SELECT u.id::text AS agent_id, ' +
      '(SELECT COUNT(*)::int FROM key_leads l WHERE l.responsible_user_id=u.id) AS total_leads, ' +
      '(SELECT COUNT(*)::int FROM key_leads l WHERE l.responsible_user_id=u.id AND l.status <> \'closed\') AS active_leads, ' +
      '(SELECT COUNT(*)::int FROM key_tasks t JOIN key_leads l ON l.lead_id=t.lead_id ' +
      ' WHERE t.assigned_to=u.id AND t.status=\'open\') AS open_tasks ' +
      'FROM key_users u WHERE u.id = ANY($1::uuid[])',
      [ids]
    );
    assert.equal(independent.rowCount, 10);
    for (const expected of independent.rows) {
      const actual = actualById.get(expected.agent_id);
      assert.ok(actual, 'manager aggregate must contain every active agent');
      assert.equal(actual.total, expected.total_leads);
      assert.equal(actual.active, expected.active_leads);
      assert.equal(actual.openTasks, expected.open_tasks);
      assert.ok(actual.openTasks >= 1, 'each pilot agent must have at least its synthetic open task');
    }
    const workloadText = JSON.stringify(managerResult.body);
    for (const fixture of fixtureLeads) {
      assert.equal(workloadText.includes(fixture.taskTitle), false, 'manager aggregate must not expose task titles');
    }

    for (let index = 0; index < pages.length; index++) {
      const result = await pages[index].evaluate(async ({ ownLeadId, allLeadIds }) => {
        const own = await fetch('/api/crm/leads/' + ownLeadId, { credentials: 'same-origin', cache: 'no-store' });
        const others = await Promise.all(allLeadIds.filter(id => id !== ownLeadId).map(async id => {
          const response = await fetch('/api/crm/leads/' + id, { credentials: 'same-origin', cache: 'no-store' });
          return response.status;
        }));
        const workload = await fetch('/api/crm/workload', { credentials: 'same-origin', cache: 'no-store' });
        return { ownStatus: own.status, otherStatuses: others, workloadStatus: workload.status };
      }, { ownLeadId: fixtureLeads[index].leadId, allLeadIds: fixtureLeads.map(item => item.leadId) });
      assert.equal(result.ownStatus, 200, 'each agent must read its own assigned lead');
      assert.deepEqual(result.otherStatuses, Array(9).fill(404), 'each agent must be denied every other agent lead');
      assert.equal(result.workloadStatus, 403, 'agent must not read manager workload');
    }

    await managerPage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    const panel = managerPage.locator('.crm-workload');
    await panel.waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await panel.locator('.crm-workload-agent').count(), activeRoster.rowCount,
      'manager UI must render the complete active-agent roster');
    for (const agent of agents) {
      const card = panel.locator('.crm-workload-agent').filter({ hasText: agent.displayName });
      await card.waitFor({ state: 'visible', timeout: 20000 });
      const expected = independent.rows.find(row => row.agent_id === agent.id);
      assert.ok(expected, 'independent PostgreSQL count must exist for every agent card');
      assert.ok((await card.innerText()).includes('Открытые задачи: ' + expected.open_tasks));
    }
    const concurrentWrites = await Promise.all(pages.map((page, index) => page.evaluate(async command => {
      const csrfCookie = document.cookie.split(';').map(part => part.trim())
        .find(part => part.startsWith('__Host-key_os_csrf='));
      const csrfToken = csrfCookie?.slice('__Host-key_os_csrf='.length);
      if (!csrfToken) throw new Error('missing_agent_csrf_cookie');
      const response = await fetch('/api/crm/leads/' + encodeURIComponent(command.leadId) + '/interactions', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'content-type': 'application/json',
          'x-csrf-token': csrfToken
        },
        body: JSON.stringify({
          idempotencyKey: command.idempotencyKey,
          channel: 'phone',
          direction: 'outbound',
          occurredAt: command.occurredAt,
          outcome: 'Ten-agent concurrent outcome ' + command.agentId,
          notes: 'Synthetic concurrent acceptance interaction',
          nextTask: {
            title: 'Ten-agent concurrent follow-up ' + command.agentId,
            dueAt: command.dueAt,
            priority: 'normal'
          }
        })
      });
      let body = {};
      try { body = await response.json(); } catch {}
      return { status: response.status, body };
    }, {
      leadId: fixtureLeads[index].leadId,
      agentId: agents[index].id,
      idempotencyKey: randomUUID(),
      occurredAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
    })));
    assert.equal(concurrentWrites.length, 10);
    for (const result of concurrentWrites) {
      assert.ok(result.status === 200 || result.status === 201,
        'each independent agent must complete its concurrent interaction/follow-up write; status=' + result.status);
      assert.match(result.body?.item?.interactionId || '', /^[0-9a-f-]{36}$/i,
        'each concurrent write must return its persisted interaction identifier');
    }
    const concurrentInteractionIds = concurrentWrites.map(result => result.body.item.interactionId);
    assert.equal(new Set(concurrentInteractionIds).size, 10,
      'ten simultaneous independent commands must produce ten unique interactions');

    const persistedWrites = await client.query(
      `SELECT i.id::text AS interaction_id, i.lead_id::text AS lead_id, i.actor_id::text AS actor_id,
              t.id::text AS task_id, t.assigned_to::text AS assigned_to, t.created_by::text AS created_by
       FROM key_interactions AS i
       JOIN key_tasks AS t ON t.interaction_id=i.id
       WHERE i.id=ANY($1::uuid[])
       ORDER BY i.id`,
      [concurrentInteractionIds]
    );
    assert.equal(persistedWrites.rowCount, 10,
      'all ten concurrent interactions must have exactly one persisted follow-up task');
    const auditEntityIds = [];
    const expectedActorByEntity = new Map();
    for (const row of persistedWrites.rows) {
      const fixture = fixtureLeads.find(item => item.leadId === row.lead_id);
      assert.ok(fixture, 'concurrent write must remain linked to its own pilot lead');
      assert.equal(row.actor_id, fixture.agentId, 'interaction actor must be the authenticated lead owner');
      assert.equal(row.assigned_to, fixture.agentId, 'follow-up task must remain assigned to the acting agent');
      assert.equal(row.created_by, fixture.agentId, 'follow-up task creator must be the acting agent');
      auditEntityIds.push(row.interaction_id, row.task_id);
      expectedActorByEntity.set(row.interaction_id, fixture.agentId);
      expectedActorByEntity.set(row.task_id, fixture.agentId);
    }
    const concurrentAudit = await client.query(
      `SELECT entity_id::text AS entity_id, event_type, actor_id::text AS actor_id
       FROM key_audit_events
       WHERE entity_id=ANY($1::uuid[])
         AND event_type IN ('interaction.recorded','task.created')`,
      [auditEntityIds]
    );
    assert.equal(concurrentAudit.rowCount, 20,
      'ten concurrent writes must produce ten interaction and ten task audit events');
    assert.equal(concurrentAudit.rows.filter(row => row.event_type === 'interaction.recorded').length, 10);
    assert.equal(concurrentAudit.rows.filter(row => row.event_type === 'task.created').length, 10);
    for (const event of concurrentAudit.rows) {
      assert.equal(event.actor_id, expectedActorByEntity.get(event.entity_id),
        'each concurrent audit event must identify the corresponding authenticated agent');
    }

    const afterWriteCounts = await client.query(
      'SELECT u.id::text AS agent_id, ' +
      '(SELECT COUNT(*)::int FROM key_leads l WHERE l.responsible_user_id=u.id) AS total_leads, ' +
      '(SELECT COUNT(*)::int FROM key_leads l WHERE l.responsible_user_id=u.id AND l.status <> \'closed\') AS active_leads, ' +
      '(SELECT COUNT(*)::int FROM key_tasks t JOIN key_leads l ON l.lead_id=t.lead_id ' +
      ' WHERE t.assigned_to=u.id AND t.status=\'open\') AS open_tasks ' +
      'FROM key_users u WHERE u.id = ANY($1::uuid[])',
      [ids]
    );
    assert.equal(afterWriteCounts.rowCount, 10);
    const managerAfterWrites = await managerPage.evaluate(async () => {
      const response = await fetch('/api/crm/workload', { credentials: 'same-origin', cache: 'no-store' });
      return { status: response.status, body: await response.json() };
    });
    assert.equal(managerAfterWrites.status, 200,
      'manager must retain workload access while ten agents write simultaneously');
    const managerAfterWriteById = new Map(managerAfterWrites.body.item.agents.map(agent => [agent.id, agent]));
    for (const expected of afterWriteCounts.rows) {
      const actual = managerAfterWriteById.get(expected.agent_id);
      assert.ok(actual, 'manager workload must retain every concurrent pilot agent');
      assert.equal(actual.total, expected.total_leads);
      assert.equal(actual.active, expected.active_leads);
      assert.equal(actual.openTasks, expected.open_tasks,
        'manager aggregate must reconcile all ten concurrently created follow-up tasks');
    }
    await managerPage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    const updatedPanel = managerPage.locator('.crm-workload');
    await updatedPanel.waitFor({ state: 'visible', timeout: 20000 });
    for (const agent of agents) {
      const card = updatedPanel.locator('.crm-workload-agent').filter({ hasText: agent.displayName });
      await card.waitFor({ state: 'visible', timeout: 20000 });
      const expected = afterWriteCounts.rows.find(row => row.agent_id === agent.id);
      assert.ok(expected, 'independent post-write count must exist for every agent');
      assert.ok((await card.innerText()).includes('Открытые задачи: ' + expected.open_tasks),
        'manager UI must reconcile the concurrent follow-up task for ' + agent.displayName);
    }
    console.log('PASS: synthetic ten-agent pilot → ten authenticated sessions, ownership isolation, ten simultaneous interaction/follow-up writes, 20 actor-bound audit events and reconciled manager workload');
  } finally {
    await Promise.all(contexts.map(context => context.close().catch(() => {})));
  }
}

async function assertManagerInitialAssignmentBrowser(client, managerPage, agentPage, otherAgentPage, managerId, agentId) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const contactName = 'Chromium manager-created buyer ' + suffix;
  const contactEmail = 'manager-created-' + suffix + '@example.test';
  const phoneDigits = randomUUID().replace(/[^0-9]/g, '').slice(0, 7).padEnd(7, '0');

  await managerPage.locator('[data-crm-view="leads"]').click();
  await managerPage.locator('[data-crm-create-toggle]').waitFor({ state: 'visible', timeout: 20000 });
  await managerPage.locator('[data-crm-create-toggle]').click();
  const form = managerPage.locator('#crmCreateLeadForm');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await form.locator('input[name="name"]').fill(contactName);
  await form.locator('input[name="phone"]').fill('+7 999 ' + phoneDigits);
  await form.locator('input[name="email"]').fill(contactEmail);
  await form.locator('input[name="source"]').fill('Chromium manager manual intake');
  await form.locator('select[name="channel"]').selectOption('phone');
  await form.locator('select[name="assignedAgentId"]').selectOption(agentId);
  await form.locator('input[name="interest"]').fill('Покупка квартиры в Воронеже, бюджет 5–8 млн рублей');

  const createResponsePromise = managerPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads' &&
    response.request().method() === 'POST'
  );
  await form.locator('button[type="submit"]').click();
  const createResponse = await createResponsePromise;
  assert.equal(createResponse.status(), 201, 'manager UI must create the lead through the authenticated BFF');
  const createdPayload = await createResponse.json();
  assert.equal(createdPayload?.item?.duplicate, false);
  const leadId = createdPayload?.item?.leadId;
  const contactId = createdPayload?.item?.contactId;
  assert.match(leadId || '', /^[0-9a-f-]{36}$/i);
  assert.match(contactId || '', /^[0-9a-f-]{36}$/i);
  await form.waitFor({ state: 'hidden', timeout: 20000 });

  const created = await client.query(
    `SELECT l.lead_id,l.contact_id,l.provider,l.request_type,l.status,l.source,l.interest,
            l.responsible_user_id,l.assignment_version,c.name,email_point.display_value AS email
     FROM key_leads l
     JOIN key_contacts c ON c.id=l.contact_id
     LEFT JOIN key_contact_points email_point
       ON email_point.contact_id=c.id AND email_point.kind='email' AND email_point.is_primary=true
     WHERE l.lead_id=$1::uuid`,
    [leadId]
  );
  assert.equal(created.rowCount, 1, 'manager-created lead and contact must persist');
  assert.equal(created.rows[0].contact_id, contactId);
  assert.equal(created.rows[0].provider, 'manual');
  assert.equal(created.rows[0].request_type, 'purchase');
  assert.equal(created.rows[0].status, 'new');
  assert.equal(created.rows[0].source, 'Chromium manager manual intake');
  assert.equal(created.rows[0].interest, 'Покупка квартиры в Воронеже, бюджет 5–8 млн рублей');
  assert.equal(created.rows[0].name, contactName);
  assert.equal(created.rows[0].email, contactEmail);
  assert.equal(created.rows[0].responsible_user_id, agentId,
    'explicit manager selection at creation must assign the selected active agent');
  assert.equal(Number(created.rows[0].assignment_version), 2);

  const createdAudit = await client.query(
    `SELECT COUNT(*)::int AS count, MAX(actor_id::text) AS actor_id
     FROM key_audit_events
     WHERE entity_type='lead' AND entity_id=$1::uuid AND event_type='lead.created.manual'`,
    [leadId]
  );
  assert.equal(createdAudit.rows[0].count, 1, 'manual lead creation must write one audit event');
  assert.equal(createdAudit.rows[0].actor_id, managerId, 'lead creation audit must identify the manager');
  const assignmentAudit = await client.query(
    `SELECT COUNT(*)::int AS count, MAX(actor_id::text) AS actor_id,
            MAX(after_state->>'responsibleUserId') AS assigned_to
     FROM key_audit_events
     WHERE entity_type='lead' AND entity_id=$1::uuid AND event_type='lead.assigned'`,
    [leadId]
  );
  assert.equal(assignmentAudit.rows[0].count, 1, 'explicit initial assignment must write one audit event');
  assert.equal(assignmentAudit.rows[0].actor_id, managerId);
  assert.equal(assignmentAudit.rows[0].assigned_to, agentId);

  const agentAfterCreate = await agentPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads/' + encodeURIComponent(id), { credentials: 'same-origin' });
    return { status: response.status, item: response.ok ? (await response.json()).item : null };
  }, leadId);
  assert.equal(agentAfterCreate.status, 200, 'the explicitly assigned agent must immediately gain access');
  assert.equal(agentAfterCreate.item?.lead_id, leadId);
  const otherAgentAfterCreate = await otherAgentPage.evaluate(async id =>
    (await fetch('/api/crm/leads/' + encodeURIComponent(id), { credentials: 'same-origin' })).status,
  leadId);
  assert.equal(otherAgentAfterCreate, 404, 'a different agent must remain denied after creation');

  console.log('PASS: Chromium manager UI creates lead/contact and explicitly assigns the selected agent atomically; assigned-agent access / other-agent denial');
  return { leadId, contactId };
}

async function assertManagerLeadReassignmentBrowser(client, managerPage, formerOwnerPage, newOwnerPage, existingLeadId, managerId, formerAgentId, newAgentId) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const leadId = existingLeadId;
  const taskTitle = 'CHROMIUM_HANDOFF_TASK_SECRET_' + suffix;
  const existingLead = await client.query(
    'SELECT contact_id,responsible_user_id FROM key_leads WHERE lead_id=$1::uuid',
    [leadId]
  );
  assert.equal(existingLead.rowCount, 1, 'reassignment fixture must use the existing booked lead');
  assert.equal(existingLead.rows[0].responsible_user_id, formerAgentId,
    'the booking agent must own the lead before reassignment');
  const contactId = existingLead.rows[0].contact_id;
  const interaction = await client.query(`INSERT INTO key_interactions
    (contact_id,lead_id,actor_id,idempotency_key,channel,direction,occurred_at)
    VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, managerId, 'chromium-handoff-interaction-' + suffix]);
  const task = await client.query(`INSERT INTO key_tasks
    (contact_id,lead_id,interaction_id,title,assigned_to,created_by,due_at,status)
    VALUES ($1,$2,$3,$4,$5,$6,now() + interval '1 day','open')
    RETURNING id, assignment_version`,
    [contactId, leadId, interaction.rows[0].id, taskTitle, formerAgentId, managerId]);
  const retainedInteraction = await client.query(`INSERT INTO key_interactions
    (contact_id,lead_id,actor_id,idempotency_key,channel,direction,occurred_at)
    VALUES ($1,$2,$3,$4,'phone','outbound',now()) RETURNING id`,
    [contactId, leadId, managerId, 'chromium-handoff-retained-interaction-' + suffix]);
  const retainedTask = await client.query(`INSERT INTO key_tasks
    (contact_id,lead_id,interaction_id,title,assigned_to,created_by,due_at,status)
    VALUES ($1,$2,$3,$4,$5,$6,now() + interval '1 day','open')
    RETURNING id, assignment_version`,
    [contactId, leadId, retainedInteraction.rows[0].id, 'CHROMIUM_HANDOFF_RETAINED_TASK_' + suffix, newAgentId, managerId]);
  const before = await client.query(
    'SELECT assignment_version FROM key_leads WHERE lead_id=$1::uuid',
    [leadId]
  );
  assert.ok(Number(before.rows[0].assignment_version) >= 1,
    'existing booked lead must have a positive assignment version before reassignment');

  const origin = new URL(managerPage.url()).origin;
  await managerPage.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  const reassignButton = managerPage.locator('button[data-crm-reassign="' + leadId + '"]');
  await reassignButton.waitFor({ state: 'visible', timeout: 20000 });
  await reassignButton.click();
  const form = managerPage.locator('#crmReassignmentForm');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  const taskRecipient = form.locator('select[name="taskRecipient_' + task.rows[0].id + '"]');
  const retainedTaskRecipient = form.locator('select[name="taskRecipient_' + retainedTask.rows[0].id + '"]');
  await taskRecipient.waitFor({ state: 'visible', timeout: 20000 });
  await retainedTaskRecipient.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await form.locator('select[name^="taskRecipient_"]').count(), 2,
    'preview must render exactly one recipient selector for each open task');
  assert.equal(await form.locator('select[name="targetAgentId"] option[value="' + newAgentId + '"]').count(), 1,
    'manager reassignment UI must offer the active target agent');
  for (const recipient of [taskRecipient, retainedTaskRecipient]) {
    assert.equal(await recipient.locator('option[value="' + newAgentId + '"]').count(), 1,
      'every open task recipient selector must offer the active target agent');
  }
  const previewText = await form.innerText();
  assert.ok(previewText.includes(task.rows[0].id), 'preview must show the first open task');
  assert.ok(previewText.includes(retainedTask.rows[0].id), 'preview must show the second open task');
  await form.locator('select[name="targetAgentId"]').selectOption(newAgentId);
  await form.locator('input[name="reason"]').fill('Coverage handoff verified in Chromium');
  await taskRecipient.selectOption(newAgentId);
  await retainedTaskRecipient.selectOption(newAgentId);
  await form.locator('button[type="submit"]').click();
  await form.waitFor({ state: 'detached', timeout: 20000 });

  const persisted = await client.query(`SELECT l.responsible_user_id,l.assignment_version,t.assigned_to,t.assignment_version AS task_version
    FROM key_leads l JOIN key_tasks t ON t.lead_id=l.lead_id
    WHERE l.lead_id=$1::uuid AND t.id=$2::uuid`, [leadId, task.rows[0].id]);
  assert.equal(persisted.rowCount, 1);
  assert.equal(persisted.rows[0].responsible_user_id, newAgentId);
  assert.equal(Number(persisted.rows[0].assignment_version), Number(before.rows[0].assignment_version) + 1);
  assert.equal(persisted.rows[0].assigned_to, newAgentId);
  assert.equal(Number(persisted.rows[0].task_version), Number(task.rows[0].assignment_version) + 1);
  const retainedTaskState = await client.query(
    'SELECT assigned_to, assignment_version FROM key_tasks WHERE id=$1::uuid',
    [retainedTask.rows[0].id]
  );
  assert.equal(retainedTaskState.rowCount, 1);
  assert.equal(retainedTaskState.rows[0].assigned_to, newAgentId);
  assert.equal(Number(retainedTaskState.rows[0].assignment_version), Number(retainedTask.rows[0].assignment_version),
    'task retained by its existing active owner must not increment its assignment version');
  const audit = await client.query(
    `SELECT event_type, entity_id FROM key_audit_events
     WHERE entity_id=ANY($1::uuid[])
       AND event_type IN ('lead.reassigned','task.reassigned')
     ORDER BY event_type, entity_id`,
    [[leadId, task.rows[0].id, retainedTask.rows[0].id]]
  );
  assert.deepEqual(audit.rows.map(row => row.event_type), ['lead.reassigned', 'task.reassigned'],
    'only the lead and actually transferred task must emit reassignment audit events');

  const formerOwnerLead = await formerOwnerPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads/' + encodeURIComponent(id), { credentials: 'same-origin' });
    return response.status;
  }, leadId);
  assert.equal(formerOwnerLead, 404, 'former owner must lose lead visibility');
  const formerOwnerTasks = await formerOwnerPage.evaluate(async id => {
    const response = await fetch('/api/crm/tasks?limit=50', { credentials: 'same-origin' });
    const body = await response.json();
    return { status: response.status, contains: body.items?.some(item => item.id === id) === true };
  }, task.rows[0].id);
  assert.equal(formerOwnerTasks.status, 200);
  assert.equal(formerOwnerTasks.contains, false, 'former owner must lose task visibility');

  const newOwnerLead = await newOwnerPage.evaluate(async id => {
    const response = await fetch('/api/crm/leads/' + encodeURIComponent(id), { credentials: 'same-origin' });
    return response.status;
  }, leadId);
  assert.equal(newOwnerLead, 200, 'new owner must gain lead visibility');
  const newOwnerTasks = await newOwnerPage.evaluate(async ids => {
    const response = await fetch('/api/crm/tasks?limit=50', { credentials: 'same-origin' });
    const body = await response.json();
    const visibleIds = new Set((body.items ?? []).map(item => item.id));
    return { status: response.status, transferredVisible: visibleIds.has(ids.transferred), retainedVisible: visibleIds.has(ids.retained) };
  }, { transferred: task.rows[0].id, retained: retainedTask.rows[0].id });
  assert.equal(newOwnerTasks.status, 200);
  assert.equal(newOwnerTasks.transferredVisible, true, 'new owner must gain transferred task visibility');
  assert.equal(newOwnerTasks.retainedVisible, true, 'new owner must retain visibility of its pre-existing task');
  console.log('PASS: Chromium manager lead reassignment UI → two-task preview → mixed recipient handoff/no-op → versions, audit and former/new owner visibility');
  return { leadId };
}

async function assertAgentInteractionFollowupBrowser(client, managerPage, agentPage, managerId, agentId, { leadId, contactId }) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const outcome = 'Chromium follow-up outcome ' + suffix;
  const notes = 'PRIVATE_NOTES_MUST_NOT_LEAK_' + suffix;
  const taskTitle = 'Agent follow-up task ' + suffix;
  const due = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = value => String(value).padStart(2, '0');
  const dueLocal = [due.getFullYear(), pad(due.getMonth() + 1), pad(due.getDate())].join('-') + 'T' + pad(due.getHours()) + ':' + pad(due.getMinutes());
  const agentOrigin = new URL(agentPage.url()).origin;
  const matchingPath = '**/api/crm/leads/' + leadId + '/buyer-matching';
  let releaseMatchingResponse;
  let signalMatchingRequest;
  const matchingResponseGate = new Promise(resolve => { releaseMatchingResponse = resolve; });
  const matchingRequestSeen = new Promise(resolve => { signalMatchingRequest = resolve; });
  await agentPage.route(matchingPath, async route => {
    signalMatchingRequest();
    await matchingResponseGate;
    await route.continue();
  });
  await agentPage.goto(agentOrigin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=actions', { waitUntil: 'domcontentloaded' });
  const form = agentPage.locator('#crmInteractionForm');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await matchingRequestSeen;
  await form.locator('select[name="channel"]').selectOption('phone');
  await form.locator('select[name="direction"]').selectOption('outbound');
  await form.locator('input[name="outcome"]').fill(outcome);
  await form.locator('textarea[name="notes"]').fill(notes);
  await form.locator('input[name="dueAt"]').fill(dueLocal);
  await form.locator('input[name="taskTitle"]').fill(taskTitle);
  const submittedFormData = await form.evaluate(element => Object.fromEntries(new FormData(element).entries()));
  assert.equal(submittedFormData.outcome, outcome, 'browser form must retain the entered interaction outcome before submission');
  const matchingResponse = agentPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads/' + leadId + '/buyer-matching' &&
    response.request().method() === 'GET'
  );
  releaseMatchingResponse();
  await matchingResponse;
  const refreshedFormData = await form.evaluate(element => Object.fromEntries(new FormData(element).entries()));
  assert.equal(refreshedFormData.outcome, outcome, 'background Buyer Matching completion must not clear an active interaction form');
  await agentPage.unroute(matchingPath);
  const initialTaskCount = await agentPage.locator('.crm-task').count();
  const interactionResponsePromise = agentPage.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads/' + leadId + '/interactions' &&
    response.request().method() === 'POST'
  );
  await form.locator('button[type="submit"]').click();
  const interactionResponse = await interactionResponsePromise;
  const interactionPayload = await interactionResponse.json();
  const submittedRequest = interactionResponse.request().postDataJSON();
  assert.equal(submittedRequest?.outcome, outcome, 'interaction HTTP payload must preserve the submitted form outcome');
  assert.ok(interactionResponse.status() === 200 || interactionResponse.status() === 201,
    'agent interaction endpoint must accept the atomic command');
  assert.match(interactionPayload?.item?.interactionId || '', /^[0-9a-f-]{36}$/i,
    'agent interaction endpoint must return the persisted interaction identifier');
  await agentPage.locator('#toastRegion .toast.success')
    .filter({ hasText: 'Взаимодействие и следующая задача сохранены атомарно.' })
    .waitFor({ state: 'visible', timeout: 20000 });
  await agentPage.waitForFunction(count => document.querySelectorAll('.crm-task').length > count, initialTaskCount, { timeout: 20000 });
  const interaction = await client.query(`SELECT id, lead_id, channel, direction, outcome, notes, actor_id
    FROM key_interactions WHERE id=$1::uuid`, [interactionPayload.item.interactionId]);
  assert.equal(interaction.rowCount, 1,
    'API-returned interaction must be present in PostgreSQL (lead=' + leadId + ', actor=' + agentId + ')');
  assert.equal(interaction.rows[0].lead_id, leadId, 'interaction must be linked to the submitted lead');
  assert.equal(interaction.rows[0].actor_id, agentId, 'interaction must identify the acting agent');
  assert.equal(interaction.rows[0].outcome, outcome, 'interaction outcome must match the submitted form');
  assert.equal(interaction.rows[0].channel, 'phone');
  assert.equal(interaction.rows[0].direction, 'outbound');
  assert.equal(interaction.rows[0].notes, notes, 'interaction notes persist for the owning workflow');
  const task = await client.query(`SELECT id, title, assigned_to, created_by, status, due_at
    FROM key_tasks WHERE lead_id=$1::uuid AND title=$2`, [leadId, taskTitle]);
  assert.equal(task.rowCount, 1, 'follow-up task is created atomically with the interaction');
  assert.equal(task.rows[0].assigned_to, agentId, 'follow-up task is assigned to the acting agent');
  assert.equal(task.rows[0].created_by, agentId);
  assert.equal(task.rows[0].status, 'open');
  assert.ok(new Date(task.rows[0].due_at).getTime() > Date.now(), 'follow-up due date is persisted in the future');
  const interactionAudit = await client.query(`SELECT COUNT(*)::int AS count FROM key_audit_events
    WHERE entity_type='interaction' AND entity_id=$1::uuid AND event_type='interaction.recorded'`, [interaction.rows[0].id]);
  const taskAudit = await client.query(`SELECT COUNT(*)::int AS count FROM key_audit_events
    WHERE entity_type='task' AND entity_id=$1::uuid AND event_type='task.created'`, [task.rows[0].id]);
  assert.equal(interactionAudit.rows[0].count, 1, 'interaction.recorded audit event is written');
  assert.equal(taskAudit.rows[0].count, 1, 'task.created audit event is written');
  const managerOrigin = new URL(managerPage.url()).origin;
  await managerPage.goto(managerOrigin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=timeline', { waitUntil: 'domcontentloaded' });
  await managerPage.getByText(outcome, { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  const managerText = await managerPage.locator('body').innerText();
  assert.equal(managerText.includes(notes), false, 'manager activity projection must not expose interaction notes');
  assert.equal(managerText.includes(taskTitle), false, 'manager activity projection must not expose task titles');
  console.log('PASS: Chromium agent interaction + follow-up task → task list, atomic persistence and audit; manager timeline shows outcome without notes or task title');
  return { taskId: task.rows[0].id, taskTitle };
}
async function assertLeadStatusLifecycleBrowser(client, managerPage, agentPage, agentId, assignment, followup) {
  const { leadId } = assignment;
  const initial = await client.query('SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(initial.rows[0].status, 'new', 'newly assigned lead starts in new state');
  const initialVersion = Number(initial.rows[0].lifecycle_version);
  const agentOrigin = new URL(agentPage.url()).origin;
  await agentPage.goto(agentOrigin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=actions', { waitUntil: 'domcontentloaded' });
  let statusForm = agentPage.locator('#crmLeadStatusForm');
  await statusForm.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await statusForm.locator('input[name="status"]').inputValue(), 'in_progress');
  await statusForm.locator('button[type="submit"]').click();
  statusForm = agentPage.locator('#crmLeadStatusForm[data-current-status="in_progress"]');
  await statusForm.waitFor({ state: 'visible', timeout: 20000 });
  let current = await client.query('SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(current.rows[0].status, 'in_progress');
  assert.equal(Number(current.rows[0].lifecycle_version), initialVersion + 1);
  const closeReason = 'Closed after documented buyer decision';
  const taskBeforeCompletion = await client.query(
    "SELECT status, assignment_version FROM key_tasks WHERE id=$1::uuid AND assigned_to=$2::uuid",
    [followup.taskId, agentId]
  );
  assert.equal(taskBeforeCompletion.rowCount, 1);
  assert.equal(taskBeforeCompletion.rows[0].status, 'open', 'follow-up task remains open until the lead-close guard is exercised');
  const taskVersionBeforeCompletion = Number(taskBeforeCompletion.rows[0].assignment_version);
  // Task titles are intentionally absent from agent projections; identify the card by its opaque task ID.
  const completeButton = agentPage.locator('.crm-task button[data-crm-task-status="completed"][data-task-id="' + followup.taskId + '"]');
  await completeButton.waitFor({ state: 'visible', timeout: 20000 });
  await completeButton.click();
  await completeButton.waitFor({ state: 'detached', timeout: 20000 });
  const completedTask = await client.query('SELECT status, assignment_version FROM key_tasks WHERE id=$1::uuid', [followup.taskId]);
  assert.equal(completedTask.rows[0].status, 'completed', 'agent clears the blocking follow-up task');
  assert.equal(Number(completedTask.rows[0].assignment_version), taskVersionBeforeCompletion + 1,
    'task completion increments its assignment version once');
  const taskAudit = await client.query(
    "SELECT COUNT(*)::int AS count, MAX(after_state->>'status') AS status FROM key_audit_events WHERE entity_type='task' AND entity_id=$1::uuid AND event_type='task.status_changed'",
    [followup.taskId]
  );
  assert.equal(taskAudit.rows[0].count, 1, 'task completion writes exactly one status audit event');
  assert.equal(taskAudit.rows[0].status, 'completed');

  const expectedWorkload = await client.query(`SELECT
    COUNT(*) FILTER (WHERE t.status='open')::int AS open_tasks,
    COUNT(*) FILTER (WHERE t.status='open' AND t.due_at < transaction_timestamp())::int AS overdue_tasks,
    COUNT(*) FILTER (WHERE t.status='open' AND t.due_at >= date_trunc('day', transaction_timestamp())
      AND t.due_at < date_trunc('day', transaction_timestamp()) + interval '1 day')::int AS due_today_tasks
    FROM key_tasks AS t JOIN key_leads AS linked_lead ON linked_lead.lead_id=t.lead_id
    WHERE t.assigned_to=$1::uuid`, [agentId]);
  const managerOrigin = new URL(managerPage.url()).origin;
  await managerPage.goto(managerOrigin + '/', { waitUntil: 'domcontentloaded' });
  const workload = managerPage.locator('.crm-workload');
  await workload.waitFor({ state: 'visible', timeout: 20000 });
  const agentCard = workload.locator('.crm-workload-agent').filter({ hasText: 'Chromium E2E Agent' });
  await agentCard.waitFor({ state: 'visible', timeout: 20000 });
  const workloadText = await agentCard.innerText();
  assert.ok(workloadText.includes('Открытые задачи: ' + expectedWorkload.rows[0].open_tasks));
  assert.ok(workloadText.includes('Просрочено: ' + expectedWorkload.rows[0].overdue_tasks));
  assert.ok(workloadText.includes('Срок сегодня: ' + expectedWorkload.rows[0].due_today_tasks));
  assert.equal((await workload.innerText()).includes(followup.taskTitle), false,
    'manager sees aggregate workload for the same agent task, not its free-text title');

  statusForm = agentPage.locator('#crmLeadStatusForm[data-current-status="in_progress"]');
  await statusForm.waitFor({ state: 'visible', timeout: 20000 });
  await statusForm.locator('input[name="reason"]').fill(closeReason);
  await statusForm.locator('button[type="submit"]').click();
  await agentPage.locator('#crmLeadStatusForm').waitFor({ state: 'detached', timeout: 20000 });
  current = await client.query('SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(current.rows[0].status, 'closed');
  assert.equal(Number(current.rows[0].lifecycle_version), initialVersion + 2);
  assert.equal(await agentPage.locator('#crmLeadStatusForm').count(), 0, 'agent cannot reopen a closed lead');
  const reopenReason = 'Reopened by manager after new buyer contact';
  await managerPage.goto(managerOrigin + '/?crmRecord=' + encodeURIComponent(leadId) + '&crmRecordTab=actions', { waitUntil: 'domcontentloaded' });
  const reopenForm = managerPage.locator('#crmLeadStatusForm');
  await reopenForm.waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await reopenForm.locator('button[type="submit"]').innerText(), 'Повторно открыть лид');
  const reopenInput = reopenForm.locator('input[name="reason"]');
  assert.equal(await reopenInput.getAttribute('required'), '');
  await reopenInput.fill(reopenReason);
  await reopenForm.locator('button[type="submit"]').click();
  await managerPage.locator('#crmLeadStatusForm[data-current-status="in_progress"]').waitFor({ state: 'visible', timeout: 20000 });
  current = await client.query('SELECT status, lifecycle_version FROM key_leads WHERE lead_id=$1::uuid', [leadId]);
  assert.equal(current.rows[0].status, 'in_progress', 'manager can reopen a closed lead');
  assert.equal(Number(current.rows[0].lifecycle_version), initialVersion + 3);
  const audit = await client.query(`SELECT after_state->>'status' AS status,
      after_state->>'reasonProvided' AS reason_provided,
      after_state ? 'reason' AS contains_free_text_reason
    FROM key_audit_events WHERE entity_type='lead' AND entity_id=$1::uuid AND event_type='lead.status_changed'
    ORDER BY occurred_at ASC, id ASC`, [leadId]);
  assert.deepEqual(audit.rows.map(row => row.status), ['in_progress', 'closed', 'in_progress']);
  assert.equal(audit.rows[1].reason_provided, 'true');
  assert.equal(audit.rows[2].reason_provided, 'true');
  assert.ok(audit.rows.every(row => row.contains_free_text_reason === false),
    'audit retains only a reason-provided marker, never the free-text reason');
  console.log('PASS: Chromium lead lifecycle → agent starts work, close blocked by open task, close after completion, manager reopens with reason and versioned audit');
}
async function assertManagerCatalogCreateBrowser(client, page, managerId) {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const developerName = 'Chromium manager-created developer ' + suffix;
  const projectName = 'Chromium manager-created project ' + suffix;
  const unitNumber = 'BROWSER-MATCH-' + suffix;
  const sourceLabel = 'Chromium manager-created catalog source';
  const checkedAt = new Date(Date.now() - 60_000).toISOString().slice(0, 16);

  await page.locator('[data-crm-view="catalog"]').click();
  let form = page.locator('form[data-catalog-create="developers"]');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  // The catalog view renders its form before the initial list request settles.
  // Wait for the loading render to finish so its final re-render cannot discard the filled draft.
  await page.getByText('Загрузка…', { exact: true }).waitFor({ state: 'detached', timeout: 20000 });
  form = page.locator('form[data-catalog-create="developers"]');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await form.locator('input[name="name"]').fill(developerName);
  const observedCatalogRequests = [];
  const observedPageErrors = [];
  const onCatalogRequest = request => {
    if (request.method() === 'POST') observedCatalogRequests.push({ url: request.url(), method: request.method(), postData: request.postData() });
  };
  const onPageError = error => observedPageErrors.push(error.message);
  page.on('request', onCatalogRequest);
  page.on('pageerror', onPageError);
  const formState = await form.evaluate(element => ({
    valid: element.checkValidity(),
    submitDisabled: element.querySelector('button[type="submit"]')?.disabled === true,
    invalidFields: [...element.elements].filter(field => typeof field.checkValidity === 'function' && !field.checkValidity())
      .map(field => ({ name: field.name, type: field.type, message: field.validationMessage }))
  }));
  assert.equal(formState.valid, true, 'catalog create form must be valid before submission: ' + JSON.stringify(formState));
  assert.equal(formState.submitDisabled, false, 'catalog create submit must be enabled');
  let responsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/catalog/developers' &&
    response.request().method() === 'POST', { timeout: 10000 }
  ).catch(error => {
    throw new Error(error.message + '; observed POST requests=' + JSON.stringify(observedCatalogRequests) + '; page errors=' + JSON.stringify(observedPageErrors));
  });
  await form.locator('button[type="submit"]').click();
  let response = await responsePromise;
  page.off('request', onCatalogRequest);
  page.off('pageerror', onPageError);
  const responseBody = await response.text();
  assert.ok(response.status() >= 200 && response.status() < 300,
    'manager must create a developer through the catalog UI; HTTP ' + response.status() + '; response=' + responseBody.slice(0, 2000));

  const developer = await client.query(
    'SELECT id,created_by,status FROM key_developers WHERE name=$1',
    [developerName]
  );
  assert.equal(developer.rowCount, 1, 'manager-created developer must persist');
  assert.equal(developer.rows[0].created_by, managerId);
  assert.equal(developer.rows[0].status, 'active');
  const developerId = developer.rows[0].id;

  // The POST response can resolve before its async UI refresh has committed the new row.
  // Force a fresh developer-list read and wait for the persisted row before opening projects.
  await page.locator('[data-catalog-kind="developers"]').click();
  await page.locator('[data-catalog-record="' + developerId + '"]').waitFor({ state: 'visible', timeout: 20000 });

  await page.locator('[data-catalog-kind="projects"]').click();
  await page.getByText('Загрузка…', { exact: true }).waitFor({ state: 'detached', timeout: 20000 });
  form = page.locator('form[data-catalog-create="projects"]');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await form.locator('select[name="developerId"] option[value="' + developerId + '"]').waitFor({ state: 'attached', timeout: 20000 });
  await form.locator('select[name="developerId"]').selectOption(developerId);
  await form.locator('input[name="name"]').fill(projectName);
  await form.locator('input[name="city"]').fill('Воронеж');
  responsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/catalog/projects' &&
    response.request().method() === 'POST'
  );
  await form.locator('button[type="submit"]').click();
  response = await responsePromise;
  assert.ok(response.status() >= 200 && response.status() < 300, 'manager must create a project through the catalog UI');

  const project = await client.query(
    'SELECT id,developer_id,city,created_by,status FROM key_projects WHERE name=$1',
    [projectName]
  );
  assert.equal(project.rowCount, 1, 'manager-created project must persist');
  assert.equal(project.rows[0].developer_id, developerId);
  assert.equal(project.rows[0].city, 'Воронеж');
  assert.equal(project.rows[0].created_by, managerId);
  assert.equal(project.rows[0].status, 'active');
  const projectId = project.rows[0].id;

  // Wait for the project POST's follow-up list refresh before navigating to properties.
  await page.locator('[data-catalog-kind="projects"]').click();
  await page.locator('[data-catalog-record="' + projectId + '"]').waitFor({ state: 'visible', timeout: 20000 });

  await page.locator('[data-catalog-kind="properties"]').click();
  await page.getByText('Загрузка…', { exact: true }).waitFor({ state: 'detached', timeout: 20000 });
  form = page.locator('form[data-catalog-create="properties"]');
  await form.waitFor({ state: 'visible', timeout: 20000 });
  await form.locator('select[name="projectId"] option[value="' + projectId + '"]').waitFor({ state: 'attached', timeout: 20000 });
  await form.locator('select[name="projectId"]').selectOption(projectId);
  await form.locator('input[name="unitNumber"]').fill(unitNumber);
  await form.locator('input[name="rooms"]').fill('2');
  await form.locator('input[name="areaSqm"]').fill('65');
  await form.locator('input[name="price"]').fill('6500000');
  await form.locator('input[name="currency"]').fill('RUB');
  await form.locator('select[name="externalAvailability"]').selectOption('available');
  await form.locator('select[name="sourceKind"]').selectOption('developer');
  await form.locator('input[name="sourceLabel"]').fill(sourceLabel);
  await form.locator('input[name="availabilityCheckedAt"]').fill(checkedAt);
  await form.locator('input[name="priceCheckedAt"]').fill(checkedAt);
  responsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/catalog/properties' &&
    response.request().method() === 'POST'
  );
  await form.locator('button[type="submit"]').click();
  response = await responsePromise;
  assert.ok(response.status() >= 200 && response.status() < 300, 'manager must create a property through the catalog UI');

  const property = await client.query(
    `SELECT id,project_id,rooms,area_sqm,price::text AS price,external_availability,source_label,
            availability_checked_at,price_checked_at,created_by
       FROM key_properties WHERE unit_number=$1`,
    [unitNumber]
  );
  assert.equal(property.rowCount, 1, 'manager-created property must persist');
  assert.equal(property.rows[0].project_id, projectId);
  assert.equal(Number(property.rows[0].rooms), 2);
  assert.equal(Number(property.rows[0].area_sqm), 65);
  assert.equal(Number(property.rows[0].price), 6500000);
  assert.equal(property.rows[0].external_availability, 'available');
  assert.equal(property.rows[0].source_label, 'Chromium manager-created catalog source');
  assert.ok(property.rows[0].availability_checked_at);
  assert.ok(property.rows[0].price_checked_at);
  assert.equal(property.rows[0].created_by, managerId);

  // Isolate exactly 51 properties in this project so the browser exercises a real second page.
  await client.query(
    `INSERT INTO key_properties(project_id,unit_number,created_by,updated_by)
     SELECT $1::uuid,'BROWSER-PAGE-' || $2 || '-' || n::text,$3::uuid,$3::uuid
       FROM generate_series(1,50) AS n`,
    [projectId, suffix, managerId]
  );

  const catalogOrigin = new URL(page.url()).origin;
  const directCatalogUrl = new URL('/', catalogOrigin);
  directCatalogUrl.searchParams.set('crmCatalogKind', 'properties');
  directCatalogUrl.searchParams.set('crmCatalogQuery', unitNumber);
  directCatalogUrl.searchParams.set('crmCatalogRecord', property.rows[0].id);
  directCatalogUrl.searchParams.set('crmCatalogAvailability', 'available');
  directCatalogUrl.searchParams.set('crmCatalogProject', projectId);
  directCatalogUrl.searchParams.set('crmCatalogOffset', '0');
  await page.goto(directCatalogUrl.toString(), { waitUntil: 'domcontentloaded' });
  const selectedProperty = page.locator('[data-catalog-record="' + property.rows[0].id + '"]');
  await selectedProperty.waitFor({ state: 'visible', timeout: 20000 });
  assert.match(await selectedProperty.getAttribute('class') || '', /selected/,
    'direct catalogue URL must restore the requested selected property');
  assert.equal(await page.locator('[data-catalog-search]').inputValue(), unitNumber);
  assert.equal(await page.locator('[data-catalog-availability]').inputValue(), 'available');
  assert.equal(await page.locator('[data-catalog-project]').inputValue(), projectId);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record="' + property.rows[0].id + '"].selected').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(page.url()).searchParams.get('crmCatalogRecord'), property.rows[0].id,
    'refresh must preserve the selected catalogue record');

  await page.locator('[data-catalog-availability]').selectOption('unknown');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('crmCatalogAvailability') === 'unknown');
  assert.equal(await page.locator('[data-catalog-record]').count(), 0,
    'the changed availability filter must apply to the current search');
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record="' + property.rows[0].id + '"].selected').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(page.url()).searchParams.get('crmCatalogAvailability'), 'available',
    'Back must restore the prior filter and selected record');
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => new URL(location.href).searchParams.get('crmCatalogAvailability') === 'unknown');
  assert.equal(await page.locator('[data-catalog-record]').count(), 0,
    'Forward must restore the subsequent filter state');

  const pagedCatalogUrl = new URL('/', catalogOrigin);
  pagedCatalogUrl.searchParams.set('crmCatalogKind', 'properties');
  pagedCatalogUrl.searchParams.set('crmCatalogProject', projectId);
  await page.goto(pagedCatalogUrl.toString(), { waitUntil: 'domcontentloaded' });
  await page.getByText('Всего: 51', { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  const firstPageRows = page.locator('[data-catalog-record]');
  await firstPageRows.nth(1).waitFor({ state: 'visible', timeout: 20000 });
  const firstRecordId = await firstPageRows.nth(0).getAttribute('data-catalog-record');
  const secondRecordId = await firstPageRows.nth(1).getAttribute('data-catalog-record');
  assert.ok(firstRecordId && secondRecordId && firstRecordId !== secondRecordId);
  await firstPageRows.nth(0).click();
  await page.waitForFunction(id => new URL(location.href).searchParams.get('crmCatalogRecord') === id, firstRecordId);
  await page.locator('[data-catalog-record="' + secondRecordId + '"]').click();
  await page.waitForFunction(id => new URL(location.href).searchParams.get('crmCatalogRecord') === id, secondRecordId);
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record="' + firstRecordId + '"].selected').waitFor({ state: 'visible', timeout: 20000 });
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record="' + secondRecordId + '"].selected').waitFor({ state: 'visible', timeout: 20000 });

  await page.locator('[data-catalog-page="next"]:not([disabled])').click();
  await page.waitForFunction(() => new URL(location.href).searchParams.get('crmCatalogOffset') === '50');
  await page.locator('[data-catalog-record]').first().waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await page.locator('[data-catalog-record]').count(), 1,
    'the isolated 51-record fixture must render one record on page two');
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record="' + secondRecordId + '"].selected').waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(page.url()).searchParams.get('crmCatalogOffset'), null,
    'Back from page two must restore page one and its selected record');
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record]').first().waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(page.url()).searchParams.get('crmCatalogOffset'), '50',
    'Forward must restore page two');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-catalog-record]').first().waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(new URL(page.url()).searchParams.get('crmCatalogOffset'), '50',
    'refresh must preserve the second-page offset');
  console.log('PASS: Chromium catalogue direct link, refresh, selected-record Back/Forward, filter Back/Forward and pagination Back/Forward verified');
  console.log('PASS: Chromium manager creates developer → project → property through catalog UI; persisted ownership and external-availability evidence verified');
  return { developerId, projectId, propertyId: property.rows[0].id, projectName, sourceLabel };
}

async function assertBuyerMatchingBrowser(client, page, employeeId, { leadId, contactId, propertyId, projectName, sourceLabel }) {
  await page.locator('[data-crm-refresh]:not([disabled])').waitFor({ state: 'visible', timeout: 20000 });
  await page.locator('[data-crm-refresh]').click();
  const leadRow = page.locator('[data-crm-open="' + leadId + '"]');
  await leadRow.waitFor({ state: 'visible', timeout: 20000 });
  await leadRow.click();
  await page.locator('[data-crm-record-tab="matching"]').click();
  await page.locator('#buyerRequirementForm').waitFor({ state: 'visible', timeout: 20000 });
  await page.locator('#buyerRequirementForm input[name="city"]').fill('Воронеж');
  await page.locator('#buyerRequirementForm input[name="budgetMin"]').fill('5000000');
  await page.locator('#buyerRequirementForm input[name="budgetMax"]').fill('8000000');
  await page.locator('#buyerRequirementForm input[name="roomsMin"]').fill('2');
  await page.locator('#buyerRequirementForm input[name="roomsMax"]').fill('2');
  await page.locator('#buyerRequirementForm input[name="areaMinSqm"]').fill('60');
  await page.locator('#buyerRequirementForm input[name="areaMaxSqm"]').fill('70');
  const requirementResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/crm/leads/' + leadId + '/buyer-requirement' &&
    response.request().method() === 'POST'
  );
  await page.locator('#buyerRequirementForm button[type="submit"]').click();
  const requirementResponse = await requirementResponsePromise;
  assert.equal(requirementResponse.status(), 200, 'agent must save buyer requirements through the authenticated CRM API');

  const savedRequirement = await client.query(
    "SELECT city,budget_min,budget_max,rooms_min,rooms_max,area_min_sqm,area_max_sqm,created_by FROM key_buyer_requirements WHERE lead_id=$1::uuid",
    [leadId]
  );
  assert.equal(savedRequirement.rowCount, 1, 'buyer requirements must be created through the agent UI');
  assert.equal(savedRequirement.rows[0].city, 'Воронеж');
  assert.equal(Number(savedRequirement.rows[0].budget_min), 5000000);
  assert.equal(Number(savedRequirement.rows[0].budget_max), 8000000);
  assert.equal(Number(savedRequirement.rows[0].rooms_min), 2);
  assert.equal(Number(savedRequirement.rows[0].rooms_max), 2);
  assert.equal(Number(savedRequirement.rows[0].area_min_sqm), 60);
  assert.equal(Number(savedRequirement.rows[0].area_max_sqm), 70);
  assert.equal(savedRequirement.rows[0].created_by, employeeId);

  const addButton = page.locator('[data-bm-add="' + propertyId + '"]');
  await addButton.waitFor({ state: 'visible', timeout: 20000 });
  const suggestionText = await page.locator('.crm-bm-suggestion').first().innerText();
  assert.ok(suggestionText.includes(projectName), 'suggestion must identify the manager-created project');
  assert.ok(suggestionText.includes(sourceLabel), 'suggestion must display the property source label');
  assert.match(suggestionText, /доступен по последней проверке/);
  assert.match(suggestionText, /проверено:/);
  assert.match(suggestionText, /Это наблюдение, не бронь/);
  assert.match(suggestionText, /BROWSER-MATCH-/);

  await addButton.click();
  await page.locator('.crm-bm-item').filter({ hasText: 'BROWSER-MATCH-' }).waitFor({ state: 'visible', timeout: 20000 });
  const persisted = await client.query(
    `SELECT si.status,si.position,p.external_availability,p.availability_checked_at,p.source_label
     FROM key_buyer_shortlist_items si
     JOIN key_buyer_requirements r ON r.id=si.requirement_id
     JOIN key_properties p ON p.id=si.property_id
     WHERE r.lead_id=$1 AND p.id=$2`,
    [leadId, propertyId]
  );
  assert.equal(persisted.rowCount, 1, 'browser shortlist add must persist the selected property');
  assert.equal(persisted.rows[0].status, 'proposed');
  assert.equal(persisted.rows[0].position, 0);
  assert.equal(persisted.rows[0].external_availability, 'available');
  assert.ok(persisted.rows[0].availability_checked_at);
  assert.equal(persisted.rows[0].source_label, sourceLabel);

  const buyerMatchingUrl = '**/api/crm/leads/' + leadId + '/buyer-matching';
  await page.route(buyerMatchingUrl, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ requirement: savedRequirement.rows[0], shortlist: [], suggestions: [] })
  }));
  await page.locator('[data-bm-refresh]').click();
  await page.getByText('Нет кандидатов. Заполните требования или проверьте каталог застройщика.', { exact: true })
    .waitFor({ state: 'visible', timeout: 20000 });
  assert.equal(await page.locator('.crm-bm-suggestion').count(), 0,
    'an empty matching response must render an explicit no-candidates state');
  await page.unroute(buyerMatchingUrl);

  await page.route(buyerMatchingUrl, route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'synthetic_service_unavailable' })
  }));
  await page.locator('[data-bm-refresh]').click();
  const matchingError = page.locator('.crm-buyer-matching .crm-error[role="alert"]');
  await matchingError.waitFor({ state: 'visible', timeout: 20000 });
  assert.ok((await matchingError.textContent())?.trim(), 'API failure must be visible to the user');
  assert.equal(await page.locator('.crm-bm-suggestion').count(), 0,
    'API failure must not retain or present stale matching suggestions as a successful result');
  assert.equal(await page.locator('.crm-bm-item').count(), 0,
    'API failure must not retain the prior shortlist as a successful current response');
  await page.unroute(buyerMatchingUrl);

  console.log('PASS: Chromium agent buyer requirements → explainable suggestion → shortlist; explicit no-match and API-error states without stale success');
}

export async function assertEmployeeFirstLoginChromiumAcceptance(client, pool, schemaName) {
  const { chromium } = await import('playwright');
  const eventCorePort = 43000 + (process.pid % 1000);
  const localAdminPort = 44000 + (process.pid % 1000);
  const httpsPort = 45000 + (process.pid % 1000);
  const origin = 'https://localhost:' + httpsPort;
  const databaseUrl = new URL(process.env.KEY_OS_TEST_DATABASE_URL);
  databaseUrl.searchParams.set('options', '-c search_path=' + schemaName + ',public');

  const serverEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl.toString(),
    PGSSL: 'disable',
    HOST: '127.0.0.1',
    PORT: String(eventCorePort),
    FORM_WEBHOOK_SECRET: 'mvp03-chromium-form-webhook-secret-32-bytes',
    INTERNAL_API_TOKEN: 'mvp03-chromium-internal-api-token-32-bytes',
    VOICE_TRUST_PROXY_AUTH: 'false',
    KEY_OS_ALLOWED_ORIGINS: origin,
    KEY_OS_ARGON2_MEMORY_COST_KIB: '19456',
    KEY_OS_ARGON2_TIME_COST: '2',
    KEY_OS_ARGON2_PARALLELISM: '1',
    KEY_OS_ARGON2_HASH_LENGTH: '32',
    KEY_OS_ARGON2_SALT_LENGTH: '16',
    KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET: 'mvp03-chromium-login-rate-limit-secret-32-bytes',
    KEY_OS_LOGIN_RATE_WINDOW_SECONDS: '60',
    KEY_OS_LOGIN_RATE_MAX_ATTEMPTS: '20',
    KEY_OS_LOGIN_RATE_BLOCK_SECONDS: '60',
    KEY_OS_LOGIN_RATE_RETENTION_SECONDS: '3600',
    KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE: '100',
    KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS: '1800',
    KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS: '28800',
    KEY_OS_LOGIN_MAX_BODY_BYTES: '4096',
  };
  const authConfig = readFirstSliceRuntimeConfig(serverEnv);
  const localAdminEnv = {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(localAdminPort),
    KEY_EVENT_CORE_URL: 'http://127.0.0.1:' + eventCorePort,
    KEY_EVENT_CORE_ORIGIN: origin
  };

  const adminId = randomUUID();
  const managerId = randomUUID();
  const handoffAgentId = randomUUID();
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [adminId, 'mvp03-chromium-admin-' + adminId + '@example.test', 'MVP-03 Chromium Admin', 'admin']
  );
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [managerId, 'mvp05-chromium-manager-' + managerId + '@example.test', 'MVP-05 Chromium Manager', 'manager']
  );
  await client.query(
    'INSERT INTO key_users (id, email, display_name, role, active) VALUES ($1,$2,$3,$4,true)',
    [handoffAgentId, 'mvp05-chromium-handoff-agent-' + handoffAgentId + '@example.test', 'Chromium Handoff Agent', 'agent']
  );
  const sessionStore = createPostgresAuthSessionStore({
    pool,
    idleTimeoutSeconds: authConfig.sessionPolicy.idleTimeoutSeconds,
    absoluteLifetimeSeconds: authConfig.sessionPolicy.absoluteLifetimeSeconds
  });
  const adminSession = await sessionStore.issueSession({
    userId: adminId,
    requestId: randomUUID(),
    expectedRole: 'admin'
  });
  const managerSession = await sessionStore.issueSession({
    userId: managerId,
    requestId: randomUUID(),
    expectedRole: 'manager'
  });
  const handoffAgentSession = await sessionStore.issueSession({
    userId: handoffAgentId,
    requestId: randomUUID(),
    expectedRole: 'agent'
  });

  const eventCoreLogs = [];
  const localAdminLogs = [];
  let eventCore;
  let localAdmin;
  let browser;
  let managerContext;
  let handoffAgentContext;
  let reverseProxy;
  let tlsDirectory;
  try {
    eventCore = spawn(process.execPath, [eventCoreEntry], {
      cwd: eventCoreRoot,
      env: serverEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    eventCore.stdout.on('data', chunk => eventCoreLogs.push(chunk.toString()));
    eventCore.stderr.on('data', chunk => eventCoreLogs.push(chunk.toString()));
    await waitForHttp('http://127.0.0.1:' + eventCorePort + '/health', eventCore, 'Event Core', eventCoreLogs);

    localAdmin = spawn(process.execPath, [localAdminEntry], {
      cwd: localAdminRoot,
      env: localAdminEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    localAdmin.stdout.on('data', chunk => localAdminLogs.push(chunk.toString()));
    localAdmin.stderr.on('data', chunk => localAdminLogs.push(chunk.toString()));
    const localAdminHttpUrl = 'http://127.0.0.1:' + localAdminPort;
    await waitForHttp(localAdminHttpUrl + '/', localAdmin, 'Local Admin', localAdminLogs);

    tlsDirectory = mkdtempSync(path.join(tmpdir(), 'mvp03-chromium-tls-'));
    const keyPath = path.join(tlsDirectory, 'localhost-key.pem');
    const certPath = path.join(tlsDirectory, 'localhost-cert.pem');
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-keyout', keyPath, '-out', certPath,
      '-subj', '/CN=localhost', '-days', '1',
      '-addext', 'subjectAltName=DNS:localhost'
    ], { stdio: 'ignore' });
    reverseProxy = https.createServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, (request, response) => {
      const upstream = http.request({
        hostname: '127.0.0.1',
        port: localAdminPort,
        path: request.url,
        method: request.method,
        headers: {
          ...request.headers,
          host: 'localhost:' + httpsPort,
          'x-forwarded-proto': 'https',
          'x-forwarded-host': 'localhost:' + httpsPort
        }
      }, upstreamResponse => {
        response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
        upstreamResponse.pipe(response);
      });
      upstream.on('error', error => {
        response.statusCode = 502;
        response.end('Local Admin HTTPS test proxy failed: ' + error.message);
      });
      request.pipe(upstream);
    });
    await new Promise((resolve, reject) => {
      reverseProxy.once('error', reject);
      reverseProxy.listen(httpsPort, 'localhost', resolve);
    });
    const baseUrl = 'https://localhost:' + httpsPort;

    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    });

    const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });
    await adminContext.addCookies([
      {
        name: '__Host-key_os_session',
        value: adminSession.sessionToken,
        url: baseUrl,
        secure: true,
        httpOnly: true,
        sameSite: 'Lax'
      },
      {
        name: '__Host-key_os_csrf',
        value: adminSession.csrfToken,
        url: baseUrl,
        secure: true,
        httpOnly: false,
        sameSite: 'Strict'
      }
    ]);
    const adminPage = await adminContext.newPage();
    let employeeProvisionResponseStatus = null;
    let employeeProvisionResponseError = null;
    adminPage.on('response', async response => {
      try {
        if (new URL(response.url()).pathname === '/api/auth/employees' && response.request().method() === 'POST') {
          employeeProvisionResponseStatus = response.status();
          const responseBody = await response.json();
          employeeProvisionResponseError = typeof responseBody?.error === 'string' ? responseBody.error : null;
        }
      } catch {}
    });
    await adminPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await adminPage.locator('#employeeProvisionPanel').waitFor({ state: 'visible', timeout: 20000 });

    const username = 'chromium.agent.' + randomUUID().replaceAll('-', '').slice(0, 8);
    await adminPage.locator('#newEmployeeUsername').fill(username);
    await adminPage.locator('#newEmployeeDisplayName').fill('Chromium E2E Agent');
    const employeeEmail = username + '@example.test';
    await adminPage.locator('#newEmployeeEmail').fill(employeeEmail);
    await adminPage.locator('#employeeProvisionSubmit').click();
    await adminPage.waitForFunction(() => {
      const result = document.querySelector('#temporaryPasswordResult');
      const error = document.querySelector('#authError');
      return Boolean((result && !result.hidden) || error?.textContent?.trim());
    }, null, { timeout: 20000 });
    const provisioningUiError = (await adminPage.locator('#authError').textContent()).trim();
    assert.equal(provisioningUiError, '',
      'employee provisioning UI failed (HTTP ' + employeeProvisionResponseStatus +
      ', code=' + String(employeeProvisionResponseError || 'none') + '): ' + provisioningUiError);
    await adminPage.locator('#temporaryPasswordResult').waitFor({ state: 'visible', timeout: 1000 });
    const temporaryPassword = (await adminPage.locator('#temporaryPasswordValue').textContent()).trim();
    assert.match(temporaryPassword, /^[A-Za-z0-9_-]{43}$/);

    await adminPage.locator('#refreshEmployeeDirectory').click();
    const employeeDirectoryRow = adminPage.locator('#employeeDirectoryRows tr').filter({ hasText: username });
    await employeeDirectoryRow.waitFor({ state: 'visible', timeout: 20000 });
    const employeeDirectoryText = await employeeDirectoryRow.innerText();
    assert.match(employeeDirectoryText, /Chromium E2E Agent/);
    assert.match(employeeDirectoryText, /Активен/);
    assert.doesNotMatch(employeeDirectoryText, /@example\.test/,
      'directory projection must not disclose email addresses');
    assert.equal(await adminPage.locator('#employeeDirectoryHeading').innerText(), 'Сотрудники');

    managerContext = await browser.newContext({ ignoreHTTPSErrors: true });
    await managerContext.addCookies([
      {
        name: '__Host-key_os_session',
        value: managerSession.sessionToken,
        url: baseUrl,
        secure: true,
        httpOnly: true,
        sameSite: 'Lax'
      },
      {
        name: '__Host-key_os_csrf',
        value: managerSession.csrfToken,
        url: baseUrl,
        secure: true,
        httpOnly: false,
        sameSite: 'Strict'
      }
    ]);
    const managerPage = await managerContext.newPage();
    await managerPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await managerPage.locator('[data-crm-view="contactReviews"]').waitFor({ state: 'visible', timeout: 20000 });

    handoffAgentContext = await browser.newContext({ ignoreHTTPSErrors: true });
    await handoffAgentContext.addCookies([
      { name: '__Host-key_os_session', value: handoffAgentSession.sessionToken, url: baseUrl, secure: true, httpOnly: true, sameSite: 'Lax' },
      { name: '__Host-key_os_csrf', value: handoffAgentSession.csrfToken, url: baseUrl, secure: true, httpOnly: false, sameSite: 'Strict' }
    ]);
    const handoffAgentPage = await handoffAgentContext.newPage();
    await handoffAgentPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await handoffAgentPage.locator('.crm-header').waitFor({ state: 'visible', timeout: 20000 });

    const employeeContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const employeePage = await employeeContext.newPage();
    await employeePage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await employeePage.locator('#loginForm').waitFor({ state: 'visible', timeout: 15000 });
    await employeePage.locator('#authUsername').fill(username);
    await employeePage.locator('#authPassword').fill(temporaryPassword);
    await employeePage.locator('#loginSubmit').click();
    await employeePage.locator('#firstLoginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'temporary password login must not issue a session cookie'
    );

    const permanentPassword = randomBytes(32).toString('base64url');
    await employeePage.locator('#firstLoginPassword').fill(permanentPassword);
    await employeePage.locator('#firstLoginPasswordConfirm').fill(permanentPassword);
    await employeePage.locator('#firstLoginSubmit').click();
    await employeePage.locator('#loginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'changing the permanent password must not implicitly create a session'
    );

    await employeePage.locator('#authUsername').fill(username);
    await employeePage.locator('#authPassword').fill(permanentPassword);
    await employeePage.locator('#loginSubmit').click();
    await employeePage.locator('.crm-header').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await employeePage.locator('#employeeProvisionPanel').isVisible(), false,
      'agent must not see the admin provisioning panel');
    assert.equal(await employeePage.locator('#authScreen').isVisible(), false,
      'agent must land directly in the CRM workspace after login');
    assert.equal(
      (await employeeContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      true,
      'permanent password login must issue a session cookie'
    );
    const storedSecrets = await employeePage.evaluate(() => JSON.stringify({
      local: Object.keys(localStorage).map(key => [key, localStorage.getItem(key)]),
      session: Object.keys(sessionStorage).map(key => [key, sessionStorage.getItem(key)])
    }));
    assert.equal(storedSecrets.includes(temporaryPassword), false);
    assert.equal(storedSecrets.includes(permanentPassword), false);

    const employeeUser = await client.query(
      "SELECT id FROM key_users WHERE email=$1 AND role='agent' AND active=true",
      [employeeEmail]
    );
    assert.equal(employeeUser.rowCount, 1);
    const employeeId = employeeUser.rows[0].id;
    const initialAssignment = await assertManagerInitialAssignmentBrowser(
      client, managerPage, employeePage, handoffAgentPage, managerId, employeeId
    );
    const catalogRecords = await assertManagerCatalogCreateBrowser(client, managerPage, managerId);
    await assertBuyerMatchingBrowser(client, employeePage, employeeId, { ...initialAssignment, ...catalogRecords });
    const booking = await assertManagerCalendarShowingBrowser(client, managerPage, employeePage, handoffAgentPage, managerId, employeeId, handoffAgentId, initialAssignment, catalogRecords);
    await assertContactIdentityReviewBrowser(client, managerPage, managerId);
    await assertManagerTaskWorkloadBrowser(client, managerPage, employeePage, managerId, employeeId);
    const followup = await assertAgentInteractionFollowupBrowser(client, managerPage, employeePage, managerId, employeeId, initialAssignment);
    await assertLeadStatusLifecycleBrowser(client, managerPage, employeePage, employeeId, initialAssignment, followup);
    const reassignment = await assertManagerLeadReassignmentBrowser(client, managerPage, employeePage, handoffAgentPage, initialAssignment.leadId, managerId, employeeId, handoffAgentId);
    await assertBookingInboxAfterReassignment(client, managerPage, employeePage, handoffAgentPage, handoffAgentId, { ...initialAssignment, ...reassignment }, booking);
    // Keep additive ten-agent fixtures after single-agent workflow assertions so they cannot perturb those checks.
    await assertTenAgentPilotBrowser(client, browser, baseUrl, managerPage, sessionStore, managerId, [
      { id: employeeId, displayName: 'Chromium E2E Agent', page: employeePage },
      { id: handoffAgentId, displayName: 'Chromium Handoff Agent', page: handoffAgentPage }
    ]);

    const managerSessionBeforeLogout = await client.query(
      'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
      [managerId]
    );
    assert.equal(managerSessionBeforeLogout.rows[0].count, 1);
    await managerPage.reload({ waitUntil: 'domcontentloaded' });
    await managerPage.locator('.crm-header').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await managerPage.locator('#loginForm').isVisible(), false,
      'reload must not restore the unauthenticated login form');
    assert.equal(await managerPage.locator('#authScreen').isVisible(), false,
      'manager session restoration must bypass the full-screen authentication confirmation');
    assert.equal(await managerPage.locator('.app-shell').isVisible(), true,
      'reload must restore the protected workspace from the server session');
    const restoredCsrf = await managerPage.evaluate(() => window.KEYOS_AUTH?.getCsrfToken() || null);
    assert.match(restoredCsrf || '', /^[A-Za-z0-9_-]{43}$/,
      'reload must rehydrate the in-memory CSRF token from the readable synchronizer cookie');
    const csrfCookie = (await managerContext.cookies(baseUrl)).find(cookie => cookie.name === '__Host-key_os_csrf');
    assert.equal(restoredCsrf, csrfCookie?.value);
    await managerPage.locator('.crm-header [data-auth-logout]:visible').click();
    await managerPage.locator('#loginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await managerPage.locator('.app-shell').isVisible(), false,
      'logout must hide the protected workspace');
    const managerCookiesAfterLogout = await managerContext.cookies(baseUrl);
    assert.equal(managerCookiesAfterLogout.some(cookie => cookie.name === '__Host-key_os_session'), false);
    assert.equal(managerCookiesAfterLogout.some(cookie => cookie.name === '__Host-key_os_csrf'), false);
    const protectedAfterLogout = await managerPage.evaluate(async () =>
      (await fetch('/api/crm/me', { credentials: 'same-origin', cache: 'no-store' })).status
    );
    assert.equal(protectedAfterLogout, 401, 'logout must revoke the server session, not only hide the UI');
    const managerSessionAfterLogout = await client.query(
      `SELECT count(*) FILTER (WHERE revoked_at IS NULL)::int AS active,
              count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked
       FROM key_sessions WHERE user_id=$1`,
      [managerId]
    );
    assert.deepEqual(managerSessionAfterLogout.rows[0], { active: 0, revoked: 1 });
    const managerLogoutAudit = await client.query(
      `SELECT COUNT(*)::int AS count FROM key_audit_events
       WHERE actor_id=$1 AND entity_type='auth_session' AND event_type='auth.session.revoked'`,
      [managerId]
    );
    assert.equal(managerLogoutAudit.rows[0].count, 1);
    console.log('PASS: Chromium manager session restore after reload → CSRF rehydration → logout revocation, cookie clearing and protected-route denial');

    const activeBeforeReissue = await client.query(
      'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
      [employeeId]
    );
    assert.equal(activeBeforeReissue.rows[0].count, 1);

    const oldTemporaryPassword = temporaryPassword;
    await adminPage.locator('#reissueEmployeeUsername').fill(username);
    await adminPage.locator('#temporaryPasswordReissueSubmit').click();
    await adminPage.waitForFunction(oldValue => {
      const output = document.querySelector('#temporaryPasswordValue');
      const value = output?.textContent?.trim();
      return Boolean(value && value !== oldValue);
    }, oldTemporaryPassword, { timeout: 20000 });
    const reissuedTemporaryPassword = (await adminPage.locator('#temporaryPasswordValue').textContent()).trim();
    assert.match(reissuedTemporaryPassword, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(reissuedTemporaryPassword, oldTemporaryPassword);

    const activeAfterReissue = await client.query(
      'SELECT count(*)::int AS count FROM key_sessions WHERE user_id=$1 AND revoked_at IS NULL',
      [employeeId]
    );
    assert.equal(activeAfterReissue.rows[0].count, 0, 'admin reissue must revoke the employee session');

    const oldPasswordContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const oldPasswordPage = await oldPasswordContext.newPage();
    await oldPasswordPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await oldPasswordPage.locator('#authUsername').fill(username);
    await oldPasswordPage.locator('#authPassword').fill(permanentPassword);
    await oldPasswordPage.locator('#loginSubmit').click();
    await oldPasswordPage.waitForFunction(() =>
      (document.querySelector('#authError')?.textContent || '').trim().length > 0,
    null, { timeout: 15000 });

    const reissuedContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const reissuedPage = await reissuedContext.newPage();
    await reissuedPage.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await reissuedPage.locator('#authUsername').fill(username);
    await reissuedPage.locator('#authPassword').fill(reissuedTemporaryPassword);
    await reissuedPage.locator('#loginSubmit').click();
    await reissuedPage.locator('#firstLoginForm').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await reissuedContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      false,
      'reissued temporary password must again require first-login password change'
    );

    const postReissuePassword = randomBytes(32).toString('base64url');
    await reissuedPage.locator('#firstLoginPassword').fill(postReissuePassword);
    await reissuedPage.locator('#firstLoginPasswordConfirm').fill(postReissuePassword);
    await reissuedPage.locator('#firstLoginSubmit').click();
    await reissuedPage.locator('#loginForm').waitFor({ state: 'visible', timeout: 20000 });
    await reissuedPage.locator('#authUsername').fill(username);
    await reissuedPage.locator('#authPassword').fill(postReissuePassword);
    await reissuedPage.locator('#loginSubmit').click();
    await reissuedPage.locator('.crm-header').waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(
      (await reissuedContext.cookies(baseUrl)).some(cookie => cookie.name === '__Host-key_os_session'),
      true,
      'employee must hold an active session immediately before admin offboarding'
    );

    adminPage.once('dialog', dialog => dialog.accept());
    const deactivationResponsePromise = adminPage.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/auth/employees/' + employeeId + '/deactivate' &&
      response.request().method() === 'POST'
    );
    await employeeDirectoryRow.locator('.employee-directory-deactivate').click();
    const deactivationResponse = await deactivationResponsePromise;
    const deactivation = { status: deactivationResponse.status(), body: await deactivationResponse.json() };
    assert.equal(deactivation.status, 200, 'admin offboarding must complete from the employee directory UI');
    assert.equal(deactivation.body.deactivated, true);
    assert.equal(deactivation.body.revokedSessions, 1);
    assert.ok(Number.isSafeInteger(deactivation.body.revokedTokens) && deactivation.body.revokedTokens >= 0);
    assert.ok(Number.isSafeInteger(deactivation.body.revokedFirstLoginChallenges) &&
      deactivation.body.revokedFirstLoginChallenges >= 0);
    await employeeDirectoryRow.locator('.employee-directory-status.inactive').waitFor({ state: 'visible', timeout: 20000 });
    assert.match(await employeeDirectoryRow.innerText(), /Неактивен/);
    const offboardedUser = await client.query('SELECT active FROM key_users WHERE id=$1', [employeeId]);
    assert.equal(offboardedUser.rows[0].active, false);
    const offboardedSessions = await client.query(
      `SELECT count(*) FILTER (WHERE revoked_at IS NULL)::int AS active,
              count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS revoked
       FROM key_sessions WHERE user_id=$1`,
      [employeeId]
    );
    assert.deepEqual(offboardedSessions.rows[0], { active: 0, revoked: 2 });
    const offboardedTokens = await client.query(
      `SELECT count(*) FILTER (WHERE consumed_at IS NULL AND revoked_at IS NULL)::int AS active
       FROM key_user_activation_tokens WHERE user_id=$1`,
      [employeeId]
    );
    assert.equal(offboardedTokens.rows[0].active, 0);
    const offboardingAudit = await client.query(
      `SELECT count(*)::int AS count FROM key_audit_events
       WHERE actor_id=$1 AND entity_id=$2 AND event_type='auth.employee.deactivated'`,
      [adminId, employeeId]
    );
    assert.equal(offboardingAudit.rows[0].count, 1);
    const protectedAfterOffboarding = await reissuedPage.evaluate(async () =>
      (await fetch('/api/crm/me', { credentials: 'same-origin', cache: 'no-store' })).status
    );
    assert.equal(protectedAfterOffboarding, 401,
      'employee session must be rejected immediately after administrator offboarding');
    console.log('PASS: admin employee deactivation through Local Admin BFF → Event Core → PostgreSQL; session/token revocation, audit and immediate protected-route denial');

    const audit = await client.query(
      'SELECT to_jsonb(e)::text AS payload FROM key_audit_events AS e WHERE entity_id=$1 OR actor_id=$1',
      [employeeId]
    );
    for (const row of audit.rows) {
      assert.equal(row.payload.includes(temporaryPassword), false, 'audit must not contain original temporary password');
      assert.equal(row.payload.includes(reissuedTemporaryPassword), false, 'audit must not contain reissued temporary password');
      assert.equal(row.payload.includes(permanentPassword), false, 'audit must not contain permanent password');
    }

    console.log('PASS: Chromium first-login UI, admin-only provisioning, temporary-password one-time display, no pre-change session, permanent-password login, reissue revocation and no-secret browser storage/audit');
    await adminContext.close();
    await managerContext?.close();
    await handoffAgentContext?.close();
    await employeeContext.close();
    await oldPasswordContext.close();
    await reissuedContext.close();
  } finally {
    await browser?.close().catch(() => {});
    if (reverseProxy?.listening) await new Promise(resolve => reverseProxy.close(resolve));
    if (tlsDirectory) rmSync(tlsDirectory, { recursive: true, force: true });
    await stopChild(localAdmin);
    await stopChild(eventCore);
    if (eventCoreLogs.length || localAdminLogs.length) {
      console.log('Chromium acceptance server logs:\n' + eventCoreLogs.join('') + localAdminLogs.join(''));
    }
  }
}