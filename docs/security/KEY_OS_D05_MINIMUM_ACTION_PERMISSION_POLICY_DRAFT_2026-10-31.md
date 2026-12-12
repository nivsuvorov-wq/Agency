# KEY OS — D-05 minimum action-permission policy

**Status:** OWNER-APPROVED FIRST-SLICE POLICY / IMPLEMENTATION PENDING / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** first CRM vertical slice for one agency and one legal entity  
**Dependencies:** D-03, D-04, Issues #34, #46, #47; D-01 and D-02 owner-decided

> This document narrows D-05 into an implementable review surface. It does not grant runtime permissions, approve new business powers, select an identity provider, mount routes, or authorize production data use. “Proposed” rows remain blocked until explicitly approved and tested.

## 1. Authorization model

Every protected action requires all of the following, independently:

1. **Authenticated principal:** resolved from the trusted server-side session and authoritative active `key_users` row.
2. **Action capability:** a server-side D-05 policy explicitly allows the action for the principal's authoritative role.
3. **Record scope:** repository/SQL predicates prove that the principal may access the specific record and linked records.
4. **Field/transition scope:** the response or mutation is limited to the approved fields and valid state transition.
5. **Request integrity:** state-changing browser requests independently pass Origin/CSRF/content-type checks.

A successful check at one layer never substitutes for another. In particular:
- manager lead visibility does not grant contact/task/interaction access;
- task visibility does not grant task mutation;
- handoff preview does not grant general task list/detail access;
- CSRF/Origin verification is not RBAC;
- hiding a UI control is not authorization.

The principal must not contain a client-supplied `permissions` array. Keep only trusted identity/role/session metadata; evaluate each capability through an application-owned policy. Missing or malformed policy denies by default.

## 2. Capability catalogue — first-slice boundary

| Capability key | Role | Record/field scope | Status | Gate / implementation note |
|---|---|---|---|---|
| `lead.read.assigned` | Agent | Leads where `responsible_user_id = actor` | OWNER-DECIDED scope; implemented read primitive | SQL-scoped list/detail; no unassigned or other-agent lead |
| `lead.read.agency` | Manager | All leads in the single agency, including unassigned | OWNER-DECIDED scope; implemented read primitive | Does not include linked contact details, tasks, interactions, notes or exports |
| `contact.read.via_assigned_lead` | Agent | Contact only if at least one linked lead is currently assigned to actor | OWNER-DECIDED scope; implemented read primitive | No contact list/search, edit, merge or export |
| `task.read.visible` | Agent | Task where actor is assignee OR current owner of its linked lead; mandatory linked-lead join | OWNER-DECIDED scope; implemented read primitive | Standalone tasks excluded; no write implied |
| `lead.assign` | Manager | One unassigned lead; target must satisfy the separately approved recipient rule | OWNER-DECIDED action; repository command implemented in candidate, route blocked | Initial reason optional; lead lock and atomic history/audit required |
| `lead.reassign` | Manager | One currently assigned lead and its exact open-task set | OWNER-DECIDED action; repository command/preview implemented in candidate, route blocked | Reassignment reason mandatory; same-agent request is a no-op; explicit recipient for every open task; atomic handoff; narrow preview only |
| `interaction.record_and_followup` | Agent | One currently assigned lead and its linked contact; follow-up task assigned to actor only | OWNER-APPROVED in section 9; repository ownership guard implemented, HTTP route absent | Actor must come from trusted principal; lead ownership is revalidated under lock before contact/domain/audit writes |
| `task.status.complete` | Agent | Current task assignee only; `open → completed` only | OWNER-APPROVED in section 9; repository graph and handler action check implemented, active route absent | No reopen/cross-transition; requires session-bound request integrity and named action |
| `task.status.cancel` | Agent | Current task assignee only; `open → cancelled` only | OWNER-APPROVED in section 9; repository graph and handler action check implemented, active route absent | No reopen/cross-transition; requires session-bound request integrity and named action |
| `task.status.reopen` / `task.status.restore` | None by default | Exact task; mandatory reason if ever approved | DENY BY DEFAULT | Separate correction action only; never via generic status PATCH |
| `lead.stage.change` | None by default | Assigned lead only if later approved | OPEN / DENY BY DEFAULT | Requires a defined stage graph, role, evidence and audit |
| `contact.merge` | None by default | Explicitly reviewed contact pair | OPEN / DENY BY DEFAULT | Issue #33; manual review, merge/reversal and PII controls unresolved |
| Search, counts, dashboards, exports | None by default | No broader scope than direct reads | DENY BY DEFAULT | Each route needs separate use case, field scope and scoped SQL acceptance |
| Admin/operations CRM data access | None by default | No client data by virtue of role | DENY BY DEFAULT | User/config administration and operational support are separate policy domains |

The table deliberately contains no blanket `crm.read`, `manager.all`, `task.update` or `admin.access` capability.

## 3. Manager assignment and handoff contract

The owner-approved business behavior is:
- manager alone assigns and reassigns leads;
- first assignment reason is optional; reassignment reason is mandatory and nonblank after server normalization;
- same-agent assignment is a no-op with no history/audit/task changes;
- every open task requires an explicit recipient choice;
- lead owner and all selected open-task executors change atomically;
- previous activities, tasks, notes and audit history are preserved.

The narrow manager preview is part of `lead.reassign`, not a manager-wide task read:
- input is one lead ID;
- verify manager capability and current lead scope;
- return only tasks currently open and linked to that lead;
- never expose unrelated tasks, contact list, private interaction history or full task descriptions;
- candidate allowlist pending privacy review: task ID, current assignee identifier, status, due date and priority. Free-text title/description are excluded until their PII exposure is reviewed and approved.
- preview is advisory. Commit must lock/re-read the lead and exact open-task set, compare versions and reject the whole command if anything changed.

**Owner decision applied (2026-11-01, Issue #48):** active KEY OS agents only. The recipient must be active and have authoritative role `agent` when revalidated inside the handoff transaction. The new lead owner and task recipient are independent; the recipient may differ from the new lead owner. Manager/admin/operations recipients are denied. A foreign key proving that a user exists is insufficient: the command must revalidate active status and role inside the transaction. Issue #48 remains open for implementation acceptance, not policy selection.

## 4. Verified source gaps that must be closed before enabling writes

Bounded source review of the candidate files:
- `crm-http.mjs` now accepts a named `authorizeAction` callback for task completion/cancellation, separately from `verifyMutationRequest`; the former checks D-05 capability, the latter checks browser request integrity. Actual Node HTTP tests cover both. The handler remains unmounted in active `server.mjs`.
- `crm-http.mjs` has no interaction-creation or assignment/handoff route. The handler is not mounted by `server.mjs`.
- The canonical candidate now contains `lead-assignment-repository.mjs` and migration `017_lead_assignment.sql`: manager-only assignment/reassignment, lead/task row-version checks, exact open-task set, explicit per-task recipients, append-only assignment history, audit and immutable idempotency receipts are transactional. Both action authorization and task-recipient eligibility are mandatory injected policies; there is no default recipient policy.
- `createLeadAssignmentRuntime()` resolves the actor from the trusted auth runtime and passes authoritative DB actor state into the named D-05 action authorizer. It is not mounted in HTTP. The handoff preview is one-lead-only and omits title/description/contact details; its field allowlist remains a technical proposal pending owner review.
- `task-scope-repository.mjs` enforces the narrow `task_assignee` SQL predicate and hard-coded first-slice graph `open → completed|cancelled` under row lock; same-state is a no-op. A separate injected transition callback is still required and fails closed. `crm-http.mjs` separately checks the named action and request-integrity callback. Issue #47's transition-policy decision is owner-approved; implementation/HTTP/runtime acceptance remains open and no active route is mounted.
- `crm-repository.mjs` accepts an `actorId` command field and now locks/re-reads the lead by lead ID + contact ID before contact access or writes, then requires `responsible_user_id = actorId`. The command rejects a former owner before contact access and before interaction/task/audit writes. Unit tests cover the denial; PostgreSQL acceptance additionally tests the reassignment-first lock race. The HTTP route remains absent.
- `lead-scope-repository.mjs`, `contact-scope-repository.mjs` and `task-scope-repository.mjs` contain useful SQL read scopes; those are not a complete route-level policy.

Repository-level protection now exists for the interaction command:
- lead row is locked and revalidated by lead ID + contact ID + current responsible user inside the same transaction;
- former owner is denied before contact read and before domain/audit writes;
- follow-up task remains self-assigned only;
- interaction, task and both audit events remain atomic with idempotency checks;
- PostgreSQL acceptance now holds the lead row lock, starts an interaction command concurrently, commits reassignment to another agent, and verifies the former-owner command is rejected with zero interaction/task/audit rows.

Still required before any route: derive actor ID exclusively from the trusted principal in the server service (never request JSON), reconcile the recipient/status decision records, mount only after named D-05 policy + Origin/CSRF + trusted session composition, and test the actual HTTP boundary with positive/negative disposable-PostgreSQL cases. The interaction and assignment commands are not currently exposed through HTTP.

## 5. HTTP policy wiring contract

Before a route is mounted:
- inject an immutable, versioned server-side permission policy into the handler/service;
- require a named capability before calling a mutation repository;
- repository methods independently enforce resource scope and transaction invariants;
- no route may rely solely on `principal.role === 'manager'`, UI hiding, `verifyMutationRequest`, or a repository default;
- unknown route/action, missing policy, unknown role and dependency failure fail closed;
- return non-enumerating 404 for out-of-scope resources; use 403 for a known authenticated action denial only where existence is not leaked;
- log/audit authorization failures without session secrets, contact PII or private notes.

Avoid a generic `requirePermission(role)` wrapper that is not tied to an action. The permission key must be named at the route boundary and positive/negative tested.

## 6. Minimum route acceptance matrix

| Route/action | Positive test | Negative tests |
|---|---|---|
| Agent list/detail lead | Own assigned lead | Other agent, unassigned, inactive actor, forged actor ID |
| Manager list/detail lead | Any agency lead including unassigned | Admin/operations, unknown role, session/user-store outage |
| Agent contact detail | Contact through at least one assigned lead | Manager, unrelated agent, contact ID guessing, no assigned linked lead |
| Agent task list/detail | Assignee OR current linked-lead owner | Unrelated agent, manager, standalone task, lead-owner change race |
| Agent interaction + follow-up | Assigned lead, contact matches, follow-up assigned to actor | Other/unassigned lead, forged actor, inactive actor, changed lead owner during transaction, cross-agent task recipient |
| Manager assignment | Unassigned lead, eligible recipient | Agent/admin/operations, already assigned lead, inactive/ineligible recipient, two-manager race |
| Manager reassignment/handoff | Assigned lead + explicit map for every open task | Missing reason, missing task choice, unrelated task ID, stale lead/task version, task status changed after preview, inactive/ineligible recipient, audit failure |
| Task status | Current assignee: open→completed or open→cancelled only; terminal states immutable in ordinary command | Manager/other agent; reopen/restore/cross-transition; missing named action; failed request-integrity check |
| Search/export/merge/admin support | No first-slice route | Deny all roles until separately specified |

For each mounted action, run:
- HTTP tests through the actual Event Core server adapter, not only the framework-neutral handler;
- repository SQL tests with at least two agents, one manager, unassigned lead, shared contact and unrelated/standalone task;
- forged body/header tests;
- audit failure rollback and concurrent-write tests;
- policy absence/unknown role tests;
- session revocation and disabled-user tests.

## 7. What is decided and what remains open

**Owner-decided and must be preserved:** single agency/no teams; Event Core sole CRM write owner; agent assigned-lead scope; manager agency-wide lead read; shared-contact access through an assigned lead; task visibility as executor OR current lead owner; manager-only assignment/reassignment; mandatory reassignment reason; same-agent no-op; per-task explicit open-task recipient selection; no silent bulk transfer.

**Not decided by this document:** exact D-05 capability map beyond owner-decided scopes/actions; manager handoff preview field allowlist; admin/operations CRM access; search/count/export; stage changes; contact merge. Task recipient eligibility and ordinary task status transition graph are owner-decided in Issue #48 and #47 respectively; their implementation/acceptance gates remain open.

**D-03/D-04 remain separate gates:** this draft assumes a trusted principal interface but does not choose the identity provider, approve assurance metadata, or complete the session lifecycle.

## 8. Stop conditions

Keep CRM writes and routes unmounted until:
- D-03/D-04 are approved and the real session lifecycle/browser boundary is implemented;
- the approved D-05 capability rows are implemented and accepted at the actual HTTP boundary;
- every route has named permission wiring and positive/negative HTTP tests;
- resource scope is enforced in SQL/transaction;
- interaction repository command enforces assigned-lead scope and has a PostgreSQL reassignment-lock race test;
- assignment/history/handoff/idempotency and the owner-approved active-agent-only recipient rule are implemented and accepted where those actions are exposed;
- the owner-approved task status graph is enforced in the locked repository transaction and accepted at HTTP boundary;
- audit grants/retention and migration rollback are accepted.

No source, SQL, schema, migration, production configuration or data is changed by this policy draft.


## 9. Owner decisions applied — first-slice D-05 policy (2026-11-01)

This section supersedes conflicting proposed/open labels in the earlier draft. It records approved policy, not proof that every permission is already wired in runtime.

### Explicit D-05 read capabilities
- `lead.read.assigned`: agent reads only leads currently assigned to that agent.
- `lead.read.agency`: manager reads all agency leads, including unassigned leads.

### Separate approved visibility invariants — not blanket D-05 grants
- Contact read follows D-08: an agent may read a shared contact only through at least one currently assigned linked lead. Manager lead-read does not grant contact details.
- Task read follows D-07: current task assignee OR current owner of the linked lead. This grants visibility only, not mutation or manager-wide task access.
- These rules retain their original decision provenance and are not new blanket D-05 capabilities.

### Approved first-slice mutation capabilities
- `interaction.record_and_followup`: agent only, on a lead currently assigned to the trusted actor; follow-up task assigned to that actor only. Repository must lock/revalidate current lead ownership in the same transaction before contact access or any interaction/task/audit write.
- `task.status.complete`: current task assignee only, from `open` to `completed`.
- `task.status.cancel`: current task assignee only, from `open` to `cancelled`.
- `completed` and `cancelled` are terminal in the ordinary status command. Same-state requests are no-op. No generic PATCH may reopen, restore or cross-transition a terminal task. Any correction requires a separate named action, mandatory reason, append-only audit and a new owner decision.
- Lead assignment/reassignment remains manager-only under the already-approved business contract. Every open-task recipient is selected explicitly and atomically with the lead owner change. Issue #48 and D-07 both record active agents only as the owner-approved recipient set. The implementation must keep the recipient policy injected/fail-closed until a trusted production policy is composed and accepted; this policy decision does not authorize route mounting.

### Denied / not in first slice
Manager task status mutation or general task list/detail access; admin/operations client-data access by role; generic task update/reopen; cross-agent task delegation; broad search/count/export; dashboards with client data; contact merge; stage changes; client-data deletion.
No permission is granted by UI visibility, lead-read, task-read, handoff preview, role name alone or CSRF validation.

### Implementation gates
Implement and inject named action policy; keep missing policy fail-closed; enforce task transitions inside the locked repository transaction and preserve shared task version used by handoff; add actual HTTP positive/negative tests for actions, forged actor fields, Origin/CSRF and no-write behavior. Validate actual origins and TLS/proxy topology. CRM routes remain unmounted until all gates pass.

## 10. RC-0.3 reconciliation of extended route inventory — 2026-12-12

This section reconciles the proposed extended capability taxonomy against the actual owner-approved D-05 boundary in §9 and the open decision gates. It does not expand the approved policy.

### 10.1 Owner-approved capabilities that may be wired (subject to runtime gates)

| Capability | Approved actor | Approved resource/transition scope | Source of decision |
|---|---|---|---|
| `lead.create`, `lead.create_from_existing_contact`, `lead.update.details` | Manager | Exact lead create / existing-contact create / lead detail update command; repository validation and agency scope still apply | Existing D-05 capability catalogue and owner-approved manager lead operations |
| `lead.assign`, `lead.reassign` | Manager | Unassigned/assigned lead as applicable; reassignment reason mandatory; explicit active-agent recipient for every open task; atomic handoff | D-05 §3 and Issue #48 reconciliation |
| `interaction.record_and_followup` | Agent | Currently assigned lead; follow-up task assigned to actor | D-05 §9 |
| `task.status.complete`, `task.status.cancel` | Current task assignee (agent) | Only `open → completed` or `open → cancelled`; terminal states immutable in ordinary command; same-state no-op | D-05 §9 and Issue #47 reconciliation |
| `calendar.event.create`, `calendar.event.update`, `calendar.event.complete`, `calendar.event.cancel` | Agent, manager | Calendar event repository's own event/participant/resource scope; no implied access to unrelated lead/contact records | Existing explicit policy entries in `authz.mjs`; retain current grants only |
| `calendar.event.assign` | Manager | Event assignment under repository's event scope | Existing explicit policy entry; retain current grant only |
| `calendar.event.attendance.record`, `calendar.event.respond` | Agent, manager | Participant/responsible-agent constraints remain independently enforced | Existing explicit policy entries; retain current grants only |
| `calendar.event.attendance.correct` | Manager | Correction only under existing reason/state constraints | Existing explicit policy entry; retain current grant only |
| `calendar.event.recontact_task.create` | Agent | Responsible agent and completed/held showing constraints | Existing explicit policy entry; retain current grant only |
| `deal.contract.confirm_signed` | Manager | Deal-scoped contract-signed transition with signed date and optional valid evidence | Existing explicit policy entry; retain current grant only |
| `deal.document_item.read/create/transition/attachment.link` | Agent, manager | Agent only on currently assigned deal; former booking agent read-only; manager scope as repository defines | Existing explicit policy entries; retain current grants only |
| `finance.read`, `finance.commission_basis.record`, `finance.commission_basis.evidence.add/revoke`, `finance.agent_compensation.configure/pay/refund`, `finance.expense.record`, `finance.movement.record/reconcile` | Manager | Finance repository's exact command/read scope, transactional and audit invariants | Existing explicit policy entries; retain current grants only |

The calendar, deal-document and finance rows above are included because their action keys already exist in the current owner-controlled policy map. Their presence does not authorize mounting routes or imply that adjacent unlisted mutations are approved.

### 10.2 Extended routes that remain NOT APPROVED

No owner-approved first-slice decision was found authorizing new capabilities for: attachment upload/complete/review/delete; catalogue create/update; task/contact detail edits; saved-view create/update/default/delete; relation record/schema mutations; widget/page-layout/custom-field schema configuration; custom record-value update; workflow create/update/policy update/run; notification mark-read; KPI plan create; marketing spend create; deal create; buyer requirement/shortlist mutations; or a distinct expense-payment capability.

Current manager-role gates, repository checks, UI visibility, request-integrity verification and existing adjacent capability keys are not owner approval for these additional operations. Keep these routes blocked from protected runtime composition until each action has an explicit owner decision and a matching named capability. In particular:
- do not infer `attachment.upload` from deal-document attachment linking;
- do not infer `deal.create` from `deal.contract.confirm_signed` or document-item actions;
- do not infer workflow execution from manager-only workflow repository scope;
- do not infer notification mark-read permission from recipient-scoped repository predicates;
- do not reuse `finance.movement.record` as proof of approval for a separate expense-payment action;
- do not infer buyer-matching/shortlist permissions from `lead.update.details`.

### 10.3 Explicit decision dependencies

- Issues #49 and #50 remain OPEN; buyer lifecycle, exchange preview and claim mutations remain out of scope and unapproved.
- FIELD-05 (developer phone/email visibility) remains unresolved; preserve current source projection as a known release blocker, not as approved agent visibility.
- D-05 first-slice approved actions may be wired only after D-03/D-04 trusted identity/session and request-integrity gates are satisfied, actual HTTP and repository negative tests are accepted, and the active-server release gate is explicitly closed.
- The extended proposed taxonomy in Security Inventory §18.9 is subordinate to this section. Where that taxonomy suggests a candidate role, it is not an approval.

**Disposition:** the owner-approved capability set is now reconciled against the extended mutation inventory. The remaining extended operations are deliberately denied/not mounted, not “temporarily granted” by role-only checks. No change to `authz.mjs` is authorized by this reconciliation.
