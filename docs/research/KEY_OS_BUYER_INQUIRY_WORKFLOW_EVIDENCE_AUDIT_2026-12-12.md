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


## 7. Deep review of the five operational gates (current branch head)

### 7.1 Qualification, lead status and loss/nurture reason

- Manual intake accepts `new`, `in_progress`, `qualified`, `closed`.
- The original `key_leads` schema already contains `qualification_status` (default `pending`) and `disqualification_reason`; these are existing columns, not a reason to add new fields/tables. The lead list query projects `qualification_status`, but the reviewed command contract does not write it; `disqualification_reason` is not surfaced by the reviewed list projection/UI.
- The Event Core `PATCH /api/crm/leads/:id/details` command changes only source, channel, property, interest type/text and next action; it is manager-only. It does not change lead status, qualification status or disqualification reason.
- The reviewed `crm-http.mjs` has no Event Core lead-status/qualification transition route. A legacy Local Admin surface still contains a separate `PATCH /api/leads/:id` status call; this is not evidence that the current Event Core CRM route supports it.
- **Finding: confirmed workflow gap in command/UI, not schema.** The data model already has partial qualification fields, but the current Event Core write surface does not expose a controlled, audited transition or capture its reason. Reuse the existing columns; define the meaning/order of `qualification_status`, whether `closed` means lost or resolved, and required reason semantics before implementation. Do not add a parallel qualification aggregate or silently overload `closed`.

### 7.2 Interaction outcome and next-task ergonomics

- `crm-repository.mjs::recordInteractionAndCreateTask` requires `nextTask.title` and `nextTask.dueAt`, then commits interaction + task + two audit events atomically.
- HTTP validation rejects an interaction payload without a complete `nextTask`.
- Local Admin labels the form “Новое взаимодействие и следующая задача”; task title and due date are HTML-required.
- Migration 003 makes `key_tasks.interaction_id` NOT NULL and UNIQUE, so a no-follow-up interaction cannot currently be stored through the same command/schema.
- **Finding: confirmed rigidity, not necessarily a defect.** This guarantees follow-up discipline, but blocks honest recording of conversations that genuinely require no further action. Before relaxing it, decide whether no-follow-up is a valid explicit outcome and whether the task should remain one-to-one with an interaction. If approved, the smallest likely change is nullable `interaction_id` plus optional nextTask in the existing command; no new aggregate is indicated.

### 7.3 Viewing: calendar event, property and outcome

- Calendar events are linked to lead and contact, have attendees, start/end, location, status and version; reminder jobs are enqueued transactionally for scheduled events.
- The calendar event contract and `key_calendar_events` schema have no `property_id` or property reference. Calendar status only records scheduled/completed/cancelled.
- Shortlist status `presented` is a property-specific shortlist state, not evidence that a physical viewing happened.
- Interaction can record a meeting and free-text outcome, but it does not provide a structured viewing result tied to a specific property.
- **Finding: confirmed traceability gap.** The current records can schedule a meeting, but cannot reliably answer “which property was shown, and what was the client's reaction?” A schema change is justified only if the agency needs this as a measurable daily process. Prefer extending the existing calendar event with an optional property link and structured outcome over creating a separate Showing aggregate, unless multiple properties per one viewing session are a real requirement.

### 7.4 Assignment, SLA and overdue control

- The Event Core assignment route is present: GET preview and POST assignment, guarded by mutation verification; repository checks manager authorization, expected lead version, active/eligible agent and explicit task handoffs on reassignment.
- Manager operations overview reports assigned leads, open/overdue tasks, due within 24h, unassigned leads and leads untouched for 48h. “Untouched” is currently a fixed 48-hour query based on absence of outbound interaction.
- The reviewed assignment command does not itself enforce a first-response deadline or auto-assign policy. The 48-hour signal is a fixed report threshold, not a configurable SLA engine.
- **Finding: core manual assignment and operational visibility exist; policy-driven SLA is partial.** Do not add a new SLA service yet. First define response targets by source/lead type, business hours, what counts as first response, reassignment/escalation owner and exception handling. Then see whether the existing workflow policies/background queue can implement the first policy.

### 7.5 Booking and inventory invariants

- Deal creation locks the lead, verifies active booking agent and checks canonical property/project availability.
- Property-backed booking requires property status `available`; booking inserts the deal, changes property to `reserved`, writes property history and audit in the same transaction. The conditional update protects against concurrent reservations.
- Deal lifecycle permits only explicit ordered transitions; completion changes reserved property to sold, cancellation returns it to available, with history/audit.
- **Finding: strong source-level invariant coverage.** Keep deal as the booking/transaction aggregate, not as a pre-booking opportunity. Do not add another booking or opportunity entity. Runtime/database behavior remains unverified.

## 8. Implementation gate and next decision

The source gap is confirmed. The owner has since **partially approved D-INT-06**: the conceptual split into commercial outcome, operational work state, sales stage, qualification outcome and responsible agent/assignment is approved. Exact enum values, transition graph, reasons, permissions and legacy-value inventory remain unapproved. The repository proposal records this limited scope; do not treat it as approval of every transition.

A further reconciliation found incompatible drafts:
- the proposal starts with `open / paused / won / lost`, then separates commercial outcome and work state;
- the buyer CRM lifecycle contract uses `unassigned / active / paused / inactive_exchange / closed / completed`;
- older buyer CRM lifecycle/process drafts allowed eligible agents to claim exchange leads; this was superseded by the later explicit owner-approved manager-only routing decision recorded in the 2026-12-13 manager dispatch design;
- the exact canonical stage dictionary, permissions, exchange preview and reopen policy are not fully approved.

Existing business rules remain valid: `won` after signed contract; booking is not won; three qualifying unanswered outbound phone calls on three distinct calendar days move a lead to inactive exchange; do-not-contact never routes to exchange; assignment/reassignment preserves history and open tasks require explicit individual handoff.

**Next safe action:** finalize the exact values/transitions and dependent permission decisions under D-INT-06, then run the existing read-only data preflight against the target database. Only after those remaining gates are approved should a versioned/idempotent/audited Event Core mutation command and role-aware UI be implemented. Reuse existing qualification columns; do not create a parallel qualification aggregate. Exchange allocation is manager-only; agent self-claim is prohibited by the later explicit owner-approved decision in the lifecycle proposal.

See `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md` for the detailed decision brief.

**No lifecycle code/schema changes were made.** Static review only; no tests, Actions, migrations, production data queries or deployment were run.


## 9. Financial qualification UI — focused source audit (2026-12-12)

The Local Admin agent path is lead record → «Подбор» tab → `renderBuyerMatching()`. Existing controls include budget min/max, payment_methods, mortgage_preferred, desired_move_in and notes; the save handler uses the existing buyer-matching PUT endpoint. The repository persists only these existing requirement fields. No dedicated financial readiness or provenance record exists.

The budget range participates in property suggestions; payment method and mortgage preference do not. Suggestion score is a property criteria match (city, district, budget, rooms, area), not financial readiness or likelihood to buy. The UI copy should state this explicitly. See `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_LOCAL_ADMIN_UI_AUDIT_2026-12-12.md` for line-level source findings and a minimal UI-only proposal. Static inspection only; no runtime validation and no code change.

### Contact identity and deduplication current-main correction — 2026-12-24 (G131)

The previous summary that manual intake simply normalizes and serializes contact identity is incomplete. Two composed writers differ materially:

- Provider ingress auto-attaches a lead to one matching contact; phone/email resolving to different contacts returns 409 without a durable review case. Differing non-empty contact fields are stored in `raw_metadata.contactConflicts` (PII duplication).
- Manual purchase intake rejects any existing phone/email match before creating a contact/lead. It creates no provisional contact or review case.
- The safer contact-point/review-case implementation remains isolated under `spikes/contact-identity-review`; it is not the canonical writer, migration or mounted queue.

Therefore contact identity remains PARTIAL / INCONSISTENT / NOT RELEASE ACCEPTED. The approved no-silent-attach/manual-review invariant is not satisfied consistently. A-19–A-22 remain NOT RUN; do not claim end-to-end deduplication acceptance.
