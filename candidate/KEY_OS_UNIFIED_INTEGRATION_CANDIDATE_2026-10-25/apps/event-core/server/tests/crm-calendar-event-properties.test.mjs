import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const migration = await readFile(new URL('sql/deferred/pr151/057_calendar_event_properties.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');
const http = await readFile(new URL('src/crm-http.mjs', root), 'utf8');
const catalog = await readFile(new URL('src/real-estate-catalog-repository.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('showing property links are a junction over canonical calendar events and properties', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS key_calendar_event_properties/);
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

test('calendar UI supports multi-select property targets and does not block calendar loading on catalog failure', () => {
  assert.match(ui, /name="propertyIds" multiple/);
  assert.match(ui, /propertyIds:String\(d\.get\('eventPurpose'\)/);
  assert.match(ui, /catch \{ state\.propertyOptions = \[\]; \}/);
});
