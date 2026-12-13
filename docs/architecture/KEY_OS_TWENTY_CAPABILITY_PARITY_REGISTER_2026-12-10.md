# KEY OS — Twenty capability parity register

**Дата:** 2026-12-10  
**Статус:** INTERNAL / WORKING REGISTER  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`  
**Источник Twenty:** `nivsuvorov-wq/Agency-twenty`, ветка `c--fix-relation-table-widget-filtering`, snapshot commit `1ca276b12198f7c5c00dfce471c5391eb543cf88`.

## 1. Назначение

Этот реестр фиксирует не перечень функций «когда-нибудь», а соответствие между конкретными механизмами Twenty и текущими компонентами KEY OS. Twenty используется как источник проверенных инженерных решений и UX-паттернов. KEY OS сохраняет собственную модель данных, бизнес-правила агентства, авторизацию и runtime.

Не переносить код механически. Для каждой возможности обязательны:
1. источник в Twenty (конкретные файлы и поведение);
2. существующий компонент KEY OS;
3. выявленный разрыв;
4. адаптация под одно агентство и real-estate домен;
5. серверные инварианты и acceptance tests;
6. проверка лицензии и зависимостей до копирования исходников.

## 2. Подтверждённая карта возможностей

| Область | Twenty: подтверждённый механизм | KEY OS: найденная основа | Оценка |
|---|---|---|---|
| Views | Views, ViewFields, ViewFilters, ViewFilterGroups, ViewSorts, ViewGroups; отдельные CRUD операции и frontend hooks | `crm-saved-view-repository.mjs`, `022_crm_saved_views.sql`, `044_crm_saved_view_defaults.sql`; сохраняются table/kanban/calendar (с ограничениями по объектам), columns, pinnedColumns, sorts, flat/nested filters, groupBy; единый URL-state adapter использует `crmWorkspace`, `crmEntity`, `crmSavedView`, `crmSelectedRecord`, а legacy `crmView`/`crmRecord` и `crmObject`/`crmObjectView`/`crmObjectRecord` остаются читаемыми; direct entry и popstate восстанавливают выбранное представление и запись для leads/contacts/tasks/deals; unsaved lead workspace snapshot сохраняет query/status/sort/filter logic/filters/columns/grouping и возвращается при back/forward без перезаписи явного URL saved view; defaults с ownership/role checks и приоритетом URL → personal → team → standard | Согласованность проверена статически по исходникам; runtime и браузерная навигация не проверялись |
| Nested filters | Рекурсивные filter groups с AND/OR и вложенными группами; перестановка условий и групп | `crm-filter-group.mjs` нормализует дерево с лимитами глубины 4, групп 16 и условий 32; SQL compiler применяет recursive groups с параметризованными значениями и внешним record scope; Local Admin поддерживает создание/удаление групп до четырёх уровней, AND/OR на каждом уровне, перестановку соседних групп и условий, динамические операторы по типу поля; UI caps согласованы с backend | Реализация подтверждена статическим чтением исходников; runtime и UX acceptance не проверялись |
| Sorting | Несколько ViewSorts с позициями; отдельное хранение и обновление | До 3 sorts в JSON definition | Базовая функциональность есть; порядок/перестановка и UX отдельно не подтверждены |
| Columns | ViewFields и ViewFieldGroups; видимые/скрытые поля и группы | columns и pinnedColumns в JSON; сервер возвращает custom_fields, но полноценный общий view-field model не подтверждён | Частично покрыто |
| Grouping | ViewGroups, позиции групп, side effects и управление группами | Один groupBy в saved definition; scope repository агрегирует группы по одному полю | Базовая группировка есть |
| Object metadata | Metadata-driven objects, fields, relations, indexes, search metadata; миграционный pipeline создаёт workspace schema | `object-field-metadata-repository.mjs`, metadata SQL и custom-field values; статические доменные таблицы остаются каноническими | Частично покрыто; не переносить динамический DDL без отдельного решения |
| Relations | Relation metadata; физический FK для MANY_TO_ONE, обратная ONE_TO_MANY сторона; отдельные relation UI flows | Специализированные таблицы и repositories: leads, contacts, deals, catalog, buyer matching, relation scope | Сохранять доменную модель KEY OS; заимствовать UI/validation patterns |
| Permissions | Role, object-level, field-level; row-level predicates/groups. В исследованном исходнике RLS помечен Enterprise и entitlement-gated | Собственный trusted principal, role checks и scoped repositories; агент/руководитель; field visibility для custom fields | Не копировать RLS как зависимость; сохранить собственную серверную авторизацию |
| Record UI | Общий object-record UI: table/kanban/calendar; Page Layout и widgets | Event Core backend содержит CRM repositories и API; в текущем candidate tree отдельный полноценный Twenty-style React object-record frontend не подтверждён | Требует отдельного frontend этапа |
| Calendar / tasks | Отдельные calendar/task модули, views и event-related workflows | KEY OS calendar repository, calendar events, tasks, reminders, notifications | Собственная реализация уже специализирована; сравнивать точечно |
| Background automation | Twenty worker/queue stack с Redis/BullMQ в Compose | PostgreSQL durable job queue, scheduler, allowlisted handlers | Разные инфраструктурные решения; сохранять PostgreSQL-first, переносить идеи жизненного цикла/UX, а не стек очереди |

## 3. Источники в Twenty, просмотренные для этого сравнения

- `docs/architecture/01-system-overview.md` — monorepo, server/frontend/engine/modules и worker.
- `docs/architecture/03-records-fields-and-relations.md` — metadata-driven schema, field types, relations, indexes и search.
- `docs/architecture/05-permissions-and-record-ui.md` — role/object/field/row-level permissions, object-record index и page layouts.
- `packages/twenty-front/src/modules/views/schemas/urlRecursiveFilterGroupSchema.ts` — рекурсивная структура filter group: operator, filters, groups.
- `packages/twenty-front/src/modules/views/graphql/fragments/viewFilterFragment.ts` — filter связан с field metadata, operand, value, group, position и relation target.
- `packages/twenty-front/src/modules/views/graphql/fragments/viewFilterGroupFragment.ts` — parent group, logical operator, position, view.
- `packages/twenty-front/src/modules/views/hooks/useApplyCurrentViewFilterGroupsToCurrentRecordFilterGroups.ts` и соседние hooks — применение сохранённых filter groups к активному record query.
- `packages/twenty-front/src/modules/views/graphql/mutations/createViewFilterGroup.ts`, `updateViewFilterGroup.ts`, `deleteViewFilterGroup.ts` — отдельный lifecycle filter groups.

Эти файлы подтверждают структуру механизма, но не означают, что весь Twenty view engine уже перенесён или запущен в KEY OS.

## 4. Приоритетный разрыв: вложенные фильтры

### Текущее состояние KEY OS

В `crm-saved-view-repository.mjs` definition допускает:
- до 8 плоских фильтров;
- один общий `filterLogic: and | or`;
- операции `eq`, `contains`, `empty`, `not_empty`;
- до 3 сортировок;
- список columns и pinnedColumns;
- один groupBy.

Ранее `crm-record-scope-repository.mjs` поддерживал только плоский набор `filters` + `filterLogic`. На текущем implementation checkpoint добавлены recursive `filterGroups`, bounded normalizer, parameterized SQL compiler и подключение к `/api/crm/records/:objectKey` и saved views для `contacts`, `tasks`, `deals`. Legacy flat filters сохранены. Runtime acceptance пока не подтверждён.

Пример выражения, которое плоский фильтр KEY OS сейчас не может однозначно представить:

```text
(status = "qualified" AND (source = "avito" OR source = "cian"))
OR
(status = "in_progress" AND responsible_user_id = current_user)
```

### Реализованный контракт KEY OS (backend checkpoint)

Поле `filterGroups` добавлено в saved view definition для metadata-backed object views (`contacts`, `tasks`, `deals`). Пример:

```json
{
  "filterGroups": {
    "operator": "OR",
    "filters": [
      {"field":"status","op":"eq","value":"qualified"}
    ],
    "groups": [
      {
        "operator":"AND",
        "filters":[
          {"field":"source","op":"eq","value":"avito"},
          {"field":"responsible_user_id","op":"eq","value":"current_user"}
        ],
        "groups":[]
      }
    ]
  }
}
```

Контрактные ограничения для первой версии:
- root и вложенная группа используют только AND/OR;
- максимум 4 уровня вложенности;
- максимум 32 filter nodes на всё дерево;
- максимум 16 групп;
- пустые группы отклоняются, если они не являются root;
- разрешены только поля из server-side allowlist конкретного objectKey и активные custom fields, доступные текущей роли;
- значения параметров передаются bind parameters; field names/SQL expressions берутся только из серверной allowlist;
- scope пользователя/агента всегда остаётся внешним обязательным AND и не может быть переопределён фильтром клиента;
- старые `filters` + `filterLogic` продолжают работать; при сохранении старого payload не требуется миграция данных;
- если одновременно присутствуют legacy filters и filterGroups, API должен применять одно явно определённое правило нормализации, не объединять их неявно.

### Implementation checkpoint и оставшаяся работа

1. Готово: `crm-filter-group.mjs` — bounded recursive normalizer и базовые unit tests.
2. Готово: `crm-filter-group-sql.mjs` — SQL compiler с bind parameters и server-owned field map.
3. Готово: `crm-record-scope-repository.mjs` — применение nested filters в обязательном AND с trusted record scope.
4. Готово: `crm-saved-view-repository.mjs` и `crm-http.mjs` — сохранение и применение `filterGroups` для `contacts`, `tasks`, `deals`.
5. Добавлены unit tests для SQL compiler, saved views и record scope. Они добавлены в `tests/*.test.mjs`, но в этой сессии не запускались.
6. Следующее: проверить legacy lead list path и отдельно решить, как подключать nested filters к lead views, не обходя `leadRepository` ownership predicates.
7. Добавить PostgreSQL acceptance: вложенные AND/OR, глубина/лимиты, custom-field visibility, SQL injection attempts, agent/manager scope и legacy compatibility.
8. После backend acceptance перенести UX-паттерны Twenty: добавление/удаление групп, изменение AND/OR, перемещение условий и сохранение view.

## 5. Принцип безопасности и доменной адаптации

- Никогда не переносить row-level access control из UI. KEY OS access scope вычисляется сервером независимо от фильтров.
- Не считать Enterprise RLS Twenty доступным в Community/self-hosted варианте: исследованный код помечает соответствующие row-level permission services как Enterprise и проверяет entitlement.
- Не переносить workspace-per-tenant schema: текущее owner-решение KEY OS — одно агентство; канонические business tables и trusted principal остаются собственными.
- Не превращать custom fields в замену отдельным сущностям недвижимости, собственников, покупателей, подборов, бронирований, сделок и комиссий.
- Для связей с собственной историей/атрибутами использовать отдельные доменные сущности, а не универсальный relation field без проверки кардинальности.

## 6. Следующий implementation slice

**Следующий slice:** запустить unit и PostgreSQL acceptance в поддерживаемом runtime, исправить выявленные дефекты; затем исследовать lead list path. Не считать текущий backend checkpoint готовым к production до прохождения acceptance.

**Acceptance gate:** все старые saved views читаются без изменения; новые nested filters дают ожидаемую логику; ни одна комбинация фильтров не расширяет доступ к чужим записям; SQL identifiers не берутся из client payload; PostgreSQL acceptance проходит на disposable schema.

## 7. Что этот документ не утверждает

- Что Twenty полностью runtime-tested или что его лицензия разрешает любой способ распространения KEY OS.
- Что recursive filter groups прошли runtime или PostgreSQL acceptance; тесты добавлены, но пока не выполнены.
- Что все упомянутые возможности Twenty включены в любой edition или self-hosted конфигурации.
- Что текущие PostgreSQL migrations или deployment разрешены.
- Что acceptance tests пройдены: это следующий обязательный gate.

## 8. Validation checkpoint — 2026-12-10

- A source integrity review found duplicated trailing fragments after the closing brace of `crm-record-scope-repository.mjs`. The fragments were removed; the committed module now ends at its single module closure.
- The task record-scope assertion was corrected to check the actual mandatory agent predicate: `r.assigned_to = principal OR l.responsible_user_id = principal`.
- Added an explicit manager-scope test: manager authorization remains an outer mandatory AND when the recursive filter root uses OR.
- A local isolated Node test run against scratch copies of the validator, SQL compiler and record-scope repository passed **19/19 tests** (6 compiler, 10 normalizer, 3 record-scope). This did not execute the saved-view repository tests or PostgreSQL acceptance and is not a full repository test run.
- GitHub Actions for the current PR head continue to report failures. The latest source-tree workflow run completed in approximately five seconds; job-step retrieval returned no steps and the job-log endpoint returned no log artifact. Therefore the available GitHub evidence does not identify a code-level failure or prove that test commands actually ran.
- Do not mark the recursive-filter feature production-ready until the complete `npm test` suite and guarded PostgreSQL 16 acceptance run successfully on an actual runner.

### Follow-up test review

- Static review found and corrected malformed regular expressions in the manager-scope test mock/assertion; the task-scope assertion was de-duplicated. The test file now contains six record-scope/saved-view cases, six SQL compiler cases, and ten normalizer cases (22 total).
- The earlier 19/19 isolated test result predates the additional manager-scope case and these regex corrections. The current 22-case set has **not** been executed end-to-end in this environment.
- GitHub Actions check runs for the latest reviewed source commit failed within roughly 2–4 seconds of starting. Each failed check had one annotation, but the available connector returned no step summaries and no downloadable job logs (404). This is consistent with a failure before normal step execution, but the exact runner/setup cause is not available; do not attribute it to the source code without the annotation/log detail.
- Next validation must obtain the GitHub check-run annotation or a working runner log, then execute the complete server unit suite and guarded PostgreSQL 16 acceptance. No migrations or deployment are authorized by this checkpoint.


## CRM workspace context preservation (2026-12-11)
- Lead workspace in-memory snapshots now include the selected lead and active record tab in addition to query, status, sorting, filters, columns, pinned columns and grouping.
- Entering a related generic object preserves the current lead workspace snapshot; opening a related lead preserves the active generic-object snapshot. Returning through the existing URL/popstate restoration path can therefore restore the prior workspace context without adding localStorage or a second persistence layer.
- Global-search navigation to contacts/tasks/deals now snapshots the previous lead/object workspace, writes the canonical object deep link, and uses the shared object-list loader so the selected record and list context follow the same restoration path.
- Generic object list and record detail loaders use independent monotonically increasing request sequences. A response from an earlier object/record selection cannot overwrite the currently selected workspace; stale requests also cannot clear the current loading state. This is a source-level race guard, not a claim of browser/runtime verification.
- CRM workspace viewport position is cached in memory by section and selected record key. Re-renders preserve the current scroll position; returning to a previously visited lead/object/section restores its last viewport position without localStorage or backend persistence.
- Switching from generic objects back to leads explicitly restores the lead workspace snapshot, including the active record tab (`details`, `actions`, `timeline`, `relations`, or `matching`). Existing snapshot semantics remain the source of truth for the lead tab state.
- Each browser history entry now carries a `crmUiState` snapshot in `history.state`, refreshed on workspace renders with the current workspace tab, lead/object view configuration, selected record, and in-memory viewport cache. `popstate` restores the entry-specific snapshot before reloading route data; object history restoration preserves the saved view configuration through the list reload.
- Section navigation now creates browser history entries for Analytics, Finance, Catalog, and Metadata using the `crmSection` URL parameter. Analytics sub-tabs and catalog kinds also create entries. Each entry retains its own lightweight UI context: selected analytics mode and date ranges, catalog kind/search/status/selected record, metadata selection, notification panel visibility, and viewport positions. On `popstate`, the section is restored and its data is reloaded through the existing loaders; no record payloads or backend persistence were added.
- Reload/direct-link restoration is now URL-backed for the shareable, non-sensitive section context: `crmSection`, `crmAnalyticsTab`, `crmCatalogKind`, `crmFinanceDays`, `crmSalesDays`, `crmMarketingDays`, and `crmMetadataObject`. Initial authenticated workspace loading parses these parameters and invokes the existing section loaders. Record-route writers clear stale section parameters so a prior Analytics/Catalog selection cannot override a lead/object deep link. Free-text catalog search and selected catalog record IDs remain only in per-entry `history.state` to avoid exposing potentially identifying search terms or record identifiers in shared URLs; after a full reload they gracefully fall back to the catalog defaults.
- Authenticated history snapshots now include the owning user ID. On `keyos:authenticated` / workspace initialization, the app restores a snapshot only after `/api/crm/me` identifies the same user; legacy or mismatched snapshots are discarded and user-scoped transient selections/caches are reset. The lead snapshot is restored before URL routing and list loading, and generic-object view configuration is preserved across its initial list reload. `popstate` applies the same user-ID fence, preventing a second account on a shared browser from inheriting another account's filters, selected records, or viewport state. Server records are still fetched afresh under the newly authenticated session; no credentials or record payloads are stored in browser history.
- Workspace restoration is resilient to temporary API/network failures: the existing `history.state.crmUiState` and URL are left intact, the error banner exposes a retry action, and a browser `online` event retries the authenticated workspace bootstrap. Network failures receive a non-session-expiry message rather than clearing authentication. Saved-view registry failures no longer cause an explicit saved-view URL to be rewritten away; the requested view ID is still used for the scoped lead query, and session snapshots retain the active saved/default-view context until the registry is reachable again. The retry path re-runs identity and server reads, so record data is never substituted from a stale browser snapshot.
- Finance and workflow-automation subresources now load independently with `Promise.allSettled` rather than all-or-nothing `Promise.all`. A failed finance endpoint is reported by dataset while successful sibling endpoints still populate their panels; the last successful values are retained during a failed refresh, and an unavailable finance overview is explicitly marked as stale when a previous report exists. Automation policies, preview, and workflow definitions also preserve successful sibling results when one API fails. Existing finance/workflow refresh controls remain the retry path; workspace bootstrap and other tabs are not coupled to these optional subresource failures.
- Record-page widgets are isolated at both rendering and data-loading boundaries. A widget view function that throws is converted into that widget's own error surface instead of aborting the remaining widget/section render. Widget data-source reads use settled results and preserve previously loaded data for a source that fails. The per-widget retry action now refreshes only that widget's mapped data source, with an object/record/sequence fence so a late response cannot overwrite a newer record or retry; it no longer reloads the full record workspace.
- Record-page layout and per-instance widget configuration writes now use optimistic concurrency. GET responses expose the current version; PUT requires the caller's `expectedVersion`, and repository writes update only when the stored version still matches (including version `0` for first creation). Stale writes return HTTP 409 instead of silently overwriting another manager's changes. The layout editor retains its draft on conflict and offers an explicit reload-latest action; widget configuration preserves the attempted per-instance draft and shows a conflict notice with an explicit reload-latest action. Successful writes advance the local version.
- Generic-object snapshots continue to preserve selected record, saved-view identity, view mode, columns, filters, nested filter groups, sorts, grouping, collapsed groups and calendar month.
- Static source inspection confirms the snapshot/restore call sites. Tests, GitHub Actions and browser runtime checks were not run per owner instruction.

## Global search accessibility state binding (2026-12-11)
- Corrected `updateCrmGlobalSearchPanel()` to read `open`, `items` and `activeIndex` from `crmState.globalSearch`, matching the renderer and keyboard-navigation handlers. Previously the panel referenced the unrelated top-level application `state`, so `aria-expanded` and `aria-activedescendant` could diverge from the actual search results.
- Static source inspection only; no tests, Actions or browser runtime checks were run.
