# KEY OS — Workflow Automation Engine Architecture

**Status:** DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY  
**Date:** 2026-12-10  
**Scope:** Architecture and implementation gap analysis only. No runtime changes authorized by this document.

## 1. Executive decision

KEY OS already contains three related but separate capabilities:

1. CRM Workflow Engine — event-audit scanning and internal notification actions.
2. Background Job Queue — durable job execution with leases, attempts, retry and recovery.
3. Job Scheduler — one-shot and recurring schedule materialization into the queue.

There is also a separate SLA policy preview for first response, lead inactivity and overdue tasks.

The correct direction is to **compose these existing capabilities into one governed automation platform**, not to build a second queue, scheduler, audit ledger or notification system. The current workflow engine is not yet a general-purpose process automation engine.

This is a design specification only. No code, migrations, new permissions, API routes, schedules or production behavior are added.

## 2. Verified current implementation

### 2.1 CRM workflow definitions and execution

Observed in `crm-workflow-engine-repository.mjs` and `032_crm_workflow_engine.sql`:

- Workflow definition has name, trigger event type, action type, notification title/message, conditions, enabled flag and integer version.
- Trigger allowlist currently contains `lead.created.manual`, `lead.assigned`, `lead.reassigned`, `interaction.recorded`, `task.created`.
- Actions are only `notify_manager` and `notify_assignee`.
- Conditions are a flat object: source, channel, status and minEventAgeMinutes.
- Create uses creator + idempotency key; update increments the current definition version.
- Definition create/update is audited in the same transaction.
- Processing scans `key_audit_events` for matching event types from workflow creation onward; unique `(workflow_id, source_event_id)` prevents duplicate runs.
- Current run statuses are only `completed` and `skipped`; notifications are persisted in the existing workflow notification table.
- Processing is invoked explicitly through `POST /api/crm/automation/run`; it is not shown as an automatically invoked event consumer.
- Repository methods and routes currently enforce manager role; mutating HTTP routes also require the configured mutation-request verifier.

### 2.2 SLA policy preview

Observed in `crm-workflow-automation-repository.mjs` and `031_crm_workflow_policies.sql`:

- Fixed policies: `first_response`, `lead_inactivity`, `task_overdue`.
- Manager can enable/disable and set a bounded threshold.
- Preview reads candidates and suggests a human action.
- Preview is read-only: it does not create tasks, interactions or scheduled jobs.

### 2.3 Background jobs and scheduler

Observed in `background-job-repository.mjs`, `background-worker.mjs`, `job-scheduler-repository.mjs`, `job-scheduler.mjs`:

- Durable queue supports idempotent enqueue, bounded claims, `FOR UPDATE SKIP LOCKED`, worker leases/heartbeats, completion, failure, retry and expired-lease recovery.
- Worker handlers are explicitly registered by job type. Current visible registrations include noop and meeting reminder; workflow execution is not shown as a registered handler.
- Scheduler materializes due one-shot or recurring schedules into queue jobs.
- Recurrence coalesces missed ticks rather than creating a backlog of every missed interval.
- Schedule repository exposes create, pause, resume, cancel and due materialization. A manager-facing workflow scheduling contract is not established by this inspection.

### 2.4 Composition and security

- `first-slice-crm-runtime.mjs` composes the workflow repositories over the canonical Event Core PostgreSQL pool.
- CRM HTTP handler receives the trusted principal resolver and mutation verifier.
- Workflow repository has its own active-manager check. No distinct fine-grained workflow action permission contract was demonstrated in the inspected implementation.
- Event Core remains the only canonical backend. Local Admin is a client and must not own workflow execution or persistence.

## 3. Verified gaps and risks

1. **No automatic event dispatch:** the current engine is explicitly invoked by an API call that scans the audit ledger. It is not yet wired to a durable event-to-workflow dispatch pipeline.
2. **No general action catalog:** only internal notifications are supported. There is no approved action framework for task creation, assignment, field updates or external integrations.
3. **No visual builder contract:** no graph/node schema, validation preview or client builder contract was found in the inspected paths.
4. **No persisted waiting state:** `minEventAgeMinutes` defers an event without a durable waiting execution record or scheduled continuation. A later manual scan may revisit it.
5. **Limited run lifecycle:** current run table stores only completed/skipped. It does not model queued, waiting, running, retrying, failed, cancelled or dead-letter states.
6. **Definition version history is incomplete:** update increments the current version and runs record that version, but the inspected schema does not preserve immutable snapshots of each prior definition. A run's version number alone cannot reproduce old behavior.
7. **No branch/condition groups:** conditions are flat and allowlisted; AND/OR groups, nested branches and typed operators are absent.
8. **No workflow-specific scheduler/worker integration:** generic queue and scheduler exist, but no workflow job handler was observed in the worker registry.
9. **SLA preview is not automation:** current preview must not be presented as an automated SLA response or a task-creation engine.
10. **Authorization granularity needs review:** manager-only repository guards are present; fine-grained permissions for workflow create/edit/activate/run/view history and action-level execution remain unproven.
11. **Concurrency and fairness need review:** current processor locks enabled workflow rows and scans event history in one transaction. This needs bounded concurrency, isolation and fairness design before higher-volume dispatch.
12. **No explicit failure recovery per action:** job retries exist generically, but workflow action idempotency, partial action completion and compensation semantics are not yet defined.

These are findings from the inspected files, not a claim that no other code exists anywhere in the repository.

## 4. Target architecture: reuse, do not duplicate

Logical flow:

`CRM Command / Domain Event`
→ `Canonical Event Core Audit/Event Ledger`
→ `Workflow Dispatcher`
→ `Immutable Workflow Version Resolver`
→ `Trigger + Condition Evaluator`
→ `Execution Run / Step Records`
→ `Action Dispatcher`
→ `Existing Notification Repository OR Background Job Queue`
→ `Existing Background Worker`
→ `Execution History + Audit`

Scheduled continuation:

`Workflow Wait / Delay`
→ `Existing Job Scheduler`
→ `Existing Background Job Queue`
→ `Workflow Resume Handler`

Ownership boundaries:

- Event Core owns event ingestion, workflow definitions, immutable versions, evaluation, execution state, action authorization, idempotency and audit.
- Existing queue owns durable job delivery, worker leases, retries and dead-letter/recovery mechanics.
- Existing scheduler owns time-based materialization; it does not evaluate CRM business rules.
- Existing notification repository remains the canonical in-app notification path.
- Local Admin owns only visual editing and presentation; it submits typed definitions and renders server-generated execution data.
- No second event ledger, job queue, scheduler or notification store.

## 5. Proposed workflow definition contract

A future definition is a typed, versioned graph, never arbitrary code or SQL.

Top-level conceptual fields:

- `workflowId`, `name`, `description`;
- `status`: draft, active, paused, archived;
- `version`: immutable version identifier;
- `trigger`: registered event, schedule or supported record condition;
- `triggerConfig`: validated fields from a server-owned trigger schema;
- `nodes[]`: stable node IDs and typed node configuration;
- `edges[]`: directed transitions with explicit branch outcomes;
- `limits`: maximum steps, duration, fan-out and retry budget;
- `createdBy`, `updatedBy`, timestamps and audit correlation.

Node types should be introduced incrementally:

1. Trigger node.
2. Condition node (initially AND-only; OR/branching only after semantics are approved).
3. Action node.
4. Delay/wait node.
5. End node.

No loops, recursion, arbitrary expressions, user-authored scripts or unrestricted network calls in the initial platform. Graph validation must reject cycles, unreachable nodes, invalid edges, incompatible node types, missing required fields and exceeded limits.

Draft editing and activation are separate operations. Activation creates an immutable version; edits create a new draft/version and never mutate a version already used by an execution.

## 6. Trigger contract

Initial triggers should reuse existing canonical audit/domain events. Trigger registry owns:

- event type and schema version;
- supported entity type;
- event payload schema and privacy classification;
- allowed condition fields;
- event-time semantics;
- delivery guarantees and deduplication identity.

A trigger is not a raw client-supplied event. Only trusted Event Core domain operations can emit it. Audit events should not be reinterpreted as a complete domain event contract without validating event schemas and transaction boundaries.

Schedule triggers use the existing scheduler to enqueue a typed workflow-resume/start job. Scheduler does not contain business logic.

## 7. Condition contract

Condition evaluation is deterministic and server-side.

- Operators come from a per-field allowlist (initially equals, not-equals, exists, in-list, numeric/date comparisons only where field types support them).
- Field type, null behavior, timezone and enum values are explicit.
- No arbitrary JSONPath, SQL, JavaScript, regex, or client-provided function.
- Condition evaluation records the definition version, input event identity and outcome.
- Evaluation must use event-time or current-state semantics explicitly; the two cannot be silently mixed.
- Sensitive fields are excluded unless separately approved.

Initial release should support simple AND groups. Nested AND/OR, negation and cross-record joins are deferred until the business semantics and query budgets are defined.

## 8. Action contract and safety

Action registry is server-owned. Each action declares input schema, authorization capability, idempotency strategy, side-effect class, timeout, retry classification and optional compensation.

Proposed future action families, each requiring separate approval:

- In-app notification (reuse existing notification repository).
- Create task (reuse canonical task command path and task authorization).
- Assign/reassign lead (reuse existing assignment runtime and policy).
- Update allowlisted CRM field (reuse canonical command path and audit).
- Send external communication (deferred; requires provider, consent, template, opt-out, delivery and privacy policies).

No action may write directly to CRM tables outside the canonical Event Core command/repository path. No action may bypass existing record visibility, task assignment or mutation authorization.

Actions are at-least-once from the queue's perspective. Every side-effecting action therefore needs a stable idempotency key based on execution, node and target identity. Exactly-once external side effects must not be promised.

## 9. Execution lifecycle and persistence contract

Future execution state model:

- `queued`
- `running`
- `waiting`
- `retry_wait`
- `completed`
- `skipped`
- `failed`
- `cancelled`
- `dead_letter`

Execution and step history must capture workflow ID + immutable version, trigger identity, node ID, status, attempt, start/finish times, safe error code, idempotency key, correlation ID and bounded result summary.

A workflow run should pin the immutable definition version at start. Subsequent edits/activation cannot alter in-flight execution.

A delayed step persists a waiting state and enqueues a scheduler continuation with an idempotency key. Resume revalidates the run/version and cancellation state before continuing.

Retry only transient failures, with bounded exponential backoff and jitter via the existing queue. Permanent validation/authorization failures do not retry. Exhausted retries enter dead-letter state with manager-visible diagnostics and explicit replay policy. Replay creates an auditable new attempt/run relationship; it does not erase the original failure.

Partial multi-step side effects require per-step idempotency and explicit compensation policy. Do not automatically reverse completed CRM actions unless the action has an approved compensating command.

## 10. Versioning, audit and observability

- Immutable activated definition versions.
- Separate draft revision and activation audit events.
- Server-derived actor; no client-supplied creator or executor identity.
- Atomic persistence of definition changes and corresponding audit events.
- Execution audit references the exact version and source event.
- History shows safe status, timing, node, retry and error code; avoid raw PII, full payloads and secrets.
- Correlation IDs link source event, run, step, background job and notification.
- Retention and access to execution history require owner approval.
- Audit is append-only; corrections are new events, not edits to history.

## 11. Authorization model

Before expanding the current manager-only model, define capabilities separately:

- `workflow.read`
- `workflow.create`
- `workflow.edit`
- `workflow.activate`
- `workflow.pause`
- `workflow.run`
- `workflow.history.read`
- action-specific capabilities such as `crm.task.create` or `crm.lead.assign`.

The exact role-to-capability matrix is an owner decision. Every action must re-check the acting workflow's approved service authority and the target resource's current authorization at execution time. Workflow activation does not grant broader rights than the activating principal or approved system policy.

Protected HTTP routes require trusted principal, action/resource authorization and mutation request protection. Background workers use a narrowly scoped service identity, not a synthetic manager principal.

## 12. Visual Workflow Builder contract

Local Admin may provide:

- node palette filtered by server capabilities;
- graph editor with typed node configuration;
- inline validation errors returned by Event Core;
- dry-run/preview against synthetic or explicitly authorized data;
- draft save, version compare and explicit activation confirmation;
- execution history with step timeline, retries and safe failure details.

The browser is not the policy engine. It cannot determine allowed triggers/actions, evaluate authoritative conditions, set actor identity, or execute workflows locally.

No builder UI should be implemented until the typed definition and validation API contracts are approved.

## 13. Synthetic acceptance matrix

1. Unknown trigger, action, field or operator rejected.
2. Invalid graph (cycle, unreachable node, dangling edge) rejected.
3. Draft edit does not mutate an activated version.
4. In-flight run remains pinned to its original version after activation of a newer version.
5. Duplicate source event does not create duplicate run.
6. Duplicate action delivery does not create duplicate side effect.
7. Transient action failure retries; permanent failure does not.
8. Exhausted retries reach dead-letter and remain inspectable.
9. Delay resumes once despite duplicate scheduler ticks.
10. Paused/cancelled workflow does not start new runs; in-flight behavior follows explicit policy.
11. Worker cannot execute an action outside its registered handler/capability allowlist.
12. Unauthorized actor cannot create, activate, run or inspect protected history.
13. Target record authorization is re-evaluated at execution time.
14. Partial multi-step failure preserves completed-step history and does not silently compensate.
15. Audit, execution and job correlation is traceable without exposing PII.
16. Concurrent dispatchers do not duplicate or starve eligible events.
17. Backlog, per-workflow limits, fan-out and execution duration are bounded.
18. Scheduler downtime coalescing behavior is explicit for each trigger class.

## 14. Owner decisions required

Before runtime work: supported initial use cases; role/capability matrix; who can activate; event-time vs current-state condition semantics; event trigger taxonomy; task creation/assignment authority; delay and cancellation behavior; retry/dead-letter replay authority; action compensation; external communication consent; execution history retention; workflow run/fan-out budgets; whether SLA policies remain preview-only or become first workflow templates.

## 15. Safe implementation sequence

1. Close owner decisions and record them in the architecture decision register.
2. Add a verified current-state audit and regression tests around existing workflow, queue and scheduler behavior.
3. Define pure typed trigger/action/condition registries and immutable definition schema.
4. Implement graph validator and version-pinning contract with synthetic fixtures.
5. Add durable run/step lifecycle integrated with existing audit and job queue; avoid new queue/scheduler.
6. Add event dispatch and scheduled resume handlers with idempotency and bounded processing.
7. Add approved initial actions using existing CRM command/repository services.
8. Close fine-grained authorization and service identity contracts.
9. Implement Local Admin builder and execution history as a client of Event Core.
10. Run tests/CI and security review; production remains a separate owner-approved gate.

**Current status:** architecture specification only. Existing implementation remains unchanged. No visual builder, new node types, automatic dispatcher, workflow job handler, execution-state migration, new permissions, API route or production behavior is introduced by this document.


## Current-main scheduler and runtime availability correction — 2026-12-24

This document remains an architecture specification. The diagram and sequence that refer to the "Existing Job Scheduler" describe a proposed future integration point, not an already-operational workflow delay/resume service.

Current-main evidence from the Runtime Configuration Contract, Background Job Queue Design, Workflow Runtime End-to-End Audit and Workflow Runtime Integration Design establishes:

- The scheduler currently materializes due recurring schedules into queue jobs. It is not the transactional workflow outbox dispatcher and does not execute workflow steps or workflow wake/resume jobs.
- The worker currently registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered.
- The outbox repository has a bounded `enqueuePending()` primitive, but no active runtime dispatcher loop invokes it. Trigger dispatch and workflow execution are distinct missing handlers.
- Durable workflow execution, wake-receipt, step-claim and effect repositories are source-level foundations. Workflow migrations remain deferred outside the active 001–025 manifest; tests are authored but NOT_RUN.
- Event Core package metadata has no worker/scheduler start scripts, and no approved process-supervision, readiness, alerting or deployment contract is established.

**Correct current-main status:** workflow definition/execution foundations = SOURCE_PRESENT / PARTIAL; outbox dispatch = NOT_WIRED; general workflow worker = NOT_REGISTERED; delay/resume scheduling = NOT_OPERATIONAL; generic workflow automation = **NOT_OPERATIONAL / NOT_ACCEPTED**.

Do not infer runtime capability from the existence of a generic queue, recurring scheduler, wake repository or design diagram. Do not register a placeholder handler or start a worker/scheduler as part of this inventory. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No source, schema, route, worker, scheduler, test, Actions, database, migration, runtime, browser, provider or deployment was changed or executed.
