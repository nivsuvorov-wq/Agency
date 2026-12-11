import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

function sourceBetween(start, end) {
  const from = app.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = app.indexOf(end, from);
  assert.notEqual(to, -1, `missing end marker: ${end}`);
  return app.slice(from, to);
}

test('lead record URL writes the selected tab only for a selected record', () => {
  const writer = sourceBetween('function writeCrmUrlState(', 'function readCrmUrlState()');
  assert.match(writer, /recordTab='details'/);
  assert.match(writer, /if\(recordId&&\['details','actions','timeline','matching','relations'\]\.includes\(recordTab\)\)params\.set\('crmRecordTab',recordTab\)/);
  assert.match(writer, /'crmRecordTab'/);
});

test('lead record URL restores only recognized tab identifiers', () => {
  const reader = sourceBetween('function readCrmUrlState()', 'function writeCrmWorkspaceUrlState');
  assert.match(reader, /params\.get\('crmRecordTab'\)/);
  assert.match(reader, /\['details','actions','timeline','matching','relations'\]\.includes/);
  assert.match(reader, /recordTab:null/);
});

test('record-tab restoration preserves manager and agent visibility boundaries', () => {
  const restore = sourceBetween('function restoreCrmWorkspaceUrlState(', 'async function crmRequest');
  assert.match(restore, /crmState\.user\?\.role==='agent'/);
  assert.match(restore, /\['details','actions','timeline','matching','relations'\]/);
  assert.match(restore, /\['details','actions','matching','relations'\]/);
});

test('tab navigation creates a browser-history entry and section navigation clears lead tab state', () => {
  const handler = sourceBetween("const recordTab = event.target.closest('[data-crm-record-tab]')", "if (event.target.closest('[data-crm-edit-details]'))");
  assert.match(handler, /writeCrmWorkspaceUrlState\(\)/);
  assert.match(handler, /renderCrmWorkspace\(\)/);
  assert.match(app, /'crmRecord','crmRecordTab'\]\.forEach\(key=>url\.searchParams\.delete\(key\)\)/);
});


test('deal document register UI is mounted on deal records and uses the approved manual workflow', () => {
  assert.match(app, /renderCrmDealDocumentRegister\(selected\)/);
  assert.match(app, /loadCrmDealDocumentItems\(recordId\)/);
  assert.match(app, /data-deal-document-create/);
  assert.match(app, /data-deal-document-transition/);
  assert.match(app, /data-deal-document-history/);
  assert.match(app, /data-deal-document-link/);
  assert.match(app, /needed:'Нужно получить',requested:'Запрошен',received:'Получен',handed_off:'Передан застройщику',acknowledged:'Застройщик подтвердил получение'/);
  assert.match(app, /delete createForm\.dataset\.idempotencyKey/);
  assert.match(app, /new Date\(data\.dueAt\+'T12:00:00\.000Z'\)\.toISOString\(\)/);
  assert.match(app, /Выберите…<\/option><option value="true">Обязательный/);
  assert.match(app, /KEY OS не проверяет юридическую достаточность/);
});
