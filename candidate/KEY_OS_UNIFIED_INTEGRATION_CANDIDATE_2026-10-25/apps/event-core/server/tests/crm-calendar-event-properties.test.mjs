import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const baseMigration = await readFile(new URL('sql/036_crm_calendar_events.sql', root), 'utf8');
const showingMigration = await readFile(new URL('sql/037_crm_showing_integrity.sql', root), 'utf8');
const migration = await readFile(new URL('sql/038_calendar_event_properties.sql', root), 'utf8');
const feedbackMigration = await readFile(new URL('sql/deferred/pr154/063_calendar_event_property_feedback.sql', root), 'utf8');
const repository = await readFile(new URL('src/crm-calendar-event-repository.mjs', root), 'utf8');
const runtimeRole = await readFile(new URL('scripts/run-runtime-role-postgres16-acceptance.mjs', root), 'utf8');

test('calendar event identity is bound to the canonical lead/contact pair', () => {
  assert.match(baseMigration, /FOREIGN KEY \(lead_id, contact_id\)[\s\S]*REFERENCES key_leads\(lead_id, contact_id\)/);
  assert.match(baseMigration, /REFERENCES key_users\(id\)/);
  assert.match(baseMigration, /removed_at timestamptz/);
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
  assert.match(migration, /p\.external_availability = 'available'/);
  assert.match(migration, /pr\.status IN \('active','completed'\)/);
  assert.match(migration, /d\.status = 'active'/);
  assert.match(migration, /d\.status = 'active'/);
  assert.match(migration, /UPDATE OF event_id, property_id, removed_at/);
  assert.match(migration, /removed_at timestamptz/);
  assert.match(migration, /removed_at IS NULL/);
  assert.match(migration, /key_calendar_event_purpose_property_guard/);
  assert.match(migration, /calendar_showing_requires_property/);
  assert.match(migration, /CREATE CONSTRAINT TRIGGER key_calendar_event_showing_property_required[\s\S]*DEFERRABLE INITIALLY DEFERRED/);
  assert.match(migration, /CREATE CONSTRAINT TRIGGER key_calendar_event_property_set_requires_showing_property[\s\S]*DEFERRABLE INITIALLY DEFERRED/);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS key_showings/);
});

test('repository reads canonical availability and exposes transactional property link operations', () => {
  assert.match(repository, /function propertyIds\(/);
  assert.match(repository, /syncEventProperties\(/);
  assert.match(repository, /removed_at IS NULL/);
  assert.doesNotMatch(repository, /DELETE FROM key_calendar_event_properties/);
  assert.match(repository, /UPDATE key_calendar_event_attendees SET removed_at=now\(\)/);
  assert.doesNotMatch(repository, /DELETE FROM key_calendar_event_attendees/);
  assert.match(runtimeRole, /key_calendar_event_properties: \['linked_by','removed_at'\]/);
  assert.doesNotMatch(runtimeRole, /GRANT DELETE ON TABLE public\.key_calendar_event_(?:attendees|properties)/);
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


test('per-property feedback is versioned, append-only and requires the responsible agent after a held showing', () => {
  assert.match(feedbackMigration, /CREATE TABLE IF NOT EXISTS key_calendar_event_property_feedback/);
  assert.match(feedbackMigration, /FOREIGN KEY \(event_id, property_id\)[\s\S]*REFERENCES key_calendar_event_properties\(event_id, property_id\)/);
  assert.match(feedbackMigration, /UNIQUE \(event_id, property_id, version\)/);
  assert.match(feedbackMigration, /UNIQUE \(actor_id, idempotency_key\)/);
  assert.match(feedbackMigration, /property_feedback_requires_held_showing/);
  assert.match(feedbackMigration, /attendance_result = 'held'/);
  assert.match(feedbackMigration, /event_row\.responsible_agent_id IS DISTINCT FROM NEW\.actor_id/);
  assert.match(feedbackMigration, /property_feedback_history_is_append_only/);
  assert.match(feedbackMigration, /BEFORE TRUNCATE/);
});

test('showing responsibility must remain aligned with the purchase lead owner', () => {
  assert.match(repository, /responsibleAgentId!==lead\.rows\[0\]\.responsible_user_id/);
  assert.match(repository, /l\.responsible_user_id AS lead_responsible_user_id/);
  assert.match(repository, /responsibleAgentId!==old\.lead_responsible_user_id/);
});

test('attendance correction checks follow-up through the existing interaction link, not deferred task column', () => {
  assert.match(repository, /JOIN key_tasks t ON t\.interaction_id=i\.id WHERE i\.calendar_event_id=\$1::uuid/);
  assert.doesNotMatch(repository, /key_tasks WHERE calendar_event_id/);
});

test('manager calendar projection withholds contact identity and event free text', () => {
  assert.match(repository, /CASE WHEN \$5::text='agent' THEN COALESCE\(c\.name,''\) ELSE '' END AS contact_name/);
  assert.match(repository, /CASE WHEN \$5::text='agent' THEN e\.title WHEN e\.event_purpose='showing' THEN 'Показ недвижимости' ELSE 'Встреча' END AS title/);
  assert.match(repository, /CASE WHEN \$5::text='agent' THEN e\.description ELSE '' END AS description/);
  assert.match(repository, /CASE WHEN \$5::text='agent' THEN e\.location ELSE '' END AS location/);
  assert.match(repository, /\[a,b,principal\.userId,assigneeId,principal\.role\]/);
});


test('manager list scope binds the manager principal while agent scope remains owner-scoped', () => {
  assert.match(repository, /\$3::uuid IS NOT NULL AND \(\$4::uuid IS NULL/);
  assert.match(repository, /l\.responsible_user_id=\$3::uuid OR e\.responsible_agent_id=\$3::uuid/);
  assert.match(repository, /\[a,b,principal\.userId,assigneeId,principal\.role\]/);
});
