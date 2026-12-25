import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const repository = await readFile(new URL('../src/crm-calendar-event-repository.mjs', import.meta.url), 'utf8');
const showingMigration = await readFile(new URL('../sql/deferred/ap01/030_crm_showing_integrity.sql', import.meta.url), 'utf8');

test('calendar creation locks the lead and accepts only confirmed purchase requests', () => {
  const create = repository.slice(repository.indexOf('async create(principal,input)'), repository.indexOf('async update(principal,eventId,input)'));
  assert.match(create, /SELECT lead_id,contact_id,responsible_user_id,request_type FROM key_leads WHERE lead_id=\$1::uuid FOR UPDATE/);
  assert.match(create, /lead\.rows\[0\]\.request_type!=='purchase'/);
  assert.match(create, /principal\.role==='agent'&&lead\.rows\[0\]\.responsible_user_id!==principal\.userId/);
  assert.doesNotMatch(create, /old\.lead_responsible_user_id/);
});


test('calendar-linked interactions require both lead and contact identity columns', () => {
  assert.match(showingMigration, /calendar_event_id IS NULL OR \(lead_id IS NOT NULL AND contact_id IS NOT NULL\)/);
});


test('manager assignee filter includes lead assignment, showing responsibility, creator and attendees', () => {
  assert.match(repository, /l\.responsible_user_id=\$4::uuid OR e\.responsible_agent_id=\$4::uuid OR e\.created_by=\$4::uuid/);
  assert.match(repository, /key_calendar_event_attendees x WHERE x\.event_id=e\.id AND x\.user_id=\$4::uuid/);
});


test('calendar range includes events that start before the range but overlap it', () => {
  assert.match(repository, /WHERE e\.ends_at > \$1::timestamptz AND e\.starts_at < \$2::timestamptz/);
});
