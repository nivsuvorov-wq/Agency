import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const start = appSource.indexOf('async function loadRealEstateCatalog(');
const end = appSource.indexOf('\nfunction renderRealEstateCatalogPanel', start);
assert.notEqual(start, -1, 'catalog loader must exist');
assert.notEqual(end, -1, 'catalog renderer must follow loader');
const loader = appSource.slice(start, end);

test('catalog loader snapshots filters and ignores stale responses after every awaited request', () => {
  assert.match(loader, /loadSequence=\+\+state\.requestSequence/);
  assert.match(loader, /const request=\{kind,offset,limit:state\.limit,query:state\.query\.trim\(\),status:state\.status,projectId:state\.projectId\}/);
  assert.match(loader, /loadSequence===state\.requestSequence&&state\.kind===request\.kind&&crmState\.workspaceTab==='catalog'/);
  assert.ok((loader.match(/if\(!isCurrentLoad\(\)\)return;/g) || []).length >= 3,
    'each catalogue/dependency response must be ignored when a newer request owns the state');
  assert.match(loader, /if\(isCurrentLoad\(\)\)\{state\.loading=false;state\.saving=false;renderCrmWorkspace\(\);\}/);
  assert.match(loader, /if\(!isCurrentLoad\(\)\)return;\s*state\.error=error\.message/);
  assert.match(appSource, /function invalidateCrmWorkspaceReadRequests\\(nextSection\\)[\\s\\S]*?catalog\\.requestSequence\\+=1/);
});
