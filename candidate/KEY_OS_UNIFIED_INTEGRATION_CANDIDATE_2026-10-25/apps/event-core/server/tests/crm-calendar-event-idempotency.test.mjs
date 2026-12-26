import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const migration = await readFile(new URL('sql/deferred/pr154/074_calendar_event_command_idempotency.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');
const http = await readFile(new URL('src/crm-http.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('calendar command ledger is actor-scoped and stores the original result', () => {
  assert.match(migration, /PRIMARY KEY\s*\(actor_id, request_id\)/);
  assert.match(migration, /command_type IN \('create', 'update', 'attendance', 'response'\)/);
  assert.match(migration, /REFERENCES key_users\(id\)/);
  assert.match(migration, /REFERENCES key_calendar_events\(id\)/);
  assert.match(migration, /payload_hash text NOT NULL CHECK \(payload_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  assert.match(migration, /result jsonb NOT NULL CHECK \(jsonb_typeof\(result\) = 'object'\)/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_calendar_event_command_idempotency/);
});

test('calendar create serializes same-key retries and commits event, reminders and replay result together', () => {
  assert.match(repository, /pg_advisory_xact_lock\(hashtextextended\(\$1, 0\)\)/);
  assert.match(repository, /calendar-event-command:/);
  assert.match(repository, /FROM key_calendar_event_command_idempotency WHERE actor_id=\$1::uuid AND request_id=\$2 FOR UPDATE/);
  assert.match(repository, /row\.command_type!==commandType\|\|row\.payload_hash!==payloadHash/);
  const create = repository.slice(repository.indexOf('async create(principal,input)'), repository.indexOf('async update(principal,eventId,input)'));
  assert.ok(create.indexOf("findPriorCommand(client,principal,requestId,'create',payloadHash)") < create.indexOf('INSERT INTO key_calendar_events'));
  assert.ok(create.indexOf('enqueueMeetingReminders(client,created.rows[0],ids)') < create.indexOf("storeCommandResult(client,principal,requestId,'create'"));
  assert.ok(create.indexOf("storeCommandResult(client,principal,requestId,'create'") < create.lastIndexOf("client.query('COMMIT')"));
  assert.match(create, /return \{\.\.\.prior,duplicate:true\}/);
});

test('calendar update replays before optimistic-version rejection and rejects changed payload reuse', () => {
  const update = repository.slice(repository.indexOf('async update(principal,eventId,input)'), repository.indexOf('async recordAttendance(principal,eventId,input)'));
  assert.ok(update.indexOf("findPriorCommand(client,principal,requestId,'update',payloadHash,eventId)") < update.indexOf("old.version!==input.expectedVersion"));
  assert.match(update, /storeCommandResult\(client,principal,requestId,'update',eventId,payloadHash,result\)/);
  assert.match(update, /return \{\.\.\.prior,duplicate:true\}/);
});

test('calendar attendance and attendee response replay original results before state/version checks', () => {
  const attendance = repository.slice(repository.indexOf('async recordAttendance(principal,eventId,input)'), repository.indexOf('async respond(principal,eventId,input)'));
  const response = repository.slice(repository.indexOf('async respond(principal,eventId,input)'), repository.indexOf('\n\n });', repository.indexOf('async respond(principal,eventId,input)')));
  assert.ok(attendance.indexOf("findPriorCommand(client,principal,requestId,'attendance',payloadHash,eventId)") < attendance.indexOf("old.version!==input.expectedVersion"));
  assert.match(attendance, /storeCommandResult\(client,principal,requestId,'attendance',eventId,payloadHash/);
  assert.ok(response.indexOf("findPriorCommand(client,principal,requestId,'response',payloadHash,eventId)") < response.indexOf("event.rows[0].status!=='scheduled'"));
  assert.match(response, /storeCommandResult\(client,principal,requestId,'response',eventId,payloadHash,result\)/);
});

test('HTTP returns 200 for a replayed calendar create instead of a second 201 creation', () => {
  assert.match(http, /calendarEventRepository\.create\(principal,body\);return json\(item\?\.duplicate\?200:201,\{item\}\)/);
});

test('calendar UI retains the same key for an identical retry and clears it only after success', () => {
  assert.match(ui, /const crmCommandRetryKeys = new WeakMap\(\)/);
  assert.match(ui, /async function crmCommandRequestId\(element, payload, scope\)/);
  assert.match(ui, /if \(previous\?\.fingerprint === fingerprint\) return previous\.requestId/);
  assert.match(ui, /window\.crypto\?\.subtle/);
  assert.match(ui, /window\.sessionStorage\.getItem\(storageKey\)/);
  assert.match(ui, /await crmCommandRequestId\(calendarForm,command,'calendar-create'\)/);
  assert.match(ui, /await crmCommandRequestId\(form,command,'calendar-update:'\+item\.id\)/);
  assert.match(ui, /await crmCommandRequestId\(completeShowingButton,command,'calendar-update:'\+eventId\)/);
  assert.match(ui, /await crmCommandRequestId\(editCalendarEvent,command,'calendar-update:'\+item\.id\)/);
  assert.match(ui, /crmClearCommandRequestId\(calendarForm\)/);
  assert.match(ui, /crmClearCommandRequestId\(form\)/);
});
