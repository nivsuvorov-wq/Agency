import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const start = appSource.indexOf('async function loadCrmLeads(');
const end = appSource.indexOf('\nlet crmWorkspaceAuthRequested', start);
assert.notEqual(start, -1, 'lead loader must exist');
assert.notEqual(end, -1, 'workspace bootstrap must follow lead loader');
const loader = appSource.slice(start, end);

test('lead list loader snapshots pagination inputs and ignores stale responses', () => {
  assert.match(loader, /loadSequence=\+\+crmLeadListLoadSequence/);
  assert.match(loader, /const offset=append\?crmState\.leadOffset\+50:0/);
  assert.match(loader, /const groupBy=crmState\.leadGroupBy/);
  assert.match(loader, /if\(loadSequence!==crmLeadListLoadSequence\)return/);
  assert.ok(loader.indexOf('if(loadSequence!==crmLeadListLoadSequence)return') < loader.indexOf('crmState.leads='),
    'stale responses must not replace the current lead list');
  assert.match(appSource, /let crmLeadListLoadSequence = 0/);
});
