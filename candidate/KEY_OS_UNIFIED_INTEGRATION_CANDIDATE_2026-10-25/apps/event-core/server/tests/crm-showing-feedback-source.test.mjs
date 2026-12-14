import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('active per-property feedback contract matches migration 035 and repository implementation',async()=>{
 const [manifest,migration,repository,repoTests,postgresAssertions]=await Promise.all([
  read('sql/migrations.manifest.json'),
  read('sql/035_calendar_event_property_feedback.sql'),
  read('src/crm-showing-feedback-repository.mjs'),
  read('tests/crm-showing-feedback-repository.test.mjs'),
  read('tests/crm-showing-feedback-postgres-assertions.mjs')
 ]);
 const names=JSON.parse(manifest).migrations;
 assert.ok(names.includes('035_calendar_event_property_feedback.sql'));
 assert.ok(!names.some(name=>/^06[3-5]_/.test(name)));
 assert.match(migration,/CREATE TABLE IF NOT EXISTS key_calendar_event_property_feedback/);
 assert.match(migration,/FOREIGN KEY \(event_id, property_id\)[\s\S]*REFERENCES key_calendar_event_properties\(event_id, property_id\)/);
 assert.match(migration,/BEFORE UPDATE OR DELETE[\s\S]*append_only/);
 assert.match(migration,/BEFORE TRUNCATE[\s\S]*append_only/);
 assert.match(migration,/property_feedback_requires_held_showing/);
 assert.match(repository,/createCrmShowingFeedbackRepository/);
 assert.match(repository,/showing_window_not_ended/);
 assert.match(repository,/property_feedback_correction_reason_required/);
 assert.match(repository,/idempotency_key_reused_with_different_payload/);
 assert.match(repository,/INSERT INTO key_audit_events/);
 assert.doesNotMatch(repository,/key_workflow_trigger_outbox|createWorkflowTriggerOutboxRepository/);
 assert.match(repoTests,/same idempotency key and payload is a replay/);
 assert.match(repoTests,/correction appends a new version/);
 assert.match(postgresAssertions,/property_feedback_history_is_append_only|key_calendar_event_property_feedback/);
});

test('per-property feedback is wired through Event Core HTTP, runtime and Local Admin BFF',async()=>{
 const [http,runtime,bff,ui]=await Promise.all([
  read('src/crm-http.mjs'),
  read('src/first-slice-crm-runtime.mjs'),
  read('../../local-admin/src/event-core-auth-proxy.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(http,/propertyFeedbackMatch/);
 assert.match(http,/propertyFeedbackListMatch/);
 assert.match(http,/verifyMutationRequest/);
 assert.match(http,/showingFeedbackRepository\.record/);
 assert.match(runtime,/createCrmShowingFeedbackRepository\(pool\)/);
 assert.match(runtime,/showingFeedbackRepository,/);
 assert.ok(bff.includes("calendar/events/(' + CRM_UUID + ')/' + 'property-feedback
 assert.ok(bff.includes("calendar-events/(' + CRM_UUID + ')/properties/(' + CRM_UUID + ')/' + 'feedback
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/loadShowingFeedback/);
 assert.match(ui,/История \(/);
 assert.match(ui,/Причина исправления/);
});

test('event-level summary and per-property feedback remain separate workflows',async()=>{
 const [crmRepository,calendarRepository,ui]=await Promise.all([
  read('src/crm-repository.mjs'),
  read('src/crm-calendar-event-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(crmRepository,/calendarEventId/);
 assert.match(crmRepository,/held_showing_feedback_not_allowed/);
 assert.match(crmRepository,/INSERT INTO key_interactions/);
 assert.match(crmRepository,/INSERT INTO key_tasks/);
 assert.match(calendarRepository,/lead_responsible_user_id/);
 assert.match(ui,/data-showing-feedback-form/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/Сохранить впечатление и задачу/);
 assert.match(ui,/Зафиксировать реакцию по объектам/);
 assert.doesNotMatch(ui,/data-showing-feedback-form[^]*data-property-feedback-form[^]*status.*=.*interested/);
});
"));
 assert.match(bff,/calendar-events\/\(' \+ CRM_UUID \+ '\)\/properties/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/loadShowingFeedback/);
 assert.match(ui,/История \(/);
 assert.match(ui,/Причина исправления/);
});

test('event-level summary and per-property feedback remain separate workflows',async()=>{
 const [crmRepository,calendarRepository,ui]=await Promise.all([
  read('src/crm-repository.mjs'),
  read('src/crm-calendar-event-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(crmRepository,/calendarEventId/);
 assert.match(crmRepository,/held_showing_feedback_not_allowed/);
 assert.match(crmRepository,/INSERT INTO key_interactions/);
 assert.match(crmRepository,/INSERT INTO key_tasks/);
 assert.match(calendarRepository,/lead_responsible_user_id/);
 assert.match(ui,/data-showing-feedback-form/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/Сохранить впечатление и задачу/);
 assert.match(ui,/Зафиксировать реакцию по объектам/);
 assert.doesNotMatch(ui,/data-showing-feedback-form[^]*data-property-feedback-form[^]*status.*=.*interested/);
});
"));
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/loadShowingFeedback/);
 assert.match(ui,/История \(/);
 assert.match(ui,/Причина исправления/);
});

test('event-level summary and per-property feedback remain separate workflows',async()=>{
 const [crmRepository,calendarRepository,ui]=await Promise.all([
  read('src/crm-repository.mjs'),
  read('src/crm-calendar-event-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(crmRepository,/calendarEventId/);
 assert.match(crmRepository,/held_showing_feedback_not_allowed/);
 assert.match(crmRepository,/INSERT INTO key_interactions/);
 assert.match(crmRepository,/INSERT INTO key_tasks/);
 assert.match(calendarRepository,/lead_responsible_user_id/);
 assert.match(ui,/data-showing-feedback-form/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/Сохранить впечатление и задачу/);
 assert.match(ui,/Зафиксировать реакцию по объектам/);
 assert.doesNotMatch(ui,/data-showing-feedback-form[^]*data-property-feedback-form[^]*status.*=.*interested/);
});
"));
 assert.match(bff,/calendar-events\/\(' \+ CRM_UUID \+ '\)\/properties/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/loadShowingFeedback/);
 assert.match(ui,/История \(/);
 assert.match(ui,/Причина исправления/);
});

test('event-level summary and per-property feedback remain separate workflows',async()=>{
 const [crmRepository,calendarRepository,ui]=await Promise.all([
  read('src/crm-repository.mjs'),
  read('src/crm-calendar-event-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(crmRepository,/calendarEventId/);
 assert.match(crmRepository,/held_showing_feedback_not_allowed/);
 assert.match(crmRepository,/INSERT INTO key_interactions/);
 assert.match(crmRepository,/INSERT INTO key_tasks/);
 assert.match(calendarRepository,/lead_responsible_user_id/);
 assert.match(ui,/data-showing-feedback-form/);
 assert.match(ui,/data-property-feedback-form/);
 assert.match(ui,/Сохранить впечатление и задачу/);
 assert.match(ui,/Зафиксировать реакцию по объектам/);
 assert.doesNotMatch(ui,/data-showing-feedback-form[^]*data-property-feedback-form[^]*status.*=.*interested/);
});
