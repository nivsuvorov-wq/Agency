# KEY OS — Workflow Runtime Integration Design

**Date:** 2026-12-12  
**Status:** BOUNDED DESIGN / IMPLEMENTATION GATED  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151

## Decision

Use the existing `key_background_jobs` queue and the existing `crm.workflow.execute.v1` job type. Do not introduce another queue, worker process, scheduler, event bus or generic workflow framework.

The current worker is a generic queue consumer. It registers only `system.noop.v1` and `calendar.meeting_reminder.v1`. The workflow execution repository already creates `crm.workflow.execute.v1` jobs transactionally with the execution, but no runtime handler is registered.

A handler must not be registered as a success-shaped placeholder: doing so would mark the queue job succeeded while leaving the execution/steps unfinished or falsely imply that actions were dispatched.

## Verified current contracts

1. `background-worker.mjs` claims jobs and passes a handler payload plus context containing `jobId`, `idempotencyKey`, `correlationId` and `attempt`. It currently does not pass `workerId`.
2. The workflow queue payload is schema version 1 and contains `executionId`, `executionKey`, `workflowVersionId` and `planFingerprint`.
3. `normalizeWorkflowExecutionLease` requires `jobId`, `workerId`, `attemptNumber`, `executionId`, `executionKey` and `expectedRevision`.
4. Every workflow repository mutation requires a caller-owned transaction client and validates the current queue row, worker, attempt generation, execution identity, lease expiry and expected execution revision.
5. `claimNextStep` increments both the step revision and execution revision. `transitionStep` increments both again. A caller must carry the returned execution revision into a newly constructed lease before the next mutation.
6. `transitionExecution('completed')` atomically marks both the execution and its queue job/attempt succeeded. A handler must not subsequently ask the generic worker completion path to complete the same job; the current worker currently always calls generic `repository.complete` after a handler returns.
7. The action executor is an authorization/normalization contract only. It does not invoke a provider. The signed reconciliation verifier is verification-only; the KMS signer boundary is abstract. No concrete provider adapter, provider lookup, or operational KMS integration is configured.
8. Static inspection also found that `getExecution` selects execution columns without the provider registry revision/fingerprint/snapshot columns even though `mapExecution` exposes those properties. This read projection must be corrected before a runtime handler relies on the returned pinned snapshot.

## Runtime integration requirements

### Queue lease and transaction boundary

- Extend handler context with the worker identity from the actual claim; do not infer it from payload.
- Build the workflow lease from the claimed job generation and the authoritative execution revision read from PostgreSQL.
- Acquire a dedicated PostgreSQL client for each mutation transaction; use `BEGIN`, pass that client to exactly one repository operation, and `COMMIT`. Roll back on any error.
- Re-read execution state after each revision-bumping mutation. Never reuse the pre-mutation lease.
- Treat lease loss, stale revision, or queue-generation mismatch as a hard stop. Do not attempt to repair ownership or continue with a stale snapshot.
- Ensure a workflow handler's terminal path is compatible with the worker's generic completion behavior. Prefer one transactionally authoritative completion owner; do not double-complete or report success before execution completion.

### Step dispatch

- The plan is immutable and pinned to the execution. The handler must validate payload identity and plan fingerprint against the persisted execution before acting.
- Claim only the next eligible step through `claimNextStep`; respect ordering/dependencies and blocked state.
- Non-action operations need explicit, versioned semantics and bounded side-effect behavior before they are executed.
- Action operations must follow the existing durable sequence: prepare effect -> commit dispatch intent -> authorize from the pinned registry/adapter snapshot -> exactly one adapter invocation -> persist normalized outcome with a refreshed lease/revision.
- No provider adapter is currently available. Until an adapter is explicitly registered and configured, action steps must remain non-dispatched; they must never be treated as succeeded.
- An ambiguous provider outcome remains `unknown`; it is not retried automatically. Reconciliation requires a fresh signed, execution-bound, one-time evidence receipt and a trusted public-key resolver.

### Error and retry semantics

- Distinguish deterministic contract/configuration errors from transient infrastructure failures.
- Do not let generic queue retries repeat an external action. A queue retry may resume only from durable step/effect state after reloading the execution and current lease.
- A crash after provider acceptance and before outcome persistence must preserve `unknown` and require reconciliation; no exactly-once claim.
- A blocked execution must not be marked completed. Terminal failures must update execution and queue attempt consistently.
- Heartbeats may extend the queue lease, but do not change the execution revision; repository fencing remains authoritative.

## Implementation gates

1. Correct `getExecution` projection to include the pinned provider registry columns.
2. Define a worker/handler contract that passes `workerId` and makes queue completion ownership explicit.
3. Define versioned runtime semantics for every currently compilable non-action operation.
4. Provide a trusted provider registry/configuration source and at least one concrete, reviewed adapter before enabling action dispatch.
5. Define fail-closed behavior for missing adapter, missing KMS resolver, blocked dependencies and unsupported operation versions.
6. Add static acceptance cases for stale lease, revision refresh, queue completion ownership, replay, unknown outcome and adapter absence. Runtime tests/Actions remain disabled by owner instruction.

## Out of scope

- A second queue or worker framework.
- Blind retries, automatic reconciliation, retry scheduler or exactly-once external effects.
- Credentials or private signing keys in Event Core.
- Production KMS/vendor integration, provider network calls, deployment or migration execution.
- Broad real-estate domain expansion before the workflow map is reviewed.

## Applied bounded corrections (2026-12-12)

- Worker handler context now includes both `workerId` and `attemptNumber`, retaining the existing `attempt` alias for compatibility. These values come from the actual worker claim, never from the job payload.
- `getExecution` now selects `provider_registry_revision`, `provider_registry_fingerprint` and `provider_registry_snapshot`, matching the fields already consumed by `mapExecution`.
- Generic worker completion now supports an explicit `{ queueJobCompleted: true }` handler result. A specialized handler may return it only after committing a transaction that atomically completed its queue row and attempt. Existing handlers retain generic completion because they return no such marker.

## Current conclusion

The worker-registration gap remains real, but a safe registration is not a one-line handler addition. The first contract mismatches have been corrected. The remaining gates are: define runtime semantics for compiled non-action operations; implement a handler that owns queue completion consistently; and supply a reviewed provider adapter plus trusted configuration before action dispatch. No placeholder handler was registered, so no workflow can be falsely reported as operational.


## Condition operation contract (bounded v1)

The current graph validator and compiler support a linear plan containing exactly one trigger and one terminal action, with zero or more condition nodes. Each condition node contains exactly one predicate from the registered set: `source`, `channel`, `status`, or `minEventAgeMinutes`.

A pure evaluator now exists at `src/crm-workflow-condition-evaluator.mjs`:
- String predicates compare the trimmed audit `after_state` value to the normalized configured string using exact, case-sensitive equality.
- Missing/non-string evidence returns `unknown`; it never becomes a match or a false result silently.
- `minEventAgeMinutes` compares the immutable audit event timestamp with an explicit evaluation timestamp. Invalid timestamps or an evaluation time earlier than the event return `unknown`.
- The evaluator performs no database reads, live-record lookups, side effects or persistence.

The execution read model now exposes `sourceEventId`, the immutable `sourceSnapshot` (`after_state`), and `triggerOccurredAt` from the canonical audit row. This gives a future handler the pinned evidence needed for deterministic condition evaluation without trusting queue payload fields.

Runtime orchestration is still gated. The handler must persist the condition result and step transition in one fenced transaction. For `minEventAgeMinutes`, the evaluation timestamp must come from PostgreSQL and the result must be persisted; no implicit wait/scheduler semantics are defined. A false predicate may safely skip the remaining action path only if the workflow state transitions and completion are committed consistently. An unknown predicate must fail closed and must not dispatch the action.


## Terminal workflow / queue completion semantics (2026-12-12)

Static inspection found that `transitionExecution` atomically finalized the background job and attempt only for `completed`, although `skipped`, `failed` and `cancelled` are also terminal execution outcomes. A handler returning after one of those outcomes would leave the queue job running until lease recovery, or could be retried despite the workflow already being terminal.

The repository now finalizes the claimed `key_background_jobs` row and matching `key_background_job_attempts` row in the same caller-owned transaction for every terminal execution status. The queue attempt outcome is `succeeded` because the orchestration message was consumed and its terminal business/runtime outcome is recorded on the workflow execution itself; this does not mean the workflow business outcome succeeded. A nonterminal execution must not return the handler-owned completion marker.

The worker's existing `{ queueJobCompleted: true }` handshake remains the only way for a specialized handler to suppress generic completion after this atomic transaction commits. If the transaction rolls back, the marker is never returned and ordinary worker error/retry handling remains in control.


### Minimum-event-age is a wait gate, not a false predicate (2026-12-12)

- The pure condition evaluator now returns `not_ready` when `minEventAgeMinutes` has not elapsed. It returns `matched` only after the threshold. Invalid/missing timestamps remain `unknown`.
- This distinction is essential: treating a not-yet-old-enough event as `not_matched` could incorrectly skip the action instead of waiting. No scheduler/wakeup mechanism is implemented; the future handler must persist a waiting state and arrange a durable wake-up using the existing queue before this condition can be operational.


## Durable workflow wake-up contract (2026-12-12)

**Status:** DESIGN_REQUIRED_BEFORE_HANDLER / NO_RUNTIME_WAKEUP_IMPLEMENTED.

Static inspection of the current queue and execution repositories shows that `minEventAgeMinutes` cannot be safely implemented by merely setting the execution to `waiting` and returning from the handler:

- The current worker's generic completion path would mark the running queue job succeeded, while the execution would remain waiting with no future delivery.
- Throwing a retryable error is not equivalent to a scheduled wake-up: retry timing is worker backoff, consumes bounded attempts, and the execution transition plus queue retry are not one atomic domain operation.
- Re-enqueueing with the original `(job_type,idempotency_key)` conflicts with the original execution job; a successor delivery needs a deterministic, distinct wake generation.
- The current execution lease is bound to the exact claimed queue job and attempt. A successor must acquire a fresh lease and re-read the execution revision; the prior lease must never be reused.

### Required atomic resume operation

Before registering `crm.workflow.execute.v1`, add one repository-owned transaction operation that:

1. Locks and validates the current queue lease, attempt generation, execution identity and expected revision.
2. Persists the condition step as `waiting` with its `not_ready` result and advances the execution to `waiting` under the same transaction.
3. Creates a successor `crm.workflow.execute.v1` job in the existing `key_background_jobs` queue, with `run_at` set from a PostgreSQL-derived timestamp plus the remaining event-age interval.
4. Uses a deterministic idempotency key scoped to execution and monotonically increasing wake generation; payload repeats only immutable execution identity and plan fingerprint.
5. Completes the current queue job and current attempt in that same transaction, so generic worker completion is suppressed only after commit.
6. On successor delivery, atomically returns execution to `queued`, moves the waiting step back to `pending`, and increments revisions/audit before the next claim. It must tolerate duplicate successor delivery without creating a second active wake-up.

The wake generation must be durable and concurrency-safe. Prefer a narrowly scoped column or dedicated wake receipt with a unique constraint over deriving generation from wall-clock time, worker attempt count, or mutable payload. Do not create a second queue or a separate scheduler process.

### Other runtime gates

- Trigger step may complete only after validating the persisted execution's immutable trigger occurrence/source-event identity against the pinned plan; it is not a second trigger dispatch.
- Condition result and step transition must be persisted atomically. `not_matched` must skip the remaining action path and terminally complete the execution as `skipped`; `unknown` must fail closed with a stable failure code.
- The current graph compiler permits only a single terminal action. The action step must remain blocked until a concrete adapter is registered and matches the immutable execution snapshot. No placeholder success path.
- A handler-owned terminal path must return `{ queueJobCompleted: true }` only after the repository transaction has committed both the workflow terminal state and queue attempt completion.

### Implementation sequence

1. Add the durable wake-generation schema/constraint and repository transaction contract.
2. Add focused static acceptance assertions for duplicate wake-up, stale lease, successor claim, rollback and revision fencing (source only; do not run tests/Actions under current owner instruction).
3. Implement trigger and condition step orchestration using caller-owned transactions and refreshed leases.
4. Register the handler only after all terminal, waiting, blocked and failure paths have a single atomic completion owner.
5. Keep action dispatch disabled until a concrete reviewed adapter and trusted runtime configuration exist.

No handler registration, scheduler, queue, migration execution, tests, Actions or deployment is included in this design increment.


### Additional repository fence discovered during wake-up design

The current `lockCurrentLease` implementation additionally requires `key_crm_workflow_executions.initial_job_id = lease.jobId`. Therefore merely inserting a successor queue row with the same execution payload will still be rejected, even if the worker has a valid fresh queue lease.

The wake-up implementation must replace this initial-job-only check with a durable delivery authorization check:

- The original `initial_job_id` remains immutable and continues to identify the first delivery.
- A successor delivery is accepted only when its job ID is present in a durable, execution-bound wake receipt created in the same transaction as the waiting transition and successor enqueue.
- The receipt binds execution ID/key, wake generation, queue job ID, plan fingerprint, scheduled timestamp and lifecycle state; unique constraints prevent two active receipts for one execution generation or one queue job from authorizing multiple executions.
- `lockCurrentLease` validates the claimed job against either the immutable initial delivery or exactly one active wake receipt, then applies the existing worker/attempt/expiry/payload/revision fencing. Payload identity alone is insufficient authorization.
- Consuming a wake receipt and reactivating the waiting step must be atomic. A duplicate delivery must not reopen an already consumed receipt or claim a second step.

This is a required code-level change, not an optional optimization. Until it is implemented, successor jobs cannot safely resume an existing execution.


### Wake Receipt persistence foundation delivered (2026-12-12)

Migration 052 and `crm-workflow-wake-receipt-contract.mjs` now define the durable authorization record and deterministic wake-generation identity. The receipt binds exact execution ID/key, generation, successor queue job ID, plan fingerprint and scheduled time. Unique constraints prevent duplicate generations/jobs and more than one active scheduled wake per execution. The receipt ledger is immutable except for the one-way scheduled→consumed/cancelled lifecycle.

This is deliberately not yet a working resume path: `lockCurrentLease` still authorizes only `initial_job_id`; no repository method yet creates or consumes receipts, enqueues successor jobs, or reactivates waiting steps. Migration 052 is not applied. Handler remains unregistered.


### Successor delivery lease authorization — first repository integration slice (2026-12-12)

- `lockCurrentLease` now accepts a non-initial queue job only when an exact wake receipt exists for the same execution and queue job, and the receipt matcher confirms execution ID/key, wake generation, plan fingerprint, job type and payload binding.
- The receipt row is locked in the caller-owned transaction before authorization is returned. The original `initial_job_id` remains immutable. Payload-only successor authorization is rejected.
- A consumed receipt remains bound to its exact queue delivery so a retry of that same queue row can resume under a fresh queue attempt; cancelled or mismatched receipts fail closed. Queue attempt/worker/expiry/revision fencing remains unchanged.
- This closes the initial-job-only lease authorization gap, but is not yet a wake-up runtime: no method yet schedules the successor, inserts its receipt, consumes it while reactivating a waiting step, or atomically finalizes the predecessor attempt. No handler is registered. Migration 052 is not applied; tests and Actions were not run.


### Atomic wake scheduling and resume repository operations (2026-12-12)

Implemented two caller-transaction-owned repository operations:

- `scheduleWake` accepts only a currently running condition step whose single predicate is `minEventAgeMinutes`. It re-evaluates the condition against the immutable source snapshot and PostgreSQL timestamps; only `not_ready` can schedule. The due timestamp is derived in PostgreSQL from the canonical audit event timestamp and threshold.
- Under the locked execution row, it allocates the next durable wake generation, enqueues a distinct successor `crm.workflow.execute.v1` job through the existing queue repository, inserts the exact wake receipt, moves the condition step and execution to `waiting`, and finalizes the predecessor queue row plus attempt in the same transaction.
- `resumeWake` requires the exact scheduled receipt on the claimed successor job, consumes it, reactivates exactly the waiting condition step for that generation, and moves the execution to `queued` with revision/audit updates in one transaction. It returns a refreshed lease for the same queue delivery.
- The receipt matcher also binds `workflowVersionId`. Consumed receipts remain valid only as authorization for that exact queue row, allowing the same logical delivery to recover after a worker lease expires without consuming the receipt twice.

**Still gated:** no worker handler calls these operations; no `crm.workflow.execute.v1` handler is registered. Migration 052 remains unapplied. Trigger/condition orchestration beyond the wait gate, not-matched skip path, unknown/error terminal paths, and handler-level commit-before-completion-marker integration still need implementation. Tests and Actions were not run.

## Queue-attempt recovery of an already-running step — required before handler registration

A further failure-path review found a separate recovery gap from wake-receipt consumption. `claimNextStep` currently selects only `pending` steps. If a worker commits a step claim (step becomes `running`) and then loses its queue lease before persisting the step result, a later attempt of the same queue delivery can acquire a fresh queue lease but cannot reclaim or resume that running step. The execution remains nonterminal and the claim query reports no eligible pending step.

The handler must not paper over this with a blind status reset. Before registration, the repository needs an explicit lease-fenced running-step recovery contract:

- A new queue attempt may resume only a running step belonging to the same execution and current queue delivery, after the current queue row has been claimed under a new attempt generation and the old lease is no longer valid.
- The repository must lock the execution and step, verify the expected execution revision, and return the existing step identity/config/result/effect key without silently incrementing or resetting its state.
- Trigger and condition steps can be re-evaluated from immutable execution evidence; their persistence still uses a fresh revision and current lease.
- Action steps are different: if a durable effect is `dispatching` or `unknown`, the handler must not invoke the adapter again. It must resume through effect-state inspection and signed reconciliation gates. Only a durable `prepared` effect may enter the reviewed dispatch path.
- A queue retry after a step claim must not create a second logical step or bypass action-effect fencing.

Until this is implemented, even the new idempotent `resumeWake` recovery only covers the interval between wake-resume commit and step claim. It does not cover crashes after a step has entered `running`. Handler registration remains blocked. Tests/Actions remain disabled by instruction.

## Running-step claim fencing — implementation increment (2026-12-12)

Implemented migration `053_crm_workflow_step_claim_fencing.sql` and repository claim ownership:

- Every newly claimed step stores the exact `claimed_job_id`, queue `claimed_attempt_number` and `claimed_worker_id`.
- A running trigger/condition step may be reclaimed only by a strictly newer attempt of the same queue job, after the current queue lease is validated and execution/step rows are locked.
- Recovery preserves the step's `running` status, immutable identity, result, error and effect key. It advances step and execution revisions, updates the claim tuple and appends an audit event. It does not reset or duplicate the step.
- Same-attempt duplicate claims are rejected. Legacy running rows without claim provenance fail closed rather than being guessed/reassigned.
- Action-step recovery remains deliberately blocked with `workflow_action_step_recovery_requires_reconciliation`: the action-effect repository still has an initial-job-only lease check and must be aligned with successor wake receipts before any action recovery/redispatch can be safe.

**Important remaining gates:** migration 053 is source-only and unapplied; tests/Actions were not run. The workflow handler remains unregistered. Trigger/condition re-evaluation and atomic step-result persistence still need orchestration. Action recovery requires the effect repository to accept the same receipt-authorized successor lease and to branch strictly by durable effect status (dispatching/unknown must never redispatch).

## Current-main reconciliation — 2026-12-24

The original branch and PR #151 labels are historical. The current source state retains the durable workflow execution, wake-receipt, step-claim and action-effect repository foundations, but the runtime gate remains closed:

- The current active Event Core migration manifest remains 001–025. Workflow migration 053 is preserved under sql/deferred/pr151/ and is not active or applied.
- The worker remains a generic queue consumer; the registered handlers are system.noop.v1 and calendar.meeting_reminder.v1. No crm.workflow.execute.v1 handler is registered. Do not register a success-shaped placeholder.
- Durable wake scheduling/resume and successor-lease fencing are source-level foundations. Trigger/condition re-evaluation, atomic step-result orchestration, safe action-effect recovery/redispatch and provider adapter execution remain incomplete gates.
- Action recovery remains blocked until the effect repository accepts the receipt-authorized successor lease and branches strictly by durable effect status. Unknown/dispatching outcomes must not be redispatched.
- The workflow source modules and tests are present in main, but tests/Actions were not run; no PostgreSQL migration, worker, browser, provider, KMS, runtime or deployment acceptance is claimed.

**Disposition:** KEEP as the bounded workflow runtime design. It remains a design/implementation gate reference, not permission to register a handler or activate migration 053.