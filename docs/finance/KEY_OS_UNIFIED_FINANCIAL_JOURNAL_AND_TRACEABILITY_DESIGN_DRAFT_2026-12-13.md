# KEY OS — единый финансовый журнал и сквозная финансовая прослеживаемость

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA, API OR RUNTIME  
**Пакет:** WP-0.4by  
**Связанные документы:** `CFO_COCKPIT_DATA_CONTRACT.md`; `KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md`; `KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md`; `KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md`; `KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md`; `KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md`.

## 1. Цель и главное архитектурное решение

Создать для CFO, руководителя и уполномоченных сотрудников единый навигационный и аналитический слой, который позволяет проследить финансовую историю от первичного бизнес-события до обязательства, банковского движения, сверки, управленческого признания и итогового отчёта.

**Единый финансовый журнал — это read-only проекция связанных канонических фактов и событий, а не новая таблица, куда копируются суммы из всех реестров.**

Канонические источники остаются раздельными:
- CRM deal/lead/contact и история владения;
- commission basis, partner terms и evidence;
- reconciled/unreconciled `key_finance_movements`;
- canonical obligation register (сейчас expense-specific `key_finance_expenses`, целевая типизация требует owner approval);
- immutable agent month-close snapshot (проект);
- append-only settlement allocations (проект);
- marketing spend entries, expense allocations, campaign registry и reviewed UTM mapping;
- bank statement import batches/lines/provenance (проект);
- versioned budgets и forecast snapshots (проекты);
- утверждённые recognition/attribution/FX policies.

Журнал не является statutory general ledger, бухгалтерским планом счетов, вторым реестром платежей или новым источником денежной истины. Он не меняет первичные записи и не исполняет банковские операции.

## 2. Что подтверждено чтением текущего candidate source

Статически прочитаны:
- `apps/event-core/server/src/finance-read-model.mjs`;
- `apps/event-core/server/src/finance-repository.mjs`;
- `apps/event-core/server/src/crm-marketing-analytics-repository.mjs`;
- migration `012_finance_core.sql`;
- актуальные finance/CFO design contracts.

Подтверждённое состояние:
1. `getOverview` агрегирует движения по валюте/направлению/reconciliation status, расходы по статусу/cost class и commission bases по подтверждённости/evidence. Это не сквозная лента событий.
2. `getCfoSnapshot` экспортирует наборы agents, deals, movements и expenses. В snapshot нет канонического набора campaign/spend, bank statement import evidence, obligation lifecycle events, settlement allocations, approved month-close snapshots, budget versions или P&L recognition events.
3. `getDealFinance` объединяет commission basis/evidence, расходы по deal_id и движения по deal_id либо expense_id. Он не строит полный cross-entity graph и не включает все связанные marketing/campaign, agent-month и bank-statement контексты.
4. `listAgentCompensation` строит deal-centric расчёт из reconciled commission receipts и allocation rate; payout list соединяется с deal/contact. Это не полноценный agent-month obligation/settlement view и не доказывает финальную сумму после month-close/guarantee.
5. Marketing analytics уже выдаёт campaign/currency performance rows с funnel, recorded spend, expense allocations, reconciled marketing cash cost, reconciled commission receipts, accrued direct costs и derived agent share. Contribution margin и ROMI намеренно остаются `not_calculated`.
6. Существующий набор сущностей и их read models разнесён по разным контрактам. Единого versioned cross-register journal/read model с provenance graph, unified timeline, event identity, basis, completeness и drill-down contract в просмотренных путях не найдено.

Это вывод о прочитанном isolated candidate source, не о production runtime. Не проверялись не просмотренные маршруты/таблицы и не делалось runtime-подтверждение.

## 3. Слои модели: не смешивать типы фактов

Каждая запись в журнале должна иметь один основной semantic layer:

| Layer | Что означает | Источник/пример | Влияние на ДДС |
|---|---|---|---|
| `operational` | Коммерческое/CRM событие | lead created, booking, deal completed | Нет |
| `contractual_basis` | Ожидаемое право/основание комиссии | partner terms, commission basis, evidence | Нет |
| `forecast` | Ожидаемое будущее событие | forecast commission/inflow | Нет |
| `budget` | Утверждённый план/лимит | budget version/line | Нет |
| `commitment` | Планируемое/утверждённое обязательство до accrual | planned/submitted/approved obligation | Нет |
| `accrual` | Признанное обязательство/доход на approved basis | accrued expense, agent compensation accrual, earned commission recognition | Нет |
| `cash` | Фактическое движение денег | bank movement | Только если reconciled и применимо |
| `settlement` | Распределение cash movement на obligation | movement-to-obligation allocation | Не создаёт отдельный cash flow |
| `attribution` | Связь результата с источником/кампанией | reviewed UTM cohort mapping / approved attribution | Нет |
| `management_result` | Рассчитанный управленческий показатель | contribution margin, P&L, ROMI | Нет, derived view |
| `control` | Проверка качества/сверки/approval | bank import exception, completeness gate | Нет |

Нельзя складывать суммы разных слоёв в один total. Например, obligation amount + payout amount — не два расхода; agent accrual + agent payout — не два P&L expense; recorded marketing spend + expense allocation + bank payment — не три marketing costs.

## 4. Каноническая структура journal projection

Логическая запись (не SQL schema и не команда создания движения):

- `journal_item_id`: стабильный namespaced ID, полученный из source type + immutable source ID + event identity/version; не генерировать новый ID при каждом чтении.
- `source_system`, `source_entity_type`, `source_entity_id`, `source_event_type`, `source_event_id`: точное происхождение факта.
- `event_layer`: одно из разделённых semantic layers выше.
- `event_status`: статус первичного источника; не подменять им статус reconciliation или obligation.
- `effective_date`: дата экономического события по явно заданной policy.
- `recorded_at`: когда факт был зарегистрирован в KEY OS.
- `source_occurred_at`: время первичного события, если оно доступно.
- `period_key`: период признания/компенсации/бюджета, если применим; не выводить автоматически из effective_date.
- `amount`, `currency`: сумма события только если оно денежное; иначе null.
- `direction`: inflow/outflow только для cash movement; не выводить из знака суммы.
- `basis`: cash / accrual / contractual / budget / forecast / attribution / derived.
- `account_ref`, `deal_id`, `lead_id`, `campaign_id`, `agent_id`, `obligation_id`, `movement_id`, `statement_line_id`: nullable typed references.
- `related_entity_refs[]`: дополнительные явные source IDs; не текстовые имена.
- `evidence_refs[]`: ссылки на документы/банковские строки с правами доступа; не копировать raw personal/bank data.
- `quality_status`: complete / provisional / review_required / not_available / not_calculated.
- `quality_reasons[]`: машинно-стабильные причины и человекочитаемые объяснения.
- `policy_version`, `projection_version`, `as_of`: версии методики/проекции и cutoff.
- `visibility_scope`: результат server-side access policy, не клиентский фильтр.

Журнал — union/read projection по источникам. Он не должен создавать shadow copy с собственным редактируемым amount/status. Если источник недоступен, item не синтезируется; response возвращает completeness warning.

## 5. Сквозные цепочки и связи

### 5.1. Сделка → комиссия → поступление → маржа сделки

`lead → deal → partner terms/version → commission basis → evidence → contractual recognition event → reconciled commission receipt movement → direct-deal accrued obligations → approved agent month-close snapshot → agent compensation obligation → reconciled payout movement → settlement allocation → deal contribution`.

Условия:
- booking, signed, completed, contractual entitlement, recognition event и bank receipt — разные даты/события.
- Ожидаемая комиссия не является заработанной комиссией или деньгами.
- Commission receipt учитывается в ДДС только как reconciled cash inflow.
- P&L commission revenue возникает только по approved partner-specific recognition policy/evidence.
- Direct cost берётся из canonical obligation register с approved classification; expense payment не признаёт расход второй раз.
- Agent compensation — итог утверждённого month-close, а не static rate × отдельный receipt.
- Agent payout — cash outflow и settlement; не повторный расход P&L.
- Если одно начисление/поступление относится к нескольким сделкам, нужен явный allocation с доказательством; нельзя размножать полный amount по всем сделкам.

### 5.2. Кампания → маркетинг → сделки → финансовый результат

`campaign registry → reviewed UTM tuple/cohort → lead → deal → approved attribution model → commission recognition → deal contribution → marketing spend entry → canonical expense allocation → reconciled expense-payment allocation → campaign contribution / ROMI`.

Условия:
- Reviewed UTM mapping — exact cohort association, не first-touch/last-touch/multi-touch attribution.
- Marketing spend entry — запись маркетингового факта/заявленного расхода, не подтверждение оплаты.
- Spend-to-expense allocation — распределение на canonical expense, не платёж.
- Reconciled bank movement — доказательство cash outflow; movement-to-obligation allocation определяет settlement.
- Campaign financial metrics группируются по campaign ID + currency + basis + period/cohort. Не смешивать валюты и не дублировать расходы при распределении.
- До утверждения attribution, recognition, agent month-close/guarantee allocation и cost coverage contribution margin/ROMI остаются `not_calculated` с blockers.
- Shared marketing/overhead без approved allocation driver остаётся unallocated.

### 5.3. Агент → месячное начисление → обязательство → выплата

`canonical user/agent → eligible reconciled commission receipts → month-close input set → immutable approved month-close snapshot → canonical agent-compensation obligation → reconciled payout movement → explicit settlement allocation → outstanding balance`.

Условия:
- Snapshot, obligation, movement и allocation — четыре разные сущности.
- Период выплаты определяется compensation_month, а фактический cash date — movement_date.
- Partial payout уменьшает obligation только через валидную reconciled allocation.
- Переплата/несовпадение валюты/агента/месяца — review_required, не автоматический долг агента.
- Никакого фиктивного deal_id для месячной выплаты.

### 5.4. Банковский счёт → выписка → движение → ДДС

`account_ref → statement batch → staged bank line → exact match / explicit new movement → reconciliation → immutable movement → cash-flow projection`.

Условия:
- Staged line не является cash movement до явного принятия.
- Один bank transaction не должен создать два movement IDs.
- Reconciliation — однонаправленное подтверждение существующего movement; первичный evidence_ref не перезаписывается.
- Internal transfer — две реальные стороны, видны по счетам, исключены из консолидированного inflow/outflow.
- ДДС использует reconciled movements и отдельную bank date policy; opening balance null остаётся null.

### 5.5. Обязательство → фактическая оплата → остаток

`obligation lifecycle event → accrued canonical obligation → reconciled movement → append-only settlement allocation → outstanding as-of`.

Outstanding рассчитывается как approved/accrued obligation amount минус только допустимые reconciled allocations as-of cutoff, в той же валюте и при полной валидности цепочки. Неисполненные commitments и unreconciled movements не изменяют outstanding.

## 6. Event identity и неизменяемость

- Journal item должен ссылаться на первичный source ID и source event identity; повторное построение projection не создаёт дубликаты.
- Если первичный объект изменяем до accrual (например, planned draft), журнал показывает версию/аудируемое изменение, а не маскирует его как immutable cash fact.
- Accrued obligations, approved month-close snapshots, reconciled movements, statement evidence, settlement allocations и approved budgets — immutable/versioned в пределах утверждённой модели.
- Reconciliation не переписывает source amount/date/direction/account. Исправление данных, если когда-либо будет одобрено, — отдельный append-only correction workflow; сейчас такой workflow не утверждён.
- Нельзя вводить общий generic event store, который становится второй копией всех business records. Для audit activity использовать существующие audit logs/source event histories; в projection хранить точные references.
- Retired legacy `commission_refund` остаётся исторической строкой для чтения, не становится активным event type в новых операциях и не неттит receipt/payout.

## 7. Даты, периоды и as-of semantics

Не существует единой даты для всех финансовых событий. Минимально сохраняются:
- CRM event/booking/completion date;
- contractual commission trigger/evidence date;
- earned revenue recognition date;
- bank booking date и value date;
- expense incurred/recognition date;
- obligation due date;
- agent compensation month;
- payout actual bank date;
- marketing spend date;
- campaign cohort date and maturity cutoff;
- budget period;
- journal recorded_at and projection as_of.

Каждый отчёт обязан указывать:
- report basis (cash/accrual/contractual/budget/forecast/derived);
- date field and timezone;
- period range and cohort maturity window, если применимо;
- as-of cutoff;
- source coverage and completeness status;
- policy/projection version.

Поздняя выписка, документ или allocation создаёт новую версию текущего projection/snapshot; прошлые approved/closed snapshots не переписываются молча.

## 8. Запрет двойного учёта и правила агрегации

1. Один source fact имеет один canonical owner; все экраны используют его ID.
2. Join cardinality фиксируется заранее. One-to-many joins не должны размножать amount; сначала агрегировать по canonical ID, затем соединять.
3. Суммы группируются минимум по currency + basis + period + entity dimension.
4. Cash receipt, accrual, obligation, settlement allocation, budget и forecast никогда не складываются в одну сумму.
5. Movement allocation не создаёт новое cash movement и не повторяет cash outflow.
6. Marketing spend → expense allocation → payment movement — три связанных слоя; сумма показывается один раз на каждом слое с явной подписью basis.
7. Agent accrual → payout → allocation — не три расхода.
8. Internal transfers исключаются из consolidated inflow/outflow, но остаются видны по каждому счёту.
9. Parent/child budget allocations не суммируются повторно.
10. FX conversion запрещён без approved rate source, rate date, conversion policy и rounding rules.
11. Null/unknown не превращается в 0; нулевой показатель показывается только когда источник доказанно полон и сумма действительно равна нулю.
12. Недостающая связь не угадывается по имени, сумме, дате, тексту назначения или близости CRM-событий.

## 9. Read model / интерфейс

Рекомендуются единые API/read-model contracts, реализуемые поэтапно:

### 9.1. Unified journal query

Фильтры:
- `from/to`, `asOf`, timezone;
- `basis/layer/eventType/status`;
- `accountRef/currency`;
- `dealId/leadId/campaignId/agentId/obligationId/movementId`;
- `qualityStatus`;
- cursor pagination с устойчивой сортировкой `effective_date, source_type, source_id`.

Возвращает:
- journal items;
- entity relationship summary;
- totals separately by basis/currency (never mixed);
- completeness/quality warnings;
- pagination cursor;
- generated_at/as_of and policy version.

### 9.2. Entity financial timeline

Одна и та же timeline component может открываться из:
- Deal 360 — полная финансовая история сделки;
- Campaign 360 — funnel, spend, attributed deals and financial components;
- Agent 360 — receipt-month calculation, approved obligation, actual payout and outstanding;
- Obligation detail — lifecycle, source evidence, allocations and remaining balance;
- Bank account/statement — statement coverage, rows, linked movements and cash flow.

Entity detail не должен расширять права пользователя: каждый linked object проверяется server-side. Если связанная запись недоступна, показывается ограниченный placeholder/hidden reference без утечки суммы/ФИО/назначения.

### 9.3. CFO overview

Общие панели показывают разные basis как разные секции:
- Cash & reconciliation (reconciled/unreconciled movements, account balances, statement coverage);
- Obligations & settlement (accrued, due, partially settled, outstanding);
- Revenue & recognition (expected, contractually earned, recognized P&L revenue, reconciled receipts);
- Agent compensation (approved accrual, actual paid, outstanding);
- Marketing & campaigns (recorded spend, expense allocation, reconciled cash cost, attribution completeness);
- Budget & forecast (approved plan, commitments, expected inflows, scenarios);
- Management result (only approved P&L/contribution/ROMI; otherwise not_calculated with reasons).

Не показывать один «общий финансовый баланс» без явного определения состава и basis.

## 10. Data quality and completeness gates

Минимальные статусы/причины:
- `source_missing`;
- `relationship_missing`;
- `relationship_ambiguous`;
- `evidence_missing`;
- `evidence_invalid_or_revoked`;
- `statement_coverage_partial`;
- `movement_unreconciled`;
- `obligation_not_accrued`;
- `settlement_allocation_missing`;
- `settlement_overallocated`;
- `currency_mismatch`;
- `period_basis_mismatch`;
- `policy_not_approved`;
- `attribution_not_approved`;
- `cohort_not_mature`;
- `agent_month_close_not_approved`;
- `fx_policy_missing`;
- `duplicate_source_identity`;
- `source_snapshot_too_large_or_truncated`.

Read-model completeness is explicit per source collection. A partial source response must never appear as complete financial history. If a data set is truncated, return `tooLarge`/cursor paging; do not silently omit rows. Each event has provenance and permission-aware evidence links.

## 11. Security and permissions

- Use existing finance/deal/campaign/agent authorization boundaries; do not assume CFO read access implies unrestricted access to personal compensation or client details.
- Server-side permission checks apply to every root entity and every linked entity before returning amount, counterparty, contact or evidence details.
- Agent self-view is restricted to their own approved compensation and payout facts; other agents' compensation is hidden.
- Marketing users may see campaign performance but not unrestricted employee compensation or bank account details.
- Bank account references and statement documents are protected; UI and logs use pseudonymized identifiers.
- Export permissions are separate from read permissions and audited.
- Journal projection is read-only; commands remain in owning domain repositories and are separately authorized.

## 12. Owner decisions before implementation

1. Approve the definition of «единый финансовый журнал» as a read-only projection over canonical records, not a second ledger.
2. Approve the first-release scope: Deal 360 + CFO overview, or include Campaign/Agent/Obligation/Bank Account timelines in the first increment.
3. Confirm canonical event identity and effective-date rules for commission recognition, expense accrual, agent month-close and bank statement dates.
4. Approve the unified obligation taxonomy and settlement allocation bridge described in related drafts.
5. Approve the bank statement evidence/provenance model and secure document storage.
6. Approve attribution model and campaign maturity window before any contribution margin/ROMI values.
7. Approve P&L recognition, overhead allocation and FX policy; until then these reports stay not_calculated/not_comparable.
8. Approve role matrix and separation of duties for finance read, export, accrual, reconciliation, allocation and close.
9. Define retention, audit and export controls for financial documents and snapshots.

## 13. Implementation sequence and gates

1. Owner approves semantics, policies and first delivery scope.
2. Complete source/API impact map for Event Core, Local Admin BFF, CFO Cockpit, CRM Deal 360, marketing analytics, agent compensation, obligations, bank statement import, budgets, forecast and audit.
3. Define canonical event registry and relationship graph using existing immutable IDs; do not create a duplicate event ledger.
4. Implement server-side read-only projection and cursor pagination, first for Deal 360 and CFO overview.
5. Add entity timelines incrementally, reusing source IDs and domain read models.
6. Add quality/completeness diagnostics and reconciliation/statement provenance.
7. Add management result only after recognition/attribution/FX policy approval.
8. Add authored regression tests; run only after separate owner permission.
9. Migration, DB/runtime, browser, deployment and real bank data each require separate explicit authorization.

## 14. Status and non-negotiable invariants

- This document is a design draft, not an approved accounting/tax policy or production specification.
- No source, API, schema, migration, test or UI behavior is changed by this package.
- KEY OS is not a payment system; every real financial operation is executed by the bank.
- Posted financial movements are immutable: no return, refund, reversal, cancellation, deletion or edit. A later real reverse-direction flow is a separate independent movement.
- Reconciliation is a one-way confirmation with evidence and audit attribution.
- No parallel payable ledger, no duplicate event ledger, no inferred financial links, no fake zero, no cross-currency sum without approved FX.
- Contribution margin, operating profit and ROMI remain `not_calculated` until the relevant owner-approved policies and evidence gates are satisfied.
- No tests, GitHub Actions, SQL, PostgreSQL, migration, browser, server, runtime, real bank import or deployment were run.

## 15. Source-to-API inventory

The detailed current-state inventory is in `KEY_OS_FINANCIAL_SOURCE_TO_API_MAP_DESIGN_DRAFT_2026-12-13.md`. It identifies the actual candidate tables, migrations, repository ownership, Event Core endpoints and Local Admin BFF allowlist discrepancies. The inventory is a prerequisite to implementation, not authorization to create a duplicate journal store. Resolve route forwarding, stale legacy payout-reversal allowlist, snapshot period/size semantics and missing agent-month/obligation/settlement/bank provenance models before connecting a unified journal UI. Static candidate-source findings are not runtime verification.


## Current-main API availability correction — 2026-12-24

This document remains a future journal/traceability design draft. Its source-to-API inventory reference points to a candidate-branch snapshot; the separate financial source-to-API map and journal API contract have current-main corrections and take precedence for availability.

- Current Event Core first-slice runtime does not compose Finance repositories/read models; current `crm-http.mjs` exposes no Finance/journal routes.
- Current Local Admin BFF has no Finance allowlist, and the current Local Admin UI has no Finance workspace. Root CFO Cockpit remains isolated and not ledger-connected.
- WP-0.4cb/cc journal API, traceability diagnostics and UI integration described in historical source records are not current-main endpoints or acceptance evidence.
- The canonical Finance schema/repository/read-model primitives remain source-present but unmounted. Bank statement batch/line provenance, agent-month obligations/settlement allocation, and complete financial source attribution remain design/acceptance gaps.
- No second event ledger or statement cash ledger is authorized. Expected commission, confirmed basis, actual receipt, agent accrual and payout remain distinct facts; ROMI/contribution margin remain unavailable without approved policy and complete evidence.

**Correct status:** DESIGN DRAFT / NOT APPROVED FOR SCHEMA, API OR RUNTIME; current Finance/journal API availability on main is **NOT_MOUNTED / NOT_AVAILABLE**. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No source, schema, route, UI, migration, ledger or financial record changed; no test, Actions, database, runtime, browser, bank or deployment was executed.
