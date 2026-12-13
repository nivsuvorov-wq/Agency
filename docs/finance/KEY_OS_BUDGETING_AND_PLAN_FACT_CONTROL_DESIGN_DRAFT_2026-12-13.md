# KEY OS — бюджетирование, план-факт и контроль отклонений

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME

## 1. Назначение

Единая система бюджетирования должна позволять собственнику и руководителям планировать доходы, расходы и денежную нагрузку; распределять бюджеты по агентству, подразделениям, направлениям, сотрудникам как ответственным владельцам и маркетинговым каналам/кампаниям; сравнивать план с фактическим исполнением; видеть отклонения и прогноз до конца периода; утверждать бюджеты и контролируемые изменения.

Бюджет — управленческий лимит/план, не банковский счёт, не обязательство, не проводка и не разрешение на платёж. Все платежи исполняются через банковскую систему. KEY OS не блокирует и не инициирует банковские операции.

## 2. Каноническая модель

Не создавать отдельные независимые бюджеты для каждого экрана. Один canonical budget plan содержит версионируемые budget lines и измерения:
- период и периодичность: год / квартал / месяц;
- организационный уровень: agency / department / business line / team;
- cost center / budget owner;
- budget article: revenue, direct deal cost, agent compensation, marketing, payroll/people cost, rent/overhead, tax, equipment/capex, other;
- контрагент/ответственный при необходимости;
- campaign/channel/marketing source, если применимо;
- deal/project reference, если применимо;
- currency;
- planned amount;
- accounting basis;
- optional cash timing;
- scenario and assumptions;
- evidence/rationale and owner.

Сотрудник в бюджете — прежде всего ответственный владелец лимита или центра затрат, а не отдельный «мини-баланс» сотрудника. Персональные зарплаты/компенсации должны иметь ограниченный доступ; для общего CFO обзора — агрегаты по подразделению и статье. Индивидуальный бюджет сотрудника не означает удержание зарплаты или автоматическое изменение агентского вознаграждения.

## 3. Типы бюджетов и раздельные основы

Бюджетная модель различает:
1. **Operating budget / P&L plan:** план признанных доходов и расходов по утверждённой management recognition policy.
2. **Cash budget:** планируемые поступления и выплаты по ожидаемым датам движения денег.
3. **Commitment budget:** approved/planned obligations и ожидаемые договорные обязательства.
4. **Marketing budget:** часть operating/cash budget по каналам и кампаниям, связанная с canonical expense register.
5. **Revenue/pipeline forecast:** ожидаемые сделки/комиссии как сценарный прогноз, не earned revenue и не cash receipt.
6. **Capex/investment budget:** отдельная категория, не смешивать автоматически с текущими P&L расходами.

Бюджетная строка явно указывает basis: recognized_pnl, cash, commitment или forecast. Нельзя сравнивать accrual P&L budget только с банковскими платежами и называть это P&L plan-fact. Если actual basis недоступен, показывать not_comparable с причиной.

## 4. Иерархия и отсутствие двойного счёта

Рекомендуемая иерархия:

Agency → Department → Team / Business line → Cost center → Budget owner → Budget article → Campaign / Channel / Project.

Не каждая строка обязана иметь все измерения. У каждой суммы один canonical budget line ID и один leaf-level owner/cost center. Суммы родительских узлов вычисляются из дочерних строк; нельзя вводить родительский лимит и одновременно суммировать его вместе с распределёнными дочерними лимитами.

Правила:
- дочерняя детализация является распределением родительского лимита, а не дополнительным бюджетом;
- нераспределённый остаток показывается как unallocated;
- бюджет отдела и бюджет сотрудника не суммируются повторно, если второй — детализация первого;
- маркетинговая кампания/канал может быть подстрокой marketing cost center, но не второй независимой суммой;
- shared costs остаются unallocated или распределяются только по утверждённому драйверу; автоматическая пропорция по лидам/выручке запрещена без политики;
- одна actual transaction может быть связана с бюджетной строкой/несколькими распределениями только через явную auditable allocation, не через fuzzy matching.

## 5. Жизненный цикл бюджета и версии

Состояния бюджетного плана:
- draft — редактируемая подготовка;
- submitted — передан на утверждение;
- approved — утверждённая неизменяемая версия;
- active — версия, используемая для текущего plan-fact;
- closed — период закрыт; версия остаётся доступной для истории;
- superseded — заменена новой версией, но не удалена.

Workflow:
1. Создать новый draft для периода/сценария.
2. Задать статьи, cost centers, owners, валюты, basis и допущения.
3. Проверить суммы и распределения: дочерние суммы не дублируют родительский envelope; незаполненные строки видимы.
4. Отправить на approval.
5. Независимый approver утверждает версию и фиксирует actor/time/reason.
6. Утверждённая версия активируется на период.
7. Изменения после утверждения создают новую version/reforecast с audit trail; опубликованная версия не переписывается.
8. В закрытом периоде сохраняется первоначальный approved budget и все утверждённые revisions.

Нельзя незаметно менять approved plan задним числом. Версии сравниваются как original budget, latest approved budget и forecast at close.

## 6. Plan-fact и показатели отклонений

Для каждой budget line и периода показывать:
- original approved budget;
- latest approved budget;
- actual recognized P&L (только если recognition policy и данные готовы);
- actual reconciled cash;
- accrued obligations;
- approved/planned commitments;
- forecast at completion / latest estimate;
- unallocated actual;
- variance amount and percent;
- remaining budget;
- data completeness / comparability status.

Формулы только при совпадающих basis, currency, scope и period:
- variance = comparable_actual − approved_budget;
- variance_pct = variance / abs(approved_budget) × 100, если бюджет не нулевой;
- remaining = approved_budget − comparable_actual;
- forecast_variance = forecast_at_completion − approved_budget.

Для расходов превышение actual над budget — unfavorable; для доходов направление оценки обратное. UI показывает знак и смысл отклонения, а не только красное/зелёное число.

Если budget = 0, actual отсутствует, basis несовместим, валюта отличается, период не закрыт или attribution неполная — не выдавать процент/сводный KPI; показывать not_comparable / not_calculated и причину. Нельзя делить на ноль и нельзя считать отсутствующие данные нулём.

### 6.1. Прогноз до конца периода

Forecast at completion — отдельная оценка, а не факт:
- actual-to-date;
- remaining expected obligations/commitments;
- approved recurring items;
- forecast inputs с source ID и assumptions;
- seasonality/conversion только если модель утверждена.

Показывать сценарий, версию, cutoff, автора и confidence class. Не выдумывать probability percentages или автоматические тренды без истории/валидации.

## 7. Маркетинговое бюджетирование

Маркетинговая аналитика связывает:

Budget line → Channel/Campaign → canonical marketing spend → expense allocation → accrued canonical expense → reconciled bank movement → approved attribution → deal contribution.

Правила:
- бюджет канала/кампании — лимит/план, не факт расхода;
- запись marketing spend — учётный факт/запрос расхода, но не подтверждение оплаты;
- распределение spend к canonical expense не является оплатой;
- расход становится фактическим cash spend только после reconciled bank movement;
- P&L marketing expense требует approved recognition policy;
- расход, не распределённый на кампанию, остаётся unallocated;
- нельзя автоматически распределять marketing expense по лидам, сделкам, кликам или валовой комиссии;
- бюджет/факт канала не доказывает ROMI;
- ROMI остаётся not_calculated до утверждённой атрибуции, recognition basis, полной contribution margin, expense allocation и maturity.

Отчёты показывают approved budget per channel/campaign, recorded spend, accrued marketing expense, reconciled marketing cash, remaining approved budget, variance on comparable basis, CPL с чётким spend basis и ROMI только при полном прохождении gates.

## 8. Бюджет агентского вознаграждения и персонала

- План агентских комиссий — forecast/commitment, не начисление.
- Фактическое начисление агента появляется только из approved immutable month-close snapshot и canonical obligation.
- Выплата — отдельное reconciled bank movement, не повторный расход P&L.
- Гарантия и компенсации бюджета персонала показываются в разрешённой агрегации; индивидуальные значения доступны только уполномоченным ролям.
- Budget owner может контролировать расходы команды, но не менять утверждённую комиссионную политику и не уменьшать начисление агента бюджетным лимитом.
- Перерасход бюджета не отменяет реальное обязательство и не даёт права задерживать/удерживать уже причитающуюся выплату.

## 9. Бюджетные контроли и workflow отклонений

Система поддерживает warning thresholds, approval-required reallocation, overspend review, unallocated actual queue, missing budget line/owner, commitment exceeding remaining budget, stale forecast и period-close review.

Бюджетный лимит — управленческий контроль, не техническая блокировка банковской операции. Если расход превышает бюджет, KEY OS:
1. фиксирует факт/обязательство без искажения;
2. показывает размер и причину отклонения;
3. создаёт задачу на review/approval дополнительного бюджета;
4. сохраняет исходную и новую версии плана.

Не запрещает регистрировать уже проведённый банковский факт и не меняет его.

## 10. Интерфейс

### CFO dashboard
Approved budget vs actual vs forecast; расходы/доходы по месяцам; остаток бюджета; отклонения и причины; cash commitments; маркетинговая эффективность только в разрешённых пределах; фильтры по периоду, валюте, подразделению, cost center, владельцу, статье и каналу.

### Department / team view
Лимит подразделения; распределение по статьям и владельцам; actual/commitment/forecast; перерасход и unallocated; approvals pending.

### Employee / budget owner view
Собственные управляемые лимиты и статьи; обязательства, созданные владельцем; remaining/variance; approvals and review tasks. Данные о зарплатах, выплатах другим сотрудникам и агентских комиссиях скрыты по RBAC, кроме уполномоченных ролей.

### Marketing view
Channel/campaign budget; recorded/accrued/reconciled spend separately; campaign funnel; attribution coverage; spend basis; ROMI gate status.

## 11. Источники и интеграции

Бюджет не становится вторым источником фактов. Он ссылается на:
- canonical obligation register для commitments/accruals;
- bank movements и reconciliation для actual cash;
- management recognition policy для P&L actual;
- immutable agent month-close snapshots для агентских accruals;
- marketing spend + expense allocations + reviewed attribution;
- CRM pipeline для forecast only;
- approved budget versions для plan.

Не создавать отдельные реестры «плановых платежей», «маркетинговых бюджетов» и «зарплатных обязательств», дублирующие canonical obligations. Плановые строки не создают fake expense/payable/movement.

## 12. Acceptance scenarios (для будущих тестов; NOT RUN)

1. Approved budget version immutable; revision creates a new version.
2. Parent and child budget allocations are not double-counted.
3. Unallocated envelope is visible and not silently distributed.
4. Actual cash compares only with cash-basis budget.
5. P&L actual compares only after approved recognition policy.
6. Accrued obligations and reconciled cash appear in separate columns.
7. Marketing spend allocation does not mark expense paid.
8. Campaign budget is not mistaken for actual spend or ROMI.
9. Agent budget forecast does not create agent payable.
10. Approved month-close snapshot is required for agent compensation accrual.
11. Budget overrun creates review signal, not movement cancellation or payment block.
12. Zero budget does not produce divide-by-zero variance percent.
13. Missing actual is not treated as zero.
14. Different currencies are not aggregated without FX policy.
15. Employee view cannot access other employees' compensation.
16. One transaction is not counted in both parent and child budgets.
17. Reforecast retains original budget and records actor/reason/cutoff.
18. Closed-period history remains reproducible.
19. Shared costs remain unallocated until approved driver exists.
20. ROMI remains not_calculated when attribution or margin gates are incomplete.

## 13. Owner decisions

1. Утвердить бюджетный цикл: годовой baseline + квартальные revisions + monthly phasing или иной порядок.
2. Утвердить оргструктуру: подразделения, команды, cost centers и владельцы.
3. Утвердить валюты и FX policy.
4. Определить, кто утверждает бюджет агентства, подразделения, маркетинговые каналы и reallocation.
5. Утвердить лимиты/пороги предупреждений и approval-required overspend.
6. Утвердить basis для каждой статьи: P&L, cash, commitment, forecast.
7. Утвердить правила распределения shared overhead.
8. Утвердить доступ к индивидуальным компенсациям и персональным бюджетам.
9. Утвердить связь с campaign attribution и maturity window; до этого ROMI закрыт.
10. Утвердить хранение immutable budget versions и закрытие периодов.

## 14. Статус и запреты

Документ — проект управленческого бюджетирования, не бухгалтерская/налоговая политика и не разрешение на schema/API/runtime implementation. До owner approval не добавлять таблицы, API, UI или блокирующие контроли. Не превращать бюджет в обязательство, факт платежа, payroll rule или payment rail. Не создавать fake obligations/movements, не менять historical facts и не запускать миграции, SQL, тесты, Actions, PostgreSQL, runtime, browser или deployment без отдельного разрешения.

Все денежные операции проводятся через банковскую систему. KEY OS контролирует план, учёт, сверку, аналитику и прогноз. Проведённые движения неизменяемы: никаких возвратов, сторно, отмен, удаления или редактирования. Реальный обратный поток — отдельное независимое движение.
