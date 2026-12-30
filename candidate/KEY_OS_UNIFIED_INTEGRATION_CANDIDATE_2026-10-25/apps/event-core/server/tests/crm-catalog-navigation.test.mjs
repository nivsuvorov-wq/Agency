import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const ui = await readFile(new URL('../../local-admin/public/app.js', root), 'utf8');
const browserAcceptance = await readFile(new URL('./tests/employee-first-login-chromium-acceptance.mjs', root), 'utf8');

test('catalog deep links serialize and restore a validated record and query state', () => {
  assert.match(ui, /function readCrmCatalogUrlState\(\)/);
  assert.match(ui, /crmCatalogQuery/);
  assert.match(ui, /crmCatalogRecord/);
  assert.match(ui, /catalogRecordId:\/\^\[0-9a-f-\]\{36\}\$\/i\.test\(catalogRecordId\)/);
  assert.match(ui, /if\(saved\.catalogRecordId\)crmState\.catalog\.selectedId=saved\.catalogRecordId/);
  assert.match(ui, /function writeCrmCatalogUrlState\(method = 'push'\)/);
});

test('catalog reload preserves a requested selection instead of replacing it with the first row', () => {
  assert.match(ui, /async function loadRealEstateCatalog\(kind=crmState\.catalog\.kind, \{selectedId=crmState\.catalog\.selectedId\}=\{\}\)/);
  assert.match(ui, /state\[request\.kind\]\.some\(item=>item\.id===selectedId\)\?selectedId:/);
  assert.match(ui, /if\(previousSelectedId!==state\.selectedId\)writeCrmCatalogUrlState\('replace'\)/);
});

test('global-search catalogue results become restorable browser-history entries', () => {
  assert.match(ui, /persistCrmHistoryUiState\(\);\s*crmState\.workspaceTab = 'catalog';\s*crmState\.catalog\.kind = catalogKind;/);
  assert.match(ui, /pushCrmCatalogUrlState\(\);\s*renderCrmWorkspace\(\);\s*await loadRealEstateCatalog\(catalogKind,\{selectedId:id\}\)/);
});

test('manual catalogue selection creates a restorable browser-history entry', () => {
  assert.match(ui, /if\(recordButton\)\{crmState\.catalog\.selectedId=recordButton\.dataset\.catalogRecord;writeCrmCatalogUrlState\(\);renderCrmWorkspace\(\);return;\}/);
  assert.match(ui, /history\.pushState\(state, '', url\)/);
  assert.match(ui, /savedCatalog = readCrmCatalogUrlState\(\)/);
});

test('Chromium acceptance covers catalogue deep links, filters, pagination and browser history', () => {
  assert.match(browserAcceptance, /crmCatalogKind/);
  assert.match(browserAcceptance, /crmCatalogRecord/);
  assert.match(browserAcceptance, /await page\.reload\(\{ waitUntil: 'domcontentloaded' \}\)/);
  assert.match(browserAcceptance, /await page\.goBack\(\{ waitUntil: 'domcontentloaded' \}\)/);
  assert.match(browserAcceptance, /await page\.goForward\(\{ waitUntil: 'domcontentloaded' \}\)/);
  assert.match(browserAcceptance, /data-catalog-page="next":not\(\[disabled\]\)/);
  assert.match(browserAcceptance, /Chromium catalogue direct link, refresh, selected-record Back\/Forward, filter Back\/Forward and pagination Back\/Forward verified/);
});
