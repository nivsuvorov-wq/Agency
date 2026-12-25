import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');

test('catalog reload preserves a selected record while refreshing and appending pages', () => {
  assert.match(ui, /async function loadRealEstateCatalog\(kind=crmState\.catalog\.kind, \{ append = false \} = \{\}\)/);
  assert.match(ui, /const selectedIdBeforeLoad = state\.selectedId/);
  assert.match(ui, /const desiredSelectedId = state\.selectedId \|\| request\.selectedId/);
  assert.match(ui, /state\[request\.kind\]\.some\(item => item\.id === desiredSelectedId\) \? desiredSelectedId/);
  assert.match(ui, /state\[request\.kind\] = request\.append \? \[\.\.\.state\[request\.kind\], \.\.\.pageItems\] : pageItems/);
});

test('catalog routes serialize and restore selected record and query state', { skip: 'Deferred: browser-history deep links are outside the first agent/catalog MVP slice.' }, () => {});
test('global-search catalogue results become restorable browser-history entries', { skip: 'Deferred: global-search history integration is outside the first agent/catalog MVP slice.' }, () => {});
test('manual catalogue selection updates its deep link and preserves the prior history entry', { skip: 'Deferred: shareable catalog URLs are outside the first agent/catalog MVP slice.' }, () => {});
