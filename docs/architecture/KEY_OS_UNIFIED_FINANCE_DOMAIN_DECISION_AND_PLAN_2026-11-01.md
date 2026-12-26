# KEY OS — единый CRM + Finance domain: архитектурное решение и план интеграции

**Дата:** 2026-11-01  
**Статус:** OWNER-APPROVED ARCHITECTURAL DIRECTION / IMPLEMENTATION PLAN  
**Область:** внутренняя операционная система одного агентства KEY  
**Release status at original decision date:** INTERNAL_ONLY; это решение не разрешает production deployment, включение защищённых маршрутов или импорт реальных персональных/банковских данных.

**Reading boundary:** this remains the owner-approved CRM + Finance architectural direction; its phased plan and implementation tables are dated planning evidence, not the current backlog or runtime map. Later Current-main correction at the end supersedes earlier implementation-status statements. Current capability/wiring is in the [Implementation Catalog](KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md); active work order and release gates are only in [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Current product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## 1. Решение владельца

Владелец проекта подтвердил направление: CRM и CFO Cockpit должны быть частями одной KEY OS, а не двумя независимыми приложениями.

Зафиксировать следующие архитектурные правила:

1. **Один продукт и одно рабочее пространство.** CRM и Finance — отдельные доменные модули внутри KEY OS, доступные из единого приложения и навигации. CFO Cockpit не развивается как отдельное приложение, отдельный deployable runtime или самостоятельная база данных.
2. **Один backend и один владелец persistence.** Event Core остаётся единственным canonical backend/API/persistence owner CRM и становится целевым host для Finance bounded context. Не создавать второй finance backend.
3. **Одна PostgreSQL база/контур миграций Event Core.** Finance получает собственные таблицы, репозитории, сервисы, API и read-model в существующем серверном контуре. Не смешивать таблицы и бизнес-правила CRM и Finance.
4. **Единая идентичность и авторизация.** Finance использует тот же серверный employee principal и session boundary KEY OS. Финансовые разрешения выделяются отдельно; роль CRM сама по себе не даёт доступ к кассе, P&L или банковским деталям.
5. **Единые идентификаторы и связи.** Финансовая запись ссылается на канонические CRM user/contact/lead/deal IDs. Не копировать контактные данные и не создавать независимую карточку клиента в CFO.
6. **Один журнал аудита и контролируемые денежные факты.** Финансовые операции создаются только серверными командами с actor, timestamp, idempotency, документальной ссылкой, корректировкой/сторно и историей. Подтверждённые денежные факты нельзя физически переписывать или удалять обычной командой.
7. **CFO Cockpit — UI/read-model, не источник истины.** Существующее расчётное ядро v0.1 сохраняется как чистая бизнес-логика. Оно получает проверенные данные из Finance API/repository. Browser localStorage, Git, snapshots и UI state не являются финансовым хранилищем.
8. **Не смешивать управленческий учёт с бухгалтерским.** Finance bounded context KEY OS обслуживает операционный/управленческий учёт комиссий, поступлений, возвратов, расходов, обязательств и агентских начислений. Налоговый учёт, statutory accounting и бухгалтерский P&L не объявляются заменёнными этой системой. Если у агентства уже используется 1С/иная бухгалтерская система, её роль и интеграция устанавливаются отдельным обследованием; не предполагать, что она существует или отсутствует.

Это решение уточняет и расширяет D-01 (Event Core — единственный CRM backend owner). Оно не отменяет D-02 single-agency scope и D-03/D-04 security decisions.

## 2. Что подтверждено в репозитории на дату решения

### Event Core
- PostgreSQL server и миграционная последовательность находятся в `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/`.
- В main присутствуют CRM таблицы contacts/leads/users/interactions/tasks/audit, scoped repositories, fail-closed authz primitives и HTTP handler factory.
- Миграция `010_task_assignment_version.sql` является последней существующей нумерованной миграцией; следующая новая миграция должна использовать следующий свободный номер после проверки CI/ветки.
- Активный `src/server.mjs` пока подключает ingress/voice и **не** создаёт employee session resolver и CRM handler.
- `http-server.mjs` имеет injection seam для CRM handler, но без него CRM маршруты возвращают 404. Это намеренный release guard.
- Отдельные изолированные proof/acceptance для identity, CRM, contact collision и assignment не означают, что все функции уже доступны в рабочем UI.

### CFO
- Расчётное ядро: `src/finance/cfoCockpitKernel.mjs`.
- Канонические адаптеры: `src/finance/cfoCockpitAdapters.mjs`.
- View-model: `apps/cfo-cockpit/src/financeViewModel.mjs`.
- UI: `apps/cfo-cockpit/src/CFOCockpit.jsx`, сейчас отдельная рабочая копия исторического прототипа.
- Контракт трёх реестров и snapshot v1 документированы. Snapshot parser валидирует данные в памяти и не является хранилищем/production import.
- Finance API, finance SQL tables, production repository и end-to-end CRM-to-CFO data flow пока отсутствуют.

### Ключевой разрыв
CRM и CFO пока не связаны на уровне канонической бизнес-сущности сделки, серверного persistence, событий, API и общей навигации. Проброс prop `financeRegisters` или чтение CRM таблиц непосредственно из браузера не закрывают этот разрыв.

## 3. Целевая архитектура

```text
KEY OS — single application / navigation
├── CRM workspace
│   ├── Contacts
│   ├── Leads
│   ├── Interactions & Tasks
│   ├── Deals / transaction lifecycle
│   └── Property / partner references
├── Finance workspace
│   ├── Commission basis & partner terms
│   ├── Cash movements & reconciliation
│   ├── Expenses & obligations
│   ├── Agent compensation
│   └── CFO Cockpit read-model
└── Shared Event Core backend (one runtime / one API / one PostgreSQL owner)
    ├── shared employee identity + session
    ├── CRM repositories / commands
    ├── Finance repositories / commands
    ├── explicit domain events / transactional outbox where needed
    ├── role + resource + finance permission policies
    └── append-only audit / idempotency / migration history
```

CRM и Finance — bounded contexts, а не дублирующие приложения. Один продукт не означает один гигантский компонент или одну таблицу. Разделение модулей и таблиц обязательно; независимые источники истины запрещены.

## 4. Границы данных и событий

### CRM владеет
- employee IDs, contacts, leads, assignment, interactions, tasks;
- текущим операционным состоянием клиента/лида;
- CRM-связью клиента и лида с закрываемой транзакцией.

### Finance владеет
- финансовой карточкой транзакции/основания комиссии;
- версией подтверждённых партнёрских условий и документальными references;
- ожидаемой/подтверждённой комиссией (не денежным фактом);
- фактическими поступлениями, возвратами и прочими движениями денег;
- расходами/обязательствами и их частичными оплатами;
- расчётом агентского вознаграждения и фактическими выплатами;
- статусами сверки, периодами и контрольной полнотой данных.

### Связь
- CRM contact/lead/agent/deal IDs передаются как ссылки; не копировать ФИО/телефоны в Finance register без необходимости.
- CRM статус «закрыта» или «успешна» сам по себе не означает, что комиссия подтверждена или деньги получены.
- Операционное событие из CRM может инициировать предложение создать финансовую карточку/основание, но подтверждение основания, сумма и документ остаются явной финансовой командой.
- Денежный факт возникает только из проверенной записи поступления/выписки/кассового документа и reconciliation command.
- Если CRM transaction/deal entity ещё не существует в canonical schema, её модель проектируется как часть CRM lifecycle, а не как скрытый дубликат внутри CFO. Точный cardinality lead→deal, co-broker/partner participation и статусы должны быть зафиксированы до миграции.

## 5. Минимальный первый вертикальный срез

Не строить сразу всю ERP. Первый проверяемый end-to-end путь:

1. Пользователь открывает CRM lead/contact и создаёт/связывает transaction/deal.
2. Уполномоченный сотрудник создаёт финансовое основание комиссии, связанное с canonical deal/lead/agent IDs.
3. Основание остаётся неподтверждённым, пока не добавлены проверенные partner terms и evidence reference.
4. Отдельная команда фиксирует фактическое поступление; сумма/дата/валюта и документ проходят валидацию и сверку.
5. Finance service обновляет финансовое read-model; CFO Cockpit показывает ожидаемое, подтверждённое и фактически полученное раздельно.
6. Вознаграждение агента рассчитывается существующим проверенным kernel на основе подтверждённой базы; спорные/частичные/возвратные случаи идут в ручную проверку.
7. Все команды авторизованы, идемпотентны, транзакционны и аудируются.

Первый slice должен доказать сквозную связь CRM ID → Finance record → money movement → CFO read-model. Не требуется включать полноценный бухгалтерский P&L, налоговый прогноз, банковский API или AI.

## 6. Последовательность реализации

### Phase 0 — сохранить baseline и закрыть архитектурные контракты
- Сверить main, активные PR и последний source-tree CI.
- Проверить точный список migrations, migration runner и source/archive parity.
- Уточнить canonical deal/transaction lifecycle и его связь с lead/contact/agent.
- Зафиксировать минимальные Finance permissions и роль владельца финансовых записей.
- Утвердить audit event vocabulary, idempotency и reversal/correction policy.
- Не менять CRM auth/route gates и не создавать параллельную реализацию.

**Выход:** проверяемая data map и command/API contracts; отсутствие неоднозначности в ключевых связях.

### Phase 1 — Finance persistence внутри Event Core
- Добавить следующую миграцию в существующую цепочку Event Core после migration 010.
- Спроектировать bounded finance tables с FK на канонические CRM IDs, точными decimal/numeric денежными типами, валютой, документальными references, author/time и статусом сверки.
- Разделить expected commission, cash movement, expense/obligation и agent compensation; частичные платежи и возвраты — отдельные события/строки.
- Установить unique/idempotency constraints и append-only/reversal semantics для подтверждённых денежных фактов.
- Добавить PostgreSQL 16 acceptance на чистую схему, FK, дубликаты, rollback, concurrency и audit failure.
- Миграцию не применять к production; только disposable CI DB.

**Выход:** finance schema + repository proof, без включения пользовательских HTTP routes.

### Phase 2 — Finance commands, authorization and API
- Добавить finance repositories/services и отдельные permission checks.
- Использовать единый trusted employee principal; не принимать actor/user/role из payload.
- Добавить защищённые finance endpoints только после фактической реализации session lifecycle, Origin/CSRF и D-05 policy.
- Сделать owner/finance-operator доступ к полным агрегатам; agent self-statement — отдельный ограниченный scope; manager/agent не получают кассу/P&L автоматически.
- Обеспечить транзакции, idempotency, optimistic concurrency, audit, безопасные ошибки и no-store responses.
- Не монтировать маршруты при отсутствии policy или identity adapter.

**Выход:** закрытый API contract и HTTP/PostgreSQL acceptance.

### Phase 3 — единый UI
- Встроить CFO workspace в существующий KEY OS application shell/navigation.
- Сохранить расчётное ядро CFO; подключать только Finance API/read-model.
- Убрать localStorage/demo values из factual finance mode; явно отделить demo fixtures.
- Сделать drill-down от суммы до сделки/операции и CRM карточки в пределах прав пользователя.
- Единые user/session context, breadcrumbs, notifications, loading/error/no-data states и design system.
- Не оставлять отдельную production-копию CFO как второй продукт. Исторический прототип и архив сохранить.

**Выход:** единый runtime и единая навигация, а не две независимые системы.

### Phase 4 — reconciliation pilot
- Только synthetic fixtures, затем обезличенная выгрузка.
- Проверить полный месяц: opening balance, receipts, refunds, agent payouts, expenses, closing balance, unallocated items.
- Ручная сверка с выпиской/первичными документами; подтвердить completeness и контрольные суммы.
- Проверить duplicate imports, retries, reversal, concurrent edits, restore и audit trace.
- Лишь после прохождения release gates отдельно рассматривать реальные данные и бухгалтерскую интеграцию.

**Выход:** подписанный результат сверки и список исключений; production допуск остаётся отдельным решением владельца.

## 7. Обязательные инварианты

1. Один canonical CRM backend и один Event Core PostgreSQL persistence owner.
2. Ни одного второго writable CRM/Finance store в Local Admin, CFO browser state, localStorage или Git.
3. Никакого browser→PostgreSQL direct access.
4. Ни один CRM status не превращается автоматически в cash receipt.
5. Expected commission, receivable, accrued obligation, cash movement, agent accrual and agent payout — разные понятия.
6. Confirmed money movement is not physically edited/deleted; correction is a linked reversal/correction with reason and audit.
7. Amounts use exact numeric/decimal representation in PostgreSQL; JS calculations must explicitly handle safe precision and currency.
8. Finance access is narrower than general CRM access; no broad P&L/cash access for agents by default.
9. No raw PII/bank data in repository, logs, CI fixtures, issue bodies or audit metadata.
10. Every financial mutation is attributable, idempotent, transactionally audited and recoverable.
11. Every dashboard total can be traced to underlying rows and their evidence/reconciliation state.
12. Release remains INTERNAL_ONLY until authentication, authorization, migration, privacy, backup/restore, monitoring and user acceptance gates pass.

## 8. Acceptance criteria for the unified MVP

- User signs in once to KEY OS and accesses CRM and Finance in one application shell.
- A CRM transaction/deal is linked to a single canonical finance commission basis without duplicating contact/agent identity.
- Commission basis, confirmed receivable and cash receipt are shown as separate values.
- A receipt is recorded once; exact idempotent retry creates no duplicate.
- Partial receipt and refund are represented without overwriting the original event.
- CFO totals reconcile to the same rows returned by Finance API and drill down to CRM entities.
- Agent sees only explicitly permitted personal compensation information; cannot access agency-wide cash/P&L.
- Unauthorized, invalid-session, CSRF/Origin failure and missing-policy requests cannot read or mutate finance records.
- PostgreSQL 16 acceptance proves constraints, transactions, audit rollback, idempotency and concurrency.
- No CRM or Finance route is mounted into active runtime until all relevant security and operational gates are closed.
- UI has explicit no-data, stale/incomplete data, unreconciled, error and demo states.

## 9. Risks and stop conditions

| Risk | Control / stop condition |
|---|---|
| Canonical deal entity is unclear | Stop schema implementation until lead→deal cardinality, agent attribution and partner participation are specified. |
| Finance policy not approved | Persist only neutral facts; do not compute payable/earned compensation or tax beyond already approved policy. |
| CRM auth/session incomplete | Keep routes unmounted; test repository/service in isolation. |
| Migration/source archive parity breaks | Do not merge candidate-source changes until deterministic archive/checksum/CI process is updated and green. |
| Existing 1C/accounting system discovered | Do not duplicate statutory accounting; map ownership and integration before importing accounting facts. |
| Precision or currency mismatch | Use PostgreSQL NUMERIC and explicit decimal handling; reject mixed currencies absent FX policy. |
| PII/document exposure | Stop pilot; no real data until storage, authorization, retention and audit controls are accepted. |

## 10. Immediate next engineering tasks

1. Reconcile this plan against all open PRs/issues and latest main.
2. Inspect Event Core migration runner and source-tree/archive CI mechanics; determine how a new migration is incorporated without breaking the immutable internal archive process.
3. Produce a canonical CRM transaction/deal data map and lifecycle contract.
4. Define Finance command contracts and minimum permissions.
5. Implement finance schema/repository/acceptance in an isolated branch, without mounting routes.
6. Only after that implement protected API and UI integration in sequential reviewable PRs.

## 11. Related decisions and documents

- D-01: Event Core is sole CRM backend/API/persistence owner.
- D-02: one agency / one legal entity; no multi-tenant model.
- D-03/D-04: native KEY OS employee identity and server-side session boundary.
- [CFO data contract](../finance/CFO_COCKPIT_DATA_CONTRACT.md)
- [CFO rebuild specification](../finance/CFO_COCKPIT_REBUILD_SPEC.md)
- [CFO data-source decision draft (superseded)](../finance/CFO_COCKPIT_DATA_SOURCE_DECISION_DRAFT_v0.1.md)
- [Repository status](REPOSITORY_STATUS.md)
- [MVP readiness audit](../audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md)


---

## 12. Реализация после PR #119–#123 — актуализация плана на 2026-11-01

**Этот раздел уточняет и заменяет устаревшие описания текущего состояния в разделах 2, 6 и 10.** Архитектурное направление из раздела 1 остаётся действующим.

### 12.1. Что уже реализовано в candidate source tree

- **PR #119 — merged:** canonical CRM deal/booking creation command; одна сделка связана с canonical lead/contact и неизменяемым booking agent; есть fail-closed injected policy, idempotency и audit.
- **PR #120 — merged:** migration 012 Finance Core; commission basis, expense/obligation и actual cash movement в том же Event Core PostgreSQL.
- **PR #121 — merged:** Finance write commands для commission basis, expenses, movements и reconciliation; четыре обязательные injected authorization policies.
- **PR #122 — merged:** read-only Finance read models для overview, deal finance и очереди несверенных движений; repeatable-read snapshot и обязательные read policies.
- **PR #123 — merged:** обновлены repository status, CFO rebuild roadmap и expense data contract.
- CFO calculation kernel, adapters, view-model и no-data UI остаются отдельным проверяемым слоем. Finance-specific workflow run #51 завершился успешно: 62/62 теста и JSX bundle validation на commit 857253490d7a3745ce43f24f67cd654214715617.

Эти результаты подтверждают candidate source и тестируемые модули. Они не означают, что миграции применены к рабочей БД, HTTP routes подключены, UI получает реальные данные или система допущена к эксплуатации.

### 12.2. Исправление прежних формулировок

Следующие утверждения из ранней версии этого плана устарели:

- «Migration 010 — последняя» — после неё в candidate source tree появились 011 (canonical CRM deals) и 012 (Finance Core).
- «Finance SQL tables / repository / read-model отсутствуют» — schema, write repository и read-model существуют в candidate source tree и прошли отдельные CI/PostgreSQL acceptance PR #120–#122.
- «Следующая задача — спроектировать и реализовать Finance schema/repository» — этот этап уже выполнен в candidate code; повторно создавать параллельную реализацию нельзя.

Точный источник остаётся dated integration-candidate tree. Эти модули не подключены к активному Event Core HTTP runtime и не являются production persistence.

### 12.3. Фактический статус этапов

| Этап | Статус | Что ещё требуется |
|---|---|---|
| Canonical CRM deal identity | **Реализован в candidate** | Lifecycle corrections/cancellation policy остаётся отдельным вопросом |
| Finance persistence, migration 012 | **Реализована и протестирована в disposable PostgreSQL 16** | Не применять к production; проверить migration/archive pipeline при дальнейших изменениях |
| Finance write commands | **Реализованы как изолированный repository module** | Host composition, trusted actor, реальные named policies и HTTP acceptance |
| Finance read models | **Реализованы как изолированный read module** | DTO contract, route composition, auth boundary и UI consumer |
| CFO calculation kernel | **Реализован; 62 теста прошли** | Точный денежный тип на границе SQL → API → JS, policy edge cases и authoritative input mapping |
| Finance/CFO HTTP integration | **Не реализована** | Login/session lifecycle, MFA, CSRF/Origin, D-05 permissions и server composition |
| Unified CRM + Finance UI | **Не реализована** | Встроить CFO tab в единый shell после закрытия protected API gates |
| Opening balances / bank accounts / transfers | **Не реализованы** | Account model, verified opening balance, paired internal transfer и reconciliation workflow |
| Agent compensation from canonical Finance data | **Частично** | Нет authoritative direct-deduction records, guarantee eligibility period и monthly read model/statement |
| Reconciliation pilot | **Не начат** | Только synthetic/anonymized data, complete source period, manual sign-off |
| Production release | **BLOCKED / INTERNAL_ONLY** | Отдельные security, privacy, legal, operations и owner release decisions |

### 12.4. Новые интеграционные риски, выявленные при сверке

1. PostgreSQL NUMERIC в Finance read-model возвращается строками, тогда как CFO adapters/kernel ожидают JavaScript numbers. Нельзя делать неявное преобразование и считать точность доказанной. До UI integration определить единый decimal DTO/rounding contract и покрыть крайние суммы тестами.
2. Утверждённая agent compensation policy разрешает вычитать только документированные и заранее согласованные прямые удержания. В текущем Finance schema нет отдельного authoritative command/read record для этих approvals; поле directDeductions в чистом kernel input не заменяет persisted evidence.
3. Гарантия 30 000 ₽ действует первые три месяца, но eligibility нельзя задавать произвольным UI boolean. Нужны подтверждённая дата начала и версия/период действия условия агента.
4. Finance read-model пока не предоставляет готовую помесячную ведомость агентского вознаграждения. Её нельзя строить из неполной сводки overview.
5. Без account/opening-balance model и парной команды internal transfer нельзя показывать подтверждённый остаток денег на счетах или консолидированный closing balance.
6. Evidence refs пока являются ссылками/идентификаторами, а не контролируемым хранилищем документов с правами, retention и проверяемой загрузкой.

### 12.5. Обновлённая последовательность

1. Сначала завершить финансовую методику данных: decimal DTO, прямые удержания, eligibility гарантии и месячный agent compensation read-model. Проверить эти контракты unit + PostgreSQL acceptance без подключения routes.
2. Отдельно завершить account/opening-balance/paired-transfer и документально подтверждённую reconciliation модель. До этого cash balance остаётся недоступным.
3. Закрыть trusted employee login/session/MFA, CSRF/Origin, named Finance permissions, evidence access и active server composition. Финансовые routes остаются unmounted до прохождения этих gates.
4. Подключить Finance API к CFO вкладке в едином UI shell, с явными состояниями no-data, stale, unreconciled, incomplete, review-required и demo.
5. Пройти полный синтетический месяц от canonical CRM deal до commission basis, cash movement, reconciliation, agent statement и CFO drill-down.
6. Провести сверку обезличенного набора; реальные данные и production deployment требуют отдельного решения владельца.

Параллельно вести отдельную финансовую модель агентства для планирования и сценариев. Она не заменяет CFO фактический учёт; спецификация — [AGENCY_FINANCIAL_MODEL_SPEC.md](../finance/AGENCY_FINANCIAL_MODEL_SPEC.md).


## Current-main finance wiring and release-status correction — 2026-12-24

This document remains an owner-approved architectural direction and historical implementation plan, not a current work queue or release authorization. Its original `INTERNAL_ONLY` label is historical; current repository visibility is `PUBLIC`, while the product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

Current-main source/wiring boundary rechecked against exact files:

- Event Core `server.mjs` blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` composes employee login and the first-slice CRM runtime. The runtime `first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e` does not instantiate Finance repository/read-model modules.
- Event Core `crm-http.mjs` blob `78342539c6dfb989189b54251260a24f052ea433` has no Finance route family. Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` has no Finance allowlist entries; Local Admin `server.mjs` blob `c8ed169b618a1cb29562671b5e221e1fff5419f5` and `public/app.js` blob `6d307723149e45587b94b9a38478612254d819e3` do not expose a Finance workspace.
- Finance schema/repository/read-model primitives remain in the source tree, but they are not mounted into the current first-slice application. The root CFO Cockpit remains a separate local UI/kernel/adapters/snapshot prototype and is not connected to the Event Core ledger.
- The finance UI/BFF/Event Core audit, cross-module source-wiring audit, financial source-to-API map and journal API contract each contain a 2026-12-24 current-main correction. Their branch-level Finance route/UI tables are historical candidate evidence, not current-main API availability.
- `CFO_COCKPIT_DATA_CONTRACT.md` §9 confirms that the current adapter/kernel path converts amounts to JavaScript `Number`; the isolated decimal-string primitive is not wired into that path. Do not connect NUMERIC ledger values to this Number-based prototype.
- The owner-approved `AGENT_COMPENSATION_POLICY.md` remains a commercial policy requiring legal/contract review; its monthly actual-cash basis, guarantee offset, and payout timing do not constitute an implemented or accepted payroll/payout workflow. `MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md` remains an unapproved operating-standard proposal.

**Current disposition:** preserve the unified CRM + Finance architecture decision, but classify Finance Core as **SOURCE + SCHEMA PRIMITIVES / NOT MOUNTED**, CFO Cockpit as **ISOLATED / NOT LEDGER-CONNECTED**, and agent compensation/payout as **POLICY / NOT OPERATIONAL**. No Finance route, BFF, UI, repository composition, SQL, migration, ledger, financial data, test, Actions, runtime, browser or deployment was changed or executed. The active Release Control alone determines whether and when Finance integration work is authorized.
