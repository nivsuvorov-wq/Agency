import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');

function between(startMarker, endMarker) {
  const start = appSource.indexOf(startMarker);
  const end = appSource.indexOf(endMarker, start);
  assert.notEqual(start, -1, 'start marker must exist: ' + startMarker);
  assert.notEqual(end, -1, 'end marker must exist: ' + endMarker);
  return appSource.slice(start, end);
}

test('catalog state tracks page size, offset, total and selected project', () => {
  const state = appSource.match(/catalog: \{[^}]+\}/)?.[0] || '';
  assert.match(state, /projectId: ''/);
  assert.match(state, /offset: 0/);
  assert.match(state, /limit: 50/);
  assert.match(state, /total: 0/);
});

test('catalog loader requests bounded pages and validates the server total', () => {
  const loader = between('async function loadRealEstateCatalog(', 'function renderRealEstateCatalogWorkspace');
  assert.match(loader, /limit:state\.limit/);
  assert.match(loader, /offset/);
  assert.match(loader, /params\.set\('projectId',request\.projectId\)/);
  assert.match(loader, /params\.set\('externalAvailability',request\.externalAvailability\)/);
  assert.match(loader, /Number\.isSafeInteger\(response\.total\)/);
  assert.match(loader, /state\.total=response\.total/);
});

test('catalog workspace renders total, project filter and previous/next controls', () => {
  const renderer = between('function renderRealEstateCatalogWorkspace()', 'function catalogFormPayload');
  assert.match(renderer, /data-catalog-project/);
  assert.match(renderer, /data-catalog-page="-1"/);
  assert.match(renderer, /data-catalog-page="1"/);
  assert.match(renderer, /state\.total/);
  assert.match(renderer, /state\.limit/);
});

test('catalog page and filter interactions preserve page boundaries and reset offset', () => {
  const clickStart = appSource.indexOf("const catalogPage=event.target.closest('[data-catalog-page]')");
  const clickEnd = appSource.indexOf("const recordButton=event.target.closest('[data-catalog-record]')", clickStart);
  assert.notEqual(clickStart, -1);
  assert.notEqual(clickEnd, -1);
  const click = appSource.slice(clickStart, clickEnd);
  assert.match(click, /state\.offset\+Number\(catalogPage\.dataset\.catalogPage\)\*state\.limit/);
  assert.match(click, /nextOffset<state\.total/);

  const change = between("document.addEventListener('change', event => {\n  if(event.target.matches('[data-catalog-search]'))", "document.addEventListener('submit', async event => {");
  assert.match(change, /data-catalog-project/);
  assert.match(change, /offset:0/);
});
