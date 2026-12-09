# KEY OS vs Twenty — сравнительный архитектурный аудит

**Дата аудита:** 2026-12-09  
**Статус:** первичный сравнительный аудит; решение о платформе НЕ принято.  
**Назначение:** определить, что рациональнее для проекта — адаптировать зрелую CRM Twenty, продолжить собственную KEY OS или использовать контролируемую гибридную архитектуру.  
**Важно:** это source/document/CI evidence review, а не полный runtime, UX, performance, security penetration или legal audit.

## 1. Главный вопрос и предварительный вывод

Вопрос не в том, какая система «лучше вообще». Вопрос — какая исходная база позволит быстрее, дешевле и безопаснее получить рабочую CRM агентства с нужными бизнес-правилами и затем поддерживать её без чрезмерной зависимости от разработчика.

**Предварительный вывод: Twenty заслуживает статуса основного кандидата на платформу. Но переход ещё не доказан как лучший вариант.** У Twenty заметное преимущество в готовой универсальной CRM-инфраструктуре и пользовательском интерфейсе. У KEY OS есть собственные предметные правила, отдельные серверные механизмы, транзакционные команды и финансовый домен, которые нельзя потерять. При этом KEY OS в исследованном состоянии не является интегрированной рабочей CRM: важные серверные маршруты и пользовательский контур остаются разобщёнными, а release status — INTERNAL_ONLY.

Рациональная гипотеза для следующего этапа: **испытать Twenty как базовую CRM-платформу и проверить перенос отдельных доменных правил KEY OS через её штатные механизмы и расширения.** Не переносить весь KEY OS backend автоматически и не делать форк ядра до доказательства необходимости.

Это гипотеза для проверки, не принятое архитектурное решение.

## 2. Срезы и источники

Сравнение выполнено по двум GitHub-репозиториям:

| Система | Репозиторий и срез | Что просмотрено |
|---|---|---|
| KEY OS | [Agency / main](https://github.com/nivsuvorov-wq/Agency/tree/main), HEAD c87195f3fe719093b3582d5efd03b6e8dc3a0111, commit 2026-12-08 21:43 UTC | Дерево репозитория, architecture/status документы, кандидат Event Core и Local Admin, SQL migrations, CRM/authz/finance/deal repositories, тестовые и release reports |
| Twenty | [Agency-twenty / c--fix-relation-table-widget-filtering](https://github.com/nivsuvorov-wq/Agency-twenty/tree/c--fix-relation-table-widget-filtering), HEAD 1ca276b12198f7c5c00dfce471c5391eb543cf88, commit 2026-12-09 09:27 UTC | Полное дерево (33,496 entries), ранее созданные architecture docs 01–10, выборочные исходники архитектурных подсистем и LICENSE |

Ключевые материалы KEY OS:
- [Repository status](./REPOSITORY_STATUS.md) — инвентаризация и CI evidence; документ датирован 2026-11-01 и включает последующие записи об изменениях.
- [MVP readiness/code-health audit](../audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md) — срез на 2026-11-01, не считать автоматическим описанием всего состояния на текущую дату.
- [Canonical data model draft](./KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md).
- [Canonical backend decision register](./KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md).
- [Event Core CRM repository](../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-repository.mjs).
- [CRM HTTP handler factory](../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs).
- [Deal repository](../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/deal-repository.mjs).
- [Finance repository](../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/finance-repository.mjs).

Ключевые материалы Twenty:
- [Architecture index](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/README.md).
- [System overview](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/01-system-overview.md).
- [Data model and tenancy](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/02-data-model-and-tenancy.md).
- [Records, fields and relations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/03-records-fields-and-relations.md).
- [Permissions and record UI](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/05-permissions-and-record-ui.md).
- [Workflows, events and integrations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/06-workflows-events-and-integrations.md).
- [Extension points](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/08-extension-points-and-customization.md).
- [API and external systems](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/09-api-integrations-and-external-systems.md).
- [Functional fit matrix](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/10-functional-fit-matrix.md).

## 3. Что в действительности представляет собой KEY OS

Важно исправить упрощённое впечатление, будто за месяц создан только UI-прототип. В репозитории есть несколько уровней разработки:

### 3.1 Предметная модель и правила

В canonical model draft выделены отдельные сущности: users, roles/permissions, sessions, contacts, leads, lead_assignments, activities, tasks, audit_events, external_events, developments/properties. Зафиксированы важные правила: один contact может иметь несколько leads; история назначений не затирается; совпадения телефона/email требуют ручной проверки; scope формируется доверенным серверным контекстом; аудит должен фиксировать значимые изменения.

Часть требований уже owner-decided в реестре решений, часть остаётся draft/открытой. Не считать каждый пункт документа утверждённой политикой.

### 3.2 Event Core backend candidate

В коде присутствуют:
- PostgreSQL schema/migrations и repository layer;
- lead/contact/task scope query primitives;
- trusted-principal/authz primitives с fail-closed поведением;
- CRM HTTP handler factory для части чтения/изменения задач;
- атомарная команда interaction + next task + audit;
- append-only защита audit table на уровне SQL trigger;
- отдельные deal и finance repositories;
- voice transcription server endpoint и review-first client path;
- unit/contract tests и CI jobs, включая disposable PostgreSQL 16 acceptance.

Но это **не завершённый интегрированный CRM runtime**:
- CRM handler factory не смонтирована в активный server entrypoint;
- реальный host/session/login lifecycle и production identity wiring не завершены;
- UI/manifest в исследованном candidate описывает localStorage prototype, а не полностью подключённый CRM API;
- некоторые политики доступа, назначения и переходов остаются открытыми;
- production backup/restore, privacy/retention, monitoring, deployment и QA gates не закрыты.

### 3.3 Local Admin

В candidate присутствует отдельный Local Admin с собственным интерфейсом и PostgreSQL-related кодом/тестами. Однако owner decision в canonical backend decision register указывает Event Core как единственного владельца CRM backend/API/persistence, а Local Admin — как client-only. Не следует возобновлять независимую запись CRM-данных из Local Admin.

### 3.4 Финансовый домен — важная часть накопленной работы

В SQL и repository layer есть отдельные структуры для booking/deal identity, commission basis, expenses, finance movements, reconciliation и finance read model. Это предметная работа, которую нельзя считать заменённой стандартным Opportunity в Twenty. Она может стать спецификацией требований к будущему финансовому модулю независимо от выбранной CRM.

### 3.5 Тестовая зрелость и ограничения evidence

Документированный аудит 2026-11-01 сообщает о 12/12 успешных CI jobs на Node 22/24/26, включая Event Core и Local Admin PostgreSQL 16 acceptance, а также о пройденных проверках миграций/вертикальных срезов. Но:
- это подтверждает конкретные тестовые пути, не весь продукт;
- открытые draft PR/spikes на дату аудита не считались доставленными функциями;
- тесты не доказывают, что CRM UI подключён к backend;
- INTERNAL_ONLY сохраняется;
- текущий HEAD main позже даты аудита; требуется повторная сверка source-to-CI и PR status перед решением о переносе.

Итого: у KEY OS есть существенная инженерная база и доменные решения. Но готового пользовательского CRM-продукта пока нет.

## 4. Где Twenty объективно сильнее как платформа

По исследованным исходникам Twenty уже содержит широкий универсальный CRM-платформенный слой:

| Слой | Подтверждённая основа Twenty | Практическое значение |
|---|---|---|
| Data model | Metadata objects/fields, workspace migrations, PostgreSQL schemas | Не нужно самостоятельно строить общий конструктор сущностей и полей |
| Record UI | Общая инфраструктура object records, table/kanban/calendar views, record pages | Значительная часть CRM интерфейса уже существует |
| Page Layout | Tabs/widgets: fields, timeline, tasks, notes, files, calendar, graph, record table и др. | Карточки покупателей/объектов можно конфигурировать, если сценарий укладывается в модель |
| Permissions | Role targets, object permissions, field permissions, permission-aware ORM | Сильнее по широте готовой permission architecture; RLS entitlement требует отдельной проверки |
| Workflows | Database/manual/cron/webhook triggers и action engine | Не нужно с нуля строить общий workflow engine |
| API | REST, динамическая OpenAPI schema, API keys, webhooks, OAuth | Готовая интеграционная поверхность |
| Files / calendar / messaging | Существующие модули и сервисы | Не нужно с нуля создавать все инфраструктурные адаптеры |
| Extensibility | Metadata API, Applications, Front Components, Page Layout | Есть пути адаптации до вмешательства в ядро |

Это наиболее сильный аргумент за Twenty: она закрывает большой объём универсальной CRM-инфраструктуры, который KEY OS пришлось бы продолжать строить и поддерживать.

Но наличие платформенного механизма не означает, что конкретный процесс агентства уже готов. Например, стандартный Opportunity не равен полноценной сделке недвижимости, а Calendar widget не доказывает полноценный процесс показа.

## 5. Сравнение по критериям решения

Обозначения: **преимущество** — подтверждённая относительная сила по исследованным материалам; **паритет/неясно** — нет достаточного evidence; **риск** — существенный незакрытый вопрос. Это качественная оценка, не числовой рейтинг.

| Критерий | Преимущество на текущем evidence | Почему | Что нужно доказать |
|---|---|---|---|
| Готовая CRM-инфраструктура | Twenty | Большой существующий metadata/UI/API/workflow слой | Реальный buyer journey в UI |
| Предметная логика KEY OS | KEY OS | Есть конкретные правила leads, assignment, interactions, audit, deals, finance | Что из этого утверждено и действительно нужно в MVP |
| Готовый пользовательский интерфейс | Twenty | Общая система списков, карточек, views, Page Layout | Удобство для реального премиального сервиса |
| Специализированная логика и контроль инвариантов | KEY OS, локально | Узкие SQL repositories и транзакционные команды могут жёстко обеспечивать конкретные правила | Подключение этих правил к полноценной auth/session и UI |
| Разграничение доступа | Неопределённо | Twenty имеет широкую модель permissions, но RLS завязан на Enterprise entitlement; KEY OS имеет SQL scope primitives, но policy/wiring не закрыты полностью | Одинаковые отрицательные security tests на обеих системах |
| Аудит | Потенциальное преимущество KEY OS в конкретном audit ledger | Есть отдельная таблица, атомарные записи и append-only triggers | Ролевые grants, privileged access, retention, restore и UI review; у Twenty полный неизменяемый audit trail не подтверждён |
| Автоматизации | Twenty | Есть готовый workflow engine и очередь | Права execution context, idempotency, retries, наблюдаемость |
| Каталог и связи объектов | Twenty по общему UI, но не доказано по доменной модели | Metadata/relations/views есть; физическая relation модель имеет ограничения | Прототип many-to-many с атрибутами связи и фильтрацией |
| Сделки и финансы | KEY OS как доменная спецификация; ни одна система не доказана как готовый продукт | KEY OS имеет deal/finance schemas и commands; Twenty — generic Opportunity и extensibility | Полная модель booking → commission → receipt → reconciliation и UI |
| Интеграции | Twenty по широте инфраструктуры | API, webhooks, OAuth, email/calendar modules | Нужные российские провайдеры, тарифы, юридические условия и end-to-end тесты |
| Операционная готовность | Ни одна не подтверждена | KEY OS internal-only; Twenty не развёртывалась и не тестировалась в нашем runtime | Deployment, backup/restore, monitoring, security/privacy acceptance |
| Независимость от вендора/архитектуры | KEY OS | Полный контроль над собственным кодом и моделью | Реальная стоимость поддержки собственного универсального слоя |
| Скорость получения usable CRM | Гипотеза в пользу Twenty | Можно переиспользовать готовый UI и платформенные механизмы | Измерить на одинаковом vertical slice, включая кастомизацию и права |

## 6. Самые важные архитектурные различия и риски

### 6.1 KEY OS уже содержит предметные инварианты, которые нельзя потерять

Примеры:
- контакт и обращение — разные сущности;
- один контакт может иметь несколько обращений;
- назначение ответственного должно иметь историю;
- повторные события обрабатываются идемпотентно;
- interaction + next task + audit пишутся атомарно;
- аудит защищён от обычных UPDATE/DELETE/TRUNCATE;
- booking/deal identity отделена от финансовых фактов;
- financial write commands требуют явной injected authorization policy.

Эти решения нужно сохранить как domain requirements и acceptance tests, даже если backend будет заменён.

### 6.2 В Twenty нельзя считать все связи универсальными

В исследованной ветке relation metadata имеет физические ограничения: MANY_TO_ONE создаёт FK-колонку; ONE_TO_MANY является обратным направлением; универсальная many-to-many join-table модель не подтверждена. Если связь «покупатель ↔ подбор ↔ объект» имеет собственные атрибуты, статус, оценку, причину отказа и историю, вероятно потребуется отдельный объект-связка. Это надо проверить в UI и API, не ограничиваясь metadata.

### 6.3 Безопасность — не повод автоматически выбрать любую из систем

- В Twenty есть object/field permissions и row-level predicates, но исследованные RLS компоненты помечены Enterprise и проверяют entitlement. Нужна проверка лицензии/плана и фактического поведения.
- В KEY OS есть scoped SQL repositories и authz primitives, но политика ролей и host-session integration должны быть доведены до работающего защищённого HTTP boundary.
- Ни скрытие кнопки, ни UI-фильтр не заменяют серверную проверку.

### 6.4 Audit trail

KEY OS уже имеет более предметно направленный audit ledger в SQL, включая append-only triggers. Но trigger не защищает от database owner/superuser и не заменяет least-privilege grants, retention, monitoring, backup/restore. У Twenty timeline/event mechanisms нельзя без дополнительного исследования считать неизменяемым полным аудитом.

### 6.5 Лицензия Twenty — обязательный decision gate

В LICENSE исследуемого репозитория сказано, что проект в основном распространяется по GNU AGPL v3, но файлы с пометкой /* @license Enterprise */ подчиняются отдельным коммерческим условиям, приведённым в LICENSE. В коде присутствуют Enterprise-marked части, в том числе исследованные RLS механизмы.

До архитектурного выбора нужно:
1. составить список реально необходимых модулей и файлов с Enterprise license marker;
2. определить, можно ли реализовать требуемые сценарии без этих частей или нужен коммерческий план/лицензия;
3. получить юридическую оценку AGPLv3 для предполагаемой модели эксплуатации и модификации, включая сетевое использование, внутреннее использование и распространение;
4. не делать вывод, что весь репозиторий целиком «бесплатный open source» или что все Enterprise-функции доступны автоматически.

Это не юридическое заключение. Лицензионный вопрос может изменить экономику и даже сам выбор платформы.

## 7. Что именно сравнивать в PoC

Нужен один и тот же сквозной сценарий, реализованный отдельно в KEY OS и Twenty. Не полный CRM и не десятки несвязанных экранов.

### Сценарий A — intake и работа с покупателем

1. Создать контакт.
2. Зафиксировать новое обращение/потребность.
3. Проверить совпадение телефона/email без автоматического merge.
4. Назначить ответственного агента.
5. Зафиксировать звонок/встречу/сообщение.
6. Одновременно создать следующую задачу.
7. Повторно доставить ту же команду и проверить отсутствие дубля.
8. Переназначить обращение с сохранением истории.

### Сценарий B — подбор и показ

1. Один покупатель имеет несколько потребностей.
2. Одна потребность содержит несколько объектов.
3. Один объект может быть в подборе у нескольких покупателей.
4. Для каждой пары хранится собственный статус/комментарий/решение.
5. Создать, перенести и отменить показ, не уничтожая историю.
6. Проверить поиск, фильтры, сортировку и открытие связанных карточек.

### Сценарий C — права и аудит

1. Агент A, агент B, руководитель и администратор.
2. Попытки чтения чужого lead/contact/task по прямому ID, через list/search, relation, export и API.
3. Попытки изменения полей и назначения.
4. Проверить, что фоновые автоматизации не обходят утверждённую политику.
5. Проверить actor, before/after, timestamp, request correlation и защиту audit entries от изменения.
6. Повторить проверки после изменения роли, деактивации и переназначения сотрудника.

### Сценарий D — сделка и комиссия от застройщика

1. Связать подтверждённое бронирование с покупателем, проектом и лотом.
2. Зафиксировать booking agent отдельно от текущего ответственного по обращению.
3. Создать commission basis с подтверждающими evidence refs и версией партнёрских условий.
4. Зафиксировать поступление/возврат комиссии, расходы и reconciliation.
5. Проверить полномочия, идемпотентность, корректировки и аудит.

Сценарий D важен для проверки предметной логики KEY OS, но не должен блокировать первичный MVP CRM, если финансовый контур будет внедряться позже.

## 8. Как измерять «легче, эффективнее и быстрее»

Не использовать субъективное впечатление и не сравнивать строки кода. Для каждого сценария фиксировать одинаковые метрики:

| Метрика | Как измерять |
|---|---|
| Время до работающего сценария | От чистой базовой установки до принятого end-to-end результата |
| Объём кастомного кода | Новые/изменённые backend, frontend, SQL и integration components |
| Изменение ядра | Число и критичность изменений upstream core |
| Сложность обновления | Повторное применение кастомизаций на следующей версии и regression suite |
| Покрытие тестами | Позитивные, негативные, concurrent, migration и recovery tests |
| UX | Число действий, ошибки пользователя, ясность следующего шага; проверка на реальных типовых задачах |
| Безопасность | Одинаковые IDOR, role, field, export, workflow и offboarding tests |
| Операционная нагрузка | Backup/restore, мониторинг, обновления, incident recovery |
| Полная стоимость | Инфраструктура, лицензии, разработка, QA, сопровождение и стоимость зависимости от специалистов |

Время и трудозатраты нужно записывать по факту пилота. До PoC никаких оценок в днях/рублях не придумывать.

### Критерии остановки

- Если Twenty требует модифицировать ядро для каждого важного сценария, её преимущество по скорости может исчезнуть.
- Если KEY OS требует построить заново универсальный UI, metadata, workflow и integration framework, собственная разработка может оказаться неоправданно дорогой.
- Если необходимые права Twenty доступны только через коммерческую Enterprise-лицензию, пересчитать полную стоимость.
- Если гибрид требует двух writable источников CRM данных, от него отказаться.
- Если хотя бы одна система не проходит отрицательные security tests, её нельзя считать приемлемой основой независимо от скорости.

## 9. Предлагаемая стратегия проверки

**Рекомендация: не выбирать платформу окончательно сейчас. Следующий шаг — ограниченный сравнительный PoC.**

1. Заморозить добавление новых широких функций KEY OS на время PoC; сохранить репозиторий и текущие ветки без удаления.
2. Зафиксировать domain requirements KEY OS как независимые acceptance tests.
3. В Twenty собрать только минимальный buyer intake → lead → task → activity → audit/permission scenario.
4. В KEY OS выполнить тот же сценарий на текущем canonical Event Core, но только после подтверждения актуального CI и проверки реального маршрута/session boundary; не считать изолированный repository test равным работающему продукту.
5. Отдельно проверить сложные relations и audit/security в Twenty.
6. Сравнить измеренные затраты, UX, количество кастомного кода и стоимость поддержки.
7. Только после этого принять решение: Twenty, KEY OS или ограниченный hybrid.

### Предварительная архитектурная позиция

- **Twenty** — кандидат на основной CRM platform/runtime.
- **KEY OS** — источник доменных требований, тестовых сценариев и отдельных решений, которые следует перенести, если они дают измеримое преимущество.
- **Отдельный KEY OS backend рядом с Twenty** — не создавать заранее. Он допустим только для изолированного bounded context, который невозможно безопасно реализовать внутри Twenty, и при одном владельце каждого типа данных.
- **Форк Twenty** — не начинать, пока не доказано, что metadata, workflows, applications и front components недостаточны.

## 10. Что остаётся неизвестным

1. Полный runtime UX Twenty на реальном экземпляре.
2. Возможность и удобство нужных relation scenarios в UI.
3. Точная лицензия/entitlement для необходимых Enterprise функций и юридическая применимость AGPL.
4. Реальные возможности и цена интеграций с российскими сервисами.
5. Текущее состояние открытых PR/spikes KEY OS на момент принятия решения.
6. Полная production login/session lifecycle и подключение CRM routes в KEY OS.
7. Backup/restore, deployment и security acceptance для обоих вариантов.
8. Производительность каталога и связанных фильтров на реалистичном объёме данных.
9. Удобство CRM для агента на реальных типовых задачах.

## 11. Ограничения этого аудита

- GitHub исходники и документы просмотрены на указанных branch HEAD.
- Не выполнялись локальная сборка и запуск Twenty, runtime UI tests, нагрузочные тесты или penetration tests.
- CI evidence KEY OS пересказано по сохранённым отчётам и ссылкам; в рамках этого аудита не запускался новый workflow.
- Не проверялись тарифы, entitlement, deployment и реальные интеграции.
- Качественные преимущества не являются количественной оценкой сроков или стоимости.
- Решение о переходе не принято; production deployment не разрешён этим документом.

## 12. Итог

По доступным доказательствам **Twenty сейчас выглядит более рациональным кандидатом на готовую CRM-платформу**, чем продолжение самостоятельной разработки универсального CRM-слоя в KEY OS. Это связано не с тем, что KEY OS была бесполезной, а с тем, что значительная часть её ценности — предметные правила, доменная модель, транзакционные инварианты, финансовые решения и acceptance tests — может быть сохранена независимо от платформы.

Но окончательный выбор должен зависеть от сравнительного PoC, особенно по пяти критическим точкам: права доступа, отношения покупатель–потребность–объект, история/аудит, удобство buyer workflow и лицензия/стоимость Enterprise.

**До результатов PoC: не удалять KEY OS, не переносить весь backend в Twenty, не форкать Twenty и не запускать CRM с реальными клиентскими данными.**
