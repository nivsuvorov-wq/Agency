import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const migration = await readFile(new URL('sql/039_calendar_event_command_idempotency.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');
const runtimeRole = await readFile(new URL('scripts/run-runtime-role-postgres16-acceptance.mjs', root), 'utf8');

test('calendar command ledger is actor-scoped, immutable and stores the original result', () => {
  assert.match(migration, /PRIMARY KEY\s*\(actor_id, request_id\)/);
  assert.match(migration, /command_type IN \('create', 'update', 'attendance', 'response'\)/);
  assert.match(migration, /REFERENCES key_users\(id\)/);
  assert.match(migration, /REFERENCES key_calendar_events\(id\)/);
  assert.match(migration, /payload_hash text NOT NULL CHECK \(payload_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  assert.match(migration, /result jsonb NOT NULL CHECK \(jsonb_typeof\(result\) = 'object'\)/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON key_calendar_event_command_idempotency/);
  assert.match(migration, /BEFORE TRUNCATE ON key_calendar_event_command_idempotency/);
  assert.match(runtimeRole, /key_calendar_event_command_idempotency: \['actor_id','request_id','command_type','event_id','payload_hash','result'\]/);
  assert.doesNotMatch(runtimeRole, /GRANT UPDATE ON TABLE public\.key_calendar_event_command_idempotency/);
  assert.match(runtimeRole, /key_calendar_event_command_idempotency: \['result'\]/);
});

test('same actor/request key is serialized and changed payload reuse conflicts', () => {
  assert.match(repository, /pg_advisory_xact_lock\(hashtextextended\(\$1, 0\)\)/);
  assert.match(repository, /calendar-event-command:/);
  assert.match(repository, /FROM key_calendar_event_command_idempotency WHERE actor_id=\$1::uuid AND request_id=\$2 FOR UPDATE/);
  assert.match(repository, /row\.command_type!==commandType\|\|row\.payload_hash!==payloadHash/);
  assert.match(repository, /calendar_event_idempotency_conflict/);
});

test('create stores event, audit and replay result in one transaction', () => {
  const create = repository.slice(repository.indexOf('async create(principal,input)'), repository.indexOf('async update(principal,eventId,input)'));
  assert.ok(create.indexOf("findPriorCommand(client,principal,requestId,'create',payloadHash)") < create.indexOf('INSERT INTO key_calendar_events'));
  assert.ok(create.indexOf('enqueueMeetingReminders(client,created.rows[0],ids)') < create.indexOf("storeCommandResult(client,principal,requestId,'create'"));
  assert.ok(create.indexOf("storeCommandResult(client,principal,requestId,'create'") < create.lastIndexOf("client.query('COMMIT')"));
  assert.match(create, /return \{\.\.\.prior,duplicate:true\}/);
});

test('update replays before optimistic-version rejection and stores the original result', () => {
  const update = repository.slice(repository.indexOf('async update(principal,eventId,input)'), repository.indexOf('async recordAttendance(principal,eventId,input)'));
  assert.ok(update.indexOf("findPriorCommand(client,principal,requestId,'update',payloadHash,eventId)") < update.indexOf("old.version!==input.expectedVersion"));
  assert.match(update, /storeCommandResult\(client,principal,requestId,'update',eventId,payloadHash,result\)/);
  assert.match(update, /return \{\.\.\.prior,duplicate:true\}/);
});

test('attendance replay returns the original version before state/version validation', () => {
  const attendance = repository.slice(repository.indexOf('async recordAttendance(principal,eventId,input)'), repository.indexOf('async respond(principal,eventId,input)'));
  assert.ok(attendance.indexOf("findPriorCommand(client,principal,requestId,'attendance',payloadHash,eventId)") < attendance.indexOf("old.event_purpose!=='showing'"));
  assert.match(attendance, /storeCommandResult\(client,principal,requestId,'attendance',eventId,payloadHash/);
});

test('attendee response replay is checked before current attendee membership', () => {
  const response = repository.slice(repository.indexOf('async respond(principal,eventId,input)'), repository.indexOf('\n\n });', repository.indexOf('async respond(principal,eventId,input)')));
  assert.ok(response.indexOf("findPriorCommand(client,principal,requestId,'response',payloadHash,eventId)") < response.indexOf('SELECT response FROM key_calendar_event_attendees'));
  assert.match(response, /storeCommandResult\(client,principal,requestId,'response',eventId,payloadHash,result\)/);
});

test('all state-changing calendar commands require a bounded request ID', () => {
  assert.ok(repository.includes("function validRequestId(value,code='invalid_request_id')"));
  assert.ok(repository.includes('value.trim().length>200'));
  for (const command of ['create','update','recordAttendance','respond']) {
    const start = repository.indexOf(`async ${command}(`);
    assert.notEqual(start, -1, `missing repository command: ${command}`);
    const body = repository.slice(start, start + 1800);
    assert.ok(body.includes('validRequestId(input.requestId'), `${command} must validate a bounded request ID`);
  }
});