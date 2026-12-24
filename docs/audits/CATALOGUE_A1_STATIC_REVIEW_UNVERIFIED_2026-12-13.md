# A1 real-estate catalogue — unverified historical static review

> **КРИТИЧЕСКОЕ УТОЧНЕНИЕ ИСТОЧНИКА (2026-12-14):** исходный документ ошибочно ссылается на PR #145 как на PR с каталогом недвижимости. Проверка GitHub показывает, что PR #145 — это `feat(crm-ui): add Twenty-inspired workspace views foundation`, он объединён и не является PR каталога. Поэтому привязка документа к PR #145 неверна. Содержимое ниже сохранено как неподтверждённая историческая заметка из ветки `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13`; выводы о миграциях, репозитории и UI нельзя считать проверенным аудитом, пока не установлены точные исходные commits/файлы и не проведён повторный review. Не использовать этот документ как основание для переноса или применения миграций.


**Дата:** 2026-12-13  
**Статус:** статический review; исправления ещё не внесены; acceptance не выполнялся.  
**Рабочая ветка:** `integration/pr145-phase-a-a1-catalogue-2026-12-13`, создана от `main` SHA `db1aa7c67419fb7bf368bbb5929e1b59faf2c385`.  
**Ошибочная исходная атрибуция:** PR [#145](https://github.com/nivsuvorov-wq/Agency/pull/145) (это UI foundation, не каталог). Упоминание PR #145 ниже не подтверждает происхождение каталожного кода. Источник документа — историческая ветка `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13`, точные исходные commits требуют восстановления. Каталог `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25`.

## 1. Решение

A1 «Каталог недвижимости» остаётся первым доменным срезом для extraction, но текущую реализацию PR #145 нельзя переносить без адаптации. Не переносить PR целиком, не применять миграции и не считать каталог готовым к внутреннему использованию.

Целевой объём A1:
- справочник застройщиков;
- проекты/ЖК;
- объекты/квартиры;
- базовые характеристики и цена;
- ручное подтверждение статуса объекта уполномоченным менеджером;
- история изменения цены и статуса;
- чтение каталога агентами и менеджерами, запись только менеджером.

Каталог не должен напрямую менять состояние сделки/бронирования. Резервирование и продажа должны быть результатом канонических команд booking/deal lifecycle.

## 2. Обнаруженные блокирующие замечания

### A1-B1. Generic metadata dependency — блокирует отдельную миграцию каталога

Исходный `023_real_estate_catalog.sql` создаёт доменные таблицы, а затем вставляет три записи в `key_object_metadata`. Эта таблица появляется в альтернативной миграции `020_object_field_metadata.sql`, которая относится к generic object/field metadata engine и конфликтует по номеру с `020_background_job_queue.sql`.

**Решение для A1:** не импортировать generic metadata engine только ради каталога. В адаптированной миграции убрать регистрацию в `key_object_metadata`; каталог уже имеет собственные фиксированные UI-разделы и API. Если позже появится доказанная потребность в generic metadata, это отдельный Phase B проект с собственным migration registry.

### A1-B2. Денежная точность — блокирует перенос repository/UI

`real-estate-catalog-repository.mjs` преобразует `price` через JavaScript `Number()`. UI также преобразует поле цены через `Number`. Это несовместимо с exact-decimal boundary, уже выбранной в Finance (#165): цена должна передаваться как decimal string и храниться в PostgreSQL `numeric` без промежуточного binary floating-point.

**Решение:** price принимать только как нормализованную десятичную строку с ограничением масштаба/точности; не преобразовывать в Number ни на сервере, ни в UI. Отдельно проверить формат ответа pg и сериализацию JSON. Для rooms/area допускается отдельная числовая политика, но её нельзя смешивать с денежной.

### A1-B3. Прямое редактирование статуса reserved/sold — блокирует запись

Текущая allowlist property status разрешает менеджеру через общий PATCH установить `reserved` или `sold`. Это позволяет изменить инвентарь без сделки, обойти транзакционную блокировку бронирования и нарушить связь между объектом и lifecycle event.

**Решение:** общий каталог PATCH не должен принимать `reserved` или `sold`. Эти статусы устанавливаются только booking/deal lifecycle командами. В A1 менеджер может управлять только `available` и `off_market` с явной проверкой допустимых переходов; зарезервированный/проданный объект нельзя вручную «освободить» через каталог.

### A1-B4. Повтор запросов и idempotency

Repository принимает `requestId` и записывает его в audit, но не обеспечивает idempotent replay для create/update. Повтор POST после сетевого timeout может привести к конфликту уникальности либо неоднозначному результату для UI; повтор PATCH может создать дополнительные audit/history записи.

**Решение:** добавить устойчивую идемпотентность команд (actor + request ID + operation/result) либо иной утверждённый command-idempotency механизм. Один лишь audit request_id не является idempotency guard.

### A1-B5. Нет отдельного repository test suite

В изменённых файлах PR #145 нет специализированного `real-estate-catalog-repository.test.mjs`. Наличие общих CRM tests не покрывает ограничения доменного каталога.

**Решение:** добавить тесты для:
- manager-only create/update и agent read-only;
- валидации FK developer/project и статусов;
- decimal-string price без Number coercion;
- блокировки прямого перехода в reserved/sold;
- записи property history и audit в одной транзакции;
- rollback при сбое history/audit;
- конкурентного изменения статуса/цены;
- idempotent replay;
- фильтрации, сортировки и пагинации;
- SQL injection boundary для динамических таблиц/полей (allowlist).

## 3. Дополнительные замечания

1. Query параметр `projectId` принимается для всех типов каталога; для `projects` repository фильтрует по `id`, а не по отношению к проекту. Уточнить контракт: `projectId` имеет смысл для properties; неиспользуемые комбинации должны отклоняться.
2. Уникальность объекта строится по project/building/section/unit. Нужен тест нормализации пробелов и регистра для номера корпуса/секции/квартиры; текущая уникальность unit_number не нормализует регистр/trim на SQL уровне.
3. Каталог — ручной внутренний реестр, а не live-синхронизация с застройщиком или Нмаркет.ПРО. UI должен явно показывать, что доступность требует подтверждения и дату/автора последней проверки; не называть её внешне подтверждённой.
4. Сейчас историю изменений создаёт только для объектов недвижимости; для A1 это приемлемо как минимальный scope, но историю изменений проекта/застройщика не обещать.
5. Ветка PR #145 diverged от main и её runtime composition одновременно подключает десятки других repositories. Переносить нужно отдельный catalog slice, а не заменять `first-slice-crm-runtime.mjs` / `crm-http.mjs` целиком.
6. Текущий candidate README помечает сервер как неразвёрнутый integration scaffold и запрещает подключение к production-формам/реальным клиентским данным до release gate. Все действия в этой ветке остаются INTERNAL_ONLY.

## 4. Предлагаемый адаптированный migration contract

Поскольку в main подтверждены миграции 001–019, а PR #145 имеет коллизии 020–023, для A1 предлагается создать новую миграцию:

`020_real_estate_catalog.sql`

Она должна:
- создавать только `key_developers`, `key_projects`, `key_properties`, `key_property_history`;
- зависеть от уже существующих `key_users` (migration 003) и не требовать generic `key_object_metadata`;
- использовать явные named constraints и индексы;
- не создавать/переписывать функции booking/deal audit;
- не менять существующие `key_deals`;
- иметь проверяемый rollback/restore сценарий для disposable acceptance database;
- быть включена в explicit migration registry, а не автоматически применяться через glob.

Миграции buyer matching, canonical booking inventory и deal lifecycle не включать в этот первый коммит. Их перенести отдельными последовательными пакетами после принятия A1.

## 5. Acceptance gate A1

A1 можно считать принятым только после:
1. чистой установки всех миграций 001–020 на поддерживаемой PostgreSQL версии;
2. upgrade acceptance на базе с миграциями 001–019 и существующими синтетическими CRM-записями;
3. repository + HTTP tests для manager/agent;
4. проверки exact-decimal price round-trip;
5. доказательства, что reserved/sold невозможно установить через catalog PATCH;
6. проверки idempotency, transaction rollback и audit/history consistency;
7. browser E2E: менеджер создаёт застройщика, ЖК и объект; агент видит каталог и не может менять данные;
8. проверки UI freshness marker для доступности объекта.

Пока эти пункты не выполнены, статус — `SOURCE_CANDIDATE / ACCEPTANCE_PENDING`. CI не запускался; тесты и PostgreSQL не запускались; миграция не применялась; production не развёртывался.


## 6. Migration acceptance harness — дополнительная проверка

Проверен текущий `tests/postgres-acceptance.mjs` и `scripts/run-postgres16-acceptance.mjs`:

- Автоматический migration registry/runner не обнаружен; PostgreSQL acceptance suite вручную перечисляет SQL файлы в порядке выполнения.
- Fresh-schema сценарий сейчас заканчивает базовую последовательность на `019_employee_auth_challenges.sql`; миграция каталога должна быть явно добавлена после неё.
- Suite повторно выполняет ряд миграций 010–019 для проверки повторного применения/идемпотентности; это не заменяет отдельный versioned migration ledger.
- Runner имеет защиту disposable target (PostgreSQL 16, ожидаемая БД/пользователь, пустая public schema, loopback и явный destructive-test consent). Эти safeguards необходимо сохранить.
- В suite нет A1 catalog repository assertions и нет импорта `createRealEstateCatalogRepository`.

**Решение:** A1 extraction должен включить явное обновление PostgreSQL acceptance suite и отдельный набор catalog assertions. Не создавать «универсальный migration runner» только ради MVP, но вести versioned manifest с точным порядком, checksum, типом migration/preflight и повторяемостью. Preflight SQL не запускать автоматически.


## Current-main status precedence correction — 2026-12-24 (G155)

The original review remains explicitly UNVERIFIED as a historical branch note and must not be used as current catalogue evidence. Current main has a distinct catalogue source/migration path: migration 023 `real_estate_catalog` is in the active manifest 001–025, and catalogue repository, bounded HTTP/BFF/UI composition and Buyer Matching source are recorded in the Main Implementation Catalog and Source Manifest. This does not validate the historical A1 branch, its migration numbers, schema assumptions or proposed extraction sequence. Current Buyer Matching migrations 024/025 are active source assets, but tests, PostgreSQL and browser acceptance remain NOT_RUN; applied database state is UNKNOWN / NOT VERIFIED. Do not follow the old recommendation to manually add a catalogue migration or use this report as a migration plan. Use current Release Control and main catalog/manifest. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No code, SQL, manifest, database or acceptance operation was changed/run.