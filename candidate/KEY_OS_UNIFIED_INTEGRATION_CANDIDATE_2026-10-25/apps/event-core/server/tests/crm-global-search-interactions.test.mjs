import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const repository = await readFile(new URL('src/crm-global-search-repository.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('global search includes canonical interactions under the lead visibility predicate', () => {
  assert.match(repository, /SELECT 'interaction', i\.id, i\.lead_id/);
  assert.match(repository, /FROM key_interactions i/);
  assert.match(repository, /l\.responsible_user_id=\$3::uuid/);
  assert.match(repository, /i\.notes/);
  assert.match(repository, /i\.occurred_at/);
});

test('global search interaction results navigate to the existing interaction record view', () => {
  assert.match(ui, /interaction:'Взаимодействие'/);
  assert.match(ui, /kind === 'interaction' \? 'interactions'/);
});
