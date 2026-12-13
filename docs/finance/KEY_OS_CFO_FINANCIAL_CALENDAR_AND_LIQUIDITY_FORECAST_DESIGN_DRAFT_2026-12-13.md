# KEY OS — финансовый календарь CFO и прогноз денежной нагрузки

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME

## 1. Назначение

Финансовый календарь — управленческая панель планирования ликвидности и контроля обязательств. Он отвечает на вопросы: какие деньги доступны на выбранную дату; какие начисленные обязательства предстоят; что уже частично оплачено; какие поступления подтверждены, а какие только прогноз; где возможен кассовый разрыв; какая нагрузка ожидается по неделям и месяцам.

KEY OS не отправляет платежи, не распоряжается банковским счётом и не гарантирует поступление прогнозных сумм. Все денежные операции исполняются через банковскую систему. Календарь только читает учётные данные, сверяет и прогнозирует.

## 2. Разделение фактов и прогнозов

В календаре существуют четыре разные категории:

1. **Факт (actual):** банковское движение, импортированное и reconciled с доказательством. Используется в ДДС и фактическом остатке.
2. **Начисленное обязательство (accrued obligation):** признанная сумма к оплате с due date; это не банковское списание.
3. **Утверждённое/плановое обязательство (approved/planned commitment):** будущая управленческая нагрузка; не входит в accrued payable и не уменьшает фактический остаток.
4. **Ожидаемое поступление (forecast inflow):** предполагаемое будущее поступление с источником, датой и уровнем уверенности; не является доходом, дебиторкой или фактом ДДС.

Каждая сумма в UI имеет тип, источник, валюту, дату, статус и as-of timestamp. Нельзя визуально объединять факт и прогноз в одно число без отдельной расшифровки.

## 3. Основные экраны

### 3.1. CFO overview

Верхняя сводка показывает по каждой валюте и банковскому счёту отдельно:
- последний подтверждённый closing balance и дату;
- текущий расчётный баланс на as-of cutoff;
- reconciled inflows/outflows за период;
- accrued obligations outstanding;
- approved/planned commitments отдельно;
- прогнозные поступления отдельно;
- прогнозный cash balance по сценариям;
- ближайшие 7/14/30 дней с максимальной нагрузкой;
- количество overdue и review-required obligations;
- дату последнего импорта выписки и reconciliation.

Если opening/closing balance неизвестен, отображать null / not_available, а не 0. Нельзя объединять валюты без утверждённого FX-порядка. Нельзя объединять остатки разных банковских счетов без явной консолидации и проверки дубликатов.

### 3.2. Финансовый календарь

Режимы: день / неделя / месяц; горизонт выбирается пользователем. Для каждого периода показывать отдельными рядами:
- reconciled actual inflows;
- reconciled actual outflows;
- accrued obligations due;
- остаток accrued obligations после валидных reconciled allocations;
- approved commitments;
- planned commitments;
- forecast inflows с уровнем уверенности;
- ожидаемый net cash movement;
- прогнозный closing balance (только при валидном opening balance и достаточных данных).

Клик по агрегату открывает исходные записи и формулу суммы. Любой агрегат drill-down до obligation ID, movement ID, bank statement source ID, deal/campaign/agent references, evidence и audit trail.

### 3.3. Реестр ближайших платежей

Колонки:
- due date и overdue days;
- контрагент;
- obligation type и obligation period;
- исходная сумма/валюта;
- accrued amount;
- reconciled paid amount;
- outstanding amount;
- lifecycle status;
- settlement status;
- approval/evidence status;
- responsible owner;
- source document / month-close snapshot;
- review blockers.

Сортировка по due date, overdue, сумме, контрагенту, типу и ответственному. Фильтры для agent compensation, tax, rent/overhead, direct deal costs, marketing, supplier/other.

### 3.4. Поступления и ожидаемая ликвидность

Показывать:
- подтверждённые, но ещё не полученные contract receivables только при наличии отдельного канонического реестра/события права требования;
- вероятностные прогнозы из CRM только как прогноз, с явной моделью и статусом;
- поступления, основанные на подтверждённом договорном событии, но ещё не зачисленные в банк, отдельно от ожидаемых сделок;
- фактические reconciled receipts.

Не превращать lead, booking, signed deal, expected commission или invoice автоматически в cash inflow. Не дублировать одну и ту же комиссию в нескольких стадиях прогноза. У каждой прогнозной записи должен быть уникальный source ID и правила перехода между категориями.

## 4. Источники и правила включения

| Данные | Источник | Отображение |
|---|---|---|
| Фактический остаток | банковский account snapshot / выписка и reconciliation | actual, account + currency |
| Фактическое движение | key_finance_movements | actual только reconciled |
| Начисленное обязательство | canonical obligation register | accrued outstanding |
| Плановая нагрузка | approved/planned obligations и budget | commitment, отдельно |
| Вознаграждение агента | approved immutable month-close snapshot → canonical obligation | accrued only after approved snapshot workflow |
| Налоги | tax obligation с периодом и основанием | accrued tax liability; платёж отдельно |
| Маркетинг | canonical expense register + campaign allocation | expense obligation; оплата только по reconciled movement |
| Ожидаемая комиссия | commission basis + partner terms/recognition evidence | receivable/forecast только после утверждённой модели |
| CRM pipeline | сделки и стадии CRM | forecast scenario only, not cash fact |

Если источник отсутствует или связь неоднозначна, значение not_available / not_calculated с причиной. Не подставлять ноль и не строить фиктивный график.

## 5. Прогноз ликвидности

Прогноз рассчитывается по каждому account/currency ledger отдельно. Консолидированный прогноз разрешён только после утверждения FX-политики и правил внутрисчётных переводов.

Для периода t:

forecast_closing_balance[t] = opening_balance + reconciled_net_cash_after_cutoff + forecast_inflows[t] - forecast_outflows[t]

При этом:
- opening balance должен быть подтверждён на определённую дату;
- reconciled actual movements после cutoff включаются как фактические движения, а не прогноз;
- accrued obligation включается в ожидаемый outflow в due period только в пределах непогашенного остатка;
- approved/planned commitments показываются отдельными сценариями, пока они не стали accrued;
- forecast inflow включается только один раз и с явной confidence class;
- internal transfers консолидированно исключаются; внутри конкретного счёта отражаются как перевод между счетами;
- unreconciled movement не включается в actual; оно показывается отдельным pending/review слоем;
- если дата/сумма/валюта или opening balance неизвестны, соответствующий прогноз получает incomplete и не должен выглядеть точным.

### 5.1. Сценарии

Рекомендуются три параллельных сценария, не три разных набора фактов:

- **Base:** reconciled opening/actual, accrued obligations и forecast inflows с минимально достаточным подтверждением по утверждённой модели.
- **Conservative:** accrued obligations + обязательные/утверждённые commitments; forecast inflows исключаются или включаются только в более строгом evidence class.
- **Stress:** консервативный сценарий плюс owner-defined стрессовые предположения (задержка поступлений, рост/ускорение расходов). Любое предположение маркируется как scenario input, не факт.

Не придумывать проценты вероятности, коэффициенты конверсии или даты поступления. Пока модель поступлений не утверждена, base forecast inflows могут быть пустыми, а итоговый баланс — incomplete.

### 5.2. Риск кассового разрыва

Кассовый разрыв — прогнозный сигнал, а не финансовая проводка:
- прогнозный остаток ниже утверждённого минимального liquidity buffer;
- либо прогнозный остаток отрицателен;
- либо обязательства с due date не покрыты доступной подтверждённой ликвидностью в сценарии.

Минимальный buffer — настраиваемый owner-approved параметр отдельно по валюте/счёту. Если он не задан, система может показать отрицательный прогнозный баланс, но не должна объявлять нарушение буфера.

Сигнал раскрывает дату потенциального дефицита, сумму, обязательства, учтённые/исключённые поступления, неполные данные, сценарий и cutoff. Система не переносит due date, не отменяет обязательства, не удерживает агентские выплаты и не запускает платежи.

## 6. Правила исключения двойного счёта

1. Один банковский movement учитывается один раз в actual cash.
2. Внутренний перевод имеет парные строки и не создаёт консолидированный inflow/outflow.
3. Один obligation отражается как outstanding, а его reconciled payment allocation уменьшает остаток; нельзя прибавлять payment к outflow дважды.
4. Accrued expense в P&L и его выплата в ДДС — разные представления одного процесса, не суммировать их в одном «расходе».
5. Agent compensation accrual и agent payout не являются двумя расходами P&L.
6. Маркетинговый spend, allocation к expense и банковская оплата — не три самостоятельных расхода.
7. Forecast commission не может повторять actual commission receipt.
8. Несверенные движения не уменьшают obligation outstanding и не входят в reconciled actual cash.
9. Один forecast source ID не может одновременно существовать в двух активных категориях прогноза.
10. Разные валюты не складываются.

## 7. As-of, cutoff и пересчёт

Каждый отчёт показывает as-of date/time и timezone, последний импортированный statement date, последний reconciled movement timestamp, account/currency scope, horizon, scenario, forecast model/version, список включённых source IDs, blockers и excluded items.

Поздняя выписка может изменить текущую картину после импорта/reconciliation, но не должна молча менять ранее опубликованный snapshot. Сохранённые прогнозные снимки версионируются; пересчёт создаёт новую версию с причиной и автором. Исторические bank movements не меняются.

## 8. Сигналы и приоритеты CFO

Приоритетные очереди:
1. overdue accrued obligations;
2. due within 7 days;
3. cash shortfall within 30 days;
4. unallocated reconciled outflows;
5. unreconciled bank movements;
6. approved commitments with no funding coverage;
7. missing evidence / missing approval / unknown counterparty;
8. agent month-close or payout allocation review;
9. tax deadlines with missing obligation/evidence;
10. stale bank statement / missing account balance.

Каждая карточка содержит ссылку на исходные данные и ответственного. Приоритет зависит от реального статуса и порога, не от размера суммы сам по себе.

## 9. Доступ и аудит

- CFO/owner: агрегаты и полный drill-down в рамках разрешений.
- Finance manager: подготовка obligations, календарь и сверка согласно полномочиям.
- Approver: очередь утверждения и связанные доказательства.
- Reconciler: импорт/сверка фактических движений и allocation workflow; не может менять факты банка.
- Agent: только разрешённая персональная информация о собственном начислении/выплатах.
- Просмотр/экспорт чувствительных финансовых данных и изменения прогнозных параметров проходят через server-side access policy и audit trail.
- Реальные банковские выписки/персональные документы не хранятся в Git; оригиналы — в защищённом storage.

## 10. Acceptance scenarios (для будущих тестов; NOT RUN)

1. Unknown opening balance не превращается в ноль и блокирует точный closing forecast.
2. Actual cash учитывает только reconciled movements.
3. Unreconciled movement отображается в pending queue и не входит в actual balance.
4. Internal transfers исключаются из consolidated cash flow.
5. Accrued obligation попадает в due bucket по due date за вычетом reconciled allocations.
6. Approved/planned commitments не показываются как accrued payable.
7. Partial payment уменьшает outstanding только после reconciliation и валидного allocation.
8. Несверенная выплата не уменьшает outstanding.
9. Forecast inflow не считается actual income/cash.
10. Forecast inflow с одним source ID не дублируется между стадиями.
11. Разные валюты не агрегируются без approved FX policy.
12. Overdue и liquidity shortfall вычисляются на одном as-of cutoff.
13. Scenario assumptions видны и не маскируются под факты.
14. Late statement создаёт новую snapshot version, не переписывает старую.
15. Marketing spend/expense/payment не учитываются трижды.
16. Agent accrual и payout не удваивают P&L expense.
17. Calendar UI не инициирует платежи и не меняет обязательства автоматически.

## 11. Owner decisions

1. Утвердить базовые горизонты: 7/14/30/90 дней или иной набор.
2. Утвердить минимальный liquidity buffer отдельно по валютам/счетам.
3. Утвердить сценарные классы forecast inflow и их доказательную базу.
4. Решить, нужен ли отдельный canonical receivable register до появления прогноза комиссии.
5. Утвердить периодичность импорта выписок и требования к freshness.
6. Определить timezone и правило cut-off для закрытия дня/месяца.
7. Утвердить роли CFO/finance manager/approver/reconciler/agent и экспортные права.
8. Утвердить хранение immutable forecast snapshots и срок хранения.

## 12. Статус и запреты

Документ — проект аналитического интерфейса и прогноза, не бухгалтерская/налоговая политика и не платёжная система. До owner approval не добавлять схему, API, runtime или UI. Не создавать искусственные opening balances, probability percentages, receivables или liquidity buffers. Не запускать миграции, SQL, тесты, Actions, PostgreSQL, браузер, сервер или deployment без отдельного разрешения.

Все банковские операции исполняются в банковской системе. KEY OS не инициирует, не планирует, не подписывает и не отправляет платежи. Проведённые денежные движения неизменяемы; никаких возвратов, сторно, отмен или редактирования. Реальный обратный денежный поток — отдельное независимое движение.
