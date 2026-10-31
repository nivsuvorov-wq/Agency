# KEY OS — buyer CRM implementation gap report (single-agency model)

**Версия:** 0.2  
**Статус:** SOURCE REVIEW / PROPOSAL / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Scope:** один бизнес-контур агентства и одно юридическое лицо. Multi-tenant/SaaS не проектируется.

## 1. Краткий вывод

В репозитории есть полезные технические заготовки, но buyer workflow ещё не собран в единый работающий CRM backend.

- **Event Core** ближе к CRM domain: отдельные contacts/leads, provider attribution, interactions, tasks, PostgreSQL ingress path и idempotency. CRM HTTP handler не подключён к active server; trusted session provider, manager commands, lifecycle и assignment history отсутствуют.
- **Local Admin** полезен как источник role-scoped SQL queries, optimistic concurrency и transactional audit patterns. Его active server использует local JSON; PostgreSQL adapter/schema — draft. В draft присутствуют organizations/memberships и tenant constraints, которые не соответствуют owner-decided single-agency scope. Не переносить их в canonical model.
- **Один backend должен владеть всеми CRM writes.** Два независимых writable runtime недопустимы.

Предпочтительный технический host для следующего spike — Event Core server; окончательное D-01 не утверждено.

## 2. Подтверждённые элементы Event Core

- Separate contacts and leads.
- Provider/source attribution and idempotent inbound lead acceptance.
- Interaction and task schema.
- Atomic interaction + next-task repository command in the current `main` baseline.
- Candidate PR #30 (head `3093f774`) adds interaction + next-task + audit in one transaction, full normalized-payload idempotency replay and same-key/different-payload conflict; workflow `41198972632` passed 4/4 jobs, including Event Core PostgreSQL 16 acceptance. It is not in `main`.
- Authz primitives that require a trusted host session resolver.
- Agent assigned-only reads in baseline; candidate PR #29 (head `5ba9a8e3`) adds manager-wide lead reads including unassigned leads; workflow `41192647520` passed 4/4 jobs, including Event Core and Local Admin PostgreSQL 16 acceptance. This is read scope only, not assignment/triage commands.
- Framework-neutral CRM HTTP handler remains unmounted; candidate audit event table.

### Gaps for buyer workflow
- CRM handler is not mounted in active HTTP server.
- No real session resolver / login lifecycle.
- Existing principal is user/role based, but permission policy is injected and not complete.
- Manager-wide lead read scope including unassigned leads is implemented in candidate PR #29, not yet in `main`; this does not grant manager contact/task reads (both remain denied), and contact list/search remain disabled. Dedicated triage UI/queue workflow and assignment/reassignment commands remain absent.
- No canonical assignment history.
- No buyer lifecycle status/stage transitions matching buyer contract.
- No three-distinct-days no-answer exchange logic.
- No atomic exchange claim.
- Exchange pre-claim preview/data scope is not specified; do not assume queue visibility grants access to contact PII or full history.
- In `main`, activity + next task + audit are not yet one atomic command. Candidate PR #30 closes this repository-level gap on its own branch; it is not yet part of the integrated `main` baseline.
- Direct SQL relational constraints require migration 009 candidate PR #15 (head `182afea0`); workflow `41200465770` passed 3/3 jobs, including Event Core PostgreSQL 16 acceptance; not part of `main` until merged.
- Current phone/email uniqueness and identity matching require review; no blind merge.
- Task ownership/visibility and open-task behavior on reassignment/exchange claim remain OPEN (D-07); the unified CRM contract's transfer behavior is a recommendation, not an approved implementation rule.

## 3. Подтверждённые элементы Local Admin

- Local JSON active demo server.
- PostgreSQL repository draft with transaction wrapper and rollback.
- Manager/agent role-aware SQL scope for lead/task reads.
- Optimistic version updates and conflict results.
- Audit insert inside transaction.
- Pagination cursor does not replace SQL resource scope.
- PostgreSQL acceptance patterns for synthetic records.

### What not to carry into canonical KEY OS
- organizations/memberships tables;
- mandatory organization_id on every business row (not part of the single-agency target);
- composite tenant FKs and cross-organization idempotency;
- multi-tenant organization selection (not part of the single-agency target);
- inline contact fields as the permanent canonical contact model.

These are artifacts of a draft that targeted a different business boundary. Preserve source history; do not perform destructive changes to candidate files or migrations. The canonical single-agency schema should be designed separately.

## 4. Buyer workflow coverage

| Capability | Event Core | Local Admin | Required canonical result |
|---|---|---|---|
| Separate contact and lead | Present | Missing in draft | Contact + multiple leads |
| Inbound provider idempotency | Present | Event ledger draft | One lead per provider event key |
| Manager agency-wide lead read (incl. unassigned) | Candidate PR #29; not in `main` | Manager-wide list pattern | Manager sees all leads; assignment is a separate command |
| Agent assigned-only list/detail | Partial candidate repositories | Present in PG draft | SQL-scoped by current assignee |
| Assignment history | Missing | Missing | Append-only assignment events |
| Reassignment | Missing | Limited current field update | Manager command + history + audit |
| Activities | Interactions present | Missing | Phone/message/meeting records |
| Next tasks | Present | Present | Explicit task lifecycle and ownership |
| Three distinct no-answer days | Missing | Missing | Distinct local dates, one per day |
| Inactive exchange | Missing | Missing | Status + release event |
| Atomic exchange claim | Missing | Missing | First successful claim wins |
| Activity + next-task + audit transaction | Candidate PR #30; not in `main` | Transactional audit pattern | Atomic interaction/task/audit with replay protection |
| Trusted session | Host contract only | Missing | One server-side session authority |
| Permission matrix | Partial helpers | Role checks | Explicit action permissions |
| Search and dashboard scope | Incomplete | Partial scoped patterns | Same access rules on all read paths |

## 5. Canonical single-agency data changes required

1. Users/sessions: internal employee accounts, role/permissions, server-side session state.
2. Contacts: separate human identity and contact channels; ambiguity review, no automatic merge.
3. Leads: buyer request and lifecycle independent of contact.
4. Lead assignment history: previous/new user, actor, reason, timestamp, request ID.
5. Activities: typed interactions and outcomes, including qualifying phone no-answer.
6. Tasks: due date, status, assignee and explicit ownership rule.
7. Audit: actor, entity, operation, timestamp, safe diff, request ID; append-only permissions.
8. External events: provider event key, delivery state/count, retry and idempotency.
9. Outbox: external side effects after commit.

No organization/tenant membership model is required for the current single-agency version. Internal employee-level access remains mandatory.

## 6. Implementation order

### Slice 0 — freeze the single-agency contract
- Confirm one agency / one legal entity as the business boundary (owner-decided).
- Select one canonical backend owner (D-01 open).
- Select trusted session authority (D-03 open).
- Approve action permissions (D-05 partially open).
- Resolve task ownership (D-07).
- Define contact identity and duplicate review (D-08).

### Slice 1 — secure employee context
- trusted session resolver;
- active user lookup;
- permission map;
- assigned-agent and manager resource scope;
- CSRF/Origin for cookie mutation;
- synthetic cross-agent negative tests.

### Slice 2 — minimum buyer CRM commands
- inbound lead acceptance;
- manager assign/reassign;
- record activity + next task;
- lifecycle stage/status transition;
- three distinct unanswered call dates;
- inactive exchange and atomic claim;
- audit and idempotency.

### Slice 3 — minimum interface
- manager queue;
- agent assigned leads;
- buyer card and activity timeline;
- tasks;
- exchange;
- conflict/error/loading states.

### Slice 4 — integrations and reporting
- source integrations one by one;
- basic operational counters first;
- KPI/attribution after data quality is proven.

## 7. Safety and release gates

- No production schema changes or production migrations.
- No real client PII in candidate or synthetic tests.
- No dual writable CRM.
- No local JSON/localStorage as persistent CRM.
- No provider ingress without server-side credential mapping and idempotency.
- No CRM HTTP route without trusted session, permission and resource-scope tests.
- No multi-tenant schema work unless the owner changes the business boundary.
- Release status remains `INTERNAL_ONLY`.
