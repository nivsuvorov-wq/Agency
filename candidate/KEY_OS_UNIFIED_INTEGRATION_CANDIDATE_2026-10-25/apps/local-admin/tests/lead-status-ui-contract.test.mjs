import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');

function sourceBetween(startMarker, endMarker) {
  const start = appSource.indexOf(startMarker);
  const end = appSource.indexOf(endMarker, start);
  assert.notEqual(start, -1, 'source start marker must exist: ' + startMarker);
  assert.notEqual(end, -1, 'source end marker must exist: ' + endMarker);
  return appSource.slice(start, end);
}

test('lead status controls expose only the approved operational transitions', () => {
  const renderer = sourceBetween('function renderLeadStatusPanel(lead)', 'function renderCrmWorkspace()');
  assert.match(renderer, /status === 'new'/);
  assert.match(renderer, /toStatus = 'in_progress'/);
  assert.match(renderer, /status === 'in_progress'/);
  assert.match(renderer, /toStatus = 'closed'/);
  assert.match(renderer, /status === 'closed' && role === 'manager'/);
  assert.match(renderer, /maxlength="500" required/);
  assert.match(renderer, /assignment_version/);
  assert.match(renderer, /status === 'qualified'/);
  assert.match(renderer, /не преобразуется автоматически/);
});

test('workspace renders status controls for the selected lead without optimistic status writes', () => {
  const renderer = sourceBetween('function renderCrmWorkspace() {', 'const CRM_CATALOG_LABELS');
  assert.match(renderer, /if \(selected\) detail \+= renderLeadStatusPanel\(selected\)/);
  assert.match(renderer, /selected.assignment_version/);
  assert.doesNotMatch(renderer, /selected.status\s*=/);
});

test('status form submits the expected version, fresh idempotency key and reason to Event Core', () => {
  const handler = sourceBetween(
    "document.addEventListener('submit', async event => {\n  const statusForm",
    "  const requirementForm = event.target.closest"
  );
  assert.match(handler, /\/api\/crm\/leads\/.*\/status-transitions/);
  assert.match(handler, /expectedVersion/);
  assert.match(handler, /requestId: crypto\.randomUUID\(\)/);
  assert.match(handler, /reason/);
  assert.match(handler, /await loadCrmWorkspace\(\)/);
  assert.doesNotMatch(handler, /lead\.status\s*=(?!=)/);
});
