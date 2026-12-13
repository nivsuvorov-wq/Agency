import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const appSource = await readFile(resolve(here, '../public/app.js'), 'utf8');
const panelStart = appSource.indexOf('function renderCrmFinancePanel');
const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
assert.notEqual(panelStart, -1, 'finance panel must exist');
assert.notEqual(panelEnd, -1, 'finance panel must have a bounded source section');
const panel = appSource.slice(panelStart, panelEnd);

test('finance UI states that bank and cash execution happens outside KEY OS', () => {
  assert.match(panel, /Все платежи и переводы выполняются в банке или кассе вне KEY OS/);
  assert.match(panel, /KEY OS не отправляет деньги/);
  assert.match(panel, /Это не открывает банковский счёт/);
});

test('expense payments, agent payouts and internal transfers are recorded as completed facts', () => {
  assert.match(panel, /Записать факт оплаты/);
  assert.match(panel, /Записать факт выплаты/);
  assert.match(panel, /Записать состоявшийся перевод/);
  assert.match(panel, /Факт оплаты фиксируется отдельно после выполнения платежа в банке или кассе/);
  assert.match(panel, /Чтобы зафиксировать уже выполненный внутренний перевод/);
  assert.doesNotMatch(panel, />Оплатить<\/button>/);
  assert.doesNotMatch(panel, />Выплатить<\/button>/);
  assert.doesNotMatch(panel, />Провести перевод<\/button>/);
});

test('receipt capture is explicitly limited to funds already received', () => {
  assert.match(panel, /Фиксируйте только деньги, уже поступившие на банковский счёт/);
});
