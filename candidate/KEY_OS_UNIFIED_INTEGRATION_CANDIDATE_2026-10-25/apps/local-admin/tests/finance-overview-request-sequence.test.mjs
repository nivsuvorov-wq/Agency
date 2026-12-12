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
  assert.match(appSource, /finance: \{[\s\S]*?requestSequence: 0/);
  assert.match(appSource, /function invalidateCrmWorkspaceReadRequests\(nextSection\)[\s\S]*?finance\.requestSequence\+=1/);
});


test('account balance exceptions are labelled by their actual scope', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  assert.match(panel, /Движения вне подтверждённого остатка/);
  assert.match(panel, /не прибавляются к подтверждённым остаткам/);
  assert.match(panel, /До даты начального остатка/);
  assert.match(panel, /Валюта движения не совпадает со счётом/);
});

test('finance monetary display formats decimal strings without binary floating-point conversion', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  const formatterStart = panel.indexOf('const number=value=>{');
  assert.match(panel, /esc\(balanceData\.asOfDate\|\|'—'\)/);
  assert.notEqual(formatterStart, -1, 'finance decimal formatter must exist');
  assert.notEqual(formatterEnd, -1, 'finance decimal formatter must end before balance data');
  const formatter = panel.slice(formatterStart, formatterEnd);
  assert.match(formatter, /String\(value\?\?0\)/);
  assert.match(formatter, /match\[2\]\+fraction\.slice\(0,2\)/);
  assert.match(formatter, /fraction\[2\]>='5'/);
  assert.doesNotMatch(formatter, /Number\s*\(/);
  assert.doesNotMatch(formatter, /parseFloat|toLocaleString/);
});

test('account balance panel displays the read-model as-of date', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  assert.match(panel, /esc\\(balanceData\\.asOfDate\\|\\|'—'\\)/);
  assert.match(panel, /Срез на /);
});

test('period movement summary is explicitly distinguished from account cash balances', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  assert.match(panel, /Движения денег за период/);
  assert.match(panel, /не является остатком на счетах/);
  assert.match(panel, /Валюты не складываются/);
});

test('agent compensation panel explains and displays advances separately', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  assert.match(panel, /Аванс агенту/);
  assert.match(panel, /advance_amount/);
  assert.match(panel, /не автоматически созданный долг агента/);
});


test('agent compensation UI does not offer reversal flows or reserve prior payments for returns', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panel = appSource.slice(panelStart);
  assert.match(panel, /Исторический остаток/);
  assert.match(panel, /Доступно к выплате/);
  assert.match(panel, /payable_outstanding/);
  assert.doesNotMatch(panel, /Резерв возврата застройщику|pending_refund_reserve|Фактически возвращено|Оформить возврат/);
  assert.doesNotMatch(appSource, /data-finance-agent-payout-reversal-form|payout-reversals/);
});
