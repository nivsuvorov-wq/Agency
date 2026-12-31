import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');

test('lead status controls expose only the approved operational transition graph', () => {
  assert.match(source, /\['new', 'in_progress', 'closed'\]\.includes\(selected\.status\)/);
  assert.match(source, /selected\.status === 'new' \? 'in_progress' : selected\.status === 'in_progress' \? 'closed'/);
  assert.match(source, /selected\.status === 'closed'/);
  assert.match(source, /manager \? 'in_progress' : ''/);
  assert.match(source, /crmLeadStatusForm/);
  assert.match(source, /expectedLifecycleVersion: version/);
});

test('lead close and reopen require explicit reasons and preserve qualification separation', () => {
  assert.match(source, /reasonRequired = nextStatus === 'closed' \|\| selected\.status === 'closed'/);
  assert.match(source, /status === 'closed' \|\| currentStatus === 'closed'/);
  assert.match(source, /Квалификация и коммерческий результат не меняются/);
  assert.match(source, /Закрытие невозможно, пока у лида есть открытые задачи/);
});

test('status changes use the Event Core PATCH route and refresh canonical CRM state', () => {
  assert.match(source, /\/api\/crm\/leads\/.*\/status/);
  assert.match(source, /method: 'PATCH'/);
  assert.match(source, /await loadCrmWorkspace\(\)/);
});


test('manager lead workspace exposes deal creation without implying inventory reservation', () => {
  assert.match(source, /crmCreateDealForm/);
  assert.match(source, /Создать сделку/);
  assert.match(source, /\/api\/crm\/leads\/.*\/deals/);
  assert.match(source, /доступность объекта не меняется/);
});
