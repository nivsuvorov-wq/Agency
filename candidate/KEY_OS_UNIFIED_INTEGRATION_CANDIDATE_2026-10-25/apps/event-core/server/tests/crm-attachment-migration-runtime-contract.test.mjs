import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../sql/043_crm_attachments_commission_evidence.sql', import.meta.url), 'utf8');
const repository = await readFile(new URL('../src/crm-attachment-repository.mjs', import.meta.url), 'utf8');
const reviewGuardMigration = await readFile(new URL('../sql/045_attachment_review_note_immutability.sql', import.meta.url), 'utf8');
const commissionBasisGuardMigration = await readFile(new URL('../sql/046_commission_basis_confirmation_evidence_guard.sql', import.meta.url), 'utf8');

test('attachment migration state contract matches repository upload and scan lifecycle', () => {
  assert.match(migration, /state text NOT NULL DEFAULT 'pending'/);
  assert.match(migration, /state IN \('pending','quarantined','scanning','available','rejected','deleted'\)/);
  assert.match(migration, /OLD\.state NOT IN \('pending','quarantined'\)/);
  assert.match(migration, /OLD\.state NOT IN \('pending','quarantined','rejected','available'\)/);
  assert.match(migration, /WHERE state IN \('pending','quarantined'\)/);
  assert.match(repository, /state IN \('pending','quarantined'\)/);
});

test('attachment review guard covers review_note updates after a terminal decision', () => {
  assert.match(reviewGuardMigration, /CREATE TRIGGER key_crm_attachment_review_guard\s+BEFORE UPDATE OF review_status,reviewed_by,reviewed_at,review_note\s+ON public\.key_crm_attachments/);
  assert.match(reviewGuardMigration, /NEW\.review_note IS NOT DISTINCT FROM OLD\.review_note/);
});

test('attachment audit constraint permits every action emitted by repository', () => {
  const emitted = [...repository.matchAll(/'([a-z_]+)'\s*,\s*\$3::jsonb/g)].map(match => match[1]);
  const check = migration.match(/action text NOT NULL CHECK \(action IN \(([^)]*)\)\)/)?.[1] || '';
  const allowed = new Set([...check.matchAll(/'([a-z_]+)'/g)].map(match => match[1]));
  assert.ok(emitted.length > 0, 'repository audit actions must be discoverable');
  for (const action of emitted) assert.ok(allowed.has(action), 'migration audit constraint must allow repository action: ' + action);
});

test('confirmed commission basis revalidates evidence on every mutable evidence or terms field update', () => {
  assert.match(commissionBasisGuardMigration, /DROP TRIGGER IF EXISTS key_finance_commission_basis_confirmation_guard/);
  assert.match(commissionBasisGuardMigration, /BEFORE INSERT OR UPDATE OF\\s+expected_commission_confirmed,\\s+expected_commission,\\s+evidence_refs,\\s+partner_terms_version_ref,\\s+updated_by/);
  assert.match(commissionBasisGuardMigration, /EXECUTE FUNCTION public\\.key_finance_commission_basis_confirmation_guard\\(\\)/);
});
