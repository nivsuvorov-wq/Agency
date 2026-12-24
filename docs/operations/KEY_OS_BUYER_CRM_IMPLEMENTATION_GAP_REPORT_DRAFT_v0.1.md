# KEY OS — buyer CRM implementation gap report (single-agency model)

**Версия:** 0.2  
**Статус:** HISTORICAL SOURCE REVIEW / PROPOSAL / SUPERSEDED FOR CURRENT IDENTITY AND ROUTE STATUS / PUBLIC — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Дата:** 2026-10-31  
**Scope:** один бизнес-контур агентства и одно юридическое лицо. Multi-tenant/SaaS не проектируется.

## 1. Краткий вывод

В репозитории есть полезные технические заготовки, но buyer workflow ещё не собран в единый работающий CRM backend.

- **Event Core** ближе к CRM domain: отдельные contacts/leads, provider attribution, interactions, tasks, PostgreSQL ingress path и idempotency. CRM HTTP handler не подключён к active server; trusted session provider, manager commands, lifecycle и assignment history отсутствуют.
- **Local Admin** полезен как источник role-scoped SQL queries, optimistic concurrency и transactional audit patterns. Его active server использует local JSON; PostgreSQL adapter/schema — draft. В draft присутствуют organizations/memberships и tenant constraints, которые не соответствуют owner-decided single-agency scope. Не переносить их в canonical model.
- **Один backend должен владеть всеми CRM writes.** Два независимых writable runtime недопустимы.

**D-01 owner-decided (2026-10-31):** Event Core server — единственный CRM backend/API/persistence owner. Local Admin остаётся client/interface only и не должен независимо записывать CRM-данные. Это архитектурное решение не означает production readiness: CRM routes остаются unmounted до закрытия D-03/D-04/D-05 и остальных release gates.

## 2. Подтверждённые элементы Event Core

- Separate contacts and leads.
- Provider/source attribution and idempotent inbound lead acceptance.
- Interaction and task schema.
- Atomic interaction + next-task + audit command is in the current `main` baseline through merged PR #38; its PostgreSQL acceptance covers transactional rollback and idempotent replay.
- Direct SQL relational-integrity constraints and migration 009 are in `main` through merged PR #15.
- Agent assigned-lead reads and manager-wide lead reads (including unassigned leads) are in the candidate baseline through merged PR #37; this is read scope only, not assignment/triage commands.
- Shared-contact task visibility (task executor OR current linked-lead owner), without inherited lead/contact history access, is in the candidate baseline through merged PR #35.
- An isolated PostgreSQL opaque-session resolver proof is in `main` through merged PR #36; it is not a complete login/session lifecycle or production HTTP integration.
- Authz primitives require a trusted server-side session resolver and explicit server-side action policy.
- Framework-neutral CRM HTTP handler remains unmounted; candidate audit event table.

### Gaps for buyer workflow
- CRM handler is not mounted in active HTTP server.
- An isolated opaque-session resolver proof exists, but no complete login/session issuance, rotation, logout/revocation lifecycle or production session integration is implemented.
- Existing principal is user/role based, but permission policy is injected and not complete.
- Manager-wide lead read scope including unassigned leads is implemented in the candidate baseline (merged PR #37). It does not grant manager contact/task reads; contact list/search remain disabled. Dedicated triage UI/queue workflow and assignment/reassignment commands remain absent.
- No canonical assignment history.
- No buyer lifecycle status/stage transitions matching buyer contract.
- No three-distinct-days no-answer exchange logic.
- No atomic exchange claim.
- Exchange pre-claim preview/data scope is not specified; do not assume queue visibility grants access to contact PII or full history.
- Activity + next task + audit are one atomic command in the candidate baseline (merged PR #38); this does not complete lead assignment, lifecycle, exchange or protected HTTP workflow.
- Direct SQL relational constraints and migration 009 are merged in `main` through PR #15 and are covered by the source-tree PostgreSQL 16 acceptance.
- Current phone/email uniqueness and identity matching require review; no blind merge.
- Task assignee, visibility and per-task recipient choice on lead reassignment are OWNER-DECIDED (D-07); implementation details and task behavior during exchange claim remain OPEN. No bulk automatic transfer is allowed.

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
| Manager agency-wide lead read (incl. unassigned) | Implemented in candidate baseline (merged PR #37) | Manager-wide list pattern | Manager sees all leads; assignment is a separate command |
| Agent assigned-only list/detail | Implemented in candidate baseline (merged PR #37) | Present in PG draft | SQL-scoped by current assignee |
| Assignment history | Missing | Missing | Append-only assignment events |
| Reassignment | Missing | Limited current field update | Manager command + history + audit |
| Activities | Interactions present | Missing | Phone/message/meeting records |
| Next tasks | Present | Present | Explicit task lifecycle and ownership |
| Three distinct no-answer days | Missing | Missing | Distinct local dates, one per day |
| Inactive exchange | Missing | Missing | Status + release event |
| Atomic exchange claim | Missing | Missing | First successful claim wins |
| Activity + next-task + audit transaction | Implemented in candidate baseline (merged PR #38) | Transactional audit pattern | Atomic interaction/task/audit with replay protection |
| Trusted session | Isolated opaque PostgreSQL resolver proof (merged PR #36); full lifecycle and HTTP integration missing | Missing | One server-side session authority with issuance, rotation, revocation and expiry |
| Permission matrix | Partial helpers | Role checks | Explicit action permissions |
| Contact read scope | Implemented for shared contacts through assigned-lead existence (merged PR #35); manager contact access remains denied | Partial scoped patterns | No contact PII without an assigned linked lead |
| Task visibility | Implemented as task assignee OR current lead owner (merged PR #35); read does not grant linked-record access | Partial scoped patterns | Same SQL scope on list/detail/search/count paths |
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
- D-01 is owner-decided: Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only. Preserve one write path and one migration/audit owner.
- Select trusted session authority (D-03 open).
- Approve action permissions (D-05 partially open).
- Preserve owner-decided D-07 task ownership/visibility/per-task handoff invariants; separately resolve task-recipient eligibility and task-status transition policy.
- Preserve owner-decided D-08 manual-review/no-auto-merge rule; complete the review permissions, merge semantics and migration design before changing canonical indexes.

### Slice 1 — secure employee context
- Implement the owner-decided native employee account model; the current opaque PostgreSQL resolver is only a technical proof, not a complete login/session lifecycle.
- Resolve login identifier, account provisioning, password enrollment/reset, MFA, session expiry, cookie attributes and recovery ownership.
- Wire trusted principal resolution into the Event Core HTTP boundary only after D-04 and D-05 contracts are approved and tested.
- Complete the first-slice server-side action permission policy and CSRF/Origin controls.
- Exercise agent/manager resource scope through actual HTTP requests, including negative cross-agent tests.

### Slice 2 — minimum buyer CRM commands
- Inbound lead acceptance and atomic interaction + next-task + audit are already present in the candidate baseline.
- Integrate manager assign/reassign and per-open-task handoff only after D-04/D-05 and recipient-eligibility gates; PR #51 is an isolated proof, not a mounted command.
- Integrate contact collision warning/manual-review workflow only after reviewer permissions, merge semantics and migration acceptance; PR #52 is an isolated proof, not canonical intake.
- Approve and implement lifecycle stage/status transitions.
- Implement three distinct unanswered-call dates, inactive exchange and atomic claim only after their policy gates.
- Preserve audit and idempotency across every command.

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


## Owner decisions received (2026-10-31) — impact on implementation gaps

The owner has resolved the following policy questions. They are approved business rules, not evidence that the candidate code already implements them:

| Area | Owner decision | Required implementation / test |
|---|---|---|
| Canonical backend owner | Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only. | All CRM domain writes use Event Core; no parallel Local Admin persistence path. |
| Contact identity/access | One shared contact linked to multiple leads; agent may read it only when at least one linked lead is assigned to that agent. | SQL-level contact access through assigned-lead existence; test two agents on separate leads for the same contact, including guessed IDs and search/list paths. Manager lead read must not expose contact details. |
| Multiple agents per client | Allowed across distinct leads and deals. | Do not model a single responsible agent at contact level; enforce one current owner per lead. |
| Task visibility | Task assignee OR current responsible agent of linked lead. | Implement and test the OR predicate at SQL/repository boundary; task access alone must not grant unrestricted lead/contact access. |
| Open tasks on reassignment | Manager chooses the recipient of every open task individually. | Build an explicit per-task handoff step; persist each choice and audit it. No automatic bulk transfer. Ensure lead reassignment and task handoff cannot leave partial/ambiguous ownership. |
| Assignment reason | Optional on initial assignment; mandatory on reassignment. | Server-side validation before writes; persist reason with reassignment history. |
| Same-agent assignment | No-op, no new history/audit. | Test exact no-write behavior after authorization and expected-owner validation. |
| Phone/email collisions | Warn and route to manual review; merge manually only. | Current hard-unique phone/email indexes do not satisfy the workflow and may block shared family values. Design review-state and identity model before schema changes; never auto-merge. |

### Remaining implementation gates

- D-01 canonical backend/domain-write owner is resolved: Event Core only; Local Admin is client-only. D-03 authentication model is owner-decided: native individual employee accounts/passwords and Event Core-owned opaque sessions; login identifier and credential lifecycle remain open. D-04 trusted principal/HTTP integration remains unresolved.
- Exact manager task capabilities, task-recipient eligibility, atomic reassignment + per-task handoff protocol, and task behavior during exchange claim require detailed design.
- Contact merge procedure, duplicate-review lifecycle and schema constraints require design before changing the current unique indexes.
- Exchange pre-claim preview fields remain unresolved; do not infer contact access from preview visibility.
- These decisions do not authorize production migration, route activation, real client data or deployment.


> **Current-main notice — 2026-12-24:** This 2026-10-31 gap report is a historical source snapshot. Its statements that D-03 is open, CRM HTTP is unmounted and the full login/session lifecycle is absent are superseded by later owner decisions and current source composition. Current truth: native KEY OS employee accounts and immutable username are selected; password login and CRM handlers are source-mounted; MFA is deferred for all first-slice roles; logout and CSRF session restoration are not wired; runtime, browser, PostgreSQL and production acceptance remain NOT_RUN / NOT_VERIFIED. Use the current Release Control, implementation catalog, source manifest, identity/session contract and D-05 policy for current status. This historical proposal does not authorize implementation or broaden scope.
