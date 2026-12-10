# KEY OS — Buyer Inquiry Workflow Evidence Audit

**Дата:** 2026-12-12  
**Ветка:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151  
**Основание:** статическая проверка исходников candidate snapshot, Event Core repositories, SQL migrations, HTTP handler, runtime composition и Local Admin UI.  
**Статус:** evidence audit; не является runtime/production acceptance.

## 1. Вывод для продукта

KEY OS уже содержит заметно больше реального CRM-контура, чем можно заключить из недавнего фокуса на Workflow Runtime. В частности, найдены реальные таблицы, репозитории, HTTP endpoints и UI-потоки для ручного создания лида, назначения, взаимодействий с обязательной следующей задачей, календаря, buyer requirements, property matching, shortlist, booking и deal lifecycle.

Следовательно, следующий разумный шаг — **не добавлять новые доменные сущности и не продолжать универсальный workflow runtime**, а проверить целостность существующего пути покупателя, закрыть подтверждённые разрывы и довести один сценарий до понятного ежедневного использования агентом и руководителем.

При этом «есть код» не равно «работает в production»: миграции, deployment, runtime acceptance и сквозные проверки в этом цикле не выполнялись.

## 2. Evidence matrix

| Этап / результат для агентства | Найденная реализация | Статус по исходникам | Подтверждённый разрыв / следующий вопрос |
|---|---|---|---|
| Захват входящей заявки | Внешний ingress adapter/repository; `manual-lead-repository.mjs`; `POST /api/crm/leads`; создание контакта/лида, нормализация телефона/email, advisory locks, защита от дубля и idempotency; Local Admin create flow | **IMPLEMENTED IN SOURCE** | В ручном потоке создание лида ограничено manager role. Нужно проверить доступность и UX реальных каналов/форм, а также полноту source/channel/external ID/consent для всех каналов. |
| Контакт и дедупликация | Канонический `key_contacts`, контактные scope/search repositories; manual lead repository нормализует phone/email и сериализует совпадающие identity keys | **PARTIAL** | Не доказано наличие полноценного сценария merge/review неоднозначных совпадений и нескольких лидов одного контакта с управляемой историей identity decisions. |
| Первичная квалификация | Lead status в ручном intake: `new / in_progress / qualified / closed`; поля interestType/interest/property; отдельный buyer requirement | **PARTIAL** | Отдельный guided qualification workflow, обязательные ответы, disqualification reason/nurture reason и аналитика причин не подтверждены. Не создавать новый aggregate до проверки lead details/status commands. |
| Назначение / переназначение | `lead-assignment-repository.mjs`; `key_lead_assignments`; transactional lead/task handoff с expected versions, eligibility policy, immutable history; API preview/assign; manager UI; notification projection | **IMPLEMENTED IN SOURCE** | Требуется продуктовая проверка правил round-robin/SLA и реального назначения при автоматическом intake. Нельзя считать автоматическую маршрутизацию доказанной только из наличия ручной команды. |
| Требования покупателя | `key_buyer_requirements`; `buyer-matching-repository.mjs`; scoped GET/PUT API; Local Admin form | **IMPLEMENTED IN SOURCE** | Сейчас одна изменяемая запись требования на lead. История версий/изменений требований как самостоятельная история не обнаружена; оценить, нужна ли она в первом релизе или достаточно audit events. |
| Подбор объектов | Каталог developers/projects/properties; suggestion query по доступным объектам и критериям; shortlist items со статусами proposed/presented/interested/rejected/removed; API и UI | **IMPLEMENTED IN SOURCE** | Shortlist не фиксирует явно факт отправки/доставки клиенту и ответ клиента отдельным подтверждённым событием. Проверить, нужен ли это отдельный сценарий, или текущие статусы и interaction timeline покрывают MVP. |
| Коммуникация и следующий шаг | `key_interactions`, `key_tasks`; `recordInteractionAndCreateTask` атомарно создаёт interaction + обязательную следующую задачу + audit/outbox; agent UI form | **IMPLEMENTED IN SOURCE** | Контракт требует следующую задачу при каждой записи interaction. Проверить, не мешает ли это фиксировать завершённый звонок без нового follow-up; если мешает — уточнить UX/командный контракт, а не добавлять сущность. |
| Просмотр / встреча | `key_calendar_events`, attendees, scheduled/completed/cancelled, calendar API/UI, reminder notifications | **PARTIAL** | Calendar event привязан к lead, но специализированные outcomes viewing (showed/no-show/client reaction/property-specific result) не подтверждены. Сначала проверить, можно ли выразить просмотр как calendar event + interaction; не создавать отдельный Showing aggregate без доказанной необходимости. |
| Оффер / переговоры | Отдельная стадия «negotiation» есть в legacy/prototype stage vocabulary; canonical offer/negotiation repository/table/API в проверенном runtime-контуре не найдены | **UNKNOWN / LIKELY GAP** | До разработки выяснить, нужен ли полноценный offer record или достаточно зафиксировать terms/outcome в lead interaction до booking. |
| Бронирование | `key_deals`; `deal-repository.mjs`; manager-only `POST /api/crm/leads/:id/deals`; booking transaction резервирует canonical property, связывает lead/contact/booking agent и audit | **IMPLEMENTED IN SOURCE** | Deal создаётся как подтверждённое бронирование, а не как ранняя opportunity. Это корректная граница; не переиспользовать deal как универсальный pipeline record. |
| Сопровождение сделки | `key_deal_lifecycle_events`; append-only transitions: booking_confirmed → documents_preparation → mortgage_approval → contract_preparation → contract_signed → registration → completed/cancelled; API + UI | **IMPLEMENTED IN SOURCE** | Не подтверждены документы/checklists, ответственные по каждому milestone, сроки/SLA и структурированные причины срыва. Это может быть следующим реальным workflow после завершения buyer inquiry MVP. |
| Руководитель: контроль реакции и нагрузки | `crm-operations-repository.mjs`: assigned leads, open/overdue tasks, unassigned leads, untouched leads; KPI/notifications repositories | **PARTIAL** | Есть операционные сигналы, но не доказана полноценная SLA-модель по источникам/командам и управляемые пороги/эскалации. |
| Пользовательский UI | Local Admin `public/app.js` содержит lead create, assignment, buyer matching/suggestions/shortlist, interaction, calendar, deal lifecycle forms и вызовы соответствующих endpoints | **IMPLEMENTED IN SOURCE / ACCEPTANCE PENDING** | Наличие вызовов в UI подтверждено статически. Реальное поведение, удобство, ошибки, адаптивность и единый сквозной UX не проверялись. |

## 3. Проверенные ключевые source anchors

- Runtime composition: `apps/event-core/server/src/first-slice-crm-runtime.mjs` — создаёт и передаёт в CRM HTTP handler lead, assignment, manual lead, interaction/task, calendar, catalog, buyer matching, deal, lifecycle, operations и notification repositories.
- HTTP surface: `apps/event-core/server/src/crm-http.mjs` — endpoints для lead intake, assignment, buyer matching/suggestions, shortlist, deal creation/lifecycle, interactions и calendar events.
- UI: `apps/local-admin/public/app.js` — статические вызовы buyer-matching, shortlist, interactions, calendar events, assignment, deals и lifecycle.
- Core repositories: `manual-lead-repository.mjs`, `lead-assignment-repository.mjs`, `crm-repository.mjs`, `buyer-matching-repository.mjs`, `deal-repository.mjs`, `deal-lifecycle-repository.mjs`, `crm-calendar-event-repository.mjs`, `crm-operations-repository.mjs`.
- Canonical schema: migrations `001`, `003`, `011`, `017`, `023`, `024`, `025`, `026`, `030`, `035`, `036`.

## 4. Что не следует создавать сейчас

1. **Отдельный Contact Inquiry / Opportunity aggregate** — пока не доказано, что lead + contact + buyer requirement + shortlist + interaction + task не покрывают путь до брони.
2. **Отдельный Showing aggregate** — сначала проверить calendar event + interaction; специализированная сущность оправдана только если нужны независимые property-specific outcomes, участники, reschedule/no-show и аналитика.
3. **Отдельный Offer/Negotiation aggregate** — пока не подтверждены реальные требования к версиям условий, counteroffers, approval и юридически значимой истории.
4. **Историю buyer requirement отдельной таблицей** — audit уже существует; отдельная версионная модель нужна только если агентам требуется сравнивать версии и восстанавливать состояние.
5. **Новые очереди, scheduler, automation microservices и универсальные runtime layers** — текущий CRM уже имеет задачи, calendar reminders, notification projections, existing background queue и workflow foundation. Новый слой допустим только после конкретного сценария, который не закрывается существующими механизмами.

## 5. Следующий ограниченный продуктовый этап

**Цель:** сделать один путь «новая заявка → назначенный агент → квалифицированная потребность → подбор → коммуникация/следующая задача → просмотр → бронирование» проверяемым и удобным, не добавляя новые сущности.

Порядок:
1. Проверить lead lifecycle/status command и выяснить, где фиксируются квалификация, отказ и nurture; сопоставить с UI.
2. Проверить, что interaction/task form поддерживает реальные исходы звонка/сообщения и не заставляет создавать искусственную задачу.
3. Проверить связку calendar event ↔ property ↔ interaction: можно ли записать результат показа без нового aggregate.
4. Проверить полный менеджерский маршрут назначения, SLA и overdue/untouched сигналов.
5. Проверить booking preconditions: lead assignment, property availability, deal identity, property reservation and lifecycle.
6. Составить список только тех UX/API gaps, которые блокируют ежедневный сценарий; затем выбрать один вертикальный срез.

**Acceptance criteria продуктового среза:**
- Ни одна входящая заявка не остаётся без контакта, источника и видимого владельца/очереди.
- Руководитель видит unassigned, untouched и overdue заявки/задачи без ручного экспорта.
- Агент может квалифицировать клиента, сохранить структурированную потребность, подобрать объект, зафиксировать коммуникацию и следующий шаг.
- Просмотр имеет дату/время, участника, объект и понятный исход (либо обоснованно остаётся calendar event + interaction).
- Бронирование невозможно на недоступный объект; deal lifecycle сохраняет отдельные этапы сделки.
- Повтор запроса не создаёт дубликаты; изменения проходят через защищённые Event Core commands и audit.

## 6. Ограничения проверки

- Это чтение исходников и статическое сопоставление маршрутов; runtime не запускался.
- Не проверялись PostgreSQL миграции на реальной БД, production deployment, внешние webhooks, реальные каналы связи, provider credentials и права production окружения.
- GitHub Actions и тесты не запускались по прямому решению владельца из-за billing limit.
- Статусы в таблице означают наличие source/schema/API/UI anchors, а не подтверждённую production-доступность или успешный end-to-end сценарий.
- Никаких schema/API/runtime изменений в рамках этого аудита не вносилось.
