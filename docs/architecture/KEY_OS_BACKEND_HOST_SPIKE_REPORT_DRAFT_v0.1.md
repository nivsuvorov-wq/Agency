# KEY OS — сравнительный анализ backend host и план технического spike

**Версия:** 0.2  
**Статус:** SOURCE REVIEW / PROPOSAL / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Source baseline:** текущий `main` на момент проверки; candidate tree Event Core и Local Admin.  
**Owner boundary:** одно агентство и одно юридическое лицо; multi-tenant слой не требуется.

## 1. Вывод

После учёта решения владельца о едином агентстве прежнее преимущество Local Admin — наличие draft organizations/memberships и межорганизационного scope — больше не является преимуществом для целевой архитектуры. Эти части не следует переносить в KEY OS.

**Предпочтительный кандидат для следующего технического spike — Event Core server.** Причины:
- уже существует активный Node.js/PostgreSQL server path для provider ingress;
- contacts и leads — отдельные сущности;
- есть provider attribution, idempotent ingress и отдельные interactions/tasks;
- присутствуют CRM repositories, authz primitives и framework-neutral CRM HTTP handler;
- можно наращивать один домен, не превращая Local Admin JSON demo в отдельный backend.

**Это рекомендация, а не утверждение D-01.** Перед включением CRM routes требуется доказать trusted identity/session, agent/manager resource scope, lifecycle commands, assignment history, audit transaction и безопасную HTTP wiring.

## 2. Event Core — что подтверждено исходниками

### Active server
`apps/event-core/server/src/server.mjs`:
- создаёт PostgreSQL Pool из `DATABASE_URL`;
- подключает lead ingress repository и provider ingress;
- подключает voice transcription handler;
- использует HTTP server factory;
- не подключает CRM HTTP handler;
- не получает trusted CRM session resolver и authoritative user lookup.

### Domain schema
- `001_init.sql`: отдельные `key_contacts`, `key_leads`, provider/source attribution, `key_lead_events`.
- `003_crm_interactions_tasks.sql`: `key_users`, `key_interactions`, `key_tasks`.
- `005_crm_audit_events.sql`: audit events.
- `004_responsible_user_fk.sql`: кандидат на связь legacy responsible value с user UUID; неоднозначные legacy values нельзя угадывать.
- Уникальность provider/submission поддерживает idempotent ingress.
- Текущие уникальные phone/email indexes требуют отдельной проверки против реальных сценариев общих телефонов/email; не считать автоматический merge безопасным.

### CRM repository
`crm-repository.mjs`:
- проверяет входные поля;
- идемпотентно создаёт interaction + next task в одной транзакции;
- проверяет active actor/assignee;
- PR #38 уже в `main`: interaction + next task + `interaction.recorded` + `task.created` записываются одной транзакцией; replay требует точного payload/relationship match и ровно по одному ожидаемому audit event; audit failure откатывает все записи. Main CI #41208718954 — 4/4 jobs PASS;
- PR #37 уже в `main`: manager читает все leads агентства, включая unassigned; agent остаётся assigned-only. Manager contact/task reads и writes не открыты;
- PR #35 уже в `main`: task read predicate — executor OR current lead owner; shared-contact и cross-agent IDOR сценарии проверены PostgreSQL acceptance;
- manager assign/reassign, assignment history, per-task handoff, lifecycle и three-day exchange остаются не реализованы.

### CRM HTTP handler and authz
`crm-http.mjs`:
- framework-neutral handler;
- требует host-injected trusted principal resolver и scoped repositories;
- PR #37 в `main` расширяет lead reads до manager-wide scope, сохраняя agent assigned-only scope; manager contact/task reads остаются закрытыми (403), contact detail доступен только через agent-scoped repository, contact list/search выключены;
- task status update остаётся ограниченным существующим policy contract;
- manager assignment/reassignment endpoints отсутствуют;
- не подключён к active server.
`authz.mjs`:
- fail-closed session/user resolver contract;
- permission helper with deny-by-default;
- resource access helper;
- не содержит реального session provider и не реализует полный permission matrix.

### Relational integrity follow-up
В PR #15 существует кандидатная migration 009 с composite FK для связей interaction/task/contact/lead и direct-SQL negative tests. PR head `182afea0` прошёл workflow `41200465770` (3/3 jobs, включая Event Core PostgreSQL 16 acceptance), но изменения ещё не считаются частью текущего `main` до merge. Перед использованием Event Core следует включить эту проверку в принятую source baseline.

## 3. Local Admin — что подтверждено исходниками

### Active server
`apps/local-admin/src/server.mjs`:
- активный runtime использует Local JSON repository;
- PostgreSQL pool не создаётся;
- нет trusted user session resolver;
- endpoint-ы являются local demo CRUD;
- loopback bind ограничивает сетевую экспозицию, но не является authentication.

### PostgreSQL draft
`postgres-repository.mjs` и draft migrations:
- transaction wrapper и rollback;
- optimistic version updates;
- manager/agent role checks;
- agent SQL scope по assigned user;
- manager/admin reads across all agency records, subject to permissions;
- audit write участвует в transaction;
- но схема использует organizations/memberships и contact fields inline в lead.

**Что можно переиспользовать:** role-based SQL predicates, expected-version conflict pattern, atomic audit rollback, cursor-as-position-not-authorization, synthetic test patterns.

**Что не переносить:** organizations/memberships/organization_id/composite tenant FKs, межорганизационные проверки и multi-tenant idempotency. Они не нужны для текущего owner-approved business boundary.

## 4. Сравнительная оценка

| Критерий | Event Core | Local Admin |
|---|---|---|
| Активный PostgreSQL server path | Да, ingress | Нет, active runtime JSON |
| Отдельные contacts/leads | Да | Нет в draft lead model |
| Interactions/tasks | Да | Нет полноценной CRM activity model |
| Provider ingress/idempotency | Есть | External event draft |
| Manager/agent resource scope | Agent assigned-only; manager agency-wide lead reads merged in PR #37; manager contact/task reads denied | Есть role-scoped PG patterns в multi-tenant draft |
| Trusted session runtime | Нет | Нет |
| Assignment history/lifecycle/exchange | Нет | Нет |
| Audit transaction for CRM activity | PR #38 merged: interaction + next task + audit atomic, PostgreSQL acceptance | Есть pattern, не полный buyer workflow |
| Применимость к одному агентству | Близкая доменная модель | Придётся убирать tenant draft layer |

Не использовать произвольный числовой score: security gates не компенсируются количеством функций.

## 5. Рекомендуемая граница первого spike

### Текущий прогресс после merge (2026-10-31)

| Proof | Статус | Что подтверждено | Что ещё не закрыто |
|---|---|---|---|
| A — identity | PARTIAL | PR #36: opaque token hash, cookie parsing limits, revocation/expiry/active-user checks, authoritative `key_users` lookup, client identity headers ignored; PR #37: 401 vs generic 503 | Login/password verification, issuance/rotation/logout, cookie middleware, CSRF/Origin, MFA, session cleanup/retention, provider selection, production host wiring |
| B — employee scope | PARTIAL / CORE READS PASS | PR #35/#37: agent assigned-only leads; manager agency-wide leads; task executor OR lead owner; shared contact through own assigned lead; manager general task/contact denied | Assignment/reassignment commands, eligible recipient policy, full permission matrix, mutation scope and route-level IDOR after wiring |
| C — transactional CRM | PARTIAL | PR #38: interaction + next task + audit atomic; migration 009 relational integrity; replay/conflict and rollback acceptance | Lead assignment/history/per-task handoff, lifecycle transitions, exchange/claim and calendar rules |
| D — HTTP wiring | NOT STARTED | Framework-neutral handler and trusted resolver contracts exist | Handler is not mounted in active server; CSRF/Origin, rate limiting, cache/error headers and end-to-end protected routes remain unverified |

Latest main CI: [run #41208718954 — SUCCESS, 4/4 jobs](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208718954). This validates candidate tests, not production readiness or D-01 selection.



Проверять Event Core server как host, а из Local Admin заимствовать только проверенные patterns.

### Proof A — identity
- серверная сессия резолвится в активного KEY user;
- user/role из client payload и headers игнорируются;
- revoke/expiry/inactive user deny;
- permission отсутствует — deny;
- cookie mutation без CSRF/Origin — deny.

### Proof B — employee scope
- Agent A видит только assigned leads/tasks;
- Agent A не читает lead Agent B по прямому ID;
- Manager видит все leads агентства и unassigned queue;
- Agent не может assign/reassign/close без соответствующего permission;
- manager может назначить только активного agent.

### Proof C — transactional CRM commands
- assignment + assignment history + audit;
- activity + next task + audit;
- три distinct local dates → inactive exchange;
- do-not-contact исключается из exchange;
- atomic first-claim-wins;
- audit failure rollback;
- повтор idempotency key не дублирует command.

### Proof D — HTTP wiring
- только после A–C;
- route подключается к существующему server;
- проверяются method/path/body size/CSRF/Origin/rate limit/errors;
- direct ID/list/search/dashboard используют одинаковый repository scope;
- no-store и отсутствие SQL/PII leakage в errors.

Все проверки выполняются на disposable PostgreSQL 16 с синтетическими данными. Не подключать production credentials, реальных клиентов или внешний ingress.

## 6. Exit criteria

Spike считается успешным только если:
- есть executable proof trusted session → principal → permission → resource scope;
- отрицательные tests подтверждают cross-agent access denial;
- manager actions проверяются сервером;
- assignment/claim/activity/task/audit атомарны;
- три разных календарных дня вычисляются по agency timezone;
- rollback и idempotency подтверждены PostgreSQL tests;
- active HTTP wiring не доверяет клиентским identity fields;
- все source changes включены в versioned normalized archive и checksum provenance;
- committed-source CI проходит на том же commit.

## 7. Решение после spike

Если Event Core проходит критерии без чрезмерного переписывания, рекомендовать его как единственный CRM backend/domain-write owner, а Local Admin оставить административным клиентом или временным internal tool без самостоятельных CRM writes.

Если безопасная identity boundary или resource scope требует создания большого нового слоя, остановить реализацию и сравнить минимальный shared backend отдельно. Не строить третий сервис заранее.

D-01 остаётся OPEN до отдельного решения владельца. Production остаётся запрещённым; release status `INTERNAL_ONLY`.


## Current-main decision and status reconciliation — 2026-12-24

The historical statement that D-01 remains OPEN is superseded: the owner has selected Event Core as the sole CRM backend/API/persistence owner; Local Admin is client/BFF only. Current main source-mounts employee login and the first-slice CRM handler, with the current catalog/manifest defining the exact partial wiring and unaccepted gates. This does not mean the original host spike passed all exit criteria or that the product is production-ready. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No new host, third service, runtime, route, permission or deployment is authorized by this historical comparison.