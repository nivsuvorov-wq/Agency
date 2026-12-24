# KEY OS Workflow Activation Repository Contract

**Current-main status (2026-12-24):** activation repository source is present in Event Core, but its migration 042 is under `sql/deferred/pr151/` and is not in the active 001–025 manifest. PostgreSQL acceptance is authored / NOT_RUN; the repository is not composed into the first-slice runtime and no workflow dispatcher/worker activates or executes it. Keep as source/design provenance, not an operational activation capability. Repository is PUBLIC; product is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The original INTERNAL ONLY label is historical.

## 1. Purpose

Activation selects exactly one immutable version for one workflow. It is not a workflow-definition edit and does not mutate an immutable version snapshot.

The legacy `key_crm_workflows.enabled` field is not read or changed by this repository. No existing workflow runtime is switched to the new activation projection.

## 2. State model

Two tables intentionally separate the current projection from the decision ledger:

- `key_crm_workflow_activation_state`: at most one current active version per workflow, activation revision, last decision ID and updater.
- `key_crm_workflow_activation_events`: append-only activate/deactivate decisions with a monotonically increasing per-workflow revision, actor, idempotency key and request fingerprint.

The state row may be absent, meaning activation revision zero and no active version. A deactivation creates/updates a state row with a null active version. An activation history row for a deactivation has a null version reference.

Composite foreign keys bind every selected version to the same workflow. The database therefore rejects cross-workflow version references even if application validation is bypassed.

## 3. Command contract

`buildWorkflowActivationCommand()` accepts only:
- `workflowId`;
- `operation` (`activate` or `deactivate`);
- `workflowVersionId` for activation and no version for deactivation;
- `expectedRevision`;
- `idempotencyKey`;
- trusted `actorId`.

Unknown lifecycle, caller-authority, execution and legacy-enabled fields are rejected. Revisions must be nonnegative safe integers; IDs are UUIDs; idempotency keys are bounded.

## 4. Transaction and concurrency contract

`setActivation()` requires a caller-owned transaction client. It:
1. locks the canonical workflow row;
2. resolves the workflow-scoped idempotency key before revision comparison;
3. returns the original decision for an exact replay, or rejects a changed request fingerprint;
4. checks that the supplied actor UUID maps to an active user row for a new decision; this is identity/lifecycle integrity, not authentication or action-capability authorization. A future route/service must derive the ID from the trusted server principal and enforce the approved D-05 capability policy before calling this repository;
5. for activation, loads and verifies the immutable version artifact and confirms workflow ownership;
6. initializes/locks the activation projection;
7. compares the expected activation revision;
8. appends the immutable decision event;
9. updates the current projection;
10. appends the canonical audit event in the same transaction.

The request fingerprint binds workflow, operation, selected version, actor and expected revision. The workflow-row lock serializes concurrent writers, including the first state-row creation. The unique event constraints remain a database backstop.

## 5. Read contract

- `getActivationState()` returns the current projection or an explicit revision-zero/no-active default.
- `listActiveVersionsForTrigger()` returns bounded, planner-compatible `selected` resolution records for active version snapshots whose graph trigger matches the requested trigger type. Every returned snapshot is revalidated by the Workflow Version Repository against the currently installed compiler and registry. Incompatibility fails closed; if more rows exist than the requested bound, the method errors instead of silently truncating the match set.

This list is a set of independently active workflows for one event type; it does not select one workflow globally. Each item matches the pure Dispatch Planner activation-resolution contract and can be passed directly to it. The dispatcher must isolate per-workflow failures.

## 6. Persistence and audit

Migration: `042_crm_workflow_activation.sql`.

Activation history rejects UPDATE, DELETE and TRUNCATE at the database trigger layer. The current projection is intentionally mutable for repository updates, but database triggers reject DELETE and TRUNCATE so a current-state row cannot be silently erased. Trigger-scoped lookup returns records shaped exactly for the pure Dispatch Planner and fails instead of silently truncating when its bound is exceeded. Each new decision writes `workflow.version.activated` or `workflow.version.deactivated` to `key_audit_events`.

## 7. Acceptance coverage

PostgreSQL assertions cover:
- migration idempotency;
- activation, version switch and deactivation;
- exact replay and changed-payload/revision idempotency conflicts;
- stale activation revision;
- missing and cross-workflow version rejection;
- current-state projection;
- append-only event enforcement and projection delete/truncate protection;
- audit atomicity;
- rollback of event, projection and audit together;
- competing activations at the same expected revision.

The assertions are wired into the guarded disposable PostgreSQL acceptance suite. They are added but have not been executed in this environment. No production migration is applied.

## 8. Explicit non-goals

This implementation does not:
- authenticate callers or decide D-05 role/action capabilities; the caller must supply a trusted principal-derived actor ID after authorization;
- edit workflow drafts or synchronize editor revisions;
- auto-activate a newly created version;
- read or migrate legacy `enabled` state;
- start a dispatcher, poller, execution worker or action side effect;
- guarantee historical compiler/registry compatibility across releases;
- change production schema or production data.

**Status:** `SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_LEGACY_BRIDGE / NO_DISPATCH_RUNTIME / INTERNAL_ONLY`.
