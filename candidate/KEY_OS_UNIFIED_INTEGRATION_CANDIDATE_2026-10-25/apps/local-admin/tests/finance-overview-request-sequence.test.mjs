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
  const formatterEnd = panel.indexOf('const balanceData=', formatterStart);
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
  assert.match(panel, /Подтверждено сверкой/);
  assert.match(panel, /до закрытия месяца не учтены все ретроактивные условия/);
  assert.doesNotMatch(panel, /Резерв возврата застройщику|pending_refund_reserve|Фактически возвращено|Оформить возврат/);
  assert.doesNotMatch(appSource, /data-finance-agent-payout-reversal-form|payout-reversals/);
});


test('executive finance summary separates account balances, period cash flow and obligations', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /Управленческая сводка/);
  assert.match(panel, /Подтверждённые остатки/);
  assert.match(panel, /Денежный поток за период/);
  assert.match(panel, /Внутренние переводы — отдельно/);
  assert.match(panel, /Сумма зарегистрированных сторон/);
  assert.match(panel, /Начисленные обязательства перед контрагентами/);
  assert.match(panel, /Контроль агентских расчётов — предварительно/);
  assert.match(panel, /Итоги агентских расчётов накопительные по всей доступной истории/);
  assert.match(panel, /Агентские расчёты — накопительно \\(предварительно\\)/);
  assert.match(panel, /Накопительные суммы рассчитаны по всем учтённым движениям на дату загрузки/);
  assert.match(panel, /не относятся к периоду ДДС выше/);
  assert.match(panel, /Валюта не суммируется|Валюты не суммируются/);
});

test('executive cash-flow totals use exact decimal aggregation and never combine currencies', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /const sumMoney=values=>/);
  assert.match(panel, /BigInt\(match\[2\]\)/);
  assert.match(panel, /movementCurrencies=currencyCodes/);
  assert.match(panel, /Сверенные внешние поступления и расходы/);
  assert.match(panel, /Сверенные внешние списания/);
  assert.match(panel, /sumMoney\(\[inflow,'-'\+outflow\]\)/);
});

test('expense obligation totals are hidden when the expense register is truncated', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /expenseSummaryComplete=state\.loadedSections\?\.expenses===true&&!state\.pagination\.expenses\.hasMore/);
  assert.match(panel, /Полный реестр расходов не загружен/);
  assert.match(panel, /Ожидает сверки/);
  assert.match(panel, /pending_payment_total/);
});

test('agent summary distinguishes historical outstanding from currently payable amount', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /Исторический остаток/);
  assert.match(panel, /Доступно к выплате/);
  assert.match(panel, /payable_outstanding/);
  assert.match(panel, /Подтверждено сверкой/);
  assert.match(panel, /до закрытия месяца не учтены все ретроактивные условия/);
});


test('cash summary preserves unavailable aggregates instead of rendering fabricated zeroes', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  const cashStart = panel.indexOf('const periodCashRows=movementCurrencies.map');
  const cashEnd = panel.indexOf('const transferRows=', cashStart);
  assert.notEqual(cashStart, -1);
  assert.notEqual(cashEnd, -1);
  const cash = panel.slice(cashStart, cashEnd);
  assert.match(cash, /const inflow=amount\('inflow','reconciled'\),outflow=amount\('outflow','reconciled'\);/);
  assert.doesNotMatch(cash, /amount\('inflow','reconciled'\)\s*\|\|\s*'0/);
  assert.doesNotMatch(cash, /amount\('outflow','reconciled'\)\s*\|\|\s*'0/);
  assert.match(panel, /const amountText=value=>value==null\?'—':number\(value\);/);
});


test('agent payout history labels actual movement date separately from compensation month', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /Дата фактической выплаты/);
  assert.match(panel, /Месяц вознаграждения/);
  assert.match(panel, /x\.movement_date/);
  assert.match(panel, /x\.compensation_month/);
});


test('agent management summary renders cumulative month-end balances with cash-date and reconciliation basis', () => {
  const panelStart = appSource.indexOf('function renderCrmFinancePanel');
  const panelEnd = appSource.indexOf('\nasync function createBuyerNoShowRecontactTask', panelStart);
  const panel = appSource.slice(panelStart, panelEnd);
  assert.match(panel, /История агентских начислений и выплат по месяцам/);
  assert.match(panel, /x\.as_of_date/);
  assert.match(panel, /x\.earned_to_date/);
  assert.match(panel, /x\.reconciled_payouts_to_date/);
  assert.match(panel, /x\.pending_reconciliation_payouts_to_date/);
  assert.match(panel, /x\.provisional_available_under_current_evidence_state/);
  assert.match(panel, /x\.recorded_history_difference/);
  assert.match(panel, /x\.balance_status==='not_available'/);
  assert.match(panel, /x\.outstanding_as_of==null\?'—':amountText\(x\.outstanding_as_of\)/);
  assert.match(panel, /<th>Статус остатка<\/th><th>Значение подтверждённого остатка<\/th>/);
  assert.match(panel, /Не рассчитан: нет подтверждённого входящего остатка/);
  assert.match(panel, /полнота исторических записей и входящий остаток пока не подтверждены/);
  assert.match(appSource, /Array\.isArray\(value\?\.balancesByMonth\)/);
  assert.match(appSource, /state\.compensationBalancesByMonth=Array\.isArray\(value\.balancesByMonth\)/);
});
