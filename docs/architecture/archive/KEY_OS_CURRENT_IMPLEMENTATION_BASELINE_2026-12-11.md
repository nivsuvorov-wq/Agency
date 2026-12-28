> **CURRENT-STATE NOTICE (2026-12-14):** Исторический source baseline на feature/key-os-phase2-won-milestone-ui и commit 90df638. Он не описывает текущий main после последующих интеграций. Для актуального состояния использовать [каталог реализации main](../KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) и [manifest](../KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json).

# KEY OS — текущая архитектурная карта реализации

**Дата среза:** 2026-12-11  
**Аудируемая ветка:** `feature/key-os-phase2-won-milestone-ui`  
**Source commit before this baseline update:** `90df63874a9050bc44d4f92dfc16b8c148aa0601`  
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
- [Реестр полного аудита и gap-ов](../../audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md) — доказательства, открытые проверки и критерии приёмки.
- [Реестр архитектурных решений](../../decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — решения владельца и продуктовые границы.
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
| Buyer matching / shortlist | Existing repository now integrates v2 pure evaluator, PostgreSQL canonical ranking before LIMIT, independent SQL-metric projection, Event Core/BFF routes and Local Admin v2 explainability; migration 062 and SQL/JS parity fixtures are wired | SOURCE_PRESENT / STATICALLY_TRACED / ACCEPTANCE NOT_RUN | Execute isolated PostgreSQL + unit fixtures, measure query plan, accept full buyer → shortlist → showing → booking journey; shortlist transition and per-property reaction policy remain open |
| Booking / inventory | SQL migration 025 и deal booking command integration | ЕСТЬ / НЕ ПРОВЕРЕНО | PostgreSQL concurrency/race acceptance, rollback и availability invariants |
| Finance / commissions / payouts | Finance repositories/read models, API/UI and migrations 012, 027–030; finance routes are present in the Local Admin BFF allowlist and have dedicated proxy tests | ЕСТЬ / ЧАСТИЧНО | HTTP routes are manager-only and mutations require CSRF + named finance action; still audit decimal precision, ledger invariants, business rules, transaction semantics and end-to-end reconciliation |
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

### 5.4 UI/BFF route coverage — PARTIAL, with finance proxy coverage confirmed

Static inspection found 111 `crmRequest(...)` call sites in `apps/local-admin/public/app.js` (62 distinct literal first-argument route expressions, plus dynamically concatenated resource paths). The BFF contains explicit method/query allowlist entries for the reviewed CRM, catalogue, saved-view, calendar, metadata, attachment, automation, analytics, KPI, operations, marketing and finance route families. Finance paths used by the UI—including expenses and expense payments, commission bases, movements/reconciliation, agent allocations/payouts, finance overview/deals/expenses/compensation—are present in the BFF allowlist. The Local Admin proxy test file contains a dedicated finance test covering GET/POST routes, method/query rejection, CSRF requirement and unknown-path rejection. Therefore the older note that finance routes remain unexposed is superseded for this audited ref.

This is source-level route/allowlist evidence only. A complete generated route-method-query diff across all dynamically assembled UI paths, BFF patterns and Event Core branches remains outstanding; no browser/runtime acceptance was performed.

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


## 11. UI → BFF → Event Core route trace — 2026-12-11

### 11.1 Local Admin authenticated request path

- Authenticated CRM workspace is in `apps/local-admin/public/app.js`; the legacy demo `loadAll()` path is called only when `/api/runtime` reports `authProxyEnabled=false`.
- On `keyos:authenticated`, the workspace calls `loadCrmWorkspace()` and obtains identity from `GET /api/crm/me`.
- All authenticated workspace requests go through `crmRequest()`, which uses same-origin credentials, no-store caching, and requires `window.KEYOS_AUTH.getCsrfToken()` for every non-GET request.
- BFF proxy uses a closed `CRM_ROUTES` allowlist with exact methods and query-key sets; unknown paths/methods/query keys are rejected. It bounds request/response sizes, sets the configured Event Core Origin, forwards only the session cookie and validated CSRF token, disables redirects, and applies a timeout.
- Event Core resolves the trusted session and current active user before CRM dispatch. Its CRM handler is mounted by the current server composition.

### 11.2 Static UI call inventory

Static extraction from the audited `app.js` found:
- 111 `crmRequest(...)` call sites;
- 62 distinct literal first-argument route expressions;
- additional resource paths built by concatenating object keys and UUIDs (records, lead details/timeline/interactions, catalogue records, attachments, calendar events, tasks, deal lifecycle, metadata values).

The reviewed route families include: identity, agents, leads, contacts, tasks, generic records, catalogue developers/projects/properties, saved views, metadata/fields/page layouts/widgets/custom values, global search, buyer matching/shortlists, calendar/showings, deal lifecycle, attachments, finance, KPI, analytics, operations, marketing spend, notifications and workflow automation.

No obvious missing BFF allowlist entry was identified in the reviewed UI calls. This is not yet a formal exhaustive proof: the final audit must generate a complete normalized list of every UI path + method + query key and compare it mechanically to both BFF and Event Core route dispatch, including all dynamic path builders.

### 11.3 Finance path correction and authorization evidence

The earlier audit note saying finance routes remained unexposed is **superseded** on this audited ref. The BFF currently explicitly exposes the finance paths used by the UI:
- GET: overview, deals, unreconciled movements, expenses, agent compensation and summary;
- POST: expense creation and expense payment, commission basis, movements, movement reconciliation, agent compensation allocations and payouts.

The Local Admin proxy test source includes a dedicated finance allowlist test. It checks accepted routes, query/method rejection, no-CSRF rejection, unknown-path rejection and forwarded URL/token. This test is **authored, not run**.

Event Core finance HTTP branches inspected enforce manager role on finance read/write routes. Mutations additionally require CSRF verification and a specific action permission (for example `finance.expense.record`, `finance.movement.record`, `finance.movement.reconcile`, `finance.agent_compensation.configure`, `finance.agent_compensation.pay`, `finance.commission_basis.record`). Finance read-model composition separately calls `finance.read` for manager access. This establishes layered source guards; it does not prove accounting correctness or current runtime acceptance.

### 11.4 Role model question

The authenticated workspace explicitly supports only `agent` and `manager`. The principal/action policy source also recognizes additional role identifiers (including `admin` and `operations`), while the first-slice action map grants the reviewed capabilities to agent/manager only. Do not silently assume that admin/operations should have manager access. Record this as an owner-level role design decision: either keep these roles dormant/unsupported in the product UI or define explicit capabilities and acceptance scenarios before exposing them.

### 11.5 Current route/security status

| Slice | Status | Evidence / remaining work |
|---|---|---|
| Authenticated workspace request wrapper | SOURCE_PRESENT | `crmRequest()` uses same-origin credentials and CSRF token on mutations |
| BFF closed route allowlist | SOURCE_PRESENT | Exact method/query allowlist; request/response bounds and redirect/timeout handling |
| UI call inventory | PARTIAL_REVIEW | 111 call sites identified; finish dynamic path/method/query extraction |
| Finance BFF routes | SOURCE_PRESENT | Finance routes explicitly present and dedicated proxy test authored |
| Finance Event Core role/action guards | SOURCE_PRESENT | Manager checks + named action authorization in route branches and finance read model |
| Proxy security tests | TEST_AUTHORED_NOT_RUN | 16 test cases in current test file; no current run evidence |
| Full UI→BFF→Event Core diff | NOT_YET_COMPLETE | Produce normalized matrix and compare every call against both dispatch layers |
| Browser journey acceptance | NOT_VERIFIED | Requires runtime/browser/DB environment and permitted test execution |



## 12. PostgreSQL migration inventory — deeper source inspection

### 12.1 Exact SQL asset count and numeric collisions

The current Event Core `server/sql/` directory contains **69 SQL files**:
- schema/migration candidates with numeric prefixes through `061`;
- dedicated preflight scripts, including `004_responsible_user_preflight.sql`, `007_phone_key_ru_normalization_preflight.sql`, `009_relational_integrity_preflight.sql` and `preflight_lead_lifecycle_inventory.sql`.

There are **four genuine duplicate numeric-prefix pairs**, not counting the preflight pairs:
- `020_background_job_queue.sql` and `020_object_field_metadata.sql`;
- `021_custom_field_values.sql` and `021_job_scheduler.sql`;
- `022_crm_saved_views.sql` and `022_object_relation_metadata.sql`;
- `023_real_estate_catalog.sql` and `023_record_relations.sql`.

There are also same-prefix preflight pairs at 004, 007 and 009. Consequently, a runner cannot safely treat the numeric prefix as a unique migration ID or rely on simple filename sorting. These files need a unique canonical migration identity and explicit dependency ordering in a future release manifest.

### 12.2 What the current PostgreSQL acceptance harness actually does

- `server/package.json` exposes `test:postgres` and `test:postgres:safe`, plus regular Node tests. It does not expose a production `migrate` command.
- `tests/postgres-acceptance.mjs` reads SQL files directly and applies selected migrations explicitly inside isolated test schemas.
- The harness has distinct schema scenarios (fresh schema, bootstrap schema, legacy schema, queue/outbox, workflow version/activation/execution, attachment scan, and integrity rollback cases). These are targeted acceptance slices, not a single manifest proving that every SQL file applies in one canonical ordered chain.
- Some migration assets are applied inside dedicated assertion helpers. A successful targeted assertion, even when historically recorded, must not be interpreted as proof that all 69 SQL files form a coherent fresh-install/upgrade sequence.
- `postgres-test-safety.mjs` requires explicit destructive-test acknowledgement and a dedicated test database URL. This is a useful safety guard for acceptance testing, not a migration release mechanism.

### 12.3 Newly confirmed migration risk

The combination of duplicate numeric prefixes and the absence of an authoritative ordered manifest creates a concrete release-engineering risk: different scripts/operators could apply the same SQL assets in different orders or mistake a preflight/manual reconciliation script for a migration. Do not repair numbering by renaming existing SQL files casually; that can invalidate references and historical deployment records.

Required next step is a read-only dependency map for all 69 files: tables/columns created or altered, required prior objects, data preconditions, whether transactional, whether destructive, whether safe to rerun, and whether it is a preflight/manual script. Only then define a stable manifest with unique IDs independent of legacy filename prefixes.

### 12.4 Status update

| Slice | Status | Evidence / remaining work |
|---|---|---|
| Event Core SQL assets | SOURCE_PRESENT — 69 files | Inventory complete at file level |
| Unique migration identifiers | PARTIAL / AMBIGUOUS | Four genuine duplicate prefix pairs (020–023) |
| Preflight separation | SOURCE_PRESENT / NOT FULLY CATALOGUED | Three numbered preflight scripts plus lifecycle preflight |
| PostgreSQL acceptance | SOURCE_PRESENT / TARGETED | Explicit test-schema scenarios; not a full canonical chain |
| Production migration manifest/runner | MISSING_IN_INSPECTED_PACKAGE | Requires dependency map and owner-approved release design |
| Migration application on current DB | NOT_VERIFIED | No PostgreSQL run performed |



## 13. Authentication and browser-mutation security — source audit

### 13.1 Session persistence and principal resolution

The current source implements:
- opaque session token generated from 32 random bytes (base64url);
- only SHA-256 token hash and CSRF-token hash persisted in PostgreSQL;
- cookie name `__Host-key_os_session`, strict single-cookie parsing and token-format validation;
- session lookup requires not revoked, absolute expiry in future, idle expiry in future and active user;
- each authenticated principal is resolved from the session and current user row; raw cookie/session/CSRF tokens are not copied into the principal;
- idle expiry is extended but capped by absolute expiry;
- self-logout revokes the current session; rotation revokes the old session and issues a new one transactionally;
- session issue/revoke/rotation append audit events;
- idle and absolute lifetime values are mandatory runtime configuration, with no silent defaults.

### 13.2 CSRF / mutation integrity

The Event Core mutation verifier requires:
1. a mutation HTTP method;
2. exact HTTPS Origin membership in a non-empty configured allowlist;
3. JSON content type;
4. correctly formatted CSRF token;
5. authenticated principal with a valid session hash;
6. a stored CSRF-token hash loaded for that exact session;
7. constant-time comparison of the supplied token hash and stored hash.

Missing verifier/configuration denies mutation. This is stronger than the BFF's preliminary token-shape check: the authoritative token/session/origin check occurs inside Event Core.

### 13.3 Runtime configuration and network trust

- Auth runtime refuses to compose without explicit Argon2id parameters, login rate-limit policy, session policy, HTTPS origin allowlist, MFA encryption key/key ID and trusted-client resolver.
- Origin allowlist entries must be exact HTTPS origins without duplicates.
- Login rate-limit HMAC secret has a minimum byte length check.
- MFA encryption key must be exactly 32 bytes and is resolved by configured key ID.
- Trusted client identity uses the TCP socket peer address; forwarding headers are deliberately ignored. A reverse proxy must preserve the network boundary or use a separately reviewed trusted-proxy resolver.
- HTTP server applies dedicated bounded login/MFA body sizes and a separate bounded JSON ingress path; BFF also enforces request/response size caps, timeout and manual redirect handling.
- Login/MFA handlers independently validate HTTPS Origin and JSON content type.

### 13.4 Security acceptance boundary

These are positive source-level controls. They do **not** prove:
- production cookie flags and TLS termination are correct in the deployed topology;
- reverse-proxy/network configuration preserves the trusted socket-peer assumption;
- session rotation, idle/absolute expiry, logout and MFA recovery pass live DB/browser scenarios;
- brute-force/rate-limit behaviour is correct under concurrency and multi-instance deployment;
- secrets are provisioned, rotated and backed up correctly;
- all role/resource/field-level access paths have negative acceptance tests.

### 13.5 Updated security status

| Slice | Status | Evidence / remaining work |
|---|---|---|
| Opaque DB-backed sessions | SOURCE_PRESENT | Token hashes, revocation, idle/absolute expiry and audit events |
| Principal resolution | SOURCE_PRESENT | Session + active user lookup; no client-supplied role authority |
| CSRF verifier | SOURCE_PRESENT | Exact HTTPS Origin + JSON + session-bound hash + timing-safe comparison |
| Runtime auth config | SOURCE_PRESENT / FAIL_CLOSED | Required Argon2, rate-limit, session, MFA and origin configuration |
| Trusted client IP | SOURCE_PRESENT / TOPOLOGY_DEPENDENT | TCP peer only; reverse-proxy deployment needs explicit review |
| Login/MFA HTTP guards | SOURCE_PRESENT | Origin/content-type/body bounds |
| Production security acceptance | NOT_VERIFIED | Cookie/TLS/proxy/secrets/session/MFA/rate-limit operational evidence |
| Full route × role × record scope | PARTIAL_REVIEW | Finish negative-access matrix for every route/repository |



## 14. SQL migration dependency audit — 2026-12-11

A dedicated source-derived dependency map is now maintained at:
`docs/architecture/KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md`.

Confirmed inventory: 69 SQL assets = 65 numbered schema/change scripts plus four preflight/inventory scripts. Duplicate numeric prefixes are 020, 021, 022 and 023; numeric prefix is not a unique migration ID.

The map records per-file purpose, table/reference dependencies, preflight gates, workflow/calendar/finance/real-estate dependency clusters, and migration-release requirements. It is a static proposal, not a validated deployment order.

Newly confirmed safety findings:
- 002 and 007 rebuild the generated phone identity column/index; 007 collision preflight is required.
- 004 and 009 have data-dependent preflight gates.
- 056's signed-contract evidence check is deliberately superseded by 060: attachment evidence is optional, signed_at remains required.
- 058 and 059 have no explicit BEGIN/COMMIT. Their drop-and-recreate constraint sequences must be made atomic by a reviewed change or a transaction-wrapping runner; autocommit execution can leave an intermediate schema.
- Idempotency is mixed. Several foundational files are one-time scripts; 025 and 009 add unguarded named constraints. A runner must record unique IDs/checksums and must not blindly rerun files.

No production migration runner, schema manifest or verified applied-version history exists in the inspected Event Core package. Do not rename files, apply SQL or design a production runner until the full graph and deployment history are validated and owner-approved.


### 14.1 PostgreSQL acceptance coverage refinement

The main PostgreSQL acceptance harness and its imported assertion modules statically reference **47 of 65 numbered SQL scripts**. It creates separate schemas for fresh CRM, legacy migration, queue, outbox, workflow version/activation/execution, scheduler and attachment-scan scenarios; it does not apply all 65 scripts as one canonical fresh-install chain. 18 numbered scripts are not explicitly referenced by that harness. Ten migrations (010 and 011–019) are applied twice in the main fresh-schema scenario, providing source-level repeat-path coverage for that subset. This is not a substitute for running the tests or validating a full ordered manifest.


### 14.2 Cross-layer test coverage classification

The 18 numbered migrations not explicitly applied by the PostgreSQL acceptance harness were cross-checked against unit, repository-contract, HTTP and schema-static tests. Some are partially covered at application level (e.g. deal lifecycle, saved-view filter behaviour, workflow graph condition nodes, calendar event-property contracts, developer handoff), but that does not validate their SQL constraints or full persistence behaviour. Highest-priority focused gaps are buyer matching (024), catalogue/booking integrity (023/025), marketing spend and commission allocations (027/028), KPI plan persistence (029), notification receipts (030), workflow policy/wake/claim persistence (031/052/053), showing integrity/recontact (054/055), and personal/team saved-view defaults (044). See the migration map section 9 for the per-file matrix.


## 15. Workflow end-to-end runtime status — 2026-12-11

Detailed trace: `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md`.

**Correction to any implication that the workflow execution stack is operational:** workflow definition, graph compiler, versions, activation, transactional outbox producer, outbox repository, durable queue, execution repository, action-effect repository and provider/reconciliation contracts exist. But the inspected runtime does not connect them into a general worker.

- Transactional outbox producers are confirmed in `manual-lead-repository.mjs` (manual lead creation), `crm-repository.mjs` (interaction/task and buyer-no-show recontact events) and `lead-assignment-repository.mjs` (lead assignment/reassignment). These producers cover all five currently enabled entries in `WORKFLOW_TRIGGER_REGISTRY`; this is deliberately selective coverage, not every business event.
- Outbox `enqueuePending` creates `crm.workflow.trigger.dispatch.v1` jobs and has tests, but no runtime dispatcher loop/caller was found in the inspected runtime entry points.
- `first-slice-crm-runtime.mjs` composes workflow automation and legacy workflow engine repositories; it does not compose workflow execution/effect repositories or provider adapter runtime.
- `background-worker.mjs` registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment scan recovery is a separate periodic routine. It registers neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1`.
- Unknown job types are failed permanently as `unknown_job_handler`.
- Execution repository supports queue lease/fencing, immutable snapshots, step claims and wake-receipt validation. Effect repository supports durable effect persistence. Executor contract explicitly builds a command without I/O and expects a separately deployed adapter.
- Scheduler materializes recurring schedules; it is not the outbox dispatcher or workflow step runner. The two queue job types are distinct: trigger-dispatch creates an execution, then execute processes it.

Therefore general end-to-end Workflow automation is **NOT_OPERATIONAL_AS_A_GENERAL_RUNTIME / NOT_ACCEPTED**, despite substantial component-level implementation and PostgreSQL assertion source. Do not mark the Workflow engine complete until outbox dispatch, worker handler, action adapter, wake/resume and end-to-end crash/retry tests are connected.

No tests, PostgreSQL, worker, scheduler or server were run.


### 15.1 Workflow trigger coverage and queue-job correction

A direct comparison of `WORKFLOW_TRIGGER_REGISTRY` with producer call sites confirms all five currently enabled triggers have explicit same-transaction outbox producers:
- `lead.created.manual` — `manual-lead-repository.mjs`
- `lead.assigned`, `lead.reassigned` — `lead-assignment-repository.mjs`
- `interaction.recorded`, `task.created` — `crm-repository.mjs`

This corrects the earlier incomplete producer inventory that omitted manual lead creation. Other domain audit events are not automatically triggers and should remain outside the registry until a concrete agency use case is approved.

The outbox creates `crm.workflow.trigger.dispatch.v1`; the execution repository later creates `crm.workflow.execute.v1`. The current worker registers neither. Full runtime remains not operational.


## 16. Finance UI → BFF → Event Core audit

Detailed contract and test-gap matrix: `docs/architecture/KEY_OS_FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT_2026-12-11.md`.

**Correction / confirmation:** the current candidate source has an explicit Finance BFF route family; older notes that describe Finance as not exposed are historical and superseded. The authenticated UI's Finance paths match the explicit BFF allowlist. BFF tests cover Finance methods/query keys/CSRF. Event Core's top-level path classifier includes Finance; handlers enforce manager role, mutation request integrity, named action checks and strict payload allowlists. Finance read models and write repositories independently require injected policy callbacks, composed against the authoritative action authorizer in `first-slice-crm-runtime.mjs`.

The material gap is **not route exposure**. No Finance-specific Event Core HTTP test exists in the inspected `crm-http.test.mjs`, and `first-slice-crm-runtime.test.mjs` has no Finance actual-HTTP scenario. Repository/read-model unit tests, authz tests, BFF mock-upstream tests and PostgreSQL assertion source exist, but do not jointly prove Finance HTTP role/action/CSRF behaviour through the composed runtime. Add focused HTTP and runtime-boundary tests before acceptance. No tests were run.


## 17. Catalogue and buyer-matching contract audit

Detailed evidence and missing-test matrix: `docs/architecture/KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md`.

- Catalogue routes are present in UI/BFF/Event Core. Active agents/managers can read; only managers can create/update, with CSRF and strict field validation. Repository enforces parent developer/project status, transactional property history and audit writes. Catalogue mutations currently use manager-role checks rather than named `authorizeAction` keys; record this as the current authorization policy, not an assumed defect.
- Buyer-matching routes are present. Repository enforces active agent/manager principals and lead ownership (agent's assigned lead vs manager-wide) under row lock. Suggestions filter available properties, active/completed projects and active developers. Shortlist add rechecks active requirement and available property under lock; unique requirement/property key supports duplicate handling.
- No focused catalogue repository tests, buyer-matching repository tests, Event Core HTTP tests or migration-024 PostgreSQL acceptance were found in the inspected server test inventory. `crm-catalog-navigation.test.mjs` covers navigation only.
- End-to-end catalogue → buyer requirement → suggestions → shortlist → booking remains **NOT_ACCEPTED** until repository, HTTP, concurrency and PostgreSQL acceptance tests exist and are run.

No tests were run.


## 18. Booking and deal lifecycle acceptance audit

Detailed source evidence and repair sequence: `docs/architecture/KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md`.

**Source-present domain safeguards:** booking is manager-recorded on behalf of the agent responsible for the locked lead; actor and booking agent are reloaded from active DB users; contact is derived from the lead; property/project are locked and validated; `available → reserved`, deal insert, property history and audit are transactional; actor/idempotency-key locking makes replay deterministic. Lifecycle transitions lock deal/lead, enforce agent scope, append immutable events, and recheck manager action permission for signed-contract confirmation. `contract_signed` remains commercial `won`; developer legal work is external to KEY OS.

**Critical acceptance-harness finding:** `tests/postgres-acceptance.mjs` invokes the canonical deal fixture but its fresh-schema sequence omits migrations 025 (canonical booking inventory fields/audit trigger), 026 (lifecycle event table/seed/append-only guards) and 061 (developer handoff statuses). The fixture itself then attempts `documents_preparation → contract_preparation`, which current lifecycle graph rejects; the current graph requires document request/receipt and developer handoff first. This makes the deal PostgreSQL acceptance path invalid as currently authored. It is a test/harness defect, not proof production booking is broken.

Required repair: apply migrations in dependency order, correct the fixture to traverse the approved handoff graph, then add booking concurrency/rollback and Event Core HTTP acceptance. **Do not weaken the lifecycle graph to fit the stale fixture.** No production code, SQL, tests or workflows were changed; no tests were run.


## 19. Calendar, showings and reminder acceptance audit

Detailed source evidence and repair plan: `docs/architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md`.

- Calendar event, showing, attendance, attendee response and recontact routes are present in UI/BFF/Event Core. Calendar events remain the canonical aggregate; tasks/interactions are linked by explicit FK, not duplicated into a second activity store.
- Event repository has transactional create/update, lead scope, active-user attendee validation, responsible-agent rules, optimistic versioning, showing freeze/terminal rules, attendance correction reason and downstream-use guard, audit and reminder enqueue. No-show recontact task is event-linked, serializes by event, requires completed `buyer_no_show`, ended showing and responsible agent, and enforces one active task per event.
- Worker explicitly registers `calendar.meeting_reminder.v1`; reminders are version-fenced and deduplicated.
- **P1 acceptance defect:** reminder PostgreSQL helper applies only 020/035/036 before using current calendar repository. It omits 054 (columns used by repository), 057 (property junction queried on every create/update), and 023 (catalogue table `key_properties` required by 057). Migration 055 is also absent for recontact task constraints. The calendar reminder PG scenario is **INVALID_AS_CURRENTLY_WIRED**.
- Correction to migration map: `crm-calendar-event-properties.test.mjs` and `timeline-calendar-event-projection.test.mjs` are static source-text assertions, not transactional or HTTP tests. No focused showing/recontact repository or HTTP tests found.
- Required order: add 023 before 057, 035 before 054, 054 before 057, and 055 before recontact acceptance; then add repository/HTTP/concurrency/rollback coverage. No tests were run.


## 20. Post-show follow-up and lead progression audit

Detailed cross-command contract: `docs/architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md`.

- Held showing → interaction + next task is a single transaction. The repository locks/rechecks lead and showing, requires completed `held` outcome and responsible active agent, then writes interaction, task, audit and workflow outbox atomically. Repository tests cover replay, changed-payload conflict, audit verification and rollback; HTTP tests cover actor/contact derivation, CSRF/action denial and replay response.
- Buyer no-show → recontact task is a separate transaction. It requires completed `buyer_no_show`, elapsed showing window and responsible active agent; advisory lock and migration-055 partial uniqueness prevent duplicate non-cancelled event-linked tasks. Task is created with `interaction_id=NULL`; no-show does not fabricate an interaction.
- **P2 workflow seam:** a later call after no-show cannot link to the original showing through the current interaction command, because calendar-linked interactions require `attendance_result='held'`. The call can be logged against the lead and the recontact task completed separately, but no combined command links the interaction to the task and completes it atomically. Preserve the distinction between held and no-show; design an explicit recontact outcome command if the agency needs this linkage.
- **P1 active-surface gap:** manual lead creation accepts initial statuses, but lead details update does not include status and the inspected active CRM HTTP handler/Local Admin UI expose no lead status transition command. A dedicated lifecycle command, explicit transition graph, role/scope policy, optimistic version, idempotency, audit and outbox are required before the lead can progress through its operational lifecycle.
- No focused repository/HTTP tests for no-show recontact and no composed full post-show journey acceptance were found. Existing calendar PostgreSQL acceptance remains invalid as wired (see section 19).
- Static audit only; no code/SQL/tests changed or run.


## 21. Lead lifecycle command contract draft

Created `docs/architecture/KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md`. It proposes a dedicated Event Core status-transition command, separate from generic details PATCH and task status. It preserves `qualification_status` as a distinct field, uses existing `assignment_version` only after verifying all lead writers, and requires trusted actor, DB recheck, row lock, idempotency, audit and workflow outbox in one transaction. Proposed statuses are `new`, `in_progress`, `qualified`, `closed`; proposed transitions and closure reasons are explicitly draft policy, not yet owner-approved. No code or SQL changed; tests/PG/Actions not run.


## 22. Lead version schema mismatch — blocking finding

The lead lifecycle contract was corrected after tracing active writers and canonical SQL:

- `lead-details-command-repository.mjs` reads/increments `key_leads.assignment_version`.
- `lead-assignment-repository.mjs` reads/compare-and-increments the same field and is composed by `first-slice-crm-runtime.mjs` into the CRM handler.
- Canonical Event Core migration chain documented in its README contains migrations 001, 003–012; migration 010 adds `key_tasks.assignment_version`, not `key_leads.assignment_version`.
- The only located DDL adding the lead version is `spikes/lead-assignment/sql/001_lead_assignment.sql`, explicitly marked non-production/not part of canonical source archive. It also creates assignment history and idempotency tables.
- Therefore the lead details and assignment repositories rely on a lead-version column absent from the documented canonical migration chain. Actual deployed DB state is unknown; no DB was contacted.

**Blocking order:** reconcile the assignment spike DDL and data requirements; design canonical migration(s) and acceptance fixture; only then implement lead lifecycle status on the shared lead concurrency version. Do not copy the spike migration wholesale.


## 23. Lead Assignment — canonical source/schema reconciliation (SUPERSEDED SCHEMA CONCLUSION)

- Canonical Event Core already contains `lead-assignment-repository.mjs`; `first-slice-crm-runtime.mjs` composes its runtime and passes it into CRM HTTP handler. No dedicated assignment/preview HTTP route was found.
- **SUPERSEDED:** this inspection missed canonical `sql/017_lead_assignment.sql`, which adds the lead version and creates assignment history/receipt tables. See Section 24 and the dedicated migration 017 review.
- The active repositories use the structures supplied by migration 017. The spike is not the sole DDL source.
- Active runtime injects active-agent-only task-recipient policy. Issue #48 has an owner-decision comment approving Option A, but issue body/state and later comments still flag decision-record reconciliation. Treat this as inconsistent governance, not a cleanly closed gate.
- Other lead writers: inbound/manual creation insert; details and assignment update; interaction/follow-up and deal creation lock/read only; migration 004 performs one-time responsible-user backfill. No other active application UPDATE writer found in bounded search.
- Preserve legacy `responsible_id` unchanged under Issue #45. D-03/D-04/D-05, Issue #47 task lifecycle, manager preview review, idempotency retention and route/HTTP gates remain.
- Corrected review: `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`.
- No migration/code/test/Actions/DB operation performed.


## 24. Correction — Lead Assignment migration 017 is canonical

The previous baseline entry incorrectly stated that the canonical migration chain omitted the lead version and assignment tables. Canonical `sql/017_lead_assignment.sql` exists and creates `key_leads.assignment_version`, lead/task assignment history, idempotency receipts and append-only/receipt triggers. The PostgreSQL acceptance harness applies 017 twice and calls `assertLeadAssignmentAtomicity()`.

No duplicate lead-assignment migration is required. Lead Lifecycle must reuse the shared lead version. Remaining blockers are formal recipient-policy decision reconciliation, missing assignment HTTP/BFF/Local Admin integration, release/security gates, receipt retention, task-history relational consistency review and unexecuted PostgreSQL acceptance. See `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`.


## 25. Donor strategy — Twenty + Topnlab

Принята рабочая стратегия использования двух доноров без смены владельца данных и без второго writable CRM:
- Twenty — основной технический донор CRM-инфраструктуры: records, metadata, relations, views, record pages/widgets, permission concepts, workflows, APIs and extension patterns.
- Topnlab — основной предметный донор процессов агентства недвижимости: client categories/lifecycle, property catalogue, buyer matching, task/calendar delegation, listing moderation, reporting, imports and agency operations.
- KEY OS остаётся продуктом, canonical data owner и местом реализации утверждённых доменных инвариантов.

Подробные правила переноса: `KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md`; backlog матрица: `KEY_OS_DONOR_TO_IMPLEMENTATION_REGISTER_2026-12-11.md`.

Не копировать весь Twenty/Topnlab. Не использовать Enterprise-only Twenty код без license/entitlement gate; Topnlab proprietary source не исследован — доступны только публичные руководства/описания. Сохраняются one-agency scope, no generic EAV rewrite, no dual writable CRM, no legal subsystem, no MLS, and no workflow runtime expansion until Twenty semantics are compared.

Эта стратегия задаёт приоритеты исследования/адаптации; она не означает, что перечисленные функции уже реализованы или приняты. Тесты, PostgreSQL и GitHub Actions не запускались.
\n\n## 25. Donor adoption strategy — Twenty + Topnlab\n\n- Twenty is the primary donor for generic CRM platform mechanisms: object/field metadata, record UI, views, relations, permissions architecture, workflow semantics, API and extension patterns.\n- Topnlab is the domain donor for real-estate operations: inquiry stages, property attributes, source attribution, calls, staff responsibility, MLS/listing exchange and integration edge cases. Evidence is API documentation and a third-party integration, not proprietary Topnlab source.\n- KEY OS remains the single-agency product and single writable source of truth. No wholesale runtime copy, second CRM, generic EAV conversion or duplicate domain objects.\n- Detailed plan: `KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md`.\n


## 26. Twenty source-to-source adoption audit

Проведено статическое сопоставление pinned Twenty donor branch `c--fix-relation-table-widget-filtering` с текущими модулями KEY OS.

Подтверждённые области сопоставления: metadata/schema, relations, record index/saved views, record pages/widgets, role/object/field/row permission layering, workflows/events, API/webhooks/files.

Ключевое решение: переносить архитектурные контракты и UX-паттерны в существующие KEY OS adapters; не переносить generic ORM/workspace DDL, Enterprise RLS implementation или arbitrary front-component runtime. Не менять typed domain aggregates и не создавать второй writable CRM.

Подробный crosswalk: `docs/audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md`.

Главные ближайшие пробелы: client consumption/parity capability registry, route→action→scope→field matrix, record-page widget route parity, property query contract, buyer→showing→deal acceptance path. Это статический аудит; runtime acceptance не проводился.


## 27. Topnlab domain workflow gap audit

Проведено сопоставление публичного руководства Topnlab 2025 и официальных описаний приложения/продукта с текущими Event Core доменными модулями KEY OS.

Подтверждены существующие основы buyer journey: buyer requirement/shortlist, typed property catalogue, calendar/showing events, deal lifecycle, sales/marketing analytics, KPI и notifications. Главные пробелы: фрагментированная календарная выдача, отсутствие подтверждённого PBX ingestion, ограниченный catalogue query/presentation, отсутствие metric dictionary/report tabs, неустановленная org/team hierarchy.

Решение: закрыть единый buyer operating loop и менеджерский контроль; не копировать MLS, аренду, multi-agency, legal workflow, arbitrary report SQL, chat/newsfeed или matrix org ради функционального паритета.

Подробности: `docs/audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md`. Источники ограничены публичным manual/product descriptions; proprietary internals не предполагаются. Статический аудит, без runtime acceptance.


## 28. Buyer journey vertical source trace

Статически подтверждена композиция buyer matching, catalogue, calendar/showing, deal booking и deal lifecycle repositories в authenticated Event Core handler; Local Admin UI и BFF имеют соответствующие маршруты.

Основные фактические пробелы:
- каталог и селекторы ограничены первыми 100 объектами; BFF не пропускает Event Core-supported `offset` и `projectId`;
- showing attendance outcome не равен качественной buyer feedback/next-decision записи;
- unified calendar возвращает максимум 500 объединённых записей и флаг `truncated`;
- match score считает совпадение пяти групп критериев и не объясняет результат; часть buyer preferences не участвует в scoring.

Подробная трассировка и приоритеты: `docs/audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`. Рекомендованный первый кодовый slice — каталог/picker pagination без миграции. Текущий progress: Event Core repository использует общий builder фильтров и `listPage` с rows + filtered total в одном PostgreSQL `REPEATABLE READ READ ONLY` snapshot; API возвращает `items/total/limit/offset`; Local Admin BFF пропускает `offset` и `projectId`; основной каталог Local Admin использует 50-row pagination и project filter. Buyer-matching, booking и calendar property pickers ещё ограничены первыми 100 записями; page/filter browser-history persistence также остаётся открытой. Тесты/runtime не запускались.


## 29. Shared buyer-journey property picker

Local Admin now has a shared remote property picker used in buyer matching manual shortlist additions, manager deal booking, and calendar showing creation. It searches only available properties through the authenticated catalogue API, requests 25-row pages, appends further pages, and preserves selected IDs independently of the visible result page. Booking maps the selected property to canonical property/project IDs; calendar submits multiple property IDs. Eager first-100 property loads were removed from these three surfaces.

This closes the source-level first-100 picker limitation for these three consumers, subject to runtime acceptance. Main catalogue project filter options remain initially bounded; main catalogue browser-history persistence is still open. No tests/runtime were run.

## 30. Buyer journey — catalogue pagination and showing feedback update

This section supersedes the older first-100 catalogue/picker status in sections 28–29.

- Event Core catalogue `listPage` returns filtered rows + total in one repeatable-read read-only transaction.
- Event Core HTTP returns `items/total/limit/offset`; Local Admin BFF forwards `offset` and `projectId`.
- Main catalogue UI has 50-row pagination, total/page navigation, search/status/project filters.
- Buyer matching, deal booking and calendar showing now share an available-only property picker with search and 25-row pagination. Selection survives result-page changes.
- Main catalogue project-filter options remain bounded to 100; page/filter browser-history persistence remains open.
- Calendar UI surfaces the 500-row truncation warning; range/cursor pagination remains open.
- Showing feedback is now captured from a completed held showing by its responsible agent. Local Admin submits the existing event-linked interaction command with constrained buyer reaction, notes and required next task. Event Core reuses the existing transaction, audit, idempotency and workflow-outbox path. No migration or duplicate feedback table was added.
- Feedback notes can describe each linked property but are not yet structured per-property ratings. Match rationale remains coarse and not explainable.

Contract: `KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md`. Full trace: `docs/audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`.

All items above are source-level implementation only. No tests, Actions, PostgreSQL, browser/runtime, worker or deployment execution occurred. Buyer journey remains NOT_ACCEPTED pending end-to-end verification.


## 31. Unified calendar pagination — source audit (2026-12-11)

- Calendar API combines task/interaction/deal rows with calendar-event rows; both repositories independently cap at 500, then HTTP merges/sorts by timestamp and slices to 500.
- Equal timestamps have no stable global tie-breaker; API has no cursor/next-page contract; BFF permits only from/to/assigneeId; UI fetches one page and only warns on truncation.
- Month/week cells preview three events per day; day view renders all received rows. Server-side omissions remain inaccessible.
- The 42-day maximum is enforced by both source repositories and is retained.
- Approved design: global keyset pagination over `(starts_at,event_type,id)`, default 100/max 200, same cursor across all source queries, BFF allowlist, UI append/dedupe and load-more; no offset and no cap increase.
- Contract: `KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md`.
- This is an audit/design decision only; implementation and runtime acceptance remain open.

## 32. Unified calendar pagination — source implementation

The calendar pagination design is now implemented in source across both calendar repositories, Event Core HTTP, authenticated BFF and Local Admin UI.

- Global keyset order: `(starts_at,event_type,id)`.
- Default UI page size 100; API maximum 200; repositories fetch only limit+1 (max 201).
- Cursor is versioned and bound to normalized from/to dates and assignee filter.
- SQL timestamps are normalized to millisecond precision for cursor comparison/order, matching JavaScript Date precision.
- HTTP merges both source windows deterministically and returns `nextCursor` and `hasMore`.
- BFF strict allowlist includes only from/to/assigneeId/limit/cursor.
- UI appends pages, de-duplicates by event_type+id, sorts deterministically, and prevents stale responses from overwriting a changed range.
- The old 500-row source and merged caps are removed; the 42-day range and repository authorization remain.
- Month/week cells retain the three-event preview; opening a day reveals all currently loaded events for that day.

Contract: `KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md`.

Static source review only. No tests, Actions, PostgreSQL, browser/runtime, worker or deployment run. Calendar and Buyer Journey remain NOT_ACCEPTED.

## 33. Buyer matching explainability — audit complete, implementation pending

The existing matching subsystem is wired through canonical runtime, HTTP, BFF and Local Admin. It stores one buyer requirement per lead, uses canonical property IDs for shortlist entries, and audits requirement/shortlist writes.

Current algorithm is only a coarse equal-weight count across city, free-text district substring, budget, rooms and area. It returns aggregate matched/total and integer match_score, but no per-criterion explanation. Null property attributes are treated as failed matches. Property type, payment methods, mortgage preference and desired move-in are captured on the buyer requirement but not evaluated because corresponding catalogue attributes are absent. Filled ranges are scored, not enforced as hard constraints; zero-fit inventory can still be returned. No must-have/preferred semantics, explicit weights or suggestions continuation exists.

Approved next design: pure deterministic evaluator; per-criterion match/mismatch/unknown/unsupported evidence; coverage separate from fit score; no inferred hard constraints; versioned score; explicit low/no-fit handling; preserve existing shortlist and audit boundaries.

Contract: `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`.

Source audit only. No tests, Actions, PostgreSQL, browser/runtime, worker or deployment run. Matching explainability remains NOT_ACCEPTED.

## 34. Buyer matching explainability — first source slice

Implemented a pure evaluator and integrated it into the existing matching repository and Local Admin UI. Suggestion rows now include criterion-level match/mismatch/unknown/unsupported states, compared values, reason codes, explanation text, data-quality warnings, versioned `buyer-fit-v1` score and separate coverage. Missing catalogue values are unknown and excluded from score denominator. Unsupported buyer fields are disclosed, not scored. SQL pre-ranking was aligned so missing supported inventory values do not count as negative matches. Zero-fit results are visibly marked as not recommendations. Focused evaluator tests were authored, not run.

Outstanding: canonical district identity, additional catalogue attributes, explicit must-have/preferred semantics and weights, complete candidate pagination, and runtime acceptance. Current suggestion UI requests 20 rows; API max is 50. No test or runtime execution was performed. Matching remains NOT_ACCEPTED.

Contract: `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`.


## 4.1 Buyer matching / Explainability — deep audit 2026-12-11

Подробный source audit: [KEY OS Buyer Matching Explainability Deep Audit](../KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md).

Подтверждена вертикальная source-цепочка Local Admin UI → BFF → Event Core HTTP → buyer-matching repository → canonical inventory. Существующий matching engine и explainer уже присутствуют; второй engine не создавать.

Новые source findings:
- **P1:** SQL применяет LIMIT до окончательной JS-сортировки, а coveragePercent участвует только в JS ranking. Кандидат с лучшим coverage может быть отсечён до финального ранжирования.
- **P1:** property_type, payment_methods, mortgage_preferred, desired_move_in сохраняются, но не участвуют в поиске; если заданы только они, suggestions возвращает пустой список. SQL default property_type='apartment' также может отображаться как неподтверждённое buyer requirement без явного выбора.
- **P1/P2:** район определяется подстрокой в свободном тексте адреса, а не структурированной географией.
- **P1:** score не заменяет полноту данных; UI должен показывать coverage и количества match/mismatch/unknown/unsupported рядом со score.
- **P2:** requirement audit исключает notes из before/after projection; изменение заметок не отражается в diff.
- **P2:** shortlist status allowlist есть, но transition graph и проверки состояния требования/объекта при обновлении статуса не подтверждены.

Существующие controls, которые нужно сохранить: active principal + agent/manager, repository-level lead scope, доступность объектов в suggestions, транзакционная shortlist запись, row locks, unique requirement/property identity, request-integrity checks.

**Приёмка остаётся NOT_VERIFIED:** focused buyer matching repository tests, route-specific HTTP tests и PostgreSQL acceptance для migration 024 не обнаружены в inspected test inventory; browser/E2E путь до booking не принят. Никакие тесты/БД/browser/Actions в этом аудите не запускались.


## 4.2 Buyer Matching v2 design — 2026-12-11

Design contract: `KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md`.

**Important reconciliation:** Explainability v1 is already source-implemented: pure evaluator, criterion evidence, score/coverage/counts, expandable UI explanations, zero-fit warning, and pure evaluator unit tests authored (not executed). Do not reimplement v1 or describe its UI as absent. The earlier explainability contract remains the source record for v1 evidence.

V2 is an additive design, not implementation:
- distinguish explicitly selected property type from legacy SQL default apartment;
- introduce explicit required/preferred/informational criterion importance; never infer hard constraints from populated fields;
- separate required-constraint disposition from preferred-criteria score;
- return qualified / near_match / needs_review / insufficient_criteria dispositions;
- separate score, coverage and data confidence;
- define one canonical deterministic comparator and ensure SQL applies LIMIT only after equivalent ranking;
- replace false district certainty from free-text substring with structured geography or an explicit text hint;
- preserve API compatibility and existing shortlist/catalogue repositories.

Implementation is NOT_STARTED. Product decisions still needed for required criteria defaults, near-match grouping, geography source, shortlist transitions and future weighting. Runtime acceptance remains NOT_VERIFIED: pure tests authored but not executed; focused repository/HTTP tests and migration 024 PostgreSQL acceptance not found; end-to-end journey not accepted.


## 4.3 Buyer Matching v2 — partial source implementation checkpoint

Contract: `KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md`.

Implemented in source:
- Pure v2 evaluator and authored unit tests.
- New additive migration 062 for explicit property-type intent and per-criterion importance.
- Repository validates new fields, uses v2 evaluation and returns a versioned matching envelope.
- Candidate ordering now runs through the v2 comparator before the requested result limit; the old SQL pre-LIMIT truncation is removed.
- Local Admin exposes explicit property-type confirmation and required/preferred controls for searchable criteria, and renders disposition, score, coverage, confidence and evidence.
- District text is explicitly treated as an unverified hint.

**Critical limitation:** repository currently reads all eligible candidates and sorts in application memory to preserve exact comparator semantics. This is not a production-scale query strategy. Database-side equivalent ordering/indexing is still required.

**Acceptance:** not run. Tests are authored but not executed; migration 062 is not applied; buyer matching migrations are not wired into the existing PostgreSQL harness; no HTTP/browser acceptance. Status remains PARTIAL_SOURCE / NOT_ACCEPTED.

### 4.4 PostgreSQL migration test wiring

A focused migration assertion helper for migration 062 has been added and wired into the isolated PostgreSQL acceptance harness. It checks legacy rows remain non-explicit, the criterion importance map defaults to an empty JSON object, explicit values can be stored, and non-object JSON is rejected. This is source/test wiring only; it has not been executed.

### 4.5 Evidence and requirement controls refinement

The UI now exposes importance choices for both searchable and unsupported requirement fields. A buyer/agent can mark an unsupported criterion as required; v2 classifies the candidate as `needs_review`, not as a pass. Evidence objects identify the catalogue field and explicitly report `observedAt: null` because source freshness is not yet tracked. The UI labels the confidence metric as data completeness rather than verified freshness.

### 4.6 SQL-side matching ranking — source implementation

The suggestions query now computes criterion statuses and ranking aggregates in PostgreSQL, sorts using the v2 canonical comparator, and applies `LIMIT` in SQL. The prior full-inventory fetch + Node.js full sort is removed. Node.js evaluates only the returned page to produce detailed explanation evidence.

The JS comparator was corrected so `requiredCriteriaPassed=true` ranks before null/false. Migration 062 also constrains the importance map values. Source implementation is present; equivalence, query plans, indexes, tests and runtime behavior remain unverified. Do not mark accepted.

### 4.7 Matching v2 parity refinements

SQL and JS city normalization are now aligned for trimming, whitespace collapsing, case folding and Russian `ё/е`; explicit property-type presence is trimmed consistently. Evaluator tests cover mixed required statuses, unsupported required criteria, inclusive range boundaries and coverage. A static source-level SQL parity guard protects comparator field order, LIMIT placement and criterion semantics. It is not a substitute for PostgreSQL integration parity. All new tests remain NOT_RUN.

### 4.8 SQL-authoritative order and PostgreSQL parity fixture

Removed the post-LIMIT JavaScript re-sort: candidate ordering is preserved from the canonical SQL query. The PostgreSQL acceptance helper now seeds four inventory fixtures (qualified score 100, qualified score 0, qualified unknown, required near-match) and invokes the real repository suggestion method, asserting IDs, dispositions and scores. The helper is wired but NOT_RUN; SQL runtime parity remains unverified.

### 4.9 Complete metric parity fixture and performance review

The isolated PostgreSQL fixture now compares the real repository SQL result against the production JS evaluator for all seeded properties and all ranking metrics: disposition, required pass, status counts, evaluated/applicable counts, coverage, score and confidence. Static guard protects metric assertion coverage. It remains NOT_RUN. Query shape indicates a global candidate-ranking cost before LIMIT; existing catalogue indexes were inventoried, but no EXPLAIN plan or representative-volume benchmark has been run. No speculative indexes added.


The PostgreSQL fixture now includes a second requirement with multiple required criteria, including an unsupported payment-method requirement, to cover mismatch + unsupported/unknown combinations. Full metric parity assertions apply to both requirement profiles. NOT_RUN.


### 4.10 Independent SQL projection and edge-case correction

Parity testing previously compared the JS evaluator to its own repository response field, so it was tautological. The repository now exposes independent `matchingV2SqlMetrics` from SQL; the PostgreSQL fixture compares this projection against the JS evaluator across all metrics. SQL also treats NULL currency as unknown and whitespace-only city as absent. Static guards and a NULL-currency fixture are added. All remain NOT_RUN.


Whitespace-only city is now excluded by the repository's searchable-criteria gate, consistent with evaluator and SQL normalization. Static/evaluator regression cases added; NOT_RUN.

## 13. Buyer Matching shortlist PATCH guard — 2026-12-11

Source change: `buyer-matching-repository.mjs` now locks the buyer requirement before the shortlist row and, for target statuses `presented` and `interested`, requires an active requirement plus an available property under an active/completed project and active developer. Property/project/developer rows are share-locked during the check.

Focused PostgreSQL fixture coverage is authored and wired for success, paused requirement and reserved property cases. Static source guard is authored. Neither test suite nor PostgreSQL harness was run.

The exact status transition graph is still **UNCONFIRMED / NOT IMPLEMENTED**. The PATCH path continues to validate the status allowlist only; no claim is made that illegal status-to-status transitions are blocked. Presentation-event requirements also remain a product decision.

## 14. Buyer journey — shortlist, showing, feedback (2026-12-11)

**Implemented in source:**
- `presented` PATCH requires a completed, attendance-held calendar showing for the same lead and property via `key_calendar_event_properties`.
- UI copy explains that the status requires recorded attendance `held`.
- `recordInteractionAndCreateTask` now validates the linked event server-side: showing purpose, completed status, held attendance, ended time window and responsible-agent identity. It no longer relies solely on the Local Admin conditional UI.
- Added CRM repository unit cases for valid held showing and invalid meeting/scheduled/no-show/wrong-agent events. Added a Buyer Matching static guard for event evidence.

**Not verified:** no tests, PostgreSQL, browser, Actions or runtime acceptance were run. The Buyer Matching PostgreSQL fixture intentionally does not install calendar schema and therefore does not prove the positive presentation integration path.

**Open product decisions:** whether showing events must select only shortlist properties; per-property feedback schema for multi-property showings; shortlist status transition graph; whether `interested` should require prior `presented` and what evidence should support that transition.

## 15. Per-property feedback design boundary — 2026-12-11

Source audit confirms a structural mismatch: a showing can contain multiple canonical properties through `key_calendar_event_properties`, while the feedback UI and `POST /leads/:leadId/interactions` submit one event-level reaction and notes. Migration 054 additionally enforces one linked interaction per event with `key_interactions_one_event_reaction_uq`. This is intentional for the lead-level showing summary and must not be weakened to simulate per-property feedback.

The target has since been implemented at source level: migration 063, dedicated versioned feedback repository, server-side showing/property/actor checks, HTTP GET/POST, runtime composition, workflow outbox event registrations and Local Admin per-property controls. The existing interaction/task remains the event-level summary/follow-up; no synthetic interaction/task fan-out occurs. See section 16 for current implementation detail and unverified acceptance gaps.

Showing creation may include a canonical property not yet in shortlist; feedback binds to the event/property junction, not shortlist membership. Shortlist status auto-sync remains intentionally absent pending approval of the status transition graph.

**Status:** source implementation present; tests and all runtime acceptance remain NOT_RUN.

## 16. Per-property showing feedback — source implementation slice

Migrations 063/064 and `crm-showing-feedback-repository.mjs` now implement append-only, versioned reactions tied by composite FK to the exact event/property junction; 064 extends the outbox SQL allowlist for the new event types. The command verifies completed + held + ended showing, same lead, responsible agent and exact attached property; corrections require a reason and idempotency replays require an identical payload. Audit/outbox events are registered; notes and correction free text are excluded from audit payloads. Runtime, Event Core HTTP GET/POST, Local Admin BFF explicit allowlist and Local Admin per-property controls are wired. Existing event-level interaction + next-task remains distinct and is not fanned out. A database trigger and calendar repository guard prevent attendance/event-state correction from invalidating the held-showing evidence after property feedback exists.

Repository unit tests, static integration guards, BFF allowlist/CSRF coverage, workflow registry coverage and an integrated PostgreSQL fixture are authored/wired. **NOT_RUN**. Migration, PostgreSQL, browser, Actions and runtime acceptance are unverified. Local Admin submits property rows sequentially; each is independently transactional/idempotent, so a failed multi-property save may be partially committed and can be safely resumed by reopening the form. An integrated calendar/catalogue/buyer-matching PostgreSQL fixture remains outstanding. Shortlist auto-sync is not implemented.


## 17. Per-property feedback → buyer shortlist read model — source implementation slice

The buyer matching repository read model now enriches each shortlist item with the latest per-property reaction recorded on any linked showing for the same lead and canonical property. The lateral lookup is scoped by calendar event lead ID and property ID, and selects the newest feedback version deterministically. It returns reaction, timestamp and source event ID; it does not expose free-text feedback notes in the shortlist projection.

Local Admin renders the latest reaction on the corresponding shortlist card and gives a non-mutating next-step prompt:
- interested → clarify terms/readiness for booking;
- considering → clarify objections and unresolved conditions;
- not interested → capture the reason and prepare alternatives;
- wants another showing → coordinate a repeat showing.

No shortlist status is changed, and no task or interaction is created from this derived prompt. The event-level summary/follow-up remains separate. Shortlist cards without a per-property reaction explicitly show that feedback has not yet been recorded.

A source-level static guard was added to crm-showing-feedback-source.test.mjs. It asserts the lead/property-scoped query, deterministic latest-version selection, UI reaction labels and non-mutating next-step guidance. NOT_RUN. No PostgreSQL migration, tests, browser, server, Actions or runtime acceptance was executed. The source query depends on migrations 063/064 being applied in the eventual acceptance schema; no persistent database was changed.

**Status:** source present / integration NOT_RUNTIME_VERIFIED / INTERNAL_ONLY.


## 18. Per-property feedback history — source implementation slice

The existing responsible-agent GET endpoint for a completed showing now returns both the latest feedback projection and the complete append-only version history for every linked property. The history is built with a correlated lateral aggregate and ordered newest-first by version. Each entry contains version, reaction, notes, timestamp, actor ID and correction rationale. The API remains scoped to the showing's responsible agent; no broader manager/team history permission was introduced.

Local Admin renders a collapsed history section per property, with each version's reaction, date, notes and correction reason. The current feedback form continues to edit only the latest state by appending a correction; previous versions remain immutable. The existing per-property feedback command and event-level summary/task remain separate.

Static integration coverage now checks the history projection and UI rendering. The integrated PostgreSQL fixture is extended to call the real repository list method after a correction and assert two versions in newest-first order, including correction rationale. These tests are authored/wired but **NOT_RUN**. No migration, PostgreSQL, browser, server, Actions or runtime acceptance was executed. The feature remains INTERNAL_ONLY.

**Known limitation:** the history is shown in the calendar's per-showing feedback panel. The buyer shortlist card still shows only the latest reaction across showings; a cross-showing aggregate history/timeline in the buyer workspace is not implemented.


## 19. Cross-showing buyer feedback history — source implementation slice

The buyer-matching read model now includes an ordered history for each shortlisted property across completed, held showing events belonging to the same lead. Entries expose only showing identity/title, scheduled start, immutable feedback version, reaction and creation timestamp. Free-text notes, correction rationale and actor identifiers are intentionally excluded from this broader buyer-workspace projection; they remain available only in the existing responsible-agent showing-feedback panel.

The query remains behind the buyer-matching repository's lead lock/scope check (agent: assigned lead; manager: manager scope), and each history lookup is constrained by the exact lead and shortlist property. The UI renders a collapsed per-property history without changing shortlist state or creating tasks/interactions. This is a source-level authorization and data-minimization decision, not a new team-wide feedback endpoint.

Static source coverage and the disposable-PostgreSQL fixture are now authored. The fixture creates a second held showing for the same lead/property, verifies chronological history and correction versions, creates a second lead showing the same property, and asserts that the other lead's reaction is excluded. It also checks that notes, correction rationale and actor identifiers are absent from the buyer projection. All tests remain **NOT_RUN**. No PostgreSQL migration/test execution, browser, server, Actions or runtime acceptance was performed. Product remains **INTERNAL_ONLY**.


## 20. Buyer journey — source reconciliation update (2026-12-11)

The active source confirms the 6Z.14–6Z.16 per-property feedback implementation:
- Per-showing feedback is keyed by event + canonical property, requires the responsible agent and a completed/held/ended showing, and is append-only with reasoned corrections and idempotent replay protection.
- Buyer shortlist cards expose latest reaction plus a cross-showing history scoped to the same lead and property. The buyer projection omits notes, correction rationale and actor IDs; the agent's showing panel retains the detailed history.
- The integrated PostgreSQL fixture covers multi-property separation, correction versions, repeated showings, cross-lead isolation and projection data minimization; authored/wired, **NOT_RUN**.
- Shortlist status validation is not a full state machine. `presented` requires a matching held showing; `interested` requires an active requirement and eligible available property. The remaining status transitions are not governed by an approved predecessor matrix. Keep this as an owner policy gate, not an inferred implementation task.

Next source audit: showing creation/property-link path, then booking transaction and inventory re-check. No runtime, DB, browser, test or migration execution occurred. Product remains **INTERNAL_ONLY**.


## 20. Buyer feedback history lookup index — migration 065

Added 065_buyer_feedback_history_lookup_index.sql, a property-leading composite index on the append-only feedback table ordered by property, event, creation time, version and ID. This complements migration 063's event-leading unique/index path: calendar history reads remain efficient by event/property, while buyer shortlist history can begin with the exact canonical property and then constrain the event lead.

The PostgreSQL acceptance harness now references migration 065 in the same isolated showing-feedback schema after 063/064. Static coverage asserts the index definition. This is a query-shape optimization hypothesis only: no EXPLAIN/ANALYZE, benchmark, migration execution or test run has occurred. The index is source-present and unapplied; verify planner use and write amplification before production rollout. Product remains INTERNAL_ONLY.


## 21. Showing creation and booking — source trace (2026-12-11)

Showing creation is transactionally connected to the calendar repository: lead row lock, canonical property existence validation, up to 20 linked property IDs, audit and reminders. It does not enforce shortlist membership or property availability; whether non-shortlisted objects may be introduced during a showing remains an owner policy decision.

Canonical booking is now confirmed wired in source: `server.mjs` mounts `createFirstSliceCrmRuntime`; the runtime composes the manager/current-responsible-agent policy, injects `dealCommandRepository` into the CRM HTTP handler, and the lead/deals POST route is manager-only with mutation protection. The repository locks lead + property/project, rechecks availability, inserts the canonical deal, conditionally changes inventory `available → reserved`, and records property history/audit in one transaction. Idempotency protects same-command retries.

**Not proven:** existing PostgreSQL deal fixture covers reference-only bookings and same-key concurrent retries, not two distinct booking commands racing for the same canonical property. Add that test before accepting concurrency behavior. No tests, DB, browser or runtime execution occurred; product remains **INTERNAL_ONLY**.


## 22. Booking UI route and competing-property fixture update (2026-12-11)

Local Admin has a manager-only booking form and posts to same-origin `/api/crm/leads/:leadId/deals` with CSRF protection and a generated idempotency key. It submits the canonical selected `propertyId`; the selected lead's current responsible agent is used as `bookingAgentId`. Event Core enforces manager role, mutation verification and the runtime manager/current-responsible-agent policy, then invokes the canonical transaction.

The deal PostgreSQL fixture now contains a competing-property race: two different leads and different command keys target one canonical property concurrently. Assertions require one winner, one 409 conflict, one deal audit, reserved inventory, one property audit and one property-history entry. The expected same-lead booking count accounts for the winning lead. **AUTHORED / NOT_RUN**; this does not establish runtime concurrency acceptance. The Event Core README's old claim that the deal HTTP route was unmounted has been corrected.

No tests, PostgreSQL, browser or runtime acceptance were executed. Product remains **INTERNAL_ONLY**.


## 23. Canonical booking HTTP regression tests (2026-12-11)

`crm-http.test.mjs` now authors a route-level regression for the canonical deal POST. Assertions cover manager-only behavior, CSRF/mutation rejection, absent verifier fail-closed response, strict body schema, malformed lead ID, 201 creation, 200 idempotent replay, query rejection, repository 409 mapping, and trusted command argument forwarding. The test is **NOT_RUN**. The separate PostgreSQL two-lead/same-property race test is also **NOT_RUN**. No runtime or browser acceptance is claimed.


## 24. Runtime booking beneficiary policy regression (2026-12-11)

`first-slice-crm-runtime.test.mjs` now authors a runtime composition test through the actual Node HTTP server, real booking repository and runtime policy, using a fake transaction pool. It asserts a manager cannot create a booking for an active agent who is not currently responsible for the lead (HTTP 403; no deal insert), while the current responsible agent succeeds (HTTP 201; exact booking-agent identity reaches canonical insert). Origin/CSRF verification and JSON body parsing are part of the test path. **NOT_RUN**; this is not database or browser acceptance.


## 25. Node 22 CI workflow and dependency-lock drift (2026-12-11)

A dedicated `.github/workflows/event-core-unit-tests.yml` was added for Node 22 `npm test` on the active feature branch. GitHub run `48849757130` and its retry both ended in failure before any step summaries were exposed; job logs were unavailable (`BlobNotFound`). This does **not** establish that the tests themselves failed or ran. CI execution root cause is **NOT_VERIFIED**. Static manifest review also found AWS SDK dependencies in `package.json` missing from the root dependency list in `package-lock.json`; workflow currently uses `npm install` as a temporary workaround. Regenerate lockfile and move CI to `npm ci` after execution environment is available.


## 26. Static booking and Buyer Matching v2 parity review (2026-12-11)

Manually reviewed `crm-http.mjs`, `first-slice-crm-runtime.mjs`, `deal-repository.mjs`, `crm-http.test.mjs`, `first-slice-crm-runtime.test.mjs`, and `deal-postgres-assertions.mjs`. The HTTP route uses the trusted principal for `actorId`; repository checks the active booking agent and current lead responsibility; the runtime policy restricts booking to managers acting for the lead's current responsible agent. Canonical property booking locks inventory, rechecks availability/project state, and commits deal, property reservation, history, and audit transactionally. No source/test-shape mismatch was confirmed in this static pass.

Compared Buyer Matching v2 SQL aggregates/order with its pure evaluator and comparator. The reviewed ranking keys are aligned, SQL orders before `LIMIT`, and JavaScript enriches without re-sorting the page. This is not execution evidence. Booking tests, matching PostgreSQL assertions, PostgreSQL race acceptance, and browser acceptance remain **NOT_RUN**. **Do not launch or rerun CI/GitHub Actions** while runner limits remain exhausted; continue static review only until explicitly authorized.


## 27. Buyer requirement refresh and shortlist state policy (2026-12-11)

`buyer-matching-repository.mjs` recalculates suggestions on each request from the current `key_buyer_requirements` row; no persisted suggestion snapshot/cache was found in the reviewed path. `save()` and `suggest()` both lock the lead row, so the requirement update and suggestion read are serialized. Existing shortlist items are excluded from new suggestions unless removed; existing buyer decisions are not silently rewritten when criteria change.

`updateItem()` validates the status vocabulary and enforces specific evidence guards for `presented` and `interested`, but does not implement a complete status-transition matrix for `proposed`, `presented`, `interested`, `rejected`, and `removed`. This remains **PARTIALLY_GUARDED / POLICY_DECISION_REQUIRED**. Do not add a guessed transition graph; obtain product approval first. No tests, CI, PostgreSQL, or browser acceptance were run in this pass.

## 26. Local Admin ↔ Event Core BFF lifecycle addendum — 2026-12-12

The active branch's optional integration path is now explicitly documented in [the BFF integration audit](../../security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md).

**Correct current state:** Local Admin has two mutually exclusive modes: `LOCAL_DEMO_ONLY` (Local JSON, synthetic data) and `EVENT_CORE_AUTH` (same-origin BFF to Event Core). Event Core's active `server.mjs` composes employee login/MFA and first-slice CRM runtimes and mounts the CRM handler. In Event Core mode Local Admin does not initialize LocalJsonRepository and disables demo API routes.

The BFF source contains 81 CRM allowlist patterns. UI feature route families were matched to those patterns at a static family level. The exact caller × method × query × body × response matrix remains incomplete; no runtime or browser acceptance was performed.

**New P0 gap:** Event Core session storage exposes `revokeCurrentSession`, but no logout HTTP/BFF/UI route is exposed. Session restoration and safe CSRF rehydration after browser refresh are also not implemented. Add an authenticated logout command that revokes the current session and clears the host-only cookie; design a safe session bootstrap/rotation flow without exposing raw session tokens.

Documentation reconciled on this branch:
- Local Admin `README.md` and `docs/ARCHITECTURE_AND_ACCEPTANCE.md` now describe both modes and their separate guarantees.
- Event Core server README no longer states that the current CRM handler is unmounted; it distinguishes historical narrow route-factory notes from current source wiring.

**Verification remains:** source-only. BFF and Event Core tests are authored but not run. No CI/GitHub Actions, PostgreSQL, migrations, browser acceptance, deployment or real data were used. Product remains `INTERNAL_ONLY`.


## 27. UI caller and P0 payload contract addendum — 2026-12-12

Detailed caller route-family inventory: [KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md](../../security/KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md). More than 100 UI CRM request call-site occurrences were grouped and statically matched against the 81 BFF CRM allowlist patterns and Event Core handler branches. No definite UI verb-vs-BFF allowlist mismatch was identified in the traced families; request/response contract and runtime acceptance remain open.

Selected P0 mutation payloads (lead create, assignment/task handoff, lead detail update, buyer requirement, shortlist add/update, calendar event create and canonical booking) were statically compared with HTTP validation and repository normalization: [P0 Payload Contract Trace](../../security/KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md). Selected shapes match. Buyer requirement `requestId` is audit metadata, not a save idempotency key; decide retry semantics. Shortlist predecessor-state policy remains a product-owner decision.

No CI, PostgreSQL, migrations, browser acceptance, deployment or tests were run.


## 28. Showing, attachment and finance command trace — 2026-12-12

See [KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md](../../security/KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md). Selected UI payloads for attendance, event summary + next task, per-property feedback, attachment list/upload/complete/review/download and finance write commands were compared to Event Core HTTP validation, repository normalization and finance runtime policy injection. No definite payload mismatch was found in the selected paths.

Source safeguards confirmed: showing attendance requires completed/ended showing, responsible-agent scope and expected version; corrections require manager/reason and are blocked after downstream effects. Property feedback is immutable per-property history with idempotent same-payload replay. Attachment processing enforces a 50 MiB cap, content validation, malware scan, quarantine/promote and parent-scoped download. Finance write paths are manager/action-gated, idempotent at command level, and cap expense payments and agent payouts against canonical balances.

Open gaps: event summary and property feedback are separate sequential commands (partial completion possible); attachment review retry after a committed action returns 409 instead of duplicate success; finance idempotency keys are page-state scoped and regenerated after reload; finance read-model SQL/scope/projections and aggregate semantics remain open. No tests/CI/DB/browser/deployment acceptance was performed.


## 29. KPI, marketing and automation contract trace — 2026-12-12

See [KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md](../../security/KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md). Selected UI payloads for KPI plan create/read, marketing spend create/read, workflow create/update/run and SLA policy update were compared with Event Core validators/repositories.

Two source fixes applied: KPI duplicate plan requests now compare all target values before returning duplicate; marketing spend decimal validation now uses string normalization rather than binary float multiplication. Focused tests were added and remain NOT_RUN. No CI was launched.

Open gaps: marketing spend has no durable request idempotency, SLA policy requestId is audit-only, KPI performance SQL/cohort/period boundaries remain unaudited. No migrations, PostgreSQL, browser acceptance or deployment were performed.


## 30. Finance read-model scope and aggregation audit — 2026-12-12

See [KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md](../../security/KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md). Static trace confirms injected manager `finance.read` policies, separate deal-finance policy and repeatable-read read-only snapshots. Commission receipt/refund, payout reservation, expense-payment and period-vs-cumulative calculations are traced with explicit semantics.

P1 UI gaps: returned `report.limitations` are not rendered; list loads are capped (100/200) without complete pagination/hasMore or next-page UI; `getDealFinance` has no matching HTTP route or UI caller. Decide whether per-deal finance detail is required. Existing read-model tests remain NOT_RUN; no CI/DB/migration/browser/deployment acceptance.


## 31. Metadata and record-page write contract trace — 2026-12-12

See [KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md](../../security/KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md). Custom field creation/presentation, record custom values, page layout and widget config payloads were statically matched to Event Core route/repository validators. Layout/widget configuration use optimistic versions; record-value writes are transactional with field type/visibility and assigned-lead scope checks.

Open: `is_ui_editable` metadata is not enforced in the inspected write/UI path; custom-value PATCH lacks expectedVersion/idempotency and concurrent edits are last-write-wins; custom-field create retry has no duplicate-success behavior; multi-select/JSON inputs are raw text. No tests/CI/DB/migration/browser/deployment acceptance was performed.


## 32. Requirement refresh and stale shortlist presentation trace — 2026-12-11

`buyer-matching-repository.mjs` recomputes suggestions from the current canonical requirement row on request. Requirement `save()` and `suggest()` serialize on the lead row lock; Local Admin refreshes both the read model and suggestions after a successful requirement save. There is no persisted suggestion snapshot/cache in the reviewed path.

Existing non-removed shortlist items are intentionally retained and excluded from fresh suggestions. The shortlist read model includes `property_status`, and Local Admin renders it as raw text. If an object's status changes from `available`, the item remains visible in the shortlist; `updateItem()` blocks a transition to `interested` unless the property is currently available. No dedicated stale/unavailable warning is rendered. The UI also states that catalogue verification date is not stored, so match coverage/confidence must not be interpreted as freshness.

No automatic removal or decision rewrite was made. Add a non-destructive availability label as the next UI hardening step; obtain product approval for transition semantics. Source-only trace; tests/CI/PostgreSQL/browser acceptance remain **NOT_RUN**.

## 33. Shortlist unavailable-property presentation hardening — 2026-12-11

Local Admin now distinguishes an available shortlist property from an unavailable one. `reserved`, `sold`, and `off_market` receive explicit labels and a warning that the property cannot be newly booked; missing/unrecognized status is treated as unknown, never as available. The shortlist record and feedback history are retained. The UI disables the `interested` status option when the property is not `available`; backend availability validation remains authoritative. No transition graph or automatic removal was introduced. Source commit: `76724d9f866284e218887581819b036d65c8a5b1`. Tests and browser acceptance are NOT_RUN; CI not launched.

## 34. Showing availability and feedback lifecycle audit — 2026-12-11

Calendar showing creation and property relinking validate property existence only; they do not enforce current property/project availability or lock those rows. Thus a new or edited showing may reference a property that is reserved, sold, or off market. If availability changes after scheduling, no revalidation warning is currently surfaced by the inspected repository path.

Attendance recording requires a completed showing and elapsed scheduled window. It supports held/no-show/other-not-held outcomes; agent recording is limited to the responsible agent, while managers can record/correct. Corrections require a reason and are blocked after linked interactions, active event tasks, or property feedback exist.

Property feedback writes require responsible agent, matching lead, completed and held showing, ended window, and a property linked to that event. Non-held/cancelled/scheduled events cannot accept feedback. Feedback is versioned, idempotent, audited, and outboxed in the transaction. Feedback list read path is not as restrictive as write path; clients must use the write guard as authoritative.

Product decision required for unavailable properties at scheduling/relink and for properties becoming unavailable after scheduling. No automatic cancellation or attendance rewrite. Tests/CI/PostgreSQL/browser acceptance NOT_RUN.

## 35. Calendar availability revalidation warning — 2026-12-11

Local Admin calendar renders a non-destructive warning for scheduled showings when any linked property status is not exactly `available`. Reserved, sold and off-market states are labelled; absent/unrecognized status is treated as unknown and also warns. The event remains in calendar; no cancellation or history rewrite occurs. This UI guard relies on status included in the calendar event projection. It does not enforce availability during creation/relink and does not resolve concurrent status changes transactionally. Browser acceptance NOT_RUN; CI not launched.

## 36. Transactional showing inventory availability guard — 2026-12-11

Showing creation now locks all linked property and project rows in stable `(project_id, property_id)` order and requires property `available` plus project `active` or `completed`, matching canonical booking policy. Scheduled showing property relinks and date/window/status reschedules revalidate either the replacement property list or the currently linked list within the same transaction. Conflict is returned for unavailable inventory or non-bookable project; unknown property IDs fail validation. Added regression tests for reserved/sold/off-market, non-bookable project, missing property and unavailable replacement property during scheduled-showing relink; authored NOT_RUN. This protects future scheduling/relinking from concurrent booking/status mutations that use the same row locks; it does not retroactively cancel existing scheduled showings. CI, PostgreSQL and browser acceptance NOT_RUN.
## 37. First-agency release control and owner-approved booking boundary — 2026-12-12

Execution queue and capability register: [KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md).

**Correction to stale booking references in this baseline:** any older text describing KEY OS as owner of canonical inventory booking, transactional property/project locks, availability rechecks for booking, or competing-booking acceptance is superseded. Developer owns availability and reservation confirmation; KEY OS records developer-confirmed evidence and agency-side deal progress only. Do not implement KEY OS holds, reservations, inventory locks or booking side effects. Showing and booking are separate. The baseline's source snapshot also predates the latest showing selector correction and must not be used as current source SHA evidence without refetching the exact active branch.


## 38. Deal document register — active-source refresh — 2026-12-12

The active source now contains a narrow manual per-deal document register; this supersedes earlier baseline text that described typed document requirements as absent.

- HTTP: `crm-http.mjs` exposes deal document item list/detail/create/transition/attachment-link endpoints.
- Runtime: `first-slice-crm-runtime.mjs` composes `createDealDocumentRegisterRepository` into the CRM handler.
- Repository: `deal-document-register-repository.mjs` enforces agent/manager principals and current responsible-agent deal scope.
- Migration: `server/sql/066_deal_document_register.sql` creates items, existing-attachment links and append-only item events.
- V1 states: `needed → requested → received → handed_off → acknowledged`; manually created items, optional responsible agent/due date, optimistic version and idempotency.
- No templates, taxonomy, legal review, automated reminders or lifecycle blocking. Existing attachments remain the only file store; linking requires a clean, available, integrity-verified deal attachment.

A timestamp-regex defect that rejected valid ISO due dates was fixed in `f6feeeaa7b356d2239c8c91910300ce2d30e35aa`; a valid-date regression test was added in `ccd5ad9e0b8807e3a8dc9f2bd73a2a782046bdef`. Tests remain NOT_RUN. Migration 066, browser workflow and storage/scanner runtime are not accepted.


## Active-branch implementation update — 2026-12-12 — notifications and logout

The active branch now includes a source-wired `POST /api/auth/logout` path: Local Admin auth UI → Local Admin server/BFF → Event Core HTTP → employee auth runtime → `revokeCurrentSession`, followed by host-only HttpOnly cookie clearing. CSRF is required for a live session; the handler revokes only the authenticated session. Tests are authored but NOT_RUN. Browser acceptance must still replay the old cookie and confirm it no longer authenticates.

The notification repository has also received a source-level scope audit: agent notification sources are actor-bound, manager team-wide signals are explicit role-derived branches, and read receipts are per actor. Runtime composition is confirmed. Dedicated repository regression tests are authored but NOT_RUN; PostgreSQL/migration and browser acceptance remain NOT_VERIFIED.

This update supersedes earlier baseline references that described logout as having no HTTP/UI route, and earlier notification notes that left SQL scope/runtime injection unreviewed. It does not close session bootstrap/CSRF rehydration, full route projection audit, finance pagination, or browser/runtime release gates. No CI, tests, PostgreSQL, migration apply, browser or deployment acceptance was run.


### Browser session restore follow-up — 2026-12-12

The auth UI now preserves CSRF continuity across page reloads without localStorage/sessionStorage. On successful login/MFA it writes the synchronizer token to a host-only `__Host-key_os_csrf` cookie (`Secure; SameSite=Strict; Path=/`, no Domain). On reload, it restores the workspace only after the existing authenticated `GET /api/crm/me` succeeds; otherwise it clears the CSRF cookie and returns to login. The session cookie remains HttpOnly. Logout clears the CSRF cookie after Event Core confirms revocation. Static/integration assertions are authored but NOT_RUN; browser acceptance is NOT_RUN. This is source-level behavior only, not runtime proof.

## 33. Finance register pagination — source implementation (2026-12-12)

The previous section 32 finance note and the finance read-model audit's section 4 described capped lists without next-page loading. That source gap is now implemented: manager finance deal picker, unreconciled queue, expenses, compensation rows and payout history use bounded offset pagination with one-row lookahead and collection-specific `hasMore`. Event Core validates/forwards deal-picker pagination; BFF permits only `limit` and `offset`; UI appends pages and offers load-more controls. Compensation and payout lists have independent offsets while sharing their existing endpoint.

Tests were authored for read-model pagination/lookahead, HTTP query validation and BFF query forwarding/rejection; NOT_RUN. Status is `SOURCE_WIRED / CONTRACT_TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`. This does not establish stable pagination during concurrent writes, full data-volume performance, or browser acceptance. No CI, test runner, PostgreSQL, migration apply or deployment was run.

## 34. Contact and catalogue response projections; catalogue read repair (2026-12-12)

Generic contact record list/detail returns `id,name,phone,email,created_at,updated_at`. Agent scope is limited to contacts connected to currently assigned leads; manager generic-record scope is agency-wide for an active manager. The contact-leads widget has a 100-row repository cap and displays at most its configured number (default 10), without continuation; it is a summary, not complete lead history.

Catalogue reads allow agent/manager and writes remain manager-only. BFF and Event Core query allowlists match. Catalogue page reads use one read-only REPEATABLE READ snapshot for items and total. Developer phone/email are returned and rendered to agents as well as managers; FIELD-05 visibility remains unresolved and unchanged. Lot-level property picker labels status as informational; KEY OS does not reserve or mutate developer inventory.

Repaired truncated `listPage()` and restored standalone `count()` in `real-estate-catalog-repository.mjs`. Added agent/manager contact scope and projection regression tests. Tests remain NOT_RUN; runtime/browser/PostgreSQL/CI/deployment remain NOT_VERIFIED.

## 35. Real-estate catalogue request sequencing (2026-12-12)

`loadRealEstateCatalog()` now snapshots kind, offset, limit, query, status and project filter and uses a request sequence to prevent stale asynchronous responses from overwriting newer results or clearing a newer request's loading/error state. Responses from dependent developer/project lookups are guarded as well. Leaving the catalogue workspace invalidates pending response commits. Static regression test authored, NOT_RUN; runtime/browser acceptance NOT_VERIFIED.

## 36. Primary lead-list request sequencing (2026-12-12)

`loadCrmLeads()` now snapshots groupBy and offset and uses a monotonically increasing sequence so an older request cannot replace a newer lead list or pagination state. Static regression test authored, NOT_RUN; runtime/browser acceptance NOT_VERIFIED.

## 37. Finance overview request sequencing (2026-12-12)

`loadCrmFinanceOverview()` now sequence-guards report range/refresh requests. Older responses cannot overwrite the current finance view or clear its loading state; the current request alone commits its independently settled data groups. Static regression test authored, NOT_RUN; runtime/browser acceptance NOT_VERIFIED.


## 38. Finance account-balance PostgreSQL acceptance — authored (2026-12-12)

The account-balance read model and manager GET `/api/crm/finance/accounts/balances` route were already present in this candidate; no duplicate endpoint or balance implementation was added. The read model calculates a per-account, per-currency confirmed balance from the immutable opening baseline plus reconciled movements. An internal transfer contributes only when both legs are reconciled. Pending inflows/outflows and movements without a usable account remain separate; currencies are never combined.

Extended `tests/finance-postgres-assertions.mjs` to exercise the actual read model against the disposable PostgreSQL acceptance client: reconciled paired transfer legs, pending account inflow/outflow, a separate EUR account, and an unallocated USD movement. Expected balances and pending/unallocated amounts are asserted independently. Source test authored but NOT_RUN; PostgreSQL, CI, browser and deployment acceptance remain NOT_VERIFIED. No production migration or data was touched.


## 39. Current-main identity lifecycle correction — 2026-12-24

This section supersedes §§32 and 32.1 above where they state that logout and browser session/CSRF restoration are source-wired. The 2026-12-24 current-main identity/session contract re-read is more recent and explicitly traces the active runtime, HTTP server, BFF and browser auth UI.

- Login remains source-mounted through Event Core employee-login runtime.
- Logout is **NOT WIRED**: the isolated employee-logout-http.mjs handler is not returned by login runtime; Event Core server does not import/pass it; HTTP server has no logout dispatch; Local Admin BFF route allowlist and Local Admin auth-route handling do not include /api/auth/logout; browser auth-ui.js has no sign-out action.
- Browser session restore/CSRF rehydration is **NOT WIRED**: CSRF token is held in an in-memory module variable; no cookie restore or authenticated bootstrap endpoint rehydrates it after a hard reload.
- Session store primitives revokeCurrentSession(), revokeAllSessions() and rotateSession() exist, but current HTTP surface does not expose them. Current runtime does not supply the authorization callback required by revokeAllSessions().
- Employee credential repository source supports password reset/deactivation operations and session revocation/audit at repository level. This does not establish a complete administrator-facing employee lifecycle route or operational offboarding workflow.
- MFA remains deferred for every first-slice role. The reserved route returns 404 mfa_deferred.

**Corrected status:** LOGIN SOURCE-MOUNTED; LOGOUT NOT_WIRED; SESSION RESTORE NOT_WIRED; ADMIN REVOKE-ALL / OFFBOARDING HTTP NOT_WIRED; RUNTIME AND BROWSER ACCEPTANCE NOT_RUN. Do not rely on §§32–32.1 as current evidence for logout or reload restoration. This correction does not change owner policy or authorize implementation/testing.

### Secret and runtime-configuration boundary

The current runtime requires explicit Origin allowlist, Argon2id parameters, HMAC login-rate-limit secret and policy, session idle/absolute lifetimes, and login body-size limit. The .env.example file contains local sample values only. No production secret set, external secret manager, rotation cadence, key version overlap/rollover procedure, emergency revocation/recovery procedure or named operational owner was evidenced. Runtime configuration validation is not a secrets lifecycle. Production secret provisioning and rotation remain release gates.

No tests, Actions, runtime, browser, PostgreSQL, migration, deployment or secret operation was performed. Product status remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


## Current-main worker and notification availability correction — 2026-12-24

This baseline is a dated source snapshot. The following entries in its initial tables are superseded for current main:

- The Event Core package does not define npm scripts `start:worker` or `start:scheduler`. Worker and scheduler are separate Node entrypoint files; they are not automatically launched by HTTP and no accepted process supervisor/deployment configuration exists.
- Worker source registers `system.noop.v1` and `calendar.meeting_reminder.v1`; this handler registry does not establish a deployed worker or generic workflow execution.
- `crm-notification-repository.mjs` is source-present but not composed into `first-slice-crm-runtime.mjs`; current CRM HTTP, Local Admin BFF/server and app.js expose no notification route or inbox UI.
- The notification repository queries calendar/workflow/receipt tables absent from active manifest 001–025. Calendar events/attendees and reminder notifications are deferred (035/036); workflow notification schema is deferred (032); `key_notification_receipts` is not defined in the active migration set.
- The reminder handler writes only an in-app row to deferred schema; no email/push/provider adapter is present. Calendar event producer/runtime is not composed.
- Current repository/product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Historical INTERNAL_ONLY labels are not current status.

Use the current Implementation Catalog and Release Control for present wiring and task order. This addendum does not change any source, schema, route, permission or owner policy. No tests, Actions, runtime, browser, database, migration or deployment were run.

## Current-main workflow producer and notification source correction — 2026-12-24 (G125)

This correction supersedes §§15.1 and the earlier statement that all five enabled workflow triggers have same-transaction outbox producers. Current source inspection shows:

- `manual-lead-repository.mjs`, `crm-repository.mjs` and `lead-assignment-repository.mjs` write canonical audit rows for the five registry events, but do not import/call the outbox repository or insert `key_workflow_trigger_outbox` rows.
- `task.reassigned` is an audit event but is not in the five-entry workflow trigger registry or migration 040 allowlist.
- The only outbox call site found outside the outbox repository/tests is `crm-showing-feedback-repository.mjs`; it is not composed by the current first-slice runtime and requires deferred outbox migration 040 plus deferred allowlist extension 064.
- Outbox `enqueuePending` has no current runtime caller; worker has no trigger-dispatch or workflow-execute handler. Generic workflow trigger delivery remains NOT_OPERATIONAL.
- Notification repository is a 14-branch derived read model, not an event dispatcher. It depends on deferred migrations 030/031/032/035/036 and showing columns from 054; its `Promise.all` means missing one dependency rejects the list. It is not composed or routed in current main.
- Calendar event repository does enqueue 24h/1h reminder jobs on create/update in the same transaction, but it is not composed/routed by the current first slice. Worker handler only revalidates and inserts a deduplicated in-app reminder row; no external channel exists.

**Correct status:** registered workflow triggers = AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED; property-feedback outbox = SOURCE_PRESENT / UNMOUNTED / DEFERRED_SCHEMA; notifications = SOURCE_PRESENT / NOT_MOUNTED / SCHEMA_INCOMPLETE; calendar reminder producer = SOURCE_PRESENT / NOT_REACHABLE_FROM_FIRST_SLICE; reminder handler = SOURCE_REGISTERED / IN_APP_ONLY. Active manifest remains 001–025. This is a static current-main correction; no source, SQL, route, policy or owner decision changed. No tests, Actions, worker, scheduler, database, migration, browser or deployment were run.

## Current-main import/export surface correction — 2026-12-24 (G127)

No general import/export capability is present in the inspected current Event Core/Local Admin application surface. CRM HTTP has no CSV/XLSX, bulk import/export or generated-file route; Local Admin's explicit BFF allowlist and authenticated UI have no corresponding route/control. No CSV parser, staging/preview/mapping, duplicate-review/merge, row-error report, import history or idempotent batch-commit pipeline was found. The local demo list endpoints return JSON pages, not data packages. XLSX attachment validation is not spreadsheet parsing.

The attachment repository has a narrow `createDownload` signed-URL source method with parent-scope and availability checks plus audit, but it is not mounted in the first-slice runtime/HTTP/BFF and storage is disabled by default. Infrastructure portability guidance is not an implemented CRM export or verified recovery process. OPS-05 remains MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED. External consumers of legacy `responsible_id` and general retention/legal-hold/erasure policy remain separate open gates. Static review only; no code, route, data, tests, migration, database, export, import or deployment was run.

## Current-main lead assignment and legacy-field correction — 2026-12-24 (G128)

Migration 017 is part of active manifest 001–025 and creates lead/task assignment versions, append-only assignment history and idempotency command receipts. Current first-slice runtime composes the manager assignment runtime; CRM HTTP exposes the assignment preview/command route and Local Admin BFF allowlists it. The command writes `responsible_user_id`, task `assigned_to`, assignment history, command receipt and audit rows in one transaction. It does not dual-write `responsible_id` and does not append workflow outbox rows.

Targeted source search under Event Core `server/src` and Local Admin `src` returned no `responsible_id` matches. Legacy text is defined in migration 001, read by migration 004 preflight, and used as a one-time backfill source in migration 004; it is preserved unchanged. Issue #45 remains OPEN because external BI/report/export/spreadsheet/warehouse/integration/SQL/operator consumers have not been checked by accountable owners. No production migration or legacy-field change is authorized.

## Current-main global search status correction — 2026-12-24 (G137)

The baseline table's `ЕСТЬ / НЕ ПРОВЕРЕНО` for global search means source code exists; it must not be interpreted as a mounted capability. Current main does not compose `crm-global-search-repository.mjs`, Event Core HTTP has no `/api/crm/search` route, Local Admin BFF has no allowlist pattern and current UI has no authenticated search caller. Correct runtime status is **SOURCE_PRESENT / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED / NOT_ACCEPTED**.

Dormant manager query removes CRM row predicates and exposes contact/task/interaction results beyond the current first-slice manager policy; interaction subtitles contain notes. Developer phone/email are search predicates but omitted from results, creating a FIELD-05 match/no-match side channel. The source interaction test expects UI patterns absent from current app.js and remains unrun. No runtime, test or policy acceptance is claimed.


## Current repository/product status clarification — 2026-12-24

The dated baseline and its feature-branch source findings are historical; the current-main notices above control. Any remaining `INTERNAL_ONLY` product label in the historical snapshot is not the current repository-visibility label. Repository is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. For current capability and wiring status use the Main Implementation Catalog and Source Manifest; Release Control remains the sole active work order.

## Current-main calendar and deal lifecycle boundary — 2026-12-24 (G154)

The feature-branch baseline rows for Calendar/Showings, Deals/Lifecycle and Deal Document Register are historical branch evidence, not current-main capabilities. Current main's active Event Core manifest is 001–025. Migration 011 supplies the base key_deals table; lifecycle base migration 026 and handoff extension 061 remain deferred under sql/deferred/pr151/. Calendar event/reminder migrations 035/036 and deal document register migration 066 under sql/deferred/pr154/are also deferred. The current first-slice runtime does not compose calendar, deal-lifecycle or deal-document-register repositories; crm-http.mjs has no calendar, deal-lifecycle or deal-document routes, and Local Admin BFF/current UI has no matching paths. Calendar reminder handler source registration is not a calendar producer/runtime. Current status: BASE DEAL SCHEMA SOURCE/ACTIVE; DEAL LIFECYCLE, BOOKING, CALENDAR/SHOWING AND DOCUMENT REGISTER NOT MOUNTED / NOT ACCEPTED. This supplements §§39–G137 and does not change any business rule or migration. No database, migration, test, Actions, runtime or browser was run.



## G256 — bounded current-main source remediation (2026-12-25)

- D-05 lead collection/detail GET named-action enforcement is present in main; focused test verifies authorization precedes repository access.
- A-12/A-44/A-49 logout and session restoration are source-wired through Event Core and Local Admin BFF. Login sets a host-only session-bound CSRF bootstrap cookie; reload validates `/api/crm/me`; logout revokes the current session and clears both cookies.
- D-06/D-07/A-24 manager reassignment UI is ported into main from the PR #216 donor without merging it. The flow requires a reason and explicit recipient per open task, carries expected versions/idempotency and requires refresh after stale conflicts.
- A-48 catalogue loader now has immutable request snapshots, sequence ownership and invalidation on workspace/search changes; the focused test is source-aligned.
- All focused tests remain NOT RUN. Gate A A-01–A-49 remains NOT RUN; no CI, PostgreSQL, SQL, browser or production acceptance is claimed. PR #216 remains Draft as provenance; no branches/PRs were mutated.
