import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const baseMigration = await readFile(new URL('sql/028_crm_calendar_events.sql', root), 'utf8');
const showingMigration = await readFile(new URL('sql/030_crm_showing_integrity.sql', root), 'utf8');
const migration = await readFile(new URL('sql/032_calendar_event_properties.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');

test('calendar event identity is bound to the canonical lead/contact pair', () => {
  assert.match(baseMigration, /FOREIGN KEY \(lead_id, contact_id\)[\s\S]*REFERENCES key_leads\(lead_id, contact_id\)/);
  assert.match(baseMigration, /REFERENCES key_users\(id\)/);
});

test('showing integrity records purpose, responsible agent and explicit attendance', () => {
  assert.match(showingMigration, /event_purpose IN \('meeting','showing'\)/);
  assert.match(showingMigration, /responsible_agent_id/);
  assert.match(showingMigration, /attendance_result IN \('held','buyer_no_show','other_not_held'\)/);
  assert.match(showingMigration, /FOREIGN KEY \(calendar_event_id, lead_id, contact_id\)/);
});

test('showing properties are canonical catalogue links and cannot attach to meetings', () => {
  assert.match(migration, /CREATE TABLE key_calendar_event_properties/);
  assert.match(migration, /REFERENCES key_calendar_events\(id\)/);
  assert.match(migration, /REFERENCES key_properties\(id\)/);
  assert.match(migration, /calendar_event_properties_require_showing/);
  assert.match(migration, /key_calendar_event_purpose_property_guard/);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS key_showings/);
});

test('repository reads canonical availability and exposes transactional property link operations', () => {
  assert.match(repository, /function propertyIds\(/);
  assert.match(repository, /syncEventProperties\(/);
  assert.match(repository, /readEventProperties\(/);
  assert.match(repository, /p\.external_availability='available'/);
  assert.match(repository, /pr\.status IN \('active','completed'\) AND d\.status='active'/);
  assert.match(repository, /FOR SHARE OF p,pr,d/);
  assert.match(repository, /external_availability AS status/);
  assert.doesNotMatch(repository, /p\.status/);
});

test('showings require at least one property and reminder enqueue is opt-in', () => {
  assert.match(repository, /showing_requires_property/);
  assert.match(repository, /scheduleReminders=false/);
  assert.match(repository, /if\(!scheduleReminders\|\|event\.status!=='scheduled'\)return 0/);
});
