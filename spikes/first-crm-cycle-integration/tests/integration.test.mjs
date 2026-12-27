import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const candidate = new URL('../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/', import.meta.url);

test('canonical interaction writer revalidates current lead ownership under a row lock', async () => {
  const canonicalSource = await readFile(new URL('src/crm-repository.mjs', candidate), 'utf8');
  assert.match(canonicalSource, /SELECT lead_id, responsible_user_id[\s\S]{0,180}FOR UPDATE/);
  assert.match(canonicalSource, /lead\.rows\[0\]\.responsible_user_id !== actorId/);
  assert.match(canonicalSource, /KEY_CRM_PERMISSION_DENIED/);
});

test('canonical contact schema retains global phone and email uniqueness', async () => {
  const source = await readFile(new URL('sql/001_init.sql', candidate), 'utf8');
  assert.match(source, /key_contacts_phone_key_uq/);
  assert.match(source, /key_contacts_email_uq/);
});

test('provider and manager manual intake share the canonical contact-point identity boundary', async () => {
  const provider = await readFile(new URL('src/repository.mjs', candidate), 'utf8');
  const manual = await readFile(new URL('src/manual-lead-repository.mjs', candidate), 'utf8');
  const identity = await readFile(new URL('src/contact-identity-intake.mjs', candidate), 'utf8');
  for (const writer of [provider, manual]) {
    assert.match(writer, /prepareContactIdentityIntake/);
    assert.match(writer, /createContactIdentityReviewCase/);
    assert.match(writer, /await prepareContactIdentityIntake\(client/);
    assert.match(writer, /await createContactIdentityReviewCase\(client/);
    assert.doesNotMatch(writer, /phone_key|contactConflicts/);
  }
  assert.match(identity, /FROM key_contact_points/);
  assert.match(identity, /normalization_version='ru-v1'/);
  assert.match(identity, /normalization_version='email-v1'/);
});

test('task status writes remain assignee-scoped and task-locked, separate from lead-owner read scope', async () => {
  const source = await readFile(new URL('src/task-scope-repository.mjs', candidate), 'utf8');
  assert.match(source, /FOR UPDATE OF t/);
  assert.ok(source.includes('return `${alias}.assigned_to = ${actorPlaceholder}::uuid`'));
  assert.doesNotMatch(source, /FOR UPDATE OF l/);
});
