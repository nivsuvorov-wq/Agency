> **CURRENT-STATE NOTICE (2026-12-14):** Исторический readiness snapshot до последней интеграции исходников. Таблицы main/donor и список отсутствующих файлов не являются актуальным описанием main. Текущий source/wiring status и конкретные gaps — в [каталоге реализации main](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md).

# KEY OS — Phase A MVP Readiness Audit

**Дата:** 2026-12-13  
**Статус:** SOURCE-BASELINE REVIEW / ACCEPTANCE NOT RUN  
**Назначение:** определить, что реально переиспользуем для запуска агентства до 10 человек, какие gaps блокируют пилот и что следует отложить.  
**Стратегический источник:** `docs/strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md`  
**Технические источники:** current implementation baseline, repository-wide implementation register, user-scenario readiness audit, project context passport и специализированные аудиты от 2026-12-11.

> Это ревизия имеющихся source-baseline и аудиторских доказательств, а не новый полный source-code/runtime audit. Она не утверждает, что код был заново исполнен или что продукт готов к пилоту. Статус SOURCE_PRESENT означает наличие реализации в указанном документированном candidate source tree; runtime/browser/DB acceptance остаётся отдельным доказательством.

## 1. Итог аудита

**Главный вывод:** KEY OS уже содержит существенную часть технического продукта. Нет оснований начинать CRM, каталог, финансы или интерфейс заново. Основной объём ближайшей работы — интеграция, устранение конкретных контрактных и migration gaps, проверка безопасности и прохождение сквозных сценариев.

В то же время система **не подтверждена как готовая к реальной эксплуатации агентством**. В источниках от 2026-12-11 указаны статические проверки, но не выполнены актуальные browser, runtime, PostgreSQL и deployment acceptance. Продукт остаётся `INTERNAL_ONLY`.

Не присваиваем общий процент готовности: предыдущие проценты относились к более ранним срезам, а достоверный weighted acceptance score потребовал бы единой актуальной матрицы критериев и фактического запуска тестов.

### Три независимых измерения готовности

1. **Бизнес-готовность агентства:** юридическая и коммерческая модель, доступ к объектам, агенты, экономика, лиды и бюджет. По паспорту проекта значительная часть этих пунктов пока открыта.
2. **Source readiness KEY OS:** много основных доменных модулей уже присутствуют, но ряд функций частичный.
3. **Operational acceptance:** безопасный запуск, миграции, браузерные сценарии, изоляция данных, резервное копирование и восстановление пока не подтверждены.

Успех одного измерения не доказывает два остальных.

## 2. Принципы статусов

| Статус | Значение |
|---|---|
| `SOURCE_PRESENT` | Реализация присутствует в документированном candidate source tree; это не подтверждение её исполнения |
| `PARTIAL` | Реализована часть необходимого поведения или интеграции |
| `CONTRACT_ONLY` | Есть спецификация/контракт, но нет доказанного рабочего пути |
| `NOT_VERIFIED` | Нужен актуальный runtime, browser, DB или security acceptance |
| `MISSING` | Не найден необходимый компонент в проверенном срезе; перед разработкой проверить актуальный source |
| `DEFERRED` | Не является требованием Phase A |
| `BUSINESS_OPEN` | Не подтверждено в реальной модели агентства |

Статусы могут сочетаться: например, `SOURCE_PRESENT / PARTIAL / NOT_VERIFIED`.

## 3. Карта готовности MVP по доменам

| Домен MVP | Статус по имеющимся доказательствам | Решение Phase A |
|---|---|---|
| Employee login, sessions, MFA | SOURCE_PRESENT / NOT_VERIFIED | P0: проверить полный lifecycle, bootstrap/reset, cookies, CSRF/Origin, rate limits, recovery и logout |
| CRM HTTP и Event Core composition | SOURCE_PRESENT / NOT_VERIFIED | P0: сохранить Event Core единственным CRM backend; принять точную матрицу route/method/action/scope |
| Authenticated Local Admin workspace | SOURCE_PRESENT / NOT_VERIFIED | P0: не создавать новый интерфейс; принять существующий workspace в браузере |
| Leads and contacts | SOURCE_PRESENT / PARTIAL | P0: закрыть назначение, lifecycle, identity/deduplication и безопасный доступ |
| Lead assignment / reassignment | SOURCE_PRESENT / PARTIAL | P0: подтвердить manager authorization, assignment history, idempotency, task handoff и ownership locking |
| Interactions / timeline | SOURCE_PRESENT / PARTIAL | P0: подтвердить запись активности только текущим ответственным агентом и atomic follow-up |
| Tasks / follow-up | SOURCE_PRESENT / PARTIAL | P0: подтвердить переходы статусов, права исполнителя, привязку к лиду и сценарии follow-up |
| Developer / project / property catalogue | SOURCE_PRESENT / PARTIAL | P0: принять минимальный просмотр и менеджерское обновление; проверить актуальность и происхождение данных |
| Buyer requirements / matching / shortlist | SOURCE_PRESENT / PARTIAL / ACCEPTANCE NOT RUN | P0: принять подбор на реальных синтетических сценариях, migration 062, SQL/JS parity и shortlist invariants |
| Calendar / showings / attendance | SOURCE_PRESENT / PARTIAL | P0: исправить acceptance harness/migration dependencies и принять показ → исход → follow-up |
| Booking / inventory / deal lifecycle | SOURCE_PRESENT / PARTIAL | P0: исправить PostgreSQL acceptance fixture, проверить транзакции, конкурентность, rollback и lifecycle handoff |
| Signed-contract / won milestone | SOURCE_PRESENT / PARTIAL | P0: сохранить `contract_signed = won`; юридическая подготовка и регистрация остаются у застройщика |
| Finance Core / commissions / payouts | SOURCE_PRESENT / PARTIAL | P0: ограниченный управленческий контур; проверить суммы, ledger invariants, commission basis, allocations, receipts, payouts и reconciliation |
| Manager finance UI / CFO Cockpit | SOURCE_PRESENT AS SEPARATE COMPONENT / INTEGRATION NOT VERIFIED | P0: определить один источник истины; не считать root CFO Cockpit интегрированным интерфейсом автоматически |
| Manager cockpit / basic analytics | SOURCE_PRESENT / PARTIAL | P0: только проверенные KPI: лиды, воронка, задачи, показы, сделки, подтверждённые комиссии, расходы и cash position |
| Lead source tracking | SOURCE_PRESENT / PARTIAL | P0: фиксировать источник и базовые расходы; полноценную атрибуцию отложить |
| Attachments / private document storage | SOURCE_PRESENT / PARTIAL / NOT VERIFIED | P0 только для реально необходимых документов сделки: проверить scanner, quarantine, signed URL scope, retention и backup; не создавать второй storage |
| Notifications / reminders | SOURCE_PRESENT / PARTIAL | P1: оставить только критичные напоминания после проверки worker/scheduler |
| Generic workflow automation | PARTIAL / NOT OPERATIONAL AS GENERAL RUNTIME | DEFERRED: не является блокером первой продажи; использовать явные доменные команды, Tasks и Calendar |
| Knowledge Base / SOP | DOCUMENTATION PRESENT; PRODUCT INTEGRATION NOT VERIFIED | P1: начать с малого набора SOP в готовом хранилище, без отдельной платформы |
| HR / Academy / performance | PARTIAL TARGET ARCHITECTURE; MVP NEED NOT VERIFIED | DEFERRED: минимальный список сотрудников и роли достаточно |
| Quality / complaints / risk | TARGET CONTRACTS EXIST; OPERATIONAL INTEGRATION NOT VERIFIED | Минимальная ручная фиксация жалоб, ошибок и рисков; корпоративные контуры отложить |
| Legal operations / compliance | FULL LEGAL OPS NOT REQUIRED FOR MVP | Минимальные юридические документы, сроки и ручная проверка специалистом; WP-10R не создавать сейчас |
| Marketing automation / advanced attribution | SOURCE PARTIAL / BUSINESS NEED NOT PROVEN | DEFERRED: источник лида и ручной контроль кампаний; сложные ROMI/CAC dashboards позже |
| Avito and external publication integrations | DEFERRED BY PRODUCT BOUNDARY | Не включать в P0 |
| Multi-team hierarchy / multi-entity | NOT REQUIRED | Не реализовывать в Phase A |

## 4. Подтверждённые критические технические gaps

### 4.1 Единая миграционная цепочка Event Core — P0

В baseline зафиксировано отсутствие авторитетного production migration runner/manifest в проверенном Event Core package. Есть SQL assets и PostgreSQL acceptance harness, но:
- имеются повторяющиеся числовые префиксы миграций;
- preflight/manual scripts нельзя смешивать с миграциями;
- targeted PostgreSQL harness не доказывает прохождение полного canonical chain;
- требуется dependency map, уникальные migration IDs, явный порядок, checksums/history, database identity guard, backup/rollback или forward-recovery policy и acceptance на disposable DB.

**Решение:** до реального пилота с клиентскими данными закрыть migration release mechanism. Не переименовывать существующие SQL-файлы без отдельного плана.

### 4.2 Lead lifecycle и ownership-safe commands — P0

В baseline отмечено:
- lead status transition command отсутствует на активной поверхности; generic details PATCH не заменяет lifecycle command;
- assignment/handoff требует проверки канонической миграции, версии записи, idempotency и assignment history;
- interaction write должен повторно проверять текущего владельца лида под транзакционной блокировкой;
- task transition graph и разрешающая callback policy требуют явной проверки;
- старые и новые lead writers должны использовать согласованный concurrency contract.

**Решение:** сначала исправить command contracts и тесты. Не расширять статусы и роли сверх минимально утверждённого lifecycle.

### 4.3 UI → BFF → Event Core — P0

Authenticated UI и BFF allowlist существуют. Статическая трассировка client call sites выполнена в предыдущем аудите, но:
- полная route + method + query + body + response contract acceptance не завершена;
- browser acceptance не выполнялся;
- role × resource scope × action matrix должна быть подтверждена негативными сценариями;
- Local Admin не должен использовать local JSON/demo backend как альтернативный источник истины в authenticated mode.

**Решение:** принять существующий UI на синтетических manager/agent accounts; не переписывать интерфейс до выявления конкретных дефектов.

### 4.4 Booking / deal lifecycle acceptance harness — P0

Предыдущий source audit выявил дефекты тестовой последовательности:
- PostgreSQL fixture пропускает необходимые миграции 025, 026 и 061;
- fixture пытается выполнить переход, который запрещён текущим lifecycle graph;
- необходимо исправить fixture и migration sequence, а не ослаблять доменные инварианты.

**Решение:** восстановить корректный тестовый сценарий, затем проверить конкурентное бронирование, rollback, idempotency, историю объекта и коммерческий milestone.

### 4.5 Showings acceptance — P0

Показ расширяет существующий Calendar Event, а не создаёт вторую систему показов. Предыдущий аудит указал на отсутствующие migration dependencies в PostgreSQL acceptance helper (включая 023, 054, 055 и 057 в соответствующих сценариях), а также отсутствие полноценного repository/HTTP/concurrency acceptance.

**Решение:** исправить зависимости и проверить held / buyer_no_show / other_not_held, follow-up, повторные запросы и запрет некорректной коррекции задним числом.

### 4.6 Finance correctness and canonical ownership — P0

Finance routes и source-level role/action guards присутствуют. Это не доказывает корректность финансовой модели. Необходимо:
- зафиксировать один канонический finance ledger/source of truth;
- сверить Event Core Finance и отдельный root CFO Cockpit;
- проверить точность денежных сумм и правила округления;
- отделить прогнозную/подтверждённую комиссию от реально полученных денег;
- проверить allocations, payouts, reversals, reconciliation, idempotency и audit;
- выполнить HTTP/runtime acceptance финансовых действий через composed Event Core.

**Решение:** в MVP оставить только учёт, необходимый собственнику для контроля денег агентства. Не создавать банковскую систему и не включать отложенный agent finance self-service.

### 4.7 Security and pilot operations — P0

До использования реальных клиентских данных должны быть проверены:
- server-derived identity и fail-closed authorization;
- MFA для привилегированных пользователей;
- CSRF/Origin, cookies, session rotation/revocation/expiry и login abuse controls;
- отсутствие межагентской утечки клиентов, контактов, документов и финансовых данных;
- TLS/reverse proxy trust boundary и shared rate limiting;
- secrets/config fail-closed behavior;
- private attachment scanner/quarantine and access scope;
- structured logs without PII;
- backup + restore rehearsal, retention/deletion policy, incident contact and rollback plan;
- staging deployment и реальный release procedure.

Эти пункты не означают построение enterprise security platform. Это минимальная безопасность даже для маленькой компании.

## 5. P0 backlog — минимальный путь к внутреннему пилоту

Работы идут последовательно; параллельное расширение новых доменов запрещено, пока не закрыт соответствующий gate.

| ID | Задача | Результат / критерий приёмки |
|---|---|---|
| MVP-01 | Зафиксировать точный source ref и PR ancestry | Известно, какие commits реально входят в candidate; draft/spike не считается частью продукта |
| MVP-02 | Свести один канонический MVP contract | Список обязательных сценариев, ролей, полей, статусов и запретов без дублирующих документов |
| MVP-03 | Закрыть auth/session boundary | Login/MFA/session lifecycle, CSRF/Origin, rate limits, logout/revocation и негативные проверки |
| MVP-04 | Принять authorization matrix | Каждая route/method/action проверена по роли, ownership, field scope; cross-agent leakage невозможна в тестовых сценариях |
| MVP-05 | Закрыть lead/contact identity и assignment | Collision-safe contact intake, manager assignment/reassignment, history, task handoff, idempotency и ownership locks |
| MVP-06 | Закрыть lead/task/interaction lifecycle | Явные разрешённые переходы, optimistic concurrency, audit, follow-up и отсутствие записи от бывшего владельца |
| MVP-07 | Создать migration dependency map и release manifest | Уникальные IDs, точный порядок, preflight separation, checksums/history и acceptance fresh/upgrade schema |
| MVP-08 | Принять buyer journey до shortlist | Buyer requirements → matching → shortlist с проверкой availability, scope и SQL/JS parity |
| MVP-09 | Принять showing journey | Calendar → showing → attendance → follow-up, migration chain, concurrency и rollback |
| MVP-10 | Принять booking/deal journey | Inventory lock → booking → lifecycle → signed-contract won → external developer handoff |
| MVP-11 | Принять минимальный Finance Core | Commission basis → expected receivable → actual receipt → allocation/payout → reconciliation; точность и audit |
| MVP-12 | Подключить минимальный manager cockpit | Проверенные показатели из канонических источников, без неподтверждённых прогнозов |
| MVP-13 | Принять attachment/security boundary | Private storage, scanner, quarantine, signed URL access, retention и restore |
| MVP-14 | Провести browser E2E на synthetic data | Manager + минимум два agent accounts проходят основной путь без обходных demo stores |
| MVP-15 | Провести staging/operations rehearsal | Config, secrets, TLS/proxy, logs, alerts, backup/restore, rollback и incident runbook |
| MVP-16 | Зафиксировать пилотный release decision | Все критические gates пройдены; владелец отдельно разрешил ограниченный пилот |

## 6. P1 — после первого внутреннего пилота

Эти функции не должны задерживать первый работающий sales cycle:
- расширенная аналитика воронки, когорт и эффективности источников;
- маркетинговые кампании, ROMI/CAC и более глубокая атрибуция;
- импорт/экспорт и синхронизации, когда ручной объём станет проблемой;
- расширенные saved views и персонализация workspace;
- контекстные уведомления и reminders после проверки worker/scheduler;
- базовая Knowledge Base с версиями, владельцами и обучением;
- расширенное управление застройщиками и партнёрами;
- HR onboarding и базовое обучение, если команда растёт;
- complaint trends, quality findings и простые corrective actions;
- автоматизация повторяющихся процессов только после измерения частоты и стоимости ручной работы.

## 7. P2 — при росте к 50 и 150 сотрудникам

### Для 11–50 человек
- команды, team leads, delegated permissions;
- HR lifecycle, onboarding, coaching и компетенции;
- бюджеты команд и маркетинговых направлений;
- расширенная BI и план-факт;
- управляемые quality/CAPA процессы;
- partner performance и strategic pipeline;
- workflow automation только под подтверждённые процессы.

### Для 51–150 человек
- многоуровневая оргструктура и delegation of authority;
- enterprise BI/data governance;
- расширенные внутренние контроли и risk governance;
- BIA/continuity и проверенные recovery plans;
- legal operations/compliance governance;
- multi-entity finance только при появлении нескольких юридических лиц;
- корпоративная академия, succession и change management.

## 8. Бизнес-готовность агентства — отдельный Stage 0

По паспорту проекта нельзя считать подтверждёнными:
- юридическую форму, налоговый режим и способ оплаты директора/дохода собственника;
- юридическую модель отношений с агентами;
- фактический найм и оформление стартовых двух агентов;
- подключение к Нмаркет.ПРО и банковские реквизиты;
- актуальные тарифные карты и правила выплат по конкретным объектам;
- режим совместных сделок и регистрацию агентов;
- прямые договоры с застройщиками (их пока нет);
- фактический бюджет, постоянные расходы и денежный резерв;
- фактические лиды, клиентскую базу, рекламные источники и стоимость привлечения;
- подтверждённую финансовую модель и точку безубыточности.

**Необходимо сначала подтвердить доступ к предложению и правила вознаграждения, затем считать unit economics и денежный поток.** Не использовать архивные прогнозы и не выдумывать среднюю комиссию, CPL, конверсию или план продаж.

Для первой версии достаточно простого управленческого учёта по двум каналам: Нмаркет.ПРО и прямые договоры (второй канал — только когда появится). Не смешивать внутреннюю политику вознаграждения агентов с внешним расчётом агрегатора.

## 9. Что сознательно не строим в Phase A

- полноценный generic workflow engine и визуальный конструктор автоматизаций;
- корпоративную BI/data warehouse platform;
- полноценную HRIS/payroll/LMS/Academy;
- отдельную систему внутренних коммуникаций или мессенджер;
- enterprise GRC/SIEM/SOC и сложный risk scoring;
- полноценный legal case management и автоматические юридические заключения;
- многоуровневые approval committees и сложные delegation matrices;
- agent finance self-service;
- собственную банковскую/платёжную инфраструктуру;
- multi-tenant SaaS, marketplace, multi-entity consolidation;
- Avito и другие внешние публикационные интеграции без подтверждённого бизнес-приоритета;
- AI, принимающий автономные юридические, финансовые, кадровые или коммерческие решения.

## 10. Условия успешного MVP

MVP готов к ограниченному внутреннему пилоту только когда:
1. подтверждена реальная бизнес-модель Stage 0 для выбранного пилотного сценария;
2. один сотрудник может войти и безопасно работать под собственной учётной записью;
3. менеджер назначает лид агенту, агент видит только разрешённые записи;
4. агент квалифицирует клиента, фиксирует требования и подбирает доступные объекты;
5. агент планирует показ, фиксирует результат и следующий шаг;
6. менеджер регистрирует бронирование, не меняя внешнюю систему инвентаря застройщика;
7. коммерческий статус сделки и внешний юридический handoff различаются;
8. финансы различают ожидаемые комиссии, начисления, поступления и выплаты;
9. собственник видит достоверные показатели и движение денег;
10. критические миграции применяются воспроизводимо, а backup можно восстановить;
11. проверена изоляция данных между агентами и ролями;
12. основной путь проходит browser/API/PostgreSQL acceptance на синтетических данных;
13. существует план поддержки, остановки и rollback;
14. владелец отдельно разрешил ограниченный пилот.

## 11. Ограничения текущего аудита и следующие действия

- Источники технического baseline датированы 2026-12-11; в них указаны разные audited refs/commits для разных отчётов. Перед изменением кода необходимо reconciliate branch/PR ancestry и определить единственный source ref.
- В рамках этой ревизии читались существующие документы baseline и audit; исходники повторно не исполнялись.
- Тесты, сборка, PostgreSQL, браузер, миграции, deployment и GitHub Actions не запускались.
- PR #154 — documentation Draft PR; он не доказывает включение runtime changes.
- В источниках есть более ранние PR #151/#152; их актуальную ancestry нужно проверить отдельно, не считать автоматически частью candidate.
- Никакие production data, secrets, permissions, schema или runtime не менялись.
- Нельзя запускать GitHub Actions без отдельного разрешения владельца; существующее ограничение сохраняется.

### Рекомендуемая следующая последовательность

1. Сверить актуальный GitHub branch/PR topology и выбрать exact candidate commit.
2. Обновить living implementation baseline с учётом всех специализированных аудитов.
3. Сформировать одну трассируемую acceptance matrix для MVP-01–MVP-16.
4. Закрывать P0 в порядке зависимостей, не открывая новые WP.
5. Только после успешного синтетического E2E принимать решение о пилоте.

## 12. Решения владельца

Этот документ не принимает за владельца коммерческие, юридические или кадровые решения. Открытыми остаются:
- точный стартовый размер пилотной команды;
- утверждение минимального набора KPI пилота;
- фактические допустимые временные готовые сервисы;
- разрешение на запуск тестов/CI и пилотного окружения;
- решение о переходе из `INTERNAL_ONLY` после прохождения gates.

До отдельного подтверждения владельца этот аудит является приоритетным планом работ, а не разрешением на production deployment.


## 13. Buyer-to-commission end-to-end contract (2026-12-13)

A single process/domain contract now connects intake, assignment, needs discovery, developer catalogue/matching, shortlist, showing, developer-confirmed booking, CRM deal, signed-contract `won`, commission basis, actual receipt, reconciliation and agent payout:

`operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md`

This is a documentation/acceptance baseline, not an implementation claim. Critical semantic gates: deal is created at confirmed booking; booking is not `won`; `won` requires signed-contract confirmation; expected commission is not cash; partial receipts/refunds are separate movements; agent payout is separate from accrual. Developer booking confirmation requires no separate uploaded link/document, while finance commission basis requires verified partner terms/evidence. No code, schema, API, UI, permissions or finance calculations changed. No tests/CI/database/browser acceptance run.


## 14. Buyer journey traceability matrix (2026-12-13)

The next required artifact — one end-to-end traceability matrix — has been created:

`../audits/KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md`

It maps the 14 buyer-to-commission steps to current modules, canonical data owners, operational roles, operations, dependencies, source status and missing acceptance. It does not assign a false ready percentage and does not treat SOURCE_PRESENT as acceptance. The matrix resolves provenance at capability level: PR #163–164 CRM/auth and Buyer Matching v2 are identified as main-baseline source; PR #151 remains open and its evolved showing/property-link work is donor-only. Booking/deal and Finance Core remain partial pending database, runtime and browser acceptance. The matrix preserves the developer-owned inventory/booking boundary and the latest Finance rules. It is documentation-only; no tests/CI/DB/browser/deployment acceptance was run.


## 15. Buyer-to-commission acceptance execution plan

Created `KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md` with dependency-ordered packages AP-00 through AP-08. AP-00 is the only immediate next slice: freeze main/source provenance and migration dependencies before any test execution or source change. The plan is not implementation authorization. CI remains unavailable due to exhausted monthly quota; no new tests, PostgreSQL, browser or deployment acceptance were run.


## 16. AP-00 baseline/provenance freeze — correction (2026-12-13)

Static AP-00 review froze `main` at `8b287a5b06002e3e1d3d249955182b2cf49341cc` and recorded exact source/PR/migration provenance in `KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md`.

The review corrects earlier overstatements: PR #163/#164 CRM/auth source is merged into the internal Event Core candidate tree, but Local Admin still defaults to LocalJsonRepository and the fetched server does not establish a complete CRM API proxy. Developer catalogue, Buyer Matching v2, deal lifecycle and showing/property-link extension are not present in the inspected main paths. Main contains deal schema/internal create primitive and Finance schema/repository/read-model primitives, but deal and Finance HTTP routes are not mounted; Finance is not an operational ledger/UI workflow. PR #168, #160 and #151 remain open/draft donors and must not be treated as main-integrated.

**Blocking migration conflict:** main already owns `020_crm_history_integrity.sql`; PR #168 proposes `020_real_estate_catalog.sql` and its registry omits main's 020. AP-01 is blocked until a unique reviewed migration registry preserves main history and records explicit donor dependencies. No migrations or tests were run. This section supersedes earlier broader descriptions of catalogue/matching and Finance source status. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 17. AP-01 migration proposal and schema blockers (2026-12-13)

The bounded AP-01 migration design is documented in `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`. It preserves the exact main SQL inventory and proposes only the schema capabilities needed for the buyer-to-commission first release. It is not an executable registry or authorization to change SQL.

Static review identified a critical semantic mismatch: the selected PR #168 catalogue schema uses developer-sourced `external_availability` and source freshness, while the evolved Buyer Matching, Calendar and Showing Feedback repositories read the older `key_properties.status` field. All three must be adapted to the same fresh external availability observation and must not mutate or claim authority over developer stock. A purchase-only `request_type` migration is also required; ambiguous legacy intent must remain unresolved. The selected lifecycle path requires `signed_at` and manager confirmation while allowing optional attachment evidence. Developer booking confirmation remains recordable without a mandatory link/document.

AP-01 remains preparation-only. No SQL/source change, migration application, PostgreSQL test, browser test or deployment acceptance was performed. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


### AP-01 source-contract refinement (2026-12-13)

Static source inspection confirms the selected catalogue schema has no `key_properties.status`; the authoritative fields are `external_availability` and `availability_checked_at`. Buyer Matching, Calendar and Showing Feedback donor repositories must be adapted to those fields. Add database-level consistency checks for availability/price checked timestamps. No freshness window is approved; values are last-reported observations until an owner-approved policy exists, and client-facing availability promises require manual/developer reconfirmation.

The calendar schema must use main migration 009's `key_leads_lead_contact_uq` for a composite lead/contact FK. Showing feedback actor ownership and end-time checks currently rely on repository logic and need direct-SQL boundary acceptance.

The main lead schema has no `request_type`, buyer `request_details` or persisted `commercial_outcome`. AP-02 must update manual/provider ingress and read models together with the purchase-only migration; seller-side fields are excluded, and legacy ambiguity remains unresolved. Commercial `won` should be derived from the manager-confirmed `contract_signed` lifecycle event, never written into operational lead `status`; `lost` remains deferred pending policy approval.

No source/SQL changes, migration execution, PostgreSQL, API or browser tests were performed. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


### AP-01 second-pass SQL dependency review (2026-12-13)

The exact proposed donor migrations 021–040 were statically inspected against main schema foundations. The allowlist is still draft. Required canonical changes include: catalogue timestamp CHECK constraints; booking project/property pair consistency and guarded constraint creation; calendar lead/contact composite FK; TRUNCATE guards for calendar idempotency and property feedback history; transaction wrapping for attachment and calendar idempotency migrations; lifecycle seed/status preflight and transition-graph enforcement decision; outbox event/entity preflight; historical status preflight for lifecycle alignment; PostgreSQL 12+ minimum for JSONPath in migration 034. Buyer requirement profiles must be purchase-only after migration 022. The no-show recontact migration 031 remains conditional.

No migrations were applied and no PostgreSQL, CI, API or browser acceptance was run. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED.

### AP-01 Event Core runner gap (2026-12-13)

The second-pass migration review identified a distinct execution-control gap. Event Core exposes a PostgreSQL 16 acceptance script, but that script invokes test code that applies named SQL files directly; no Event Core manifest-backed migration command or canonical applied-history/checksum registry was found in the inspected server package. The Local Admin draft migrator is not interchangeable: it targets a different migration directory and its own runner does not enforce the acceptance wrapper's database host/name guard before connecting.

A canonical Event Core runner must be designed separately with an explicit immutable manifest, pre-connection disposable-target guard, serialized migration lock, per-migration transactional history/checksum, fail-closed history, and separate fresh/upgrade modes. PostgreSQL 16 is the existing candidate acceptance target. No implementation or execution occurred. AP-01 remains blocked.
### AP-01 owner decisions still open (2026-12-13)

The AP-01 proposal §14 now isolates product/security choices from mandatory technical preflights: migration 031 scope, DB-level showing actor/end-time guards, DB-level lifecycle transition enforcement, attachment actor referential semantics, historical signed-evidence validation, catalogue freshness SLA, and project-only booking validity. No default is silently accepted. These decisions, the Event Core runner gap and PostgreSQL 16 fresh/upgrade evidence remain blockers; no migrations or tests were run.
### AP-01 source inventory reconciled (2026-12-13)

The AP-01 proposal §15 now freezes donor source refs and Git blob SHAs for all donor-backed canonical slots 021–040, identifies custom migration 022, and records main foundation anchors 001/009/011 plus protected 020. Required SQL rewrites/hardening are 023/025/028/033/035. Migration 031 is not in the first-release executable allowlist pending owner decision. Git blob SHAs are provenance only; canonical SHA-256 must be calculated from the final rewritten bytes by the future Event Core runner.

This is source inventory closure, not migration acceptance. Owner decisions, technical preflights, Event Core runner, and PostgreSQL 16 fresh/upgrade tests remain outstanding.
### AP-01 foundation dependency graph corrected (2026-12-13)

A direct source pass corrected the AP-01 foundation prerequisites. The relevant main chain is 001 → 003 → 004 → 005 → 009 → 011 → 020: 003 creates users/interactions/tasks; 004 adds responsible_user_id and requires 003; 005 creates audit events and explicitly requires 003/004; 009 creates the lead/contact composite key; 011 creates deals and its insert trigger writes audit events, so it requires 003/005/009. Existing 020 remains unchanged.

The proposed 021–040 graph now names exact object dependencies: 022 only needs leads from 001; 023 needs users from 003; 025 needs catalog 023, deals 011 and audit events 005; 029 needs jobs 021 and audit events 005. Static dependency reconciliation is improved, but migration acceptance remains blocked on runner, owner decisions, preflights and PostgreSQL 16 fresh/upgrade evidence.
### AP-01 transaction and DDL rerun gates (2026-12-13)

The donor SQL transaction scan found 034 attachments and 074 calendar idempotency without explicit BEGIN/COMMIT, while the other 17 donor files include them. The canonical Event Core runner must own every migration transaction and atomically commit both DDL and migration history/checksum; canonical SQL must have no embedded transaction-control statements. Donor 025 has unguarded constraint additions; donor 026 seeds lifecycle rows for existing deals. Both require explicit preflights and rewrite/acceptance coverage. No source changes or database tests occurred.
### AP-01 append-only and truncate protection gaps (2026-12-13)

A direct trigger review found missing TRUNCATE guards on the append-only donor tables for calendar command idempotency (slot 033) and showing property feedback (slot 035), despite UPDATE/DELETE guards. Add guards and direct-SQL tests in canonical rewrites. Calendar event-property links (032) lack a complete mutation policy; calendar events (028) are mutable operational records and need least-privilege app-role TRUNCATE denial rather than invented append-only semantics. See proposal §15.6. No SQL or grants were changed.
### AP-01 database role separation blocker (2026-12-13)

Static SQL review found no role/grant provisioning in the inspected main foundation or selected donor migrations. The Event Core server entrypoint uses one DATABASE_URL application pool and does not evidence a separate migration credential. The effective deployment grants remain unknown. Before AP-01 acceptance, establish a non-owner runtime role and a separate restricted migration role; deny runtime DDL, trigger disabling, role escalation and TRUNCATE; preserve append-only audit/history; inspect inherited/default privileges and run positive/negative probes using actual credentials. See AP-01 proposal §15.7. No SQL, grant or credential changes occurred.

## Current-main reconciliation — 2026-12-24

The Phase A readiness audit remains a historical 2026-12-13 assessment. Its statement that PR #160/#168 are donor-only and that the developer catalogue is missing from main is superseded by the subsequent merge and source reconciliation.

- PR #160 (336 commits / 87 changed paths) and PR #168 (43 commits / 14 changed paths) are CLOSED / MERGED through octopus merge b6681b8cfafb1d1744c2ad120d2dc7727b3cf848. The current main branch is a descendant of this merge.
- Current main contains employee authentication, first-slice CRM runtime/HTTP, catalogue repository/routes, buyer-matching integration and Local Admin catalogue/buyer-matching UI/proxy source.
- Catalogue schema is registered as migration 023 in the contiguous 001–025 manifest. A manifest-backed migration runner and PostgreSQL 16 acceptance script are present. No migration or acceptance script was executed.
- Local Admin remains LocalJsonRepository-backed by default unless Event Core proxy configuration is supplied. The presence of CRM/catalogue routes and UI source does not establish a configured deployment.
- The catalogue's external availability fields are source-level data/observations, not a guarantee of current inventory or transaction availability.
- Runtime, Node tests, PostgreSQL acceptance, browser/E2E, security and deployment acceptance remain NOT_RUN. The product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
- Use the current main implementation catalog, source manifest, PR consolidation register and Release Control §3C for present status. Keep the 2026-12-13 tables as historical provenance.


## Current-main correction addendum — 2026-12-24

- PR #151 is CLOSED / UNMERGED, not open. Its head is a parent of octopus merge b6681b8cfafb1d1744c2ad120d2dc7727b3cf848, but the merge result retains only selected source blobs. deal-lifecycle-repository.mjs and its unit test are present on main; migration 061 remains under sql/deferred/pr151/; no deal-lifecycle HTTP route/runtime is mounted; the large PR151 Local Admin handoff UI is not in main. Calendar/showing donor work remains not mounted.
- PR #187, still Draft, contains both complementary feedback grains: overall showing reaction plus next task through the existing atomic interaction/task command linked to the showing, and append-only per-property feedback. #185 is superseded by #187. #196 is an overlapping BLOCKED / DIRTY alternative; it is not the sole source of event-level reaction/next-task behavior.
- The 23 PR151 research documents absent from main remain preserved in reachable branch history and are individually classified in the repository cleanup inventory. No branch or document was deleted.
- These corrections do not change the audit's historical acceptance state: no Node tests, Actions, PostgreSQL, browser, runtime or deployment acceptance is claimed. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

