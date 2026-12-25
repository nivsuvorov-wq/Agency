import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const start = appSource.indexOf('async function loadRealEstateCatalog(');
const end = appSource.indexOf('\nfunction renderRealEstateCatalogWorkspace', start);
assert.notEqual(start, -1, 'catalog loader must exist');
assert.notEqual(end, -1, 'catalog renderer must follow the loader');
const loader = appSource.slice(start, end);

test('catalogue requests snapshot filters and pagination and publish only while current', () => {
  assert.match(appSource, /catalog: \{[^}]*requestSequence: 0/);
  assert.match(appSource, /function invalidateCrmWorkspaceReadRequests\(nextSection\)[\s\S]*?catalog\.requestSequence \+= 1/);
  assert.match(loader, /const request = Object\.freeze\(\{/);
  assert.match(loader, /query: state\.query\.trim\(\)/);
  assert.match(loader, /status: state\.status/);
  assert.match(loader, /externalAvailability: state\.externalAvailability/);
  assert.match(loader, /const offset = append \? state\.offset \+ limit : 0/);
  assert.match(loader, /const isCurrentLoad = \(\) => state\.requestSequence === request\.sequence/);
  assert.ok((loader.match(/if \(!isCurrentLoad\(\)\) return;/g) || []).length >= 4,
    'dependency and catalogue responses/errors must be ignored when a newer request owns the state');
  assert.match(loader, /state\[request\.kind\] = request\.append \? \[\.\.\.state\[request\.kind\], \.\.\.pageItems\] : pageItems/);
  assert.match(loader, /finally \{\s*if \(isCurrentLoad\(\)\) \{ state\.loading = false;/);
});

test('catalogue reads are invalidated when the workspace or search input changes', () => {
  assert.match(appSource, /invalidateCrmWorkspaceReadRequests\(nextView\)/);
  assert.match(appSource, /crmState\.catalog\.query=event\.target\.value;\s*invalidateCrmWorkspaceReadRequests\(\)/);
});
