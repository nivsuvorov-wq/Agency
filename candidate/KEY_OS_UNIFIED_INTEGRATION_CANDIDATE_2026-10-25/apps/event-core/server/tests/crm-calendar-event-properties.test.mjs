import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const baseMigration = await readFile(new URL('sql/028_crm_calendar_events.sql', root), 'utf8');
const showingMigration = await readFile(new URL('sql/030_crm_showing_integrity.sql', root), 'utf8');
const migration = await readFile(new URL('sql/032_calendar_event_properties.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');
const http = await readFile(new URL('src/crm-http.mjs', root), 'utf8');
const catalog = await readFile(new URL('src/real-estate-catalog-repository.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('showing property links are a junction over canonical calendar events and properties', () => {
  assert.match(migration, /CREATE TABLE key_calendar_event_properties/);
  assert.match(migration, /REFERENCES key_calendar_events\(id\)/);
  assert.match(migration, /REFERENCES key_properties\(id\)/);
  assert.match(migration, /calendar_event_properties_require_showing/);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS key_showings/);
});

test('calendar repository reads, writes and audits multiple property targets transactionally', () => {
  assert.match(repository, /function propertyIds\(/);
  assert.match(repository, /syncEventProperties\(/);
  assert.match(repository, /readEventProperties\(/);
  assert.match(repository, /propertyIds:selectedPropertyIds/);
  assert.match(repository, /propertyIds:currentProperties\.map\(row=>row\.id\)/);
  assert.match(repository, /AS properties/);
});

test('HTTP create contract accepts propertyIds and catalog list exposes project labels', () => {
  assert.match(http, /'responsibleAgentId','propertyIds'/);
  assert.match(catalog, /AS project_name/);
});


test('calendar migrations preserve lead/contact identity and explicit showing evidence', () => {
  assert.match(baseMigration, /FOREIGN KEY \(lead_id, contact_id\)[\s\S]*REFERENCES key_leads\(lead_id, contact_id\)/);
  assert.match(showingMigration, /UNIQUE \(id, lead_id, contact_id\)/);
  assert.match(showingMigration, /FOREIGN KEY \(calendar_event_id, lead_id, contact_id\)/);
  assert.match(showingMigration, /attendance_result IN \('held','buyer_no_show','other_not_held'\)/);
});

test('calendar property projection matches the canonical catalogue and reminders stay disabled by default', () => {
  assert.match(repository, /external_availability AS status/);
  assert.doesNotMatch(repository, /p\.status/);
  assert.match(repository, /scheduleReminders=false/);
  assert.match(repository, /if\(!scheduleReminders\|\|event\.status!=='scheduled'\)return 0/);
});

test('calendar UI supports multi-select property targets and does not block calendar loading on catalog failure', () => {
  assert.match(ui, /name="propertyIds" multiple/);
  assert.match(ui, /propertyIds:String\(d\.get\('eventPurpose'\)/);
  assert.match(ui, /catch \{ state\.propertyOptions = \[\]; \}/);
});
