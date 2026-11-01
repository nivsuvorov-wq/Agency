import React, { useMemo } from "react";
import { calculateCfoCockpitViewModel } from "./financeViewModel.mjs";

const money = (value, currency) => value == null
  ? "—"
  : `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value)} ${currency}`;

export default function CFORegisterStatusPanel({ registers = null, from, to, asOf = to, currency = "RUB" }) {
  const result = useMemo(() => {
    if (!registers) return { status: "not_connected", view: null };
    try {
      return { status: "ready", view: calculateCfoCockpitViewModel({ registers, from, to, asOf, currency }) };
    } catch {
      return { status: "invalid", view: null };
    }
  }, [registers, from, to, asOf, currency]);

  if (result.status === "not_connected") return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-4 space-y-2" aria-live="polite">
      <div className="text-sm font-bold text-white">Фактические финансовые данные не подключены</div>
      <p className="text-xs leading-relaxed text-slate-300">Канонические реестры сделок, движения денег и расходов пока не загружены. Исторические показатели ниже остаются демонстрационными и не являются отчётностью агентства.</p>
    </section>
  );

  if (result.status === "invalid") return (
    <section className="rounded-3xl border border-red-400/20 bg-red-400/5 p-4 space-y-2" aria-live="polite">
      <div className="text-sm font-bold text-red-200">Финансовая сводка требует проверки</div>
      <p className="text-xs text-slate-300">Структура реестров, документы, обязательные поля или сверка не прошли проверку. Неполные данные не подменяются нулями.</p>
    </section>
  );

  const v = result.view;
  const metric = (label, value) => (
    <div className="flex justify-between gap-3 border-b border-white/5 py-2 text-xs">
      <span className="text-slate-400">{label}</span>
      <strong className="text-slate-100 tabular-nums">{typeof value === "number" ? money(value, currency) : value ?? "—"}</strong>
    </div>
  );

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-4 space-y-4" aria-live="polite">
      <div>
        <h2 className="text-sm font-bold text-white">Финансовые данные из реестров</h2>
        <p className="mt-1 text-xs text-slate-400">ДДС отдельно от комиссии, дебиторки и обязательств</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Движение денег</h3>
          {metric("Комиссия Gross", v.cash.grossCommissionReceipts)}
          {metric("Возвраты", v.cash.commissionRefunds)}
          {metric("Комиссия net", v.cash.netCommissionReceipts)}
          {metric("Выплаты агентам", v.cash.agentPayouts)}
          {metric("Оплаченные расходы", v.cash.paidExpenses)}
          {metric("Чистое движение", v.cash.netCashMovement)}
          {metric("Остаток на конец", v.cash.closingBalance)}
        </div>
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Комиссия и дебиторка</h3>
          {metric("Подтверждённая комиссия", v.deals.confirmedExpectedCommission)}
          {metric("Получено net", v.deals.netCommissionReceivedToDate)}
          {metric("Дебиторка", v.deals.receivableTotal)}
          {metric("Ожидают оплаты", v.deals.awaitingReceiptCount)}
          {metric("Без основания", v.deals.basisUnconfirmedCount)}
          {metric("Требуют проверки", v.deals.reviewCount)}
        </div>
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Расходы и обязательства</h3>
          {metric("Начислено", v.expenses.accruedInPeriod)}
          {metric("План", v.expenses.plannedInPeriod)}
          {metric("Оплачено", v.expenses.paidInPeriod)}
          {metric("Остаток обязательств", v.expenses.outstandingAsOf)}
          {metric("Требуют проверки", v.expenses.reviewCount)}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 p-3">
        <h3 className="text-xs font-bold text-slate-300">Качество данных</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs text-slate-300">
          <span>Не сверено: {v.dataQuality.unreconciledMovementCount}</span>
          <span>Комиссии не разнесены: {v.dataQuality.unallocatedCommissionMovementCount}</span>
          <span>Оплаты не разнесены: {v.dataQuality.unallocatedExpensePaymentCount}</span>
          <span>Валютные расхождения: {v.dataQuality.currencyMismatchMovementCount + v.dataQuality.currencyMismatchDealCount + v.dataQuality.currencyMismatchExpenseCount}</span>
        </div>
        <p className="mt-3 text-xs text-amber-200">ОПиУ, налог, чистая прибыль и маржинальность не рассчитываются до утверждения бухгалтерской методики и налогового режима.</p>
      </div>
    </section>
  );
}
