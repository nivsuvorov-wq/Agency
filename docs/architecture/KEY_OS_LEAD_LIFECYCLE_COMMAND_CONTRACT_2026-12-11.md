# KEY OS — Lead Lifecycle Command Contract v0.1

> **HISTORICAL DRAFT — SUPERSEDED (2026-12-26).** This 2026-12-11 proposal was based on an earlier branch and contains unapproved transition edges/reason rules. Do not use it as the current business contract or implementation instruction. The later owner-approved lifecycle semantics are recorded in [Lead Lifecycle Contract Draft, 2026-12-13](KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md); the subsequent owner approval and candidate implementation/acceptance evidence are recorded in G407 in the [Release Control History Archive](../releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_2026-12-26.md). Refresh the live Release Control and PR state before implementation. This file is retained because historical audit/baseline documents link to it; it is provenance, not an active spec.


**Date:** 2026-12-11  
**Status:** implementation contract draft / static source grounded  
**Target:** one own agency; Event Core is the only CRM write owner  
**Branch:** `feature/key-os-phase2-won-milestone-ui`

## 1. Why this contract exists

The active Event Core exposes lead creation with an initial `status`, lead reads, lead detail updates and assignment. The inspected active HTTP handler and Local Admin workspace do not expose a dedicated lead status transition command. `lead-details-command-repository.mjs` explicitly limits updates to descriptive fields and increments `assignment_version`; it does not accept status.

This contract defines a narrow domain command. It does not introduce generic CRUD, a workflow engine, a second history table or a second lead aggregate.

## 2. Existing facts and constraints

- Existing lead status values accepted by manual creation: `new`, `in_progress`, `qualified`, `closed`.
- Lead query/listing already filters by `key_leads.status`.
- `qualification_status` is a separate existing field. Do not silently merge it with lifecycle status.
- `lead-details-command-repository.mjs` and `lead-assignment-repository.mjs` both read/increment `key_leads.assignment_version`; however, the canonical Event Core migration chain does **not** add that column. The only inspected DDL adding it is `spikes/lead-assignment/sql/001_lead_assignment.sql`, explicitly marked non-production and outside the canonical source archive. Migration `010_task_assignment_version.sql` adds the version to `key_tasks`, not `key_leads`. Therefore lead versioning is not schema-complete in the canonical chain. Do not treat the lead version as an existing deployable schema contract.
- Existing manager/agent visibility and record scope remain in the lead repository. Client-side filtering is never authorization.
- Existing audit events and workflow trigger outbox are canonical. New status changes must write both in the same PostgreSQL transaction.
- Deal lifecycle is separate: signed contract is the commercial `won` milestone; lead `closed` must not be used as a substitute for deal win/registration.

## 3. Proposed lifecycle semantics

### 3.1 Status meanings

| Status | Meaning | Operational expectation |
|---|---|---|
| `new` | Lead received/created; meaningful contact work has not started | Eligible for assignment and first contact |
| `in_progress` | Agent is actively processing the lead | Calls, messages, qualification, meetings and follow-up |
| `qualified` | Need and purchase intent have been confirmed sufficiently to work toward a property/deal | Buyer matching, showings, negotiation and booking |
| `closed` | Lead is no longer in the active sales queue | Terminal for normal agent operations; closure reason required |

The status `qualified` does not mean a deal is won. Deal booking and contract milestones remain in the deal aggregate.

### 3.2 Allowed transitions

Proposed graph:

- `new → in_progress`
- `in_progress → qualified`
- `in_progress → closed`
- `qualified → in_progress` (qualification was premature or the lead needs renewed discovery)
- `qualified → closed`
- `closed → in_progress` only through a manager reopen command with a reason.

No direct `new → qualified`, `new → closed`, or agent-driven `closed → *` transition. Same-status requests are rejected as `no_op` or returned as a read-only no-op only if the API contract explicitly chooses that behaviour; they must not emit audit/outbox events.

**Closure reason:** require a bounded enumerated reason (e.g. `not_interested`, `no_response`, `duplicate`, `invalid_contact`, `out_of_scope`, `other`) when entering `closed`; require a short reason note only for `other`. Do not store sensitive personal details in the reason note. Persist structured closure metadata, not free-form narrative.

**Important approval boundary:** these meanings and the transition graph are a proposed operating policy, not facts already encoded in current schema. Before implementing, confirm whether `closed` means only lost/disqualified, whether `qualified → in_progress` is needed, and whether manager-only reopen is desired. Do not deploy the proposed graph merely because it is written here.

## 4. Command contract

Suggested endpoint:

`POST /api/crm/leads/:leadId/status-transitions`

Strict body:
- `toStatus` — required enum;
- `expectedVersion` — required positive integer, sourced from current `assignment_version`;
- `idempotencyKey` — required bounded opaque string;
- `closureReason` — required only for `toStatus='closed'`;
- `closureNote` — optional, only valid with `closureReason='other'`;
- `reason` — required bounded non-sensitive reason for manager reopen; omit for ordinary transitions unless product decides all transitions require reason.

Never accept actor ID, current status, contact ID, assignee ID or audit metadata from the client.

Success response returns lead ID, previous/new status, new assignment version, audit event ID and duplicate flag. New command: 200 or 201 consistently chosen by API convention; replay: 200 with the original result. Payload mismatch on the same actor/idempotency key returns 409.

## 5. Authorization and scope

- **Agent:** may transition only a lead currently assigned to that agent; assignment must be rechecked from DB under row lock. Agent may not reopen a closed lead.
- **Manager:** may transition any agency lead, subject to the named action policy; may reopen closed leads with mandatory reason.
- Require named actions, e.g. `lead.status.transition` for normal transition and `lead.status.reopen` for reopening. Add them to the action policy only after the owner-approved matrix is recorded.
- Repository independently reloads the active actor from `key_users` and verifies role. The HTTP handler's named action check does not replace row-level scope.
- Unknown roles fail closed. No client-supplied actor or role is trusted.

## 6. Transaction and consistency contract

One command transaction:

1. Validate trusted principal, route UUID, strict body, transition graph, reason shape and expected version.
2. Begin transaction; acquire actor + idempotency-key advisory lock.
3. Reload active actor under `FOR SHARE`.
4. Read prior idempotency record/result. On replay, compare canonical payload hash and recheck current actor authorization/scope before returning.
5. Lock lead `FOR UPDATE`; verify active lead, current assignment scope, current status, expected `assignment_version`.
6. Validate transition against current DB status and role.
7. Update status, closure metadata and `assignment_version = assignment_version + 1` with expected-version predicate.
8. Insert immutable `key_audit_events` row with before/after status, version, reason code and request ID. Avoid contact PII.
9. Append workflow outbox occurrence from the persisted audit row using the same transaction client.
10. Persist idempotency result if a dedicated command ledger is selected; otherwise use a unique audit request key with careful event-type scoping. Do not reuse the lead-details idempotency namespace.
11. Commit.

Any failure in status update, audit, outbox or idempotency persistence rolls back the entire command.

### Version semantics

**Blocked pending schema reconciliation.** The active assignment and lead-details repositories assume `key_leads.assignment_version`, but the canonical migration chain does not create it. The isolated lead-assignment spike migration adds it together with lead/task assignment history and idempotency tables, but that file is explicitly not a production migration. Before implementing lifecycle status, create a reviewed canonical migration plan for the required lead version column and reconcile the assignment spike's schema dependencies. Then verify all lead writers increment the same version. Do not silently add a second `lead_version` or assume the spike SQL is deployable.

## 7. Event contract

Proposed audit event:
- entity: `lead`
- event type: `lead.status_changed`
- before: `status`, `assignmentVersion`
- after: `status`, `assignmentVersion`, `closureReason` (when applicable), `reasonCode` (reopen only)
- request ID / actor from trusted session

Outbox event derives only from the canonical audit row. No second manually constructed event payload.

Potential workflow triggers:
- `lead.status_changed` may trigger manager/agent notifications and automation only after the existing workflow dispatch path is accepted. Current outbox persistence alone does not prove general workflow execution is operational.

## 8. Local Admin contract

- Show current status and permitted next actions based on metadata for UX only.
- UI sends expected version and fresh idempotency key; disables submit while request is pending.
- On 409 stale version, reload lead and ask the user to retry against current state; never silently overwrite.
- Agent cannot see reopen action. Manager sees reopen only for closed leads and must provide reason.
- Entering closed requires closure reason. No status change is inferred from creating an interaction, completing a task, recording attendance or signing a deal.
- UI must not optimistically persist status before server confirmation.

## 9. Required tests before acceptance

### Repository tests
- each allowed transition;
- each forbidden transition;
- agent assigned vs unrelated agent;
- manager-wide scope;
- inactive actor / role change;
- expected-version conflict after assignment/details update;
- same idempotency key + same payload replay;
- same key + changed status/reason conflict;
- duplicate requests in parallel;
- closure reason required and enum validation;
- reopen requires manager + reason;
- audit and outbox written exactly once;
- audit/outbox failure rolls back status/version;
- no-op does not create audit/outbox;
- no PII leaks into audit payload.

### Event Core HTTP tests
- route and method;
- CSRF/mutation verification;
- named action denied before repository call;
- strict unknown-field/query rejection;
- actor spoofing rejected;
- agent/manager policy and repository scope;
- 409 stale version and idempotency conflict;
- replay returns stable result.

### PostgreSQL acceptance
- migrations applied in canonical order in isolated schema;
- status transition, audit and outbox atomicity;
- concurrent conflicting transitions: exactly one succeeds;
- concurrent same idempotency request: one mutation, stable replay;
- rollback after injected audit/outbox failure;
- assignment/details write racing with status transition.

No test is considered passed until executed against the exact commit and schema.

## 10. Implementation sequence

1. Owner confirms status meanings, transition graph and closure reasons.
2. Reconcile the missing canonical lead-version/assignment schema: compare active assignment repository requirements with the isolated spike DDL and canonical migration chain; design a canonical migration only after reviewing legacy data and migration ordering.
3. Verify all existing lead writers and version increments against the resulting schema.
4. Add repository command and tests.
5. Wire action policy, HTTP route and composed runtime.
6. Add BFF allowlist and HTTP proxy tests.
7. Add Local Admin status controls with version conflict handling.
8. Add any additional migration only if closure metadata / idempotency ledger truly requires it; no speculative migration.
9. Add PostgreSQL acceptance to canonical harness.
10. Execute tests and acceptance only after the standing January 2027 CI/PostgreSQL authorization gate is lifted.

## 11. Execution boundary

This document is a proposal based on source inspection. No application source, SQL, migration, test or workflow file was changed. No tests, PostgreSQL, browser, worker, scheduler or GitHub Actions were run. The standing prohibition on GitHub Actions and PR creation before January 2027 remains active.


## 12. Additional source audit — lead version schema mismatch

A follow-up inspection of the canonical Event Core source and SQL chain found a blocking mismatch:

- `lead-details-command-repository.mjs` selects `key_leads.assignment_version`, checks it against `expectedVersion`, and increments it on update.
- `lead-assignment-repository.mjs` reads and compare-and-increments `key_leads.assignment_version`; `first-slice-crm-runtime.mjs` composes this assignment runtime and injects it into the active CRM HTTP handler.
- The canonical migration chain documented by Event Core README ends with migration 012 and contains no migration adding `key_leads.assignment_version`.
- Canonical migration `010_task_assignment_version.sql` adds `assignment_version` to `key_tasks`, not `key_leads`.
- The only located DDL adding `key_leads.assignment_version` is `spikes/lead-assignment/sql/001_lead_assignment.sql`. Its header explicitly says it is an isolated proof, not a production migration and not part of the canonical source archive. It also creates assignment-history and command-receipt tables.

**Impact:** lead details update and assignment command rely on a lead-version column absent from the canonical migration chain as documented. This is a schema/code acceptance blocker and likely runtime SQL failure on a database built strictly from canonical migrations. No live database was contacted, so actual deployment state is unknown.

**Required order:** reconcile the assignment spike's DDL with canonical schema and current data; design a reviewed canonical migration for lead version and any required assignment-history/command receipt tables; repair canonical PostgreSQL acceptance coverage; only then implement lead status transitions on that shared version contract. Do not copy the spike migration wholesale without review.


## 13. Canonical assignment reconciliation — expanded audit

A deeper follow-up shows the assignment repository is already present in canonical Event Core source and composed into `first-slice-crm-runtime.mjs`; the previous section's wording should not be read as saying the repository itself is still spike-only. What remains spike-only is the DDL for its required lead version, assignment history, task assignment history and idempotency receipt tables.

The canonical migration chain through 061 does not create `key_leads.assignment_version` or the three assignment tables. Migration 010 creates the task version only. The isolated spike SQL adds the missing structures but is explicitly not production DDL. The active lead-details repository also relies on the missing lead version.

The canonical runtime currently injects an active-agent-only task recipient callback. Issue #48 contains an owner-decision comment accepting active agents only, but the issue remains open and later comments explicitly call out the decision-record conflict. Therefore runtime behavior exists, but the policy gate's canonical status is inconsistent and must be reconciled before route exposure.

The new reconciliation audit documents all source writers, schema gaps, lock order, issue gates and the safe migration sequence:
`KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md`.

**No migration was authored or applied.** The assignment repository is not exposed through a dedicated HTTP route. D-03/D-04/D-05, Issue #45 legacy-consumer compatibility, Issue #47 task lifecycle and broader Issue #34 gates remain relevant. Lead Lifecycle remains blocked until canonical lead version schema and acceptance are repaired.


## 14. Correction — shared lead version schema already exists

The earlier sections describing the canonical lead-version migration as missing are superseded. Canonical migration `017_lead_assignment.sql` adds `key_leads.assignment_version`, creates the assignment history/idempotency structures, and is applied twice by the PostgreSQL acceptance harness. The harness also invokes `assertLeadAssignmentAtomicity()`.

Therefore Lead Lifecycle does not need a new lead-version migration. It must use the existing shared `key_leads.assignment_version`, which is already incremented by lead-details and assignment commands. Remaining implementation blockers are the unresolved product transition policy, action/HTTP/BFF/UI wiring, and unexecuted PostgreSQL acceptance under the January gate.

See `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`. This correction supersedes Sections 12–13 where they imply the version column is absent from canonical SQL.

## Current-main assignment and lead-status boundary — 2026-12-24 (G157)

Sections 12–13 contain historical schema/route statements that are superseded by later mainline evidence. Migration 017_lead_assignment.sql is active in manifest 001–025 and creates key_leads.assignment_version, assignment history and idempotency receipts; it is not spike-only. Current first-slice runtime composes createLeadAssignmentRuntime, Event Core mounts manager GET/POST /api/crm/leads/:id/assignment, and Local Admin BFF allowlists the assignment preview/command. Therefore the statement in §13 that assignment is not exposed through a dedicated HTTP route is no longer current-main truth.

This does not mean lead lifecycle status transitions are implemented. Current crm-http has no POST /api/crm/leads/:id/status-transitions route; lead-details command updates descriptive fields only; manual lead creation still accepts its initial legacy status allowlist. No status-transition command, named action, BFF route or UI control is mounted. The owner-approved four-dimension lifecycle model remains a business contract; exact transition graph, lost reason/evidence, reopen/correction policy and acceptance remain gated. Migration 017 resolves the shared version schema prerequisite, not the product lifecycle policy. No source, schema, route, permission or business behavior changed.



## Current candidate-branch status-transition correction — 2026-12-26 (G406)

- The current manual lead writer creates every new lead with operational `status='new'`; earlier statements that the writer accepts caller-selected initial statuses are stale for the current candidate branch.
- The owner-approved qualification command D-LC-01 is implemented separately and does not change operational status.
- There is still no operational lead-status transition command, named action, HTTP route, BFF allowlist entry or UI control.
- The candidate transition graph in the lifecycle draft remains DESIGN ONLY. The meaning of `closed` is approved; the legal transition edges, close reason, reopen permission and open-task disposition are not.
- No status mutation should be implemented until the owner approves those remaining rules. Do not conflate `closed` with `disqualified`, `lost`, `won` or archived.

Detailed source evidence and the skill/donor comparison are in `docs/development/KEY_OS_LEAD_STATUS_TRANSITION_SKILLS_DONOR_RESEARCH_2026-12-26.md`. This is a documentation reconciliation only; no source or behavior changed.
