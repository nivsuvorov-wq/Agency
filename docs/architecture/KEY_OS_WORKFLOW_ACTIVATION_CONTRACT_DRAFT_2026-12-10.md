# KEY OS — Workflow Activation Contract (Draft)

**Дата:** 2026-12-10  
**Статус:** ACTIVATION CONTRACT DRAFT / OWNER POLICY REQUIRED / NO RUNTIME  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Purpose

Activation connects immutable workflow versions to future trigger processing. It must not mutate a version snapshot, rewrite a compiled plan, or alter an execution that has already pinned its version.

The contract separates:
- immutable version creation;
- an activation decision and its audit history;
- deterministic version selection for a new trigger occurrence;
- execution creation pinned to the selected immutable version.

Event Core remains the only canonical owner. Local Admin is a client and must not choose an authoritative version or write activation state directly.

This draft defines safety invariants and repository boundaries. It does not choose the agency's publication, approval, role, or rollout policy.

## 2. Current-state constraints

The existing legacy workflow model has a mutable `enabled` flag and integer `version`. It is not equivalent to an immutable graph version plus activation history.

The new pure version contract creates a canonical graph/compiled-plan artifact, but no persistence or activation implementation exists yet.

The execution contract pins `workflowVersionId` and plan fingerprint. Therefore, a trigger consumer must resolve a specific immutable version before creating an execution. It must never resolve the workflow's "latest" version again while resuming an existing execution.

No automatic event consumer, workflow worker handler, protected activation route, or complete fine-grained action permission model has been established by the inspected code. Existing queue and scheduler infrastructure must be reused; do not create a second activation scheduler or queue.

## 3. Activation is an append-only decision, not a mutable version property

Do not add `active: true` to an immutable version snapshot.

The conceptual model is an append-only activation decision record associated with:
- workflow ID;
- immutable workflow version ID (nullable only if an explicit deactivation/no-target decision is approved);
- decision ID;
- activation-scope identity;
- expected and resulting activation revision;
- trusted actor identity and actor kind;
- decision type and policy version;
- effective-time semantics, only if scheduling is approved;
- idempotency identity;
- audit metadata and recorded-at timestamp.

The currently effective activation state may be projected from decision history or held in a concurrency-safe pointer/cache. Such a projection is derived state, not the audit source of truth.

Whether the agency needs one active version per workflow, multiple active versions by trigger/scope, staged rollout, scheduled activation, or no activation until manual publish is an OWNER DECISION. No scope cardinality is assumed by this draft.

## 4. Decision command boundary

A future Event Core command should carry:
- workflow ID;
- immutable target version ID (or an explicit no-target intent if approved);
- expected activation revision;
- idempotency key;
- optional policy-approved activation scope;
- trusted principal resolved by Event Core, never a caller-supplied actor ID.

The server must load and integrity-check the target immutable version. It must verify that the version belongs to the workflow and is eligible under the approved publication policy.

The client cannot set:
- actor identity or actor kind;
- resulting activation revision;
- audit timestamp;
- policy version;
- effective activation status;
- authorization outcome.

Idempotency rules:
- exact replay returns the original decision;
- reuse of the same key with a different semantic payload returns conflict;
- stale expected revision for a new decision returns conflict;
- a replay of a previously committed decision remains replay-safe even after the activation revision advances.

Authorization and activation policy checks must be evaluated on the server. The exact ordering of replay lookup vs authorization must follow the approved security policy; an idempotency replay must not disclose a decision to a principal who is no longer authorized to read it.

## 5. Concurrency and atomicity

Activation must serialize conflicting decisions within the approved activation scope.

A future transaction must:
1. Resolve idempotency safely.
2. Lock the canonical activation-scope row (or use an equivalent serializable concurrency primitive).
3. Re-read current activation revision and policy state.
4. Verify expected revision for a new decision.
5. Verify target version ownership, snapshot integrity, and policy eligibility.
6. Apply the decision to the derived current-state projection, if one is maintained.
7. Append the immutable activation decision and audit record.
8. Commit atomically.

The scope lock and revision are essential: two concurrent activation requests must not both believe they replaced the same prior version. Database constraints must enforce the selected cardinality once the owner chooses it.

Do not use process-local mutexes as the concurrency guarantee. Do not rely on a stale cache or UI state to decide the active version.

## 6. Version selection for a new trigger

A future Event Core resolver should accept a normalized trigger occurrence and trusted scope and return either:
- one eligible immutable version reference with its verified snapshot; or
- a typed non-selection result (no active version, ambiguous activation, disabled workflow, unsupported trigger, incompatible plan, or policy denial).

The resolver must not silently choose:
- the newest version number;
- the most recently edited draft;
- an arbitrary row when multiple candidates match;
- a version based only on client-supplied workflow/version fields.

Selection rules:
- resolve activation state using the approved scope and effective-time policy;
- verify workflow and version relationship;
- verify the graph/plan fingerprints and compiler/registry compatibility;
- verify trigger type is registered and matches the immutable plan's trigger;
- return the exact immutable version ID and plan fingerprint;
- preserve enough resolution metadata for diagnostics and audit without copying sensitive event payloads.

If the policy permits exactly one active version, zero matches means no execution and more than one match is a consistency error. If policy later allows weighted/staged/multi-scope routing, selection must be deterministic and explicitly versioned. This draft does not choose either policy.

## 7. Activation vs execution atomic boundary

The critical race is a trigger occurrence arriving while activation changes.

The system must define a linearization point for version selection. The recommended safety contract is:
- activation decision and trigger-to-version resolution both serialize through the same activation scope/revision boundary;
- the selected immutable version ID is pinned into the execution in the same transaction that inserts the execution and enqueues its first queue job;
- once execution creation commits, later activation changes do not alter that execution.

If selection and execution insertion cannot share a transaction, a durable resolution record must pin the selected version and have explicit expiry/revalidation semantics. A transient in-memory result is not sufficient.

The queue payload should continue to contain a minimal execution reference, not a second mutable workflow definition. Workers load the pinned execution/plan and never resolve "current active version" during retries or continuation.


### Historical compiler compatibility gate

The current `normalizeWorkflowVersionArtifact()` recompiles using the currently loaded graph validator/compiler and current registries. It does not yet prove that a stored historical version can be validated or executed after registry/compiler evolution. The current version artifact stores a registry fingerprint but not the complete historical registry manifest or immutable compiler artifact reference.

Accordingly, activation and execution resolution must not treat a successful current-version recompile as proof of historical compatibility. Before activation can select historical versions, the version repository needs immutable registry/compiler artifacts or version-addressable compatibility adapters, independent graph/plan fingerprint verification, and fail-closed behavior when the required historical artifact is unavailable. Never silently recompile a pinned version with the latest compiler.

## 8. Deactivation, rollback, and emergency stop

These behaviors are intentionally unresolved:
- whether deactivation means no new executions or also cancellation of queued executions;
- whether in-flight executions continue, pause, or cancel;
- whether queued-but-not-started jobs are drained or invalidated;
- whether rollback reactivates an older immutable version or creates a new version;
- whether emergency stop bypasses normal approval;
- whether a global kill switch exists and who may use it.

Safety baseline: an activation change alone must not mutate or silently cancel existing executions. Any cancellation/pause policy requires a separate explicit command, authorization, audit event and state transition contract.

## 9. Authorization and audit

Activation capabilities must be modeled separately from generic manager role:
- view activation history;
- create immutable version;
- publish/approve version;
- activate/deactivate within a scope;
- emergency stop;
- view execution diagnostics.

These are capability categories, not an approved role matrix. Role mapping, dual approval, separation of duties and self-approval policy remain owner decisions.

Trusted actor identity is resolved by Event Core. A worker/service principal must not be impersonated as a human actor. Existing `key_audit_events.actor_id` requires a user FK and does not by itself establish service identity; a dedicated execution/activation event ledger or formal service-actor extension needs separate design and retention approval.

All activation decisions require an atomic, append-only audit record. Failed attempts may be security-logged separately, but must not be represented as committed activation decisions.

Protected HTTP route wiring, trusted principal contract, fine-grained authorization, CSRF/Origin controls and audit policy remain release gates.

## 10. Cache and read consistency

Activation cache entries must include:
- workflow and activation scope identity;
- activation revision;
- policy version;
- selected immutable version ID;
- relevant compiler/registry compatibility state.

A committed activation revision invalidates or supersedes older cache entries. Cache is never the source of truth and must not allow stale selection beyond an approved consistency window.

For correctness-critical trigger processing, read-through to canonical Event Core state or a revision-checked cache is required. If a stale revision is detected during execution creation, retry selection under the new revision; do not silently pin the stale version.

Activation history reads must be bounded and authorized. Derived current-state views should expose the decision/version provenance and revision used.

## 11. Failure behavior

Typed outcomes should distinguish:
- `workflow_not_found`;
- `workflow_version_not_found`;
- `workflow_version_workflow_mismatch`;
- `workflow_version_integrity_failed`;
- `workflow_version_not_eligible`;
- `activation_revision_conflict`;
- `activation_scope_ambiguous`;
- `no_active_workflow_version`;
- `workflow_trigger_not_supported`;
- `workflow_plan_incompatible`;
- `activation_policy_denied`;
- `activation_idempotency_conflict`.

Do not convert missing or ambiguous activation into "latest version". Do not enqueue an execution when selection is ambiguous or denied. Errors returned to clients must be safe and must not expose raw database exceptions or sensitive workflow configuration.

## 12. Acceptance matrix

Pure contract tests:
- activation decision rejects unknown fields and caller-supplied actor/audit fields;
- immutable target version identity is required;
- same semantic decision canonicalizes to same decision fingerprint;
- idempotency key cannot be reused with changed payload;
- expected revision is a non-negative safe integer;
- resolver refuses ambiguous/no-target inputs rather than choosing latest;
- selected version trigger and plan fingerprints must match;
- execution pin remains stable after a later activation decision.

PostgreSQL integration tests:
- concurrent activation decisions serialize and produce monotonic revisions;
- stale revision conflicts without partial writes;
- exact idempotent retry returns the committed decision;
- changed payload under same key conflicts;
- activation audit and state projection commit atomically;
- activation vs trigger selection race produces one well-defined linearized version;
- execution creation pins the selected version and enqueues atomically;
- retries/continuations retain pinned version after activation changes;
- cache invalidation/revision checks prevent stale activation selection;
- role/grant tests prove immutable history and least-privilege access.

Mocks alone cannot prove row locking, transaction isolation, uniqueness or atomicity.

## 13. Owner decisions required before implementation

1. Activation scope: per workflow, per trigger type, per team/role, or another explicitly bounded dimension.
2. Cardinality: exactly one active version per scope vs multiple versions and deterministic routing.
3. Whether a version must be published/approved before activation.
4. Activation permissions, approval/dual approval and self-approval rules.
5. Effective-time scheduling and timezone semantics.
6. Deactivation behavior for queued and in-flight executions.
7. Rollback and emergency-stop semantics.
8. Trigger occurrence semantics when a new version is activated: existing event replay, future events only, or an approved replay window.
9. Cache consistency and maximum permitted staleness.
10. Audit actor model, retention and legal/operational review.
11. Legacy `enabled` mapping and cutover policy.
12. Database scope keys, constraints, indexes and transaction isolation.

## 14. Explicit non-goals

This draft does not:
- pick one or multiple active versions;
- define a role-to-capability matrix;
- create activation statuses or publish semantics in code;
- add SQL, migrations, triggers, grants, repository I/O or HTTP routes;
- connect event ingestion to a workflow worker;
- enqueue real workflow executions;
- change legacy `enabled` behavior;
- enable production automation.

**Status:** `CONTRACT_DRAFT / OWNER_POLICY_REQUIRED / NO_RUNTIME / INTERNAL_ONLY`.

## Current-main provenance note — 2026-12-24

The `INTERNAL_ONLY` token above is the original document's product/release label, not current repository visibility. The repository is `PUBLIC`; the product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This contract remains a policy/activation draft: it does not select an activation policy, create active schema, compose a repository, register a dispatcher/worker or authorize workflow execution. Current activation repository source is present, but migration 042 remains deferred outside active manifest 001–025 and the repository is not composed in the first-slice runtime. Use Release Control, Main Implementation Catalog and Source Manifest for current-main status. No tests, database, migrations or runtime were executed.
