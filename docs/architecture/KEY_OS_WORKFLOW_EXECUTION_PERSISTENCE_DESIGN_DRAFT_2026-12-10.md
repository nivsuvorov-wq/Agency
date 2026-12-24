# KEY OS — Workflow Execution Persistence Design (Draft)

**Дата:** 2026-12-10  
**Статус:** PERSISTENCE DESIGN DRAFT / OWNER REVIEW REQUIRED / NO MIGRATION  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

> Документ определяет логическую модель хранения и транзакционные требования. Это не утверждённая SQL-схема и не разрешение на миграции, backfill, runtime cutover или обработку реальных execution jobs.

## 1. Цель и границы

Спроектировать persistence для трёх раздельных понятий:
1. **Workflow Version** — неизменяемый опубликованный снимок сценария и compiled plan.
2. **Workflow Execution** — один логический запуск конкретной версии на конкретном trigger occurrence.
3. **Workflow Step Execution** — состояние исполнения конкретного узла pinned plan в рамках запуска.

Event Core остаётся единственным canonical owner этих данных и единственной точкой записи. Local Admin — интерфейсный клиент. Существующие Background Job Queue и Job Scheduler остаются единственной инфраструктурой доставки и отложенного запуска.

Новая persistence-модель не должна менять смысл существующих workflow definitions, audit events, notifications или CRM records без отдельного решения владельца.

## 2. Проверенное текущее состояние

### 2.1 Legacy workflow storage

Миграция `032_crm_workflow_engine.sql` создаёт:
- `key_crm_workflows`: mutable definition, `version` integer, `enabled`, creator/updater и idempotency key;
- `key_crm_workflow_runs`: workflow ID, integer version, `source_event_id` FK на `key_audit_events.id`, статусы только `completed/skipped`, unique `(workflow_id, source_event_id)`;
- `key_crm_workflow_notifications`: notifications, связанные с legacy run.

Миграция `033_crm_workflow_conditions.sql` добавляет JSONB conditions object.

Текущий repository обновляет definition in-place и увеличивает integer version. Исторический immutable graph/plan snapshot не хранится. Legacy process явно запускается через API; новый worker handler не обнаружен.

### 2.2 Existing queue

Миграция `020_background_job_queue.sql` задаёт:
- `key_background_jobs`, unique `(job_type, idempotency_key)`;
- статусы `queued/running/retry_wait/succeeded/dead/cancelled`;
- `attempts`, `max_attempts`, `locked_by`, `locked_until`;
- `key_background_job_attempts`, unique `(job_id, attempt_number)`.

Repository:
- `enqueue()` принимает transaction-scoped `queryable`;
- `claim()` использует `FOR UPDATE SKIP LOCKED` и увеличивает `attempts`;
- heartbeat/complete/fail/recovery управляют lease в queue domain.

Но queue repository пока не предоставляет workflow repository публичный transaction-scoped lease-fence primitive. Это требуется спроектировать до runtime integration; не следует неявно дублировать queue ownership SQL в нескольких repositories.

### 2.3 Audit

`key_audit_events` (migration 005) требует `actor_id` FK на `key_users`. Migration 006 добавляет append-only triggers против UPDATE/DELETE/TRUNCATE.

Это подходит для аудита действий сотрудника, но не определяет service identity для фонового worker. Нельзя записывать фиктивного пользователя или обходить FK ради workflow execution audit.

## 3. Целевая логическая модель

Имена ниже — proposed logical names, не утверждённые имена таблиц.

### 3.1 Workflow identity and versions

**Logical workflow** остаётся одной записью на сценарий. Он хранит стабильную идентичность и lifecycle pointer, но не должен быть вторым изменяемым источником definition content.

**Workflow version** — отдельная immutable запись:
- immutable version ID;
- workflow ID;
- monotonically increasing version number within workflow;
- schema/compiler versions;
- canonical graph snapshot;
- compiled plan snapshot;
- graph, plan and registry fingerprints;
- creation metadata;
- activation/publication metadata only after activation policy is approved.

Proposed uniqueness:
- `(workflow_id, version_number)`;
- immutable version ID primary key;
- one version ID can never be reassigned to another workflow.

Version content is insert-only. Publication/activation lifecycle metadata must not rewrite the graph or compiled plan. If a published version needs correction, create a new version; never patch the old snapshot.

**Open activation question:** draft/published/retired and enabled/disabled are not yet a complete approved state machine. Existing `enabled` must not silently mean “latest version is active”. The system needs an explicit active-version pointer or activation record, with effective time and actor, after owner approval.

### 3.2 Workflow execution

One execution pins exactly one immutable workflow version and one trigger occurrence.

Proposed fields:
- execution primary ID;
- workflow ID and immutable workflow version ID;
- logical execution key (deterministic SHA-256 from the approved identity tuple);
- trigger source kind and source event ID;
- trigger event type and occurred-at snapshot;
- replay generation / replay identity, if replay is approved;
- pinned plan fingerprint;
- execution state and optimistic revision;
- created/started/finished timestamps;
- safe terminal error code, not raw exception or sensitive payload.

For the current trigger implementation, occurrence source is `key_audit_events.id` (BIGINT). The model should keep the source kind explicit so future non-audit event sources do not require pretending all occurrences are audit rows. A current-phase FK can be restricted to audit events; generalized event-source abstraction is a later decision.

Proposed uniqueness:
- `execution_key` unique;
- additionally `(workflow_version_id, source_kind, source_event_id, replay_generation)` unique when the source identity is non-null and replay generation is approved.

The second constraint is a relational backstop against key-builder regressions. Do not use the legacy `(workflow_id, source_event_id)` key for new executions: a new immutable workflow version may intentionally process an occurrence under its own version. Whether that is allowed is an activation/replay policy decision.

### 3.3 Workflow step execution

One row per plan step per execution, including trigger and condition nodes if the execution trace needs to show their evaluation. The terminal action row owns action-effect lifecycle.

Proposed fields:
- execution ID;
- plan step ID and ordinal;
- operation type;
- state and optimistic revision;
- attempt count;
- deterministic step-effect idempotency key;
- started/finished timestamps;
- safe error code;
- bounded, redacted result metadata only where required for diagnostics.

Proposed uniqueness:
- `(execution_id, step_id)`;
- step effect key unique in the chosen scope (prefer global uniqueness if generated as a full execution-scoped hash).

The step row references the immutable plan node by ID/ordinal; it must not become a mutable second copy of action configuration. If a compact config snapshot is stored for query performance, it must be derived from and fingerprint-bound to the immutable plan.

A retry is a new attempt of the same logical step, not a new step identity. If per-attempt diagnostics are needed, add an append-only attempt child record only after retention and payload policy are approved.

### 3.4 Execution event history

Execution/step transitions need durable history separate from mutable current-state rows.

Two options:
- extend `key_audit_events` with a formally approved worker/service actor contract; or
- create a dedicated append-only workflow execution event ledger.

The second option is the safer design boundary until service identity is resolved. Its logical event should include:
- execution ID and optional step ID;
- event type and from/to state;
- actor kind (`user`, `service`, `system`) with exactly one valid actor identity shape;
- queue job ID and claim generation when worker-originated;
- occurred-at timestamp;
- sanitized metadata and safe error code.

No fabricated `key_users` row, no raw exception stack, no credentials, and no unrestricted CRM payload snapshots. Append-only enforcement, role grants, retention and monitoring require separate review. This draft does not choose retention or legal audit policy.

## 4. Identity compatibility gaps to resolve

The current pure Execution Contract validates IDs using a general string pattern. The existing PostgreSQL domain uses UUID primary keys for workflows/users/jobs, while `source_event_id` is BIGINT.

Before persistence code:
1. Decide whether execution ID and workflow version ID are UUIDs at the storage boundary.
2. Decide whether the contract should require UUIDs or the repository maps server-generated UUIDs into the current general string contract.
3. Represent BIGINT source event IDs without JavaScript precision loss (decimal string or safe integer validation); do not parse arbitrary IDs into Number.
4. Define replay generation and whether the same event may execute again after activation/version changes.
5. Ensure execution-key canonicalization exactly matches the unique database identity tuple.

Do not silently treat an opaque string ID as a PostgreSQL UUID or a BIGINT.

## 5. Referential integrity and delete policy

Proposed FK policy:
- workflow version -> logical workflow: RESTRICT;
- execution -> workflow and immutable version: RESTRICT;
- execution source occurrence -> source event: RESTRICT while source is audit-backed;
- step execution -> execution: RESTRICT or controlled retention/archive workflow; never cascade-delete execution history;
- execution event -> execution and optional step: RESTRICT;
- queue job correlation/reference -> queue job: avoid cascade deletion; use RESTRICT or nullable historical reference according to retention decision.

Workflow deletion should be retirement/disablement, not physical deletion. Published versions and execution history must not disappear because a parent definition was removed.

No FK cascade choice is approved by this draft. It must be checked against retention, backup/restore and archive policy.

## 6. Index and query design

Proposed indexes, subject to EXPLAIN and expected volume:
- workflow versions: unique `(workflow_id, version_number)`; index on workflow + activation state/effective time only if activation model requires it;
- executions: unique execution key; unique occurrence/version/replay tuple; index `(workflow_id, created_at DESC)`; index `(status, created_at)` for operational queues; index `(workflow_version_id, created_at DESC)`;
- steps: unique `(execution_id, step_id)`; index `(execution_id, ordinal)`; partial index on nonterminal states if operational inspection requires it;
- execution events: `(execution_id, occurred_at, id)`; optional `(step_id, occurred_at)`;
- queue remains indexed by existing queue migration; do not duplicate queue claim indexes in workflow tables.

Avoid JSONB GIN indexes until concrete query predicates and volume justify them. Graph and plan JSONB are immutable snapshots, not general search documents.

## 7. Transaction and lock order

### 7.1 Create execution + initial job

One PostgreSQL transaction, one transaction client:
1. Resolve the explicitly activated immutable workflow version.
2. Lock/verify the logical workflow activation pointer and version identity.
3. Validate trigger occurrence identity and replay policy.
4. Insert execution with deterministic execution key.
5. Insert initial step rows, if the approved model creates them eagerly.
6. Call existing Background Job Repository `enqueue()` with the same transaction client as `queryable`.
7. Verify idempotent duplicate payload/version matches the existing execution; otherwise abort.
8. Append execution event using the approved actor model.
9. Commit.

Any failure before commit rolls back execution, step rows, audit event and initial queue job together. No external notification/provider action occurs in this transaction.

### 7.2 Worker transition and lease fencing

Required lock order for worker-originated state changes:
1. queue job row / queue-owned lease fence;
2. execution row;
3. step row;
4. append-only execution event row.

All workers and repositories must use the same order. No code path may lock execution first and then queue job, otherwise deadlocks become possible.

The current queue attempt number can distinguish claim generations, but **attempts alone is not a complete lease proof**. A mutation must re-read and lock the current queue row, check status, worker, attempt number, payload identity and lease expiry using database wall-clock time at the mutation boundary. Transaction-start `now()` can be stale in a long transaction; use an appropriate wall-clock check such as `clock_timestamp()` for lease expiry. Keep these transactions short.

A stale worker must fail its fence check after a reclaim, even if its local heartbeat/claim response says it previously owned the job. Queue repository should expose a transaction-aware lease validation/locking primitive or a documented shared transaction API before workflow repository implementation. Do not duplicate undocumented queue SQL in the workflow repository.

### 7.3 Queue completion boundary

Execution state and queue job state are separate state machines. Do not update them as if they were one status.

The worker should commit the execution/step transition first, then acknowledge the queue job through the queue repository. A crash between those operations can redeliver the job; the next delivery must observe the terminal execution and complete idempotently without repeating side effects.

A future transaction-aware queue completion API may reduce this gap, but it must preserve queue repository ownership and attempt history semantics. No exactly-once external side effects are claimed.

## 8. Legacy coexistence and migration path

The existing `key_crm_workflows`, `key_crm_workflow_runs` and notifications must remain intact during the first persistence phase.

Proposed phased path:
1. **Inventory/preflight:** enumerate definitions, versions, runs, notifications, duplicate/idempotency anomalies and FK dependencies; capture counts and checksums.
2. **Additive schema:** create new immutable version, execution, step and event structures only after owner-approved DDL and rollback plan.
3. **Backfill definitions:** create one version snapshot per current legacy definition. Preserve legacy integer version and source values; record provenance. Do not fabricate historical graph snapshots for versions that were never stored.
4. **Dual-read comparison:** compare normalized legacy definition against backfilled version content in synthetic/staging data; no dual writes to competing canonical stores.
5. **Explicit cutover:** switch a bounded internal path to immutable version reads only after acceptance. Legacy create/update/process remains unchanged until its replacement is separately approved.
6. **Legacy run reconciliation:** map only those legacy runs whose source event and version can be proven. Do not invent step rows or claim that a legacy `completed` run has a detailed step history.
7. **Retirement:** deprecate old writes only after parity, audit, access and rollback gates pass. Physical table removal is a separate decision and is not part of this design.

Do not apply a migration or backfill from this draft.

## 9. Required acceptance tests

### Schema and constraints
- version uniqueness and immutable content;
- execution key and occurrence tuple uniqueness;
- invalid workflow/version/source FK rejection;
- one step per plan node per execution;
- valid and invalid state values;
- RESTRICT behavior and no accidental cascade deletion.

### Transactions and concurrency
- execution insert + queue enqueue use the same client;
- queue enqueue failure rolls back all new execution records;
- duplicate identical create returns existing execution;
- same key with changed version/fingerprint conflicts;
- concurrent duplicate triggers produce one logical execution and one initial queue job;
- worker locks queue -> execution -> step in documented order;
- stale claim generation, expired lease and wrong worker are rejected;
- stale worker cannot write after lease reclaim;
- execution transition + event ledger append are atomic;
- crash after execution commit before queue acknowledgement is idempotently recoverable.

### Legacy migration
- backfill counts/checksums;
- source event FK coverage;
- definitions with no reconstructable graph are explicitly marked legacy-only;
- no fabricated execution step history;
- rollback rehearsal restores the prior read path without deleting new evidence.

Mock tests are insufficient for PostgreSQL unique conflicts, lock ordering, transaction rollback and concurrent claims. These require real PostgreSQL integration tests.

## 10. Owner decisions before DDL

1. Version publication/activation state machine and who can activate.
2. Whether an occurrence can run once per workflow, once per immutable version, or again through an explicit replay generation.
3. Canonical execution/version ID format and BIGINT occurrence representation.
4. Whether steps are eagerly materialized or created on demand.
5. Worker service identity and execution-event actor policy.
6. Execution/step/event retention, archival and privacy/redaction requirements.
7. Queue lease fencing API: queue-owned transaction helper vs explicit lease token extension.
8. Legacy workflow edit semantics during versioned operation.
9. Backfill scope and acceptance/rollback thresholds.
10. Approved DDL names, constraints, indexes and migration sequencing.

## 11. Explicit non-goals

This design does not:
- create SQL migration files or alter existing schema;
- backfill current workflows or legacy runs;
- add repository SQL, worker handlers, routes or UI;
- activate workflows or process trigger events;
- define business permission rules or service identity;
- claim exactly-once provider side effects;
- authorize production use.

**Status:** `LOGICAL_PERSISTENCE_DESIGN_COMPLETE / OWNER_DECISIONS_REQUIRED / NO_DDL / INTERNAL_ONLY`.

## Current-main provenance note — 2026-12-24

The `INTERNAL_ONLY` token above is the original document's product/release label, not current repository visibility. The repository is `PUBLIC`; the product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This remains a logical persistence design and does not authorize DDL or runtime use. Current main has partial durable workflow persistence source, while workflow migrations remain deferred outside active manifest 001–025 and no execution worker is registered. Database application status is unknown/not verified; tests and PostgreSQL acceptance are NOT_RUN. Use Release Control, Main Implementation Catalog and Source Manifest for current status.
