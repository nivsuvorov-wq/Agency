import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const repository = await readFile(new URL('src/timeline-scope-repository.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('lead timeline includes canonical calendar events without creating another activity store', () => {
  assert.match(repository, /calendar_event:/);
  assert.match(repository, /FROM key_calendar_events e/);
  assert.match(repository, /e\.lead_id=\$1::uuid/);
  assert.match(repository, /l\.responsible_user_id=\$2::uuid/);
  assert.match(repository, /FROM key_calendar_event_properties ep/);
  assert.match(repository, /ep\.removed_at IS NULL/);
  assert.match(repository, /ORDER BY occurred_at DESC, event_id DESC/);
  assert.doesNotMatch(repository, /CREATE TABLE|INSERT INTO key_timeline/);
});

test('lead timeline UI renders showing purpose, location and linked property labels', () => {
  assert.match(ui, /Показ недвижимости/);
  assert.match(ui, /Место: /);
  assert.match(ui, /Объекты: /);
  assert.match(ui, /property\.project_name/);
});