# KEY OS — Lead assignment command contract (draft v0.1)

**Status:** DRAFT / NOT APPROVED FOR RUNTIME / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** one agency, one legal entity. No team or multi-tenant model.

## 1. Purpose

Specify the smallest safe server-side command for the owner-decided workflow:
- manager sees all leads in the agency, including unassigned leads;
- manager manually assigns a new enquiry to one active agent;
- only manager may reassign an already assigned lead;
- agent sees only leads currently assigned to that agent;
- assignment history and client activity are preserved.

This document is a contract proposal, not an implementation or permission grant. It does not select the canonical backend (D-01), identity provider (D-03), or complete permission matrix (D-05).

## 2. Command boundary

Proposed command:

`assignLead({ leadId, targetAgentId, expectedCurrentAssigneeId, requestId, reason? })`

Trusted server context supplies the actor principal. The command must not accept actor ID, role, permission, or current assignee as authority from browser payload.

- `leadId`: required UUID.
- `targetAgentId`: required UUID of an active user whose authoritative role is `agent`.
- `expectedCurrentAssigneeId`: nullable expected value used for optimistic concurrency. Null means the manager expects the lead to be unassigned.
- `requestId`: server-validated idempotency/correlation identifier; exact format and retention remain implementation decisions.
- `reason`: optional for initial assignment (`expectedCurrentAssigneeId = null`); mandatory for reassignment (`expectedCurrentAssigneeId` identifies the current owner and target differs). Validate server-side; reject missing/blank reassignment reason before writes.

The authenticated principal must have the explicit `lead.assign` or `lead.reassign` capability. Until the executable policy exists, the command remains unavailable.

## 3. State transition

Allowed initial transitions:

| Current lead assignee | Requested target | Result |
|---|---|---|
| Unassigned | Active agent | Assign |
| Active agent A | Active agent B (B differs from A) | Reassign |
| Active agent A | Same agent A | No-op: return current state; create no assignment-history or audit row |
| Any state | Inactive/non-agent user | Reject |
| Expected assignee differs from current | Any target | Conflict; no write |
| Lead does not exist or is inaccessible | Any target | Non-enumerating not-found/denied response |

No manager action to silently unassign a lead is defined. No agent self-claim or exchange claim is part of this command. The three-calls/three-days inactive-exchange workflow remains a separate business process and must not be conflated with manager assignment.

## 4. Transactional write sequence

One database transaction must perform all of the following:

1. Resolve actor identity only from the trusted server principal. Never accept actor ID, role, permission or effective state from the command payload.
2. Lock the actor's authoritative `key_users` row; fail closed if missing. Revalidate active state, manager role and explicit command capability while holding the lock; retain it through commit.
3. Acquire/insert the idempotency receipt for `(actor, command type, request key)`. For an existing completed receipt, compare the complete normalized payload and return its stored result or a conflict only after current authorization has been revalidated. A deactivated actor or revoked capability must not retrieve a prior result. Receipt schema/retention remain proposals.
4. Lock the lead row (`SELECT ... FOR UPDATE`). Compare current assignee and expected monotonic `row_version`; reject stale commands without mutation. `row_version` does not exist in the current candidate schema and requires a separately reviewed migration.
5. For reassignment, read and lock the complete current open-task set for this lead in deterministic task-ID order. Compare exact task IDs, current executors, statuses and expected task `row_version` values. Any added, missing, closed, reassigned or changed task conflicts; require a fresh manager review.
6. Lock distinct selected recipient user rows in deterministic user-ID order and validate active state and the explicitly approved recipient policy. Active-agent-only remains a proposal, not an owner decision. If manager actors can also be recipients, actor-first locking can deadlock on cross-selection; redesign and test the global lock protocol before allowing overlapping actor/recipient role sets.
7. Validate the complete task map and mandatory non-blank reassignment reason before the first domain mutation. Initial assignment reason remains optional; same-agent assignment remains a no-op.
8. Update only `responsible_user_id` as the canonical current-assignee projection. Preserve legacy `responsible_id` byte-for-byte; do not dual-write, normalize, backfill, null or remove it until Issue #45's external consumer inventory and a separately reviewed retirement/rollback plan are complete.
9. Update the lead and only open tasks whose selected executor actually changes. Do not mutate closed/completed/cancelled tasks or standalone tasks.
10. Append one lead-assignment history row, task-assignment history rows only for actual executor changes, and allowlisted audit events through the same transaction. Do not copy contact PII, task descriptions, notes or raw request bodies into audit.
11. Complete the idempotency receipt with its terminal result in the same transaction, then commit once. Any stale state, recipient validation, task update, history, audit or receipt failure rolls back every domain change and the receipt.

Use one documented global lock order: actor user row -> command receipt/idempotency key -> lead row -> task rows sorted by task UUID -> distinct recipient user rows sorted by user UUID. All code paths touching these resources must follow the same order. This order is not proven safe if actor and recipient role sets overlap.

Do not update/delete historical assignment rows. Enforce append-only behavior at the database permission/trigger boundary, not only in application code.

## 5. Data contract proposal

### Current state

The lead row remains the fast authorization source:
- `responsible_user_id`: nullable current agent user ID;
- legacy `responsible_id`: compatibility field only, if still required by existing schema. Its synchronization rule must be explicit and tested.

### Assignment history

Proposed append-only relation `key_lead_assignments`:

| Field | Meaning | Requirement |
|---|---|---|
| `id` | History row ID | UUID primary key |
| `lead_id` | Assigned lead | FK to lead |
| `previous_assignee_id` | Prior agent | Nullable for first assignment |
| `new_assignee_id` | New agent | FK to user; active-agent check at command time |
| `actor_id` | Manager who issued command | FK to user |
| `assigned_at` | Event time | Server/database timestamp |
| `request_id` | Request correlation/idempotency | Unique scope and retention to be decided |
| `reason` | Explanation for reassignment | Nullable for initial assignment; required for reassignment |

Do not add organization, membership, or team identifiers.

### Audit event

Use the existing audit ledger contract only after confirming its exact schema and transaction behavior. Payload should contain identifiers and the assignment transition, not copied contact details, notes, or raw request bodies.

## 6. Required authorization and data-scope rules

- Agent lead list/detail queries remain restricted to `responsible_user_id = principal.userId`; manager lead list/detail queries may read all agency leads, including unassigned leads.
- A shared contact record is readable by an agent only when at least one lead linked to that contact is currently assigned to that agent. A contact's visibility does not make every linked lead visible.
- One contact may be associated with multiple leads/deals handled by different agents. This does not create a shared unrestricted lead or contact scope.
- A task is visible to its executor and to the current responsible agent of its linked lead. Task visibility alone does not grant unrestricted access to the linked lead, contact details, private notes or full client history.
- During lead reassignment, the manager receives only the task fields needed to review and choose the recipient for each open task; this workflow access does not imply general manager task visibility.
- Only the manager permission may invoke assignment/reassignment and the associated per-task handoff.
- Admin and operations receive no assignment or CRM-data permission by implication.
- All list, detail, search, count, dashboard and export paths must apply the same role/resource policy; linked-record access must be checked separately.
- Client-supplied `responsible_user_id`, `responsible_id`, actor ID or role must never override the trusted command context.

## 7. Acceptance tests

Run against unit policy tests and disposable PostgreSQL 16 before mounting any CRM route.

1. Manager lists assigned and unassigned leads.
2. Agent list excludes all leads assigned to other agents and all unassigned leads.
3. Agent cannot fetch another agent's lead by guessed UUID.
4. Manager assigns an unassigned lead to an active agent; current state, history and audit all commit.
5. Manager reassigns A to B; prior and new assignees and actor are preserved.
6. Inactive or non-agent target is rejected with no writes, including when deactivation/role change races with the command.
7. A manager deactivated or changed to a non-manager role after session resolution is denied before mutation.
8. Agent/admin/operations attempt assignment; denied before mutation.
9. Two managers race to assign one unassigned lead; exactly one succeeds.
10. Two managers race to reassign the same lead using the same expected prior assignee; one succeeds, the stale command conflicts.
11. History insert failure rolls back current assignee change.
12. Audit insert failure rolls back current assignee change and history insert.
13. Repeated request ID returns the documented idempotent result and does not append duplicate history; this test is gated on approval of the idempotency scope/retention contract.
14. Same-assignee requests follow the approved no-op/reject rule and never append duplicate assignment history/audit rows.
15. Browser-supplied actor, role, or assignee fields cannot change the trusted actor or bypass policy.
16. Search/count/dashboard queries do not leak records outside the requesting role's scope.
17. First assignment succeeds without a reason and stores a null/absent reason according to the canonical schema.
18. Reassignment without a reason or with a blank normalized reason is rejected before any state/history/audit write.
19. Reassignment with a valid reason stores it in the append-only assignment history and commits current owner, history and audit atomically.
20. Same-agent request with matching expected current assignee returns no-op and creates no assignment-history or audit row; it does not require a reassignment reason.

## 8. Open decisions and implementation gates

| Item | State | Safe handling |
|---|---|---|
| One agency / one legal entity | OWNER-DECIDED | No tenant/team layer |
| Manager reads all agency leads, including unassigned | OWNER-DECIDED | Implement only after trusted auth and route acceptance |
| Manager manually assigns and controls reassignment | OWNER-DECIDED | Dedicated audited command; no generic lead update |
| Assignment history | Required by owner workflow / design | Preserve prior/current assignee and actor/time |
| Assignment reason | OWNER-DECIDED | Optional for first assignment; mandatory for reassignment |
| Same-agent assignment behavior | OWNER-DECIDED | No-op; no new history/audit rows |
| Actor/target role-state race handling | Required technical invariant | Recheck and lock authoritative user rows inside the write transaction |
| Request ID/idempotency uniqueness and retention | OPEN | Define before implementation |
| Canonical backend/domain-write owner (D-01) | OPEN | No production implementation |
| Trusted identity/session authority (D-03/D-04) | OPEN | No protected route wiring |
| Exact role capability names and policy (D-05) | PARTIALLY DECIDED | Do not grant runtime permissions from this draft |
| Audit schema, append-only DB grants and retention (D-09/D-10) | OPEN | Verify before command implementation |
| Legacy `responsible_id` synchronization | OPEN | Do not change compatibility behavior without migration/test |

## 9. Implementation order

1. Close D-01 and trusted identity/session contract.
2. Confirm the exact audit schema and legacy assignee-field invariant.
3. Add a read-only migration preflight for assignment history.
4. Add migration and repository command on the canonical backend only.
5. Add concurrency, rollback, idempotency and role-scope PostgreSQL acceptance.
6. Mount route only after CSRF/Origin, session, permission, resource scope and error handling are accepted.
7. Connect the UI with a dedicated manager queue and a single explicit assignment action.

No production migration, data mutation, CRM route activation or release-status change is authorized by this draft.


## 10. Request idempotency — implementation proposal (NOT APPROVED)

This section narrows the open question in section 8 without approving a runtime contract.

### Required observable behavior

For a given idempotency scope:

1. First valid command executes once and stores its terminal result in the same transaction as the assignment, history row and audit event.
2. A retry with the same key and the same normalized command returns the original result; it does not append another history or audit row.
3. Reuse of the same key with a different normalized command returns `409 idempotency_conflict`; it must not mutate state.
4. A retry after a transaction rollback may execute normally because no successful command receipt was committed.
5. A retry after a committed command must return the committed result even if the lead has since been reassigned again; replay must not re-run the old state transition.

### Proposed key scope

Prefer a unique scope of:

`(actor_user_id, command_type, request_id)`

Rationale:
- no organization key is needed for the approved single-agency scope;
- the trusted user ID distinguishes actors within this agency;
- command type prevents accidental collision between unrelated commands;
- request ID is supplied/generated per logical client operation, not per HTTP attempt.

The authenticated actor user ID must come from the trusted server principal, never from the command body. The key scope follows the owner-approved single-agency boundary.

### Payload equivalence

Compare a deterministic normalized representation of all fields that affect the command result, at minimum:
- lead ID;
- target agent user ID;
- expected current assignee user ID (including explicit null);
- reason (required for reassignment; absent/null for initial assignment).

Normalization rules (case, whitespace, omitted versus null values) must be specified before implementation. Do not compare raw JSON serialization or property order. Do not store raw request bodies in the audit ledger. A request fingerprint or equivalent command receipt may be used, but its canonicalization, cryptographic construction, secret/key rotation and privacy properties require a separate implementation review.

### Retention and result replay

Retention remains OPEN. Do not silently expire a key and then allow it to execute again while a client or operator may still retry the original operation. Before implementation, specify:
- minimum retry/recovery horizon;
- whether command receipts are retained permanently or compacted after that horizon;
- which minimal result fields must remain available for replay;
- how backups/restores preserve uniqueness and replay behavior;
- how expired keys are rejected or safely namespaced to a new operation.

The existing `key_audit_events.request_id` is correlation metadata, not an idempotency store: it is plain text, defaults to an empty string, and has no uniqueness constraint. Do not rely on it alone to enforce this contract.

### Acceptance additions

- Same scope + same key + same normalized payload: one assignment, one history row, one audit row; retry returns original result.
- Same scope + same key + changed target, expected assignee, lead or reason: 409; no additional writes.
- Same request ID under another actor user ID or command type does not collide.
- Concurrent same-key/same-payload requests produce one logical command.
- Concurrent same-key/different-payload requests produce one committed command and a deterministic conflict for the other.
- A retry after later reassignment returns the original command result and does not revert the current assignee.
- Retention/restore behavior is tested against the approved policy.

**Status:** proposal only. Key scope, fingerprint design and retention require owner approval before runtime implementation.

## 11. Verified against the current Event Core candidate (2026-10-31)

This section records repository facts, not owner-approved policy changes. The inspected source is the Event Core candidate on the manager-read branch; it is not proof that Event Core has been selected as the canonical backend (D-01).

### Current lead and user schema

Verified in `server/sql/001_init.sql`, `003_crm_interactions_tasks.sql`, and `004_responsible_user_fk.sql`:

- `key_leads.responsible_id` is legacy `text NOT NULL DEFAULT ''`.
- `key_leads.responsible_user_id` is added as nullable `uuid`, with an FK to `key_users(id)` using `ON DELETE RESTRICT`.
- The migration backfills only resolvable UUID values; it does not establish a synchronization rule for future writes.
- `key_users.role` is constrained to `agent`, `manager`, `admin`, or `operations`; `active` is a separate boolean.
- There is no assignment-history table in the inspected migrations.

**Implementation consequence:** do not assume `responsible_id` can be set to SQL NULL. The legacy field is non-null text. Do not invent a mapping from `responsible_user_id` to `responsible_id`; document and test the compatibility invariant before implementing the assignment command. A first-assignment or reassignment command that updates only one field could leave inconsistent representations.

### Current audit schema

Verified in `server/sql/005_crm_audit_events.sql` and `006_audit_append_only.sql`:

- `key_audit_events` has `actor_id` (FK to `key_users`), `event_type`, `entity_type`, `entity_id`, `before_state`, `after_state`, `request_id`, and `occurred_at`.
- The append-only migration installs triggers rejecting UPDATE, DELETE, and TRUNCATE.
- The migration explicitly does not claim that production application-role grants are restricted; DB owners/superusers can still alter or disable triggers.
- The schema can represent a lead-assignment transition without storing contact details in the audit payload.

**Implementation consequence:** the assignment command must insert its audit row through the same transaction/client as the lead update and history insert. A separate connection or post-commit audit write would violate the required all-or-nothing contract. Trigger-level immutability is not a substitute for least-privilege DB grants.

### Required before runtime implementation

1. Decide whether Event Core is the canonical domain-write backend (D-01).
2. Define the legacy-field synchronization invariant for `responsible_id` and `responsible_user_id`; add tests for assign, reassign, and rollback.
3. Design the assignment-history relation and constraints, including FK/delete behavior and append-only enforcement.
4. Confirm application DB role privileges for audit/history inserts and denial of mutation.
5. Define request-idempotency uniqueness and retention; the existing audit `request_id` is currently plain text with a default empty string, not a uniqueness guarantee.
6. Keep command unavailable until trusted manager identity and explicit assignment capability are enforced.

No schema, migration, runtime, or permission behavior is changed by this verification note.


## 12. Owner-approved assignment rules (2026-10-31)

1. **Initial assignment:** reason is optional. The manager may assign an unassigned lead without entering an explanation.
2. **Reassignment:** reason is mandatory and must be non-empty after server-side normalization. Reject before any writes if absent or blank. Persist the reason in assignment history; audit payload should include only the approved reason field if the audit policy permits it, never contact PII or free-form client notes.
3. **Same-agent request:** when the target equals the current assignee and the expected-current-assignee check succeeds, the operation is a no-op. Return the current assignment; do not create assignment history or audit events. It must not be misclassified as a reassignment and does not require a reassignment reason.
4. **Open tasks:** on a true lead reassignment, the manager must choose the recipient of every open task individually. This is not a bulk "assign all to the new lead owner" rule. The contract in section 13 specifies one atomic handoff with the lead reassignment; no partial task transfer is allowed. Initial assignment and same-agent no-op do not trigger this reassignment handoff.
5. **Duplicate contact data:** phone/email collision behavior is warning plus manual review; no automatic merge. This belongs to contact identity/merge commands, not `assignLead`.

The command remains a design draft. Canonical backend, trusted identity/session source, exact task-handoff transaction, idempotency receipt/retention and audit DB privileges remain implementation gates.


## 13. Owner-approved task visibility and reassignment handoff

This section translates the owner's task decisions into a design contract. It does not authorize runtime wiring, schema migration or production use. D-01 is owner-decided (Event Core is the sole CRM backend/API/persistence owner); trusted identity/session runtime, complete D-05 permissions, recipient eligibility, migration and acceptance remain separate gates.

### 13.1 Visibility

- A task is visible to its executor and to the current responsible agent of its linked lead.
- If those are different agents, both may see the task record within the task field scope. This does not grant either agent unrestricted access to the linked lead or contact.
- The manager's lead reassignment workflow may show the open tasks linked to that lead and the minimum fields needed to select a recipient. It is not a grant of general manager task-list or task-detail access.
- A standalone task without a linked lead remains outside this contract; do not infer its ownership or visibility policy.

### 13.2 Command shape

For a reassignment, extend the lead command with a complete per-task recipient map:

`reassignLead({ leadId, targetAgentId, expectedCurrentAssigneeId, expectedLeadVersion, expectedOpenTaskIds, taskAssignments, requestId, reason })`

Where:
- `expectedLeadVersion` is the lead's monotonic `row_version` from the manager preview. It is a proposed concurrency token and does not exist in the current candidate schema until a separately reviewed migration is approved.
- `expectedOpenTaskIds` is the exact set of open task IDs shown to the manager for this decision.
- `taskAssignments` contains exactly one entry for every ID in `expectedOpenTaskIds`; each entry includes task ID, expected current executor, expected task `row_version`, and selected new executor. Do not use `updated_at` as the authoritative concurrency token: timestamp precision and writer coverage are insufficiently strong. Monotonic row-version enforcement remains a proposal, not an implemented schema.
- Selecting a task's current executor means "keep this task with its current executor"; the manager must still make an explicit choice for every open task.
- Eligible task recipient roles remain OPEN. Active agents only is a safe interim proposal, not an owner decision.
- Duplicate, missing, extra or foreign task IDs; inactive/ineligible recipients; or tasks no longer open cause the entire command to fail without writes.
- The UI must make each task and selected recipient unambiguous. It must not silently preselect the new lead owner for every task.

### 13.3 Atomic transaction and concurrency

A true reassignment and its task handoff are one logical business operation and must commit in one database transaction:

1. Begin the transaction; lock the actor's authoritative user row and revalidate active status, manager role and explicit reassignment capability. Keep the actor lock through commit. Actor identity comes only from the trusted server principal.
2. Acquire the idempotency receipt/lock for `(actor, command type, request key)`. If a completed receipt already exists, compare the complete normalized payload and return its stored result or a conflict only after current actor authorization has been revalidated. A revoked/deactivated actor must not retrieve a prior result through replay.
3. Lock the lead and verify `expectedCurrentAssigneeId` and `expectedLeadVersion`.
4. Read and lock the current open-task set for that lead in stable task-ID order.
5. Compare the locked set with `expectedOpenTaskIds`. If any task was added, removed, completed, cancelled or otherwise changed out of the open set since manager review, return a conflict and require a fresh review.
6. Validate that `taskAssignments` is a one-to-one, complete mapping of that exact set. Compare each task's current executor and `row_version` with submitted expected values; any stale value conflicts rather than overwrites. Lock distinct selected recipient user rows in stable user-ID order and verify active state and explicitly approved task-assignment capability.
7. Validate the mandatory non-blank reassignment reason before the first domain mutation.
8. Update the lead's current assignee and each open task's selected executor. Preserve closed/completed/cancelled task assignments and history. Update only `responsible_user_id`; preserve legacy `responsible_id` unchanged pending the external consumer inventory and reviewed retirement plan.
9. Append one lead-assignment history record, task-assignment history records only for actual executor changes, and corresponding allowlisted audit events, using the same transaction.
10. Complete the idempotency receipt with the terminal result and commit once. Any validation, task update, history insert, audit insert or receipt failure rolls back the lead and every task change.

The proposed lock order is actor user row -> idempotency receipt/key -> lead row -> task rows sorted by task UUID -> distinct recipient user rows sorted by user UUID. This order is safe only if actor and recipient role sets are disjoint. With manager recipients, two managers can each lock their own actor row and then wait for the other as a recipient (cross-selection deadlock). The active-agent-only option keeps manager actors and agent recipients disjoint but is not owner-approved. If recipient policy allows managers, redesign and test the user-row locking protocol before implementation.

A stale open-task set is a conflict, not permission to silently omit a task. A task whose selected recipient equals its current executor remains unchanged and creates no redundant task-history event.

### 13.4 Initial assignment and no-op behavior

- Initial assignment of an unassigned lead does not require the manager to redistribute existing open tasks; task visibility follows the executor/current-lead-owner rule above.
- A same-agent lead assignment remains a no-op. It does not trigger task selection, task updates, assignment history or audit writes.
- Closed/completed/cancelled tasks are never transferred by this command.

### 13.5 Acceptance tests

Add these cases to the existing lead-assignment acceptance suite:

21. Task executor can read their task; an unrelated agent cannot.
22. Current lead owner can read a linked task assigned to another agent.
23. When task executor and lead owner differ, both can read the task, but neither gains unrestricted linked lead/contact access from that fact alone.
24. Manager can inspect the minimal open-task handoff view only as part of authorized lead reassignment; no general manager task list/detail permission is implied.
25. Reassignment with two open tasks and two different selected recipients transfers each task to the exact selected recipient, not automatically to the new lead owner.
26. Reassignment where a task is explicitly kept with its existing executor leaves that task unchanged and creates no redundant task-history event.
27. Missing, duplicate, extra or foreign task IDs in the handoff map reject the entire command with no lead/task/history/audit writes.
28. A task that becomes completed/cancelled or otherwise leaves the open set after review causes a conflict; no partial reassignment occurs.
29. A newly opened task after review changes the open-task set and causes a conflict; manager must review and submit the complete set again.
30. Inactive/ineligible recipient for any one task rejects the entire command before mutation.
31. Failure while updating any task or inserting any task history/audit record rolls back the lead reassignment and all task changes.
32. Initial lead assignment does not force task redistribution; current lead owner gains the visibility specified in 13.1.
33. Same-agent no-op does not request a task map and writes no lead/task history or audit records.
34. Standalone tasks are not exposed or mutated by this lead-linked handoff command.
35. Replaying a previously successful request after actor deactivation or loss of manager/reassignment capability is denied before the stored receipt result is returned.

### 13.6 Open technical details

- The canonical task status enum and exact predicate for "open" must be read from the selected backend's schema; do not invent status labels or infer open status from due date.
- Eligible recipient roles for task delegation remain OPEN; active agents only is a safe interim proposal, not an owner decision.
- Task-assignment history table shape and audit event taxonomy must be confirmed against the canonical backend before migrations.
- The exact minimal task fields shown to the manager in the handoff view must be field-allowlisted.
- Request idempotency must fingerprint the complete normalized task map and lead assignment fields, including expected lead `row_version`, each task's expected executor/`row_version` and selected recipient. Reuse of the same key with a different recipient map or expected version must conflict without writes; current authorization must be revalidated before returning a stored replay result.
- Task status transition policy is tracked separately in Issue #47. The handoff command may only include the exact currently-open set; it must not reopen, cancel, complete or otherwise mutate task status. Ordinary status mutation remains blocked until the transition graph and D-05 permissions are approved.
- This contract does not settle standalone task policy, task creation permissions, or general manager task visibility.



## 13.7 Verified implementation status in the preserved Event Core candidate (2026-10-31)

The earlier gap list in this section has been superseded by merged PR #35. The current source and PostgreSQL acceptance were re-inspected on 2026-10-31.

### Implemented and verified in the candidate

- `server/src/task-scope-repository.mjs` uses the same parenthesized predicate for list and detail reads: task executor OR current responsible agent of the linked lead.
- Both paths require an inner join to the linked lead. A standalone task (`lead_id IS NULL`) is therefore excluded even when the requesting agent is its executor.
- Read visibility is separate from mutation permission. Task status mutation remains assignee-only under an explicitly supplied policy; lead-owner read access does not grant write access.
- Unit tests assert the OR predicate for list/detail and the separation between read visibility and status mutation.
- PostgreSQL acceptance `assertContactScope()` creates one shared contact with two leads assigned to agents A and B. It verifies each agent can read the shared contact through their own lead, while neither can read the other's lead.
- The same acceptance creates a task assigned to agent A under a lead owned by agent B. It verifies A (executor) and B (current lead owner) can read it, an unrelated agent cannot, and task visibility does not grant linked lead/contact access.
- PostgreSQL acceptance also verifies that a standalone task remains excluded from both detail and list reads.

### Still not implemented / not approved

1. The manager's minimal open-task handoff view and atomic per-task reassignment command are not implemented.
2. Lead-assignment and task-assignment history relations are not implemented.
3. Eligible task reassignment recipient roles remain OPEN. Active agents only is a safe proposal, not an owner decision.
4. CRM HTTP routes remain unmounted. Trusted production session lifecycle, CSRF/Origin protection, complete permission boundary and D-01 canonical backend decision remain gates.
5. The candidate acceptance uses disposable PostgreSQL and synthetic records. It is not production deployment or production security certification.

**Status correction:** task read visibility and shared-contact two-agent/two-lead isolation are implemented in the candidate and were covered by merged PR #35. Do not describe these specific read-scope rules as outstanding. Do not infer that lead assignment, task handoff, manager task access, or production route wiring is implemented.


## Current-main implementation reconciliation — 2026-12-24

The historical “not implemented / not approved” bullets above describe the 2026-10-31 draft baseline and must not be read as the current implementation state. Current main includes migration 017 in active manifest 001–025, assignment version/history/command-receipt tables, `lead-assignment-repository.mjs` composed in `first-slice-crm-runtime.mjs`, and the CRM HTTP assignment route plus Local Admin BFF allowlist. The command writes `responsible_user_id`, assignment history, command receipt and audit; it does not write the legacy `responsible_id` field or a workflow outbox event. This source wiring does not prove runtime, PostgreSQL, browser or production security acceptance. External compatibility of legacy `responsible_id` remains OPEN under Issue #45; preserve it unchanged. Task-recipient eligibility and manager per-task handoff policy must be taken from current Release Control/decision records, not inferred from this draft. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.