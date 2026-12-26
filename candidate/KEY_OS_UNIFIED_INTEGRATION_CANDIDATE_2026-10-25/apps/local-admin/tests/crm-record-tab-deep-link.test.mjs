import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const renderStart = app.indexOf('function renderCrmWorkspace() {');
const renderEnd = app.indexOf('function ', renderStart + 10);
assert.ok(renderStart >= 0 && renderEnd > renderStart, 'first-slice CRM renderer must exist');
const renderer = app.slice(renderStart, renderEnd);

test('first-slice lead selection updates the selected record and renders its detail', () => {
  assert.match(renderer, /data-crm-open=/);
  assert.match(app, /const open = event\.target\.closest\('\[data-crm-open\]'\)/);
  assert.match(app, /crmState\.selectedLeadId = open\.dataset\.crmOpen; renderCrmWorkspace\(\)/);
});

test('manager lead detail never projects customer contact fields', () => {
  assert.match(renderer, /manager \? 'Контактные данные доступны ответственному агенту'/);
  assert.match(renderer, /manager\s*\?\s*'<div><dt>Контактные данные<\/dt><dd>Доступны ответственному агенту<\/dd><\/div>'/);
  assert.match(renderer, /esc\(selected\.contact_name/);
  assert.match(renderer, /esc\(selected\.contact_phone/);
  assert.match(renderer, /esc\(selected\.contact_email/);
});

test('agent lead detail exposes the interaction and next-task form while manager detail is read-only', () => {
  assert.match(renderer, /if \(agent\) interaction = '<form id="crmInteractionForm"/);
  assert.match(renderer, /Менеджерский режим: просмотр лидов/);
  assert.match(renderer, /Следующая задача/);
  assert.match(renderer, /Взаимодействие и выбранный результат сохраняются одной транзакцией Event Core/);
  assert.match(renderer, /причина её отсутствия обязательна/);
  assert.match(renderer, /noNextActionReason/);
});

test('record tabs and deep-link state remain outside the first-ten-agent MVP UI', () => {
  assert.doesNotMatch(app, /data-crm-record-tab/);
  assert.doesNotMatch(app, /crmRecordTab/);
  assert.doesNotMatch(app, /writeCrmUrlState\(/);
});
