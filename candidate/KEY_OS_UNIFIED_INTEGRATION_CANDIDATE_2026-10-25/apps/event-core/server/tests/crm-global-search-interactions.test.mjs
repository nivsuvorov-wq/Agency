import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const repository = await readFile(new URL('src/crm-global-search-repository.mjs', root), 'utf8');
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('global search includes canonical interactions under the lead visibility predicate', () => {
  assert.match(repository, /SELECT 'interaction'::text,i\.id,i\.lead_id/);
  assert.match(repository, /FROM key_interactions i/);
  assert.match(repository, /l\.responsible_user_id=\$3::uuid/);
  assert.match(repository, /i\.notes/);
  assert.match(repository, /i\.occurred_at/);
});

test('global search interaction results navigate to the existing interaction record view', () => {
  assert.match(ui, /interaction:'Взаимодействие'/);
  assert.match(ui, /kind === 'interaction' \? 'interactions'/);
});


test('global search resolves assigned lead contact identity through versioned points and withholds PII from managers', () => {
  assert.match(repository, /key_contact_identity_roots/);
  assert.match(repository, /key_contact_identity_point_values/);
  assert.match(repository, /CASE WHEN \$2::boolean THEN c\.phone END/);
  assert.match(repository, /CASE WHEN \$2::boolean THEN c\.email END/);
  assert.match(repository, /WHERE \$2::boolean=true/);
  assert.match(repository, /ELSE 'Заявка' END AS title/);
  assert.doesNotMatch(repository, /COALESCE\(NULLIF\(c\.phone,''\), 'Без имени'\)/);
});


test('developer catalogue search does not match phone or email while retaining approved non-contact fields', () => {
  const developerStart = repository.indexOf("SELECT 'developer',d.id,NULL::uuid,d.name,");
  const projectStart = repository.indexOf("SELECT 'project',p.id,NULL::uuid,p.name,", developerStart);
  assert.notEqual(developerStart, -1);
  assert.notEqual(projectStart, -1);
  const developerBranch = repository.slice(developerStart, projectStart);
  assert.match(developerBranch, /d\.name,d\.legal_name,d\.website,d\.description/);
  assert.doesNotMatch(developerBranch, /d\.(?:phone|email)/);
});
