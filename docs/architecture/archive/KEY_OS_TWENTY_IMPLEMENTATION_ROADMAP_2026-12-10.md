# KEY OS — Twenty technology implementation roadmap

**Дата:** 2026-12-10  
**Статус:** HISTORICAL TECHNICAL REFERENCE / SUPERSEDED WORKING ROADMAP  
**Рабочая ветка:** `feature/key-os-workflow-steps-integrated` (интеграционный follow-on к `feature/key-os-twenty-workspace-foundation`)  
**Источник:** `nivsuvorov-wq/Agency-twenty`, branch `c--fix-relation-table-widget-filtering`, audited snapshot `1ca276b12198f7c5c00dfce471c5391eb543cf88`.

> **Current authority notice (2026-12-14):** This file is a historical technical/design reference only. Neither this document nor the Donor Implementation Master Roadmap is the active task-order authority. Use [KEY OS Release Control](../../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) for the sole active backlog, gates and next action; use [Implementation Catalog](../KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) for current main source/wiring state. All older branch/status/sequence claims are historical and subordinate to current owner decisions. Actions/tests remain prohibited until explicitly authorized in Release Control by the owner.

## 1. Стратегия владельца

Цель — перенести в KEY OS все полезные платформенные технологии и UX-механизмы Twenty, а не остановиться на точечной CRM-функциональности. Twenty является источником инженерных решений и reference implementation; KEY OS остаётся продуктом для одного агентства недвижимости со своей канонической доменной моделью, правилами доступа и Event Core.

Полное сквозное тестирование переносится на отдельную интеграционную фазу после реализации функционального контура. При разработке сохраняются минимальные локальные проверки синтаксиса, целостности файлов, типов контрактов и безопасных границ. Нельзя намеренно накапливать известные ошибки, небезопасные SQL-конструкции или обходы авторизации.

## 2. Правила переноса

Для каждой возможности:
1. Зафиксировать точные исходники и поведение Twenty.
2. Найти соответствующий компонент KEY OS и его текущего владельца данных.
3. Определить статус: `NOT_STARTED`, `PARTIAL`, `SOURCE_IMPLEMENTED`, `INTEGRATED`, `ACCEPTANCE_PENDING`, `ACCEPTED`, `EXCLUDED`.
4. Перенести общий механизм, не перенося автоматически чужую предметную модель.
5. Сохранить единственный write-path через Event Core и канонические PostgreSQL repositories.
6. Добавить контрактные тесты/fixtures по мере разработки; полный прогон выполнить в общей интеграционной фазе.
7. Проверить AGPL/Enterprise licensing и зависимости до копирования исходного кода или использования Enterprise-only поведения.

## 3. Реестр технологий и порядок внедрения

### A. Object platform / metadata engine
- Metadata-driven objects and fields.
- Standard/custom field definitions, types, defaults, validation and visibility.
- Object and field metadata lifecycle; safe schema evolution.
- Searchable/sortable/filterable field capabilities and server-side allowlists.
- Relation metadata, cardinality, reverse relations and relation field UI.
- Workspace/object settings and metadata cache invalidation.

**KEY OS adaptation:** сохранять специализированные canonical entities (leads, contacts, tasks, deals, developers, projects, properties, buyer requirements, shortlists, finance). Custom fields не заменяют сущности недвижимости, комиссии или историю операций. Dynamic DDL/workspace-per-tenant не переносить без отдельного архитектурного решения.

**Статус:** `SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING`. В KEY OS есть object/field metadata, custom-field values, manager-created custom fields, field presentation settings and visibility. Relation layer теперь включает logical relation metadata, source/inverse fields, persisted record links, cardinality constraints (`many_to_one`, `one_to_many`, `many_to_many`), idempotent linking, forward/reverse traversal, allowlisted canonical object tables, scoped record visibility, manager-only metadata administration and mutation-protected HTTP endpoints. Record Workspace now exposes a scoped related-record section endpoint (`GET /api/crm/records/:objectKey/:recordId/relations`) with forward/inverse labels and safe canonical projections for contacts, leads, tasks, interactions and deals. Relation filters/sorts, dynamic custom-object storage, frontend widgets and full runtime acceptance remain unfinished. PostgreSQL assertions added but not executed.
Recursive filters now accept `relation:<key>` with `has_related` / `not_related`. The SQL compiler resolves active relation metadata and persisted links, checks related-record visibility through canonical server-owned adapters, and keeps the caller's row scope outside the filter tree. This first increment tests relationship existence only; predicates over related fields and relation sorting/grouping remain future work.
Related-field predicates now accept `relation:<key>.<field>` with `eq`, `contains`, `empty` and `not_empty`. The compiler resolves each candidate against a fixed field map for canonical contacts, leads, tasks, deals and interactions; unsupported object/field combinations produce no matching branch. Related rows retain role-aware visibility checks, and all comparison values remain bound parameters. Related custom fields, deeper relation traversal, relation sorting/grouping and PostgreSQL runtime acceptance remain open.
Record Workspace sorting and grouping now accept `relation:<key>.<field>` paths through correlated scalar expressions. Both forward and inverse relation directions are considered, related-record visibility is preserved, and `MIN(related_value)` provides deterministic single-value behavior for one-to-many relations without multiplying workspace rows. To avoid collisions because relation keys are unique only within an object pair, the initial sort/group allowlist permits only related field names that identify exactly one canonical adapter; ambiguous names such as `status` and `created_at` are rejected until the path syntax includes an explicit related object type. Custom related fields and multi-hop traversal remain future work.
Record Workspace now accepts selected related display columns through `relatedColumns` and returns their values under `related_fields`, keeping native fields, custom fields and relation projections separate. Saved-view column definitions persist and restore supported `relation:<key>.<field>` paths through the same scoped projection. Saved-view validation rejects ambiguous related field names and enforces independent bounds for custom and relation columns. The Local Admin record table now consumes the column catalog, renders selected relation values alongside native/custom fields, and exposes discovered columns in its selector. Related sorting, grouping, and scalar related-field filters are available in the Local Admin table. The filter builder sends mixed native/custom/related conditions through the recursive `filterGroups` contract, supports one nested AND/OR subgroup, and exposes `has_related` / `not_related` predicates for discovered relations. These conditions persist in saved views and retain server-side relation visibility and canonical field allowlists. Deeper nested-group editing, record-page relation widgets and other frontend clients remain open. The `GET /api/crm/records/:objectKey/columns` catalog discovers native, role-visible custom and active canonical relation columns with labels, types and capability flags. It is advisory metadata; projection and authorization remain enforced by the scoped record-list repository.

### B. Record workspace / views
- Universal record index and record detail page.
- Table, Kanban and calendar views.
- Saved views, personal/shared/team visibility and default views.
- Recursive AND/OR filter groups, nested groups, relation filters and dynamic values.
- Multi-column sorting, grouping, column visibility/order/width/pinning.
- Inline editing, bulk selection and bulk actions.
- View duplication, rename, delete, sharing and permissions.
- URL state / deep links and stable view state.

**KEY OS adaptation:** использовать текущие lead/catalogue/deal workspaces как доменные экраны, постепенно приводя их к общей view engine. Сохранить record scope как обязательное серверное ограничение, внешнее по отношению к пользовательским фильтрам.

**Статус:** `PARTIAL`. Уже есть lead table/Kanban/task agenda, catalogue and deal workspaces, backend saved-view model, flat filters/sorts/groupBy, recursive filter-group API and Local Admin UI for one nested AND/OR subgroup plus relation existence/scalar predicates on supported canonical relations. Lead workspace serializes the selected saved view and selected lead into `crmView` / `crmRecord`. Generic Record Workspace for contacts, tasks and deals now serializes object, saved-view and record selection into `crmObject`, `crmObjectView` and `crmObjectRecord`; both lead and object links restore on initial load and browser history navigation, and requested records are resolved through existing scoped endpoints. Switching between lead and object workspaces clears the other domain's URL parameters to prevent stale mixed state. Catalogue deep links and a universal URL-state contract across every workspace remain open. Полноценная универсальная таблица и произвольная глубина редактирования групп остаются открытыми; relation-aware record-page widget загружает backend relation sections, отображает связанные canonical records с направленными labels и открывает связанные карточки, включая лиды через существующий lead workspace. Добавлена persistent-модель default views: migration 044 создаёт отдельные user/object и team/object preferences; Saved View Repository и защищённый CRM API читают/изменяют их с проверкой ownership, visibility и manager role. Leads/contacts/tasks/deals применяют при открытии приоритет URL view → personal default → team default → стандартный вид; default не записывается в URL как явный deep link. Local Admin позволяет назначить/снять личный default, а менеджеру — командный default для shared view. Для lead workspace добавлены чтение preferences по objectKey=leads, default controls с manager-only командным scope, очистка невалидного deep link и fallback после удаления default view. Удаление view очищает preference через FK cascade. Runtime acceptance и тесты не запускались.

### C. Record page / Page Layout / widgets
- Configurable record pages, tabs, sections and widgets.
- Summary cards, side panels, relation panels and activity timeline.
- Per-object default layouts and role-aware widget visibility.
- Custom widgets and front-component extension points.
- User-configurable layout composition and ordering.

**KEY OS adaptation:** единая карточка записи должна собирать доменные вкладки: lead, buyer requirement, shortlist, property, booking/deal, lifecycle, finance (manager-only), interactions, tasks, attachments and audit. Layout visibility никогда не является заменой серверной авторизации.

**Статус:** `PARTIAL`. Lead record panel, details/actions/history/relations and buyer matching tabs есть в candidate source. Local Admin canonical record pages теперь отображают backend relation sections для contacts, leads, tasks, interactions и deals и позволяют переходить в доступные связанные карточки. Пользовательские поля на карточке группируются по metadata setting `section` с сохранением `position`; при отсутствии metadata сохраняется безопасный flat fallback. Добавлен frontend layout registry по типам записей: sections/widgets описаны декларативно, состав различается для contacts/tasks/deals/interactions, а видимость каждого widget ограничивается ролями manager/agent. Существующие summary, custom fields, edit forms, deal lifecycle, relations и contact/lead links подключены как widgets без изменения их серверных контрактов. Добавлено сохранение object-level layout overrides в `key_object_page_layouts` (migration 037), repository с object-aware validation по единому server-owned registry в `record-page-widget-registry.mjs`; registry описывает key, label, description, category, поддерживаемые object types и разрешённые роли, а `GET /api/crm/metadata/page-widgets?objectKey=:objectKey` выдаёт scoped catalog для клиентов конфигурации. Local Admin получает этот каталог при открытии карточки и использует серверные labels/role defaults при добавлении виджетов; сервер отклоняет несовместимые object/widget/role combinations, а также `GET/PUT /api/crm/metadata/objects/:objectKey/page-layout`; запись доступна только manager и защищена `verifyMutationRequest`, чтение доступно active manager/agent. Local Admin загружает сохранённый layout и использует кодовые defaults при отсутствии override. Добавлен менеджерский in-card layout editor: добавление/удаление и переименование секций, изменение порядка секций и виджетов, добавление/удаление allowlisted widgets, настройка видимости manager/agent, сброс к defaults и сохранение через защищённый API. Widget keys уникальны в рамках layout. Порядок секций теперь можно менять drag-and-drop; виджеты можно переставлять внутри секции и переносить между секциями. Кнопки вверх/вниз сохранены как доступная альтернатива. Перетаскивание изменяет только локальный layout draft и сохраняется тем же защищённым PUT endpoint после явного действия менеджера. Per-user/team layouts и custom tabs остаются будущими этапами. Видимость widget — presentation-only, фактический доступ к данным по-прежнему проверяют scoped endpoints. Добавлен frontend Widget Runtime: он резолвит определения из server catalog, фильтрует виджеты по объекту и роли, отображает lifecycle states `loading/ready/empty/error` и предоставляет retry для повторной загрузки выбранной записи. Runtime пока оборачивает существующие record-scoped data loaders; состояния связей, прямых ссылок, лидов контакта, lifecycle и manager-only custom values выставляются независимо по результатам соответствующих запросов. Data-backed widgets переходят из `loading` в `ready`, `empty` или `error`, retry повторно загружает текущую запись и её scoped данные. Добавлена отдельная таблица `key_object_page_widget_configs` (migrations 038–039) для настроек экземпляров, отдельно от layout JSON. Layout widget placements получают стабильный `instanceId`; старые layout entries нормализуются с `instanceId=widgetKey`. Migration 039 переносит существующие config rows на legacy instance ID и меняет уникальность на `(object_metadata_id, instance_id)`, сохраняя прежние настройки. Новый endpoint `GET/PUT /api/crm/metadata/objects/:objectKey/widgets/:widgetKey/instances/:instanceId/config` поддерживает независимые настройки одинаковых типов; legacy endpoint остаётся совместимым alias. Registry отдаёт typed config schema/defaults; сервер проверяет IDs, enums, booleans, multi-enums и object/widget support. Local Admin загружает конфигурацию для каждого placement, сохраняет по instance ID и позволяет добавлять повторные widget types в Page Layout. Widget Configuration Runtime применяет настройки каждого экземпляра к отображению: summary density/empty fields, custom-field layout/empty values, lifecycle period and metrics, related-record limits/empty sections, contact-lead limits/details и linked-record details. Конфигурация применяется независимо для каждого instance ID. `conversion` сейчас показывает исход отдельной сделки, а не агрегированную конверсию воронки. Эти настройки влияют только на UI и не расширяют серверные права или scope данных. Добавлен Widget Data Source Runtime в Local Admin: фиксированный registry для relations, lifecycle, custom_fields (manager-only) и contact_leads; адаптеры описывают endpoint, availability и response normalization; общий loader обеспечивает loading/ready/empty/error, 10-секундный tab-local cache, in-flight deduplication, параллельную загрузку и принудительный refresh конкретного источника. Сбой одного источника не блокирует соседние. Registry не принимает произвольные URL/SQL, серверные endpoint остаются границей авторизации. Persistent/background/cross-tab cache и plugin SDK остаются будущими этапами. Widget Aggregation & Metrics Engine: добавлен manager-only endpoint `GET /api/crm/analytics/widgets?from&to`, который композиционно объединяет существующие Sales Analytics и Marketing Analytics read models. Возвращает metric cards, funnel, conversion/completion rates по источникам, агентские результаты и активность, распределение текущего портфеля по этапам на конец периода, stage durations, campaign attribution и spend rows. Распределение этапов рассчитывается по сделкам лидов выбранной когорты; статус определяется последним lifecycle event до исключающей верхней границы периода, включая completed/cancelled. Нулевые знаменатели дают null. Local Admin Sales Analytics подключён к агрегированному endpoint, отображает server-defined metric cards и когортную воронку с нормализованными полосами 0–100%, а также эффективность источников. Новые параллельные SQL-модели не создавались. Добавлен opt-in `compare=previous`: сервер вычисляет непосредственно предшествующий период той же включительной длительности и возвращает по ключевым метрикам current/previous/delta/deltaPercent; нулевой предыдущий знаменатель даёт null для процентного изменения, конверсии с нулевой базой остаются null. Local Admin запрашивает сравнение и показывает таблицу динамики; изменения конверсии отображаются в процентных пунктах. Сравнение требует двух дополнительных чтений аналитических read models и остаётся manager-only. Это фиксированный composition layer, не произвольный metric DSL и не real-time BI warehouse. Список эффективности агентов объединяет booking outcomes и activity, поэтому сотрудники с активностью, но без бронирований, не пропадают; отсутствующие счётчики бронирований нормализуются в ноль. Sales Analytics дополнен когортными first-response показателями: число и доля лидов с первым исходящим ответом, среднее и медианное время до него; сравнение периодов поддерживает те же показатели. В Local Admin для временных метрик отображаются часы и корректные единицы в таблице сравнения. Эти значения не являются SLA и не задают целевой норматив. Unit/HTTP/Local Admin contract tests добавлены, но не запускались.

Widget Query Engine компилирует ограниченные query plans из активного Page Layout и конфигураций отдельных экземпляров. Для повторяющихся виджетов одного источника агрегирует максимальное необходимое окно/лимит. Lifecycle передаёт серверу `sinceDays` (1–3650) и `limit` (1–500); Relations — per-relation `limit` (1–100). HTTP и repository повторно валидируют границы; параметры входят в cache key. Lifecycle SQL выбирает последние события в заданном окне и возвращает их в хронологическом порядке; Relations применяет лимит непосредственно в SQL. Contact Leads и Custom Fields пока не имеют серверных query-параметров, их презентационные лимиты остаются клиентскими. Это фиксированный query planner, не пользовательский SQL/query language. Source & Agent Performance Analytics: Marketing Analytics расширен когортными показателями первого ответа по паре source/channel: количество лидов с первым ответом, доля ответивших, среднее и медианное время до первого исходящего взаимодействия. Первый ответ считается один раз на лид в когорте по первому исходящему взаимодействию после получения лида и до конца выбранного периода; агрегирование не размножает лиды. Widget Aggregation передаёт source-level response rate вместе с уже существующими booking/completion conversion. Local Admin показывает скорость ответа и долю ответов рядом с конверсией источника; добавлена отдельная когортная конверсия источника в завершённую сделку (число лидов с хотя бы одной завершённой сделкой / все лиды источника), не смешиваемая с долей завершённых броней. Агентские бронирования остаются атрибутированы по booking_agent_id, активность — по actor_id; эти измерения не смешиваются в персональную конверсию. Stage durations не распределяются по агентам, пока не подтверждена история назначений на момент перехода. Commission forecast не добавляется без утверждённых финансовых правил. Funnel Bottleneck Analytics: Sales Analytics дополняет срез распределения портфеля по этапам возрастом активных сделок на конец выбранного периода. Для каждой текущей активной стадии рассчитываются число сделок, средний/медианный/максимальный возраст и количества старше 24/72/168 часов. Возраст берётся от последнего lifecycle transition; если событий ещё нет — от booked_at. Завершённые и отменённые сделки исключены из активных bottleneck rows. Stage-duration выборка ограничена сделками когорты, полученными и забронированными до конца периода. Интервалы — описательные аналитические срезы, не SLA, не автоматические просрочки и не бизнес-нормативы. Агентская атрибуция этапов не добавляется без подтверждённой истории назначений. Funnel Conversion Intelligence: добавлен отдельный когортный расчёт переходов по append-only `key_deal_lifecycle_events`. В когорту входят события входа в этап за выбранный период для сделок лидов, полученных в том же периоде и забронированных до его исключающей верхней границы. Для каждого этапа отдельно показывается число входов, число сделок с последующим событием до конца периода, доля каждого фактического следующего этапа и число входов без следующего события к концу периода. Общая строка этапа отделена от строк направлений перехода; это предотвращает повторный подсчёт знаменателя при ветвлении. `completed` и `cancelled` могут быть следующими этапами, но не рассматриваются как исходные активные этапы. Отсутствие следующего события к концу окна — правое цензурирование наблюдения, а не доказанный drop-off/потеря лида. Это событийная когортная конверсия, не snapshot текущего портфеля; переходы по агентам не рассчитываются без подтверждённой истории assignment at event time. При `compare=previous` те же строки сравниваются по паре from_stage/to_stage между равными периодами: число входов, число переходов, конверсия в процентных пунктах и число входов без следующего события к концу соответствующего окна. Периодные сравнения не трактуют незавершённое наблюдение как потерю. При включённом сравнении периодов Widget Aggregation отдельно сравнивает результаты по booking_agent_id (брони/завершения/отмены/активные) и операционную активность по actor_id (первые ответы, исходящие события, встречи, выполненные задачи и время первого ответа). Сотрудники сопоставляются по стабильному agent_id; отсутствующие счётчики периода отображаются нулём, отсутствующее время ответа остаётся null. Результаты сделок и активность не сводятся в общую оценку и не используются как персональная конверсия. Source Performance Comparison: при сравнении равных когорт source/channel объединяются по точным значениям канонических полей marketing analytics. Сравниваются объём лидов, доля первого ответа, среднее время первого ответа, конверсия когорты в бронь и конверсия когорты в завершённую сделку. Для времени первого ответа по источнику и агенту сохраняются и сравниваются среднее и медианное значения; null сохраняется, если в когорте нет ответов. Источник, присутствовавший только в одном периоде, остаётся в сравнении; при нулевом размере когорты процентные показатели возвращаются null, а не 0%. Это когортная конверсия, не количество событий, случившихся внутри календарного периода. Для источников добавлено сравнение source/channel по когортам равной длительности: количество лидов, доля первого ответа, среднее время ответа, конверсия в бронирование и конверсия в завершённую сделку. Сопоставление выполняется по исходным полям source и channel, без автоматического объединения разных/пустых значений. После перехода сделки lifecycle source принудительно обновляется в обход краткоживущего кэша.

### D. Identity, roles and permissions
- Workspace members, role targets and role assignment.
- System permission flags.
- Object-level CRUD/soft-delete/restore/destroy permissions.
- Field-level read/update permissions.
- Row-level predicates and nested predicate groups.
- Permission cache, invalidation and audit of permission changes.
- API-key/service identities and background-job identities.

**KEY OS adaptation:** использовать собственную trusted identity и агентскую модель manager/agent. Не копировать Enterprise RLS как бесплатную или обязательную зависимость: исследованный Twenty row-level permission path помечен Enterprise и entitlement-gated. Все row scopes вычисляются сервером и не могут быть расширены UI-фильтрами.

**Статус:** `PARTIAL`. В KEY OS имеются manager/agent scoped repositories, custom-field visibility, action checks and recursive filter compiler. Полная матрица ролей, field-level restrictions across every endpoint, service identities and permission administration UI остаются в работе.

### E. Activity, tasks, calendar and collaboration
- Unified activity timeline and record history.
- Tasks, reminders, assignments, recurring activities and calendar sync.
- Notes, comments, mentions and internal collaboration.
- Notifications and inbox/read receipts.
- Email/calendar provider connection and event synchronization.
- Audit events distinct from user-facing activity.

**KEY OS adaptation:** сохранить атомарные Event Core commands, immutable audit and durable PostgreSQL job queue. Не смешивать бизнес-задачи сотрудников с инфраструктурными background jobs. Reminders must be idempotent and revalidate current event version/attendee state.

**Статус:** `PARTIAL`. Timeline, task agenda, month calendar, inbox, workflow notifications, durable queue/scheduler and meeting reminder engine есть в candidate source. Повторяющиеся CRM tasks, comments/mentions, external calendar/email sync and full collaboration UI требуют переноса.

### F. Workflow automation engine
- Trigger types: record create/update, field change, manual, scheduled/cron, webhook and event triggers.
- Nested AND/OR conditions and dynamic field/record context.
- Actions: create/update record, assign, notify, create task, call webhook and integration actions.
- Workflow versions, drafts, enable/disable, run history and replay.
- Idempotency, retries, rate limits, dead-letter handling and execution identity.
- Visual workflow builder and action/trigger catalog.

**KEY OS adaptation:** connect workflow definitions to the existing PostgreSQL durable queue/scheduler; preserve allowlisted handlers, outbox/idempotency and audit. No arbitrary code execution or client-supplied SQL. Avoid synthetic interactions/tasks that violate canonical task linkage.

**Статус:** `PARTIAL`. Workflow definitions, versioning, manual/event processing, conditions and internal notifications exist in source. Scheduler/queue and meeting reminder handler exist. A complete visual builder, broad trigger/action catalog, cron/timezone semantics, webhook actions and full run observability remain.

### G. API, developer platform and integrations
- REST API and generated OpenAPI.
- API keys, scopes, rotation and revocation.
- Webhooks, signatures, retries and delivery logs.
- OAuth and connected-app lifecycle.
- Integration adapters and application extension points.
- Import/export APIs and external automation compatibility.

**KEY OS adaptation:** Event Core remains the only CRM write owner. External integrations use scoped service identities, idempotency, signature verification, replay protection and bounded payloads. Russian-market providers (telephony, messaging, classifieds, forms, email) must be implemented as explicit adapters; Twenty's generic infrastructure does not mean a provider is already connected.

**Статус:** `PARTIAL`. Event Core APIs, signed ingress primitives and some webhook/job foundations exist. Full generated OpenAPI, API-key management, OAuth connected apps, webhook delivery engine and provider adapters remain.

### H. Files and document management
- Attachment metadata and record relations.
- Private object storage, signed upload/download.
- Quarantine, malware scanning, clean promotion and retention.
- Preview, versioning, deletion and audit.
- Role/record scoped access and bulk export controls.

**KEY OS adaptation:** private S3-compatible storage only; never public object URLs. No download before trusted scan result and clean-state promotion. Keep file bytes outside PostgreSQL.

**Статус:** `PARTIAL`. Architecture, migration, injected S3 adapter, scoped attachment repository and upload-intent/completion/list/download/delete routes exist in source. Scanner integration, clean promotion, cleanup worker, provider configuration and attachment UI remain; quarantined files are not downloadable.

### I. Search, analytics and reporting
- Global search, saved search, autocomplete and relation-aware search.
- Aggregations, group-by, graph widgets and dashboard composition.
- Custom reports, cohort and funnel analytics.
- User/team performance and operational dashboards.
- Export permissions and report scheduling.

**KEY OS adaptation:** preserve domain-specific cohort conversion, immutable booking agent attribution, lifecycle timings, reconciled commission semantics, agent KPIs and operations overview. Never present forecast or unreconciled amounts as collected cash.

**Статус:** `PARTIAL`. Global search, sales analytics, manager operations overview, finance/commission reporting and KPI plans exist in candidate source. Configurable dashboard builder, general graph widgets, saved reports, scheduled delivery and comprehensive export remain.

### J. Admin, configuration and extensibility
- Workspace settings and member administration.
- Role/permission editor.
- Object/field/relation configuration UI.
- Application catalog, front components and custom widgets.
- Feature flags, environment configuration and secrets.
- Audit, observability, background job controls and operational diagnostics.

**KEY OS adaptation:** build an agency administration console, not a generic multi-tenant workspace product. Keep secrets server-side, privileged actions audited and feature flags explicit.

**Статус:** `PARTIAL`. Some manager controls exist in Local Admin/candidate source. Complete settings, role editor, metadata builder, app extension catalog and operations console remain.

### K. Import, export and data quality
- CSV import mapping, preview, validation and error reporting.
- Duplicate detection and safe merge/review workflows.
- Export with permission-aware field and row scopes.
- Bulk update/archive and restore.
- Data lineage and import job history.

**KEY OS adaptation:** duplicate review must never auto-merge contacts or expose another agent's lead history. Imports use staging, preview, idempotency and explicit commit; exports enforce the same server scope and field permissions as normal reads.

**Статус:** `NOT_STARTED / PARTIAL`. Contact identity/collision work exists as separate proof; full production import/export and review UI remain.

## 4. Recommended implementation sequence

1. **Finish common record platform:** metadata/fields/relations, shared view engine, recursive filters, column controls, record page and Page Layout.
2. **Finish collaboration surface:** activity, tasks, calendar, notes/comments, notifications and files lifecycle.
3. **Finish workflow platform:** trigger catalog, nested conditions, actions, visual builder, durable execution and run history.
4. **Finish developer/integration platform:** OpenAPI, API keys, webhooks, OAuth, provider adapters and import/export.
5. **Finish analytics/admin platform:** dashboards, graph widgets, report builder, role editor, metadata settings and operations console.
6. **Integration hardening:** connect every feature to the same canonical repositories, permissions, audit and job execution.
7. **Full verification phase:** unit/contract tests, PostgreSQL acceptance, security/permission matrix, E2E, performance, backup/restore and release gates.

Implementation order may change when a dependency blocks a slice, but no category should disappear from the parity register without an explicit `EXCLUDED` decision.

## 5. Explicit exclusions / not copied blindly

- Enterprise-only features without a verified license/entitlement.
- Multi-workspace/multi-tenant architecture where the current product scope is one agency.
- Twenty's BullMQ/Redis stack where KEY OS already chose PostgreSQL durable queue/scheduler.
- Generic CRM objects in place of canonical real-estate entities and finance ledgers.
- UI-only permissions or hidden fields without server-side enforcement.
- Arbitrary workflow code execution.
- Public file storage or unscanned file downloads.
- Unverified integrations that merely have a generic API surface.

## 6. Current source evidence and validation boundary

The current draft PR #145 and its description enumerate source-level candidate capabilities including lead table/Kanban, record panel, activity timeline, relations, catalogue, buyer matching, canonical booking/property linkage, deal lifecycle, analytics, finance/agent compensation, KPI plans, manager operations, notifications, workflow conditions, shared month calendar, global search and attachment API/storage foundation.

This roadmap is an inventory and implementation plan, not a claim that those source changes are runtime-accepted. Most listed PR slices remain source-level and have not been tested end-to-end. Full test execution is intentionally scheduled after the functional implementation batch, per owner direction. No production migration, deployment or main-branch change is authorized by this document.

 
### Lead Quality Intelligence

Marketing Analytics now evaluates source/channel cohorts and UTM campaign cohorts using lead-level and booking-level outcomes, without collapsing them into an opaque weighted quality score. For each cohort it exposes leads with a booking, leads with a completed deal, leads with at least one cancelled booking, booking and completed-deal counts, cancellation rate (cancelled bookings / all bookings), and completion rate (completed bookings / all bookings). Zero booking denominators remain null.

Lead-to-booking time is measured from lead receipt to that lead's first confirmed booking; average and median are calculated across leads that booked. Booking-to-completion time is measured per completed booking from its booked_at timestamp to the first lifecycle event that enters completed; average and median are calculated across completed bookings, not across a per-lead average. Deals are evaluated using their latest lifecycle status before the selected period's exclusive upper bound. These are descriptive cohort measures, not SLA targets.

The Local Admin marketing view displays the quality measures for source/channel and UTM campaign cohorts alongside spend and CPL. Sales Analytics exposes the same source quality fields and compares cancellation/completion rates and conversion timing across equal source/channel cohorts. No blended lead-quality score, budget recommendation, revenue attribution, ROI, or agent-level quality score is inferred. Spend remains a period ledger and is not treated as cohort-attributed revenue. Tests were added but remain unexecuted until the CI runner issue is resolved.

## Marketing Spend Efficiency — 2026-12-10

**Статус:** `SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING`.

Существующий append-only ledger `key_marketing_spend_entries` и `crm-marketing-spend-repository.mjs` остаются единственным источником подтверждённых расходов. Новая таблица или параллельный write path не создаются.

Local Admin Marketing Analytics расширен тремя периодными unit-cost показателями по совпадающим source/channel и UTM source/medium/campaign:
- CPL = расходы соответствующей группы / лиды когорты;
- cost per booking = расходы / бронирования когорты;
- cost per completed deal = расходы / завершённые сделки когорты.

Расходы группируются по дате расхода за выбранный период; знаменатели — результаты лидов, полученных в этом же периоде и наблюдаемых до конца периода. Поэтому это period efficiency proxies, а не строгая атрибуция конкретным лидам или когортный CAC. Валюты не конвертируются и отображаются отдельными значениями. При нулевом знаменателе unit cost не рассчитывается. ROI/ROAS не выводится: подтверждённая выручка агентства и правила атрибуции затрат к ней не утверждены.

Добавлен Local Admin contract test на все три unit-cost показателя и защиту от искусственного деления на 1 при нулевом знаменателе. Тест добавлен, но не запускался. Runtime/CI acceptance остаётся pending.

## Marketing Attribution Intelligence — reconciliation foundation

**Статус:** `SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING`.

Marketing Analytics now returns `spendReconciliation` for each source/channel/campaign/currency spend group in the selected spend-date period. Each row exposes exact source+channel lead count, exact UTM source+medium+campaign lead count, and one explicit status:
- `exact_source_channel_and_utm_campaign`;
- `source_channel_only`;
- `utm_campaign_only`;
- `unmatched`.

Local Admin displays this reconciliation separately from unit-cost calculations. A partial match is not promoted to full campaign attribution. No case-folding, fuzzy matching, alias creation, source merging, or inferred campaign mapping is performed. This deliberately exposes data-quality gaps without silently changing attribution semantics.

The existing source/channel values, raw UTM fields and append-only spend ledger remain unchanged. A canonical source/channel taxonomy and alias-management workflow are still an owner decision: labels, canonical identities, uniqueness scope, conflict resolution and historical remapping must be agreed before creating persistent mapping records. No schema migration was added.

Repository and Local Admin contract tests cover the query contract, match statuses and UI disclosure. Tests are added but remain unexecuted; runtime and CI acceptance remain pending.

## Canonical Marketing Directory — diagnostic review increment

**Статус:** `SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING`.

Local Admin now derives a read-only review list from the current marketing report. It detects only distinct raw labels that collapse to the same value after trimming, collapsing whitespace and case-folding. Detection is performed independently for each semantic field/source family (lead source, UTM source, lead channel, UTM medium, spend source, spend channel and spend campaign). It does not compare unlike fields or infer semantic equivalence.

Candidates are labelled for manual review only. The report does not create aliases, canonical IDs, mappings or persistent records; it does not rewrite source data or recalculate historical attribution. This is intentionally a diagnostic precursor while taxonomy, uniqueness scope, approval workflow, conflict handling and historical-effective-date rules remain owner decisions.

A Local Admin contract test was added for the diagnostic disclosure and normalization boundary. It has not been executed. No database migration, API write endpoint, permissions expansion or production route was added.


### Diagnostic review detail
The Local Admin review table now shows how many aggregated report rows contain each raw spelling variant. These are counts of report rows, not underlying lead counts or evidence of business equivalence. Variants remain grouped only by the explicitly labelled field; manual owner review is still required.


### Candidate classification increment
Local Admin now classifies marketing-directory review candidates into: (1) technical spelling variants detected by case/whitespace normalization, (2) spend entries with no exact source/channel or UTM match, and (3) partial spend matches. Exact matches remain visible as matched evidence. The UI explicitly states that semantic equivalence is not inferred. No canonical identity, alias, or mapping is created, and no source or historical analytics is rewritten. Owner review remains required before any persistent directory model is introduced.


## Marketing Directory Review Workflow — specification draft

**Статус:** `SPECIFICATION_ONLY / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

Added `docs/architecture/KEY_OS_MARKETING_DIRECTORY_REVIEW_WORKFLOW_DRAFT_2026-12-10.md`. It defines candidate classes, a proposed review state machine (`pending`, `needs_information`, `approved`, `rejected`), decision evidence, correction semantics, optimistic concurrency, idempotency, proposed audit events, and future Local Admin interface behavior.

This is deliberately a contract/specification only. No browser-side pseudo-approval, local persistence, schema migration, review write endpoint, permission grant, or production route was added. The existing Event Core audit ledger/append-only trigger is a useful base, but audit ownership/retention hardening remains open; trusted auth, protected route wiring and the role/action matrix are also incomplete. The review UI must remain read-only until these dependencies and the owner decisions in the draft are resolved.


## Marketing Directory Data Model — conceptual draft

**Status:** `DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

Added `docs/architecture/KEY_OS_MARKETING_DIRECTORY_DATA_MODEL_DRAFT_2026-12-10.md`. The model separates directory namespaces, canonical entries, raw observed values, reviewed aliases, campaign identity, cross-domain attribution rules, review decisions and audit events. It defines exact-match-only resolution as the safe proposal, bitemporal semantics (observed/valid/recorded time), ambiguity handling, raw/resolved analytics reconciliation and Event Core ownership boundaries.

Important: current spend reconciliation uses a technical convention (spend source/channel compared to lead source/channel and UTM source/medium/campaign). This does not establish business equivalence. In particular, channel is not assumed to equal UTM medium. No canonical schema, uniqueness constraints, alias records, API writes or migrations were introduced. Namespace taxonomy, campaign identity, mapping scope, historical remapping, approval roles and audit retention remain owner decisions.


## Marketing Attribution Engine — conceptual contract

**Status:** `DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

Added `docs/architecture/KEY_OS_MARKETING_ATTRIBUTION_ENGINE_DRAFT_2026-12-10.md`. The draft defines deterministic pipeline stages, raw/resolved dimensions, mapping and attribution-rule version selection, spend reconciliation, cohort/time semantics, currency boundaries, metric definitions, coverage invariants, caching and Event Core ownership.

The contract explicitly distinguishes current period unit-cost proxies from attributed CAC/ROI/ROAS/ROMI. Current spend-date totals and lead-received-date cohorts do not establish causal or row-level spend attribution. Multi-cohort spend cannot be duplicated or allocated without an approved allocation policy. Financial metrics require approved agency-revenue, cost-scope, FX, maturity and historical-restatement rules. No engine code, schema, migration, API write, new financial KPI or production behavior was added.


## Marketing Attribution Query Engine — technical contract

**Статус:** `SPECIFICATION_ONLY / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

Добавлен `docs/architecture/KEY_OS_MARKETING_ATTRIBUTION_QUERY_ENGINE_DRAFT_2026-12-10.md`. Спецификация определяет declarative request contract, typed logical plan, allowlisted SQL compilation, fact grain/double-counting controls, versioned dimension and attribution resolution, metric compatibility, report manifest, authorization-aware cache key, failure/observability contract and synthetic acceptance matrix.

При проверке текущих Event Core repositories зафиксировано важное ограничение: существующий Marketing Analytics SQL применяет trimming и empty-to-null при извлечении lead source/channel и UTM полей. Поэтому текущая выдача не является byte-for-byte raw observation. Будущий resolver не должен заявлять сохранение точного raw значения без отдельного extraction contract и тестов. Существующие period cost metrics остаются прокси, не attributed CAC.

Никакой planner/compiler/cache/route/schema/migration/test/runtime behavior не добавлено. Event Core остаётся единственным query owner; Local Admin — presentation client. Требуются решения владельца по namespace, campaign identity, allocation, cohort maturity, revenue, FX и historical policy.


## Workflow Automation Engine — architecture and gap analysis

**Статус:** `SPECIFICATION_ONLY / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

Добавлен `docs/architecture/KEY_OS_WORKFLOW_AUTOMATION_ENGINE_DRAFT_2026-12-10.md`. Подтверждено текущее разделение: CRM Workflow Engine (ограниченные event-triggered notifications), SLA policy preview (read-only), generic Background Job Queue (leases/retry/recovery) и Job Scheduler (schedule-to-job materialization). Предложено объединять их через Event Core, а не создавать параллельные queue, scheduler, audit или notification subsystems.

Зафиксированы gaps: workflow processing вызывается явным API scan, а не автоматическим event dispatcher; action catalog ограничен уведомлениями; conditions плоские; deferred age condition не имеет durable waiting continuation; run statuses ограничены completed/skipped; immutable historical definition snapshots не подтверждены; generic worker не имеет зарегистрированного workflow handler; fine-grained workflow/action permissions требуют отдельного решения.

Спецификация определяет typed graph, immutable activation versions, trigger/condition/action registries, run/step lifecycle, delay/retry/dead-letter semantics, authorization, Local Admin builder boundary и synthetic acceptance matrix. Никаких runtime изменений, миграций, новых permissions/routes, visual builder или workflow handler не добавлено. Существующие реализации не менялись.

## Workflow Automation Engine — pure definition contract foundation

**Статус:** `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.

В Event Core добавлен pure `crm-workflow-definition-contract.mjs`: реестры ограничены текущими реально поддерживаемыми trigger/action/condition IDs, а legacy flat definition нормализуется в typed schema v1 с явным `definitionVersion`. Произвольные поля, неизвестные триггеры/действия/условия и некорректные значения отклоняются. Контракт не меняет legacy persistence/API и не включает произвольный код или SQL.

В текущем increment усилена иммутабельность реестров: вложенные массивы (в частности `entityTypes`) также глубоко заморожены; добавлена проверка уникальности ID при построении каждого реестра. Добавлены тесты вложенной иммутабельности и уникальности идентификаторов.

Это пока pure foundation, не подключённый к workflow repository/runtime. Нет immutable snapshot persistence, graph execution, новых actions/triggers, API routes, migrations, permissions или worker registrations. Тесты добавлены, но не запускались; GitHub Actions run для этого push не обнаружен. Следующий безопасный шаг — адаптер между legacy repository contract и typed v1 contract, после проверки совместимости и отдельного тестирования; не менять persisted/API shape без явного migration plan.

## Workflow Automation Engine — shared definition registry integration

- Event Core workflow repository now derives trigger and action allowlists from the pure crm-workflow-definition-contract.mjs registries instead of maintaining duplicate identifier sets.
- The repository delegates flat condition normalization to the shared contract normalizer. Legacy repository-facing validation errors are translated at the adapter boundary; requestId remains separately validated and is not part of the business definition.
- Repository validation also invokes normalizeWorkflowDefinition after legacy command-shape checks, so the typed v1 contract is now an enforced validation boundary while legacy SQL persistence and API payload shape remain unchanged.
- Added focused tests for the shared condition normalizer and supported legacy flat condition shape.
- Scope is limited to validation reuse: no schema/migration, route, permission, workflow graph, queue handler, automatic event consumer, or runtime side-effect changes.
- Tests have been added but not executed; CI status and runtime acceptance remain unverified. INTERNAL_ONLY.

## Workflow repository compatibility tests

- Added a focused `node:test` suite for the existing Event Core workflow repository, using a deterministic mock transaction-capable PostgreSQL pool.
- Coverage exercises legacy persistence payload shape and trimming, `requestId` propagation as the idempotency key, identical-request replay, conflicting idempotency-key reuse (`409`), update version increment plus audit write, and rejection of unsupported actions before opening a transaction.
- The suite is a contract/regression test, not a substitute for PostgreSQL integration tests. It has not been executed in this environment; CI runner availability remains unresolved. `INTERNAL_ONLY`.

## Workflow Automation Engine — transaction and idempotency hardening

- Fixed the idempotent-create edge case where a conflict followed by a missing lookup row previously caused an uncontrolled TypeError. The repository now returns an explicit `workflow_idempotency_record_missing` conflict (`409`) and rolls back.
- Added repository regression cases for missing idempotency lookup results, audit-write failure rollback on create/update, PostgreSQL write-error propagation with rollback, and update of a nonexistent workflow.
- These are deterministic transaction-mock tests. They do not replace PostgreSQL concurrency/integration acceptance, and they have not been executed in this environment.
- Existing API/persistence contract remains unchanged except for the newly explicit conflict response in the previously crashing missing-record edge case. No migration, route, permission, worker, scheduler, or production behavior was introduced. `INTERNAL_ONLY`.

## Workflow Automation Engine — HTTP error and idempotency contract

- Added `docs/architecture/KEY_OS_WORKFLOW_API_ERROR_CONTRACT_DRAFT_2026-12-10.md`, documenting the source-backed Event Core workflow endpoint success/error envelope, auth/request-integrity boundary, transaction guarantees and remaining acceptance requirements.
- Workflow create now returns HTTP `201` for a new definition and `200` for an identical idempotent replay; response body remains `{ item }`. Conflicting reuse continues to return `409`; repository validation errors retain their explicit `400` codes; unexpected failures remain masked as `503 crm_temporarily_unavailable`.
- Added HTTP contract tests for create/replay status, validation/conflict/authorization/dependency mapping, missing/rejected request-integrity verification, update-not-found and unsupported methods.
- The HTTP suite also covers request-integrity verifier outage (`503` masked as `crm_temporarily_unavailable`) without calling the workflow repository.
- Fixed an escaped-whitespace regular expression in the update transaction mock so its SQL normalization matches the create mock.
- No new route, permission, persistence schema, migration, workflow action, scheduler or production behavior. Tests are added but have not been executed; GitHub Actions runner startup remains unverified. `INTERNAL_ONLY`.


## Workflow Graph Validator — linear graph foundation (2026-12-10)
- Added pure `crm-workflow-graph-validator.mjs`, reusing the existing trigger/action registries and shared condition normalizer. It accepts schema v1 graphs with one trigger, a linear chain of zero or more condition nodes, and one terminal action.
- Validation covers graph/node/edge shapes, allowlisted capabilities, configuration fields, identifier uniqueness, edge endpoints, topology, self-loops/cycles, reachability, and bounded graph size (100 nodes / 99 edges).
- Returns a deterministic structured report with stable error codes and paths. It does not execute workflows, persist definitions, authorize requests, or modify the legacy workflow runtime.
- Added eight node:test scenarios. Tests are added but have not been executed; no CI or PostgreSQL acceptance is claimed.
- Branch remains `feature/key-os-twenty-workspace-foundation`; `main` is not modified. Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.
- Branching, parallel actions, boolean condition ports, delayed nodes, retries, and graph execution semantics are intentionally excluded until their behavior is specified and approved.


## Workflow Graph Normalizer — canonical representation (2026-12-10)
- Added pure `crm-workflow-graph-normalizer.mjs`; it first validates through Graph Validator, then emits a canonical schema-v1 graph with deterministic lexical node/edge ordering and normalized node configuration.
- Computes a SHA-256 fingerprint over stable JSON serialization. Equivalent graphs with different input array order produce the same fingerprint.
- Returns deeply frozen output and never mutates the caller's input.
- Added graph-version comparison by stable node/edge IDs, separating added, removed, and changed nodes/edges and reporting both fingerprints.
- Sorting uses locale-independent lexical comparison to avoid environment-dependent ordering.
- Added seven node:test scenarios. Tests are added but have not been executed. No database persistence, API route, or runtime integration was introduced.
- Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.
- Pure Trigger Dispatch planner added in `crm-workflow-trigger-dispatch-contract.mjs`: it accepts only a server-resolved single immutable version, fails closed for no-active/ambiguous/denied outcomes, checks workflow/version references and trigger-node match, then builds an execution + existing-queue command pinned to the version/plan fingerprint. Eight focused tests were added; not executed yet.
- Important dependency gate: no immutable workflow-version PostgreSQL repository, activation-decision persistence/resolver, or historical compiler compatibility store exists yet. Therefore the planner is not wired to the queue and must not be described as a live dispatcher. The next implementation dependency is version persistence + owner-approved activation policy, not a worker handler. Branching/parallel graph semantics remain excluded.


## Workflow Graph Compiler — descriptive execution-plan foundation (2026-12-10)
- Added pure `crm-workflow-graph-compiler.mjs`; compilation starts by invoking the shared graph normalizer/validator and rejects invalid graphs with the original structured validation report.
- Emits a typed, ordered plan for the supported linear graph: entry step, trigger/condition/action operations, immutable node configuration, next-step references, plan schema version, compiler version, source graph fingerprint, registry fingerprint, and plan fingerprint.
- Registry fingerprint is derived from enabled trigger/action registry capabilities. It is a compatibility marker, not a persisted registry release/version contract.
- Plan is descriptive only: no execution method, job creation, persistence, route, authorization, retries, or side effects.
- Added six node:test scenarios. Tests are added but have not been executed. No runtime or database integration introduced.
- Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`. Before runtime integration, define immutable registry release/version semantics, execution identity/idempotency, action authorization, failure/retry/compensation, and audit lifecycle.


### Workflow Execution Contract — architecture draft (2026-12-10)
- Added `docs/architecture/KEY_OS_WORKFLOW_EXECUTION_CONTRACT_DRAFT_2026-12-10.md`.
- Audited current workflow engine, legacy run schema, graph compiler, background job repository/worker and scheduler before defining the target contract.
- Documents execution identity, immutable version/plan pinning, execution and step state machines, separation from queue job statuses, deterministic idempotency keys, at-least-once delivery, retries, waiting/continuations, transactional boundaries, audit, worker service identity, authorization, legacy coexistence and acceptance gates.
- Reuses the existing Event Core Background Job Queue and Job Scheduler as the only infrastructure; no second queue or scheduler.
- Explicitly records current gaps: legacy runs only support completed/skipped, no step ledger, no immutable graph snapshot/activation contract, no workflow worker handler found, and current event processing is explicitly invoked.
- Specification only: no schema/migration/API/handler/permission/UI/runtime changes. Owner decisions remain required.
- Status: `SPECIFICATION_ONLY / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.


### Workflow Execution Contract Core — pure identity/state foundation (2026-12-10)
- Added `crm-workflow-execution-contract.mjs` as a pure module; it has no database, queue, scheduler, HTTP, worker or external side effects.
- `normalizeWorkflowExecution()` validates the execution identity envelope, requires explicit workflow/version/trigger occurrence IDs and a positive workflow version, validates the compiled plan schema/fingerprints/step chain, verifies the plan fingerprint against its contents, then deep-freezes a pinned plan snapshot.
- `buildWorkflowExecutionKey()` derives a deterministic logical key from workflow ID + immutable workflow version ID + trigger occurrence ID. Queue job IDs, worker attempts and timestamps are intentionally excluded.
- `buildWorkflowStepIdempotencyKey()` derives a stable step-effect key from execution key + step ID + operation version.
- Execution and step transition validators define allowed transitions, idempotent same-state replay, terminal-state immutability, optional optimistic revision checks and lease requirement for transitions out of running.
- Added 16 node:test scenarios for normalization, plan integrity, trigger/version pin checks, deterministic identities, idempotency, invalid input, state transitions, stale revisions, lease checks and terminal states.
- Tests are added but have not been executed. No persistence, migrations, runtime integration or production behavior is claimed.
- Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`. Open contracts: occurrence identity/generation policy, transition policy approval, lease token/fencing semantics, and action-specific idempotency inputs.


### Workflow Execution Repository Contract — pure repository boundary (2026-12-10)
- Added `crm-workflow-execution-repository-contract.mjs`: deterministic execution-create command, minimal queue payload, existing queue job type contract, queue idempotency key tied to execution key, bounded queue settings, lease snapshot normalization, queue-attempt fencing validation, and pinned-plan step-key validation.
- Confirmed the existing Background Job Repository accepts a transaction-scoped `queryable` for enqueue, uses unique `(job_type,idempotency_key)`, and increments `attempts` on each claim. The contract requires execution insert + enqueue through the same PostgreSQL transaction client.
- Queue attempt number is proposed as the fencing generation only when re-read from the canonical queue row inside each mutation transaction; stale worker snapshots are not sufficient.
- Added declarative repository method boundary and design draft `KEY_OS_WORKFLOW_EXECUTION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md`, covering immutable version reads, create+enqueue atomicity, step claim/transition, audit, unique keys, locking, failure handling and PostgreSQL acceptance tests.
- Repaired malformed escaped newline characters in `crm-workflow-execution-contract.mjs` and tightened compiled-plan step field/topology validation; added two regression tests.
- Added 10 repository-contract node:test scenarios. Tests are added but have not been executed. No SQL, migrations, repository I/O, queue handler, routes or runtime integration added.
- Status: `PURE_CONTRACT_IMPLEMENTED / REPOSITORY_DESIGN_DRAFT / NO_PERSISTENCE / INTERNAL_ONLY`. Open decisions include immutable version activation, trigger occurrence/replay semantics, worker capabilities, queue fencing sufficiency, audit/retention and legacy coexistence.


### Workflow Execution Persistence Design — logical storage model (2026-12-10)
- Added `KEY_OS_WORKFLOW_EXECUTION_PERSISTENCE_DESIGN_DRAFT_2026-12-10.md` after inspecting legacy workflow migrations 032/033, audit migrations 005/006, queue migration 020, scheduler migration 021, and current workflow/queue repositories.
- Separates immutable workflow version snapshots, logical executions, per-step executions and append-only execution event history. Documents proposed identity/uniqueness, FK/delete policy, indexes, query paths, transaction boundaries, lock order, concurrency and PostgreSQL acceptance tests.
- Preserves legacy `key_crm_workflows`, `key_crm_workflow_runs` and notifications during staged coexistence; no fabricated historical graph/step snapshots.
- Identifies concrete gaps before DDL: UUID vs opaque-string ID contract, BIGINT source-event representation, replay generation, activation state machine, worker/service audit identity, queue-owned transaction-aware lease fencing, retention and backfill policy.
- Important correction: queue `attempts` is only a fencing generation when re-read from the locked canonical queue row; lease expiry must be checked at mutation time using database wall-clock semantics. Queue repository should expose the fence primitive rather than duplicating its SQL.
- No migration, SQL DDL, backfill, runtime, route, worker handler or production behavior added. This remains a logical design draft for owner review.
- Status: `LOGICAL_PERSISTENCE_DESIGN_COMPLETE / OWNER_DECISIONS_REQUIRED / NO_DDL / INTERNAL_ONLY`.

## Workflow Version Repository — immutable snapshot contract (2026-12-10)

- Added `KEY_OS_WORKFLOW_VERSION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md`.
- Separates mutable workflow editing state, immutable version snapshots, activation references and executions pinned to a specific immutable version ID.
- Defines snapshot creation from the shared Graph Normalizer + Compiler, graph/plan fingerprint linkage, compiler and registry compatibility metadata, idempotency, optimistic revision checks, transactional audit and race-safe version numbering.
- Defines immutability invariants: graph and compiled plan are never rewritten in place; fixes create a new version; historical executions remain pinned to their original version.
- Keeps activation policy deliberately unresolved: no lifecycle statuses, single/multiple active version rule, publication permissions, approval, scheduling or rollback semantics were selected.
- Records legacy coexistence requirements; legacy integer workflow version is not treated as an immutable graph version, and no synthetic graph/plan backfill is permitted.
- No SQL, migration, repository I/O, route, UI, activation implementation, worker or runtime behavior added. Owner decisions and PostgreSQL acceptance remain required.
- Status: `CONTRACT_DRAFT / OWNER_DECISIONS_REQUIRED / NO_PERSISTENCE / INTERNAL_ONLY`.

## Workflow Version Repository — pure immutable artifact foundation (2026-12-10)

- Added pure `crm-workflow-version-contract.mjs`, built on the existing Graph Normalizer and Compiler.
- `buildWorkflowVersionArtifact()` creates a canonical graph + compiled-plan artifact with linked graph/plan fingerprints and compiler/registry compatibility metadata. Version number allocation remains repository-owned and transactional.
- `normalizeWorkflowVersionArtifact()` rebuilds from graph and rejects tampered fingerprints, changed compiled plans, mismatched compiler/registry metadata and unsupported fields.
- `buildWorkflowVersionCreateCommand()` requires an expected editing revision and idempotency key and returns a declarative transaction sequence. Idempotency replay is resolved before rejecting a stale revision; new requests then compare the revision. It does not allocate version numbers or perform I/O.
- Unknown lifecycle/storage fields are rejected so callers cannot smuggle an unapproved activation status into the pure contract.
- Added 13 node:test scenarios for deterministic fingerprints, canonical ordering, deep immutability, input non-mutation, snapshot integrity, invalid graphs, optimistic revision/idempotency validation and rejection of lifecycle fields.
- Tests are added but have not been executed. No PostgreSQL persistence, migrations, activation policy, routes, UI, worker or runtime behavior added.
- Status: `PURE_CONTRACT_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / NO_PERSISTENCE / INTERNAL_ONLY`.

## Workflow Activation Contract — version selection and race boundaries (2026-12-10)

- Added `KEY_OS_WORKFLOW_ACTIVATION_CONTRACT_DRAFT_2026-12-10.md`.
- Separates immutable version snapshots, append-only activation decisions, deterministic version resolution and execution creation pinned to one immutable version.
- Activation is not a mutable `active` field on a version. Current activation is a projection of decision history; its scope/cardinality remain owner decisions.
- Defines server-side command boundary, trusted actor provenance, idempotency/revision semantics, transaction locking, audit atomicity and safe typed non-selection outcomes.
- Defines the critical race boundary: activation and trigger resolution must serialize through the same scope/revision; execution pins the selected version in the same transaction as execution + queue enqueue. Workers and retries never re-resolve the current active version.
- Separates activation from deactivation/cancellation of queued or in-flight executions; no implicit cancellation is permitted.
- Reuses existing Event Core, queue and scheduler foundations; no second queue/scheduler and no assumption that a workflow worker is already registered.
- Explicitly leaves activation scope/cardinality, publish/approval, permissions, effective-time scheduling, rollback, emergency stop, replay semantics, cache staleness and legacy enabled cutover to owner decisions.
- No SQL, migrations, activation repository, route, UI, worker, queue registration or runtime behavior added. Tests are specified but not implemented at this document-only stage.
- Status: `CONTRACT_DRAFT / OWNER_POLICY_REQUIRED / NO_RUNTIME / INTERNAL_ONLY`.

### Additional compatibility gate — historical workflow compiler and registry

- Code inspection found that current `normalizeWorkflowVersionArtifact()` rebuilds graph and plan using the currently loaded validator/compiler and registries.
- The current version artifact stores `registryFingerprint` but not the complete historical registry manifest or an immutable compiler build reference.
- Consequently, current re-compilation is not sufficient proof that an old immutable version remains verifiable after registry/compiler changes. A formerly valid trigger/action/condition may no longer be accepted by the current registry.
- Added explicit gates to the Version Repository and Activation contracts: persist/reference immutable registry/compiler artifacts, verify stored graph/plan fingerprints independently, support versioned historical readers/adapters, and fail closed when historical compatibility artifacts are unavailable. Never silently recompile a pinned version with the latest compiler.
- This is a compatibility blocker before activation/runtime, not a reason to mutate historical snapshots.

## Workflow Trigger Dispatch Engine — occurrence contract foundation (2026-12-10)

- Added `KEY_OS_WORKFLOW_TRIGGER_DISPATCH_ENGINE_DRAFT_2026-12-10.md` after inspecting the current trigger registry, audit schema, manual lead producer, legacy workflow processor, runtime composition and background queue.
- Confirmed five registered audit-event triggers: manual lead creation, lead assignment, lead reassignment, interaction recorded and task created. Registry membership alone does not prove producer coverage; every producer needs transaction-level verification.
- Documented that legacy workflow processing is an explicit manual API scan of audit events, not an automatic event consumer; it writes legacy notifications directly and its `minEventAgeMinutes` deferral has no durable continuation.
- Identified a critical polling hazard: a BIGSERIAL high-watermark can miss a lower ID whose transaction commits after a higher ID. Preferred design is a transactional outbox record written with the domain mutation and delivered through the existing queue; do not mutate the append-only audit ledger for dispatch state.
- Added pure `crm-workflow-trigger-dispatch-contract.mjs`: strict audit occurrence envelope, registered trigger/entity validation, decimal-string BIGINT identity (bounded to PostgreSQL signed BIGINT), canonical timestamp, JSON snapshot clone/freeze, deterministic source occurrence key and registry-level matching only.
- Added 16 node:test scenarios covering all core validation and identity behavior, BIGINT overflow/precision, timestamps, entity mismatch, snapshot JSON safety, deep clone/freeze and deterministic key.
- Trigger contract does not resolve activation, query workflows, enqueue jobs or create executions. No outbox, migration, worker, runtime or legacy behavior changed. Tests are added but not executed.
- Status: `PURE_OCCURRENCE_CONTRACT_IMPLEMENTED / DISPATCH_ARCHITECTURE_DRAFT / TESTS_ADDED / NO_RUNTIME / INTERNAL_ONLY`.


### Workflow Trigger Outbox — pure contract foundation (2026-12-10)
- Добавлен `crm-workflow-trigger-outbox-contract.mjs`: canonical occurrence normalization, stable SHA-256 event fingerprint, deterministic queue job type/idempotency key, fingerprint verification, 32 KiB payload guard and declarative same-transaction handoff steps.
- Добавлены 12 contract test cases; tests not run.
- Исправлен предыдущий Trigger Dispatch Contract: ISO timestamp regex и literal escaped-newline corruption в test source.
- Подтверждено: `key_audit_events` append-only; existing queue repository `enqueue()` accepts transaction-scoped queryable and validates idempotent payload equality. Outbox queue job + delivery marker must commit in same transaction.
- At this point in the roadmap, no producer instrumentation, SQL migration or DB repository had been added yet. This status is superseded by the subsequent Outbox persistence and producer-wiring section below; dispatcher worker, activation resolution and execution remain gated.
- Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


### Workflow Trigger Producer Coverage Matrix (2026-12-10)
- Source audit подтвердил все пять registered trigger producers: manual lead creation, lead assignment/reassignment, interaction recording and follow-up task creation.
- Все соответствующие audit inserts выполняются в той же Event Core transaction, что canonical domain mutation. Idempotent replay/no-op paths не создают повторный audit occurrence.
- Interaction command создаёт два самостоятельных occurrence (`interaction.recorded` и `task.created`) в одной transaction; lead assignment command выбирает initial/reassignment event, возможны дополнительные task.reassigned events вне текущего trigger registry.
- Ограничения: manual lead path не покрывает import/provider sources; самостоятельный task-create path не подтверждён; actor FK требует user identity; audit sequence IDs не дают безопасный commit-order cursor.
- Создан producer coverage matrix; no outbox instrumentation, SQL migration, repository, dispatcher, worker, activation resolver or execution wiring.
- Status: `SOURCE_AUDITED / COVERAGE_DOCUMENTED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


### Workflow Trigger Outbox — PostgreSQL persistence and producer wiring (2026-12-10)
- Добавлена additive migration `040_workflow_trigger_outbox.sql`: source audit FK/unique, immutable event envelope/fingerprint and explicit schema version, separate pending/enqueued delivery metadata, bounded pending index, DB enforcement for immutable payload, terminal enqueued state and DELETE/TRUNCATE guard pending owner-approved retention policy; no retention duration or cleanup schedule is chosen.
- Добавлен `crm-workflow-trigger-outbox-repository.mjs`: canonical audit-row re-read by ID, fingerprint/idempotency checks, checked-out transaction-client guard, explicit UTC timestamp normalization, schema-version and payload-size validation, bounded `FOR UPDATE SKIP LOCKED` handoff to existing queue repository using the same transaction client.
- Wired all five current registered triggers across three Event Core producer modules: manual lead; initial/reassignment; interaction + follow-up task. Unregistered `task.reassigned` intentionally not dispatched.
- Unit/mock tests updated for producer outbox writes; repository tests expanded; guarded PostgreSQL assertion added and wired into existing PostgreSQL acceptance suite. PostgreSQL acceptance verifies schema idempotency, append/replay, queue handoff rollback, immutable payload and terminal state. PostgreSQL assertions verify DELETE/TRUNCATE remain blocked pending owner policy; no retention duration or cleanup schedule is selected. Tests not run.
- Critical precision detail: producers pass only the audit ID from `INSERT ... RETURNING`; repository re-reads the immutable canonical audit row by ID inside the same transaction, formats `occurred_at` as UTC ISO text in SQL, and derives the fingerprint from persisted fields. Fingerprinting normalizes timestamps to millisecond ISO precision; relay uses the same UTC SQL projection before canonical normalization.
- Migration applied only by guarded disposable-DB test suite when run; not applied now. No production DB touched. No background dispatcher schedule, queue worker handler, activation resolution or workflow execution runtime.
- Follow-up static review found and corrected the closing PL/pgSQL dollar delimiter in `key_workflow_trigger_outbox_reject_delete()` (`END; $;`); the earlier correction had fixed the opening delimiter but left the closing delimiter malformed. Verified the migration now contains two balanced `$` function bodies (four delimiter tokens total).
- CI was retriggered by the Outbox commits. The source-tree, CRM integration and Local Admin workflow runs still fail before any job step starts; the connector exposes empty step lists and no downloadable logs, consistent with runner allocation failure. This is not a test failure or a pass. No PostgreSQL test has executed.
- Remaining gates: run Node unit tests and PostgreSQL 16 acceptance (producer assertions for all five registered trigger types are now wired); decide retention/cleanup, per-entity ordering and service worker identity; verify migration rollback/forward policy before deployment.
- Status: `SOURCE_IMPLEMENTED / TESTS_ADDED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.

- CI observation for the latest source-tree check suite: GitHub Actions created jobs but all inspected jobs report `runner_id=0` and fail within seconds before any step executes. This is runner allocation/infrastructure failure, not a test result. Unit tests and PostgreSQL acceptance remain unexecuted; no green CI evidence.


### Workflow Version Repository — immutable PostgreSQL persistence (2026-12-10)
- Added additive migration `041_crm_workflow_versions.sql`: immutable version snapshot table, graph/plan JSONB, graph/plan fingerprints, compiler and registry metadata, creator, idempotency/request fingerprints, unique workflow/version numbering and workflow-scoped idempotency. Added separate `key_crm_workflows.version_revision` to serialize the persisted version stream; it is not yet a mutable-editor revision, so future draft-edit writes must participate in this counter or a coordinated edit revision. Legacy mutable `version` column is untouched.
- Database triggers reject UPDATE, DELETE and TRUNCATE of version snapshots. Activation state is intentionally not stored on immutable version rows.
- Added `crm-workflow-version-repository.mjs`: transaction-client-only create path; active actor check; parent workflow row lock; idempotency replay before revision compare; safe BIGINT revision comparison; sequential version allocation; immutable snapshot insert; revision bump; canonical audit append in the same caller-owned transaction.
- Added bounded read methods by immutable version ID and version list. Reads rebuild and verify the graph/plan using the installed compiler/registry; they fail closed on incompatibility. Historical compiler/registry adapter storage remains a required future compatibility layer.
- Added PostgreSQL acceptance assertions and wired them into the guarded disposable PostgreSQL suite: migration idempotency, create/replay/conflict, stale revision, read/list integrity, append-only DB triggers, audit count, rollback atomicity and competing writers with the same expected revision.
- No production migration was applied. No activation policy/resolver, execution persistence, dispatcher worker or action runtime was enabled. Acceptance assertions are added but have not been executed.
- Status: `SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_ACTIVATION / NO_RUNTIME / INTERNAL_ONLY`.


### Workflow Activation Repository — version-pinned activation history (2026-12-10)
- Added migration `042_crm_workflow_activation.sql`: mutable current activation projection plus append-only per-workflow activation decision history. Composite foreign keys bind selected versions to the same workflow. The legacy `key_crm_workflows.enabled` flag is untouched.
- Added strict pure activation command contract; only explicit activate/deactivate operations, immutable version reference, expected activation revision, idempotency key and trusted actor are accepted.
- Added transactional `crm-workflow-activation-repository.mjs`: workflow-row lock, exact idempotency replay, active actor check, immutable version artifact verification, activation projection lock, optimistic revision, append-only activation event, projection update and canonical audit append in one caller-owned transaction.
- Added bounded active-version lookup by trigger type. It returns one pinned immutable version per independently active workflow and revalidates each artifact against the currently installed compiler/registry.
- Added pure contract tests and PostgreSQL acceptance assertions for activation, switching, deactivation, replay/conflict, stale revisions, wrong/missing version, audit atomicity, append-only enforcement, rollback and concurrent writers. Wired the suite into guarded disposable PostgreSQL acceptance.
- Acceptance tests are added but have not been executed. No production migration, legacy enabled bridge, dispatcher or execution worker is enabled.
- Status: `SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_LEGACY_BRIDGE / NO_DISPATCH_RUNTIME / INTERNAL_ONLY`.


## Workflow Execution — durable create and queue handoff

**Статус:** SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / WORKER_NOT_ENABLED / INTERNAL_ONLY.

После trigger outbox, immutable workflow versions и activation projection добавлен первый persistence slice исполнения:
- Migration 043 создаёт durable execution identity с FK на workflow/version, source audit event и initial queue job.
- Event Core execution repository revalidates the canonical audit event and active immutable version under an activation-state lock, then persists execution and enqueues the existing queue job through the same transaction client.
- Execution ID and logical execution key are deterministic for workflow + immutable version + trigger occurrence. Replays resolve to the same execution and queue job; changed source/version/plan/job identity fails closed.
- The pinned compiled plan and source snapshot are stored on the execution row; queue payload remains a small pointer envelope.
- Execution identity/plan/provenance cannot be updated; execution rows cannot be deleted or truncated.
- Disposable-schema PostgreSQL assertions were added for migration idempotency, create/replay, queue cardinality, independent workflow identity for one occurrence, source mismatch and transaction rollback. The suite is wired into the common PostgreSQL acceptance runner.

No workflow worker/handler, step executor, retry scheduler, automatic dispatch loop, API route or UI is enabled. No migration has been applied to production. JavaScript syntax parsing and SQL delimiter checks passed; real Node/PostgreSQL acceptance remains pending because the current environment has no attached repository runtime/PostgreSQL instance. GitHub Actions runner provisioning has not produced job steps/logs, so CI does not yet certify this increment.

Lease-fenced execution and step persistence are now implemented in source on the integrated follow-on branch. Durable external action-effect outcomes, provider idempotency and unknown-outcome reconciliation remain separate follow-up work.

### Workflow execution — step persistence and lease fencing

**Статус:** SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY.

Migration 045 materializes immutable step identities from the pinned plan. Migration 046 enforces the execution completion guard in PostgreSQL. Repository methods claim the next sequential step and apply revision-guarded transitions only while the existing background-job lease is current. Final execution completion and queue job/attempt success are committed atomically. Stale workers are fenced by queue attempt generation, worker ID, job identity, live lease and execution revision.

Acceptance assertions cover ordered trigger/condition/action transitions, direct-SQL completion rejection, queue attempt completion, stale lease takeover, replay, concurrent dispatch and rollback. Static JS syntax and SQL delimiter checks passed. Real PostgreSQL acceptance and full Node tests remain pending; no worker, external action handler, retry runtime, production migration or deployment is enabled.

Next: define a separate durable action-effect request/outcome ledger with provider idempotency and an explicit unknown-outcome reconciliation policy. Do not retry an uncertain provider call blindly.



### Workflow Action Effect Ledger — durable provider intent/outcome (2026-12-11)

**Статус:** SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_PROVIDER_CALLS / NO_WORKER / INTERNAL_ONLY.

- Added migration 047, `key_crm_workflow_action_effects`, with immutable provider request identity, deterministic effect key, request fingerprint, provider idempotency capability/key, revisioned status and reconciliation evidence.
- Added pure request/outcome contract and lease-fenced PostgreSQL repository. Provider idempotency capability is injected as trusted server configuration; callers cannot self-assert provider support. Every mutation checks the existing queue lease and running execution revision; it bumps execution revision and appends an audit event in the same caller-owned transaction.
- State machine: prepared -> dispatching -> succeeded / failed / unknown. Unknown can leave that state only through explicit evidence-backed reconciliation. If evidence confirms no provider execution, the record returns to prepared and the same provider idempotency key is reused; if the provider cannot guarantee idempotency, caller must not treat a retry as safe.
- Acceptance assertions now cover prepare replay, dispatch, unknown outcome, explicit not-executed reconciliation, retry with stable key, success, terminal redispatch rejection and immutable request identity. Assertions are wired but not run.
- The ledger is persistence only: no provider adapter/call, worker, automatic reconciler, retry scheduler, production migration or deployment exists. Exactly-once external effects are not claimed.
- Next: define provider capability registry and reconciliation adapters, then a disabled-by-default action executor only after provider-specific idempotency guarantees and PostgreSQL acceptance.


### Workflow Action Provider Capability Registry and Reconciliation Contracts (2026-12-11)

**Статус:** PURE_REGISTRY_IMPLEMENTED / PURE_RECONCILIATION_CONTRACT_IMPLEMENTED / TESTS_ADDED / NO_PROVIDER_ADAPTER_CALLS / NO_AUTOMATIC_RETRY / INTERNAL_ONLY.

- Added immutable, revisioned `crm-workflow-action-provider-registry.mjs`. Each provider declares enabled state, idempotency mode (`native` or `none`) and operation-level reconciliation mode (`lookup_by_idempotency_key`, `lookup_by_provider_reference`, `manual_only`), plus whether a not-found response is authoritative. Registry fingerprint is deterministic.
- Action Effect Repository now resolves provider/operation from this trusted registry; callers cannot self-assert idempotency. Unknown, disabled or unregistered provider operations fail closed.
- Added read-only reconciliation adapter contract. Adapter identity and mode must match the registry. Provider lookup observations are normalized; a non-authoritative not-found remains `unknown`, never `not_executed`.
- Retry permission is a separate explicit decision and requires an authoritative not-executed observation, matching provider/operation and an effect still in `unknown`. This contract does not execute retries.
- Added pure tests for registry immutability/fingerprint, invalid capability declarations, disabled/unknown providers, adapter mismatch, non-authoritative absence and safe-retry gating.
- Added migration 048 to pin the exact trusted provider registry revision and fingerprint on each prepared action effect. Existing legacy rows may retain NULL provenance; new repository-created effects always carry a complete registry pin. The registry remains code/configuration supplied, not yet a separately persisted registry catalogue. Execution snapshots still need to pin the registry fingerprint before runtime.
- No concrete provider adapter, network request, automatic reconciler, retry scheduler, worker, production migration or deployment added.
- Next: bind the provider registry fingerprint/revision into the immutable execution snapshot and define adapter-specific evidence provenance before any executor is enabled.


## Workflow execution provider registry snapshot pin (2026-12-11)

**Status:** EXECUTION_REGISTRY_SNAPSHOT_SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_PROVIDER_CALLS / INTERNAL_ONLY.

- The trusted provider registry now includes an explicit action-type binding map. Each compiled action type resolves to one provider key and operation key; ambiguous or caller-selected provider routing is rejected.
- Execution creation requires the trusted registry, resolves every action step against its actionType, and persists the complete registry snapshot, revision, fingerprint and per-step provider binding snapshot.
- Migration 049 adds immutable registry snapshot provenance to `key_crm_workflow_executions`; the database guard prevents later mutation. Existing legacy executions may retain NULL pins; new execution creation requires a complete pin. PostgreSQL acceptance applies migration 049 twice and asserts both persisted provenance and direct-SQL immutability.
- Action Effect Repository now reads provider capabilities and the action binding from the execution's pinned snapshot, not from the process's current registry configuration. It rejects a request whose provider/operation differs from the binding for that exact action step.
- PostgreSQL acceptance assertions now check execution snapshot identity and exact action-step binding. No tests were run.
- No provider adapter, network call, worker, executor, retry scheduler, or production migration is enabled.
- Next: attach verifiable reconciliation evidence provenance (adapter identity/version, lookup key, observation time, provider response digest and actor) to the durable resolution record before any executor is considered.


## Reconciliation Evidence Provenance (2026-12-11)

- `resolveUnknown` no longer accepts a caller-provided free-form evidence string. It requires a structured provenance envelope and a server-injected `reconciliationEvidenceVerifier`; without the trusted verifier, reconciliation is rejected closed.
- The verifier receives the effect identity, execution identity, pinned registry revision/fingerprint, pinned provider operation policy and requested resolution. Its approved result must bind the exact effect key, provider/operation and registry pin, and include adapter key/version/contract fingerprint, lookup-key fingerprint, evidence digest and observation timestamp.
- `not_executed` additionally requires `notFoundIsAuthoritative=true` in the execution-pinned operation. Inconclusive or unverifiable evidence cannot authorize a retry. The stable provider idempotency key is unchanged.
- Migration 050 persists verifier-approved provenance as immutable JSONB and checks its effect/provider/operation/registry binding. Legacy rows without provenance remain readable; new reconciliations require the verifier-backed path.
- PostgreSQL acceptance assertions now apply migration 050 twice and exercise the trusted-verifier boundary with a test-only verifier. Tests and Actions were not run.
- No production verifier/key management, concrete provider adapter, network lookup, automatic reconciler, retry scheduler, worker, production migration or deployment is enabled. Production wiring must supply a server-held cryptographic verifier; a caller-provided callback is not an acceptable trust boundary.
- Status: `PROVENANCE_PERSISTENCE_SOURCE_IMPLEMENTED / TRUSTED_VERIFIER_INJECTION_REQUIRED / ACCEPTANCE_PENDING / NO_PROVIDER_CALLS / INTERNAL_ONLY`.


## Cryptographically signed reconciliation evidence (2026-12-11)

- Replaced arbitrary verifier callback injection with a repository-owned HMAC-SHA256 verifier constructed only from server-supplied signing keys. Missing keys/verifier fail closed; request data cannot supply a verifier or key.
- The immutable provider registry operation can pin an exact reconciliation adapter identity: adapter key, version, SHA-256 contract fingerprint and signing-key ID. These values participate in the registry fingerprint and are copied into each execution snapshot.
- Signed evidence binds the exact effect key, provider/operation, execution registry revision/fingerprint, adapter identity/version/contract, lookup mode/type, lookup-key fingerprint, lookup result, normalized outcome, evidence digest and observation timestamp. Signature comparison uses constant-time equality.
- The verifier recomputes the lookup-key fingerprint from the effect's actual stable idempotency key (or stored provider reference), preventing a signed lookup for a different key from resolving this effect.
- not_executed requires both the pinned authoritative-absence policy and a signed not_found lookup result. Non-authoritative, inconclusive, mismatched or unsigned evidence is rejected. No blind retry; stable idempotency key remains unchanged.
- Migration 050 constrains persisted provenance to include HMAC algorithm, signing-key ID, adapter contract fingerprint, lookup-key fingerprint and evidence digest. Added dedicated verifier unit-test source and updated PostgreSQL acceptance fixture to use signed evidence.
- Production secret-manager integration, key rotation/revocation lifecycle, concrete provider adapters/lookups, worker, executor, automatic reconciler, retry scheduler and deployment remain out of scope. HMAC key material is a shared secret and must be provisioned outside source control; the acceptance key is test-only.
- Tests and Actions were not run. Status: HMAC_VERIFIER_SOURCE_IMPLEMENTED / EXECUTION_PINNED_ADAPTER_IDENTITY / ACCEPTANCE_PENDING / NO_PROVIDER_CALLS / INTERNAL_ONLY.


## Reconciliation signing-key lifecycle and anti-replay receipts (2026-12-11)

- Replaced raw signing-key values with trusted server configuration records: `material`, `status` (`active`, `verify_only`, `revoked`), optional `notBefore`, `notAfter`, and `revokedAt`. Invalid or contradictory validity windows fail configuration. Keys shorter than 256 bits are rejected.
- Only `active` keys may sign. `verify_only` keys remain usable to validate historical evidence during rotation; `revoked` keys, expired keys and keys outside their validity interval fail closed. Adapter pins bind each operation to one versioned `signingKeyId`; rotation requires a new registry revision/fingerprint and new executions pin the new adapter key while old executions retain their old pin.
- Signed evidence now includes a unique UUID `evidenceId`, `issuedAt`, and short `expiresAt`. Verification enforces bounded lifetime, maximum age and clock-skew policy. Signatures remain bound to the exact effect, lookup key and pinned registry.
- Added migration 051 and an append-only receipt ledger. A successful verification inserts a unique receipt by evidence ID and signature digest in the caller's transaction before the effect resolution. Duplicate evidence is rejected. A DB trigger requires the matching receipt before provenance can be written; receipts reject UPDATE/DELETE/TRUNCATE. No retention period or cleanup job is selected.
- Receipt rows provide key-usage audit metadata (key ID, effect, signature digest, issue/expiry/recorded timestamps). Key material itself is not persisted in PostgreSQL.
- Repaired migration 050 after static inspection found malformed/truncated SQL fragments; the file now contains one complete idempotent migration body and explicit provenance shape checks. Migration 051 adds the receipt ledger and DB-level receipt binding.
- Added unit-test source for active/verify-only/revoked key behavior, validity windows, expiry, future issue times, tampering and adapter binding; PostgreSQL acceptance applies migrations 050/051 twice and checks receipt creation and immutability. Tests and Actions were not run.
- Production secret-manager integration, key custody/rotation automation, provider adapters, external lookup, executor, worker, automatic reconciler and retry scheduler remain disabled/not implemented. Revocation can intentionally block pending reconciliation for executions pinned to that key; operational recovery policy remains a production gate.
- Status: `KEY_LIFECYCLE_SOURCE_IMPLEMENTED / SIGNED_EVIDENCE_TTL / DURABLE_ANTI_REPLAY_RECEIPTS / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


### Repeated reconciliation clarification

- `resolution_provenance` on the effect is a latest-proof pointer, not the full immutable history. It can change only while the effect is `unknown`, after a new receipt has been inserted atomically.
- Migration 051 preserves every proof as an append-only receipt and the database trigger requires each replacement pointer to match a receipt for the exact effect/key/signature digest.
- Acceptance assertions now include two separate unknown -> not_executed cycles, two durable receipts and a subsequent third dispatch using the same stable idempotency key. This source has not been executed.

- The latest-proof pointer cannot be cleared. It can be replaced only during a subsequent unknown-outcome reconciliation after a distinct append-only receipt is inserted; dispatch/outcome updates preserve the pointer.


## Asymmetric Key Management Boundary (2026-12-11)

- Replaced symmetric HMAC reconciliation proofs with Ed25519 signatures. The signer uses a private key; Event Core's verifier receives only public key material through the injected `reconciliationVerificationKeyResolver({keyId,purpose,at})` boundary. The verifier cannot sign or obtain private material.
- Resolver returns public key, lifecycle status (`active`, `verify_only`, `revoked`), immutable key version and optional validity/revocation bounds. Verification permits active/verify_only keys within validity; revoked/expired/not-yet-valid keys fail closed. Adapter registry continues pinning the immutable key ID; key version is recorded from the resolver result.
- Signing helper now requires an explicit private key and emits Ed25519 signatures. The test fixture generates an ephemeral Ed25519 pair; only its public key is injected into the repository verifier. No private key is stored in source or passed to the verifier.
- Action Effect Repository now requires a public-key resolver, writes algorithm and key version to append-only receipts, and includes key identity/version in audit metadata. Receipt trigger binds exact effect, key ID, algorithm, key version and signature digest.
- Migration 050 now constrains `signatureAlgorithm=ed25519`. Migration 051 stores algorithm and KMS key version in each immutable receipt. The key catalogue, private-key custody, rotation/revocation API and audit of administrative KMS operations remain external service responsibilities; this increment defines the boundary, not a vendor integration.
- Unit and PostgreSQL acceptance sources were updated for asymmetric signing/public-only verification, verify-only history and revoked-key rejection. Tests and Actions were not run.
- Status: `ED25519_SIGNING_SOURCE_IMPLEMENTED / PUBLIC_ONLY_VERIFIER_BOUNDARY / KMS_PROVIDER_ABSTRACTED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


### KMS key-version pinning correction

- The adapter descriptor now pins both `signingKeyId` and immutable `signingKeyVersion`; both are part of the provider registry fingerprint and execution snapshot. A mutable alias resolving to a different version is rejected.
- The remote signer callback receives key ID, key version and purpose. The verifier resolver receives the same tuple and must return the exact pinned version. The signature itself includes `signingKeyVersion`; migration 050 validates it and migration 051 stores and checks it against the receipt.
- The signer callback is intentionally asynchronous and private key material is not accepted by Event Core. The test-only fixture uses an ephemeral key pair to simulate the remote signer, while the repository receives only the public key.

## Signing Key Management Control Plane (2026-12-11)

**Статус:** LIFECYCLE_COMMAND_CONTRACT_SOURCE_IMPLEMENTED / EXECUTION_BOUND_EVIDENCE_SOURCE_IMPLEMENTED / KMS_ADAPTER_NOT_CONNECTED / ACCEPTANCE_PENDING / INTERNAL_ONLY.

- Added a pure administrative command contract for signing-key lifecycle changes. Allowed transitions are pending -> active/revoked, active -> verify_only/revoked and verify_only -> revoked; revoked is terminal.
- Every lifecycle command requires a unique change ID, reason and two distinct actor identifiers. Revocation additionally requires an incident ID. The expected prior status is included for KMS compare-and-set; stale transitions must be rejected by the adapter.
- KMS result validation requires exact key ID, immutable key version, requested target status, public-key fingerprint and change timestamp. Private/secret material is rejected at this boundary.
- Added a control-plane document describing rotation, retirement, revocation, compromise recovery and audit responsibilities. Revocation is an explicit trust break: historical evidence signed by a revoked key fails closed. Recovery uses a new key/version and a new Provider Registry revision; it never reactivates a compromised version.
- Tightened signed reconciliation evidence: the signed envelope must now carry the exact `executionId` and verifier compares it with the durable execution identity. Cross-execution evidence replay is rejected before resolution. Unit-test source includes this case.
- This remains a contract, not a connected KMS control plane. It does not authenticate identities, execute KMS mutations, persist admin audit events, rotate keys automatically or implement backup/restore. Those require a concrete KMS adapter, trusted identity provider and durable audit sink.
- No tests or Actions were run. No provider adapters, external calls, executor, worker, automatic reconciler, retry scheduler, production migration or deployment were enabled.

## Action Executor Contract (2026-12-11)

**Статус:** DISPATCH_AUTHORIZATION_CONTRACT_SOURCE_IMPLEMENTED / PROVIDER_EXECUTION_NOT_CONNECTED / ACCEPTANCE_PENDING / INTERNAL_ONLY.

- Added a pure dispatch authorization contract. It only creates a provider command after the Action Effect has been durably transitioned to `dispatching`; it does not call a provider.
- Provider operations may pin an `executionAdapter` identity (adapter key, version and contract fingerprint). These fields are included in the immutable Provider Registry fingerprint and execution snapshot.
- Dispatch authorization checks execution ID/key/status/revision, queue lease generation, running action step, effect status/attempt count, step-to-provider binding, registry revision/fingerprint, adapter identity, recomputed request fingerprint and stable idempotency key.
- Result normalization distinguishes `succeeded`, `failed` and `unknown`. Ambiguous transport outcomes remain unknown; they cannot claim provider reference/response. No automatic retry is introduced.
- The required ordering is prepare effect -> commit dispatching intent -> build authorization -> one adapter call -> persist outcome with refreshed lease/revision. A crash after provider acceptance and before outcome persistence remains unknown and requires signed reconciliation.
- Added unit-test source for stale lease, adapter drift, payload mutation, binding mismatch, idempotency drift and result semantics; extended provider registry test source for execution-adapter pinning. Tests not run.
- No concrete provider adapters, credentials, worker orchestration, network calls, retry scheduler, production migration, deployment or exactly-once guarantee.
## Topnlab Domain and Integration Research (2026-12-11)

**Статус:** PUBLIC_REPOSITORY_RESEARCH_CAPTURED / DOMAIN_MAPPING_PENDING / NO_PRODUCT_CODE_COPIED.

- Added `docs/research/TOPNLAB_DOMAIN_AND_INTEGRATION_RESEARCH_2026-12-11.md` with evidence-based notes from public GitHub integrations and Topnlab API documentation extracts.
- Research covers CRM entity families (realty, orders, configurable service requests), custom fields, stages/statuses, parent/child relations, users/departments, activity logs, notes, telephony, webhooks, feeds, reports and integration constraints.
- Explicitly distinguishes Topnlab's own MLS publication projection from cross-agency comparable inventory; a public integration repo documents that get-entities-from-mls is not a cross-agency listing search endpoint.
- Captures practical reliability lessons: webhook deduplication, asynchronous intake, bounded batch sizes/rate limits, malformed-response handling, import/archive safety, and the risk of treating transport ambiguity as definitive failure.
- Maps findings to KEY OS domains and identifies gaps for deliberate product discovery. This is a research artifact, not a claim that KEY OS already implements these business capabilities.
- No Topnlab proprietary source code was found or copied; no credentials or private data were accessed. External API contracts are third-party integration evidence and must be revalidated against current vendor documentation before implementation.
## Product Focus and Reference Governance (2026-12-11)

**Decision:** KEY OS is the only product being built. Twenty and Topnlab are references, not parallel implementation tracks.

- **Twenty = engineering reference:** inspect selectively for proven CRM platform patterns (entity model, relations, API, permissions, UI architecture, extensibility). Do not port modules wholesale or adopt its roadmap.
- **Topnlab = real-estate domain reference:** inspect selectively for agency workflows, property/order/service distinctions, MLS/publication, telephony, assignment, reports and integration edge cases. Its public integrations are not Topnlab's proprietary application source.
- **KEY OS = product authority:** product requirements, domain model, architecture decisions, implementation priorities and roadmap live here. Every borrowed idea must be translated into a KEY OS capability and justified by a concrete user/business workflow.
- No parallel Twenty implementation and no Topnlab clone. No feature is added solely because a reference product has it.
- Research is time-boxed and decision-oriented: each investigation must produce (a) an evidenced capability, (b) a gap/decision in KEY OS, or (c) an explicit no-action outcome. Otherwise stop researching that topic.
- Before adding domain tables/modules, inspect existing KEY OS schemas and APIs; reuse existing aggregates, Event Core, queue and durable execution infrastructure. Do not create duplicate queues/event buses.
- Product priority order: agency-critical workflow completeness and data integrity first; integration reliability second; UI/analytics breadth after end-to-end workflows are proven.
- Current Topnlab research is a reference artifact only. The next step is a bounded capability audit against existing KEY OS code, not immediate feature implementation.

## Two-Agent Delivery Model (2026-12-11)

KEY OS uses two specialized agents operating under one product authority. They are parallel workstreams, not independent product owners.

### Agent A — Twenty Integration Architect
- Owns engineering-pattern discovery and adaptation from Twenty into the existing KEY OS codebase.
- Reviews CRM core architecture, entity/relation patterns, API boundaries, permissions, UI composition and extensibility.
- May prepare implementation changes only within an explicitly assigned scope and after checking existing KEY OS abstractions.
- Must not wholesale-port Twenty or create competing infrastructure.

### Agent B — Topnlab Domain Architect
- Owns real-estate domain discovery: properties/listings, leads/inquiries, deals, agency roles, communications, publication/MLS, reporting and operational workflows.
- Produces domain maps, workflow scenarios, field/state requirements, edge cases and evidence-backed capability gaps.
- Does not independently create production schemas, APIs or runtime implementations. Implementation proposals are handed to Agent A / the central implementation owner after architectural approval.
- Must distinguish verified product behavior from assumptions and third-party integration observations.

### Central authority — KEY OS Chief Architect / Integrator
- Maintains the single product vision, canonical domain model, architecture decisions, implementation sequence and roadmap.
- Resolves conflicts between engineering patterns and domain requirements.
- Approves every cross-cutting change and assigns a single implementation owner.
- Rejects features that are not tied to an evidenced agency workflow or a measurable platform requirement.

### Concurrency and change-control rules
- Agents may research concurrently, but may not independently modify the same files, schema, API contract or shared architecture boundary.
- Every implementation task has one named owner, a bounded file/module scope, explicit dependencies and an acceptance contract.
- Domain agent outputs requirements and evidence; engineering agent translates approved requirements into KEY OS design and implementation.
- Separate branches/PRs for independently reviewable work. No concurrent commits to the same working branch or overlapping file scopes.
- Before implementation, inspect the current branch and reuse existing Event Core, queue, execution and repository contracts. No duplicate queues, event buses or parallel CRM cores.
- Update this roadmap when ownership, scope, dependencies or decisions change. Do not claim runtime completion based on a proposal or contract alone.
- Current operational constraint remains: do not run GitHub Actions or tests while billing limits are unresolved; clearly label unverified changes.

## First Two-Agent Audit Cycle — Findings and Next Gates (2026-12-11)

### Twenty Integration Architect — engineering findings
- KEY OS already has a hybrid metadata-driven CRM foundation: fixed relational business aggregates plus object/field metadata, custom-field values, logical relations, saved views, record-page layouts and widget configuration.
- Do not port Twenty wholesale or replace fixed domain aggregates with a generic object store.
- The workflow action dispatch contract's expected execution/step/effect/lease fields appear compatible with the inspected repository mapping functions, subject to refreshed lease and execution revisions after each mutation.
- The existing background worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; `crm.workflow.execute.v1` is not registered there. The action executor contract performs no I/O and does not invoke providers. Therefore workflow runtime execution/provider dispatch is not operational.
- Next bounded technical task: design and implement the existing workflow job handler against the existing queue and repositories, preserving lease fencing, revision refresh and unknown-outcome behavior. No second queue or worker framework.
- Evidence: `docs/research/KEY_OS_TWENTY_ENGINEERING_AUDIT_2026-12-11.md`.

### Topnlab Domain Architect — domain findings
- Existing KEY OS capabilities already include contacts/leads, assignment history, developers/projects/properties, buyer requirements/shortlists, canonical bookings, deal lifecycle, interactions/tasks/calendar, metadata relations and workflow foundations.
- The property catalogue is owned inventory, not proof of MLS syndication or partner inventory.
- Dedicated MLS/publication projection, external inventory feed sync, separate service-request aggregate, Topnlab-style call-record sync and department hierarchy were not surfaced in the reviewed tree/search; these remain unknown/likely gaps, not proven absences.
- Next bounded domain task: map end-to-end agency workflows and explicitly separate lead vs service request vs call; own inventory vs publication projection vs partner inventory; pipeline stage vs business status vs archive state. No schema/code until review.
- Evidence: `docs/research/KEY_OS_TOPNLAB_DOMAIN_CAPABILITY_AUDIT_2026-12-11.md` and `docs/research/TOPNLAB_DOMAIN_AND_INTEGRATION_RESEARCH_2026-12-11.md`.

### Central integration decision
1. Keep the two streams separate at research/design level and maintain one canonical KEY OS product model.
2. Prioritize completing the existing workflow execution runtime boundary before adding broad real-estate feature surface; the worker registration gap is a concrete engineering blocker.
3. In parallel, complete the bounded agency workflow map. Only then approve any new domain aggregate or integration.
4. Assign one implementation owner per overlapping module/schema/API. No parallel writes to the same files or shared branch.
5. No tests or GitHub Actions were run because the current billing restriction remains in force. Static inspection is not runtime verification.


## Workflow Runtime Integration Design — Gates and Findings (2026-12-12)

- Added `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_INTEGRATION_DESIGN_2026-12-12.md` after inspecting the actual worker, queue repository, workflow execution repository, execution lease contract, action effect repository, executor contract, Ed25519 verifier and migration 051.
- Confirmed `crm.workflow.execute.v1` is enqueued transactionally but not registered in the current worker. The worker context omits the required `workerId`; the workflow lease contract requires it.
- Confirmed a revision refresh is required after every step/execution mutation. The queue row and execution revision are revalidated inside the caller-owned transaction.
- Found a completion ownership mismatch: `transitionExecution('completed')` updates the queue job and attempt atomically, but the generic worker also calls `repository.complete` after every handler return. The integration must select one authoritative completion path.
- Found a read-projection defect: `getExecution` maps provider registry snapshot fields but its SELECT does not fetch those columns. Fix before relying on execution-pinned provider config at runtime.
- No concrete action adapter or live KMS boundary is configured. Do not register a success-shaped placeholder or enable action dispatch. Non-action operation semantics also need an explicit versioned runtime contract.
- **Next implementation gate:** fix the execution read projection and worker-handler contract/completion ownership, then define supported non-action semantics. Provider dispatch remains blocked until a reviewed adapter and trusted configuration are available.
- No code runtime integration, tests, GitHub Actions, database migrations or deployment were performed in this design cycle.


### Workflow runtime contract corrections (2026-12-12)

- Worker handler context now includes the claimed `workerId` and `attemptNumber`, preserving the existing `attempt` field for compatibility. This supplies the identity required by the workflow lease contract.
- `getExecution` now selects the pinned provider registry revision, fingerprint and snapshot columns already expected by `mapExecution`.
- Generic worker completion now has an explicit handler-owned completion handshake: `{ queueJobCompleted: true }` skips the generic completion call only after a specialized handler has atomically completed the queue row and attempt in its own committed transaction. Existing handlers continue through generic completion.
- No `crm.workflow.execute.v1` handler is registered yet. Remaining gates: versioned non-action operation semantics, handler orchestration and a concrete reviewed provider adapter/trusted configuration before action dispatch.
- Static source edits only; no tests, Actions, migrations or deployment were run.


### Workflow condition contract (2026-12-12)

- Added pure `crm-workflow-condition-evaluator.mjs` for the currently registered predicates: exact string match on immutable audit `after_state` fields (`source`, `channel`, `status`) and minimum event age based on explicit timestamps.
- Evaluator is multi-outcome (`matched`, `not_matched`, `not_ready`, `unknown`). Missing/invalid evidence never silently matches; unknown must fail closed and block action dispatch.
- Extended execution read projection with source event ID, immutable audit after-state snapshot and source event timestamp. This avoids trusting mutable queue payload data for condition evaluation.
- Runtime handler remains unregistered. Its next contract must persist predicate result and step transition atomically under a refreshed lease/revision; no implicit wait/scheduler behavior is inferred for minimum-age predicates.
- No tests or Actions were run.


## Topnlab domain workstream — Agency Workflow Map (2026-12-12)

- Added `docs/research/KEY_OS_AGENCY_WORKFLOW_MAP_2026-12-12.md` covering four bounded process areas: inbound buyer inquiry through transaction; owned property catalogue through publication/export; conditional post-sale service requests; provider calls and communication history.
- Each process identifies actors, aggregates/projections, business transitions, audit evidence, automation triggers and reporting needs.
- Explicitly separates lead/contact/call/service request; owned inventory/publication projection/partner inventory/comparable feeds; pipeline stage/deal status/archive state/assignment/workflow execution/external sync state.
- Existing lead, assignment, catalogue, buyer requirement, shortlist, booking, deal lifecycle and activity foundations are reused. Publication/syndication, service requests and provider call sync remain unknown/partial pending scope and bounded evidence review.
- No schema or runtime changes are authorized by this map. Product decisions are recorded as open questions; workflow reliability remains the first engineering priority.


### Terminal workflow / queue completion semantics (2026-12-12)

- Corrected `transitionExecution`: every terminal execution status (`completed`, `skipped`, `failed`, `cancelled`) now atomically finalizes the corresponding background job and current attempt in the same caller-owned transaction.
- Queue attempt outcome is `succeeded` to mean the orchestration message was consumed; the workflow execution retains its distinct business/runtime terminal status. This avoids lease recovery/retry of an already terminal workflow and prevents generic worker double completion when the handler returns `{ queueJobCompleted: true }` after commit.
- Nonterminal outcomes must not use the handler-owned completion marker. Transaction rollback keeps normal worker failure/retry handling intact.
- Static source change only; no tests, Actions or database migration run.


### Minimum-event-age is a wait gate, not a false predicate (2026-12-12)

- The pure condition evaluator now returns `not_ready` when `minEventAgeMinutes` has not elapsed. It returns `matched` only after the threshold. Invalid/missing timestamps remain `unknown`.
- This distinction is essential: treating a not-yet-old-enough event as `not_matched` could incorrectly skip the action instead of waiting. No scheduler/wakeup mechanism is implemented; the future handler must persist a waiting state and arrange a durable wake-up using the existing queue before this condition can be operational.


## Workflow runtime — durable wake-up implementation gate (2026-12-12)

- Re-audited the actual worker, queue repository, execution repository, compiler and condition evaluator at the current PR head.
- Confirmed `not_ready` cannot be handled by returning from the worker or by throwing a generic retry: either path loses the scheduled wake-up semantics or splits execution and queue state across transactions.
- Recorded the required atomic successor-delivery contract in `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_INTEGRATION_DESIGN_2026-12-12.md`: durable wake generation, PostgreSQL-derived `run_at`, current lease/attempt finalization, successor enqueue, and waiting-step reactivation under a fresh lease.
- Also specified trigger-step validation, `not_matched` skip semantics, `unknown` fail-closed behavior and the action-adapter gate.
- **Decision:** do not register the workflow handler until the atomic wait/resume operation exists. This is safer than a partially functional handler that can strand executions or falsely report queue completion.
- No production code, migration, tests, Actions or deployment were changed/run in this increment.


### Wake receipt authorization dependency (2026-12-12)

- Further inspection found `lockCurrentLease` accepts only `initial_job_id`; a valid successor queue job would be rejected even if its payload and worker lease were correct.
- Successor delivery therefore requires a durable execution-bound wake receipt. The original initial job remains immutable; only an active receipt matching execution ID/key, generation, plan fingerprint and exact queue job ID may authorize a resumed lease.
- Receipt consumption, waiting-step reactivation, execution revision update and queue attempt ownership must be atomic. Payload-only authorization is explicitly rejected.
- Handler registration remains blocked until this repository fence and the wake transaction are implemented.


## Wake Receipt persistence foundation (2026-12-12)

Implemented the first persistence/contract slice:

- `sql/052_crm_workflow_execution_wake_receipts.sql` creates an append-only receipt ledger binding execution, monotonic wake generation, exact successor queue job, plan fingerprint and scheduled timestamp. It enforces unique generation/job identity and at most one active scheduled receipt per execution; only scheduled→consumed/cancelled is allowed.
- `src/crm-workflow-wake-receipt-contract.mjs` defines deterministic generation-scoped idempotency identity and a fail-closed matcher for receipt/job/execution binding.
- The original `initial_job_id` remains unchanged; receipts are a separate authorization path, not a mutable replacement of initial delivery identity.

**Not yet wired:** execution repository still requires `initial_job_id` in `lockCurrentLease`; scheduling, successor enqueue, receipt insertion, receipt consumption, waiting-step reactivation and lease acceptance are not implemented. Do not register the workflow handler until those operations are implemented atomically. Migration not applied; tests/Actions not run.


### Next runtime increment — successor lease fence integrated (2026-12-12)

Completed: the execution repository now authorizes a successor job only through an exact durable wake receipt, with receipt-row locking and the existing queue lease/revision fence preserved. Consumed receipts remain valid only for the exact same queue delivery across retry attempts; cancelled/mismatched receipts are rejected.

Remaining in order: implement atomic `scheduleWake` (waiting state + PostgreSQL-derived schedule + existing queue enqueue + receipt + predecessor attempt completion), then atomic `resumeWake` (consume receipt + waiting-step reactivation + execution queued/revision/audit), then static review of duplicate delivery and rollback paths. Do not register `crm.workflow.execute.v1` until these operations and all terminal/blocked paths have one completion owner. Migration 052 remains unapplied; tests/Actions remain disabled.


### Durable wake scheduling/resume implementation (2026-12-12)

Implemented in `crm-workflow-execution-repository.mjs`:
- `scheduleWake`: validates a running `minEventAgeMinutes` condition against canonical audit evidence and PostgreSQL time; creates generation-scoped successor job in the existing queue; inserts its wake receipt; moves step/execution to waiting; atomically finalizes the predecessor job and attempt.
- `resumeWake`: validates and consumes the exact successor receipt; reactivates only the waiting step tagged with that generation; moves execution to queued and returns a refreshed lease.
- Lease authorization now supports initial delivery or exact receipt-authorized successor delivery. Consumed receipts authorize only the same queue row across lease retries.

Remaining before workflow handler registration: handler orchestration and transaction wrapper that commits before returning `{ queueJobCompleted: true }`; trigger identity validation; matched/not-matched/unknown condition handling; safe terminal/failure paths; and static source review of rollback/replay cases. Migration 052 remains unapplied. No tests or Actions were run.


---

## Product-first correction — buyer inquiry evidence audit (2026-12-12)

**Decision superseding the earlier runtime-first priority:** pause expansion of the universal Workflow Runtime. The buyer inquiry audit found that KEY OS already has source/schema/API/UI foundations for manual and external lead intake, contact identity handling, assignment history and task handoff, interactions with next task, buyer requirements, property suggestions, shortlist, calendar events, booking, deal lifecycle, notifications and manager operations signals.

- Evidence matrix: `docs/research/KEY_OS_BUYER_INQUIRY_WORKFLOW_EVIDENCE_AUDIT_2026-12-12.md`.
- The audit inspected the candidate Event Core repositories and migrations, HTTP route wiring, first-slice runtime composition and Local Admin UI call sites. It is static source evidence only; not production/runtime acceptance.
- Product status: the core buyer path is **substantially present in source**, while qualification/disqualification semantics, property-specific viewing outcomes, offer/negotiation, SLA policy and full end-to-end UX remain partial or unknown.
- Do not add a new inquiry/opportunity, showing, offer, requirement-history or service-request aggregate until the current lead/contact/requirement/shortlist/interaction/task/calendar/deal model is proven insufficient for a concrete agency scenario.
- Do not register or extend workflow runtime merely to make the architecture feel complete. Existing tasks, calendar reminders, notification projections and background queue are the default tools for near-term operational follow-up.
- Next implementation gate is a bounded product audit of existing commands/UI for: (1) qualification and loss/nurture reasons; (2) interaction outcomes and next-task ergonomics; (3) calendar event + property + interaction as a viewing record; (4) assignment/SLA/overdue manager controls; (5) booking and inventory invariants.
- After this audit, implement only the smallest UX/API correction that blocks the daily buyer journey. Every new table/service/automation must pass the business-value gate: concrete user problem, scenario that cannot be handled by existing records, existing-model alternative, ongoing complexity cost, and evidence the complexity is warranted.

**Verification boundary:** no tests, GitHub Actions, migrations, runtime or deployment were run. No production behavior is claimed. PR #151 remains Draft; `main` unchanged.

## Successor wake retry idempotency correction (2026-12-12)

Static failure-path review found a lease-recovery gap in the new wake resume path: if `resumeWake` committed receipt consumption and step reactivation, but the worker lost its lease before claiming the reactivated step, a retry of the same queue row would see a consumed receipt and be rejected. The execution would remain queued while the queue delivery could exhaust its attempts.

The repository now treats only the exact consumed receipt bound by `lockCurrentLease` to the same successor queue row as an idempotent resume when the execution is already queued and exactly one condition step remains pending with that receipt's wake generation. It returns the current execution revision and a refreshed lease without consuming the receipt again or changing state. Any mismatched state still fails closed.

This closes the post-commit/pre-claim retry gap at the repository contract level. The worker handler is still not registered; trigger/condition orchestration, terminal paths and commit-before-completion-marker integration remain outstanding. Migration 052 is not applied. Tests and Actions were not run.

## Queue-attempt recovery of an already-running step — required before handler registration

A further failure-path review found a separate recovery gap from wake-receipt consumption. `claimNextStep` currently selects only `pending` steps. If a worker commits a step claim (step becomes `running`) and then loses its queue lease before persisting the step result, a later attempt of the same queue delivery can acquire a fresh queue lease but cannot reclaim or resume that running step. The execution remains nonterminal and the claim query reports no eligible pending step.

The handler must not paper over this with a blind status reset. Before registration, the repository needs an explicit lease-fenced running-step recovery contract:

- A new queue attempt may resume only a running step belonging to the same execution and current queue delivery, after the current queue row has been claimed under a new attempt generation and the old lease is no longer valid.
- The repository must lock the execution and step, verify the expected execution revision, and return the existing step identity/config/result/effect key without silently incrementing or resetting its state.
- Trigger and condition steps can be re-evaluated from immutable execution evidence; their persistence still uses a fresh revision and current lease.
- Action steps are different: if a durable effect is `dispatching` or `unknown`, the handler must not invoke the adapter again. It must resume through effect-state inspection and signed reconciliation gates. Only a durable `prepared` effect may enter the reviewed dispatch path.
- A queue retry after a step claim must not create a second logical step or bypass action-effect fencing.

Until this is implemented, even the new idempotent `resumeWake` recovery only covers the interval between wake-resume commit and step claim. It does not cover crashes after a step has entered `running`. Handler registration remains blocked. Tests/Actions remain disabled by instruction.

## Running-step claim fencing — implementation increment (2026-12-12)

Implemented migration `053_crm_workflow_step_claim_fencing.sql` and repository claim ownership:

- Every newly claimed step stores the exact `claimed_job_id`, queue `claimed_attempt_number` and `claimed_worker_id`.
- A running trigger/condition step may be reclaimed only by a strictly newer attempt of the same queue job, after the current queue lease is validated and execution/step rows are locked.
- Recovery preserves the step's `running` status, immutable identity, result, error and effect key. It advances step and execution revisions, updates the claim tuple and appends an audit event. It does not reset or duplicate the step.
- Same-attempt duplicate claims are rejected. Legacy running rows without claim provenance fail closed rather than being guessed/reassigned.
- Action-step recovery remains deliberately blocked with `workflow_action_step_recovery_requires_reconciliation`: the action-effect repository still has an initial-job-only lease check and must be aligned with successor wake receipts before any action recovery/redispatch can be safe.

**Important remaining gates:** migration 053 is source-only and unapplied; tests/Actions were not run. The workflow handler remains unregistered. Trigger/condition re-evaluation and atomic step-result persistence still need orchestration. Action recovery requires the effect repository to accept the same receipt-authorized successor lease and to branch strictly by durable effect status (dispatching/unknown must never redispatch).


### Deep buyer-workflow review — five operational gates (2026-12-12)

The follow-up source audit now distinguishes the five practical gates:

1. **Lead qualification/lifecycle — confirmed command/UI gap, existing schema fields.** Intake supports `new / in_progress / qualified / closed`. The original `key_leads` table already has `qualification_status` and `disqualification_reason`; lead list SQL projects `qualification_status`, but the reviewed Event Core command does not write either field and no lead-status/qualification transition route is exposed. A legacy `/api/leads/:id` status patch is a separate surface. Reuse existing columns; do not add a qualification aggregate or duplicate fields.
2. **Interaction/follow-up — confirmed rigid contract.** The current command, HTTP validator, Local Admin form and migration 003 require exactly one next task per interaction. This is safe for follow-up discipline but prevents recording a completed interaction with no legitimate next action. Decide the business rule before relaxing the existing one-to-one FK; do not add another aggregate.
3. **Viewing — confirmed traceability gap.** Calendar events are linked to lead/contact and attendees, but not to a property; their result is only scheduled/completed/cancelled. Meeting interactions and shortlist statuses do not prove which property was physically shown or the client's reaction. Prefer an optional property reference and structured outcome on the existing calendar event if the agency needs this KPI; no separate Showing aggregate by default.
4. **Assignment/SLA — partial.** Versioned manager assignment and task handoff exist. Manager overview has fixed 24h task and 48h untouched-lead signals, but the reviewed command/report does not establish a configurable first-response SLA, business-hours calendar or escalation policy. Define business policy before adding automation.
5. **Booking/inventory — strong source-level invariants.** Deal creation locks the lead, validates active booking agent and available canonical property, then reserves the property with history/audit in the same transaction. Deal lifecycle controls sold/released inventory transitions. Preserve this aggregate boundary.

**Next implementation candidate — PARTIALLY APPROVED, implementation still gated:** the owner approved the five conceptual dimensions (commercial outcome, operational work state, sales stage, qualification outcome and responsible agent/assignment) on 2026-12-12. D-INT-06 is now PARTIALLY APPROVED, not fully approved. Exact enum values, transition graph, reasons, field mapping, permissions and target-database legacy inventory remain open. The later explicit owner-approved decision in lifecycle proposal section 13.9 resolves exchange distribution: manager-only allocation; agent self-claim is prohibited. Do not implement lifecycle mutations or schema changes until remaining gates are closed. Preserve existing `qualification_status` and `disqualification_reason`; do not add a duplicate aggregate.

After lead lifecycle, revisit (a) optional follow-up task semantics, and (b) property-linked viewing outcome. SLA configuration comes only after a concrete response policy is agreed.

Evidence: `docs/research/KEY_OS_BUYER_INQUIRY_WORKFLOW_EVIDENCE_AUDIT_2026-12-12.md`, sections 7–8. Static review only; no tests, Actions, migrations or deployment were run.


### D-INT-06 reconciliation gate (2026-12-12)

A dedicated decision brief was added: `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md`.

**Current gate:** conceptual split is owner-approved; no lifecycle status/stage mutation, migration, Kanban drag/drop or exchange automation until exact values/transitions, permission gates and legacy inventory are approved. D-INT-06 is PARTIALLY APPROVED.

**Already owner-confirmed and retained:** `won` only after contract signing (booking is not won); commission is separate Finance evidence; three qualifying unanswered outbound phone calls on three distinct calendar days trigger inactive exchange; do-not-contact never routes to exchange; assignment history is preserved and open-task handoff is individually selected.

**Still requiring resolution:** exact field/enum dictionary; stage definitions and evidence; close/reopen policy; qualification reason semantics; agency timezone; exchange preview and permission matrix; target-database legacy-value inventory. Manager-only exchange distribution is resolved and agent self-claim is prohibited. The read-only `preflight_lead_lifecycle_inventory.sql` has not been run against production.

**Execution order after remaining approvals:** (1) finalize D-INT-06 enums/transitions and dependent access decisions, (2) review read-only data inventory, (3) define explicit legacy mapping including manual resolution for unknown values, (4) implement one Event Core command slice with row lock/version/idempotency/audit, (5) connect role-aware UI. No new lead/opportunity aggregate and no universal workflow-runtime expansion.


### Owner approval update — conceptual lifecycle dimensions (2026-12-12)

The owner approved the conceptual separation of five independent dimensions: commercial outcome, operational work state, sales stage, qualification outcome and responsible agent/assignment. D-INT-06 is **PARTIALLY APPROVED**. The lifecycle proposal and decision register record this exact scope.

This does not approve final enum values, transition graph, close/reopen reasons, qualification rules, permissions, legacy mapping, migration or mutation APIs. Continue with read-only design and inventory only until those gates are closed. Exchange distribution is manager-only; agent self-claim is prohibited per the explicit owner-approved rule in lifecycle proposal §13.9.


### Buyer lifecycle — proposed stage dictionary (2026-12-12)

A reconciled stage dictionary is now documented in the lifecycle proposal and decision brief:

`new → first_contact → qualification → property_selection → presentation → decision → booking → contract`.

This maps the owner-confirmed operating process into eight sales stages. Viewing is an activity/event within presentation; negotiation is covered by decision support; post-signature completion/aftercare is a separate service process, not an active sales stage. Assignment does not advance stage; first outbound attempt is required for first_contact; all later advancement requires recorded outcome evidence. Backward movement requires reason + audit. Work-state changes (pause, exchange, assignment) preserve stage. Booking is not won; signed contract triggers won.

**Status: PROPOSED — owner approval required.** This is a design reconciliation only. No stage schema, status mutation, Kanban transition, migration or automation is authorized. The stage dictionary remains a D-INT-06 gate.


## Product gate — lead closure and work-state semantics (2026-12-12)

**Status: RESEARCH COMPLETE / OWNER DECISIONS REQUIRED.** A focused audit found incompatible legacy status vocabularies and no canonical close-reason enum. The new proposal `docs/research/KEY_OS_LEAD_CLOSURE_AND_WORK_STATE_PROPOSAL_2026-12-12.md` separates commercial outcome (`open/won/lost`), operational work state, qualification, contact restriction and assignment. It explicitly keeps unreachable leads open in manager-controlled exchange, treats do-not-contact as a hard contact restriction, does not map `completed` or `reserved` to `won` without signed-contract evidence, and requires manual review for ambiguous legacy values.

At the time this initial proposal was written, the eight-stage dictionary and close-reason taxonomy remained unapproved. A later owner decision approved commercial outcomes and nine close-reason keys as a design baseline (see Product decision update — commercial closure vocabulary); the eight-stage dictionary remains unapproved. Qualification outcomes/reasons, work-state persistence/derivation, contact restriction, reopen/correction rules and D-INT-04/D-INT-05 permissions remain owner gates. Production read-only legacy inventory has not been run. No lifecycle mutation, migration, Kanban action or automation is authorized. The next safe step is owner review of the proposed dictionaries, followed by a separately authorized read-only inventory plan; do not expand workflow runtime while these product semantics are unresolved.


## Product decision update — commercial closure vocabulary (2026-12-12)

**Owner-approved design baseline:** commercial outcome values are `open / won / lost`; `won` requires verified signed-contract evidence; `lost` requires a controlled reason. The approved close-reason keys are `buyer_declined`, `request_no_longer_relevant`, `chose_alternative`, `budget_or_financing_unavailable`, `no_matching_inventory`, `service_scope_mismatch`, `duplicate_request`, `invalid_contact`, and `do_not_contact`.

This is a vocabulary/business-semantics approval only. It does not authorize schema changes, migration, lifecycle mutation APIs, UI transitions, Kanban drag/drop, automated closure or exchange automation. Unreachable remains commercially open in manager-controlled exchange; do-not-contact is a hard contact restriction and never exchange-eligible; duplicate is administrative; cancelled booking is not automatically lost; signed contract alone determines won.

Still open: approval of the eight-stage sales dictionary, qualification outcome/reason semantics, work-state persistence versus derivation, contact restriction and reopen/correction behavior, D-INT-04/D-INT-05 permissions, agency timezone/exchange details, and read-only legacy inventory. D-INT-06 remains PARTIALLY APPROVED. No tests, Actions, production DB query, migration or runtime changes were performed for this decision.


## Product decision update — qualification contract (2026-12-12)

**Research proposal, not owner-approved:** reuse existing `qualification_status` and `disqualification_reason`; proposed outcomes `pending / qualified / disqualified`. Qualification means service-scope fit, not purchase likelihood or sales stage. Proposed controlled reasons: `outside_service_area`, `unsupported_property_type`, `unsupported_transaction_type`, `below_minimum_budget` (conditional on an explicit agency policy), `other_service_scope_mismatch` (explanation and manager review). Lack of current inventory, buyer refusal, unreachable, pause, duplicate, invalid contact and do-not-contact must not be encoded as disqualification reasons.

No new entity/field is proposed. Qualification does not auto-close a lead, move its sales stage, change work state or assignment. Keep lifecycle implementation blocked pending owner approval, service-scope policy confirmation and read-only legacy inventory. No migration or runtime changes.


## Product alignment correction — buyer qualification (2026-12-12)

The qualification proposal is now grounded in `docs/strategy/source/Выжимка_KEY.md`: company focus is new-builds and developer cooperation, not secondary-market property or private sellers. Agents perform buyer qualification, KЭВ discovery and financial qualification before new-build selection; developers remain authoritative for product/pricing/official terms. Proposed outcomes: `pending / qualified / disqualified`. Candidate reasons: `secondary_market_request`, `private_seller_request`, `unsupported_transaction_type`, `other_company_scope_mismatch` (explanation + manager review). These are not approved enum values.

Do not infer a hard geographic exclusion from Voronezh being the target city. Do not invent a minimum budget: financial qualification is part of discovery, not an automatic rejection threshold. No current matching inventory is not automatically disqualification. Previous speculative keys `outside_service_area`, `unsupported_property_type`, `below_minimum_budget` are withdrawn. Implementation remains blocked pending owner decision and legacy inventory; no schema/runtime changes.


## Product-first checkpoint — buyer financial qualification (2026-12-12)

**Status: RESEARCH COMPLETE / OWNER DECISION PENDING / IMPLEMENTATION NOT AUTHORIZED.** The next domain-design slice is financial discovery in the new-build buyer journey, not workflow-runtime expansion.

Source review confirmed the company philosophy has no minimum budget/income/down-payment threshold. Candidate migration 024 already provides buyer requirement fields `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in`, `notes`. They support search criteria but do not prove mortgage readiness or affordability. `mortgage_preferred` is not an approval signal. Existing lead qualification fields must not be overloaded with financial readiness.

Proposed behavior: agent-led, progressive and respectful discovery; separate buyer-stated, externally confirmed and unknown facts; no scoring, automatic disqualification, invented thresholds or collection of excessive financial/identity data. Keep the existing schema and interaction/audit path for now. A new structured readiness field or finance aggregate is not justified by current evidence.

See `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_DESIGN_2026-12-12.md`. Next gates: owner approval of the service standard/privacy boundaries; verify actual Local Admin field semantics; only then consider a minimal UI improvement. No migration, API mutation, workflow automation, test or Actions run. This product-first audit takes precedence over additional workflow execution/provider architecture work until the buyer operating process is specified and validated.


## Product-first checkpoint — financial qualification UI audit (2026-12-12)

**Status: STATIC SOURCE AUDIT COMPLETE / UI COPY PROPOSED / OWNER APPROVAL REQUIRED.** The current workflow already has the right home for this: lead record → **«Подбор»** tab → buyer requirement form. It persists through the existing buyer-matching endpoint and schema. A separate finance page is unnecessary.

Source audit found semantic ambiguity rather than a missing screen: budget min/max is a search range, not verified affordability; `mortgage_preferred` is a preference boolean, not application/approval; payment methods are free text; desired move-in is not purchase date; notes lack provenance/privacy guidance. Property matching percentage is based on search criteria, not buyer financial readiness.

Smallest proposed change is UI-only: clarify the budget, funding-method and mortgage-preference labels; add a concise provenance/privacy helper near notes; explicitly label matching percentage as property criteria match. Do not add mandatory finance inputs, a readiness score/status, a new tab, fields, API or migration. The exact copy awaits owner approval. Details: `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_LOCAL_ADMIN_UI_AUDIT_2026-12-12.md`.

Next step after approval: edit only `apps/local-admin/public/app.js`; no tests or Actions per owner instruction. Do not resume workflow-runtime/provider expansion until the buyer operating process is specified and validated.


## Product-first checkpoint — financial qualification UI copy implemented (2026-12-12)

**Status: UI-ONLY CHANGE COMMITTED / STATIC REVIEW ONLY.** Owner approved the proposed minimal copy changes. Existing Local Admin lead → «Подбор» form was clarified in `apps/local-admin/public/app.js` without changing form field names or persistence:

- Budget fields renamed «Стоимость покупки от/до» with helper text clarifying buyer-stated search range, not affordability verification or a company threshold.
- Payment-method label clarified as planned funding route.
- Mortgage preference label and helper explicitly distinguish preference from application/approval.
- Existing notes field now carries provenance and privacy guidance.
- Suggested-object match is explicitly a match to search criteria, not financial readiness or purchase probability; match percentage removed from the add-to-shortlist button to avoid score-like presentation.

No new UI page, fields, enum, schema, API, repository behavior, migration or workflow automation. Tests/Actions were not run; this is static source review, not runtime acceptance. The broader finance discovery standard remains a documented proposal; only the UI wording change was approved. See `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_LOCAL_ADMIN_UI_AUDIT_2026-12-12.md`.


## Product-first checkpoint — КЭВ as a distinct sales-funnel stage (2026-12-12)

**OWNER CLARIFICATION RECORDED / STAGE CONTRACT DESIGN REQUIRED / IMPLEMENTATION NOT AUTHORIZED.** The owner explicitly confirmed that КЭВ is a key, distinct stage of the sales funnel. The canonical company journey in `docs/strategy/source/Выжимка_KEY.md` orders `Lead → Contact → Qualification → КЭВ / задача клиента → финансовая квалификация → подбор новостроек → ...`.

This exposes a material defect in the earlier eight-stage CRM proposal: it omitted КЭВ and financial qualification as distinct stages by folding the journey into generic qualification and selection. That eight-stage proposal is withdrawn as incomplete; do not implement it or use it as the canonical funnel. Qualification, КЭВ and financial qualification are separate consecutive stages/concepts. Financial qualification remains service discovery, not a financial threshold or rejection gate.

Next product-design slice is to define the Client Journey stage contracts from the company source, beginning with Qualification → КЭВ → Financial qualification. КЭВ needs its own objective, entry conditions, agent actions, client-confirmed outcome, CRM evidence, exit criteria, exceptions/revisit rules, linked Academy skills and quality measures. Do not invent an acronym expansion or KPI formula. The exact CRM stage count/dictionary must follow a review of the full journey, including ЖК and apartment presentations, viewing, objections/comparison/negotiation, booking, mortgage/approval, contract and post-sale service boundaries.

This records the owner's distinct-stage decision only. Exact enums, stage transitions, CRM fields, KPIs, migration, APIs, UI and automation remain unapproved. No code/schema/runtime changes; no tests/Actions.


## Product-first correction — qualification and key showing stage (2026-12-12)

**OWNER DECISION RECORDED / CLIENT JOURNEY MODEL CORRECTED / IMPLEMENTATION NOT AUTHORIZED.** The owner clarified that qualification and financial qualification are one combined process; КЭВ is not a separate CRM stage and remains part of agent discovery/qualification. The key sales-funnel stage is **встреча/показ**.

Canonical high-level funnel for further design:

`Заявка → Квалификация (КЭВ + финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`.

This aligns with the strategy source summary funnel `заявки → квалификация → встреча/показ → бронирование → сделка`. Do not split qualification into two statuses or create a separate КЭВ module/entity. Do not turn every detailed buyer-journey activity (selection, ЖК/apartment presentation, objections, comparison, negotiation) into a persisted top-level stage without a proven management need.

Next design slice: specify the combined qualification contract and the showing-stage contract. Prioritize showing operations: scheduled vs actually held, cancellation/no-show, participants, presented property/ЖК, client feedback, outcome, next action, responsible agent, manager review and conversion/quality metrics. Keep booking separate from signed-contract outcome; `won` only after verified signed contract. Avoid adding fields until existing meeting/calendar/interaction structures are audited for reuse.

This supersedes the previous roadmap checkpoint that treated КЭВ and financial qualification as separate funnel stages. No code/schema/API/UI/automation changes are authorized; no tests/Actions run.


## Product-first checkpoint — showing process audit (2026-12-12)

**STATIC SOURCE AUDIT COMPLETE / DOMAIN CONTRACT PROPOSED / IMPLEMENTATION NOT AUTHORIZED.** The owner-designated key funnel stage is `Встреча/показ`. Audit of current Event Core and Local Admin found reusable primitives: `key_calendar_events` + `key_calendar_event_attendees` (migration 035), `key_interactions` + `key_tasks` (migration 003), existing 24h/1h reminders (migration 036), calendar UI and booking/deal linkage. Do not create a separate `key_showings` aggregate or another calendar.

Critical gap: generic calendar `completed` does not prove a showing was held; no explicit no-show result exists; employee attendee responses are not buyer attendance; interaction outcomes are not linked to the calendar event; the current analytics `meetings_logged` counts outbound meeting interactions, not held showings or their conversion. Event title/description are free text and do not provide reliable ЖК/property attribution.

Next design priority: extend the existing appointment → interaction/result → follow-up task chain only if necessary. First audit existing record relations for a canonical property/ЖК reference. Define scheduled/held/cancelled/no-show semantics, result capture, buyer feedback, next step and booking attribution. Any event-purpose/result fields or interaction-event link are candidate minimum changes only; no columns/enums/API/UI implementation is approved. See `docs/research/KEY_OS_SHOWING_PROCESS_AND_EXISTING_PRIMITIVES_AUDIT_2026-12-12.md`.

No code/schema/runtime changes; no tests/Actions or production data access. Workflow engine/provider expansion remains paused while the buyer operating process is specified.


### Showing-to-catalog relation refinement (2026-12-12)

Follow-up audit of migration 023 and `record-relation-repository.mjs` found that the generic relation store exists, but its current repository object map supports contacts, leads, tasks, interactions and deals only; calendar events are not supported relation endpoints. Catalog objects `projects` and `properties` exist, with property → project canonical linkage. Thus event-to-property attribution cannot currently be assumed to work through generic relations. Compare one bounded extension of the existing relation repository against nullable project/property references on the existing calendar event; choose based on whether one showing can cover multiple objects. Do not build a new showing aggregate and do not implement both approaches. Details in the showing audit §9.

### Showing domain contract — design resolution (2026-12-12)

**DESIGN PROPOSAL COMPLETE / OWNER APPROVAL REQUIRED BEFORE IMPLEMENTATION.** One calendar event is one client appointment; it may include several ЖКs and apartments. A project-only target is valid, while a property derives its parent project. Do not create one event per apartment or a separate `key_showings` aggregate.

Preferred inventory link is a narrowly typed association table with FK integrity (event → project, optional property with composite property/project FK), not an expansion of generic record relations whose current object registry excludes calendar events/projects/properties. Keep employee attendee responses separate from buyer attendance. Preserve calendar scheduling state; add an explicit attendance outcome (held / buyer_no_show / other_not_held) rather than treating `completed` as proof of a held showing. Reuse interactions for post-showing result and tasks for follow-up; candidate nullable interaction → calendar_event FK. Bookings continue through canonical deal inventory references and remain distinct from showings.

Initial metrics count distinct explicitly held events. Define cohort and attribution window before showing-to-booking KPI. No schema/API/UI/analytics changes are approved yet. See `docs/research/KEY_OS_SHOWING_MINIMAL_DOMAIN_CONTRACT_2026-12-12.md` and the expanded showing audit.
 

### Showing management analytics contract (2026-12-12)

**ANALYTICS DESIGN PROPOSAL COMPLETE / IMPLEMENTATION NOT AUTHORIZED.** Three layers defined: daily operations (upcoming, unresolved outcomes, held/no-show/cancelled, follow-up coverage), sales execution (held showings per lead, qualification-to-first-held, cohort conversion, repeat showings), and inventory diagnosis (project/property interest and observational conversion). All rates require explicit denominators, cohort maturity and context.

Critical source gaps: current `meetings_logged` is outbound meeting interactions, not held calendar showings; calendar events lack purpose, attendance result and accountable-agent identity; creator/current lead owner are not reliable attribution; interactions lack event links; bookings lack direct showing attribution. Therefore no trustworthy per-agent held-showing KPI, confirmation coverage or event-to-booking causal metric can be calculated today. Do not reinterpret existing `meetings_logged` KPI plans.

Recommended delivery: first operational counts and unresolved follow-ups; second lead-cohort conversion after explicit attendance and qualification timestamps; later agent/project comparisons after event-time ownership and sample baselines. No numeric KPI targets, incentives or schema/API/UI/analytics implementation approved. See `docs/research/KEY_OS_SHOWING_MANAGEMENT_ANALYTICS_CONTRACT_2026-12-12.md`. Static source audit only; no tests/Actions/runtime/production access.

### Minimal CRM showing extension design (2026-12-12)

**DESIGN PROPOSAL COMPLETE / OWNER APPROVAL REQUIRED BEFORE IMPLEMENTATION.** Static source inspection confirmed the smallest candidate: extend existing `key_calendar_events` with purpose (`meeting|showing`), accountable agent (distinct from creator/attendees), and explicit attendance result (`held|buyer_no_show|other_not_held`); extend `key_interactions` with nullable calendar-event FK and reuse the existing interaction+next-task transaction. Preserve calendar status, optimistic version fencing, idempotency, append-only audit and reminders. Event-time accountable agent must survive later lead reassignment. A linked client-reaction interaction is valid only for the same lead/contact and a held showing. Inventory association remains a separate later slice. No new showing aggregate/repository.

Critical guardrail: current `meetings_logged` is generic outbound meeting interaction count and must not be reinterpreted as held-showing KPI. No reliable showing KPI until explicit purpose, owner and attendance data exist. Detailed proposal: `docs/research/KEY_OS_SHOWING_MINIMAL_CRM_EXTENSION_DESIGN_2026-12-12.md`. No schema/API/UI implementation authorized; no tests/Actions/runtime/DB/deployment.

### Showing permissions and state-transition contract (2026-12-12)

**DESIGN PROPOSAL COMPLETE / OWNER APPROVAL REQUIRED BEFORE IMPLEMENTATION.** The current calendar repository grants agents update access based on current lead ownership, creator or attendee; this is too broad for accountable showing outcomes. New showing policy separates creator, event-time responsible agent, current lead owner and internal attendees. Agents create for their own assigned leads and can resolve their own event; managers have agency-wide visibility, can assign active agents before appointment start, and can correct resolved outcomes only with an audited reason. Responsible agent freezes when appointment starts. Cancelled events are terminal; rescheduling creates a new event. For showings, `completed` means the appointment window closed, not that it was held. Attendance is independently resolved after `ends_at` as `held|buyer_no_show|other_not_held`; cancelled events remain unresolved/null. Client reaction is allowed only after `held` and uses existing interaction/task command. Employee RSVP is not buyer confirmation. Candidate named action permissions are documented but must be registered/verified before implementation.

Design: `docs/research/KEY_OS_SHOWING_PERMISSION_AND_STATE_TRANSITIONS_2026-12-12.md`. No code/schema/API/UI changes, tests/Actions/runtime/DB/deployment.

### PostgreSQL showing migration and command contract (2026-12-12)

**DATABASE DESIGN COMPLETE / MIGRATION NOT APPROVED OR EXECUTED.** Candidate next migration is `054_crm_showing_integrity.sql`. Existing calendar events backfill to generic `meeting`; no historical showing inference. Add event purpose, responsible agent, nullable attendance result, declarative checks, and composite unique key `(event_id, lead_id, contact_id)`. Add nullable `key_interactions.calendar_event_id` with composite FK to prove the same lead/contact, plus one-linked-reaction partial unique index. PostgreSQL enforces referential identity and valid value/state combinations; transactional commands enforce active-agent role, permission, time boundary, frozen accountability, correction reason, and held-before-reaction. Existing interaction+task+audit+outbox transaction remains the write path. Inventory links remain a later migration.

Design: `docs/research/KEY_OS_SHOWING_POSTGRESQL_MIGRATION_CONTRACT_2026-12-12.md`. No SQL migration, application code, tests/Actions, database/runtime/deployment changes.

### Showing implementation slice 054 (2026-12-12)

**CODE WRITTEN / NOT RUNTIME-VERIFIED / MIGRATION NOT APPLIED.** Implemented the additive migration `054_crm_showing_integrity.sql`, extending `key_calendar_events` and `key_interactions` without creating a showing aggregate. Existing events default to generic meeting; no history is inferred. Calendar repository now supports accountable-agent assignment, agency-wide manager calendar, event-time agent visibility, showing-specific schedule/status transitions, attendance recording/correction with versioning and audit, and reminder inclusion of the responsible agent. Existing interaction+next-task transaction accepts optional `calendarEventId` for controlled post-held-showing reaction and uses a composite FK identity guard. Added named calendar actions to the first-slice policy and HTTP routes for attendance/reaction. Manager-on-behalf reaction, buyer confirmation, multi-inventory event association, UI, analytics and KPI targets remain deferred.

Implementation record: `docs/research/KEY_OS_SHOWING_IMPLEMENTATION_SLICE_2026-12-12.md`. Static source review only; no tests, Actions, database/migration execution, runtime, deployment or production access. Do not treat this slice as operational until migration and compatible code are deployed in order and later verified.

### Donor alignment checkpoint (2026-12-12)

Detailed evidence: `docs/research/KEY_OS_DONOR_ALIGNMENT_AUDIT_2026-12-12.md`. This checkpoint is governed by the existing `KEY_OS_TWENTY_FEATURE_TRANSFER_PLAN_2026-12-09.md` and `KEY_OS_TWENTY_CAPABILITY_PARITY_REGISTER_2026-12-10.md`: Twenty is a product/UX/engineering donor, not a runtime dependency or codebase to embed; no Twenty package dependency or AGPL source copy. KEY OS independently adapts selected behavior. Topnlab remains the real-estate domain donor based on available public integration/API evidence.

- **Twenty workflows:** official source has a full builder/runner/executor/trigger structure and action handlers for branching, conditions, delay/wait, HTTP, calendar, record CRUD and logic functions, plus run state and step logs. Use it as a behavioral reference; do not port its runtime source.
- **KEY OS workflow scope:** migrations 045–053 and custom runtime contracts are consistent with an independent backend, but provider signing/reconciliation/key-management depth is premature while no concrete provider adapter, live KMS integration or registered workflow handler exists. Freeze additional generic runtime and cryptographic-control-plane expansion. Next slice: identify the minimum execution/queue behavior required by the first real agency automation; defer advanced provider infrastructure until a selected integration needs it.
- **Topnlab:** public third-party API evidence distinguishes realty, buyer/tenant order and service records and exposes stages, notes, change logs and call records. The reviewed extracts do not establish a dedicated viewing API or a general workflow engine. These are not Topnlab proprietary source.
- **Showings:** Twenty's generic calendar/timeline primitives and KEY OS's existing calendar/tasks/interactions are reusable foundations. No ready-made Topnlab viewing implementation was found in the reviewed API evidence. The additive showing extension may remain a small KEY-specific gap fill; no separate showing subsystem should be created. UI, analytics and inventory links remain gated on proving the operational need and the minimum implementation.
- Do not automatically delete migrations 045–054. First establish which parts are needed by a real agency workflow and which advanced pieces can be deferred. No tests/Actions/runtime/DB/deployment were run for this audit.

### First automation implementation checkpoint (2026-12-12)

Detailed source/implementation record: `docs/research/KEY_OS_FIRST_AUTOMATION_MINIMUM_SCOPE_2026-12-12.md`.

- Existing task overdue notifications were confirmed in `crm-notification-repository.mjs`: do not create a duplicate task-overdue workflow, scheduler, worker or persistence table.
- Implemented the first-response SLA signal in the existing notification inbox projection. It uses the existing enabled `first_response` policy and threshold, only assigned leads with no outbound interaction, current agent/manager visibility rules, a stable lead/policy key and existing `key_notification_receipts`.
- No new entity/table, scheduler, queue, worker, workflow definition, external provider, task creation or reassignment was added.
- This is a derived operational alert at inbox-read time, not an immutable SLA breach ledger and not a proactive push notification. If a lead receives an outbound interaction, the alert disappears; historical response-time measurement remains a separate future requirement.
- Twenty's scheduled trigger → search → filter/branch → action model remains the behavioral reference for future workflows with actual side effects. For this read-only signal, the existing KEY OS read model is simpler and avoids an unnecessary scheduled workflow.
- Static source review only. No tests/Actions/DB/runtime/deployment were run. Verify policy schema/seed and inbox UI presentation when execution testing is authorized.

### First concrete agency automation — first-response SLA alert (2026-12-12)

The selected first real workflow for scope validation is: **if an assigned lead has no recorded outbound interaction after the manager-configured first-response threshold, show an unread in-app alert to the responsible agent and managers.**

Audit result: this behavior is already implemented in the current branch using the existing `first_response` policy, canonical `key_leads`/`key_interactions`, notification read model and `key_notification_receipts`. It is query-driven when the notification list is read/refreshed; it is not a background push, task creation or external client contact.

- No new workflow graph, delay node, queue, scheduler, SLA execution table, notification store or action-effect ledger is needed for this fixed rule.
- Twenty's Delay, If/Else, Find Records and Logic Function actions demonstrate how a future configurable graph could represent similar behavior. For this single bounded rule, KEY OS's existing fixed policy + query/read-receipt path is smaller and directly reuses current domain primitives.
- Keep this implementation; do not extend PR #151's generic runtime for this use case.
- Future enhancement only if agency operation demonstrates missed alerts: scheduled durable delivery through the existing scheduler/queue and notification primitives. No second queue or generic engine expansion.
- Evidence and acceptance checklist: `docs/research/KEY_OS_FIRST_RESPONSE_SLA_AUTOMATION_MINIMUM_SLICE_2026-12-12.md`.
- Tests/Actions/runtime/DB validation were not run.

### Post-showing follow-up — minimal existing-primitives implementation (2026-12-12)

Static code review found that the branch already supports the core held-showing command: event-time responsible agent records a controlled client reaction, links one interaction to the calendar event, and atomically creates the next task plus audit/outbox records. The missing operational control was surfacing incomplete steps.

Added three query-driven notification states to `crm-notification-repository.mjs`:
- past scheduled showing → awaiting calendar completion;
- completed showing with null attendance result → awaiting attendance result;
- held showing without a linked interaction → awaiting client reaction + next task.

This reuses `key_calendar_events`, `key_interactions`, `key_tasks`, and `key_notification_receipts`. No new entity/table/queue/scheduler/workflow node was added. Managers see agency-wide reminders; agents see event-time responsible showings. Reminders are generated on notification-list read/refresh, not background push.

Explicit limitation: no automatic recontact task is generated for buyer-no-show/other-not-held; no manager on-behalf linked interaction; no analytics, inventory, KPI, booking or stage transition. Evidence and acceptance checklist: `docs/research/KEY_OS_POST_SHOWING_FOLLOW_UP_MINIMUM_SLICE_2026-12-12.md`.

Static review only; tests/Actions/runtime/DB/deployment not run.


## Buyer no-show recontact — implementation slice (2026-12-12)

- Owner confirmed: every recorded `buyer_no_show` requires a recontact task.
- Implemented on the working branch: migration 055 adds nullable `key_tasks.calendar_event_id`, composite event/lead/contact FK, task-source check (real interaction OR calendar event), and one active event-linked task per event. Cancelled tasks are excluded from the unique index so the reminder can reopen and the agent can replace a cancelled task.
- Added `createBuyerNoShowRecontactTask`: lead→event row locks; validates completed showing, buyer_no_show, ended time, event-time responsible agent and active agent; atomically creates task + audit + workflow outbox. The task has no interaction_id; no fake call is created.
- Added `POST /api/crm/calendar/events/:eventId/recontact-task`, agent-only named action `calendar.event.recontact_task.create`; agent selects dueAt. Manager sees agency-wide notification but cannot create/assign on behalf in this slice.
- Added notification `showing_buyer_no_show_recontact`, resolved only by a non-cancelled task linked to the exact event. Cancelled task reopens reminder. Added event reference to task list/detail reads.
- UI integrated into the existing calendar and Inbox: create meeting vs showing, manager selects responsible agent (or uses lead owner default); calendar displays attendance state and exposes attendance capture after completion; responsible agent creates the event-linked task from calendar or the no-show notification with an editable local due date/time. Managers see reminders but do not get the create action. Tasks remain in the existing Tasks object; no new screen.
- Held-showing reaction + next-task command now links its task to the same calendar event as the interaction.
- `other_not_held` remains excluded from automatic recontact. No new aggregate, workflow graph, queue, scheduler or outbound messaging.
- Evidence: `docs/research/KEY_OS_BUYER_NO_SHOW_RECONTACT_MINIMUM_SLICE_2026-12-12.md`.
- Static review only; migration 055 not applied; no tests, Actions, runtime, DB or deployment validation. The due-date UI is now wired to the existing calendar and Inbox. Static source review only; no browser interaction, JS runtime check, tests, Actions or deployment.


### Showing workflow integrity audit — correction path closed (2026-12-12)

Static review of the current branch traced the full implemented path across calendar events, attendance capture, linked held-showing interaction + next task, buyer-no-show recontact task, notification projection, task reads and existing KPI/analytics.

- Found and corrected one UI gap: managers can now reopen an existing attendance result from the calendar, choose a corrected result and must provide a non-empty correction reason. Event Core already enforces manager-only correction and writes before/after values plus reason to audit. Agents can only record an unresolved result for their own event-time responsible showing.
- Confirmed no-show recontact applies only to `buyer_no_show`; `other_not_held` does not create that task. One non-cancelled event-linked task suppresses the reminder; cancelling the task makes the reminder eligible again. The task is owned by the event-time responsible agent and creates no fake interaction.
- Confirmed held-showing reaction remains one event-linked interaction with one next task in the existing transaction. Generic meetings and unresolved/no-show showings are not counted as held-showing metrics.
- Migrations 054/055 preserve existing events as generic meetings, enforce event/lead/contact identity and prevent multiple active event-linked follow-up tasks per event. Migrations have not been applied.
- Existing `meetings_logged` in sales analytics and agent KPI plans still counts outbound interactions with `channel='meeting'`. It is not reinterpreted as a showing count. No new showing KPI is added without an approved attribution/reporting contract.
- No new aggregate, workflow engine, scheduler, queue, notification store or analytics layer was justified.

Evidence: `docs/research/KEY_OS_BUYER_NO_SHOW_RECONTACT_MINIMUM_SLICE_2026-12-12.md`. Static source review only; no tests, Actions, browser/runtime checks, migration execution, DB access or deployment.


- **Correction consistency guard:** a manager may correct attendance only before a linked client-reaction interaction or non-cancelled event-linked task exists. Once downstream business action has been recorded, the outcome is frozen to avoid leaving a follow-up/recontact task inconsistent with the corrected attendance. Same-result replay remains idempotent. This is enforced under the calendar-event row lock.


### Existing analytics reuse audit — showing reporting (2026-12-12)

Confirmed the current KEY OS branch already has Sales Analytics, Widget Aggregation, Marketing Analytics, monthly agent KPI plans/actuals, operations overview and finance contours. Local Admin already contains Sales Analytics, Marketing Analytics, finance and “Планы и KPI агентов” panels. The dashboard aggregator composes the existing Sales and Marketing read models and supplies metric cards, lead → booking → completed-deal funnel, source/campaign rows, agent activity, stage bottlenecks/transitions and previous-period comparison.

**Do not create a separate showing analytics subsystem.** The current funnel is not the complete buyer journey and does not include qualification or held showing. Existing `meetings_logged` remains outbound `channel='meeting'` interactions, despite the UI label “Встречи”; it is not a showing count or attendance result.

After source implementation of migrations 054/055, the minimum operational showing measures can be added to the existing Sales Analytics contract / Widget Aggregation: showing-purpose appointments by schedule/attendance result, held, buyer-no-show, other-not-held, unresolved/cancelled, and event-linked follow-up task coverage/overdue. The event-time responsible-agent field supports attribution once migrations are applied and data coverage is established.

Still blocked: qualification-to-showing timing (no verified qualification timestamp), project/property breakdown (no typed event-inventory association), buyer confirmation (no client RSVP), and direct showing-to-booking attribution (deal is lead-linked only). A lead-cohort conversion may later be reported as observational, never causal. Do not alter legacy KPI plans; a held-showing target requires a separately versioned metric and baseline.

Evidence and detailed metric mapping: `docs/research/KEY_OS_SHOWING_MANAGEMENT_ANALYTICS_CONTRACT_2026-12-12.md` §9. No code/schema/API/UI changes in this audit. Static inspection only; no tests, Actions, browser/runtime checks, migration execution, DB or deployment.


### First operational showing analytics — implemented in existing reporting path (2026-12-12)

Implemented the minimum operational showing report by extending existing components only:
- `crm-sales-analytics-repository.mjs`: query showing-purpose calendar events in the selected appointment-date cohort; derive upcoming, past-awaiting-result, held, buyer-no-show, other-not-held, cancelled, held-follow-up coverage, no-show recontact coverage and overdue event-linked tasks; group by event-time `responsible_agent_id`.
- `crm-widget-aggregation-repository.mjs`: pass through showing summary/agent rows and provide equal-length previous-period count comparisons using the existing comparison mode.
- Local Admin `app.js`: render the operational showing panel within the existing Sales Analytics page, preserving 30/90-day controls and refresh. The showing cohort is explicitly separate from the lead-received deal funnel.
- No new endpoint, table, aggregate, repository, queue, scheduler, analytics subsystem or KPI definition.

Semantics and limits: see `docs/research/KEY_OS_SHOWING_MANAGEMENT_ANALYTICS_CONTRACT_2026-12-12.md` §10. The query requires migrations 054/055, which remain unapplied. No historical inference, buyer RSVP, inventory analysis, qualification timing or direct event→booking attribution. Existing `meetings_logged` remains unchanged. Static source review only; no tests, Actions, browser/runtime checks, migration execution, DB or deployment.


Implementation refinement: showing task aggregation is scoped to the selected showing cohort; upcoming is explicitly limited to scheduled starts inside the selected date range; held follow-up coverage is descriptive, not a new mandatory task policy. No legacy KPI semantics changed.


## Management analytics integration audit — 2026-12-12

Completed a static source audit across Sales Analytics, Marketing Analytics, Widget Aggregation, showing analytics, Agent KPI and Finance.

Decision: retain existing domain owners and read models. Widget Aggregation remains sales + marketing + showing operations; Agent KPI remains monthly versioned plans/actuals; Finance remains a separate permission-gated read model/workspace. Do not create a mega-dashboard repository, duplicate KPI calculations, or expose finance totals through the general analytics endpoint.

Critical semantic distinctions documented:
- Lead-received cohort vs appointment-date cohort vs KPI calendar month vs finance movement/expense dates vs current all-deals commission snapshot.
- Activity actor, booking agent, event-time showing responsible agent, current lead responsible user and task assignee are different attribution roles.
- `meetings_logged` remains outbound meeting interactions, not held showings.
- Marketing spend reconciliation is not campaign ROMI/profit.
- Finance overview is not cash balance or statutory P&L; unreconciled movement is not verified cash.

No code/API/schema/UI changes in this audit. No tests, Actions, browser/runtime, DB, migration or deployment. Full source and next gates: `docs/research/KEY_OS_MANAGEMENT_ANALYTICS_INTEGRATION_AUDIT_2026-12-12.md`.


## Management metric dictionary — 2026-12-12

Added `docs/research/KEY_OS_MANAGEMENT_METRIC_DICTIONARY_2026-12-12.md` as a source-aligned contract for Sales, Showing Operations, Marketing, Agent KPI and Finance. It records canonical evidence, cohort timestamps, attribution roles, denominators, permissions and limitations. No new metric store, endpoint, dashboard, KPI plan or cross-domain aggregation.

Preserve `meetings_logged`; do not combine lead, appointment, KPI-month and finance-date cohorts; keep interaction actor, lead owner, booking agent, event-time showing owner and task assignee distinct. Marketing spend reconciliation is not ROMI; Finance overview is not cash balance or statutory P&L. Finance remains separately permission-gated. Held-showing KPI and campaign economics remain gated on deployed data coverage and source contracts.

Static source alignment only; no tests, Actions, runtime, DB, migration or deployment.


## Full donor capability audit — Twenty + Topnlab (2026-12-11)

Consolidated audit: `docs/research/KEY_OS_FULL_DONOR_CAPABILITY_AUDIT_2026-12-11.md` (commit `5738f517fd14ef7b92dff85383e7330d9e6ff84f`).

This extends, rather than replaces, the prior Twenty engineering audit, Topnlab domain audit, donor alignment checkpoint and agency workflow map.

### Twenty crosswalk

- Existing KEY OS already contains metadata objects/fields/relations, saved views and nested filters, record-page layouts/widgets, global search, tasks/calendar/timeline, scoped permissions, analytics, attachments and workflow definition/execution contracts.
- Highest-value remaining Twenty review areas are behavioral parity and acceptance: complete view/entity coverage, widget catalog, permission matrix, calendar/timeline UX, API consistency, imports/exports and connected email/calendar.
- Do not add a generic app platform, multi-tenant workspace architecture, AI-agent layer or duplicate analytics subsystem for parity alone.
- Workflow scope remains frozen for generic expansion until a concrete agency automation is operational end-to-end. The first-response SLA and post-showing reminders already reuse fixed policy/read-model/notification primitives and do not justify a general workflow graph.

### Topnlab crosswalk

- Public manual/API evidence covers separate realty, buyer/tenant order and service records; stages and business statuses; change logs and notes; calls/recordings/SMS; publication/MLS/parser feeds; team hierarchy; task types; document templates/numbering; configurable reports; and import/export.
- KEY OS already has buyer requirements, shortlist, owned property catalogue, canonical booking inventory, deal lifecycle, tasks/interactions/calendar/showings, analytics, finance and scoped attachments.
- Main domain gaps to validate are per-channel property publication/external inventory, provider call records, general import/export, richer agency hierarchy, configurable report definitions and transaction document templates.
- Service requests and legal-person/child/signer models remain conditional on product scope. Do not copy Topnlab's extensive identity/passport/banking fields by default.
- Keep owned inventory, publication projections, partner inventory and external comparable feeds separate. Keep lead/order, service request and call as distinct record families.

### Roadmap method

1. Complete code-level donor-to-KEY OS crosswalk for the remaining Twenty UX/permission/integration areas.
2. Finish Topnlab manual/API evidence classification (manual-only vs API-supported vs third-party integration).
3. Validate each candidate gap against the current branch source, route, UI and migration—not against the older transfer-plan status alone.
4. Confirm product scope for optional modules.
5. Only then publish the prioritized implementation roadmap with dependencies, acceptance criteria, test/migration gates and explicit defer list.

No feature implementation, tests, Actions, migrations, runtime validation or deployment were performed by this audit checkpoint.


## Twenty workflow runtime deep audit — source-level result (2026-12-11)

Detailed audit: `docs/research/KEY_OS_TWENTY_WORKFLOW_RUNTIME_DEEP_AUDIT_2026-12-11.md` (commit `39b8d4edbf722df1d1c082967add81a2f3f0709c`).

### Critical clarification

KEY OS currently has substantial workflow persistence and safety contracts, but a connected general-purpose workflow execution runtime is **not established** in the reviewed Event Core source:

- The graph validator/compiler support only a linear schema-v1 graph with one trigger, one terminal action and condition nodes; no branching/iterator graph semantics.
- Trigger registry currently contains five event types; action registry contains only `notify_manager` and `notify_assignee`.
- Generic background worker currently registers `system.noop.v1` and `calendar.meeting_reminder.v1`; no `crm.workflow.execute.v1` handler is registered.
- `crm-workflow-execution-repository.mjs` persists the execution and initial queue handoff; its contract explicitly says it does not run jobs.
- Migration 045 states no worker is registered. Migration 052 states wake-receipt persistence exists while scheduling/resume wiring is later.
- Effect ledger, provider registry pinning, lease fencing and reconciliation contracts are present, but no provider adapter/live dispatch path is established.

Twenty's source confirms the complete behavioral path: active trigger/version validation, persisted run creation, queue handoff, run job, step executor/action factory, actor/application permission context, step results/logs, branch/wait/retry and stale-run monitoring.

### Decision

- Keep existing KEY OS queue, execution/version/step/effect/receipt contracts; do not create another queue, scheduler or event bus.
- Freeze further generic workflow and cryptographic-control-plane expansion.
- Do not port Twenty's branch/iterator/delay/HTTP/code/AI action catalog as parity work.
- First select one real agency automation not already solved by fixed SLA, calendar or showing behavior.
- If an actual use case justifies workflow execution, implement W0 (behavior contract) then W1 (one linear internal workflow handler in existing worker, using existing domain services and authorization) with end-to-end duplicate-delivery, lease-loss and failure tests.
- Add branching, waits, provider adapters and reconciliation operations only when a validated workflow requires them.

### Updated immediate sequence

1. **Complete Topnlab domain/API audit** and classify each capability as manual-only, API-supported, third-party integration evidence or unknown.
2. **Choose the highest-value actual KEY OS domain gap** using the full donor capability audit and existing agency workflow map.
3. **Validate scope and acceptance** against current KEY OS code, avoiding duplicate entities and features.
4. **Implement one narrow donor-derived slice** and update this roadmap after code/test evidence.
5. Keep workflow W0/W1 conditional; no workflow runtime expansion solely for architectural completeness.

This is a static source-level audit. No implementation, tests, Actions, migrations, runtime or deployment validation were performed.


## 9. Topnlab deep audit — 2026-12-11

**Audit artifact:** `docs/research/KEY_OS_TOPNLAB_DOMAIN_API_DEEP_AUDIT_2026-12-11.md`.

The deep pass classifies evidence as API-documented, manual/UI evidence, third-party implementation evidence or not established. The API materials are PDF-derived extracts stored in the third-party `nick4man/victory` repository; they are not Topnlab source and were not live-tested against the vendor.

### Findings that change implementation priorities

1. **Buyer/order domain is not a gap requiring a new aggregate.** Topnlab `order` maps to existing KEY OS lead + qualification + buyer requirement + shortlist. Keep canonical KEY OS lifecycle decisions.
2. **Owned property inventory is already represented.** Existing developers → projects → properties catalogue remains canonical.
3. **Publication is the strongest conditional domain gap.** If first-release scope includes publishing owned listings, design property-to-channel state, external listing IDs, sync health and conflict ownership before implementation.
4. **Topnlab MLS is not evidence of cross-agency inventory.** Third-party source inspection says the MLS endpoint returns the agency's own cards in MLS projection. Parser data is a separate external source and must remain provenance/freshness-aware.
5. **Provider call records are distinct from manual interactions.** API documents call direction, timestamps, answered state, links and recording path. Implement only after PBX/provider selection.
6. **Service requests are a separate family but remain conditional.** Do not create a service-case aggregate until post-sale/mortgage/legal services are explicitly in product scope.
7. **Topnlab team hierarchy is richer than current KEY OS directory foundations.** Map actual agency roles/reporting first; do not copy departments/positions wholesale.
8. **Sensitive legal-party fields must not be imported by default.** Child, signer, passport, bank and identity data require a concrete transaction purpose and dedicated access/retention controls.
9. **Topnlab report API is a menu/callback integration, not proof of a general report builder.** Existing KEY OS analytics remain canonical.
10. **Import/export remains a candidate gap.** Reuse the donor's mapping, idempotency, rate-limit and incomplete-sweep safeguards when a real migration/import source is selected.

### Revised sequence

- **T0 — Current contracts:** finish and validate lead lifecycle, qualification, property catalogue, showing/calendar/task and existing analytics. No duplicate domain entities.
- **T1 — Product-scope decision:** decide whether publication channels are first-release scope. If yes, write the narrow channel model and conflict/sync contract.
- **T2 — One selected provider integration:** only after provider selection, implement an adapter on the existing Event Core API/queue with authenticated durable receipts, idempotent upsert, sync runs, row errors and safe reconciliation.
- **T3 — Telephony:** conditional on PBX selection; call ledger + timeline projection, recording reference and retention controls.
- **T4 — Service cases and transaction documents:** only after service ownership and deal-document workflows are approved.
- **T5 — Import/export and configurable reporting:** only when a concrete source/management use case is selected.

### Explicit freeze list

No generic Topnlab process constructor, duplicate order/property/task/note/calendar/analytics subsystem, broad client-PII import, Topnlab runtime dependency, or assumption that MLS means external comps. No implementation is authorized merely by the audit.



## 10. Property publication domain design — 2026-12-11

**Design artifact:** `docs/research/KEY_OS_PROPERTY_PUBLICATION_DOMAIN_DESIGN_2026-12-11.md`.

### Source-level verification

The current branch already has:
- canonical `key_developers → key_projects → key_properties` catalogue (migration 023);
- catalogue repository and authenticated API routes for list/create/update;
- canonical `key_deals.project_id/property_id` references and booking inventory behavior (migration 025);
- property attachments through the existing private attachment subsystem (migration 034);
- catalogue, buyer matching and attachment repositories composed into Event Core runtime.

The reviewed source does **not** establish a publication/channel domain, external listing IDs, publication states, provider sync attempts, feed export endpoint or complete property-management UI. Attachment storage defaults disabled unless explicitly enabled by deployment composition.

### Architecture decision

- Keep `key_properties` as the sole canonical owned-inventory record.
- A publication is a property × channel-account relationship, not a duplicate listing/property record.
- Keep property availability/reservation/sale separate from channel publication state.
- Reuse property attachments; do not create a second media store.
- Reuse the existing background queue for provider sync; do not create a second queue or generic connector platform.
- Keep provider IDs, URL, publication status, last sync, sanitized errors and channel-specific overrides on the publication relationship.
- Provider is authoritative for external listing identity/moderation/delivery; KEY OS is authoritative for property facts, availability and deal lifecycle.
- A portal callback/webhook is a wake-up signal; fetch authoritative provider state before applying changes when supported. Incomplete fetches must never cause destructive archive/removal.

### Implementation gate

**No publication schema or adapter implementation yet.** First confirm first-release publishing scope, select one actual provider/channel, verify its API/feed contract and credentials path, define publish/pause/remove permissions and media rights, then specialize the minimal model and acceptance tests. The design intentionally excludes multi-provider framework, MLS/parser ingestion, AI content generation and bulk publishing from the first slice.

### Next immediate action

Prepare a provider-neutral required-field/media/operation checklist against the existing property catalogue. Once the actual first channel is selected, compare its requirements and decide whether any canonical property fields or attachment capabilities are genuinely missing. Do not invent a provider or implement a generic model ahead of that decision.


### Provider-neutral publication readiness checklist

Added `docs/research/KEY_OS_PROPERTY_PUBLICATION_PROVIDER_NEUTRAL_CHECKLIST_2026-12-11.md` comparing current catalogue/attachments with generic publication capability categories.

Current assessment:
- Present: canonical property identity, developer/project relation, basic unit attributes, price/currency, internal availability state, property history and property-linked private attachments.
- Partial: location normalization, content/title, media management, publisher contact, floor plan URL and sync operational primitives.
- Absent: channel accounts, per-channel publication state/overrides, external listing IDs/URLs, provider moderation/sync state, publication UI and provider export.
- Provider-dependent: taxonomy, required fields, media constraints, allowed operations, rate limits, webhook/reconciliation and moderation semantics.

No generic property-field expansion is approved. Select the first channel and map its actual contract against the checklist before changing canonical inventory or adding publication schema.


## 11. Avito selected as first publication channel — 2026-12-11

**Provider-specific design:** `docs/research/KEY_OS_AVITO_PUBLICATION_INTEGRATION_DESIGN_2026-12-11.md`.

### Architecture decision

Avito is the first channel. Its integration is **feed-first**:
- KEY OS hosts a stable HTTPS XML feed generated from canonical property + approved media + channel-specific overrides.
- Avito Autoload fetches/processes the feed on its configured schedule.
- Avito Business API is the control/observation plane: Autoload profile configuration, upload trigger, v4 upload history/current/last-successful results, category tree/fields and feed-ID ↔ Avito-item-ID mapping.
- No direct REST listing CRUD. The reviewed API reference says ordinary item API does not create/edit/remove listing content or upload photos; only a narrow direct price update is listed. KEY OS v1 will keep the feed as the only listing write path and will not use direct price mutation.
- New integration must use Autoload v4 upload status methods. Legacy v2/v3 report methods are deprecated; reviewed docs describe removal on 2027-03-08.

### Current KEY OS gaps for Avito

- Existing canonical inventory already has developer/project/property, rooms/area/floor/price/finishing/status/description and property attachments.
- No publication record, stable feed ID, Avito item ID/URL, publication state, per-item upload diagnostics or feed endpoint.
- Canonical property schema lacks explicit offer type and property type in reviewed source; address is only partially represented through project address plus building/section/unit.
- Attachment storage is disabled by default runtime composition; media ordering/cover and controlled public delivery are not established.
- Agency-vs-agent-vs-developer publisher contact and publication rights/consent are unresolved.

### Revised next steps

**A0 — Account/template discovery (blocking):** obtain target Avito professional account access, confirm Autoload eligibility for Real Estate, select exact leaf category, download current account-specific official XML template, verify live API schemas/security and perform XML-checker validation. No credentials in source/chat.

**A1 — Canonical field mapping:** agree offer type, property type, normalized address, publisher contact, price and availability mapping, description approval, photo rights/ordering. Add only domain-wide canonical fields where justified; keep Avito category mapping and overrides in provider adapter/publication.

**A2 — Minimal publication persistence:** one property × Avito account relationship with immutable feed ID, provider state, external Avito item ID/URL, channel overrides, submitted revision/hash and last-known sync result. Confirm existing queue attempt history before adding any publication-specific attempt table.

**A3 — Feed renderer/endpoint:** deterministic streaming XML, stable opaque URL, account isolation, no partial/truncated feed, versioned category mapping, tests and safe feed failure behavior.

**A4 — Business API control plane:** secure token cache, profile configuration, manual trigger with rate limit, v4 upload status polling and item-level error mapping. No legacy report endpoints and no second worker/queue.

**A5 — Operator UI and acceptance:** preview/validation, explicit publish approval, per-item status/error, external URL, pause/remove confirmation, and tests for partial uploads, retries, malformed XML, token expiry, 429, ambiguous response and removal.

Implementation remains gated. The provider-specific design is not authorization to create migrations until A0 and A1 are completed.


## 12. Avito publication — selected, explicitly deferred

Avito remains the selected first external publication channel, but the owner has decided that the integration will be added later. The provider-specific design in `docs/research/KEY_OS_AVITO_PUBLICATION_INTEGRATION_DESIGN_2026-12-11.md` is retained as future reference only.

**Current disposition: `DEFERRED`.**
- No Avito account onboarding, credential setup, XML feed, provider adapter, publication schema, UI or migrations in the current implementation sequence.
- Do not let Avito block the core CRM / transaction lifecycle work.
- Reopen only when the owner explicitly prioritizes publication integration and provides access to the target professional account/template.
- Keep the existing canonical property catalogue clean; do not add Avito-only property fields in advance.

## 13. Next active domain slice — booking to signed-contract lifecycle

Audit: `docs/research/KEY_OS_BOOKING_TRANSACTION_LIFECYCLE_AUDIT_2026-12-11.md`.

The current candidate has a booking-born immutable `key_deals` identity and atomically reserves canonical inventory. It does not record signed-contract confirmation or a post-booking transaction lifecycle. Owner-confirmed semantics are explicit: **booking is not contract signature; `won` only after a confirmed signed contract.**

### Decisions to preserve
- Keep one canonical deal identity; do not create a second reservation/transaction aggregate.
- Keep the buyer lead funnel separate from post-booking transaction outcome.
- Treat booking/inventory reservation, signed-contract confirmation, legal completion and Finance cash/commission events as distinct facts.
- Do not infer `won` from booking, property reservation, file upload alone or commission receipt.
- Signed-contract confirmation requires an authorized actor and evidence reference.
- Cancellation/expiry and inventory release remain out of scope until the full policy is approved.

### Next sequence
1. Inspect the existing attachment boundary and determine whether it can securely link signed-contract evidence to the canonical deal.
2. Inspect audit/event primitives and the immutable booking row contract; choose the smallest append-only lifecycle fact/read model without turning generic audit into business state.
3. Define the signed-contract confirmation command, authorization, idempotency and evidence requirements.
4. Implement one vertical slice only after the domain contract is settled: booked → contract pending → signed contract confirmed → `won` projection.
5. Add UI to the existing deal/record workspace, not a second pipeline.
6. Keep cancellation, expiry, aftercare/service cases and advanced milestone automation deferred pending explicit policy.

This is the active workstream. No schema or runtime changes are authorized by the audit alone.


### D1 source check completed — existing deal attachments

Migration 034 and `crm-attachment-repository.mjs` already support attachments linked to `deal`, with role-aware access, storage/scan states and append-only attachment audit. Reuse this. Do not create a second document store.

The attachment's `verified_at` / scan state is technical upload verification, **not** legal confirmation that the required parties signed the contract. The next design step is a narrow signed-contract confirmation fact/command referencing an available deal attachment, with explicit authorized verifier and idempotency. See section 10 of the booking/transaction lifecycle audit.


## 14. Corrected active slice — evidence-backed contract signature

Design: `docs/research/KEY_OS_DEAL_SIGNED_CONTRACT_CONFIRMATION_DESIGN_2026-12-11.md`.

A deeper exact-path inspection found that the lifecycle was already implemented:
- migration 026 creates append-only `key_deal_lifecycle_events` and seeds `booking_confirmed`;
- `deal-lifecycle-repository.mjs` enforces transitions;
- `crm-http.mjs` exposes the lifecycle route;
- `first-slice-crm-runtime.mjs` composes the repository;
- existing lifecycle includes `contract_signed`, `registration`, `completed`, `cancelled`.

**Do not create a second lifecycle table or aggregate.** The actual gap is that generic transition to `contract_signed` does not require signed-document evidence or signed date.

### Approved design direction (implementation still pending)
1. Extend existing lifecycle event with signed evidence attachment reference and signed date, constrained to `contract_signed`.
2. Extend existing transition command and HTTP payload; require same-deal attachment in `available` state with clean scan.
3. Add explicit `deal.contract.confirm_signed` authorization callback, default deny; recommended first release permission: manager-only.
4. Prevent soft deletion of an attachment referenced by a signed-contract event.
5. Define derived `won` at `contract_signed` and later operational stages; booking, preparation and mortgage approval are not won. `completed` remains final operational completion, not the first won moment.
6. Update existing Sales Analytics to expose/count won from contract_signed onward; preserve completed as separate final completion metric.
7. Add repository, API, attachment retention, analytics and PostgreSQL acceptance tests.

### Implementation sequence
- D0: owner confirms who may attest signature (recommended manager-only first release).
- D1: implement forward migration after attachment schema; preserve existing append-only lifecycle.
- D2: extend lifecycle repository + permission composition + HTTP validation.
- D3: block deletion of referenced evidence.
- D4: update existing Sales Analytics and deal timeline/action.
- D5: run unit + PostgreSQL 16 + browser/runtime acceptance.

The previous section 13 D1 note remains true: deal attachments already exist and must be reused. The earlier booking lifecycle audit incorrectly said lifecycle did not exist; that statement is superseded by the corrected design and correction appended to that audit. No code or migration has been changed in this slice yet.


## 15. Owner decision — AI-assisted contract review before manager confirmation

The owner approved the operating rule: **agent uploads → AI reviews → manager confirms**. This supersedes the earlier design that only required a manager to inspect an uploaded attachment.

Detailed design: `docs/research/KEY_OS_DEAL_SIGNED_CONTRACT_CONFIRMATION_DESIGN_2026-12-11.md`, section 13.

### Target workflow
1. Agent uploads contract in existing deal attachments.
2. Existing technical security/malware scan runs first. `available` means technically clean, not legally valid or signed.
3. After clean scan, enqueue AI document review through the existing `key_background_jobs` queue.
4. AI returns structured findings, document type, completeness/readability, visible signature/date markers, deal-field mismatches and page references. AI does not make legal decisions.
5. Manager reviews original file and AI findings, then confirms or returns for correction.
6. Only manager's authorized, idempotent command appends `contract_signed` to existing `key_deal_lifecycle_events`. This is the first `won` point.

### Source-grounded implementation constraints
- Migration 034 already stores technical scan fields (`scan_result`, `scanned_at`) and append-only attachment audit; do not overload these fields with AI/legal semantics.
- No AI/OCR document review service or persisted AI review result was found in the inspected server source.
- Existing background queue supports idempotent jobs, retries, leases and recovery, but current worker handlers are only `system.noop.v1` and `calendar.meeting_reminder.v1`. Add one specialized document-review handler; do not create another queue.
- A narrow attachment-linked AI review record is justified to store result, status, content hash, model/schema provenance and review history. Do not create a contract aggregate, separate document store, generic AI platform or separate workflow.
- Agent may upload and view review findings within deal scope but cannot approve or mark won. Only manager with explicit `deal.contract.confirm_signed` may confirm.
- AI result is advisory. It cannot append lifecycle events, change deal outcome, call tools or autonomously reject a deal. Warnings require manager acknowledgement. Failed/unreadable/unsupported review cannot silently pass.
- Contracts contain sensitive personal/financial data. Provider selection, data-processing terms, retention, no-training guarantee, processing region and security review are mandatory before any real customer contract is sent to a model. No provider has been selected.

### Revised delivery order
- **D0 — Provider/privacy gate:** choose approved private/contractually safe AI provider; define minimal structured output schema and retention.
- **D1 — Review persistence:** add the narrow attachment-linked review record and enqueue after existing clean scan.
- **D2 — Worker:** register `crm.attachment.document_review.v1` in the existing worker with storage/provider adapters, idempotency and retry tests.
- **D3 — Manager UX:** show original document and AI findings in existing deal page; add manager confirm/return-for-correction actions.
- **D4 — Lifecycle enforcement:** require same attachment + content hash + completed AI review + signed date + manager permission before `contract_signed`.
- **D5 — Evidence retention and analytics:** prevent deletion of referenced evidence; derive `won` from `contract_signed` onward in existing Sales Analytics.
- **D6 — Acceptance:** unit, PostgreSQL, worker lease/retry, security/privacy, provider contract and browser tests.

**Current status:** domain flow approved; design documented; no code, migration, AI provider or production processing has been added. Do not send live customer contracts to an unapproved provider.

## Signed-contract V1 scope correction and implementation checkpoint (2026-12-11)

**Owner decision:** AI/OCR/LLM document review is deferred. This section supersedes earlier roadmap text that made AI review a required V1 step. Keep the workflow manual and minimal: agent uploads the contract; manager reviews the original document; manager confirms signing; only then does the existing deal lifecycle reach `contract_signed` and derived outcome `won`.

### Existing source findings

- Existing `key_deal_lifecycle_events` and `deal-lifecycle-repository.mjs` are the canonical lifecycle mechanism. No new contract aggregate, lifecycle table, document store or endpoint is justified.
- Existing lifecycle command previously allowed `contract_signed` without evidence and without a separate manager-only action permission.
- Existing attachment table/API supports deal-linked private attachments. `available` is constrained by SHA-256, `scan_result='clean'` and `scanned_at`.
- Critical gap: current `completeUpload` verifies object size and moves uploads to `quarantined`; no scanner worker/adapter or source path promoting files to `available` was found in the candidate tree. Do not bypass quarantine or mark files clean manually.
- Local Admin has a deal lifecycle panel but no attachment upload/list/download UI. Add upload and manual review controls inside the existing deal page only after a trusted clean-scan path is established.

### Source changes now present on the feature branch

- Migration `056_deal_signed_contract_evidence.sql` adds `evidence_attachment_id` and `signed_at` to the existing append-only lifecycle event, with NOT VALID FK/check constraints so historical rows are not rewritten while new writes are constrained.
- Existing lifecycle repository now requires an evidence attachment and signed timestamp for `contract_signed`, checks that the attachment belongs to the same deal and is `available`, and compares evidence/date during idempotency replay.
- Named permission `deal.contract.confirm_signed` is manager-only and wired through the existing authorization runtime; the repository fails closed if the permission callback is absent or denies.
- Lifecycle HTTP payload validates evidence/date and rejects these fields on unrelated transitions.
- Attachment deletion rejects soft deletion of evidence referenced by a signed lifecycle event.
- Added HTTP payload and PostgreSQL acceptance test source for manager-only confirmation, idempotency and evidence retention.

### Remaining gates

1. Reconcile current source for correctness and syntax; add/adjust focused repository tests.
2. Establish the existing attachment security scan path or implement only the smallest trusted scanner adapter. Until then, the upload cannot become manager-reviewable through the normal `available` download path.
3. Add upload/list/download and manager confirmation UI to the existing deal record page; agents must not see a signing-confirmation action.
4. Update existing Sales Analytics to expose `won` from `contract_signed` onward, keeping `completed` as a separate operational completion metric.
5. Run unit and PostgreSQL acceptance, then browser acceptance. None has been run for this checkpoint.

**Status:** backend source implementation in progress; migration not applied; attachment scan and UI gates remain open; no production readiness claimed. AI review remains deferred until real usage demonstrates a concrete workload or error problem.

## Signed-contract outcome and minimum V1 reconciliation (2026-12-11)

- Reconciled the existing attachment endpoints: list, upload intent, upload completion, download and deletion are already exposed by Event Core. No duplicate attachment API or document workspace is needed.
- The upload completion path verifies object size and sets `quarantined`; it does not calculate/store the SHA-256 digest or run a trusted malware scanner. The schema only permits `available` when SHA-256, `scan_result='clean'` and `scanned_at` are present. No source worker/adapter was found that establishes those values. Thus normal manager download/review is blocked until the existing attachment security gate is completed.
- The Local Admin deal page still has no attachment list/upload/download controls and no manager signing-confirmation form. Add these inside the existing deal page after the technical scan gate exists; do not build a second document workspace.
- Added signed-contract evidence to the existing append-only lifecycle event (migration 056), manager-only action permission, same-deal available-attachment validation, signed date, idempotency comparison and retention guard. Source implementation remains unverified; migration unapplied.
- **Sales outcome correction implemented in source:** `won_deals` / `leads_won` and per-agent `won` now derive from the presence of the manager-confirmed `contract_signed` event by period end. `completed_deals` remains a separate later operational lifecycle state. A later registration/completion does not erase the signed-contract milestone. No new status or aggregate.
- Added focused source-level test assertions for the SQL milestone and zero-row fallback. Tests were not run.
- AI/OCR/LLM review remains deferred. V1 is manual manager review; AI is reconsidered only if real usage demonstrates a concrete problem.
- **Next bounded work:** (1) verify or implement the smallest trusted attachment malware-scan/hash path; (2) add the minimal upload/list/download and manager confirmation UI in the existing deal page; (3) run unit/PostgreSQL/browser acceptance. Do not expand lifecycle cancellation/amendment policy, generic workflows or AI document review in this slice.

**Verification:** source fetched back from GitHub and statically inspected; no tests, Actions, PostgreSQL, browser, migration or deployment run. PR #151 remains draft/open and is not production-ready.

### Authorization hardening follow-up

Idempotent lifecycle replay now rechecks current deal scope before returning an existing event. Replaying a prior `contract_signed` confirmation also rechecks the caller's current manager role and named action permission; an old idempotency key cannot be used to bypass a role/assignment change. Signed timestamp validation also rejects impossible calendar dates. Added PostgreSQL acceptance assertion source for role downgrade/replay denial. Tests remain unrun.


### Owner correction — high-level buyer funnel (2026-12-12)

This correction supersedes the earlier proposed eight-stage dictionary above for product direction:

`Заявка → Квалификация (КЭВ + финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`

- Qualification and financial qualification are one combined process; КЭВ is part of discovery, not a separate CRM stage/entity.
- Meeting/showing is the key funnel stage and the primary conversion milestone to design and measure.
- Selection, presentation, objections and comparison are activities/substeps unless a separately approved operational need justifies a persisted stage.
- Booking is not commercial `won`; signed contract remains the owner-confirmed won criterion.
- The eight-stage proposal remains historical design input only. It is not an approved enum or permission to implement status/stage mutations, Kanban drag/drop, migrations or automation.

D-INT-06 remains partially approved: conceptual dimensions and this high-level funnel are approved for product design, while exact field/enum dictionary, stage criteria, transitions, reasons, permissions and legacy mapping remain gated. See the restored decision brief and the showing-process audit for the current evidence.

## Current-main port — financial qualification UI copy (2026-12-15)

The approved copy-only UI clarification is present in current main at `apps/local-admin/public/app.js`, `renderBuyerMatchingPanel`, commits `7c3ed3e0a20f784ddc50bdafc3b33577b0d9a79f` and `33e7a2cbf0d95ddf7b6082aeb60d0c2ce1d57e60`. The PR #151 `app.js` is a materially different, much larger renderer; it was not copied over main. The approved text intent was adapted to the current-main implementation while preserving field names, request payload, buyer-matching endpoint, persistence, matching logic and schema.

This does not approve the broader financial qualification model. No budget/income thresholds, readiness score, new fields/aggregate, API, workflow or automation were added. Tests and Actions were not run; no runtime acceptance is claimed.

## Current-main notification and calendar reminder availability correction — 2026-12-24

The earlier roadmap status that the inbox, calendar, workflow notifications and meeting reminder engine "exist in candidate source" is a source inventory statement, not current-main product availability. Current source inspection establishes the following:

- `background-worker.mjs` registers `calendar.meeting_reminder.v1`; its handler revalidates the event/attendee and idempotently inserts an in-app reminder row. This is a handler implementation, not proof of a usable calendar reminder flow.
- The handler depends on `key_calendar_events`, `key_calendar_event_attendees` and `key_calendar_reminder_notifications`. Calendar migrations 035 and 036 remain deferred outside the active 001–025 manifest.
- Current `first-slice-crm-runtime.mjs` does not compose the calendar repository or `crm-notification-repository.mjs`; current `crm-http.mjs` exposes no calendar or notification route family.
- Current Local Admin BFF and app.js expose no calendar/notification route or UI. The notification repository and reminder handler remain source artifacts, not a current user-facing inbox.
- The handler creates only an in-app database record. No email, push or external notification provider is wired. Worker process supervision, PostgreSQL acceptance and browser delivery acceptance remain unverified.
- Generic workflow trigger-dispatch and execution handlers remain absent; the recurring scheduler does not deliver workflow waits or dispatch the outbox.

**Correct current-main status:** background queue/worker source exists; meeting-reminder handler is registered in worker source but its schema prerequisites and calendar producer are not active; notification inbox/read-receipt API/UI is not mounted; external notification delivery is not implemented; generic workflow automation remains NOT_OPERATIONAL / NOT_ACCEPTED.

This correction supersedes any implication that a candidate-branch inbox/calendar/reminder inventory is a usable current-main capability. No source, schema, route, UI, test, Actions, database, migration, worker, scheduler, provider, email, push or deployment was changed or executed.


## Current-main correction — notification inbox and reminder availability — 2026-12-24

The historical automation checkpoint above states that task-overdue and first-response SLA notifications are implemented in an existing inbox. That statement is not current-main availability evidence.

- `crm-notification-repository.mjs` is source-present but not composed into the active first-slice runtime; Event Core CRM HTTP and Local Admin BFF/app expose no notification route or inbox UI.
- The repository queries notification/calendar/workflow tables not in active manifest 001–025. Calendar event/attendee and reminder tables are deferred (035/036); workflow notification schema is deferred (032); `key_notification_receipts` is not defined by the active migration set.
- The `calendar.meeting_reminder.v1` handler is registered in worker source, but its required calendar tables are deferred, the calendar event producer/runtime is not composed, and the handler only inserts an in-app row. No email/push/provider delivery exists.
- Thus the historical "already solved by fixed SLA/calendar behavior" statement must not be used to claim an available user-facing inbox or reminders. Treat these as dormant source/proposal until a complete schema → producer → worker → route/BFF/UI path is accepted.
- The worker/scheduler are separate entrypoints without package start scripts or accepted supervision; no process was started. Tests, Actions, PostgreSQL, browser and deployment remain NOT_RUN.

This dated correction preserves the historical design decision against duplicate workflows while correcting current availability. It does not authorize a new notification subsystem or any source/schema change.

## Current-main workflow producer correction — 2026-12-24 (G125)

The earlier candidate implementation note that all five registered triggers were wired to the transactional outbox is **not current-main evidence**. Current source re-read confirms the domain repositories write audit rows, but `manual-lead-repository.mjs`, `crm-repository.mjs` and `lead-assignment-repository.mjs` do not call `appendAuditOccurrence` / `appendFromAuditEvent`. The only additional source call site is `crm-showing-feedback-repository.mjs`, which is not composed in the current first-slice runtime and requires deferred migrations 040/064. Outbox `enqueuePending` has no current runtime caller; worker has no trigger-dispatch or execute handler. Treat the earlier "wired all five" statement as candidate-snapshot provenance only. Current status: **AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED / DISPATCH_NOT_OPERATIONAL**. Active manifest remains 001–025. No tests or runtime operations were run.


## Current-main import/export and data portability status — 2026-12-24

Section K remains a future capability proposal, not current implementation. Current-main inspection found no general CRM CSV/XLSX import/export route, BFF allowlist, UI, export job, generated-file download, field/row policy, import staging/preview/deduplication/merge/error-report/commit flow or provenance receipt.

Existing scoped CRM list endpoints are ordinary operational reads, not an export product. The Tochka bank-statement import pipeline is finance-specific source/draft material and is not mounted; attachment download is a separate dormant candidate subsystem. Neither satisfies general CRM import/export.

The external `responsible_id` consumer worksheet remains a blank collection template; BI, scheduled report, spreadsheet, integration, ad-hoc SQL and operator consumers outside the repository have not been verified. SEC-07 legacy CRM migration remains unaudited without an approved source dataset or mapping.

**Correct status:** NOT_IMPLEMENTED / NO CURRENT ROUTE OR UI / EXTERNAL CONSUMERS NOT_AUDITED. Preserve the donor design as future guidance; do not infer bulk export, import or data portability from list endpoints, bank statement ingestion or attachment source. No source, schema, route, BFF, UI, permission, import/export operation, test, Actions, database, migration or deployment was changed or executed.

## Current-main import/export and data-portability reconciliation — 2026-12-24 (G127)

**Current result:** OPS-05 remains **MISSING in the current first-slice API/BFF/UI**. No general CRM import/export implementation is established in the inspected Event Core and Local Admin source.

- Event Core `crm-http.mjs` exposes the current CRM route families for principal/agents, leads, tasks, contacts/catalogue and buyer matching/shortlist. No CSV/XLSX import, export job, file-generation, bulk mutation, data-package or portability route exists in this handler.
- Local Admin `src/event-core-auth-proxy.mjs` has 15 explicit CRM route patterns. None is import/export or attachment download. The proxy parses upstream responses as JSON and has a bounded 262,144-byte response limit; it is not a binary/streaming export transport.
- Local Admin `public/app.js` contains no import/export workflow, CSV/XLSX controls or export UI. The local demo API's leads/tasks/events/audit endpoints return paginated JSON; they are not file export endpoints. The authenticated proxy mode does not turn the demo JSON store into a canonical data export.
- No CSV parser, spreadsheet import pipeline, staging/preview/field mapping, duplicate review/merge queue, row-error report, import job history, idempotent batch commit or rollback/replay workflow was found in the inspected app source.
- The attachment validator accepts XLSX as an attachment file type, but that is content validation only; it does not parse spreadsheet rows or import CRM records.
- `crm-attachment-repository.mjs::createDownload` is a narrow source primitive: it checks parent scope and `available` state, asks a storage adapter for a short-lived URL and writes a `download_authorized` audit row. It is not constructed by current `first-slice-crm-runtime.mjs`, has no current CRM HTTP route or Local Admin BFF allowlist entry, and the S3-compatible adapter is disabled by default. It is not a current user-facing download endpoint and is not a general export facility.
- The current form webhook ingress is a provider-specific single-submission path; it is not a CSV/bulk import pipeline. The property catalogue's CRUD/search API is not a Yandex Realty/feed importer.
- Infrastructure design §9 describes provider portability through containerized services, standard PostgreSQL/migrations and an S3-compatible adapter; the backup design also recommends an independent copy/export outside the hosting provider. These are architecture/operational design constraints, not an implemented user-level export, restore or exit workflow. No recovery/portability drill is evidenced here.

### Authorization, privacy and provenance gates

A future import/export capability must not be implemented as unrestricted SQL or raw database dump:

1. Name the first real source and business purpose. Define canonical external IDs, mapping/versioning, staging, preview, validation, duplicate detection, idempotent commit and row-level error/replay semantics. Existing contact identity collisions require explicit review; never auto-merge contacts or silently attach imported leads to an existing identity.
2. Export must apply the same server-side row scope and field projection as normal reads (agent assignment scope vs manager scope), with explicit allowlisted datasets and fields. Do not expose `raw_metadata`, credentials, session material, storage keys, private URLs or unrestricted audit payloads.
3. Record who imported/exported, scope, selected fields, time, source/job identity and result; protect generated artifacts with short-lived access, access audit, encryption and approved retention/deletion.
4. Free-text fields and native PII projections still need explicit classification; no general retention/legal-hold/export/erasure policy is approved. Do not infer consent or lawful basis from a user-visible export control.
5. The legacy `responsible_id` external-consumer inventory (BI, spreadsheets, scheduled reports, integrations and operator SQL) remains a separate unresolved compatibility gate. The absence of an in-product exporter does not prove there are no external consumers.

**Disposition:** KEEP donor/roadmap materials as future design references; classify OPS-05 as **MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED**. Do not add a generic ETL platform, bulk importer or raw export during inventory. Static source/document review only; no source, schema, route, UI, data, provider or policy changed. No tests, Actions, runtime, browser, database, migration, import, export or deployment was run.
