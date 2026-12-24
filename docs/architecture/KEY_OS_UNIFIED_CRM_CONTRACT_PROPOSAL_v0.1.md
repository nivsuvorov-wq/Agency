# KEY OS — единый контракт CRM для одного агентства

**Версия:** 0.2  
**Статус:** PROPOSAL / NOT APPROVED / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Основание:** owner decision «одно агентство / одно юридическое лицо» (зафиксировано в PR #16), buyer operating process v0.1, buyer lifecycle contract v0.1, текущий source tree Event Core и Local Admin.

> Этот контракт заменяет предыдущую редакцию v0.1. Владелец определил бизнес-границу KEY OS: одно агентство недвижимости и одно юридическое лицо. Обязательная multi-tenant/SaaS-модель, таблицы организаций и межорганизационные memberships не входят в текущую архитектуру. Внутренняя аутентификация, права сотрудников, разграничение доступа, аудит и защита данных остаются обязательными. Документ не утверждает canonical backend, identity provider или production schema.

## 1. Цель первого CRM-контура

Первый рабочий контур должен позволять агентству:

1. принять обращение покупателя из разрешённого источника;
2. показать новую заявку руководителю в общей очереди;
3. назначить одного ответственного агента;
4. дать агенту вести покупательский запрос, фиксировать звонки/сообщения/встречи и следующее действие;
5. после трёх квалифицирующих недозвонов в три разных календарных дня перевести лид в биржу;
6. позволить одному свободному агенту забрать лид;
7. сохранить полную историю при переназначении и передаче;
8. дать руководителю достоверный обзор очереди, нагрузки и просроченных действий.

Сейчас не нужны AI-оценка лидов, автоматическое распределение, сложная BI, voice AI, микросервисы, SaaS-биллинг или несколько юридических контуров. Сначала должны надёжно работать базовые операции и учёт.

## 2. Архитектурная граница

```text
Event Core UI ───────┐
                    ├──> One Canonical CRM API ──> Domain services ──> PostgreSQL
Local Admin UI ─────┘              │                      │
                                  │                      ├── trusted identity
Agency employees / sessions ──────┘                      ├── permissions + record scope
                                                         ├── lifecycle + assignment
Provider ingress ────────────────────────────────────────┤
                                                         └── audit + outbox
```

Это логическая схема, а не требование создавать отдельный deployable сервис.

- Один backend владеет общими CRM-записями и всеми доменными изменениями.
- Event Core и Local Admin могут быть разными интерфейсами/рабочими пространствами, но не независимыми writable CRM.
- Пользователь и его роль определяются сервером. Клиентские поля user/role не являются доказательством личности или полномочий.
- Все запросы к данным проходят серверную проверку доступа по роли и конкретной записи.
- PostgreSQL остаётся целевым хранилищем shared CRM data.
- Внешняя заявка принимается по серверному credential конкретного источника; тело webhook не выбирает компанию или организацию — у KEY OS одна компания.

## 3. Сравнение существующих кандидатов

| Кандидат | Полезная основа | Основные пробелы |
|---|---|---|
| Event Core | Активный PostgreSQL server для ingress; отдельные contacts/leads; provider attribution; interactions/tasks; idempotency; CRM handler и scoped repositories как заготовки | CRM handler не подключён к активному HTTP server; нет trusted session runtime; manager-wide lead read scope добавлен в candidate PR #29 (не в `main`); atomic interaction + next-task + audit добавлен в candidate PR #30 (не в `main`); manager assign/reassign, lifecycle, assignment history и exchange отсутствуют; часть связей БД требует усиления |
| Local Admin | Готовые role-scoped repository patterns; optimistic concurrency; транзакции и audit rollback; manager/agent visibility tests | Активный server использует local JSON; PostgreSQL schema/adapter — draft; контактные поля встроены в lead; draft содержит organizations/memberships, не нужные для утверждённой модели одного агентства |
| Новый отдельный backend | Чистая граница владения | Третий runtime и дополнительная поддержка до доказанной необходимости |

**Состояние candidate branches на 2026-10-31:** PR #29 подтверждает manager-wide lead reads (включая unassigned) с PostgreSQL acceptance; PR #30 подтверждает атомарную запись interaction + next task + audit, включая idempotency conflict/replay tests. Оба PR остаются draft и не входят в `main`; эти результаты нельзя описывать как действующую production-функциональность. Dedicated assignment/reassignment, assignment history и lifecycle/exchange остаются gaps.

**Предварительная техническая рекомендация:** первым кандидатом для vertical slice считать Event Core server: у него уже есть активный PostgreSQL server path и более близкая CRM-модель contacts/leads/interactions. Из Local Admin можно переносить проверенные patterns role-based SQL scope, optimistic concurrency и atomic audit, но не переносить multi-tenant таблицы и membership model. Это рекомендация для технического spike, а не утверждение D-01.

## 4. Каноническая модель данных

Модель рассчитана на одно агентство. В текущем срезе не создавать сущности organizations, tenant memberships и обязательный organization_id на каждой записи.

| Сущность | Назначение | Ключевые связи |
|---|---|---|
| `users` | Учётные записи сотрудников агентства | sessions, assignments, activities, tasks, audit |
| `sessions` | Серверные сессии, срок действия, отзыв | user |
| `contacts` | Карточка человека и его контактные каналы | один contact — много leads |
| `leads` | Отдельное обращение/сценарий покупки | contact, assignments, activities, tasks |
| `lead_assignments` | История назначения, снятия, переназначения и claim | lead, previous/new user, actor |
| `activities` | Фактические звонки, сообщения, встречи | lead, contact, actor |
| `tasks` | Следующее действие, исполнитель и срок | lead, assignee, creator |
| `audit_events` | Кто и что изменил в системе | actor, entity, request |
| `external_events` | Входящие доставки, дедупликация, retry/failure | provider, external event key, lead |
| `outbox_events` | Надёжные side effects после commit | aggregate/event identity |

### 4.1 Контакт и лид — разные объекты

- Contact — человек, его контактные каналы и предпочтения связи.
- Lead — отдельный запрос покупателя со своим источником, требованиями, ответственным и lifecycle.
- Один человек может иметь несколько leads, включая разные сделки, которые ведут разные agents.
- Contact является общей сущностью, но агент читает его только если хотя бы один связанный lead назначен этому агенту. Это не открывает ему чужие leads, activities или tasks; manager-wide lead read не даёт contact-detail access.
- Совпадение нормализованных телефона/email создаёт warning и manual-review candidate. Автоматический merge запрещён; объединение возможно только вручную, с проверками связей и audit.
- Не дублировать без необходимости полный PII payload в lead, activity notes и audit.

### 4.2 Lead — минимальные поля

- `id`, `contact_id`;
- `source`, `provider`, external source identifiers;
- безопасная ссылка/снимок существенных параметров обращения;
- `status`, `stage`, `close_reason`;
- `current_assignee_user_id`;
- `received_at`, `created_at`, `updated_at`, `version`;
- необходимые lifecycle timestamps: `paused_until`, `completed_at`.

Не превращать `raw_metadata` в альтернативную схему CRM. Исходный payload хранить только в объёме, необходимом для обработки, с отдельными правилами доступа и retention.

### 4.3 Assignment — история отдельно от текущего владельца

История назначений append-only. Типы событий:

- `manager_assign`;
- `manager_reassign`;
- `release_to_exchange`;
- `exchange_claim`;
- при необходимости `system_release` для деактивации сотрудника после утверждения политики.

Каждая запись содержит lead, previous assignee user, new assignee user, actor user, event type, timestamp, request/idempotency reference и reason (nullable для первичного назначения, mandatory для переназначения). Текущий ответственный на lead — проекция текущего состояния, а не замена истории.

### 4.4 Не смешивать activity, task, audit и external event

- Activity — что фактически произошло во взаимодействии с клиентом.
- Task — что предстоит сделать.
- Audit — какое изменение системы произошло и кто его выполнил.
- External event — какая доставка пришла от внешнего источника, повторилась или завершилась ошибкой.
- Outbox — какое событие нужно надёжно отправить после фиксации транзакции.

## 5. Состояние лида: два независимых измерения

### Lifecycle status

| Key | Значение | В активной очереди агента | В бирже |
|---|---|---:|---:|
| `unassigned` | Ожидает назначения руководителем | Нет | Нет |
| `active` | В активной работе | Да, у ответственного | Нет |
| `paused` | Работа временно приостановлена | По сроку follow-up | Нет |
| `inactive_exchange` | Три квалифицирующих недозвона в три разных дня | Нет | Да |
| `closed` | Работа завершена без сделки | Нет | Нет |
| `completed` | Подтверждён критерий завершения сделки | Нет | Нет |

### Buyer journey stage

`intake → first_contact → qualification → search → presentation → decision → reservation → transaction → aftercare`

Stage описывает прогресс покупательского пути, status — операционное состояние. Нельзя объединять их в одно поле или менять стадию только из-за отправленного сообщения/истечения времени.

### Close reasons

`not_relevant`, `not_a_fit`, `do_not_contact`, `invalid_contact`, `duplicate_request`, `buyer_declined`, `other`.

Для `other` обязательно пояснение. Недозвон не является close reason: это `inactive_exchange`. Если клиент просит больше не связываться, лид закрывается с `do_not_contact` и не попадает в биржу.

## 6. Три разных дня и SLA первого контакта

Квалифицирующая попытка — исходящий телефонный звонок с outcome `no_answer`, фактическим `occurred_at`, actor и idempotency key.

- Считаются уникальные календарные даты в часовом поясе агентства.
- Несколько звонков за один день дают один день.
- Сообщение, письмо, входящий пропущенный звонок и неверный номер не увеличивают счётчик.
- После третьего distinct local date лид атомарно переходит в `inactive_exchange`.
- Первый контакт: целевой срок 5 минут после регистрации заявки в CRM в рабочее время. Вне рабочего времени — начало следующего рабочего периода.
- Рекомендуемый timezone для Воронежа — `Europe/Moscow`; это не означает, что он уже установлен.
- Рабочий график и праздничный календарь пока не определены.
- Второго обязательного звонка через два часа в утверждённом правиле нет.

Запись activity, проверка distinct days, смена status, освобождение assignee, assignment history и audit должны быть одной транзакцией. Повтор команды не должен создавать дубль или повторно увеличивать счётчик.

## 7. Trusted principal и внутренняя авторизация

Каждый защищённый запрос получает principal, сформированный сервером после проверки действительной сессии и пользователя:

- `user_id`;
- активный статус пользователя;
- роль и permissions, загруженные из доверенного источника;
- `session_id`/hash, состояние сессии и auth method;
- request/correlation ID.

В principal нет organization_id и membership_id: у текущей версии один бизнес-контур и нет межорганизационного членства.

Запрещено принимать `user_id`, `role`, `permissions`, `assigned_to` или `is_admin` из client payload как доказательство полномочий.

Каждый защищённый запрос проверяет:

1. Сессия существует, не истекла и не отозвана.
2. Пользователь активен.
3. Permission разрешает действие.
4. Resource scope разрешает доступ к конкретному lead/contact/task.
5. Для cookie sessions проверены CSRF и Origin.
6. Неизвестное или отсутствующее правило означает deny.

Scope проверяется в SQL/repository query, а не только в UI. Direct ID, list, search, dashboard, tasks, activities и exports подчиняются той же политике.

## 8. Предлагаемая матрица permissions

Проектная матрица, не утверждённая целиком. Роль — шаблон permissions, а не универсальный пропуск.

| Permission / действие | Manager | Agent |
|---|---:|---:|
| `leads.read.all` | Да | Нет |
| `leads.read.assigned` | Да | Да |
| `leads.read.unassigned` | Да | Нет |
| `leads.assign` | Да | Нет |
| `leads.reassign` | Да | Нет |
| `leads.read.exchange` | Да, только минимальный preview до claim (рекомендация; поля OPEN) | Да |
| `leads.claim_exchange` | Нет* | Да |
| `leads.update.assigned` | Да | Да |
| `leads.change_stage.assigned` | Да | Да |
| `activities.create.assigned` | Да | Да |
| `tasks.read.scoped` | Только открытые tasks lead в процессе reassignment (узкое handoff право) | Task assignee OR current responsible agent of linked lead |
| `tasks.update.scoped` | Только явное per-task handoff; остальные действия по отдельным permissions | Task assignee OR current responsible agent, в пределах отдельной transition policy |
| `leads.close` | Да | Требует решения |
| `leads.reopen` | Да | Нет |
| `audit.read.all` | Да, отдельное разрешение | Нет по умолчанию |
| `users.manage` | Требует отдельного решения | Нет |

* Руководитель может вручную назначить лид из биржи конкретному агенту. Самостоятельный claim предназначен агенту. Администратор/operations не получают автоматически бизнес-права только по названию роли.

## 9. Команды API — явные операции вместо свободного PATCH

Названия иллюстративны, это не существующие routes.

| Command | Кто вызывает | Результат |
|---|---|---|
| `createInboundLead` | Доверенный provider ingress / разрешённый manual fallback | Идемпотентный lead `unassigned/intake` |
| `assignLead` | Manager | Current assignee + assignment history + audit |
| `reassignLead` | Manager | Смена владельца с expected version и причиной |
| `recordActivity` | Agent по назначенному lead / manager в пределах полномочий | Activity + optional next task + no-answer evaluation |
| `claimExchangeLead` | Активный agent | First-claim-wins; status active; assignment history |
| `changeLeadStage` | Responsible agent / manager | Проверенный переход стадии и audit |
| `pauseLead` / `resumeLead` | Responsible agent / manager | Status + reason + follow-up |
| `closeLead` | После утверждения permission policy | Closed + mandatory close reason |
| `completeLead` | После утверждения completion milestone | Completed + evidence |

Generic lead update не может менять assignee, lifecycle status или stage без соответствующей domain command. Actor определяется только сервером.

Ошибки: 401 unauthenticated; 403 forbidden; 404 not found/not visible; 409 conflict/stale version/claim race; 422 validation error; 503 dependency unavailable.

## 10. Transaction and concurrency invariants

1. Assign/reassign: manager permission + active target agent + expected version + assignment history + audit — одна транзакция.
2. Exchange claim: условное обновление только если status всё ещё `inactive_exchange` и current assignee отсутствует; ровно один победитель.
3. Record no-answer: idempotent activity insert + distinct-day calculation + optional status transition + assignment release + audit — одна транзакция.
4. Stage/status transition: проверка исходного состояния + optimistic version + audit — одна транзакция.
5. Audit write failure откатывает связанную критическую мутацию.
6. Provider event idempotency scope включает server-side provider credential/source mapping; входящий payload не выбирает владельца или область данных.
7. External side effects идут через outbox после commit.
8. Повторный запрос с тем же idempotency key возвращает исходный результат.
9. Ошибки concurrency явны; UI обновляет данные после conflict, а не перезаписывает их молча.

## 11. Task ownership and visibility — owner-decided, implementation open

**OWNER-DECIDED (2026-10-31):**
- Each task has its own assignee; the assignee may differ from the current lead owner.
- A task is visible to its assignee OR the current responsible agent of its linked lead.
- Task visibility does not grant unrestricted access to the lead, contact, other leads, or their private histories.
- During lead reassignment, the manager explicitly chooses the recipient of each open task individually. No automatic bulk transfer is allowed. Every choice must be persisted and audited.
- Manager receives a narrow capability to view and choose recipients for open tasks linked to the lead being reassigned; this does not grant general task read or task lifecycle permissions.

**Implementation remains OPEN:** define eligible task recipients, manager handoff UI/command, atomicity between lead reassignment and all task handoff choices, rollback behavior, audit events, and task behavior during exchange claim. A partial handoff must not commit. Completed/cancelled tasks remain historical and are not reassigned.

## 12. Минимальные экраны/очереди

### Руководитель
- новые необработанные заявки;
- просроченный первый контакт по 5-минутной цели;
- активные лиды по агентам и стадиям;
- лиды без следующей задачи;
- биржа неактивных лидов и история claim;
- приостановленные лиды с датой следующего действия.

### Агент
- мои активные лиды и ближайшие задачи;
- просроченные/сегодняшние задачи;
- биржа неактивных лидов с явным действием «Забрать»;
- недавно забранные лиды.

Агент не видит unassigned очередь и чужие активные лиды. Сначала базовые счётчики, KPI и конверсии — только после накопления достоверной истории.

## 13. Acceptance tests — до включения CRM routes

### Identity / permissions / employee scope
1. Запрос без сессии не читает CRM данные.
2. Истёкшая/отозванная сессия и неактивный user не имеют доступа.
3. Agent A не видит lead Agent B через list, search, dashboard, tasks, activity, export и direct ID.
4. Agent A не может изменить assignee или назначить lead через generic update.
5. Manager видит все leads агентства и назначает только активного agent.
6. Подмена user/role/permissions в payload или headers не меняет server principal.
7. CSRF/Origin failure блокирует cookie-auth mutation.
8. Admin/operations/viewer не получают неявных прав.

### Lifecycle / assignment
9. Новый inbound lead создаётся один раз в `unassigned/intake`.
10. Manager assignment сохраняет actor/time/history.
11. Manager reassignment сохраняет прежнего владельца и activities; по каждой открытой task менеджер отдельно выбирает нового исполнителя, а handoff выполняется атомарно и аудируется.
12. Один contact с двумя leads, назначенными разным agents: оба агента читают общий contact через свой lead, но не видят чужие leads и их private history.
13. Task доступна assignee и current lead owner; агент вне обоих scope получает deny.
14. Task assignee может отличаться от lead owner; task read не открывает полный lead/contact context.
15. Переназначение lead требует отдельного выбора recipient для каждой открытой task; пропущенный выбор или ошибка одной передачи откатывает всю операцию.
16. Reassignment без reason отклоняется до записи; initial assignment без reason допускается.
17. Same-agent assignment возвращает no-op и не добавляет assignment-history/audit row.
18. Совпадающий phone/email создаёт warning/manual-review candidate; никакого автоматического merge или silent link.
12. Invalid transition возвращает conflict/validation error и не меняет данные.
13. Do-not-contact закрывается с `do_not_contact` и не попадает в exchange.
14. Два параллельных exchange claim дают ровно одного победителя.
15. Повтор claim/retry не создаёт вторую assignment event.

### Calls / SLA / idempotency
16. Один unanswered outbound phone activity на каждом из трёх разных local dates переводит lead в exchange.
17. Три unanswered calls за один local date дают один distinct day.
18. Message/email/inbound missed call/invalid number не учитываются.
19. Повтор recordActivity с тем же idempotency key не дублирует activity.
20. После exchange claim прежняя история доступна новому ответственному.
21. Сбой записи audit откатывает assignment/status/activity transition целиком.
22. First-response due calculation учитывает agency timezone и working calendar.

### Data quality / provider ingress
23. Duplicate provider event не создаёт второй lead.
24. Неизвестный provider credential не принимается.
25. Неоднозначное совпадение контакта идёт в review, а не auto-merge.
26. Ошибка внешней зависимости видна как retryable/failed event, не теряет обращение молча.

## 14. Последовательность реализации

### Step 0 — contract freeze
- подтвердить D-01 и D-03..D-10;
- зафиксировать lifecycle/status transitions и permission identifiers;
- определить agency timezone/work calendar;
- определить минимальные поля contact/lead.

### Step 1 — technical spike
- проверить Event Core server как предпочтительный host для первого slice;
- подключить trusted principal к тестовому host без доверия client identity;
- доказать assigned-agent SQL scope и manager scope;
- проверить transaction: activity + task + assignment + audit;
- проверить first-claim-wins;
- всё на disposable PostgreSQL и synthetic fixtures.

### Step 2 — first backend slice
- trusted session/principal;
- manager unassigned queue + assign/reassign;
- agent-scoped lead list/detail;
- activity + next task;
- three-distinct-days no-answer;
- inactive exchange + atomic claim;
- audit and basic manager counters.

### Step 3 — UI integration
- один API client/contract;
- Event Core и/или Local Admin становятся клиентами одного API;
- localStorage/JSON не являются источником истины для CRM;
- error/loading/conflict states.

### Step 4 — source integrations
Подключать по одному источнику после проверки официального provider contract, credential, retry/idempotency, PII scope и ручного fallback.

## 15. Открытые решения

| ID | Решение | Статус | Что требуется |
|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OPEN | Technical spike и отдельное решение |
| D-02 | Один бизнес-контур: одно агентство и одно юридическое лицо | OWNER-DECIDED | Зафиксировано в PR #16; multi-tenant не проектировать |
| D-03 | Identity/session authority | OPEN | Выбрать один источник доверенной сессии |
| D-04 | Trusted principal contract | PROPOSED | Утвердить user/role/permissions/session fields |
| D-05 | Permission matrix и роли | PARTIALLY DEFINED | Утвердить admin/operations/close/reopen/users |
| D-06 | Assignment history | PROPOSED | Утвердить canonical event model |
| D-07 | Task assignee, visibility and per-task handoff | OWNER-DECIDED | Task assignee OR lead owner; manager chooses each open task recipient on reassignment; atomic/audit implementation details open |
| D-08 | Contact collision and merge policy | PARTIALLY OWNER-DECIDED | Warning + manual review; manual merge only; canonical review/merge workflow details open |
| D-09 | Activity, external event, retention | OPEN | Outcomes, payload scope, retry and retention |
| D-10 | Audit immutability and retention | OPEN | DB privileges, retention, readers, backup/restore |
| D-12 | Voice boundary | OPEN | Отдельное решение по proxy/session/consent/retention |
| D-13 | Provider credential mapping | OPEN | Credential, source allowlist, retry and idempotency; без tenant mapping |

Дополнительно открыты: agency timezone и рабочий календарь; completion milestone для `completed`; политика хранения/удаления персональных данных; ручной fallback для каждого источника.

## 16. Запреты до закрытия gates

- Не подключать CRM routes без trusted session resolver и полной authorization policy.
- Не применять draft migrations к production.
- Не использовать local JSON/localStorage для реальных клиентских PII.
- Не запускать два независимых writable CRM backends.
- Не включать provider integrations без server-side credential mapping и idempotency.
- Не считать CI PASS подтверждением production readiness.
- Не добавлять multi-tenant/organizations/memberships/organization_id без нового решения владельца.
- Release status остаётся `INTERNAL_ONLY`.


## Owner decisions applied (2026-10-31)

- Contact access is scoped by assigned leads; multiple agents may work with one client through distinct leads/deals.
- Task visibility is assignee OR current lead owner; task assignee may differ from lead owner.
- Manager selects each open task recipient individually during lead reassignment; no automatic bulk transfer.
- Initial assignment reason is optional; reassignment reason is mandatory. Assigning to the current agent is a no-op with no new history/audit event.
- Phone/email collision warns for manual review; contact merge is manual only, never automatic.

These are approved business rules. Backend/identity, detailed task handoff, contact review/merge implementation and exchange preview fields remain technical/policy gates.

## Current-main provenance clarification — 2026-12-24

This document remains a historical unified-CRM proposal, not the active source/capability register. Owner-approved invariants incorporated here (single agency/legal entity, buyer-oriented first release, task visibility and assignment boundaries, manual contact identity review) remain useful, but implementation and acceptance status must be read from the current Main Implementation Catalog, Source Manifest, Decision Register and Release Control. Current product status: repository PUBLIC / product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The proposal does not authorize additional CRM routes, permissions, schema or runtime behavior.