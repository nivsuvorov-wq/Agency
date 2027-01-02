import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('per-property feedback is wired through migration, runtime, HTTP and Local Admin',async()=>{
 const [migration,outboxMigration,repository,http,runtime,ui,workflow,calendarEvents,postgres,bff]=await Promise.all([
  read('sql/deferred/pr154/063_calendar_event_property_feedback.sql'),
  read('sql/deferred/pr154/064_workflow_outbox_property_feedback_events.sql'),
  read('src/crm-showing-feedback-repository.mjs'),
  read('src/crm-http.mjs'),
  read('src/first-slice-crm-runtime.mjs'),
  read('../../local-admin/public/app.js'),
  read('src/crm-workflow-definition-contract.mjs'),
  read('src/crm-calendar-event-repository.mjs'),
  read('tests/postgres-acceptance.mjs'),
  read('../../local-admin/src/event-core-auth-proxy.mjs')
 ]);
 assert.match(migration,/FOREIGN KEY \(event_id, property_id\)[\s\S]*REFERENCES key_calendar_event_properties\(event_id, property_id\)/);
 assert.match(migration,/BEFORE UPDATE OR DELETE[\s\S]*append_only/);
 assert.match(migration,/property_feedback_requires_held_showing/);
 assert.match(migration,/prevent_invalidating_property_feedback/);
 assert.match(migration,/AS \$function\$/);
 assert.match(migration,/NEW\.ends_at > clock_timestamp\(\)/);
 assert.match(outboxMigration,/calendar_event\.property_feedback_recorded/);
 assert.match(outboxMigration,/calendar_event\.property_feedback_corrected/);
 assert.match(repository,/FOR UPDATE/);
 assert.match(repository,/FOR SHARE/);
 assert.match(repository,/showing_window_not_ended/);
 assert.match(repository,/property_feedback_correction_reason_required/);
 assert.match(repository,/appendAuditOccurrence/);
 assert.ok(http.includes('propertyFeedbackMatch') && http.includes('propertyFeedbackListMatch'));
 assert.match(http,/verifyMutationRequest/);
 assert.match(http,/authorizeAction\(principal, 'interaction\.record_and_followup'/);
 assert.match(runtime,/createCrmShowingFeedbackRepository/);
 assert.match(ui,/data-property-feedback/);
 assert.match(ui,/propertyReaction/);
 assert.match(ui,/Выберите реакцию/);
 assert.match(ui,/correctionReason/);
 assert.match(workflow,/calendar_event\.property_feedback_recorded/);
 assert.match(workflow,/calendar_event\.property_feedback_corrected/);
 assert.match(calendarEvents,/has_property_feedback/);
 assert.match(postgres,/assertCrmShowingFeedback/);
 assert.match(postgres,/064_workflow_outbox_property_feedback_events/);
 assert.match(postgres,/createSchema\(showingFeedbackSchema\)[\s\S]*003_crm_interactions_tasks\.sql[\s\S]*004_responsible_user_fk\.sql/);
 assert.ok(bff.includes('property-feedback') && bff.includes('/properties/(') && bff.includes('/feedback$'));
 // Keep the route slash escaped exactly once in this regex literal.
 assert.match(bff,/properties\/\(' \+ CRM_UUID \+ '\)\/feedback/);
});

test('per-property feedback GET exposes immutable version history to the responsible agent UI',async()=>{
 const [repository,ui]=await Promise.all([
  read('src/crm-showing-feedback-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(repository,/COALESCE\(history\.versions,'\[\]'::jsonb\) AS feedback_history/);
 assert.match(repository,/jsonb_agg\(jsonb_build_object\([\s\S]*'version',f\.version[\s\S]*'reaction',f\.reaction[\s\S]*'createdAt',f\.created_at/);
 assert.match(repository,/ORDER BY f\.version DESC\) AS versions/);
 assert.match(ui,/feedback_history/);
 assert.match(ui,/История реакций/);
 assert.match(ui,/Версия /);
 assert.match(ui,/entry\.notes/);
 assert.match(repository,/correctionReason',f\.correction_reason/);
 assert.match(ui,/Причина исправления/);
});

test('property feedback does not fan out event-level outcome into every property',async()=>{
 const [repository,ui]=await Promise.all([
  read('src/crm-showing-feedback-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(repository,/WHERE f\.event_id=ep\.event_id AND f\.property_id=ep\.property_id/);
 assert.match(ui,/\/properties\/'.*\/feedback/);
 assert.doesNotMatch(repository,/INSERT INTO key_interactions/);
 assert.doesNotMatch(repository,/INSERT INTO key_tasks/);
});


test('latest per-property showing reaction is exposed in buyer shortlist without changing lifecycle state',async()=>{
 const [buyerRepository,ui]=await Promise.all([
  read('src/buyer-matching-repository.mjs'),
  read('../../local-admin/public/app.js')
 ]);
 assert.match(buyerRepository,/latest_feedback\.reaction AS latest_buyer_reaction/);
 assert.match(buyerRepository,/JOIN key_calendar_events e ON e\.id=f\.event_id/);
 assert.match(buyerRepository,/WHERE e\.lead_id=\$2::uuid[\s\S]*f\.property_id=si\.property_id/);
 assert.match(buyerRepository,/ORDER BY f\.created_at DESC,f\.version DESC,f\.id DESC/);
 assert.match(ui,/Последняя реакция после показа/);
 assert.match(ui,/Следующий шаг: уточнить условия/);
 assert.match(ui,/согласовать дату повторного показа/);
 assert.match(ui,/Реакция по этому объекту после показа пока не зафиксирована/);
 assert.doesNotMatch(ui,/latest_buyer_reaction[\s\S]{0,500}data-shortlist-update[^]*status.*=.*interested/);
});

test('buyer shortlist exposes a scoped cross-showing reaction history without free-text notes',async()=>{
 const [buyerRepository,ui,postgres]=await Promise.all([
  read('src/buyer-matching-repository.mjs'),
  read('../../local-admin/public/app.js'),
  read('tests/crm-showing-feedback-postgres-assertions.mjs')
 ]);
 assert.match(buyerRepository,/COALESCE\(feedback_history\.entries,'\[\]'::jsonb\) AS buyer_feedback_history/);
 assert.match(buyerRepository,/JOIN key_calendar_events e ON e\.id=f\.event_id[\s\S]*e\.lead_id=\$2::uuid[\s\S]*e\.event_purpose='showing'[\s\S]*e\.status='completed'[\s\S]*e\.attendance_result='held'[\s\S]*f\.property_id=si\.property_id/);
 assert.match(buyerRepository,/'eventStartsAt',e\.starts_at[\s\S]*'version',f\.version[\s\S]*'reaction',f\.reaction/);
 assert.match(buyerRepository,/ORDER BY e\.starts_at ASC,f\.created_at ASC,f\.version ASC,f\.id ASC/);
 const historyStart=buyerRepository.indexOf('SELECT jsonb_agg(jsonb_build_object(');
 const historyEnd=buyerRepository.indexOf(') feedback_history ON TRUE',historyStart);
 assert.ok(historyStart>=0&&historyEnd>historyStart,'buyer history projection must exist');
 const historyProjection=buyerRepository.slice(historyStart,historyEnd);
 assert.doesNotMatch(historyProjection,/'notes'|'correctionReason'|'actorId'/);
 assert.match(buyerRepository,/async get\(principal,leadId\)[\s\S]*lockLead\(client,principal,leadId\)/);
 assert.match(ui,/История показов и реакций/);
 assert.match(ui,/entry\.eventStartsAt/);
 assert.match(ui,/entry\.eventTitle/);
 assert.match(ui,/reactionLabel\[entry\.reaction\]/);
 assert.match(postgres,/createBuyerMatchingRepository/);
 assert.match(postgres,/buyerPropertyA\.buyer_feedback_history\.length,3/);
 assert.match(postgres,/exclude feedback from another lead/);
 assert.match(postgres,/must omit free-text notes, correction rationale and actor identifiers/);
});


test('buyer feedback history migration adds a property-leading lookup index',async()=>{
 const migration=await read('sql/deferred/pr154/065_buyer_feedback_history_lookup_index.sql');
 assert.match(migration,/CREATE INDEX IF NOT EXISTS key_calendar_event_property_feedback_buyer_history_idx/);
 assert.match(migration,/ON key_calendar_event_property_feedback\s*\(property_id\s*,\s*event_id\s*,\s*created_at DESC\s*,\s*version DESC\s*,\s*id DESC\s*\)/);
});
