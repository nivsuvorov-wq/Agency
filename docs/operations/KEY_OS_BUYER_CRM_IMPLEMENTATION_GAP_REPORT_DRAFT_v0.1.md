# KEY OS — buyer CRM implementation gap report (single-agency model)

**Версия:** 0.2  
**Статус:** SOURCE REVIEW / PROPOSAL / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Scope:** один бизнес-контур агентства и одно юридическое лицо. Multi-tenant/SaaS не проектируется.

## 1. Краткий вывод

В репозитории есть полезные технические заготовки, но buyer workflow ещё не собран в единый работающий CRM backend.

- **Event Core** — утверждённый единственный CRM backend/API/persistence owner (D-01). В нём есть contacts/leads, provider attribution, interactions, tasks, PostgreSQL ingress и repository-level idempotency. CRM HTTP handler не подключён к active server; production login/session lifecycle, полный D-05 action policy и assignment-history/manager commands ещё не завершены.
- **Local Admin** полезен как источник role-scoped SQL queries, optimistic concurrency и transactional audit patterns. Его active server использует local JSON; PostgreSQL adapter/schema — draft. В draft присутствуют organizations/memberships и tenant constraints, которые не соответствуют owner-decided single-agency scope. Не переносить их в canonical model.
- **Один backend должен владеть всеми CRM writes.** Два независимых writable runtime недопустимы.

D-01 утверждено владельцем: Event Core — единственный CRM backend/API/persistence owner; Local Admin остаётся клиентом. Это архитектурное решение, не production-readiness.

## 2. Подтверждённые элементы Event Core

- Separate contacts and leads.
- Provider/source attribution and idempotent inbound lead acceptance.
- Interaction and task schema.
- Atomic interaction + next-task repository command in the current `main` baseline.
- Merged PR #38: interaction + next-task + two audit events commit atomically; exact replay/conflict and rollback are covered by PostgreSQL acceptance. This supersedes the older PR #30 candidate status.
- Authz primitives that require a trusted host session resolver.
- Merged PR #37: managers can read all agency leads, including unassigned; agents remain assigned-only. This is read scope only, not assignment/triage commands.
- Framework-neutral CRM HTTP handler remains unmounted; candidate audit event table.

### Gaps for buyer workflow
- CRM handler is not mounted in active HTTP server.
- No production login/session lifecycle or browser cookie/CSRF/Origin integration. PR #36 is an isolated opaque-session resolver proof (hash-only token storage, expiry/revocation and inactive-user checks), not an end-to-end HTTP login/session system.
- Existing principal is user/role based, but permission policy is injected and not complete.
- Manager-wide lead read scope including unassigned leads is merged via PR #37; this does not grant manager contact/task reads (both remain denied). Dedicated triage UI/queue workflow and assignment/reassignment commands remain absent.
- No canonical assignment history.
- No buyer lifecycle status/stage transitions matching buyer contract.
- No three-distinct-days no-answer exchange logic.
- No atomic exchange claim.
- Exchange pre-claim preview/data scope, claimant eligibility and open-task behavior on claim are tracked in Issue #50 and `../architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md`; do not assume queue visibility grants access to contact PII or full history. Manager reassignment handoff rules do not automatically apply to exchange claim.
- Activity + next task + audit are now one atomic repository command in `main` via PR #38; this does not imply the protected CRM HTTP route is mounted.
- Migration 009 relational constraints and identifier-only preflight are merged in PR #15 and covered by PostgreSQL acceptance.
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
| Manager agency-wide lead read (incl. unassigned) | Merged PR #37 | Manager-wide list pattern | Manager sees all agency leads; assignment is a separate command |
| Agent assigned-only list/detail | Partial candidate repositories | Present in PG draft | SQL-scoped by current assignee |
| Assignment history | Missing | Missing | Append-only assignment events |
| Reassignment | Missing | Limited current field update | Manager command + history + audit |
| Activities | Interactions present | Missing | Phone/message/meeting records |
| Next tasks | Present | Present | Explicit task lifecycle and ownership |
| Three distinct no-answer days | Missing | Missing | Distinct local dates, one per day |
| Inactive exchange | Missing | Missing | Status + release event |
| Atomic exchange claim | Missing | Missing | First successful claim wins |
| Activity + next-task + audit transaction | Merged PR #38 | Transactional audit pattern | Atomic interaction/task/audit with replay protection |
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
- D-01 owner decision is recorded: Event Core is the sole CRM backend/write owner; Local Admin is client-only.
- Select trusted session authority (D-03 open).
- Approve action permissions (D-05 partially open).
- D-07 task assignee/visibility/per-task handoff rules are owner-decided; implement the atomic handoff and close the remaining eligible-recipient/exchange-claim details.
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


## Owner decisions received (2026-10-31) — impact on implementation gaps

The owner has resolved the following policy questions. They are approved business rules, not evidence that the candidate code already implements them:

| Area | Owner decision | Required implementation / test |
|---|---|---|
| Contact identity/access | One shared contact linked to multiple leads; agent may read it only when at least one linked lead is assigned to that agent. | SQL-level contact access through assigned-lead existence; test two agents on separate leads for the same contact, including guessed IDs and search/list paths. Manager lead read must not expose contact details. |
| Multiple agents per client | Allowed across distinct leads and deals. | Do not model a single responsible agent at contact level; enforce one current owner per lead. |
| Task visibility | Task assignee OR current responsible agent of linked lead. | Implement and test the OR predicate at SQL/repository boundary; task access alone must not grant unrestricted lead/contact access. |
| Open tasks on reassignment | Manager chooses the recipient of every open task individually. | Build an explicit per-task handoff step; persist each choice and audit it. No automatic bulk transfer. Ensure lead reassignment and task handoff cannot leave partial/ambiguous ownership. |
| Assignment reason | Optional on initial assignment; mandatory on reassignment. | Server-side validation before writes; persist reason with reassignment history. |
| Same-agent assignment | No-op, no new history/audit. | Test exact no-write behavior after authorization and expected-owner validation. |
| Phone/email collisions | Warn and route to manual review; merge manually only. | Current hard-unique phone/email indexes do not satisfy the workflow and may block shared family values. Design review-state and identity model before schema changes; never auto-merge. |

### Remaining implementation gates

- D-01 is owner-approved: Event Core owns all CRM writes; Local Admin is client-only. D-03 identity/session provider and D-04 trusted-principal contract remain open/proposed; see `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`.
- Exact manager task capabilities, task-recipient eligibility, atomic reassignment + per-task handoff protocol, and task behavior during exchange claim require detailed design.
- Contact merge procedure, duplicate-review lifecycle and schema constraints require design before changing the current unique indexes.
- Exchange pre-claim preview fields remain unresolved; do not infer contact access from preview visibility.
- These decisions do not authorize production migration, route activation, real client data or deployment.


## Current lifecycle and authorization decision gates (2026-10-31)

- D-01 is resolved: Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only. The buyer lifecycle contract was corrected to remove stale wording that treated backend selection as open.
- D-03/D-04 and executable D-05 remain open/proposed (Issue #46). A minimum action-permission catalogue exists as a review draft; it does not grant runtime permissions.
- The buyer lead lifecycle status/stage graph, close/reopen/complete permissions, exchange preview and calendar are tracked in Issue #49. These lead lifecycle transitions are distinct from task-status transitions in Issue #47.
- Manager per-task handoff recipient eligibility is tracked in Issue #48; active agents only is a recommendation, not approved.
- Candidate source review found the atomic interaction + follow-up repository method does not verify that the lead is currently assigned to the actor. Before an agent route is exposed, derive actor from trusted principal and add a lead-owner predicate/lock in the same transaction with a reassignment race test. The handler remains unmounted.


## Consolidated release-gate register (2026-10-31)

The shared dependencies, owner-approved invariants, unresolved decisions and route-level stop conditions across Issues #33, #34 and #45–#50 are consolidated in [`KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md`](../architecture/KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md). Important boundary: the interaction + follow-up repository transaction is not yet safe to expose to an agent route because it does not prove current lead ownership inside the transaction; task status remains blocked by Issue #47; exchange preview/claim remains blocked by Issues #49–#50; manager handoff remains blocked by Issues #46, #48 and #45. The register is design control only and does not authorize implementation or release.
