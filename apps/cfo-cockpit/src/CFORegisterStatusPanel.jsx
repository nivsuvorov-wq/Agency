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
      <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-relaxed text-amber-100">
        Сводка рассчитана только по переданным строкам. Сам файл не подтверждает полноту выгрузки и завершённость сверки всего периода. До сверки с выпиской и первичными документами это рабочая выборка, а не окончательный финансовый отчёт.
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Движение денег</h3>
          {v.cash.hasConfirmedData ? (
            <>
              {metric("Поступления комиссии", v.cash.grossCommissionReceipts)}
              {metric("Прочие поступления", v.cash.otherInflows)}
              {v.cash.legacyCommissionRefundCount > 0 && (
                <>
                  {metric("Архивные операции старого типа — количество", v.cash.legacyCommissionRefundCount)}
                  {metric("Архивные операции старого типа — сумма", v.cash.legacyCommissionRefunds)}
                </>
              )}
              {metric("Выплаты агентам", v.cash.agentPayouts)}
              {metric("Оплаты расходов", v.cash.paidExpenses)}
              {metric("Налоговые платежи", v.cash.taxPayments)}
              {metric("Распределения собственнику", v.cash.ownerDistributions)}
              {metric("Прочие выплаты", v.cash.otherOutflows)}
              {metric("Внутренние переводы (не доход/расход)", v.cash.internalTransfersExcluded)}
              {metric("Начальный остаток", v.cash.openingBalance)}
              {metric("Чистое сверенное движение", v.cash.netCashMovement)}
              {metric("Остаток на конец", v.cash.closingBalance)}
            </>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-amber-200">
              Нет подтверждённых операций или начального остатка. Денежные показатели не рассчитаны; количество несверенных строк см. в блоке качества данных.
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Комиссия и дебиторка</h3>
          {v.deals.recordCount === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-amber-200">В реестре пока нет сделок. Комиссия и дебиторка не рассчитаны.</p>
          ) : (
            <>
              {v.deals.confirmedBasisCount === 0 && (
                <p className="mt-2 text-xs text-amber-200">Нет подтверждённых оснований комиссии. Сумма комиссии и дебиторка не рассчитываются.</p>
              )}
              {v.deals.confirmedExpectedCommission !== null && metric("Подтверждённая комиссия", v.deals.confirmedExpectedCommission)}
              {v.deals.hasConfirmedReceipts && metric("Получено по сделкам", v.deals.commissionReceivedToDate)}
              {v.deals.receivableTotal !== null
                ? metric("Дебиторка по проверенным сделкам", v.deals.receivableTotal)
                : <p className="py-2 text-xs text-amber-200">Дебиторка не рассчитана: нет подтверждённой базы либо есть сделки на проверке.</p>}
              {metric("Ожидают оплаты", v.deals.awaitingReceiptCount)}
              {metric("Без основания", v.deals.basisUnconfirmedCount)}
              {metric("Требуют проверки", v.deals.reviewCount)}
            </>
          )}
        </div>
        <div className="rounded-2xl border border-white/10 p-3">
          <h3 className="text-xs font-bold text-slate-300">Расходы и обязательства</h3>
          {v.expenses.periodRecordCount === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-amber-200">В выбранном периоде нет записей расходов. Это не подтверждение нулевых затрат.</p>
          ) : (
            <>
              {v.expenses.accruedInPeriod !== null
                ? metric("Подтверждённо начислено", v.expenses.accruedInPeriod)
                : <p className="py-2 text-xs text-slate-400">Нет подтверждённых начислений.</p>}
              {v.expenses.plannedInPeriod !== null && metric("Плановые расходы", v.expenses.plannedInPeriod)}
              {v.expenses.paidInPeriod !== null
                ? metric("Сверенные оплаты", v.expenses.paidInPeriod)
                : <p className="py-2 text-xs text-amber-200">Сумма оплат недоступна: нет подтверждённых оплат либо есть неразнесённые/несверенные операции.</p>}
              {v.expenses.outstandingAsOf !== null
                ? metric("Остаток подтверждённых обязательств", v.expenses.outstandingAsOf)
                : <p className="py-2 text-xs text-amber-200">Остаток обязательств не рассчитан: отсутствует подтверждённая база или есть исключения.</p>}
              {metric("Требуют проверки", v.expenses.reviewCount)}
            </>
          )}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 p-3 space-y-3">
        <div>
          <h3 className="text-xs font-bold text-slate-300">Накопительные обязательства перед агентами</h3>
          <p className="mt-1 text-xs text-slate-400">
            {v.agentCompensation.fromMonth && v.agentCompensation.throughMonth
              ? `Период начислений: ${v.agentCompensation.fromMonth} — ${v.agentCompensation.throughMonth}. Выплаты учитываются по фактической дате и указанному месяцу начисления.`
              : "Для расчёта нужен реестр агентов и дата среза."}
          </p>
        </div>
        {v.agentCompensation.status === "not_available" ? (
          <p className="text-xs text-amber-200">Реестр агентов не подключён либо дата среза не задана. Накопительные обязательства не рассчитываются.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><div className="text-xs text-slate-400">Начислено</div><strong className="text-sm text-slate-100">{money(v.agentCompensation.totalAccrued, currency)}</strong></div>
              <div><div className="text-xs text-slate-400">Выплачено</div><strong className="text-sm text-slate-100">{money(v.agentCompensation.totalPaid, currency)}</strong></div>
              <div><div className="text-xs text-slate-400">Остаток обязательства</div><strong className="text-sm text-slate-100">{money(v.agentCompensation.outstanding, currency)}</strong></div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-left text-slate-400"><th className="py-2">Агент</th><th className="py-2 text-right">Начислено</th><th className="py-2 text-right">Выплачено</th><th className="py-2 text-right">Остаток</th><th className="py-2 text-right">Статус</th></tr></thead>
                <tbody>
                  {v.agentCompensation.agents.map((agent) => (
                    <tr key={agent.agentId} className="border-t border-white/5">
                      <td className="py-2 text-slate-200">{agent.displayName || agent.agentId}</td>
                      <td className="py-2 text-right tabular-nums text-slate-300">{money(agent.totalAccrued, agent.currency)}</td>
                      <td className="py-2 text-right tabular-nums text-slate-300">{money(agent.totalPaid, agent.currency)}</td>
                      <td className="py-2 text-right tabular-nums text-slate-100">{money(agent.outstanding, agent.currency)}</td>
                      <td className={`py-2 text-right ${agent.status === "calculated" ? "text-emerald-300" : "text-amber-200"}`}>{agent.status === "calculated" ? "Рассчитан" : "Проверка"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {v.agentCompensation.reviewCount > 0 && <p className="text-xs text-amber-200">Есть агенты с неразрешёнными начислениями/выплатами либо валюты агентов не совпадают с валютой сводки. Итоговый остаток не показывается до проверки.</p>}
          </>
        )}
      </div>
      <div className="rounded-2xl border border-white/10 p-3">
        <h3 className="text-xs font-bold text-slate-300">Качество данных</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 text-xs text-slate-300">
          <span>Не сверено: {v.dataQuality.unreconciledMovementCount}</span>
          <span>Комиссии не разнесены: {v.dataQuality.unallocatedCommissionMovementCount}</span>
          <span>Архивные операции старого типа: {v.dataQuality.legacyCommissionRefundCount}</span>
          <span>Оплаты не разнесены: {v.dataQuality.unallocatedExpensePaymentCount}</span>
          <span>Валютные расхождения: {v.dataQuality.currencyMismatchMovementCount + v.dataQuality.currencyMismatchDealCount + v.dataQuality.currencyMismatchExpenseCount}</span>
        </div>
        <p className="mt-3 text-xs text-amber-200">ОПиУ, налог, чистая прибыль и маржинальность не рассчитываются до утверждения бухгалтерской методики и налогового режима.</p>
      </div>
    </section>
  );
}
