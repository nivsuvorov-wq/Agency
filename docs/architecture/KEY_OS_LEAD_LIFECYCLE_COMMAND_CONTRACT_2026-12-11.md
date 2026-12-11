# KEY OS — Lead Lifecycle Command Contract v0.1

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
- Lead assignment uses `assignment_version` as its concurrency version. Details update also increments this field. A lifecycle command must therefore share this version domain and cannot introduce an unrelated version counter without a migration/design reason.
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

Use existing `assignment_version` as the aggregate concurrency version because assignment and detail updates already increment it. Verify every existing lead writer increments it before implementation. If any writer mutates the lead without incrementing it, repair that writer or introduce a properly named `lead_version` consistently; do not allow partial version discipline.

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
2. Verify all existing lead writers and version increments.
3. Add repository command and tests.
4. Wire action policy, HTTP route and composed runtime.
5. Add BFF allowlist and HTTP proxy tests.
6. Add Local Admin status controls with version conflict handling.
7. Add migration only if closure metadata / idempotency ledger truly requires it; no speculative migration.
8. Add PostgreSQL acceptance to canonical harness.
9. Execute tests and acceptance only after the standing January 2027 CI/PostgreSQL authorization gate is lifted.

## 11. Execution boundary

This document is a proposal based on source inspection. No application source, SQL, migration, test or workflow file was changed. No tests, PostgreSQL, browser, worker, scheduler or GitHub Actions were run. The standing prohibition on GitHub Actions and PR creation before January 2027 remains active.
