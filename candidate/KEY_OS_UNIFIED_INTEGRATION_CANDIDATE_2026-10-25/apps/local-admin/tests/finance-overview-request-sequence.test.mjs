import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const start = appSource.indexOf('async function loadCrmFinanceOverview(');
const end = appSource.indexOf('\nasync function loadMoreCrmFinance', start);
assert.notEqual(start, -1, 'finance loader must exist');
assert.notEqual(end, -1, 'finance pagination loader must follow overview loader');
const loader = appSource.slice(start, end);

test('finance overview ignores stale range responses and only current request clears loading', () => {
  assert.match(loader, /loadSequence=\+\+state\.requestSequence/);
  assert.match(loader, /loadSequence===state\.requestSequence&&crmState\.workspaceTab==='finance'/);
  assert.match(loader, /if\(!isCurrentLoad\(\)\)return;state\.partialErrors=\{\}/);
  assert.match(loader, /if\(isCurrentLoad\(\)\)state\.error=error\.message/);
  assert.match(loader, /if\(isCurrentLoad\(\)\)\{state\.loading=false;state\.saving=false;renderCrmWorkspace\(\);\}/);
  assert.match(appSource, /finance: \\{[\\s\\S]*?requestSequence: 0/);
  assert.match(appSource, /function invalidateCrmWorkspaceReadRequests\\(nextSection\\)[\\s\\S]*?finance\\.requestSequence\\+=1/);
});
