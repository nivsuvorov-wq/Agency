# KEY OS — decision register: canonical backend and data ownership

**Статус:** HISTORICAL PROPOSAL; decisions in section 9 supersede earlier OPEN/PROPOSED wording for D-01 and the listed identity/security items  
**Дата:** 2026-10-31  
**Основа:** runtime audit и source-to-canonical mapping в этой ветке.  
**Правило:** решения ниже не считаются утверждёнными до явного решения владельца проекта. Документ нужен, чтобы не начинать реализацию на скрытых допущениях.

## 1. Backend ownership

### Варианты

| Вариант | Плюсы | Ограничения и цена | Оценка |
|---|---|---|---|
| A. Развить Event Core server как единственный backend | Уже есть ingress, CRM repositories, interactions/tasks, audit и voice integration contracts | Нет tenant schema; host-session wiring отсутствует; CRM handler не подключён к активному server entrypoint; localStorage prototype нужно отделить от persistence | Технически возможно, но потребует существенной доработки безопасности и schema |
| B. Развить Local Admin PostgreSQL path как единственный backend | Уже есть organization/membership draft schema, scoped PostgreSQL repository, optimistic version, transaction boundaries, migration runner | Active server пока JSON/local-only; auth/session runtime отсутствует; leads хранят контактные поля inline; нет полноценного activities/interactions aggregate | Ближе к scoped admin CRUD, но CRM домен придётся расширить |
| C. Создать отдельный shared KEY OS backend, а оба приложения сделать клиентами | Ясный единственный владелец schema/domain rules; UI и backend можно выпускать независимо; не нужно объявлять один из прототипов production-ready | Больше начальной работы, третий deployable component и дополнительный контракт; риск overengineering без узкого vertical slice | Чистая долгосрочная граница, но не должна превращаться в преждевременную платформу |

### Рекомендация для следующего проектного шага

Не создавать сразу новый сервис и не выбирать приложение по названию. Сначала зафиксировать единый backend contract и собрать минимальный backend vertical slice из уже проверенных компонентов. Для первого среза достаточно: trusted employee principal -> role/resource authorization -> agent assigned-only and manager agency-wide lead reads -> interaction + next task + audit transaction. После этого выбрать, в каком deployable host этот slice дешевле и безопаснее эксплуатировать.

**Решение:** OWNER-DECIDED (2026-10-31): Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only and must not independently write CRM data.  
**Запрет до решения:** не подключать оба приложения к разным writable CRM repositories.

### Техническое evidence update — 2026-10-31

Минимальный вертикальный срез, предложенный выше, теперь частично подтверждён на committed candidate в `main`:
- PR #35: PostgreSQL task visibility `executor OR current lead owner`, shared-contact two-agent/two-lead acceptance и отрицательные проверки IDOR;
- PR #36: изолированный opaque-session resolver proof, hash-only session token storage, expiry/revocation/inactive-user checks; это не production login/session lifecycle;
- PR #37: manager agency-wide lead reads, agent assigned-only reads и различение invalid session (401) от dependency outage (generic 503);
- PR #38: interaction + next task + two audit events атомарны, с exact replay/conflict checks и rollback при ошибке аудита; migration 009 relational integrity включена в acceptance.

Все четыре PR объединены; main CI run #41208718954 прошёл 4/4 jobs. Это закрывает часть технических рисков Event Core, но не выбирает backend и не разрешает включать CRM routes.

Оставшиеся блокеры production boundary: нет production login/token issuance/rotation/logout, cookie middleware и live CSRF/Origin wiring; CRM handler всё ещё не подключён к active server; manager assignment/history/per-task handoff и shared task-version contract не завершены; credential lifecycle, MFA, full HTTP acceptance, backup/restore и operational/privacy gates не закрыты. D-01 backend ownership is owner-decided; D-03/D-04/D-05 decisions are recorded in section 9, but their implementation remains gated.

**Историческая рекомендация, заменённая owner decision:** продолжить узкий Event Core vertical slice как единственный backend; Local Admin остаётся клиентом и не получает независимые CRM writes. D-01 теперь OWNER-DECIDED; это не разрешает production deployment или CRM route mounting.

## 2. Tenant/workspace model

**Owner decision (2026-10-31):** одно агентство, одно юридическое лицо; multi-tenant модель не проектировать. `organization_id`, `organizations` и `memberships` не являются целевыми обязательными сущностями. Это не отменяет role/resource-level authorization.

Обоснование: Event Core global-scoped ближе к выбранной модели. Local Admin organizations/memberships — отдельный multi-tenant draft path и не должны автоматически переноситься в целевую архитектуру. Внутренние права, видимость и доступ к объектам/лидам остаются обязательными решениями.

**Решение:** OWNER-DECIDED для single-agency boundary.  
**Безопасное поведение:** не принимать organization/tenant ID от клиента как полномочие; actor и resource scope вычисляются сервером.

## 3. Identity and session provider

**Рекомендация:** отдельная server-side identity boundary; бизнес-приложения получают проверенный principal, но не разбирают произвольные browser headers как удостоверение личности.

Обязательные свойства:
- серверная проверка сессии и её отзыва;
- employee account status and current role/permission lookup;
- CSRF/Origin защита для cookie-based browser sessions;
- безопасное хранение password/session hashes, если собственная auth система будет выбрана;
- MFA policy, reset/invitation flows, audit и rate limits;
- никаких client-supplied `user_id`, `role` или permission fields как полномочий.

Варианты provider (пока не сравнивались по цене/совместимости): существующий корпоративный identity provider; managed identity service; собственная auth implementation. Выбор откладывается до выяснения имеющихся аккаунтов, инфраструктуры и требований к MFA.

**Решение:** OPEN.  
**Запрет:** не включать draft auth_sessions migration в production и не строить самодельную авторизацию на основе localStorage.

## 4. Role and visibility policy

Уже зафиксированное проектное правило:
- agent видит только назначенные ему обращения;
- manager видит все обращения агентства, включая unassigned leads.

Открытые вопросы:
- какие ограничения/основания требуются для переназначения лидов manager;
- visibility unassigned leads: OWNER-DECIDED — manager sees all agency leads, including unassigned; operational queue SLA and escalation remain OPEN;
- какие операции доступны operations;
- кто управляет пользователями и настройками;
- нужен ли read-only viewer;
- кто читает audit log и кто может экспортировать данные.

**Рекомендация:** проектировать permission matrix по действиям и resource scope, а не полагаться на названия ролей. Все неописанные действия — deny by default.

**Решение:** agent assigned-only and manager agency-wide lead visibility (including unassigned) are OWNER-DECIDED; implementation is merged in PR #37 and validated by main CI run #41208718954. Assignment/reassignment commands and all other permissions remain OPEN.

## 5. Canonical CRM lifecycle

### Contact
**OWNER-DECIDED (2026-10-31):** отдельная общая сущность contact; один контакт может иметь несколько leads/deals, которые ведут разные agents. Агент читает contact только если хотя бы один связанный lead назначен ему; это не открывает чужие leads/activities/tasks. Manager-wide lead read не даёт contact-detail access.

Совпадение нормализованных телефона/email вызывает warning и manual-review candidate. Автоматический merge запрещён; merge выполняется только вручную, с audit и проверкой связей.

OPEN implementation details:
- нормализация российского телефона и email;
- review queue/state и разрешение конфликтов;
- безопасные правила manual merge/unmerge;
- хранение нескольких телефонов/email;
- retention/deletion и legal basis.

**Техническое исследование (не утверждённая реализация):** `KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md` фиксирует фактический разрыв в Event Core: одиночный матч телефона ИЛИ email сейчас может автоматически привязать новый lead к существующему contact; совпадение двух ключей с разными контактами возвращает ошибку без durable review case; глобальные unique indexes не допускают общие семейные phone/email. Предлагается provisional contact + durable review case со всеми кандидатами и multi-value contact points без глобальной уникальности. До отдельного решения владельца запрещено менять индексы или включать новый intake behavior.

### Lead
Рекомендуется разделять lead (обращение/сценарий покупки) и contact (человек). Смена интереса/новый ЖК/новый период покупки может потребовать нового lead, а не перезаписи истории контакта.

OPEN:
- канонические статусы и допустимые переходы;
- критерии квалификации/дисквалификации;
- повторные обращения и связь между leads;
- обязательные поля при закрытии.

### Assignment
Рекомендуется хранить assignment history: кто, кому, когда, почему назначил/снял/переназначил; current assignee может быть проекцией.

OWNER-DECIDED:
- initial assignment reason optional; reassignment reason mandatory;
- same-agent assignment is a no-op without new history/audit;
- manager selects each open task recipient individually on lead reassignment.

OPEN implementation details:
- unassigned triage owner;
- SLA и эскалации;
- exact atomic task-handoff transaction and eligible recipient policy;
- reassignment permissions and behavior при деактивации сотрудника.

### Activities, tasks, audit, external events
Не объединять в одну таблицу:
- activity — взаимодействие с клиентом;
- task — следующее действие;
- audit — кто и что изменил в системе;
- external event — входящая доставка/повтор/ошибка интеграции.

OWNER-DECIDED:
- task visibility: task assignee OR current responsible agent of linked lead;
- task assignee may differ from lead owner;
- manager handoff access is limited to open tasks linked to the lead being reassigned.

OPEN implementation details:
- обязательные activity types/outcomes;
- task status lifecycle and reminders;
- task handoff command, transaction atomicity and audit;
- audit retention/read access/immutable DB role;
- external event retry, dead-letter and replay policy.

## 6. Canonical data ownership rules

До появления migration runbook предлагаются следующие инварианты:
1. У каждой бизнес-сущности ровно один writable owner.
2. UI не пишет напрямую в localStorage/JSON как источник истины после подключения backend.
3. Контакт и lead имеют разные IDs и жизненные циклы.
4. Assignment history, activity, task, external delivery и audit — разные записи с разной семантикой.
5. Все бизнес-запросы получают actor и разрешённый resource scope из trusted server principal.
6. Все критические мутации выполняются транзакционно с actor, request ID и optimistic concurrency там, где пользователь может редактировать одну запись параллельно.
7. Миграция не auto-merges неоднозначные contacts/users и не преобразует legacy text assignee в UUID без однозначного сопоставления.
8. Схема и приложение fail closed: неизвестная роль, resource scope или permission не получает доступ.

## 7. Что можно делать автономно без бизнес-решения

- укреплять воспроизводимость CI (lockfiles, exact runtime/action/container pins);
- дополнять synthetic role/resource-scope tests на целевых сценариях;
- создавать migration mapping fixtures и reconciliation reports;
- тестировать rollback, repeat-run, backup/restore harness на disposable DB;
- проводить static security review без изменения production поведения;
- формировать API contract draft и error semantics.

## 8. Что нельзя решать за владельца

- изменение утверждённой single-agency / single-legal-entity модели;
- выбор identity provider и MFA;
- финальные роли и права, кроме уже заданного agent/manager scope;
- сроки хранения/удаления PII;
- согласия/правовые основания обработки;
- правила распределения необработанных лидов и SLA;
- production deployment, real client data migration, external exposure.

**Статус документа остаётся PROPOSAL / NOT APPROVED.**


## 9. Owner-approved decisions and implementation reconciliation (2026-11-01)

This addendum supersedes earlier OPEN/PROPOSAL statements for the items explicitly listed. Other unresolved items in this document remain open.

### D-01 — backend ownership
OWNER-DECIDED: Event Core is the sole canonical CRM backend/API/persistence owner. Local Admin is client-only and must not independently write CRM data. This does not mean Event Core CRM routes are production-ready or may be mounted.

### D-03 — employee accounts
OWNER-DECIDED: native individual KEY OS employee accounts; immutable assigned username as canonical login; administrator provisioning + one-time employee activation; employee sets own password; Argon2id hashing with parameters benchmarked on deployment hardware; recommended minimum passphrase length 12 and common/compromised-password block; mandatory MFA for managers/admins before real CRM data, agents deferred in first slice; admin-triggered one-time reset without administrator visibility of final password; deactivation revokes all sessions. Numeric idle/absolute expiry and operational abuse thresholds remain open.

### D-04 — principal and browser security boundary
OWNER-DECIDED: canonical `authMethod=server-session`; omit assurance metadata in first slice; cookie `__Host-key_os_session` with Secure, HttpOnly, Path=/, SameSite=Lax and no Domain; exact configured Origin allowlist + session-bound synchronizer CSRF token + JSON content-type validation; no implicit proxy trust or proxy-supplied identity. Actual Origin values, TLS/proxy topology and numeric session durations remain open environment/implementation gates.

### D-05 — first-slice permission boundary
OWNER-DECIDED: agent assigned-lead read; manager agency-wide lead read; agent-only interaction and self-assigned follow-up on a currently assigned lead; current task assignee only may complete/cancel an open task, with completed/cancelled terminal in ordinary commands. Lead assignment/reassignment remains manager-only under the prior approved business contract; every open-task recipient is explicitly selected atomically and must be an active agent. D-07 task visibility and D-08 shared-contact read rules retain separate decision provenance and are not blanket D-05 grants.

### Current implementation evidence
- PR #89 merged: owner decisions and role/task policy documentation reconciled.
- PR #90 merged: `server-session` principal semantics, explicit action-role map, task transition predicate, exact-Origin/session-bound CSRF verifier primitive, and isolated session proof with `__Host-key_os_session`, hash-only CSRF token and sliding idle expiry.
- PR #90 CI #41310270446 and post-merge main CI #41310424268 both passed 12/12 jobs across Node 22/24/26 and disposable PostgreSQL 16.

### Remaining gates
No login/password provisioning, Argon2id implementation, TOTP/MFA enrollment/recovery, session issuance/rotation/logout, production cookie response, live Origin/TLS/proxy configuration or session duration values are implemented. Task transition and action policies are not wired to active HTTP routes; shared task version/handoff concurrency remains open. CRM routes remain unmounted; release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 10. Implementation reconciliation after PR #92/#93 (2026-11-01)

- PR #92 adds a real HTTP server injection seam for acceptance only. Active server composition remains without a CRM handler and CRM paths remain 404 by default.
- PR #93 adds `key_tasks.assignment_version` through migration 010 and increments it atomically with task status changes; status before/after versions are included in audit.
- The owner-approved transition graph is now a hard repository guard, independent of injected policy: only agent `open → completed` and `open → cancelled`; terminal transitions denied; same-state requests are no-ops.
- CI: PR #92 post-merge main #41311230667 passed 12/12; PR #93 #41311906917 passed 12/12; post-merge main #41312030758 passed 12/12; canonical Event Core/contact/assignment proof #41312030913 passed.
- The shared task-version sub-gate is closed. Manager assignment/handoff implementation remains open: idempotency receipt scope/retention needs explicit approval, external consumers of legacy `responsible_id` have not been inventoried, and the assignment command must be ported with active-agent revalidation, common lock order, history and audit.
- Credential implementation remains blocked by the unresolved password-minimum refinement on Issue #46, in addition to MFA/session lifecycle and environment-specific security gates.
- No CRM routes are mounted; no production migration/data operation is authorized. Release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.