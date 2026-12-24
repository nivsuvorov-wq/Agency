# KEY OS — Workflow Execution Repository Contract (Draft)

**Дата:** 2026-12-10  
**Статус:** CREATE_PERSISTENCE_SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / WORKER_NOT_ENABLED / INTERNAL_ONLY  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Назначение

Документ переводит Workflow Execution Contract в границы будущих Event Core repositories. Это не реализация PostgreSQL persistence: здесь определяются операции, входы/выходы, атомарность, deduplication и concurrency requirements.

Canonical owner остаётся Event Core. Local Admin не получает прямого доступа к execution tables и не становится альтернативным writer. Существующая Background Job Queue остаётся единственной очередью.

## 2. Что подтверждено в текущем коде

### 2.1 Background Job Repository

`createBackgroundJobRepository(pool)` уже предоставляет:
- `enqueue({ ..., queryable })`, где `queryable` позволяет передать transaction client; enqueue выполняет insert и проверяет существующую запись при idempotency conflict;
- уникальность очереди по `(job_type, idempotency_key)`;
- payload version и JSON payload с ограничением размера;
- `claim()` с `FOR UPDATE SKIP LOCKED`, increment `attempts`, `locked_by`, `locked_until`;
- `heartbeat()`, `complete()`, `fail()` и expired lease recovery;
- завершение/ошибка проверяются по job ID, worker ID, running status и действующему сроку lease.

Queue claim attempt counter монотонно увеличивается при каждом claim. В сочетании с job ID и worker ID он может выступать fencing generation для execution repository, если каждая mutation повторно проверяет текущую queue row в той же транзакции.

### 2.2 Текущие ограничения

- Workflow handler для background worker не найден в проверенной регистрации.
- Workflow run table legacy хранит только `completed/skipped`, уникальна по workflow/source event и не имеет step ledger.
- Immutable workflow version storage (041) and activation projection/history (042) now exist in source; migrations remain unapplied and PostgreSQL acceptance is pending.
- Queue не предоставляет отдельный случайный lease token; fencing contract должен использовать claim generation (`attempts`) либо сначала расширить очередь отдельным решением.
- Queue enqueue принимает внешний queryable; migration 043 and createWorkflowExecutionRepository now connect this capability to execution persistence through one transaction client.
- Durable execution creation + initial queue enqueue now exist in source; no worker handler, automatic outbox relay/dispatch loop or execution runtime is enabled.

## 3. Реализованный pure boundary module

Добавлен `crm-workflow-execution-repository-contract.mjs`. Он не выполняет SQL и не вызывает queue repository.

### 3.1 `buildWorkflowExecutionCreateCommand()`

Принимает execution envelope и bounded queue options, нормализует/pins plan через execution contract и возвращает:
- immutable normalized execution;
- очередь `crm.workflow.execute.v1`, payload version 1;
- idempotency key = logical execution key;
- минимальный payload: execution ID, execution key, immutable version ID, plan fingerprint;
- declarative transaction sequence.

Queue payload не дублирует graph/plan; pinned plan должен быть сохранён в canonical execution/version storage. При повторном запросе repository обязан сравнить immutable identity и plan fingerprint, а не молча принять конфликт.

### 3.2 Lease snapshot и fencing

`normalizeWorkflowExecutionLease()` принимает job UUID, worker ID, queue attempt number, execution identity и expected execution revision.

`validateWorkflowExecutionLeaseFence()` сравнивает snapshot с актуальной queue row:
- job ID;
- status = `running`;
- `locked_by`;
- `attempts` (fencing generation);
- `locked_until` относительно переданного текущего времени;
- execution ID/key внутри job payload.

Это pure validation. Реальный repository обязан читать queue row с нужной блокировкой/изоляцией и повторно проверять fence внутри той же транзакции, которая меняет execution/step. Проверка только в worker memory не является защитой.

### 3.3 Step idempotency

`buildWorkflowRepositoryStepKey()` разрешает только node ID из pinned plan и формирует effect key через общий execution contract. Для реального action adapter могут потребоваться дополнительные target/recipient identity компоненты; их нельзя добавлять неявно после появления side effects.

## 4. Целевой repository interface

Следующие операции — контракт проектирования, не существующие runtime методы:

| Operation | Input | Required result / invariant |
|---|---|---|
| `getPublishedWorkflowVersion` | workflow ID + activation context | Immutable version snapshot, graph/plan fingerprints and activation identity |
| `createExecutionAndEnqueue` | normalized execution command | Execution + first queue job committed atomically |
| `getExecution` | execution ID + trusted scope | Pinned plan, status, revision and safe metadata |
| `claimNextStep` | execution ID + lease fence + expected revision | At most one active step claim |
| `transitionExecution` | execution ID + target state + revision + lease | Legal transition and audit in same transaction |
| `transitionStep` | execution ID + step ID + target state + effect key + revision + lease | Idempotent step transition and audit in same transaction |
| `appendExecutionAudit` | canonical event details + transaction | Append-only audit row, same transaction as state mutation |

Read operations must apply trusted principal scope. Worker-only operations require a distinct trusted service identity and least-privilege capability; no generic manager principal is to be synthesized.

## 5. Atomic create + enqueue

Предлагаемая транзакция:
1. Begin PostgreSQL transaction.
2. Resolve and lock/verify the selected immutable published workflow version and activation identity.
3. Insert execution with unique logical execution key; store pinned plan/version references and initial state/revision.
4. Call existing Background Job Repository `enqueue()` with the same transaction client as `queryable`.
5. If execution already exists, compare workflow version, trigger occurrence, plan fingerprint and immutable payload; return existing execution only when identical.
6. If queue idempotency conflict resolves to a different payload/version, abort the whole transaction.
7. Append canonical audit event in the same transaction.
8. Commit.

Any failure before commit rolls back both execution and initial queue job. No network/provider call is permitted inside this transaction. Queue enqueue must not silently use its default pool when the transaction client is required.

## 6. Proposed persistence boundaries (not schema approval)

Potential logical records:
- **workflow version**: immutable workflow ID/version ID/version number, graph snapshot, graph fingerprint, compiled plan, plan fingerprint, compiler schema/version, registry fingerprint, activation metadata;
- **execution**: logical execution key unique, workflow/version FK, trigger occurrence reference, trigger event type, pinned plan reference or immutable snapshot, state, revision, created/started/finished timestamps, safe failure code;
- **step execution**: execution FK, plan node ID, operation, state, stable effect key unique within its defined scope, attempt count, revision, timestamps, safe failure code;
- **continuation** (only if needed): execution/step, generation, due time, expected state/revision, queue job identity.

Migration 043 now implements the first execution row and its version/source-event/queue FKs, identity uniqueness, immutable plan/provenance guard and no-delete policy. Step rows, execution event ledger, continuation schema, retention and archival remain unimplemented; do not infer their approval from migration 043.

## 7. Concurrency and fencing rules

Every execution/step mutation must:
- run inside a transaction;
- check expected execution/step revision;
- check current queue row still has the same job ID, running status, worker ID, attempt generation and unexpired lease;
- ensure queue payload references the same execution identity;
- acquire locks in one documented order to avoid deadlocks;
- append audit in the same transaction;
- reject stale worker writes even if the worker believes its local lease is valid.

The queue `attempts` value is the current fencing generation only when read from the canonical queue row. A value copied from a stale claim response is not proof by itself. A future queue change introducing an explicit lease token would require a versioned contract update.

## 8. Idempotency and uniqueness

Proposed logical uniqueness:
- execution: `execution_key` unique;
- initial queue job: existing `(job_type, idempotency_key)`, where key = execution key;
- step effect: stable key derived from execution key + plan node ID + operation contract version;
- continuation: execution ID + step ID + continuation generation.

On duplicate create:
- exact same immutable identity/fingerprint -> return existing execution/job references;
- same key with changed plan/version/trigger identity -> conflict; never overwrite;
- queue row missing after execution row conflict -> integrity error and transaction rollback/reconciliation, not a second job with guessed identity.

## 9. Failure semantics

- DB transaction failure: rollback all state and queue enqueue.
- Queue enqueue validation/idempotency conflict: rollback execution insert.
- Stale lease/revision: no mutation, return conflict/stale-owner result.
- Permanent action validation/authorization failure: mark step/execution failed under valid lease and audit.
- Transient action failure: record retryable state and use existing bounded queue retry policy; no second retry scheduler.
- Queue job marked dead: execution reconciliation must record a safe terminal failure; do not infer completion from queue status alone.
- Worker lease expiry: queue recovery increments/requeues through existing semantics; next claim gets a higher attempt generation and fences out the stale worker.

## 10. Tests required before repository implementation is accepted

Pure contract tests:
- stable execution key and queue idempotency key;
- immutable plan fingerprint pin;
- create command bounded queue settings;
- exact duplicate vs conflicting duplicate;
- valid and stale lease generation;
- expired lease, wrong worker, wrong execution payload;
- step ID must exist in pinned plan;
- step effect key stable across retry attempts.

Repository mock/integration tests:
- same transaction client is passed to queue enqueue;
- queue enqueue failure rolls back execution insert;
- duplicate execution with identical fingerprint returns existing;
- conflicting duplicate aborts;
- two concurrent create attempts produce one execution and one job;
- stale worker cannot mutate after a new claim;
- lease expiry/reclaim increments fencing generation;
- execution/step transition + audit atomicity;
- queue completion and execution completion are not conflated.

PostgreSQL integration tests are required for lock order, unique conflicts, rollback and concurrent claims. Mock tests alone do not prove transaction isolation.

## 11. Owner decisions / gates

Before migrations or runtime:
- approve workflow activation and immutable version semantics;
- approve trigger occurrence identity and replay generation;
- approve execution/step status transitions and retry classification;
- approve worker service identity and action capabilities;
- decide whether queue `attempts` fencing is sufficient or explicit lease token is required;
- define audit actor, retention, error disclosure and execution history retention;
- approve coexistence/migration from legacy workflow runs;
- review exact SQL schema, FK/unique indexes and migration rollback plan;
- run synthetic PostgreSQL concurrency acceptance.

## 12. Explicit non-goals

This draft and pure module do not:
- create or alter database tables;
- add migrations, SQL repositories or background handlers;
- enqueue jobs or process events;
- activate workflows or create immutable versions in storage;
- add routes, UI, permissions or worker service identity;
- claim exactly-once external side effects;
- enable production execution.

**Status:** `PURE_CONTRACT_IMPLEMENTED / REPOSITORY_DESIGN_DRAFT / NO_PERSISTENCE / INTERNAL_ONLY`.


## 13. Реализованный persistence increment (2026-12-10)

Добавлены:
- sql/043_crm_workflow_executions.sql;
- src/crm-workflow-execution-repository.mjs;
- tests/workflow-execution-postgres-assertions.mjs;
- подключение execution acceptance suite к tests/postgres-acceptance.mjs.

### 13.1 Durable execution identity

key_crm_workflow_executions сохраняет:
- детерминированный UUID execution и SHA-256 execution_key;
- workflow + immutable version FK;
- source audit event FK (bigint, без JS Number conversion);
- occurrence ID/type;
- activation revision, под которой выбрана версия;
- immutable compiled plan и fingerprint;
- canonical source snapshot;
- initial background job FK;
- state queued и revision 0.

Уникальность одновременно закреплена по execution_key и (workflow_id, workflow_version_id, source_event_id). Один audit occurrence может создать отдельное execution для другой workflow/version identity; повтор той же identity разрешается в существующую запись. Версионная идентичность входит в ключ согласно существующему buildWorkflowExecutionKey().

### 13.2 Atomic queue handoff

createExecutionAndEnqueue() требует caller-owned transaction client и использует его для:
1. чтения canonical audit event и проверки совпадения trigger/entity;
2. блокировки activation projection FOR SHARE и фиксации activation revision;
3. повторной загрузки и валидации immutable workflow version;
4. построения dispatch command и детерминированного execution ID;
5. вызова существующего BackgroundJobRepository.enqueue({ queryable: transactionClient });
6. вставки execution с FK на созданный/найденный queue job;
7. append canonical workflow.execution.queued audit event при первой вставке.

Queue payload содержит только execution ID/key, version ID и plan fingerprint; сам pinned plan хранится в execution row. Повторный enqueue сравнивает execution key, version, source event, plan fingerprint и queue job ID. Несовпадение приводит к ошибке и требует rollback. Никакой handler/worker или автоматическая обработка не включены.

### 13.3 Database integrity

Migration 043:
- запрещает изменение execution identity, pinned plan и provenance;
- запрещает DELETE/TRUNCATE execution rows;
- сохраняет status/revision/timestamps как будущую изменяемую runtime-проекцию;
- использует FK RESTRICT, не удаляет workflow/version/audit/queue evidence каскадно.

### 13.4 Acceptance boundary

PostgreSQL helper покрывает повторное применение migration, первичное создание, replay, проверку queue cardinality, чтение execution, конфликт source identity, отдельную workflow для того же occurrence и rollback execution + queue в одной транзакции. Suite подключена к disposable-schema runner.

Проверка в текущей среде: JavaScript syntax parsing для repository, acceptance helper и общего runner выполнен; SQL dollar delimiters проверены (2 AS $$, 2 $$;, без повреждённых delimiters). Реальный node --test и PostgreSQL acceptance не запускались: нет локально смонтированного репозитория и PostgreSQL runtime. GitHub Actions runner allocation ранее завершался до появления steps; это не подтверждает pass/fail кода.

### 13.5 Оставшиеся этапы

- lease-fenced execution/step transitions;
- step persistence и step effect idempotency в PostgreSQL;
- worker handler registration, retry/dead-letter reconciliation;
- service identity/capability policy;
- API/read scopes and operator visibility;
- real PostgreSQL concurrency/rollback acceptance.

Текущий статус: EXECUTION_CREATE_AND_QUEUE_HANDOFF_SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY.


**Clarification:** Sections 2–12 record the original design constraints. Section 13 supersedes their NO-PERSISTENCE statements only for the implemented create + initial queue handoff slice. Worker/step execution, lease-fenced transitions, retries, service identity and production use remain out of scope.

## 14. Durable step persistence and lease-fenced transitions (2026-12-10)

Implemented on the follow-up branch:
- Migration 046 creates immutable step identity rows from the pinned compiled plan, with stable order, operation/config/next pointer, deterministic effect key, mutable state/revision/result/error and terminal timestamps.
- Migration 046 adds a database-level guard: an execution cannot transition to completed while any persisted step is not completed or skipped.
- Execution creation materializes all plan steps in the same transaction as the execution row and initial queue job.
- claimNextStep locks the current queue lease and execution, then selects only the first pending step whose predecessors are completed/skipped. It starts the execution on the first claim.
- transitionStep validates the allowed state graph, expected step revision and current queue lease before writing state plus canonical audit in the same caller-owned transaction.
- transitionExecution validates execution revision and queue lease; completion checks all step rows, then marks the execution and the matching queue job/attempt succeeded atomically.
- Lease fencing uses queue job ID, worker ID, attempt number, execution ID/key, live expiry and expected execution revision. A stale worker after takeover is rejected.
- Step identity/config/effect key are immutable in PostgreSQL; step rows cannot be deleted or truncated.

The disposable-schema acceptance helper covers migration idempotency, ordered trigger/condition/action claims, step transitions, execution completion guard at repository and direct-SQL boundaries, stale lease rejection after takeover, queue attempt completion, execution replay, concurrency and transaction rollback.

**Explicit boundary:** this increment persists step state and effect identity only. It does not execute action handlers, call providers, implement retries/resumption, register a worker, or claim exactly-once external effects. The durable action-effect request/outcome ledger and provider idempotency contract remain the next separate increment.

**Verification:** JavaScript syntax parsing passed for execution repository, both execution contracts, PostgreSQL helper and common acceptance runner. SQL dollar delimiters for migrations 043–045 were checked. Real Node/PostgreSQL acceptance has not run in this environment; CI runner allocation remains unverified. No production migration or runtime activation occurred.

Status: STEP_PERSISTENCE_AND_LEASE_FENCED_TRANSITIONS_SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY.



## Workflow Action Effect Ledger — durable intent and outcome (2026-12-11)

- Added migration 047 `key_crm_workflow_action_effects`, linked to the pinned execution step and its deterministic effect key. Provider, operation, provider-idempotency capability, immutable request payload and SHA-256 request fingerprint are persisted before any provider call.
- Added a lease-fenced Event Core repository. All writes require the caller-owned PostgreSQL transaction client, current background-job lease generation, running execution revision and a running action step. State changes bump execution revision and append canonical audit events atomically.
- State machine: `prepared -> dispatching -> succeeded | failed | unknown`. Only an explicit evidence-bearing reconciliation may move `unknown -> succeeded | failed | prepared`. A `not_executed` reconciliation returns the effect to prepared; the same stable provider idempotency key is reused. Terminal effects cannot be dispatched again.
- Unknown outcome is a first-class durable state. A timeout, process crash or lost response must not trigger blind provider retry. The ledger does not call providers, register a worker, or claim exactly-once delivery. Provider idempotency is exposed only when the configured provider capability says it is supported.
- Added guarded PostgreSQL acceptance assertions for migration idempotency, prepare replay, dispatch, unknown outcome, evidence-backed not-executed reconciliation, same-key retry, success, terminal redispatch rejection and immutable request enforcement. Assertions are wired into the existing workflow execution acceptance function; not run.
- No provider adapters, external calls, worker registration, automatic unknown-outcome reconciler, production migration or deployment are enabled.
- Status: `SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_PROVIDER_CALLS / NO_WORKER / INTERNAL_ONLY`.


## Workflow Action Provider Capability Registry and Reconciliation Contracts (2026-12-11)

- Added immutable revisioned provider registry with deterministic fingerprint, enabled state, provider idempotency mode and operation-specific reconciliation mode/authoritative-absence policy.
- Action Effect Repository resolves trusted capabilities from this registry; the incoming action request cannot claim provider idempotency support.
- Added a read-only reconciliation adapter contract and normalized observations. Adapter identity/mode must match registry. A not-found observation without a declared authoritative absence guarantee remains `unknown`.
- Retry permission is separated from observation and requires authoritative `not_executed` evidence, matching provider/operation and an effect still in `unknown`. No retry is performed by this contract.
- Added migration 048 to pin provider registry revision/fingerprint on every newly prepared action effect. The provider registry catalogue itself remains configuration supplied, not database persisted. No concrete adapters, external calls, automatic reconciler, worker, retry scheduler or production deployment.


## Immutable provider registry snapshot on execution (2026-12-11)

- Workflow action registry includes trusted `actionType -> providerKey + operationKey` bindings.
- `createExecutionAndEnqueue` resolves every action step against the trusted registry and persists the complete registry snapshot, revision, fingerprint and per-step binding in the immutable execution row.
- Migration 049 adds the snapshot columns and extends the database identity guard. Legacy rows may remain unpinned; newly created executions must carry a complete snapshot. Acceptance assertions cover migration idempotency and direct-SQL mutation rejection.
- Action Effect Repository resolves capability from the execution's pinned snapshot and requires the request provider/operation to match the exact action-step binding. Current process configuration cannot silently reroute an existing execution.
- No external calls, adapters, worker or executor are enabled.


## Reconciliation evidence provenance (2026-12-11)

The durable action-effect repository no longer accepts a free-form caller evidence string for `unknown` resolution. `resolveUnknown` requires a structured provenance envelope and a server-injected trusted `reconciliationEvidenceVerifier`. The verifier receives the locked effect, execution's immutable provider registry snapshot and operation policy, and the requested resolution. Its approved result must bind the exact effect key, provider/operation and registry revision/fingerprint, and carry adapter identity/version/contract fingerprint, lookup-key fingerprint, evidence digest and observed timestamp. The repository fails closed if no verifier is configured or any binding is inconsistent.

A `not_executed` resolution additionally requires the pinned operation's `notFoundIsAuthoritative` policy. A non-authoritative or inconclusive lookup must remain `unknown`; no blind retry is introduced and the existing provider idempotency key is retained. Migration 050 persists the verifier-approved provenance as immutable JSONB. Legacy evidence-only rows remain readable but are not proof for new resolutions.

The verifier is a trusted server dependency, not request data. Production must implement it with server-held cryptographic verification and bind adapter identity, lookup semantics and evidence digest. The current increment does not implement that key management, concrete adapters or provider lookups.

**Status:** `PROVENANCE_PERSISTENCE_SOURCE_IMPLEMENTED / TRUSTED_VERIFIER_INJECTION_REQUIRED / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


## Cryptographic reconciliation evidence verification (2026-12-11)

The repository no longer accepts a caller-supplied verifier callback. Its factory accepts server-owned reconciliationEvidenceSigningKeys and constructs the HMAC-SHA256 verifier internally. The signing key map must be injected by trusted server composition; no key or verifier is accepted in the reconciliation request. If no signing keys are configured, resolveUnknown fails closed.

Each registry operation may pin reconciliationAdapter with adapterKey, adapterVersion, contractFingerprint and signingKeyId. This descriptor is part of the registry fingerprint and therefore part of the immutable execution snapshot. Signed provenance is checked against that exact descriptor and binds the effect key, provider/operation, registry revision/fingerprint, lookup mode/type, lookup-key fingerprint, lookup result, resolution, evidence digest and observation time. HMAC-SHA256 verification uses constant-time digest comparison.

The verifier independently hashes the effect's actual provider idempotency key (or persisted provider reference for reference lookups) and compares it with the signed lookup-key fingerprint. Thus a valid signature about a different provider lookup cannot resolve this effect. not_executed additionally requires the pinned authoritative-absence policy and signed lookupResult=not_found; inconclusive evidence is rejected. The same stable idempotency key is preserved for any later explicitly authorized retry.

Migration 050 constrains the immutable JSONB provenance record to include the cryptographic algorithm and key identifier, adapter identity/version/contract fingerprint, lookup-key fingerprint and evidence digest. The HMAC signing helper is intended only for trusted adapter-side server code. HMAC is symmetric: production key provisioning, isolation, rotation, revocation and access policy must be integrated with a secret manager before enabling adapters. No concrete provider adapter, network lookup, worker, executor, automatic reconciler or retry scheduler is implemented.

Status: HMAC_VERIFIER_SOURCE_IMPLEMENTED / EXECUTION_PINNED_ADAPTER_IDENTITY / ACCEPTANCE_PENDING / INTERNAL_ONLY. Tests and Actions were not run.


## Reconciliation signing-key lifecycle and replay prevention (2026-12-11)

The repository accepts key records from trusted server composition rather than raw key values. Each record contains secret `material`, a lifecycle `status` (`active`, `verify_only`, or `revoked`), and optional validity bounds `notBefore`, `notAfter`, and `revokedAt`. Material must be at least 256 bits. Only active keys may sign. Active and verify-only keys may verify while within their validity window; revoked, expired, not-yet-valid, or otherwise unavailable keys fail closed. Contradictory validity windows are rejected.

Rotation is versioned through the immutable provider registry: create a new key ID, provision it as active, update the operation's pinned `signingKeyId` and increment the registry revision, then let new executions pin the new registry snapshot. The previous key becomes verify-only so executions already pinned to it can finish reconciliation. Revocation is immediate and can block unresolved effects pinned to that key; production needs an explicit recovery procedure before revocation. No key material is stored in PostgreSQL.

Each signed evidence envelope carries a UUID `evidenceId`, `issuedAt`, and `expiresAt`. The verifier enforces maximum age, maximum envelope lifetime, expiry, and bounded clock skew. The HMAC binds those fields along with the exact effect, lookup key, provider operation and registry snapshot.

Migration 051 adds an append-only evidence receipt ledger. The repository inserts a receipt using the evidence ID and SHA-256 digest of the signature in the same caller-owned transaction before updating the effect. Unique constraints prevent reuse of either identity. A database trigger rejects provenance updates unless a matching receipt exists for the exact effect, key ID and signature digest. Receipts reject UPDATE, DELETE and TRUNCATE; no retention/cleanup policy is selected. Receipt metadata provides an audit trail of signing-key use without persisting secret material.

Migration 050 was repaired after source inspection found malformed SQL fragments; it now has one complete idempotent body and validates the cryptographic provenance fields, evidence ID, signature digest and time envelope. Migration 051 is also idempotent. PostgreSQL acceptance assertions apply both twice and verify receipt persistence/immutability. No tests or Actions were run.

**Status:** `KEY_LIFECYCLE_SOURCE_IMPLEMENTED / SIGNED_EVIDENCE_TTL / DURABLE_ANTI_REPLAY_RECEIPTS / ACCEPTANCE_PENDING / INTERNAL_ONLY`.


### Clarification: repeated unknown outcomes

The effect row's `resolution_provenance` is the latest verified receipt pointer, not the complete immutable evidence history. It may be replaced only while the effect is `unknown`, and only after a new matching receipt has been inserted in the same transaction. Migration 051 makes each receipt immutable and globally unique by evidence ID and signature digest, and its database trigger requires the new pointer to match the receipt for the exact effect. This permits multiple dispatch/unknown/reconcile cycles without erasing prior proof. Status-only transitions after a resolution leave the pointer unchanged. The PostgreSQL acceptance fixture now models two separate not-executed reconciliations and expects two retained receipts.


The latest-proof pointer is non-clearable. It may be replaced only during a subsequent `unknown` reconciliation and only when the replacement has its own matching immutable receipt; ordinary dispatch/outcome transitions preserve it.


## Asymmetric KMS verification boundary (2026-12-11)

The earlier HMAC implementation is superseded. Reconciliation evidence now uses Ed25519. The signer requires a private key and is intended to run only in a dedicated signing service/KMS boundary. Event Core's verifier accepts only `reconciliationVerificationKeyResolver({keyId,purpose,at})`, which returns a public key plus lifecycle status and immutable `keyVersion`. The verifier never receives private material and cannot mint signatures. Active and verify-only public keys can validate within their validity bounds; revoked keys fail closed. Key ID remains pinned in the immutable provider registry; the resolved key version and signature algorithm are persisted in the append-only receipt ledger and audit event.

This is an abstract integration boundary, not a live vendor KMS connection. Key catalogue administration, private-key custody, signer authorization, administrative rotation/revocation audit, backup and recovery remain external responsibilities. Acceptance uses an ephemeral Ed25519 key pair and injects only its public key into Event Core. Tests and Actions were not run.


### Immutable KMS key-version pin

Each provider operation's `reconciliationAdapter` descriptor pins both `signingKeyId` and `signingKeyVersion`. Both values participate in the registry fingerprint and immutable execution snapshot. The remote signer callback receives this exact key tuple and the verifier resolver must return the same version; a mutable alias that resolves to a different key version fails closed. The signed envelope carries the version, migration 050 validates it, and migration 051 stores it in the append-only receipt. Event Core accepts only the remote signer callback for signing and public-key resolver for verification; it never accepts private key material.

## Signed reconciliation identity and key lifecycle control-plane addendum (2026-12-11)

- Reconciliation evidence must carry the durable `executionId` in the signed canonical envelope. Verifier compares it with the execution row identity in addition to effect, provider/operation and registry snapshot pins. Cross-execution evidence replay is rejected.
- Signing-key lifecycle administration is represented by a pure command contract. It requires two distinct principals, a reason, unique change ID, expected prior status and an incident ID for revocation. Allowed transitions are pending -> active/revoked, active -> verify_only/revoked and verify_only -> revoked; revoked is terminal.
- KMS mutation remains outside Event Core. A KMS adapter must execute commands with compare-and-set semantics and return exact key ID/version, target status, public-key fingerprint and change timestamp. Private key material must never cross into Event Core.
- Administrative audit persistence, trusted identity authentication, live KMS integration, automated rotation, backup and recovery remain unimplemented release gates. The command contract alone does not mean a key operation has occurred.

## Action Executor Contract addendum (2026-12-11)

- A provider call is authorized only from a durable `dispatching` Action Effect, after the dispatch-intent transaction has committed.
- The pure command builder checks current execution revision and queue fence, action step/effect identity, pinned registry revision/fingerprint, action binding, pinned adapter key/version/contract fingerprint, immutable request fingerprint and stable idempotency key.
- Provider operation definitions may pin `executionAdapter`; these fields participate in the Provider Registry fingerprint and are copied into each execution snapshot.
- Adapter outcomes normalize to `succeeded`, `failed` or `unknown`. Ambiguous transport outcomes remain unknown and require signed reconciliation. The contract does not invoke adapters, persist outcomes or schedule retries.
- The adapter call must occur outside the database transaction after dispatch intent commit. Outcome persistence uses a fresh lease and execution revision. Exactly-once is not claimed.

## Current-main reconciliation — 2026-12-24

The branch label and original dates describe the donor implementation sequence. Current main contains the workflow execution repository, durable step/effect/wake-receipt source and corresponding tests, but these do not constitute an enabled workflow runtime:

- The active Event Core manifest is still 001–025. Workflow migrations 053 and later donor migrations are deferred under sql/deferred/pr151/; no migration has been applied by this review.
- Event Core remains the canonical owner of execution, steps, queue jobs, action effects and provider snapshots. Local Admin is not an alternate writer.
- No crm.workflow.execute.v1 worker handler is registered; no provider adapter is invoked; KMS lifecycle administration, trusted administrative identity and production key rotation/recovery are not integrated.
- The action executor contract authorizes provider calls only from committed durable dispatch intent. Ambiguous provider outcomes remain unknown and require signed reconciliation; exactly-once execution is not claimed.
- Current main Implementation Catalog and Source Manifest are authoritative for source presence. Acceptance remains pending: no tests, Actions, PostgreSQL, runtime, browser, provider, KMS or deployment operation was run.

**Disposition:** KEEP as a contract/reference for the current source foundations and remaining gates. Do not infer production workflow capability or activate deferred migrations from this document.

## Current-main key custody and execution readiness reconciliation — 2026-12-24

This addendum supersedes earlier header/status statements where they imply that the workflow execution chain is currently operational. It does not activate workflow execution.

- **Execution persistence source exists**, including immutable execution identity/plan pinning, queue handoff contract and source-level repositories for execution, step/effect and wake receipts. Relevant workflow migrations remain deferred and outside the active 001–025 manifest.
- **Worker/runtime remains absent for workflow execution.** The current worker does not register `crm.workflow.execute.v1`; the separate trigger-dispatch job `crm.workflow.trigger.dispatch.v1` is also not registered. No dispatcher caller invokes the outbox relay. Generic execution remains NOT_OPERATIONAL / NOT_ACCEPTED.
- **Signing boundary:** reconciliation evidence uses Ed25519 in the later current source design. Event Core is verifier-only and resolves public key material plus lifecycle status and immutable key version through an injected resolver. Private signing material belongs in a dedicated signing service/KMS boundary and must never be supplied to Event Core.
- **No live KMS/provider integration is established.** Key catalogue administration, private-key custody, signer authorization, administrative rotation/revocation audit, backup/recovery and compromised-key incident handling remain external responsibilities. Rotation requires a new key version and immutable provider-registry revision; revoked keys fail closed. Existing execution pins are not silently rewritten.
- **Receipt retention remains unresolved.** The append-only evidence receipt ledger rejects UPDATE/DELETE/TRUNCATE, but no approved retention duration, archival/export procedure, legal-hold policy or cleanup schedule is selected. Do not equate append-only integrity with a lawful retention decision.
- **Acceptance remains pending.** No PostgreSQL migration, worker, scheduler, KMS, provider, signing service, test, Actions or deployment was executed in this reconciliation.

**Disposition:** KEEP this contract as a design/evidence source. Do not treat key rotation, KMS custody, workflow execution or receipt retention as production-operational capabilities. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
