# KEY OS — Working Product First: финансовый контур

**Дата:** 2026-12-13  
**Версия:** 1.0  
**Статус:** OWNER DIRECTION CAPTURED / SOURCE-LEVEL REASSESSMENT / NOT RELEASE ACCEPTANCE  
**Work package:** WP-0.4ck  
**Продуктовый принцип:** KEY OS — операционная система агентства и система управленческого финансового контроля. Это не банк, не платёжный шлюз и не отдельная банковская бухгалтерская платформа.

## 1. Решение о приоритетах

Остановить расширение банковской инфраструктуры после WP-0.4cj. WP-0.4ck переопределён: вместо repository writer для постоянного реестра банковских строк выполнить product-first переоценку существующего финансового контура.

Не продолжать сейчас:
- database writer для statement registry;
- миграцию 080 и любые новые statement tables;
- HMAC key lifecycle / cross-version identity implementation;
- расширение append-only provenance и cardinality;
- новые archive/storage/API/UI механизмы вокруг импорта выписок.

Все уже созданные adapter, archive, pipeline, schema и transaction-plan artifacts сохраняются как candidate/future design. Их не удалять и не активировать. Они не являются блокером первой полезной версии финансового управления.

## 2. Продуктовая граница

Все реальные банковские платежи и переводы выполняются в банке или кассе вне KEY OS. KEY OS:
- фиксирует обязательства и начисления;
- регистрирует факт уже состоявшегося поступления или списания;
- связывает фактическое движение с расходом, комиссией, агентом, сделкой или другим основанием;
- хранит статус сверки и подтверждающую ссылку;
- показывает остатки, ДДС, обязательства и управленческую аналитику.

KEY OS не инициирует, не подписывает, не отправляет, не планирует, не одобряет и не исполняет банковские платежи. Запись в KEY OS не должна восприниматься как перевод денег. Проведённое движение остаётся неизменяемым фактом; последующее обратное движение — отдельная независимая запись по факту.

## 3. Что уже существует в candidate source

Ниже — наличие исходного кода, не доказательство production/runtime acceptance.

### 3.1. Local Admin finance workspace

В `apps/local-admin/public/app.js` уже реализован единый финансовый экран со следующими разделами:
- остатки по счетам и движения вне подтверждённого остатка;
- очередь сверки и полная история денежных движений;
- сводка движений за период;
- реестр расходов/обязательств с начисленным, оплаченным, сверенным и остатком;
- накопительные итоги вознаграждений агентов;
- помесячная ведомость и история выплат;
- база ожидаемых комиссий;
- формы регистрации учётного счёта, расхода, основания комиссии, фактического поступления, агентского распределения, выплаты и внутреннего перевода;
- ручная сверка существующего движения по ссылке на банковский/кассовый документ.

Это уже значительный продуктовый фундамент. Следующая работа должна улучшать ясность, корректность и ежедневные сценарии этого экрана, а не создавать параллельный CFO-интерфейс или ещё один реестр.

### 3.2. Event Core

В candidate source присутствуют:
- finance repository с транзакционными командами регистрации расходов, движений, выплат и сверки;
- finance read model с обзором, счетами/остатками, сделками, агентами, расходами, историей движений и read-only journal;
- manager-only finance routes и отдельные named-action / CSRF / repository policy checks;
- BFF allowlist для финансовых маршрутов.

### 3.3. Маркетинговая аналитика

В UI/read model уже отображаются:
- лиды, брони, завершённые сделки и конверсии;
- source/channel и наблюдаемые UTM-когорты;
- проверенные точные UTM → Campaign mappings;
- записанные расходы, стоимость лида/брони/завершённой сделки;
- отдельные финансовые компоненты кампаний: сверенные комиссионные поступления, начисленные прямые расходы, производная агентская доля, распределённый маркетинговый расход и сверенные/несверенные оплаты.

Эти компоненты не являются прибылью или ROMI. ROMI остаётся `not_calculated` до утверждения recognition, attribution, agent-compensation allocation и marketing-cost policy.

### 3.4. Что не считается готовым

- Отдельное root CFO Cockpit не считается интегрированным интерфейсом Local Admin без отдельной проверки.
- Read-only journal API существует, но не является обязательным пользовательским экраном первой версии.
- Bank statement import pipeline и registry пока не имеют постоянного DB persistence и не должны считаться рабочей банковской интеграцией.
- Agent month-close / unified obligations / settlement allocation остаются проектами; deal-centric payout и месячный `net_due` имеют ограничения для переноса остатков между месяцами.
- P&L, contribution margin и ROMI не должны показывать фиктивные значения или выводиться из одного банковского движения.
- Source-level наличие маршрутов и UI не подтверждает браузерную, PostgreSQL или эксплуатационную готовность.

## 4. Исправление пользовательской семантики

В Local Admin финансовом экране изменены формулировки, чтобы исключить впечатление, что KEY OS отправляет деньги:
- «Открыть счёт или кассу» → «Добавить счёт в управленческий учёт»;
- «Оплатить» → «Записать факт оплаты»;
- «Выплатить» → «Записать факт выплаты»;
- «Провести перевод» → «Записать состоявшийся перевод»;
- добавлено явное сообщение, что платежи/переводы выполняются вне KEY OS;
- регистрация поступления обозначена как фиксация уже полученных денег.

Изменения затрагивают только тексты интерфейса и не меняют API, команды или финансовые данные. Добавлен source-contract test для границы исполнения платежей; тест AUTHORED / NOT_RUN.

## 5. Приоритеты первой рабочей версии

### P0 — сделать текущий финансовый контур пригодным для ежедневной работы

1. **Один управленческий обзор.** На первом экране руководитель должен видеть по каждой валюте: подтверждённые остатки, поступления/расходы за период, несверенные движения, начисленные обязательства, оплаченные суммы и остатки к оплате.
2. **Единая картина обязательств без второго ledger.** Использовать текущие canonical expenses и агентские начисления/выплаты. До утверждения единого typed obligation model показывать типизированные раздельные блоки; не складывать несопоставимые обязательства в одну сумму.
3. **Агентские выплаты без ложного месячного нуля.** Чётко разделить начислено, фактически выплачено, ожидает сверки и остаток к выплате. Перенос между месяцами должен опираться на as-of cumulative balance и утверждённую month-close policy, а не на месячный `net_due` как будто это rolling balance.
4. **Расходы и платежи.** Различать плановый расход, начисленное обязательство, зарегистрированный факт оплаты, сверенную оплату и остаток. Реестр рекламных затрат не является доказательством списания денег.
5. **ДДС.** Строить только по фактическим подтверждённым движениям; внутренние переводы исключать из консолидированного прихода/расхода; валюты не складывать; неизвестный opening balance не превращать в ноль.
6. **Понятные ошибки и неполные данные.** Если набор не загружен, период неполон или данные неоднозначны — показывать состояние/причину, а не пустой ноль.
7. **Приёмка существующих сценариев.** После снятия отдельного запрета владельца провести разрешённые unit, PostgreSQL, composed HTTP, browser и end-to-end acceptance по уже реализованным потокам. До этого статусы остаются SOURCE_PRESENT / NOT_RUNTIME_VERIFIED.

### P1 — минимальная банковская интеграция

Только после готовности P0:
- один банк (Точка) и один расчётный счёт;
- только read-only получение выписки;
- нормализация банковских строк и простой экран исключений;
- точное сопоставление с уже зарегистрированными движениями;
- ручное решение для неоднозначных случаев;
- подтверждение сверки не создаёт новое движение и не меняет уже проведённое движение.

Для первой рабочей версии не требуется отдельная сложная инфраструктура доказательств, если имеющейся ссылки на банковский документ и контролируемого workflow достаточно. Постоянный statement registry возвращается в работу только при доказанной продуктовой необходимости и после owner/security approval.

### P2 — расширенная управленческая аналитика

- утверждённая политика признания выручки и расходов для P&L;
- утверждённая модель атрибуции и зрелости когорт для contribution margin / ROMI;
- бюджеты и план-факт по единой базе сравнения;
- прогноз ликвидности;
- расширенный journal/drill-down только если текущие экраны не дают руководителю нужного ответа.

## 6. Что заморожено

Следующие артефакты остаются в репозитории как будущая техническая заготовка, но не входят в P0/P1:
- WP-0.4ci statement registry metadata/provenance;
- WP-0.4cj pure persistence transaction plan и `080_...sql.draft`;
- private S3 archive hardening beyond the current disabled scaffold;
- HMAC key rotation and cross-version identity;
- detailed provenance cardinality / event history expansion.

Никаких миграций, DB persistence, bank credentials, live API calls, storage activation или runtime activation в рамках WP-0.4ck не выполняется.

## 7. Критерий «финансовый контур полезен в работе»

Руководитель агентства, открыв финансовый экран, без ручной сборки нескольких отчётов может ответить:
1. Сколько подтверждённых денег на каждом счёте и в какой валюте?
2. Сколько фактически поступило и списано за выбранный период?
3. Какие движения ещё не сверены и почему?
4. Кому и сколько начислено/предстоит выплатить?
5. Сколько уже выплачено, сколько подтверждено банком и сколько осталось?
6. Какие расходы начислены, какие оплачены и какие просрочены?
7. Сколько потрачено на маркетинг по каналам/кампаниям и какие результаты наблюдаются?
8. Какие цифры нельзя рассчитать из-за отсутствующих данных или неутверждённой политики?

Каждая сумма должна иметь валюту, период/as-of, источник и понятный статус. Денежный поток не называется прибылью; начисление не называется оплатой; маркетинговый расход не называется ROMI.

## 8. Verification and release status

Static retrieval of candidate source confirms the listed UI/API/repository components and the UI wording correction. The payment-boundary test is AUTHORED / NOT_RUN. No tests, GitHub Actions, PostgreSQL, migrations, browser, server, bank API, object storage or deployment were run.

Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`. This reassessment changes development priority; it does not certify operational readiness.


## 9. WP-0.4cl — executive finance summary in existing Local Admin

Implemented a first management-facing summary inside the existing Finance workspace; no parallel CFO app or new ledger was introduced.

- Confirmed account balances are surfaced as separate per-account/per-currency cards with as-of date and pending inflow/outflow.
- Period cash-flow summary groups by currency and shows reconciled external inflows, reconciled external outflows, net external movement, and unreconciled inflow/outflow separately.
- Event Core overview now excludes `internal_transfer` legs from external movement totals and returns a separate `internalTransfers` breakdown by currency and reconciliation status. Internal transfer legs are shown as a separate informational total and are not netted into external DДС.
- Accrued expense obligations are summarized by currency with original accrued amount, registered payment amount, reconciled payment amount, pending reconciliation amount and remaining amount to register. If the expense list is paginated/truncated, aggregate totals are deliberately withheld and the UI says the register is incomplete.
- Agent totals are shown cumulatively by currency with registered payouts, bank-reconciled payouts, pending reconciliation, historical difference and provisional availability shown separately. The calculated share and availability are explicitly provisional: the current deal-level allocation view is not an approved month-close accrual and does not include all retroactive monthly tiers, guarantees or cross-month policy decisions. Historical difference is not an automatically created agent debt.
- External outflows are labelled as outflows, not all as expenses. Monetary aggregation in the UI uses exact decimal-string/BigInt arithmetic; currencies are never combined. Missing data is displayed as unavailable rather than a fabricated zero.

Files changed:
- Event Core `finance-read-model.mjs` and `finance-read-model.test.mjs`.
- Local Admin `public/app.js` and `finance-overview-request-sequence.test.mjs`.

Tests added/authored only: backend overview test distinguishes external movements from internal transfer legs; Local Admin source-contract tests cover the management summary, exact decimal aggregation, currency separation, incomplete expense-list handling and agent balance semantics. **AUTHORED / NOT_RUN.**

No test runner, GitHub Actions, browser, server, PostgreSQL, migration, bank API, object storage or deployment was run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


**WP-0.4cl clarification:** the management summary's agent totals are lifetime/cumulative across all counted movement history as of the data snapshot; they are not limited to the selected cash-flow period. The monthly statement remains period-bounded (up to the preceding 12-month window). The UI labels this distinction explicitly. Tests AUTHORED / NOT_RUN.


### WP-0.4cm — cash aggregate integrity

Static source review found that the executive period cash-flow UI used a zero fallback when an exact decimal aggregation returned `null` (invalid/unavailable input), conflating unavailable data with a true zero. The fallback was removed: a missing/invalid aggregate now remains unavailable (`—`), and net movement also remains unavailable when either side cannot be calculated. A Local Admin source-contract test was authored to guard this distinction. No change to financial records, reconciliation semantics, bank integration, or schema. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cn — lifetime agent totals: independent movement aggregates

Static review found a join-multiplication defect in the lifetime agent totals query: commission receipt rows and agent payout rows were joined together before aggregation, so multiple receipts and multiple payouts on one deal could multiply both totals. The query now aggregates reconciled commission receipts and agent payouts independently with separate lateral aggregates, then combines the per-deal results. This preserves the existing agent allocation owner, currency grouping, reconciliation statuses and immutable movement history. A source-contract test guards the independent aggregates and rejects the former combined movement join. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4co — agent payout attribution month versus cash month

Static source review confirms two distinct month dimensions in the agent statement: `compensation_month` attributes a payout to the remuneration period it settles; `movement_date` records when the cash outflow actually occurred. Monthly `paid_total` / reconciliation status are grouped by the compensation month, while `cash_paid_out` / pending cash outflow are grouped by actual movement month. The payout history UI now labels these columns explicitly as “Дата фактической выплаты” and “Месяц вознаграждения”. Source-contract assertions guard both SQL date bases and UI labels. This is reporting clarification only: no carry-forward balance is inferred from period `net_due`, no movement facts are edited, and no debt is created. Tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cp — cumulative agent balances at month-end

The existing agent monthly summary now returns `balancesByMonth`: one cumulative snapshot per agent/currency for each month in the requested (maximum 366-day) window. Historical reconciled commission receipts and payout movements are accumulated independently through each month-end (`movement_date <= as_of_date`); the current partial month is cut off at the requested `toDate`. `compensation_month` remains the remuneration-period attribution dimension for the monthly payout statement and is deliberately not used to determine when cash reduced the cumulative balance.

Each snapshot separates earned-to-date, evidence-eligible earned-to-date, all registered payouts, reconciled payouts, payouts pending reconciliation, earned-minus-reconciled-payout difference, and provisional available amount (evidence-eligible earned less all registered payouts, floored at zero). The historical difference is informational, not an automatically created agent debt; pending payouts reserve provisional availability but do not count as reconciled cash. Currency partitions remain separate. Existing movement history is read-only and unchanged. Local Admin now renders month-end snapshots in the existing management summary; no parallel ledger or new payment workflow was added. Source-contract tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Evidence eligibility caveat: the evidence gate in these historical cash-date snapshots reflects the currently active/valid evidence state at report time. The existing evidence model does not provide a complete dated history from which prior-month evidence eligibility can be reconstructed as it was known at each historical month-end. UI/API labels therefore explicitly say “under current evidence state”; do not interpret this component as a historically frozen month-close approval.

Reconciliation timing: the month-end snapshot uses `movement_date <= as_of_date` and also applies the immutable `reconciled_at` timestamp against the exclusive UTC start of the following day. A movement reconciled after the snapshot cutoff is treated as pending in that earlier snapshot, even if its current row status is now reconciled. The current-month snapshot is date-based through the supplied `toDate`; this is not a formal accounting close or a frozen ledger extract.

Timezone decision still required before formal month-close: the current read model uses an explicit UTC end-of-day cutoff for `reconciled_at` to avoid dependence on PostgreSQL session timezone. This is a deterministic source-level convention, not an owner-approved agency accounting timezone. Before treating snapshots as official closed periods, configure and approve the agency timezone; no such configuration is introduced in this package.

Verified opening-balance / history-coverage gate: the present schema has no approved history-coverage marker or independently verified opening agent balance. Therefore the month-end query may expose cumulative totals of recorded movements as diagnostic history only; `recorded_history_difference` is not an outstanding balance, debt or payable. API `balance_status` is `not_available` and `outstanding_as_of` is `NULL` until an explicit, owner-approved coverage/opening-balance source exists. UI labels this as unavailable and does not render a fabricated zero. No migration or opening-balance registry is introduced in this package.

Confirmed carry-forward remains deliberately `not_available` (`outstanding_as_of = null`) until the complete historical movement set and opening balance are verified. The month-end query returns analytical cumulative components and an explicitly labelled recorded-history difference, but it does not promote that difference into a confirmed balance, debt, or payable. The UI shows the confirmed balance as unavailable rather than substituting zero or presenting an unverified calculation as authoritative.


Balance availability decision: the API returns `balance_status='not_available'` and `outstanding_as_of=null` for these snapshots. This is intentional: the available source does not establish a validated opening balance or prove completeness of the full historical movement population. `recorded_history_difference` is only a comparison across records currently available; it must never be labelled or consumed as the agent's payable balance. `provisional_available_under_current_evidence_state` is a planning indicator only, not an approved payable or payment instruction. The Local Admin explicitly displays the unavailable balance as `—`, not zero.


### WP-0.4cq — prerequisite for a real agent payable balance (design only)

Static schema review confirms that `key_finance_accounts.opening_balance` is an evidence-backed baseline for bank/cash account funds only. It is not an agent-compensation opening balance and must never be reused for that purpose. The current schema has no equivalent validated opening payable baseline per agent/currency, and the available movement history has not been proven complete from inception.

A future real `outstanding_as_of` calculation requires, at minimum: (1) a separately defined immutable opening compensation baseline per agent and currency, effective from a stated date and supported by evidence; (2) an explicit rule distinguishing amounts owed to the agent from any prior advances, without silently converting an overpayment into an agent debt; (3) complete post-baseline commission-receipt and payout movement history, with movement-date and reconciliation-time cutoffs; and (4) a documented close policy for retroactive allocation/evidence changes. The bank-account opening baseline, monthly `net_due`, current document eligibility, and an unverified historical difference are not substitutes. Until these prerequisites and an authorized append-only correction policy are designed and approved, keep `balance_status='not_available'` and `outstanding_as_of=null`. No schema change or migration is part of this design note.


## Current-main correction: finance UI, API and exact-money claims — 2026-12-24

Sections 3.1 and 9 above record an earlier candidate branch/source snapshot and are not accurate descriptions of current `main`:

- Current `apps/local-admin/public/app.js` is CRM-only; it contains no Finance workspace, no `finance` UI code and no Finance API request. The claims that Local Admin renders the executive finance summary and month-end agent snapshots are not current-main implementation evidence.
- The current CFO UI source is separate at `apps/cfo-cockpit/src/CFOCockpit.jsx`; it is not mounted by Local Admin, has no package manifest/entrypoint, and uses browser `localStorage` rather than Event Core Finance API.
- Event Core `finance-repository.mjs` and `finance-read-model.mjs` are source-present and have test files, but are not imported by `server.mjs`; `http-server.mjs` and `crm-http.mjs` expose no Finance routes; Local Admin BFF has no Finance allowlist. The claimed read-only journal API is therefore not a current HTTP API.
- The exact decimal/BigInt aggregation claim in §9 is not supported by current code. `cfoCockpitKernel.mjs` and `cfoCockpitAdapters.mjs` use JavaScript Number, `Math.round` and floating-point tolerances. `rubMoney.mjs` exists but is not imported by the application kernel/adapters/view-model; only its test imports it. The current view-model path does not meet the decimal-string contract.
- The 30/35/40 standard commission tiers, 45% own-client rate, 30,000 ₽ first-three-month guarantee and next-month 15th payout date appear in the isolated kernel, consistent with the owner-approved working compensation policy. This is not a deployed or legally reviewed payroll process; the kernel remains Number-based and unmounted.
- The source/read-model and test additions described above remain historical candidate implementation evidence. All tests are AUTHORED / NOT_RUN; no Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment was run.

Current finance status: schema/repository/read-model/calculation/UI components exist in separate source locations, but there is no mounted Finance API or Local Admin Finance UI and no accepted operational financial system. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
