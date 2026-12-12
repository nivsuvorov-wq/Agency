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

test('lead reassignment requires an independent active-agent recipient choice for every open task', () => {
  const start = appSource.indexOf("const reassignSelect = event.target.closest('[data-crm-reassign]')");
  const end = appSource.indexOf("const select = event.target.closest('[data-crm-assign]')", start);
  assert.notEqual(start, -1, 'reassignment handler must exist');
  assert.notEqual(end, -1, 'initial assignment handler must follow reassignment handler');
  const handler = appSource.slice(start, end);
  assert.match(handler, /const eligibleAgents = Array\.isArray\(crmState\.agents\)/);
  assert.match(handler, /for \(const \[index, task\] of tasks\.entries\(\)\)/);
  assert.match(handler, /window\.prompt\(/);
  assert.match(handler, /newAssigneeId: eligibleAgents\[choiceIndex\]\.id/);
  assert.match(handler, /taskHandoffs\s*$/m);
  assert.doesNotMatch(handler, /newAssigneeId:\s*targetAgentId/);
  assert.match(appSource, /employeeDirectoryRepository\.listAssignableAgents/);
});
