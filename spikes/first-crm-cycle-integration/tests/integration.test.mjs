import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const candidate = new URL('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/', import.meta.url);

test('canonical CRM interaction writer shares the lead lock and revalidates its owner', async () => {
  const source = await readFile(new URL('src/crm-repository.mjs', candidate), 'utf8');
  const start = source.indexOf('async recordInteractionAndCreateTask');
  assert.notEqual(start, -1);
  const body = source.slice(start);
  assert.match(body, /SELECT lead_id FROM key_leads WHERE lead_id=\$1 AND contact_id=\$2/);
  assert.doesNotMatch(body, /SELECT lead_id, responsible_user_id[\s\S]{0,180}FOR UPDATE/);
  assert.doesNotMatch(body, /responsible_user_id\s*=\s*\$[0-9]+/);
});

test('canonical contact schema retains global phone and email uniqueness', async () => {
  const source = await readFile(new URL('sql/001_init.sql', candidate), 'utf8');
  assert.match(source, /key_contacts_phone_key_uq/);
  assert.match(source, /key_contacts_email_uq/);
});

test('legacy writer and contact-point writer remain separate identity paths', async () => {
  const legacy = await readFile(new URL('src/repository.mjs', candidate), 'utf8');
  const modern = await readFile(new URL('../../contact-identity-review/src/repository.mjs', import.meta.url), 'utf8');
  assert.match(legacy, /phone_key/);
  assert.match(modern, /key_contact_points/);
  assert.doesNotMatch(legacy, /key_contact_points/);
});
