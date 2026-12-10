# KEY OS — Workflow Execution Repository Contract (Draft)

**Дата:** 2026-12-10  
 **Статус:** EXECUTION_AND_STEP_PERSISTENCE_SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY  
**Рабочая ветка:** `feature/key-os-workflow-step-persistence-final`

## 1. Назначение

Документ фиксирует границы Event Core Workflow Execution. Разделы 1–12 начинались как design contract; разделы 13–14 фиксируют реализованные persistence increments и актуальные ограничения.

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

Следующие операции задают repository boundary; persistence для execution и ordered step state реализована, но worker/runtime не включён:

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

## 10. Acceptance gates before repository implementation is accepted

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

The implemented persistence increments in sections 13–14 still do not:
- register or run a background worker/handler;
- execute workflow operations or external side effects;
- schedule retries/continuations or reconcile interrupted running steps;
- activate workflows or create immutable versions in storage;
- add routes, UI, permissions or worker service identity;
- claim exactly-once external side effects;
- enable production execution.

**Status:** `EXECUTION_AND_STEP_PERSISTENCE_IMPLEMENTED / ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY`.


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

- interrupted-step reconciliation and safe retry policy;
- durable action-effect outcome ledger/provider idempotency;
- worker handler registration, retry/dead-letter reconciliation;
- service identity/capability policy;
- API/read scopes and operator visibility;
- real PostgreSQL concurrency/rollback acceptance.

Текущий статус: EXECUTION_AND_STEP_PERSISTENCE_SOURCE_IMPLEMENTED / ACCEPTANCE_PENDING / NO_WORKER / INTERNAL_ONLY.


**Clarification:** Sections 2–12 record the original design constraints. Sections 13–14 supersede their NO-PERSISTENCE statements for execution creation and ordered step-state persistence only. Worker execution, interrupted-step recovery, retries, action-effect delivery, service identity and production use remain out of scope.


## 14. Ordered step persistence and lease-fenced state transitions (2026-12-10)

Добавлена migration 044: sql/044_crm_workflow_execution_steps.sql.

### 14.1 Step snapshot

При первой вставке execution repository в той же caller-owned транзакции создаёт ordered step rows из immutable compiled plan:
- execution_id + step_id и уникальный step_order;
- operation и immutable config snapshot;
- next_step_id с deferred composite self-FK;
- стабильный SHA-256 effect_key, привязанный к execution key + step ID + operation version;
- status pending, revision 0, result/error and lifecycle timestamps.

Step identity/config/order/next pointer/effect key неизменяемы. UPDATE требует revision + 1; допустимые переходы проверяются DB trigger. DELETE/TRUNCATE запрещены. Execution status transitions также требуют revision + 1 и проверяются DB trigger. Execution cannot become completed while any step is outside completed/skipped.

### 14.2 Repository operations

Добавлены:
- claimNextStep — только под активным queue lease; pending step выбирается в plan order, только если все predecessors completed/skipped. Первый claim переводит execution queued → running. Claim шага и execution revision bump происходят в одной транзакции.
- transitionStep — expected step revision + execution revision, lease fence, bounded result/error, state transition и canonical audit append в одной транзакции.
- transitionExecution — revisioned state transition; completed разрешён только после завершения всех steps.
- getExecution — возвращает pinned plan и ordered step snapshots.

Каждая mutation использует lock order queue row → execution row → step row. Lease fence проверяет job ID, job type, running status, worker ID, queue attempts generation, locked_until и payload execution ID/key. Срок lease повторно проверяется через database clock непосредственно перед записью. Stale worker и expired lease не могут изменить execution/step state.

### 14.3 Recovery and runtime boundary

Это persistence/state-transition слой, не worker:
- claimNextStep не переприсваивает step, оставшийся running после падения worker; он возвращает blocked state. Новый worker должен сначала выполнить reconciliation, а не слепо повторить потенциально внешний эффект.
- waiting/retry_wait resume scheduling и dead-letter reconciliation ещё не реализованы.
- execution terminal transition и BackgroundJobRepository.complete пока не объединены в одну транзакцию; будущий worker должен закрывать crash window через reconciliation уже terminal execution и idempotent queue acknowledgement.
- effect_key — стабильная identity будущего побочного эффекта, но не полноценный effect ledger и не гарантия exactly-once.
- action step completion сейчас защищена только state machine; до регистрации action worker необходимо добавить durable effect intent/outcome ledger и provider idempotency.
- audit actor пока наследуется от initiating actor execution.created_by; worker service identity/capability policy должна заменить/уточнить attribution до production runtime.

### 14.4 Acceptance boundary

PostgreSQL helper применяет migration 044 дважды и проверяет seed из pinned plan, ordered claims, expired lease, stale step revision, запрет завершения execution при unfinished step, полный sequential lifecycle, stale worker fencing после нового queue attempt, immutable step identity и DELETE/TRUNCATE guard.

JS syntax parsing repository/helper/runner и SQL delimiter checks выполнены. Полный node --test и реальный PostgreSQL acceptance не запускались; GitHub Actions runner provisioning по-прежнему завершает jobs без steps/logs. Production migrations и worker не включены.

Статус: STEP_PERSISTENCE_SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_PENDING / NO_ACTION_RUNTIME / NO_WORKER / INTERNAL_ONLY.
