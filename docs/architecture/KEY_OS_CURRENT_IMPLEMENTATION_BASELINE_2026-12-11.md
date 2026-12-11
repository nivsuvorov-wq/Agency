# KEY OS — текущая архитектурная карта реализации

**Дата среза:** 2026-12-11  
**Аудируемая ветка:** `feature/key-os-phase2-won-milestone-ui`  
**Commit после фиксации аудита:** `f0d48f81160c2c3cac9e6500f9684576f0c67f34`  
**Статус документа:** CURRENT SOURCE BASELINE / AUDIT IN PROGRESS  
**Статус продукта:** INTERNAL_ONLY. Production не разрешён.

> Это основной архитектурный указатель «что уже есть / что частично / что не подтверждено / что отсутствует». Он фиксирует подтверждённое чтением исходников на указанном ref. Это не сертификат работоспособности и не замена тестам, runtime acceptance или реестру решений.

## 1. Как пользоваться этим документом

Перед планированием новой функции сначала:
1. Найти соответствующий домен в разделе 4.
2. Проверить перечисленные исходники и статус.
3. Проверить актуальный implementation register и последние аудиты.
4. Установить, подключён ли модуль к текущей композиции, а не только существует ли файл.
5. Сверить API → authorization → repository → SQL → UI.
6. Только после этого фиксировать подтверждённый gap и планировать изменение.

**Нельзя считать функцию готовой только потому, что существует файл, тест или draft PR.** Использовать статусы из раздела 2.

Источники истины:
- Этот документ — сводная карта текущего source baseline.
- [Реестр полного аудита и gap-ов](../audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md) — доказательства, открытые проверки и критерии приёмки.
- [Реестр архитектурных решений](../decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — решения владельца и продуктовые границы.
- Специализированные контракты в `docs/architecture/` — точная семантика отдельных подсистем.
- Код текущего candidate — фактический source of truth реализации; документация не заменяет проверку кода.

## 2. Система статусов

| Статус | Значение | Что разрешено утверждать |
|---|---|---|
| **ЕСТЬ — SOURCE_PRESENT** | Исходники найдены; при необходимости подтверждена связь с текущей runtime-композицией | Реализация присутствует в коде |
| **ЧАСТИЧНО — PARTIAL** | Есть только часть функций, объектов, ролей, обработчиков или сценариев | Есть реализация конкретного перечисленного среза; остальные части открыты |
| **КОНТРАКТ — CONTRACT_ONLY** | Есть спецификация, DTO, validator, pure module или SQL-модель без доказанной рабочей интеграции | Архитектурная основа существует, но не заявлять runtime-функцию |
| **НЕ ПРОВЕРЕНО — NOT_VERIFIED** | Исходники есть, но нет актуального runtime/browser/DB acceptance на точном commit | Работоспособность не подтверждена |
| **НЕТ — MISSING** | После проверки активной композиции и релевантных модулей нужная функция не обнаружена | Можно планировать gap, но сначала проверить зависимые PR и решения |
| **НЕ ТРЕБУЕТСЯ — NOT_REQUIRED** | Исключено утверждёнными границами продукта | Не реализовывать без нового решения владельца |

Статусы могут сочетаться: например, «ЕСТЬ в исходниках / НЕ ПРОВЕРЕНО в runtime». «ЕСТЬ» не означает production-ready.

## 3. Репозиторий и активные зоны

На срезе recursive Git tree: **688 tracked blob files**, ответ GitHub не был truncated.

| Зона | Файлов | Назначение и трактовка |
|---|---:|---|
| `candidate/` | 448 | Основной интеграционный кандидат; исходники приложений и связанные артефакты |
| `docs/` | 139 | Архитектура, решения, исследования, аудиты |
| `spikes/` | 36 | Эксперименты и proof-of-concept; не считать автоматически частью продукта |
| `archive/` | 30 | Исторические материалы |
| `releases/internal/` | 12 | Внутренние артефакты, не production release |
| root `apps/` | 4 | Отдельный CFO Cockpit UI |
| root `src/` | 4 | Отдельное ядро/адаптеры CFO Cockpit |
| root `tests/` | 4 | Тесты root CFO Cockpit |
| `.github/workflows/` | 5 | CI definitions; запуск ограничен отдельным решением владельца |

Внутри candidate/apps: 365 файлов Event Core и 63 файла Local Admin. В Event Core обнаружено 107 server source modules и 103 файла в server tests. SQL-артефакты Event Core пронумерованы до 061, плюс отдельные preflight SQL. Эти количества описывают дерево, а не количество законченных функций.

### Канонические роли приложений

- **Event Core** — владелец CRM API, доменной логики, авторизации, repositories и PostgreSQL.
- **Local Admin** — authenticated client/BFF; не должен становиться вторым владельцем CRM write model.
- **Root CFO Cockpit** — отдельное приложение/ядро. Не считать его автоматически интегрированным финансовым интерфейсом Event Core; требуется отдельная сверка контрактов и границ.
- **candidate** — основная интеграционная линия исходников; наличие candidate не равно production deployment.
- **spikes/archive/releases/internal** — доказательства, история или эксперименты; не canonical runtime без явного переноса.

## 4. Карта готовности по функциональным доменам

Все статусы ниже — source-level, если явно не указано иное.

| Домен | Что подтверждено в коде | Статус | Что остаётся доказать / gap |
|---|---|---|---|
| Employee login / session / MFA | `employee-login-runtime.mjs`, session/principal resolver, MFA services и HTTP handlers; подключены в `server.mjs` | ЕСТЬ / НЕ ПРОВЕРЕНО | Startup/login/MFA acceptance, cookie/CSRF/origin, rate limits, recovery и deployment secrets |
| CRM HTTP runtime | `server.mjs` создаёт `createFirstSliceCrmRuntime` и передаёт `crmRuntime.handleCrmRequest` в HTTP server | ЕСТЬ / НЕ ПРОВЕРЕНО | Полная route-method-auth-scope матрица и end-to-end UI acceptance |
| Leads | `lead-scope-repository.mjs`, lead command/detail/assignment services, CRM HTTP, Local Admin lead workspace | ЕСТЬ / ЧАСТИЧНО | Полная роль × ownership × assignment матрица, негативные тесты, lifecycle journey |
| Contacts | `key_contacts`, scoped read/query/commands, generic record UI, saved views | ЕСТЬ / НЕ ПРОВЕРЕНО | Полная route/scope/field-policy проверка и UI acceptance |
| Tasks | `key_tasks`, assignee/lead-owner scope, task command/read, table/Kanban/calendar UI | ЕСТЬ / ЧАСТИЧНО | Callback `statusMutationPolicy: 'task_assignee'` с разрешающим callback требует ясного документирования; подтвердить все статусы и доступы |
| Interactions / timeline | `key_interactions`, scoped read/write, lead timeline, generic record UI | ЕСТЬ / ЧАСТИЧНО | Saved views намеренно не входят в generic saved-view allowlist; добавлять только при подтверждённой потребности |
| Deals / lifecycle | `key_deals`, deal lifecycle repository/commands, booking и signed-contract milestone | ЕСТЬ / ЧАСТИЧНО | Проверить все переходы, idempotency, права, транзакции, handoff и последующие registration milestones |
| Developers catalogue | `real-estate-catalog-repository.mjs` и dedicated UI/API | ЕСТЬ / ЧАСТИЧНО | Расширенные query/saved-view capabilities не заявлены; не genericize без нужды |
| Projects / complexes | Dedicated catalogue paths в real-estate catalog repository/API/UI | ЕСТЬ / ЧАСТИЧНО | Расширенные query/saved-view capabilities и runtime acceptance |
| Properties / units | `key_properties`, canonical inventory, booking и buyer matching integration | ЕСТЬ / ЧАСТИЧНО | Инварианты availability, конкурентное бронирование, статусы и отдельность channel publication |
| Buyer matching / shortlist | `buyer-matching-repository.mjs`, matching and shortlist UI/API | ЕСТЬ / НЕ ПРОВЕРЕНО | Качество совпадений, объяснимость, end-to-end сценарий агента |
| Booking / inventory | SQL migration 025 и deal booking command integration | ЕСТЬ / НЕ ПРОВЕРЕНО | PostgreSQL concurrency/race acceptance, rollback и availability invariants |
| Finance / commissions / payouts | Finance repositories/read models, API/UI and migrations 012, 027–030 | ЕСТЬ / ЧАСТИЧНО | Route-to-manager-action mapping, decimal precision, ledger invariants, allocation, payout/reconciliation and audit |
| Analytics / KPI / operations / marketing | Sales/marketing analytics, KPI, operations and marketing spend modules/UI | ЕСТЬ / ЧАСТИЧНО | Metric definitions, authorization, route forwarding and UI-to-DB reconciliation |
| Calendar / showings | Calendar/showing repositories, migrations 035–036 and 054–057, Local Admin screens | ЕСТЬ / ЧАСТИЧНО | Full showing lifecycle, attendance, follow-up, role scope and browser acceptance |
| Attachments / private storage | Attachment repository, S3-compatible storage, scanner, scan recovery, migrations 034/058/059 | ЕСТЬ / ЧАСТИЧНО | Production S3/scanner config, fail-closed checks, quarantine, signed URL scope, retention and recovery drill |
| Workflow definitions / versions / activation / triggers | Multiple pure contracts, repositories, SQL migrations 031–053, trigger/outbox designs and modules | ЧАСТИЧНО | Не приравнивать foundation к работающему automation runtime; producer coverage, dispatcher, handler registry, retry/recovery need audit |
| Background worker | Separate `start:worker`; worker source has handlers `system.noop.v1`, `calendar.meeting_reminder.v1` and attachment scan recovery | ЧАСТИЧНО | General CRM workflow execution handler is not registered; map all job producers to handlers |
| Scheduler | Separate `start:scheduler` process and scheduler source | ЕСТЬ / НЕ ПРОВЕРЕНО | Process supervision, production schedule semantics, missed jobs and recovery |
| Object capability registry v1/v2 | Server-owned capability declarations; v2 splits query/savedViews/recordPage; safe client metadata projection exists | ЧАСТИЧНО / CONTRACT | v2 metadata projection is not an HTTP endpoint and is not wired into Local Admin; v1 remains; no authorization grants in registry |
| Saved views / query | Leads, contacts, tasks, deals supported with differing contracts; interactions excluded; generic query also includes interactions read | ЕСТЬ / ЧАСТИЧНО | Preserve legacy DTO compatibility; canonical adapter rollout is documented, not yet full migration |
| Record page / widgets | Widget registry supports selected CRM objects | ЕСТЬ / ЧАСТИЧНО | Object coverage differs; catalogue widgets not automatically implied |
| Global search | Source-level search includes CRM and catalogue entities | ЕСТЬ / НЕ ПРОВЕРЕНО | Permission/scope parity, ranking and end-to-end UI acceptance |
| Local Admin authenticated CRM workspace | `public/app.js` contains authenticated CRM workspace for agent and manager domains | ЕСТЬ / НЕ ПРОВЕРЕНО | Browser acceptance not performed; verify every UI endpoint against BFF allowlist and Event Core route |
| CFO Cockpit | Separate root application/kernel and tests | ЕСТЬ КАК ОТДЕЛЬНЫЙ КОМПОНЕНТ / ИНТЕГРАЦИЯ НЕ ПРОВЕРЕНА | Reconcile finance domain model, source of truth, APIs and duplication with Event Core |

## 5. Confirmed operational gaps

### 5.1 Event Core migration release process — MISSING in inspected server package

- Event Core contains numbered SQL schema files and a PostgreSQL acceptance harness.
- Event Core server startup does not apply schema migrations.
- The inspected Event Core server package has acceptance scripts, but no general-purpose production migration command/manifest was found.
- Local Admin has a separate guarded migration script for its own internal draft DB migrations. It is **not** the Event Core migration runner and must not apply Event Core schema.

Before production, define one authoritative Event Core migration release mechanism: explicit ordered manifest; preflight/manual script separation; checksums/history; transaction/non-transaction semantics; database identity guard; backup/rollback or forward recovery; dry-run; empty-database and previous-version acceptance on disposable PostgreSQL.

### 5.2 General workflow execution — PARTIAL

Workflow source and persistence design are substantial, but the inspected worker does not register a general CRM workflow execution job handler. Do not claim generic workflow automation is operational until producer → outbox → dispatcher → queue → worker handler → step/effect → retry/recovery is proven.

### 5.3 Runtime and release operations — PARTIAL / NOT VERIFIED

API, worker and scheduler are separate processes. Static source shows polling/lease/concurrency and graceful shutdown logic. Production supervision, readiness/liveness, metrics, alerts, deployment manifests, secret management and backup/restore acceptance are not established by this static audit.

### 5.4 UI/BFF route coverage — PARTIAL

The authenticated workspace exists, and explicit BFF allowlist routes cover core CRM and a set of manager analytics/KPI/operations/marketing endpoints. The full route matrix is not complete. Finance routes and any dynamic or unlisted endpoints must be verified individually; do not infer reachability from the presence of UI controls.

## 6. Architecture decisions and non-goals — do not regress

1. One own agency only. No multi-tenant SaaS, billing, marketplace or tenant isolation architecture.
2. Developer's legal team owns legal preparation, signing arrangements and registration. KEY OS tracks operational handoff and commercial lifecycle; it is not a second legal system.
3. Signed contract is the commercial `won` milestone. Registration/completion are later milestones.
4. No generic EAV conversion. Keep domain repositories/aggregates; reuse shared typed query/view contracts where justified.
5. No second attachment store. Reuse the existing private attachment pipeline and scanner controls.
6. No generic workflow runtime/provider expansion without matching Twenty semantics and a concrete agency use case.
7. Property availability is distinct from channel publication state. Booking must remain a transactional domain command.
8. Avito integration is deferred.
9. Do not expose sensitive personal/financial/legal document data in generic notes or agent-facing catalogue fields.
10. No duplicate subsystem should be introduced just because a donor product has a feature.

## 7. Donor coverage — current evidence-bounded view

### Twenty — CRM architecture/UX donor

Already present in whole or partial form:
- metadata-driven object/field declarations and custom field values;
- object relations and navigation;
- saved views, filters, nested filter groups, multi-sort, visible/pinned columns and grouping foundations;
- record pages, tabs and widgets;
- global search/navigation;
- tasks, activities, calendar and timeline foundations;
- role/action checks, record-scoped repositories, field visibility and audit patterns;
- dashboards and analytics foundations.

This is not feature parity or production acceptance. The object coverage is uneven. The current capability registry work is intended to expose exact per-object capability, not to trigger generic CRUD rewrites.

### Topnlab — real-estate domain donor

Already represented in whole or partial form:
- developers, projects and property/unit catalogue;
- buyer requirement profiles;
- matching suggestions/shortlists;
- canonical inventory and booking;
- deal lifecycle;
- showing workflow foundations.

Potential gaps or conditional concepts:
- publication/channel projections;
- partner inventory/external feeds;
- telephony call records/sync;
- service requests;
- agency hierarchy/reporting;
- general import/export/data sync.

These are not automatic requirements. Implement only if validated for the single-agency operating model. Public Topnlab evidence is incomplete; do not claim proprietary-source parity or a specific undocumented API contract.

## 8. Required end-to-end acceptance journeys

The following must be verified on a current exact commit before any production-readiness claim:

1. Employee login → MFA → authenticated workspace → session expiry/logout.
2. Lead ingress → assignment → agent scope → contact → interaction/task → audit trail.
3. Buyer profile → matching → shortlist → showing → attendance/outcome → follow-up.
4. Property availability → transactional booking → deal lifecycle → signed-contract `won` milestone → developer legal handoff → registration/completion state.
5. Finance: commission basis → allocations → received funds → agent payout → reconciliation → manager dashboard.
6. Marketing spend/source → attribution → sales outcome → ROI/payback, with documented metric definitions.
7. Workflow trigger → outbox → dispatch → execution → effect → retry/idempotency/recovery, only after worker coverage is implemented.
8. Attachment upload → private storage → scanning/quarantine → authorized download → retention/recovery.

Each journey requires UI, HTTP, authorization, repository, SQL and negative-access evidence.

## 9. Audit state and restrictions

- Source-tree and selected source inspections completed; deep route/security/schema audit remains in progress.
- No current tests, build, browser, runtime, PostgreSQL, migration or deployment acceptance was performed in this audit.
- Historical CI evidence from other commits must not be presented as current evidence.
- Do not run GitHub Actions, rerun jobs, open PRs or trigger CI until the user separately authorizes after quota restoration.
- Do not alter lockfiles or migrations before a reviewed plan and a permitted validation route.
- Current open draft PR #151 and #152 form a stack separate from the audited branch. Reconcile ancestry and source before cherry-picking or merging.
- No production release is authorized.

## 10. Update protocol — mandatory

At every meaningful implementation change:
1. Update the exact domain row in this document.
2. Record commit/ref and source files changed.
3. Record whether runtime composition changed.
4. Record tests authored versus tests actually run.
5. Record exact acceptance evidence and date.
6. Update the audit register with residual gaps.
7. Keep unresolved issues as PARTIAL/NOT_VERIFIED; never silently upgrade status.

Before each new development task, read this document and the relevant audit row. If a capability is already present, work on its missing integration/acceptance rather than rebuilding it.
