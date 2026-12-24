> **Current-main status notice — 2026-12-24:** This extraction map is a historical PR145 branch plan, not the current integration state or Release Control. PR145 was merged into the feature/local-admin-task-status-actions branch and its workspace source was later carried into main through PR170; PR145 itself is not an open merge candidate. Current main uses catalogue migration 023 and Buyer Matching migrations 024/025; the PR168 migration 020 catalogue variant remains deferred. The standalone A1 static review branch remains unmerged. Use the current implementation catalog, source manifest and Release Control §3C for current status. No PR145 branch should be re-applied wholesale.\n\n# PR #145 — Phase A extraction map for the 10-person agency

**Дата:** 2026-12-13  
**Статус:** extraction plan / static source review only  
**Источник:** Draft PR [#145](https://github.com/nivsuvorov-wq/Agency/pull/145), branch `feature/key-os-twenty-workspace-foundation`  
**Цель:** выбрать ограниченные доменные срезы для агентства до 10 человек. Документ не разрешает wholesale merge, применение миграций, production deployment или использование реальных клиентских данных.

## 1. Текущий статус источника

На момент сверки PR #145 открыт и Draft; PR меняет 160 файлов (+24,617 / −191). Сравнение его ветки с текущим `main` показывает divergence: 1,836 commits ahead и 62 behind. Это cumulative donor branch, не безопасная база для merge.

В текущем `main` в candidate Event Core SQL-каталоге подтверждены миграции 001–019. В PR #145 обнаружены повторяющиеся номера новых миграций:

| Номер | Вариант A | Вариант B | Решение |
|---|---|---|---|
| 020 | `object_field_metadata` | `background_job_queue` | Не переносить оба под исходными номерами |
| 021 | `custom_field_values` | `job_scheduler` | Не переносить оба под исходными номерами |
| 022 | `crm_saved_views` | `object_relation_metadata` | Выбрать только по утверждённой зависимости |
| 023 | `real_estate_catalog` | `record_relations` | Каталог — Phase A кандидат; generic relations — отложить |

Миграции 024–026 (buyer matching, canonical booking inventory, deal lifecycle) зависят от базовых доменных таблиц и требуют отдельного review. Нельзя просто переименовать файлы: необходимо проверить FK, функции/триггеры, seed/backfill, rollback и зависимости репозиториев.

## 2. Решение по объёму

### Phase A — сначала агентство до 10 человек

**A1. Канонический каталог недвижимости**
- Застройщики → жилые комплексы → объекты/квартиры.
- Статусы доступности, базовые характеристики, цена, площадь, этаж, история изменения цены/статуса.
- Менеджер создаёт/редактирует записи; агенты и менеджеры читают доступные записи.
- Один PostgreSQL/Event Core source of truth; никаких параллельных каталогов.

Кандидатные файлы:
- `apps/event-core/server/sql/023_real_estate_catalog.sql`
- `apps/event-core/server/src/real-estate-catalog-repository.mjs`
- соответствующие catalog routes в `crm-http.mjs`
- ограниченные catalogue views/forms из `apps/local-admin/public/app.js` и `styles.css`.

**A2. Потребность покупателя и подбор**
- Одна структурированная карточка потребности на существующий lead.
- Бюджет, город/районы, комнаты, площадь, способ оплаты/ипотека, желаемый срок.
- Подбор доступного инвентаря с прозрачными критериями совпадения.
- Shortlist с состояниями proposed / presented / interested / rejected / removed.
- Никакого «AI-прогноза» или непрозрачного score: текущий candidate score — детерминированная доля совпавших атрибутов.

Кандидатные файлы:
- `apps/event-core/server/sql/024_buyer_matching.sql`
- `apps/event-core/server/src/buyer-matching-repository.mjs`
- ограниченные routes и вкладка «Подбор» в карточке лида.

**A3. Бронирование и жизненный цикл сделки**
- Связать бронирование с каноническими `project_id` / `property_id`, сохранив legacy text snapshots для обратной совместимости.
- Проверять доступность объекта и блокировать конкурентное бронирование транзакционно.
- История этапов сделки — append-only; подтверждённое бронирование остаётся неизменяемым фактом.
- При завершении сделки объект становится sold; при отмене — возвращается в available только по утверждённому правилу.
- Внешнее бронирование/доступность застройщика не считается автоматически синхронизированной с KEY OS.

Кандидатные файлы:
- `apps/event-core/server/sql/025_canonical_booking_inventory.sql`
- `apps/event-core/server/sql/026_deal_lifecycle.sql`
- `apps/event-core/server/src/deal-repository.mjs`
- `apps/event-core/server/src/deal-lifecycle-repository.mjs`
- ограниченные deal routes и формы/таймлайн в Local Admin.

**A4. Показы и follow-up**
- Нужны для полного клиентского пути, но это отдельный вертикальный срез.
- Не импортировать календарь/напоминания вслепую из PR #145: calendar event repository импортирует background-job repository; reminder flow требует queue/worker/scheduler.
- Сначала согласовать с бизнес-процессом показов и материалами PR #151, затем выделить только calendar/showing lifecycle, attendance outcome и follow-up. Generic scheduler/notifications не должны быть скрытой зависимостью MVP.

**A5. Минимальный cockpit руководителя**
- Использовать существующие канонические источники лидов, бронирований и Finance.
- Только проверенные показатели: входящие лиды, активная работа, показы, бронирования, этапы сделок, фактические поступления и расходы — с явным разделением expected / accrued / received / paid.
- Не переносить из PR #145 новые KPI-планы, маркетинговую атрибуцию и широкую аналитику, пока не доказана потребность и не согласованы определения показателей.

### Phase B — после работающего цикла продаж и пилота
- Расширенные saved views и compound filters.
- Generic global search и reusable object workspaces.
- Object/field metadata engine, custom fields, relation metadata и persisted generic record relations — только если доменные формы перестанут покрывать подтверждённые нужды.
- Уведомления, scheduler, reminders и durable background jobs — после определения operational SLO и worker lifecycle.
- Вложения/сканирование/хранилище — после утверждения политики хранения, доступа и восстановления.
- Расширенная аналитика продаж, marketing spend/attribution, KPI plans.
- Page layouts, widget configuration, configurable record pages.

### Phase C — рост к 50+ сотрудникам
- Workflow builder / execution / activation / versioning / trigger outbox.
- Универсальная платформа объектов и отношений, расширяемая оргструктура, сложные роли и делегирование.
- Расширенная BI, маркетинг, HR/обучение и управляемые quality processes.
- Эти функции не являются условием первого рабочего агентства на 10 человек.

## 3. Миграционный план — только предложение для отдельной extraction branch

После проверки зависимостей Phase A-кандидатам предлагается выделить уникальные номера, начиная после подтверждённого `019`:

1. `020_real_estate_catalog.sql`
2. `021_buyer_matching.sql`
3. `022_canonical_booking_inventory.sql`
4. `023_deal_lifecycle.sql`

Это предложение, а не утверждение, что SQL уже безопасен или применён. Исходные donor-файлы не переименовывать и не изменять: они остаются доказательством происхождения. В extraction branch нужно создать новые адаптированные миграции, обновить все references/fixtures, завести явный migration registry с checksum и зависимостями и проверить fresh-install + upgrade path на PostgreSQL.

### Важные зависимости и проверки

- Текущий `023_real_estate_catalog.sql` вставляет записи в `key_object_metadata`, созданную альтернативной миграцией `020_object_field_metadata.sql`. Для минимального Phase A не тащить весь metadata engine только ради каталога: убрать необязательную регистрацию каталога в generic metadata, если после проверки нет других потребителей.
- `024_buyer_matching.sql` зависит от каталога, `key_leads` и `key_users`.
- `025_canonical_booking_inventory.sql` зависит от каталога, `key_deals`, `key_audit_events`; отдельно проверить существующую функцию/триггер `key_deals_audit_insert`, FK, повторный запуск и атомарность резервирования.
- `026_deal_lifecycle.sql` зависит от `key_deals` и `key_users`; проверить backfill существующих бронирований, уникальность sequence/idempotency и все terminal effects.
- До импорта кода сверить каждый новый route с auth/session runtime из #163/#164 и с действующей role/action/record-scope матрицей. Нельзя переносить новую версию `first-slice-crm-runtime.mjs` или `crm-http.mjs` целиком: это широкая композиционная замена, а не узкий доменный модуль.
- Candidate repositories нормализуют денежные поля через JavaScript `Number` (в частности, каталог/потребности). До интеграции цен и бюджетов нужно применить exact-decimal boundary, согласованный с уже импортированным Finance guard из #165; суммы передавать decimal strings, не терять копейки.
- Текущие candidate files и миграции не прошли runtime/PostgreSQL/browser acceptance. Это статический review, не подтверждение работоспособности.

## 4. Что не переносить из PR #145 как часть первого релиза

- `020_background_job_queue.sql`, `021_job_scheduler.sql`, scheduler/worker и generic reminder infrastructure.
- Generic object/field/custom-field engine, relation metadata и persisted generic record relations.
- Saved views/defaults, global search, dynamic filters и generic record-page builder/widgets.
- Generic workflow policy/engine/conditions/versions/activation/execution/outbox.
- Marketing spend/attribution/analytics, agent KPI plans.
- Generic notification receipts.
- Attachment storage/scanning until approved security and retention design.
- Wholesale replacement of Event Core runtime, HTTP handler, Local Admin application or package manifest.

## 5. Порядок реализации и acceptance gates

1. Создать чистую ветку от актуального `main`; donor PR/branch сохранить без изменений.
2. Зафиксировать точный source SHA и список выбранных файлов, сверить ancestry и уже существующие эквиваленты в `main`.
3. Сформировать migration registry и dependency graph; устранить конфликт 020–023 в адаптированных файлах.
4. Перенести A1 (каталог) как отдельный slice; review authz, money types, audit, SQL constraints и UI API contract.
5. Перенести A2 (buyer requirement + shortlist) отдельным slice.
6. Перенести A3 (booking + lifecycle) отдельным slice после проверки deal audit trigger и concurrency.
7. Затем отдельно A4 (showings/follow-up) с зависимостями PR #151.
8. Свести A1–A4 в одну acceptance matrix и только после неё подключать показатели A5.

Для каждого slice обязательны: migration fresh/upgrade acceptance, repository tests, HTTP contract tests, role × resource scope negative tests, idempotency/concurrency/rollback checks, browser E2E на синтетических manager + минимум двух agents. До прохождения gates статус — `SOURCE_CANDIDATE` / `ACCEPTANCE_PENDING`, не production-ready.

## 6. Итоговое решение

**Первый безопасный функциональный пакет для агентства:** каталог недвижимости → потребность покупателя и подбор → каноническое бронирование → жизненный цикл сделки. Показы — следующий самостоятельный срез, не повод тащить весь scheduler. Generic Twenty-inspired platform capabilities остаются на Phase B/C.

PR #145 остаётся открытым Draft и сохраняется как donor/provenance. Ни одна часть PR #145 этим документом не интегрирована в `main`; миграции не применялись, тесты/CI не запускались, production не развёртывался.

## 7. Дополнительная проверка расположения кода и статуса candidate (2026-12-13)

Проверен актуальный main на commit `db1aa7c67419fb7bf368bbb5929e1b59faf2c385`.

- Все 160 изменённых PR #145 путей реализации находятся внутри `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`; PR не добавляет Event Core в корневой runtime-каталог.
- В корневом `apps/` на текущем main находится только `apps/cfo-cockpit/`. Корневых `apps/event-core/` и `apps/local-admin/` нет.
- Candidate README прямо помечает сервер как integration candidate: он не развёрнут, его нельзя подключать к production-формам или использовать для реальных клиентских данных до прохождения release gates. В README отдельно сказано не применять его миграции к production.
- В текущем candidate SQL-каталоге на main подтверждены миграции 001–019. PR #145 расширяет именно этот внутренний candidate bundle, а не работающий production runtime.
- Поэтому перенос A1–A3 означает не просто cherry-pick нескольких файлов: сначала нужно определить целевой runtime layout и host composition после #163/#164, затем адаптировать candidate-модули к нему. Нельзя считать, что PR #145 уже предоставляет работающие production routes или приложение.
- Миграционные номера 020–023 конфликтуют внутри candidate bundle. Кроме того, preflight SQL-файлы (например, 004/007/009) должны оставаться ручными read-only проверками и не попадать в автоматический migration runner. Порядок запуска должен быть задан registry/allowlist, а не простым glob по `*.sql`.
- Существующие candidate README/package scripts описывают локальную и disposable PostgreSQL проверку, но наличие этих инструкций не является доказательством выполнения acceptance. На момент этой проверки runtime, PostgreSQL, browser и deployment acceptance не запускались.

### Обновлённое решение

**PR #145 остаётся donor/source candidate, не runtime release.** Следующий инженерный шаг — подготовить чистую extraction branch от актуального main, зафиксировать target runtime composition и migration registry, а затем провести A1 catalogue slice как отдельный перенос с удалением необязательной зависимости от generic object metadata. Только после этого имеет смысл переносить A2 и A3. До этого никаких миграций не применять и PR #145 целиком не сливать.
## 8. A1 catalogue — дополнительный статический review

Проверены source blobs PR #145 для `023_real_estate_catalog.sql` и `real-estate-catalog-repository.mjs`.

### Подтверждённые зависимости и дефекты контракта

1. Миграция `023_real_estate_catalog.sql` создаёт четыре доменные таблицы (`key_developers`, `key_projects`, `key_properties`, `key_property_history`) и индексы/ограничения. В конце она делает `INSERT INTO key_object_metadata`; это жёсткая зависимость от generic object metadata. Для Phase A эта регистрация необязательна и должна быть удалена из адаптированной миграции, если отдельный review не докажет необходимость metadata engine.
2. `real-estate-catalog-repository.mjs` преобразует `price` через JavaScript `Number()`. Это неприемлемо для денег и несовместимо с exact-decimal boundary, зафиксированным в Finance slice #165. В extraction-версии цена должна приниматься и передаваться как decimal string; Number допустим только для немонетарных величин вроде площади/комнат/этажа.
3. В candidate-контракте статус объекта меняется менеджером без явной доменной матрицы переходов. До включения записи нужно определить допустимые переходы, особенно `sold → available`, `reserved → available` и ручное снятие с продажи. Нельзя позволять произвольное освобождение занятого объекта через обычный PATCH.
4. Таблица каталога не хранит явные источник и дату последней проверки доступности/цены. Для агентства это критично: интерфейс должен различать введённую сотрудником информацию и подтверждённую/актуальную информацию источника. Минимальный контракт источника и freshness требуется определить до UI acceptance; это не означает обязательную ссылку или документ подтверждения застройщика.
5. Репозиторий использует транзакции, блокировки строк для проверки developer/project, append-only property history и audit events. Эти механизмы полезны, но не заменяют проверки конкурентного редактирования, разрешённости status transitions и точности денежных значений.

### Подготовительная ветка

Создана чистая ветка `integration/pr145-phase-a-extraction-2026-12-13` от актуального на момент создания main SHA `f30825a00831ab8544793b677a3115a421501879`. Ветка пока является изолированной рабочей базой; функциональный код в неё ещё не переносился. Донор PR #145 и его ветка не изменялись.

### Решение по первому коду

Первый A1 commit должен включать только адаптированную миграцию каталога и репозиторий, с точными decimal strings, безопасной матрицей статусов и provenance/freshness полями. Затем отдельным commit — минимальную композицию Event Core routes и UI, не копируя целиком `crm-http.mjs`, `first-slice-crm-runtime.mjs` или Local Admin из PR #145. Перед этим нужно сопоставить target runtime после #163/#164 и проверить, какие поля/эндпоинты уже существуют.
## 9. Критическое доменное расхождение в A3 — инвентарь застройщика

Проверены `deal-repository.mjs` и `deal-lifecycle-repository.mjs` из donor branch PR #145.

- При создании сделки `deal-repository.mjs` переводит `key_properties.status` из `available` в `reserved`.
- При завершении сделки `deal-lifecycle-repository.mjs` меняет тот же статус на `sold`; при отмене — обратно на `available`.
- Это связывает внутреннюю запись агентства с фактическим статусом внешнего инвентаря и создаёт ложное впечатление, что KEY OS резервирует, продаёт или освобождает объект у застройщика.
- Такое поведение противоречит Phase A product contract: KEY OS фиксирует действия агентства и подтверждённые внешние события, но не управляет складом/инвентарём застройщика и не может гарантировать внешнее бронирование.

### Обязательная переработка модели перед A3

1. Разделить внешний статус предложения и внутреннее состояние сделки/бронирования агентства. Внешняя доступность хранится как наблюдаемое значение с источником и временем последней проверки; внутренний booking/deal не меняет это поле.
2. Внутреннюю занятость объекта вычислять через канонические сделки/booking records и их lifecycle, либо хранить отдельное поле/сущность только для внутреннего процесса. Не называть его внешним `reserved`.
3. Завершение сделки не должно автоматически устанавливать внешнему объекту `sold`; это можно фиксировать только как отдельное подтверждённое событие от застройщика/уполномоченного источника.
4. Отмена сделки не должна автоматически возвращать внешнюю доступность в `available`; доступность требуется перепроверить у источника.
5. Acceptance должен отдельно проверять сценарии: внешняя доступность неизвестна/устарела; агентство зафиксировало бронь; застройщик подтвердил бронь; бронь отменена; застройщик подтвердил продажу. Внешний и внутренний статусы не должны подменять друг друга.

**Решение:** A3 из PR #145 нельзя переносить как есть. Сохраняем append-only deal lifecycle как потенциально полезную часть, но удаляем автоматические побочные эффекты изменения внешнего каталога и вводим явные внешние подтверждения/события. До этого A3 остаётся `BLOCKED_BY_DOMAIN_CONTRACT`.
## 10. A1 extraction branch — implementation checkpoint

**Рабочая ветка:** `integration/pr145-phase-a-extraction-2026-12-13` (изолирована от main; PR #145 и donor branch сохранены).

На ветке подготовлен адаптированный A1 slice:
- `sql/MIGRATION_REGISTRY.md` — явный allowlist 001–020; три preflight SQL-файла помечены как ручные diagnostics и исключены из auto-apply.
- `sql/020_real_estate_catalog.sql` — каталог застройщиков, проектов и объектов; provenance/freshness; внешняя доступность отдельно от внутренней сделки; версии записей; append-only property history; idempotency command ledger. Ветка имеет уникальную последовательность 001–020, без параллельных вариантов 020–023.
- `src/real-estate-catalog-repository.mjs` — manager-only create/update, read для активных agent/manager, exact decimal price strings, обязательные timestamps проверки фактов, idempotency и optimistic concurrency.
- `src/first-slice-crm-runtime.mjs` и `src/crm-http.mjs` — композиция репозитория и authenticated GET/POST/PATCH endpoints.
- `apps/local-admin/public/app.js` и `styles.css` — отдельное authenticated workspace каталога; агентам доступно чтение, менеджерам — создание и редактирование.
- `tests/real-estate-catalog-contract.test.mjs`, дополнения `tests/crm-http.test.mjs`, `tests/real-estate-catalog-postgres-assertions.mjs` и обновлённый `tests/postgres-acceptance.mjs` — unit-contract, HTTP boundary и PostgreSQL acceptance сценарии (последние подготовлены, но не запускались).

### Проверки, выполненные во время authoring

- JavaScript syntax parsing для repository, HTTP handler, runtime composition и Local Admin — успешно в изолированном V8 harness.
- 9 focused repository contract assertions — успешно в изолированном V8 harness.
- 6 focused HTTP route assertions — успешно в изолированном V8 harness.
- SQL-файлы ветки перечислены: 015–019 плюс единственная `020_real_estate_catalog.sql`; конфликтующих 020/021/022/023 в этой ветке нет.

### Что ещё не выполнено

- Node `node --test` не запускался; проверки в V8 harness не заменяют реальный Node test runner.
- PostgreSQL migration fresh-install/upgrade, SQL constraints, rollback, concurrent idempotency и optimistic concurrency не проверялись.
- Browser E2E не запускался; UI статически проверен на синтаксис, но не проверен в браузере.
- CI не запускался; GitHub Actions quota остаётся исчерпанной.
- Код и миграция не попали в main, не развёрнуты и не применялись к базе.

**Следующее обязательное действие перед PR:** провести полноценный review SQL и repository transaction behavior, затем добавить/выполнить disposable PostgreSQL acceptance и browser E2E, когда среда и разрешение доступны. До этого A1 имеет статус `IMPLEMENTED_ON_ISOLATED_BRANCH / ACCEPTANCE_PENDING`, не production-ready.