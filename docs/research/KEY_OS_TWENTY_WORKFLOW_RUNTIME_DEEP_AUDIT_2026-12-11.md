# KEY OS — Twenty Workflow Runtime Deep Audit

**Date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**Twenty source snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`  
**KEY OS reviewed PR:** #151 (Draft/Open at review)  
**Scope:** read-only code-level comparison of Twenty workflow runner/executor/trigger/actions/recovery against KEY OS workflow contracts, queue, worker and migrations 031–053. No code implementation, tests, database migrations, runtime or deployment validation were performed.

## 1. Executive conclusion

The KEY OS workflow area has **substantial persistence and safety contracts, but not a connected general-purpose execution runtime**.

This distinction is the most important result of this audit:

- Twenty has a complete execution path: trigger dispatch → persisted run → queue → runner → step executor → registered action → persisted step result/log → next step/wait/retry → terminal run state, plus stale-run recovery.
- KEY OS has definitions, validation, compilation, version/activation/trigger outbox, durable execution/step/effect/wake-receipt persistence and a generic background queue. However, the reviewed worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; it does not register a workflow-execution handler. The execution repository explicitly describes itself as creating durable queued records only and not running jobs. Migration 045 says no worker is registered; migration 052 says successor-delivery scheduling/resume wiring is a later step.
- Therefore KEY OS must not be described as having a functioning general workflow engine merely because the data model and contracts exist.
- The provider-effect ledger, registry pinning, lease fencing and reconciliation safeguards are sophisticated relative to the absence of a real workflow handler/provider adapter. Keep safety contracts where needed, but freeze additional generic runtime and cryptographic-control-plane work.

**Recommendation:** build no more generic workflow infrastructure now. First decide and implement the smallest real agency automation end-to-end, using the existing queue and repositories. Prove internal actions before introducing external provider execution. Do not copy Twenty's full feature set.

## 2. Twenty execution architecture observed in source

### 2.1 Trigger and run creation

Relevant source:
- `workflow-trigger/jobs/workflow-trigger.job.ts`
- `workflow-runner/services/core-workflow-runner.service.ts`

Observed behavior:
1. Trigger job resolves the workflow version in its workspace.
2. It verifies the version belongs to the expected workflow and is ACTIVE.
3. It passes the source payload and actor metadata to the core runner.
4. The runner resolves the workflow/version/trigger/steps and creates a persisted run in ENQUEUED state, pinning the selected version and trigger payload.
5. The runner submits a run job to the workflow queue.
6. Queue submission failure is reflected in the persisted run as FAILED.

This separation prevents the trigger event handler from executing a long workflow inline.

### 2.2 Runner and executor

Relevant source:
- `workflow-runner/jobs/run-workflow.job.ts`
- `workflow-executor/workspace-services/workflow-executor.workspace-service.ts`
- `workflow-executor/factories/workflow-action.factory.ts`

Observed behavior:
- Run job loads persisted state and starts only ENQUEUED runs.
- It resolves the workflow version and uses the persisted run snapshot for trigger and steps.
- Executor resolves each step by ID, checks whether it should execute/skip/fail safely, and dispatches through an action factory.
- Step state is tracked independently; the executor handles branching and iterator continuation.
- Long execution chains are split into additional jobs after a bounded number of steps.
- Workflow run terminal state is computed from all step states, not inferred from the last action alone.

### 2.3 Action contract and context

Relevant source:
- `workflow-executor/interfaces/workflow-action.interface.ts`
- `workflow-executor/services/workflow-execution-context.service.ts`
- action files under `workflow-executor/workflow-actions/`

The action contract is deliberately small: an action receives a run/step/context envelope and returns a structured result. The important engineering value is not the interface itself but the surrounding guarantees:

- the execution context resolves the persisted run, workspace and workflow application;
- manually initiated runs can execute under the initiating member's auth context;
- system/application-triggered runs use an application auth context;
- role permissions are checked before the action proceeds;
- application boundaries are checked before a workflow can target another application;
- record actions reuse the CRM record CRUD service and metadata validation rather than writing arbitrary tables;
- HTTP actions reuse the common tool layer and record step logs;
- logic functions are exposed as actions only when their metadata explicitly enables workflow triggering.

### 2.4 Branches, wait, retry and recovery

Relevant source:
- `workflow-executor/workflow-actions/if-else/if-else.workflow-action.ts`
- `workflow-executor/workflow-actions/delay/delay.workflow-action.ts`
- `workflow-runner/workflow-run-queue/jobs/workflow-handle-staled-runs.job.ts`
- `workflow-runner/workflow-runner/services/core-workflow-runner.service.ts`

Observed:
- if/else resolves input variables and filter groups, then returns a matching branch;
- delay returns a durable wait instruction with a resume time; it does not hold a process open sleeping;
- retries are step-aware and scheduled through the queue;
- the stale-run monitor distinguishes a lost queued job from a long-running job and avoids blindly finalizing a run that may still be executing;
- awaited steps are claimed before their output is applied, preventing duplicate queue delivery from applying the same awaited result twice.

### 2.5 Logs and operational controls

Relevant source:
- `workflow-runner/workflow-run/workflow-run-step-log.workspace-service.ts`
- `workflow-runner/workflow-run-queue/workspace-services/workflow-handle-staled-runs.workspace-service.ts`

Step logs are bounded (256 KB in the reviewed implementation). Log persistence failure is treated as observability failure, not automatically as action failure. Stale and stuck runs are monitored separately; the reviewed code includes false-positive handling.

## 3. KEY OS source-level findings

### 3.1 Definition and graph limits

Relevant source:
- `crm-workflow-definition-contract.mjs`
- `crm-workflow-graph-validator.mjs`
- `crm-workflow-graph-compiler.mjs`

Current registries:
- triggers: `lead.created.manual`, `lead.assigned`, `lead.reassigned`, `interaction.recorded`, `task.created`;
- actions: `notify_manager`, `notify_assignee`;
- conditions: `source`, `channel`, `status`, `minEventAgeMinutes`.

Current graph contract is deliberately narrow:
- schema version 1;
- node types are trigger, condition and action;
- exactly one trigger and exactly one action;
- every non-terminal node has exactly one outgoing edge;
- action is terminal;
- no branching, loop or multi-action graph;
- compiler emits a deterministic linear plan and fingerprints the source graph and enabled registry.

This is not equivalent to Twenty's graph semantics. The current validator's single-outgoing-edge rule means an if/else graph cannot be represented, even though the condition node exists.

### 3.2 Queue and worker

Relevant source:
- `background-job-repository.mjs`
- `background-worker.mjs`
- `job-scheduler.mjs`
- `crm-workflow-execution-repository.mjs`

The general queue already supports:
- idempotent enqueue;
- job payload versioning and size limits;
- priority and run-at scheduling;
- `FOR UPDATE SKIP LOCKED` claiming;
- worker leases and heartbeats;
- bounded attempts and retry/dead states;
- expired-lease recovery;
- per-attempt records;
- correlation IDs.

But the worker handler map currently contains only:
- `system.noop.v1`;
- `calendar.meeting_reminder.v1`.

There is no `crm.workflow.execute.v1` handler in the reviewed worker. Unknown handlers are marked permanently failed.

### 3.3 Durable workflow persistence is not an executor

Relevant source:
- `crm-workflow-execution-repository.mjs`
- `crm-workflow-action-effect-repository.mjs`
- `crm-workflow-action-executor-contract.mjs`
- migrations 043, 045, 047–053.

The execution repository's own contract says it persists one logical trigger execution and its initial queue handoff, and does not run jobs. The step repository schema stores immutable step identity and mutable status. The effect ledger records provider request identity and outcomes, but its migration explicitly says it records intent/evidence only and never invokes a provider.

Migration-level comments are explicit:
- 045: no worker is registered by the migration;
- 052: wake receipts are a persistence contract only; scheduling/resume wiring is later;
- 053: step claims are bound to queue delivery attempts, while action recovery remains gated by reconciliation.

The effect ledger is carefully designed:
- `prepared → dispatching → succeeded / failed / unknown`;
- immutable request identity and fingerprints;
- provider capability and registry snapshot pinning;
- lease/revision fencing;
- no blind retry when the provider result is unknown;
- explicit evidence-based reconciliation.

These are valuable safeguards for a future external provider action, but do not constitute provider execution or a workflow runner.

### 3.4 Missing end-to-end pieces

At the reviewed source snapshot, the following are not established:
1. a registered queue handler for `crm.workflow.execute.v1`;
2. a runner that claims a persisted execution and step, interprets the pinned plan and advances state;
3. a dispatcher that connects the enabled trigger registry to workflow activation/version and execution creation end-to-end;
4. an internal action handler that invokes existing notification/task/domain services and persists step outcomes;
5. successor-job scheduling and resume for waiting executions;
6. an operational reconciliation worker/process for uncertain provider effects;
7. tests demonstrating a full trigger-to-terminal-run lifecycle.

This is a source review finding, not a claim that no prototype exists anywhere else in the repository. It applies to the reviewed Event Core files and PR #151 branch snapshot.

## 4. Donor transfer matrix

| Capability | Twenty pattern | KEY OS state | Decision |
|---|---|---|---|
| Trigger dispatch | Validate active version and enqueue a persisted run | Trigger outbox/activation/version contracts exist; full dispatcher-to-runner path not proven | **Adopt the behavioral contract; implement only for selected trigger(s).** |
| Durable run identity | Persist run before queue execution; pin version and trigger payload | Execution identity/version/plan fingerprint and initial job are modeled | **Keep existing KEY OS model; do not duplicate.** |
| Step runner | Load pinned plan, claim step, execute, persist outcome, advance | Step persistence/claim fencing exists; no registered workflow worker | **Highest-priority missing runtime piece if an agency automation is approved.** |
| Action factory/registry | Dispatch typed actions via registered handlers | Registry only exposes two notification action types; no execution adapter wired | **Keep typed allowlist; add only the first needed internal handler.** |
| CRM record CRUD action | Reuse domain CRUD with metadata and permissions | No general workflow CRUD action registered | **Defer until a real process needs it; never use raw SQL from arbitrary workflow config.** |
| If/else | Multiple branches from filter groups | Validator/compiler only support a linear chain | **Defer. Add only if first real process requires a genuine branch.** |
| Iterator/loop | Iteration with bounded execution semantics | Not represented | **Do not port now.** |
| Delay/wait | Persist resume time and enqueue a later wake job | Wake receipt schema exists; scheduling/resume wiring is explicitly later | **Defer. Existing fixed reminders/SLA already cover known use cases.** |
| Retry | Step-aware retry and queue delivery | Generic queue retries exist; workflow-level step retry is not connected | **Use queue retry only for safe internal handler failures; implement step-aware retry only when runner exists.** |
| Step logs | Bounded per-step operational logs | Execution result/error/audit structures exist; full per-step log UX not proven | **Start with structured status/error/timing; do not build a log platform.** |
| Permission context | Actor/application auth and permission checks at action time | Manager/agent principal checks exist in domain repositories; workflow action context not connected | **Mandatory before any action handler. Reuse existing KEY OS authorization functions.** |
| External HTTP/provider action | Shared HTTP tool, logs and provider semantics | Effect ledger/provider pin/reconciliation contracts exist; no registered provider adapter or live KMS | **Do not activate until provider selected; preserve unknown-outcome safety.** |
| Stale-run recovery | Detect lost queue deliveries and stuck runs | Generic queue lease recovery exists; workflow-level run recovery/resume not proven | **Do not build separate sweeper until workflow execution is live and failure modes measured.** |

## 5. What to keep, freeze, defer and validate

### Keep
- workflow definition/version/activation contracts;
- trigger outbox and deterministic plan fingerprints;
- queue idempotency, leases, heartbeats and bounded retry;
- durable execution/step identity and claim fencing;
- provider effect ledger and reconciliation rules as a dormant safety boundary for future integrations;
- append-only audit events.

### Freeze
- additional generic runtime layers;
- more cryptographic key-management/control-plane features;
- additional workflow graph expressiveness;
- new queue, scheduler, event bus or persistence subsystem.

### Defer
- branching, loops, arbitrary record CRUD, code execution, arbitrary HTTP, AI-agent steps;
- generic delay/wait and workflow-level recovery sweeper;
- installable action/plugin platform;
- full Twenty-like workflow builder.

### Validate before any implementation
- identify the first real agency process not already handled by fixed domain behavior;
- specify trigger, authorized actor, action, idempotency key, failure behavior and observable success;
- prove the action cannot duplicate a task/notification or bypass lead/manager permissions;
- confirm whether existing notifications/tasks/policies already solve it more simply.

## 6. Proposed minimum implementation sequence

This is a proposed sequence, not authorization to expand the runtime indiscriminately.

**W0 — Choose one workflow use case**
- Select one agency automation from an observed operational problem.
- Exclude first-response SLA and post-showing recontact: these already have dedicated fixed implementations.
- Write one-page behavior contract: event, conditions, action, actor, idempotency, failure, cancellation and audit.

**W1 — Close the execution loop for a linear internal workflow**
- Add one `crm.workflow.execute.v1` worker handler to the existing worker, not a new worker system.
- Claim and load the persisted execution/plan under the existing lease and revision fence.
- Execute only trigger/condition/one allowlisted internal action.
- Reuse the existing notification/task/domain service and authorization checks.
- Persist step outcome and terminal execution status transactionally where possible.
- Keep the graph linear and action allowlist minimal.
- Add an end-to-end test: trigger → enqueue → claim → execute → persisted success; plus duplicate delivery, stale lease and permanent failure cases.

**W2 — Operational observability and recovery**
- Expose execution status, safe error code, attempt count and timestamps.
- Add only the recovery behavior demonstrated by W1 tests.
- Do not add a separate dashboard before operators need it; an admin list/read view may be enough.

**W3 — Conditional extensions**
- Branching only when a validated business process requires two different paths.
- Delay/wait only when an existing scheduler/reminder cannot meet the need.
- Additional internal actions only when backed by a real use case.
- External provider execution only after provider selection, credentials/KMS decision, adapter registration, idempotency support and reconciliation procedure.

## 7. Immediate implementation decision

**No new workflow code should be added in this slice.** The next project step is to finish the Topnlab domain/API audit and then choose the first cross-donor implementation target from the consolidated gap register. If the selected target is a real automation, W0/W1 above becomes a narrow implementation slice; otherwise workflow remains frozen while we close higher-value domain gaps.

## 8. Verification boundary

This is a static source review against Twenty commit `2742dd438930cf0ebd5e4e971b8d23e93f57dd7c` and KEY OS branch `feature/key-os-workflow-steps-integrated`. No test suite, GitHub Actions, database migration, browser/runtime, live provider, KMS or deployment acceptance was run. PR #151 remains Draft/Open and must not be represented as deployed.
