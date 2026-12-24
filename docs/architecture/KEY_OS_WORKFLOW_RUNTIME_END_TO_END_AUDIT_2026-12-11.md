# KEY OS — Workflow runtime end-to-end audit
**Audit date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static source inspection of Event Core CRM, workflow, outbox, background queue, worker and scheduler. No tests or runtime processes were executed.

## 1. Executive conclusion

KEY OS contains a substantial workflow design and persistence foundation: graph validation/compilation, definitions, immutable versions, activation, trigger contracts, transactional outbox persistence, queue persistence, execution state, step fencing, durable action-effect records, provider registry contracts and reconciliation evidence.

However, the inspected runtime composition does **not** connect those pieces into a running general workflow processor.

The principal gap is not a missing graph feature. It is missing orchestration/wiring between:
1. outbox pending rows and queue jobs;
2. queue job type `crm.workflow.execute.v1` and a registered worker handler;
3. execution/step state and action-effect dispatch;
4. provider adapter invocation and durable result/reconciliation;
5. wake receipts and actual successor job scheduling.

Therefore current classification:
- Workflow definition/editor/API foundations: **SOURCE_PRESENT / PARTIAL**.
- Trigger occurrence write path: **PARTIAL**.
- Outbox-to-queue dispatch runtime: **CONTRACT_AND_REPOSITORY_PRESENT / NOT_WIRED**.
- Versioned execution persistence: **SOURCE_PRESENT / POSTGRES_ACCEPTANCE_ASSERTIONS_PRESENT**.
- Workflow execution worker: **MISSING_FROM_INSPECTED_WORKER_RUNTIME**.
- External action execution: **CONTRACT_AND_EFFECT_LEDGER_PRESENT / NO_RUNTIME_ADAPTER_DISPATCH_FOUND**.
- Full end-to-end workflow automation: **NOT_OPERATIONAL_AS_A_GENERAL_RUNTIME / NOT_ACCEPTED**.

## 2. Component-by-component trace

| Stage | Source evidence | Current status | Remaining gap |
|---|---|---|---|
| Workflow definition and legacy automation | `crm-workflow-automation-repository.mjs`, `crm-workflow-engine-repository.mjs`; wired in `first-slice-crm-runtime.mjs` and `crm-http.mjs` | SOURCE_PRESENT | Legacy definition persistence and versioned execution are separate tracks; runtime parity not assumed |
| Graph validation/normalization/compiler | `crm-workflow-graph-validator.mjs`, `graph-normalizer.mjs`, `graph-compiler.mjs` | SOURCE_PRESENT | Compiler/contracts tested; live execution still not wired |
| Immutable versions and activation | `crm-workflow-version-repository.mjs`, `crm-workflow-activation-repository.mjs` | SOURCE_PRESENT | Repositories and activation APIs exist; no worker runtime composition |
| Audit-to-outbox producer | `crm-repository.mjs` and `lead-assignment-repository.mjs` instantiate `createWorkflowTriggerOutboxRepository` | PARTIAL | Confirmed call sites include interaction/task and no-show recontact audit events, plus lead assignment/reassignment; this is not evidence that every relevant domain event is emitted |
| Outbox persistence | `crm-workflow-trigger-outbox-repository.mjs::appendFromAuditEvent/appendAuditOccurrence` | SOURCE_PRESENT | Same transaction client required; re-reads canonical immutable audit row; fingerprint/idempotency checks |
| Outbox-to-queue handoff | `enqueuePending` selects pending rows with `FOR UPDATE SKIP LOCKED`, validates fingerprint, enqueues `crm.workflow.trigger.dispatch.v1` via queue repository, marks outbox enqueued in same transaction | SOURCE_PRESENT / NOT_WIRED | No periodic/runtime caller of `enqueuePending` found in inspected runtime entry points; no dispatcher process shown |
| Background queue | `background-job-repository.mjs` | SOURCE_PRESENT | Claim, lease, heartbeat, complete, retry/dead-letter and expired-lease recovery are implemented |
| Worker handler registry | `background-worker.mjs` | SOURCE_PRESENT BUT NARROW | Registered job handlers are only `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment scan recovery is a separate periodic routine |
| Workflow execution repository | `crm-workflow-execution-repository.mjs` | SOURCE_PRESENT | Implements initial execution enqueue/claim, immutable plan/provider snapshot, step claim/reclaim, wake-receipt validation and state/audit transitions |
| Workflow execution job consumer | Worker registry | MISSING | Neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered in the inspected worker |
| Action-effect persistence | `crm-workflow-action-effect-repository.mjs` | SOURCE_PRESENT | Durable effect intent/status/fingerprint/idempotency and lease checks |
| Provider dispatch command | `crm-workflow-action-executor-contract.mjs` | CONTRACT_ONLY | Builds an authorized dispatch command; explicitly performs no I/O and expects a separately deployed adapter |
| Provider adapters and invocation | Provider registry / adapter pins | NOT_WIRED_IN_WORKER | No actual adapter invocation pipeline found in the inspected worker/runtime composition |
| Reconciliation evidence | Provider reconciliation contracts/verifier and evidence receipt persistence | SOURCE_PRESENT / PARTIAL | Contracts and DB assertions exist; no general operational dispatch/reconciliation loop composed |
| Wake receipts | `crm-workflow-wake-receipt-contract.mjs`, migration 052, execution repository checks | SOURCE_PRESENT / PARTIAL | Receipt identity and validation exist; no runtime path found that schedules successor jobs from a waiting execution |
| Scheduler | `job-scheduler.mjs` + `job-scheduler-repository.mjs` | SOURCE_PRESENT | Materializes configured recurring schedules into queue jobs; it is not an outbox dispatcher or workflow step runner |

## 3. Important implementation details

### 3.1 Transactional event production is real but selective

The outbox repository requires the same PostgreSQL transaction client used by the domain command and audit write. It re-reads the canonical audit row and derives the trigger event from persisted data, avoiding caller-supplied event payload authority.

Confirmed producer integrations in reviewed modules:
- `crm-repository.mjs`: interaction and next-task audit occurrences; buyer-no-show recontact task audit occurrence.
- `lead-assignment-repository.mjs`: lead assigned/reassigned audit occurrence.

This proves some important events enter the outbox transactionally. It does not prove lead creation, deal lifecycle, booking, task status, catalogue or every other desired event has trigger coverage. Each trigger type must be explicitly mapped to an actual producer and business need.

### 3.2 The outbox dispatcher is a repository method, not a running service

`enqueuePending` is implemented with:
- bounded batch size;
- `FOR UPDATE SKIP LOCKED`;
- canonical event reconstruction and fingerprint validation;
- deterministic queue idempotency key;
- queue insertion using the same transaction client;
- outbox delivery-state update in the same transaction.

Unit and PostgreSQL assertion source cover this method. However, the inspected Event Core runtime composition does not instantiate a dispatcher loop or schedule this method. A correct repository method alone does not move pending outbox rows to the queue.

### 3.3 Worker cannot consume workflow execution jobs today

The inspected `background-worker.mjs` handler map contains:
- `system.noop.v1`;
- `calendar.meeting_reminder.v1`.

Unknown job types are marked as permanent `unknown_job_handler` failures. The worker does not register `crm.workflow.execute.v1`. Thus an outbox row enqueued as `crm.workflow.trigger.dispatch.v1` would be failed as unknown_job_handler. The later `crm.workflow.execute.v1` job type created by the execution repository would also be failed as unknown_job_handler.

The worker does implement bounded concurrency, leases/heartbeats, exponential retry with jitter, dead-letter behaviour, expired-lease recovery and graceful shutdown. These are queue runtime capabilities, not proof of workflow execution.

### 3.4 Execution and effect repositories are not the same as an executor

`crm-workflow-execution-repository.mjs` is substantial: it validates a live queue lease, pins immutable workflow and provider registry snapshots, persists execution and steps, fences claims, validates wake receipt bindings and records audit transitions.

`crm-workflow-action-effect-repository.mjs` persists durable effect intent and outcomes under execution/step/lease checks.

But `crm-workflow-action-executor-contract.mjs` explicitly builds a dispatch command without I/O. It requires a separately deployed adapter. The inspected `first-slice-crm-runtime.mjs` composes workflow automation and definition repositories, but does not compose execution repository, effect repository, provider adapter runtime or an outbox dispatcher. The background worker does not import these modules.

## 4. Test evidence — source presence, not execution

- `crm-workflow-trigger-outbox-repository.test.mjs` covers same-transaction requirement, canonical audit re-read, idempotency/fingerprint conflicts, queue handoff and rollback on queue failure.
- `workflow-trigger-outbox-postgres-assertions.mjs` applies migration 040 twice in a test scenario and checks append/enqueue behaviour.
- `workflow-version-postgres-assertions.mjs`, `workflow-activation-postgres-assertions.mjs`, `workflow-execution-postgres-assertions.mjs` exercise version/activation/execution/effect persistence contracts. The execution PG assertion imports execution repository, effect repository, provider registry and queue repository directly.
- Unit/contract tests cover graph validation/compiler, activation/version contracts, dispatch planning, lease fencing, action-effect state and provider reconciliation semantics.

These tests validate many repository and contract components. They do **not** prove the production worker starts, the outbox dispatcher is scheduled, `crm.workflow.execute.v1` is consumed, or an external provider adapter is invoked end-to-end. No test was run during this audit.

## 5. Required implementation sequence — do not skip layers

1. **Event coverage matrix:** enumerate each desired business trigger, source audit event, entity type, privacy-safe snapshot, producer transaction and explicit opt-in/activation semantics.
2. **Outbox dispatcher runtime:** create one bounded supervised dispatcher loop (or integrate into an already supervised process) that calls `enqueuePending`; define polling, lease/lock, metrics, shutdown and failure recovery. Do not overload the generic scheduler without clear ownership.
3. **Workflow worker handler:** register `crm.workflow.execute.v1`; validate payload version and immutable occurrence; claim execution/step using current queue lease/fencing.
4. **Internal action first:** implement only an agency-owned safe action such as internal notification/task creation, with idempotent effect ledger and no external side effect until proven.
5. **External providers later:** add explicit provider adapter(s), secret handling, timeout semantics, native idempotency or reconciliation, and manual review for unknown outcomes.
6. **Wake/resume loop:** persist wake receipt and atomically enqueue successor job; verify generation, plan fingerprint, queue payload and execution binding.
7. **End-to-end acceptance:** PostgreSQL tests for outbox → queue → worker → execution → step → effect → outcome; crash/retry/lease reclaim/duplicate event/provider timeout scenarios; then supervised runtime/browser acceptance.

## 6. Product boundary

Do not build a generic automation marketplace or a large library of speculative actions. For one own agency, begin with a small set of demonstrably useful internal automations (e.g. first-response reminder, overdue follow-up task, manager notification) only after the runtime chain is complete and tested. Keep legal-document review and developer legal operations outside KEY OS; workflow can track commercial handoff/status, not replace developer legal systems.

## 7. Current status and constraints

- This document is a static source audit, not a runtime acceptance report.
- No tests, PostgreSQL, browser, worker, scheduler or server were run.
- Do not use GitHub Actions until the user's stated January 2027 quota restoration window and explicit permission.
- Do not open a PR or edit lockfiles/migrations as part of this audit.


## 8. Trigger registry ↔ producer coverage cross-check

A follow-up trace compared the enabled `WORKFLOW_TRIGGER_REGISTRY` in `crm-workflow-definition-contract.mjs` with actual audit/outbox producer call sites.

| Enabled trigger | Entity | Producer source | Outbox call in same transaction | Result |
|---|---|---|---|---|
| `lead.created.manual` | lead | `manual-lead-repository.mjs` | Yes, after canonical audit insert | COVERED |
| `lead.assigned` | lead | `lead-assignment-repository.mjs` | Yes, after canonical audit insert | COVERED |
| `lead.reassigned` | lead | `lead-assignment-repository.mjs` | Yes, after canonical audit insert | COVERED |
| `interaction.recorded` | interaction | `crm-repository.mjs` | Yes, after canonical audit insert | COVERED |
| `task.created` | task | `crm-repository.mjs` interaction+next-task command and buyer-no-show recontact task | Yes, after canonical audit insert | COVERED |

**Important correction:** earlier source pass had missed `manual-lead-repository.mjs`; the current enabled trigger registry is in fact covered by explicit producer call sites. This does not mean every business event is a workflow trigger: lead detail edits, booking/property status, deal lifecycle, calendar changes, catalogue, buyer matching, marketing spend, KPI and generic task status events have audit writes but are not in the current trigger registry. They should not be added automatically; add only after a concrete agency automation requirement and privacy-safe event contract are approved.

## 9. Two distinct queue job types — corrected

The outbox and execution layers use **two different job types**:
- `crm.workflow.trigger.dispatch.v1`: emitted by `crm-workflow-trigger-outbox-contract.mjs` and enqueued by outbox `enqueuePending`. A trigger-dispatch handler must validate the occurrence, resolve the active immutable workflow version and invoke the execution repository.
- `crm.workflow.execute.v1`: emitted by `crm-workflow-execution-repository.mjs` after a workflow occurrence is dispatchable. An execution handler must claim the execution/step, process conditions and actions, and persist effects/wake state.

The current worker registers neither type. These are separate missing runtime layers, not one handler omission.


## 10. Current-main runtime reconciliation — 2026-12-24

The preceding source audit is consistent with the current-main worker and repository source re-read. This section makes the present wiring boundary explicit; source presence is not runtime acceptance.

- Current `background-worker.mjs` registers only `system.noop.v1` and `calendar.meeting_reminder.v1`. It also periodically calls `createAttachmentScanRecovery()` to return stale attachment scan claims to retryable quarantine. It does not register either `crm.workflow.trigger.dispatch.v1` or `crm.workflow.execute.v1`.
- The worker's generic queue retry, lease heartbeat, expired-lease recovery and graceful shutdown do not execute workflow steps. Unknown job types are permanent `unknown_job_handler` failures.
- `crm-workflow-trigger-outbox-repository.mjs` exposes caller-transaction-owned `enqueuePending()`, but no active Event Core runtime caller/dispatcher loop was found. The job scheduler is a separate process and calls `materializeDue()`; it is not the workflow outbox dispatcher.
- Workflow execution, wake-receipt, step-claim and effect repositories remain source-level foundations. Workflow migrations remain under `sql/deferred/pr151/`; the active manifest remains 001–025. No workflow migration is active or applied by this reconciliation.
- Event Core package metadata exposes the API `start` command, but no worker or scheduler start script. Their source entrypoints therefore require a separately defined/supervised process contract before operational use.
- No worker, scheduler, queue, database, migration, test, Actions, browser, provider, KMS or deployment was executed. Do not register a success-shaped placeholder handler or infer that the presence of queue infrastructure means workflow automation is available.

**Disposition:** KEEP the workflow audit and integration design as implementation gates. Generic workflow automation remains NOT_OPERATIONAL / NOT_ACCEPTED; no user-facing automation feature or release claim is authorized.


## Current-main notification producer and inbox boundary — 2026-12-24

The worker handler inventory must be distinguished from an operational notification pipeline:

- The worker registers `calendar.meeting_reminder.v1`; its handler reads `key_calendar_events` / `key_calendar_event_attendees` and inserts `key_calendar_reminder_notifications`. Those tables are deferred under calendar migrations 035/036, not active in manifest 001–025.
- `crm-calendar-event-repository.mjs` contains reminder enqueue logic, but the calendar repository is not composed by `first-slice-crm-runtime.mjs` and current `crm-http.mjs` has no calendar route.
- `crm-notification-repository.mjs` is not composed; current CRM HTTP and Local Admin BFF/server/app have no notification route or inbox UI. Its query dependencies include deferred calendar/workflow tables and `key_notification_receipts`, which is not defined in active migrations 001–025.
- The handler writes an in-app notification record only. No email/push/provider adapter, notification delivery attempt, user-visible inbox or external delivery acceptance is established.
- Consequently, registered handler source is not proof of a functioning reminder or notification workflow. No worker/scheduler process, database, test or browser was run.

## Current-main producer and recipient reconciliation — 2026-12-24 (G125)

This addendum supersedes the earlier §8/producer-coverage statements that described the five registered audit events as outbox-wired. Direct source re-read distinguishes **domain audit producers** from **transactional outbox producers**:

- `manual-lead-repository.mjs` writes `lead.created.manual` to `key_audit_events`; it does not import/call `createWorkflowTriggerOutboxRepository` or append an outbox row.
- `crm-repository.mjs` writes `interaction.recorded` and `task.created` audit rows in the interaction/next-task transaction; it does not append outbox rows.
- `lead-assignment-repository.mjs` writes `lead.assigned`, `lead.reassigned` and `task.reassigned` audit rows; it does not append outbox rows. `task.reassigned` is not in the five-entry trigger registry or migration 040 allowlist.
- The only current source call site found for `createWorkflowTriggerOutboxRepository` outside its own module/tests is `crm-showing-feedback-repository.mjs`, which appends property-feedback audit events. That repository is not composed by current `first-slice-crm-runtime.mjs`; its event family is admitted only by deferred migration 064, following deferred outbox migration 040.
- `crm-workflow-trigger-outbox-repository.mjs` implements `appendFromAuditEvent` and `enqueuePending`, but neither is called by the mounted first-slice runtime. The worker registers neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1`.

Therefore the five registry entries have **AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED** on current main, not transactional outbox producer coverage. Migration 040 is deferred under `sql/deferred/pr151/`; migration 064 is deferred under `sql/deferred/pr154/`. The active manifest remains 001–025. Do not rely on the earlier matrix rows marked COVERED as proof of outbox persistence or dispatch.

### Notification projection: actual recipient and schema semantics

`crm-notification-repository.mjs` is a derived inbox projection, not an event-delivery consumer. Its 14 concurrent query branches derive assignment/reassignment, manager task-status changes, task reassignment/creation/due signals, workflow notifications, calendar invitations/responses, reminder rows, first-response SLA, showing completion/attendance/follow-up/no-show and actor read receipts.

- Agent-specific rows are selected by authenticated actor UUID against the prior/current lead assignee, task assignee, calendar attendee, reminder actor, workflow recipient or showing responsible agent as applicable.
- Manager-only branches include agent task-status changes, team-wide due/first-response/showing predicates and operations/KPI summary signals when optional repositories are injected. Manager read receipts remain scoped to the manager actor.
- `markRead` writes `(principal.userId, notification_key)`; it does not prove that the key belongs to a currently visible inbox item before recording the receipt. This is a bounded receipt-poisoning/abuse-hardening caveat, not evidence of cross-actor receipt writes.
- The list uses `Promise.all` across all branches. It is not a partial-degradation read model: missing any referenced table/column rejects the list. Current query dependencies include deferred 030 receipts, 031 workflow policies, 032 workflow notifications, 035 calendar events/attendees, 036 reminder rows and 054 showing columns, in addition to active CRM tables. Consequently it cannot execute against active manifest 001–025 alone.

### Calendar reminder producer/handler chain

`crm-calendar-event-repository.mjs` contains a direct producer: on event create and update, it enqueues 24-hour and 1-hour `calendar.meeting_reminder.v1` jobs for each attendee through the existing background-job repository using the same transaction client. This is **queue producer source present**, not an outbox path. The calendar repository is not composed in the current first-slice runtime and current CRM HTTP has no calendar route, so the producer is not reachable through the mounted first slice.

The worker registers the reminder handler. The handler re-reads event version/status/start and attendee response; stale, cancelled, changed-version, past or declined-attendee jobs no-op. A valid job inserts one deduplicated row into `key_calendar_reminder_notifications`. This is in-app database persistence only; no email/push/SMS/messenger adapter is invoked. Migrations 035/036 are deferred under `sql/deferred/pr151/`; the calendar repository also uses showing/property columns and tables from deferred 054/057 and active catalogue 023. No calendar route/UI, schema acceptance or process deployment is established.

**Disposition:** update the prior producer matrix from COVERED to AUDIT_ONLY / OUTBOX_NOT_WIRED for the five registered events; retain the isolated showing-feedback outbox source as UNMOUNTED / DEFERRED_SCHEMA. Keep notifications as SOURCE_PRESENT / NOT_MOUNTED / SCHEMA_INCOMPLETE. Keep calendar reminder producer and handler as SOURCE_PRESENT / NOT_REACHABLE_FROM_FIRST_SLICE / IN_APP_ONLY. No source, SQL, manifest, route, policy, test, PR, branch, ref or data changed; no tests, Actions, worker, scheduler, database, migration, browser, provider or deployment was run.
