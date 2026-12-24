# KEY OS — source-to-canonical mapping matrix

**Статус:** DRAFT / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Основа:** normalized internal archive SHA-256 `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`  
**Связанные документы:** `KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md`; runtime audit в PR #4.

Документ фиксирует соответствие фактически найденных структур. Это не инструкция переносить данные и не утверждение целевой схемы.

## 1. Mapping matrix

| Домен | Event Core | Local Admin | Предлагаемая каноническая модель | Статус / риск |
|---|---|---|---|---|
| Организация | отсутствует | `organizations` в Local Admin multi-tenant draft | отсутствует в целевой модели | Owner-decided single-agency; не мигрировать organization scope |
| Пользователь | `key_users` | `users` в draft migration | `users` | Нужна политика identity merge и источник UUID; email не является достаточным доказательством совпадения |
| Членство | отсутствует; роль хранится на `key_users.role` | `organization_memberships` в Local Admin draft | отсутствует в целевой модели | Роль хранится у сотрудника в едином агентстве; не вводить membership |
| Контакт | `key_contacts` отдельная сущность | отдельного contact aggregate в draft нет; phone/email лежат в `leads` | `contacts` + `leads` | Нужны дедупликация, повторные обращения, согласие/основание обработки и политика объединения PII |
| Лид | `key_leads` с `contact_id`, attribution, qualification, assignment | `leads` с name/phone/email, status, assignee, version | `leads` с FK на `contacts` | Различаются статусы, поля, ID и границы уникальности; прямое копирование небезопасно |
| Назначение | `responsible_id` text + `responsible_user_id` UUID | `assigned_to_user_id` в `leads` | `lead_assignments` + current assignee projection | В Event Core есть legacy text; нужна reconciliation, история назначения сейчас не канонизирована |
| Взаимодействие | `key_interactions` | нет эквивалентной таблицы | `activities` | Event Core требует отдельного решения по миграции; Local Admin не покрывает звонки/встречи как aggregate |
| Задача | `key_tasks`, interaction_id unique, status open/completed/cancelled, `assignment_version` (shared optimistic-concurrency version) | `tasks`, lead_id, status open/in_progress/done/cancelled, `version` | `tasks` with a shared concurrency version | Разные статусы и обязательность interaction; нужна нормализация жизненного цикла; Event Core migration 010 adds the shared task version |
| Внешнее событие | `key_lead_events` (lead event history) + provider/submission uniqueness в `key_leads` | `external_event_ledger` (delivery count/status/idempotency) | `external_events` + отдельная бизнес-история | Не смешивать входящую доставку и пользовательское событие; разные семантики |
| Аудит | `key_audit_events` + append-only trigger | `audit_log` в draft | `audit_events` | Различаются actor, event/action, entity identifiers, JSON shape; проверить grants, trigger, retention, export |
| Сессии | только injected server-session principal contract; production session lifecycle ещё не подключён | `auth_sessions` draft | `sessions` | D-03 native KEY OS account model OWNER-DECIDED; credential/session lifecycle and runtime wiring remain open |
| Данные объектов | нет полноценного доменного каталога в этих SQL наборах | отсутствует | `developers`, `developments`, `properties`, `offers/prices/promotions` — отдельный модуль | Не включать в миграцию CRM до спецификации каталога и источников актуальности |

## 2. Различия, которые нельзя скрывать при миграции

### Contacts vs leads
Event Core уже разделяет контакт и обращение: несколько лидов могут ссылаться на один contact. Local Admin draft хранит имя, телефон и email непосредственно в lead. Для KEY применяется отдельная сущность contact и несколько leads/deals на одного клиента; разные агенты могут вести разные leads. Агент читает общий contact только при наличии хотя бы одного назначенного ему lead; это не открывает чужие leads, activities или tasks. Совпадение нормализованного телефона/email вызывает предупреждение и ручную проверку; автоматическое объединение запрещено, merge только вручную и с audit.

### Identity and role mapping
Event Core хранит роль в `key_users`. Local Admin draft разделяет `users` и `organization_memberships` для отдельного multi-tenant прототипа. Владелец утвердил одно агентство и одно юридическое лицо; целевая модель должна хранить роль на employee/user без organization membership. Не переносить Local Admin memberships в целевую схему.

### Assignment
Event Core содержит свободный текст `responsible_id` и nullable UUID `responsible_user_id`; preflight/migration специально оставляют нераспознанные legacy значения без догадок. Local Admin draft содержит current assignee и creator/updater IDs, но не полноценную историю назначений. Каноническая `lead_assignments` должна сохранять события назначения/снятия/переназначения, actor, reason и время.

### Events vs audit
Входящая интеграционная доставка, бизнес-история лида и audit действий сотрудника — три разных класса данных. Их нельзя объединять в одну таблицу только потому, что все они называются events.

## 3. Рекомендуемая целевая граница

Owner-decided backend boundary: Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only:
1. Один backend владеет schema, repositories, transactions, authz и audit.
2. Event Core и Local Admin становятся разными клиентами/модулями этого backend, а не независимыми CRM persistence owners.
3. Текущая single-agency модель использует единую границу агентства без `organization_id` и multi-tenant memberships; внутренний доступ к каждой записи ограничивается серверной role/resource policy.
4. Контакт — отдельный aggregate; lead — конкретное обращение/сценарий покупки; assignment history, activities, tasks, external delivery ledger и audit trail — отдельные сущности.
5. Каталог застройщиков/ЖК/корпусов/квартир/цен/акций — отдельный bounded context с provenance, source timestamp, verification status и историей изменения.

## 4. Обязательные решения перед migration design

| Решение | Что необходимо определить | Безопасное поведение до решения |
|---|---|---|
| Backend owner | Кто единственный владеет CRM writes и DB schema | Не включать параллельные write paths |
| Agency boundary | Одно агентство / одно юридическое лицо — owner-decided | Не вводить organization_id, organizations или memberships ради multi-tenant; обеспечить employee/resource authorization |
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
- два сотрудника с разными ролями и ресурсным доступом; попытки IDOR и cross-user task/lead access.

Для каждой записи сформировать: source row -> target row(s) -> transform rule -> reconciliation outcome -> rollback evidence. До утверждения правил использовать только synthetic data.

## 6. Критерии готовности mapping

- Все source tables/fields учтены; неизвестные поля не отброшены молча.
- Для каждого target field указаны source, transform, null/default behavior и data-loss risk.
- Неразрешённые legacy identities и duplicate contacts попадают в review queue, а не auto-merge.
- Количество записей и контрольные суммы до/после сверяются.
- Повторный запуск миграции идемпотентен.
- Rollback проверен на disposable PostgreSQL 16.
- Role/resource-scope negative tests проходят.
- Migration runbook и операторская процедура reconciliation готовы.

**До выполнения этих условий никакой перенос реальных клиентских данных не разрешён.**


## Owner-approved access and identity rules (2026-10-31)

- One shared contact may be linked to multiple leads handled by different agents. Agent contact access is conditional on at least one linked lead assigned to that agent; no access to other agents' lead/history follows.
- Task visibility: assignee OR current responsible agent of the linked lead. The task assignee may differ from the lead owner.
- During lead reassignment, the manager chooses the recipient of every open task individually; no automatic bulk transfer.
- Initial assignment reason is optional; reassignment reason is mandatory; assigning the same agent is a no-op with no new history/audit.
- Matching normalized phone/email creates a warning/manual-review candidate. Merge is manual only; never auto-merge.


## 7. Owner decision update — identity and access policy (2026-11-01)

D-01 is owner-decided: Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only. D-03 is owner-decided: native employee accounts with immutable assigned username; no external SSO dependency. D-04 is owner-decided as `server-session` principal semantics, `__Host-key_os_session` cookie attributes, exact Origin allowlist + session-bound CSRF, and no implicit proxy trust. D-05 first-slice actions and task terminal transitions are owner-approved as recorded in the security policy and role matrix.

PR #90 implements testable policy/request-integrity primitives and updates the isolated session proof. It does not implement login/password provisioning, Argon2id, TOTP/MFA, production session issuance/rotation/logout, live proxy/TLS configuration or route wiring. CRM routes remain unmounted and release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 8. Implementation update — HTTP boundary and task version (2026-11-01)

PR #92 merged: actual loopback HTTP acceptance can inject a CRM handler for tests, while active `server.mjs` continues to provide no handler and CRM routes remain 404. PR #93 merged: `assignment_version` is now the shared optimistic-concurrency version for task handoff and lifecycle; status mutations compare-and-increment it and include versions in audit. The owner-approved terminal transition graph is enforced in the repository, and same-state operations do not increment the version.

CI: PR #93 12/12; post-merge main 12/12; canonical Event Core/contact/assignment proof passed.

Still open: credential lifecycle and password-policy correction; actual Origin/TLS/proxy configuration; manager assignment/handoff command port; idempotency receipt retention/scope; external legacy `responsible_id` consumer inventory. No CRM routes or production migrations are enabled.

## Current-main reconciliation — 2026-12-24

This 2026-10-31 mapping is a historical normalized-archive comparison, not the current schema/wiring register. Later owner decisions and main implementation supersede several statuses above: D-01 Event Core backend ownership and D-03 native employee identity are owner-decided; migration 017 now supplies lead/task assignment versions, history and command receipts; migrations 022–025 add purchase request type, developer catalogue and Buyer Matching; first-slice runtime composes the selected CRM repositories and catalogue. Legacy `responsible_id` remains preserved pending Issue #45 external consumer verification. Use the current Main Implementation Catalog, Source Manifest, active migration manifest and Release Control for present facts. The `INTERNAL_ONLY` label is historical; repository PUBLIC / product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No data migration or schema action is authorized by this mapping.