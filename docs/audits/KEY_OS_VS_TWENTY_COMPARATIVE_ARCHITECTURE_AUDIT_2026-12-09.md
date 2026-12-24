# KEY OS vs Twenty — сравнительный архитектурный аудит

**Дата среза:** 2026-12-09  
**Статус:** PRELIMINARY / DECISION NOT MADE  
**Назначение:** определить, что рациональнее для проекта агентства: адаптировать зрелую CRM Twenty, продолжать KEY OS или использовать контролируемую гибридную архитектуру.

> Этот документ не утверждает переход на Twenty и не отменяет KEY OS. Он фиксирует проверяемые факты, предварительные выводы и следующий эксперимент. Неизвестные и неподтверждённые возможности не считаются реализованными.

## 1. Решение, которое должен поддержать аудит

Сравниваем не «какая система лучше вообще», а полную стоимость получения и сопровождения рабочего продукта для одного агентства недвижимости:

1. взять Twenty как платформу и адаптировать её;
2. продолжить KEY OS как самостоятельную CRM;
3. использовать Twenty как CRM-платформу, сохранив отдельные доменные функции KEY OS только там, где их перенос в Twenty неразумен.

Критерии:
- время до безопасного рабочего контура;
- объём разработки и последующего сопровождения;
- полнота готового интерфейса и пользовательских сценариев;
- качество предметной модели и возможность её развития;
- права доступа и защита персональных данных;
- аудит, история и целостность операций;
- интеграции и автоматизации;
- обновляемость, лицензии и стоимость эксплуатации;
- возможность избежать двух источников истины.

## 2. Срез репозиториев и доказательств

### 2.1 KEY OS

- Репозиторий: https://github.com/nivsuvorov-wq/Agency
- Проверенная ветка: `main`
- HEAD на дату среза: `c87195f3fe719093b3582d5efd03b6e8dc3a0111` (8 декабря 2026).
- Последние девять коммитов main от 8 декабря добавляют девять частей `twenty-main (1).zip.001–009`. Они не являются изменениями исходного кода KEY OS.
- Основной статусный документ `docs/architecture/REPOSITORY_STATUS.md` датирован 1 ноября 2026 года; его утверждения о текущем состоянии нужно читать с этой датой.
- Аудит готовности `docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md` фиксирует KEY OS как INTERNAL_ONLY и не интегрированный CRM MVP.
- Открытый Draft PR #131: https://github.com/nivsuvorov-wq/Agency/pull/131, head `217459edc4a1335567368add8ec956487f0237e4`, обновлён 1 ноября. Его нельзя считать частью main или завершённым релизом.

### 2.2 Twenty

- Репозиторий-копия: https://github.com/nivsuvorov-wq/Agency-twenty
- Исследуемая ветка: `c--fix-relation-table-widget-filtering`
- HEAD на дату среза: `1ca276b12198f7c5c00dfce471c5391eb543cf88`.
- Полное дерево ветки: 33,496 entries, GitHub tree response `truncated=false`.
- Ветка содержит исходники Twenty и исследовательские документы 01–10. Последние коммиты 8–9 декабря добавляли документацию, а не изменяли upstream runtime-код.
- Предыдущая проверка исходников зафиксировала последний импортированный upstream-коммит `4fdd971f726d88c4be8270c099ba5ad3aef5d52f` (16 июля 2026). Побайтное соответствие исходному архиву не доказано.

### 2.3 Ограничение актуальности

Это сравнение относится к указанным Git refs, а не к произвольной последней версии Twenty или к неизвестным локальным рабочим копиям. Перед решением нужно обновить исходный snapshot Twenty до выбранного upstream release/commit и повторить diff/audit. Для KEY OS нужно отдельно сверить все открытые PR, а не только main.

## 3. Executive summary

**Предварительный вывод:** Twenty заметно сильнее как готовая универсальная CRM-платформа и интерфейсная/платформенная основа. KEY OS сильнее в точечных правилах и ограничениях, сформулированных специально под агентство, но значительная часть этой логики пока является контрактом, изолированным proof или не подключённым runtime-кодом.

Поэтому наиболее рациональная рабочая гипотеза — **сначала проверить адаптацию Twenty, сохранив доменные контракты KEY OS как спецификацию и набор acceptance tests**. Это ещё не решение о миграции: его должны подтвердить PoC, проверка лицензирования, безопасности, интерфейса и трудоёмкости.

Ключевое различие:
- Twenty даёт много готовой горизонтальной CRM-инфраструктуры.
- KEY OS содержит часть специфической логики агентства и некоторые проверенные транзакционные паттерны.
- Ни одна из рассмотренных систем пока не доказана как готовая production CRM премиального агентства недвижимости с каталогом недвижимости, подбором, показами, партнёрскими начислениями и российскими интеграциями.

## 4. Сравнение по архитектурным слоям

| Область | Twenty | KEY OS | Предварительное преимущество / вывод |
|---|---|---|---|
| Общая CRM-платформа | Большая готовая NestJS/React CRM, Nx monorepo, metadata-driven objects/fields, общая инфраструктура записей | Собственный Node/PostgreSQL backend и несколько отдельных клиентских/кандидатных приложений | **Twenty** по широте готовой платформы |
| Пользовательский интерфейс | Готовый CRM UI, списки, карточки, views и Page Layout | Event Core UI V46.8 имеет localStorage-only persistence; Local Admin — отдельный localhost sandbox на JSON; end-to-end подключение к canonical CRM API не завершено | **Twenty** с большим отрывом по готовности UI, но нужен UX PoC |
| Модель данных | Динамические workspace objects/fields и metadata migration pipeline; стандартные Person, Company, Opportunity, Task, Note, Attachment | Специализированная модель contact/lead/interaction/task; отдельные finance/deal domain migrations в candidate; реальная недвижимость как полноценный каталог не подтверждена | Twenty по универсальности; KEY OS по некоторым узким доменным контрактам |
| Связи и отношения | Relation metadata и relation UI; физические/UI нюансы, особенно many-to-many и relation filters, ещё требуют проверки | Реляционные таблицы и ограничения PostgreSQL, но доменная схема пока ограничена buyer CRM slice | Пока ничья; проверить один и тот же сценарий |
| Воронка и lifecycle | Общие объекты, views, workflows; бизнес-процесс агентства надо сконфигурировать | Есть подробные buyer lifecycle/operating contracts, но часть этапов (assignment, exchange, transitions) остаётся не подключённой или draft | KEY OS по формализации отдельных правил; Twenty по готовому механизму исполнения |
| Права доступа | Роли, role targets, object/field permissions, row-level predicates; RLS-путь в исследованных исходниках помечен Enterprise и требует entitlement | Реализованы отдельные SQL-scoped reads для agent/manager, role/action primitives и task visibility; широкий полный permission matrix и HTTP integration остаются gates | Нельзя объявить победителя; критический PoC и лицензионная проверка |
| Аудит и целостность | Event/timeline/workflow infrastructure; Timeline не доказан как неизменяемый полный audit trail | Append-only audit baseline, transactional interaction + follow-up task + audit proof и PostgreSQL constraints | KEY OS имеет сильный узкий паттерн атомарного аудита; полнота доменного аудита в обеих системах требует проверки |
| Автоматизации | Готовый Workflow Engine, database/manual/cron/webhook triggers, очереди и набор действий | Собственные команды/события и интеграционные заготовки; универсального workflow builder не подтверждено | **Twenty** по готовности automation platform |
| API и интеграции | REST, динамический OpenAPI, API keys, webhooks, OAuth, email/calendar infrastructure | Собственный ingress/API-кандидат, signed webhook ingress, idempotency; CRM routes не смонтированы в активном server | **Twenty** по широте; KEY OS по отдельным правилам ingress |
| Файлы/календарь/коммуникации | Есть attachments, storage, calendar/email modules; реальный provider setup зависит от окружения | Voice/text capture и bounded transcription candidate; полноценная интеграция с каналами и единая история ещё не завершены | **Twenty** по инфраструктуре; реальные российские интеграции не подтверждены |
| Аналитика | Views, graph widgets, groupBy и API; сложная управленческая модель требует настройки/BI | Отдельный finance domain/CFO workstream и финансовые read models; их статус нужно отделять от CRM MVP | Потенциально гибрид: Twenty для CRM-данных, отдельный финансовый read model только при обоснованной необходимости |
| Расширяемость | Metadata, Page Layout, Applications, Front Components; изменения ядра — форк и сопровождение | Полный контроль над собственным кодом, но все универсальные CRM механизмы нужно создавать и поддерживать самим | Twenty для скорости, KEY OS для специфичных функций при доказанной необходимости |
| Многопользовательская эксплуатация | Workspace tenancy и отдельные схемы PostgreSQL; production deployment требует настройки и hardening | Single-agency/single-legal-entity — owner decision; Event Core и Local Admin пока не объединены в готовый production runtime | У обеих систем остаётся эксплуатационная работа; модель KEY OS проще по tenancy |
| Обновления | Нужно сопровождать fork/patches, custom metadata/apps и совместимость при upstream updates | Нет upstream dependency, но весь стек и инфраструктура — собственная ответственность | Сравнить стоимость сопровождения на 2–3 года; оценка пока отсутствует |

## 5. Что в KEY OS действительно ценно и должно быть сохранено

Независимо от выбора платформы, следующие решения и контракты — активы проекта, а не выброшенная работа:

1. **Одна компания / одно юридическое лицо** в текущем scope. Не переносить без необходимости draft multi-tenant/organization модель.
2. **Единый backend и единственный путь записи.** Не допускать независимых writable CRM в двух приложениях.
3. **Серверная идентичность сотрудника.** Actor и role должны определяться доверенным серверным контекстом, а не телом browser request.
4. **Разделение роли, действия и доступа к конкретной записи.** Нельзя подменять record scope простой проверкой role.
5. **Агент видит назначенные ему лиды; руководитель читает все лиды агентства и вручную распределяет обращения** — в пределах явно утверждённого owner decision.
6. **Общая identity контакта может быть связана с несколькими leads.** Доступ к чужим lead histories не наследуется; совпадения телефона/email требуют ручной проверки, не auto-merge.
7. **Task visibility:** исполнитель задачи OR текущий владелец связанного лида; видимость задачи не даёт полного доступа к контакту/лиду.
8. **При переназначении руководитель отдельно выбирает получателя каждой открытой задачи**, а причина переназначения обязательна; история должна сохраняться.
9. **Важная операция, задача и audit должны фиксироваться атомарно**, с idempotency и rollback при ошибке аудита.
10. **Не допускать скрытого автоматического изменения подтверждённых данных** в voice/AI сценариях; review-first — правильный guardrail.

Статусы этих решений различаются: часть owner-decided, часть реализована и протестирована в main, часть находится в draft/PR/proof. Перед переносом каждое правило должно получить метку: APPROVED / PROPOSED / IMPLEMENTED / TESTED / NOT WIRED.

## 6. Что Twenty даёт готовым и почему это важно

На основании изученных исходников Twenty уже предоставляет:

- metadata-driven объектную модель, поля и relation definitions;
- общую инфраструктуру записей и пользовательский интерфейс;
- table/kanban/calendar views;
- Page Layouts и widgets;
- роли, object-level и field-level permissions;
- row-level predicate machinery (с отдельным Enterprise entitlement gate);
- Workflow engine, triggers/actions, очередь BullMQ;
- REST API и динамический OpenAPI;
- API keys, webhooks, OAuth;
- attachment/file storage;
- email/calendar-related infrastructure;
- application and front-component extension points.

Самостоятельная реализация аналогичной горизонтальной платформы потребовала бы значительного объёма разработки, тестирования и дальнейшего сопровождения. Это качественный вывод о широте архитектуры, а не расчёт экономии в часах или деньгах.

Но наличие инфраструктуры не доказывает готовность конкретного сценария агентства. Например, Workflow engine не равен готовому бизнес-процессу подбора недвижимости, а Calendar widget не равен специализированному процессу организации показа.

## 7. Критические риски Twenty

### 7.1 Лицензия — обязательный gate до production

Файл LICENSE в исследуемой ветке указывает:
- основная часть проекта лицензирована AGPLv3;
- файлы с пометкой `/* @license Enterprise */` исключены из AGPL и регулируются отдельной коммерческой лицензией;
- использование соответствующей Enterprise части в production требует согласия с условиями Twenty и действующей Enterprise Edition subscription на нужное число hosts/seats;
- изменение Enterprise части для production также ограничено коммерческими условиями.

В исследованном коде row-level security path помечен Enterprise. Поэтому нельзя считать его доступным бесплатно или строить на нём обязательную безопасность до подтверждения entitlement.

**Дальнейшая проверка:** составить полный список Enterprise-annotated файлов и фактически используемых ими функций; сопоставить с выбранной моделью self-hosting/hosting, количеством пользователей, изменениями кода и юридическими условиями. Это техническая фиксация лицензии, не юридическое заключение.

### 7.2 Безопасность и права

Нужно доказать на работающем экземпляре:
- agent/manager/admin access;
- direct ID, list, search, count, exports и relations;
- field-level restrictions через API и фоновые jobs;
- поведение workflows от имени инициатора и application role;
- доступ к чувствительным заметкам, файлам и финансовым данным;
- audit trail, retention и privileged access.

Наличие permission entities не является доказательством безопасной конфигурации.

### 7.3 Обновляемость и кастомизация

До выбора стратегии необходимо определить:
- какие изменения возможны metadata/Page Layout;
- какие — через Applications/Front Components;
- какие требуют core fork;
- какие файлы Enterprise затрагиваются;
- как обновлять upstream и повторять regression suite после каждого обновления.

Не рекомендуется начинать с массового изменения ядра.

### 7.4 Данные и отношения

Нужно проверить сценарий buyer → requirement → selection → property → viewing, включая:
- несколько потребностей одного покупателя;
- несколько объектов в подборе;
- один объект в подборе нескольких покупателей;
- атрибуты связи, историю статуса и обратную связь;
- конкурирующие операции, удаление и восстановление;
- поиск, фильтры, сортировку и UI.

### 7.5 Эксплуатация и российские интеграции

Не подтверждены конкретные российские провайдеры телефонии, мессенджеров, форм, рекламных систем и почты. Наличие API/webhooks/email/calendar modules не означает готовый коннектор. Также отдельно нужны backup/restore, monitoring, privacy/retention, secrets management и deployment hardening.

## 8. Критические пробелы KEY OS

По main и документам аудита:
- KEY OS обозначена INTERNAL_ONLY; production запрещён до закрытия release gates.
- Event Core owner-decided как единственный CRM backend, но CRM routes в активном server не смонтированы.
- Native employee auth развивается; trusted-principal/HTTP/CSRF и полноценный lifecycle должны быть проверены на текущем состоянии.
- Main содержит успешные CI проверки для ограниченного набора сценариев, включая PostgreSQL 16 acceptance; это не доказывает production readiness.
- Draft PR #131 добавляет Argon2id login runtime composition, rate limiter, MFA persistence primitives, first-slice CRM composition и assignment repository. Но PR остаётся открытым Draft; активный server не подключает login/CRM handlers, а взаимодействие, follow-up, assignment/handoff и MFA recovery/continuation не закрыты.
- На head PR #131 check-runs, доступные на дату аудита, завершились failure практически сразу без step logs; тело PR также сообщает об отсутствии пригодных логов. Это означает «результат текущего head не подтверждён», а не доказанный дефект кода.
- UI/storage не подключены end-to-end к canonical CRM API; Local Admin остаётся отдельным local sandbox.
- Контракт покупательского lifecycle содержит правила, которые ещё не все реализованы.
- Production privacy, retention, backup/restore, monitoring, deployment, browser/device acceptance и операционные процедуры остаются открытыми.

Оценка 40% MVP readiness (диапазон 35–45%), 70–80% backend foundation, 25–35% integrated user-facing product и 20–25% production readiness — это оценка из аудита KEY OS от 1 ноября 2026, а не новая независимая оценка на 9 декабря.

## 9. Предварительная оценка трёх стратегий

| Стратегия | Что получаем | Основной риск | Предварительная оценка |
|---|---|---|---|
| A. Продолжить KEY OS как самостоятельную CRM | Максимальный контроль над доменной моделью | Достраивать UI, универсальные CRM функции, automation, интеграции и эксплуатацию | Не выглядит самым быстрым путём, если цель — получить рабочую CRM в разумный срок |
| B. Полностью перейти на Twenty | Используем зрелую CRM платформу и UI | Лицензия, ограничения модели, core fork, перенос доменных правил и зависимость от upstream | Сильный кандидат, но только после PoC и license gate |
| C. Twenty как CRM + выборочные доменные расширения | Платформенная база Twenty и сохранение уникальных правил KEY OS | Архитектурная сложность и риск двух источников истины | **Наиболее перспективная гипотеза**, если расширения остаются узкими и все CRM-записи имеют одного владельца |

Гибрид не означает, что два backend одновременно изменяют одни и те же CRM records. Предпочтительная схема для проверки: Twenty — canonical CRM UI/data/API; внешний интеграционный/domain service — только для функций, которые доказанно нецелесообразно реализовать внутри Twenty. Все записи и события имеют ясного владельца, стабильные IDs, idempotency и reconciliation.

## 10. Proof of Concept: одинаковые сценарии для обеих систем

Не строить полноценную CRM. Сначала проверить два сценария, которые выявляют платформенные различия.

### PoC A — основной buyer journey

- создать покупателя;
- создать одну или несколько потребностей;
- создать несколько объектов недвижимости;
- связать объекты с потребностью через сущность подбора с собственными атрибутами;
- записать показ и его результат;
- создать следующее действие;
- посмотреть историю и открыть карточки из связанных записей.

### PoC B — критические правила KEY OS

- два агента и руководитель;
- назначение и переназначение лида;
- доступ агента только к разрешённым лидам;
- shared contact без наследования чужой истории;
- task visibility и индивидуальный handoff открытых задач;
- повторная доставка команды;
- отказ audit write и rollback;
- история назначения/изменения;
- проверка всех сценариев через UI и HTTP API.

### Критерии оценки PoC

Для каждого сценария фиксировать:
1. Сколько функций получилось штатной конфигурацией.
2. Сколько потребовало custom app/workflow/front component.
3. Сколько потребовало core modification.
4. Какие Enterprise-only элементы затронуты.
5. Сколько отдельных компонентов и deployables нужно поддерживать.
6. Насколько удобен сценарий для агента и руководителя.
7. Проходят ли положительные и отрицательные тесты безопасности.
8. Что происходит при повторном запросе, конкурентной записи и сбое.
9. Можно ли обновить Twenty без ручной переделки кастомизаций.
10. Реальные трудозатраты команды на прототип, тестирование и поддержку.

Нельзя оценивать только скорость первого клика или число строк кода. Нужна оценка полного жизненного цикла.

### Условия остановки

Остановить PoC и пересмотреть архитектуру, если:
- требуемое разделение доступа возможно только через недоступный/неприемлемый Enterprise entitlement;
- ключевые сценарии требуют глубокого постоянного форка ядра;
- relation/data model не выдерживает buyer-property-selection сценарий;
- audit trail не обеспечивает обязательную доказуемость операций;
- стоимость интеграции и сопровождения Twenty приближается к собственной реализации без преимущества в пользовательском опыте;
- лицензия/условия эксплуатации не подходят.

## 11. План принятия решения

| Шаг | Результат | Решение, которое можно принять |
|---|---|---|
| 1. Зафиксировать точные source refs и обновить snapshot Twenty | Воспроизводимая база сравнения | Что именно мы сравниваем |
| 2. Инвентаризировать KEY OS main и открытые PR | Матрица фактической готовности по модулям | Что сохранять, что считать только proposal/proof |
| 3. Пройти PoC A на Twenty | Подтверждение UI, модели и отношений | Подходит ли Twenty как основа buyer CRM |
| 4. Пройти PoC B на Twenty | Подтверждение безопасности и доменных правил | Можно ли перенести ценные правила KEY OS |
| 5. License + deployment + integration review | Коммерческие и эксплуатационные ограничения | Допустим ли production путь |
| 6. Сравнить фактические трудозатраты | Смета по задачам, без выдуманных оценок | A/B/C по полной стоимости владения |
| 7. Подготовить ADR | Обоснованное решение владельца | Выбор архитектуры и план миграции/развития |

## 12. Предварительная рекомендация

1. **Не продолжать сейчас массовую разработку новых CRM-функций в KEY OS.** Сохранить репозиторий, ветки, тесты, решения и возможность вернуться.
2. Не удалять и не переписывать существующий код.
3. Не подключать одновременно два writable CRM backend.
4. Продолжить аудит Twenty и сделать два ограниченных PoC.
5. Использовать KEY OS как источник доменных правил, acceptance tests и проверенных паттернов, а не как обязательную платформу.
6. До production решения закрыть лицензионный gate Twenty и security/operations gates.
7. После PoC выбрать A/B/C по фактической трудоёмкости и риску сопровождения.

**Предварительная гипотеза:** Twenty как платформа + перенос только необходимых доменных правил KEY OS может дать лучший баланс скорости, качества и стоимости. Доказательств для окончательного выбора пока недостаточно.

## 13. Источники и проверяемые артефакты

### KEY OS
- [Repository README](https://github.com/nivsuvorov-wq/Agency/blob/main/README.md)
- [Repository status](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/architecture/REPOSITORY_STATUS.md)
- [MVP readiness audit](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md)
- [Unified CRM contract proposal](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/architecture/KEY_OS_UNIFIED_CRM_CONTRACT_PROPOSAL_v0.1.md)
- [Role/permission/scope matrix](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md)
- [Buyer lifecycle contract](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md)
- [Buyer CRM implementation gap report](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md)
- [Open Draft PR #131](https://github.com/nivsuvorov-wq/Agency/pull/131)

### Twenty
- [Twenty architecture index](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/README.md)
- [01 — System overview](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/01-system-overview.md)
- [02 — Data model and tenancy](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/02-data-model-and-tenancy.md)
- [03 — Records, fields and relations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/03-records-fields-and-relations.md)
- [04 — Standard objects and lifecycle](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/04-standard-objects-and-record-lifecycle.md)
- [05 — Permissions and record UI](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/05-permissions-and-record-ui.md)
- [06 — Workflows, events and integrations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/06-workflows-events-and-integrations.md)
- [07 — Security and operations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/07-security-and-operations.md)
- [08 — Extension points and customization](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/08-extension-points-and-customization.md)
- [09 — API and external integrations](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/09-api-integrations-and-external-systems.md)
- [10 — Functional fit matrix](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/docs/architecture/10-functional-fit-matrix.md)
- [LICENSE in inspected Twenty snapshot](https://github.com/nivsuvorov-wq/Agency-twenty/blob/c--fix-relation-table-widget-filtering/LICENSE)

## 14. Ограничения

- Это сравнительный desk audit по GitHub source/docs/PR metadata. Локальная сборка, runtime PoC обеих систем, security penetration test, load test и production deployment не выполнялись.
- KEY OS source status documents are dated 2026-11-01. Later main commits on 2026-12-08 add split Twenty ZIP files, not new KEY OS source code. Open PR #131 is reviewed separately and is not merged.
- Twenty source snapshot was previously imported from upstream commit 2026-07-16; current upstream releases after that snapshot are not compared here.
- Enterprise entitlement, commercial terms, hosting, support and exact cost were not independently confirmed with Twenty.
- No estimates in hours, money, migration duration, or conversion/ROI are made.
- The document is not a legal opinion, security certification, production approval, or owner-approved architecture decision.


---

## Addendum — refresh repository state (2026-12-09, 12:34 MSK)

This refresh checks whether the repository state changed after the source snapshot used above. It is a GitHub metadata/source review only; no build, deployment, runtime test, or workflow was started.

### Current refs

- **KEY OS / Agency main:** HEAD `162d6144677fe349a2e0643186ff7d50bd5822f3` (2026-12-09 09:34 UTC).
- The KEY OS code snapshot remains the one reviewed at `c87195f3fe719093b3582d5efd03b6e8dc3a0111` (2026-12-08 21:43 UTC). Commits after that snapshot only add/update the comparative audit documents and documentation index. The c87195 commit itself adds the ninth split Twenty archive file; it does not change KEY OS application source.
- **Twenty / Agency-twenty:** branch `c--fix-relation-table-widget-filtering`, HEAD `1ca276b12198f7c5c00dfce471c5391eb543cf88` (2026-12-09 09:27 UTC). The latest commit only updates the architecture documentation index; the immediately preceding commit `9ffec8a7b6b2d2282f30af8eab565505f79e0784` adds the functional-fit matrix. No open pull requests were returned for this repository.

### Open KEY OS pull requests — not part of main

The current open PR list contains #127, #129, #131 and #135. Their changes must not be counted as delivered main-branch functionality.

| PR | Scope | Current evidence / boundary |
|---|---|---|
| [#127 Infrastructure Design v1](https://github.com/nivsuvorov-wq/Agency/pull/127) | Hosting, recovery topology, Railway due diligence | Documentation only. No Railway project/resource or deployment was activated. The PR itself says current Event Core routes, login/session, Finance and UI/API integration are not ready for deployment. |
| [#129 Argon2id adapter selection](https://github.com/nivsuvorov-wq/Agency/pull/129) | Selects `argon2@0.45.1` as the candidate adapter | Documentation only; no dependency or runtime integration in this PR. |
| [#131 Auth/CRM/assignment candidate composition](https://github.com/nivsuvorov-wq/Agency/pull/131) | Argon2id login composition, rate limiting, CSRF/Origin, first-slice CRM composition, task mutation and MFA persistence primitives | Still open. The PR explicitly says active `server.mjs` does not inject login/CRM handlers; login and CRM paths remain 404. Interaction/follow-up, manager assignment/reassignment/handoff, MFA recovery and production configuration remain incomplete. Treat as unmerged candidate code, not a working CRM runtime. |
| [#135 Exact RUB decimal inputs](https://github.com/nivsuvorov-wq/Agency/pull/135) | BigInt/kopeck arithmetic and decimal-string boundary for Finance | Still open and not connected to the active runtime/CFO UI. Its description says full CI jobs did not reach runner allocation; focused local checks are not a substitute for complete CI. |

The open PRs were last updated on 2026-11-01. Their present open state was rechecked on 2026-12-09; no later merge into main was found. The main-branch status document remains dated 2026-11-01, so it should not be treated as a live dashboard.

### License finding reconfirmed from the inspected Twenty branch

The branch's `LICENSE` says most of the project is under GNU AGPL v3, while files marked `/* @license Enterprise */` are governed by a separate Twenty Commercial License. That commercial text conditions production use of the Enterprise-licensed software on agreeing to Twenty's Terms and holding a valid Enterprise Edition subscription for the required hosts and seats. Therefore:

- Do not assume every file/function in the repository is available under AGPL.
- Identify the exact Enterprise-marked files required for row-level access and any other must-have capability.
- Obtain a legal review of the applicable AGPL and commercial terms for the intended deployment and modification model.
- Confirm actual entitlement and total subscription cost with Twenty before treating Enterprise-dependent security as an available option.

This is a repository-license reading, not legal advice or confirmation of a quote/plan.

### Effect on the comparative conclusion

The refresh does **not** change the preliminary direction: Twenty remains the stronger candidate as a ready-made general CRM platform; KEY OS remains valuable as a source of domain rules, transaction patterns and acceptance tests. It does strengthen one qualification: recent KEY OS work visible in open PRs narrows some backend gaps, but it does not close the active-runtime/UI integration gap and must not be counted as shipped.

The next decision-grade step remains a bounded PoC, preceded by the Twenty Enterprise/license gate. No platform choice is made by this addendum.


## Current-main and work-order precedence — 2026-12-24 (G158)

This comparative review remains a dated preliminary decision-support artifact, not an active platform-selection instruction. Its 2026-12-09 implementation-gap comparison and later reference to open PR work describe the evidence available at those dates. Current source/wiring status must be taken from the Main Implementation Catalog and Source Manifest; current release and inventory work is governed only by Release Control §3C.

- No decision to replace KEY OS with Twenty, adopt a hybrid, or begin a platform migration is recorded by this document. The bounded PoC and Enterprise/license review remain proposals, not approved work.
- The current product remains PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. PR visibility or source in an open/merged branch does not establish deployed capability or acceptance.
- No Twenty instance, Enterprise entitlement, commercial quote, legal review, provider contract, migration, import, production data transfer, runtime, browser, test or deployment was accessed or performed by this status reconciliation.
- **Disposition: KEEP** as historical comparative research and decision provenance. Do not execute its old next-step sequence without a new owner decision in Release Control.
