# CFO Cockpit — канонический контракт финансовых реестров

**Версия:** 0.1  
**Статус:** технический контракт для тестов и будущего импорта; не утверждённая бухгалтерская методика и не разрешение загружать реальные персональные/банковские данные.  
**Связанные материалы:** `CFO_COCKPIT_REBUILD_SPEC.md`, `MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md`.

## 1. Принципы

1. Один источник истины на каждый факт: сделка, денежное движение, расход/обязательство.
2. Стабильные неизменяемые ID; связи только по ID, не по ФИО, названию проекта или совпадению суммы.
3. Даты договора, возникновения обязательства, денежного движения и срока оплаты хранятся раздельно.
4. Неизвестное/неподтверждённое не превращается в ноль, подтверждение или догадку.
5. Все денежные суммы положительные; направление определяется типом события.
6. Валюты не суммируются без отдельно утверждённой FX-методики.
7. Реальные персональные и банковские данные не коммитить в Git. Использовать псевдонимизированные ссылки и защищённое хранилище документов.

## 2. Реестр сделок — одна запись на сделку/основание комиссии

| Поле | Тип | Правило |
|---|---|---|
| `deal_id` | string | Обязательный неизменяемый ID |
| `agent_id` | string/null | Внутренний ID агента; не ФИО |
| `deal_type` | enum | `standard` / `own_client`; обязателен |
| `currency` | string | Обязательная валюта |
| `expected_commission` | number/null | Сумма по подтверждённым условиям, не денежное поступление |
| `expected_commission_confirmed` | boolean | Только true при проверенном основании; по умолчанию false |
| `evidence_refs` | string[] | Ссылки/ID документов; для подтверждения комиссии массив не пуст |
| `booking_date`, `ddu_date`, `act_date` | date/null | Разные события, не заменяют дату поступления |
| `project_id`, `partner_id`, `partner_terms_version_id` | string/null | Связь с проектом и версией условий |
| `lead_source_id`, `client_ref`, `status` | string/null | Только при наличии источника; client_ref псевдонимизирован |

Подтверждённая комиссия допускается в дебиторку и агентский расчёт только при `expected_commission_confirmed=true` и наличии `evidence_refs`. Сам флаг не создаёт документ и не подтверждает деньги.

## 3. Реестр движения денег — одна строка на фактическую операцию

| Поле | Тип | Правило |
|---|---|---|
| `movement_id` | string | Обязательный уникальный ID операции |
| `date` | YYYY-MM-DD | Дата операции/зачисления по согласованному правилу |
| `type` | enum | См. ниже |
| `amount` | positive number | Сумма положительная; не использовать отрицательные суммы |
| `currency` | string | Обязательная валюта |
| `deal_id` | string/null | Для поступления комиссии при установимой связи |
| `expense_id` | string/null | Для оплаты расхода |
| `agent_id` | string/null | Для выплаты агенту |
| `compensation_month` | YYYY-MM/null | Для выплаты агенту; обязателен для расчёта остатка выплаты |
| `counterparty`, `purpose`, `account_ref` | string/null | Контрагент, назначение, псевдоним счёта |
| `evidence_ref` | string/null | ID банковской строки/кассового документа в защищённом хранилище |
| `reconciliation_status` | enum | `reconciled` / `unreconciled`; пропуск трактуется как unreconciled |
| `reconciled_by` | string/null | Внутренний ID проверившего |

Типы:
- `commission_receipt`;
- `agent_payout`, `expense_payment`, `tax_payment`, `owner_distribution`;
- `internal_transfer`, `other_inflow`, `other_outflow`.

`commission_refund` is a retired legacy type and must not be used for new records. A later real outflow is recorded as an independent `other_outflow` with its actual date and evidence; it never reduces a prior commission receipt or agent payout. Legacy rows remain visible for historical review.

Неизвестный тип или неизвестный статус сверки отклоняется. Неразнесённая операция остаётся в исключениях; нельзя назначать ей сделку/расход/агента по похожей сумме.

## 3.1. Счета и начальные остатки (Event Core migration 061)

- `account_ref` — стабильный псевдоним счёта; реквизиты банка/карты в этот реестр не помещаются.
- Счёт имеет одну валюту. Начальный остаток — неотрицательная сумма на дату с обязательной ссылкой на подтверждающий документ.
- Начальная база неизменяема после создания и аудируется; исправление требует отдельного компенсирующего процесса, а не UPDATE.
- Само наличие начального остатка не означает текущий/доступный остаток и не является банковской сверкой.

Внутренний перевод — не доход и не расход. Он обязан состоять из двух строк одного `transfer_group_id`: один outflow и один inflow, равные по сумме/валюте/дате/инициатору/назначению, с разными счетами и взаимными `counterparty_ref`. Репозиторий создаёт обе строки одной транзакцией; PostgreSQL отклоняет неполную или несогласованную пару отложенным ограничением. Обе стороны должны быть сверены прежде, чем перевод может участвовать в расчёте подтверждённого остатка.

Доступный остаток пока не определяется этим контрактом. Для него потребуется read-model по каждому счёту и валюте, начальный остаток плюс только подтверждённые движения, а внутренние переводы должны учитываться парой без изменения общего остатка. Несверенные операции, резервы обязательств и начисления агентам должны оставаться отдельными показателями, а не смешиваться с фактическим cash balance.

## 4. Реестр расходов — одна запись на обязательство/расход

| Поле | Тип | Правило |
|---|---|---|
| `expense_id` | string | Обязательный уникальный ID |
| `status` | enum | `planned` / `accrued` / `cancelled`; settlement is derived from actual linked movement rows |
| `amount`, `currency` | positive number, string | Обязательны |
| `category` | string | Обязательная статья расхода |
| `incurred_date` | date/null | Обязательна для accrued/paid |
| `planned_date` | date/null | Обязательна для planned |
| `due_date` | date/null | Срок оплаты, если применим |
| `cost_type` | enum | `fixed` / `variable` |
| `cost_class` | enum | `direct_deal_cost` / `company_overhead` |
| `deal_id` | string/null | Обязателен для direct_deal_cost |
| `counterparty`, `description`, `approved_by` | string/null | Дополнительный контекст |
| `evidence_ref` | string/null | Документ-основание; без него accrued/paid не входит в подтверждённый долг |

Фактическая оплата связывается через `movement.expense_id` на одну или несколько операций `expense_payment`. Не хранить единственный movement_id как единственное поле связи: допускаются частичные оплаты. Состояние оплаты рассчитывается по сумме связанных фактических движений и их сверке; его нельзя вручную записывать в статус обязательства. Частичная/неполная/несверенная оплата остаётся исключением.

## 5. Техническое отображение в ядро

Модуль `src/finance/cfoCockpitAdapters.mjs` выполняет явное отображение snake_case → camelCase:
- `mapDealRecord`;
- `mapMovementRecord`;
- `mapExpenseRecord`;
- `mapFinanceRegisters`.

Неизвестные поля игнорируются; неизвестные enum-значения отклоняются. Отсутствующий статус сверки консервативно становится `unreconciled`. `expected_commission_confirmed` подтверждается только явным boolean true. Адаптер не выводит ставку комиссии, не ищет документ, не угадывает связи и не конвертирует валюты.

| Каноническое поле | Поле ядра |
|---|---|
| `deal_id` | `dealId` |
| `agent_id` | `agentId` |
| `expected_commission` | `expectedCommission` |
| `expected_commission_confirmed` | `expectedCommissionConfirmed` |
| `evidence_refs` | `evidenceRefs` |
| `movement_id` | `movementId` |
| `reconciliation_status` | `reconciliationStatus` |
| `expense_id` | `expenseId` |
| `incurred_date` | `incurredDate` |
| `planned_date` | `plannedDate` |
| `due_date` | `dueDate` |
| `cost_type` | `costType` |
| `cost_class` | `costClass` |

## 6. Ограничения и допуск к реальному импорту

- Контракт и адаптер не обеспечивают хранение файлов, разграничение доступа, аудит изменений, резервное копирование или банковскую синхронизацию.
- Перед реальным импортом нужен отдельный защищённый источник документов и реестров, владелец сверки, правила неизменяемости зарегистрированных денежных фактов и журнал изменений.
- Требуется ручная сверка тестового периода с первичными документами и выпиской.
- Не включать P&L/налог и не считать этот контракт бухгалтерской методикой.
- Нельзя помещать реальные клиентские, банковские, паспортные или иные персональные данные в репозиторий, тесты или CI.

### Проверки целостности перед расчётом

Перед передачей реестров в view-model адаптер проверяет уникальность `deal_id`, `movement_id`, `expense_id` в пределах каждого полного набора. Повтор ID отклоняет весь набор: расчёт не должен молча выбирать одну из конфликтующих записей.

Если связь указана, она должна разрешаться:
- `movement.deal_id` должен существовать в наборе сделок;
- `movement.expense_id` должен существовать в наборе расходов;
- `expense.deal_id` должен существовать в наборе сделок.

Отсутствующая связь для commission receipt допустима и остаётся неразнесённой операцией. Исторические строки retired legacy type не допускаются в новый snapshot v1. Это не то же самое, что ссылка на несуществующую запись: последняя блокирует загрузку. Подтверждённая ожидаемая комиссия требует одновременно положительную сумму и `evidence_refs`; одного boolean-флага недостаточно.



## 7. Версионированный файл обмена для тестовой загрузки

Для обезличенной ручной проверки введён формат `cfo-register-snapshot/v1`:
- JSON Schema: `docs/finance/schemas/cfo-register-snapshot-v1.schema.json`;
- пустой пример: `docs/finance/templates/cfo-register-snapshot-v1.empty.json` (даты в нём демонстрационные, их нужно заменить);
- парсер: `src/finance/cfoCockpitSnapshot.mjs`;
- тесты: `tests/finance/cfoCockpitSnapshot.test.mjs`.

Конверт содержит версию схемы, UTC-время формирования, период `from/to`, дату среза `as_of`, валюту, начальный остаток и три массива реестров. Начальный остаток — сумма непосредственно перед началом периода; если она неизвестна, передаётся `null`, а конечный остаток не рассчитывается.

Парсер ограничивает размер файла 2 MiB, проверяет версию, даты, валюту, структуру и затем передаёт записи через канонический адаптер. Он только валидирует данные в памяти: не сохраняет, не отправляет и не синхронизирует их. Это технический формат для обезличенного тестового обмена, не production-канал и не разрешение импортировать персональные или банковские данные.


Дополнительное ограничение: snapshot v1 не содержит заверения об полноте выгрузки и не удостоверяет, что банковская выписка/реестр сверены до конца периода. Поэтому UI явно помечает расчёт как выборку переданных строк. Для production-версии потребуется отдельный контроль полноты источника и аттестация сверки с автором/датой.


## Реестр агентов CFO (snapshot v1, optional)
- Snapshot v1 может содержать дополнительный массив `registers.agents`; поле необязательно для обратной совместимости со старыми snapshot.
- Минимальная запись: `agent_id` (идентификатор канонического пользователя с ролью agent). Допустимые отображаемые поля: `display_name` или `name`; `currency` (по умолчанию RUB в адаптере).
- `guarantee_eligible` принимается только как явный boolean, но не выводится из даты регистрации автоматически. Его бизнес-значение не меняет расчёт до отдельного утверждения и реализации гарантийной политики.
- Пустой массив или отсутствие реестра означает, что накопительный баланс недоступен; нельзя подставлять тестовых агентов или синтетические суммы.
- Реестр должен быть получен из доверенного backend/export и передан в `financeRegisters`. Snapshot parser остаётся валидатором в памяти, не является загрузчиком, хранилищем или API.


## Canonical agent directory read path
- Finance agent identities are sourced from `key_users.id`, not a second CFO-side directory.
- The finance read model includes current `role='agent'` users and historical payees referenced by agent commission allocations or `agent_payout` movements. This preserves old compensation history when a user's current role changes or account becomes inactive.
- The new read-only endpoint `GET /api/crm/finance/agents` is manager-only under the existing `finance.read` permission and supports bounded pagination. It returns stable `agent_id`, display name, active flag and current role; it does not create or mutate users.
- The endpoint does not assert guarantee eligibility and does not infer a compensation currency. The CFO adapter's existing currency fallback remains a display/calculation default, not a persisted employee attribute; multi-currency or missing-allocation cases must remain subject to CFO review.
- This route is part of the isolated Event Core candidate and remains unavailable until the approved authenticated runtime is enabled and accepted. It is not a production connection or permission to expose the endpoint through an unauthenticated server.


## CFO unified read snapshot (WP-0.4bf)
- Endpoint: `GET /api/crm/finance/cfo-snapshot?from=YYYY-MM-DD&to=YYYY-MM-DD&asOf=YYYY-MM-DD&currency=RUB`.
- Manager-only under `finance.read`, routed through the authenticated Local Admin BFF allowlist.
- All source collections are read in one `REPEATABLE READ READ ONLY` transaction; full cumulative history is returned to avoid truncating lifetime agent balances. Requested dates scope the CFO view, not the underlying cumulative source collections.
- Opening balance is null; no opening cash balance is fabricated. Collections exceeding 20,000 rows fail closed with HTTP 413.
- Deals without a commission basis have null type/currency and no expected commission. References to such deals are retained without creating fictitious commission basis.
- This is a read-only path and does not mutate financial movements.

## 7. Управленческий финансовый контур KEY OS — границы ответственности

KEY OS Finance is a management-accounting, reconciliation and analytics read/control system. It is not a payment system, bank client, payment gateway or authority over bank accounts.

- All real transfers, payouts, card payments, cash withdrawals and bank-account operations are executed outside KEY OS in the relevant bank/payment institution.
- KEY OS must not initiate, approve, schedule, sign, transmit or execute a bank payment. No bank-write credentials or payment-initiation API belongs in this product scope.
- KEY OS records/imports bank statement facts and evidence, matches them to deals, expenses and obligations, and exposes discrepancies for human review.
- A planned obligation or a calculated payable is not a payment. A payment is factual only when supported by an imported bank statement row or another approved primary cash document and reconciled by an authorized person.
- Importing a bank statement is data ingestion, not payment execution. The original source row/reference and import batch identity must be retained for idempotency and audit.
- Reconciliation may confirm a previously imported movement; it must not alter its amount, date, currency, direction, account or source identity. Financial movement immutability rules remain binding.

### 7.1 Separate operational facts

1. Obligation/accrual — an amount the agency owes or expects to incur, supported by its business basis.
2. Bank cash movement — an actual incoming/outgoing movement evidenced by a bank statement or approved primary cash document.
3. Settlement state — derived from the sum of linked, reconciled movements; never manually asserted as paid.
4. Management result — period revenue/cost recognition under an explicitly approved management policy. It is not the same as cash flow.
5. Forecast/budget — planned amounts, always visually and computationally separate from actuals.

A single expense may be settled by multiple partial bank movements. A single bank movement may not be silently split or assigned to multiple obligations without an explicit allocation record and audit trail. Unmatched and unreconciled records remain visible as exceptions.

### 7.2 Management reports and calculation boundaries

- Cash Flow (ДДС): based on actual bank/cash movements, grouped by date, account, currency and management cash-flow article. Only reconciled movements contribute to confirmed cash totals. Unreconciled movements are displayed separately. Internal transfers are excluded from consolidated inflows/outflows and must be paired.
- Management P&L: must use accrual/recognition dates and approved recognition rules, not simply bank payment dates. Commission basis, signed/completed deal milestones, direct deal costs, agent compensation and overhead are distinct inputs. Until a management revenue-recognition policy and complete expense coverage are approved, P&L profit remains unavailable; cash movement must not be relabelled as profit.
- Receivables/payables: derived from evidenced obligations and actual linked settlements, with overdue and partial-settlement states. Forecasts are not liabilities and calculations are not payment instructions.
- Opening/closing cash: only calculable per account and currency from a confirmed opening balance plus reconciled bank movements for the full interval. A missing opening balance is null/unknown, never zero.
- Currency: no cross-currency totals, margin, ROI or P&L without an approved dated FX source and conversion policy.

### 7.3 Marketing cost and end-to-end attribution

Marketing reporting must connect the following chain through stable identifiers, not amount/name guesses:

ad platform/account and campaign → recorded marketing cost → lead/source touchpoints → lead → client → deal → commission basis → received agency commission → direct deal costs and agent compensation.

Required distinctions:
- A manually recorded marketing-spend entry is a management spend record, not proof of a bank payment.
- Actual marketing cash outflow is a reconciled bank movement linked to the corresponding expense obligation.
- Marketing expense recognition follows its incurred/consumption period under the approved management policy; payment timing remains in ДДС.
- Each cost record should have an optional canonical expense ID, source, channel, campaign ID/name, vendor/platform, service period, currency, evidence reference and allocation method. The canonical expense register remains the obligation source of truth; do not create a second competing payable ledger.
- Campaign attribution must preserve raw UTM/referrer/source data and stable campaign IDs where available. Missing UTM is unattributed, not guessed.
- Attribution model (first touch, last non-direct, or multi-touch) and lookback window must be explicit, versioned and visible in every report. Never silently mix models.
- Leads, bookings, signed/completed deals, cash receipts and contribution margin are separate funnel outcomes. A booking is not realized revenue.
- Report marketing spend, cost per lead, cost per qualified lead, cost per booking, cost per completed deal, received commission, direct costs, contribution margin and payback by source/channel/campaign where data quality supports it.
- ROMI must use attributed contribution margin, not raw commission receipts or lead counts: (attributed contribution margin − recognized marketing cost) / recognized marketing cost. If the agency has not approved a contribution-margin and attribution policy, ROMI is not_calculated with an explicit reason.
- Spend with no reliable campaign mapping, leads without source, deals with unresolved lead linkage, delayed commission receipts and currencies that cannot be compared must be surfaced as coverage/quality gaps, not silently allocated.

The existing key_marketing_spend_entries ledger is append-only and useful as a recorded spend source, but its source/channel/campaign text matching to lead UTM is provisional reconciliation only. It does not currently prove payment, expense recognition, unique campaign identity or revenue attribution. It must not be presented as audited ROI/ROMI or as reconciled bank cash.

### 7.4 Explicitly prohibited finance behavior

No payment initiation, payout execution, payment scheduling, bank credential storage, mutation of a posted movement, refund/reversal of a posted movement, inferred cash payment, automatic debt creation from a calculation, or silent correction of a historical record. A real subsequent cash outflow is a separate independently evidenced movement. Any future correction workflow requires a separate owner-approved append-only design.


### 7.5 Marketing spend ↔ canonical expense allocation

The candidate Event Core model now defines `key_marketing_spend_expense_allocations` as an append-only allocation bridge between a recorded marketing spend entry and the existing `key_finance_expenses` obligation register.

- A marketing spend record remains the source's recorded campaign cost; the expense register remains the sole obligation source of truth.
- One marketing spend record may be allocated across multiple expense obligations, and one expense may be funded/identified by multiple spend records. Allocations are amount- and currency-specific.
- Database validation serializes allocation balance checks and rejects cross-currency links, cancelled expenses, and allocations exceeding either the source spend amount or expense obligation amount.
- Allocation records are append-only and audited. They are not bank movements, do not mark an expense as paid, and do not initiate or schedule payment.
- Settlement is derived separately from linked `key_finance_movements` with `movement_type='expense_payment'`, `direction='outflow'`, and reconciliation status. Unreconciled payments remain visible separately.
- An allocation's expense settlement status describes the whole canonical expense obligation, not just the allocated campaign portion. Do not treat it as a payment of the allocated marketing spend amount.
- Runtime deployment requires migration 077 and host wiring. Until then this is source-level candidate functionality only.


### 7.6 Stable campaign reference

Marketing spend records may optionally reference a stable internal campaign UUID. This is a dimension/reference only: it does not prove that the campaign generated a lead, deal or commission. Existing spend rows remain unassigned unless explicitly linked through a separately authorized process; no historical backfill by text similarity is permitted. Raw source/channel/campaign labels remain available for provenance.


Campaign registry records are created and listed through the authenticated Event Core API. New spend entries may reference a campaign UUID explicitly. Free-text labels and raw UTM values are not automatically resolved to the registry; old records are not backfilled. A campaign reference on a spend entry is still not evidence of leads, deals, received commission or ROMI.


### 7.7 Reviewed campaign association boundary

A manager may associate a complete exact UTM tuple with a canonical campaign UUID using an append-only, effective-dated mapping. Analytics applies that mapping only to leads received on/after its UTC effective date. Marketing spend reconciliation uses the campaign UUID, never free-text source/channel/campaign similarity. Raw UTM values remain unchanged. This association is an observed-UTM grouping, not a first/last-touch attribution model or proof of causal revenue. It does not alter bank movements, expenses, obligations or P&L. ROMI remains unavailable until reconciled cash marketing cost and attributed contribution margin can be established.


For compatibility, the old `utm_attributed_leads` response field may remain temporarily, but it is only a count of leads with observed UTM values. The semantically correct field is `utm_observed_leads`; neither is a verified attributed-lead count. Verified campaign association is reported separately through the canonical campaign cohort.


### 7.8 Campaign-linked financial components

The marketing analytics read model may expose campaign-linked finance components only after a reviewed campaign-to-UTM mapping and canonical lead-to-deal linkage. It reports reconciled commission receipt movements, accrued direct-deal expense obligations, and derived agent commission share as separate values by campaign/currency and period. It does not net legacy refund rows, include unreconciled receipts as cash, or label these components as profit. Agent-allocation incompleteness is explicit. Marketing spend reconciliation remains independent; ROMI is `not_calculated` until a contribution-margin policy and complete reconciled cost basis exist.


### 7.9 Campaign marketing cash-cost evidence

Campaign-level marketing cash cost is derived only through explicit spend-entry → canonical expense allocation → reconciled `expense_payment` movement links. The allocated share is proportional to the marketing allocation / canonical expense amount. For a reporting period, only the incremental reconciled settlement in that period is attributed, based on capped cumulative paid amounts before and through period end. Unreconciled payments are shown separately and excluded. Payments exceeding the expense obligation trigger review; excess is not treated as marketing cost. This read model does not initiate or modify payments and does not rewrite expense or movement records. Missing campaign IDs or missing allocations remain unassigned.


Marketing spend reconciliation must disclose both the amount allocated to canonical expense obligations and the unallocated remainder. Allocation is not payment evidence; the reconciled bank movement remains the only evidence of cash settlement.


### 7.10 Financial attribution completeness

Marketing analytics exposes period-scoped evidence gaps: canonical deals without a reconciled commission receipt in the selected period; receipt-bearing deals missing a matching-currency agent allocation; canonical campaigns without spend entries or with incomplete spend-to-expense allocation; spend entries without canonical campaign IDs; and accrued direct-deal expenses whose cohort deal has no reviewed campaign mapping. These statuses are diagnostic only. Absence of a receipt in the selected period does not create a receivable or establish non-payment. No agent debt is inferred; no missing attribution is guessed; no posted financial movement is modified.


### 7.11 Unified campaign performance and readiness

The campaign performance read model joins funnel, recorded marketing spend, explicit expense allocations, reconciled expense-payment cash, reconciled commission receipts, accrued direct costs, derived agent share and completeness diagnostics by canonical campaign/currency. Monetary values must remain partitioned by currency. Recorded spend per lead and reconciled cash cost per lead are distinct measures with distinct numerators. Funnel counts are campaign-level denominators and may repeat across currency rows; they must not be added across currencies.

No canonical campaign-budget register was found in the inspected schema; budget is therefore null with an explicit unavailable status, never zero. Contribution margin and ROMI remain not calculated pending approved recognition policy, complete cost coverage and attribution model. No profitability claim may be derived by simply netting the displayed cash receipts and accrued cost components.


### 7.12. Management margin and ROMI policy gate

The proposed recognition and margin methodology is documented in [KEY OS Management Margin and ROMI Policy Draft](KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md). It is DRAFT / NOT APPROVED. Until owner approval and accounting/legal review, no contribution margin, management operating profit or ROMI value may be calculated or presented as a trusted result.

The model must distinguish expected commission, earned commission supported by a documented contractual recognition event, reconciled commission cash receipt, accrued expense, reconciled expense payment and agent compensation accrual/payment. Current reconciled receipts are cash facts and are not automatically earned revenue for P&L. Current accrued direct costs and derived agent shares are components, not a complete contribution margin.

Proposed contribution-before-marketing = earned commission − eligible accrued direct deal costs − accrued agent compensation, with duplicate deductions prohibited. Proposed campaign contribution after marketing additionally deducts recognized marketing expense explicitly allocated to that campaign. Company overhead remains separate until an approved allocation driver exists. ROMI requires approved campaign attribution, complete cost allocation, period/cohort maturity rules and nonzero recognized marketing cost. Missing prerequisites produce not_calculated with reasons, never a zero or an inferred result.

The draft does not change the approved agent commercial compensation policy, immutable movement rules, or the bank-only payment execution boundary. Legacy documents that describe returns/reversals are superseded by the owner's explicit rule: posted financial movements are immutable; later real outflows are separate movements and no refund/reversal workflow is introduced.


### 7.13. Commission recognition and agent accrual policy gate

The detailed draft is docs/finance/KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md (DRAFT / OWNER REVIEW REQUIRED). Expected commission basis, earned commission supported by partner-specific contractual evidence, reconciled cash receipts, agent-month accrual and actual agent payout are separate facts.

DDU/act dates do not independently prove commission entitlement; the trigger must be established by the applicable partner terms and evidence. Agent compensation follows the approved AGENT_COMPENSATION_POLICY.md: receipt-month 30/35/40% retroactive standard tiers, 45% own-client rate when criteria are evidenced, and a 30,000 RUB monthly floor for explicitly eligible agents during their first three guarantee months. The month must be closed before a tier is final. Cross-month partial receipts, unknown guarantee eligibility, incomplete own-client proof or incomplete split allocations require review.

Campaign-level agent cost cannot be inferred by multiplying each receipt by a static rate: the final agent-month tier is retroactive, and the guarantee floor may not be attributable to a single deal/campaign. Until a governed allocation method exists, such campaign contribution remains not_calculated.

## 7.13. Agent month close — draft gate (2026-12-13)

Проект закрытия месячного агентского начисления: `docs/finance/KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md`.

До утверждения владельцем:
- month-close snapshot и accrual workflow не активируются;
- нельзя создавать начисления или закрывать реальные периоды;
- допускаются только диагностические read-only данные;
- reconciled bank receipts остаются единственным основанием для cash-based paid-deal counter;
- несколько receipts одной сделки в одном месяце дают одну paid deal;
- cross-month partial receipts блокируют финальное начисление до утверждения правила;
- approved snapshot должен быть версионированным и неизменяемым, содержать cutoff, policy/algorithm version, input movement IDs, доказательства и approver;
- поздние данные не должны молча переписывать approved snapshot;
- выплаты подтверждаются отдельными reconciled bank movements и allocation к исходному compensation month;
- KEY OS не инициирует платежи и не превращает переплату в автоматический долг агента.

Campaign-level agent compensation remains unavailable for exact margin where guarantee allocation or final month-tier calculation is unresolved. Existing cash receipts, accruals and payouts must remain separate measures.


## 7.14. Agent compensation obligation and payout allocation design gate

Design draft: `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`.

Static source review confirms that `key_finance_expenses` is currently a typed expense-obligation register (direct deal cost/company overhead), `key_finance_agent_commission_allocations` is a deal-level agent/rate allocation rather than an accrual, and `key_finance_movements.agent_payout` carries agent/compensation month but currently requires a deal reference. A canonical agent-compensation obligation and explicit payout-movement-to-obligation allocation bridge were not found in the inspected source paths.

Do not create a parallel agent payable ledger and do not force agent accruals into current expense rows with a fake deal/cost class. Before implementation, the owner must decide whether to extend the existing canonical obligation register or approve a controlled generalized obligation model. A payout allocation bridge should support one payout to multiple obligations and multiple payouts to one obligation, with append-only, amount/currency/agent/month validation. Reconciled bank movement remains the only payout evidence. No automatic agent debt, clawback, refund/reversal or bank payment execution.

The proposed design is not approved for schema/runtime. No migration or source behavior was changed; all finance movements remain immutable and bank-executed.


## 7.15. Unified obligation register design gate

Design draft: `docs/finance/KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md`.

Recommended architecture: evolve existing `key_finance_expenses` as the sole operational obligation register, retaining its physical name initially and adding typed obligation semantics only after owner approval. Do not create parallel agent-accrual, supplier-bill, tax-payable or generic payable ledgers. Keep obligations, month-close snapshots, commission bases, bank movements, budgets and P&L recognition separate.

The current expense table is limited to direct-deal/company-overhead classes; movement `expense_id` is a single target. A future append-only movement-to-obligation allocation bridge is proposed to support one actual bank movement allocated across multiple obligations and multiple partial movements settling one obligation. Legacy `expense_id` compatibility and duplicate-settlement prevention require explicit preflight and precedence rules.

P&L treatment must be an independent approved dimension: not every payable is an expense, tax payment is not automatically tax expense, and owner distribution is not operating expense. Agent compensation obligation must reference an approved immutable month-close snapshot and canonical agent identity. No payment initiation; only reconciled bank movements establish paid settlement. Design is not approved for schema/runtime.


## 7.16. Obligation lifecycle and approval gates

Design draft: `docs/finance/KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md`.

Static review of the current candidate SQL/repository confirms that expenses currently expose only `planned/accrued/cancelled`, a single `approved_by` field, and `recordExpense` creation with one authorization callback; no separate submit/approve/accrue/cancel command workflow or append-only obligation lifecycle event log was found in the inspected paths. `expense_payment` currently requires an accrued expense. The proposed richer Draft → Planned → Submitted → Approved → Accrued lifecycle is a design, not current behavior.

Approval is distinct from accrual; accrual requires a typed recognition event, policy and evidence. Settlement remains a separate computed projection from reconciled movement allocations. Planned/approved records are not accrued payables; overdue is computed only for accrued outstanding obligations. Accrued obligations cannot be silently cancelled or edited. No bank payment initiation. The lifecycle draft is not approved for schema/runtime.


## 7.17. CFO financial calendar and liquidity forecast gate

Design draft: `docs/finance/KEY_OS_CFO_FINANCIAL_CALENDAR_AND_LIQUIDITY_FORECAST_DESIGN_DRAFT_2026-12-13.md`.

The calendar separates reconciled actual cash, accrued obligation outstandings, approved/planned commitments, and forecast inflows. It is an analytical/read-only management view, not a payment system. Actual cash requires reconciled bank movements and a known account balance; unknown opening balance remains null and makes closing forecast incomplete. Amounts remain partitioned by account and currency unless an approved consolidation/FX policy exists.

Accrued obligations enter due buckets only for their unpaid balance after valid reconciled allocations. Approved/planned commitments remain separate scenario layers. Forecast inflows require unique source identity, evidence class and deduplication across pipeline stages; CRM leads/bookings/expected commission are not cash facts. Base/conservative/stress scenarios must expose assumptions; no probabilities, liquidity buffer or inflow dates may be invented. Cash shortfall is a warning, never an automatic payment, due-date change, agent holdback or obligation cancellation. Forecast snapshots are versioned; late data must not silently rewrite previously published snapshots. Draft is not approved for schema/API/UI/runtime.


## 7.18. Budgeting and plan-fact control gate

Design draft: `KEY_OS_BUDGETING_AND_PLAN_FACT_CONTROL_DESIGN_DRAFT_2026-12-13.md`.

No canonical budget register was found in the inspected finance/marketing contract scope; campaign budget therefore remains unavailable/null, not zero. The proposed single versioned budget plan uses hierarchical budget lines and dimensions (agency, department, team, cost center, budget owner, article, campaign/channel, currency, period and accounting basis). Parent/child allocations must not be double-counted; unallocated envelope remains visible.

Budget basis is explicit: recognized P&L, cash, commitment or forecast. Actuals compare only on matching basis, currency, scope and period. Reconciled bank movements are cash actual; accrued obligations and approved/planned commitments remain separate; CRM pipeline and expected commissions are forecast only. Missing or incomparable data yields not_comparable/not_calculated, never zero.

Approved budgets are immutable versions; reforecast/reallocation creates an auditable new version. Marketing budget is not actual spend or ROMI. Agent compensation budget is not accrual and cannot alter approved compensation or payable obligations. Overspend produces a review signal, not a payment block or movement mutation. Draft is not approved for schema/API/UI/runtime.


## 7.19. Management KPI and financial-result boundary

Management analytics design: `docs/analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md`.

The agency scorecard must distinguish operational activity, commercial outcomes and financial outcomes. Outbound interactions, meetings and completed tasks are activity; bookings and signed/completed milestones are distinct sales outcomes; earned commission, reconciled receipts and recognized contribution margin are separate financial layers. Cash receipts must not be presented as earned revenue or profit. Agent payouts are not a second P&L expense.

KPI ratios are calculated from aggregate numerators/denominators, with explicit cohort/event/accrual/cash basis, period, timezone, sample size, maturity and completeness. Never average agent percentages to derive agency conversion. Missing/zero denominator, ambiguous owner, immature cohort or incomplete attribution yields not_calculated/not_comparable/provisional, not zero.

Current agent KPI and sales analytics sources are candidate read models, not proof of production wiring. Historical agent-level conversion requires ownership-at-event evidence; current responsible_user_id alone can shift historical attribution after reassignment. Qualification cannot be inferred from operational lead status. Financial KPI and ROMI remain gated by approved recognition/attribution policies.
## 7.14. Canonical obligations and agent payout allocation — design gate (2026-12-13)

Target design: `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`.

- No parallel agent payable register. The target is one canonical typed obligations source covering existing expenses and approved agent compensation, subject to owner approval and migration design.
- Existing `key_finance_expenses` remains expense-specific today; do not write agent compensation into it through the current expense API or fake deal/cost_class values.
- The current SQL payout check requires agent_id and compensation_month; the stricter deal_id requirement is currently in repository/application validation and deal-allocation verification. This distinction must be preserved in the schema/API impact map.
- Approved calculation snapshot, canonical obligation, payout movement and settlement allocation are separate records.
- Only reconciled bank outflows can settle obligations, through explicit append-only allocation. No amount/name/date fuzzy matching; no over-allocation; no automatic agent debt.
- Historical movements remain immutable. No migration, runtime change, payable creation or payout execution is authorized by this draft.

## 7.15. Bank statement import and reconciliation — design gate (2026-12-13)

Design draft: `docs/finance/KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md`.

- Current candidate source has one-way movement reconciliation but no complete statement batch/line import, bank transaction identity, duplicate-file registry or statement-line provenance model.
- Import is read-only with respect to the bank; it cannot initiate payments or silently create/confirm cash movements.
- Raw files and statement lines require protected document storage; no real bank/PII data in Git, tests, logs or CI.
- Exact matching only; amount/name/date fuzzy matching is prohibited. Ambiguous/unmatched rows remain exceptions.
- A statement line can support a new movement only after explicit user classification and creation as unreconciled; reconciliation is a separate action with evidence.
- Existing reconciled movement evidence is never overwritten; a separate append-only provenance link is proposed.
- Batch completeness is distinct from parsed/imported/reconciled counts; partial statements cannot claim full-period reconciliation.
- No parser, upload endpoint/UI, staging schema, connector, migration or runtime change is authorized by this draft.

## 7.20. Unified financial journal and traceability — WP-0.4by design gate (2026-12-13)

Design draft: `KEY_OS_UNIFIED_FINANCIAL_JOURNAL_AND_TRACEABILITY_DESIGN_DRAFT_2026-12-13.md`.

The unified financial journal is a read-only projection over existing canonical records and source events, not a second ledger or generic event store. It connects Deal → commission basis/evidence/recognition → reconciled receipt → direct costs → approved agent month-close/obligation → reconciled payout/allocation; Campaign → reviewed UTM cohort → lead/deal → approved attribution → marketing spend → canonical expense → reconciled cash; Agent → month-close → obligation → payout; Bank account → statement batch/line → movement → reconciliation → cash flow.

Every item must expose source identity, event layer/basis, effective date, recorded_at, currency, explicit entity references, evidence/provenance, quality reasons and as-of/policy version. Operational, contractual, forecast, budget, commitment, accrual, cash, settlement, attribution, management result and control events remain separate. Do not aggregate across layers or currencies. Movement allocations do not create cash movements; payouts do not create a second P&L expense; recorded marketing spend is not payment evidence.

Static source review found existing separate read models but no complete cross-register journal/timeline contract. `getDealFinance` is deal-centric; CFO snapshot lacks campaign/spend, statement provenance, obligation lifecycle, settlement allocations, approved month-close, budget and recognition snapshots; marketing analytics is a separate campaign read model and ROMI remains not_calculated. This is a candidate-source finding, not production runtime verification.

No new journal table, duplicate event store, source/API/schema/UI/migration/test or runtime behavior is approved by this draft. Read-only projection, stable source IDs, access-checked drill-down and cursor pagination are proposed. P&L/contribution/ROMI remain blocked by existing policy gates.

## 7.21. Financial source-to-API map — WP-0.4bz (2026-12-13)

Inventory: `KEY_OS_FINANCIAL_SOURCE_TO_API_MAP_DESIGN_DRAFT_2026-12-13.md`.

The inspected candidate canonical stores include commission bases/evidence, expenses, movements, agent commission allocations, accounts, marketing spend, campaign identity/external IDs, reviewed UTM mappings and spend-to-expense allocations. Event Core write ownership is in `finance-repository.mjs`, read ownership in `finance-read-model.mjs`, campaign/spend/analytics in their separate marketing repositories. CRM HTTP routes and Local Admin BFF allowlist are not identical: account balances, movement history, accounts and transfers are implemented in inspected Event Core handlers but absent from inspected BFF allowlist; marketing spend POST is not forwarded; a legacy payout-reversal rule remains in the proxy allowlist without a matching inspected handler. These discrepancies must be resolved before UI wiring.

The current read models are not a complete journal: Deal Finance is deal-centric; agent payout remains deal-linked; CFO snapshot has a fixed 20,000 row cap and its date/as-of parameters do not uniformly filter all exported registers; opening_balance is null in the snapshot; campaign/agent/bank provenance and approved month-close/obligation/settlement events are missing. See inventory for exact source paths, routes, tables and limitations. This is static candidate-source review, not runtime verification. No source/API/schema/UI/migration change is authorized by this inventory.

## 7.22. Unified journal API contract and BFF route parity — WP-0.4ca (2026-12-13)

Draft: `KEY_OS_FINANCIAL_JOURNAL_API_CONTRACT_DRAFT_2026-12-13.md`.

WP-0.4ca corrected the inspected Local Admin BFF allowlist to forward only implemented Event Core methods: finance account balances GET (`asOf`), movement history GET (explicit bounded filter allowlist), account creation POST, internal transfers POST, and marketing spend POST. The obsolete payout-reversal route was removed. Mutations retain BFF session/CSRF checks and Event Core authorization/mutation verification. `/api/crm/finance/accounts` remains POST-only; no GET was invented.

The same draft proposes (but does not implement or authorize) a read-only `GET /api/crm/finance/journal` envelope, source-stable item IDs, typed semantic layers, cursor pagination, access-checked entity references and explicit completeness. It is not a new ledger or payment route. Agent month-close/obligation/settlement and bank statement provenance remain separate future gates. Regression tests were authored but not run. No DB, migration, Actions, runtime, browser or deployment.

## 7.23. First unified journal query slice — WP-0.4cb (2026-12-13)

Implemented in candidate source: read-only `GET /api/crm/finance/journal`, backed by `financeReadModel.listJournal` and forwarded through Local Admin BFF. It projects four independent canonical sources using `UNION ALL` (movements, expenses, commission bases, marketing spend) without cross-register one-to-many joins. It is not a new ledger and does not create financial events.

The initial filters are effective-date range, currency, semantic layer, typed entity and bounded offset pagination. No historical `asOf` is exposed because reconciliation state is not historized for historical reconstruction; no cursor is claimed. Completeness is explicitly partial for missing bank statement provenance, agent month-close/obligation, settlement allocation, approved attribution/recognition, budget and forecast sources. Marketing spend is explicitly not cash evidence; commission basis is not earned revenue; expenses are not cash payment. The endpoint does not calculate profit, contribution margin or ROMI. Tests are authored, not run. No schema, migration, DB, Actions, runtime, browser or deployment.


WP-0.4cb interpretation guard: only reconciled movement rows are classified into the journal `cash` layer. Unreconciled movement rows and cancelled expenses are `control` rows, not confirmed cash or active obligations. Commission-basis rows use `created_at::date` only because the current canonical table has no contract-effective date; the journal emits an explicit quality warning. These facts must not be used to infer P&L or contribution margin.
WP-0.4cc bank traceability boundary: journal responses include a bounded account-reference/currency diagnostic over existing canonical movements only. It reports account-link anomalies, reconciliation counts and opaque evidence-ref presence. It does not prove statement import, line matching or bank reconciliation coverage; `statement_provenance_status=not_available`. An opaque movement `evidence_ref` must not be interpreted as a bank statement line identifier. No new bank ledger or statement ingestion capability is implied.

WP-0.4cd owner-decision gate: bank statement ingestion remains design-only. Nine owner decisions are documented with proposed defaults, but none is approved by implication. Until the relevant bank/format, secure storage, roles/separation, exception closure, identifiers, date mapping, aggregate/fee/transfer evidence, append-only provenance cardinality and security controls are explicitly approved, do not add statement tables, parsers, upload APIs/UI or runtime integration. Existing canonical movements and their one-way reconciliation/evidence remain unchanged.

WP-0.4cd provider candidate update: owner indicated Tochka Bank as the likely first statement source. Its documented statement API is asynchronous JSON, requires `ReadStatements`, returns opening/closing balances and booked transactions in final `Ready` status, and exposes both account-currency amount and RUB-converted amount. This is a candidate design profile only; no provider credentials, connection or scopes are approved. Only read-only statement access is in scope. Payment creation/signing and execution are excluded. AmountNat must not become an FX reporting basis without approved FX policy.


### WP-0.4ce — single-account Tochka scope (2026-12-13)

Owner confirmed the initial bank integration scope as one Tochka Bank settlement account. First-slice design is single-account: one fixed provider `accountId` mapped to one canonical KEY OS finance account alias/currency; no account switcher, multi-account orchestration or multi-tenant onboarding. Exact account ID, legal account owner, currency, and provider-approved auth mode remain activation prerequisites. ReadStatements-only; no payment/write permissions. The data model must retain a provider/account namespace for future extension. This scope decision does not approve credentials, storage, schema, migrations, parser, API/UI, connector or runtime activation.


WP-0.4cf — Tochka adapter preparation: Event Core now composes a disabled-by-default `bankIntegrations.tochka` adapter. It defines an asynchronous statement transport seam, strict normalized statement/transaction validation, provider-stable transaction identities, separate booking/value dates and separate `amount`/`amountNat` fields. Normalized rows remain import candidates only: no persistence, canonical movement creation, reconciliation, or payment capability. Exact raw API mapping, JWT/token acquisition, secret storage, retries and live provider verification remain future tasks. Tests AUTHORED / NOT_RUN; no Actions, DB, migrations, runtime deployment or bank requests.


WP-0.4cg — private bank-statement archive: a disabled-by-default server-side archive adapter may store bounded original JSON artifacts under opaque deterministic keys, with SHA-256 integrity metadata, server-side encryption request and conditional create-only writes. Only put/head/read are exposed; no list, public URL, delete or overwrite. Archive evidence is not a cash movement and cannot mutate or reconcile movements. No archive is enabled until bucket region, encryption, IAM, retention, backup/audit and credential separation are owner/security approved. Import-batch/line metadata and append-only provenance remain separate future schema work. No live bucket, credentials, API, DB, migration or deployment.


WP-0.4ch — Tochka statement import pipeline: source-level orchestration now preserves original provider response bytes, archives them before candidate preparation, performs optional exact source-identity duplicate lookup and exact-only movement-candidate lookup, and validates statement opening/closing balance arithmetic using decimal integer scaling. It classifies duplicates, one exact candidate, ambiguous exact candidates and unmatched lines for review. Existing archive conditional-write conflicts stop for identity review. This is in-memory candidate preparation only: no import rows, cash movements or reconciliation are created. No API, scheduler, DB, migration, credentials, bank API or deployment.


WP-0.4ch runtime seam: Event Core accepts explicit future injection for fixed Tochka account ID, read-only transport, private archive storage and read-only exact identity/movement lookups. Defaults remain disabled/unconfigured; this does not add bank connectivity, credentials, persistence or reconciliation.


WP-0.4ch safety refinement: pipeline enablement requires both injected read-only exact lookup contracts; absence of either keeps it disabled rather than silently classifying every row as unmatched. Archive conditional-create retries are idempotent only when the existing object's stored SHA-256 matches the new original bytes; content mismatch or unverifiable metadata is a hard identity conflict for review. Signed opening/closing balances are validated before the archive write. No persistence or reconciliation.


WP-0.4ci — durable statement registry design: proposed append-only import batches, statement-line occurrences, provider transaction identity index for overlapping statement periods, and append-only statement-line↔movement provenance decisions. Metadata stores keyed fingerprints, not raw provider identifiers; raw source documents remain in the private archive. Provenance is distinct from reconciliation and never changes movement facts. Owner/security decisions remain open for HMAC key lifecycle, account mapping, relationship cardinality, retention, roles and conflict handling. A pure source-level contract builder produces `not_persisted` batch/line drafts; no DB writes, schema, migration or endpoint. Tests AUTHORED / NOT_RUN.


WP-0.4ci runtime seam: the pure statement registry draft builder is exposed through Event Core composition for later orchestration. No fingerprint key, database persistence or bank activation is configured.


WP-0.4cj persistence boundary: a pure transaction-plan contract and non-runnable SQL draft describe future statement registry persistence. Same identity + same digest is a read-only replay; a different or unverifiable digest is a hard conflict. Candidate provenance is separate from movement reconciliation. No financial movement writes, payment execution, migration or database persistence are enabled.


## 7.24. Working Product First — финансовый контур (WP-0.4ck, 2026-12-13)

KEY OS is management finance control, not a payment system. Bank/cash execution happens outside KEY OS. The Local Admin finance workspace already provides balances, movements, reconciliation queue, expense obligations, agent compensation/payout views, commission basis/receipt entry and period cash movement summaries. Event Core finance repository/read model/routes are present in candidate source; this is not runtime acceptance. Root CFO Cockpit is a separate component and is not assumed integrated.

Priority:
- P0: daily usable finance overview; clear distinction between obligation/accrual, registered payment, reconciled cash and outstanding amount; cumulative agent balance/carry-forward correctness; reliable incomplete-data states; acceptance of existing flows.
- P1: one-account read-only Tochka statement ingestion and simple exact-match/manual-exception workflow only after P0.
- P2: P&L, contribution margin, ROMI, budgets and forecasts after owner approval of recognition, attribution and FX policies.

Statement registry persistence, migration 080, HMAC lifecycle and extended provenance are parked. Do not create a second ledger or payment execution path. The Local Admin labels now explicitly say that payment/transfer facts are recorded after execution outside KEY OS. Tests AUTHORED / NOT_RUN. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


## 7.25. WP-0.4cl — executive finance summary

The existing Local Admin Finance workspace is the first management interface; no separate CFO application or parallel ledger is required for P0. The executive summary displays:
- confirmed account balances per account/currency and as-of date;
- period reconciled external inflows, outflows and net movement by currency;
- unreconciled inflows/outflows separately;
- internal transfers separately, excluded from external cash-flow totals;
- accrued expenses, registered payment amounts, reconciled payment amounts, pending reconciliation amounts and remaining amount to register, only when the expense list is complete;
- agent deal-level calculated share, registered payouts, bank-reconciled payouts, pending reconciliation, historical difference and provisional availability as distinct values. The deal-level share/availability is not final agent month-close accrual; retroactive tiers, guarantees and cross-month policy decisions are not resolved here, and no automatic agent debt is created.

Event Core `getOverview` now returns `internalTransfers` separately and excludes internal-transfer legs from `movements`. UI aggregation uses exact decimal arithmetic and does not combine currencies. These are source-level changes; tests are AUTHORED / NOT_RUN. No runtime, browser, DB, migration, Actions, bank API, storage or deployment acceptance. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


## 7.26. WP-0.4cp — cumulative agent month-end balance contract

For each agent and currency, each month-end snapshot is calculated as-of the actual date: historical reconciled commission receipts through `as_of_date` multiplied by the immutable deal allocation rate, less payout movements actually dated on or before that date. A payout dated in a later month cannot reduce an earlier month-end balance, even if its `compensation_month` attributes it to the earlier remuneration period.

The snapshot exposes separate values for earned-to-date, evidence-eligible earned-to-date, all registered payouts, reconciled payouts, pending-reconciliation payouts, earned-minus-reconciled-payout difference, and provisional available amount. Provisional availability subtracts all registered payouts (including unreconciled ones) from evidence-eligible earned and is floored at zero. Pending payout amounts reserve availability but do not count as reconciled cash. The historical difference is an analytical comparison only: it is not an agent debt, payable instruction, or automatic obligation. No cross-currency netting, historical movement edits, reversals, or payment execution are permitted. Current-month snapshot uses the supplied `toDate`, not a future calendar month-end.

Evidence eligibility caveat: the evidence gate in these historical cash-date snapshots reflects the currently active/valid evidence state at report time. The existing evidence model does not provide a complete dated history from which prior-month evidence eligibility can be reconstructed as it was known at each historical month-end. UI/API labels therefore explicitly say “under current evidence state”; do not interpret this component as a historically frozen month-close approval.

Reconciliation timing: the month-end snapshot uses `movement_date <= as_of_date` and also applies the immutable `reconciled_at` timestamp against the exclusive UTC start of the following day. A movement reconciled after the snapshot cutoff is treated as pending in that earlier snapshot, even if its current row status is now reconciled. The current-month snapshot is date-based through the supplied `toDate`; this is not a formal accounting close or a frozen ledger extract.

Timezone decision still required before formal month-close: the current read model uses an explicit UTC end-of-day cutoff for `reconciled_at` to avoid dependence on PostgreSQL session timezone. This is a deterministic source-level convention, not an owner-approved agency accounting timezone. Before treating snapshots as official closed periods, configure and approve the agency timezone; no such configuration is introduced in this package.

Verified opening-balance / history-coverage gate: the present schema has no approved history-coverage marker or independently verified opening agent balance. Therefore the month-end query may expose cumulative totals of recorded movements as diagnostic history only; `recorded_history_difference` is not an outstanding balance, debt or payable. API `balance_status` is `not_available` and `outstanding_as_of` is `NULL` until an explicit, owner-approved coverage/opening-balance source exists. UI labels this as unavailable and does not render a fabricated zero. No migration or opening-balance registry is introduced in this package.

Confirmed carry-forward remains deliberately `not_available` (`outstanding_as_of = null`) until the complete historical movement set and opening balance are verified. The month-end query returns analytical cumulative components and an explicitly labelled recorded-history difference, but it does not promote that difference into a confirmed balance, debt, or payable. The UI shows the confirmed balance as unavailable rather than substituting zero or presenting an unverified calculation as authoritative.


Balance availability decision: the API returns `balance_status='not_available'` and `outstanding_as_of=null` for these snapshots. This is intentional: the available source does not establish a validated opening balance or prove completeness of the full historical movement population. `recorded_history_difference` is only a comparison across records currently available; it must never be labelled or consumed as the agent's payable balance. `provisional_available_under_current_evidence_state` is a planning indicator only, not an approved payable or payment instruction. The Local Admin explicitly displays the unavailable balance as `—`, not zero.


### WP-0.4cq — prerequisite for a real agent payable balance (design only)

Static schema review confirms that `key_finance_accounts.opening_balance` is an evidence-backed baseline for bank/cash account funds only. It is not an agent-compensation opening balance and must never be reused for that purpose. The current schema has no equivalent validated opening payable baseline per agent/currency, and the available movement history has not been proven complete from inception.

A future real `outstanding_as_of` calculation requires, at minimum: (1) a separately defined immutable opening compensation baseline per agent and currency, effective from a stated date and supported by evidence; (2) an explicit rule distinguishing amounts owed to the agent from any prior advances, without silently converting an overpayment into an agent debt; (3) complete post-baseline commission-receipt and payout movement history, with movement-date and reconciliation-time cutoffs; and (4) a documented close policy for retroactive allocation/evidence changes. The bank-account opening baseline, monthly `net_due`, current document eligibility, and an unverified historical difference are not substitutes. Until these prerequisites and an authorized append-only correction policy are designed and approved, keep `balance_status='not_available'` and `outstanding_as_of=null`. No schema change or migration is part of this design note.
