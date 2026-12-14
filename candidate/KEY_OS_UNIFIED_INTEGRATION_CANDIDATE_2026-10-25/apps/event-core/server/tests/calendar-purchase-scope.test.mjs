import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const repository = await readFile(new URL('../src/crm-calendar-event-repository.mjs', import.meta.url), 'utf8');
const showingMigration = await readFile(new URL('../sql/030_crm_showing_integrity.sql', import.meta.url), 'utf8');

test('calendar creation locks the lead and accepts only confirmed purchase requests', () => {
  const create = repository.slice(repository.indexOf('async create(principal,input)'), repository.indexOf('async update(principal,eventId,input)'));
  assert.match(create, /SELECT lead_id,contact_id,responsible_user_id,request_type FROM key_leads WHERE lead_id=\$1::uuid FOR UPDATE/);
  assert.match(create, /lead\.rows\[0\]\.request_type!=='purchase'/);
  assert.match(create, /principal\.role==='agent'&&lead\.rows\[0\]\.responsible_user_id!==principal\.userId/);
});


test('calendar-linked interactions require both lead and contact identity columns', () => {
  assert.match(showingMigration, /calendar_event_id IS NULL OR \(lead_id IS NOT NULL AND contact_id IS NOT NULL\)/);
});
