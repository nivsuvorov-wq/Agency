import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const candidate = new URL('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/', import.meta.url);

test('canonical writer remains unchanged while isolated proposal adds the shared lead lock', async () => {
  const canonicalSource = await readFile(new URL('src/crm-repository.mjs', candidate), 'utf8');
  const proposalSource = await readFile(new URL('../src/proposed-crm-repository.mjs', import.meta.url), 'utf8');
  assert.match(canonicalSource, /SELECT lead_id FROM key_leads WHERE lead_id=\$1 AND contact_id=\$2/);
  assert.doesNotMatch(canonicalSource, /SELECT lead_id, responsible_user_id[\s\S]{0,180}FOR UPDATE/);
  assert.match(proposalSource, /SELECT lead_id, responsible_user_id[\s\S]{0,180}FOR UPDATE/);
  assert.match(proposalSource, /lead\.rows\[0\]\.responsible_user_id !== actorId/);
  assert.match(proposalSource, /KEY_CRM_PERMISSION_DENIED/);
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

test('task status writes remain assignee-scoped and task-locked, separate from lead-owner read scope', async () => {
  const source = await readFile(new URL('src/task-scope-repository.mjs', candidate), 'utf8');
  assert.match(source, /FOR UPDATE OF t/);
  assert.ok(source.includes('return `${alias}.assigned_to = ${actorPlaceholder}::uuid`'));
  assert.doesNotMatch(source, /FOR UPDATE OF l/);
});
