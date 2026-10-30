# KEY OS — source-to-canonical mapping matrix

**Статус:** DRAFT / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Основа:** normalized internal archive SHA-256 `e154e07f380c851adedbfecfb7641c040dddde2d5827853a0ee87973e7f6a7f5`  
**Связанные документы:** `KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md`; runtime audit в PR #4.

Документ фиксирует соответствие фактически найденных структур. Это не инструкция переносить данные и не утверждение целевой схемы.

## 1. Mapping matrix

| Домен | Event Core | Local Admin | Предлагаемая каноническая модель | Статус / риск |
|---|---|---|---|---|
| Организация | отсутствует | `organizations` в draft migration | `organizations` | Event Core не tenant-aware; миграция требует заполнения organization scope |
| Пользователь | `key_users` | `users` в draft migration | `users` | Нужна политика identity merge и источник UUID; email не является достаточным доказательством совпадения |
| Членство | отсутствует; роль хранится на `key_users.role` | `organization_memberships` | `organization_memberships` | Роль должна быть membership-scoped; нельзя автоматически переносить global role в membership |
| Контакт | `key_contacts` отдельная сущность | отдельного contact aggregate в draft нет; phone/email лежат в `leads` | `contacts` + `leads` | Нужны дедупликация, повторные обращения, согласие/основание обработки и политика объединения PII |
| Лид | `key_leads` с `contact_id`, attribution, qualification, assignment | `leads` с name/phone/email, status, assignee, version | `leads` с FK на `contacts` | Различаются статусы, поля, ID и границы уникальности; прямое копирование небезопасно |
| Назначение | `responsible_id` text + `responsible_user_id` UUID | `assigned_to_user_id` в `leads` | `lead_assignments` + current assignee projection | В Event Core есть legacy text; нужна reconciliation, история назначения сейчас не канонизирована |
| Взаимодействие | `key_interactions` | нет эквивалентной таблицы | `activities` | Event Core требует отдельного решения по миграции; Local Admin не покрывает звонки/встречи как aggregate |
| Задача | `key_tasks`, interaction_id unique, status open/completed/cancelled | `tasks`, lead_id, status open/in_progress/done/cancelled, version | `tasks` | Разные статусы и обязательность interaction; нужна нормализация жизненного цикла |
| Внешнее событие | `key_lead_events` (lead event history) + provider/submission uniqueness в `key_leads` | `external_event_ledger` (delivery count/status/idempotency) | `external_events` + отдельная бизнес-история | Не смешивать входящую доставку и пользовательское событие; разные семантики |
| Аудит | `key_audit_events` + append-only trigger | `audit_log` в draft | `audit_events` | Различаются actor, event/action, entity identifiers, JSON shape; проверить grants, trigger, retention, export |
| Сессии | только injected host-session contract; таблица не в Event Core SQL | `auth_sessions` draft | `sessions` | Реальный identity provider и runtime session implementation не выбраны |
| Данные объектов | нет полноценного доменного каталога в этих SQL наборах | отсутствует | `developers`, `developments`, `properties`, `offers/prices/promotions` — отдельный модуль | Не включать в миграцию CRM до спецификации каталога и источников актуальности |

## 2. Различия, которые нельзя скрывать при миграции

### Contacts vs leads
Event Core уже разделяет контакт и обращение: несколько лидов могут ссылаться на один contact. Local Admin draft хранит имя, телефон и email непосредственно в lead. Нельзя выбрать один вариант только по удобству кода. Для KEY рекомендуется отдельная сущность контакта и несколько обращений, но потребуется политика разрешения дублей и ручного merge review.

### Identity vs membership
Event Core хранит роль в `key_users`. Local Admin draft разделяет `users` и `organization_memberships`. Каноническая модель должна назначать роль на уровне membership, если допускается несколько организаций/команд. Никакого автоматического переноса роли без таблицы соответствий не выполнять.

### Assignment
Event Core содержит свободный текст `responsible_id` и nullable UUID `responsible_user_id`; preflight/migration специально оставляют нераспознанные legacy значения без догадок. Local Admin draft содержит current assignee и creator/updater IDs, но не полноценную историю назначений. Каноническая `lead_assignments` должна сохранять события назначения/снятия/переназначения, actor, reason и время.

### Events vs audit
Входящая интеграционная доставка, бизнес-история лида и audit действий сотрудника — три разных класса данных. Их нельзя объединять в одну таблицу только потому, что все они называются events.

## 3. Рекомендуемая целевая граница

Рекомендация для обсуждения (не утверждённое решение):
1. Один backend владеет schema, repositories, transactions, authz и audit.
2. Event Core и Local Admin становятся разными клиентами/модулями этого backend, а не независимыми CRM persistence owners.
3. Организационный scope обязателен для всех business records с самого начала; текущая single-organization настройка не должна создавать global tables, которые позже придётся разделять.
4. Контакт — отдельный aggregate; lead — конкретное обращение/сценарий покупки; assignment history, activities, tasks, external delivery ledger и audit trail — отдельные сущности.
5. Каталог застройщиков/ЖК/корпусов/квартир/цен/акций — отдельный bounded context с provenance, source timestamp, verification status и историей изменения.

## 4. Обязательные решения перед migration design

| Решение | Что необходимо определить | Безопасное поведение до решения |
|---|---|---|
| Backend owner | Кто единственный владеет CRM writes и DB schema | Не включать параллельные write paths |
| Tenant scope | Одна организация KEY или несколько организаций/workspaces | Включать organization_id в целевую модель; не придумывать tenant mapping старых строк |
| Identity provider | Где живут users, sessions, revocation, MFA | Не создавать production login на базе draft tables |
| Contact dedupe | Phone/email normalization, conflicts, manual review | Не auto-merge конфликтующие контакты |
| Lead lifecycle | Статусы, переходы, закрытие, повторное обращение | Сохранять source status; не делать silent remapping |
| Assignment | Unassigned triage, agent/manager scope, history | Не преобразовывать свободный текст в UUID без однозначного match |
| Audit | Required events, readers, retention, immutability and DB grants | Сохранять исходный audit отдельно, не переписывать |
| Object catalog | Developer/property hierarchy, source freshness, prices/promotions | Не смешивать catalog data с CRM leads |

## 5. Минимальный migration rehearsal

До реальной миграции подготовить synthetic fixture set, который содержит:
- один контакт с двумя обращениями;
- два одинаковых телефона в разных форматах;
- два похожих email/имени с конфликтующими атрибутами;
- lead с валидным UUID assignee и lead с legacy text assignee;
- задачу без interaction и задачу, связанная с interaction;
- повторные external deliveries;
- несколько audit событий для одного lead/task;
- две организации с одинаковыми локальными идентификаторами в отдельных тестовых fixtures.

Для каждой записи сформировать: source row -> target row(s) -> transform rule -> reconciliation outcome -> rollback evidence. До утверждения правил использовать только synthetic data.

## 6. Критерии готовности mapping

- Все source tables/fields учтены; неизвестные поля не отброшены молча.
- Для каждого target field указаны source, transform, null/default behavior и data-loss risk.
- Неразрешённые legacy identities и duplicate contacts попадают в review queue, а не auto-merge.
- Количество записей и контрольные суммы до/после сверяются.
- Повторный запуск миграции идемпотентен.
- Rollback проверен на disposable PostgreSQL 16.
- Cross-tenant negative tests проходят.
- Migration runbook и операторская процедура reconciliation готовы.

**До выполнения этих условий никакой перенос реальных клиентских данных не разрешён.**
