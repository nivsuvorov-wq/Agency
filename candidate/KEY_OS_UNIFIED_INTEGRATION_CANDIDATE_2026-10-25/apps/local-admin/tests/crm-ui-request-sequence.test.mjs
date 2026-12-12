import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');

function sourceFunction(name, nextName) {
  const start = appSource.indexOf('async function ' + name + '(');
  const end = nextName
    ? appSource.indexOf('\n' + nextName, start)
    : appSource.indexOf('\nfunction renderCrmSalesAnalyticsPanel', start);
  assert.notEqual(start, -1, name + ' loader must exist');
  assert.notEqual(end, -1, name + ' boundary must exist');
  return appSource.slice(start, end);
}

test('custom lead-value loader ignores stale responses and invalidates pending work when inputs disappear', () => {
  const loader = sourceFunction('loadCustomLeadValues', 'async function loadObjectMetadata');
  assert.match(loader, /requestSequence = \+\+crmCustomLeadValuesRequestSequence/);
  assert.match(loader, /if \(requestSequence !== crmCustomLeadValuesRequestSequence\) return/);
  assert.match(loader, /if \(requestSequence === crmCustomLeadValuesRequestSequence\) crmState\.metadata\.valuesError/);
  assert.match(loader, /if \(requestSequence === crmCustomLeadValuesRequestSequence\) crmState\.metadata\.valuesLoading = false/);
  assert.match(loader, /if \(!crmState\.metadata\.loaded \|\| !crmState\.leads\.length\)[\s\S]*?crmState\.metadata\.valuesLoading = false/);
  assert.match(loader, /filter\(item => item\.recordId === crmState\.selectedLeadId\)/);
});

test('sales analytics loader only commits the latest response for the active sales workspace', () => {
  const loader = sourceFunction('loadCrmSalesAnalytics');
  assert.match(loader, /requestSequence=\+\+crmSalesAnalyticsRequestSequence/);
  assert.match(loader, /const from=.*to=/);
  assert.match(loader, /new URLSearchParams\(\{from,to,compare:'previous'\}\)/);
  assert.match(loader, /requestSequence!==crmSalesAnalyticsRequestSequence\|\|crmState\.workspaceTab!=='analytics'\|\|crmState\.analyticsTab!=='sales'/);
  assert.match(loader, /if\(requestSequence===crmSalesAnalyticsRequestSequence&&crmState\.workspaceTab==='analytics'&&crmState\.analyticsTab==='sales'\)state\.error/);
  assert.match(loader, /if\(requestSequence===crmSalesAnalyticsRequestSequence\)[\s\S]*?state\.loading=false/);
});

test('KPI loader commits only the latest period response for the active sales analytics tab', () => {
  const loader = sourceFunction('loadCrmKpi', 'function renderCrmKpi');
  assert.match(loader, /requestSequence=\+\+crmKpiRequestSequence/);
  assert.match(loader, /periodMonth=s\.periodMonth/);
  assert.match(loader, /new URLSearchParams\(\{periodMonth\}\)/);
  assert.match(loader, /requestSequence!==crmKpiRequestSequence\|\|s\.periodMonth!==periodMonth\|\|crmState\.workspaceTab!=='analytics'\|\|crmState\.analyticsTab!=='sales'/);
  assert.match(loader, /if\(requestSequence===crmKpiRequestSequence&&s\.periodMonth===periodMonth&&crmState\.workspaceTab==='analytics'&&crmState\.analyticsTab==='sales'\)s\.error/);
  assert.match(loader, /if\(requestSequence===crmKpiRequestSequence\)[\s\S]*?s\.loading=false/);
});

test('deal document-register loader ignores stale responses and errors after deal selection changes', () => {
  const loader = sourceFunction('loadCrmDealDocumentItems', 'async function loadCrmDealDocumentItemDetail');
  assert.match(loader, /requestSequence=\+\+crmDealDocumentItemsRequestSequence/);
  assert.match(loader, /requestSequence!==crmDealDocumentItemsRequestSequence\|\|state\.selectedId!==dealId/);
  assert.match(loader, /if\(requestSequence===crmDealDocumentItemsRequestSequence&&state\.selectedId===dealId\)state\.documentItemsError/);
  assert.match(loader, /if\(requestSequence===crmDealDocumentItemsRequestSequence\)[\s\S]*?state\.documentItemsLoading=false/);
});

test('attachment review queue loader commits only the latest request while its workspace is active', () => {
  const loader = sourceFunction('loadCrmAttachmentReviewQueue', 'function renderCrmWorkspace');
  assert.match(loader, /requestSequence=\+\+crmAttachmentReviewQueueRequestSequence/);
  assert.match(loader, /requestSequence!==crmAttachmentReviewQueueRequestSequence\|\|crmState\.workspaceTab!=='documents'/);
  assert.match(loader, /if\(requestSequence===crmAttachmentReviewQueueRequestSequence&&crmState\.workspaceTab==='documents'\)review\.error/);
  assert.match(loader, /if\(requestSequence===crmAttachmentReviewQueueRequestSequence\)[\s\S]*?review\.loading = false/);
});
