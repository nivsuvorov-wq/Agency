# KEY OS — Workflow Version Repository Contract (Draft)

**Дата:** 2026-12-10  
**Статус:** VERSION REPOSITORY CONTRACT / POSTGRESQL SOURCE IMPLEMENTED / ACCEPTANCE PENDING / INTERNAL ONLY  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Назначение и границы

Документ определяет контракт между Workflow Graph Compiler, будущим Event Core version repository и Workflow Execution Repository.

Цель — гарантировать, что execution всегда ссылается на конкретный неизменяемый снимок workflow, а не на изменяемое текущее определение.

Это архитектурный контракт. Он не реализует PostgreSQL repository, публикацию, активацию, UI, API или worker.

**Canonical owner:** Event Core — единственный владелец workflow definitions, version snapshots, activation state и execution persistence. Local Admin остаётся клиентом.

## 2. Разделение сущностей

### 2.1 Editable workflow definition

Редактируемое определение — рабочее состояние конструктора. Оно может изменяться до создания version snapshot.

В текущем коде существует legacy `key_crm_workflows` с mutable definition и integer `version`. Его нельзя автоматически считать новой immutable version model: текущий graph schema/compiled plan там не сохраняются.

Будущая модель должна явно различать:
- mutable editing state;
- immutable version snapshot;
- activation decision/reference;
- executions, закреплённые за immutable version ID.

Сохранение изменений в редакторе само по себе не должно менять уже созданную version snapshot или plan существующего execution.

### 2.2 Immutable workflow version

Version snapshot — неизменяемый артефакт, созданный из валидного graph через общий Normalizer и Compiler.

Минимальный логический состав:
- `workflow_id`;
- `workflow_version_id`;
- `version_number`;
- graph schema version;
- canonical graph snapshot и graph fingerprint;
- compiled plan и plan fingerprint;
- compiler version;
- registry fingerprint;
- created-at и trusted actor identity;
- request idempotency identity.

Graph и plan хранятся как связанные снимки одного артефакта. Их fingerprint и взаимная связь должны проверяться до записи и при чтении.

Version snapshot не содержит mutable activation flag, который можно переключать без истории. Activation — отдельная сущность/запись/событие, конкретная модель пока не утверждена.

### 2.3 Activation reference

Activation определяет, какая immutable version разрешена для новых executions в заданном контексте.

Контракт требует, чтобы execution creation ссылался на явно разрешённую version ID и проверял её activation eligibility в той же транзакции, где фиксируется execution и enqueue первой queue job.

Этот документ **не выбирает**:
- статусы version lifecycle;
- draft → published → active или другую state machine;
- возможность нескольких одновременно активных versions;
- расписание effective-from/effective-until;
- approval/dual approval;
- pause, rollback и emergency disable semantics;
- кто имеет право публиковать/активировать.

До решения владельца repository interface не должен кодировать одну из этих политик как утверждённое поведение.

## 3. Snapshot creation contract

Целевая операция: `createImmutableWorkflowVersion`.

Вход:
- workflow ID;
- canonical graph input;
- expected current workflow/edit revision;
- idempotency key;
- trusted actor context, полученный Event Core, а не из тела запроса.

До persistence:
1. Проверить форму входа и expected revision.
2. Выполнить `normalizeWorkflowGraph`; отклонить graph с validation report.
3. Выполнить `compileWorkflowGraph` на canonical graph.
4. Проверить `plan.sourceGraphFingerprint === graphFingerprint`.
5. Проверить plan fingerprint и compiler/registry metadata.
6. Сформировать immutable snapshot; не принимать caller-supplied fingerprints как источник истины.
7. Подготовить версионный номер под блокировкой workflow row либо другой утверждённой concurrency primitive.

Атомарная запись:
1. Begin transaction.
2. Lock workflow editing/version counter row.
3. Resolve idempotency key before revision rejection. Exact replay returns the existing version; changed payload under the same key returns conflict.
4. For a new request only, compare expected revision; stale edit returns conflict без записи.
5. Allocate next version number under lock.
6. Insert immutable version snapshot.
7. Append canonical audit event in the same transaction.
8. Advance editing revision/counter only according to the approved model.
9. Commit.

Graph validation, compilation или persistence failure не должны оставлять частично созданную version. Конкурентные create attempts не должны получить одинаковый `(workflow_id, version_number)`.

Точная последовательность для idempotency lookup vs revision check должна быть согласована с API contract: повтор ранее успешно выполненного запроса должен оставаться replay-safe, даже если editing revision уже продвинулась.

## 4. Immutability invariants

После успешной записи:
- graph snapshot нельзя обновлять на месте;
- compiled plan нельзя обновлять на месте;
- graph/plan/compiler/registry fingerprints нельзя переписывать;
- version number и version ID неизменяемы;
- существующий execution продолжает использовать свою version ID и pinned plan;
- изменение workflow создаёт новую version, а не меняет старую;
- исправление ошибки в опубликованной/использованной версии выполняется новой version, а не историческим rewrite.

На уровне PostgreSQL это потребует не только соглашения в JavaScript repository, но и ограничений прав/триггеров или другого проверяемого механизма защиты от UPDATE/DELETE. Конкретный DDL и retention policy остаются отдельным review.

## 5. Version identity, fingerprints and compatibility

Логическая идентичность version:
`(workflow_id, workflow_version_id, version_number)`.

Рекомендуемая уникальность:
- unique `(workflow_id, version_number)`;
- unique `workflow_version_id`;
- idempotency uniqueness в согласованной области действия.

Fingerprint meanings:
- graph fingerprint идентифицирует canonical graph content;
- plan fingerprint идентифицирует compiled plan content;
- registry fingerprint фиксирует набор доступных trigger/action capabilities, использованный при compilation;
- compiler version идентифицирует правила компиляции.

Registry fingerprint — не замена registry release governance. Если registry меняется, старый plan остаётся pinned и не должен автоматически перекомпилироваться при чтении или исполнении. Совместимость старых plan с новыми worker/action adapters требует отдельной versioned compatibility policy.

Не следует использовать display name, mutable workflow version integer или queue attempt number как immutable version identity.


## 5A. Historical compiler and registry verification — additional gate

The current pure `normalizeWorkflowVersionArtifact()` rebuilds the plan by invoking the current `normalizeWorkflowGraph()` and `compileWorkflowGraph()`. The current compiler reads the current trigger/action registries and exposes a compiler version plus registry fingerprint, but the version artifact does not yet embed the full registry manifest or a resolvable historical compiler implementation.

Therefore, the current normalizer is suitable for validating artifacts against the currently loaded compiler/registry. It is **not yet a complete historical snapshot verifier** after compiler or registry evolution. A newly disabled/removed trigger or action, changed condition descriptor, or changed compiler behavior could make a previously valid immutable version fail current re-compilation.

Before historical versions are used by activation or workers:
- persist the exact registry manifest (not only its fingerprint) or an immutable registry artifact reference;
- make compiler implementations addressable by immutable compiler version/build identity;
- define supported historical plan schema readers and action adapter compatibility;
- verify stored graph bytes/fingerprint and stored plan bytes/fingerprint independently of current registry;
- never silently recompile an old version with the latest compiler;
- fail closed with an explicit compatibility result when the historical compiler/registry artifact is unavailable.

This is a release blocker for historical execution compatibility, not a reason to rewrite old snapshots. The current pure contract remains a first-version foundation and must not be described as proving indefinite backward compatibility.

## 6. Read contract

Целевые операции:
- `getWorkflowEditingState(workflowId, trustedScope)`;
- `getWorkflowVersion(workflowVersionId, trustedScope)`;
- `listWorkflowVersions(workflowId, boundedQuery, trustedScope)`;
- `getEligibleWorkflowVersion(workflowId, triggerContext, trustedScope)` — только после утверждения activation policy.

Каждый read:
- применяет trusted principal scope;
- возвращает graph/plan вместе с fingerprints и version metadata;
- проверяет snapshot integrity;
- не компилирует заново историческую version;
- не подменяет missing/incompatible plan текущим graph;
- не раскрывает секреты, credentials или необработанные исключения.

Execution Repository должен принимать immutable version ID и получать согласованный snapshot из Event Core repository. Он не должен собирать execution из текущего mutable editing state.

## 7. Relationship to Workflow Execution

Execution identity уже строится из:
- workflow ID;
- immutable workflow version ID;
- trigger occurrence ID.

При создании execution:
1. Проверяется разрешённая activation reference/version.
2. Version snapshot читается и проверяется под транзакционными гарантиями.
3. Execution сохраняет version ID, version number и plan fingerprint.
4. Queue payload остаётся минимальным и содержит только execution identity/reference, а не второй graph/plan copy.
5. Execution pinned plan остаётся неизменным при последующем редактировании или переключении active version.

Детали атомарного execution + enqueue и lease fencing остаются в [Workflow Execution Repository Contract](KEY_OS_WORKFLOW_EXECUTION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md) и [Persistence Design](KEY_OS_WORKFLOW_EXECUTION_PERSISTENCE_DESIGN_DRAFT_2026-12-10.md).

## 8. Legacy coexistence

Текущая legacy модель:
- mutable `key_crm_workflows`;
- integer `version`;
- legacy runs с ограниченными статусами и uniqueness по workflow/source event;
- legacy notifications, привязанные к legacy run.

Нельзя:
- выдавать legacy integer version за immutable graph version ID;
- синтезировать graph/plan snapshots для старых executions без источника;
- переписывать legacy runs под новую execution identity;
- включать dual-write между legacy и новым repository.

Миграция должна быть staged:
1. Зафиксировать legacy contract и текущее поведение.
2. Ввести новые version records отдельно, не меняя legacy semantics.
3. Определить явный compatibility/read boundary.
4. После PostgreSQL acceptance и owner approval выбрать cutover policy.
5. Сохранить legacy history и provenance.

Backfill старых definitions в version snapshots допустим только при доказуемой полноте исходных данных; иначе помечать как legacy/unversioned, а не придумывать graph.

## 9. Authorization, audit and concurrency

- Все writes проходят через Event Core.
- Trusted actor берётся из server-side principal; actor ID не принимается как authority из request body.
- Create-version permission, publish permission и activate permission должны быть отдельными capability decisions; их матрица пока OPEN.
- Audit event должен быть атомарен с записью version/activation decision.
- Нельзя использовать worker service identity для действий пользователя или наоборот.
- Optimistic revision предотвращает сохранение на основе устаревшего editing state.
- DB uniqueness и row locking защищают version numbering от гонок.
- Idempotency replay не должен создавать вторую version.
- Immutable snapshots должны быть доступны execution worker по least-privilege read capability.

Trusted principal, role/action authorization, CSRF/Origin и protected route wiring остаются незакрытыми release gates.

## 10. Required acceptance tests

Pure contract:
- same canonical graph produces same graph fingerprint;
- compiler plan references exact graph fingerprint;
- tampered graph/plan fingerprint is rejected;
- version snapshot is deeply immutable;
- version identity and version number validation;
- caller-supplied mismatched metadata is rejected;
- old snapshot remains unchanged after a new snapshot is created.

PostgreSQL integration:
- two concurrent version creations allocate distinct sequential version numbers;
- stale expected revision fails without partial write;
- identical idempotent retry returns same version;
- same idempotency key with changed graph conflicts;
- graph/version/audit commit atomically;
- DB role cannot UPDATE/DELETE immutable snapshots;
- execution reads the pinned version after active version changes;
- activation and execution creation cannot race into an unapproved version;
- legacy records remain readable and are not rewritten.

Mocks alone are insufficient for lock, uniqueness and transaction acceptance.

## 11. Owner decisions required

Before activation or runtime:
1. Define version lifecycle and publication/activation state machine.
2. Decide whether one or multiple active versions may exist per workflow and trigger scope.
3. Define activation permissions, approval and emergency disable.
4. Define editing model: single mutable draft vs multiple named drafts; save revision semantics.
5. Define version number allocation and whether failed/abandoned drafts consume numbers.
6. Define rollback as reactivation of old version vs creation of a new version referencing prior graph.
7. Define registry release and worker compatibility policy.
8. Define retention/archive and immutable snapshot deletion restrictions.
9. Define legacy workflow edit/cutover and any backfill policy.
10. Approve exact DDL, indexes, constraints and migration rollback.

## 12. Explicit non-goals

The current implementation does not:
- choose or implement publication/activation statuses;
- change legacy workflow routes or definitions;
- enqueue jobs or register workflow workers;
- expose a workflow builder or permissions;
- enable production execution;
- claim historical compiler compatibility across compiler/registry releases;
- apply the migration to a production database.

## 13. Current source implementation boundary

Implemented on the feature branch:
- additive migration `041_crm_workflow_versions.sql`;
- `key_crm_workflow_versions` stores graph, compiled plan, fingerprints, compiler/registry metadata, version number, trusted creator, idempotency key and request fingerprint;
- `key_crm_workflows.version_revision` is a separate optimistic concurrency counter for the persisted version stream; it serializes competing snapshot creation and is not yet a mutable-editor revision. A future draft/editor write path must participate in this counter (or introduce a separately coordinated edit revision) before stale unsaved graph edits can be detected. Legacy integer `version` semantics are not repurposed;
- database triggers reject UPDATE, DELETE and TRUNCATE of immutable snapshots;
- `crm-workflow-version-repository.mjs` requires a caller-owned transaction client, locks the parent workflow row, checks the supplied actor UUID maps to an active user row, resolves idempotency before expected-revision comparison, binds the request fingerprint to workflow ID, immutable version ID, actor, expected revision and artifact fingerprints, allocates a unique sequential version number, inserts the snapshot, advances the revision and appends the audit event in the same transaction;
- reads by immutable version ID and bounded descending version listing re-validate the stored graph/plan artifact against the currently installed compiler and registry;
- PostgreSQL acceptance assertions cover migration idempotency, create/replay/conflict, stale revision, read/list integrity, append-only enforcement, audit count, transaction rollback and concurrent writers with the same expected revision.

Important compatibility boundary: the current read path rebuilds and compares the artifact using the installed compiler/registry. This deliberately fails closed if a historical snapshot is no longer compatible. A version-addressable historical compiler/registry adapter store remains required before upgrades can guarantee old-version readability.

The active-user lookup is identity/lifecycle integrity only, not authentication or action-capability authorization. A future service must derive actor ID from the trusted server principal and enforce the approved D-05 policy before calling this repository. The migration is additive and is executed only by the guarded disposable PostgreSQL acceptance suite when that suite is run. It has not been applied to production. Tests are added but have not been executed because the available GitHub Actions jobs fail before their first step starts.

**Status:** `SOURCE_IMPLEMENTED / POSTGRES_ACCEPTANCE_ADDED / ACCEPTANCE_PENDING / NO_ACTIVATION / NO_RUNTIME / INTERNAL_ONLY`.
