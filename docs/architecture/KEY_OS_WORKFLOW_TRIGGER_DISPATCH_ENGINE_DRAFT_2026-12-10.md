# KEY OS — Workflow Trigger Dispatch Engine (Draft)

**Дата:** 2026-12-10  
**Статус:** DISPATCH ARCHITECTURE DRAFT / OWNER REVIEW REQUIRED / NO RUNTIME  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Purpose and boundaries

Trigger Dispatch connects committed Event Core domain changes to eligible immutable workflow versions and creates durable workflow executions.

Its responsibilities end at **execution creation + durable queue enqueue**. It does not execute workflow actions. Action execution belongs to the Workflow Execution Worker and step engine, which remain separate.

Event Core is the only canonical owner. Local Admin is not a dispatcher and cannot submit authoritative trigger occurrences, choose workflow versions, or enqueue workflow executions.

The existing Background Job Queue and Scheduler are reused. Do not introduce a second queue, scheduler, or generic event bus.

## 2. Verified current behavior

### 2.1 Trigger registry

The current `crm-workflow-definition-contract.mjs` defines five enabled triggers, all with source `audit_event`:

| Trigger | Entity type |
|---|---|
| `lead.created.manual` | `lead` |
| `lead.assigned` | `lead` |
| `lead.reassigned` | `lead` |
| `interaction.recorded` | `interaction` |
| `task.created` | `task` |

This registry is the current allowlist. It is not proof that every listed event is emitted on every relevant write path. Each event producer must be verified and covered by transaction-level tests before automatic dispatch is enabled.

### 2.2 Audit event source

Migration `005_crm_audit_events.sql` defines `key_audit_events` with:
- BIGSERIAL event ID;
- required human `actor_id` FK;
- event type;
- entity type and UUID entity ID;
- before/after JSONB snapshots;
- request ID and occurred-at timestamp.

The manual lead repository writes `lead.created.manual` in the same PostgreSQL transaction as the lead creation. That is a useful atomicity precedent, but it does not prove that every registered trigger producer follows the same rule.

Audit event IDs are BIGINT and must remain decimal strings in JavaScript contracts when values can exceed Number's safe integer range.

### 2.3 Legacy workflow processor

The current legacy repository:
- selects enabled mutable `key_crm_workflows`;
- scans `key_audit_events` by trigger type and workflow creation timestamp;
- uses legacy unique `(workflow_id, source_event_id)` runs for deduplication;
- is invoked explicitly through `POST /api/crm/automation/run`;
- creates notifications directly inside its processing transaction;
- has only `completed/skipped` run states;
- uses `Date.now()` for `minEventAgeMinutes` and leaves too-young events deferred without a durable continuation.

This is not an event-driven dispatcher and must not be silently repurposed as the new immutable-version execution engine. Legacy history and semantics remain separate until an approved cutover.

### 2.4 Queue

The existing Background Job Queue supports durable enqueue, idempotency, bounded claims, leases and retries. Its `enqueue()` accepts a transaction-scoped queryable. A new dispatch integration should compose this queue rather than duplicate queue persistence or lease management.

No workflow dispatch job handler or automatic event consumer was found in the inspected runtime. Do not describe automatic dispatch as already wired.

## 3. Target pipeline

Logical flow:

1. **Domain command** changes a CRM entity in Event Core.
2. **Audit/outbox append** records a supported trigger occurrence in the same transaction as the domain mutation.
3. **Dispatch delivery** makes a bounded, idempotent queue job available using the existing queue.
4. **Occurrence normalization** validates source identity, registered event type, entity type, timestamp and bounded event snapshot.
5. **Trigger registry match** resolves only the registered trigger descriptor.
6. **Workflow candidate lookup** finds workflows whose immutable activation scope can match the trigger type.
7. **Activation resolver** applies the approved activation policy and returns zero, one or an explicitly routed set of immutable version IDs. Ambiguity is a fail-closed result.
8. **Execution create** pins the exact immutable version, plan fingerprint and trigger occurrence.
9. **Queue enqueue** creates the first execution job in the same transaction as execution creation.
10. **Dispatch acknowledgement** completes only after durable downstream outcomes are committed.

Dispatch does not execute action nodes, send notifications, or create arbitrary CRM mutations.

## 4. Transactional event capture: do not poll a bare BIGSERIAL watermark

A naive poller that remembers `MAX(key_audit_events.id)` and later scans `id > last_seen_id` can miss committed events.

Reason: PostgreSQL sequence values are allocated before transaction commit. Transaction A can allocate ID 100 and remain open; transaction B can allocate ID 101 and commit first. A poller can observe 101, advance its watermark, and later miss A when it commits ID 100.

Therefore:
- do not use a bare BIGSERIAL high-watermark as proof that all lower IDs are committed and processed;
- do not assume event ID order equals commit order;
- do not assume occurred_at is a safe cursor without a tie-breaker and commit-visibility design.

Preferred design: a **transactional trigger outbox/inbox record** written in the same transaction as the CRM mutation and audit event. It records source event identity and dispatch state, and is delivered to the existing queue using a transaction-scoped enqueue operation. The outbox is event-capture reliability state, not a second job queue.

Alternative bounded anti-join polling of unprocessed audit events may be evaluated only if it uses durable per-event processing state, handles late commits, has bounded retention/recovery, and is proven under concurrent transaction tests. A cursor alone is insufficient.

Whether to extend `key_audit_events` with delivery metadata or add a dedicated outbox table is an implementation/DDL decision requiring review. Do not mutate the append-only audit ledger to track mutable dispatch state.

## 5. Trigger occurrence contract

The new pure `crm-workflow-trigger-dispatch-contract.mjs` defines the current audit occurrence envelope:
- `sourceKind = audit_event`;
- BIGINT `sourceEventId` represented as a positive decimal string;
- `eventType` from enabled trigger registry;
- `entityType` constrained by the selected trigger descriptor;
- UUID `entityId`;
- normalized `occurredAt`;
- optional plain-record `afterState` snapshot.

Occurrence identity is source-scoped: `audit_event:<sourceEventId>`. The occurrence key is deterministic from source kind + source ID, not event payload, event timestamp, queue job ID, worker attempt, or current workflow version.

The normalizer is not a trusted event producer. It validates data after Event Core loads it from canonical persistence. HTTP clients and Local Admin must never be allowed to submit this envelope as proof that a CRM event occurred.

The event snapshot must be minimized and redacted. Do not copy contact PII, credentials, full lead records, or unrestricted audit JSON into queue payloads.

## 6. Candidate lookup and version resolution

For one normalized occurrence:
- match trigger type exactly against the enabled registry;
- constrain entity type using registry metadata;
- query only candidate workflows in Event Core;
- apply activation policy in the authoritative activation repository;
- verify immutable version belongs to candidate workflow;
- verify historical compiler/registry compatibility artifacts are available;
- verify the immutable plan's first trigger operation matches the occurrence type;
- never fall back to latest mutable workflow definition or legacy `enabled` flag.

Outcomes must be explicit:
- no eligible workflow/version: no execution, record a durable no-match outcome if required for observability;
- one eligible version: create one execution;
- multiple candidates: resolve only under an approved deterministic activation/routing policy;
- ambiguous, disabled, incompatible or denied: fail closed and do not enqueue execution.

No candidate lookup may trust workflow IDs or version IDs supplied by the event payload.

## 7. Idempotency and replay

Keep distinct identity layers:

- **Occurrence identity:** source kind + source event ID.
- **Dispatch identity:** occurrence identity + dispatch policy/replay generation where approved.
- **Execution identity:** immutable workflow ID + immutable workflow version ID + occurrence identity + approved replay generation.
- **Queue job identity:** existing queue job type + deterministic idempotency key.
- **Step effect identity:** execution key + plan step ID + operation version.

A retry of the same dispatch must not create another logical execution. Unique constraints in Event Core persistence and queue idempotency are both required; application checks alone are insufficient.

Replay is not implicitly enabled. Replaying an occurrence after activation changes could intentionally create a new execution under a new version, but that is a separate owner decision. Do not append a replay generation automatically or weaken uniqueness to make retries pass.

## 8. Ordering, concurrency and backpressure

- Dispatch is at-least-once delivery with idempotent persistence, not assumed exactly-once processing.
- Queue claims use the existing lease/fencing model; dispatch handlers must not invent their own worker lock.
- Event capture and queue enqueue must be atomic or bridged by a durable outbox relay with retry/reconciliation.
- Per-occurrence dispatch should use a deterministic idempotency key.
- Candidate lookup must be bounded and indexed by trigger type/activation scope.
- Queue batch size, max concurrency, retry backoff, dead-letter policy and alert thresholds require operational configuration and owner review.
- A single slow or malformed occurrence must not block unrelated events indefinitely.
- Preserve event occurrence time separately from dispatch/processing time.
- If ordering between events for the same entity is required, define a per-entity ordering key and concurrency policy. Do not infer strict ordering from BIGSERIAL ID alone.

## 9. Delayed conditions and scheduler composition

Current `minEventAgeMinutes` is not a durable wait: legacy processing skips the event for now and does not create a continuation.

The new engine must express delay/wait as durable execution state and a scheduled continuation using the existing Job Scheduler + Background Job Queue. Trigger Dispatch should create the execution and its initial job; it must not sleep in a worker or poll repeatedly.

The precise semantics of event-age conditions, whether age is measured from occurred-at or received-at, maximum delay and behavior after deactivation remain owner/product decisions. Do not translate the legacy condition into a runtime wait without an explicit contract.

## 10. Failure and recovery contract

Typed outcomes should distinguish:
- invalid or unsupported source event;
- unsupported/disabled trigger;
- entity type mismatch;
- no active version;
- ambiguous activation;
- incompatible historical plan;
- duplicate occurrence/dispatch;
- idempotency conflict;
- transient repository/queue failure;
- permanent validation/policy failure.

Transient failures retry through the existing queue. Permanent failures become terminal/dead-letter according to the existing queue policy and create safe diagnostics. Do not swallow failures after marking an occurrence delivered.

Outbox reconciliation must detect:
- committed source event with no dispatch record;
- pending outbox older than operational threshold;
- outbox marked delivered but no durable queue/dispatch outcome;
- duplicate queue attempts for one dispatch identity;
- execution persisted without its initial queue job (should be impossible if transaction contract holds).

Raw exceptions and CRM payloads must not be copied into operational logs.

## 11. Legacy coexistence

- Keep `key_crm_workflows`, `key_crm_workflow_runs`, and legacy notifications behavior unchanged during the new engine foundation.
- Do not dual-run legacy and new automation against real records without an explicit duplicate-side-effect prevention plan.
- Do not backfill old audit events into new executions by default.
- Do not treat legacy integer workflow version as immutable version ID.
- Cutover requires shadow comparison on synthetic data, per-trigger producer coverage, idempotency proof, execution/queue atomicity, authorization, monitoring and owner approval.

## 12. Acceptance matrix

Pure contract tests:
- all five currently registered trigger descriptors normalize;
- unknown/disabled trigger is rejected;
- entity type mismatch is rejected;
- BIGINT ID remains decimal string and unsafe Number is rejected;
- occurrence key is stable and independent of event payload;
- malformed timestamps/UUIDs/snapshots/unknown fields are rejected;
- input is not mutated and output is deeply frozen.

PostgreSQL integration tests:
- each domain mutation and trigger outbox row commit atomically;
- rollback leaves neither business mutation nor dispatchable outbox row;
- concurrent commits with out-of-order BIGSERIAL allocation are not missed;
- outbox relay retry does not enqueue duplicate logical dispatch;
- queue enqueue and outbox state transition are atomic or safely reconcilable;
- multiple workers cannot create duplicate executions for one occurrence/version/replay identity;
- activation change racing with trigger dispatch produces one linearized pinned version;
- execution creation and initial queue enqueue commit atomically;
- retry uses pinned version and does not re-resolve activation;
- event payload minimization/redaction is enforced;
- per-entity ordering behavior matches the approved contract.

Mocks alone cannot prove commit visibility, sequence ordering, transaction atomicity, row locking or queue uniqueness.

## 13. Remaining owner and operational decisions

1. Confirm whether audit events remain the long-term source for all future trigger producers; current five first-slice producers are wired.
2. Approve/extend the exact event snapshot allowlist and privacy classification before adding more event types. Current Outbox stores only the existing audit `after_state`; it does not copy full domain records.
3. Decide activation scope/cardinality and deterministic multi-match routing, if any.
4. Define replay/backfill semantics and replay generation. Existing historical audit rows are not backfilled automatically.
5. Define per-entity ordering requirements. Current outbox dispatch is bounded and concurrent via `SKIP LOCKED`; it does not guarantee per-entity order.
6. Define delay/age condition semantics and scheduler policy.
7. Confirm retry/dead-letter and operational alerting policy. Outbox enqueue failures remain pending; existing queue retry/dead policy applies after successful handoff.
8. Approve service identity and execution audit model before registering a workflow worker.
9. Review retention/cleanup, DB grants and migration/rollback sequence before any deployment. Outbox rows are currently protected from DELETE/TRUNCATE because no retention policy is approved.
10. Approve legacy coexistence and cutover policy.

## 13A. Pure dispatch planner implementation

`buildWorkflowTriggerDispatchCommand()` is now implemented in `src/crm-workflow-trigger-dispatch-contract.mjs`. It is a pure boundary, not a runtime consumer.

For a normalized registered occurrence it accepts only a server-resolved activation result:
- `no_active_workflow_version`, `activation_scope_ambiguous`, `activation_policy_denied`, unsupported trigger and incompatible-plan outcomes return a non-dispatchable result without creating an execution command;
- `selected` requires one exact workflow/version reference and a verified immutable version artifact;
- the artifact's workflow identity and version identity must match the activation reference;
- the pinned plan's first trigger node must match the occurrence event type;
- the execution command pins workflow ID, immutable version ID, version number, trigger occurrence ID and plan fingerprint;
- the queue envelope uses the existing `crm.workflow.execute.v1` job type and execution-key idempotency key; no graph/plan copy is put into the queue payload;
- caller-supplied actor fields and unknown dispatch fields are rejected.

The planner deliberately does not choose among multiple versions and does not resolve activation. It currently verifies artifacts with the installed compiler/registry contract; historical compiler compatibility still requires a version-addressable artifact/adapter and must be checked by the future repository before selection. No SQL, queue I/O, activation read, execution insert, or worker registration occurs here.

The new pure tests cover selected version pinning, no-active result, ambiguous activation fail-closed behavior, strict activation-result fields, trigger mismatch, version-reference mismatch, unsupported outcomes, caller authority fields and tampered fingerprints. They are added but have not been executed because the GitHub Actions jobs are failing before steps start.

## 14. Current implementation boundary

Implemented in the feature branch:
- PostgreSQL migration `040_workflow_trigger_outbox.sql` (additive, not applied to any live database);
- immutable Outbox event payload with separate terminal delivery metadata;
- transactional repository that appends only from exact canonical audit rows;
- bounded relay method using `FOR UPDATE SKIP LOCKED` and the existing Background Job Repository with the same checked-out transaction client;
- all five currently registered trigger producers wired across manual lead, lead assignment/reassignment, and interaction/follow-up task commands;
- unit/mock tests and guarded PostgreSQL 16 acceptance assertions, including producer rollback and queue handoff rollback cases.

Implemented since the initial draft:
- immutable Workflow Version PostgreSQL persistence, including DB-level snapshot immutability and optimistic revision/idempotency checks;
- Workflow Activation PostgreSQL persistence: a current activation projection, append-only decision history, strict actor/version validation, optimistic revision and transactional audit;
- bounded active-version lookup by trigger type, with immutable artifact revalidation;
- a pure dispatch planner that accepts one trusted activation resolution and pins one immutable version artifact.

Still not implemented:
- no dispatcher schedule/poller invocation;
- no queue handler for `crm.workflow.trigger.dispatch.v1`;
- no dispatcher-level resolution policy for iterating all matching active workflows and isolating per-workflow failures;
- no atomic execution PostgreSQL repository or dispatch queue handoff;
- no action side effects;
- no historical audit backfill;
- no migration application outside the guarded disposable PostgreSQL test suite;
- no deployment or production workflow execution.

The latest GitHub Actions checks were created but all jobs ended before executing a step (`runner_id=0`, zero steps). This is an infrastructure/runner allocation failure, not a passing or failing code-test result. Unit tests and PostgreSQL acceptance remain unexecuted.

**Status:** `OUTBOX_AND_PRODUCERS_IMPLEMENTED / IMMUTABLE_VERSION_REPOSITORY_IMPLEMENTED / ACTIVATION_REPOSITORY_IMPLEMENTED / PURE_DISPATCH_PLANNER_IMPLEMENTED / ACCEPTANCE_PENDING / NO_ACTIVATION_OR_DISPATCH_RUNTIME / INTERNAL_ONLY`.



## Repository/product status clarification — 2026-12-24

The `INTERNAL_ONLY` token in the historical status line above records the original document context; it is not the current repository-visibility label. The repository is `PUBLIC`; the product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The G125 correction remains controlling for producer/outbox/dispatcher status. This document is design and implementation provenance only, not authorization to activate dispatch, register handlers, apply deferred migrations or deploy workers.
## Current-main producer and dispatch correction — 2026-12-24 (G125)

The earlier implementation-branch statement that all five registered trigger producers were wired to the outbox is superseded for current main. The three domain producer repositories write canonical audit rows but have no outbox append calls. The isolated showing-feedback outbox call is in a repository not composed by the current first-slice runtime and depends on deferred 040/064. The outbox relay has no runtime caller; worker does not register `crm.workflow.trigger.dispatch.v1` or `crm.workflow.execute.v1`. The active manifest remains 001–025. Keep this document as a design/implementation provenance artifact, not proof of a functioning dispatch engine.
